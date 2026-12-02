"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  getAdminStatsAction,
  getBackendActivityAction,
  getClinicActivityDetailsAction,
  inspectPatientCryptoAction,
  adminUpdateAppointmentStatusAction,
  getPendingDoctorsAction,
  approveDoctorAction,
  rejectDoctorAction,
  getAllDoctorsAction,
  deleteDoctorAction,
  getFollowupsForAuditAction,
  approveFollowupPaymentAction,
  rejectFollowupPaymentAction,
  getClinicPatientsAction,
  getAllPlatformClinicsAction,
  deleteClinicAction,
  adminResetDoctorPasswordAction,
} from "@/actions/adminActions";
import {
  getClinicDashboardDataAction,
  clinicApproveDoctorAction,
  clinicRejectDoctorAction,
  clinicDeleteDoctorAction,
  clinicUpdateAppointmentAction,
  clinicFollowupAuditAction,
  clinicInspectPatientAction,
  clinicResetDoctorPasswordAction,
} from "@/actions/clinicActions";
import { logoutAction } from "@/actions/authActions";
import {
  Users,
  Stethoscope,
  Clock,
  CalendarCheck,
  CreditCard,
  ShieldCheck,
  Check,
  X,
  Trash2,
  AlertCircle,
  CheckCircle,
  Lock,
  Activity,
  Database,
  RefreshCw,
  LogOut,
  Search,
  Eye,
  FileText,
  FlaskConical,
  KeyRound,
  Building2,
  Copy,
  Mail,
  Phone,
  MapPin,
  ExternalLink,
} from "lucide-react";

type VaultTab = "overview" | "activity" | "backend" | "users" | "clinics";
type ActivityFilter = "all" | "patients" | "doctors" | "clinical" | "security";

interface VaultConsoleViewProps {
  mode: "clinic" | "platform";
}

interface AuditEntry {
  id: number;
  action: string;
  target_type: string;
  target_id: string;
  performed_by: string;
  ip_address: string | null;
  created_at: string | Date;
  clinic?: { name: string; location: string } | null;
}

const ACTION_LABELS: Record<string, string> = {
  DOCTOR_PASSWORD_RESET_BY_ADMIN: "Admin issued temporary physician password reset",
  CLINIC_REGISTERED: "New clinic workspace launched on platform",
  CLINIC_DESK_SIGNIN: "Clinic coordinator unlocked clinic desk",
  CLINIC_LOGIN_FAILED: "Failed clinic coordinator sign-in",
  CLINIC_INSPECTED_PATIENT_VAULT: "Clinic coordinator verified E2EE patient storage",
  CLINIC_APPT_APPROVED: "Clinic coordinator confirmed appointment",
  CLINIC_APPT_CANCELLED: "Clinic coordinator cancelled appointment",
  PLATFORM_CLINIC_REMOVED: "Platform director removed clinic workspace",
  PATIENT_E2EE_ENROLLED: "New patient enrolled with E2EE profile",
  PATIENT_SIGNIN: "Patient signed in to clinic portal",
  PATIENT_LOGIN_FAILED: "Failed patient sign-in attempt",
  PATIENT_PROFILE_UPDATED: "Patient updated encrypted medical history",
  APPOINTMENT_BOOKED: "Patient booked consultation slot",
  FOLLOWUP_SUBMITTED: "Patient submitted encrypted follow-up",
  LAB_REPORT_UPLOADED: "Patient uploaded encrypted lab report",
  DOCTOR_APPLICATION_SUBMITTED: "New physician applied for clinic staff",
  DOCTOR_SIGNIN: "Physician signed in to clinic console",
  DOCTOR_LOGIN_FAILED: "Failed physician sign-in attempt",
  APPOINTMENT_CONFIRMED: "Physician confirmed consultation",
  APPOINTMENT_RESCHEDULED: "Physician rescheduled appointment",
  ENCRYPTED_RECORD_ACCESSED: "Physician decrypted patient chart",
  E2EE_PRESCRIPTION_ISSUED: "Physician issued encrypted prescription",
  FOLLOWUP_REPLIED: "Physician sent clinical follow-up guidance",
  ADMIN_VAULT_SIGNIN: "Platform director unlocked private vault",
  VAULT_INVALID_KEY_ATTEMPT: "Invalid vault passkey blocked",
  VAULT_BAD_CREDENTIALS: "Wrong admin credentials blocked",
  ADMIN_INSPECTED_PATIENT_VAULT: "Platform director inspected E2EE storage",
  ADMIN_APPT_APPROVED: "Director confirmed appointment status",
  ADMIN_APPT_CANCELLED: "Director cancelled appointment",
  PHYSICIAN_APPROVED: "Physician credentials approved",
  PHYSICIAN_REJECTED: "Physician application rejected",
  PHYSICIAN_REMOVED: "Physician removed from clinic staff",
  FOLLOWUP_APPROVED: "Follow-up payment verified",
  FOLLOWUP_REJECTED: "Follow-up audit rejected",
  OTP_RESET_REQUESTED: "Password reset OTP requested",
  PASSWORD_RESET_COMPLETED: "User completed password reset",
  USER_SIGNOUT: "User signed out cleanly",
};

export default function VaultConsoleView({ mode }: VaultConsoleViewProps) {
  const router = useRouter();
  const isPlatform = mode === "platform";

  const [activeTab, setActiveTab] = useState<VaultTab>("overview");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [backendSubView, setBackendSubView] = useState<"appointments" | "prescriptions" | "labs">("appointments");

  const [platformClinics, setPlatformClinics] = useState<any[]>([]);
  const [selectedClinicFilter, setSelectedClinicFilter] = useState<string>("all");
  const [clinicInfo, setClinicInfo] = useState<any | null>(null);
  const [copiedLink, setCopiedLink] = useState("");

  const [keyFingerprint, setKeyFingerprint] = useState("");
  const [recentLogs, setRecentLogs] = useState<AuditEntry[]>([]);
  const [activityLogs, setActivityLogs] = useState<AuditEntry[]>([]);
  const [actorsMap, setActorsMap] = useState<Record<string, { name: string; role: string }>>({});

  const [appointments, setAppointments] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [labReports, setLabReports] = useState<any[]>([]);
  const [inspectedPatient, setInspectedPatient] = useState<any | null>(null);
  const [inspectLoadingId, setInspectLoadingId] = useState<number | null>(null);

  const [stats, setStats] = useState({
    totalPatients: 0,
    activeDoctors: 0,
    pendingDoctors: 0,
    totalAppointments: 0,
    pendingFollowups: 0,
    estimatedRevenue: 0,
    departmentShare: [] as Array<{ specialty: string; count: number; percentage: number }>,
  });

  const [pendingDocs, setPendingDocs] = useState<any[]>([]);
  const [activeDoctors, setActiveDoctors] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [followups, setFollowups] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [resetDocTarget, setResetDocTarget] = useState<any | null>(null);
  const [tempDocPassword, setTempDocPassword] = useState("");
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetModalErr, setResetModalErr] = useState("");

  const numericFilter = selectedClinicFilter === "all" ? undefined : Number(selectedClinicFilter);

  const handleActionException = (error: unknown, fallback: string) => {
    const msgText = error instanceof Error ? error.message : String(error || "");
    if (/Failed to find Server Action|older or newer deployment/i.test(msgText)) {
      window.location.reload();
      return;
    }
    setErr(fallback);
  };

  const loadData = async (filterOverride?: number | undefined) => {
    setRefreshing(true);
    try {
      const activeFilterId = filterOverride !== undefined ? filterOverride : numericFilter;

      if (!isPlatform) {
        const res = await getClinicDashboardDataAction();
        if (res.success) {
          if (res.clinic) setClinicInfo(res.clinic);
          if (res.stats) setStats(res.stats);
          if (res.keyFingerprint) setKeyFingerprint(res.keyFingerprint);
          if (res.recentLogs) setRecentLogs(res.recentLogs as AuditEntry[]);
          if (res.activityLogs) setActivityLogs(res.activityLogs as AuditEntry[]);
          if (res.actors) setActorsMap(res.actors);
          if (res.appointments) setAppointments(res.appointments);
          if (res.prescriptions) setPrescriptions(res.prescriptions);
          if (res.labReports) setLabReports(res.labReports);
          if (res.patients) setPatients(res.patients);
          if (res.followups) setFollowups(res.followups);
          if (res.pendingDocs) setPendingDocs(res.pendingDocs);
          if (res.activeDoctors) setActiveDoctors(res.activeDoctors);
        } else {
          setErr(res.error || "Could not load clinic workspace");
        }
        return;
      }

      const [
        clinicsRes,
        statsRes,
        pendingRes,
        docsRes,
        followupsRes,
        patientsRes,
        activityRes,
        detailsRes,
      ] = await Promise.all([
        getAllPlatformClinicsAction(),
        getAdminStatsAction(activeFilterId),
        getPendingDoctorsAction(activeFilterId),
        getAllDoctorsAction(activeFilterId),
        getFollowupsForAuditAction(activeFilterId),
        getClinicPatientsAction(activeFilterId),
        getBackendActivityAction(activeFilterId),
        getClinicActivityDetailsAction(activeFilterId),
      ]);

      if (clinicsRes.success && "clinics" in clinicsRes && clinicsRes.clinics) {
        setPlatformClinics(clinicsRes.clinics);
      }
      if (statsRes.success && "stats" in statsRes && statsRes.stats) {
        setStats(statsRes.stats);
        if (statsRes.keyFingerprint) setKeyFingerprint(statsRes.keyFingerprint);
        if (statsRes.recentLogs) setRecentLogs(statsRes.recentLogs as AuditEntry[]);
      }
      if (pendingRes.success && "pending" in pendingRes && pendingRes.pending) {
        setPendingDocs(pendingRes.pending);
      }
      if (docsRes.success && "doctors" in docsRes && docsRes.doctors) {
        setActiveDoctors(docsRes.doctors);
      }
      if (followupsRes.success && "followups" in followupsRes && followupsRes.followups) {
        setFollowups(followupsRes.followups);
      }
      if (patientsRes.success && "patients" in patientsRes && patientsRes.patients) {
        setPatients(patientsRes.patients);
      }
      if (activityRes.success && "logs" in activityRes && activityRes.logs) {
        setActivityLogs(activityRes.logs as AuditEntry[]);
        if (activityRes.actors) setActorsMap(activityRes.actors);
      }
      if (detailsRes.success && "appointments" in detailsRes) {
        if (detailsRes.appointments) setAppointments(detailsRes.appointments);
        if (detailsRes.prescriptions) setPrescriptions(detailsRes.prescriptions);
        if (detailsRes.labReports) setLabReports(detailsRes.labReports);
      }
    } catch (error) {
      handleActionException(error, "Could not refresh console data. Please reload the page.");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedClinicFilter]);

  const handleSignOut = async () => {
    await logoutAction();
    window.location.assign("/");
  };

  const handleApproveDoctor = async (id: number) => {
    setLoading(true);
    try {
      const res = isPlatform ? await approveDoctorAction(id) : await clinicApproveDoctorAction(id);
      if (res.success) {
        setErr("");
        setMsg(res.message || "Approved.");
        loadData();
      } else {
        setErr(res.error || "Approval failed");
      }
    } catch (error) {
      handleActionException(error, "Approval failed. Refresh and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRejectDoctor = async (id: number) => {
    if (!confirm("Reject this physician application?")) return;
    setLoading(true);
    try {
      const res = isPlatform ? await rejectDoctorAction(id) : await clinicRejectDoctorAction(id);
      if (res.success) {
        setErr("");
        setMsg(res.message || "Rejected.");
        loadData();
      } else {
        setErr(res.error || "Failed");
      }
    } catch (error) {
      handleActionException(error, "Rejection failed. Refresh and try again.");
    } finally {
      setLoading(false);
    }
  };

  const generateReadableTempPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#";
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    setTempDocPassword(Array.from(arr, (b) => chars[b % chars.length]).join(""));
  };

  const handleOpenResetDoctor = (doc: any) => {
    setResetDocTarget(doc);
    setTempDocPassword("");
    setResetModalErr("");
  };

  const handleConfirmResetDoctorPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetDocTarget) return;
    setResetModalErr("");
    setResetSubmitting(true);
    try {
      const res = isPlatform
        ? await adminResetDoctorPasswordAction(resetDocTarget.id, tempDocPassword)
        : await clinicResetDoctorPasswordAction(resetDocTarget.id, tempDocPassword);

      if (res.success) {
        setErr("");
        setMsg(("message" in res && res.message) || "Doctor password updated.");
        setResetDocTarget(null);
        setTempDocPassword("");
        loadData();
      } else {
        setResetModalErr(("error" in res && res.error) || "Could not update password.");
      }
    } catch (error) {
      handleActionException(error, "Could not update password. Refresh and try again.");
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleDeleteDoctor = async (id: number) => {
    if (!confirm("Remove this physician from clinic staff?")) return;
    try {
      const res = isPlatform ? await deleteDoctorAction(id) : await clinicDeleteDoctorAction(id);
      if (res.success) {
        setErr("");
        setMsg(res.message || "Removed.");
        loadData();
      } else {
        setErr(res.error || "Failed");
      }
    } catch (error) {
      handleActionException(error, "Failed to remove physician.");
    }
  };

  const handleFollowupDecision = async (id: number, decision: "Approved" | "Rejected") => {
    try {
      const res = isPlatform
        ? decision === "Approved"
          ? await approveFollowupPaymentAction(id)
          : await rejectFollowupPaymentAction(id)
        : await clinicFollowupAuditAction(id, decision);

      if (res.success) {
        setErr("");
        setMsg(res.message || "Updated.");
        loadData();
      } else {
        setErr(res.error || "Audit failed");
      }
    } catch (error) {
      handleActionException(error, "Follow-up audit update failed.");
    }
  };

  const handleApptStatus = async (id: number, status: "accepted" | "cancelled") => {
    try {
      const res = isPlatform
        ? await adminUpdateAppointmentStatusAction(id, status)
        : await clinicUpdateAppointmentAction(id, status);
      if (res.success) {
        setErr("");
        setMsg(res.message || "Status updated.");
        loadData();
      } else {
        setErr(res.error || "Update failed");
      }
    } catch (error) {
      handleActionException(error, "Appointment status update failed.");
    }
  };

  const handleInspectPatient = async (patientDbId: number) => {
    setErr("");
    setInspectLoadingId(patientDbId);
    try {
      const resp = await fetch(
        `/api/vault/inspect-patient?id=${encodeURIComponent(String(patientDbId))}`,
        { cache: "no-store" }
      );
      const res = await resp.json();
      if (res.success && res.inspection) {
        setInspectedPatient(res.inspection);
        setTimeout(() => {
          document.getElementById("vault-crypto-inspector")?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        }, 50);
        void loadData();
      } else {
        setErr(res.error || "Could not inspect record");
      }
    } catch (error) {
      handleActionException(error, "Could not inspect patient storage right now.");
    } finally {
      setInspectLoadingId(null);
    }
  };

  const handleDeleteClinic = async (clinicId: number, name: string) => {
    if (!confirm(`Delete "${name}" and ALL of its isolated patients, doctors, and visits?`)) return;
    try {
      const res = await deleteClinicAction(clinicId);
      if (res.success) {
        setMsg(res.message || "Clinic deleted.");
        if (selectedClinicFilter === String(clinicId)) setSelectedClinicFilter("all");
        loadData();
      } else {
        setErr(res.error || "Failed");
      }
    } catch (error) {
      handleActionException(error, "Clinic removal failed.");
    }
  };

  const handleCopyPath = (path: string) => {
    const full = typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    navigator.clipboard?.writeText(full);
    setCopiedLink(path);
    setTimeout(() => setCopiedLink(""), 2000);
  };

  const filteredLogs = useMemo(() => {
    return activityLogs.filter((entry) => {
      const a = entry.action;
      if (activityFilter === "patients" && !a.startsWith("PATIENT_") && !a.includes("APPOINTMENT_BOOKED") && !a.includes("FOLLOWUP_SUBMITTED") && !a.includes("LAB_REPORT")) {
        return false;
      }
      if (activityFilter === "doctors" && !a.startsWith("DOCTOR_") && !a.includes("PHYSICIAN_") && !a.includes("PRESCRIPTION") && !a.includes("RECORD_ACCESSED") && !a.includes("APPOINTMENT_CONFIRMED") && !a.includes("APPOINTMENT_RESCHEDULED") && !a.includes("FOLLOWUP_REPLIED")) {
        return false;
      }
      if (activityFilter === "clinical" && !a.includes("APPOINTMENT") && !a.includes("PRESCRIPTION") && !a.includes("LAB_REPORT") && !a.includes("FOLLOWUP") && !a.includes("RECORD_ACCESSED")) {
        return false;
      }
      if (activityFilter === "security" && !a.includes("VAULT") && !a.includes("ADMIN") && !a.includes("CLINIC_") && !a.includes("FAILED") && !a.includes("OTP") && !a.includes("PASSWORD") && !a.includes("SIGNOUT")) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const actor = actorsMap[entry.performed_by]?.name?.toLowerCase() || "";
        const label = (ACTION_LABELS[a] || a).toLowerCase();
        const clinicLabel = entry.clinic?.name?.toLowerCase() || "";
        return (
          a.toLowerCase().includes(q) ||
          entry.performed_by.toLowerCase().includes(q) ||
          entry.target_id.toLowerCase().includes(q) ||
          actor.includes(q) ||
          label.includes(q) ||
          clinicLabel.includes(q) ||
          (entry.ip_address || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activityLogs, activityFilter, searchQuery, actorsMap]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Bar */}
      <div className="bg-[#14181f] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row justify-between lg:items-center gap-5 border border-[#252b36]">
        <div className="space-y-1.5">
          <div className="inline-flex items-center space-x-2 text-[11px] font-mono text-[#8ab4be]">
            <Lock className="w-3.5 h-3.5" />
            {isPlatform ? (
              <span>Private Platform Vault · All Clinics Audit · Key {keyFingerprint || "RSA-2048"}</span>
            ) : (
              <span>
                Isolated Clinic Workspace · {clinicInfo?.clinic_code || "CLN"} · {clinicInfo?.location || "Branch"}
              </span>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl">
            {isPlatform ? "Platform Administration Console" : clinicInfo?.name || "Clinic Coordinator Console"}
          </h1>
          <p className="text-xs text-[#9ca2ae]">
            {isPlatform
              ? "Stealth cross-clinic controller to inspect onboarded clinics, activity feeds, and zero-plaintext storage."
              : `Strictly isolated workspace for ${clinicInfo?.name || "your clinic"}. Only your clinic’s patients, doctors, and visits are visible here.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isPlatform && (
            <select
              value={selectedClinicFilter}
              onChange={(e) => setSelectedClinicFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0e1116] text-xs font-medium text-white border border-[#2d3543] focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
            >
              <option value="all">Scope: All Clinics ({platformClinics.length})</option>
              {platformClinics.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  Clinic: {c.name} ({c.location})
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => loadData()}
            disabled={refreshing}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-[#1e2430] hover:bg-[#272f3e] text-xs font-medium text-[#d1d6e0] border border-[#2d3543] transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Syncing..." : "Refresh Data"}</span>
          </button>
          <button
            onClick={handleSignOut}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-[#2f1515] hover:bg-[#421d1d] text-xs font-medium text-[#fca5a5] border border-[#612727] transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Lock & Sign Out</span>
          </button>
        </div>
      </div>

      {/* Direct Onboarding Links for Clinic Coordinators */}
      {!isPlatform && clinicInfo && (
        <div className="medora-card p-5 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0f4c5c]">
              Direct Patient & Physician Links for {clinicInfo.name}
            </p>
            <p className="text-xs text-[#5b616e] mt-0.5">
              Share these links with patients or doctors so your clinic is auto-selected when they open the website.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { label: "Patient Intake Link", path: `/register?clinic=${clinicInfo.slug}` },
              { label: "Physician Apply Link", path: `/doctor/register?clinic=${clinicInfo.slug}` },
              { label: "Clinic Doctors Directory", path: `/doctors?clinic=${clinicInfo.slug}` },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleCopyPath(item.path)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#faf9f6] hover:bg-[#e8f0ef] border border-[#e5e2da] text-xs font-medium text-[#14181f] transition"
              >
                <Copy className="w-3 h-3 text-[#0f4c5c]" />
                <span>{copiedLink === item.path ? "Copied!" : item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {msg && (
        <div className="p-4 rounded-xl bg-[#e8f0ef] border border-[#cbdcdc] text-[#0f4c5c] text-xs flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            <span>{msg}</span>
          </div>
          <button onClick={() => setMsg("")} className="text-[11px] font-mono underline">Dismiss</button>
        </div>
      )}

      {err && (
        <div className="p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#7f1d1d] text-xs flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{err}</span>
          </div>
          <button onClick={() => setErr("")} className="text-[11px] font-mono underline">Dismiss</button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="medora-card p-5 bg-white space-y-1.5">
          <Users className="w-4 h-4 text-[#0f4c5c]" />
          <p className="text-[11px] text-[#5b616e] uppercase font-semibold">Patients</p>
          <p className="font-mono text-2xl font-bold text-[#14181f]">{stats.totalPatients}</p>
        </div>
        <div className="medora-card p-5 bg-white space-y-1.5">
          <Stethoscope className="w-4 h-4 text-[#0f4c5c]" />
          <p className="text-[11px] text-[#5b616e] uppercase font-semibold">Physicians</p>
          <p className="font-mono text-2xl font-bold text-[#14181f]">{stats.activeDoctors}</p>
        </div>
        <div className="medora-card p-5 bg-white space-y-1.5">
          <Clock className="w-4 h-4 text-[#b45309]" />
          <p className="text-[11px] text-[#5b616e] uppercase font-semibold">Pending Review</p>
          <p className="font-mono text-2xl font-bold text-[#b45309]">{stats.pendingDoctors}</p>
        </div>
        <div className="medora-card p-5 bg-white space-y-1.5">
          <CalendarCheck className="w-4 h-4 text-[#0f4c5c]" />
          <p className="text-[11px] text-[#5b616e] uppercase font-semibold">Appointments</p>
          <p className="font-mono text-2xl font-bold text-[#14181f]">{stats.totalAppointments}</p>
        </div>
        <div className="medora-card p-5 bg-white space-y-1.5">
          <CreditCard className="w-4 h-4 text-[#0f4c5c]" />
          <p className="text-[11px] text-[#5b616e] uppercase font-semibold">Fee Total (INR)</p>
          <p className="font-mono text-2xl font-bold text-[#0f4c5c]">₹{stats.estimatedRevenue}</p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[#e5e2da] pb-3">
        {[
          { id: "overview", label: "Overview & Pending", icon: ShieldCheck, badge: pendingDocs.length + followups.filter((f) => f.review_status === "Pending").length },
          { id: "activity", label: "User Activity Feed", icon: Activity, badge: activityLogs.length },
          { id: "backend", label: "Backend Data & Visits", icon: Database, badge: appointments.length + prescriptions.length + labReports.length },
          { id: "users", label: "Patients & Crypto Inspector", icon: KeyRound, badge: patients.length },
          ...(isPlatform
            ? [{ id: "clinics", label: "Onboarded Clinics", icon: Building2, badge: platformClinics.length }]
            : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as VaultTab)}
              className={`inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition ${
                active
                  ? "bg-[#0f4c5c] text-white"
                  : "bg-white border border-[#e5e2da] text-[#3b414d] hover:bg-[#f2f0ea]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${active ? "bg-white/20 text-white" : "bg-[#f2f0ea] text-[#5b616e]"}`}>
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & PENDING */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
            <div className="flex justify-between items-center border-b border-[#e5e2da] pb-4">
              <h3 className="text-base font-semibold text-[#14181f]">
                Pending Physician Applications ({pendingDocs.length})
              </h3>
            </div>
            {pendingDocs.length === 0 ? (
              <p className="text-xs text-[#5b616e] py-4 text-center">No pending physician applications.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf9f6] text-[#5b616e] border-b border-[#e5e2da]">
                    <tr>
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Physician</th>
                      {isPlatform && (
                        <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Clinic</th>
                      )}
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Specialty</th>
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Reg. License</th>
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Fee</th>
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Contact</th>
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider text-right whitespace-nowrap">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e2da]">
                    {pendingDocs.map((doc) => {
                      const initials = `${(doc.first_name?.[0] || "D").toUpperCase()}${(doc.last_name?.[0] || "R").toUpperCase()}`;
                      return (
                        <tr key={doc.id} className="hover:bg-[#faf9f6]/60 transition-colors">
                          <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 rounded-full bg-[#e8f0ef] text-[#0f4c5c] font-semibold text-[11px] flex items-center justify-center shrink-0 border border-[#cbdcdc]">
                                {initials}
                              </div>
                              <div>
                                <p className="font-semibold text-[#14181f] text-xs leading-snug">
                                  Dr. {doc.first_name} {doc.last_name}
                                </p>
                                <p className="font-mono text-[10px] text-[#5b616e]">
                                  {doc.doctor_id} · {doc.experience || "Consultant"}
                                </p>
                              </div>
                            </div>
                          </td>
                          {isPlatform && (
                            <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#f2f0ea] text-[#0f4c5c] font-medium text-[11px] border border-[#e5e2da]">
                                {doc.clinic?.name || `Clinic #${doc.clinic_id}`}
                              </span>
                            </td>
                          )}
                          <td className="py-3.5 px-4 whitespace-nowrap align-middle font-medium text-[#14181f]">
                            {doc.specialty}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap align-middle font-mono text-[#3b414d]">
                            {doc.registration_number}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap align-middle font-mono font-semibold text-[#0f4c5c]">
                            ₹{doc.consultation_fee || 500}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                            <div className="space-y-0.5">
                              <div className="flex items-center space-x-1.5 text-[#14181f] font-medium">
                                <Mail className="w-3 h-3 text-[#0f4c5c] shrink-0" />
                                <span>{doc.email}</span>
                              </div>
                              <div className="flex items-center space-x-1.5 font-mono text-[11px] text-[#5b616e]">
                                <Phone className="w-3 h-3 text-[#8c929e] shrink-0" />
                                <span>+91 {doc.mobile}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap align-middle">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleApproveDoctor(doc.id)}
                                disabled={loading}
                                className="px-3 py-1.5 bg-[#0f4c5c] hover:bg-[#0a3540] text-white rounded-md font-semibold inline-flex items-center space-x-1 transition whitespace-nowrap disabled:opacity-60"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                onClick={() => handleRejectDoctor(doc.id)}
                                disabled={loading}
                                className="px-3 py-1.5 bg-[#a61b1b] hover:bg-[#881313] text-white rounded-md font-semibold inline-flex items-center space-x-1 transition whitespace-nowrap disabled:opacity-60"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="medora-card p-6 sm:p-8 space-y-5 bg-white">
            <h3 className="text-base font-semibold text-[#14181f] border-b border-[#e5e2da] pb-4">
              Follow-Up Audits ({followups.length})
            </h3>
            {followups.length === 0 ? (
              <p className="text-xs text-[#5b616e] py-4 text-center">No follow-ups recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf9f6] text-[#5b616e] border-b border-[#e5e2da]">
                    <tr>
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Patient</th>
                      {isPlatform && (
                        <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Clinic</th>
                      )}
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Inquiry (Decrypted)</th>
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Status</th>
                      <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider text-right whitespace-nowrap">Audit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e2da]">
                    {followups.map((f) => (
                      <tr key={f.id} className="hover:bg-[#faf9f6]/60 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#14181f] whitespace-nowrap align-middle">
                          {f.patient?.full_name || f.patient_id}
                        </td>
                        {isPlatform && (
                          <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#f2f0ea] text-[#0f4c5c] font-medium text-[11px] border border-[#e5e2da]">
                              {f.clinic?.name || "—"}
                            </span>
                          </td>
                        )}
                        <td className="py-3.5 px-4 max-w-sm align-middle">{f.description}</td>
                        <td className="py-3.5 px-4 font-mono whitespace-nowrap align-middle">{f.review_status}</td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap align-middle">
                          {f.review_status === "Pending" && (
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleFollowupDecision(f.id, "Approved")}
                                className="px-3 py-1.5 bg-[#0f4c5c] hover:bg-[#0a3540] text-white rounded-md font-semibold transition whitespace-nowrap"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleFollowupDecision(f.id, "Rejected")}
                                className="px-3 py-1.5 bg-[#a61b1b] hover:bg-[#881313] text-white rounded-md font-semibold transition whitespace-nowrap"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="medora-card p-6 bg-white space-y-4">
              <div className="flex justify-between items-center border-b border-[#e5e2da] pb-3">
                <h3 className="text-sm font-semibold text-[#14181f] flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-[#0f4c5c]" />
                  <span>Latest Activity Snapshot</span>
                </h3>
                <button
                  onClick={() => setActiveTab("activity")}
                  className="text-[11px] font-medium text-[#0f4c5c] hover:underline"
                >
                  Open full activity feed →
                </button>
              </div>
              {recentLogs.length === 0 ? (
                <p className="text-xs text-[#5b616e] py-4">No recent activity logged.</p>
              ) : (
                <div className="divide-y divide-[#e5e2da] text-xs">
                  {recentLogs.map((log) => (
                    <div key={log.id} className="py-2.5 flex justify-between items-center gap-2">
                      <div>
                        <span className="font-mono font-semibold text-[#14181f]">{log.action}</span>
                        <span className="text-[#5b616e] ml-2">
                          ({log.performed_by} → {log.target_id})
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[#5b616e] whitespace-nowrap">
                        {new Date(log.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="medora-card p-6 bg-white space-y-4">
              <h3 className="text-sm font-semibold text-[#14181f] border-b border-[#e5e2da] pb-3">
                Specialty Distribution
              </h3>
              {stats.departmentShare.length === 0 ? (
                <p className="text-xs text-[#5b616e] py-4">Approve physicians to populate specialty mix.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {stats.departmentShare.map((d) => (
                    <div key={d.specialty}>
                      <div className="flex justify-between mb-1 font-medium text-[#3b414d]">
                        <span>{d.specialty}</span>
                        <span className="font-mono">{d.percentage}%</span>
                      </div>
                      <div className="w-full h-2 bg-[#f2f0ea] rounded-full overflow-hidden">
                        <div className="h-full bg-[#0f4c5c] rounded-full" style={{ width: `${d.percentage}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USER ACTIVITY FEED */}
      {activeTab === "activity" && (
        <div className="medora-card p-6 sm:p-8 bg-white space-y-5">
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 border-b border-[#e5e2da] pb-4">
            <div>
              <h3 className="text-base font-semibold text-[#14181f]">
                User Activity & Audit Stream ({filteredLogs.length})
              </h3>
              <p className="text-xs text-[#5b616e]">
                {isPlatform
                  ? "Cross-clinic trace of registrations, bookings, charting, and vault security."
                  : `Strictly isolated activity trace for ${clinicInfo?.name || "your clinic"}.`}
              </p>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-3.5 h-3.5 text-[#5b616e] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, name, action, clinic..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf9f6] border border-[#e5e2da] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: "All Events" },
              { id: "patients", label: "Patient Actions" },
              { id: "doctors", label: "Physician Actions" },
              { id: "clinical", label: "Visits, Rx & Labs" },
              { id: "security", label: "Security & Clinic Alerts" },
            ].map((pill) => (
              <button
                key={pill.id}
                onClick={() => setActivityFilter(pill.id as ActivityFilter)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  activityFilter === pill.id
                    ? "bg-[#14181f] text-white"
                    : "bg-[#f2f0ea] text-[#3b414d] hover:bg-[#e5e2da]"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {filteredLogs.length === 0 ? (
            <p className="text-xs text-[#5b616e] py-8 text-center">No matching activity records found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf9f6] text-[#5b616e] border-b border-[#e5e2da]">
                  <tr>
                    <th className="p-3">Time</th>
                    {isPlatform && <th className="p-3">Clinic</th>}
                    <th className="p-3">Actor</th>
                    <th className="p-3">Activity Summary</th>
                    <th className="p-3">Target</th>
                    <th className="p-3">Event Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e2da]">
                  {filteredLogs.map((log) => {
                    const actorInfo = actorsMap[log.performed_by];
                    const isAlert = log.action.includes("FAILED") || log.action.includes("INVALID");
                    return (
                      <tr key={log.id} className={isAlert ? "bg-[#fef2f2]/60" : "hover:bg-[#faf9f6]"}>
                        <td className="p-3 font-mono text-[11px] text-[#5b616e] whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        {isPlatform && (
                          <td className="p-3 text-[11px] font-medium text-[#0f4c5c]">
                            {log.clinic?.name || "Platform"}
                          </td>
                        )}
                        <td className="p-3">
                          <div className="font-semibold text-[#14181f]">
                            {actorInfo?.name || log.performed_by}
                          </div>
                          <div className="font-mono text-[10px] text-[#5b616e]">
                            {log.performed_by}
                            {log.ip_address ? ` · ${log.ip_address}` : ""}
                          </div>
                        </td>
                        <td className="p-3 text-[#3b414d] font-medium">
                          {ACTION_LABELS[log.action] || log.action}
                        </td>
                        <td className="p-3 font-mono text-[11px] text-[#0f4c5c]">
                          {log.target_type} · {log.target_id}
                        </td>
                        <td className="p-3">
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold ${
                              isAlert
                                ? "bg-[#fee2e2] text-[#991b1b]"
                                : "bg-[#e8f0ef] text-[#0f4c5c]"
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BACKEND DATA & VISITS */}
      {activeTab === "backend" && (
        <div className="medora-card p-6 sm:p-8 bg-white space-y-6">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-[#e5e2da] pb-4">
            <div>
              <h3 className="text-base font-semibold text-[#14181f]">
                Backend Clinical Records Explorer
              </h3>
              <p className="text-xs text-[#5b616e]">
                Inspect appointments, prescriptions, and lab diagnostics (AES-256-GCM verified).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "appointments", label: `Consultations (${appointments.length})`, icon: CalendarCheck },
                { id: "prescriptions", label: `Prescriptions (${prescriptions.length})`, icon: FileText },
                { id: "labs", label: `Lab Reports (${labReports.length})`, icon: FlaskConical },
              ].map((sv) => {
                const Icon = sv.icon;
                return (
                  <button
                    key={sv.id}
                    onClick={() => setBackendSubView(sv.id as any)}
                    className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      backendSubView === sv.id
                        ? "bg-[#14181f] text-white"
                        : "bg-[#faf9f6] border border-[#e5e2da] text-[#3b414d]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{sv.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {backendSubView === "appointments" && (
            appointments.length === 0 ? (
              <p className="text-xs text-[#5b616e] py-8 text-center">No consultations booked yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf9f6] text-[#5b616e] border-b border-[#e5e2da]">
                    <tr>
                      <th className="p-3">Patient</th>
                      {isPlatform && <th className="p-3">Clinic</th>}
                      <th className="p-3">Physician</th>
                      <th className="p-3">Slot & Fee</th>
                      <th className="p-3">Visit Reason (Decrypted)</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e2da]">
                    {appointments.map((a) => (
                      <tr key={a.id} className="hover:bg-[#faf9f6]">
                        <td className="p-3">
                          <div className="font-semibold text-[#14181f]">{a.patientName}</div>
                          <div className="font-mono text-[10px] text-[#5b616e]">{a.patientId}</div>
                        </td>
                        {isPlatform && (
                          <td className="p-3 text-[11px] font-medium text-[#0f4c5c]">{a.clinicName}</td>
                        )}
                        <td className="p-3">
                          <div className="font-medium text-[#14181f]">{a.doctorName}</div>
                          <div className="text-[11px] text-[#0f4c5c]">{a.specialty}</div>
                        </td>
                        <td className="p-3 font-mono text-[11px]">
                          <div>{new Date(a.appointmentDate).toLocaleDateString("en-GB")} · {a.appointmentTime}</div>
                          <div className="text-[#0f4c5c]">₹{a.fee}</div>
                        </td>
                        <td className="p-3 max-w-xs">
                          <p className="text-[#3b414d]">{a.reason || "—"}</p>
                          {a.isEncrypted && (
                            <span className="inline-block mt-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#e8f0ef] text-[#0f4c5c]">
                              enc:v1 AES-GCM
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono uppercase text-[11px]">{a.status}</td>
                        <td className="p-3 text-right whitespace-nowrap">
                          {a.status === "pending" && (
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleApptStatus(a.id, "accepted")}
                                className="px-2.5 py-1.5 bg-[#0f4c5c] hover:bg-[#0a3540] text-white rounded-md text-[11px] font-semibold transition whitespace-nowrap"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => handleApptStatus(a.id, "cancelled")}
                                className="px-2.5 py-1.5 bg-[#a61b1b] hover:bg-[#881313] text-white rounded-md text-[11px] font-semibold transition whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {backendSubView === "prescriptions" && (
            prescriptions.length === 0 ? (
              <p className="text-xs text-[#5b616e] py-8 text-center">No prescriptions issued yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {prescriptions.map((rx) => (
                  <div key={rx.id} className="p-4 rounded-xl border border-[#e5e2da] bg-[#faf9f6] space-y-2.5 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-mono text-[10px] text-[#0f4c5c] font-semibold">
                          RX-#{rx.id} {isPlatform ? `· ${rx.clinicName}` : ""}
                        </span>
                        <h4 className="font-semibold text-[#14181f]">{rx.patientName} ({rx.patientId})</h4>
                        <p className="text-[11px] text-[#5b616e]">Issued by {rx.doctorName}</p>
                      </div>
                      {rx.isEncrypted && (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#e8f0ef] text-[#0f4c5c]">
                          E2EE Sealed
                        </span>
                      )}
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-[#e5e2da] space-y-1">
                      <p><span className="font-semibold text-[#14181f]">Diagnosis:</span> {rx.diagnosis}</p>
                      {rx.tests && <p><span className="font-semibold text-[#14181f]">Tests:</span> {rx.tests}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rx.medicines.map((m: any, idx: number) => (
                        <span key={idx} className="font-mono text-[10px] px-2 py-1 rounded bg-white border border-[#e5e2da] text-[#3b414d]">
                          {m.name} {m.dosage ? `· ${m.dosage}` : ""} {m.frequency ? `· ${m.frequency}` : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {backendSubView === "labs" && (
            labReports.length === 0 ? (
              <p className="text-xs text-[#5b616e] py-8 text-center">No patient lab reports uploaded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf9f6] text-[#5b616e] border-b border-[#e5e2da]">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Patient</th>
                      {isPlatform && <th className="p-3">Clinic</th>}
                      <th className="p-3">Category</th>
                      <th className="p-3">Decrypted Test & Notes</th>
                      <th className="p-3">Storage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e2da]">
                    {labReports.map((lab) => (
                      <tr key={lab.id}>
                        <td className="p-3 font-mono text-[11px]">{new Date(lab.reportDate).toLocaleDateString("en-GB")}</td>
                        <td className="p-3 font-semibold">{lab.patientName} ({lab.patientId})</td>
                        {isPlatform && <td className="p-3 text-[#0f4c5c]">{lab.clinicName}</td>}
                        <td className="p-3 font-mono text-[#0f4c5c]">{lab.category}</td>
                        <td className="p-3">
                          <div className="font-semibold text-[#14181f]">{lab.testName}</div>
                          {lab.notes && <div className="text-[#5b616e]">{lab.notes}</div>}
                          {lab.pdfUrl && (
                            <a
                              href={lab.pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1 mt-1 px-2 py-0.5 rounded bg-[#e8f0ef] text-[#0f4c5c] font-medium hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{lab.pdfName || "View PDF"}</span>
                            </a>
                          )}
                        </td>
                        <td className="p-3">
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#e8f0ef] text-[#0f4c5c]">
                            {lab.isEncrypted ? "enc:v1 AES-256" : "Plain"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      )}

      {/* TAB 4: PATIENTS, PHYSICIANS & CRYPTO INSPECTOR */}
      {activeTab === "users" && (
        <div className="space-y-6">
          {inspectedPatient && (
            <div
              id="vault-crypto-inspector"
              className="rounded-2xl border border-[#252b36] p-6 bg-[#14181f] text-white space-y-4"
            >
              <div className="flex justify-between items-start border-b border-[#252b36] pb-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#8ab4be]">
                    SQLite Storage Proof · {inspectedPatient.clinicName}
                  </span>
                  <h4 className="text-lg font-semibold mt-0.5">
                    {inspectedPatient.fullName} ({inspectedPatient.patientId})
                  </h4>
                </div>
                <button
                  onClick={() => setInspectedPatient(null)}
                  className="text-xs font-mono text-[#9ca2ae] hover:text-white"
                >
                  Close ✕
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#0e1116] border border-[#252b36] space-y-2">
                  <p className="font-mono text-[10px] text-[#8ab4be] uppercase">Raw Encrypted Columns in SQLite (dev.db)</p>
                  <p className="font-mono text-[11px] break-all"><span className="text-[#8b92a1]">blood_group:</span> {inspectedPatient.rawCiphertextPreview.bloodGroup}</p>
                  <p className="font-mono text-[11px] break-all"><span className="text-[#8b92a1]">address:</span> {inspectedPatient.rawCiphertextPreview.address}</p>
                  <p className="font-mono text-[11px] break-all"><span className="text-[#8b92a1]">emergency_name:</span> {inspectedPatient.rawCiphertextPreview.emergencyName}</p>
                  <p className="font-mono text-[11px] break-all"><span className="text-[#8b92a1]">emergency_phone:</span> {inspectedPatient.rawCiphertextPreview.emergencyPhone}</p>
                </div>

                <div className="p-4 rounded-xl bg-[#0e1116] border border-[#252b36] space-y-2">
                  <p className="font-mono text-[10px] text-[#8ab4be] uppercase">Authorized Decrypted View</p>
                  <p><span className="text-[#8b92a1]">Blood Group:</span> {inspectedPatient.decryptedSummary.bloodGroup}</p>
                  <p><span className="text-[#8b92a1]">Address:</span> {inspectedPatient.decryptedSummary.address}</p>
                  <p><span className="text-[#8b92a1]">Emergency Contact:</span> {inspectedPatient.decryptedSummary.emergencyName} ({inspectedPatient.decryptedSummary.emergencyPhone})</p>
                  <p><span className="text-[#8b92a1]">Conditions:</span> {inspectedPatient.decryptedSummary.conditions || "None recorded"}</p>
                  <p className="font-mono text-[10px] pt-1 text-[#8ab4be]">
                    QR HMAC Signature Verified: {inspectedPatient.qrSelfCheckValid ? "PASS (SHA-256)" : "MISSING"} ·
                    Activity: {inspectedPatient.counts.appointments} visits, {inspectedPatient.counts.prescriptions} Rx, {inspectedPatient.counts.labReports} labs
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="medora-card p-6 space-y-4 bg-white">
              <div className="flex items-center justify-between border-b border-[#e5e2da] pb-3">
                <h3 className="text-sm font-semibold text-[#14181f] flex items-center space-x-2">
                  <Stethoscope className="w-4 h-4 text-[#0f4c5c]" />
                  <span>Active Physicians ({activeDoctors.length})</span>
                </h3>
                <span className="text-[11px] text-[#5b616e]">Includes credential & password reset</span>
              </div>
              {activeDoctors.length === 0 ? (
                <p className="text-xs text-[#5b616e] py-6 text-center">No approved physicians in directory yet.</p>
              ) : (
                <div className="divide-y divide-[#e5e2da] text-xs">
                  {activeDoctors.map((doc) => {
                    const initials = `${(doc.first_name?.[0] || "D").toUpperCase()}${(doc.last_name?.[0] || "R").toUpperCase()}`;
                    return (
                      <div key={doc.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start space-x-3">
                          <div className="w-9 h-9 rounded-full bg-[#e8f0ef] text-[#0f4c5c] border border-[#cbdcdc] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">
                            {initials}
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-sm text-[#14181f]">
                                Dr. {doc.first_name} {doc.last_name}
                              </p>
                              {doc.clinic && (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-[#e8f0ef] text-[#0f4c5c] font-medium text-[10px]">
                                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                                  <span>{doc.clinic.name}{doc.clinic.location ? ` · ${doc.clinic.location}` : ""}</span>
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="px-2 py-0.5 rounded bg-[#faf9f6] border border-[#e5e2da] font-medium text-[#14181f]">
                                {doc.specialty}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#faf9f6] border border-[#e5e2da] font-mono text-[#3b414d]">
                                {doc.registration_number}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#faf9f6] border border-[#e5e2da] font-mono font-semibold text-[#0f4c5c]">
                                ₹{doc.consultation_fee || 500}
                              </span>
                              <span className="font-mono text-[10px] text-[#5b616e]">{doc.doctor_id}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#5b616e]">
                              <span className="inline-flex items-center space-x-1">
                                <Mail className="w-3 h-3 text-[#0f4c5c]" />
                                <span>{doc.email}</span>
                              </span>
                              <span className="inline-flex items-center space-x-1 font-mono">
                                <Phone className="w-3 h-3 text-[#8c929e]" />
                                <span>+91 {doc.mobile}</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="inline-flex items-center justify-end gap-1.5 shrink-0 sm:pt-0.5">
                          <button
                            onClick={() => handleOpenResetDoctor(doc)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[#faf9f6] hover:bg-[#e8f0ef] border border-[#e5e2da] text-[#0f4c5c] font-medium whitespace-nowrap transition"
                            title="Reset Physician Password"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Reset Password</span>
                          </button>
                          <button
                            onClick={() => handleDeleteDoctor(doc.id)}
                            className="p-1.5 text-[#a61b1b] hover:bg-[#fef2f2] rounded-lg transition"
                            title="Remove Physician"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="medora-card p-6 space-y-4 bg-white">
              <div className="flex items-center justify-between border-b border-[#e5e2da] pb-3">
                <h3 className="text-sm font-semibold text-[#14181f] flex items-center space-x-2">
                  <Users className="w-4 h-4 text-[#0f4c5c]" />
                  <span>Registered Patients & Storage ({patients.length})</span>
                </h3>
                <span className="text-[11px] text-[#5b616e]">E2EE vault verification</span>
              </div>
              {patients.length === 0 ? (
                <p className="text-xs text-[#5b616e] py-6 text-center">No patients enrolled yet.</p>
              ) : (
                <div className="divide-y divide-[#e5e2da] text-xs">
                  {patients.map((p) => {
                    const initials = (p.full_name || "PT")
                      .split(" ")
                      .map((part: string) => part[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <div key={p.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start space-x-3">
                          <div className="w-9 h-9 rounded-full bg-[#f2f0ea] text-[#14181f] border border-[#e5e2da] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">
                            {initials}
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-sm text-[#14181f]">{p.full_name}</p>
                              {p.clinic && (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-[#e8f0ef] text-[#0f4c5c] font-medium text-[10px]">
                                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                                  <span>{p.clinic.name}{p.clinic.location ? ` · ${p.clinic.location}` : ""}</span>
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5b616e]">
                              <span className="font-mono text-[#0f4c5c] font-semibold">{p.patientId}</span>
                              <span>{p.email}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                              <span className="px-2 py-0.5 rounded bg-[#faf9f6] border border-[#e5e2da] text-[#3b414d]">
                                {p._count?.appointments || 0} Visits
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#faf9f6] border border-[#e5e2da] text-[#3b414d]">
                                {p._count?.prescriptions || 0} Rx
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#faf9f6] border border-[#e5e2da] text-[#3b414d]">
                                {p._count?.labReports || 0} Labs
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleInspectPatient(p.id)}
                          disabled={inspectLoadingId === p.id}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[#f2f0ea] hover:bg-[#e5e2da] text-[#14181f] font-medium whitespace-nowrap shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{inspectLoadingId === p.id ? "Decrypting..." : "Inspect Storage"}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PLATFORM CLINICS OVERVIEW (STEALTH VAULT ONLY) */}
      {isPlatform && activeTab === "clinics" && (
        <div className="medora-card p-6 sm:p-8 bg-white space-y-5">
          <div className="border-b border-[#e5e2da] pb-4">
            <h3 className="text-base font-semibold text-[#14181f]">
              Self-Service Onboarded Clinics ({platformClinics.length})
            </h3>
            <p className="text-xs text-[#5b616e]">
              Clinics registered directly from the website. Each clinic is cryptographically isolated to its own patients and staff.
            </p>
          </div>
          {platformClinics.length === 0 ? (
            <p className="text-xs text-[#5b616e] py-8 text-center">No clinics have registered yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf9f6] text-[#5b616e] border-b border-[#e5e2da]">
                  <tr>
                    <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Clinic & Code</th>
                    <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Location & Contact</th>
                    <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Coordinator</th>
                    <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider whitespace-nowrap">Records & Staff</th>
                    <th className="py-3 px-4 font-semibold uppercase text-[10px] tracking-wider text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e2da]">
                  {platformClinics.map((c) => (
                    <tr key={c.id} className="hover:bg-[#faf9f6]/60 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 rounded-full bg-[#e8f0ef] text-[#0f4c5c] border border-[#cbdcdc] flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-[#14181f] text-xs">{c.name}</div>
                            <div className="flex items-center space-x-1.5 mt-0.5 font-mono text-[10px]">
                              <span className="text-[#0f4c5c] bg-[#e8f0ef] px-1.5 py-0.5 rounded font-medium">
                                {c.clinic_code}
                              </span>
                              <span className="text-[#5b616e]">/{c.slug}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                        <div className="flex items-center space-x-1.5 font-medium text-[#14181f]">
                          <MapPin className="w-3 h-3 text-[#0f4c5c] shrink-0" />
                          <span>{c.location} · {c.address}</span>
                        </div>
                        <div className="flex items-center space-x-3 text-[11px] text-[#5b616e] mt-1">
                          <span className="inline-flex items-center space-x-1 font-mono whitespace-nowrap">
                            <Phone className="w-3 h-3 text-[#8c929e]" />
                            <span>+91 {c.phone}</span>
                          </span>
                          <span className="inline-flex items-center space-x-1 whitespace-nowrap">
                            <Mail className="w-3 h-3 text-[#0f4c5c]" />
                            <span>{c.email}</span>
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                        <div className="font-semibold text-[#14181f]">{c.manager_name}</div>
                        <div className="flex items-center space-x-1 text-[11px] text-[#5b616e] mt-0.5">
                          <Mail className="w-3 h-3 text-[#8c929e] shrink-0" />
                          <span>{c.manager_email}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                        <div className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="px-2 py-0.5 rounded bg-[#faf9f6] border border-[#e5e2da] text-[#14181f]">
                            {c._count.patients} Patients
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#e8f0ef] text-[#0f4c5c] font-medium">
                            {c._count.doctors} Doctors{c._count.pendingDoctors > 0 ? ` (+${c._count.pendingDoctors} pending)` : ""}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#faf9f6] border border-[#e5e2da] text-[#3b414d]">
                            {c._count.appointments} Visits
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap align-middle">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setSelectedClinicFilter(String(c.id));
                              setActiveTab("overview");
                            }}
                            className="px-3 py-1.5 bg-[#e8f0ef] hover:bg-[#d6e4e2] text-[#0f4c5c] rounded-md font-semibold transition whitespace-nowrap"
                          >
                            Filter Scope
                          </button>
                          <button
                            onClick={() => handleDeleteClinic(c.id, c.name)}
                            className="p-1.5 text-[#a61b1b] hover:bg-[#fef2f2] rounded-md transition"
                            title="Delete Clinic"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal: Admin / Coordinator Physician Password Reset */}
      {resetDocTarget && (
        <div className="fixed inset-0 z-50 bg-[#14181f]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-[#e5e2da] shadow-xl space-y-4">
            <div className="flex justify-between items-start border-b border-[#e5e2da] pb-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#0f4c5c]">
                  Physician Password Recovery
                </p>
                <h3 className="font-semibold text-base text-[#14181f]">
                  Reset Password for Dr. {resetDocTarget.first_name} {resetDocTarget.last_name}
                </h3>
                <p className="text-[11px] text-[#5b616e] mt-0.5">
                  {resetDocTarget.clinic?.name}
                  {resetDocTarget.clinic?.location ? ` · ${resetDocTarget.clinic.location}` : ""} ·{" "}
                  {resetDocTarget.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetDocTarget(null)}
                className="text-[#5b616e] hover:text-[#14181f] text-lg font-bold"
              >
                &times;
              </button>
            </div>

            {resetModalErr && (
              <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[#7f1d1d] text-xs">
                {resetModalErr}
              </div>
            )}

            <form onSubmit={handleConfirmResetDoctorPassword} className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-semibold text-[#3b414d]">
                    New Temporary Password (min 8 chars) *
                  </label>
                  <button
                    type="button"
                    onClick={generateReadableTempPassword}
                    className="text-[11px] font-semibold text-[#0f4c5c] hover:underline"
                  >
                    Generate Strong
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={8}
                  placeholder="Enter or generate temporary password"
                  value={tempDocPassword}
                  onChange={(e) => setTempDocPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#faf9f6] border border-[#d5d1c6] rounded-lg text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
                <p className="text-[11px] text-[#5b616e] mt-1.5">
                  Stored securely with bcrypt encryption. Share this temporary password privately with the physician.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetDocTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#5b616e] hover:text-[#14181f]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#0f4c5c] hover:bg-[#0a3540] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {resetSubmitting ? "Saving..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
