import type { Metadata } from "next";

// page.tsx ist eine Client-Komponente und kann keine Metadaten exportieren.
export const metadata: Metadata = {
  title: "Konto erstellen",
  description: "Konto für AI Funnel Expert erstellen — AI-Funnels mit KI-Anruf für Sales und Recruiting.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
