"use server";

import prisma from "@/lib/prisma";
import { getSession, clearSession } from "@/lib/auth";
import { appointmentSchema } from "@/lib/validations";
import {
  decryptField,
  encryptField,
  encryptIncomingField,
  signQrToken,
  unwrapClientPayload,
} from "@/lib/crypto";
import { logAuditEvent } from "@/lib/audit";
import { isSlotPastForDate, parseUtcDayRange } from "@/lib/slots";
import { formatLabPdfInfo } from "@/lib/labFiles";

export interface DecryptedVitals {
  id: number;
  blood_pressure_systolic: number | null;
  blood_pressure_diastolic: number | null;
  heart_rate: number | null;
  blood_glucose: number | null;
  temperature: number | null;
  weight: number | null;
  recorded_at: Date;
}

function decryptVitalsRow(
  row: { id: number; encrypted_payload: string; recorded_at: Date },
  patientId: string
): DecryptedVitals {
  try {
    const raw = decryptField(row.encrypted_payload, patientId);
    const parsed = JSON.parse(raw);
    return {
      id: row.id,
      blood_pressure_systolic: parsed.systolic ?? null,
      blood_pressure_diastolic: parsed.diastolic ?? null,
      heart_rate: parsed.heart_rate ?? null,
      blood_glucose: parsed.blood_glucose ?? null,
      temperature: parsed.temperature ?? null,
      weight: parsed.weight ?? null,
      recorded_at: row.recorded_at,
    };
  } catch {
    return {
      id: row.id,
      blood_pressure_systolic: null,
      blood_pressure_diastolic: null,
      heart_rate: null,
      blood_glucose: null,
      temperature: null,
      weight: null,
      recorded_at: row.recorded_at,
    };
  }
}

export async function getDecryptedPatientDashboardData(patientDbId: number, clinicId: number) {
  const patient = await prisma.patient.findFirst({
    where: { id: patientDbId, clinic_id: clinicId },
    include: {
      clinic: { select: { id: true, name: true, location: true, address: true, phone: true } },
      medicalHistory: true,
      vitals: { orderBy: { recorded_at: "desc" }, take: 15 },
      labReports: { orderBy: { report_date: "desc" } },
      prescriptions: {
        include: { medicines: true, doctor: true },
        orderBy: { prescription_date: "desc" },
      },
      appointments: {
        include: { doctor: true },
        orderBy: { appointment_date: "asc" },
      },
      followups: {
        orderBy: { created_at: "desc" },
      },
    },
  });

  if (!patient) return null;

  const pid = patient.patientId;

  return {
    ...patient,
    blood_group: decryptField(patient.blood_group, pid),
    address: decryptField(patient.address, pid),
    emergency_name: decryptField(patient.emergency_name, pid),
    emergency_phone: decryptField(patient.emergency_phone, pid),
    qrSignature: signQrToken(pid, patient.qr_secret),
    medicalHistory: patient.medicalHistory
      ? {
          ...patient.medicalHistory,
          blood_group: decryptField(patient.medicalHistory.blood_group, pid),
          address: decryptField(patient.medicalHistory.address, pid),
          conditions: decryptField(patient.medicalHistory.conditions, pid),
          other_conditions: decryptField(patient.medicalHistory.other_conditions, pid),
          surgery_details: decryptField(patient.medicalHistory.surgery_details, pid),
        }
      : null,
    vitals: patient.vitals.map((v) => decryptVitalsRow(v, pid)),
    labReports: patient.labReports.map((r) => ({
      ...r,
      test_name: decryptField(r.test_name, pid),
      notes: decryptField(r.notes, pid),
      ...formatLabPdfInfo(r.id, r.file_url),
    })),
    prescriptions: patient.prescriptions.map((p) => ({
      ...p,
      diagnosis: decryptField(p.diagnosis, pid),
      tests: decryptField(p.tests, pid),
      medicines: p.medicines.map((m) => ({
        ...m,
        purpose: decryptField(m.purpose, pid),
      })),
    })),
    appointments: patient.appointments.map((a) => ({
      ...a,
      reason: decryptField(a.reason, pid),
    })),
    followups: patient.followups.map((f) => ({
      ...f,
      description: decryptField(f.description, pid),
      doctor_message: decryptField(f.doctor_message, pid),
    })),
  };
}

export async function saveMedicalHistoryAction(data: {
  conditions?: string;
  other_conditions?: string;
  surgery_details?: string;
  city?: string;
  doctor_name?: string;
  doctor_phone?: string;
  doctor_email?: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "patient" || !session.clinicId) {
    return { success: false, error: "Unauthorized" };
  }

  const patient = await prisma.patient.findFirst({
    where: { id: session.id, clinic_id: session.clinicId },
  });
  if (!patient) return { success: false, error: "Patient not found" };

  const pid = patient.patientId;

  await prisma.medicalHistory.upsert({
    where: { patient_id: pid },
    update: {
      conditions: encryptIncomingField(data.conditions, pid),
      other_conditions: encryptIncomingField(data.other_conditions, pid),
      surgery_details: encryptIncomingField(data.surgery_details, pid),
      city: data.city || null,
      doctor_name: data.doctor_name || null,
      doctor_phone: data.doctor_phone || null,
      doctor_email: data.doctor_email || null,
      name: patient.full_name,
      age: patient.age,
      blood_group: patient.blood_group,
      phone: patient.phone,
      address: patient.address,
    },
    create: {
      patient_id: pid,
      name: patient.full_name,
      age: patient.age,
      blood_group: patient.blood_group,
      phone: patient.phone,
      address: patient.address,
      conditions: encryptIncomingField(data.conditions, pid),
      other_conditions: encryptIncomingField(data.other_conditions, pid),
      surgery_details: encryptIncomingField(data.surgery_details, pid),
      city: data.city || null,
      doctor_name: data.doctor_name || null,
      doctor_phone: data.doctor_phone || null,
      doctor_email: data.doctor_email || null,
    },
  });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: "PATIENT_PROFILE_UPDATED",
    targetType: "MedicalHistory",
    targetId: pid,
    performedBy: session.publicId,
  });

  return { success: true, message: "Encrypted medical history updated successfully" };
}

/** Returns ONLY approved physicians inside the signed-in patient's own clinic! */
export async function getAvailableDoctorsAction(specialty?: string) {
  const session = await getSession();
  if (!session || !session.clinicId) {
    return { success: false, doctors: [] };
  }

  if (session.role === "patient") {
    const patient = await prisma.patient.findFirst({
      where: { id: session.id, clinic_id: session.clinicId },
      select: { id: true },
    });
    if (!patient) {
      await clearSession();
      return { success: false, sessionExpired: true, doctors: [] };
    }
  }

  const where: Record<string, unknown> = { clinic_id: session.clinicId };
  if (specialty && specialty !== "All") where.specialty = specialty;

  const doctors = await prisma.doctor.findMany({
    where,
    select: {
      id: true,
      doctor_id: true,
      first_name: true,
      last_name: true,
      specialty: true,
      consultation_fee: true,
      experience: true,
      registration_number: true,
      email: true,
    },
    orderBy: { first_name: "asc" },
  });

  return { success: true, doctors };
}

export async function getBookedSlotsAction(doctorId: number, dateString: string) {
  try {
    const session = await getSession();
    if (!session || (!session.clinicId && session.role !== "admin")) {
      return { success: false, bookedTimes: [] };
    }
    const range = parseUtcDayRange(dateString);
    if (!range) return { success: false, bookedTimes: [] };

    const bookedAppts = await prisma.appointment.findMany({
      where: {
        doctor_id: doctorId,
        ...(session.clinicId ? { clinic_id: session.clinicId } : {}),
        appointment_date: { gte: range.startOfDay, lte: range.endOfDay },
        status: { not: "cancelled" },
      },
      select: { appointment_time: true },
    });

    const bookedTimes = bookedAppts.map((a) => a.appointment_time);
    return { success: true, bookedTimes };
  } catch (err: unknown) {
    console.error("getBookedSlotsAction error:", err);
    return { success: false, bookedTimes: [] };
  }
}

export async function bookAppointmentAction(rawInput: {
  doctorId: unknown;
  appointmentDate: unknown;
  appointmentTime: unknown;
  reason: string;
}) {
  try {
    const session = await getSession();
    if (!session || session.role !== "patient" || !session.clinicId) {
      return { success: false, error: "Unauthorized" };
    }

    const patient = await prisma.patient.findFirst({
      where: { id: session.id, clinic_id: session.clinicId },
      select: { id: true },
    });
    if (!patient) {
      await clearSession();
      return {
        success: false,
        sessionExpired: true,
        error: "Your session has expired. Please sign in again.",
      };
    }

    const unwrappedReason = unwrapClientPayload(rawInput.reason || "");

    const parsed = appointmentSchema.safeParse({
      ...rawInput,
      reason: unwrappedReason,
    });

    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const { doctorId, appointmentDate, appointmentTime, reason } = parsed.data;

    // Enforce live clinic clock check: disallow past dates or elapsed windows today
    if (isSlotPastForDate(appointmentTime, appointmentDate, new Date())) {
      return {
        success: false,
        error: `The ${appointmentTime} window has already passed for this date. Please select an upcoming time slot.`,
      };
    }

    // Verify chosen doctor belongs strictly to the patient's own clinic
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
    if (!doctor || doctor.clinic_id !== session.clinicId) {
      return { success: false, error: "Selected physician does not belong to your clinic." };
    }

    const range = parseUtcDayRange(appointmentDate);
    if (!range) {
      return { success: false, error: "Invalid appointment date selected." };
    }

    const existingCollision = await prisma.appointment.findFirst({
      where: {
        clinic_id: session.clinicId,
        doctor_id: doctorId,
        appointment_time: appointmentTime,
        appointment_date: { gte: range.startOfDay, lte: range.endOfDay },
        status: { not: "cancelled" },
      },
    });

    if (existingCollision) {
      return {
        success: false,
        error: `The ${appointmentTime} consultation slot has already been booked. Please select an alternate slot.`,
      };
    }

    const newAppt = await prisma.appointment.create({
      data: {
        clinic_id: session.clinicId,
        patient_id: patient.id,
        doctor_id: doctorId,
        appointment_date: new Date(appointmentDate),
        appointment_time: appointmentTime,
        reason: encryptField(reason, session.publicId),
        status: "pending",
      },
    });

    await logAuditEvent({
      clinicId: session.clinicId,
      action: "APPOINTMENT_BOOKED",
      targetType: "Appointment",
      targetId: `APPT-#${newAppt.id} (${appointmentTime})`,
      performedBy: session.publicId,
    });

    return { success: true, appointmentId: newAppt.id };
  } catch (err: unknown) {
    console.error("bookAppointmentAction error:", err);
    return {
      success: false,
      error: "Unable to complete booking right now. Please refresh or sign in again.",
    };
  }
}

export async function cancelAppointmentAction(appointmentId: number) {
  try {
    const session = await getSession();
    if (!session || session.role !== "patient" || !session.clinicId) {
      return { success: false, error: "Unauthorized" };
    }

    const appt = await prisma.appointment.findFirst({
      where: { id: appointmentId, patient_id: session.id, clinic_id: session.clinicId },
    });
    if (!appt) {
      return { success: false, error: "Appointment not found." };
    }
    if (appt.status === "cancelled" || appt.status === "completed") {
      return { success: false, error: `This appointment is already ${appt.status}.` };
    }

    await prisma.appointment.update({
      where: { id: appt.id },
      data: { status: "cancelled" },
    });

    await logAuditEvent({
      clinicId: session.clinicId,
      action: "APPOINTMENT_CANCELLED_BY_PATIENT",
      targetType: "Appointment",
      targetId: `APT-#${appt.id}`,
      performedBy: session.publicId,
    });

    return { success: true, message: "Appointment cancelled. The slot is now free for others." };
  } catch (err) {
    console.error("cancelAppointmentAction error:", err);
    return { success: false, error: "Unable to cancel right now." };
  }
}

export async function submitFollowupAction(data: { description: string }) {
  try {
    const session = await getSession();
    if (!session || session.role !== "patient" || !session.clinicId) {
      return { success: false, error: "Unauthorized" };
    }

    const patient = await prisma.patient.findFirst({
      where: { id: session.id, clinic_id: session.clinicId },
      select: { id: true, patientId: true },
    });
    if (!patient) {
      await clearSession();
      return { success: false, sessionExpired: true, error: "Session expired. Please sign in again." };
    }

    const unwrapped = unwrapClientPayload(data.description || "");
    if (!unwrapped || unwrapped.trim().length < 5) {
      return { success: false, error: "Please describe your inquiry (minimum 5 characters)." };
    }

    const created = await prisma.followup.create({
      data: {
        clinic_id: session.clinicId,
        patient_id: patient.patientId,
        description: encryptField(unwrapped, patient.patientId),
        payment_status: "Paid",
        review_status: "Pending",
      },
    });

    await logAuditEvent({
      clinicId: session.clinicId,
      action: "FOLLOWUP_SUBMITTED",
      targetType: "Followup",
      targetId: `FLW-#${created.id}`,
      performedBy: session.publicId,
    });

    return {
      success: true,
      followup: {
        ...created,
        description: unwrapped,
      },
      message: "Encrypted follow-up submitted for review.",
    };
  } catch (err) {
    console.error("submitFollowupAction error:", err);
    return { success: false, error: "Unable to send follow-up right now." };
  }
}

export async function addLabReportAction(data: {
  testName: string;
  category?: string;
  notes?: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "patient" || !session.clinicId) {
    return { success: false, error: "Unauthorized" };
  }

  const unwrappedName = unwrapClientPayload(data.testName || "");
  const unwrappedNotes = data.notes ? unwrapClientPayload(data.notes) : "";

  if (!unwrappedName.trim()) {
    return { success: false, error: "Test name is required" };
  }

  const report = await prisma.labReport.create({
    data: {
      clinic_id: session.clinicId,
      patient_id: session.id,
      test_name: encryptField(unwrappedName, session.publicId) || "",
      category: data.category || "Diagnostic",
      notes: encryptField(unwrappedNotes, session.publicId),
    },
  });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: "LAB_REPORT_UPLOADED",
    targetType: "LabReport",
    targetId: `LAB-#${report.id}`,
    performedBy: session.publicId,
  });

  return {
    success: true,
    report: {
      ...report,
      test_name: unwrappedName,
      notes: unwrappedNotes,
    },
  };
}
