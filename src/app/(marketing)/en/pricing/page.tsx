import type { Metadata } from "next";
import { MarketingNav } from "../../_components/marketing-nav";
import { Hero } from "../../_components/hero";
import { PricingTable } from "../../_components/pricing-table";
import { PilotBanner } from "../../_components/pilot-banner";
import { PricingFAQ } from "../../_components/pricing-faq";
import { CTAFooter } from "../../_components/cta-footer";
import { MarketingFooter } from "../../_components/marketing-footer";
import { FaqJsonLd } from "../../_components/json-ld";
import { BOOKING_URL } from "../../_lib/booking";

const ACCENT = "#0095B3";

export const metadata: Metadata = {
  title: "Pricing: Setup fee + monthly plan. All AI calls included.",
  description:
    "Transparent pricing for our AI voice funnels. One-time setup, then €499-3,999 per month with included calls. No per-minute surprises.",
  alternates: {
    canonical: "https://app.neuronic-automation.ai/en/pricing",
    languages: {
      de: "https://app.neuronic-automation.ai/pricing",
      en: "https://app.neuronic-automation.ai/en/pricing",
      "x-default": "https://app.neuronic-automation.ai/pricing",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://app.neuronic-automation.ai/en/pricing",
    title: "Pricing: Setup fee + monthly plan. All AI calls included.",
    description:
      "Transparent pricing for our AI voice funnels. One-time setup, then €499-3,999 per month with included calls. No per-minute surprises.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pricing: Setup fee + monthly plan. All AI calls included.",
    description:
      "Transparent pricing for our AI voice funnels. One-time setup, then €499-3,999 per month with included calls. No per-minute surprises.",
  },
};

export default function EnPricingPage() {
  const lang = "en" as const;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <MarketingNav lang={lang} />
      <main>
        <Hero
          lang={lang}
          eyebrowKey="pricing.eyebrow"
          headlineKey="pricing.headline"
          subKey="pricing.sub"
          primaryCtaKey="pricing.cta_primary"
          primaryHref={BOOKING_URL}
          secondaryCtaKey="pricing.cta_secondary"
          secondaryHref="mailto:office@neuronic-automation.ai"
          accentColor={ACCENT}
        />
        <PricingTable lang={lang} accentColor={ACCENT} />
        <PilotBanner lang={lang} accentColor={ACCENT} />
        <PricingFAQ lang={lang} />
        <FaqJsonLd lang={lang} />
        <CTAFooter lang={lang} sectionKey="home.final_cta" accentColor={ACCENT} />
      </main>
      <MarketingFooter lang={lang} />
    </div>
  );
}
