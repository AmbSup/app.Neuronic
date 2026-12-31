// Live-Status eines laufenden Vapi-Calls für die Operator-UI.
// Vapi-Status: scheduled | queued | ringing | in-progress | forwarding | ended
// (GET https://api.vapi.ai/call/{id}, Bearer VAPI_API_KEY).

export type LivePhase = "ringing" | "in_progress" | "ended" | "unknown";

export type VapiLive = {
  phase: LivePhase;
  ended_reason: string | null;
  started_at: string | null;
  ended_at: string | null;
};

/** Status, bei denen ein Sales-Call noch "läuft" (kein Ergebnis da). */
export const ACTIVE_CALL_STATUSES = ["initiated", "ringing", "in_progress"] as const;

export function isActiveCallStatus(status: string | null | undefined): boolean {
  return !!status && (ACTIVE_CALL_STATUSES as readonly string[]).includes(status);
}

export async function fetchVapiLive(vapiCallId: string): Promise<VapiLive | null> {
  const key = process.env.VAPI_API_KEY?.trim();
  if (!key) return null;
  try {
    const res = await fetch(`https://api.vapi.ai/call/${encodeURIComponent(vapiCallId)}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error(`[vapi-live] GET call ${vapiCallId} → ${res.status}`);
      return null;
    }
    const c = (await res.json()) as {
      status?: string; endedReason?: string; startedAt?: string; endedAt?: string; updatedAt?: string;
    };
    const s = c.status ?? "";
    const phase: LivePhase =
      s === "ended" ? "ended"
      : s === "in-progress" || s === "forwarding" ? "in_progress"
      : s === "ringing" || s === "queued" || s === "scheduled" ? "ringing"
      : "unknown";
    return {
      phase,
      ended_reason: c.endedReason ?? null,
      started_at: c.startedAt ?? null,
      // Calls, die nie zustande kamen (Startfehler), haben kein endedAt –
      // dann gilt der letzte Änderungszeitpunkt als Ende.
      ended_at: c.endedAt ?? (phase === "ended" ? c.updatedAt ?? null : null),
    };
  } catch (err) {
    console.error("[vapi-live] fetch failed:", err);
    return null;
  }
}

/** Vapi endedReason → kurzer deutscher Text für die UI. */
export function endedReasonLabel(reason: string | null | undefined): string | null {
  if (!reason) return null;
  const r = reason.toLowerCase();
  if (r.includes("voicemail")) return "Mailbox";
  if (r.includes("busy")) return "Besetzt";
  if (r.includes("no-answer") || r.includes("did-not-answer")) return "Nicht abgehoben";
  if (r === "customer-ended-call") return "Lead hat aufgelegt";
  if (r === "assistant-ended-call" || r.includes("end-call-phrase") || r.includes("assistant-said")) return "KI hat beendet";
  if (r.includes("silence")) return "Stille – beendet";
  if (r.includes("max-duration")) return "Maximaldauer erreicht";
  if (r.includes("error") || r.includes("fail") || r.includes("reject")) return "Technischer Fehler";
  return reason;
}

/** Ob ein beendeter Call technisch gescheitert ist (statt normal beendet). */
export function isFailureReason(reason: string | null | undefined): boolean {
  const r = (reason ?? "").toLowerCase();
  return r.includes("error") || r.includes("fail") || r.includes("reject");
}

/** Statuszeile für die UI aus DB-Status + Live-Phase. */
export function callStatusLabel(status: string, live?: LivePhase | null): string {
  if (live === "in_progress") return "Im Gespräch";
  if (live === "ringing") return "Klingelt …";
  if (live === "ended" && isActiveCallStatus(status)) return "Beendet – Auswertung läuft";
  switch (status) {
    case "initiated": return "Wird gestartet …";
    case "ringing": return "Klingelt …";
    case "in_progress": return "Im Gespräch";
    case "completed": return "Beendet";
    case "failed": return "Fehlgeschlagen";
    default: return status;
  }
}
