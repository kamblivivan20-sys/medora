"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { registerPatientAction } from "@/actions/authActions";
import { encryptClientPayload } from "@/lib/e2ee-client";
import ClinicSelectField from "@/components/ClinicSelectField";
import { Lock, AlertCircle } from "lucide-react";

function PatientRegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialClinicSlug = searchParams.get("clinic");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [clinicId, setClinicId] = useState<number | "">("");

  const [formData, setFormData] = useState({
    name: "",
    gender: "",
    bloodGroup: "",
    dob: "",
    age: 25,
    phone: "",
    email: "",
    address: "",
    password: "",
    emergencyName: "",
    relationship: "Spouse",
    emergencyPhone: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleDobChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const dobValue = e.target.value;
    let calculatedAge = 25;
    if (dobValue) {
      const birth = new Date(dobValue);
      const today = new Date();
      calculatedAge = today.getFullYear() - birth.getFullYear();
    }
    setFormData((prev) => ({ ...prev, dob: dobValue, age: Math.max(0, calculatedAge) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) {
      setError("Please select your clinic branch first.");
      return;
    }
    setError("");
    setLoading(true);

    const [encAddress, encEmergencyName, encEmergencyPhone] = await Promise.all([
      encryptClientPayload(formData.address),
      encryptClientPayload(formData.emergencyName),
      encryptClientPayload(formData.emergencyPhone),
    ]);

    const res = await registerPatientAction({
      ...formData,
      clinicId,
      address: encAddress,
      emergencyName: encEmergencyName,
      emergencyPhone: encEmergencyPhone,
    });

    setLoading(false);

    if (res.success) {
      alert(`Registration Complete at ${res.clinicName}.\nYour Patient ID is: ${res.patientId}`);
      window.location.assign("/patient/dashboard");
    } else {
      setError(res.error || "Registration failed. Check all fields.");
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-[#faf9f6]">
      <div className="max-w-3xl mx-auto">
        <div className="medora-card p-8 sm:p-12 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#e5e2da] pb-6 mb-8 gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#0f4c5c]">
                New Patient Intake
              </p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#14181f] mt-1">
                Patient Registration
              </h2>
            </div>
            <span className="inline-flex items-center space-x-1.5 text-[11px] font-medium text-[#0f4c5c] bg-[#e8f0ef] px-3 py-1 rounded-full w-fit">
              <Lock className="w-3 h-3" />
              <span>Browser E2EE Enabled</span>
            </span>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] flex items-start space-x-3 text-[#7f1d1d] text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5b616e] border-b border-[#e5e2da] pb-2">
                0. Select Your Clinic
              </h3>
              <ClinicSelectField
                value={clinicId}
                onChange={setClinicId}
                initialSlug={initialClinicSlug}
                label="Clinic Branch (records stay strictly within this clinic) *"
              />
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5b616e] border-b border-[#e5e2da] pb-2">
                1. Personal Identity
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    name="name"
                    placeholder="e.g. Rahul Sharma"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Gender *</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    required
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  >
                    <option value="" disabled>Select…</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Blood Group *</label>
                  <select
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleChange}
                    required
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm font-semibold text-[#a61b1b] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  >
                    <option value="" disabled>Select…</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                    <option value="Unknown">I don&apos;t know</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Date of Birth *</label>
                  <input
                    type="date"
                    required
                    name="dob"
                    value={formData.dob}
                    onChange={handleDobChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Age</label>
                  <input
                    type="number"
                    readOnly
                    name="age"
                    value={formData.age}
                    className="w-full px-3.5 py-2.5 bg-[#f2f0ea] border border-[#e5e2da] rounded-lg text-sm text-[#5b616e]"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5b616e] border-b border-[#e5e2da] pb-2">
                2. Contact & Vault Security
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Mobile Number (10 digits) *</label>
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
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    name="email"
                    placeholder="name@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">
                  Residential Address * <span className="text-[10px] text-[#0f4c5c]">(Encrypted in browser)</span>
                </label>
                <textarea
                  required
                  name="address"
                  rows={2}
                  placeholder="House/Street, Landmark, City, PIN"
                  value={formData.address}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3b414d] mb-1">
                  Password (8+ chars, Uppercase, Lowercase, Number) *
                </label>
                <input
                  type="password"
                  required
                  name="password"
                  placeholder="Create a strong password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5b616e] border-b border-[#e5e2da] pb-2">
                3. Emergency Contact <span className="text-[10px] text-[#0f4c5c] lowercase font-normal">(encrypted on badge)</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Contact Name *</label>
                  <input
                    type="text"
                    required
                    name="emergencyName"
                    placeholder="Full name"
                    value={formData.emergencyName}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Relationship *</label>
                  <select
                    name="relationship"
                    value={formData.relationship}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  >
                    <option value="Spouse">Spouse</option>
                    <option value="Parent">Parent</option>
                    <option value="Child">Child</option>
                    <option value="Sibling">Sibling</option>
                    <option value="Friend">Friend</option>
                    <option value="Guardian">Guardian</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3b414d] mb-1">Emergency Phone *</label>
                  <input
                    type="tel"
                    required
                    name="emergencyPhone"
                    maxLength={10}
                    placeholder="9876543210"
                    value={formData.emergencyPhone}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !clinicId}
              className="medora-btn-primary w-full !py-3.5 text-sm disabled:opacity-60"
            >
              {loading ? "Encrypting & Enrolling..." : "Complete Encrypted Registration"}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-[#5b616e]">
            Already registered?{" "}
            <Link href="/login" className="text-[#0f4c5c] font-semibold hover:underline">
              Sign in to Patient Portal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function PatientRegisterPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#5b616e]">Loading registration form...</div>}>
      <PatientRegisterForm />
    </Suspense>
  );
}
