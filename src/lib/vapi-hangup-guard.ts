// GPT-Live Aufleg-Wächter: erkennt im Live-Verlauf (Vapi conversation-update),
// ob das Gespräch verabschiedet ist. Hintergrund: Bei GPT-Live legt nur der
// Reasoner auf, und nur wenn der Speaker das delegiert. Das tut er nicht
// zuverlässig; der Wächter beendet den Anruf dann über Vapi Live Call Control.

export type LiveMessage = { role?: string; message?: string; time?: number };

const FAREWELL = /(auf\s+wiederh(ö|oe)ren|wiederh(ö|oe)ren|wiedersehen|tsch(ü|ue)ss?|sch(ö|oe)nen\s+(tag|abend|nachmittag|vormittag|feiertag|start)\s*(noch)?|guten\s+rutsch|ba\s?ba\b|\bbye\b|goodbye|have a (great|nice) day)/i;

/** Text endet mit einer Verabschiedung (nur der Schluss zählt, nicht Floskeln mittendrin). */
export function isFarewell(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  if (!t) return false;
  const tail = t.slice(-70);
  return FAREWELL.test(tail);
}

/**
 * Kunde sagt etwas Inhaltliches (Frage, neuer Satz). Kurze Bestätigungen
 * („ja“, „okay“, „danke“, „mhm“) und Verabschiedungen halten den Wächter nicht auf.
 */
export function isSubstantiveCustomerSpeech(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  if (!t || isFarewell(t)) return false;
  if (t.includes("?")) return true;
  const words = t.replace(/[.,!;:–—-]/g, " ").split(/\s+/).filter(Boolean);
  if (words.length >= 4) return true;
  const ack = /^(ja|jo|jap|jawohl|ok(ay)?|gut|passt|danke|dankeschön|vielen|dank|mhm|hm+|ähm?|äh|alles|klar|super|gerne|bitte|nein|genau|ebenfalls|gleichfalls|ihnen|auch|tschüss|ciao|servus|baba)$/i;
  return !words.every((w) => ack.test(w));
}

export type GuardState = {
  /** ms-Zeitstempel der letzten Verabschiedung (KI oder Kunde), sonst null */
  farewellAt: number | null;
  /** ms-Zeitstempel der letzten inhaltlichen Kunden-Wortmeldung, sonst null */
  customerSpokeAt: number | null;
};

/** Liest aus dem Verlauf, wann zuletzt verabschiedet und wann zuletzt inhaltlich gesprochen wurde. */
export function analyzeConversation(messages: LiveMessage[]): GuardState {
  let farewellAt: number | null = null;
  let customerSpokeAt: number | null = null;
  for (const m of messages) {
    if (!m || typeof m.message !== "string" || typeof m.time !== "number") continue;
    const role = m.role;
    if (role !== "bot" && role !== "assistant" && role !== "user") continue;
    if (isFarewell(m.message)) {
      farewellAt = Math.max(farewellAt ?? 0, m.time);
    } else if (role === "user" && isSubstantiveCustomerSpeech(m.message)) {
      customerSpokeAt = Math.max(customerSpokeAt ?? 0, m.time);
    }
  }
  return { farewellAt, customerSpokeAt };
}

/** Auflegen fällig: verabschiedet, und danach kein inhaltlicher Satz des Kunden. */
export function shouldHangUp(state: GuardState): boolean {
  return state.farewellAt !== null && (state.customerSpokeAt === null || state.customerSpokeAt < state.farewellAt);
}
