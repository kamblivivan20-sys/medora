"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginClinicAction } from "@/actions/clinicActions";
import { Building2, Lock, Mail, ArrowRight, AlertCircle } from "lucide-react";

export default function ClinicLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await loginClinicAction({ email, password });
    setLoading(false);

    if (res.success) {
      window.location.assign("/clinic/dashboard");
    } else {
      setError(res.error || "Sign in failed");
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#faf9f6]">
      <div className="w-full max-w-md">
        <div className="medora-card p-8 sm:p-10 bg-white">
          <div className="space-y-1.5 mb-8">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#0f4c5c] flex items-center space-x-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>Clinic Coordinator Access</span>
            </p>
            <h2 className="font-display text-3xl text-[#14181f]">Clinic Desk Portal</h2>
            <p className="text-xs text-[#5b616e]">
              Manage your clinic’s physicians, patient records, appointments, and isolated activity feed.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] flex items-start space-x-2.5 text-[#7f1d1d] text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#3b414d] mb-1.5">
                Coordinator Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-2.5 w-4 h-4 text-[#8c929e]" />
                <input
                  type="email"
                  required
                  placeholder="manager@yourclinic.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-[#14181f] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c] transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3b414d] mb-1.5">
                Password
              </label>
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
              disabled={loading}
              className="medora-btn-primary w-full !py-3 text-sm flex items-center justify-center space-x-2 disabled:opacity-70"
            >
              <span>{loading ? "Signing in..." : "Open Clinic Console"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#e5e2da] text-center space-y-2.5 text-xs">
            <p className="text-[#5b616e]">
              Setting up a new clinic branch?{" "}
              <Link href="/clinic/register" className="text-[#0f4c5c] font-semibold hover:underline">
                Launch Clinic Workspace
              </Link>
            </p>
            <Link href="/login" className="block text-[#5b616e] hover:text-[#14181f]">
              Return to Patient Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
