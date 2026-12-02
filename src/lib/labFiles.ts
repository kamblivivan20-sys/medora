import path from "path";

const LAB_FILE_PREFIX = "encfile:v1:";
export const MAX_LAB_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

/** Where encrypted lab PDFs are saved. On Railway set LAB_STORAGE_DIR=/data/lab-reports (the volume). */
export function getLabStorageDir(): string {
  return process.env.LAB_STORAGE_DIR || path.join(process.cwd(), "storage", "lab-reports");
}

export function sanitizePdfFilename(rawName: string): string {
  const base = path.basename(rawName || "lab-report.pdf")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_");
  const stripped = base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
  return stripped.slice(0, 120) || "lab-report.pdf";
}

export function buildStoredLabFileValue(storageKey: string, originalFilename: string): string {
  return `${LAB_FILE_PREFIX}${storageKey}|${sanitizePdfFilename(originalFilename)}`;
}

export function parseStoredLabFile(fileUrl: string | null | undefined): {
  storageKey: string;
  fileName: string;
} | null {
  if (!fileUrl || !fileUrl.startsWith(LAB_FILE_PREFIX)) return null;
  const rest = fileUrl.slice(LAB_FILE_PREFIX.length);
  const sepIdx = rest.indexOf("|");
  if (sepIdx <= 0) return null;
  const storageKey = path.basename(rest.slice(0, sepIdx));
  const fileName = sanitizePdfFilename(rest.slice(sepIdx + 1));
  if (!/^[a-zA-Z0-9_-]+\.enc$/.test(storageKey)) return null;
  return { storageKey, fileName };
}

export function formatLabPdfInfo(
  reportId: number,
  fileUrl: string | null | undefined
): { pdfUrl: string | null; pdfName: string | null } {
  const parsed = parseStoredLabFile(fileUrl);
  if (!parsed) return { pdfUrl: null, pdfName: null };
  return {
    pdfUrl: `/api/lab-reports/${reportId}/file`,
    pdfName: parsed.fileName,
  };
}
