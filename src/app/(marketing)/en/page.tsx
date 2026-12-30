import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { MarketingNav } from "../_components/marketing-nav";
import { ExpertHome } from "../_components/expert-home";
import { MarketingFooter } from "../_components/marketing-footer";
import { PageViewBeacon } from "../_components/page-view-beacon";

export const metadata: Metadata = {
  title: { absolute: "AI Consulting & AI Agency for Vienna & Wiener Neustadt | Neuronic" },
  description:
    "AI experts from Wiener Neustadt, Austria: AI consulting, AI agents, AI training and AI Act support for SMBs in Vienna, Lower Austria and across Austria – from strategy to production.",
  alternates: {
    canonical: "https://app.neuronic-automation.ai/en",
    languages: {
      de: "https://app.neuronic-automation.ai/",
      en: "https://app.neuronic-automation.ai/en",
      "x-default": "https://app.neuronic-automation.ai/",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://app.neuronic-automation.ai/en",
    title: "AI Consulting & AI Agency for Vienna & Wiener Neustadt | Neuronic",
    description:
      "AI experts from Wiener Neustadt, Austria: AI consulting, AI agents, AI training and AI Act support for SMBs in Vienna, Lower Austria and across Austria – from strategy to production.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Consulting & AI Agency for Vienna & Wiener Neustadt | Neuronic",
    description:
      "AI experts from Wiener Neustadt, Austria: AI consulting, AI agents, AI training and AI Act support for SMBs in Vienna, Lower Austria and across Austria – from strategy to production.",
  },
};

export default async function EnHomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  const lang = "en" as const;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <MarketingNav lang={lang} />
      <main>
        <ExpertHome lang={lang} />
      </main>
      <MarketingFooter lang={lang} />
      <PageViewBeacon slug="en/home" />
    </div>
  );
}
