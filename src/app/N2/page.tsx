import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Vectorscope } from "./_components/Vectorscope";
import n2 from "./n2.module.css";
import styles from "./page.module.css";
import { siteVideo } from "@/lib/site-media";

export const metadata: Metadata = {
  title: { absolute: "N2 — Videoproduktion für Unternehmen" },
  description:
    "N2 produziert verkaufsstarke Unternehmensvideos, die Vertrauen schaffen, Marken sichtbar machen und neue Kunden gewinnen – schnell, professionell und zum kalkulierbaren Fixpreis.",
  alternates: { canonical: "https://app.neuronic-automation.ai/N2" },
};

const channels = [
  {
    id: "imagefilm",
    label: "Imagefilm",
    desc: "Wer ihr seid, in Bildern, die bleiben. Marke, Haltung, Menschen.",
    href: "/N2/imagefilm",
  },
  {
    id: "werbevideo",
    label: "Werbevideo",
    desc: "Produkt oder Angebot, klar inszeniert — für Social, Web und Ads.",
    href: "/N2/werbevideo",
  },
  {
    id: "eventvideo",
    label: "Eventvideo",
    desc: "Von der Bühne bis zum Aftermovie. Euer Event bleibt in Bewegung.",
    href: "/N2/eventvideo",
  },
];

const readouts = [
  { k: "REAKTIONSZEIT", v: "< 24 H", sub: "Antwort auf jede Anfrage" },
  { k: "DURCHLAUFZEIT", v: "2–3 WO", sub: "Briefing bis Lieferung" },
  { k: "PREISMODELL", v: "FIX", sub: "Keine versteckten Positionen" },
];

const timeline = [
  { t: "T+00", title: "Briefing", desc: "Kurzes Gespräch: Ziel, Zielgruppe, Budget, Termin." },
  { t: "T+01", title: "Konzept", desc: "Treatment und Storyboard, abgestimmt in einer Runde." },
  { t: "T+02", title: "Dreh", desc: "Produktion vor Ort oder Material-Kombination aus Lizenz-Footage." },
  { t: "T+03", title: "Schnitt", desc: "Schnitt, Farbe, Sound. Ein Korrekturdurchlauf inklusive." },
  { t: "T+04", title: "Lieferung", desc: "Exportiert für die Kanäle, auf denen das Video laufen soll." },
];

const reel = [
  { src: siteVideo("n2/company.mp4"), poster: "/videos/n2/company-poster.jpg", label: "Unternehmensfilm" },
  { src: siteVideo("n2/skyscrapers.mp4"), poster: "/videos/n2/skyscrapers-poster.jpg", label: "Imagefilm" },
  { src: siteVideo("n2/crew.mp4"), poster: "/videos/n2/crew-poster.jpg", label: "Hinter den Kulissen" },
  { src: siteVideo("n2/freedom.mp4"), poster: "/videos/n2/freedom-poster.jpg", label: "Markenfilm" },
  { src: siteVideo("n2/sunrise.mp4"), poster: "/videos/n2/sunrise-poster.jpg", label: "Imagefilm" },
  { src: siteVideo("n2/vintage.mp4"), poster: "/videos/n2/vintage-poster.jpg", label: "Bildgestaltung" },
];

const clients = [
  { name: "BMW", src: "/images/n2/clients/bmw.png" },
  { name: "DHL Consulting", src: "/images/n2/clients/dhl-consulting.webp" },
  { name: "Siemens Advanta Consulting", src: "/images/n2/clients/siemens-advanta-consulting.webp" },
];

const faqs = [
  {
    q: "Woher kommt das Material in den Beispielvideos?",
    a: "Ein Teil stammt aus lizenziertem Envato-Footage, ein Teil aus eigenen Drehs. Bei jedem Projekt besprechen wir vorab, was original gedreht und was aus Lizenzmaterial kombiniert wird.",
  },
  {
    q: "Wie schnell bekommen wir ein Angebot?",
    a: "Innerhalb von 24 Stunden nach dem Erstgespräch. Für einfache Werbevideos reicht oft eine kurze Checkliste statt eines langen Briefingtermins.",
  },
  {
    q: "Was kostet ein Imagefilm oder Werbevideo?",
    a: "Kommt auf Umfang und Drehtage an. Wir nennen vor Produktionsstart einen fixen Preis — keine Nachverhandlung nach Lieferung.",
  },
  {
    q: "Könnt ihr auch kurzfristig ein Eventvideo übernehmen?",
    a: "Wenn der Termin feststeht, meist ja. Je früher die Anfrage, desto mehr Spielraum für Konzept statt reiner Dokumentation.",
  },
];

export default function N2HomePage() {
  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroScope}>
            <Vectorscope />
          </div>
          <div className={styles.heroCopy}>
            <h1>
              Videoproduktion. <span className={styles.accent}>Schnell im Bild.</span>
            </h1>
            <p className={styles.heroSub}>
              N2 produziert verkaufsstarke Unternehmensvideos, die Vertrauen schaffen, Marken
              sichtbar machen und neue Kunden gewinnen – schnell, professionell und zum
              kalkulierbaren Fixpreis.
            </p>
            <a className={styles.cta} href="#kontakt">
              Projekt anfragen
            </a>

            <nav className={styles.heroChannels} aria-label="Leistungen">
              {channels.map((c) => (
                <Link key={c.id} href={c.href} className={styles.channel}>
                  <span className={`${styles.channelLabel} ${n2.monoFigure}`}>{c.label}</span>
                  <span className={styles.channelDesc}>{c.desc}</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      <section className={styles.bank} aria-label="Kennzahlen">
        <div className={styles.bankInner}>
          {readouts.map((r) => (
            <div className={styles.bankItem} key={r.k}>
              <span className={`${styles.bankKey} ${n2.monoFigure}`}>{r.k}</span>
              <span className={`${styles.bankValue} ${n2.monoFigure}`}>{r.v}</span>
              <span className={styles.bankSub}>{r.sub}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.process}>
        <div className={styles.processInner}>
          <h2>
            Vom Briefing zur <span className={styles.accent}>fertigen Datei.</span>
          </h2>
          <ol className={styles.processList}>
            {timeline.map((step) => (
              <li className={styles.processStep} key={step.t}>
                <span className={`${styles.processT} ${n2.monoFigure}`}>{step.t}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={styles.reel}>
        <div className={styles.reelInner}>
          <h2>
            Ein Auszug aus <span className={styles.accent}>laufenden Bildern.</span>
          </h2>
          <p className={styles.reelNote}>
            Beispielmaterial, teils aus lizenziertem Envato-Footage kombiniert. Eigene
            Kundenprojekte folgen hier, sobald freigegeben.
          </p>
          <div className={styles.reelGrid}>
            {reel.map((clip) => (
              <div className={styles.reelTile} key={clip.src}>
                <video
                  className={styles.reelVideo}
                  src={clip.src}
                  poster={clip.poster}
                  controls
                  playsInline
                  muted
                  loop
                  preload="metadata"
                  aria-label={clip.label}
                >
                  Dein Browser unterstützt dieses Video-Format nicht.
                </video>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.clients}>
        <div className={styles.clientsInner}>
          <h2>
            Platz für <span className={styles.accent}>eure Marke.</span>
          </h2>
          <p className={styles.clientsNote}>
            Drei bestätigte Kunden. Zwei weitere Plätze folgen, sobald freigegeben — keine
            erfundenen Namen.
          </p>
          <div className={styles.clientsGrid}>
            {clients.map((c) => (
              <div className={styles.clientsLogo} key={c.name}>
                <Image src={c.src} alt={c.name} width={160} height={64} />
              </div>
            ))}
            {Array.from({ length: 2 }).map((_, i) => (
              <div className={styles.clientsSlot} aria-hidden="true" key={i} />
            ))}
          </div>
        </div>
      </section>

      <section className={styles.faq}>
        <div className={styles.faqInner}>
          <h2>
            Häufig <span className={styles.accent}>gefragt.</span>
          </h2>
          <div className={styles.faqList}>
            {faqs.map((item) => (
              <details className={styles.faqItem} key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.kontakt} id="kontakt">
        <div className={styles.kontaktInner}>
          <h2>
            Projekt im Kopf? <span className={styles.accent}>Reden wir.</span>
          </h2>
          <p className={styles.kontaktSub}>Kurze Nachricht reicht — Rückmeldung innerhalb von 24 Stunden.</p>
          <div className={styles.kontaktActions}>
            <a className={styles.cta} href="mailto:office@n2-video.at?subject=Projektanfrage">
              office@n2-video.at
            </a>
            <a className={`${styles.cta} ${styles.ctaGhost}`} href="tel:+4312345678">
              +43 1 234 5678
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
