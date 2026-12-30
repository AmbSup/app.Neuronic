import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { KROMATIC_PRODUCTS } from "@/app/kromatic/products";

// Öffentlicher Endpunkt des Kromatic-Bedarfstests: speichert einen Klick auf
// "Interesse melden". Keine Bestellung, keine Zahlung.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  let body: { product_id?: unknown; variant?: unknown; email?: unknown; consent?: unknown; visitor_id?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const product = KROMATIC_PRODUCTS.find((p) => p.id === body.product_id);
  if (!product) return NextResponse.json({ error: "Unbekanntes Produkt" }, { status: 422 });

  const variant = typeof body.variant === "string" && product.variants.includes(body.variant) ? body.variant : null;
  const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const consent = body.consent === true;
  if (rawEmail && (!EMAIL_RE.test(rawEmail) || rawEmail.length > 254)) {
    return NextResponse.json({ error: "Bitte eine gültige E-Mail-Adresse angeben." }, { status: 422 });
  }
  if (rawEmail && !consent) {
    return NextResponse.json({ error: "Bitte der Benachrichtigung per E-Mail zustimmen." }, { status: 422 });
  }
  const visitorId = typeof body.visitor_id === "string" && /^[a-zA-Z0-9-]{8,64}$/.test(body.visitor_id) ? body.visitor_id : null;

  const supabase = createAdminClient();
  const { error } = await supabase.from("kromatic_interest").insert({
    product_id: product.id,
    variant,
    email: rawEmail || null,
    consent: rawEmail ? consent : false,
    visitor_id: visitorId,
  });
  if (error) {
    console.error("[kromatic] insert failed:", error);
    return NextResponse.json({ error: "Speichern fehlgeschlagen" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
