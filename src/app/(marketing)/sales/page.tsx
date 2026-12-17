import type { Metadata } from "next";
import { t } from "../_lib/t";
import { MarketingNav } from "../_components/marketing-nav";
import { Hero } from "../_components/hero";
import { LogoCloud } from "../_components/logo-cloud";
import { PainList } from "../_components/pain-list";
import { MetricCard } from "../_components/metric-card";
import { HowItWorks } from "../_components/how-it-works";
import { DogfoodCTA } from "../_components/dogfood-cta";
import { ICPGrid } from "../_components/icp-grid";
import { CTAFooter } from "../_components/cta-footer";
import { MarketingFooter } from "../_components/marketing-footer";
import { StickyCTABar } from "../_components/sticky-cta-bar";
import { SpeedToLead } from "@/components/showcase/speed-to-lead";
import { BOOKING_URL } from "../_lib/booking";

const SALES_COLOR = "#0095B3";

export const metadata: Metadata = {
  title: { absolute: "KI-Telefonassistent für den Vertrieb – ruft jeden Lead in 30 Sekunden zurück | Neuronic" },
  description:
    "KI-Telefonassistent für den Vertrieb: Unser KI-Voice-Agent ruft jeden neuen Lead binnen 30 Sekunden zurück, qualifiziert ihn und bucht Termine – 24/7, vollautomatisch. Aus Wiener Neustadt, für ganz Österreich.",
  alternates: {
    canonical: "https://app.neuronic-automation.ai/sales",
    languages: {
      de: "https://app.neuronic-automation.ai/sales",
      en: "https://app.neuronic-automation.ai/en/sales",
      "x-default": "https://app.neuronic-automation.ai/sales",
    },
  },
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: "https://app.neuronic-automation.ai/sales",
    title: "KI-Telefonassistent für den Vertrieb – ruft jeden Lead in 30 Sekunden zurück | Neuronic",
    description:
      "KI-Telefonassistent für den Vertrieb: Unser KI-Voice-Agent ruft jeden neuen Lead binnen 30 Sekunden zurück, qualifiziert ihn und bucht Termine – 24/7, vollautomatisch. Aus Wiener Neustadt, für ganz Österreich.",
  },
  twitter: {
    card: "summary_large_image",
    title: "KI-Telefonassistent für den Vertrieb – ruft jeden Lead in 30 Sekunden zurück | Neuronic",
    description:
      "KI-Telefonassistent für den Vertrieb: Unser KI-Voice-Agent ruft jeden neuen Lead binnen 30 Sekunden zurück, qualifiziert ihn und bucht Termine – 24/7, vollautomatisch. Aus Wiener Neustadt, für ganz Österreich.",
  },
};

export default function SalesPage() {
  const lang = "de" as const;

  return (
    <div className="min-h-screen bg-surface">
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
            alt: "Vertriebsleiterin im modernen Büro",
            slogan: t(lang, "sales.hero_photo_slogan"),
            priority: true,
          }}
          proofItems={["Anruf binnen 30 Sekunden", "24/7 erreichbar", "Termin direkt ins CRM"]}
          showEyebrow={false}
        />
        <LogoCloud lang={lang} sectionKey="shared.clients" variant="compact" />
        <MetricCard
          lang={lang}
          labelKey="sales.metric.label"
          valueKey="sales.metric.value"
          afterKey="sales.metric.after"
          noteKey="sales.metric.note"
          color={SALES_COLOR}
        />
        <div className="mx-auto max-w-6xl px-6 pt-4">
          <SpeedToLead />
        </div>
        <PainList lang={lang} sectionKey="sales.pain" accentColor={SALES_COLOR} />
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
