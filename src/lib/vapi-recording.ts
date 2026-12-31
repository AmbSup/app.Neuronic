// Vapi-Aufnahmen laden. Vapi speichert Aufnahmen seit Ende 2026 in einem privaten
// Bucket (URLs mit "hipaa-recordings" im Pfad); ein direkter fetch() der
// recordingUrl liefert 400. Abruf jetzt über die API mit dem Private Key:
//   GET https://api.vapi.ai/call/{id}/mono-recording  → 302 auf kurzlebige Signed URL
// Doku: https://docs.vapi.ai/assistants/retrieve-call-artifacts
//
// Die Redirect-URL wird bewusst OHNE Authorization-Header abgerufen: die Signed URL
// trägt ihre eigene Signatur, ein zusätzlicher Bearer-Header lässt R2 mit
// "InvalidArgument Authorization" ablehnen.

export type RecordingFile = { buf: Buffer; contentType: string; ext: string };

function extFor(contentType: string): string {
  if (contentType.includes("mpeg")) return "mp3";
  if (contentType.includes("ogg")) return "ogg";
  if (contentType.includes("mp4")) return "m4a";
  return "wav";
}

async function toFile(resp: Response): Promise<RecordingFile> {
  const contentType = resp.headers.get("content-type")?.split(";")[0].trim() || "audio/wav";
  return { buf: Buffer.from(await resp.arrayBuffer()), contentType, ext: extFor(contentType) };
}

/**
 * Lädt die (kombinierte Mono-)Aufnahme eines Vapi-Calls.
 * 1. Vapi-API mit vapiCallId + VAPI_API_KEY (funktioniert für private Aufnahmen)
 * 2. Fallback: direkte URL (alte, öffentlich erreichbare Aufnahmen)
 * Gibt null zurück, wenn beides scheitert (Fehler werden geloggt).
 */
export async function downloadVapiRecording(
  vapiCallId: string | null | undefined,
  fallbackUrl?: string | null,
): Promise<RecordingFile | null> {
  const key = process.env.VAPI_API_KEY?.trim();
  if (vapiCallId && key) {
    try {
      const api = await fetch(`https://api.vapi.ai/call/${encodeURIComponent(vapiCallId)}/mono-recording`, {
        headers: { Authorization: `Bearer ${key}` },
        redirect: "manual",
        cache: "no-store",
      });
      const location = api.headers.get("location");
      if (api.status >= 300 && api.status < 400 && location) {
        const file = await fetch(location, { cache: "no-store" });
        if (file.ok) return await toFile(file);
        console.error("[vapi-recording] signed URL fetch failed:", file.status);
      } else if (api.ok) {
        return await toFile(api);
      } else {
        console.error("[vapi-recording] Vapi API returned", api.status, "for call", vapiCallId);
      }
    } catch (e) {
      console.error("[vapi-recording] Vapi API error:", e);
    }
  }

  if (fallbackUrl) {
    try {
      const direct = await fetch(fallbackUrl, { cache: "no-store" });
      if (direct.ok) return await toFile(direct);
      console.error("[vapi-recording] direct fetch failed:", direct.status);
    } catch (e) {
      console.error("[vapi-recording] direct fetch error:", e);
    }
  }
  return null;
}
