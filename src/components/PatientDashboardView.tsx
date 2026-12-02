"use client";

import { useState } from "react";
import Link from "next/link";
import QRCodeCard from "@/components/QRCodeCard";
import PrescriptionPrintModal, { PrescriptionData } from "@/components/PrescriptionPrintModal";
import {
  saveMedicalHistoryAction,
  submitFollowupAction,
  cancelAppointmentAction,
} from "@/actions/patientActions";
import { encryptClientPayload } from "@/lib/e2ee-client";
import {
  CalendarPlus,
  FileText,
  Clock,
  HeartPulse,
  Pill,
  Printer,
  Plus,
  FlaskConical,
  X,
  Lock,
  MessageSquare,
  Edit3,
  Upload,
  Download,
  ExternalLink,
  AlertCircle,
} from "lucide-react";

interface PatientDashboardViewProps {
  initialPatient: any;
}

export default function PatientDashboardView({ initialPatient }: PatientDashboardViewProps) {
  const [patient, setPatient] = useState(initialPatient);
  const [activePrintPrescription, setActivePrintPrescription] = useState<PrescriptionData | null>(null);
  const [takenPills, setTakenPills] = useState<number[]>([]);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const handleCancelAppointment = async (appointmentId: number) => {
    if (!window.confirm("Cancel this appointment? The time slot will be released.")) return;
    setCancellingId(appointmentId);
    const res = await cancelAppointmentAction(appointmentId);
    setCancellingId(null);
    if (!res.success) {
      window.alert(res.error || "Unable to cancel right now.");
      return;
    }
    setPatient((prev: any) => ({
      ...prev,
      appointments: prev.appointments.map((a: any) =>
        a.id === appointmentId ? { ...a, status: "cancelled" } : a
      ),
    }));
  };

  const togglePillTaken = (id: number) => {
    setTakenPills((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const allMedicines = patient.prescriptions?.flatMap((p: any) => p.medicines || []) || [];

  // Lab Modal
  const [showLabModal, setShowLabModal] = useState(false);
  const [testName, setTestName] = useState("");
  const [category, setCategory] = useState("Biochemistry");
  const [labNotes, setLabNotes] = useState("");
  const [labFile, setLabFile] = useState<File | null>(null);
  const [labError, setLabError] = useState("");
  const [labLoading, setLabLoading] = useState(false);

  // Medical History Editor Modal
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [conditions, setConditions] = useState(patient.medicalHistory?.conditions || "");
  const [surgeries, setSurgeries] = useState(patient.medicalHistory?.surgery_details || "");
  const [historyError, setHistoryError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);

  // Followup Modal
  const [showFollowupModal, setShowFollowupModal] = useState(false);
  const [followupDesc, setFollowupDesc] = useState("");
  const [followupError, setFollowupError] = useState("");
  const [followupLoading, setFollowupLoading] = useState(false);

  const handleLabFileSelect = (file: File | null) => {
    setLabError("");
    if (!file) {
      setLabFile(null);
      return;
    }
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setLabError("Only PDF files (.pdf) are supported.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setLabError("Selected PDF exceeds the 10 MB size limit.");
      return;
    }
    setLabFile(file);
    if (!testName.trim()) {
      setTestName(file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim());
    }
  };

  const handleAddLabReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testName.trim()) {
      setLabError("Test name is required.");
      return;
    }
    setLabError("");
    setLabLoading(true);
    try {
      const [encName, encNotes] = await Promise.all([
        encryptClientPayload(testName),
        encryptClientPayload(labNotes),
      ]);

      const formData = new FormData();
      formData.append("testName", encName);
      formData.append("category", category);
      formData.append("notes", encNotes);
      if (labFile) {
        formData.append("file", labFile);
      }

      const resp = await fetch("/api/lab-reports", {
        method: "POST",
        body: formData,
      });
      const res = await resp.json();
      if (res.sessionExpired) {
        window.location.assign("/login");
        return;
      }
      if (res.success && res.report) {
        setPatient((prev: any) => ({
          ...prev,
          labReports: [res.report, ...(prev.labReports || [])],
        }));
        setShowLabModal(false);
        setTestName("");
        setLabNotes("");
        setLabFile(null);
      } else {
        setLabError(res.error || "Failed to save lab report.");
      }
    } catch {
      setLabError("Unable to upload lab report right now. Please try again.");
    } finally {
      setLabLoading(false);
    }
  };

  const handleSaveHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    setHistoryError("");
    setHistoryLoading(true);
    try {
      const [encCond, encSurg] = await Promise.all([
        encryptClientPayload(conditions),
        encryptClientPayload(surgeries),
      ]);
      const res = await saveMedicalHistoryAction({
        conditions: encCond,
        surgery_details: encSurg,
      });
      if (res.success) {
        setPatient((prev: any) => ({
          ...prev,
          medicalHistory: {
            ...(prev.medicalHistory || {}),
            conditions,
            surgery_details: surgeries,
          },
        }));
        setShowHistoryModal(false);
      } else {
        setHistoryError(res.error || "Unable to update medical history.");
      }
    } catch {
      setHistoryError("Unable to update medical history right now.");
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSubmitFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (followupDesc.trim().length < 5) {
      setFollowupError("Please describe your inquiry (minimum 5 characters).");
      return;
    }
    setFollowupError("");
    setFollowupLoading(true);
    try {
      const encDesc = await encryptClientPayload(followupDesc);
      const res = await submitFollowupAction({ description: encDesc });
      if ("sessionExpired" in res && res.sessionExpired) {
        window.location.assign("/login");
        return;
      }
      if (res.success && res.followup) {
        setPatient((prev: any) => ({
          ...prev,
          followups: [res.followup, ...(prev.followups || [])],
        }));
        setShowFollowupModal(false);
        setFollowupDesc("");
      } else {
        setFollowupError(res.error || "Failed to send follow-up inquiry.");
      }
    } catch {
      setFollowupError("Unable to send follow-up right now.");
    } finally {
      setFollowupLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Calm Architectural Patient Header */}
      <div className="medora-card bg-white p-7 sm:p-9 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 text-[11px] font-medium text-[#0f4c5c] bg-[#e8f0ef] px-3 py-1 rounded-full">
            <Lock className="w-3 h-3" />
            <span>End-to-End Encrypted Medical Record · AES-256-GCM</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#14181f]">
            {patient.full_name}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#5b616e]">
            <span>
              Patient ID:{" "}
              <span className="font-mono font-semibold text-[#14181f] bg-[#f2f0ea] px-2 py-0.5 rounded">
                {patient.patientId}
              </span>
            </span>
            <span>·</span>
            <span>{patient.gender} · {patient.age || "N/A"} yrs</span>
            {patient.blood_group && (
              <>
                <span>·</span>
                <span className="font-mono font-semibold text-[#a61b1b]">
                  Blood Group {patient.blood_group}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/patient/appointments"
            className="medora-btn-primary text-xs !py-2.5 !px-5 flex items-center space-x-2"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Book Visit</span>
          </Link>
          <button
            onClick={() => setShowFollowupModal(true)}
            type="button"
            className="medora-btn-secondary text-xs !py-2.5 !px-4 flex items-center space-x-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#0f4c5c]" />
            <span>Ask Physician</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column */}
        <div className="space-y-6">
          <QRCodeCard
            patientId={patient.patientId}
            patientName={patient.full_name}
            bloodGroup={patient.blood_group}
            qrSignature={patient.qrSignature}
          />

          {/* Medical Conditions & Emergency Summary */}
          <div className="medora-card p-6 space-y-4 bg-white">
            <div className="flex justify-between items-center border-b border-[#e5e2da] pb-3">
              <h3 className="text-sm font-semibold text-[#14181f] flex items-center space-x-2">
                <HeartPulse className="w-4 h-4 text-[#a61b1b]" />
                <span>Clinical Profile & Contacts</span>
              </h3>
              <button
                onClick={() => setShowHistoryModal(true)}
                className="text-xs font-semibold text-[#0f4c5c] hover:underline flex items-center space-x-1"
              >
                <Edit3 className="w-3 h-3" />
                <span>Edit</span>
              </button>
            </div>

            <div className="text-xs space-y-2.5 text-[#3b414d]">
              <div>
                <span className="text-[10px] uppercase text-[#5b616e] block">Chronic Conditions</span>
                <p className="font-medium mt-0.5">
                  {patient.medicalHistory?.conditions || "None documented"}
                </p>
              </div>
              <div className="pt-2 border-t border-[#e5e2da]">
                <span className="text-[10px] uppercase text-[#5b616e] block">Allergies & Surgeries</span>
                <p className="font-medium mt-0.5">
                  {patient.medicalHistory?.surgery_details || "None documented"}
                </p>
              </div>
              <div className="pt-2 border-t border-[#e5e2da] flex justify-between">
                <span className="text-[#5b616e]">Emergency Contact:</span>
                <span className="font-medium">{patient.emergency_name || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5b616e]">Emergency Phone:</span>
                <span className="font-mono font-semibold text-[#a61b1b]">
                  {patient.emergency_phone || "N/A"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Scheduled Consultations */}
          <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
            <div className="flex justify-between items-center border-b border-[#e5e2da] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[#14181f] flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-[#0f4c5c]" />
                  <span>Scheduled Consultations</span>
                </h3>
              </div>
              <Link href="/patient/appointments" className="text-xs font-semibold text-[#0f4c5c] hover:underline">
                + Schedule Visit
              </Link>
            </div>

            {patient.appointments.length === 0 ? (
              <div className="text-center py-8 text-[#5b616e] space-y-3 text-xs">
                <p>No upcoming appointments.</p>
                <Link href="/patient/appointments" className="medora-btn-primary !text-xs !py-2 !px-4">
                  Book Consultation
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#e5e2da]">
                {patient.appointments.map((appt: any) => (
                  <div key={appt.id} className="py-4 flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#14181f]">
                        Dr. {appt.doctor.first_name} {appt.doctor.last_name}
                      </p>
                      <p className="text-xs text-[#5b616e] mt-0.5">
                        {appt.doctor.specialty} ·{" "}
                        {new Date(appt.appointment_date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}{" "}
                        at <span className="font-mono">{appt.appointment_time}</span>
                      </p>
                      {appt.reason && (
                        <p className="text-xs text-[#3b414d] mt-1">
                          Note: {appt.reason}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded capitalize w-fit border ${
                          appt.status === "confirmed" || appt.status === "accepted"
                            ? "bg-[#e8f0ef] text-[#0f4c5c] border-[#cbdcdc]"
                            : appt.status === "rescheduled"
                            ? "bg-[#fffbeb] text-[#78350f] border-[#fde68a]"
                            : appt.status === "cancelled"
                            ? "bg-[#fef2f2] text-[#a61b1b] border-[#fecaca]"
                            : "bg-[#faf9f6] text-[#5b616e] border-[#e5e2da]"
                        }`}
                      >
                        {appt.status}
                      </span>
                      {appt.status !== "cancelled" &&
                        appt.status !== "completed" &&
                        new Date(appt.appointment_date).getTime() >= new Date().setHours(0, 0, 0, 0) && (
                          <button
                            type="button"
                            onClick={() => handleCancelAppointment(appt.id)}
                            disabled={cancellingId === appt.id}
                            className="text-[11px] font-semibold px-2.5 py-1 rounded border border-[#fecaca] text-[#a61b1b] hover:bg-[#fef2f2] transition disabled:opacity-50"
                          >
                            {cancellingId === appt.id ? "Cancelling…" : "Cancel"}
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Daily Medication Schedule */}
          {allMedicines.length > 0 && (
            <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-[#e5e2da] pb-4">
                <div>
                  <h3 className="text-base font-semibold text-[#14181f] flex items-center space-x-2">
                    <Pill className="w-4 h-4 text-[#0f4c5c]" />
                    <span>Daily Medication Adherence</span>
                  </h3>
                </div>
                <div className="text-xs font-mono font-semibold text-[#0f4c5c] bg-[#e8f0ef] px-3 py-1 rounded-full w-fit">
                  {takenPills.length} / {allMedicines.length} Doses Taken
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#5b616e]">
                  <span>Today&apos;s Adherence</span>
                  <span className="font-mono font-semibold text-[#14181f]">
                    {Math.round((takenPills.length / (allMedicines.length || 1)) * 100)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#f2f0ea] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0f4c5c] rounded-full transition-all duration-300"
                    style={{ width: `${(takenPills.length / (allMedicines.length || 1)) * 100}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {allMedicines.map((med: any) => {
                  const isTaken = takenPills.includes(med.id);
                  return (
                    <button
                      type="button"
                      key={med.id}
                      onClick={() => togglePillTaken(med.id)}
                      className={`p-3.5 rounded-xl border text-left transition flex items-center justify-between ${
                        isTaken
                          ? "bg-[#e8f0ef]/70 border-[#0f4c5c] text-[#0f4c5c]"
                          : "bg-[#faf9f6] border-[#e5e2da] hover:border-[#cfc9bc]"
                      }`}
                    >
                      <div>
                        <p className={`text-xs font-semibold ${isTaken ? "line-through opacity-75" : "text-[#14181f]"}`}>
                          {med.medicine_name}
                        </p>
                        <p className="text-[11px] text-[#5b616e] mt-0.5">
                          {med.dosage} · {med.frequency}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded ${
                          isTaken ? "bg-[#0f4c5c] text-white" : "bg-white border border-[#e5e2da] text-[#3b414d]"
                        }`}
                      >
                        {isTaken ? "Taken" : "Mark"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Prescriptions */}
          <div id="prescriptions" className="medora-card p-6 sm:p-8 space-y-5 bg-white">
            <div className="flex justify-between items-center border-b border-[#e5e2da] pb-4">
              <h3 className="text-base font-semibold text-[#14181f] flex items-center space-x-2">
                <FileText className="w-4 h-4 text-[#0f4c5c]" />
                <span>Prescriptions</span>
              </h3>
              <span className="text-xs font-mono text-[#5b616e]">{patient.prescriptions.length} records</span>
            </div>

            {patient.prescriptions.length === 0 ? (
              <p className="text-xs text-[#5b616e] text-center py-6">No prescriptions issued yet.</p>
            ) : (
              <div className="space-y-5">
                {patient.prescriptions.map((presc: any) => (
                  <div key={presc.id} className="p-5 rounded-xl border border-[#e5e2da] bg-[#faf9f6] space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-[#e5e2da] pb-3">
                      <div>
                        <p className="text-sm font-semibold text-[#14181f]">
                          Dr. {presc.doctor.first_name} {presc.doctor.last_name}
                        </p>
                        <p className="text-xs text-[#5b616e]">
                          {presc.doctor.specialty} · Reg {presc.doctor.registration_number}
                        </p>
                      </div>

                      <div className="flex items-center space-x-3">
                        <span className="text-xs font-mono text-[#5b616e]">
                          {new Date(presc.prescription_date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <button
                          onClick={() =>
                            setActivePrintPrescription({
                              ...presc,
                              qrSignature: patient.qrSignature,
                              clinic: patient.clinic,
                              patient: {
                                patientId: patient.patientId,
                                full_name: patient.full_name,
                                gender: patient.gender,
                                age: patient.age,
                                phone: patient.phone,
                              },
                            })
                          }
                          type="button"
                          className="medora-btn-primary !text-xs !py-1.5 !px-3 space-x-1.5"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print / PDF</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="font-semibold text-[#5b616e] uppercase text-[10px]">Assessment</span>
                        <p className="text-[#14181f] mt-0.5">{presc.diagnosis}</p>
                      </div>
                      {presc.tests && (
                        <div>
                          <span className="font-semibold text-[#5b616e] uppercase text-[10px]">Tests Ordered</span>
                          <p className="text-[#14181f] mt-0.5">{presc.tests}</p>
                        </div>
                      )}
                    </div>

                    <div className="overflow-x-auto bg-white rounded-lg border border-[#e5e2da]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#f2f0ea] text-[#3b414d] font-semibold border-b border-[#e5e2da]">
                          <tr>
                            <th className="p-2.5">Medicine</th>
                            <th className="p-2.5">Dosage</th>
                            <th className="p-2.5">Route</th>
                            <th className="p-2.5">Frequency</th>
                            <th className="p-2.5">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e5e2da] text-[#3b414d]">
                          {presc.medicines.map((m: any) => (
                            <tr key={m.id}>
                              <td className="p-2.5 font-semibold text-[#14181f]">{m.medicine_name}</td>
                              <td className="p-2.5">{m.dosage}</td>
                              <td className="p-2.5">{m.route || "Oral"}</td>
                              <td className="p-2.5 font-medium text-[#0f4c5c]">{m.frequency}</td>
                              <td className="p-2.5">{m.duration || "As advised"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lab Reports & Follow-up Inquiries */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="medora-card p-6 space-y-4 bg-white">
              <div className="flex justify-between items-center border-b border-[#e5e2da] pb-3">
                <h3 className="text-sm font-semibold text-[#14181f] flex items-center space-x-2">
                  <FlaskConical className="w-4 h-4 text-[#0f4c5c]" />
                  <span>Lab Reports</span>
                </h3>
                <button
                  onClick={() => setShowLabModal(true)}
                  className="text-xs font-semibold text-[#0f4c5c] hover:underline flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              {patient.labReports && patient.labReports.length > 0 ? (
                <div className="space-y-3">
                  {patient.labReports.map((report: any) => (
                    <div key={report.id} className="p-3.5 rounded-xl border border-[#e5e2da] bg-[#faf9f6] space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#14181f]">{report.test_name}</p>
                          {report.report_date && (
                            <p className="text-[10px] font-mono text-[#5b616e]">
                              {new Date(report.report_date).toLocaleDateString("en-GB")}
                            </p>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-[#0f4c5c] bg-[#e8f0ef] px-2 py-0.5 rounded">
                          {report.category}
                        </span>
                      </div>
                      {report.notes && <p className="text-xs text-[#5b616e]">{report.notes}</p>}
                      {report.pdfUrl && (
                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e2da]/70">
                          <span className="inline-flex items-center space-x-1.5 text-[11px] font-mono text-[#3b414d] truncate max-w-[190px]">
                            <FileText className="w-3.5 h-3.5 text-[#0f4c5c] flex-shrink-0" />
                            <span className="truncate">{report.pdfName || "Lab_Report.pdf"}</span>
                          </span>
                          <div className="flex items-center space-x-2">
                            <a
                              href={report.pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-white border border-[#cbdcdc] text-[11px] font-semibold text-[#0f4c5c] hover:bg-[#e8f0ef] transition"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>View PDF</span>
                            </a>
                            <a
                              href={`${report.pdfUrl}?download=1`}
                              className="inline-flex items-center space-x-1 px-2 py-1 rounded-md bg-white border border-[#d5d1c6] text-[11px] text-[#3b414d] hover:bg-[#f2f0ea] transition"
                              title="Download PDF"
                            >
                              <Download className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#5b616e] py-4 text-center">No lab records stored.</p>
              )}
            </div>

            <div className="medora-card p-6 space-y-4 bg-white">
              <div className="flex justify-between items-center border-b border-[#e5e2da] pb-3">
                <h3 className="text-sm font-semibold text-[#14181f] flex items-center space-x-2">
                  <MessageSquare className="w-4 h-4 text-[#0f4c5c]" />
                  <span>Physician Follow-Ups</span>
                </h3>
                <button
                  onClick={() => setShowFollowupModal(true)}
                  className="text-xs font-semibold text-[#0f4c5c] hover:underline flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Inquiry</span>
                </button>
              </div>

              {patient.followups && patient.followups.length > 0 ? (
                <div className="space-y-3">
                  {patient.followups.map((f: any) => (
                    <div key={f.id} className="p-3.5 rounded-xl border border-[#e5e2da] bg-[#faf9f6] space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-mono text-[10px] text-[#5b616e]">
                          {new Date(f.created_at).toLocaleDateString()}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#e8f0ef] text-[#0f4c5c]">
                          {f.review_status}
                        </span>
                      </div>
                      <p className="text-[#14181f]">{f.description}</p>
                      {f.doctor_message && (
                        <div className="p-2.5 bg-white border-l-2 border-[#0f4c5c] text-[#3b414d] rounded">
                          <span className="font-semibold text-[#0f4c5c] block text-[10px] uppercase">Doctor Note</span>
                          {f.doctor_message}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#5b616e] py-4 text-center">No follow-up messages.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <PrescriptionPrintModal
        prescription={activePrintPrescription}
        isOpen={!!activePrintPrescription}
        onClose={() => setActivePrintPrescription(null)}
      />

      {showLabModal && (
        <div className="fixed inset-0 z-50 bg-[#14181f]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 border border-[#e5e2da]">
            <div className="flex justify-between items-center pb-3 border-b border-[#e5e2da]">
              <h3 className="font-semibold text-sm text-[#14181f]">Add Encrypted Lab Record</h3>
              <button
                type="button"
                onClick={() => {
                  setShowLabModal(false);
                  setLabError("");
                  setLabFile(null);
                }}
                className="text-[#5b616e]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {labError && (
              <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#7f1d1d] text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{labError}</span>
              </div>
            )}
            <form onSubmit={handleAddLabReport} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5b616e] mb-1">Test Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lipid Panel"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#d5d1c6] rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5b616e] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-[#d5d1c6] rounded-lg text-xs bg-white"
                >
                  <option value="Biochemistry">Biochemistry</option>
                  <option value="Cardiology">Cardiology</option>
                  <option value="Radiology">Radiology</option>
                  <option value="Pathology">Pathology</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5b616e] mb-1">Findings / Summary</label>
                <textarea
                  rows={3}
                  value={labNotes}
                  onChange={(e) => setLabNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-[#d5d1c6] rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5b616e] mb-1">
                  Lab Report PDF (Optional · max 10 MB)
                </label>
                {labFile ? (
                  <div className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-[#0f4c5c]/40 bg-[#e8f0ef]/60 text-xs">
                    <div className="flex items-center space-x-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#0f4c5c] flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-[#14181f] truncate">{labFile.name}</p>
                        <p className="text-[10px] font-mono text-[#5b616e]">
                          {(labFile.size / 1024).toFixed(1)} KB · AES-256 encrypted on upload
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLabFile(null)}
                      className="text-[#5b616e] hover:text-[#7f1d1d] p-1 flex-shrink-0"
                      title="Remove selected PDF"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center px-3 py-3.5 border border-dashed border-[#c7c2b6] rounded-lg bg-[#faf9f6] hover:border-[#0f4c5c] hover:bg-[#e8f0ef]/30 cursor-pointer transition text-center">
                    <Upload className="w-4 h-4 text-[#0f4c5c] mb-1" />
                    <span className="text-xs font-medium text-[#14181f]">
                      Click to upload Lab Report PDF
                    </span>
                    <span className="text-[10px] text-[#5b616e] mt-0.5">
                      PDF only · Encrypted & isolated to your clinic
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => handleLabFileSelect(e.target.files?.[0] || null)}
                    />
                  </label>
                )}
              </div>
              <button
                type="submit"
                disabled={labLoading}
                className="medora-btn-primary w-full !py-2.5 text-xs disabled:opacity-60"
              >
                {labLoading ? "Encrypting & Uploading..." : "Encrypt & Save Lab Report"}
              </button>
            </form>
          </div>
        </div>
      )}

      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-[#14181f]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 border border-[#e5e2da]">
            <div className="flex justify-between items-center pb-3 border-b border-[#e5e2da]">
              <h3 className="font-semibold text-sm text-[#14181f]">Update Encrypted Medical History</h3>
              <button
                type="button"
                onClick={() => {
                  setShowHistoryModal(false);
                  setHistoryError("");
                }}
                className="text-[#5b616e]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {historyError && (
              <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#7f1d1d] text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{historyError}</span>
              </div>
            )}
            <form onSubmit={handleSaveHistory} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5b616e] mb-1">Chronic Conditions</label>
                <textarea rows={2} value={conditions} onChange={(e) => setConditions(e.target.value)} className="w-full px-3 py-2 border border-[#d5d1c6] rounded-lg text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5b616e] mb-1">Known Allergies & Past Surgeries</label>
                <textarea rows={2} value={surgeries} onChange={(e) => setSurgeries(e.target.value)} className="w-full px-3 py-2 border border-[#d5d1c6] rounded-lg text-xs" />
              </div>
              <button type="submit" disabled={historyLoading} className="medora-btn-primary w-full !py-2.5 text-xs disabled:opacity-60">
                {historyLoading ? "Encrypting..." : "Encrypt & Update Record"}
              </button>
            </form>
          </div>
        </div>
      )}

      {showFollowupModal && (
        <div className="fixed inset-0 z-50 bg-[#14181f]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 border border-[#e5e2da]">
            <div className="flex justify-between items-center pb-3 border-b border-[#e5e2da]">
              <h3 className="font-semibold text-sm text-[#14181f]">Post-Visit Clinical Follow-Up</h3>
              <button
                type="button"
                onClick={() => {
                  setShowFollowupModal(false);
                  setFollowupError("");
                }}
                className="text-[#5b616e]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {followupError && (
              <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#7f1d1d] text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{followupError}</span>
              </div>
            )}
            <form onSubmit={handleSubmitFollowup} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5b616e] mb-1">Describe your question or progress update *</label>
                <textarea required rows={4} value={followupDesc} onChange={(e) => setFollowupDesc(e.target.value)} placeholder="Share medication response or symptoms..." className="w-full px-3 py-2 border border-[#d5d1c6] rounded-lg text-xs" />
              </div>
              <button type="submit" disabled={followupLoading} className="medora-btn-primary w-full !py-2.5 text-xs disabled:opacity-60">
                {followupLoading ? "Encrypting & Sending..." : "Send Encrypted Follow-Up"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
