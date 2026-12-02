import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Clinic Desk Sign In | Medora Clinic Network",
  description: "Sign in to your clinic coordinator desk.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
