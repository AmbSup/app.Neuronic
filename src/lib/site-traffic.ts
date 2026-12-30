import { createAdminClient } from "@/lib/supabase/admin";

// Seitenaufrufe der wichtigsten öffentlichen Seiten fürs Operator-Dashboard.
// Startseite, Business Case (/CaseStudy) und Kromatic kommen aus page_events,
// Funnels aus funnel_events (event_type 'view', alle Funnels zusammen).

export type SiteTrafficRow = {
  key: string;
  label: string;
  path: string;
  detailHref: string | null;
  views30: number;
  visitors30: number;
  views7: number;
  viewsToday: number;
  extra?: string;
};

type Ev = { created_at: string; visitor_id: string };

const PAGES: Array<{ key: string; label: string; path: string; detailHref: string | null; slugs?: string[]; funnels?: true }> = [
  { key: "home", label: "Startseite", path: "/", detailHref: null, slugs: ["home", "en/home"] },
  { key: "case", label: "Business Case", path: "/CaseStudy", detailHref: "/kurs-dashboard", slugs: ["CaseStudy"] },
  { key: "funnel", label: "Funnels", path: "/funnels", detailHref: "/funnels", funnels: true },
  { key: "kromatic", label: "Kromatic", path: "/kromatic", detailHref: "/kromatic-auswertung", slugs: ["kromatic"] },
];

function viennaMidnightIso(): string {
  // Beginn des heutigen Tages in Wien als UTC-Zeitpunkt.
  const now = new Date();
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(now);
  const utcGuess = new Date(`${ymd}T00:00:00Z`);
  const offsetMin = (new Date(utcGuess.toLocaleString("en-US", { timeZone: "Europe/Vienna" })).getTime() - utcGuess.getTime()) / 60000;
  return new Date(utcGuess.getTime() - offsetMin * 60000).toISOString();
}

function summarize(rows: Ev[], todayIso: string, weekIso: string) {
  return {
    views30: rows.length,
    visitors30: new Set(rows.map((r) => r.visitor_id)).size,
    views7: rows.filter((r) => r.created_at >= weekIso).length,
    viewsToday: rows.filter((r) => r.created_at >= todayIso).length,
  };
}

export async function getSiteTraffic(): Promise<SiteTrafficRow[] | null> {
  const supabase = createAdminClient();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const weekIso = new Date(Date.now() - 7 * 86400000).toISOString();
  const todayIso = viennaMidnightIso();
  const slugs = PAGES.flatMap((p) => p.slugs ?? []);

  const [pages, funnels, interest] = await Promise.all([
    supabase.from("page_events").select("page_slug, created_at, visitor_id").in("page_slug", slugs).gte("created_at", since).limit(50000),
    supabase.from("funnel_events").select("created_at, visitor_id").eq("event_type", "view").gte("created_at", since).limit(50000),
    supabase.from("kromatic_interest").select("id", { count: "exact", head: true }),
  ]);
  if (pages.error || funnels.error) {
    console.error("[site-traffic]", pages.error?.message ?? funnels.error?.message);
    return null;
  }

  return PAGES.map((p) => {
    const rows: Ev[] = p.funnels
      ? ((funnels.data ?? []) as Ev[])
      : (pages.data ?? []).filter((r) => p.slugs!.includes(r.page_slug));
    return {
      key: p.key,
      label: p.label,
      path: p.path,
      detailHref: p.detailHref,
      ...summarize(rows, todayIso, weekIso),
      extra: p.key === "kromatic" && typeof interest.count === "number" ? `${interest.count} × Interesse gemeldet` : undefined,
    };
  });
}
