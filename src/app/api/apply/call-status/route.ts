import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Public-Endpoint für den Funnel-Player: Ist der Anruf wirklich rausgegangen?
// n8n bestätigt den Webhook sofort, also bevor Vapi den Anruf angenommen hat.
// Ob es geklappt hat, steht erst danach in sales_calls. Gibt bewusst nur einen
// groben Zustand zurück — keine Lead-Daten, keine technischen Fehlertexte.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ error: "Ungültige ID" }, { status: 400 });

  const { data, error } = await createAdminClient()
    .from("sales_calls")
    .select("status, end_reason")
    .eq("id", id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Status nicht verfügbar" }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });

  // Vapi meldet Abbrüche durch Technikfehler teils als "completed" mit
  // end_reason wie "pipeline-error-…" — auch das ist kein gelungener Anruf.
  const brokeDown = /error|failed/i.test(data.end_reason ?? "");
  const state =
    data.status === "failed" || brokeDown ? "failed"
    : data.status === "initiated" ? "starting"
    : "started";
  return NextResponse.json({ state }, { headers: { "Cache-Control": "no-store" } });
}
