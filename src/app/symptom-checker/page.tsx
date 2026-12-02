"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Stethoscope,
  ArrowRight,
  ShieldAlert,
  Info,
  PhoneCall,
} from "lucide-react";

interface SymptomOption {
  id: string;
  name: string;
  category: string;
  specialty: string;
  urgencyWeight: number;
  description: string;
}

const COMMON_SYMPTOMS: SymptomOption[] = [
  {
    id: "chest_pain",
    name: "Chest Pain or Tightness",
    category: "Cardiovascular",
    specialty: "Cardiologist",
    urgencyWeight: 3,
    description: "Pressure, aching, or squeezing sensation in the chest or radiating to arm/neck.",
  },
  {
    id: "palpitations",
    name: "Irregular or Rapid Heartbeat",
    category: "Cardiovascular",
    specialty: "Cardiologist",
    urgencyWeight: 2,
    description: "Skipped beats, fluttering, or fast resting pulse.",
  },
  {
    id: "shortness_breath",
    name: "Shortness of Breath",
    category: "Respiratory",
    specialty: "Cardiologist",
    urgencyWeight: 3,
    description: "Difficulty catching breath during mild activity or when lying down.",
  },
  {
    id: "severe_headache",
    name: "Persistent Migraine or Headache",
    category: "Neurological",
    specialty: "General Physician",
    urgencyWeight: 2,
    description: "Throbbing pain with sensitivity to light or nausea.",
  },
  {
    id: "skin_rash",
    name: "Skin Rash, Eczema, or Lesions",
    category: "Dermatological",
    specialty: "Dermatologist",
    urgencyWeight: 1,
    description: "Itching, redness, hives, flare-ups, or changing moles.",
  },
  {
    id: "acne_hair",
    name: "Acne or Scalp Inflammation",
    category: "Dermatological",
    specialty: "Dermatologist",
    urgencyWeight: 1,
    description: "Recurring breakouts, scalp irritation, or thinning hair.",
  },
  {
    id: "child_fever",
    name: "Pediatric Fever or Lethargy",
    category: "Pediatric",
    specialty: "Pediatrician",
    urgencyWeight: 3,
    description: "High fever over 102°F in children or reduced appetite.",
  },
  {
    id: "chronic_cough",
    name: "Persistent Cough or Sore Throat",
    category: "General Medicine",
    specialty: "General Physician",
    urgencyWeight: 1,
    description: "Dry or productive cough, fatigue, or mild fever lasting several days.",
  },
  {
    id: "stomach_pain",
    name: "Abdominal Discomfort or Reflux",
    category: "Digestive",
    specialty: "General Physician",
    urgencyWeight: 2,
    description: "Heartburn, bloating, nausea, or recurring stomach cramps.",
  },
];

export default function SymptomCheckerPage() {
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [severity, setSeverity] = useState<"mild" | "moderate" | "severe">("moderate");
  const [duration, setDuration] = useState<"today" | "few_days" | "weeks">("few_days");

  const toggleSymptom = (id: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const calculateTriage = () => {
    if (selectedSymptoms.length === 0) return null;

    const chosen = COMMON_SYMPTOMS.filter((s) => selectedSymptoms.includes(s.id));
    const maxWeight = Math.max(...chosen.map((s) => s.urgencyWeight));

    const tally: Record<string, number> = {};
    chosen.forEach((s) => {
      tally[s.specialty] = (tally[s.specialty] || 0) + s.urgencyWeight;
    });

    let topSpecialty = "General Physician";
    let topScore = 0;
    for (const [spec, score] of Object.entries(tally)) {
      if (score > topScore) {
        topScore = score;
        topSpecialty = spec;
      }
    }

    let urgencyLevel: "Emergency" | "Priority" | "Routine" = "Routine";
    if (maxWeight >= 3 || severity === "severe") {
      urgencyLevel = "Emergency";
    } else if (maxWeight >= 2 || severity === "moderate" || duration === "weeks") {
      urgencyLevel = "Priority";
    }

    return {
      urgencyLevel,
      topSpecialty,
      symptomsChosen: chosen,
    };
  };

  const triageResult = calculateTriage();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="border-b border-[#e5e2da] pb-8 space-y-2 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#0f4c5c]">
          Pre-Visit Guidance
        </p>
        <h1 className="font-display text-4xl sm:text-5xl text-[#14181f]">
          Clinical Symptom Guide
        </h1>
        <p className="text-sm sm:text-base text-[#5b616e]">
          Select your symptoms and severity below to evaluate care urgency and identify the appropriate clinic physician.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
            <div className="flex justify-between items-center border-b border-[#e5e2da] pb-3">
              <div>
                <h3 className="font-semibold text-[#14181f] text-sm">
                  1. Select Current Symptoms ({selectedSymptoms.length})
                </h3>
              </div>
              {selectedSymptoms.length > 0 && (
                <button
                  onClick={() => setSelectedSymptoms([])}
                  className="text-xs text-[#5b616e] hover:text-[#a61b1b] font-medium"
                >
                  Clear selection
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {COMMON_SYMPTOMS.map((s) => {
                const isSelected = selectedSymptoms.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSymptom(s.id)}
                    className={`p-4 rounded-xl border text-left transition flex flex-col justify-between ${
                      isSelected
                        ? "border-[#0f4c5c] bg-[#e8f0ef]/60"
                        : "border-[#e5e2da] bg-[#faf9f6] hover:border-[#cfc9bc]"
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-xs font-semibold text-[#14181f]">{s.name}</span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#0f4c5c] flex-shrink-0" />}
                      </div>
                      <p className="text-[11px] text-[#5b616e] mt-1 leading-relaxed">{s.description}</p>
                    </div>
                    <span className="text-[10px] font-mono text-[#0f4c5c] mt-2.5 block uppercase">
                      {s.category}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
            <h3 className="font-semibold text-[#14181f] text-sm border-b border-[#e5e2da] pb-3">
              2. Severity & Duration
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5b616e] mb-2">
                  Symptom Intensity
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { val: "mild", label: "Mild" },
                    { val: "moderate", label: "Moderate" },
                    { val: "severe", label: "Severe / Acute" },
                  ].map((lvl) => (
                    <button
                      key={lvl.val}
                      type="button"
                      onClick={() => setSeverity(lvl.val as "mild" | "moderate" | "severe")}
                      className={`p-2.5 rounded-lg border text-xs font-semibold transition ${
                        severity === lvl.val
                          ? "border-[#0f4c5c] bg-[#0f4c5c] text-white"
                          : "border-[#e5e2da] bg-[#faf9f6] text-[#3b414d] hover:border-[#cfc9bc]"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5b616e] mb-2">
                  Duration
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { val: "today", label: "Started Today" },
                    { val: "few_days", label: "2 – 5 Days" },
                    { val: "weeks", label: "Over 1 Week" },
                  ].map((dur) => (
                    <button
                      key={dur.val}
                      type="button"
                      onClick={() => setDuration(dur.val as "today" | "few_days" | "weeks")}
                      className={`p-2.5 rounded-lg border text-xs font-semibold transition ${
                        duration === dur.val
                          ? "border-[#0f4c5c] bg-[#0f4c5c] text-white"
                          : "border-[#e5e2da] bg-[#faf9f6] text-[#3b414d] hover:border-[#cfc9bc]"
                      }`}
                    >
                      {dur.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Assessment Output */}
        <div className="lg:col-span-5 sticky top-28">
          <div className="medora-card p-6 sm:p-8 space-y-6 bg-white">
            <div className="flex items-center space-x-2 text-[#0f4c5c] border-b border-[#e5e2da] pb-3">
              <Stethoscope className="w-4 h-4" />
              <h3 className="font-semibold text-[#14181f] text-base">Clinical Guidance</h3>
            </div>

            {selectedSymptoms.length === 0 ? (
              <div className="text-center py-10 space-y-3 text-[#5b616e]">
                <Info className="w-8 h-8 mx-auto text-[#cbc6b8]" />
                <p className="text-xs leading-relaxed">
                  Select one or more symptoms to determine urgency level and recommended physician.
                </p>
              </div>
            ) : triageResult ? (
              <div className="space-y-5">
                <div
                  className={`p-4 rounded-xl border flex items-start space-x-3 ${
                    triageResult.urgencyLevel === "Emergency"
                      ? "bg-[#fef2f2] border-[#fecaca] text-[#7f1d1d]"
                      : triageResult.urgencyLevel === "Priority"
                      ? "bg-[#fffbeb] border-[#fde68a] text-[#78350f]"
                      : "bg-[#e8f0ef] border-[#cbdcdc] text-[#0f4c5c]"
                  }`}
                >
                  {triageResult.urgencyLevel === "Emergency" ? (
                    <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  ) : triageResult.urgencyLevel === "Priority" ? (
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider block opacity-80">
                      Assessment
                    </span>
                    <p className="text-sm font-bold mt-0.5">
                      {triageResult.urgencyLevel === "Emergency"
                        ? "Urgent Medical Attention Advised"
                        : triageResult.urgencyLevel === "Priority"
                        ? "Same-Day Clinic Evaluation Recommended"
                        : "Standard Outpatient Appointment"}
                    </p>
                    <p className="text-xs mt-1 leading-relaxed opacity-90">
                      {triageResult.urgencyLevel === "Emergency"
                        ? "If you have severe chest pain, trouble breathing, fainting, or a child who is very drowsy, call 108 / 112 now. Do not wait for a clinic appointment."
                        : triageResult.urgencyLevel === "Priority"
                        ? "We recommend seeing our clinic team within 24 hours."
                        : "A routine 15-minute slot is well suited for evaluation."}
                    </p>
                  </div>
                </div>

                <div className="bg-[#faf9f6] rounded-xl p-4 border border-[#e5e2da] space-y-1.5">
                  <span className="text-[#5b616e] block text-[10px] uppercase font-semibold tracking-wider">
                    Recommended Clinic Specialist
                  </span>
                  <p className="font-semibold text-base text-[#14181f]">{triageResult.topSpecialty}</p>
                  <p className="text-xs text-[#5b616e]">
                    Matched for: {triageResult.symptomsChosen.map((s) => s.name).join(", ")}
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  {triageResult.urgencyLevel === "Emergency" && (
                    <a
                      href="tel:108"
                      className="w-full py-3 bg-[#a61b1b] hover:bg-[#881313] text-white rounded-lg text-sm font-semibold flex items-center justify-center space-x-2 transition"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Call Emergency Services (108 / 112)</span>
                    </a>
                  )}
                  <Link
                    href={`/patient/appointments?specialty=${encodeURIComponent(triageResult.topSpecialty)}`}
                    className="medora-btn-primary w-full !py-3 !text-xs flex items-center justify-center space-x-2"
                  >
                    <span>Book with {triageResult.topSpecialty}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                </div>

                <p className="text-[11px] text-[#5b616e] leading-relaxed">
                  Informational triage guidance only; does not substitute a clinical exam.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
