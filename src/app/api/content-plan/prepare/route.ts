import { NextResponse } from "next/server";
import { z } from "zod";
import { requireWriterOrN8n } from "@/lib/auth/guards";
import { contentAdmin } from "@/lib/content-media-server";
import { GraphicSpec, createGraphic, signedAssetUrl } from "@/lib/content-graphics/create";
import { BufferError, createDraft, uploadImageFromUrl } from "@/lib/buffer";

export const runtime = "nodejs";
export const maxDuration = 60;

const PREVIEW_TTL = 3 * 24 * 60 * 60; // Vorschau-Link in der Mail: 3 Tage
const BUFFER_FETCH_TTL = 30 * 60; // Buffer lädt das Bild sofort; 30 min reichen

const Body = z.object({
  /** Veröffentlichungstag (YYYY-MM-DD). Standard: morgen (Europe/Vienna). */
  date: z.iso.date().optional(),
  /** Nur anzeigen, was vorbereitet würde; nichts erzeugen, nichts an Buffer senden. */
  dryRun: z.boolean().optional(),
});

type Row = {
  id: string;
  publish_date: string;
  day_no: number;
  case_key: string | null;
  kind: string;
  channel: "linkedin" | "instagram" | "tiktok" | "youtube";
  text: string;
  first_comment: string | null;
  graphic: unknown;
  media_asset_id: string | null;
  buffer_asset_id: string | null;
  status: string;
};

function tomorrowVienna(): string {
  const now = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(now); // YYYY-MM-DD
}

/**
 * Bereitet die Beiträge eines Tages vor: Grafik erzeugen, zu Buffer hochladen und dort
 * als ENTWURF anlegen. Wird täglich von n8n aufgerufen (X-Webhook-Secret).
 * Veröffentlicht nichts. Bereits vorbereitete Zeilen werden übersprungen,
 * Zeilen mit Status "fehler" erneut versucht.
 */
export async function POST(req: Request) {
  const auth = await requireWriterOrN8n(req);
  if (!auth.ok) return auth.response;
  const userId = "userId" in auth ? auth.userId : null;

  const parsed = Body.safeParse((await req.json().catch(() => ({}))) ?? {});
  if (!parsed.success) return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  const date = parsed.data.date ?? tomorrowVienna();
  const dryRun = parsed.data.dryRun ?? false;

  const supabase = contentAdmin();
  const { data, error } = await supabase
    .from("content_posts")
    .select("*")
    .eq("publish_date", date)
    .in("status", ["geplant", "fehler"])
    .in("channel", ["linkedin", "instagram"]) // TikTok/YouTube brauchen Videos: noch manuell
    .order("channel");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = (data ?? []) as Row[];

  if (dryRun) {
    return NextResponse.json({ date, dryRun: true, rows: rows.map((r) => ({ day: r.day_no, channel: r.channel, kind: r.kind, status: r.status })) });
  }

  // Dieselbe Grafik (gleiche Angaben) nur einmal erzeugen und einmal zu Buffer laden.
  const graphicBySpec = new Map<string, string>(); // spec-JSON → media_asset_id
  const bufferByMedia = new Map<string, string>(); // media_asset_id → buffer asset id
  const results = [];

  for (const r of rows) {
    const result: Record<string, unknown> = { id: r.id, day: r.day_no, case: r.case_key, kind: r.kind, channel: r.channel, firstComment: r.first_comment };
    try {
      // 1. Grafik
      let mediaId = r.media_asset_id;
      if (!mediaId && r.graphic) {
        const spec = GraphicSpec.parse(r.graphic);
        const key = JSON.stringify(spec);
        mediaId = graphicBySpec.get(key) ?? null;
        if (!mediaId) {
          mediaId = (await createGraphic(spec, userId)).asset.id;
          graphicBySpec.set(key, mediaId);
        }
        await supabase.from("content_posts").update({ media_asset_id: mediaId }).eq("id", r.id);
      }

      // 2. Bild zu Buffer
      let bufferAssetId = r.buffer_asset_id;
      let altText: string | undefined;
      if (mediaId) {
        const { data: media } = await supabase.from("media_assets").select("storage_path, file_name, title, description").eq("id", mediaId).single();
        if (!media) throw new Error("Grafik nicht mehr in der Mediathek");
        altText = (media.description as string | null)?.slice(0, 400) ?? (media.title as string | null) ?? undefined;
        result.previewUrl = await signedAssetUrl(media.storage_path as string, PREVIEW_TTL);
        if (!bufferAssetId) {
          bufferAssetId = bufferByMedia.get(mediaId) ?? null;
          if (!bufferAssetId) {
            const url = await signedAssetUrl(media.storage_path as string, BUFFER_FETCH_TTL);
            if (!url) throw new Error("Signierte URL für Buffer fehlgeschlagen");
            bufferAssetId = await uploadImageFromUrl(url, media.file_name as string);
            bufferByMedia.set(mediaId, bufferAssetId);
          }
          await supabase.from("content_posts").update({ buffer_asset_id: bufferAssetId }).eq("id", r.id);
        }
      } else if (r.channel === "instagram") {
        throw new Error("Instagram braucht ein Bild, aber für diese Zeile gibt es keine Grafik");
      }

      // 3. Entwurf in Buffer
      const postId = await createDraft({ channel: r.channel as "linkedin" | "instagram", text: r.text, imageAssetId: bufferAssetId ?? undefined, altText });
      await supabase
        .from("content_posts")
        .update({ status: "entwurf", buffer_post_id: postId, prepared_at: new Date().toISOString(), error: null })
        .eq("id", r.id);
      Object.assign(result, { status: "entwurf", bufferPostId: postId });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error("[content-plan] prepare failed", r.id, message);
      await supabase.from("content_posts").update({ status: "fehler", error: message.slice(0, 500) }).eq("id", r.id);
      Object.assign(result, { status: "fehler", error: message, retryable: !(e instanceof BufferError && /BUFFER_API_KEY/.test(message)) });
    }
    results.push(result);
  }

  return NextResponse.json({
    date,
    total: results.length,
    drafts: results.filter((r) => r.status === "entwurf").length,
    errors: results.filter((r) => r.status === "fehler").length,
    results,
  });
}
