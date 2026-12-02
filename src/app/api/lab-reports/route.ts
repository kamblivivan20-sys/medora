import { NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { getSession, clearSession } from "@/lib/auth";
import { encryptBuffer, encryptField, unwrapClientPayload } from "@/lib/crypto";
import { logAuditEvent } from "@/lib/audit";
import {
  buildStoredLabFileValue,
  formatLabPdfInfo,
  getLabStorageDir,
  MAX_LAB_PDF_BYTES,
} from "@/lib/labFiles";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let writtenFilePath: string | null = null;
  try {
    const session = await getSession();
    if (!session || session.role !== "patient" || !session.clinicId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const patient = await prisma.patient.findFirst({
      where: { id: session.id, clinic_id: session.clinicId },
      select: { id: true, patientId: true },
    });
    if (!patient) {
      await clearSession();
      return NextResponse.json(
        { success: false, sessionExpired: true, error: "Session expired. Please sign in again." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const rawTestName = String(formData.get("testName") || "");
    const rawCategory = String(formData.get("category") || "Biochemistry");
    const rawNotes = String(formData.get("notes") || "");
    const uploaded = formData.get("file");

    const unwrappedName = unwrapClientPayload(rawTestName).trim();
    const unwrappedNotes = rawNotes ? unwrapClientPayload(rawNotes).trim() : "";

    if (!unwrappedName) {
      return NextResponse.json({ success: false, error: "Test name is required." }, { status: 400 });
    }

    let fileUrlValue: string | null = null;

    if (uploaded && uploaded instanceof File && uploaded.size > 0) {
      if (uploaded.size > MAX_LAB_PDF_BYTES) {
        return NextResponse.json(
          { success: false, error: "PDF exceeds maximum allowed size of 10 MB." },
          { status: 400 }
        );
      }

      const lowerName = (uploaded.name || "").toLowerCase();
      const mimeOk = uploaded.type === "application/pdf" || uploaded.type === "";
      if (!lowerName.endsWith(".pdf") && uploaded.type !== "application/pdf") {
        return NextResponse.json(
          { success: false, error: "Only PDF documents (.pdf) are supported." },
          { status: 400 }
        );
      }
      if (!mimeOk && !lowerName.endsWith(".pdf")) {
        return NextResponse.json(
          { success: false, error: "Invalid file type. Upload a PDF report." },
          { status: 400 }
        );
      }

      const rawBuffer = Buffer.from(await uploaded.arrayBuffer());
      if (rawBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
        return NextResponse.json(
          { success: false, error: "File does not appear to be a valid PDF document." },
          { status: 400 }
        );
      }

      const encryptedBytes = encryptBuffer(rawBuffer, patient.patientId);
      const storageDir = getLabStorageDir();
      await fs.mkdir(storageDir, { recursive: true });

      const storageKey = `${crypto.randomUUID()}.enc`;
      writtenFilePath = path.join(storageDir, storageKey);
      await fs.writeFile(writtenFilePath, encryptedBytes);
      fileUrlValue = buildStoredLabFileValue(storageKey, uploaded.name || "lab-report.pdf");
    }

    const report = await prisma.labReport.create({
      data: {
        clinic_id: session.clinicId,
        patient_id: patient.id,
        test_name: encryptField(unwrappedName, patient.patientId) || "",
        category: rawCategory || "Biochemistry",
        file_url: fileUrlValue,
        notes: encryptField(unwrappedNotes, patient.patientId),
      },
    });

    await logAuditEvent({
      clinicId: session.clinicId,
      action: fileUrlValue ? "LAB_REPORT_PDF_UPLOADED" : "LAB_REPORT_UPLOADED",
      targetType: "LabReport",
      targetId: `LAB-#${report.id}`,
      performedBy: session.publicId,
    });

    return NextResponse.json({
      success: true,
      report: {
        ...report,
        test_name: unwrappedName,
        notes: unwrappedNotes,
        ...formatLabPdfInfo(report.id, report.file_url),
      },
    });
  } catch (err) {
    if (writtenFilePath) {
      await fs.unlink(writtenFilePath).catch(() => {});
    }
    console.error("POST /api/lab-reports error:", err);
    return NextResponse.json(
      { success: false, error: "Unable to save encrypted lab report." },
      { status: 500 }
    );
  }
}
