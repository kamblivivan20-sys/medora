import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { getRequestIp, isAdminIpAllowed } from "@/lib/adminAccess";

if (!process.env.JWT_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("JWT_SECRET must be set in production");
}

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "medora-dev-only-secret-do-not-use-in-production"
);

const COOKIE_NAME = "medora_session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Hard 404 block on standard predictable admin paths so scanners/visitors cannot discover admin
  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/super-admin")) {
    return NextResponse.rewrite(new URL("/404", request.url));
  }

  // Director vault: only reachable from allowed IPs (ADMIN_ALLOWED_IPS). Others get a plain 404.
  if (pathname.startsWith("/vault-9x4k2m") || pathname.startsWith("/api/vault")) {
    if (!isAdminIpAllowed(getRequestIp(request.headers))) {
      return NextResponse.rewrite(new URL("/404", request.url));
    }
    if (!pathname.startsWith("/vault-9x4k2m/dashboard")) {
      return NextResponse.next();
    }
  }

  const isPatientRoute = pathname.startsWith("/patient");
  const isDoctorRoute =
    pathname.startsWith("/doctor") &&
    !pathname.startsWith("/doctor/login") &&
    !pathname.startsWith("/doctor/register");
  const isClinicRoute =
    pathname.startsWith("/clinic") &&
    !pathname.startsWith("/clinic/login") &&
    !pathname.startsWith("/clinic/register");
  const isStealthAdminDashboard = pathname.startsWith("/vault-9x4k2m/dashboard");

  if (!isPatientRoute && !isDoctorRoute && !isClinicRoute && !isStealthAdminDashboard) {
    return NextResponse.next();
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;

  if (!token) {
    if (isPatientRoute) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (isDoctorRoute) {
      return NextResponse.redirect(new URL("/doctor/login", request.url));
    }
    if (isClinicRoute) {
      return NextResponse.redirect(new URL("/clinic/login", request.url));
    }
    if (isStealthAdminDashboard) {
      return NextResponse.rewrite(new URL("/404", request.url));
    }
  }

  try {
    const { payload } = await jwtVerify(token!, JWT_SECRET);
    const role = (payload as { role?: string }).role;

    if (isPatientRoute && role !== "patient") {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    if (isDoctorRoute && role !== "doctor") {
      return NextResponse.redirect(new URL("/doctor/login", request.url));
    }

    if (isClinicRoute && role !== "clinic_admin") {
      return NextResponse.redirect(new URL("/clinic/login", request.url));
    }

    if (isStealthAdminDashboard && role !== "admin") {
      return NextResponse.rewrite(new URL("/404", request.url));
    }

    return NextResponse.next();
  } catch {
    if (isStealthAdminDashboard) {
      const response = NextResponse.rewrite(new URL("/404", request.url));
      response.cookies.delete(COOKIE_NAME);
      return response;
    }
    const loginPath = isDoctorRoute
      ? "/doctor/login"
      : isClinicRoute
      ? "/clinic/login"
      : "/login";
    const response = NextResponse.redirect(new URL(loginPath, request.url));
    response.cookies.delete(COOKIE_NAME);
    return response;
  }
}

export const config = {
  matcher: [
    "/patient/:path*",
    "/doctor/:path*",
    "/clinic/:path*",
    "/admin/:path*",
    "/admin",
    "/super-admin/:path*",
    "/vault-9x4k2m",
    "/vault-9x4k2m/:path*",
    "/api/vault/:path*",
  ],
};
