"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getPublicClinicsAction } from "@/actions/clinicActions";
import { Building2, PlusCircle } from "lucide-react";

export interface PublicClinicOption {
  id: number;
  clinic_code: string;
  slug: string;
  name: string;
  location: string;
  hours: string;
  _count: { doctors: number };
}

interface ClinicSelectFieldProps {
  value: number | "";
  onChange: (clinicId: number) => void;
  initialSlug?: string | null;
  label?: string;
}

export default function ClinicSelectField({
  value,
  onChange,
  initialSlug,
  label = "Choose Clinic *",
}: ClinicSelectFieldProps) {
  const [clinics, setClinics] = useState<PublicClinicOption[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    getPublicClinicsAction().then((res) => {
      if (!mounted) return;
      if (res.success && res.clinics) {
        const list = res.clinics as PublicClinicOption[];
        setClinics(list);
        if (list.length > 0 && !value) {
          const matched = initialSlug
            ? list.find((c) => c.slug === initialSlug || c.clinic_code === initialSlug)
            : null;
          if (matched) {
            onChange(matched.id);
          } else if (list.length === 1) {
            onChange(list[0].id);
          }
        }
      }
      setLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, [initialSlug]);

  if (!loaded) {
    return (
      <div className="p-3 bg-[#faf9f6] border border-[#e5e2da] rounded-lg text-xs text-[#5b616e]">
        Loading registered clinics...
      </div>
    );
  }

  if (clinics.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-[#fffbeb] border border-[#fde68a] text-xs space-y-2">
        <p className="font-semibold text-[#78350f]">No clinics have registered on the website yet.</p>
        <p className="text-[#92400e]">
          A clinic coordinator must launch their clinic workspace first (e.g., Old Goa Clinic or Panjim Clinic).
        </p>
        <Link
          href="/clinic/register"
          className="inline-flex items-center space-x-1.5 font-semibold text-[#0f4c5c] hover:underline"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>Register a Clinic Now →</span>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <label className="block text-xs font-semibold text-[#3b414d] mb-1.5">{label}</label>
      <div className="relative">
        <Building2 className="w-4 h-4 text-[#8c929e] absolute left-3.5 top-2.5" />
        <select
          required
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full pl-10 pr-4 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm text-[#14181f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
        >
          <option value="" disabled>
            Select clinic branch...
          </option>
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.location} ({c._count.doctors} active doctors)
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
