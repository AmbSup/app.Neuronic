import type { Metadata } from "next";
import { ArrowRight, Check, X } from "lucide-react";
import { MarketingNav } from "../_components/marketing-nav";
import { MarketingFooter } from "../_components/marketing-footer";
import { PageViewBeacon } from "../_components/page-view-beacon";
import { BRAND_COLOR } from "../_lib/brand";
import { BOOKING_URL } from "../_lib/booking";

// Erklärseite (nur DE): Warum die Reaktionszeit auf Leads zählt.
// Verlinkt aus der Menüleiste, die auch über jedem Funnel steht.

const TITLE = "Lead Response Time: Warum jede Minute zählt";
const DESC =
  "Wie schnell reagieren Sie auf neue Anfragen? Was Studien von InsideSales/MIT und Harvard Business Review zur Reaktionszeit zeigen und wie ein KI-Voice-Agent Leads in Sekunden anruft.";
const URL = "https://app.neuronic-automation.ai/lead-response-time";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | Neuronic` },
  description: DESC,
  alternates: { canonical: URL },
  openGraph: { type: "article", locale: "de_AT", url: URL, title: TITLE, description: DESC },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
};

const INK = "#101820";

function Eyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <p className="mb-3 font-label text-[13px] font-bold uppercase tracking-[0.18em]" style={{ color: dark ? "#5FD4EA" : BRAND_COLOR }}>
      {children}
    </p>
  );
}

function H2({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <h2 className={`mb-5 font-headline text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-balance ${dark ? "text-white" : "text-[#101820]"}`}>
      {children}
    </h2>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="font-headline text-4xl font-semibold tracking-[-0.03em]" style={{ color: BRAND_COLOR }}>{value}</p>
      <p className="mt-2 font-body text-[15px] leading-snug text-slate-600">{label}</p>
    </div>
  );
}

function Source({ href, children }: { href?: string; children: React.ReactNode }) {
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline decoration-slate-300 underline-offset-4 hover:decoration-current">
      {children}
    </a>
  ) : (
    <span>{children}</span>
  );
}

const CAUSES = [
  "Anfragen außerhalb der Geschäftszeiten",
  "Überlastete Vertriebsmitarbeiter",
  "Fehlende automatische Lead-Zuweisung",
  "Manuelle Rückrufprozesse",
  "Unzureichende Qualifizierung",
  "Fehlende systematische Nachverfolgung",
];

const STEPS = [
  ["Lead-Eingang", "Ein Interessent hinterlässt seine Kontaktdaten über eine Website, Landingpage oder Werbekampagne."],
  ["Sofortige Reaktion", "Das System erkennt den neuen Lead und startet automatisch den definierten Kontaktprozess."],
  ["KI-gestützter Telefonanruf", "Ein KI-Voice-Agent kontaktiert den Interessenten, führt ein natürliches Gespräch und ermittelt dessen Bedarf."],
  ["Qualifizierung", "Interesse, Bedarf, Budget, Zeitrahmen und Kaufabsicht werden strukturiert erfasst."],
  ["Terminvereinbarung", "Qualifizierte Interessenten vereinbaren direkt einen Gesprächstermin mit dem zuständigen Vertriebsmitarbeiter."],
  ["Dokumentation und Übergabe", "Gesprächsergebnisse, Kontaktdaten und Qualifizierung werden automatisch dokumentiert und an den Vertrieb übergeben."],
];

const COMPARE = [
  ["Manuelle Bearbeitung", "Automatisierter Prozessstart"],
  ["Rückruf nach Verfügbarkeit", "Unmittelbare Kontaktaufnahme"],
  ["Manuelle Erstqualifizierung", "Strukturierte KI-Qualifizierung"],
  ["Manuelle Terminabstimmung", "Automatisierte Terminvereinbarung"],
  ["Manuelle Dokumentation", "Automatische Gesprächszusammenfassung"],
];

const METRICS = [
  ["First Response Time", "Zeit bis zur ersten Reaktion"],
  ["Contact Rate", "Anteil erreichter Interessenten"],
  ["Qualification Rate", "Anteil qualifizierter Leads"],
  ["Appointment Rate", "Anteil vereinbarter Termine"],
  ["Show-up Rate", "Anteil wahrgenommener Termine"],
  ["Lead-to-Customer Conversion", "Anteil gewonnener Kunden"],
];

const SOURCES: { label: string; href?: string }[] = [
  { label: "InsideSales / MIT – Lead Response Management Study (2007)" },
  { label: "Harvard Business Review – The Short Life of Online Sales Leads (2011)", href: "https://hbr.org/2011/03/the-short-life-of-online-sales-leads" },
  { label: "InsideSales – Annual Lead Response Report (2014)", href: "https://www.insidesales.com/lead-response-management-study/" },
  { label: "InsideSales – Response Audit (2016)", href: "https://www.insidesales.com/" },
  { label: "TOPO – Sales Development Benchmark Research (Archiv)", href: "https://web.archive.org/web/20210307031613/https://topohq.com/" },
  { label: "Mai & Liao – Research on B2B Sales Performance (2021)", href: "https://doi.org/10.1108/JBIM-05-2021-0269" },
];

export default function LeadResponseTimePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <MarketingNav lang="de" />
      <PageViewBeacon slug="lead-response-time" />
      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full opacity-25 blur-3xl"
            style={{ background: `radial-gradient(circle, ${BRAND_COLOR}, transparent 70%)` }}
          />
          <div className="relative mx-auto max-w-4xl px-6 pb-14 pt-16 text-center sm:pt-20">
            <p
              className="mb-5 inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-label text-xs font-bold uppercase tracking-[0.16em] text-white"
              style={{ backgroundColor: "#006B80" }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#5FD4EA]" aria-hidden />
              Lead Response Time
            </p>
            <h1 className="mb-6 font-headline text-[clamp(2.4rem,5vw,4.25rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-balance" style={{ color: INK }}>
              Warum jede{" "}
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(90deg, ${BRAND_COLOR}, #5B21B6)` }}>
                Minute zählt
              </span>
            </h1>
            <p className="mx-auto mb-8 max-w-2xl font-body text-lg leading-relaxed text-slate-600">
              Ein Interessent füllt ein Formular aus, fordert ein Angebot an oder interessiert sich für Ihre Dienstleistung.
              Wartet er Stunden auf einen Rückruf, kann sein Interesse längst abgekühlt sein – oder ein Wettbewerber hat ihn schon angerufen.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a
                href={BOOKING_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(0,149,179,0.8)] transition hover:-translate-y-0.5 hover:bg-primary-dim"
              >
                Potenzialanalyse anfragen
              </a>
              <a
                href="#studien"
                className="inline-flex min-h-12 items-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:border-slate-500 hover:text-slate-950"
              >
                Was die Studien zeigen
              </a>
            </div>
          </div>
        </section>

        {/* Kernfrage */}
        <section className="mx-auto max-w-3xl px-6 pb-16">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-8">
            <p className="font-body text-lg leading-relaxed text-slate-700">
              Studien zeigen einen deutlichen Zusammenhang zwischen der Geschwindigkeit der Kontaktaufnahme und der Wahrscheinlichkeit,
              einen Interessenten zu erreichen und zu qualifizieren.
            </p>
            <p className="mt-4 font-headline text-xl font-semibold leading-snug" style={{ color: INK }}>
              Die entscheidende Frage ist nicht nur, wie viele Leads Sie generieren – sondern wie schnell Sie daraus echte Verkaufsgespräche machen.
            </p>
          </div>
        </section>

        {/* Studien */}
        <section id="studien" className="scroll-mt-24 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-5xl px-6">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <Eyebrow>Die Wissenschaft dahinter</Eyebrow>
              <H2>Fünf Minuten können einen erheblichen Unterschied machen</H2>
            </div>

            <div className="grid gap-12">
              <article className="grid gap-6 lg:grid-cols-[1fr_1.5fr] lg:items-center">
                <div>
                <h3 className="mb-2 font-headline text-xl font-semibold" style={{ color: INK }}>InsideSales / MIT (2007)</h3>
                <p className="font-body leading-relaxed text-slate-600">
                  Analyse von mehr als 15.000 Web-Leads und über 100.000 Kontaktversuchen: Reaktion innerhalb von fünf Minuten im Vergleich zu einer Reaktion nach 30 Minuten.
                </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Stat value="bis 100×" label="höhere Wahrscheinlichkeit, den Lead zu erreichen" />
                  <Stat value="21×" label="höhere Wahrscheinlichkeit, den Lead zu qualifizieren" />
                </div>
              </article>
              <article className="grid gap-6 lg:grid-cols-[1fr_1.5fr] lg:items-center">
                <div>
                <h3 className="mb-2 font-headline text-xl font-semibold" style={{ color: INK }}>Harvard Business Review (2011)</h3>
                <p className="font-body leading-relaxed text-slate-600">
                  „The Short Life of Online Sales Leads“ von Oldroyd, McElheran und Elkington: Befragung von Unternehmen und Analyse von 1,25 Millionen Leads aus 42 Unternehmen.
                </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Stat value="7×" label="höhere Qualifizierungschance bei Reaktion binnen einer Stunde" />
                  <Stat value="42 h" label="durchschnittliche Reaktionszeit der antwortenden Unternehmen" />
                  <Stat value="23 %" label="der Unternehmen reagierten gar nicht" />
                </div>
              </article>
            </div>

            <p className="mx-auto mt-12 max-w-2xl text-center font-headline text-xl font-semibold leading-snug" style={{ color: INK }}>
              Ein generierter Lead ist noch kein Kunde. Erst eine zeitnahe, qualifizierte Kontaktaufnahme macht daraus eine echte Verkaufschance.
            </p>
          </div>
        </section>

        {/* Ursachen */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto grid max-w-5xl gap-10 px-6 lg:grid-cols-[1fr_1.1fr] lg:items-start">
            <div>
              <Eyebrow>Was bedeutet das für Sie?</Eyebrow>
              <H2>Budget für Leads – und dann warten sie</H2>
              <p className="font-body text-lg leading-relaxed text-slate-600">
                Viele Unternehmen investieren erheblich in Google Ads, Social Media und Kampagnen. Zwischen dem Eingang einer Anfrage und dem ersten persönlichen Kontakt
                entstehen aber oft unnötige Wartezeiten. Das Ergebnis: Wertvolle Interessenten werden zu spät oder gar nicht kontaktiert.
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {CAUSES.map((c) => (
                <li key={c} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 font-body text-[15px] text-slate-700">
                  <X className="mt-0.5 h-4 w-4 flex-shrink-0 text-rose-500" aria-hidden />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Lösung */}
        <section className="py-16 sm:py-20" style={{ backgroundColor: "#0B3440" }}>
          <div className="mx-auto max-w-5xl px-6">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <Eyebrow dark>Die Lösung</Eyebrow>
              <H2 dark>KI-gestütztes Lead Response Management</H2>
              <p className="font-body text-lg leading-relaxed text-slate-300">
                Unser KI-System reagiert unmittelbar auf neue Anfragen und übernimmt die erste Kontaktaufnahme.
              </p>
            </div>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {STEPS.map(([title, body], i) => (
                <li key={title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <span className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-full font-headline text-sm font-semibold text-[#0B3440]" style={{ backgroundColor: "#5FD4EA" }}>
                    {i + 1}
                  </span>
                  <h3 className="mb-2 font-headline text-lg font-semibold text-white">{title}</h3>
                  <p className="font-body text-[15px] leading-relaxed text-slate-300">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Vergleich */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-6">
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <Eyebrow>Vom Lead zum Verkaufsgespräch</Eyebrow>
              <H2>Klassisch gegen KI-gestützt</H2>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left font-body text-[15px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th scope="col" className="px-5 py-3 font-semibold text-slate-500">Klassischer Vertriebsprozess</th>
                    <th scope="col" className="px-5 py-3 font-semibold" style={{ color: BRAND_COLOR }}>KI-gestützter Prozess</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map(([a, b]) => (
                    <tr key={a} className="border-b border-slate-100 last:border-0">
                      <td className="px-5 py-3.5 text-slate-500">{a}</td>
                      <td className="px-5 py-3.5 font-medium text-slate-800">
                        <span className="inline-flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: BRAND_COLOR }} aria-hidden />
                          {b}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Messen */}
        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-5xl px-6">
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <Eyebrow>Messen, was zählt</Eyebrow>
              <H2>Tempo allein ist kein Erfolg</H2>
              <p className="font-body text-lg leading-relaxed text-slate-600">
                Entscheidend ist, ob aus mehr Kontakten auch mehr qualifizierte Gespräche und Kunden werden. Deshalb messen wir die ganze Wirkungskette.
              </p>
            </div>
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {METRICS.map(([name, desc], i) => (
                <li key={name} className="flex items-baseline gap-4 rounded-xl border border-slate-200 p-5">
                  <span className="font-headline text-sm font-semibold text-slate-400">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="font-headline text-base font-semibold" style={{ color: INK }}>{name}</p>
                    <p className="font-body text-[15px] text-slate-600">{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* CTA */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-6 text-center">
            <H2>Wie viel Umsatz verlieren Sie durch verspätete Reaktionen?</H2>
            <p className="mx-auto mb-8 max-w-2xl font-body text-lg leading-relaxed text-slate-600">
              Schon eine bessere Kontakt- und Qualifizierungsquote kann bei gleichem Marketingbudget einen erheblichen Unterschied machen.
              Wir analysieren Ihren bestehenden Lead-Prozess und berechnen das zusätzliche Potenzial.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a
                href={BOOKING_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary-dim"
              >
                Jetzt Potenzialanalyse anfragen <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              <a
                href="/demo-sales"
                className="inline-flex min-h-12 items-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:border-slate-500 hover:text-slate-950"
              >
                Selbst erleben: KI-Rückruf in 30 Sekunden
              </a>
            </div>
          </div>
        </section>

        {/* Quellen */}
        <section className="border-t border-slate-200 py-14">
          <div className="mx-auto max-w-3xl px-6">
            <h2 className="mb-4 font-headline text-lg font-semibold" style={{ color: INK }}>Quellen und weiterführende Studien</h2>
            <ol className="list-decimal space-y-2 pl-5 font-body text-[15px] text-slate-600">
              {SOURCES.map((s) => (
                <li key={s.label}>
                  <Source href={s.href}>{s.label}</Source>
                </li>
              ))}
            </ol>
            <p className="mt-6 font-body text-sm leading-relaxed text-slate-500">
              Hinweis zur Interpretation: Die genannten Multiplikatoren beziehen sich auf unterschiedliche Messgrößen wie Kontakt- und
              Qualifizierungswahrscheinlichkeit. Sie sind keine garantierten Steigerungen der Abschlussquote. Ergebnisse hängen unter anderem
              von Branche, Lead-Qualität, Kontaktkanal und Zielgruppe ab.
            </p>
          </div>
        </section>
      </main>
      <MarketingFooter lang="de" />
    </div>
  );
}
