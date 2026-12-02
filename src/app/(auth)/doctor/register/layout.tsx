import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Physician Application | Medora Clinic Network",
  description: "Apply to join a clinic as a physician.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
