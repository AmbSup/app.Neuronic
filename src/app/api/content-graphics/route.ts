import { NextResponse } from "next/server";
import crypto from "crypto";
import sharp from "sharp";
import { z } from "zod";
import { requireWriterOrN8n } from "@/lib/auth/guards";
import { CONTENT_BUCKET, MEDIA_THEMES, cleanTags, safeFileName, type MediaAsset } from "@/lib/content-media";
import { contentAdmin } from "@/lib/content-media-server";
import { GRAPHIC_TEMPLATES, renderGraphic } from "@/lib/content-graphics/render";

export const runtime = "nodejs";
export const maxDuration = 60;

const SIGNED_TTL = 60 * 60; // 1 Stunde: reicht, damit n8n die Datei an Buffer weitergibt
const MIN_PHOTO_WIDTH = 1000; // kleinere Fotos werden in 1080 px Breite unscharf

const Body = z.object({
  template: z.enum(GRAPHIC_TEMPLATES),
  /** Bestimmtes Foto aus der Mediathek; ohne Angabe wählt der Server eines aus. */
  photoAssetId: z.uuid().optional(),
  /** Thema für die automatische Fotoauswahl und die Einordnung der Grafik. */
  theme: z.enum(MEDIA_THEMES).optional(),
  chip: z.string().trim().min(1).max(28),
  topline: z.string().trim().max(32).optional(),
  kicker: z.string().trim().max(110).optional(),
  headline: z.string().trim().min(1).max(48),
  items: z.array(z.string().trim().min(1).max(52)).min(2).max(4),
  cta: z.string().trim().max(44).optional(),
  /** Titel in der Mediathek, z.B. "Tag 3: SVB – Frage". */
  title: z.string().trim().min(1).max(120),
  tags: z.array(z.string()).max(20).optional(),
});

/**
 * Erzeugt eine Social-Grafik (1080 × 1350) aus einem Mediathek-Foto und legt sie
 * als Art "grafik" in der Mediathek ab. Aufrufbar aus der App oder von n8n
 * (Header X-Webhook-Secret). Antwort: das neue Medium plus signierte URL.
 */
export async function POST(req: Request) {
  const auth = await requireWriterOrN8n(req);
  if (!auth.ok) return auth.response;
  const userId = "userId" in auth ? auth.userId : null;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Ungültige Eingabe", details: z.flattenError(parsed.error).fieldErrors }, { status: 400 });
  }
  const b = parsed.data;
  const supabase = contentAdmin();
  const storage = supabase.storage.from(CONTENT_BUCKET);

  // 1. Foto bestimmen
  let photo: MediaAsset | null = null;
  if (b.photoAssetId) {
    const { data } = await supabase.from("media_assets").select("*").eq("id", b.photoAssetId).maybeSingle();
    photo = data as MediaAsset | null;
    if (!photo || !photo.mime_type.startsWith("image/")) {
      return NextResponse.json({ error: "Foto nicht gefunden oder kein Bild" }, { status: 404 });
    }
  } else {
    // Am seltensten verwendetes eigenes Foto, ausreichend groß, passend zum Thema.
    let q = supabase
      .from("media_assets")
      .select("*")
      .eq("kind", "foto_ich")
      .like("mime_type", "image/%")
      .gte("width", MIN_PHOTO_WIDTH)
      .not("tags", "cs", "{fremde-logos}")
      .order("used_count", { ascending: true })
      .order("last_used_at", { ascending: true, nullsFirst: true })
      .limit(1);
    if (b.theme) q = q.contains("themes", [b.theme]);
    const { data, error: pickError } = await q;
    if (pickError) return NextResponse.json({ error: `Fotoauswahl fehlgeschlagen: ${pickError.message}` }, { status: 500 });
    photo = (data?.[0] as MediaAsset | undefined) ?? null;
    if (!photo) return NextResponse.json({ error: "Kein passendes Foto in der Mediathek" }, { status: 404 });
  }

  // 2. Foto laden und auf Grafikbreite bringen (spart Speicher beim Rendern)
  const file = await storage.download(photo.storage_path);
  if (file.error || !file.data) return NextResponse.json({ error: "Foto konnte nicht geladen werden" }, { status: 502 });
  const photoJpeg = await sharp(Buffer.from(await file.data.arrayBuffer()))
    .rotate()
    .flatten({ background: "#061f26" })
    .resize({ width: 1080, withoutEnlargement: false })
    .jpeg({ quality: 88 })
    .toBuffer();

  // 3. Rendern
  let jpeg: Buffer;
  try {
    const png = await renderGraphic({
      template: b.template,
      photo: `data:image/jpeg;base64,${photoJpeg.toString("base64")}`,
      chip: b.chip,
      topline: b.topline,
      kicker: b.kicker,
      headline: b.headline,
      items: b.items,
      cta: b.cta,
    });
    jpeg = await sharp(png).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  } catch (e) {
    console.error("[content-graphics] render failed", e);
    return NextResponse.json({ error: "Grafik konnte nicht erzeugt werden" }, { status: 500 });
  }
  const preview = await sharp(jpeg).resize(820).jpeg({ quality: 82 }).toBuffer();

  // 4. In der Mediathek ablegen
  const id = crypto.randomUUID();
  const fileName = `${safeFileName(b.title).replace(/\.[a-z0-9]+$/i, "")}.jpg`;
  const path = `${new Date().toISOString().slice(0, 7)}/${id}-${fileName}`;
  const previewPath = `previews/${id}.jpg`;
  for (const [p, buf] of [[path, jpeg], [previewPath, preview]] as const) {
    const up = await storage.upload(p, buf, { contentType: "image/jpeg" });
    if (up.error) {
      await storage.remove([path, previewPath]).catch(() => {});
      return NextResponse.json({ error: `Upload fehlgeschlagen: ${up.error.message}` }, { status: 500 });
    }
  }

  const { data: inserted, error } = await supabase
    .from("media_assets")
    .insert({
      storage_path: path,
      preview_path: previewPath,
      file_name: fileName,
      mime_type: "image/jpeg",
      size_bytes: jpeg.length,
      width: 1080,
      height: 1350,
      kind: "grafik",
      source: "eigen",
      title: b.title,
      description: `Automatisch erzeugt (${b.template}) aus „${photo.title ?? photo.file_name}“. Überschrift: ${b.headline}`,
      tags: cleanTags([...(b.tags ?? []), b.template, "4x5", "auto"]),
      themes: b.theme ? [b.theme] : photo.themes,
      uploaded_by: userId,
    })
    .select("*")
    .single();
  if (error) {
    await storage.remove([path, previewPath]).catch(() => {});
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase
    .from("media_assets")
    .update({ used_count: (photo.used_count ?? 0) + 1, last_used_at: new Date().toISOString() })
    .eq("id", photo.id);

  const signed = await storage.createSignedUrl(path, SIGNED_TTL);
  return NextResponse.json({
    asset: inserted as MediaAsset,
    url: signed.data?.signedUrl ?? null,
    photo: { id: photo.id, title: photo.title },
  });
}
