import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Symptom Guide | Medora Clinic Network",
  description: "Check how urgent your symptoms are and find the right clinic physician.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
