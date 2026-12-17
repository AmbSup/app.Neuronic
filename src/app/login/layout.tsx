import type { Metadata } from "next";

// page.tsx ist eine Client-Komponente und kann keine Metadaten exportieren.
export const metadata: Metadata = {
  title: "Anmelden",
  description: "Anmelden im AI Funnel Expert — dem Operator-Dashboard für AI-Funnels mit KI-Anruf.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
