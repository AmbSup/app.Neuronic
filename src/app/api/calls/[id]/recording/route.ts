import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireReader } from "@/lib/auth/guards";
import { downloadVapiRecording } from "@/lib/vapi-recording";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BUCKET = "recruiting-recordings";

// Audio für Recruiting-Call-Aufnahmen (Pendant zu /api/sales/calls/[id]/recording).
//   1. Kopie in Supabase Storage vorhanden → Signed URL, 307-Redirect.
//   2. Keine Kopie → Aufnahme einmal über die Vapi-API laden (Vapi-Speicher ist
//      privat, siehe lib/vapi-recording), nach Supabase spiegeln, dann wie 1.
// ?download=1 → Content-Disposition: attachment, sonst inline (<audio>).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireReader();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const download = req.nextUrl.searchParams.get("download") === "1";
  const supabase = createAdminClient();

  const { data: call } = await supabase
    .from("voice_calls")
    .select("recording_url, recording_storage_path, vapi_call_id")
    .eq("id", id)
    .maybeSingle();

  if (!call) {
    return NextResponse.json({ error: "Call nicht gefunden" }, { status: 404 });
  }

  const redirectToStorage = async (path: string) => {
    const ext = path.split(".").pop() ?? "wav";
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 3600, download ? { download: `recruiting-call-${id}.${ext}` } : undefined);
    if (error || !data?.signedUrl) {
      console.error("[recording proxy] signed URL failed:", error);
      return null;
    }
    return NextResponse.redirect(data.signedUrl, 307);
  };

  // ── 1. Kopie in Supabase Storage ──────────────────────────────────────────
  if (call.recording_storage_path) {
    const res = await redirectToStorage(call.recording_storage_path);
    if (res) return res;
  }

  // ── 2. Von Vapi laden und spiegeln ────────────────────────────────────────
  if (!call.vapi_call_id && !call.recording_url) {
    return NextResponse.json({ error: "Keine Aufnahme verfügbar" }, { status: 404 });
  }
  const file = await downloadVapiRecording(call.vapi_call_id, call.recording_url);
  if (!file) {
    return NextResponse.json({ error: "Aufnahme konnte bei Vapi nicht geladen werden" }, { status: 502 });
  }

  // Pfad-Key wie im call-analyzer: vapi_call_id (falls vorhanden), sonst die Zeilen-ID.
  const path = `${call.vapi_call_id ?? id}.${file.ext}`;
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, file.buf, { contentType: file.contentType, upsert: true });
  if (!upErr) {
    await supabase.from("voice_calls").update({ recording_storage_path: path }).eq("id", id);
    const res = await redirectToStorage(path);
    if (res) return res;
  } else {
    console.error("[recording proxy] storage upload failed:", upErr);
  }

  // Notfall: Datei direkt ausliefern (ohne Range-Support).
  return new Response(new Uint8Array(file.buf), {
    headers: {
      "content-type": file.contentType,
      "content-length": String(file.buf.length),
      ...(download ? { "content-disposition": `attachment; filename="recruiting-call-${id}.${file.ext}"` } : {}),
    },
  });
}
