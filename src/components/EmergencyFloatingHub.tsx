"use client";

import { useState } from "react";
import Link from "next/link";
import { PhoneCall, MapPin, Activity, X, ChevronRight } from "lucide-react";

interface ClinicInfo {
  name: string;
  location: string;
  address: string;
  phone: string;
  hours: string;
}

interface EmergencyFloatingHubProps {
  clinic?: ClinicInfo | null;
}

export default function EmergencyFloatingHub({ clinic }: EmergencyFloatingHubProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-5 right-5 z-40 print:hidden">
      {isOpen && (
        <div className="mb-3 bg-white rounded-2xl shadow-xl border border-[#e5e2da] w-80 sm:w-96 p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-[#e5e2da] pb-3">
            <div>
              <h3 className="font-semibold text-sm text-[#14181f]">
                {clinic ? `${clinic.name} Desk` : "Medora Urgent Care Desk"}
              </h3>
              <p className="text-[11px] text-[#5b616e]">Triage & on-call clinical support</p>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-md text-[#5b616e] hover:text-[#14181f] transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5">
            {clinic?.phone && (
              <a
                href={`tel:${clinic.phone}`}
                className="p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] hover:bg-[#fee2e2] flex items-center justify-between text-[#7f1d1d] transition group"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-lg bg-[#a61b1b] text-white flex items-center justify-center">
                    <PhoneCall className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-xs">Clinic Emergency Triage</p>
                    <p className="text-[11px] font-mono mt-0.5">{clinic.phone}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </a>
            )}

            <Link
              href="/symptom-checker"
              onClick={() => setIsOpen(false)}
              className="p-3.5 rounded-xl bg-[#faf9f6] border border-[#e5e2da] hover:border-[#cfc9bc] flex items-center justify-between text-[#14181f] transition group"
            >
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-lg bg-[#0f4c5c] text-white flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-semibold text-xs">Symptom & Specialty Guide</p>
                  <p className="text-[11px] text-[#5b616e] mt-0.5">Assess urgency and match a doctor</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#5b616e] transition-transform group-hover:translate-x-0.5" />
            </Link>

            <div className="p-3.5 rounded-xl bg-[#f2f0ea]/70 border border-[#e5e2da] text-xs text-[#3b414d] space-y-1">
              <div className="flex items-center space-x-2 text-[#14181f] font-semibold">
                <MapPin className="w-3.5 h-3.5 text-[#0f4c5c]" />
                <span>Clinic Walk-In Triage</span>
              </div>
              <p className="text-[11px] text-[#5b616e] pl-5">
                {clinic?.address
                  ? `${clinic.name} · ${clinic.location} · ${clinic.address}`
                  : "Sign in to view your clinic branch location and direct helpline"}
              </p>
            </div>
          </div>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        className="flex items-center sm:space-x-2 p-3 sm:px-4 sm:py-2.5 rounded-full bg-[#14181f] hover:bg-[#0f4c5c] text-white shadow-lg transition font-medium text-xs border border-white/15"
        aria-label="Open Urgent Care Desk"
      >
        <PhoneCall className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#fca5a5]" />
        <span className="hidden sm:inline">Urgent Care Desk</span>
      </button>
    </div>
  );
}
