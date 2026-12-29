import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone, isHardOptOutStatus } from "@/lib/phone";
import { generateTextHaiku } from "@/services/claude/client";
import { extractPreferenceTags } from "@/lib/sales/funnel-tags";
import type { Json } from "@/types/database";
import { analyzeApplicationCv } from "@/services/cv-analysis";
import { sendEmail } from "@/lib/email/smtp";
import { waitForCallOutcome } from "@/lib/sales/call-state";

export const maxDuration = 60;

// ─── Generic Funnel-Context-Builder ─────────────────────────────────────────
// Liest funnel_pages.blocks und mapped die User-Antworten auf benannte
// custom_fields-Keys. Komplett funnel-agnostisch — funktioniert für PV,
// Travel, Coaching, beliebige Funnels mit beliebiger Fragenanzahl.
//
// Output:
//   - per-Frage Key (slugified question_text oder optional content.field_key)
//   - funnel_summary: markdown-Bullet-Liste aller Q+A
//   - funnel_qa: strukturiertes Array für Tools/Analyzer
//   - lead_context: Claude-Haiku-generierter natürlicher Einzeiler

type QaItem = { question: string; answer: string; key: string };

function slugify(s: string): string {
  return s.toLowerCase()
    .replace(/[äÄ]/g, "ae").replace(/[öÖ]/g, "oe").replace(/[üÜ]/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
}

type FunnelPage = { page_order: number; blocks: unknown };

function buildFunnelContext(
  pages: FunnelPage[] | null,
  answers: Record<string, unknown> | null | undefined,
): { custom_fields: Record<string, string>; qa: QaItem[]; summary: string } {
  const out: Record<string, string> = {};
  const qa: QaItem[] = [];
  if (!pages || !answers) return { custom_fields: out, qa, summary: "" };

  for (const page of pages) {
    const blocks = (page.blocks as Array<Record<string, unknown>>) ?? [];
    // Wenn das Choice-Block selbst kein content.question hat, nutzen wir den
    // letzten Text-Block auf derselben Page als Fallback-Fragetext.
    let pageHeadingText: string | null = null;

    for (const block of blocks) {
      const blockType = block.type as string | undefined;
      const content = (block.content as Record<string, unknown>) ?? {};

      if (blockType === "text") {
        const t =
          (typeof content.headline === "string" && content.headline.trim()) ||
          (typeof content.content === "string" && content.content.trim()) ||
          "";
        if (t) pageHeadingText = t;
        continue;
      }

      const items = content.items as Array<{ label: string; value: string }> | undefined;
      if (!Array.isArray(items) || items.length === 0) continue;

      // Funnel-Player-Match: answers werden unter content.question oder
      // (falls leer) unter block.id abgelegt. Siehe funnel-player.tsx answerKey().
      const contentQuestion = typeof content.question === "string" ? content.question : "";
      const ansKey = contentQuestion || (block.id as string);

      // Display-Question für funnel_qa / lead_context
      const qText =
        contentQuestion.trim() ||
        pageHeadingText ||
        (typeof content.headline === "string" ? content.headline.trim() : "") ||
        `Frage ${qa.length + 1}`;

      const rawAnswer = answers[ansKey];
      const value = Array.isArray(rawAnswer) ? rawAnswer[0] : rawAnswer;
      if (typeof value !== "string") continue;

      const matched = items.find((it) => it.value === value);
      const label = (matched?.label ?? value).trim();

      const fieldKey = typeof content.field_key === "string" ? content.field_key.trim() : "";
      const key = fieldKey || slugify(qText);
      out[key] = label;
      qa.push({ question: qText, answer: label, key });

      pageHeadingText = null;
    }
  }

  const summary = qa.map((q) => `- ${q.question} → ${q.answer}`).join("\n");
  return { custom_fields: out, qa, summary };
}

// Recruiting funnel_responses-Resolver: walks pages.blocks (rekursiv durch
// box.content.children), baut value→label-Maps pro Frage UND pro block.id,
// und mapped die Antworten auf Labels. Antworten ohne Match bleiben raw.
function resolveAnswerLabels(
  pages: Array<{ blocks?: unknown }>,
  answers: Record<string, unknown>,
): Record<string, string[]> {
  const labelsByQuestion: Record<string, Record<string, string>> = {};
  const labelsByBlockId: Record<string, Record<string, string>> = {};

  const walk = (blocks: Array<{ id?: string; content?: Record<string, unknown> }>) => {
    for (const b of blocks ?? []) {
      const id = b.id;
      const content = (b.content ?? {}) as Record<string, unknown>;
      const question = typeof content.question === "string" ? content.question : "";
      const items = Array.isArray(content.items) ? (content.items as Array<{ value?: string; label?: string }>) : [];
      for (const it of items) {
        if (typeof it.value !== "string" || typeof it.label !== "string") continue;
        if (question) {
          if (!labelsByQuestion[question]) labelsByQuestion[question] = {};
          labelsByQuestion[question][it.value] = it.label;
        }
        if (id) {
          if (!labelsByBlockId[id]) labelsByBlockId[id] = {};
          labelsByBlockId[id][it.value] = it.label;
        }
      }
      const children = Array.isArray(content.children) ? (content.children as Array<{ id?: string; content?: Record<string, unknown> }>) : [];
      if (children.length) walk(children);
    }
  };

  for (const p of pages) {
    walk(((p.blocks ?? []) as Array<{ id?: string; content?: Record<string, unknown> }>));
  }

  const out: Record<string, string[]> = {};
  for (const [key, raw] of Object.entries(answers)) {
    const arr = Array.isArray(raw) ? (raw as unknown[]) : [raw];
    const map = labelsByQuestion[key] ?? labelsByBlockId[key] ?? {};
    out[key] = arr
      .filter((v) => typeof v === "string")
      .map((v) => map[v as string] ?? (v as string));
  }
  return out;
}

async function summarizeLeadContext(args: {
  firstName: string | null;
  programPitch: string | null;
  targetPersona: string | null;
  qa: QaItem[];
}): Promise<string> {
  if (args.qa.length === 0) return "";
  const prompt = `Fasse den Lead in EINEM natürlichen deutschen Satz zusammen (max 25 Wörter).
Beispiel-Stil: "Hausbesitzer mit Einfamilienhaus und Stromkosten über 150€"
Programm: ${args.programPitch ?? ""}
Zielpersona: ${args.targetPersona ?? ""}
Funnel-Antworten:
${args.qa.map((q) => `- ${q.question}: ${q.answer}`).join("\n")}

Antworte NUR mit dem Satz, keine Anführungszeichen, keine Einleitung.`;
  try {
    const res = await generateTextHaiku(prompt, 120);
    return res.trim().replace(/^["']|["']$/g, "");
  } catch (e) {
    console.error("[apply/sales] lead_context summarization failed:", e);
    const labels = args.qa.map((q) => q.answer).join(", ");
    return args.firstName ? `${args.firstName}: ${labels}` : labels;
  }
}

// Antworten für die interne Benachrichtigungs-Mail: jede Frage mit der
// gewählten Antwort (Labels statt Roh-Values), auch Freitext-Felder.
// Antwort-Keys sind content.question oder block.id (siehe funnel-player
// answerKey()); für block.ids suchen wir einen lesbaren Titel im Block.
async function loadAnswerLinesForEmail(
  supabase: ReturnType<typeof createAdminClient>,
  funnelId: string,
  answers: Record<string, unknown> | null | undefined,
): Promise<string[]> {
  if (!answers || Object.keys(answers).length === 0) return [];
  try {
    const { data: pages } = await supabase
      .from("funnel_pages")
      .select("blocks")
      .eq("funnel_id", funnelId)
      .order("page_order");
    const pageList = (pages ?? []) as Array<{ blocks?: unknown }>;
    const resolved = resolveAnswerLabels(pageList, answers);

    const titleById: Record<string, string> = {};
    const walk = (blocks: Array<{ id?: string; content?: Record<string, unknown> }>) => {
      for (const b of blocks ?? []) {
        const c = (b.content ?? {}) as Record<string, unknown>;
        const title = [c.question, c.label, c.headline, c.placeholder]
          .find((v): v is string => typeof v === "string" && v.trim().length > 0);
        if (b.id && title) titleById[b.id] = title.trim();
        if (Array.isArray(c.children)) walk(c.children as Array<{ id?: string; content?: Record<string, unknown> }>);
      }
    };
    for (const p of pageList) walk((p.blocks ?? []) as Array<{ id?: string; content?: Record<string, unknown> }>);

    const clean = (v: string) => v.replace(/[\r\n]+/g, " ").trim().slice(0, 500);
    return Object.entries(resolved)
      .filter(([, vals]) => vals.some((v) => v.trim()))
      .map(([key, vals]) => `${clean(titleById[key] ?? key)}: ${vals.map(clean).filter(Boolean).join(", ")}`);
  } catch (err) {
    console.error("[apply/notify] Antworten für Mail nicht ladbar:", err);
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();

    const body = await req.json();
    const {
      funnel_id,
      job_id,
      sales_program_id,
      name,
      email,
      cv_url,
      cv_file_name,
      answers,
    } = body;
    // Normalize phone: replace leading 00 with + (e.g. 004367... → +4367...)
    const phone = body.phone ? String(body.phone).replace(/^00/, "+") : body.phone;
    // KI-Anruf-Einwilligung (zweite Pflicht-Checkbox am contact_form-Block).
    // Vom funnel-player gesendet als body.ai_consent_given (boolean).
    const ai_consent_given = body.ai_consent_given === true;
    // Datenschutz-Consent (Pflicht-Checkbox). Vom funnel-player als
    // body.consent_given gesendet. Server-seitiges Gate (vorher nur clientseitig
    // im funnel-player validiert → umgehbar). Test-Mode ist ausgenommen.
    const consent_given = body.consent_given === true;

    if (!funnel_id || !name || !email) {
      return NextResponse.json({ error: "Pflichtfelder fehlen (funnel_id, name, email)" }, { status: 400 });
    }
    if (!job_id && !sales_program_id) {
      return NextResponse.json({ error: "Weder job_id noch sales_program_id gesetzt" }, { status: 400 });
    }
    // DSGVO: Ohne dokumentierte Einwilligung kein Speichern + kein Call.
    // Gilt für beide Pipelines. Test-Mode (Operator-Tests) ausgenommen.
    if (!consent_given) {
      return NextResponse.json(
        { error: "Einwilligung fehlt — bitte Datenschutz-Checkbox bestätigen." },
        { status: 422 },
      );
    }

    // Funnel-Name für die Notification-Email laden — beide Branches brauchen ihn.
    // Fail-soft: wenn Lookup scheitert, fallback auf "Unbekannter Funnel".
    let funnelName = "Unbekannter Funnel";
    try {
      const { data: f } = await supabase
        .from("funnels")
        .select("name, status, job_id, sales_program_id")
        .eq("id", funnel_id)
        .single();
      if (!f || f.status !== "active") {
        return NextResponse.json({ error: "Aktiver Funnel nicht gefunden" }, { status: 404 });
      }
      if (f.job_id !== (job_id ?? null) || f.sales_program_id !== (sales_program_id ?? null)) {
        return NextResponse.json({ error: "Funnel-Ziel stimmt nicht mit der Anfrage ueberein" }, { status: 422 });
      }
      funnelName = f.name;
    } catch { /* ignore — Notification soll Submit nicht blockieren */ }

    // ─── Sales-Branch ────────────────────────────────────────────────────────
    if (sales_program_id) {
      const response = await handleSalesSubmission({
        supabase,
        funnel_id,
        sales_program_id,
        ai_consent_given,
        name,
        email,
        rawPhone: phone,
        answers,
        origin: req.nextUrl.origin,
      });
      // Notification (fire-and-forget via after — survival auf Vercel).
      // Auch bei test_mode aktiv, damit der Operator beim Testen sieht ob
      // alles durchläuft.
      if (response.status >= 200 && response.status < 300) {
        const result = (await response.clone().json()) as { call?: CallResult | null; sales_lead_id?: string };
        after(async () => {
          // Ein Startfehler (z.B. Telefonie-Konto gesperrt) steht erst einige
          // Sekunden nach der Übergabe fest. Die Mail wartet darauf, damit sie
          // nicht "gestartet" meldet, obwohl nie ein Anruf rausging.
          let callState = result.call?.state ?? null;
          if (result.call?.state === "starting") {
            const outcome = await waitForCallOutcome(supabase, result.call.id);
            if (outcome === "failed") callState = "failed";
          }
          await notifyFunnelSubmit({
            funnel_name: funnelName,
            person_name: name,
            phone: phone || "",
            email,
            answer_lines: await loadAnswerLinesForEmail(supabase, funnel_id, answers),
            side: "sales",
            call: callState,
            link: `${req.nextUrl.origin}/sales/leads/${result.sales_lead_id}`,
          });
        });
      }
      return response;
    }

    // ─── Recruiting-Branch (unverändert) ─────────────────────────────────────
    // 1. Always create a new applicant — same email can apply multiple times with different names
    let pendingUploadId: string | null = null;
    if (cv_url) {
      const cvPath = typeof cv_url === "string" ? cv_url.match(/^\/api\/cvs\/(.+)$/)?.[1] : null;
      if (!cvPath) return NextResponse.json({ error: "Ungueltige CV-Referenz" }, { status: 422 });
      const { data: pendingUpload } = await supabase.from("pending_cv_uploads")
        .select("id").eq("storage_path", cvPath).eq("funnel_id", funnel_id)
        .is("claimed_at", null).maybeSingle();
      if (!pendingUpload) return NextResponse.json({ error: "CV-Upload ist ungueltig oder bereits verwendet" }, { status: 422 });
      pendingUploadId = pendingUpload.id;
    }

    const { data: newApplicant, error: insertErr } = await supabase
      .from("applicants")
      .insert({
        full_name: name,
        email,
        phone: phone || null,
        cv_file_url: cv_url || null,
        cv_file_name: cv_file_name || null,
        // 3-Feld-Consent (gespiegelt von sales_leads). consent_given wird oben
        // server-seitig erzwungen (422 wenn false, außer test_mode).
        consent_given: true,
        consent_source: "funnel_checkbox",
        consent_given_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (insertErr || !newApplicant) {
      return NextResponse.json({ error: insertErr?.message ?? "Bewerber konnte nicht gespeichert werden" }, { status: 500 });
    }
    const applicantId = newApplicant.id;
    if (pendingUploadId) {
      await supabase.from("pending_cv_uploads")
        .update({ claimed_at: new Date().toISOString() })
        .eq("id", pendingUploadId).is("claimed_at", null);
    }

    // 2a. Funnel-Pages laden, um value→label zu resolven. Antworten werden als
    // Item-Labels gespeichert, nicht als Roh-Values. Sales-Branch macht das
    // schon via buildFunnelContext; Recruiting hat es bisher übersprungen, was
    // im Applicant-Detail zu unleserlichen "berufsausbildung"-Strings führte.
    const { data: funnelPagesForLabels } = await supabase
      .from("funnel_pages")
      .select("blocks")
      .eq("funnel_id", funnel_id)
      .order("page_order");
    const resolvedAnswers = resolveAnswerLabels(
      (funnelPagesForLabels ?? []) as Array<{ blocks?: unknown }>,
      (answers ?? {}) as Record<string, unknown>,
    );

    // KI-Anruf-Einwilligung als Audit-Record in funnel_responses persistieren
    // (DSGVO / EU AI Act Art. 50). Wir speichern given/timestamp/text exakt
    // wie im Sales-Branch — identisches JSONB-Shape, damit Audit-Tools beide
    // Pipelines gleich auswerten können.
    const aiConsentTextShown = extractAiConsentText(
      (funnelPagesForLabels ?? []) as Array<{ blocks?: unknown }>,
    );
    const funnelResponsesWithConsent: Record<string, unknown> = { ...resolvedAnswers };
    if (aiConsentTextShown) {
      funnelResponsesWithConsent.ai_consent = {
        given: ai_consent_given,
        timestamp: new Date().toISOString(),
        text: aiConsentTextShown,
      };
    }

    // 2b. Create new application (fresh applicant → no unique constraint conflict)
    const { data: newApplication, error: appicErr } = await supabase.from("applications").insert({
      applicant_id: applicantId,
      job_id,
      funnel_id,
      funnel_responses: funnelResponsesWithConsent as Json,
      source: "direct",
    }).select("id").single();

    if (appicErr || !newApplication) {
      return NextResponse.json({ error: appicErr?.message ?? "Bewerbung konnte nicht gespeichert werden" }, { status: 500 });
    }
    const applicationId = newApplication.id;

    if (!applicationId) {
      return NextResponse.json({ error: "Bewerbungs-ID fehlt" }, { status: 500 });
    }

    // Notification (fire-and-forget via after — survival auf Vercel).
    // Auch bei test_mode aktiv, damit der Operator beim Testen sieht ob
    // alles durchläuft.
    after(async () => notifyFunnelSubmit({
      funnel_name: funnelName,
      person_name: name,
      phone: phone || "",
      email,
      answer_lines: await loadAnswerLinesForEmail(supabase, funnel_id, answers),
      side: "recruiting",
      call: null,
      link: `${req.nextUrl.origin}/applicants/${applicationId}`,
    }));
    after(async () => {
      const result = await analyzeApplicationCv(applicationId);
      if (!result.ok) console.error("[apply] CV analysis failed:", result.error);
    });

    // Return application_id so client can trigger CV analysis in a separate request
    return NextResponse.json({ success: true, application_id: applicationId });

  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[apply] uncaught error:", e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// ─── Sales-Branch: Lookup-or-Update auf (sales_program_id, phone) ────────────
// Terminalstatus wird nie auf 'new' zurückgesetzt → verhindert Re-Engage.

type SupabaseAdmin = ReturnType<typeof createAdminClient>;

async function handleSalesSubmission(args: {
  supabase: SupabaseAdmin;
  funnel_id: string;
  sales_program_id: string;
  ai_consent_given: boolean;
  name: string;
  email: string;
  rawPhone: string | null;
  answers: Record<string, unknown> | undefined;
  origin: string;
}): Promise<NextResponse> {
  const { supabase, funnel_id, sales_program_id, name, email, rawPhone, answers, origin } = args;

  const normalizedPhone = normalizePhone(rawPhone);
  if (!normalizedPhone) {
    return NextResponse.json({ error: "Telefonnummer ungültig oder fehlt (Sales-Funnel)" }, { status: 400 });
  }
  // Test mode: append a unique suffix so the (sales_program_id, phone) unique constraint
  // never matches an existing row → fresh INSERT every submission. The suffix breaks E.164
  // format on purpose so accidental dialing fails loudly. We also force source="test" and
  // skip auto-dial below.

  // Program + funnel_pages parallel laden
  const [{ data: program, error: programErr }, { data: pagesRaw }] = await Promise.all([
    supabase
      .from("sales_programs")
      .select("id, auto_dial, product_pitch, target_persona, program_type, call_strategy")
      .eq("id", sales_program_id)
      .single(),
    supabase
      .from("funnel_pages")
      .select("page_order, blocks")
      .eq("funnel_id", funnel_id)
      .order("page_order"),
  ]);
  if (programErr || !program) {
    return NextResponse.json({ error: "Sales-Program nicht gefunden" }, { status: 404 });
  }

  // Existing Lead? (Skip lookup in test mode — phone suffix makes collision impossible)
  const { data: existing } = await supabase
        .from("sales_leads")
        .select("id, status, funnel_responses, custom_fields")
        .eq("sales_program_id", sales_program_id)
        .eq("phone", normalizedPhone)
        .maybeSingle();

  const nowIso = new Date().toISOString();
  const [firstName, ...lastParts] = name.trim().split(/\s+/);
  const lastName = lastParts.join(" ") || null;

  // Generischer Funnel-Context — kein use-case-spezifischer Code.
  const ctx = buildFunnelContext(pagesRaw as FunnelPage[] | null, answers ?? {});
  const lead_context = await summarizeLeadContext({
    firstName: firstName || null,
    programPitch: program.product_pitch ?? null,
    targetPersona: program.target_persona ?? null,
    qa: ctx.qa,
  });
  const funnelCustomFields: Record<string, unknown> = {
    ...ctx.custom_fields,            // pro-Frage Keys
    funnel_summary: ctx.summary,      // markdown bullet list
    funnel_qa: ctx.qa,                // structured array
    lead_context,                     // 1-Satz natural-language hook
  };

  // KI-Anruf-Einwilligung als separates Audit-Record persistieren (DSGVO /
  // EU AI Act Art. 50). Wir speichern:
  //   - given: Boolean (Ja-Klick im Funnel)
  //   - timestamp: ISO-Datum vom Submit
  //   - text: Exakter Wortlaut der Checkbox die der User gesehen hat
  // Nur speichern wenn der Funnel überhaupt eine KI-Consent-Checkbox hatte.
  const aiConsentTextShown = extractAiConsentText(pagesRaw as Array<{ blocks?: unknown }> | null);
  if (aiConsentTextShown) {
    funnelCustomFields.ai_consent = {
      given: args.ai_consent_given,
      timestamp: nowIso,
      text: aiConsentTextShown,
    };
  }

  // Product-Finder: Funnel-Antworten → Preference-Tags via call_strategy.matching.funnel_tag_map.
  // Tags landen auf custom_fields.preference_tags. Andere program_types ignorieren das Feld.
  if (program.program_type === "product_finder") {
    const callStrategy = (program.call_strategy ?? {}) as Record<string, unknown>;
    const matchingCfg = (callStrategy.matching ?? {}) as {
      funnel_tag_map?: Record<string, Record<string, string>>;
    };
    if (matchingCfg.funnel_tag_map) {
      const preference_tags = extractPreferenceTags(answers ?? {}, matchingCfg.funnel_tag_map);
      if (preference_tags.length > 0) {
        funnelCustomFields.preference_tags = preference_tags;
      }
    }
  }

  if (existing) {
    // Nur HARD-Opt-Out (not_interested + do_not_call) preserven. "contacted"
    // und "meeting_booked" sind soft-terminal → Funnel-Resubmit darf re-aktivieren.
    const preserveStatus = isHardOptOutStatus(existing.status);
    const mergedResponses = {
      ...(existing.funnel_responses as Record<string, unknown>),
      ...(answers ?? {}),
    };
    const mergedCustomFields = {
      ...((existing.custom_fields as Record<string, unknown>) ?? {}),
      ...funnelCustomFields, // neueste Funnel-Antworten gewinnen
    };

    await supabase
      .from("sales_leads")
      .update({
        // Name + Email: bei Re-Submission den frischen Funnel-Eintrag gewinnen
        // lassen. User-explicite Eingabe ist authoritativ. Operator-UI-Edits
        // werden so überschrieben — falls das problematisch wird, später ein
        // "manual_override"-Flag auf der Tabelle einführen.
        first_name: firstName || null,
        last_name: lastName,
        full_name: name,
        email: email || null,
        funnel_responses: mergedResponses as NonNullable<Json>,
        custom_fields: mergedCustomFields as NonNullable<Json>,
        consent_given: true,
        consent_source: "funnel_checkbox",
        consent_timestamp: nowIso,
        updated_at: nowIso,
        ...(preserveStatus ? {} : { status: "new" }),
      })
      .eq("id", existing.id);

    // Auto-Dial NUR wenn Status nicht terminal (sonst würden wir einen "not_interested"-
    // Lead erneut anrufen, nur weil er das Formular nochmal ausgefüllt hat).
    // Auf das Ergebnis warten: der Funnel darf "dein Handy klingelt gleich"
    // nur anzeigen, wenn der Anruf wirklich gestartet wurde.
    let call: CallResult | null = program.auto_dial ? { state: "blocked" } : null;
    if (!preserveStatus && program.auto_dial) {
      call = await triggerSalesCall(origin, existing.id);
    }

    return NextResponse.json({
      success: true,
      sales_lead_id: existing.id,
      action: preserveStatus ? "updated_terminal" : "updated",
      call,
    });
  }

  // Neu
  const { data: created, error: insertErr } = await supabase
    .from("sales_leads")
    .insert({
      sales_program_id,
      phone: normalizedPhone,
      first_name: firstName || null,
      last_name: lastName,
      full_name: name,
      email: email || null,
      source: "funnel",
      source_ref: funnel_id,
      funnel_responses: (answers ?? {}) as NonNullable<Json>,
      custom_fields: funnelCustomFields as NonNullable<Json>,
      consent_given: true,
      consent_source: "funnel_checkbox",
      consent_timestamp: nowIso,
    })
    .select("id")
    .single();

  if (insertErr) {
    // Race: zwischen Select und Insert kam ein Parallel-Submit — retry als Update
    if ((insertErr as { code?: string }).code === "23505") {
      const { data: raceExisting } = await supabase
        .from("sales_leads")
        .select("id, status, funnel_responses, custom_fields")
        .eq("sales_program_id", sales_program_id)
        .eq("phone", normalizedPhone)
        .single();
      if (raceExisting) {
        const merged = {
          ...(raceExisting.funnel_responses as Record<string, unknown>),
          ...(answers ?? {}),
        };
        const mergedCf = {
          ...((raceExisting.custom_fields as Record<string, unknown>) ?? {}),
          ...funnelCustomFields,
        };
        await supabase
          .from("sales_leads")
          .update({
            funnel_responses: merged as NonNullable<Json>,
            custom_fields: mergedCf as NonNullable<Json>,
            consent_timestamp: nowIso,
            updated_at: nowIso,
          })
          .eq("id", raceExisting.id);
        return NextResponse.json({
          success: true,
          sales_lead_id: raceExisting.id,
          action: "updated_race",
        });
      }
    }
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }
  if (!created) {
    return NextResponse.json({ error: "Sales-Lead konnte nicht gespeichert werden" }, { status: 500 });
  }

  // Auto-Dial läuft AUCH im test_mode — Sinn des test_mode ist ja gerade
  // die Call-Pipeline gegen den eigenen Anschluss zu testen ohne dass
  // die (sales_program_id, phone)-Unique-Constraint oder ein alter
  // "not_interested"-Status im Weg stehen (siehe phoneToUse-Suffix +
  // existing=null oben). Nur die Program-Config kann Dialing abstellen.
  const call = program.auto_dial ? await triggerSalesCall(origin, created.id) : null;

  return NextResponse.json({
    success: true,
    sales_lead_id: created.id,
    action: "created",
    call,
  });
}

// Auto-Dial geht über /api/sales/trigger-call, NICHT direkt zu n8n. Grund:
// trigger-call baut den vollständigen vapi_payload (System-Prompt, FirstMessage,
// variableValues mit custom_fields). n8n erwartet diesen Payload — ohne ihn fällt
// der Vapi-API-Call still aus (Lead bleibt "new", kein Call).
//
// Ergebnis geht an den Funnel-Player:
//   starting = an n8n übergeben, Player fragt /api/apply/call-status ab
//   failed   = kein Anruf gestartet
//   blocked  = diese Nummer wird nicht angerufen (Opt-Out / fehlende Einwilligung)
type CallResult = { state: "starting"; id: string } | { state: "failed" | "blocked" };

async function triggerSalesCall(origin: string, sales_lead_id: string): Promise<CallResult> {
  // Internal server-to-server fetch from public /api/apply route — kein User-
  // Session vorhanden. Wir authentifizieren via X-N8N-Secret (siehe
  // requireWriterOrN8n im Target-Endpoint).
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[apply/sales] N8N_WEBHOOK_SECRET not set — cannot auto-dial");
    return { state: "failed" };
  }
  try {
    const res = await fetch(`${origin}/api/sales/trigger-call`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Webhook-Secret": secret },
      body: JSON.stringify({ sales_lead_id }),
    });
    const data = (await res.json().catch(() => null)) as { sales_call_id?: string; error?: string } | null;
    // 409 = es läuft schon ein Anruf an diese Nummer → dessen Status verfolgen
    if ((res.ok || res.status === 409) && data?.sales_call_id) {
      return { state: "starting", id: data.sales_call_id };
    }
    console.error("[apply/sales] trigger-call rejected:", res.status, data?.error);
    return { state: res.status === 403 ? "blocked" : "failed" };
  } catch (err) {
    console.error("[apply/sales] trigger-call failed:", err);
    return { state: "failed" };
  }
}

// Liest den exakten Wortlaut der KI-Anruf-Einwilligungs-Checkbox aus den
// funnel_pages.blocks. Wird beim Submit in custom_fields/funnel_responses
// gespeichert (Audit-Trail für DSGVO / EU AI Act Art. 50). Wenn kein
// contact_form-Block mit ai_consent_text existiert → null = keine Speicherung.
function extractAiConsentText(pages: Array<{ blocks?: unknown }> | null): string | null {
  if (!pages) return null;
  for (const p of pages) {
    const blocks = Array.isArray(p.blocks) ? (p.blocks as Array<{ type?: string; content?: Record<string, unknown> }>) : [];
    for (const b of blocks) {
      if (b.type === "contact_form" && typeof b.content?.ai_consent_text === "string") {
        const t = (b.content.ai_consent_text as string).trim();
        if (t.length > 0) return t;
      }
    }
  }
  return null;
}

// Interne Benachrichtigung nach einem Funnel-Submit. Geht direkt per SMTP raus,
// damit die Mail auch ankommt, wenn der n8n-Server steht. Nur wenn SMTP
// scheitert, wird der alte n8n-Workflow versucht. Fail-soft: der Submit ist
// zu diesem Zeitpunkt schon gespeichert.
//
// Empfänger: FUNNEL_NOTIFY_EMAIL, sonst BOOKING_NOTIFY_EMAIL, sonst das
// Absender-Postfach selbst (SMTP_USER). Die Mail enthält alle Funnel-Eingaben.
async function notifyFunnelSubmit(payload: {
  funnel_name: string;
  person_name: string;
  phone: string;
  email: string;
  answer_lines: string[];
  side: "sales" | "recruiting";
  call: CallResult["state"] | null;
  link: string;
}): Promise<void> {
  const oneLine = (v: string) => v.replace(/[\r\n]+/g, " ").trim();
  const callText = {
    starting: "gestartet",
    failed: "NICHT gestartet (Störung im Anrufsystem) – bitte selbst zurückrufen",
    blocked: "nicht gestartet (Nummer gesperrt oder Einwilligung fehlt)",
  };
  const to =
    process.env.FUNNEL_NOTIFY_EMAIL?.trim() ||
    process.env.BOOKING_NOTIFY_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim();
  const subject = oneLine(`${payload.call === "failed" ? "Anruf fehlgeschlagen – " : ""}Neue Anfrage: ${payload.funnel_name}`);
  const text = [
    `Name: ${oneLine(payload.person_name)}`,
    `Telefon: ${payload.phone || "–"}`,
    `E-Mail: ${oneLine(payload.email)}`,
    `Funnel: ${payload.funnel_name}`,
    ...(payload.call ? [`KI-Anruf: ${callText[payload.call]}`] : []),
    "",
    "Eingaben im Funnel:",
    ...(payload.answer_lines.length > 0 ? payload.answer_lines.map((l) => `- ${l}`) : ["- (keine weiteren Angaben)"]),
    "",
    `Details: ${payload.link}`,
  ].join("\n");
  try {
    if (!to) throw new Error("kein Empfänger konfiguriert");
    await sendEmail({ to, subject, text });
    return;
  } catch (err) {
    console.error("[apply/notify] SMTP-Versand fehlgeschlagen, versuche n8n:", err);
  }

  const n8nBase = process.env.N8N_BASE_URL?.trim();
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
  if (!n8nBase) return;
  try {
    const res = await fetch(`${n8nBase}/webhook/funnel-submit-notify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { "X-Webhook-Secret": secret } : {}),
      },
      // Dieselbe fertige Mail wie oben; n8n versendet sie nur (Webhook verlangt das Secret).
      body: JSON.stringify({
        to: to ?? null,
        subject,
        text,
        funnel_name: payload.funnel_name,
        person_name: payload.person_name,
        phone: payload.phone,
        side: payload.side,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("[apply/notify] n8n antwortete mit", res.status);
  } catch (err) {
    console.error("[apply/notify] notification webhook failed:", err);
  }
}
