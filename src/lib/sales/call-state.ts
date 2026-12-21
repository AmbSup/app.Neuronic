import type { createAdminClient } from "@/lib/supabase/admin";

// Grober, öffentlicher Zustand eines Sales-Anrufs aus sales_calls.
//   starting = noch nicht bei Vapi angenommen
//   started  = von Vapi angenommen (kann trotzdem noch scheitern, siehe unten)
//   failed   = kein Anruf zustande gekommen
//
// Ein Startfehler (z.B. Twilio-Konto gesperrt) kommt erst Sekunden nach der
// Annahme durch Vapi: der n8n-Workflow "Start Sales Calls" fragt nach 5 und
// 15 Sekunden bei Vapi nach und setzt dann status='failed'. Vapi meldet
// Abbrüche durch Technikfehler teils auch als "completed" mit end_reason
// wie "pipeline-error-…" — auch das zählt als gescheitert.
export type PublicCallState = "starting" | "started" | "failed";

export function classifyCall(row: { status: string; end_reason: string | null }): PublicCallState {
  if (row.status === "failed" || /error|failed/i.test(row.end_reason ?? "")) return "failed";
  return row.status === "initiated" ? "starting" : "started";
}

// Wartet bis zu `timeoutMs`, ob ein frisch gestarteter Anruf scheitert.
// Gibt "failed" zurück, sobald das feststeht, sonst den letzten Zustand.
export async function waitForCallOutcome(
  supabase: ReturnType<typeof createAdminClient>,
  salesCallId: string,
  timeoutMs = 20_000,
): Promise<PublicCallState> {
  const deadline = Date.now() + timeoutMs;
  let state: PublicCallState = "starting";
  for (;;) {
    const { data } = await supabase
      .from("sales_calls")
      .select("status, end_reason")
      .eq("id", salesCallId)
      .maybeSingle();
    if (data) state = classifyCall(data);
    if (state === "failed" || Date.now() >= deadline) return state;
    await new Promise((r) => setTimeout(r, 2000));
  }
}
