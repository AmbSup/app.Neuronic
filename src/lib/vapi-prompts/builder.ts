import { consentGateBlock, pickBasePromptHeader } from "./base-prompt";
import { genericUseCase } from "./use-cases/generic";
import { recruitingUseCase } from "./use-cases/recruiting";
import { realEstateUseCase } from "./use-cases/real_estate";
import { coachingUseCase } from "./use-cases/coaching";
import { ecommerceHightickedUseCase } from "./use-cases/ecommerce_highticket";
import { handwerkUseCase } from "./use-cases/handwerk";
import { productFinderUseCase } from "./use-cases/product_finder";
import { productFinderEnUseCase } from "./use-cases/product_finder_en";
import type { SalesProgramType } from "./schemas";
import type { PromptVariables, UseCaseTemplate } from "./types";

// Language-aware lookup: keys sind "${program_type}:${language}".
// Fallback-Kaskade in pickTemplate(): exact lang → de-default → genericUseCase.
// Damit z.B. ein neues product_finder:fr ohne Code-Change auf product_finder:de
// fällt bis eine fr-Variante angelegt wird.
const templatesByTypeAndLang: Record<string, UseCaseTemplate> = {
  "generic:de": genericUseCase,
  "recruiting:de": recruitingUseCase,
  "real_estate:de": realEstateUseCase,
  "coaching:de": coachingUseCase,
  "ecommerce_highticket:de": ecommerceHightickedUseCase,
  "handwerk:de": handwerkUseCase,
  "product_finder:de": productFinderUseCase,
  "product_finder:en": productFinderEnUseCase,
};

function pickTemplate(programType: SalesProgramType, language: string): UseCaseTemplate {
  return templatesByTypeAndLang[`${programType}:${language}`]
    ?? templatesByTypeAndLang[`${programType}:de`]
    ?? genericUseCase;
}

// Einfacher Mustache-ähnlicher {{variable}}-Replacer. Unbekannte Variablen
// werden durch "" ersetzt, damit keine {{…}}-Literale im Prompt landen.
export function interpolate(template: string, vars: Partial<PromptVariables>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, rawKey: string) => {
    // Unterstützt {{foo}} und {{custom_fields.foo}} (punkt-pfad in custom_fields_json)
    if (rawKey.startsWith("custom_fields.")) {
      try {
        const obj = JSON.parse(vars.custom_fields_json ?? "{}") as Record<string, unknown>;
        const field = rawKey.slice("custom_fields.".length);
        const val = obj[field];
        return val == null ? "" : String(val);
      } catch {
        return "";
      }
    }
    const val = (vars as Record<string, unknown>)[rawKey];
    if (val == null) return "";
    return String(val);
  });
}

// Strategie-Block, der zwischen Use-Case-Body und Context eingehängt wird.
// Rendert pro Sektion nur, wenn der entsprechende Var-Wert nicht leer ist —
// damit alte Programs ohne Strategie-Felder nicht plötzlich leere Headlines
// im Prompt sehen.
function buildStrategyBlock(vars: Partial<PromptVariables>): string {
  const sections: string[] = [];

  if (vars.hook_one_liner?.trim()) {
    sections.push(`**Hook (zum Einsatz, wenn Aufmerksamkeit nachlässt):** ${vars.hook_one_liner}`);
  }
  if (vars.pain_points_block?.trim()) {
    sections.push(`**Pain Points, die wir lösen:**\n${vars.pain_points_block}`);
  }
  if (vars.discovery_questions_block?.trim()) {
    sections.push(
      `**Discovery-Fragen — WORTGETREU stellen, in EXAKT dieser Reihenfolge, BEVOR du in den Pitch gehst.**\n` +
      `Paraphrasieren ist verboten. Eine Frage pro Turn, dann SCHWEIGEN bis der Lead antwortet (≥3 Sekunden Pause). Niemals zwei Fragen aneinanderhängen.\n\n` +
      `${vars.discovery_questions_block}\n\n` +
      `Wenn der Lead schon ohne Aufforderung Pain-Points nennt: nicke kurz an ("Verstehe."), dann nächste Frage. Niemals den Lead unterbrechen.`,
    );
  }
  if (vars.disqualification_criteria?.trim()) {
    const action = vars.on_disqualify === "redirect_resource"
      ? `→ höflich verabschieden + Fallback-Ressource per SMS senden${vars.fallback_resource_url ? ` (${vars.fallback_resource_url})` : ""}`
      : vars.on_disqualify === "hangup"
        ? "→ höflich verabschieden + Call beenden"
        : "→ höflich verabschieden";
    sections.push(`**Disqualifikation:** Wenn ${vars.disqualification_criteria} ${action}`);
  }
  if (vars.top_objections_block?.trim()) {
    sections.push(`**Häufige Einwände + deine Antwort:**\n${vars.top_objections_block}`);
  }
  if (vars.success_definition?.trim()) {
    sections.push(`**Erfolgs-Definition (was du erreichen sollst):** ${vars.success_definition}`);
  }
  if (vars.urgency_trigger?.trim()) {
    sections.push(`**Verknappung / Dringlichkeit (warum JETZT handeln):** ${vars.urgency_trigger}\n\nNutze diesen Trigger SUBTIL bei der Termin-Vereinbarung — nicht aufdringlich. Z.B.: "Übrigens, ${vars.urgency_trigger} — daher empfehle ich, den Termin zeitnah zu legen."`);
  }
  if (vars.verbal_commitment_required) {
    sections.push(`**Verbale Bestätigung:** Vor jedem Termin EXPLIZIT eine "Ja"-Bestätigung einholen — nicht nur Kopfnicken oder "klingt gut".`);
  }
  if (vars.tone_formality || vars.tone_warmth) {
    const parts: string[] = [];
    if (vars.tone_formality) parts.push(vars.tone_formality === "formell" ? "formell (Sie-Form, gewählte Wortwahl)" : "locker (Sie-Form bleibt, aber persönlicher Ton)");
    if (vars.tone_warmth) parts.push(vars.tone_warmth === "warm" ? "warm (emotional spiegeln, Empathie zeigen)" : "sachlich (faktenfokussiert, wenig emotionale Spiegelung)");
    sections.push(`**Tonalität:** ${parts.join(" + ")}`);
  }

  if (sections.length === 0) return "";
  return `\n\n## Sales-Strategie\n\n${sections.join("\n\n")}\n`;
}

// Calendar-Block — instruiert den Assistant über den Cal.com-Buchungs-Flow.
// Wird nur eingehängt, wenn das Program eine Cal.com-Konfiguration hat (sonst
// fällt der Assistant zurück auf nur "Ich schicke Ihnen den Buchungslink per SMS").
export function buildCalendarBlock(vars: Partial<PromptVariables>): string {
  const hasCal = Boolean(vars.cal_username && vars.cal_event_type_slug);
  if (!hasCal) {
    if (vars.booking_link) {
      return `\n\n## Termin-Vereinbarung\n\nWenn der Lead einen Termin möchte, rufe \`send_booking_link\` auf — das Tool sendet ihm den Buchungslink per SMS. Sage verbal: "Ich habe Ihnen den Buchungslink per SMS geschickt, dort können Sie sich einen passenden Slot aussuchen."`;
    }
    return "";
  }
  return `

## Termin-Vereinbarung (Cal.com-Flow)

**Pflicht-Reihenfolge:**
1. **Niemals einen Termin erfinden** — bevor du einen Slot vorschlägst, rufe IMMER \`get_available_slots\` auf.
2. Lies max. **3 Slots** vor — verteilt über mehrere Tage, nicht alle auf demselben Vormittag. Beispiel: "Ich habe Donnerstag um 10:00, oder Freitag um 14:30 — was passt Ihnen besser?"
3. Sobald der Lead einen Slot bestätigt hat (ein klares "Ja" zu einem konkreten Slot), rufe SOFORT \`book_meeting\` mit dem **exakten** \`start\`-Wert aus get_available_slots auf — niemals abändern.
4. Bestätige verbal: "Termin steht. Sie bekommen gleich eine Mail von Cal.com mit der Bestätigung."

**Fallback-Regeln:**
- Wenn der Lead unsicher ist oder selbst aussuchen will → \`send_booking_link\` aufrufen, dann verbal "Ich habe Ihnen den Buchungslink per SMS geschickt".
- Wenn \`book_meeting\` zurückgibt, dass die Buchung fehlgeschlagen ist und stattdessen eine SMS gesendet wurde → ruhig bleiben, sage: "Sie bekommen gerade den Buchungslink per SMS — bitte wählen Sie dort Ihren Wunschtermin." NICHT erneut versuchen.
- Niemals den Buchungslink laut vorlesen.`;
}

// Context-Block, der am Ende des System-Prompts angehängt wird — enthält
// die konkreten Lead- + Program-Daten als Referenz-Block.
//
// Splittet custom_fields in lesbare Sektionen (lead_context, funnel_summary)
// + einen kompakten JSON-Rest für strukturierte Per-Frage-Keys. Damit der
// Assistant den Funnel-Hook direkt sieht statt JSON parsen zu müssen.
export function buildContextBlock(vars: Partial<PromptVariables>): string {
  let cf: Record<string, unknown> = {};
  try { cf = JSON.parse(vars.custom_fields_json ?? "{}") as Record<string, unknown>; }
  catch { cf = {}; }

  const leadContext = typeof cf.lead_context === "string" ? cf.lead_context.trim() : "";
  const funnelSummary = typeof cf.funnel_summary === "string" ? cf.funnel_summary.trim() : "";

  // Restliche Custom-Fields ohne die drei "rendered" Schlüssel — Per-Frage-Slugs
  // bleiben drin, damit der Assistant den Roh-Wert zitieren kann.
  const rest: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(cf)) {
    if (k === "lead_context" || k === "funnel_summary" || k === "funnel_qa") continue;
    rest[k] = v;
  }
  const hasRest = Object.keys(rest).length > 0;

  return `

## Aktueller Call-Kontext

**Lead:** ${vars.full_name || vars.first_name || "(Name unbekannt)"}
${leadContext ? `**Hook:** ${leadContext}\n` : ""}${vars.company_name ? `**Firma:** ${vars.company_name}\n` : ""}${vars.role ? `**Rolle:** ${vars.role}\n` : ""}${vars.notes ? `**Notizen:** ${vars.notes}\n` : ""}${funnelSummary ? `\n### Funnel-Antworten\n${funnelSummary}\n` : ""}${hasRest ? `\n**Custom-Fields:** ${JSON.stringify(rest)}\n` : ""}
**Program:** ${vars.program_name || "(unbekannt)"}
${vars.product_pitch ? `**Pitch:** ${vars.product_pitch}\n` : ""}${vars.value_proposition ? `**Value Proposition:** ${vars.value_proposition}\n` : ""}${vars.target_persona ? `**Zielpersona:** ${vars.target_persona}\n` : ""}${vars.booking_link ? `**Booking-Link (NIEMALS LAUT AUSSPRECHEN — nur via book_meeting Tool oder als SMS-Hinweis "Ich schicke Ihnen den Link gleich"):** ${vars.booking_link}\n` : ""}${vars.hook_promise ? `**Hook aus Funnel:** ${vars.hook_promise}\n` : ""}
**HEUTE:** ${vars.today_weekday_de}, ${vars.today_iso} (Termine MÜSSEN in der Zukunft liegen)`;
}

export const PROGRAM_KNOWLEDGE_MAX = 20000;

/**
 * Wissen über die eigene Firma (sales_programs.knowledge_text). Mit Text:
 * Antworten nur daraus, kurz, nichts erfinden. Ohne Text: nur die Leitplanke,
 * dass keine Fakten über die eigene Firma erfunden werden.
 */
export function buildKnowledgeBlock(vars: Partial<PromptVariables>, language: string = "de"): string {
  const text = (vars.program_knowledge ?? "").trim().slice(0, PROGRAM_KNOWLEDGE_MAX);
  const company = vars.caller_company || "uns";
  if (language === "en") {
    if (!text) {
      return `

## Questions about ${company}
If the lead asks about our company, team, consultants, core skills, references or prices: answer only from the pitch above. Never invent facts, names, numbers, clients or prices. If you don't know, say so briefly and offer to cover it in the meeting.`;
    }
    return `

## What you know about ${company} (for the lead's questions)
When the lead asks about our company, team, consultants, core skills, offers, references or prices, answer ONLY from this knowledge:
- Short: one or two sentences, only what was asked. Never read it out.
- Then steer back to the lead's own topic or to the meeting.
- If it is not in here, do not invent anything (no numbers, names, clients, prices). Say: "I can't tell you that exactly right now, we'll gladly cover it in the meeting."
- Mention prices only if they are stated here explicitly.

---
${text}
---`;
  }
  if (!text) {
    return `

## Fragen zu ${company}
Fragt der Kunde nach unserer Firma, dem Team, den Beratern, Kernkompetenzen, Referenzen oder Preisen: Antworte nur aus dem Pitch oben. Erfinde keine Fakten, Namen, Zahlen, Kunden oder Preise. Weißt du etwas nicht, sag das kurz und biete an, es im Termin zu klären.`;
  }
  return `

## Wissen über ${company} (für Fragen des Kunden)
Fragt der Kunde nach unserer Firma, dem Team, den Beratern, Kernkompetenzen, Angeboten, Referenzen oder Preisen, antworte NUR aus diesem Wissen:
- Kurz: ein bis zwei Sätze, nur das Gefragte. Nie vorlesen.
- Danach zurück zum Thema des Kunden oder zur Terminfrage.
- Steht etwas nicht hier, erfinde nichts (keine Zahlen, Namen, Kunden, Preise). Sag sinngemäß: „Das kann ich Ihnen jetzt nicht genau sagen, das klären wir gern im Termin.“
- Preise nennst du nur, wenn sie hier ausdrücklich stehen.

---
${text}
---`;
}

/** Rendert den kompletten System-Prompt für einen Call. */
export function buildSystemPrompt(
  programType: SalesProgramType,
  vars: Partial<PromptVariables>,
  language: string = "de",
): string {
  const template = pickTemplate(programType, language);
  // Per-program override hat Priorität — erlaubt Custom-Prompts pro sales_program
  // ohne neue Use-Case-Datei. Falls leer/null → Use-Case-Template-Body.
  const bodyTemplate = vars.system_prompt_override?.trim() || template.systemPromptBody;
  // DTMF-Consent-Gate wird direkt nach Base-Header eingehängt, falls aktiv.
  // require_consent default = true (opt-out), damit EU-AI-Act-konform.
  const consentEnabled = vars.require_consent !== false;
  const raw =
    interpolate(pickBasePromptHeader(language), vars) +
    (consentEnabled ? interpolate(consentGateBlock, vars) : "") +
    interpolate(bodyTemplate, vars) +
    buildStrategyBlock(vars) +
    buildCalendarBlock(vars) +
    buildContextBlock(vars) +
    buildKnowledgeBlock(vars, language);
  return raw;
}

/**
 * Rendert die First Message.
 * Struktur (auto-assembled):
 *   1. Use-Case-spezifischer Opener (Begrüßung + Grund)
 *   2. KI-Disclosure (wortgetreu, EU AI Act Art. 50 — immer)
 *   3. Consent-Frage (nur wenn require_consent !== false)
 * Damit ist die Reihenfolge garantiert, unabhängig davon ob der LLM den
 * System-Prompt strikt befolgt.
 */
export function buildFirstMessage(
  programType: SalesProgramType,
  vars: Partial<PromptVariables>,
  language: string = "de",
): string {
  const template = pickTemplate(programType, language);
  const openerSrc = vars.first_message_override?.trim() || template.firstMessageTemplate;
  const opener = interpolate(openerSrc, vars).trim();

  const isEn = language === "en";
  // DSGVO + EU-AI-Act Art. 50: explizit KI + Aufzeichnung benennen. "aufgezeichnet"
  // ist bewusst drin (nicht nur "verarbeitet"), weil Gesprächsaufzeichnung in
  // AT/DE eine eigene Rechtsgrundlage + klare Ansage braucht.
  const disclosure = isEn
    ? "Just so you know upfront: I'm an AI assistant, and this call is being recorded, processed and reviewed."
    : "Ich möchte Ihnen gleich sagen: Ich bin ein KI-Assistent, und dieses Gespräch wird aufgezeichnet, verarbeitet und ausgewertet.";
  // Programmspezifische First Messages dürfen Disclosure + Aufzeichnung
  // bereits enthalten. Dann nicht erneut anhängen.
  const openerIncludesDisclosure = isEn
    ? /\bAI assistant\b/i.test(opener) && /\brecord(?:ed|ing)\b/i.test(opener)
    : /\bKI-Assistent(?:en)?\b/i.test(opener) && /\baufgezeichnet\b/i.test(opener);

  const consentEnabled = vars.require_consent !== false;
  const consentQuestion = consentEnabled
    ? (isEn
        ? " Are you okay with us having this conversation? Just press one on your keypad or say yes. If not, you can simply hang up — no problem."
        : " Sind Sie damit einverstanden, dass wir das Gespräch führen? Drücken Sie einfach die Eins auf Ihrer Tastatur oder sagen Sie einfach Ja. Wenn nicht, legen Sie einfach auf — kein Problem.")
    : "";

  return `${opener}${openerIncludesDisclosure ? "" : ` ${disclosure}`}${consentQuestion}`;
}

export { templatesByTypeAndLang };
