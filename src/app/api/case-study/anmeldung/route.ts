import { after, NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email/smtp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Anmeldung für das Case-Seminar auf /CaseStudy.
// Speichert in public.kurs_anmeldungen (Service-Role, Tabelle ist nicht in
// src/types/database.ts, daher ungetypter Client) und schickt danach eine
// Benachrichtigung an die Kursleitung. Schlägt die Mail fehl, bleibt die
// Anmeldung gespeichert.

const KOHORTE = "2027-03";
const NOTIFY_TO = process.env.CASE_STUDY_NOTIFY_EMAIL || "martinamon@chello.at";

const CASES: Record<string, string> = {
  openai: "OpenAI", copilot: "Microsoft & GitHub", hf: "Hugging Face", meta: "Meta",
  work: "Hollywood & KI", uber: "Uber", airbnb: "Airbnb", hubspot: "HubSpot", osaro: "Osaro",
  mattel: "Mattel", bombas: "Bombas", stagwell: "Stagwell", brand: "Marken & KI",
  svb: "Silicon Valley Bank", ford: "Ford", mcd: "McDonald's", keurig: "Keurig",
  musk: "Tesla & SpaceX", adobe: "Adobe", norris: "Krankenhaus Boston",
};
const ROLLEN = new Set(["Studierende:r", "Führungskraft", "Andere"]);
const ORTE = new Set(["Wien", "Online", "Beides"]);
const TAGE = new Set(["Freitagabend", "Samstag", "Sonntag"]);
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON erwartet" }, { status: 400 });
  }

  const name = str(body.name, 120);
  const email = str(body.email, 200);
  const rolle = str(body.rolle, 40);
  const ort = str(body.ort, 20);
  const nachricht = str(body.nachricht, 2000) || null;
  const tage = Array.isArray(body.tage) ? body.tage.filter((t): t is string => typeof t === "string" && TAGE.has(t)) : [];
  const cases = Array.isArray(body.cases)
    ? [...new Set(body.cases.filter((c): c is string => typeof c === "string" && c in CASES))]
    : [];

  if (name.length < 2) return NextResponse.json({ error: "Name fehlt" }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "E-Mail ungültig" }, { status: 400 });
  if (!ROLLEN.has(rolle) || !ORTE.has(ort)) return NextResponse.json({ error: "Angaben ungültig" }, { status: 400 });
  if (cases.length !== 12) return NextResponse.json({ error: "Genau 12 Cases wählen" }, { status: 400 });
  if (body.einwilligung !== true) return NextResponse.json({ error: "Einwilligung fehlt" }, { status: 400 });

  const row = {
    kohorte: KOHORTE, name, email, rolle, ort, tage,
    case_lead: body.case_lead === true, cases, nachricht, einwilligung: true,
  };

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await supabase.from("kurs_anmeldungen").insert(row);
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "Bereits angemeldet" }, { status: 409 });
    console.error("[case-study] insert failed", error.code, error.message);
    return NextResponse.json({ error: "Speichern fehlgeschlagen" }, { status: 500 });
  }

  after(async () => {
    try {
      const { count } = await supabase
        .from("kurs_anmeldungen")
        .select("id", { count: "exact", head: true })
        .eq("kohorte", KOHORTE);
      const text = [
        `Neue Anmeldung zum Case-Seminar (Kohorte ${KOHORTE})`,
        count != null ? `Anmeldungen gesamt: ${count} von 16` : "",
        "",
        `Name: ${name}`,
        `E-Mail: ${email}`,
        `Ich bin: ${rolle}`,
        `Ort: ${ort}`,
        `Passende Tage: ${tage.join(", ") || "keine Angabe"}`,
        `Case Lead: ${row.case_lead ? "ja" : "nein"}`,
        "",
        "Gewählte Cases:",
        ...cases.map((c, i) => `${i + 1}. ${CASES[c]}`),
        nachricht ? `\nNachricht:\n${nachricht}` : "",
        "",
        "https://app.neuronic-automation.ai/CaseStudy",
      ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
      await sendEmail({ to: NOTIFY_TO, subject: `Case-Seminar: neue Anmeldung von ${name}`, text });
    } catch (e) {
      console.error("[case-study] notify mail failed", e);
    }
  });

  return NextResponse.json({ ok: true });
}
