import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getRequestIp } from "@/lib/adminAccess";

export const dynamic = "force-dynamic";

/** Shows the visitor their own public IP, to set up ADMIN_ALLOWED_IPS. Reveals nothing else. */
export async function GET() {
  const ip = getRequestIp(await headers());
  return NextResponse.json({ ip }, { headers: { "Cache-Control": "no-store" } });
}
