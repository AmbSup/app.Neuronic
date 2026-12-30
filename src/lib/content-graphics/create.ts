import crypto from "crypto";
import sharp from "sharp";
import { z } from "zod";
import { CONTENT_BUCKET, MEDIA_THEMES, cleanTags, safeFileName, type MediaAsset } from "@/lib/content-media";
import { contentAdmin } from "@/lib/content-media-server";
import { GRAPHIC_TEMPLATES, renderGraphic } from "@/lib/content-graphics/render";

// Erzeugt eine Social-Grafik aus einem Mediathek-Foto und legt sie in der Mediathek ab.
// Gemeinsam genutzt von /api/content-graphics und /api/content-plan/prepare.

const MIN_PHOTO_WIDTH = 1000; // kleinere Fotos werden in 1080 px Breite unscharf

export const GraphicSpec = z
  .object({
    template: z.enum(GRAPHIC_TEMPLATES),
    /** Bestimmtes Foto aus der Mediathek; ohne Angabe wählt der Server eines aus. */
    photoAssetId: z.uuid().optional(),
    /** Thema für die automatische Fotoauswahl und die Einordnung der Grafik. */
    theme: z.enum(MEDIA_THEMES).optional(),
    chip: z.string().trim().min(1).max(28),
    topline: z.string().trim().max(32).optional(),
    kicker: z.string().trim().max(110).optional(),
    headline: z.string().trim().min(1).max(48),
    items: z.array(z.string().trim().min(1).max(52)).max(5).default([]),
    cta: z.string().trim().max(44).optional(),
    /** Titel in der Mediathek, z.B. "Tag 3: SVB – Frage". */
    title: z.string().trim().min(1).max(120),
    tags: z.array(z.string()).max(20).optional(),
  })
  // Fünf Einträge nur bei Lehren (Rückblick); Optionen gehen nur bis D.
  .refine((s) => s.template === "lehre" || s.items.length <= 4, { message: "Höchstens 4 Optionen", path: ["items"] })
  // Frage und Lehre brauchen mindestens 2 Einträge; Blanko hat keine.
  .refine((s) => (s.template === "blanko" ? s.items.length === 0 : s.items.length >= 2), { message: "Frage/Lehre: mindestens 2 Einträge, Blanko: keine", path: ["items"] });
export type GraphicSpec = z.infer<typeof GraphicSpec>;

export class GraphicError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function createGraphic(spec: GraphicSpec, userId: string | null): Promise<{ asset: MediaAsset; photo: MediaAsset }> {
  const supabase = contentAdmin();
  const storage = supabase.storage.from(CONTENT_BUCKET);

  // 1. Foto bestimmen
  let photo: MediaAsset | null = null;
  if (spec.photoAssetId) {
    const { data } = await supabase.from("media_assets").select("*").eq("id", spec.photoAssetId).maybeSingle();
    photo = data as MediaAsset | null;
    if (!photo || !photo.mime_type.startsWith("image/")) throw new GraphicError(404, "Foto nicht gefunden oder kein Bild");
  } else {
    // Am seltensten verwendetes eigenes Foto, ausreichend groß, ohne fremde Logos, passend zum Thema.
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
    if (spec.theme) q = q.contains("themes", [spec.theme]);
    const { data, error } = await q;
    if (error) throw new GraphicError(500, `Fotoauswahl fehlgeschlagen: ${error.message}`);
    photo = (data?.[0] as MediaAsset | undefined) ?? null;
    if (!photo) throw new GraphicError(404, "Kein passendes Foto in der Mediathek");
  }

  // 2. Foto laden und auf Grafikbreite bringen (spart Speicher beim Rendern)
  const file = await storage.download(photo.storage_path);
  if (file.error || !file.data) throw new GraphicError(502, "Foto konnte nicht geladen werden");
  const photoJpeg = await sharp(Buffer.from(await file.data.arrayBuffer()))
    .rotate()
    .flatten({ background: "#061f26" })
    .resize({ width: 1080 })
    .jpeg({ quality: 88 })
    .toBuffer();

  // 3. Rendern
  let jpeg: Buffer;
  try {
    const png = await renderGraphic({
      template: spec.template,
      photo: `data:image/jpeg;base64,${photoJpeg.toString("base64")}`,
      chip: spec.chip,
      topline: spec.topline,
      kicker: spec.kicker,
      headline: spec.headline,
      items: spec.items,
      cta: spec.cta,
    });
    jpeg = await sharp(png).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  } catch (e) {
    console.error("[content-graphics] render failed", e);
    throw new GraphicError(500, "Grafik konnte nicht erzeugt werden");
  }
  const preview = await sharp(jpeg).resize(820).jpeg({ quality: 82 }).toBuffer();

  // 4. In der Mediathek ablegen
  const id = crypto.randomUUID();
  const fileName = `${safeFileName(spec.title).replace(/\.[a-z0-9]+$/i, "")}.jpg`;
  const path = `${new Date().toISOString().slice(0, 7)}/${id}-${fileName}`;
  const previewPath = `previews/${id}.jpg`;
  for (const [p, buf] of [[path, jpeg], [previewPath, preview]] as const) {
    const up = await storage.upload(p, buf, { contentType: "image/jpeg" });
    if (up.error) {
      await storage.remove([path, previewPath]).catch(() => {});
      throw new GraphicError(500, `Upload fehlgeschlagen: ${up.error.message}`);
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
      title: spec.title,
      description: `Automatisch erzeugt (${spec.template}) aus „${photo.title ?? photo.file_name}“. Überschrift: ${spec.headline}`,
      tags: cleanTags([...(spec.tags ?? []), spec.template, "4x5", "auto"]),
      themes: spec.theme ? [spec.theme] : photo.themes,
      uploaded_by: userId,
    })
    .select("*")
    .single();
  if (error) {
    await storage.remove([path, previewPath]).catch(() => {});
    throw new GraphicError(500, error.message);
  }

  await supabase
    .from("media_assets")
    .update({ used_count: (photo.used_count ?? 0) + 1, last_used_at: new Date().toISOString() })
    .eq("id", photo.id);

  return { asset: inserted as MediaAsset, photo };
}

/** Signierte Download-URL für ein Medium (z.B. zur Weitergabe an Buffer). */
export async function signedAssetUrl(storagePath: string, ttlSeconds: number): Promise<string | null> {
  const signed = await contentAdmin().storage.from(CONTENT_BUCKET).createSignedUrl(storagePath, ttlSeconds);
  return signed.data?.signedUrl ?? null;
}
