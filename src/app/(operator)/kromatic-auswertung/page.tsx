import { createAdminClient } from "@/lib/supabase/admin";
import { KROMATIC_PRODUCTS } from "@/app/kromatic/products";

// Auswertung des Kromatic-Bedarfstests (/kromatic). Zugriff nur über das
// Operator-Layout (Rollenprüfung); Daten per Service-Role, da die Tabelle
// keine RLS-Policies hat.
export const dynamic = "force-dynamic";

export default async function KromaticAuswertungPage() {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("kromatic_interest")
    .select("product_id, variant, email, visitor_id, created_at")
    .order("created_at", { ascending: false })
    .limit(5000);
  const rows = data ?? [];

  const stats = KROMATIC_PRODUCTS.map((p) => {
    const own = rows.filter((r) => r.product_id === p.id);
    const visitors = new Set(own.map((r) => r.visitor_id ?? `x-${r.created_at}`));
    const variants = new Map<string, number>();
    for (const r of own) if (r.variant) variants.set(r.variant, (variants.get(r.variant) ?? 0) + 1);
    return { p, clicks: own.length, people: visitors.size, emails: own.filter((r) => r.email).length, variants: [...variants.entries()].sort((a, b) => b[1] - a[1]) };
  }).sort((a, b) => b.people - a.people);
  const max = Math.max(1, ...stats.map((s) => s.people));
  const totalPeople = new Set(rows.map((r) => r.visitor_id ?? `x-${r.created_at}`)).size;
  const emails = [...new Map(rows.filter((r) => r.email).map((r) => [r.email as string, r])).values()];
  const fmt = (v: string) => new Intl.DateTimeFormat("de-AT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Vienna" }).format(new Date(v));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-28 sm:px-6 lg:pb-8">
      <h1 className="font-headline text-4xl font-medium text-on-surface">Kromatic Bedarfstest</h1>
      <p className="mt-2 font-body text-sm text-on-surface-variant">
        Klicks auf „Interesse melden“ auf{" "}
        <a className="text-primary underline" href="/kromatic" target="_blank" rel="noopener noreferrer">/kromatic</a>. Personen = verschiedene Browser.
      </p>
      {error && <p className="mt-4 text-error">Daten konnten nicht geladen werden.</p>}

      <div className="mt-6 grid grid-cols-3 gap-3">
        {[["Klicks", rows.length], ["Personen", totalPeople], ["E-Mail-Adressen", emails.length]].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-surface-container-lowest p-4">
            <div className="font-label text-xs text-outline">{label}</div>
            <div className="font-headline text-3xl text-on-surface">{value}</div>
          </div>
        ))}
      </div>

      <h2 className="mt-8 font-headline text-2xl text-on-surface">Interesse pro Produkt</h2>
      <div className="mt-3 space-y-3">
        {stats.map(({ p, clicks, people, emails: e, variants }) => (
          <div key={p.id} className="rounded-xl bg-surface-container-lowest p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong className="font-body text-on-surface">{p.name}</strong>
              <span className="font-label text-sm text-on-surface-variant">{people} Personen · {clicks} Klicks · {e} E-Mails</span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface-container">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(people / max) * 100}%` }} />
            </div>
            {variants.length > 0 && (
              <p className="mt-2 font-label text-xs text-outline">Varianten: {variants.map(([v, n]) => `${v} (${n})`).join(", ")}</p>
            )}
          </div>
        ))}
      </div>

      <h2 className="mt-8 font-headline text-2xl text-on-surface">E-Mail-Adressen (mit Einwilligung)</h2>
      {emails.length === 0 ? (
        <p className="mt-2 font-body text-sm text-on-surface-variant">Noch keine.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl bg-surface-container-lowest">
          <table className="w-full text-left font-body text-sm">
            <thead><tr className="text-outline"><th className="p-3">E-Mail</th><th className="p-3">Produkt</th><th className="p-3">Variante</th><th className="p-3">Zeit</th></tr></thead>
            <tbody>
              {emails.map((r) => (
                <tr key={r.email} className="border-t border-outline-variant/20">
                  <td className="p-3">{r.email}</td>
                  <td className="p-3">{KROMATIC_PRODUCTS.find((p) => p.id === r.product_id)?.name ?? r.product_id}</td>
                  <td className="p-3">{r.variant ?? "–"}</td>
                  <td className="p-3 whitespace-nowrap">{fmt(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
