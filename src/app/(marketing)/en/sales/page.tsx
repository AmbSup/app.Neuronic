import type { Metadata } from "next";
import { t } from "../../_lib/t";
import { MarketingNav } from "../../_components/marketing-nav";
import { Hero } from "../../_components/hero";
import { LogoCloud } from "../../_components/logo-cloud";
import { PainList } from "../../_components/pain-list";
import { MetricCard } from "../../_components/metric-card";
import { HowItWorks } from "../../_components/how-it-works";
import { DogfoodCTA } from "../../_components/dogfood-cta";
import { ICPGrid } from "../../_components/icp-grid";
import { CTAFooter } from "../../_components/cta-footer";
import { MarketingFooter } from "../../_components/marketing-footer";
import { StickyCTABar } from "../../_components/sticky-cta-bar";
import { BOOKING_URL } from "../../_lib/booking";

const SALES_COLOR = "#0095B3";

export const metadata: Metadata = {
  title: "For Sales: AI calls your lead in 30 seconds",
  description:
    "Speed-to-Lead is the #1 sales metric. Our AI voice agent calls every form submission back within seconds — 24/7, fully automated.",
  alternates: {
    canonical: "https://app.neuronic-automation.ai/en/sales",
    languages: {
      de: "https://app.neuronic-automation.ai/sales",
      en: "https://app.neuronic-automation.ai/en/sales",
      "x-default": "https://app.neuronic-automation.ai/sales",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://app.neuronic-automation.ai/en/sales",
    title: "For Sales: AI calls your lead in 30 seconds",
    description:
      "Speed-to-Lead is the #1 sales metric. Our AI voice agent calls every form submission back within seconds — 24/7, fully automated.",
  },
  twitter: {
    card: "summary_large_image",
    title: "For Sales: AI calls your lead in 30 seconds",
    description:
      "Speed-to-Lead is the #1 sales metric. Our AI voice agent calls every form submission back within seconds — 24/7, fully automated.",
  },
};

export default function EnSalesPage() {
  const lang = "en" as const;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <MarketingNav lang={lang} />
      <main>
        <Hero
          lang={lang}
          eyebrowKey="sales.eyebrow"
          headlineKey="sales.headline"
          headlineAccentKey="sales.headline_accent"
          subKey="sales.sub"
          primaryCtaKey="sales.primary_cta"
          primaryHref="#dogfood"
          secondaryCtaKey="sales.secondary_cta"
          secondaryHref={BOOKING_URL}
          accentColor={SALES_COLOR}
          photo={{
            src: "/marketing/sales-hero.jpg",
            alt: "Sales manager in a modern office",
            slogan: t(lang, "sales.hero_photo_slogan"),
            priority: true,
          }}
        />
        <LogoCloud lang={lang} sectionKey="shared.clients" variant="compact" />
        <PainList lang={lang} sectionKey="sales.pain" accentColor={SALES_COLOR} />
        <MetricCard
          lang={lang}
          labelKey="sales.metric.label"
          valueKey="sales.metric.value"
          afterKey="sales.metric.after"
          noteKey="sales.metric.note"
          color={SALES_COLOR}
        />
        <HowItWorks lang={lang} sectionKey="sales.how" accentColor={SALES_COLOR} />
        <div id="dogfood">
          <DogfoodCTA lang={lang} variant="sales" accentColor={SALES_COLOR} />
        </div>
        <ICPGrid lang={lang} sectionKey="sales.icp" accentColor={SALES_COLOR} />
        <CTAFooter lang={lang} sectionKey="sales.final_cta" accentColor={SALES_COLOR} />
      </main>
      <MarketingFooter lang={lang} />
      <StickyCTABar lang={lang} variant="sales" />
    </div>
  );
}
