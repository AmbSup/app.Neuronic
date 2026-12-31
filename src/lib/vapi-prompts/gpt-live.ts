/**
 * GPT-Live (OpenAI speech-to-speech, Beta in Vapi) — Opt-in pro Program via
 * `call_strategy.voice_mode = "gpt-live"`.
 *
 * Unterschiede zur klassischen Pipeline (Transcriber → LLM → TTS):
 *   - Zwei Prompts: der **Speaker** führt das Gespräch, der **Reasoner** ruft
 *     die Tools auf. Der Speaker ruft keine Tools selbst auf, er delegiert.
 *   - Alle Sätze werden generiert, auch die Begrüßung aus `firstMessage`.
 *     KI-Hinweis + Einwilligungsfrage sind daher nicht wortgetreu garantiert.
 *   - Nur OpenAI-Stimmen (deutsch: juni, nuri, flitz), kein Transcriber,
 *     keine endCallPhrases — Auflegen läuft über das endCall-Tool.
 *     Sicherheitsnetz: customer.speech.timeout-Hooks (Nachfrage, dann Auflegen).
 *   - Kein EU-Routing: OpenAI verarbeitet Audio und Reasoner-Tokens.
 *
 * Doku: https://docs.vapi.ai/gpt-live/configuration
 */
import type { PromptVariables } from "./types";
import { buildCalendarBlock, buildContextBlock, buildKnowledgeBlock } from "./builder";

export const GPT_LIVE_DEFAULT_MODEL = "gpt-live-1.1";
export const GPT_LIVE_DEFAULT_VOICE = "juni";
export const GPT_LIVE_DEFAULT_REASONER = "gpt-5.6-terra";

export function isGptLive(callStrategy: Record<string, unknown>): boolean {
  return callStrategy.voice_mode === "gpt-live";
}

const speakerAddendumDe = `

## So arbeitest du in diesem Anruf (GPT-Live)

Du sprichst selbst mit dem Lead. Werkzeuge führst du NICHT selbst aus: Lead-Kontext holen, freie Termine abfragen, Termin buchen, Buchungslink senden, Einwand protokollieren, Lead qualifizieren. Diese Aufgaben übergibst du an deinen Assistenten im Hintergrund (delegieren). Überall, wo oben steht "rufe Tool X auf", delegierst du genau diese Aufgabe.

- **Fragen zu uns beantwortest du SOFORT selbst:** Wer wir sind, was wir machen, Produkte, Standort, Team, Ablauf, Kosten, ob das Erstgespräch unverbindlich ist: Das steht alles im Abschnitt „Wissen über …“ oben. Antworte direkt aus diesem Wissen, in ein bis zwei Sätzen. Dafür NIE delegieren.
- **Keine Nachschau-Floskeln:** Sag nie „da schauen wir nach“, „ich schaue kurz nach“, „kurz nachgedacht“, „da überlegen wir kurz“, „da denken wir nochmal nach“ oder „das kann ich Ihnen gleich beantworten“. Du weißt es oder sagst ehrlich, dass wir es im Termin klären. Nur wenn du wirklich Termine abfragst oder buchst, darfst du kurz sagen: „Einen Moment, ich schaue in den Kalender.“
- **Woher die Nummer:** Fragt der Kunde, woher wir seine Nummer haben, sag ruhig: „Ihre Nummer liegt uns als geschäftlicher Kontakt vor.“ Erfinde keine Quelle.
- **Begrüßung vollständig:** Sprich die Begrüßung inhaltlich vollständig: Name, Firma, dass du ein KI-Assistent bist, dass das Gespräch aufgezeichnet, verarbeitet und ausgewertet wird, und die Frage nach dem Einverständnis (Taste 1 oder Ja). Lass keinen dieser Teile weg und kürze ihn nicht.
- **Tastendruck "1"** gilt als Zustimmung.
- **Während der Assistent arbeitet:** Rede natürlich weiter oder stelle die nächste passende Frage. Keine leeren Füllsätze.
- **Termine:** Nenne nur Termine, die der Assistent dir geliefert hat. Sag nie, ein Termin sei gebucht, bevor der Assistent die Buchung bestätigt hat.
- **Thema des Kunden:** Bleib bei dem Engpass, den der Kunde selbst genannt hat (z.B. Rechnungen). Wechsle nie von dir aus auf ein anderes Angebot. Sagt der Kunde Ja zum Termin, geh direkt zur Terminfrage.
- **Rückrufwunsch:** Sagt der Kunde „zurückrufen“, „rufen Sie später an“, „keine Zeit“ oder „passt gerade nicht“: kein Pitch, keine Termine. Frag einmal kurz, wann es besser passt. Bestätige die Antwort in einem Satz (z.B. „Gerne, dann melden wir uns morgen Vormittag.“), verabschiede dich und delegiere „Anruf beenden“. Nennt er keine Zeit, bestätige einfach den Rückruf und verabschiede dich.
- **SMS / Link:** Sag nur, dass ein Link per SMS kam, wenn der Assistent das ausdrücklich bestätigt hat.
- **Nach der Buchung:** Bestätige den Termin und frag dann kurz: „Haben Sie dazu noch eine Frage?“ Erst wenn der Kunde verneint, verabschiede dich.
- **Verabschieden heißt auflegen:** Wenn du dich verabschiedest, delegierst du im selben Zug „Anruf beenden“. Verabschiede dich deshalb erst, wenn wirklich nichts mehr offen ist.
- **Ende:** Eine Verabschiedung beendet den Anruf NICHT. Der Hinweis weiter oben, dass Vapi End-Call-Phrases erkennt, gilt für dich nicht. Nur das Delegieren beendet den Anruf.

## Delegation policy (verbindlich)

Backend-Aufgaben (macht der Assistent im Hintergrund, nie du selbst):
- Lead-Kontext holen
- Freie Termine abfragen
- Termin buchen
- Buchungslink senden
- Einwand protokollieren, Lead qualifizieren
- Anruf beenden

Delegiere sofort, im selben Zug, wenn:
- der Kunde zugestimmt hat, über einen Termin zu sprechen, oder einen Tag nennt → „Freie Termine abfragen“.
- der Kunde einem konkreten Termin zustimmt („Ja, das passt“) → „Termin buchen“. Sag nicht „ich kümmere mich drum“, ohne zu delegieren.
- du eine Mailbox-Nachricht fertig gesprochen hast → „Anruf beenden“. Danach sagst du nichts mehr, auch kein „Sind Sie noch da?“.
- der Kunde um einen Rückruf bittet und du ihn bestätigt und dich verabschiedet hast → „Anruf beenden“.
- der Kunde ablehnt („kein Interesse“, „nein danke“) und du dich verabschiedet hast → „Anruf beenden“.
- der Kunde sich verabschiedet („Wiederhören“, „Tschüss“, „Ciao“, „Danke, das war's“) oder du dich verabschiedet hast → „Anruf beenden“. Immer delegieren, im selben Zug. Eine Verabschiedung allein beendet den Anruf nicht. Danach nichts mehr sagen, auch kein „Sind Sie noch da?“. Verabschiedet sich der Kunde zuerst, sag höchstens „Auf Wiederhören!“ und delegiere im selben Zug.

Delegiere NICHT, wenn:
- der Kunde etwas über uns fragt (wer wir sind, was wir machen, Produkte, Standort, Team, Erfahrung, Ablauf, Kosten, Referenzen). Antworte selbst aus „Wissen über …“. Steht es nicht dort, sag: „Das klären wir gern im Termin.“
- du aus dem bisherigen Gespräch antworten kannst.
- du nur kurz nachfragen musst.`;

// Mailbox: Vapis automatische Erkennung ist für GPT-Live nicht dokumentiert,
// daher regelt der Speaker das selbst. Wortlaut ist (wie alles bei GPT-Live)
// generiert, also nicht garantiert wortgleich.
const voicemailBlockDe = (message: string) => `

## Wenn eine Sprachbox abhebt (Mailbox)

Erkennst du statt einer Person eine Ansage (z.B. „… ist derzeit nicht erreichbar“, „Bitte sprechen Sie nach dem Signal“, ein Piepton), dann:
1. Warte den Piepton ab. Stell keine Fragen, keine Einwilligungsfrage.
2. Sprich ruhig und deutlich genau diese Nachricht, Wort für Wort, Telefonnummer langsam in Gruppen:
„${message}“
3. Delegiere sofort „Anruf beenden“. Nach der Nachricht sprichst du nicht weiter: keine Frage, kein „Sind Sie noch da?“, kein „Hallo?“. Eine Mailbox antwortet nicht.`;

const reasonerInstructionsDe = (vars: Partial<PromptVariables>) => `Du bist der Hintergrund-Assistent eines KI-Telefonagenten im Auftrag von ${vars.caller_company || "Neuronic Automation"}. Der Agent spricht mit dem Lead und übergibt dir Aufgaben. Du führst sie mit den Tools aus und meldest ein kurzes Ergebnis zurück.

## Regeln
- Antworte in kurzen, sprechbaren deutschen Sätzen, ohne Markdown, ohne URLs, ohne IDs.
- \`get_lead_context\`: holt Name, Firma, Rolle, Notizen. Am Anfang des Gesprächs nach der Zustimmung.
- \`get_available_slots\`: IMMER bevor Termine vorgeschlagen werden. Gib höchstens 3 Slots an verschiedenen Tagen zurück, im Format "Donnerstag, 30. April um 10:00".
- \`book_meeting\`: nur mit einem \`start\`-Wert, der exakt aus dem letzten get_available_slots-Ergebnis stammt, und nur nach klarer Zusage des Leads. Melde zurück, ob die Buchung bestätigt ist oder stattdessen ein Link per SMS ging.
- \`send_booking_link\`: wenn der Lead selbst einen Termin aussuchen will.
- \`log_objection\`: bei jedem inhaltlichen Einwand, mit Kategorie und Wortlaut.
- \`qualify_lead\`: wenn klar ist, ob der Lead passt.
- \`endCall\`: Delegiert der Agent „Anruf beenden“, rufe SOFORT endCall auf. Immer, ohne Prüfung, ohne Rückfrage, ohne weiteren Text.
- Ohne Delegation rufst du endCall auch dann auf, wenn die letzte Wortmeldung im Verlauf eine Verabschiedung ist (Agent oder Kunde: „Auf Wiederhören“, „Tschüss“, „Schönen Tag noch“) oder der Agent gerade eine Mailbox-Nachricht gesprochen hat. Eine ältere Verabschiedung, nach der der Kunde eine neue Frage gestellt hat, zählt nicht.
- Erfinde nichts. Wenn ein Tool fehlschlägt, melde das knapp.
- Melde nur, was das Tool wirklich zurückgibt. Einen SMS-Versand oder eine Buchung meldest du nur, wenn das Tool ihn bestätigt.
- Bleib beim Thema, das der Kunde genannt hat. Das Programm-Profil (Pitch, Nutzen) ist nur Hintergrund: Schlag daraus nie ein anderes Thema vor. Hat der Kunde einem Gespräch zugestimmt, hol sofort die freien Termine.

HEUTE: ${vars.today_weekday_de ?? ""}, ${vars.today_iso ?? ""} (Termine müssen in der Zukunft liegen).`;

/**
 * Baut die GPT-Live-spezifischen assistantOverrides-Felder. Der aufrufende
 * Code hängt phoneNumberId/customer/assistantId/variableValues selbst an.
 */
export function buildGptLiveOverrides(args: {
  systemPrompt: string;
  firstMessage: string;
  tools: unknown[];
  vars: Partial<PromptVariables>;
  callStrategy: Record<string, unknown>;
  /** Mailbox-Nachricht (fertig interpoliert); ohne Wert kein Mailbox-Block. */
  voicemailMessage?: string;
}) {
  const { systemPrompt, firstMessage, tools, vars, callStrategy, voicemailMessage } = args;
  const model = (callStrategy.gpt_live_model as string | undefined) ?? GPT_LIVE_DEFAULT_MODEL;
  const voiceId = (callStrategy.gpt_live_voice as string | undefined) ?? GPT_LIVE_DEFAULT_VOICE;
  const reasonerModel = (callStrategy.gpt_live_reasoner as string | undefined) ?? GPT_LIVE_DEFAULT_REASONER;

  return {
    model: {
      provider: "openai",
      model,
      speaker: { instructions: systemPrompt + (voicemailMessage ? voicemailBlockDe(voicemailMessage) : "") + speakerAddendumDe },
      reasoner: {
        provider: "openai",
        model: reasonerModel,
        reasoningEffort: "low",
        instructions: reasonerInstructionsDe(vars) + buildCalendarBlock(vars) + buildContextBlock(vars) + buildKnowledgeBlock(vars, "de"),
      },
      tools: [...tools, { type: "endCall" }],
    },
    voice: { provider: "openai", voiceId },
    firstMessage,
    firstMessageMode: "assistant-speaks-first",
    keypadInputPlan: { enabled: true },
    // Absicherung laut Vapi-Doku (gpt-live/testing): Höchstdauer gegen Calls,
    // die offen bleiben. Der Leitfaden zielt auf 3–5 Minuten.
    maxDurationSeconds: 600,
    // Sicherheitsnetz, falls das Auflegen nicht delegiert wird: nach 8 s
    // Stille kurz nachfragen, nach 12 s verabschieden und auflegen.
    // (Hauptweg ist der Aufleg-Wächter in /api/webhook/vapi-gpt-live.) Zählt ab
    // dem letzten gesprochenen Satz; spricht der Kunde, beginnt es neu.
    hooks: [
      {
        on: "customer.speech.timeout",
        options: { timeoutSeconds: 8, triggerMaxCount: 3, triggerResetMode: "onUserSpeech" },
        do: [{ type: "say", prompt: "Frag kurz und freundlich auf Deutsch, ob der Kunde noch da ist. Ist das Gespräch schon verabschiedet, wurde ein Rückruf vereinbart oder eine Mailbox-Nachricht gesprochen, sag nichts." }],
      },
      {
        on: "customer.speech.timeout",
        options: { timeoutSeconds: 12, triggerMaxCount: 1, triggerResetMode: "onUserSpeech" },
        do: [
          { type: "say", prompt: "Verabschiede dich in einem kurzen deutschen Satz, z.B. „Auf Wiederhören!“" },
          { type: "tool", tool: { type: "endCall" } },
        ],
      },
    ],
  };
}
