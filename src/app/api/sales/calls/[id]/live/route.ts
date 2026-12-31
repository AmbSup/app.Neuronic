import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireReader } from "@/lib/auth/guards";
import { fetchVapiLive, isActiveCallStatus, isFailureReason, type LivePhase } from "@/lib/vapi-live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Ohne end-of-call-report so lange nach Vapi-Ende warten, bevor wir den Call
// selbst abschließen (der Report samt Analyse kommt normalerweise in Sekunden).
const STALE_AFTER_END_MS = 3 * 60_000;

// GET /api/sales/calls/[id]/live
// Fragt Vapi nach dem aktuellen Status eines laufenden Calls (Polling aus der UI).
//   - Abgehoben → sales_calls.status = in_progress (+ started_at)
//   - Vapi beendet, aber nach 3 Min. kein Report → status completed/failed + end_reason
// Für bereits abgeschlossene Calls wird Vapi nicht gefragt.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireReader();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const supabase = createAdminClient();

  const { data: call } = await supabase
    .from("sales_calls")
    .select("id, status, vapi_call_id, started_at, end_reason")
    .eq("id", id)
    .maybeSingle();
  if (!call) return NextResponse.json({ error: "Call nicht gefunden" }, { status: 404 });

  let status: string = call.status;
  let phase: LivePhase | null = null;
  let endedReason: string | null = call.end_reason ?? null;

  if (isActiveCallStatus(status) && call.vapi_call_id) {
    const live = await fetchVapiLive(call.vapi_call_id);
    if (live) {
      phase = live.phase;
      endedReason = live.ended_reason ?? endedReason;

      if (live.phase === "in_progress" && status !== "in_progress") {
        const upd: Record<string, unknown> = { status: "in_progress" };
        if (!call.started_at) upd.started_at = live.started_at ?? new Date().toISOString();
        // Nur aktive Zeilen anfassen – der Analyzer darf nicht überschrieben werden.
        await supabase.from("sales_calls").update(upd).eq("id", id).in("status", ["initiated", "ringing"]);
        status = "in_progress";
      }

      if (live.phase === "ended" && live.ended_at
          && Date.now() - new Date(live.ended_at).getTime() > STALE_AFTER_END_MS) {
        const finalStatus = isFailureReason(live.ended_reason) ? "failed" : "completed";
        const upd: Record<string, unknown> = {
          status: finalStatus,
          end_reason: live.ended_reason ?? call.end_reason,
          ended_at: live.ended_at,
        };
        if (!call.started_at && live.started_at) upd.started_at = live.started_at;
        await supabase.from("sales_calls").update(upd).eq("id", id).in("status", ["initiated", "ringing", "in_progress"]);
        status = finalStatus;
        phase = null;
      }
    }
  }

  return NextResponse.json({ id, status, phase, ended_reason: endedReason }, {
    headers: { "cache-control": "no-store" },
  });
}
