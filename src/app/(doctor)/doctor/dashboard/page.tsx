"use client";

import { useState, useEffect } from "react";
import {
  getDoctorAppointmentsAction,
  acceptAppointmentAction,
  rescheduleAppointmentAction,
  createPrescriptionAction,
  getDoctorFollowupsAction,
  replyFollowupAction,
  lookupPatientHistoryAction,
} from "@/actions/doctorActions";
import { encryptClientPayload } from "@/lib/e2ee-client";
import {
  CLINIC_TIME_SLOTS,
  formatSlotLabel,
  getLocalDateStr,
  isSlotPastForDate,
} from "@/lib/slots";
import {
  Calendar,
  Plus,
  Trash2,
  FileText,
  Search,
  MessageSquare,
  CheckCircle,
  AlertCircle,
  Send,
  Lock,
  FlaskConical,
  ExternalLink,
  Download,
} from "lucide-react";
import QRCameraScanner from "@/components/QRCameraScanner";

interface AppointmentItem {
  id: number;
  appointment_date: Date;
  appointment_time: string;
  reason: string | null;
  status: string;
  patient: {
    id: number;
    patientId: string;
    full_name: string;
    phone: string;
    email: string;
    gender: string;
    age: number | null;
    blood_group: string | null;
  };
}

interface MedicineRow {
  medicine_name: string;
  purpose: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
}

export default function DoctorDashboardPage() {
  const [activeTab, setActiveTab] = useState<"appointments" | "prescription" | "lookup" | "followups">("appointments");
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [rescheduleModal, setRescheduleModal] = useState<{ open: boolean; apptId: number | null }>({
    open: false,
    apptId: null,
  });
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("10:00");

  const [prescPatientId, setPrescPatientId] = useState("");
  const [prescDiagnosis, setPrescDiagnosis] = useState("");
  const [prescTests, setPrescTests] = useState("");
  const [prescFollowupDate, setPrescFollowupDate] = useState("");
  const [medicines, setMedicines] = useState<MedicineRow[]>([
    { medicine_name: "", purpose: "", dosage: "500mg", route: "Oral", frequency: "Twice daily", duration: "5 days" },
  ]);
  const [prescSubmitting, setPrescSubmitting] = useState(false);

  const [searchPatientId, setSearchPatientId] = useState("");
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const [followups, setFollowups] = useState<any[]>([]);
  const [replyMessage, setReplyMessage] = useState<{ [key: number]: string }>({});

  const loadAppointments = async () => {
    const res = await getDoctorAppointmentsAction();
    if (res.success && res.appointments) {
      setAppointments(res.appointments as AppointmentItem[]);
    }
  };

  const loadFollowups = async () => {
    const res = await getDoctorFollowupsAction();
    if (res.success && res.followups) {
      setFollowups(res.followups);
    }
  };

  useEffect(() => {
    loadAppointments();
    loadFollowups();
  }, []);

  const handleAccept = async (id: number) => {
    setErr("");
    setMsg("");
    setLoading(true);
    try {
      const res = await acceptAppointmentAction(id);
      if (res.success) {
        setMsg(res.message || "Appointment confirmed.");
        loadAppointments();
      } else {
        setErr(res.error || "Failed to accept appointment");
      }
    } catch {
      setErr("Unable to confirm appointment right now.");
    } finally {
      setLoading(false);
    }
  };

  const handleRescheduleSubmit = async () => {
    if (!rescheduleModal.apptId || !newDate || !newTime) {
      setErr("Please pick both a new date and time window.");
      return;
    }
    setErr("");
    setMsg("");
    setLoading(true);
    try {
      const res = await rescheduleAppointmentAction(rescheduleModal.apptId, newDate, newTime);
      if (res.success) {
        setMsg(res.message || "Rescheduled successfully");
        setRescheduleModal({ open: false, apptId: null });
        loadAppointments();
      } else {
        setErr(res.error || "Failed to reschedule");
      }
    } catch {
      setErr("Unable to reschedule appointment right now.");
    } finally {
      setLoading(false);
    }
  };

  const addMedicineRow = () => {
    setMedicines((prev) => [
      ...prev,
      { medicine_name: "", purpose: "", dosage: "500mg", route: "Oral", frequency: "Twice daily", duration: "5 days" },
    ]);
  };

  const removeMedicineRow = (index: number) => {
    setMedicines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMedicineChange = (index: number, field: keyof MedicineRow, val: string) => {
    setMedicines((prev) => {
      const copy = [...prev];
      copy[index][field] = val;
      return copy;
    });
  };

  const handlePrescriptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    setPrescSubmitting(true);
    try {
      const [encDiagnosis, encTests] = await Promise.all([
        encryptClientPayload(prescDiagnosis),
        prescTests ? encryptClientPayload(prescTests) : Promise.resolve(""),
      ]);

      const res = await createPrescriptionAction({
        patientId: prescPatientId,
        diagnosis: encDiagnosis,
        tests: encTests || undefined,
        follow_up_date: prescFollowupDate || undefined,
        medicines,
      });

      if (res.success) {
        setMsg(`Prescription #${res.prescriptionId} encrypted & saved to patient's record.`);
        setPrescPatientId("");
        setPrescDiagnosis("");
        setPrescTests("");
        setPrescFollowupDate("");
        setMedicines([{ medicine_name: "", purpose: "", dosage: "500mg", route: "Oral", frequency: "Twice daily", duration: "5 days" }]);
      } else {
        setErr(res.error || "Failed to issue prescription");
      }
    } catch {
      setErr("Unable to issue prescription right now.");
    } finally {
      setPrescSubmitting(false);
    }
  };

  const handlePatientLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchPatientId) return;
    setErr("");
    setLookupLoading(true);
    try {
      const res = await lookupPatientHistoryAction(searchPatientId);
      if (res.success) {
        setLookupResult(res.patient);
      } else {
        setLookupResult(null);
        setErr(res.error || "Patient not found");
      }
    } catch {
      setLookupResult(null);
      setErr("Unable to look up patient record right now.");
    } finally {
      setLookupLoading(false);
    }
  };

  const handleReplyFollowup = async (id: number) => {
    const text = replyMessage[id];
    if (!text) return;
    setErr("");
    try {
      const encText = await encryptClientPayload(text);
      const res = await replyFollowupAction(id, encText);
      if (res.success) {
        setMsg(res.message || "Advice sent!");
        loadFollowups();
        setReplyMessage((prev) => ({ ...prev, [id]: "" }));
      } else {
        setErr(res.error || "Failed to send note");
      }
    } catch {
      setErr("Unable to send clinical guidance right now.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Architectural Header */}
      <div className="medora-card bg-white p-7 sm:p-9 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center space-x-2 text-[11px] font-medium text-[#0f4c5c] bg-[#e8f0ef] px-3 py-1 rounded-full">
            <Lock className="w-3 h-3" />
            <span>Clinician Vault · Encrypted Chart Access</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#14181f]">
            Physician Clinical Workspace
          </h1>
          <p className="text-xs text-[#5b616e]">
            Review schedules, decrypt patient records cleanly, and author electronic prescriptions.
          </p>
        </div>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-[#e8f0ef] border border-[#cbdcdc] text-[#0f4c5c] text-xs flex items-center space-x-2">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {err && (
        <div className="p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#7f1d1d] text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#e5e2da] space-x-4 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab("appointments")}
          className={`flex items-center space-x-2 px-3 py-3 text-xs font-semibold border-b-2 transition ${
            activeTab === "appointments"
              ? "border-[#0f4c5c] text-[#0f4c5c]"
              : "border-transparent text-[#5b616e] hover:text-[#14181f]"
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Appointments ({appointments.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("prescription")}
          className={`flex items-center space-x-2 px-3 py-3 text-xs font-semibold border-b-2 transition ${
            activeTab === "prescription"
              ? "border-[#0f4c5c] text-[#0f4c5c]"
              : "border-transparent text-[#5b616e] hover:text-[#14181f]"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Write Prescription</span>
        </button>

        <button
          onClick={() => setActiveTab("lookup")}
          className={`flex items-center space-x-2 px-3 py-3 text-xs font-semibold border-b-2 transition ${
            activeTab === "lookup"
              ? "border-[#0f4c5c] text-[#0f4c5c]"
              : "border-transparent text-[#5b616e] hover:text-[#14181f]"
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>Patient & QR Lookup</span>
        </button>

        <button
          onClick={() => setActiveTab("followups")}
          className={`flex items-center space-x-2 px-3 py-3 text-xs font-semibold border-b-2 transition ${
            activeTab === "followups"
              ? "border-[#0f4c5c] text-[#0f4c5c]"
              : "border-transparent text-[#5b616e] hover:text-[#14181f]"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Patient Inquiries ({followups.length})</span>
        </button>
      </div>

      {/* Tab 1 */}
      {activeTab === "appointments" && (
        <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
          <h3 className="text-base font-semibold text-[#14181f]">Scheduled Consultations</h3>

          {appointments.length === 0 ? (
            <p className="text-xs text-[#5b616e] py-8 text-center">No patient consultations assigned.</p>
          ) : (
            <div className="divide-y divide-[#e5e2da]">
              {appointments.map((appt) => (
                <div key={appt.id} className="py-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-[#14181f] text-sm">{appt.patient.full_name}</span>
                      <span className="text-xs font-mono bg-[#f2f0ea] text-[#3b414d] px-2 py-0.5 rounded">
                        {appt.patient.patientId}
                      </span>
                    </div>
                    <p className="text-xs text-[#5b616e]">
                      {appt.patient.gender} · {appt.patient.age || "N/A"} yrs · Blood: {appt.patient.blood_group || "N/A"} · {appt.patient.phone}
                    </p>
                    <p className="text-xs text-[#14181f] font-medium">
                      {new Date(appt.appointment_date).toLocaleDateString("en-GB")} at{" "}
                      <span className="font-mono">{appt.appointment_time}</span>
                    </p>
                    {appt.reason && (
                      <p className="text-xs text-[#3b414d] bg-[#faf9f6] p-2 rounded border border-[#e5e2da]">
                        Reason: {appt.reason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center space-x-2.5">
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded capitalize border ${
                        appt.status === "accepted" || appt.status === "confirmed"
                          ? "bg-[#e8f0ef] text-[#0f4c5c] border-[#cbdcdc]"
                          : appt.status === "rescheduled"
                          ? "bg-[#fffbeb] text-[#78350f] border-[#fde68a]"
                          : "bg-[#faf9f6] text-[#5b616e] border-[#e5e2da]"
                      }`}
                    >
                      {appt.status}
                    </span>

                    {appt.status !== "accepted" && appt.status !== "confirmed" && (
                      <button
                        onClick={() => handleAccept(appt.id)}
                        disabled={loading}
                        className="px-3 py-1.5 bg-[#0f4c5c] hover:bg-[#0a3540] text-white text-xs font-semibold rounded-lg transition"
                      >
                        Confirm
                      </button>
                    )}

                    <button
                      onClick={() => {
                        const existingDate = getLocalDateStr(new Date(appt.appointment_date));
                        const today = getLocalDateStr();
                        const targetDate = existingDate >= today ? existingDate : today;
                        setNewDate(targetDate);
                        const firstOpen = CLINIC_TIME_SLOTS.find(
                          (slot) => !isSlotPastForDate(slot, targetDate, new Date())
                        );
                        setNewTime(firstOpen || CLINIC_TIME_SLOTS[0]);
                        setRescheduleModal({ open: true, apptId: appt.id });
                      }}
                      className="px-3 py-1.5 border border-[#d5d1c6] hover:bg-[#f2f0ea] text-[#14181f] text-xs font-semibold rounded-lg transition"
                    >
                      Reschedule
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2 */}
      {activeTab === "prescription" && (
        <div className="medora-card p-6 sm:p-10 space-y-6 bg-white">
          <div className="flex justify-between items-start border-b border-[#e5e2da] pb-4">
            <div>
              <h3 className="text-lg font-semibold text-[#14181f]">Author Electronic Prescription</h3>
              <p className="text-xs text-[#5b616e] mt-0.5">
                Diagnoses & tests are encrypted in the browser prior to transmission.
              </p>
            </div>
            <Lock className="w-4 h-4 text-[#0f4c5c]" />
          </div>

          <form onSubmit={handlePrescriptionSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3b414d] mb-1">Patient ID *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. PAT-1001"
                  value={prescPatientId}
                  onChange={(e) => setPrescPatientId(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3b414d] mb-1">Follow-Up Review Date</label>
                <input
                  type="date"
                  value={prescFollowupDate}
                  onChange={(e) => setPrescFollowupDate(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3b414d] mb-1">Clinical Diagnosis *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Diagnosis notes (encrypted E2E)"
                  value={prescDiagnosis}
                  onChange={(e) => setPrescDiagnosis(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3b414d] mb-1">Lab Tests Ordered</label>
                <textarea
                  rows={2}
                  placeholder="e.g. CBC, Lipid Panel"
                  value={prescTests}
                  onChange={(e) => setPrescTests(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center border-b border-[#e5e2da] pb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5b616e]">
                  Medications
                </span>
                <button
                  type="button"
                  onClick={addMedicineRow}
                  className="flex items-center space-x-1 text-xs font-semibold text-[#0f4c5c] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Row</span>
                </button>
              </div>

              <div className="space-y-3">
                {medicines.map((m, idx) => (
                  <div key={idx} className="p-3 bg-[#faf9f6] border border-[#e5e2da] rounded-lg grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                    <div className="col-span-2">
                      <label className="block text-[11px] font-medium text-[#5b616e] mb-1">Drug Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Paracetamol"
                        value={m.medicine_name}
                        onChange={(e) => handleMedicineChange(idx, "medicine_name", e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-[#d5d1c6] rounded text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5b616e] mb-1">Dosage</label>
                      <input
                        type="text"
                        required
                        value={m.dosage}
                        onChange={(e) => handleMedicineChange(idx, "dosage", e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-[#d5d1c6] rounded text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5b616e] mb-1">Route</label>
                      <select
                        value={m.route}
                        onChange={(e) => handleMedicineChange(idx, "route", e.target.value)}
                        className="w-full px-2 py-1.5 border border-[#d5d1c6] rounded text-xs bg-white"
                      >
                        <option value="Oral">Oral</option>
                        <option value="Intravenous">Intravenous</option>
                        <option value="Intramuscular">Intramuscular</option>
                        <option value="Topical">Topical</option>
                        <option value="Inhalation">Inhalation</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5b616e] mb-1">Frequency</label>
                      <select
                        value={m.frequency}
                        onChange={(e) => handleMedicineChange(idx, "frequency", e.target.value)}
                        className="w-full px-2 py-1.5 border border-[#d5d1c6] rounded text-xs bg-white"
                      >
                        <option value="Once daily">Once daily</option>
                        <option value="Twice daily">Twice daily</option>
                        <option value="Three times daily">Three times daily</option>
                        <option value="As needed">As needed</option>
                      </select>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="text"
                        placeholder="5 days"
                        value={m.duration}
                        onChange={(e) => handleMedicineChange(idx, "duration", e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-[#d5d1c6] rounded text-xs bg-white"
                      />
                      {medicines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMedicineRow(idx)}
                          className="p-1.5 text-[#a61b1b] hover:bg-[#fef2f2] rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={prescSubmitting}
              className="medora-btn-primary w-full !py-3 text-sm disabled:opacity-60"
            >
              {prescSubmitting ? "Encrypting & Issuing..." : "Encrypt & Issue Prescription"}
            </button>
          </form>
        </div>
      )}

      {/* Tab 3 */}
      {activeTab === "lookup" && (
        <div className="space-y-6">
          <QRCameraScanner
            title="Scan Patient Emergency QR"
            subtitle="Scan a badge or upload an image to decrypt clinical history"
            onScanSuccess={async (scannedId) => {
              setErr("");
              setSearchPatientId(scannedId);
              setLookupLoading(true);
              const res = await lookupPatientHistoryAction(scannedId);
              setLookupLoading(false);
              if (res.success && res.patient) {
                setLookupResult(res.patient);
              } else {
                setLookupResult(null);
                setErr(res.error || "Patient not found");
              }
            }}
          />

          <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
            <h3 className="text-base font-semibold text-[#14181f]">Direct Patient ID Lookup</h3>
            <form onSubmit={handlePatientLookup} className="flex gap-3 max-w-md">
              <input
                type="text"
                required
                placeholder="PAT-..."
                value={searchPatientId}
                onChange={(e) => setSearchPatientId(e.target.value)}
                className="flex-1 px-4 py-2 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="medora-btn-primary !text-xs !py-2 !px-5"
              >
                {lookupLoading ? "Decrypting..." : "Lookup"}
              </button>
            </form>

            {lookupResult && (
              <div className="mt-6 p-6 rounded-xl border border-[#e5e2da] bg-[#faf9f6] space-y-4">
                <div className="flex justify-between items-start border-b border-[#e5e2da] pb-3">
                  <div>
                    <h4 className="text-base font-semibold text-[#14181f]">{lookupResult.full_name}</h4>
                    <p className="text-xs text-[#5b616e] font-mono">{lookupResult.patientId}</p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 bg-[#fef2f2] text-[#a61b1b] border border-[#fecaca] rounded">
                    Blood Group: {lookupResult.blood_group || "N/A"}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-[#5b616e]">Gender / Age</span>
                    <p className="font-medium text-[#14181f]">{lookupResult.gender} / {lookupResult.age || "N/A"} yrs</p>
                  </div>
                  <div>
                    <span className="text-[#5b616e]">Phone</span>
                    <p className="font-mono font-medium text-[#14181f]">{lookupResult.phone}</p>
                  </div>
                  <div>
                    <span className="text-[#5b616e]">Emergency Contact</span>
                    <p className="font-medium text-[#14181f]">{lookupResult.emergency_name || "N/A"}</p>
                  </div>
                  <div>
                    <span className="text-[#5b616e]">Emergency Phone</span>
                    <p className="font-mono font-medium text-[#a61b1b]">{lookupResult.emergency_phone || "N/A"}</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#e5e2da] text-xs space-y-1.5 text-[#3b414d]">
                  <p><strong>Conditions:</strong> {lookupResult.medicalHistory?.conditions || "None"}</p>
                  <p><strong>Allergies / Surgeries:</strong> {lookupResult.medicalHistory?.surgery_details || "None"}</p>
                </div>

                {lookupResult.labReports && lookupResult.labReports.length > 0 && (
                  <div className="pt-3 border-t border-[#e5e2da] space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0f4c5c] flex items-center space-x-1.5">
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>Uploaded Lab Reports ({lookupResult.labReports.length})</span>
                    </p>
                    <div className="space-y-2">
                      {lookupResult.labReports.map((lab: any) => (
                        <div
                          key={lab.id}
                          className="p-3 rounded-lg bg-white border border-[#e5e2da] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#14181f]">
                              {lab.test_name}{" "}
                              <span className="font-mono text-[10px] text-[#0f4c5c] ml-1">
                                · {lab.category || "Diagnostic"}
                              </span>
                            </p>
                            {lab.notes && <p className="text-[#5b616e] mt-0.5">{lab.notes}</p>}
                          </div>
                          {lab.pdfUrl && (
                            <div className="flex items-center space-x-2 flex-shrink-0">
                              <a
                                href={lab.pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-[#e8f0ef] text-[#0f4c5c] font-semibold hover:bg-[#dce8e6] transition"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>View PDF</span>
                              </a>
                              <a
                                href={`${lab.pdfUrl}?download=1`}
                                className="inline-flex items-center space-x-1 px-2 py-1 rounded-md border border-[#d5d1c6] text-[#3b414d] hover:bg-[#faf9f6] transition"
                                title={lab.pdfName || "Download PDF"}
                              >
                                <Download className="w-3 h-3" />
                              </a>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4 */}
      {activeTab === "followups" && (
        <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
          <h3 className="text-base font-semibold text-[#14181f]">Follow-Up Patient Inquiries</h3>

          {followups.length === 0 ? (
            <p className="text-xs text-[#5b616e] py-8 text-center">No follow-up inquiries pending.</p>
          ) : (
            <div className="space-y-4">
              {followups.map((f) => (
                <div key={f.id} className="p-5 rounded-xl border border-[#e5e2da] bg-[#faf9f6] space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-[#14181f]">
                      {f.patient?.full_name || f.patient_id} ({f.patient_id})
                    </span>
                    <span className="font-mono text-[#5b616e]">
                      {new Date(f.created_at).toLocaleDateString("en-GB")}
                    </span>
                  </div>

                  <p className="text-xs text-[#3b414d] bg-white p-3 rounded border border-[#e5e2da]">
                    {f.description}
                  </p>

                  {f.doctor_message ? (
                    <div className="p-3 bg-[#e8f0ef] border-l-2 border-[#0f4c5c] rounded text-xs text-[#14181f]">
                      <strong>Your Note:</strong> {f.doctor_message}
                    </div>
                  ) : (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Write confidential clinical guidance..."
                        value={replyMessage[f.id] || ""}
                        onChange={(e) => setReplyMessage((prev) => ({ ...prev, [f.id]: e.target.value }))}
                        className="flex-1 px-3 py-2 bg-white border border-[#d5d1c6] rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleReplyFollowup(f.id)}
                        className="medora-btn-primary !text-xs !py-2 !px-4 space-x-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Encrypt & Send</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleModal.open && (
        <div className="fixed inset-0 z-50 bg-[#14181f]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-[#e5e2da]">
            <h4 className="font-semibold text-sm text-[#14181f]">Reschedule Visit</h4>
            <div>
              <label className="block text-xs font-medium text-[#5b616e] mb-1">New Date</label>
              <input
                type="date"
                min={getLocalDateStr()}
                value={newDate}
                onChange={(e) => {
                  const picked = e.target.value;
                  setNewDate(picked);
                  if (picked && isSlotPastForDate(newTime, picked, new Date())) {
                    const nextSlot = CLINIC_TIME_SLOTS.find(
                      (s) => !isSlotPastForDate(s, picked, new Date())
                    );
                    if (nextSlot) setNewTime(nextSlot);
                  }
                }}
                className="w-full px-3 py-2 border border-[#d5d1c6] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5b616e] mb-1">New Time Window</label>
              <select
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-full px-3 py-2 border border-[#d5d1c6] rounded-lg text-sm bg-white"
              >
                {CLINIC_TIME_SLOTS.filter(
                  (slot) => !newDate || !isSlotPastForDate(slot, newDate, new Date())
                ).map((slot) => (
                  <option key={slot} value={slot}>
                    {formatSlotLabel(slot)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleModal({ open: false, apptId: null })}
                className="px-3 py-1.5 text-xs text-[#5b616e] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRescheduleSubmit}
                disabled={loading}
                className="medora-btn-primary !text-xs !py-2 !px-4 disabled:opacity-60"
              >
                {loading ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
