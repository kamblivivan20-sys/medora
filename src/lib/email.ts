import nodemailer, { type SendMailOptions } from "nodemailer";

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  connectionTimeout: 4000,
  greetingTimeout: 4000,
  socketTimeout: 5000,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/** Escape user-supplied text before putting it in email HTML (blocks injected links/markup). */
function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Safe single-line text for From-name and Subject headers. */
function headerText(value: unknown): string {
  return String(value ?? "").replace(/[\r\n"<>]/g, " ").slice(0, 120);
}

async function sendMailSafe(mailOptions: SendMailOptions) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return { success: false, skipped: true };
  }
  try {
    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (err) {
    console.error("Email send error:", err);
    return { success: false, error: err };
  }
}

export async function sendWelcomePatientEmail(
  to: string,
  name: string,
  patientId: string,
  clinicName = "Medora Clinic"
) {
  return sendMailSafe({
    from: `"${headerText(clinicName)}" <${process.env.EMAIL_USER}>`,
    to,
    subject: `Welcome to ${headerText(clinicName)} - Your Patient ID`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #0f4c5c;">Hello ${esc(name)},</h2>
        <p>Your registration with <strong>${esc(clinicName)}</strong> is complete.</p>
        <div style="background-color: #f6f5f0; padding: 15px; border-left: 4px solid #0f4c5c; margin: 20px 0;">
          <p style="margin: 0; font-size: 13px; color: #555;">Your Patient ID:</p>
          <h3 style="margin: 5px 0; color: #0f4c5c; font-family: monospace; letter-spacing: 1px;">${esc(patientId)}</h3>
        </div>
        <p>Your clinical profile is end-to-end encrypted and strictly isolated to ${esc(clinicName)}. Keep this ID handy for consultations and emergency passes.</p>
        <p style="color: #888; font-size: 13px;">${esc(clinicName)} Care Team</p>
      </div>
    `,
  });
}

export async function sendResetOtpEmail(to: string, otp: string) {
  return sendMailSafe({
    from: `"Medora Platform" <${process.env.EMAIL_USER}>`,
    to,
    subject: "Verification Code - Medora Clinic Account",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #0f4c5c;">Password Reset Verification</h2>
        <p>Use the one-time code below to reset your password:</p>
        <div style="text-align: center; margin: 25px 0;">
          <span style="display: inline-block; font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 12px 24px; background: #f0ede6; color: #0f4c5c; border-radius: 6px;">${esc(otp)}</span>
        </div>
        <p style="color: #666; font-size: 13px;">Valid for 10 minutes.</p>
      </div>
    `,
  });
}

export async function sendDoctorApprovalEmail(
  to: string,
  doctorName: string,
  clinicName = "Medora Clinic"
) {
  return sendMailSafe({
    from: `"${headerText(clinicName)}" <${process.env.EMAIL_USER}>`,
    to,
    subject: `${headerText(clinicName)} - Physician Onboarding Approved`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #0f4c5c;">Registration Approved</h2>
        <p>Dear Dr. ${esc(doctorName)},</p>
        <p>Your medical credentials have been verified and approved by <strong>${esc(clinicName)}</strong>.</p>
        <p>You may now sign in to the Physician Portal under ${esc(clinicName)} using your email and password.</p>
        <p style="color: #888; font-size: 13px;">${esc(clinicName)}</p>
      </div>
    `,
  });
}

export async function sendAppointmentEmail(
  to: string,
  patientName: string,
  doctorName: string,
  date: string,
  time: string,
  type: "confirmed" | "rescheduled",
  clinicName = "Medora Clinic"
) {
  const isReschedule = type === "rescheduled";
  const subject = isReschedule
    ? `Appointment Rescheduled - ${headerText(clinicName)}`
    : `Appointment Confirmed - ${headerText(clinicName)}`;

  return sendMailSafe({
    from: `"${headerText(clinicName)}" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #0f4c5c;">Appointment ${isReschedule ? "Rescheduled" : "Confirmed"}</h2>
        <p>Hello ${esc(patientName)},</p>
        <p>Your visit at <strong>${esc(clinicName)}</strong> with <b>Dr. ${esc(doctorName)}</b> has been ${isReschedule ? "rescheduled" : "confirmed"}.</p>
        <div style="background-color: #f6f5f0; padding: 15px; border-radius: 6px; margin: 20px 0;">
          <p style="margin: 4px 0;"><strong>Date:</strong> ${esc(date)}</p>
          <p style="margin: 4px 0;"><strong>Time:</strong> ${esc(time)}</p>
          <p style="margin: 4px 0;"><strong>Physician:</strong> Dr. ${esc(doctorName)}</p>
        </div>
        <p>Please arrive 10 minutes prior to your scheduled time.</p>
        <p style="color: #888; font-size: 13px;">${esc(clinicName)}</p>
      </div>
    `,
  });
}

export async function sendDoctorFollowupMessageEmail(
  to: string,
  patientName: string,
  _doctorMessage: string,
  clinicName = "Medora Clinic"
) {
  return sendMailSafe({
    from: `"${headerText(clinicName)}" <${process.env.EMAIL_USER}>`,
    to,
    subject: `Clinical Follow-Up Update - ${headerText(clinicName)}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #0f4c5c;">Physician Follow-Up Response</h2>
        <p>Hello ${esc(patientName)},</p>
        <p>A physician at <strong>${esc(clinicName)}</strong> has replied to your follow-up inquiry.</p>
        <p>For your privacy the reply is not included in this email. Please sign in to your patient dashboard to read it.</p>
        <p style="color: #888; font-size: 13px;">${esc(clinicName)}</p>
      </div>
    `,
  });
}
