import { icons } from "./icons";
import { renderOgImage, type OgCard } from "./render";

// Link-Vorschau (og:image) pro öffentlicher Route. Schlüssel = URL-Pfad.
// Neue öffentliche Seite? Eintrag hier ergänzen + im Routen-Ordner ein
// opengraph-image.tsx anlegen, das ogImageFor("<pfad>") aufruft.

const SALES = "#0095B3";
const RECRUITING = "#7257E8";
const CONSULTING = "#14B8A6";
const KNOWLEDGE = "#3B82F6";
const LEGAL = "#F59E0B";

const home: OgCard = {
  eyebrow: "KI-Beratung & KI-Agentur",
  title: "KI, die im Alltag wirklich arbeitet",
  subtitle: "Beratung, KI-Agenten und Automatisierung für Wien & Wiener Neustadt",
  icon: icons.Sparkles,
  accent: CONSULTING,
};
const homeEn: OgCard = {
  eyebrow: "AI Consulting & AI Agency",
  title: "AI that actually gets work done",
  subtitle: "Consulting, AI agents and automation for Vienna & Wiener Neustadt",
  icon: icons.Sparkles,
  accent: CONSULTING,
};

export const OG_PAGES: Record<string, OgCard> = {
  "/": home,
  "/home": home,
  "/en": homeEn,
  "/en/home": homeEn,

  "/netzwerk": {
    eyebrow: "Unser Netzwerk",
    title: "Die KI-Expert:innen hinter Neuronic",
    subtitle: "KI-Strategie, AI Act, KI-Agenten, Automatisierung & Machine Learning",
    icon: icons.Users,
    accent: CONSULTING,
  },
  "/en/netzwerk": {
    eyebrow: "Our network",
    title: "The AI experts behind Neuronic",
    subtitle: "AI strategy, AI Act, AI agents, automation & machine learning",
    icon: icons.Users,
    accent: CONSULTING,
  },

  "/sales": {
    eyebrow: "KI-Telefonassistent für den Vertrieb",
    title: "Jeder Lead in 30 Sekunden zurückgerufen",
    subtitle: "Die KI ruft an, qualifiziert und bucht den Termin",
    icon: icons.PhoneCall,
    accent: SALES,
  },
  "/en/sales": {
    eyebrow: "AI phone assistant for sales",
    title: "Every lead called back in 30 seconds",
    subtitle: "The AI calls, qualifies and books the meeting",
    icon: icons.PhoneCall,
    accent: SALES,
  },

  "/recruiting": {
    eyebrow: "KI im Recruiting",
    title: "KI screent Kandidaten in Minuten",
    subtitle: "Bewerbung, CV-Analyse und KI-Interview — automatisch",
    icon: icons.UserSearch,
    accent: RECRUITING,
  },
  "/en/recruiting": {
    eyebrow: "AI for recruiting",
    title: "AI screens candidates in minutes",
    subtitle: "Application, CV analysis and AI interview — automated",
    icon: icons.UserSearch,
    accent: RECRUITING,
  },

  "/pricing": {
    eyebrow: "Preise",
    title: "Setup + Monatsabo. Alle KI-Anrufe inklusive.",
    icon: icons.Tag,
    accent: SALES,
  },
  "/en/pricing": {
    eyebrow: "Pricing",
    title: "Setup fee + monthly plan. All AI calls included.",
    icon: icons.Tag,
    accent: SALES,
  },

  "/kmu": {
    eyebrow: "Softwarelösungen für KMUs",
    title: "KI übernimmt die Bürokratie",
    subtitle: "Weniger Papierkram, mehr Zeit fürs Kerngeschäft",
    icon: icons.Building2,
    accent: CONSULTING,
  },
  "/en/kmu": {
    eyebrow: "Software for SMBs",
    title: "AI takes over the paperwork",
    subtitle: "Less admin, more time for your core business",
    icon: icons.Building2,
    accent: CONSULTING,
  },

  "/pilot-30-tage": {
    eyebrow: "KI-Pilot in 30 Tagen",
    title: "Vom Anwendungsfall zum Business Case",
    icon: icons.Rocket,
    accent: CONSULTING,
  },
  "/en/pilot-30-tage": {
    eyebrow: "AI pilot in 30 days",
    title: "From use case to business case",
    icon: icons.Rocket,
    accent: CONSULTING,
  },

  "/wissen": {
    eyebrow: "KI-Wissensmanagement",
    title: "Profile & Dokumente sofort finden",
    subtitle: "Antworten mit Quellen — RAG + GraphRAG",
    icon: icons.BookOpenText,
    accent: KNOWLEDGE,
  },
  "/en/wissen": {
    eyebrow: "AI knowledge management",
    title: "Find profiles & documents instantly",
    subtitle: "Answers with sources — RAG + GraphRAG",
    icon: icons.BookOpenText,
    accent: KNOWLEDGE,
  },

  "/aria": {
    eyebrow: "ARIA",
    title: "Die neue Unternehmensintelligenz",
    subtitle: "Die richtige Information, aus der richtigen Quelle, zum richtigen Zeitpunkt",
    icon: icons.BrainCircuit,
    accent: KNOWLEDGE,
  },
  "/en/aria": {
    eyebrow: "ARIA",
    title: "The new enterprise intelligence",
    subtitle: "The right information, from the right source, at the right time",
    icon: icons.BrainCircuit,
    accent: KNOWLEDGE,
  },

  "/innovations-werkzeuge": {
    eyebrow: "Innovation",
    title: "5 Werkzeuge für systematisch innovatives Denken",
    icon: icons.Lightbulb,
    accent: LEGAL,
  },
  "/en/innovations-werkzeuge": {
    eyebrow: "Innovation",
    title: "5 tools for systematically innovative thinking",
    icon: icons.Lightbulb,
    accent: LEGAL,
  },

  "/ai-act": {
    eyebrow: "EU AI Act für KMU",
    title: "Pflichten, Fristen & Checkliste",
    subtitle: "Mit Unterstützung durch zertifizierte KI-Beauftragte",
    icon: icons.Scale,
    accent: LEGAL,
  },
  "/ki-agenten": {
    eyebrow: "KI-Agenten für Unternehmen",
    title: "KI-Agenten, die in CRM, E-Mail & ERP arbeiten",
    subtitle: "Sicher, DSGVO-konform, mit Mensch im Loop",
    icon: icons.Bot,
    accent: CONSULTING,
  },
  "/ki-schulung": {
    eyebrow: "KI-Schulung & Workshops",
    title: "Praxisnahe KI-Kompetenz fürs ganze Team",
    subtitle: "ChatGPT, Copilot & Automatisierung — vor Ort oder remote",
    icon: icons.GraduationCap,
    accent: CONSULTING,
  },
  "/robot": {
    eyebrow: "Humanoid Surface Quality Worker",
    title: "Oberflächenprüfung für die Automobil-Produktion",
    icon: icons.ScanSearch,
    accent: KNOWLEDGE,
  },
  "/video": {
    eyebrow: "Videoproduktion & Schnitt",
    title: "Firmenvideos, Kameraarbeit & Animationen",
    icon: icons.Clapperboard,
    accent: SALES,
  },

  "/blog": {
    eyebrow: "Blog",
    title: "KI für Recruiting, Vertrieb und KMUs",
    icon: icons.Newspaper,
    accent: CONSULTING,
  },
  "/en/blog": {
    eyebrow: "Blog",
    title: "AI for recruiting, sales and SMBs",
    icon: icons.Newspaper,
    accent: CONSULTING,
  },

  "/showcase": {
    eyebrow: "Showcase",
    title: "Live-Beispiele unserer KI-Funnels",
    subtitle: "Funnel öffnen, ausprobieren, Feedback geben",
    icon: icons.LayoutGrid,
    accent: SALES,
  },
  "/en/showcase": {
    eyebrow: "Showcase",
    title: "Live examples of our AI funnels",
    subtitle: "Open a funnel, try it, leave feedback",
    icon: icons.LayoutGrid,
    accent: SALES,
  },

  "/login": {
    eyebrow: "AI Funnel Expert",
    title: "Anmelden",
    subtitle: "Zugang zum Operator-Dashboard",
    icon: icons.LogIn,
    accent: SALES,
  },
  "/register": {
    eyebrow: "AI Funnel Expert",
    title: "Konto erstellen",
    subtitle: "AI-Funnels mit KI-Anruf für Sales und Recruiting",
    icon: icons.UserPlus,
    accent: SALES,
  },

  // N2 Videoproduktion — eigene Marke, eigenes Theme
  "/N2": {
    eyebrow: "Videoproduktion für Unternehmen",
    title: "Videos, die Vertrauen schaffen und Kunden gewinnen",
    subtitle: "Schnell, professionell, zum kalkulierbaren Fixpreis",
    icon: icons.Film,
    theme: "n2",
  },
  "/N2/imagefilm": {
    eyebrow: "Imagefilm",
    title: "Zeigt, wer ihr seid",
    subtitle: "Für Website, Social Media und Pitch",
    icon: icons.Clapperboard,
    theme: "n2",
  },
  "/N2/werbevideo": {
    eyebrow: "Werbevideo",
    title: "Kurz, schnell geschnitten, auf Wirkung getrimmt",
    subtitle: "Für Social Media und Ads",
    icon: icons.Megaphone,
    theme: "n2",
  },
  "/N2/eventvideo": {
    eyebrow: "Eventvideo",
    title: "Von der Bühne bis zum Aftermovie",
    subtitle: "Diskret vor Ort, schnell geliefert",
    icon: icons.PartyPopper,
    theme: "n2",
  },
  "/N2/ueber-uns": {
    eyebrow: "Über uns",
    title: "Agil, fair kalkuliert, drei klare Formate",
    icon: icons.Users,
    theme: "n2",
  },
  "/N2/impressum": {
    eyebrow: "Impressum",
    title: "N2 Videoproduktion",
    icon: icons.FileText,
    theme: "n2",
  },
  "/N2/datenschutz": {
    eyebrow: "Datenschutz",
    title: "Datenschutzerklärung",
    icon: icons.ShieldCheck,
    theme: "n2",
  },
};

export const OG_DEFAULT: OgCard = {
  eyebrow: "AI Funnel Expert",
  title: "AI-Funnels mit KI-Anruf für Sales und Recruiting",
  icon: icons.PhoneCall,
  accent: SALES,
};

export function ogAlt(path: string) {
  const c = OG_PAGES[path] ?? OG_DEFAULT;
  return c.eyebrow ? `${c.eyebrow}: ${c.title}` : c.title;
}

export function ogImageFor(path: string) {
  return renderOgImage(OG_PAGES[path] ?? OG_DEFAULT);
}
