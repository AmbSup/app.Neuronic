import { interpolate } from "./builder";
import type { PromptVariables } from "./types";

// Mailbox-Nachricht, wenn der Lead nicht abhebt. Pro Program in
// call_strategy.voicemail_message (mit {{variablen}}, z.B. {{anrede_name}}).
// Ohne eigenen Text gilt ein neutraler Standard. Er ersetzt den alten
// Recruiting-Text („Anruf zu Ihrer Bewerbung“), der am Vapi-Assistant hängt.
// Die KI gibt sich immer als KI-Assistentin zu erkennen (EU AI Act).

export const DEFAULT_VOICEMAIL_MESSAGE =
  "Guten Tag, {{anrede_name}}, hier ist {{caller_name}}, die KI-Assistentin von {{caller_company}}. " +
  "Wir haben Sie leider nicht erreicht und melden uns gerne wieder. Schönen Tag noch.";

const MAX_LENGTH = 1000;

export function buildVoicemailMessage(
  callStrategy: Record<string, unknown>,
  vars: Partial<PromptVariables>,
): string {
  const custom = typeof callStrategy.voicemail_message === "string" ? callStrategy.voicemail_message.trim() : "";
  const text = interpolate(custom || DEFAULT_VOICEMAIL_MESSAGE, vars)
    // Leere Variablen hinterlassen sonst „Guten Tag, , hier …“
    .replace(/\s+,/g, ",")
    .replace(/,(\s*,)+/g, ",")
    .replace(/\s{2,}/g, " ")
    .trim();
  return text.slice(0, MAX_LENGTH);
}
