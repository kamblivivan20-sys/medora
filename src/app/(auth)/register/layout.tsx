import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Patient Registration | Medora Clinic Network",
  description: "Create your patient account at your clinic.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
