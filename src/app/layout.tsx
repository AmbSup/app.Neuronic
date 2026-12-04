import type { Metadata } from "next";
import Script from "next/script";
// Schriften lokal (Fontsource) statt next/font/google — siehe fonts.css.
import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource-variable/syne/wght.css";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/playfair-display/wght.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import "@fontsource-variable/montserrat/wght.css";
import "@fontsource/bebas-neue/latin-400.css";
import "./fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://app.neuronic-automation.ai"),
  title: {
    default: "AI Funnel Expert",
    template: "%s · AI Funnel Expert",
  },
  description: "AI-Funnels mit KI-Anruf für Sales und Recruiting — von Neuronic Automation",
  applicationName: "AI Funnel Expert",
  authors: [{ name: "Neuronic Automation", url: "https://neuronic-automation.ai" }],
  openGraph: {
    type: "website",
    siteName: "AI Funnel Expert",
    title: "AI Funnel Expert",
    description: "AI-Funnels mit KI-Anruf für Sales und Recruiting — von Neuronic Automation",
    url: "https://app.neuronic-automation.ai",
    images: [
      {
        url: "/branding/neuronic-logo.png",
        width: 1200,
        height: 1200,
        alt: "Neuronic Automation",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "AI Funnel Expert",
    description: "AI-Funnels mit KI-Anruf für Sales und Recruiting",
    images: ["/branding/neuronic-logo.png"],
  },
  verification: {
    google: "nPmJY89i-d0ijIJ5KpRMThPdA9e3zuxdhGRYapxOL-M",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de">
      <head>
        {/* Cookiebot MUSS das allererste Script im <head> sein (Anbieter-
            Vorgabe + offizielles Next.js-Beispiel für Consent-Tools) und läuft
            mit strategy="beforeInteractive", damit es vor allen anderen
            Third-Party-Scripts aktiv ist. GA4 + Leadsy weiter unten sind per
            data-cookieconsent an die Cookiebot-Kategorien gekoppelt (type=
            "text/plain" macht sie inert, bis Cookiebot sie nach Einwilligung
            selbst auf "text/javascript" umschreibt). */}
        <Script
          id="Cookiebot"
          src="https://consent.cookiebot.com/uc.js"
          data-cbid="746dfbc6-3f6a-4b92-a5cf-e32668d8f015"
          strategy="beforeInteractive"
        />
        {/* Root-Layout ist statisch (kein headers()-Zugriff, sonst verliert
            die ganze App SSG). /en/* korrigiert lang synchron vor First
            Paint — hreflang-Tags (siehe page-Metadata) sind ohnehin das
            Signal, das Google fürs Sprach-Targeting nutzt, nicht html[lang]. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `if(location.pathname==="/en"||location.pathname.indexOf("/en/")===0){document.documentElement.lang="en";}`,
          }}
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {/* Leadsy / Instantly Website-Visitor-Tag. Trackt Besucher-Sessions
            und identifiziert Company-Level-Leads (US-Traffic-only laut Anbieter,
            EU-Sessions werden aggregiert aber nicht identifiziert). Async +
            afterInteractive damit's die First-Contentful-Paint nicht bremst.
            type="text/plain" + data-cookieconsent="marketing" macht das Tag
            für Cookiebot blockierbar — läuft erst nach Consent-Freigabe für
            die Marketing-Kategorie. */}
        <Script
          id="vtag-ai-js"
          type="text/plain"
          data-cookieconsent="marketing"
          src="https://r2.leadsy.ai/tag.js"
          strategy="afterInteractive"
          data-pid="1viSQxvKRdJXwowVK"
          data-version="062024"
        />
        {children}
      </body>
    </html>
  );
}
