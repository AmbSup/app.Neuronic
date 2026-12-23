import { NextRequest, NextResponse } from "next/server";
import { requireReader, requireWriter } from "@/lib/auth/guards";
import { getLLM } from "@/services/llm/client";
import {
  CONTENT_BUCKET,
  MEDIA_KINDS,
  MEDIA_SOURCES,
  cleanTags,
  cleanThemes,
  type MediaAsset,
  type MediaKind,
  type MediaSource,
} from "@/lib/content-media";
import { contentAdmin } from "@/lib/content-media-server";

export const maxDuration = 60;

const SIGNED_TTL = 60 * 60; // 1 Stunde

/** Liste der Medien mit signierten Vorschau-URLs. Filter: ?kind=&theme=&q= */
export async function GET(req: NextRequest) {
  const auth = await requireReader();
  if (!auth.ok) return auth.response;

  const sp = req.nextUrl.searchParams;
  const supabase = contentAdmin();
  let query = supabase.from("media_assets").select("*").order("created_at", { ascending: false }).limit(500);

  const kind = sp.get("kind");
  if (kind && (MEDIA_KINDS as readonly string[]).includes(kind)) query = query.eq("kind", kind);
  const theme = sp.get("theme");
  if (theme) query = query.contains("themes", [theme]);
  const q = sp.get("q")?.trim().toLowerCase();
  if (q) {
    // Nur Buchstaben, Ziffern, Leerzeichen und Bindestrich: verhindert Filter-Injection in or().
    const safe = q.replace(/[^\p{L}\p{N} \-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    if (safe) {
      const parts = [`title.ilike.%${safe}%`, `description.ilike.%${safe}%`, `file_name.ilike.%${safe}%`];
      if (/^[\p{L}\p{N}\-]+$/u.test(safe)) parts.push(`tags.cs.{${safe}}`);
      query = query.or(parts.join(","));
    }
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = (data ?? []) as MediaAsset[];

  const previewPaths = rows.map((r) => r.preview_path ?? (r.mime_type.startsWith("image/") ? r.storage_path : null)).filter((p): p is string => !!p);
  const urls = new Map<string, string>();
  if (previewPaths.length) {
    const signed = await supabase.storage.from(CONTENT_BUCKET).createSignedUrls(previewPaths, SIGNED_TTL);
    for (const s of signed.data ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }

  return NextResponse.json({
    assets: rows.map((r) => {
      const p = r.preview_path ?? (r.mime_type.startsWith("image/") ? r.storage_path : null);
      return { ...r, preview_url: p ? urls.get(p) ?? null : null };
    }),
  });
}

/** Nach dem Upload: Datensatz anlegen und Bilder automatisch beschreiben lassen. */
export async function POST(req: NextRequest) {
  const auth = await requireWriter();
  if (!auth.ok) return auth.response;

  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });

  const path = typeof b.path === "string" ? b.path : "";
  const previewPath = typeof b.previewPath === "string" ? b.previewPath : null;
  if (!/^\d{4}-\d{2}\/[0-9a-f-]{36}-[\w.\-]+$/.test(path)) return NextResponse.json({ error: "Ungültiger Pfad" }, { status: 400 });
  if (previewPath && !/^previews\/[0-9a-f-]{36}\.jpg$/.test(previewPath)) return NextResponse.json({ error: "Ungültige Vorschau" }, { status: 400 });

  const kind = (MEDIA_KINDS as readonly string[]).includes(b.kind as string) ? (b.kind as MediaKind) : null;
  const source = (MEDIA_SOURCES as readonly string[]).includes(b.source as string) ? (b.source as MediaSource) : "eigen";
  if (!kind) return NextResponse.json({ error: "Art fehlt" }, { status: 400 });
  const licenseNote = typeof b.licenseNote === "string" ? b.licenseNote.trim().slice(0, 500) || null : null;
  if (source === "envato" && !licenseNote) {
    return NextResponse.json({ error: "Bei Envato bitte das Projekt angeben, für das die Datei lizenziert wurde" }, { status: 400 });
  }

  const supabase = contentAdmin();
  const storage = supabase.storage.from(CONTENT_BUCKET);

  // Datei muss wirklich hochgeladen sein; Typ und Größe nehmen wir aus dem Storage, nicht vom Browser.
  const slash = path.lastIndexOf("/");
  const listed = await storage.list(path.slice(0, slash), { search: path.slice(slash + 1), limit: 1 });
  const obj = listed.data?.find((o) => o.name === path.slice(slash + 1));
  if (!obj) return NextResponse.json({ error: "Datei nicht im Speicher gefunden" }, { status: 400 });
  const meta = (obj.metadata ?? {}) as { mimetype?: string; size?: number };
  const mimeType = meta.mimetype ?? (typeof b.mimeType === "string" ? b.mimeType : "application/octet-stream");

  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
  const row = {
    storage_path: path,
    preview_path: previewPath,
    file_name: (typeof b.fileName === "string" ? b.fileName : path.slice(slash + 1)).slice(0, 300),
    mime_type: mimeType,
    size_bytes: meta.size ?? num(b.size),
    width: num(b.width) ? Math.round(b.width as number) : null,
    height: num(b.height) ? Math.round(b.height as number) : null,
    duration_s: num(b.duration) ? Math.round((b.duration as number) * 100) / 100 : null,
    kind,
    source,
    license_note: licenseNote,
    title: typeof b.title === "string" ? b.title.trim().slice(0, 200) || null : null,
    tags: cleanTags(b.tags),
    themes: cleanThemes(b.themes),
    uploaded_by: auth.userId,
  };

  const { data: inserted, error } = await supabase.from("media_assets").insert(row).select("*").single();
  if (error) {
    await storage.remove([path, ...(previewPath ? [previewPath] : [])]).catch(() => {});
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // KI-Beschreibung aus der kleinen Vorschau (spart Tokens, funktioniert auch für Videos).
  let asset = inserted as MediaAsset;
  const tagSource = previewPath ?? (mimeType.startsWith("image/") && (meta.size ?? 0) < 4_000_000 ? path : null);
  if (tagSource) {
    try {
      const ai = await describe(storage, tagSource, kind, row.title);
      if (ai) {
        const { data: updated } = await supabase
          .from("media_assets")
          .update({
            title: row.title ?? ai.title,
            description: ai.description,
            tags: cleanTags([...row.tags, ...ai.tags]),
            themes: row.themes.length ? row.themes : ai.themes,
            ai_tagged: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", asset.id)
          .select("*")
          .single();
        if (updated) asset = updated as MediaAsset;
      }
    } catch (e) {
      console.error("[content-media] KI-Beschreibung fehlgeschlagen", e instanceof Error ? e.message : e);
    }
  }

  return NextResponse.json({ asset });
}

type Storage = ReturnType<ReturnType<typeof contentAdmin>["storage"]["from"]>;

async function describe(storage: Storage, path: string, kind: MediaKind, title: string | null) {
  const file = await storage.download(path);
  if (file.error || !file.data) return null;
  const buf = Buffer.from(await file.data.arrayBuffer());
  const type = file.data.type;
  const mediaType = (["image/jpeg", "image/png", "image/webp", "image/gif"] as const).find((t) => t === type) ?? "image/jpeg";

  const text = await getLLM().complete({
    tier: "small",
    maxTokens: 500,
    jsonMode: true,
    system:
      "Du beschreibst Bilder für die Mediathek eines Social-Media-Teams (Neuronic Automation: KI-Automatisierung, KI-Funnels, KI-Telefonie, Business Cases). " +
      "Beschreibe nur, was zu sehen ist. Benenne oder identifiziere keine Personen, schätze kein Alter und keine Herkunft.",
    user: [
      { type: "image", mediaType, base64: buf.toString("base64") },
      {
        type: "text",
        text:
          `Art laut Upload: ${kind}${title ? `, Titel: ${title}` : ""}.\n` +
          'Gib JSON zurück: {"title": kurzer deutscher Titel (max. 60 Zeichen), "description": 1–2 Sätze auf Deutsch, ' +
          '"tags": 5–12 deutsche Schlagwörter in Kleinbuchstaben (Motiv, Stimmung, Farben, Format, z. B. "bühne", "laptop", "hochformat"), ' +
          '"themes": passende Content-Blöcke aus ["case","funnel","netzwerk"] (case = Business Cases/Strategie, funnel = Leads/Ads/Funnel, netzwerk = KI-Netzwerk/Events/KI-Videos), auch leer erlaubt}',
      },
    ],
  });

  const json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as {
    title?: unknown;
    description?: unknown;
    tags?: unknown;
    themes?: unknown;
  };
  return {
    title: typeof json.title === "string" ? json.title.slice(0, 200) : null,
    description: typeof json.description === "string" ? json.description.slice(0, 2000) : null,
    tags: cleanTags(json.tags),
    themes: cleanThemes(json.themes),
  };
}
