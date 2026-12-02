import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { decryptField, getPublicKeyFingerprint, signQrToken, verifyQrToken } from "@/lib/crypto";
import { formatLabPdfInfo } from "@/lib/labFiles";

export async function queryClinicStats(clinicFilterId?: number) {
  const whereClinic = clinicFilterId ? { clinic_id: clinicFilterId } : {};

  const [
    totalPatients,
    activeDoctors,
    pendingDoctors,
    totalAppointments,
    pendingFollowups,
    appointmentsWithDoctors,
    doctorsList,
    recentLogs,
  ] = await Promise.all([
    prisma.patient.count({ where: whereClinic }),
    prisma.doctor.count({ where: whereClinic }),
    prisma.pendingDoctor.count({ where: { ...whereClinic, status: "pending" } }),
    prisma.appointment.count({ where: whereClinic }),
    prisma.followup.count({ where: { ...whereClinic, review_status: "Pending" } }),
    prisma.appointment.findMany({
      where: { ...whereClinic, status: { not: "cancelled" } },
      include: { doctor: { select: { specialty: true, consultation_fee: true } } },
    }),
    prisma.doctor.findMany({ where: whereClinic, select: { specialty: true } }),
    prisma.auditLog.findMany({
      where: clinicFilterId ? { clinic_id: clinicFilterId } : {},
      include: { clinic: { select: { name: true, location: true } } },
      orderBy: { created_at: "desc" },
      take: 8,
    }),
  ]);

  const estimatedRevenue = appointmentsWithDoctors.reduce(
    (sum, a) => sum + Number(a.doctor?.consultation_fee || 500),
    0
  );

  const deptCounts: Record<string, number> = {};
  if (appointmentsWithDoctors.length > 0) {
    appointmentsWithDoctors.forEach((a) => {
      const spec = a.doctor?.specialty || "General Physician";
      deptCounts[spec] = (deptCounts[spec] || 0) + 1;
    });
  } else {
    doctorsList.forEach((d) => {
      deptCounts[d.specialty] = (deptCounts[d.specialty] || 0) + 1;
    });
  }

  const totalDept = Object.values(deptCounts).reduce((a, b) => a + b, 0) || 1;
  const departmentShare = Object.entries(deptCounts)
    .map(([specialty, count]) => ({
      specialty,
      count,
      percentage: Math.round((count / totalDept) * 100),
    }))
    .sort((a, b) => b.percentage - a.percentage);

  return {
    keyFingerprint: getPublicKeyFingerprint(),
    recentLogs,
    stats: {
      totalPatients,
      activeDoctors,
      pendingDoctors,
      totalAppointments,
      pendingFollowups,
      estimatedRevenue,
      departmentShare,
    },
  };
}

export async function queryActivityFeed(clinicFilterId?: number) {
  const whereClinic = clinicFilterId ? { clinic_id: clinicFilterId } : {};

  const [logs, patients, doctors, pendingDocs, clinics] = await Promise.all([
    prisma.auditLog.findMany({
      where: whereClinic,
      include: { clinic: { select: { id: true, name: true, location: true } } },
      orderBy: { created_at: "desc" },
      take: 200,
    }),
    prisma.patient.findMany({ where: whereClinic, select: { patientId: true, full_name: true } }),
    prisma.doctor.findMany({ where: whereClinic, select: { doctor_id: true, first_name: true, last_name: true } }),
    prisma.pendingDoctor.findMany({ where: whereClinic, select: { doctor_id: true, first_name: true, last_name: true } }),
    prisma.clinic.findMany({
      where: clinicFilterId ? { id: clinicFilterId } : {},
      select: { clinic_code: true, name: true, manager_name: true },
    }),
  ]);

  const actors: Record<string, { name: string; role: string }> = {
    DIRECTOR: { name: "Platform Director", role: "admin" },
    UNKNOWN: { name: "Unauthenticated Visitor", role: "alert" },
  };

  clinics.forEach((c) => {
    actors[c.clinic_code] = { name: `${c.manager_name} (${c.name})`, role: "clinic_admin" };
  });
  patients.forEach((p) => {
    actors[p.patientId] = { name: p.full_name, role: "patient" };
  });
  doctors.forEach((d) => {
    actors[d.doctor_id] = { name: `Dr. ${d.first_name} ${d.last_name}`, role: "doctor" };
  });
  pendingDocs.forEach((d) => {
    actors[d.doctor_id] = { name: `Dr. ${d.first_name} ${d.last_name} (Pending)`, role: "doctor" };
  });

  return { logs, actors };
}

export async function queryClinicalDetails(clinicFilterId?: number) {
  const whereClinic = clinicFilterId ? { clinic_id: clinicFilterId } : {};

  const [rawAppointments, rawPrescriptions, rawLabs] = await Promise.all([
    prisma.appointment.findMany({
      where: whereClinic,
      include: {
        clinic: { select: { name: true, location: true } },
        patient: { select: { patientId: true, full_name: true, email: true, phone: true } },
        doctor: {
          select: {
            doctor_id: true,
            first_name: true,
            last_name: true,
            specialty: true,
            consultation_fee: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.prescription.findMany({
      where: whereClinic,
      include: {
        clinic: { select: { name: true, location: true } },
        patient: { select: { patientId: true, full_name: true } },
        doctor: { select: { doctor_id: true, first_name: true, last_name: true, specialty: true } },
        medicines: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.labReport.findMany({
      where: whereClinic,
      include: {
        clinic: { select: { name: true, location: true } },
        patient: { select: { patientId: true, full_name: true } },
      },
      orderBy: { report_date: "desc" },
      take: 100,
    }),
  ]);

  const appointments = rawAppointments.map((a) => ({
    id: a.id,
    clinicName: a.clinic.name,
    clinicLocation: a.clinic.location,
    patientId: a.patient.patientId,
    patientName: a.patient.full_name,
    doctorName: `Dr. ${a.doctor.first_name} ${a.doctor.last_name}`,
    specialty: a.doctor.specialty,
    fee: Number(a.doctor.consultation_fee || 500),
    appointmentDate: a.appointment_date,
    appointmentTime: a.appointment_time,
    status: a.status,
    reason: a.reason ? decryptField(a.reason, a.patient.patientId) : "",
    isEncrypted: Boolean(a.reason?.startsWith("enc:v1:")),
    createdAt: a.createdAt,
  }));

  const prescriptions = rawPrescriptions.map((rx) => ({
    id: rx.id,
    clinicName: rx.clinic.name,
    patientId: rx.patient.patientId,
    patientName: rx.patient.full_name,
    doctorName: `Dr. ${rx.doctor.first_name} ${rx.doctor.last_name}`,
    diagnosis: rx.diagnosis ? decryptField(rx.diagnosis, rx.patient.patientId) : "",
    tests: rx.tests ? decryptField(rx.tests, rx.patient.patientId) : "",
    medicines: rx.medicines.map((m) => ({
      name: m.medicine_name,
      dosage: m.dosage,
      frequency: m.frequency,
      duration: m.duration,
    })),
    isEncrypted: Boolean(rx.diagnosis?.startsWith("enc:v1:")),
    createdAt: rx.createdAt,
  }));

  const labReports = rawLabs.map((l) => ({
    id: l.id,
    clinicName: l.clinic.name,
    patientId: l.patient.patientId,
    patientName: l.patient.full_name,
    testName: decryptField(l.test_name, l.patient.patientId),
    category: l.category || "Diagnostic",
    notes: l.notes ? decryptField(l.notes, l.patient.patientId) : "",
    isEncrypted: Boolean(l.test_name.startsWith("enc:v1:")),
    ...formatLabPdfInfo(l.id, l.file_url),
    reportDate: l.report_date,
  }));

  return { appointments, prescriptions, labReports };
}

export async function queryPatientsList(clinicFilterId?: number) {
  return prisma.patient.findMany({
    where: clinicFilterId ? { clinic_id: clinicFilterId } : {},
    select: {
      id: true,
      clinic_id: true,
      clinic: { select: { name: true, location: true } },
      patientId: true,
      full_name: true,
      gender: true,
      age: true,
      phone: true,
      email: true,
      createdAt: true,
      _count: {
        select: {
          appointments: true,
          prescriptions: true,
          followups: true,
          labReports: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function queryFollowupsList(clinicFilterId?: number) {
  const raw = await prisma.followup.findMany({
    where: clinicFilterId ? { clinic_id: clinicFilterId } : {},
    include: {
      clinic: { select: { name: true } },
      patient: { select: { full_name: true, email: true, phone: true } },
    },
    orderBy: { created_at: "desc" },
  });

  return raw.map((f) => ({
    ...f,
    description: decryptField(f.description, f.patient_id),
  }));
}

export function buildPatientCryptoInspection(patient: {
  patientId: string;
  full_name: string;
  qr_secret: string;
  blood_group: string | null;
  address: string | null;
  emergency_name: string | null;
  emergency_phone: string | null;
  clinic: { name: string; location: string };
  medicalHistory: { conditions: string | null; surgery_details: string | null } | null;
  _count: { appointments: number; prescriptions: number; followups: number; labReports: number };
}) {
  const pid = patient.patientId;
  const clip = (val: string | null) =>
    val ? (val.length > 44 ? `${val.slice(0, 44)}…` : val) : "None stored";

  return {
    patientId: pid,
    fullName: patient.full_name,
    clinicName: `${patient.clinic.name} (${patient.clinic.location})`,
    counts: patient._count,
    qrSecretConfigured: Boolean(patient.qr_secret),
    qrSelfCheckValid: verifyQrToken(pid, patient.qr_secret, signQrToken(pid, patient.qr_secret)),
    rawCiphertextPreview: {
      bloodGroup: clip(patient.blood_group),
      address: clip(patient.address),
      emergencyName: clip(patient.emergency_name),
      emergencyPhone: clip(patient.emergency_phone),
      conditions: clip(patient.medicalHistory?.conditions || null),
    },
    decryptedSummary: {
      bloodGroup: decryptField(patient.blood_group, pid),
      address: decryptField(patient.address, pid),
      emergencyName: decryptField(patient.emergency_name, pid),
      emergencyPhone: decryptField(patient.emergency_phone, pid),
      conditions: decryptField(patient.medicalHistory?.conditions || null, pid),
      surgeryDetails: decryptField(patient.medicalHistory?.surgery_details || null, pid),
    },
  };
}

/** Shared helper allowing Clinic Coordinators or Platform Director to reset a forgotten doctor password. */
export async function resetDoctorPasswordCore(
  doctorDbId: number,
  newPassword: string,
  performedBy: string,
  requiredClinicId?: number
) {
  if (!newPassword || newPassword.trim().length < 8) {
    return { success: false, error: "Temporary password must be at least 8 characters." };
  }

  const doctor = await prisma.doctor.findUnique({ where: { id: doctorDbId } });
  if (!doctor || (requiredClinicId && doctor.clinic_id !== requiredClinicId)) {
    return { success: false, error: "Physician record not found in your clinic." };
  }

  const hashedPassword = await hashPassword(newPassword.trim());
  await prisma.doctor.update({
    where: { id: doctorDbId },
    data: {
      password: hashedPassword,
      reset_code: null,
      reset_expiry: null,
    },
  });

  await logAuditEvent({
    clinicId: doctor.clinic_id,
    action: "DOCTOR_PASSWORD_RESET_BY_ADMIN",
    targetType: "Doctor",
    targetId: doctor.doctor_id,
    performedBy,
  });

  return {
    success: true,
    message: `Password updated for Dr. ${doctor.first_name} ${doctor.last_name}. Share the new password with them to sign in.`,
  };
}
