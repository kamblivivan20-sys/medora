"use server";

import prisma from "@/lib/prisma";
import fs from "fs/promises";
import path from "path";
import { requireActiveAdmin } from "@/lib/adminGuard";
import { sendDoctorApprovalEmail } from "@/lib/email";
import { logAuditEvent } from "@/lib/audit";
import { getLabStorageDir, parseStoredLabFile } from "@/lib/labFiles";
import {
  queryClinicStats,
  queryActivityFeed,
  queryClinicalDetails,
  queryPatientsList,
  queryFollowupsList,
  buildPatientCryptoInspection,
  resetDoctorPasswordCore,
} from "@/lib/clinicQueries";

async function requireAdmin() {
  // Checks role, allowed IP (ADMIN_ALLOWED_IPS) and that this is the latest director login
  return await requireActiveAdmin();
}

export async function getAllPlatformClinicsAction() {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const clinics = await prisma.clinic.findMany({
    select: {
      id: true,
      clinic_code: true,
      slug: true,
      name: true,
      location: true,
      address: true,
      phone: true,
      email: true,
      hours: true,
      manager_name: true,
      manager_email: true,
      createdAt: true,
      _count: {
        select: {
          patients: true,
          doctors: true,
          pendingDoctors: true,
          appointments: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, clinics };
}

export async function deleteClinicAction(clinicId: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const clinic = await prisma.clinic.findUnique({
    where: { id: clinicId },
    include: { labReports: { select: { file_url: true } } },
  });
  if (!clinic) return { success: false, error: "Clinic not found" };

  for (const lab of clinic.labReports) {
    const parsed = parseStoredLabFile(lab.file_url);
    if (parsed) {
      const fullPath = path.join(getLabStorageDir(), parsed.storageKey);
      await fs.unlink(fullPath).catch(() => {});
    }
  }

  await prisma.clinic.delete({ where: { id: clinicId } });
  await logAuditEvent({
    action: "PLATFORM_CLINIC_REMOVED",
    targetType: "Clinic",
    targetId: clinic.clinic_code,
    performedBy: session.publicId,
  });

  return { success: true, message: `Clinic "${clinic.name}" removed from platform.` };
}

export async function getAdminStatsAction(clinicFilterId?: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const data = await queryClinicStats(clinicFilterId);
  return { success: true, ...data };
}

export async function getBackendActivityAction(clinicFilterId?: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const data = await queryActivityFeed(clinicFilterId);
  return { success: true, ...data };
}

export async function getClinicActivityDetailsAction(clinicFilterId?: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const data = await queryClinicalDetails(clinicFilterId);
  return { success: true, ...data };
}

export async function inspectPatientCryptoAction(patientDbId: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const patient = await prisma.patient.findUnique({
    where: { id: patientDbId },
    include: {
      clinic: { select: { name: true, location: true } },
      medicalHistory: true,
      _count: {
        select: { appointments: true, prescriptions: true, followups: true, labReports: true },
      },
    },
  });

  if (!patient) return { success: false, error: "Patient record not found" };

  await logAuditEvent({
    clinicId: patient.clinic_id,
    action: "ADMIN_INSPECTED_PATIENT_VAULT",
    targetType: "Patient",
    targetId: patient.patientId,
    performedBy: session.publicId,
  });

  return {
    success: true,
    inspection: buildPatientCryptoInspection(patient),
  };
}

export async function adminUpdateAppointmentStatusAction(
  appointmentId: number,
  status: "accepted" | "cancelled"
) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };
  if (status !== "accepted" && status !== "cancelled") {
    return { success: false, error: "Invalid status" };
  }

  const updated = await prisma.appointment.update({
    where: { id: appointmentId },
    data: { status },
  });

  await logAuditEvent({
    clinicId: updated.clinic_id,
    action: status === "accepted" ? "ADMIN_APPT_APPROVED" : "ADMIN_APPT_CANCELLED",
    targetType: "Appointment",
    targetId: `APPT-#${updated.id}`,
    performedBy: session.publicId,
  });

  return { success: true, message: `Appointment #${updated.id} marked as ${status}.` };
}

export async function getPendingDoctorsAction(clinicFilterId?: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const pending = await prisma.pendingDoctor.findMany({
    where: {
      ...(clinicFilterId ? { clinic_id: clinicFilterId } : {}),
      status: "pending",
    },
    include: { clinic: { select: { name: true, location: true } } },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, pending };
}

export async function approveDoctorAction(id: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const pendingDoc = await prisma.pendingDoctor.findUnique({
    where: { id },
    include: { clinic: true },
  });
  if (!pendingDoc) return { success: false, error: "Doctor application not found" };

  const newDoctor = await prisma.doctor.create({
    data: {
      clinic_id: pendingDoc.clinic_id,
      doctor_id: pendingDoc.doctor_id,
      first_name: pendingDoc.first_name,
      last_name: pendingDoc.last_name,
      dob: pendingDoc.dob,
      specialty: pendingDoc.specialty,
      experience: pendingDoc.experience,
      registration_number: pendingDoc.registration_number,
      email: pendingDoc.email,
      password: pendingDoc.password,
      consultation_fee: pendingDoc.consultation_fee,
      mobile: pendingDoc.mobile,
      certificate: pendingDoc.certificate,
    },
  });

  await prisma.pendingDoctor.delete({ where: { id } });

  await logAuditEvent({
    clinicId: newDoctor.clinic_id,
    action: "PHYSICIAN_APPROVED",
    targetType: "Doctor",
    targetId: newDoctor.doctor_id,
    performedBy: session.publicId,
  });

  await sendDoctorApprovalEmail(
    newDoctor.email,
    `${newDoctor.first_name} ${newDoctor.last_name}`,
    pendingDoc.clinic.name
  );

  return { success: true, message: `Doctor approved for ${pendingDoc.clinic.name}.` };
}

export async function rejectDoctorAction(id: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const pendingDoc = await prisma.pendingDoctor.findUnique({ where: { id } });
  if (pendingDoc) {
    await prisma.pendingDoctor.delete({ where: { id } });
    await logAuditEvent({
      clinicId: pendingDoc.clinic_id,
      action: "PHYSICIAN_REJECTED",
      targetType: "PendingDoctor",
      targetId: pendingDoc.doctor_id,
      performedBy: session.publicId,
    });
  }
  return { success: true, message: "Doctor registration rejected and removed." };
}

export async function getAllDoctorsAction(clinicFilterId?: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const doctors = await prisma.doctor.findMany({
    where: clinicFilterId ? { clinic_id: clinicFilterId } : {},
    include: { clinic: { select: { name: true, location: true } } },
    orderBy: { first_name: "asc" },
  });

  return { success: true, doctors };
}

export async function adminResetDoctorPasswordAction(doctorDbId: number, newPassword: string) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };
  return resetDoctorPasswordCore(doctorDbId, newPassword, session.publicId);
}

export async function deleteDoctorAction(id: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const doc = await prisma.doctor.findUnique({ where: { id } });
  if (doc) {
    await prisma.doctor.delete({ where: { id } });
    await logAuditEvent({
      clinicId: doc.clinic_id,
      action: "PHYSICIAN_REMOVED",
      targetType: "Doctor",
      targetId: doc.doctor_id,
      performedBy: session.publicId,
    });
  }
  return { success: true, message: "Doctor profile removed." };
}

export async function getClinicPatientsAction(clinicFilterId?: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const patients = await queryPatientsList(clinicFilterId);
  return { success: true, patients };
}

export async function getFollowupsForAuditAction(clinicFilterId?: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const followups = await queryFollowupsList(clinicFilterId);
  return { success: true, followups };
}

export async function approveFollowupPaymentAction(id: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const updated = await prisma.followup.update({
    where: { id },
    data: { review_status: "Approved", payment_status: "Paid" },
  });

  await logAuditEvent({
    clinicId: updated.clinic_id,
    action: "FOLLOWUP_APPROVED",
    targetType: "Followup",
    targetId: `FLW-#${id}`,
    performedBy: session.publicId,
  });

  return { success: true, message: "Payment verified. Case forwarded to physicians." };
}

export async function rejectFollowupPaymentAction(id: number) {
  const session = await requireAdmin();
  if (!session) return { success: false, error: "Unauthorized" };

  const updated = await prisma.followup.update({
    where: { id },
    data: { review_status: "Rejected" },
  });

  await logAuditEvent({
    clinicId: updated.clinic_id,
    action: "FOLLOWUP_REJECTED",
    targetType: "Followup",
    targetId: `FLW-#${id}`,
    performedBy: session.publicId,
  });

  return { success: true, message: "Follow-up marked as Rejected." };
}
