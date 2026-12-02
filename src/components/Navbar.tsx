"use client";

import Link from "next/link";
import Logo from "@/components/Logo";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { logoutAction } from "@/actions/authActions";
import type { AuthUser } from "@/lib/auth";
import { User, Stethoscope, ShieldCheck, LogOut, Lock, MapPin, Building2, Menu, X } from "lucide-react";

interface NavbarProps {
  user?: AuthUser | null;
  dashboardHref?: string;
}

export default function Navbar({ user, dashboardHref = "/patient/dashboard" }: NavbarProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Overview" },
    { href: "/doctors", label: "Physicians" },
    { href: "/symptom-checker", label: "Symptom Guide" },
    { href: "/clinic/login", label: "Clinic Desk" },
    { href: "/doctor/login", label: "Doctor Portal" },
  ];

  const handleLogout = async () => {
    await logoutAction();
    window.location.assign("/");
  };

  return (
    <header className="sticky top-0 z-50 glass-nav print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-[74px] gap-3">
          {/* Clinic Brand */}
          <Link href="/" className="flex items-center space-x-3 shrink-0">
            <Logo />
            {user && user.clinicName ? (
              <div className="hidden xl:block border-l border-[#e5e2da] pl-3 whitespace-nowrap">
                <span className="flex items-center space-x-1 text-[11px] font-semibold text-[#0f4c5c] tracking-wide uppercase">
                  <MapPin className="w-3 h-3" />
                  <span>{user.clinicName}</span>
                </span>
                <span className="block text-[11px] text-[#5b616e]">
                  {user.clinicLocation || "Isolated Clinic"} · {user.clinicHours || "Mon–Sat"}
                </span>
              </div>
            ) : (
              <div className="hidden xl:block border-l border-[#e5e2da] pl-3 whitespace-nowrap">
                <span className="block text-[11px] font-semibold text-[#0f4c5c] tracking-wide uppercase">
                  Clinic Network
                </span>
                <span className="block text-[11px] text-[#5b616e]">
                  Isolated E2EE Workspaces
                </span>
              </div>
            )}
          </Link>

          {/* Single-Line Editorial Navigation */}
          <nav className="hidden lg:flex items-center space-x-5 text-[13px] font-medium text-[#3b414d] whitespace-nowrap">
            {navLinks.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-[#0f4c5c] transition-colors shrink-0">
                {l.label}
              </Link>
            ))}
          </nav>

          {/* Account / Actions */}
          <div className="flex items-center space-x-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="lg:hidden order-last p-2 text-[#14181f] hover:bg-[#f2f0ea] rounded-lg transition"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            {user ? (
              <div className="flex items-center space-x-2">
                <Link
                  href={dashboardHref}
                  className="flex items-center space-x-2.5 bg-white border border-[#e5e2da] hover:border-[#cfc9bc] px-3 py-1.5 rounded-lg transition whitespace-nowrap"
                >
                  {user.role === "admin" ? (
                    <ShieldCheck className="w-4 h-4 text-[#0f4c5c] shrink-0" />
                  ) : user.role === "clinic_admin" ? (
                    <Building2 className="w-4 h-4 text-[#0f4c5c] shrink-0" />
                  ) : user.role === "doctor" ? (
                    <Stethoscope className="w-4 h-4 text-[#0f4c5c] shrink-0" />
                  ) : (
                    <User className="w-4 h-4 text-[#0f4c5c] shrink-0" />
                  )}
                  <div className="text-left">
                    <p className="text-xs font-semibold text-[#14181f] leading-tight">
                      {user.name}
                    </p>
                    <p className="text-[10px] text-[#0f4c5c] font-mono">
                      {user.clinicLocation ? `${user.clinicLocation} · ` : ""}
                      {user.publicId}
                    </p>
                  </div>
                </Link>

                <button
                  onClick={handleLogout}
                  className="p-2 text-[#5b616e] hover:text-[#a61b1b] hover:bg-[#fef2f2] rounded-lg transition border border-transparent hover:border-[#fecaca]"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-3 whitespace-nowrap">
                <Link
                  href="/login"
                  className="hidden sm:inline-block text-sm font-medium text-[#14181f] hover:text-[#0f4c5c] px-2 py-2 transition shrink-0"
                >
                  Patient Sign In
                </Link>
                <Link
                  href="/register"
                  className="medora-btn-primary text-xs sm:text-sm !py-2 !px-4 inline-flex items-center shrink-0"
                >
                  <span>Book Visit</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <nav className="lg:hidden border-t border-[#e5e2da] bg-[#faf9f6]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-col">
            {[...navLinks, ...(user ? [] : [{ href: "/login", label: "Patient Sign In" }])].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="py-3 text-sm font-medium text-[#3b414d] hover:text-[#0f4c5c] border-b border-[#e5e2da] last:border-b-0"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </nav>
      )}

      {/* Subtle E2EE Privacy Line */}
      <div className="hidden lg:block bg-[#f2f0ea]/70 border-t border-[#e5e2da]/70 text-[11px] text-[#5b616e] py-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center">
          <span className="flex items-center space-x-1.5">
            <Lock className="w-3 h-3 text-[#0f4c5c]" />
            <span>Each clinic maintains separate encrypted patient charts & staff directories (AES-256-GCM)</span>
          </span>
          <span className="font-mono text-[#14181f]">
            {user?.clinicPhone ? `Desk: ${user.clinicPhone}` : "Self-Service Clinic Onboarding Enabled"}
          </span>
        </div>
      </div>
    </header>
  );
}
