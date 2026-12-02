"use server";

import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { prescriptionSchema } from "@/lib/validations";
import { sendAppointmentEmail, sendDoctorFollowupMessageEmail } from "@/lib/email";
import { decryptField, encryptField, unwrapClientPayload } from "@/lib/crypto";
import { logAuditEvent } from "@/lib/audit";
import { formatLabPdfInfo } from "@/lib/labFiles";
import { CLINIC_TIME_SLOTS, isSlotPastForDate, parseUtcDayRange } from "@/lib/slots";

/**
 * Returns the session only if this doctor still exists in their clinic.
 * Without this, a doctor removed by the clinic kept full access until their 7-day login expired.
 */
async function getActiveDoctorSession() {
  const session = await getSession();
  if (!session || session.role !== "doctor" || !session.clinicId) return null;
  const stillActive = await prisma.doctor.findFirst({
    where: { id: session.id, clinic_id: session.clinicId },
    select: { id: true },
  });
  return stillActive ? session : null;
}

export async function getDoctorAppointmentsAction() {
  const session = await getActiveDoctorSession();
  if (!session || !session.clinicId) {
    return { success: false, error: "Unauthorized" };
  }

  const rawAppointments = await prisma.appointment.findMany({
    where: { doctor_id: session.id, clinic_id: session.clinicId },
    include: {
      patient: {
        select: {
          id: true,
          patientId: true,
          full_name: true,
          phone: true,
          email: true,
          gender: true,
          age: true,
          blood_group: true,
        },
      },
    },
    orderBy: [{ appointment_date: "asc" }, { appointment_time: "asc" }],
  });

  const appointments = rawAppointments.map((a) => ({
    ...a,
    reason: decryptField(a.reason, a.patient.patientId),
    patient: {
      ...a.patient,
      blood_group: decryptField(a.patient.blood_group, a.patient.patientId),
    },
  }));

  return { success: true, appointments };
}

export async function acceptAppointmentAction(appointmentId: number) {
  const session = await getActiveDoctorSession();
  if (!session || !session.clinicId) {
    return { success: false, error: "Unauthorized" };
  }

  const appt = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: true, doctor: true, clinic: true },
  });

  if (!appt || appt.doctor_id !== session.id || appt.clinic_id !== session.clinicId) {
    return { success: false, error: "Appointment not found in your clinic" };
  }

  await prisma.appointment.update({
    where: { id: appointmentId },
    data: { status: "accepted" },
  });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: "APPOINTMENT_CONFIRMED",
    targetType: "Appointment",
    targetId: `APPT-#${appointmentId}`,
    performedBy: session.publicId,
  });

  const formattedDate = new Date(appt.appointment_date).toLocaleDateString("en-GB");
  await sendAppointmentEmail(
    appt.patient.email,
    appt.patient.full_name,
    `${appt.doctor.first_name} ${appt.doctor.last_name}`,
    formattedDate,
    appt.appointment_time,
    "confirmed",
    appt.clinic.name
  );

  return { success: true, message: "Appointment confirmed and notification sent." };
}

export async function rescheduleAppointmentAction(appointmentId: number, newDate: string, newTime: string) {
  const session = await getActiveDoctorSession();
  if (!session || !session.clinicId) {
    return { success: false, error: "Unauthorized" };
  }

  const range = parseUtcDayRange(newDate);
  if (!range) {
    return { success: false, error: "Invalid reschedule date selected." };
  }

  if (!CLINIC_TIME_SLOTS.includes(newTime)) {
    return { success: false, error: "Please choose one of the clinic's time slots." };
  }

  if (isSlotPastForDate(newTime, newDate, new Date())) {
    return { success: false, error: `The ${newTime} window has already passed for ${newDate}.` };
  }

  const appt = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: true, doctor: true, clinic: true },
  });

  if (!appt || appt.doctor_id !== session.id || appt.clinic_id !== session.clinicId) {
    return { success: false, error: "Appointment not found in your clinic" };
  }

  const collision = await prisma.appointment.findFirst({
    where: {
      id: { not: appointmentId },
      clinic_id: session.clinicId,
      doctor_id: session.id,
      appointment_time: newTime,
      appointment_date: { gte: range.startOfDay, lte: range.endOfDay },
      status: { not: "cancelled" },
    },
  });
  if (collision) {
    return { success: false, error: `You already have a visit scheduled at ${newTime} on ${newDate}.` };
  }

  await prisma.appointment.update({
    where: { id: appointmentId },
    data: {
      appointment_date: new Date(newDate),
      appointment_time: newTime,
      status: "rescheduled",
    },
  });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: "APPOINTMENT_RESCHEDULED",
    targetType: "Appointment",
    targetId: `APPT-#${appointmentId} → ${newTime}`,
    performedBy: session.publicId,
  });

  const formattedDate = new Date(newDate).toLocaleDateString("en-GB");
  await sendAppointmentEmail(
    appt.patient.email,
    appt.patient.full_name,
    `${appt.doctor.first_name} ${appt.doctor.last_name}`,
    formattedDate,
    newTime,
    "rescheduled",
    appt.clinic.name
  );

  return { success: true, message: "Appointment rescheduled and patient notified." };
}

export async function lookupPatientHistoryAction(patientId: string) {
  const rawSession = await getSession();
  const session = rawSession?.role === "doctor" ? await getActiveDoctorSession() : rawSession;
  if (!session || (session.role !== "doctor" && session.role !== "admin" && session.role !== "clinic_admin")) {
    return { success: false, error: "Unauthorized" };
  }

  const normalizedId = patientId.trim();
  const patient = await prisma.patient.findFirst({
    where: {
      patientId: normalizedId,
      ...(session.role !== "admin" && session.clinicId ? { clinic_id: session.clinicId } : {}),
    },
    include: {
      medicalHistory: true,
      prescriptions: {
        include: { medicines: true, doctor: true },
        orderBy: { prescription_date: "desc" },
      },
      labReports: {
        orderBy: { report_date: "desc" },
      },
    },
  });

  if (!patient) {
    return { success: false, error: "Patient ID not found in your clinic's records" };
  }

  const pid = patient.patientId;

  await logAuditEvent({
    clinicId: patient.clinic_id,
    action: "ENCRYPTED_RECORD_ACCESSED",
    targetType: "Patient",
    targetId: pid,
    performedBy: session.publicId,
  });

  return {
    success: true,
    patient: {
      ...patient,
      blood_group: decryptField(patient.blood_group, pid),
      address: decryptField(patient.address, pid),
      emergency_name: decryptField(patient.emergency_name, pid),
      emergency_phone: decryptField(patient.emergency_phone, pid),
      medicalHistory: patient.medicalHistory
        ? {
            ...patient.medicalHistory,
            conditions: decryptField(patient.medicalHistory.conditions, pid),
            other_conditions: decryptField(patient.medicalHistory.other_conditions, pid),
            surgery_details: decryptField(patient.medicalHistory.surgery_details, pid),
          }
        : null,
      prescriptions: patient.prescriptions.map((p) => ({
        ...p,
        diagnosis: decryptField(p.diagnosis, pid),
        tests: decryptField(p.tests, pid),
      })),
      labReports: patient.labReports.map((r) => ({
        ...r,
        test_name: decryptField(r.test_name, pid),
        notes: decryptField(r.notes, pid),
        ...formatLabPdfInfo(r.id, r.file_url),
      })),
    },
  };
}

export async function createPrescriptionAction(rawInput: {
  patientId: string;
  diagnosis: string;
  tests?: string;
  follow_up_date?: string;
  medicines: Array<{
    medicine_name: string;
    purpose?: string;
    dosage: string;
    route: string;
    frequency: string;
    duration?: string;
  }>;
}) {
  const session = await getActiveDoctorSession();
  if (!session || !session.clinicId) {
    return { success: false, error: "Unauthorized" };
  }

  const unwrappedDiagnosis = unwrapClientPayload(rawInput.diagnosis || "");
  const unwrappedTests = rawInput.tests ? unwrapClientPayload(rawInput.tests) : undefined;

  const parsed = prescriptionSchema.safeParse({
    ...rawInput,
    diagnosis: unwrappedDiagnosis,
    tests: unwrappedTests,
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { patientId, diagnosis, tests, follow_up_date, medicines } = parsed.data;
  const normalizedId = patientId.trim();

  const patient = await prisma.patient.findFirst({
    where: { patientId: normalizedId, clinic_id: session.clinicId },
  });
  if (!patient) {
    return { success: false, error: `Patient "${normalizedId}" is not registered in your clinic` };
  }

  const newPrescription = await prisma.prescription.create({
    data: {
      clinic_id: session.clinicId,
      patient_id: patient.id,
      doctor_id: session.id,
      prescription_date: new Date(),
      diagnosis: encryptField(diagnosis, normalizedId),
      tests: tests ? encryptField(tests, normalizedId) : null,
      follow_up_date: follow_up_date ? new Date(follow_up_date) : null,
      medicines: {
        create: medicines.map((m) => ({
          medicine_name: m.medicine_name,
          purpose: m.purpose ? encryptField(m.purpose, normalizedId) : null,
          dosage: m.dosage,
          route: m.route,
          frequency: m.frequency,
          duration: m.duration || null,
        })),
      },
    },
    include: { medicines: true },
  });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: "E2EE_PRESCRIPTION_ISSUED",
    targetType: "Prescription",
    targetId: String(newPrescription.id),
    performedBy: session.publicId,
  });

  return { success: true, prescriptionId: newPrescription.id };
}

export async function getDoctorFollowupsAction() {
  const session = await getActiveDoctorSession();
  if (!session || !session.clinicId) {
    return { success: false, error: "Unauthorized" };
  }

  const rawFollowups = await prisma.followup.findMany({
    where: {
      clinic_id: session.clinicId,
      review_status: { in: ["Approved", "Reviewed"] },
    },
    include: {
      patient: {
        select: {
          patientId: true,
          full_name: true,
          email: true,
          phone: true,
          gender: true,
          age: true,
          blood_group: true,
        },
      },
    },
    orderBy: { created_at: "desc" },
  });

  const followups = rawFollowups.map((f) => ({
    ...f,
    description: decryptField(f.description, f.patient_id),
    doctor_message: decryptField(f.doctor_message, f.patient_id),
  }));

  return { success: true, followups };
}

export async function replyFollowupAction(followupId: number, rawMessage: string) {
  const session = await getActiveDoctorSession();
  if (!session || !session.clinicId) {
    return { success: false, error: "Unauthorized" };
  }

  const message = unwrapClientPayload(rawMessage || "");
  if (!message || message.trim().length < 5) {
    return { success: false, error: "Message must be at least 5 characters" };
  }

  const followup = await prisma.followup.findUnique({
    where: { id: followupId },
    include: { patient: true, clinic: true },
  });

  if (!followup || followup.clinic_id !== session.clinicId) {
    return { success: false, error: "Follow-up record not found in your clinic" };
  }

  await prisma.followup.update({
    where: { id: followupId },
    data: {
      doctor_message: encryptField(message, followup.patient_id),
      review_status: "Reviewed",
    },
  });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: "FOLLOWUP_REPLIED",
    targetType: "Followup",
    targetId: `FLW-#${followupId}`,
    performedBy: session.publicId,
  });

  if (followup.patient) {
    await sendDoctorFollowupMessageEmail(
      followup.patient.email,
      followup.patient.full_name,
      message,
      followup.clinic.name
    );
  }

  return { success: true, message: "Clinical feedback delivered." };
}
