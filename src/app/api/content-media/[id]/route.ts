import { NextRequest, NextResponse } from "next/server";
import { requireReader, requireWriter } from "@/lib/auth/guards";
import {
  CONTENT_BUCKET,
  MEDIA_KINDS,
  MEDIA_SOURCES,
  cleanTags,
  cleanThemes,
  type MediaAsset,
} from "@/lib/content-media";
import { contentAdmin } from "@/lib/content-media-server";

type Ctx = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f-]{36}$/;

/** Signierte URL der Originaldatei (10 Minuten), z. B. zum Ansehen oder Herunterladen. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const auth = await requireReader();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const supabase = contentAdmin();
  const { data } = await supabase.from("media_assets").select("storage_path, file_name").eq("id", id).maybeSingle();
  if (!data) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  const signed = await supabase.storage.from(CONTENT_BUCKET).createSignedUrl(data.storage_path as string, 600);
  if (signed.error) return NextResponse.json({ error: signed.error.message }, { status: 500 });
  return NextResponse.json({ url: signed.data.signedUrl });
}

/** Titel, Art, Herkunft, Lizenz, Tags und Themen ändern. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await requireWriter();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof b.title === "string") patch.title = b.title.trim().slice(0, 200) || null;
  if (typeof b.description === "string") patch.description = b.description.trim().slice(0, 2000) || null;
  if ((MEDIA_KINDS as readonly string[]).includes(b.kind as string)) patch.kind = b.kind;
  if ((MEDIA_SOURCES as readonly string[]).includes(b.source as string)) patch.source = b.source;
  if (typeof b.licenseNote === "string") patch.license_note = b.licenseNote.trim().slice(0, 500) || null;
  if (Array.isArray(b.tags)) patch.tags = cleanTags(b.tags);
  if (Array.isArray(b.themes)) patch.themes = cleanThemes(b.themes);

  const supabase = contentAdmin();
  const { data, error } = await supabase.from("media_assets").update(patch).eq("id", id).select("*").maybeSingle();
  if (error) {
    const msg = error.message.includes("media_assets_envato_license")
      ? "Bei Envato bitte das Projekt angeben, für das die Datei lizenziert wurde"
      : error.message;
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  if (!data) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json({ asset: data as MediaAsset });
}

/** Datei und Datensatz löschen. */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await requireWriter();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const supabase = contentAdmin();
  const { data } = await supabase.from("media_assets").select("storage_path, preview_path").eq("id", id).maybeSingle();
  if (!data) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  const paths = [data.storage_path as string, ...(data.preview_path ? [data.preview_path as string] : [])];
  const rm = await supabase.storage.from(CONTENT_BUCKET).remove(paths);
  if (rm.error) return NextResponse.json({ error: rm.error.message }, { status: 500 });

  const { error } = await supabase.from("media_assets").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
