import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import EmergencyFloatingHub from "@/components/EmergencyFloatingHub";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Medora Clinic Network — Private Multi-Clinic Healthcare",
  description:
    "Unhurried outpatient care with end-to-end encrypted records, per-clinic data isolation, paperless prescribing, and direct physician scheduling.",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/icon.svg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();

  // Compute role dashboard URL strictly server-side so stealth paths never enter public client JS bundles
  const dashboardHref =
    session?.role === "admin"
      ? "/vault-9x4k2m/dashboard"
      : session?.role === "clinic_admin"
      ? "/clinic/dashboard"
      : session?.role === "doctor"
      ? "/doctor/dashboard"
      : "/patient/dashboard";

  const clinicContext = session?.clinicName
    ? {
        name: session.clinicName,
        location: session.clinicLocation || "",
        address: session.clinicAddress || "",
        phone: session.clinicPhone || "",
        hours: session.clinicHours || "Mon–Sat · 9:00 AM – 6:00 PM",
      }
    : null;

  return (
    <html
      lang="en"
      className="scroll-smooth"
      data-scroll-behavior="smooth"
    >
      <head>
        {/* Fonts load in the browser so a slow fonts.gstatic.com cannot break the build */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600&display=swap"
        />
      </head>
      <body className="flex flex-col min-h-screen bg-[#faf9f6] text-[#14181f]">
        <Navbar user={session} dashboardHref={dashboardHref} />
        <main className="flex-1">{children}</main>
        <Footer clinic={clinicContext} />
        <EmergencyFloatingHub clinic={clinicContext} />
      </body>
    </html>
  );
}
