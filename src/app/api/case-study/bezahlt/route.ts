import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireWriter } from "@/lib/auth/guards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Zahlungsstatus einer Case-Seminar-Anmeldung setzen (Rechnung + Überweisung,
// daher manuell im /kurs-dashboard). Body: { id: uuid, bezahlt: boolean }.
export async function POST(req: NextRequest) {
  const auth = await requireWriter();
  if (!auth.ok) return auth.response;

  let body: { id?: unknown; bezahlt?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON erwartet" }, { status: 400 });
  }
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || typeof body.bezahlt !== "boolean") {
    return NextResponse.json({ error: "id und bezahlt erforderlich" }, { status: 400 });
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const bezahlt_am = body.bezahlt ? new Date().toISOString() : null;
  const { error } = await supabase.from("kurs_anmeldungen").update({ bezahlt_am }).eq("id", id);
  if (error) {
    console.error("[case-study] bezahlt update failed", error.code, error.message);
    return NextResponse.json({ error: "Speichern fehlgeschlagen" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, bezahlt_am });
}
