"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  getAvailableDoctorsAction,
  bookAppointmentAction,
} from "@/actions/patientActions";
import { encryptClientPayload } from "@/lib/e2ee-client";
import {
  CLINIC_TIME_SLOTS,
  formatSlotLabel,
  getLocalDateStr,
  getTomorrowDateStr,
  isSlotPastForDate,
} from "@/lib/slots";
import {
  Calendar,
  Clock,
  Stethoscope,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Lock,
} from "lucide-react";

interface DoctorItem {
  id: number;
  doctor_id: string;
  first_name: string;
  last_name: string;
  specialty: string;
  consultation_fee: unknown;
  experience: string | null;
}

const SPECIALTIES = [
  "All",
  "General Physician",
  "Cardiologist",
  "ENT Specialist",
  "Dermatologist",
  "Orthopedic",
  "Pediatrician",
  "Neurologist",
];

function AppointmentsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialSpec = searchParams.get("specialty");

  const [selectedSpecialty, setSelectedSpecialty] = useState(
    initialSpec && SPECIALTIES.includes(initialSpec) ? initialSpec : "All"
  );
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);

  // Sync live clinic clock cleanly (supports server-time offset + ticking display)
  const [mounted, setMounted] = useState(false);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowTick, setNowTick] = useState(() => new Date());

  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [checkingSlots, setCheckingSlots] = useState(false);
  const [slotFetchError, setSlotFetchError] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Tick live time every second so the live clinic clock & past-slot threshold stay exact
  useEffect(() => {
    setMounted(true);
    setAppointmentDate((prev) => prev || getLocalDateStr());
    const id = setInterval(() => {
      setNowTick(new Date(Date.now() + serverOffsetMs));
    }, 1000);
    return () => clearInterval(id);
  }, [serverOffsetMs]);

  useEffect(() => {
    let active = true;
    async function load() {
      setDoctorsLoading(true);
      try {
        const res = await getAvailableDoctorsAction(selectedSpecialty);
        if (!active) return;
        if ("sessionExpired" in res && res.sessionExpired) {
          window.location.assign("/login");
          return;
        }
        if (res.success && res.doctors) {
          setDoctors(res.doctors as DoctorItem[]);
          if (res.doctors.length > 0) {
            setSelectedDoctorId(res.doctors[0].id);
          } else {
            setSelectedDoctorId(null);
          }
        }
      } catch {
        // Ignore transient fetch issues cleanly
      } finally {
        if (active) setDoctorsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedSpecialty]);

  // Instant cache-free REST check of booked slots + live server clock
  useEffect(() => {
    let cancelled = false;
    async function checkCollisions() {
      if (!selectedDoctorId || !appointmentDate) {
        setBookedSlots([]);
        setCheckingSlots(false);
        return;
      }
      setCheckingSlots(true);
      setSlotFetchError("");
      try {
        const resp = await fetch(
          `/api/appointments/slots?doctorId=${encodeURIComponent(String(selectedDoctorId))}&date=${encodeURIComponent(appointmentDate)}`,
          { cache: "no-store" }
        );
        const res = await resp.json();
        if (cancelled) return;
        if (typeof res.serverNowMs === "number") {
          const offset = res.serverNowMs - Date.now();
          setServerOffsetMs(offset);
          setNowTick(new Date(Date.now() + offset));
        }
        if (res.success && Array.isArray(res.bookedTimes)) {
          setBookedSlots(res.bookedTimes);
        } else {
          setBookedSlots([]);
        }
      } catch {
        if (!cancelled) {
          setBookedSlots([]);
          setSlotFetchError("Live schedule sync failed. Showing clinic hours.");
        }
      } finally {
        if (!cancelled) setCheckingSlots(false);
      }
    }
    checkCollisions();
    return () => {
      cancelled = true;
    };
  }, [selectedDoctorId, appointmentDate]);

  const liveNow = nowTick;
  const todayStr = getLocalDateStr(liveNow);
  const tomorrowStr = getTomorrowDateStr(liveNow);
  const isTodaySelected = appointmentDate === todayStr;

  const slotStates = useMemo(() => {
    return CLINIC_TIME_SLOTS.map((slot) => {
      const isPast = isSlotPastForDate(slot, appointmentDate, liveNow);
      const isBooked = bookedSlots.includes(slot);
      return { slot, isPast, isBooked, isAvailable: !isPast && !isBooked };
    });
  }, [appointmentDate, bookedSlots, liveNow]);

  const upcomingSlots = useMemo(
    () => slotStates.filter((s) => !s.isPast),
    [slotStates]
  );

  const pastCount = slotStates.length - upcomingSlots.length;
  const firstOpenSlot = upcomingSlots.find((s) => s.isAvailable)?.slot || "";

  // Auto-select valid upcoming slot whenever selected slot becomes booked/elapsed
  useEffect(() => {
    const currentState = slotStates.find((s) => s.slot === appointmentTime);
    if (!appointmentTime || !currentState || !currentState.isAvailable) {
      setAppointmentTime(firstOpenSlot);
    }
  }, [slotStates, appointmentTime, firstOpenSlot]);

  const liveTimeDisplay = liveNow.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctorId) {
      setError("Please select a doctor");
      return;
    }
    if (!appointmentTime) {
      setError("No available upcoming time slot selected.");
      return;
    }
    if (isSlotPastForDate(appointmentTime, appointmentDate, new Date(Date.now() + serverOffsetMs))) {
      setError("That time slot has just elapsed. Please pick the next upcoming slot.");
      return;
    }
    if (bookedSlots.includes(appointmentTime)) {
      setError("This slot is already reserved. Choose another time.");
      return;
    }
    setError("");
    setLoading(true);

    try {
      const encryptedReason = await encryptClientPayload(reason);

      const res = await bookAppointmentAction({
        doctorId: selectedDoctorId,
        appointmentDate,
        appointmentTime,
        reason: encryptedReason,
      });

      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          router.push("/patient/dashboard");
        }, 900);
      } else {
        setError(res.error || "Failed to book appointment");
        if ("sessionExpired" in res && res.sessionExpired) {
          setTimeout(() => {
            window.location.assign("/login");
          }, 1200);
        }
      }
    } catch {
      setError("Could not complete booking. Please refresh and sign in again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 bg-[#faf9f6]">
      <Link
        href="/patient/dashboard"
        className="inline-flex items-center space-x-2 text-xs font-semibold text-[#0f4c5c] hover:underline mb-8"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Return to Patient Chart</span>
      </Link>

      <div className="medora-card p-8 sm:p-12 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#e5e2da] pb-6 mb-8 gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#0f4c5c]">
              Medora Scheduling
            </p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#14181f] mt-1">
              Schedule a Consultation
            </h2>
          </div>
          <span className="inline-flex items-center space-x-1.5 text-[11px] font-medium text-[#0f4c5c] bg-[#e8f0ef] px-3 py-1 rounded-full w-fit">
            <Lock className="w-3 h-3" />
            <span>Notes Encrypted E2E</span>
          </span>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] flex items-start space-x-3 text-[#7f1d1d] text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 p-5 rounded-xl bg-[#e8f0ef] border border-[#cbdcdc] flex items-start space-x-3 text-[#0f4c5c] text-xs">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">Appointment Scheduled</p>
              <p className="mt-0.5">Your visit has been locked in. Redirecting to your chart...</p>
            </div>
          </div>
        )}

        <form onSubmit={handleBook} className="space-y-8">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b616e] mb-3">
              1. Medical Specialty
            </label>
            <div className="flex flex-wrap gap-2">
              {SPECIALTIES.map((spec) => (
                <button
                  key={spec}
                  type="button"
                  onClick={() => setSelectedSpecialty(spec)}
                  className={`text-xs font-medium px-3.5 py-1.5 rounded-full border transition ${
                    selectedSpecialty === spec
                      ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                      : "bg-[#faf9f6] text-[#3b414d] border-[#e5e2da] hover:border-[#cfc9bc]"
                  }`}
                >
                  {spec}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b616e] mb-3">
              2. Select Physician
            </label>
            {doctorsLoading ? (
              <p className="text-xs text-[#5b616e] p-4 bg-[#faf9f6] rounded-lg border border-[#e5e2da]">
                Loading clinic physicians...
              </p>
            ) : doctors.length === 0 ? (
              <p className="text-xs text-[#5b616e] p-4 bg-[#faf9f6] rounded-lg border border-[#e5e2da]">
                No practicing physicians found for &ldquo;{selectedSpecialty}&rdquo;. Choose another department.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {doctors.map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDoctorId(doc.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition flex items-start space-x-3 ${
                      selectedDoctorId === doc.id
                        ? "border-[#0f4c5c] bg-[#e8f0ef]/60"
                        : "border-[#e5e2da] bg-[#faf9f6] hover:border-[#cfc9bc]"
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-white border border-[#e5e2da] text-[#0f4c5c]">
                      <Stethoscope className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[#14181f]">
                        Dr. {doc.first_name} {doc.last_name}
                      </p>
                      <p className="text-xs text-[#0f4c5c] font-medium">{doc.specialty}</p>
                      <p className="text-[11px] text-[#5b616e] mt-1 font-mono">
                        Fee: ₹{String(doc.consultation_fee || 500)} · {doc.experience || "Consultant"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b616e] mb-2 flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#0f4c5c]" />
                  <span>3. Select Date</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    required
                    min={mounted ? todayStr : undefined}
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full sm:w-56 px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                  />
                  <button
                    type="button"
                    onClick={() => setAppointmentDate(todayStr)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border transition ${
                      appointmentDate === todayStr
                        ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                        : "bg-[#faf9f6] text-[#3b414d] border-[#e5e2da] hover:border-[#0f4c5c]"
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppointmentDate(tomorrowStr)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border transition ${
                      appointmentDate === tomorrowStr
                        ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                        : "bg-[#faf9f6] text-[#3b414d] border-[#e5e2da] hover:border-[#0f4c5c]"
                    }`}
                  >
                    Tomorrow
                  </button>
                </div>
              </div>

              {/* Live Ticking Clinic Clock */}
              <div className="inline-flex items-center space-x-2 px-3 py-2 rounded-lg bg-[#e8f0ef]/80 border border-[#cbdcdc] text-xs w-fit">
                <span className="w-2 h-2 rounded-full bg-[#16a34a] animate-pulse" />
                <span className="text-[#5b616e] font-medium">Live Time:</span>
                <span className="font-mono font-semibold text-[#0f4c5c]">
                  {mounted ? liveTimeDisplay : "Syncing..."}
                </span>
              </div>
            </div>

            {appointmentDate && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b616e] flex items-center space-x-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#0f4c5c]" />
                    <span>Available 15-Minute Windows</span>
                  </label>
                  {isTodaySelected && pastCount > 0 && (
                    <span className="text-[11px] font-mono text-[#5b616e]">
                      {pastCount} earlier window{pastCount === 1 ? "" : "s"} elapsed before{" "}
                      {mounted ? liveTimeDisplay : "Syncing..."}
                    </span>
                  )}
                </div>

                {slotFetchError && (
                  <p className="text-[11px] text-[#b45309]">{slotFetchError}</p>
                )}

                {checkingSlots ? (
                  <p className="text-xs text-[#5b616e] py-2">Checking live clinic schedule...</p>
                ) : upcomingSlots.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#fffbeb] border border-[#fde68a] text-xs text-[#78350f] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span>
                      Clinic consultation hours (9:00 AM – 6:00 PM) for today have ended based on live time (
                      {mounted ? liveTimeDisplay : "Syncing..."}).
                    </span>
                    <button
                      type="button"
                      onClick={() => setAppointmentDate(tomorrowStr)}
                      className="px-3 py-1.5 rounded-lg bg-[#0f4c5c] text-white font-semibold whitespace-nowrap w-fit"
                    >
                      Select Tomorrow
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {upcomingSlots.map(({ slot, isBooked }) => {
                      const isSelected = appointmentTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isBooked}
                          onClick={() => setAppointmentTime(slot)}
                          className={`py-2 px-2 text-xs font-mono font-medium rounded-lg border text-center transition ${
                            isBooked
                              ? "bg-[#f2f0ea] text-[#9ca2ae] border-[#e5e2da] cursor-not-allowed line-through"
                              : isSelected
                              ? "bg-[#0f4c5c] text-white border-[#0f4c5c]"
                              : "bg-white text-[#14181f] border-[#e5e2da] hover:border-[#0f4c5c]"
                          }`}
                        >
                          {formatSlotLabel(slot)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b616e] mb-2">
              4. Reason for Visit <span className="text-[10px] font-normal lowercase text-[#0f4c5c]">(encrypted in browser)</span>
            </label>
            <textarea
              required
              rows={3}
              placeholder="Briefly describe your symptoms or visit purpose..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
            />
          </div>

          <button
            type="submit"
            disabled={
              loading ||
              !selectedDoctorId ||
              !appointmentDate ||
              !appointmentTime ||
              bookedSlots.includes(appointmentTime)
            }
            className="medora-btn-primary w-full !py-3.5 text-sm disabled:opacity-50"
          >
            {loading
              ? "Encrypting & Confirming..."
              : appointmentTime
              ? `Confirm Visit for ${formatSlotLabel(appointmentTime)}`
              : "No Upcoming Window Selected"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function BookAppointmentPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#5b616e]">Loading booking window...</div>}>
      <AppointmentsInner />
    </Suspense>
  );
}
