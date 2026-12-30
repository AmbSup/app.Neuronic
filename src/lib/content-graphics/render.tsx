import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Social-Grafiken im Neuronic-Stil (4:5, 1080 × 1350) für LinkedIn und Instagram.
// Oben ein Foto aus der Mediathek, unten auf dunklem Grund Frage bzw. Lehren und
// das weiße Neuronic-Logo. Wird von /api/content-graphics aufgerufen (UI oder n8n).

export const GRAPHIC_SIZE = { width: 1080, height: 1350 };

export const GRAPHIC_TEMPLATES = ["frage", "lehre", "blanko"] as const;
export type GraphicTemplate = (typeof GRAPHIC_TEMPLATES)[number];

export type GraphicInput = {
  template: GraphicTemplate;
  /** Foto als data:-URL (JPEG/PNG). */
  photo: string;
  /** Türkises Etikett links oben, z.B. "Business Case". */
  chip: string;
  /** Dunkles Etikett rechts oben, z.B. "Wie hättest du entschieden?". */
  topline?: string;
  /** Kurzer Einleitungssatz über der Überschrift. */
  kicker?: string;
  /** Große Überschrift; das letzte Wort wird türkis hervorgehoben. */
  headline: string;
  /** Frage: Optionen (A, B, C …). Lehre: nummerierte Erkenntnisse. 2–4 Einträge. Blanko: leer – die Fläche unter der Überschrift bleibt frei für eigenen Text (z.B. in der Instagram-App). */
  items: string[];
  /** Fußzeile links, z.B. "Deine Antwort in die Kommentare →". */
  cta?: string;
};

const C = {
  bg: "#061f26",
  accent: "#0095b3",
  accentLight: "#2cc6e3",
  kicker: "#d4f3f9",
};

const cwd = process.cwd();
let assets: Promise<{ exo700: Buffer; exo800: Buffer; plex500: Buffer; logo: string }> | null = null;
function loadAssets() {
  assets ??= Promise.all([
    readFile(join(cwd, "src/lib/og/fonts/exo2-latin-700-normal.woff")),
    readFile(join(cwd, "src/lib/og/fonts/exo2-latin-800-normal.woff")),
    readFile(join(cwd, "src/lib/og/fonts/plex-latin-500-normal.woff")),
    readFile(join(cwd, "src/lib/content-graphics/neuronic-n-white.png")),
  ]).then(([exo700, exo800, plex500, logo]) => ({
    exo700,
    exo800,
    plex500,
    logo: `data:image/png;base64,${logo.toString("base64")}`,
  }));
  return assets;
}

function splitAccent(headline: string): [string, string] {
  const i = headline.trimEnd().lastIndexOf(" ");
  return i < 0 ? ["", headline] : [headline.slice(0, i + 1), headline.slice(i + 1)];
}

/** Schriftgröße der Überschrift nach Länge, damit sie höchstens zwei Zeilen braucht. */
function headlineSize(text: string) {
  if (text.length <= 16) return 132;
  if (text.length <= 24) return 104;
  if (text.length <= 34) return 84;
  return 68;
}

export async function renderGraphic(input: GraphicInput): Promise<Buffer> {
  const { exo700, exo800, plex500, logo } = await loadAssets();
  const [head, accentWord] = splitAccent(input.headline);
  const size = headlineSize(input.headline);
  const blank = input.template === "blanko";
  const items = blank ? [] : input.items.slice(0, 5);
  const itemFont = items.length > 3 ? 27 : 31;

  const res = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: C.bg,
          color: "#fff",
          fontFamily: "Plex",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={input.photo}
          alt=""
          width={1080}
          height={980}
          style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 980, objectFit: "cover", objectPosition: "50% 8%" }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1080,
            height: 1350,
            display: "flex",
            backgroundImage: `linear-gradient(180deg, rgba(6,31,38,0) 0%, rgba(6,31,38,0) 24%, rgba(6,31,38,0.86) 44%, ${C.bg} 58%, ${C.bg} 100%)`,
          }}
        />

        {/* Kopfzeile */}
        <div style={{ position: "absolute", top: 56, left: 64, right: 64, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Exo", fontWeight: 700, fontSize: 22, letterSpacing: 3.5, textTransform: "uppercase", background: C.accent, padding: "12px 20px 11px", borderRadius: 6 }}>
            {input.chip}
          </div>
          {input.topline ? (
            <div style={{ display: "flex", fontFamily: "Exo", fontWeight: 700, fontSize: 22, letterSpacing: 3.5, textTransform: "uppercase", background: "rgba(6,31,38,0.82)", color: "rgba(255,255,255,0.88)", padding: "12px 18px 11px", borderRadius: 6 }}>
              {input.topline}
            </div>
          ) : null}
        </div>

        {/* Textblock: von unten verankert, wächst bei längeren Inhalten nach oben.
            Blanko: oben verankert, darunter bleibt die dunkle Fläche frei. */}
        <div style={{ position: "absolute", left: 64, right: 64, ...(blank ? { top: 600 } : { bottom: 132 }), display: "flex", flexDirection: "column" }}>
          {input.kicker ? (
            <div style={{ display: "flex", fontSize: 30, lineHeight: 1.3, color: C.kicker, maxWidth: 880, textShadow: "0 2px 12px rgba(0,0,0,0.5)" }}>
              {input.kicker}
            </div>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Exo", fontWeight: 800, fontSize: size, lineHeight: 0.98, letterSpacing: -2, margin: "18px 0 34px" }}>
            <span style={{ whiteSpace: "pre" }}>{head}</span>
            <span style={{ color: C.accentLight }}>{accentWord}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {items.map((text, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 22,
                  background: "rgba(255,255,255,0.07)",
                  border: "1.5px solid rgba(255,255,255,0.16)",
                  borderRadius: 14,
                  padding: "18px 22px",
                  fontSize: itemFont,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, width: 58, height: 58, borderRadius: 10, background: C.accent, fontFamily: "Exo", fontWeight: 800, fontSize: 32 }}>
                  {input.template === "frage" ? String.fromCharCode(65 + i) : String(i + 1)}
                </div>
                <div style={{ display: "flex", flex: 1, lineHeight: 1.25 }}>{text}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Fußzeile */}
        <div style={{ position: "absolute", left: 64, right: 64, bottom: 48, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.8)" }}>{input.cta ?? ""}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "Exo", fontWeight: 700, fontSize: 24, letterSpacing: 1 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt="" width={38} height={46} style={{ width: 38, height: 46 }} />
            Neuronic Automation
          </div>
        </div>
      </div>
    ),
    {
      ...GRAPHIC_SIZE,
      fonts: [
        { name: "Exo", data: exo700, weight: 700, style: "normal" },
        { name: "Exo", data: exo800, weight: 800, style: "normal" },
        { name: "Plex", data: plex500, weight: 500, style: "normal" },
      ],
    },
  );
  return Buffer.from(await res.arrayBuffer());
}
