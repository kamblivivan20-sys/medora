import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { decryptBuffer } from "@/lib/crypto";
import { getLabStorageDir, parseStoredLabFile } from "@/lib/labFiles";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const reportId = Number(id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return NextResponse.json({ error: "Invalid lab report ID" }, { status: 400 });
    }

    const report = await prisma.labReport.findUnique({
      where: { id: reportId },
      include: {
        patient: { select: { id: true, patientId: true } },
      },
    });

    if (!report) {
      return NextResponse.json({ error: "Lab report not found" }, { status: 404 });
    }

    const isAuthorized =
      session.role === "admin" ||
      ((session.role === "clinic_admin" || session.role === "doctor") &&
        session.clinicId === report.clinic_id) ||
      (session.role === "patient" &&
        session.id === report.patient_id &&
        session.clinicId === report.clinic_id);

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // A doctor removed from the clinic must not keep reading lab files with an old login
    if (session.role === "doctor") {
      const stillActive = await prisma.doctor.findFirst({
        where: { id: session.id, clinic_id: session.clinicId },
        select: { id: true },
      });
      if (!stillActive) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const parsed = parseStoredLabFile(report.file_url);
    if (!parsed) {
      return NextResponse.json({ error: "No PDF attached to this lab report" }, { status: 404 });
    }

    const filePath = path.join(getLabStorageDir(), parsed.storageKey);
    const encryptedBytes = await fs.readFile(filePath).catch(() => null);
    if (!encryptedBytes) {
      return NextResponse.json({ error: "Encrypted PDF file missing from storage" }, { status: 404 });
    }

    const decryptedPdf = decryptBuffer(encryptedBytes, report.patient.patientId);
    const { searchParams } = new URL(request.url);
    const isDownload = searchParams.get("download") === "1";

    return new NextResponse(new Uint8Array(decryptedPdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${parsed.fileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("GET /api/lab-reports/[id]/file error:", err);
    return NextResponse.json({ error: "Failed to decrypt PDF report" }, { status: 500 });
  }
}
