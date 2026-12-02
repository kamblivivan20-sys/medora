"use server";

import prisma from "@/lib/prisma";
import { getSession, hashPassword, comparePassword, setSessionCookie } from "@/lib/auth";
import { clinicRegisterSchema, clinicLoginSchema } from "@/lib/validations";
import { sendDoctorApprovalEmail } from "@/lib/email";
import { logAuditEvent } from "@/lib/audit";
import { checkRateLimit, resetRateLimit } from "@/lib/rateLimit";
import { headers } from "next/headers";
import crypto from "crypto";
import {
  queryClinicStats,
  queryActivityFeed,
  queryClinicalDetails,
  queryPatientsList,
  queryFollowupsList,
  buildPatientCryptoInspection,
  resetDoctorPasswordCore,
} from "@/lib/clinicQueries";

async function getClientIp(): Promise<string> {
  try {
    const h = await headers();
    const fwd = h.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0].trim();
    return h.get("x-real-ip") || "client-local";
  } catch {
    return "client-local";
  }
}

async function requireClinicAdmin() {
  const session = await getSession();
  if (!session || session.role !== "clinic_admin" || !session.clinicId) return null;
  return session;
}

function slugifyClinicName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "clinic";
}

/** Public dynamic list of active registered clinics for dropdowns & directory (zero credentials leaked). */
export async function getPublicClinicsAction() {
  const clinics = await prisma.clinic.findMany({
    select: {
      id: true,
      clinic_code: true,
      slug: true,
      name: true,
      location: true,
      hours: true,
      _count: {
        select: { doctors: true },
      },
    },
    orderBy: { name: "asc" },
  });

  return { success: true, clinics };
}

/** Self-service clinic creation directly from the website (e.g. Old Goa Clinic, Panjim Clinic). */
export async function registerClinicAction(rawInput: unknown) {
  try {
    const parsed = clinicRegisterSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const d = parsed.data;
    const ip = await getClientIp();

    const regLimit = checkRateLimit(`register-clinic:${ip}`, {
      maxAttempts: 3,
      windowMs: 60 * 60 * 1000,
      blockDurationMs: 60 * 60 * 1000,
    });
    if (!regLimit.allowed) {
      return { success: false, error: "Too many clinic sign-ups from this network. Please try again later." };
    }

    const existing = await prisma.clinic.findFirst({
      where: {
        OR: [{ email: d.email }, { manager_email: d.managerEmail }],
      },
    });

    if (existing) {
      return {
        success: false,
        error: "A clinic with this desk email or coordinator email is already registered.",
      };
    }

    const baseSlug = slugifyClinicName(d.clinicName);
    const slugExists = await prisma.clinic.findUnique({ where: { slug: baseSlug } });
    const slug = slugExists
      ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
      : baseSlug;

    const codePrefix = slug.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 6) || "MED";
    const clinicCode = `CLN-${codePrefix}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const hashedManagerPassword = await hashPassword(d.managerPassword);

    const clinic = await prisma.clinic.create({
      data: {
        clinic_code: clinicCode,
        slug,
        name: d.clinicName.trim(),
        location: d.location.trim(),
        address: d.address.trim(),
        phone: d.phone.trim(),
        email: d.email.trim().toLowerCase(),
        hours: d.hours.trim(),
        manager_name: d.managerName.trim(),
        manager_email: d.managerEmail.trim().toLowerCase(),
        manager_password: hashedManagerPassword,
      },
    });

    await logAuditEvent({
      clinicId: clinic.id,
      action: "CLINIC_REGISTERED",
      targetType: "Clinic",
      targetId: clinic.clinic_code,
      performedBy: clinic.clinic_code,
      ipAddress: ip,
    });

    await setSessionCookie({
      id: clinic.id,
      publicId: clinic.clinic_code,
      name: `${clinic.manager_name}`,
      email: clinic.manager_email,
      role: "clinic_admin",
      clinicId: clinic.id,
      clinicCode: clinic.clinic_code,
      clinicSlug: clinic.slug,
      clinicName: clinic.name,
      clinicLocation: clinic.location,
      clinicAddress: clinic.address,
      clinicPhone: clinic.phone,
      clinicHours: clinic.hours,
    });

    return {
      success: true,
      clinic: {
        id: clinic.id,
        clinic_code: clinic.clinic_code,
        slug: clinic.slug,
        name: clinic.name,
        location: clinic.location,
      },
    };
  } catch (err) {
    console.error("registerClinicAction error:", err);
    return { success: false, error: "Could not register clinic workspace. Check fields and retry." };
  }
}

export async function loginClinicAction(rawInput: unknown) {
  try {
    const ip = await getClientIp();
    const rateKey = `login-clinic:${ip}`;
    const limit = checkRateLimit(rateKey, {
      maxAttempts: 5,
      windowMs: 5 * 60 * 1000,
      blockDurationMs: 10 * 60 * 1000,
    });

    if (!limit.allowed) {
      return {
        success: false,
        error: `Security Cooldown: Wait ${Math.ceil((limit.retryAfterSeconds || 60) / 60)} minutes.`,
      };
    }

    const parsed = clinicLoginSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const email = parsed.data.email.trim().toLowerCase();
    const accountKey = `login-clinic-acct:${email}`;
    const acctLimit = checkRateLimit(accountKey, {
      maxAttempts: 8,
      windowMs: 15 * 60 * 1000,
      blockDurationMs: 15 * 60 * 1000,
    });
    if (!acctLimit.allowed) {
      return { success: false, error: "Too many attempts for this account. Please wait 15 minutes." };
    }

    const clinic = await prisma.clinic.findUnique({ where: { manager_email: email } });

    if (!clinic || !(await comparePassword(parsed.data.password, clinic.manager_password))) {
      await logAuditEvent({
        clinicId: clinic?.id ?? null,
        action: "CLINIC_LOGIN_FAILED",
        targetType: "Clinic",
        targetId: email,
        performedBy: "UNKNOWN",
        ipAddress: ip,
      });
      return { success: false, error: "Invalid coordinator email or password" };
    }

    resetRateLimit(rateKey);
    resetRateLimit(accountKey);

    await setSessionCookie({
      id: clinic.id,
      publicId: clinic.clinic_code,
      name: clinic.manager_name,
      email: clinic.manager_email,
      role: "clinic_admin",
      clinicId: clinic.id,
      clinicCode: clinic.clinic_code,
      clinicSlug: clinic.slug,
      clinicName: clinic.name,
      clinicLocation: clinic.location,
      clinicAddress: clinic.address,
      clinicPhone: clinic.phone,
      clinicHours: clinic.hours,
    });

    await logAuditEvent({
      clinicId: clinic.id,
      action: "CLINIC_DESK_SIGNIN",
      targetType: "Clinic",
      targetId: clinic.clinic_code,
      performedBy: clinic.clinic_code,
      ipAddress: ip,
    });

    return { success: true, clinicName: clinic.name };
  } catch (err) {
    console.error("loginClinicAction error:", err);
    return { success: false, error: "Clinic sign in failed" };
  }
}

/** Loads STRICTLY isolated workspace data belonging exclusively to session.clinicId. */
export async function getClinicDashboardDataAction() {
  const session = await requireClinicAdmin();
  if (!session || !session.clinicId) return { success: false, error: "Unauthorized" };

  const cid = session.clinicId;

  const [
    clinic,
    statsPack,
    activityPack,
    detailsPack,
    patients,
    followups,
    pendingDocs,
    activeDoctors,
  ] = await Promise.all([
    prisma.clinic.findUnique({
      where: { id: cid },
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
      },
    }),
    queryClinicStats(cid),
    queryActivityFeed(cid),
    queryClinicalDetails(cid),
    queryPatientsList(cid),
    queryFollowupsList(cid),
    prisma.pendingDoctor.findMany({
      where: { clinic_id: cid, status: "pending" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.doctor.findMany({
      where: { clinic_id: cid },
      include: { clinic: { select: { name: true, location: true } } },
      orderBy: { first_name: "asc" },
    }),
  ]);

  if (!clinic) return { success: false, error: "Clinic workspace not found" };

  return {
    success: true,
    clinic,
    keyFingerprint: statsPack.keyFingerprint,
    recentLogs: statsPack.recentLogs,
    stats: statsPack.stats,
    activityLogs: activityPack.logs,
    actors: activityPack.actors,
    appointments: detailsPack.appointments,
    prescriptions: detailsPack.prescriptions,
    labReports: detailsPack.labReports,
    patients,
    followups,
    pendingDocs,
    activeDoctors,
  };
}

export async function clinicApproveDoctorAction(pendingId: number) {
  const session = await requireClinicAdmin();
  if (!session || !session.clinicId) return { success: false, error: "Unauthorized" };

  const pendingDoc = await prisma.pendingDoctor.findUnique({ where: { id: pendingId } });
  if (!pendingDoc || pendingDoc.clinic_id !== session.clinicId) {
    return { success: false, error: "Physician application not found in your clinic" };
  }

  const newDoctor = await prisma.doctor.create({
    data: {
      clinic_id: session.clinicId,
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

  await prisma.pendingDoctor.delete({ where: { id: pendingId } });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: "PHYSICIAN_APPROVED",
    targetType: "Doctor",
    targetId: newDoctor.doctor_id,
    performedBy: session.publicId,
  });

  await sendDoctorApprovalEmail(
    newDoctor.email,
    `${newDoctor.first_name} ${newDoctor.last_name}`,
    session.clinicName || "Medora Clinic"
  );

  return { success: true, message: "Physician approved and added to your clinic directory." };
}

export async function clinicRejectDoctorAction(pendingId: number) {
  const session = await requireClinicAdmin();
  if (!session || !session.clinicId) return { success: false, error: "Unauthorized" };

  const pendingDoc = await prisma.pendingDoctor.findUnique({ where: { id: pendingId } });
  if (!pendingDoc || pendingDoc.clinic_id !== session.clinicId) {
    return { success: false, error: "Application not found in your clinic" };
  }

  await prisma.pendingDoctor.delete({ where: { id: pendingId } });
  await logAuditEvent({
    clinicId: session.clinicId,
    action: "PHYSICIAN_REJECTED",
    targetType: "PendingDoctor",
    targetId: pendingDoc.doctor_id,
    performedBy: session.publicId,
  });

  return { success: true, message: "Physician application rejected." };
}

export async function clinicDeleteDoctorAction(doctorDbId: number) {
  const session = await requireClinicAdmin();
  if (!session || !session.clinicId) return { success: false, error: "Unauthorized" };

  const doc = await prisma.doctor.findUnique({ where: { id: doctorDbId } });
  if (!doc || doc.clinic_id !== session.clinicId) {
    return { success: false, error: "Physician not found in your clinic" };
  }

  await prisma.doctor.delete({ where: { id: doctorDbId } });
  await logAuditEvent({
    clinicId: session.clinicId,
    action: "PHYSICIAN_REMOVED",
    targetType: "Doctor",
    targetId: doc.doctor_id,
    performedBy: session.publicId,
  });

  return { success: true, message: "Physician removed from your clinic." };
}

export async function clinicUpdateAppointmentAction(
  appointmentId: number,
  status: "accepted" | "cancelled"
) {
  const session = await requireClinicAdmin();
  if (!session || !session.clinicId) return { success: false, error: "Unauthorized" };
  if (status !== "accepted" && status !== "cancelled") {
    return { success: false, error: "Invalid status" };
  }

  const appt = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appt || appt.clinic_id !== session.clinicId) {
    return { success: false, error: "Appointment not found in your clinic" };
  }

  await prisma.appointment.update({
    where: { id: appointmentId },
    data: { status },
  });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: status === "accepted" ? "CLINIC_APPT_APPROVED" : "CLINIC_APPT_CANCELLED",
    targetType: "Appointment",
    targetId: `APPT-#${appt.id}`,
    performedBy: session.publicId,
  });

  return { success: true, message: `Appointment #${appt.id} updated to ${status}.` };
}

export async function clinicFollowupAuditAction(id: number, decision: "Approved" | "Rejected") {
  const session = await requireClinicAdmin();
  if (!session || !session.clinicId) return { success: false, error: "Unauthorized" };
  if (decision !== "Approved" && decision !== "Rejected") {
    return { success: false, error: "Invalid decision" };
  }

  const flw = await prisma.followup.findUnique({ where: { id } });
  if (!flw || flw.clinic_id !== session.clinicId) {
    return { success: false, error: "Follow-up not found in your clinic" };
  }

  await prisma.followup.update({
    where: { id },
    data:
      decision === "Approved"
        ? { review_status: "Approved", payment_status: "Paid" }
        : { review_status: "Rejected" },
  });

  await logAuditEvent({
    clinicId: session.clinicId,
    action: decision === "Approved" ? "FOLLOWUP_APPROVED" : "FOLLOWUP_REJECTED",
    targetType: "Followup",
    targetId: `FLW-#${id}`,
    performedBy: session.publicId,
  });

  return { success: true, message: `Follow-up marked as ${decision}.` };
}

export async function clinicInspectPatientAction(patientDbId: number) {
  const session = await requireClinicAdmin();
  if (!session || !session.clinicId) return { success: false, error: "Unauthorized" };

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

  if (!patient || patient.clinic_id !== session.clinicId) {
    return { success: false, error: "Patient record does not belong to your clinic" };
  }

  await logAuditEvent({
    clinicId: session.clinicId,
    action: "CLINIC_INSPECTED_PATIENT_VAULT",
    targetType: "Patient",
    targetId: patient.patientId,
    performedBy: session.publicId,
  });

  return {
    success: true,
    inspection: buildPatientCryptoInspection(patient),
  };
}

export async function clinicResetDoctorPasswordAction(doctorDbId: number, newPassword: string) {
  const session = await requireClinicAdmin();
  if (!session || !session.clinicId) return { success: false, error: "Unauthorized" };
  return resetDoctorPasswordCore(doctorDbId, newPassword, session.publicId, session.clinicId);
}
