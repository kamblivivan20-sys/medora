"use client";

import { useRef } from "react";
import { Printer, X, ShieldCheck } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";

export interface PrescriptionData {
  id: number;
  prescription_date: string | Date;
  diagnosis: string;
  tests?: string | null;
  follow_up_date?: string | Date | null;
  qrSignature?: string;
  clinic?: {
    name?: string;
    location?: string;
    address?: string;
    phone?: string;
  };
  patient: {
    patientId: string;
    full_name: string;
    gender: string;
    age?: number | null;
    phone?: string;
  };
  doctor: {
    first_name: string;
    last_name: string;
    specialty: string;
    registration_number: string;
    email?: string;
  };
  medicines: Array<{
    id?: number;
    medicine_name: string;
    purpose?: string | null;
    dosage?: string | null;
    route?: string | null;
    frequency?: string | null;
    duration?: string | null;
  }>;
}

interface PrescriptionPrintModalProps {
  prescription: PrescriptionData | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function PrescriptionPrintModal({
  prescription,
  isOpen,
  onClose,
}: PrescriptionPrintModalProps) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !prescription) return null;

  const handlePrint = () => {
    window.print();
  };

  const formattedDate = new Date(prescription.prescription_date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const followUpFormatted = prescription.follow_up_date
    ? new Date(prescription.follow_up_date).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const qrHref = prescription.qrSignature
    ? `http://localhost:3000/qr/${prescription.patient.patientId}?sig=${prescription.qrSignature}`
    : `http://localhost:3000/qr/${prescription.patient.patientId}`;

  return (
    <div className="fixed inset-0 z-50 bg-[#14181f]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-8 border border-[#e5e2da]">
        <div className="p-4 bg-[#14181f] text-white flex justify-between items-center print:hidden">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-[#8ab4be]" />
            <span className="font-semibold text-xs">Official Clinic Prescription</span>
          </div>
          <div className="flex items-center space-x-2.5">
            <button
              onClick={handlePrint}
              type="button"
              className="px-4 py-1.5 bg-[#0f4c5c] hover:bg-[#0a3540] text-white text-xs font-semibold rounded-lg flex items-center space-x-1.5 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              onClick={onClose}
              type="button"
              className="p-1 text-slate-400 hover:text-white rounded transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div ref={printRef} className="p-8 sm:p-12 space-y-8 bg-white text-[#14181f] print:p-0">
          {/* Clinic Letterhead */}
          <div className="flex justify-between items-start border-b-2 border-[#0f4c5c] pb-6">
            <div className="space-y-1">
              <span className="font-display text-3xl text-[#0f4c5c] block">
                {prescription.clinic?.name || "Medora Clinic"}
              </span>
              <p className="text-xs text-[#5b616e]">
                {prescription.clinic?.location
                  ? `${prescription.clinic.location} · Outpatient Consultation`
                  : "Outpatient Medical & Diagnostic Practice"}
              </p>
              <p className="text-[11px] text-[#5b616e] font-mono">
                {prescription.clinic?.address
                  ? `${prescription.clinic.address}${prescription.clinic.phone ? ` · Tel: ${prescription.clinic.phone}` : ""}`
                  : "Isolated Encrypted Clinic Prescription"}
              </p>
            </div>

            <div className="text-right space-y-1">
              <p className="text-sm font-semibold text-[#14181f]">
                Dr. {prescription.doctor.first_name} {prescription.doctor.last_name}
              </p>
              <p className="text-xs font-medium text-[#0f4c5c]">{prescription.doctor.specialty}</p>
              <p className="text-[11px] text-[#5b616e] font-mono">
                Reg: {prescription.doctor.registration_number}
              </p>
            </div>
          </div>

          {/* Patient Metadata */}
          <div className="bg-[#faf9f6] rounded-xl p-4 border border-[#e5e2da] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-[#5b616e] uppercase text-[10px] block">Patient</span>
              <p className="font-semibold text-[#14181f] text-sm mt-0.5">{prescription.patient.full_name}</p>
            </div>
            <div>
              <span className="text-[#5b616e] uppercase text-[10px] block">Patient ID</span>
              <p className="font-mono font-semibold text-[#0f4c5c] mt-0.5">{prescription.patient.patientId}</p>
            </div>
            <div>
              <span className="text-[#5b616e] uppercase text-[10px] block">Age / Gender</span>
              <p className="font-medium text-[#14181f] mt-0.5">
                {prescription.patient.age || "N/A"} yrs / {prescription.patient.gender}
              </p>
            </div>
            <div>
              <span className="text-[#5b616e] uppercase text-[10px] block">Issued</span>
              <p className="font-medium text-[#14181f] mt-0.5">{formattedDate}</p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-[11px] uppercase font-semibold text-[#5b616e] tracking-wider">
                Clinical Assessment & Diagnosis
              </span>
              <p className="text-sm font-medium text-[#14181f] mt-1 p-3.5 bg-[#faf9f6] rounded-lg border border-[#e5e2da]">
                {prescription.diagnosis}
              </p>
            </div>

            {prescription.tests && (
              <div>
                <span className="text-[11px] uppercase font-semibold text-[#5b616e] tracking-wider">
                  Recommended Lab Investigations
                </span>
                <p className="text-xs text-[#3b414d] mt-1 font-medium">{prescription.tests}</p>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <span className="font-display text-2xl text-[#0f4c5c]">℞</span>
              <span className="text-xs uppercase font-semibold tracking-wider text-[#5b616e]">
                Prescribed Regimen
              </span>
            </div>

            <div className="border border-[#e5e2da] rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f2f0ea] text-[#3b414d] font-semibold border-b border-[#e5e2da]">
                  <tr>
                    <th className="p-3">#</th>
                    <th className="p-3">Medication</th>
                    <th className="p-3">Dosage & Route</th>
                    <th className="p-3">Frequency</th>
                    <th className="p-3">Duration</th>
                    <th className="p-3">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e2da] text-[#3b414d]">
                  {prescription.medicines.map((med, idx) => (
                    <tr key={idx}>
                      <td className="p-3 font-mono text-[#5b616e]">{idx + 1}</td>
                      <td className="p-3 font-semibold text-[#14181f]">{med.medicine_name}</td>
                      <td className="p-3">{med.dosage} ({med.route || "Oral"})</td>
                      <td className="p-3 font-semibold text-[#0f4c5c]">{med.frequency}</td>
                      <td className="p-3">{med.duration || "As directed"}</td>
                      <td className="p-3 text-[#5b616e]">{med.purpose || "Therapeutic"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-4 border-t border-[#e5e2da] flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
            <div className="space-y-1.5">
              {followUpFormatted && (
                <p className="text-xs text-[#14181f]">
                  <strong>Recommended Follow-Up:</strong> {followUpFormatted}
                </p>
              )}
              <p className="text-[11px] text-[#5b616e] max-w-sm leading-relaxed">
                Please adhere to dosage instructions. Contact the clinic urgent desk for any adverse reaction.
              </p>
            </div>

            <div className="flex items-center space-x-3.5 border border-[#e5e2da] p-3 rounded-xl bg-[#faf9f6]">
              <QRCodeCanvas value={qrHref} size={60} level="M" />
              <div className="text-right">
                <p className="text-xs font-semibold text-[#14181f]">
                  Dr. {prescription.doctor.first_name} {prescription.doctor.last_name}
                </p>
                <p className="text-[10px] text-[#5b616e]">Signed Electronic Prescription</p>
                <span className="inline-block font-mono text-[9px] text-[#0f4c5c] font-semibold mt-0.5">
                  Medora Clinic · Verified
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
