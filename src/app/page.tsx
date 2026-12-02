import Link from "next/link";
import prisma from "@/lib/prisma";
import {
  ArrowRight,
  Calendar,
  FileText,
  Stethoscope,
  Clock,
  Check,
  Building2,
  MapPin,
  ShieldCheck,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function Home() {
  const clinics = await prisma.clinic.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      location: true,
      hours: true,
      _count: {
        select: { doctors: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="bg-[#faf9f6] text-[#14181f]">
      {/* Architectural Editorial Hero */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-24">
        <div className="space-y-8">
          <div className="inline-flex items-center space-x-2 text-xs font-medium text-[#0f4c5c] tracking-wide uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0f4c5c]" />
            <span>Medora Platform · Isolated Multi-Clinic Healthcare</span>
          </div>

          <h1 className="font-display text-5xl sm:text-6xl lg:text-[68px] leading-[1.05] tracking-tight text-[#14181f] max-w-3xl">
            Thoughtful medical care,{" "}
            <span className="italic text-[#0f4c5c]">unhurried</span> and private.
          </h1>

          <p className="text-base sm:text-lg text-[#5b616e] max-w-2xl leading-relaxed">
            Built for independent clinics. Every clinic sets up its own workspace directly on the platform with end-to-end encrypted records, paperless prescribing, and zero cross-clinic data mixing.
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3.5 pt-1">
            <Link
              href="/register"
              className="medora-btn-primary text-sm !py-3.5 !px-7 flex items-center justify-center space-x-2"
            >
              <span>Schedule First Visit</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              href="/login"
              className="medora-btn-secondary text-sm !py-3.5 !px-7 flex items-center justify-center space-x-2"
            >
              <span>Patient Sign In</span>
            </Link>

            <Link
              href="/clinic/register"
              className="text-sm !py-3.5 !px-6 rounded-lg border border-[#0f4c5c]/30 bg-[#e8f0ef]/60 hover:bg-[#e8f0ef] text-[#0f4c5c] font-semibold flex items-center justify-center space-x-2 transition"
            >
              <Building2 className="w-4 h-4" />
              <span>Launch Clinic Workspace</span>
            </Link>
          </div>

          <div className="pt-8 border-t border-[#e5e2da] grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-2xl text-xs">
            <div>
              <span className="block font-mono text-sm font-semibold text-[#14181f]">Strict Isolation</span>
              <span className="text-[#5b616e]">Separate clinic patient & staff vaults</span>
            </div>
            <div>
              <span className="block font-mono text-sm font-semibold text-[#14181f]">AES-256</span>
              <span className="text-[#5b616e]">End-to-end encrypted charts</span>
            </div>
            <div>
              <span className="block font-mono text-sm font-semibold text-[#14181f]">Self-Service</span>
              <span className="text-[#5b616e]">Clinics onboard live from website</span>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Onboarded Clinics Section (Zero Hardcoding) */}
      <section className="border-t border-[#e5e2da] bg-[#f2f0ea]/50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#0f4c5c]">
                Active Clinic Branches
              </p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#14181f] mt-1">
                Choose Your Clinic
              </h2>
              <p className="text-xs sm:text-sm text-[#5b616e] mt-1">
                Each clinic maintains an independent directory, appointment schedule, and encrypted record vault.
              </p>
            </div>
            <Link href="/clinic/register" className="medora-btn-secondary text-xs !py-2.5 !px-5 w-fit">
              + Register a New Clinic
            </Link>
          </div>

          {clinics.length === 0 ? (
            <div className="medora-card p-10 bg-white text-center max-w-2xl mx-auto space-y-4">
              <div className="w-11 h-11 rounded-full bg-[#e8f0ef] text-[#0f4c5c] mx-auto flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="font-display text-2xl text-[#14181f]">No Clinics Onboarded Yet</h3>
              <p className="text-xs text-[#5b616e] max-w-md mx-auto leading-relaxed">
                No clinic data is hardcoded. Launch your first clinic workspace directly from the website — for example Old Goa Clinic or Panjim Clinic — and start registering doctors and patients in total isolation.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link href="/clinic/register" className="medora-btn-primary text-xs !py-2.5 !px-5">
                  Launch Clinic Workspace
                </Link>
                <Link href="/clinic/login" className="medora-btn-secondary text-xs !py-2.5 !px-5">
                  Clinic Coordinator Sign In
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {clinics.map((clinic) => (
                <div key={clinic.id} className="medora-card p-6 bg-white flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-[#0f4c5c] uppercase tracking-wider">
                          <MapPin className="w-3 h-3" />
                          <span>{clinic.location}</span>
                        </span>
                        <h3 className="font-display text-2xl text-[#14181f] mt-0.5">{clinic.name}</h3>
                      </div>
                      <span className="font-mono text-[11px] px-2.5 py-1 rounded bg-[#e8f0ef] text-[#0f4c5c] shrink-0">
                        {clinic._count.doctors} Docs
                      </span>
                    </div>
                    <p className="text-xs text-[#5b616e]">{clinic.hours}</p>
                  </div>

                  <div className="pt-4 border-t border-[#e5e2da] flex flex-wrap gap-2">
                    <Link
                      href={`/register?clinic=${clinic.slug}`}
                      className="medora-btn-primary text-xs !py-2 !px-3.5"
                    >
                      Register Patient
                    </Link>
                    <Link
                      href={`/doctors?clinic=${clinic.slug}`}
                      className="medora-btn-secondary text-xs !py-2 !px-3.5"
                    >
                      Physicians
                    </Link>
                    <Link
                      href={`/doctor/register?clinic=${clinic.slug}`}
                      className="text-xs font-medium text-[#0f4c5c] hover:underline px-2 py-2"
                    >
                      Join as Doctor →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Four-Column Typographic Pillars */}
      <section className="border-y border-[#e5e2da] bg-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="space-y-3 border-t-2 border-[#0f4c5c] pt-5">
              <span className="font-mono text-xs text-[#5b616e]">01</span>
              <h3 className="text-base font-semibold text-[#14181f]">Strict Clinic Isolation</h3>
              <p className="text-xs text-[#5b616e] leading-relaxed">
                Old Goa, Panjim, or any onboarded clinic stays walled inside its own database scope so charts never cross clinic lines.
              </p>
            </div>

            <div className="space-y-3 border-t-2 border-[#cfc9bc] pt-5">
              <span className="font-mono text-xs text-[#5b616e]">02</span>
              <h3 className="text-base font-semibold text-[#14181f]">End-to-End Privacy</h3>
              <p className="text-xs text-[#5b616e] leading-relaxed">
                Sensitive medical histories, diagnoses, and lab notes are sealed with RSA-OAEP and AES-256-GCM before storage.
              </p>
            </div>

            <div className="space-y-3 border-t-2 border-[#cfc9bc] pt-5">
              <span className="font-mono text-xs text-[#5b616e]">03</span>
              <h3 className="text-base font-semibold text-[#14181f]">Signed Emergency QR</h3>
              <p className="text-xs text-[#5b616e] leading-relaxed">
                Your wallet QR card embeds an HMAC signature so paramedics see critical allergies only when your badge is scanned.
              </p>
            </div>

            <div className="space-y-3 border-t-2 border-[#cfc9bc] pt-5">
              <span className="font-mono text-xs text-[#5b616e]">04</span>
              <h3 className="text-base font-semibold text-[#14181f]">Zero Waiting Room</h3>
              <p className="text-xs text-[#5b616e] leading-relaxed">
                Reserve exact 15-minute windows with your clinic’s physicians with real-time slot conflict detection.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Three-Role Access */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
          <div className="medora-card p-8 flex flex-col justify-between space-y-7 bg-white">
            <div className="space-y-4">
              <div className="inline-flex items-center space-x-2 text-xs font-semibold text-[#0f4c5c] uppercase tracking-wider">
                <Calendar className="w-4 h-4" />
                <span>For Patients</span>
              </div>
              <h3 className="font-display text-3xl text-[#14181f]">
                Encrypted health portal for your chosen clinic.
              </h3>
              <p className="text-xs sm:text-sm text-[#5b616e] leading-relaxed">
                Manage bookings, track prescribed medications, download emergency QR cards, and export printable prescriptions.
              </p>
              <ul className="space-y-2 text-xs text-[#3b414d] pt-1">
                <li className="flex items-center space-x-2">
                  <Check className="w-3.5 h-3.5 text-[#0f4c5c]" />
                  <span>Select your clinic directly without codes</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Check className="w-3.5 h-3.5 text-[#0f4c5c]" />
                  <span>Client-side encrypted intake & health records</span>
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link href="/login" className="medora-btn-primary text-xs !py-2.5 !px-5">
                Patient Sign In
              </Link>
              <Link href="/symptom-checker" className="medora-btn-secondary text-xs !py-2.5 !px-5">
                Check Symptoms
              </Link>
            </div>
          </div>

          <div className="medora-card p-8 flex flex-col justify-between space-y-7 bg-[#f2f0ea]/60">
            <div className="space-y-4">
              <div className="inline-flex items-center space-x-2 text-xs font-semibold text-[#0f4c5c] uppercase tracking-wider">
                <Stethoscope className="w-4 h-4" />
                <span>For Clinic Physicians</span>
              </div>
              <h3 className="font-display text-3xl text-[#14181f]">
                Consultation workflow scoped to your clinic.
              </h3>
              <p className="text-xs sm:text-sm text-[#5b616e] leading-relaxed">
                Review appointments, scan patient emergency badges securely, author multi-drug prescriptions, and answer follow-ups.
              </p>
              <ul className="space-y-2 text-xs text-[#3b414d] pt-1">
                <li className="flex items-center space-x-2">
                  <FileText className="w-3.5 h-3.5 text-[#0f4c5c]" />
                  <span>Clinic-isolated patient chart lookup</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Clock className="w-3.5 h-3.5 text-[#0f4c5c]" />
                  <span>One-click schedule confirmation & rescheduling</span>
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link href="/doctor/login" className="medora-btn-primary text-xs !py-2.5 !px-5">
                Physician Sign In
              </Link>
              <Link href="/doctor/register" className="medora-btn-secondary text-xs !py-2.5 !px-5">
                Apply to Clinic
              </Link>
            </div>
          </div>

          <div className="medora-card p-8 flex flex-col justify-between space-y-7 bg-[#14181f] text-white border-[#252b36]">
            <div className="space-y-4">
              <div className="inline-flex items-center space-x-2 text-xs font-semibold text-[#8ab4be] uppercase tracking-wider">
                <Building2 className="w-4 h-4" />
                <span>For Independent Clinics</span>
              </div>
              <h3 className="font-display text-3xl text-white">
                Set up your clinic desk in one minute.
              </h3>
              <p className="text-xs sm:text-sm text-[#9ca2ae] leading-relaxed">
                Launch your clinic workspace live on the website, approve your own physicians, and inspect encrypted activity solely for your branch.
              </p>
              <ul className="space-y-2 text-xs text-[#d1d6e0] pt-1">
                <li className="flex items-center space-x-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#8ab4be]" />
                  <span>Zero cross-clinic patient or doctor visibility</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Check className="w-3.5 h-3.5 text-[#8ab4be]" />
                  <span>Dedicated patient intake & doctor links</span>
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link
                href="/clinic/register"
                className="px-5 py-2.5 rounded-lg bg-[#0f4c5c] hover:bg-[#136074] text-white font-semibold text-xs transition"
              >
                Launch Clinic
              </Link>
              <Link
                href="/clinic/login"
                className="px-5 py-2.5 rounded-lg bg-[#1e2430] hover:bg-[#272f3e] text-[#d1d6e0] border border-[#2d3543] font-semibold text-xs transition"
              >
                Clinic Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
