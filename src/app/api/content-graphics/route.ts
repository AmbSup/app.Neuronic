import { NextResponse } from "next/server";
import { z } from "zod";
import { requireWriterOrN8n } from "@/lib/auth/guards";
import { GraphicError, GraphicSpec, createGraphic, signedAssetUrl } from "@/lib/content-graphics/create";

export const runtime = "nodejs";
export const maxDuration = 60;

const SIGNED_TTL = 60 * 60; // 1 Stunde: reicht, um die Datei an Buffer weiterzugeben

/**
 * Erzeugt eine Social-Grafik (1080 × 1350) aus einem Mediathek-Foto und legt sie
 * als Art "grafik" in der Mediathek ab. Aufrufbar aus der App oder von n8n
 * (Header X-Webhook-Secret). Antwort: das neue Medium plus signierte URL.
 */
export async function POST(req: Request) {
  const auth = await requireWriterOrN8n(req);
  if (!auth.ok) return auth.response;
  const userId = "userId" in auth ? auth.userId : null;

  const parsed = GraphicSpec.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Ungültige Eingabe", details: z.flattenError(parsed.error).fieldErrors }, { status: 400 });
  }

  try {
    const { asset, photo } = await createGraphic(parsed.data, userId);
    return NextResponse.json({
      asset,
      url: await signedAssetUrl(asset.storage_path, SIGNED_TTL),
      photo: { id: photo.id, title: photo.title },
    });
  } catch (e) {
    if (e instanceof GraphicError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
