import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { requireActiveAdmin } from "@/lib/adminGuard";
import { logAuditEvent } from "@/lib/audit";
import { buildPatientCryptoInspection } from "@/lib/clinicQueries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const raw = await getSession();
    const session = raw?.role === "admin" ? await requireActiveAdmin() : raw;
    if (!session || (session.role !== "admin" && session.role !== "clinic_admin")) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const patientDbId = Number(searchParams.get("id"));
    if (!Number.isInteger(patientDbId) || patientDbId <= 0) {
      return NextResponse.json({ success: false, error: "Invalid patient ID" }, { status: 400 });
    }

    const patient = await prisma.patient.findUnique({
      where: { id: patientDbId },
      include: {
        clinic: { select: { name: true, location: true } },
        medicalHistory: true,
        _count: {
          select: { appointments: true, prescriptions: true, followups: true, labReports: true },
        },
      },
    });

    if (!patient) {
      return NextResponse.json({ success: false, error: "Patient record not found" }, { status: 404 });
    }

    if (session.role === "clinic_admin" && patient.clinic_id !== session.clinicId) {
      return NextResponse.json(
        { success: false, error: "Patient record does not belong to your clinic" },
        { status: 403 }
      );
    }

    await logAuditEvent({
      clinicId: patient.clinic_id,
      action:
        session.role === "admin"
          ? "ADMIN_INSPECTED_PATIENT_VAULT"
          : "CLINIC_INSPECTED_PATIENT_VAULT",
      targetType: "Patient",
      targetId: patient.patientId,
      performedBy: session.publicId,
    });

    return NextResponse.json(
      { success: true, inspection: buildPatientCryptoInspection(patient) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/vault/inspect-patient error:", err);
    return NextResponse.json(
      { success: false, error: "Could not decrypt patient storage" },
      { status: 500 }
    );
  }
}
