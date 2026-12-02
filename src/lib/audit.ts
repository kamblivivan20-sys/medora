import prisma from "@/lib/prisma";

export interface AuditEventInput {
  clinicId?: number | null;
  action: string;
  targetType: string;
  targetId: string;
  performedBy: string;
  ipAddress?: string | null;
}

/** Records a non-PII operational event scoped to a specific clinic (or platform vault). */
export async function logAuditEvent({
  clinicId = null,
  action,
  targetType,
  targetId,
  performedBy,
  ipAddress = null,
}: AuditEventInput) {
  try {
    await prisma.auditLog.create({
      data: {
        clinic_id: clinicId,
        action,
        target_type: targetType,
        target_id: targetId,
        performed_by: performedBy,
        ip_address: ipAddress,
      },
    });
  } catch (err) {
    console.error("Audit log write failed:", err);
  }
}
