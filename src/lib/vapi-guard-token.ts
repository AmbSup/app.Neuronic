import crypto from "crypto";

// Signatur für die Server-URL des GPT-Live-Wächters: pro Call ein HMAC über die
// sales_call_id, damit niemand fremde Calls über den Webhook beenden kann.
function key(): string {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!k) throw new Error("SUPABASE_SERVICE_ROLE_KEY fehlt");
  return k;
}

export function guardToken(salesCallId: string): string {
  return crypto.createHmac("sha256", key()).update(`gpt-live-guard:${salesCallId}`).digest("hex").slice(0, 32);
}

export function verifyGuardToken(salesCallId: string, token: string | null): boolean {
  if (!token) return false;
  const a = Buffer.from(guardToken(salesCallId));
  const b = Buffer.from(token);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const GUARD_WEBHOOK_URL = "https://app.neuronic-automation.ai/api/webhook/vapi-gpt-live";

export function guardServerUrl(salesCallId: string): string {
  return `${GUARD_WEBHOOK_URL}?c=${encodeURIComponent(salesCallId)}&t=${guardToken(salesCallId)}`;
}
