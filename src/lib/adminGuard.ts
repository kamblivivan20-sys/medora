import { headers } from "next/headers";
import prisma from "@/lib/prisma";
import { getSession, type AuthUser } from "@/lib/auth";
import { getRequestIp, isAdminIpAllowed } from "@/lib/adminAccess";

/**
 * Returns the director session only if:
 *  - the request comes from an allowed IP (ADMIN_ALLOWED_IPS), and
 *  - this is the most recent director login (older logins are signed out automatically).
 */
export async function requireActiveAdmin(): Promise<AuthUser | null> {
  const session = await getSession();
  if (!session || session.role !== "admin") return null;

  const h = await headers();
  if (!isAdminIpAllowed(getRequestIp(h))) return null;

  const admin = await prisma.admin.findUnique({
    where: { id: session.id },
    select: { session_id: true },
  });
  if (!admin || !admin.session_id || admin.session_id !== session.sid) return null;

  return session;
}
