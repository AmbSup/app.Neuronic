// Mediathek für Social-Media-Content: gemeinsame Konstanten und Typen für
// Browser und Server. Der Service-Role-Client liegt in content-media-server.ts.

export const CONTENT_BUCKET = "content-media";

export const MEDIA_KINDS = ["foto_ich", "foto", "grafik", "video", "logo"] as const;
export const MEDIA_SOURCES = ["eigen", "envato", "ki", "andere"] as const;
export const MEDIA_THEMES = ["case", "funnel", "netzwerk"] as const;

export type MediaKind = (typeof MEDIA_KINDS)[number];
export type MediaSource = (typeof MEDIA_SOURCES)[number];
export type MediaTheme = (typeof MEDIA_THEMES)[number];

export const KIND_LABEL: Record<MediaKind, string> = {
  foto_ich: "Foto von mir",
  foto: "Foto",
  grafik: "Grafik",
  video: "Video",
  logo: "Logo",
};
export const SOURCE_LABEL: Record<MediaSource, string> = {
  eigen: "Eigenes",
  envato: "Envato",
  ki: "KI-generiert",
  andere: "Andere",
};
export const THEME_LABEL: Record<MediaTheme, string> = {
  case: "Business Cases",
  funnel: "KI-Funnel",
  netzwerk: "KI-Netzwerk & Videos",
};

export const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);

/** Obergrenze pro Datei. Supabase begrenzt zusätzlich projektweit (Storage-Einstellungen). */
export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

export type MediaAsset = {
  id: string;
  created_at: string;
  storage_path: string;
  preview_path: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number | null;
  width: number | null;
  height: number | null;
  duration_s: number | null;
  kind: MediaKind;
  source: MediaSource;
  license_note: string | null;
  title: string | null;
  description: string | null;
  tags: string[];
  themes: MediaTheme[];
  ai_tagged: boolean;
  used_count: number;
  last_used_at: string | null;
};

/** Tags säubern: klein, ohne Sonderzeichen am Rand, eindeutig, max. 20 Stück. */
export function cleanTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out = new Set<string>();
  for (const t of input) {
    if (typeof t !== "string") continue;
    const v = t.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, " ").slice(0, 40);
    if (v) out.add(v);
    if (out.size >= 20) break;
  }
  return [...out];
}

export function cleanThemes(input: unknown): MediaTheme[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((t): t is MediaTheme => (MEDIA_THEMES as readonly string[]).includes(t as string)))];
}

/** Sicherer Dateiname für den Speicherpfad. */
export function safeFileName(name: string): string {
  const base = name.normalize("NFKD").replace(/[^\w.\-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+/, "");
  return (base || "datei").slice(-120);
}
