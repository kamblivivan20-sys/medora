"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { registerDoctorAction } from "@/actions/authActions";
import ClinicSelectField from "@/components/ClinicSelectField";
import { AlertCircle, CheckCircle2 } from "lucide-react";

function DoctorRegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialClinicSlug = searchParams.get("clinic");

  const [clinicId, setClinicId] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    dob: "",
    specialty: "General Physician",
    experience: "5 years",
    registrationNumber: "",
    email: "",
    personalMobile: "",
    fee: 500,
    password: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) {
      setError("Please select the clinic where you practice.");
      return;
    }
    setError("");
    setSuccessMsg("");
    setLoading(true);

    const res = await registerDoctorAction({ ...formData, clinicId });
    setLoading(false);

    if (res.success) {
      setSuccessMsg(res.message || "Application submitted.");
      setTimeout(() => {
        router.push("/doctor/login");
      }, 3000);
    } else {
      setError(res.error || "Failed to submit physician registration");
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-[#faf9f6]">
      <div className="max-w-2xl mx-auto">
        <div className="medora-card p-8 sm:p-12 bg-white">
          <div className="border-b border-[#e5e2da] pb-6 mb-8">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#0f4c5c]">
              Clinical Credentialing
            </p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#14181f] mt-1">
              Physician Application
            </h2>
            <p className="text-xs text-[#5b616e] mt-1">
              Select the clinic branch you are applying to join and submit your credentials for clinic approval.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] flex items-start space-x-3 text-[#7f1d1d] text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-6 p-4 rounded-xl bg-[#e8f0ef] border border-[#cbdcdc] flex items-start space-x-3 text-[#0f4c5c] text-xs">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Application Received</p>
                <p>{successMsg} Redirecting...</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <ClinicSelectField
              value={clinicId}
              onChange={setClinicId}
              initialSlug={initialClinicSlug}
              label="Applying to Clinic Branch *"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">First Name *</label>
                <input
                  type="text"
                  required
                  name="firstName"
                  placeholder="First name"
                  value={formData.firstName}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Last Name *</label>
                <input
                  type="text"
                  required
                  name="lastName"
                  placeholder="Last name"
                  value={formData.lastName}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Specialty *</label>
                <select
                  name="specialty"
                  value={formData.specialty}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                >
                  <option value="General Physician">General Physician</option>
                  <option value="Cardiologist">Cardiologist</option>
                  <option value="Dermatologist">Dermatologist</option>
                  <option value="ENT Specialist">ENT Specialist</option>
                  <option value="Orthopedic">Orthopedic</option>
                  <option value="Pediatrician">Pediatrician</option>
                  <option value="Neurologist">Neurologist</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Experience *</label>
                <input
                  type="text"
                  required
                  name="experience"
                  placeholder="e.g. 8 years"
                  value={formData.experience}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Date of Birth *</label>
                <input
                  type="date"
                  required
                  name="dob"
                  value={formData.dob}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Medical License Reg No *</label>
                <input
                  type="text"
                  required
                  name="registrationNumber"
                  placeholder="MCI-2026-..."
                  value={formData.registrationNumber}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Professional Email *</label>
                <input
                  type="email"
                  required
                  name="email"
                  placeholder="doctor@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  name="personalMobile"
                  maxLength={10}
                  placeholder="9876543210"
                  value={formData.personalMobile}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Consultation Fee (INR ₹) *</label>
                <input
                  type="number"
                  required
                  name="fee"
                  min={0}
                  value={formData.fee}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">Password (min 8 chars) *</label>
                <input
                  type="password"
                  required
                  name="password"
                  placeholder="Enter strong password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !clinicId}
              className="medora-btn-primary w-full !py-3.5 text-sm disabled:opacity-60"
            >
              {loading ? "Submitting Application..." : "Submit Application"}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-[#5b616e]">
            Already approved?{" "}
            <Link href="/doctor/login" className="text-[#0f4c5c] font-semibold hover:underline">
              Sign in to Physician Workspace
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function DoctorRegisterPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#5b616e]">Loading application form...</div>}>
      <DoctorRegisterForm />
    </Suspense>
  );
}
