import type { Lang } from "../_lib/dict";
import { EXPERTS, expertSlug } from "../_lib/experts";
import { AREA_STYLE, initials } from "./expert-shared";

// Band mit Bubbles unter der Headline von /netzwerk: jede Bubble ist eine
// Person aus EXPERTS (Initialen, Ring in der Farbe ihres ersten Themenbereichs)
// und springt zu ihrer Profilkarte (#expert-<slug>). Die letzte zeigt "+N".

// Zwei Varianten: ab sm viele kleinere Bubbles, auf Handys wenige große, damit
// die Initialen lesbar bleiben. radii: von links nach rechts, die letzte ist
// die "+N"-Bubble. band: Breite des Bandes (Strichstärke im viewBox-Maß).
const VARIANTS = {
  desktop: {
    shown: 9,
    radii: [52, 36, 44, 32, 54, 40, 34, 48, 38, 42],
    band: 150,
    className: "hidden sm:block",
  },
  mobile: {
    shown: 4,
    radii: [74, 62, 78, 64, 68],
    band: 176,
    className: "sm:hidden",
  },
} as const;

// Mittellinie des Bandes als kubische Bézierkurve (viewBox 1000 × 300).
const P = [
  [80, 215],
  [380, 30],
  [690, 50],
  [920, 175],
] as const;

function pointAt(t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u,
    b = 3 * u * u * t,
    c = 3 * u * t * t,
    d = t * t * t;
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
  const label =
    lang === "en"
      ? `${EXPERTS.length} experts in the Neuronic network`
      : `${EXPERTS.length} Expert:innen im Neuronic-Netzwerk`;
  return (
    <div className="mx-auto mt-10 w-full max-w-4xl">
      <BubbleBand id="nb-d" label={label} {...VARIANTS.desktop} />
      <BubbleBand id="nb-m" label={label} {...VARIANTS.mobile} />
    </div>
  );
}

function BubbleBand({
  id,
  label,
  shown: shownCount,
  radii,
  band,
  className,
}: {
  id: string;
  label: string;
  shown: number;
  radii: readonly number[];
  band: number;
  className: string;
}) {
  const shown = EXPERTS.slice(0, shownCount);
  const rest = EXPERTS.length - shown.length;
  const count = shown.length + 1;

  // Abstand zwischen zwei Bubbles = Summe ihrer Radien + Lücke, dann auf die
  // Bandlänge skaliert: große Bubbles bekommen mehr Platz, keine berührt die nächste.
  const rs = Array.from({ length: count }, (_, i) => radii[i % radii.length]);
  const steps = rs.slice(1).map((r, i) => rs[i] + r + 14);
  const total = steps.reduce((a, b) => a + b, 0);
  const positions = steps.reduce<number[]>(
    (acc, st) => [...acc, acc[acc.length - 1] + st / total],
    [0],
  );

  const bubbles = rs.map((r, i) => {
    const t = tAtFraction(0.04 + 0.92 * positions[i]);
    const [x, y] = pointAt(t);
    // abwechselnd leicht über/unter die Mittellinie, ohne aus dem Band zu ragen
    const room = band / 2 - r - 6;
    const dy = (i % 2 === 0 ? -1 : 1) * Math.max(0, room) * 0.6;
    return { x, y: y + dy, r };
  });

  return (
    <svg
      viewBox="0 -20 1000 340"
      role="img"
      aria-label={label}
      className={`h-auto w-full overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={`${id}-band`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0B4A5C" />
          <stop offset="100%" stopColor="#0E5D73" />
        </linearGradient>
        <filter
          id={`${id}-shadow`}
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feDropShadow
            dx="0"
            dy="3"
            stdDeviation="4"
            floodColor="#062f3a"
            floodOpacity="0.35"
          />
        </filter>
      </defs>

      <path
        d={BAND_PATH}
        fill="none"
        stroke={`url(#${id}-band)`}
        strokeWidth={band}
        strokeLinecap="round"
      />

      {bubbles.map(({ x, y, r }, i) => {
        const expert = shown[i];
        if (!expert) {
          return (
            <g key="rest" filter={`url(#${id}-shadow)`}>
              <circle
                cx={x}
                cy={y}
                r={r}
                fill="#ffffff"
                stroke="#0095B3"
                strokeWidth={4}
              />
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
          <a
            key={expert.name}
            href={`#expert-${expertSlug(expert.name)}`}
            className="group"
          >
            <title>{expert.name}</title>
            <g
              filter={`url(#${id}-shadow)`}
              className="origin-center transition-transform duration-200 [transform-box:fill-box] group-hover:scale-110"
            >
              <circle
                cx={x}
                cy={y}
                r={r}
                fill="#ffffff"
                stroke={color}
                strokeWidth={4}
              />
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
  );
}
