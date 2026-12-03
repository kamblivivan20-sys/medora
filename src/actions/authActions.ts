"use server";

import prisma from "@/lib/prisma";
import { isAdminIpAllowed } from "@/lib/adminAccess";
import {
  hashPassword,
  comparePassword,
  setSessionCookie,
  clearSession,
  getSession,
} from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import {
  patientRegisterSchema,
  patientLoginSchema,
  doctorRegisterSchema,
  doctorLoginSchema,
  adminLoginSchema,
} from "@/lib/validations";
import { sendWelcomePatientEmail, sendResetOtpEmail } from "@/lib/email";
import {
  encryptField,
  unwrapClientPayload,
  verifyVaultAccessKey,
} from "@/lib/crypto";
import crypto from "crypto";
import { headers } from "next/headers";
import { checkRateLimit, resetRateLimit } from "@/lib/rateLimit";

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

async function getClientIp(): Promise<string> {
  try {
    const headerList = await headers();
    // Railway's edge sets X-Real-IP and visitors cannot fake it, so prefer it
    const real = headerList.get("x-real-ip");
    if (real) return real.trim();
    const forwarded = headerList.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0].trim();
    return "client-local";
  } catch {
    return "client-local";
  }
}

export async function registerPatientAction(rawInput: Record<string, unknown>) {
  try {
    const regLimit = checkRateLimit(`register-patient:${await getClientIp()}`, {
      maxAttempts: 5,
      windowMs: 60 * 60 * 1000,
      blockDurationMs: 60 * 60 * 1000,
    });
    if (!regLimit.allowed) {
      return { success: false, error: "Too many sign-ups from this network. Please try again later." };
    }

    const unwrappedAddress =
      typeof rawInput.address === "string" ? unwrapClientPayload(rawInput.address) : rawInput.address;
    const unwrappedEmergencyName =
      typeof rawInput.emergencyName === "string"
        ? unwrapClientPayload(rawInput.emergencyName)
        : rawInput.emergencyName;
    const unwrappedEmergencyPhone =
      typeof rawInput.emergencyPhone === "string"
        ? unwrapClientPayload(rawInput.emergencyPhone)
        : rawInput.emergencyPhone;

    const parsed = patientRegisterSchema.safeParse({
      ...rawInput,
      address: unwrappedAddress,
      emergencyName: unwrappedEmergencyName,
      emergencyPhone: unwrappedEmergencyPhone,
    });

    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const {
      clinicId,
      name,
      gender,
      bloodGroup,
      dob,
      age,
      phone,
      email,
      address,
      password,
      emergencyName,
      relationship,
      emergencyPhone,
    } = parsed.data;

    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId } });
    if (!clinic) {
      return { success: false, error: "Selected clinic does not exist." };
    }

    const existingPatient = await prisma.patient.findFirst({
      where: {
        clinic_id: clinic.id,
        OR: [{ email }, { phone }],
      },
    });

    if (existingPatient) {
      return {
        success: false,
        error:
          existingPatient.email === email
            ? `This email is already registered with ${clinic.name}`
            : `This phone number is already registered with ${clinic.name}`,
      };
    }

    const randomSuffix = crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
    const patientId = `PAT-${randomSuffix}`;
    const qrSecret = crypto.randomBytes(16).toString("hex");
    const hashedPassword = await hashPassword(password);

    const newPatient = await prisma.patient.create({
      data: {
        clinic_id: clinic.id,
        patientId,
        qr_secret: qrSecret,
        full_name: name,
        gender,
        blood_group: encryptField(bloodGroup, patientId),
        dob: new Date(dob),
        age,
        phone,
        email,
        address: encryptField(address, patientId),
        password: hashedPassword,
        emergency_name: encryptField(emergencyName, patientId),
        relationship,
        emergency_phone: encryptField(emergencyPhone, patientId),
      },
    });

    await prisma.medicalHistory.create({
      data: {
        patient_id: patientId,
        name,
        age,
        blood_group: encryptField(bloodGroup, patientId),
        address: encryptField(address, patientId),
        phone,
        birth_date: new Date(dob),
      },
    });

    await logAuditEvent({
      clinicId: clinic.id,
      action: "PATIENT_E2EE_ENROLLED",
      targetType: "Patient",
      targetId: patientId,
      performedBy: patientId,
      ipAddress: await getClientIp(),
    });

    await sendWelcomePatientEmail(email, name, patientId, clinic.name);

    await setSessionCookie({
      id: newPatient.id,
      publicId: patientId,
      name,
      email,
      role: "patient",
      clinicId: clinic.id,
      clinicCode: clinic.clinic_code,
      clinicSlug: clinic.slug,
      clinicName: clinic.name,
      clinicLocation: clinic.location,
      clinicAddress: clinic.address,
      clinicPhone: clinic.phone,
      clinicHours: clinic.hours,
    });

    return { success: true, patientId, clinicName: clinic.name };
  } catch (err: unknown) {
    console.error("registerPatientAction error:", err);
    return { success: false, error: "Registration failed. Please verify your details and try again." };
  }
}

export async function loginPatientAction(data: unknown) {
  try {
    const ip = await getClientIp();
    const rateLimitKey = `login-patient:${ip}`;
    const limit = checkRateLimit(rateLimitKey, {
      maxAttempts: 5,
      windowMs: 5 * 60 * 1000,
      blockDurationMs: 10 * 60 * 1000,
    });

    if (!limit.allowed) {
      return {
        success: false,
        error: `Security Cooldown: Too many attempts. Wait ${Math.ceil((limit.retryAfterSeconds || 60) / 60)} minutes.`,
      };
    }

    const parsed = patientLoginSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const { clinicId, loginId, password } = parsed.data;

    // Per-account limit as well as per-IP, so faking the X-Forwarded-For header can't bypass it
    const accountKey = `login-patient-acct:${clinicId}:${loginId.trim().toLowerCase()}`;
    const acctLimit = checkRateLimit(accountKey, {
      maxAttempts: 8,
      windowMs: 15 * 60 * 1000,
      blockDurationMs: 15 * 60 * 1000,
    });
    if (!acctLimit.allowed) {
      return { success: false, error: "Too many attempts for this account. Please wait 15 minutes." };
    }

    const patient = await prisma.patient.findFirst({
      where: {
        clinic_id: clinicId,
        OR: [{ email: loginId }, { phone: loginId }, { patientId: loginId }],
      },
      include: { clinic: true },
    });

    if (!patient) {
      await logAuditEvent({
        clinicId,
        action: "PATIENT_LOGIN_FAILED",
        targetType: "Session",
        targetId: loginId,
        performedBy: "UNKNOWN",
        ipAddress: ip,
      });
      return { success: false, error: "Invalid login details or password" };
    }

    const isMatch = await comparePassword(password, patient.password);
    if (!isMatch) {
      await logAuditEvent({
        clinicId: patient.clinic_id,
        action: "PATIENT_LOGIN_FAILED",
        targetType: "Session",
        targetId: patient.patientId,
        performedBy: "UNKNOWN",
        ipAddress: ip,
      });
      return { success: false, error: "Invalid login details or password" };
    }

    resetRateLimit(rateLimitKey);
    resetRateLimit(accountKey);

    await setSessionCookie({
      id: patient.id,
      publicId: patient.patientId,
      name: patient.full_name,
      email: patient.email,
      role: "patient",
      clinicId: patient.clinic.id,
      clinicCode: patient.clinic.clinic_code,
      clinicSlug: patient.clinic.slug,
      clinicName: patient.clinic.name,
      clinicLocation: patient.clinic.location,
      clinicAddress: patient.clinic.address,
      clinicPhone: patient.clinic.phone,
      clinicHours: patient.clinic.hours,
    });

    await logAuditEvent({
      clinicId: patient.clinic_id,
      action: "PATIENT_SIGNIN",
      targetType: "Session",
      targetId: patient.patientId,
      performedBy: patient.patientId,
      ipAddress: ip,
    });

    return {
      success: true,
      name: patient.full_name,
      patientId: patient.patientId,
      clinicName: patient.clinic.name,
    };
  } catch (err: unknown) {
    console.error("loginPatientAction error:", err);
    return { success: false, error: "Login failed. Please verify credentials." };
  }
}

export async function registerDoctorAction(data: unknown) {
  try {
    const regLimit = checkRateLimit(`register-doctor:${await getClientIp()}`, {
      maxAttempts: 5,
      windowMs: 60 * 60 * 1000,
      blockDurationMs: 60 * 60 * 1000,
    });
    if (!regLimit.allowed) {
      return { success: false, error: "Too many applications from this network. Please try again later." };
    }

    const parsed = doctorRegisterSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const d = parsed.data;
    const clinic = await prisma.clinic.findUnique({ where: { id: d.clinicId } });
    if (!clinic) {
      return { success: false, error: "Selected clinic does not exist." };
    }

    const [existingDoctor, existingPending] = await Promise.all([
      prisma.doctor.findFirst({
        where: {
          clinic_id: clinic.id,
          OR: [
            { email: d.email },
            { mobile: d.personalMobile },
            { registration_number: d.registrationNumber },
          ],
        },
      }),
      prisma.pendingDoctor.findFirst({
        where: {
          clinic_id: clinic.id,
          OR: [
            { email: d.email },
            { mobile: d.personalMobile },
            { registration_number: d.registrationNumber },
          ],
        },
      }),
    ]);

    if (existingDoctor || existingPending) {
      return {
        success: false,
        error: `Physician with this Email, Mobile, or Registration Number already exists at ${clinic.name}.`,
      };
    }

    const docSuffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const doctorId = `DOC-${d.specialty.substring(0, 3).toUpperCase()}-${docSuffix}`;
    const hashedPassword = await hashPassword(d.password);

    await prisma.pendingDoctor.create({
      data: {
        clinic_id: clinic.id,
        doctor_id: doctorId,
        first_name: d.firstName,
        last_name: d.lastName,
        dob: new Date(d.dob),
        specialty: d.specialty,
        experience: d.experience,
        registration_number: d.registrationNumber,
        email: d.email,
        password: hashedPassword,
        consultation_fee: d.fee,
        mobile: d.personalMobile,
        status: "pending",
      },
    });

    await logAuditEvent({
      clinicId: clinic.id,
      action: "DOCTOR_APPLICATION_SUBMITTED",
      targetType: "PendingDoctor",
      targetId: doctorId,
      performedBy: doctorId,
      ipAddress: await getClientIp(),
    });

    return {
      success: true,
      message: `Application sent to ${clinic.name} for credential review.`,
    };
  } catch (err: unknown) {
    console.error("registerDoctorAction error:", err);
    return { success: false, error: "Failed to submit application." };
  }
}

export async function loginDoctorAction(data: unknown) {
  try {
    const ip = await getClientIp();
    const rateLimitKey = `login-doctor:${ip}`;
    const limit = checkRateLimit(rateLimitKey, {
      maxAttempts: 5,
      windowMs: 5 * 60 * 1000,
      blockDurationMs: 10 * 60 * 1000,
    });

    if (!limit.allowed) {
      return {
        success: false,
        error: `Security Cooldown: Too many attempts. Wait ${Math.ceil((limit.retryAfterSeconds || 60) / 60)} minutes.`,
      };
    }

    const parsed = doctorLoginSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const { clinicId, email, password } = parsed.data;

    const accountKey = `login-doctor-acct:${clinicId}:${email.trim().toLowerCase()}`;
    const acctLimit = checkRateLimit(accountKey, {
      maxAttempts: 8,
      windowMs: 15 * 60 * 1000,
      blockDurationMs: 15 * 60 * 1000,
    });
    if (!acctLimit.allowed) {
      return { success: false, error: "Too many attempts for this account. Please wait 15 minutes." };
    }

    const doctor = await prisma.doctor.findFirst({
      where: { clinic_id: clinicId, email },
      include: { clinic: true },
    });

    if (!doctor) {
      const isPending = await prisma.pendingDoctor.findFirst({
        where: { clinic_id: clinicId, email },
      });
      if (isPending) {
        return {
          success: false,
          error: "Your physician application is awaiting approval from your clinic.",
        };
      }
      return { success: false, error: "Invalid credentials" };
    }

    const isMatch = await comparePassword(password, doctor.password);
    if (!isMatch) {
      await logAuditEvent({
        clinicId: doctor.clinic_id,
        action: "DOCTOR_LOGIN_FAILED",
        targetType: "Session",
        targetId: doctor.doctor_id,
        performedBy: "UNKNOWN",
        ipAddress: ip,
      });
      return { success: false, error: "Invalid credentials" };
    }

    resetRateLimit(rateLimitKey);
    resetRateLimit(accountKey);

    await setSessionCookie({
      id: doctor.id,
      publicId: doctor.doctor_id,
      name: `Dr. ${doctor.first_name} ${doctor.last_name}`,
      email: doctor.email,
      role: "doctor",
      clinicId: doctor.clinic.id,
      clinicCode: doctor.clinic.clinic_code,
      clinicSlug: doctor.clinic.slug,
      clinicName: doctor.clinic.name,
      clinicLocation: doctor.clinic.location,
      clinicAddress: doctor.clinic.address,
      clinicPhone: doctor.clinic.phone,
      clinicHours: doctor.clinic.hours,
    });

    await logAuditEvent({
      clinicId: doctor.clinic_id,
      action: "DOCTOR_SIGNIN",
      targetType: "Session",
      targetId: doctor.doctor_id,
      performedBy: doctor.doctor_id,
      ipAddress: ip,
    });

    return {
      success: true,
      doctor: {
        name: `Dr. ${doctor.first_name} ${doctor.last_name}`,
        specialty: doctor.specialty,
        regNo: doctor.registration_number,
        clinicName: doctor.clinic.name,
      },
    };
  } catch (err: unknown) {
    console.error("loginDoctorAction error:", err);
    return { success: false, error: "Doctor login failed" };
  }
}

export async function loginAdminAction(data: unknown) {
  try {
    const ip = await getClientIp();
    if (!isAdminIpAllowed(ip)) {
      await logAuditEvent({
        action: "VAULT_BLOCKED_IP",
        targetType: "AdminVault",
        targetId: "login",
        performedBy: "UNKNOWN",
        ipAddress: ip,
      });
      return { success: false, error: "Access denied" };
    }
    const rateLimitKey = `login-vault-admin:${ip}`;
    const limit = checkRateLimit(rateLimitKey, {
      maxAttempts: 3,
      windowMs: 15 * 60 * 1000,
      blockDurationMs: 30 * 60 * 1000,
    });

    if (!limit.allowed) {
      return {
        success: false,
        error: `Vault Locked: Too many failed attempts. Wait ${Math.ceil((limit.retryAfterSeconds || 60) / 60)} minutes.`,
      };
    }

    const parsed = adminLoginSchema.safeParse(data);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    const { username, password, accessKey } = parsed.data;

    if (!verifyVaultAccessKey(accessKey)) {
      await logAuditEvent({
        action: "VAULT_INVALID_KEY_ATTEMPT",
        targetType: "AdminVault",
        targetId: username,
        performedBy: "UNKNOWN",
        ipAddress: ip,
      });
      return { success: false, error: "Access denied" };
    }

    const admin = await prisma.admin.findUnique({ where: { username } });
    if (!admin || !(await comparePassword(password, admin.password))) {
      await logAuditEvent({
        action: "VAULT_BAD_CREDENTIALS",
        targetType: "AdminVault",
        targetId: username,
        performedBy: "UNKNOWN",
        ipAddress: ip,
      });
      return { success: false, error: "Access denied" };
    }

    resetRateLimit(rateLimitKey);

    await logAuditEvent({
      action: "ADMIN_VAULT_SIGNIN",
      targetType: "AdminVault",
      targetId: admin.username,
      performedBy: admin.username,
      ipAddress: ip,
    });

    // New login signs out any other director session (other browser / device)
    const sid = crypto.randomBytes(24).toString("hex");
    await prisma.admin.update({ where: { id: admin.id }, data: { session_id: sid } });

    await setSessionCookie({
      id: admin.id,
      sid,
      publicId: "DIRECTOR",
      name: "Platform Director",
      email: "director@medora.internal",
      role: "admin",
      clinicName: "All Clinics",
      clinicLocation: "Platform Vault",
    });

    return { success: true };
  } catch (err: unknown) {
    console.error("loginAdminAction error:", err);
    return { success: false, error: "Authentication failed" };
  }
}

export async function sendOtpAction(email: string, role: "patient" | "doctor", clinicId: number) {
  try {
    const ip = await getClientIp();
    const rateLimitKey = `send-otp:${ip}`;
    const limit = checkRateLimit(rateLimitKey, {
      maxAttempts: 3,
      windowMs: 10 * 60 * 1000,
      blockDurationMs: 15 * 60 * 1000,
    });

    if (!limit.allowed) {
      return {
        success: false,
        error: "Too many reset requests. Please wait 15 minutes.",
      };
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const expiry = new Date(Date.now() + 10 * 60 * 1000);

    if (role === "patient") {
      const patient = await prisma.patient.findFirst({ where: { clinic_id: clinicId, email } });
      if (!patient) return { success: false, error: "Email not registered in this clinic" };
      await prisma.patient.update({
        where: { id: patient.id },
        data: { reset_code: otp, reset_expiry: expiry },
      });
    } else {
      const doctor = await prisma.doctor.findFirst({ where: { clinic_id: clinicId, email } });
      if (!doctor) return { success: false, error: "Doctor email not registered in this clinic" };
      await prisma.doctor.update({
        where: { id: doctor.id },
        data: { reset_code: otp, reset_expiry: expiry },
      });
    }

    const mailRes = await sendResetOtpEmail(email, otp);
    if (!mailRes.success) {
      return {
        success: false,
        error:
          "Email delivery is not configured on this server. Please contact your Clinic Coordinator Desk (or Platform Admin) to reset your password directly.",
      };
    }
    await logAuditEvent({
      clinicId,
      action: "OTP_RESET_REQUESTED",
      targetType: role === "patient" ? "Patient" : "Doctor",
      targetId: email,
      performedBy: email,
      ipAddress: ip,
    });
    return { success: true, message: "6-digit OTP code sent to your email" };
  } catch (err: unknown) {
    console.error("sendOtpAction error:", err);
    return { success: false, error: "Failed to send OTP email" };
  }
}

export async function verifyOtpAndResetPasswordAction(
  email: string,
  otp: string,
  newPassword: string,
  role: "patient" | "doctor",
  clinicId: number
) {
  try {
    // Block brute-forcing the 6-digit code: 5 wrong guesses per email locks it for 15 minutes
    const ip = await getClientIp();
    const verifyLimit = checkRateLimit(`verify-otp:${role}:${clinicId}:${email.toLowerCase()}`, {
      maxAttempts: 5,
      windowMs: 10 * 60 * 1000,
      blockDurationMs: 15 * 60 * 1000,
    });
    const ipLimit = checkRateLimit(`verify-otp-ip:${ip}`, {
      maxAttempts: 20,
      windowMs: 10 * 60 * 1000,
      blockDurationMs: 15 * 60 * 1000,
    });
    if (!verifyLimit.allowed || !ipLimit.allowed) {
      return { success: false, error: "Too many attempts. Please request a new code in 15 minutes." };
    }

    if (newPassword.length < 8) {
      return { success: false, error: "New password must be at least 8 characters" };
    }

    const hashedPassword = await hashPassword(newPassword);

    if (role === "patient") {
      const patient = await prisma.patient.findFirst({ where: { clinic_id: clinicId, email } });
      if (!patient || !patient.reset_code || !safeEqual(patient.reset_code, otp)) {
        return { success: false, error: "Invalid OTP code" };
      }
      if (!patient.reset_expiry || new Date() > new Date(patient.reset_expiry)) {
        return { success: false, error: "OTP code has expired (valid 10 mins)" };
      }

      await prisma.patient.update({
        where: { id: patient.id },
        data: { password: hashedPassword, reset_code: null, reset_expiry: null },
      });
    } else {
      const doctor = await prisma.doctor.findFirst({ where: { clinic_id: clinicId, email } });
      if (!doctor || !doctor.reset_code || !safeEqual(doctor.reset_code, otp)) {
        return { success: false, error: "Invalid OTP code" };
      }
      if (!doctor.reset_expiry || new Date() > new Date(doctor.reset_expiry)) {
        return { success: false, error: "OTP code has expired (valid 10 mins)" };
      }

      await prisma.doctor.update({
        where: { id: doctor.id },
        data: { password: hashedPassword, reset_code: null, reset_expiry: null },
      });
    }

    await logAuditEvent({
      clinicId,
      action: "PASSWORD_RESET_COMPLETED",
      targetType: role === "patient" ? "Patient" : "Doctor",
      targetId: email,
      performedBy: email,
    });

    return { success: true, message: "Password updated successfully! Please sign in." };
  } catch (err: unknown) {
    console.error("verifyOtpAndResetPasswordAction error:", err);
    return { success: false, error: "Failed to reset password" };
  }
}

export async function logoutAction() {
  const session = await getSession();
  if (session) {
    await logAuditEvent({
      clinicId: session.clinicId ?? null,
      action: "USER_SIGNOUT",
      targetType: "Session",
      targetId: session.publicId,
      performedBy: session.publicId,
    });
    if (session.role === "admin") {
      await prisma.admin.updateMany({ where: { id: session.id }, data: { session_id: null } }).catch(() => {});
    }
  }
  await clearSession();
  return { success: true };
}
