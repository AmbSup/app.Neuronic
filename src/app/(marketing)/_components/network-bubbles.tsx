import type { Lang } from "../_lib/dict";
import { EXPERTS, expertSlug } from "../_lib/experts";
import { AREA_STYLE, initials } from "./expert-shared";

// Band mit Bubbles unter der Headline von /netzwerk: jede Bubble ist eine
// Person aus EXPERTS (Initialen, Ring in der Farbe ihres ersten Themenbereichs)
// und springt zu ihrer Profilkarte (#expert-<slug>). Die letzte zeigt "+N".

const SHOWN = 9;
// Radien der Bubbles von links nach rechts, die letzte ist die "+N"-Bubble.
const RADII = [52, 36, 44, 32, 54, 40, 34, 48, 38, 42];
const BAND = 150; // Breite des Bandes (Strichstärke im viewBox-Maß)

// Mittellinie des Bandes als kubische Bézierkurve (viewBox 1000 × 300).
const P = [
  [80, 215],
  [380, 30],
  [690, 50],
  [920, 175],
] as const;

function pointAt(t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [
    a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0],
    a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1],
  ];
}

// Kurvenparameter t, an dem die Bogenlänge den Anteil f (0–1) erreicht:
// so liegen die Bubbles gleichmäßig auf dem Band, nicht gedrängt in der Mitte.
const SAMPLES = Array.from({ length: 201 }, (_, i) => pointAt(i / 200));
const CUM = SAMPLES.reduce<number[]>((acc, pt, i) => {
  const prev = i === 0 ? pt : SAMPLES[i - 1];
  acc.push((acc[i - 1] ?? 0) + Math.hypot(pt[0] - prev[0], pt[1] - prev[1]));
  return acc;
}, []);
function tAtFraction(f: number): number {
  const target = f * CUM[CUM.length - 1];
  const i = CUM.findIndex((d) => d >= target);
  return Math.max(0, i) / 200;
}

const BAND_PATH = `M${P[0].join(" ")} C${P[1].join(" ")} ${P[2].join(" ")} ${P[3].join(" ")}`;

export function NetworkBubbles({ lang }: { lang: Lang }) {
  const shown = EXPERTS.slice(0, SHOWN);
  const rest = EXPERTS.length - shown.length;
  const count = shown.length + 1;
  const label =
    lang === "en"
      ? `${EXPERTS.length} experts in the Neuronic network`
      : `${EXPERTS.length} Expert:innen im Neuronic-Netzwerk`;

  // Abstand zwischen zwei Bubbles = Summe ihrer Radien + Lücke, dann auf die
  // Bandlänge skaliert: große Bubbles bekommen mehr Platz, keine berührt die nächste.
  const radii = Array.from({ length: count }, (_, i) => RADII[i % RADII.length]);
  const steps = radii.slice(1).map((r, i) => radii[i] + r + 14);
  const total = steps.reduce((a, b) => a + b, 0);
  const positions = steps.reduce<number[]>((acc, s) => [...acc, acc[acc.length - 1] + s / total], [0]);

  const bubbles = radii.map((r, i) => {
    const t = tAtFraction(0.04 + 0.92 * positions[i]);
    const [x, y] = pointAt(t);
    // abwechselnd leicht über/unter die Mittellinie, ohne aus dem Band zu ragen
    const room = BAND / 2 - r - 6;
    const dy = (i % 2 === 0 ? -1 : 1) * Math.max(0, room) * 0.6;
    return { x, y: y + dy, r };
  });

  return (
    <div className="mx-auto mt-10 w-full max-w-4xl">
      <svg viewBox="0 -10 1000 320" role="img" aria-label={label} className="h-auto w-full overflow-visible">
        <defs>
          <linearGradient id="nb-band" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0B4A5C" />
            <stop offset="100%" stopColor="#0E5D73" />
          </linearGradient>
          <filter id="nb-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#062f3a" floodOpacity="0.35" />
          </filter>
        </defs>

        <path d={BAND_PATH} fill="none" stroke="url(#nb-band)" strokeWidth={BAND} strokeLinecap="round" />

        {bubbles.map(({ x, y, r }, i) => {
          const expert = shown[i];
          if (!expert) {
            return (
              <g key="rest" filter="url(#nb-shadow)">
                <circle cx={x} cy={y} r={r} fill="#ffffff" stroke="#0095B3" strokeWidth={4} />
                <text
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="font-headline"
                  fontSize={r * 0.5}
                  fontWeight={700}
                  fill="#0B4A5C"
                >
                  +{rest}
                </text>
              </g>
            );
          }
          const color = AREA_STYLE[expert.areas[0]].color;
          return (
            <a key={expert.name} href={`#expert-${expertSlug(expert.name)}`} className="group">
              <title>{expert.name}</title>
              <g filter="url(#nb-shadow)" className="origin-center transition-transform duration-200 [transform-box:fill-box] group-hover:scale-110">
                <circle cx={x} cy={y} r={r} fill="#ffffff" stroke={color} strokeWidth={4} />
                <text
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="font-headline"
                  fontSize={r * 0.55}
                  fontWeight={700}
                  fill={color}
                >
                  {initials(expert.name)}
                </text>
              </g>
            </a>
          );
        })}
      </svg>
    </div>
  );
}
