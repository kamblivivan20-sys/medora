import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Patient Sign In | Medora Clinic Network",
  description: "Sign in to your clinic's patient portal.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
