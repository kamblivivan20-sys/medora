import prisma from "@/lib/prisma";
import { decryptField, verifyQrToken } from "@/lib/crypto";
import { notFound } from "next/navigation";
import { HeartPulse, Phone, AlertTriangle, FileCheck2, Lock } from "lucide-react";

interface EmergencyQRPageProps {
  params: Promise<{
    patientId: string;
  }>;
  searchParams: Promise<{
    sig?: string;
  }>;
}

export default async function EmergencyQRPage({ params, searchParams }: EmergencyQRPageProps) {
  const { patientId } = await params;
  const { sig } = await searchParams;

  const patient = await prisma.patient.findUnique({
    where: { patientId },
    include: {
      clinic: { select: { name: true, location: true } },
      medicalHistory: true,
    },
  });

  if (!patient) {
    notFound();
  }

  const isAuthorized = verifyQrToken(patient.patientId, patient.qr_secret, sig);

  if (!isAuthorized) {
    return (
      <div className="min-h-[80vh] bg-[#faf9f6] flex items-center justify-center px-4 py-12">
        <div className="medora-card max-w-md w-full p-8 text-center space-y-4 bg-white">
          <div className="w-12 h-12 rounded-full bg-[#f2f0ea] text-[#0f4c5c] mx-auto flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-display text-2xl text-[#14181f]">
            Protected Emergency Record
          </h1>
          <p className="text-xs text-[#5b616e] leading-relaxed">
            Patient medical records are cryptographically protected. Scan a valid patient-issued QR badge containing its HMAC signature to view emergency allergies and contacts.
          </p>
          <p className="font-mono text-[11px] text-[#5b616e] pt-2 border-t border-[#e5e2da]">
            Record ID: {patient.patientId} · Signature Required
          </p>
        </div>
      </div>
    );
  }

  const pid = patient.patientId;
  const bloodGroup = decryptField(patient.blood_group, pid);
  const emergencyName = decryptField(patient.emergency_name, pid);
  const emergencyPhone = decryptField(patient.emergency_phone, pid);
  const address = decryptField(patient.address, pid);
  const mhConditions = decryptField(patient.medicalHistory?.conditions, pid);
  const mhSurgeries = decryptField(patient.medicalHistory?.surgery_details, pid);

  return (
    <div className="min-h-screen bg-[#faf9f6] py-10 px-4 sm:px-6 lg:px-8 print:p-0 print:bg-white">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-[#a61b1b] text-white p-5 rounded-xl flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <HeartPulse className="w-7 h-7" />
            <div>
              <h1 className="text-lg font-bold tracking-wide uppercase">
                Verified Emergency Medical Profile
              </h1>
              <p className="text-xs text-red-100">
                {patient.clinic.name} ({patient.clinic.location}) · HMAC-Signed Responder Pass
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-semibold bg-white/15 px-2.5 py-1 rounded">
            {patient.patientId}
          </span>
        </div>

        <div className="medora-card p-6 sm:p-8 space-y-6 bg-white">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center pb-6 border-b border-[#e5e2da] gap-4">
            <div>
              <h2 className="font-display text-3xl text-[#14181f]">{patient.full_name}</h2>
              <p className="text-xs text-[#5b616e] mt-1">
                {patient.gender} · {patient.age || "N/A"} Years · DOB:{" "}
                {patient.dob ? new Date(patient.dob).toLocaleDateString("en-GB") : "N/A"}
              </p>
            </div>
            <div className="px-4 py-2 bg-[#fef2f2] border border-[#fecaca] rounded-lg text-center w-fit">
              <span className="block text-[10px] font-semibold text-[#a61b1b] uppercase tracking-wider">
                Blood Group
              </span>
              <span className="text-2xl font-bold text-[#7f1d1d] font-mono">
                {bloodGroup || "Unknown"}
              </span>
            </div>
          </div>

          <div className="p-4 bg-[#fffbeb] border border-[#fde68a] rounded-xl space-y-2">
            <div className="flex items-center space-x-2 text-[#78350f] font-semibold text-xs uppercase tracking-wider">
              <Phone className="w-3.5 h-3.5" />
              <span>Emergency Contact</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <div>
                <p className="font-semibold text-[#14181f]">{emergencyName || "N/A"}</p>
                <p className="text-xs text-[#5b616e]">{patient.relationship || "Contact"}</p>
              </div>
              {emergencyPhone && (
                <a
                  href={`tel:${emergencyPhone}`}
                  className="px-4 py-2 bg-[#14181f] hover:bg-[#0f4c5c] text-white font-semibold text-xs rounded-lg transition inline-flex items-center space-x-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call {emergencyPhone}</span>
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-[#faf9f6] rounded-xl border border-[#e5e2da]">
              <span className="font-semibold text-[#14181f] block mb-1 flex items-center space-x-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[#a61b1b]" />
                <span>Chronic Conditions</span>
              </span>
              <p className="text-[#3b414d] leading-relaxed">
                {mhConditions || "No chronic illnesses documented."}
              </p>
            </div>

            <div className="p-4 bg-[#faf9f6] rounded-xl border border-[#e5e2da]">
              <span className="font-semibold text-[#14181f] block mb-1 flex items-center space-x-1.5">
                <FileCheck2 className="w-3.5 h-3.5 text-[#0f4c5c]" />
                <span>Allergies & Surgeries</span>
              </span>
              <p className="text-[#3b414d] leading-relaxed">
                {mhSurgeries || "No major surgeries or known allergies documented."}
              </p>
            </div>
          </div>

          <div className="p-4 bg-[#faf9f6] rounded-xl border border-[#e5e2da] text-xs">
            <span className="font-semibold text-[#14181f] block mb-1">Address</span>
            <p className="text-[#3b414d]">{address || "N/A"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
