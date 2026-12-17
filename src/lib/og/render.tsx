import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { IconNode } from "./icons";

// Gemeinsamer Generator für Link-Vorschaubilder (og:image) aller öffentlichen
// Seiten. Jede Route hat ein eigenes opengraph-image.tsx, das hier nur Titel,
// Untertitel und ein passendes Icon übergibt. Layout ist bewusst zentriert:
// WhatsApp/iMessage schneiden bei kleinen Vorschauen ein Quadrat aus der
// Bildmitte — Icon + Titel bleiben so auch im Crop sichtbar.

export const OG_SIZE = { width: 1200, height: 630 };

export type OgTheme = "neuronic" | "n2";

export type OgCard = {
  /** Kleine Zeile über dem Titel, z.B. "KI-Beratung" */
  eyebrow?: string;
  title: string;
  subtitle?: string;
  icon: IconNode;
  /** Akzentfarbe für Icon-Kachel + Eyebrow */
  accent?: string;
  theme?: OgTheme;
};

const THEMES = {
  neuronic: {
    bg: "linear-gradient(135deg, #07161D 0%, #0B2733 55%, #0E3A47 100%)",
    accent: "#0095B3",
    fg: "#FFFFFF",
    muted: "#A9C3CB",
    brand: "Neuronic Automation",
    domain: "app.neuronic-automation.ai",
  },
  n2: {
    bg: "linear-gradient(135deg, #0A0D0B 0%, #10140F 60%, #141A13 100%)",
    accent: "#39FF6A",
    fg: "#E7ECE6",
    muted: "#7F9186",
    brand: "N2 Videoproduktion",
    domain: "app.neuronic-automation.ai/N2",
  },
} as const;

const cwd = process.cwd();
let assets: Promise<{ regular: Buffer; bold: Buffer; logo: string }> | null = null;
function loadAssets() {
  assets ??= Promise.all([
    readFile(join(cwd, "src/lib/og/fonts/inter-latin-500-normal.woff")),
    readFile(join(cwd, "src/lib/og/fonts/inter-latin-800-normal.woff")),
    readFile(join(cwd, "public/branding/neuronic-logo.png")),
  ]).then(([regular, bold, logo]) => ({
    regular,
    bold,
    logo: `data:image/png;base64,${logo.toString("base64")}`,
  }));
  return assets;
}

function Icon({ node, size, color }: { node: IconNode; size: number; color: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {node.map(([tag, attrs], i) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { key, ...rest } = attrs;
        const Tag = tag as "path";
        return <Tag key={i} {...(rest as Record<string, string>)} />;
      })}
    </svg>
  );
}

function clamp(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export async function renderOgImage(card: OgCard) {
  const t = THEMES[card.theme ?? "neuronic"];
  const accent = card.accent ?? t.accent;
  const { regular, bold, logo } = await loadAssets();
  const title = clamp(card.title, 90);
  const titleSize = title.length > 60 ? 50 : title.length > 38 ? 58 : 68;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "40px 72px",
          background: t.bg,
          color: t.fg,
          fontFamily: "Inter",
        }}
      >
        {/* Kopfzeile: Marke */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {card.theme !== "n2" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} width={40} height={40} style={{ borderRadius: 8 }} alt="" />
          )}
          <div style={{ fontSize: 26, fontWeight: 500, color: t.muted, letterSpacing: 1 }}>
            {t.brand}
          </div>
        </div>

        {/* Mitte: Icon + Titel */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 128,
              height: 128,
              borderRadius: 32,
              background: `${accent}26`,
              border: `3px solid ${accent}`,
              boxShadow: `0 0 60px ${accent}55`,
            }}
          >
            <Icon node={card.icon} size={72} color={accent} />
          </div>
          {card.eyebrow && (
            <div
              style={{
                fontSize: 24,
                fontWeight: 800,
                color: accent,
                textTransform: "uppercase",
                letterSpacing: 4,
              }}
            >
              {card.eyebrow}
            </div>
          )}
          <div
            style={{
              fontSize: titleSize,
              fontWeight: 800,
              lineHeight: 1.12,
              textAlign: "center",
              maxWidth: 1020,
              letterSpacing: -1,
            }}
          >
            {title}
          </div>
          {card.subtitle && (
            <div
              style={{
                fontSize: 27,
                fontWeight: 500,
                color: t.muted,
                textAlign: "center",
                maxWidth: 940,
                lineHeight: 1.3,
              }}
            >
              {clamp(card.subtitle, 80)}
            </div>
          )}
        </div>

        {/* Fußzeile: Domain */}
        <div style={{ fontSize: 22, fontWeight: 500, color: t.muted }}>{t.domain}</div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Inter", data: regular, weight: 500, style: "normal" },
        { name: "Inter", data: bold, weight: 800, style: "normal" },
      ],
    },
  );
}
