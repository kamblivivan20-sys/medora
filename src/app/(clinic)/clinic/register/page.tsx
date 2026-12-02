"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerClinicAction } from "@/actions/clinicActions";
import { Building2, AlertCircle, ShieldCheck, ArrowRight } from "lucide-react";

export default function ClinicRegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    clinicName: "",
    location: "",
    address: "",
    phone: "",
    email: "",
    hours: "Mon–Sat · 9:00 AM – 6:00 PM",
    managerName: "",
    managerEmail: "",
    managerPassword: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await registerClinicAction(formData);
    setLoading(false);

    if (res.success) {
      window.location.assign("/clinic/dashboard");
    } else {
      setError(res.error || "Could not launch clinic workspace.");
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-[#faf9f6]">
      <div className="max-w-3xl mx-auto">
        <div className="medora-card p-8 sm:p-12 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#e5e2da] pb-6 mb-8 gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#0f4c5c]">
                Self-Service Clinic Onboarding
              </p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#14181f] mt-1">
                Launch Your Clinic Workspace
              </h2>
              <p className="text-xs text-[#5b616e] mt-1">
                Set up an isolated medical practice portal with zero cross-clinic data mixing.
              </p>
            </div>
            <span className="inline-flex items-center space-x-1.5 text-[11px] font-medium text-[#0f4c5c] bg-[#e8f0ef] px-3 py-1 rounded-full w-fit">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Strict Tenant Isolation</span>
            </span>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] flex items-start space-x-3 text-[#7f1d1d] text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5b616e] border-b border-[#e5e2da] pb-2 flex items-center space-x-2">
                <Building2 className="w-3.5 h-3.5 text-[#0f4c5c]" />
                <span>1. Clinic Branch Identity</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Clinic Name *</label>
                  <input
                    type="text"
                    required
                    name="clinicName"
                    placeholder="e.g. Old Goa Clinic"
                    value={formData.clinicName}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">City / Locality *</label>
                  <input
                    type="text"
                    required
                    name="location"
                    placeholder="e.g. Old Goa"
                    value={formData.location}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Full Street Address *</label>
                <input
                  type="text"
                  required
                  name="address"
                  placeholder="Street, Landmark, Locality, PIN Code"
                  value={formData.address}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Desk Phone (10 digits) *</label>
                  <input
                    type="tel"
                    required
                    name="phone"
                    maxLength={10}
                    placeholder="9876543210"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Clinic Desk Email *</label>
                  <input
                    type="email"
                    required
                    name="email"
                    placeholder="desk@oldgoaclinic.in"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Consultation Hours *</label>
                  <input
                    type="text"
                    required
                    name="hours"
                    value={formData.hours}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5b616e] border-b border-[#e5e2da] pb-2">
                2. Clinic Coordinator Credentials
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Coordinator Full Name *</label>
                  <input
                    type="text"
                    required
                    name="managerName"
                    placeholder="Clinic Manager Name"
                    value={formData.managerName}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Coordinator Sign-In Email *</label>
                  <input
                    type="email"
                    required
                    name="managerEmail"
                    placeholder="manager@oldgoaclinic.in"
                    value={formData.managerEmail}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">
                  Coordinator Password (8+ chars, Uppercase, Lowercase, Number) *
                </label>
                <input
                  type="password"
                  required
                  name="managerPassword"
                  placeholder="Create strong clinic password"
                  value={formData.managerPassword}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="medora-btn-primary w-full !py-3.5 text-sm flex items-center justify-center space-x-2 disabled:opacity-60"
            >
              <span>{loading ? "Launching Clinic Workspace..." : "Create Clinic Workspace"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-[#5b616e]">
            Clinic already launched?{" "}
            <Link href="/clinic/login" className="text-[#0f4c5c] font-semibold hover:underline">
              Sign in to Clinic Coordinator Desk
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
