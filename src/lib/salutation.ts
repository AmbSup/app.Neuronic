// Anrede eines Sales-Leads (Spalte sales_leads.salutation).
// Erlaubte Werte in der DB: "Herr" | "Frau" | null.

export type Salutation = "Herr" | "Frau";

/** Normalisiert freie Eingaben (CSV, API) auf "Herr" | "Frau" | null. */
export function normalizeSalutation(raw: unknown): Salutation | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase().replace(/\.$/, "");
  if (["herr", "hr", "mr", "m", "male", "männlich", "maennlich"].includes(v)) return "Herr";
  if (["frau", "fr", "mrs", "ms", "w", "f", "female", "weiblich"].includes(v)) return "Frau";
  return null;
}

/**
 * Name, mit dem die KI den Lead anspricht:
 *   Anrede + Nachname  → "Herr Amon"
 *   sonst              → voller Name, sonst Vorname, sonst ""
 */
export function anredeName(lead: {
  salutation?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  first_name?: string | null;
}): string {
  const s = normalizeSalutation(lead.salutation);
  const last = lead.last_name?.trim();
  if (s && last) return `${s} ${last}`;
  const full = lead.full_name?.trim()
    || [lead.first_name, lead.last_name].map((x) => x?.trim()).filter(Boolean).join(" ");
  return full || lead.first_name?.trim() || "";
}
