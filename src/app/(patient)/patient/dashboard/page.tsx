import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getDecryptedPatientDashboardData } from "@/actions/patientActions";
import PatientDashboardView from "@/components/PatientDashboardView";

export const metadata = {
  title: "Patient Health Chart | Medora Clinic",
};

export default async function PatientDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "patient" || !session.clinicId) {
    redirect("/login");
  }

  const patient = await getDecryptedPatientDashboardData(session.id, session.clinicId);
  if (!patient) redirect("/login");

  return <PatientDashboardView initialPatient={patient} />;
}
