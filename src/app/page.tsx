import Link from "next/link";
import prisma from "@/lib/prisma";
import { MapPin, Clock, Stethoscope, ShieldCheck, PhoneCall } from "lucide-react";

export const dynamic = "force-dynamic";

/* A clinic's morning, as patients see it when booking. Purely illustrative. */
const DAY_SLOTS: { time: string; state: "booked" | "free" | "yours" }[] = [
  { time: "09:00", state: "booked" },
  { time: "09:15", state: "booked" },
  { time: "09:30", state: "free" },
  { time: "09:45", state: "booked" },
  { time: "10:00", state: "free" },
  { time: "10:15", state: "booked" },
  { time: "10:30", state: "yours" },
  { time: "10:45", state: "free" },
  { time: "11:00", state: "booked" },
  { time: "11:15", state: "free" },
  { time: "11:30", state: "free" },
  { time: "11:45", state: "booked" },
];

const VISIT_STEPS = [
  {
    title: "Choose your clinic",
    text: "Pick the clinic you already visit. Your records are kept with that clinic only.",
  },
  {
    title: "Pick a 15-minute slot",
    text: "See which times are free today or later in the week, and book the one that suits you.",
  },
  {
    title: "See your doctor",
    text: "Walk in at your time. Your doctor already has your history and reason for the visit.",
  },
  {
    title: "Get your prescription",
    text: "It appears in your account right after the visit. Print it or show it at the pharmacy.",
  },
];

/* Decorative QR-style pattern for the emergency card illustration (not a real code). */
function QrPattern() {
  const size = 11;
  const cells: boolean[] = [];
  for (let i = 0; i < size * size; i++) {
    const x = i % size;
    const y = Math.floor(i / size);
    const finder =
      (x < 3 && y < 3) || (x > size - 4 && y < 3) || (x < 3 && y > size - 4);
    cells.push(finder ? !(x % (size - 3) === 1 && y % (size - 3) === 1) : (x * 7 + y * 13 + x * y) % 3 === 0);
  }
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full" aria-hidden="true">
      {cells.map((on, i) =>
        on ? <rect key={i} x={i % size} y={Math.floor(i / size)} width="1" height="1" fill="#10262C" /> : null
      )}
    </svg>
  );
}

export default async function Home() {
  const clinics = await prisma.clinic.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      location: true,
      hours: true,
      _count: { select: { doctors: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="bg-[#F6F9F8] text-[#10262C]">
      {/* Hero: the booking itself is the picture */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 pb-20 lg:pt-20 lg:pb-28">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-14 lg:gap-16 items-center">
          <div>
            <h1 className="font-display text-[44px] leading-[1.02] sm:text-6xl lg:text-[72px] tracking-tight text-[#10262C]">
              Your clinic visit, booked in a minute.
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-[#3E5359] max-w-[34rem]">
              Medora gives independent clinics in Goa their own online desk. Patients pick a 15-minute
              slot, doctors write prescriptions online, and every record stays with the clinic that made it.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row gap-3">
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-full bg-[#0F4C5C] px-7 py-3.5 text-[15px] font-semibold text-white hover:bg-[#0B3D4A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0A92E] transition-colors"
              >
                Book a visit
              </Link>
              <Link
                href="/clinic/register"
                className="inline-flex items-center justify-center rounded-full border border-[#0F4C5C]/25 bg-white px-7 py-3.5 text-[15px] font-semibold text-[#0F4C5C] hover:border-[#0F4C5C]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0A92E] transition-colors"
              >
                Set up your clinic
              </Link>
            </div>

            <p className="mt-6 text-sm text-[#5F7277]">
              Already registered?{" "}
              <Link href="/login" className="font-semibold text-[#0F4C5C] underline decoration-[#F0A92E] decoration-2 underline-offset-4">
                Sign in to see your visits
              </Link>
            </p>
          </div>

          {/* Day sheet */}
          <div className="relative">
            <div className="rounded-[28px] bg-white p-6 sm:p-8 shadow-[0_30px_60px_-30px_rgba(15,76,92,0.35)] ring-1 ring-[#0F4C5C]/10">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-[#5F7277]">Wednesday morning</p>
                  <p className="font-display text-3xl text-[#10262C] mt-0.5">General physician</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DDEDE8] px-3 py-1.5 text-xs font-semibold text-[#0F4C5C]">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  15 min each
                </span>
              </div>

              <ul className="mt-7 grid grid-cols-3 sm:grid-cols-4 gap-2.5" aria-label="Example appointment slots">
                {DAY_SLOTS.map((slot) => (
                  <li
                    key={slot.time}
                    className={
                      slot.state === "yours"
                        ? "medora-your-slot col-span-1 rounded-2xl bg-[#F0A92E] px-3 py-3 text-[#10262C]"
                        : slot.state === "free"
                        ? "rounded-2xl border border-[#0F4C5C]/25 px-3 py-3 text-[#0F4C5C]"
                        : "rounded-2xl bg-[#EEF3F2] px-3 py-3 text-[#9AABAF]"
                    }
                  >
                    <span className="block text-[15px] font-semibold tabular-nums">{slot.time}</span>
                    <span className="block text-xs mt-0.5">
                      {slot.state === "yours" ? "Your visit" : slot.state === "free" ? "Free" : "Booked"}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 flex items-center gap-3 rounded-2xl bg-[#F6F9F8] px-4 py-3.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0F4C5C] text-white">
                  <Stethoscope className="w-4 h-4" aria-hidden="true" />
                </span>
                <p className="text-sm leading-snug text-[#3E5359]">
                  <span className="font-semibold text-[#10262C]">Booked for 10:30.</span> Your clinic has been told and
                  your doctor can see why you're coming.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clinics using Medora */}
      <section className="bg-white border-y border-[#DCE7E4]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
            <div className="max-w-xl">
              <h2 className="font-display text-4xl sm:text-5xl text-[#10262C]">Clinics on Medora</h2>
              <p className="mt-3 text-[#3E5359] leading-relaxed">
                Each clinic runs its own desk, doctors and records. Choose yours to book a visit.
              </p>
            </div>
            <Link
              href="/clinic/register"
              className="text-sm font-semibold text-[#0F4C5C] underline decoration-[#F0A92E] decoration-2 underline-offset-4 w-fit"
            >
              Add your clinic
            </Link>
          </div>

          {clinics.length === 0 ? (
            <div className="mt-10 rounded-[28px] border border-dashed border-[#0F4C5C]/30 px-6 py-12 text-center">
              <p className="font-display text-3xl text-[#10262C]">No clinics have joined yet</p>
              <p className="mt-3 text-[#3E5359] max-w-md mx-auto leading-relaxed">
                Run a clinic? Set up your desk, add your doctors, and share your booking link with patients.
              </p>
              <Link
                href="/clinic/register"
                className="mt-7 inline-flex items-center justify-center rounded-full bg-[#0F4C5C] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0B3D4A] transition-colors"
              >
                Set up your clinic
              </Link>
            </div>
          ) : (
            <ul className="mt-10 divide-y divide-[#DCE7E4] border-y border-[#DCE7E4]">
              {clinics.map((clinic) => (
                <li key={clinic.id} className="py-6 grid gap-4 md:grid-cols-[1.4fr_1fr_auto] md:items-center">
                  <div>
                    <p className="font-display text-3xl text-[#10262C]">{clinic.name}</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[#5F7277]">
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                      {clinic.location}
                    </p>
                  </div>
                  <div className="text-sm text-[#3E5359] space-y-1">
                    <p>{clinic.hours}</p>
                    <p>
                      {clinic._count.doctors} {clinic._count.doctors === 1 ? "doctor" : "doctors"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <Link
                      href={`/register?clinic=${clinic.slug}`}
                      className="inline-flex items-center rounded-full bg-[#0F4C5C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B3D4A] transition-colors"
                    >
                      Book a visit
                    </Link>
                    <Link
                      href={`/doctors?clinic=${clinic.slug}`}
                      className="inline-flex items-center rounded-full border border-[#0F4C5C]/25 px-5 py-2.5 text-sm font-semibold text-[#0F4C5C] hover:border-[#0F4C5C]/60 transition-colors"
                    >
                      See doctors
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* How a visit works: a real sequence, so it is numbered */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <h2 className="font-display text-4xl sm:text-5xl text-[#10262C] max-w-xl">How a visit works</h2>
        <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {VISIT_STEPS.map((step, i) => (
            <li key={step.title} className="relative">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#0F4C5C] font-display text-2xl text-[#0F4C5C]">
                {i + 1}
              </span>
              {i < VISIT_STEPS.length - 1 && (
                <span
                  className="hidden lg:block absolute top-[22px] left-14 right-0 h-px bg-[#0F4C5C]/20"
                  aria-hidden="true"
                />
              )}
              <h3 className="mt-5 text-lg font-semibold text-[#10262C]">{step.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#3E5359]">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Emergency card */}
      <section className="bg-[#0F4C5C] text-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-24 grid lg:grid-cols-2 gap-14 items-center">
          <div>
            <h2 className="font-display text-4xl sm:text-5xl leading-[1.05]">
              If you can&apos;t speak for yourself, your card can.
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-[#CFE3DE] max-w-lg">
              Every patient gets an emergency card on their phone. A paramedic who scans it sees your blood
              group, allergies and emergency contact, and nothing else from your records.
            </p>
            <Link
              href="/register"
              className="mt-8 inline-flex items-center justify-center rounded-full bg-white px-7 py-3.5 text-[15px] font-semibold text-[#0F4C5C] hover:bg-[#DDEDE8] transition-colors"
            >
              Get your emergency card
            </Link>
          </div>

          <div className="flex justify-center lg:justify-end">
            <div className="w-full max-w-sm rounded-[28px] bg-white p-6 text-[#10262C] shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)] rotate-[-2deg]">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#B4232F]">Emergency medical card</p>
                <ShieldCheck className="w-5 h-5 text-[#0F4C5C]" aria-hidden="true" />
              </div>
              <div className="mt-5 flex gap-5">
                <div className="h-28 w-28 shrink-0 rounded-xl bg-white p-1.5 ring-1 ring-[#DCE7E4]">
                  <QrPattern />
                </div>
                <dl className="text-sm space-y-2.5">
                  <div>
                    <dt className="text-[#5F7277]">Blood group</dt>
                    <dd className="font-display text-3xl leading-none text-[#B4232F]">B+</dd>
                  </div>
                  <div>
                    <dt className="text-[#5F7277]">Allergies</dt>
                    <dd className="font-semibold">Penicillin</dd>
                  </div>
                </dl>
              </div>
              <div className="mt-5 flex items-center gap-2 rounded-2xl bg-[#FBEDEE] px-4 py-3 text-sm text-[#7A1820]">
                <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                Emergency contact shown on scan
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <h2 className="font-display text-4xl sm:text-5xl text-[#10262C] max-w-2xl">
          One place for the whole clinic
        </h2>
        <div className="mt-12 grid md:grid-cols-3 md:divide-x divide-[#DCE7E4] gap-10 md:gap-0">
          <div className="md:pr-10">
            <h3 className="text-xl font-semibold text-[#10262C]">Patients</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#3E5359]">
              Book and cancel visits, keep your prescriptions and lab reports in one place, and check your
              symptoms before you come in.
            </p>
            <div className="mt-6 flex flex-col gap-2 text-sm font-semibold">
              <Link href="/register" className="text-[#0F4C5C] hover:underline underline-offset-4">Create your account</Link>
              <Link href="/symptom-checker" className="text-[#0F4C5C] hover:underline underline-offset-4">Check your symptoms</Link>
            </div>
          </div>
          <div className="md:px-10">
            <h3 className="text-xl font-semibold text-[#10262C]">Doctors</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#3E5359]">
              See today&apos;s appointments, read a patient&apos;s history before they sit down, and send
              prescriptions without paper.
            </p>
            <div className="mt-6 flex flex-col gap-2 text-sm font-semibold">
              <Link href="/doctor/login" className="text-[#0F4C5C] hover:underline underline-offset-4">Doctor sign in</Link>
              <Link href="/doctor/register" className="text-[#0F4C5C] hover:underline underline-offset-4">Join a clinic</Link>
            </div>
          </div>
          <div className="md:pl-10">
            <h3 className="text-xl font-semibold text-[#10262C]">Clinic staff</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#3E5359]">
              Approve your doctors, confirm bookings, and keep an eye on the day from the clinic desk.
            </p>
            <div className="mt-6 flex flex-col gap-2 text-sm font-semibold">
              <Link href="/clinic/login" className="text-[#0F4C5C] hover:underline underline-offset-4">Clinic desk sign in</Link>
              <Link href="/clinic/register" className="text-[#0F4C5C] hover:underline underline-offset-4">Set up your clinic</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy, in plain words */}
      <section className="border-t border-[#DCE7E4] bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14 lg:py-16 grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DDEDE8] text-[#0F4C5C]">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </span>
          <div className="max-w-3xl">
            <h2 className="font-display text-3xl text-[#10262C]">Your records stay with your clinic</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#3E5359]">
              Medical notes are locked before they are saved, and one clinic can never see another clinic&apos;s
              patients. Only you and your doctors can read your history.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
