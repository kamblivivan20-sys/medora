import Link from "next/link";
import prisma from "@/lib/prisma";
import { Calendar, Clock, FileCheck2, ArrowRight, Stethoscope, Building2, MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Our Physicians | Medora Clinic Network",
  description: "Browse verified clinic physicians by clinic location and schedule a consultation.",
};

interface DoctorsPageProps {
  searchParams: Promise<{ clinic?: string }>;
}

export default async function DoctorsPage({ searchParams }: DoctorsPageProps) {
  const { clinic: clinicParam } = await searchParams;

  const clinics = await prisma.clinic.findMany({
    select: { id: true, slug: true, clinic_code: true, name: true, location: true },
    orderBy: { name: "asc" },
  });

  const activeClinic = clinicParam
    ? clinics.find(
        (c) =>
          c.slug === clinicParam ||
          c.clinic_code === clinicParam ||
          String(c.id) === clinicParam
      )
    : null;

  const doctors = await prisma.doctor.findMany({
    where: activeClinic ? { clinic_id: activeClinic.id } : {},
    include: {
      clinic: { select: { name: true, location: true, slug: true } },
    },
    orderBy: { first_name: "asc" },
  });

  return (
    <div className="bg-[#faf9f6] pb-24">
      <section className="border-b border-[#e5e2da] bg-white py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row justify-between md:items-end gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#0f4c5c]">
                {activeClinic ? `${activeClinic.name} · ${activeClinic.location}` : "Verified Medical Staff"}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl text-[#14181f]">
                {activeClinic ? `${activeClinic.name} Physicians` : "Clinic Physicians"}
              </h1>
              <p className="text-sm sm:text-base text-[#5b616e]">
                Consult directly with credentialed physicians inside your chosen clinic. Every visit reserves a dedicated 15-minute window.
              </p>
            </div>
            <Link href="/symptom-checker" className="medora-btn-secondary text-xs !py-2.5 !px-5 w-fit">
              Use Symptom Guide
            </Link>
          </div>

          {/* Dynamic Clinic Branch Filter Bar */}
          {clinics.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5b616e] mr-2">
                Filter by Clinic:
              </span>
              <Link
                href="/doctors"
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  !activeClinic
                    ? "bg-[#14181f] text-white border-[#14181f]"
                    : "bg-[#faf9f6] text-[#3b414d] border-[#e5e2da] hover:border-[#cfc9bc]"
                }`}
              >
                All Clinics
              </Link>
              {clinics.map((c) => (
                <Link
                  key={c.id}
                  href={`/doctors?clinic=${c.slug}`}
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                    activeClinic?.id === c.id
                      ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                      : "bg-[#faf9f6] text-[#3b414d] border-[#e5e2da] hover:border-[#cfc9bc]"
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  <span>{c.name} ({c.location})</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        {clinics.length === 0 ? (
          <div className="medora-card p-12 bg-white text-center max-w-xl mx-auto space-y-5">
            <div className="w-12 h-12 rounded-full bg-[#f2f0ea] text-[#0f4c5c] mx-auto flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl text-[#14181f]">No Clinics Registered Yet</h2>
              <p className="text-xs text-[#5b616e] leading-relaxed">
                Launch your first clinic workspace on the website to onboard physicians and open appointments.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link href="/clinic/register" className="medora-btn-primary text-xs !py-2.5 !px-5">
                Launch Clinic Workspace
              </Link>
              <Link href="/" className="medora-btn-secondary text-xs !py-2.5 !px-5">
                Return Home
              </Link>
            </div>
          </div>
        ) : doctors.length === 0 ? (
          <div className="medora-card p-12 bg-white text-center max-w-xl mx-auto space-y-5">
            <div className="w-12 h-12 rounded-full bg-[#f2f0ea] text-[#0f4c5c] mx-auto flex items-center justify-center">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl text-[#14181f]">No Physicians Listed Yet</h2>
              <p className="text-xs text-[#5b616e] leading-relaxed">
                Verified physicians appear here automatically once their application is reviewed and approved by{" "}
                {activeClinic ? activeClinic.name : "their clinic coordinator"}.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href={activeClinic ? `/doctor/register?clinic=${activeClinic.slug}` : "/doctor/register"}
                className="medora-btn-primary text-xs !py-2.5 !px-5"
              >
                Physician Onboarding Application
              </Link>
              <Link href="/" className="medora-btn-secondary text-xs !py-2.5 !px-5">
                Return Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {doctors.map((doc) => (
              <div
                key={doc.id}
                className="medora-card p-7 flex flex-col justify-between space-y-6 bg-white"
              >
                <div className="space-y-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3.5">
                      <div className="w-12 h-12 rounded-full bg-[#e8f0ef] text-[#0f4c5c] flex items-center justify-center font-semibold text-base">
                        {doc.first_name[0]}{doc.last_name[0]}
                      </div>
                      <div>
                        <span className="inline-flex items-center space-x-1 text-[10px] font-semibold uppercase tracking-wider text-[#0f4c5c] bg-[#e8f0ef] px-2 py-0.5 rounded mb-1">
                          <MapPin className="w-2.5 h-2.5" />
                          <span>{doc.clinic.name} · {doc.clinic.location}</span>
                        </span>
                        <h3 className="font-semibold text-lg text-[#14181f]">
                          Dr. {doc.first_name} {doc.last_name}
                        </h3>
                        <p className="text-xs font-medium text-[#0f4c5c]">{doc.specialty}</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#faf9f6] rounded-xl p-4 border border-[#e5e2da] grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#5b616e] block text-[10px] uppercase tracking-wider">Experience</span>
                      <p className="font-semibold text-[#14181f] mt-0.5">{doc.experience || "Senior Consultant"}</p>
                    </div>
                    <div>
                      <span className="text-[#5b616e] block text-[10px] uppercase tracking-wider">Consultation Fee</span>
                      <p className="font-mono font-semibold text-[#0f4c5c] mt-0.5">₹{doc.consultation_fee || 500}</p>
                    </div>
                    <div className="col-span-2 pt-2 border-t border-[#e5e2da] flex items-center justify-between">
                      <span className="text-[#5b616e] text-[11px]">Medical Reg. License</span>
                      <span className="font-mono font-medium text-[#14181f] text-[11px]">{doc.registration_number}</span>
                    </div>
                  </div>

                  <ul className="text-xs text-[#5b616e] space-y-2">
                    <li className="flex items-center space-x-2">
                      <Clock className="w-3.5 h-3.5 text-[#0f4c5c]" />
                      <span>15-Minute Dedicated Appointment Slots</span>
                    </li>
                    <li className="flex items-center space-x-2">
                      <FileCheck2 className="w-3.5 h-3.5 text-[#0f4c5c]" />
                      <span>Encrypted Prescriptions & Follow-up Notes</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-4 border-t border-[#e5e2da]">
                  <Link
                    href="/patient/appointments"
                    className="medora-btn-primary w-full !text-xs !py-2.5 flex items-center justify-center space-x-2"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Schedule Consultation</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
