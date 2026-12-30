import Link from "next/link";
import type { SiteTrafficRow } from "@/lib/site-traffic";

// Seitenaufrufe der letzten 30 Tage, eine Zeile pro Seite mit Balken.
export function SiteTrafficPanel({ rows }: { rows: SiteTrafficRow[] | null }) {
  const max = Math.max(1, ...(rows ?? []).map((r) => r.views30));
  return (
    <section aria-labelledby="site-traffic" className="mb-6 rounded-xl bg-surface-container-lowest p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="site-traffic" className="font-body text-base font-bold text-on-surface">Seitenaufrufe</h2>
        <span className="font-label text-xs text-outline">letzte 30 Tage</span>
      </div>
      {!rows ? (
        <p className="mt-3 font-body text-sm text-on-surface-variant">Aufrufe konnten nicht geladen werden.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {rows.map((r) => {
            const body = (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="font-body text-sm font-bold text-on-surface">
                    {r.label} <span className="font-label text-xs font-normal text-outline">{r.path}</span>
                  </span>
                  <span className="font-label text-xs text-on-surface-variant tabular-nums">
                    <strong className="font-headline text-xl font-medium text-on-surface">{r.views30}</strong> Aufrufe · {r.visitors30} Besucher · 7 Tage {r.views7} · heute {r.viewsToday}
                  </span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-container">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(r.views30 / max) * 100}%` }} />
                </div>
                {r.extra && <p className="mt-1.5 font-label text-xs text-outline">{r.extra}</p>}
              </>
            );
            return (
              <li key={r.key}>
                {r.detailHref ? (
                  <Link href={r.detailHref} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{body}</Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 font-label text-xs text-outline">Startseite, Business Case und Kromatic zählen ohne Cookie: ein Besucher wird pro Tag einmal erkannt. Funnels zählen alle Funnels zusammen.</p>
    </section>
  );
}
