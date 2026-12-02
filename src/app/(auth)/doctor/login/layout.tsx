import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Physician Sign In | Medora Clinic Network",
  description: "Sign in to the clinic physician portal.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
