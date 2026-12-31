import { NextRequest, NextResponse, after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyGuardToken } from "@/lib/vapi-guard-token";
import { analyzeConversation, shouldHangUp, type LiveMessage } from "@/lib/vapi-hangup-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Ruhezeit nach einer Verabschiedung, bevor der Wächter auflegt. Spricht der
// Kunde in dieser Zeit noch etwas Inhaltliches, bleibt die Leitung offen.
const GRACE_MS = 3500;

// POST /api/webhook/vapi-gpt-live?c=<sales_call_id>&t=<hmac>
//
// Server-URL für GPT-Live-Calls (gesetzt in /api/sales/trigger-call):
//   - end-of-call-report → unverändert an n8n "Sales — Vapi Call Processing"
//     weiterreichen (Analyse läuft wie bisher).
//   - conversation-update → Aufleg-Wächter: nach einer Verabschiedung und
//     GRACE_MS ohne neue Kunden-Wortmeldung den Call über Vapi Live Call
//     Control beenden (POST monitor.controlUrl {type:"end-call"}).
//   - alles andere → 200, ignoriert.
export async function POST(req: NextRequest) {
  const salesCallId = req.nextUrl.searchParams.get("c") ?? "";
  if (!salesCallId || !verifyGuardToken(salesCallId, req.nextUrl.searchParams.get("t"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = await req.text();
  let body: { message?: Record<string, unknown> };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const msg = body.message ?? {};
  const type = msg.type as string | undefined;

  // Diagnose (ohne Gesprächsinhalt): welche Nachrichten kommen, in welchem Aufbau.
  const diagMsgs = Array.isArray(msg.messages) ? (msg.messages as Record<string, unknown>[]) : null;
  const diagOai = Array.isArray(msg.messagesOpenAIFormatted) ? (msg.messagesOpenAIFormatted as unknown[]) : null;
  const last = diagMsgs?.[diagMsgs.length - 1];
  console.log(`[gpt-live-guard] ${salesCallId} type=${type ?? "?"} keys=${Object.keys(msg).join(",")}`
    + (diagMsgs ? ` messages=${diagMsgs.length} lastRole=${String(last?.role)} lastKeys=${last ? Object.keys(last).join(",") : ""}` : "")
    + (diagOai ? ` oai=${diagOai.length}` : ""));

  if (type === "end-of-call-report") {
    await forwardToN8n(raw);
    return NextResponse.json({ ok: true });
  }

  if (type === "conversation-update") {
    const messages = (Array.isArray(msg.messages) && msg.messages.length
      ? msg.messages
      : Array.isArray(msg.messagesOpenAIFormatted) ? msg.messagesOpenAIFormatted : []) as LiveMessage[];
    const state = analyzeConversation(messages);
    console.log(`[gpt-live-guard] ${salesCallId} farewell=${state.farewellAt ?? "-"} spoke=${state.customerSpokeAt ?? "-"} hangup=${shouldHangUp(state)} control=${controlUrlPresent(msg)}`);
    const call = (msg.call ?? {}) as { monitor?: { controlUrl?: string } };
    const controlUrl = call.monitor?.controlUrl;

    const supabase = createAdminClient();
    const upd: Record<string, string | null> = {};
    // Immer beide Felder gemeinsam schreiben (auch null), damit sie zum selben Update gehören.
    upd.live_farewell_at = state.farewellAt ? new Date(state.farewellAt).toISOString() : null;
    upd.live_customer_spoke_at = state.customerSpokeAt ? new Date(state.customerSpokeAt).toISOString() : null;
    if (messages.length) {
      await supabase.from("sales_calls").update(upd).eq("id", salesCallId);
    }

    if (shouldHangUp(state) && controlUrl) {
      after(async () => {
        await new Promise((r) => setTimeout(r, GRACE_MS));
        const { data: row } = await supabase
          .from("sales_calls")
          .select("live_farewell_at, live_customer_spoke_at, live_end_requested_at, status")
          .eq("id", salesCallId)
          .maybeSingle();
        if (!row || row.live_end_requested_at) return;
        if (row.status === "completed" || row.status === "failed") return;
        // Beide Werte stammen aus demselben (neuesten) Update, sind also vergleichbar.
        const spoke = row.live_customer_spoke_at ? new Date(row.live_customer_spoke_at).getTime() : 0;
        const farewell = row.live_farewell_at ? new Date(row.live_farewell_at).getTime() : 0;
        if (!farewell || spoke > farewell) return; // Kunde hat nach der Verabschiedung noch etwas gesagt
        // Nur einmal auflegen, auch wenn mehrere Updates gleichzeitig ankommen.
        const { data: claimed } = await supabase
          .from("sales_calls")
          .update({ live_end_requested_at: new Date().toISOString() })
          .eq("id", salesCallId)
          .is("live_end_requested_at", null)
          .select("id");
        if (!claimed?.length) return;
        try {
          const res = await fetch(controlUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "end-call" }),
            signal: AbortSignal.timeout(8000),
          });
          console.log(`[gpt-live-guard] end-call for ${salesCallId} → ${res.status}`);
        } catch (err) {
          console.error(`[gpt-live-guard] end-call failed for ${salesCallId}:`, err);
        }
      });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: true });
}

function controlUrlPresent(msg: Record<string, unknown>): boolean {
  const call = (msg.call ?? {}) as { monitor?: { controlUrl?: string } };
  return !!call.monitor?.controlUrl;
}

async function forwardToN8n(raw: string) {
  const base = process.env.N8N_BASE_URL?.trim() || "https://n8n.neuronic-automation.ai";
  const url = `${base}/webhook/vapi-sales-end`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: raw,
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) return;
      console.error(`[gpt-live-guard] n8n forward attempt ${attempt} → ${res.status}`);
    } catch (err) {
      console.error(`[gpt-live-guard] n8n forward attempt ${attempt} failed:`, err);
    }
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}
