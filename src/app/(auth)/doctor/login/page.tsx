"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { loginDoctorAction, sendOtpAction, verifyOtpAndResetPasswordAction } from "@/actions/authActions";
import ClinicSelectField from "@/components/ClinicSelectField";
import { Lock, Mail, ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";

function DoctorLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialClinicSlug = searchParams.get("clinic");

  const [clinicId, setClinicId] = useState<number | "">("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [forgotMsg, setForgotMsg] = useState("");
  const [forgotErr, setForgotErr] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) {
      setError("Please select your clinic branch first.");
      return;
    }
    setError("");
    setLoading(true);

    const res = await loginDoctorAction({ clinicId, email, password });
    setLoading(false);

    if (res.success) {
      window.location.assign("/doctor/dashboard");
    } else {
      setError(res.error || "Sign in failed");
    }
  };

  const handleSendOtp = async () => {
    if (!clinicId) {
      setForgotErr("Please choose your clinic branch first.");
      return;
    }
    if (!resetEmail) {
      setForgotErr("Please enter your registered email");
      return;
    }
    setForgotErr("");
    setForgotLoading(true);
    const res = await sendOtpAction(resetEmail, "doctor", Number(clinicId));
    setForgotLoading(false);
    if (res.success) {
      setOtpSent(true);
      setForgotMsg(res.message || "Code sent.");
    } else {
      setForgotErr(res.error || "Failed to send OTP");
    }
  };

  const handleResetPassword = async () => {
    if (!otp || !newPassword || !clinicId) {
      setForgotErr("Please fill all fields");
      return;
    }
    setForgotErr("");
    setForgotLoading(true);
    const res = await verifyOtpAndResetPasswordAction(resetEmail, otp, newPassword, "doctor", Number(clinicId));
    setForgotLoading(false);
    if (res.success) {
      alert(res.message);
      setShowForgotModal(false);
      setOtpSent(false);
      setResetEmail("");
      setOtp("");
      setNewPassword("");
    } else {
      setForgotErr(res.error || "Reset failed");
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#faf9f6]">
      <div className="w-full max-w-md">
        <div className="medora-card p-8 sm:p-10 bg-white">
          <div className="space-y-1.5 mb-8">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#0f4c5c]">
              Clinician Access
            </p>
            <h2 className="font-display text-3xl text-[#14181f]">Physician Workspace</h2>
            <p className="text-xs text-[#5b616e]">
              Manage consultations, review encrypted charts, and issue prescriptions inside your clinic.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] flex items-start space-x-2.5 text-[#7f1d1d] text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <ClinicSelectField
              value={clinicId}
              onChange={setClinicId}
              initialSlug={initialClinicSlug}
            />

            <div>
              <label className="block text-xs font-semibold text-[#3b414d] mb-1.5">
                Clinic Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-2.5 w-4 h-4 text-[#8c929e]" />
                <input
                  type="email"
                  required
                  placeholder="doctor@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-[#14181f] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c] transition"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-semibold text-[#3b414d]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-xs text-[#0f4c5c] hover:underline font-medium"
                >
                  Reset password
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-2.5 w-4 h-4 text-[#8c929e]" />
                <input
                  type="password"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-[#14181f] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c] transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !clinicId}
              className="medora-btn-primary w-full !py-3 text-sm flex items-center justify-center space-x-2 disabled:opacity-70"
            >
              <span>{loading ? "Signing in..." : "Access Physician Console"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#e5e2da] text-center space-y-2.5 text-xs">
            <p className="text-[#5b616e]">
              Joining a clinic practice?{" "}
              <Link href="/doctor/register" className="text-[#0f4c5c] font-semibold hover:underline">
                Submit Physician Application
              </Link>
            </p>
            <Link href="/login" className="block text-[#5b616e] hover:text-[#14181f]">
              Return to Patient Sign In
            </Link>
          </div>
        </div>
      </div>

      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-[#14181f]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-[#e5e2da] shadow-xl space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-[#e5e2da]">
              <h3 className="font-semibold text-base text-[#14181f]">Physician Password Reset</h3>
              <button onClick={() => setShowForgotModal(false)} className="text-[#5b616e] text-xl font-bold">
                &times;
              </button>
            </div>
            {forgotErr && <p className="text-xs text-[#7f1d1d] bg-[#fef2f2] p-2.5 rounded border border-[#fecaca]">{forgotErr}</p>}
            {forgotMsg && <p className="text-xs text-[#0f4c5c] bg-[#e8f0ef] p-2.5 rounded flex items-center space-x-1"><CheckCircle2 className="w-4 h-4" /><span>{forgotMsg}</span></p>}
            {!otpSent ? (
              <div className="space-y-4">
                <p className="text-xs text-[#5b616e] leading-relaxed">
                  Enter your clinic email to receive an OTP, or ask your Clinic Coordinator / Admin to set a temporary password from their{" "}
                  <span className="font-semibold text-[#14181f]">Active Physicians</span> panel.
                </p>
                <input
                  type="email"
                  placeholder="doctor@example.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#d5d1c6] rounded-lg text-sm"
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={forgotLoading}
                  className="medora-btn-primary w-full !py-2.5 text-xs"
                >
                  {forgotLoading ? "Sending..." : "Send OTP"}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#d5d1c6] rounded-lg text-sm font-mono text-center tracking-widest"
                />
                <input
                  type="password"
                  placeholder="New password (min 8 characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#d5d1c6] rounded-lg text-sm"
                />
                <button
                  type="button"
                  onClick={handleResetPassword}
                  disabled={forgotLoading}
                  className="medora-btn-primary w-full !py-2.5 text-xs"
                >
                  {forgotLoading ? "Resetting..." : "Reset Password"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DoctorLoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#5b616e]">Loading physician login...</div>}>
      <DoctorLoginForm />
    </Suspense>
  );
}
