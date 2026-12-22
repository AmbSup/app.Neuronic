import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { requireWriter } from "@/lib/auth/guards";
import { ALLOWED_MIME, CONTENT_BUCKET, MAX_UPLOAD_BYTES, safeFileName } from "@/lib/content-media";
import { contentAdmin } from "@/lib/content-media-server";

// Gibt signierte Upload-URLs zurück: Der Browser lädt die Datei direkt in den
// privaten Bucket hoch (keine Größenbeschränkung durch die Vercel-Function).
// Optional eine zweite URL für die Vorschau (JPEG, im Browser erzeugt).
export async function POST(req: NextRequest) {
  const auth = await requireWriter();
  if (!auth.ok) return auth.response;

  const body = (await req.json().catch(() => null)) as
    | { fileName?: string; mimeType?: string; size?: number; withPreview?: boolean }
    | null;
  const fileName = typeof body?.fileName === "string" ? body.fileName : "";
  const mimeType = typeof body?.mimeType === "string" ? body.mimeType : "";
  const size = typeof body?.size === "number" ? body.size : 0;

  if (!fileName || !ALLOWED_MIME.has(mimeType)) {
    return NextResponse.json({ error: "Dateityp nicht erlaubt (JPG, PNG, WebP, GIF, MP4, MOV, WebM)" }, { status: 400 });
  }
  if (size <= 0 || size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Datei ist leer oder größer als 500 MB" }, { status: 400 });
  }

  const month = new Date().toISOString().slice(0, 7);
  const id = crypto.randomUUID();
  const path = `${month}/${id}-${safeFileName(fileName)}`;
  const previewPath = body?.withPreview ? `previews/${id}.jpg` : null;

  const storage = contentAdmin().storage.from(CONTENT_BUCKET);
  const main = await storage.createSignedUploadUrl(path);
  if (main.error) return NextResponse.json({ error: main.error.message }, { status: 500 });

  let preview: { path: string; token: string } | null = null;
  if (previewPath) {
    const p = await storage.createSignedUploadUrl(previewPath);
    if (p.error) return NextResponse.json({ error: p.error.message }, { status: 500 });
    preview = { path: previewPath, token: p.data.token };
  }

  return NextResponse.json({ path, token: main.data.token, preview });
}
