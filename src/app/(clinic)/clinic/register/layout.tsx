import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Register Your Clinic | Medora Clinic Network",
  description: "Set up a new clinic workspace on Medora.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
