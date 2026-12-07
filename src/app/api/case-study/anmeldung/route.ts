import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email/smtp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Anmeldung für das Case-Seminar auf /CaseStudy.
// Speichert in public.kurs_anmeldungen (Service-Role, Tabelle ist nicht in
// src/types/database.ts, daher ungetypter Client) und schickt danach eine
// Benachrichtigung an die Kursleitung und eine Bestätigung an die angemeldete
// Person. Schlägt eine Mail fehl, bleibt die Anmeldung gespeichert; die Antwort
// meldet notified/confirmed.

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
  const utm = (body.utm && typeof body.utm === "object" ? body.utm : {}) as Record<string, unknown>;
  const utm_source = str(utm.source, 100) || null;
  const utm_medium = str(utm.medium, 100) || null;
  const utm_campaign = str(utm.campaign, 100) || null;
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
    utm_source, utm_medium, utm_campaign,
  };

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  let { error } = await supabase.from("kurs_anmeldungen").insert(row);
  // Fallback, solange die UTM-Spalten (Migration 20261207) noch fehlen.
  if (error?.code === "PGRST204") {
    const { utm_source: _s, utm_medium: _m, utm_campaign: _c, ...legacy } = row;
    void _s; void _m; void _c;
    ({ error } = await supabase.from("kurs_anmeldungen").insert(legacy));
  }
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "Bereits angemeldet" }, { status: 409 });
    console.error("[case-study] insert failed", error.code, error.message);
    return NextResponse.json({ error: "Speichern fehlgeschlagen" }, { status: 500 });
  }

  const { count } = await supabase
    .from("kurs_anmeldungen")
    .select("id", { count: "exact", head: true })
    .eq("kohorte", KOHORTE);
  const caseList = cases.map((c, i) => `${i + 1}. ${CASES[c]}`);
  const tageText = tage.join(", ") || "keine Angabe";

  const notifyText = [
    `Neue Anmeldung zum Case-Seminar (Kohorte ${KOHORTE})`,
    count != null ? `Anmeldungen gesamt: ${count} von 10 (Start ab 6)` : null,
    "",
    `Name: ${name}`,
    `E-Mail: ${email}`,
    `Ich bin: ${rolle}`,
    `Ort: ${ort}`,
    `Passende Tage: ${tageText}`,
    `Case Lead: ${row.case_lead ? "ja" : "nein"}`,
    `Kampagne: ${utm_campaign ?? "ohne (direkt)"}`,
    "",
    "Gewählte Cases:",
    ...caseList,
    ...(nachricht ? ["", "Nachricht:", nachricht] : []),
    "",
    "https://app.neuronic-automation.ai/CaseStudy",
  ].filter((l) => l !== null).join("\n");

  const confirmText = [
    `Hallo ${name},`,
    "",
    "danke für deine Anmeldung zum Case-Seminar „Silicon Valley am Diskussionstisch“. Deine Angaben sind gespeichert:",
    "",
    `Ort: ${ort === "Beides" ? "Wien oder online, beides passt" : ort}`,
    `Passende Tage: ${tageText}`,
    `Case Lead: ${row.case_lead ? "ja, gern" : "eher nicht"}`,
    "",
    "Deine 12 Cases (zählen als deine Stimmen):",
    ...caseList,
    "",
    "Wie es weitergeht: Der Kurs startet ab März 2027. Sobald die Kohorte steht, melde ich mich mit Ort, Tag und dem Link zum HBR-Coursepack. Als Teil der Founding Cohort zahlst du 690 € für alle 12 Termine, das Case-Material kommt dazu. Die erste Kohorte startet mit 6 bis 10 Teilnehmenden.",
    "",
    "Fragen? Antworte einfach an office@neuronic-automation.ai oder ruf an: +43 677 63165057.",
    "",
    "Viele Grüße",
    "Neuronic Automation",
    "https://app.neuronic-automation.ai/CaseStudy",
  ].join("\n");

  const send = async (label: string, to: string, subject: string, text: string) => {
    try {
      await sendEmail({ to, subject, text });
      return true;
    } catch (e) {
      console.error(`[case-study] ${label} mail failed`, e instanceof Error ? e.message : e);
      return false;
    }
  };
  const [notified, confirmed] = await Promise.all([
    send("notify", NOTIFY_TO, `Case-Seminar: neue Anmeldung von ${name}`, notifyText),
    send("confirm", email, "Deine Anmeldung zum Case-Seminar", confirmText),
  ]);

  return NextResponse.json({ ok: true, notified, confirmed });
}
