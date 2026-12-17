import type { Metadata } from "next";
import Image from "next/image";
import { t, tList } from "../_lib/t";
import { MarketingNav } from "../_components/marketing-nav";
import { CTAFooter } from "../_components/cta-footer";
import { MarketingFooter } from "../_components/marketing-footer";
import { BOOKING_URL } from "../_lib/booking";

// Navy — matcht die Pitch-Deck-Vorlage (dunkle Header-Balken + Callout-Boxen).
// Eigenständig von den anderen Marketing-Pages, siehe Kommentare dort für
// bereits vergebene Töne (Sales/Home Navy #1A3A6E ist ein anderer Ton als
// dieses tiefere Deck-Navy).
const NAVY = "#0B2A5C";


// Eigenständige Pilot-Pitch-Seite für einen konkreten Robotik-Use-Case
// (Oberflächenprüfung lackierter Kunststoff-Teile in der Automobil-Produktion).
// Layout repliziert bewusst die 2-Slide-Pitch-Deck-Vorlage 1:1 (Navy-Header-
// Balken, 3-Spalten-Pfeil-Flow, Prozess/Tech/Pilot-Callouts) statt der
// generischen Marketing-Component-Bibliothek — der Kunde kennt diese Optik
// bereits aus dem Deck. Texte kommen aus dict["robot"]["deck"] (1:1-Übernahme).

export const metadata: Metadata = {
  title: "Humanoid Surface Quality Worker — Oberflächenprüfung für die Automobil-Produktion",
  description:
    "Automatisierte Qualitätsprüfung und Nacharbeit lackierter Kunststoff-Teile per Humanoid-Roboter. Pilot-Rahmen für die Serienfreigabe.",
  alternates: {
    canonical: "https://app.neuronic-automation.ai/robot",
  },
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: "https://app.neuronic-automation.ai/robot",
    title: "Humanoid Surface Quality Worker — Oberflächenprüfung für die Automobil-Produktion",
    description:
      "Automatisierte Qualitätsprüfung und Nacharbeit lackierter Kunststoff-Teile per Humanoid-Roboter. Pilot-Rahmen für die Serienfreigabe.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Humanoid Surface Quality Worker",
    description:
      "Automatisierte Qualitätsprüfung und Nacharbeit lackierter Kunststoff-Teile per Humanoid-Roboter.",
  },
};

function NavyBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full py-5 px-6" style={{ backgroundColor: NAVY }}>
      <div className="mx-auto max-w-6xl">
        <h2 className="font-body text-lg sm:text-xl font-bold text-white">{children}</h2>
      </div>
    </div>
  );
}

function ColumnHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="font-body text-base font-bold text-slate-900 mb-2 pb-1.5 border-b-2 inline-block" style={{ borderColor: NAVY }}>
      {children}
    </h3>
  );
}

function ArrowSeparator() {
  return (
    <div className="hidden md:flex items-center justify-center px-1" aria-hidden>
      <span className="text-2xl" style={{ color: NAVY }}>▶</span>
    </div>
  );
}

function DarkBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg p-5 text-white" style={{ backgroundColor: NAVY }}>
      {children}
    </div>
  );
}

export default function RobotPage() {
  const lang = "de" as const;

  const produktionsgroesse = tList(lang, "robot.deck.produktionsgroesse");
  const pruefaufwand = tList(lang, "robot.deck.pruefaufwand");
  const prozess = tList(lang, "robot.deck.prozess");
  const technologie = tList(lang, "robot.deck.technologie");
  const pilotOffline = tList(lang, "robot.deck.pilot_offline");
  const pilotUmfang = tList(lang, "robot.deck.pilot_umfang");

  return (
    <div className="min-h-screen bg-background">
      <MarketingNav lang={lang} />
      <main>
        {/* Slide 1 */}
        <section className="mb-16">
          <NavyBar>{t(lang, "robot.deck.slide1_title")}</NavyBar>

          <div className="mx-auto max-w-6xl px-6 pt-8">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-12">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl shadow-md">
                <Image
                  src="/marketing/robot-lack-manuell.jpg"
                  alt="Mitarbeiter prüfen lackierte Stoßfänger von Hand an der Produktionslinie"
                  fill
                  sizes="(max-width: 640px) 100vw, 33vw"
                  className="object-cover"
                  priority
                />
              </div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl shadow-md">
                <Image
                  src="/marketing/lack_4.jpg"
                  alt="Zwei Mitarbeiter prüfen und polieren lackierte Stoßfänger von Hand an Prüfstationen"
                  fill
                  sizes="(max-width: 640px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl shadow-md">
                <Image
                  src="/marketing/robots_3.jpg"
                  alt="Zwei humanoide Roboter prüfen und bearbeiten lackierte Stoßfänger an derselben Produktionslinie"
                  fill
                  sizes="(max-width: 640px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr] gap-6 items-start">
              <div>
                <ColumnHeading>{t(lang, "robot.deck.ist_stand_label")}</ColumnHeading>
                <p className="font-body text-sm font-semibold text-slate-900 mb-1">
                  {t(lang, "robot.deck.produktionsgroesse_label")}
                </p>
                <ul className="space-y-0.5">
                  {produktionsgroesse.map((item, i) => (
                    <li key={i} className="font-body text-sm text-slate-700">
                      {i === 0 ? <>- {item}</> : <span className="pl-3">{item}</span>}
                    </li>
                  ))}
                </ul>
              </div>

              <ArrowSeparator />

              <div>
                <ColumnHeading>{t(lang, "robot.deck.pruefaufwand_label")}</ColumnHeading>
                <ul className="space-y-0.5">
                  {pruefaufwand.map((item, i) => (
                    <li key={i} className="font-body text-sm text-slate-700">{item}</li>
                  ))}
                </ul>
              </div>

              <ArrowSeparator />

              <div>
                <ColumnHeading>{t(lang, "robot.deck.neue_loesung_label")}</ColumnHeading>
                <p className="font-body text-base font-bold" style={{ color: NAVY }}>
                  {t(lang, "robot.deck.neue_loesung")}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Slide 2 */}
        <section className="mb-16">
          <NavyBar>{t(lang, "robot.deck.slide2_title")}</NavyBar>

          <div className="mx-auto max-w-6xl px-6 pt-8">
            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr_1fr] gap-8">
              <div className="mx-auto md:mx-0">
                <Image
                  src="/marketing/robot-humanoid.jpg"
                  alt="Humanoider Roboter für die Oberflächenprüfung lackierter Bauteile"
                  width={200}
                  height={618}
                  className="h-auto w-40 sm:w-48 object-contain"
                />
              </div>

              <div>
                <ColumnHeading>{t(lang, "robot.deck.prozess_label")}</ColumnHeading>
                <ul className="space-y-1.5 mb-6">
                  {prozess.map((step, i) => (
                    <li key={i} className="font-body text-sm text-slate-700 flex gap-2">
                      <span style={{ color: NAVY }}>→</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>

                <ColumnHeading>{t(lang, "robot.deck.technologie_label")}</ColumnHeading>
                <DarkBox>
                  <ul className="space-y-2">
                    {technologie.map((item, i) => (
                      <li key={i} className="font-body text-sm leading-snug flex gap-2">
                        <span className="opacity-70" aria-hidden>•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </DarkBox>
              </div>

              <div>
                <ColumnHeading>{t(lang, "robot.deck.pilot_offline_label")}</ColumnHeading>
                <ul className="space-y-1.5 mb-6">
                  {pilotOffline.map((item, i) => (
                    <li key={i} className="font-body text-sm text-slate-700 flex gap-2">
                      <span style={{ color: NAVY }} aria-hidden>▪</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <ColumnHeading>{t(lang, "robot.deck.pilot_umfang_label")}</ColumnHeading>
                <DarkBox>
                  <ul className="space-y-2">
                    {pilotUmfang.map((item, i) => (
                      <li key={i} className="font-body text-sm leading-snug flex gap-2">
                        <span className="opacity-70" aria-hidden>•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </DarkBox>
              </div>
            </div>
          </div>
        </section>

        <CTAFooter lang={lang} sectionKey="robot.final_cta" accentColor={NAVY} href={BOOKING_URL} />
      </main>
      <MarketingFooter lang={lang} />
    </div>
  );
}
