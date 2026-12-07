import { createClient } from "@supabase/supabase-js";
import { metaFetch, AD_ACCOUNT_ID } from "@/services/meta/client";
import { BezahltToggle } from "./bezahlt-toggle";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Case-Seminar /CaseStudy: Funnel von Meta-Anzeige bis bezahlter Rechnung,
// gemessen gegen die Planwerte des Tests. Meta-Kampagnen werden über den
// Namen gefunden (enthält "CaseStudy"), Seitenbesuche und Anmeldungen über
// utm_campaign (z. B. A1, A2, B).

const PREIS_EUR = 690;
const KOHORTE = "2027-03";
const MIN_BASIS = 30; // darunter: "wenig Daten"

type Anmeldung = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  rolle: string | null;
  ort: string | null;
  case_lead: boolean;
  utm_campaign?: string | null;
  bezahlt_am?: string | null;
};
type MetaRow = { campaign_id: string; campaign_name: string; impressions?: string; inline_link_clicks?: string; spend?: string };

function adminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function loadMeta(): Promise<{ rows: MetaRow[]; error: string | null }> {
  try {
    const res = await metaFetch<{ data: MetaRow[] }>(`${AD_ACCOUNT_ID}/insights`, {
      params: {
        level: "campaign",
        fields: "campaign_id,campaign_name,impressions,inline_link_clicks,spend",
        date_preset: "maximum",
        filtering: JSON.stringify([{ field: "campaign.name", operator: "CONTAIN", value: "CaseStudy" }]),
        limit: "50",
      },
    });
    return { rows: res.data ?? [], error: null };
  } catch (e) {
    return { rows: [], error: e instanceof Error ? e.message : "Meta nicht erreichbar" };
  }
}

async function loadSite() {
  const supabase = adminClient();
  const [events, anm] = await Promise.all([
    supabase.from("page_events").select("visitor_id, utm_campaign").eq("page_slug", "CaseStudy").limit(50000),
    supabase.from("kurs_anmeldungen").select("*").eq("kohorte", KOHORTE).order("created_at", { ascending: false }),
  ]);
  return {
    events: (events.data ?? []) as { visitor_id: string; utm_campaign: string | null }[],
    anmeldungen: (anm.data ?? []) as Anmeldung[],
    error: events.error?.message ?? anm.error?.message ?? null,
  };
}

const num = (v?: string) => Number(v ?? 0) || 0;
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);
const fmtPct = (v: number | null) => (v == null ? "–" : `${v.toLocaleString("de-AT", { maximumFractionDigits: 2 })} %`);
const fmtEur = (v: number | null) =>
  v == null ? "–" : v.toLocaleString("de-AT", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
const fmtInt = (v: number) => v.toLocaleString("de-AT");

type Status = { label: string; tone: "good" | "bad" | "neutral" };
function rateStatus(v: number | null, lo: number, hi: number, basis: number): Status {
  if (v == null) return { label: "keine Daten", tone: "neutral" };
  const suffix = basis < MIN_BASIS ? " (wenig Daten)" : "";
  if (v < lo) return { label: `unter Ziel${suffix}`, tone: basis < MIN_BASIS ? "neutral" : "bad" };
  if (v > hi) return { label: `über Ziel${suffix}`, tone: "good" };
  return { label: `im Ziel${suffix}`, tone: "good" };
}
function costStatus(v: number | null, lo: number, hi: number, basis: number): Status {
  if (v == null) return { label: "keine Daten", tone: "neutral" };
  const suffix = basis < MIN_BASIS ? " (wenig Daten)" : "";
  if (v > hi) return { label: `zu teuer${suffix}`, tone: basis < MIN_BASIS ? "neutral" : "bad" };
  if (v < lo) return { label: `günstiger als Ziel${suffix}`, tone: "good" };
  return { label: `im Ziel${suffix}`, tone: "good" };
}

const toneClass: Record<Status["tone"], string> = {
  good: "bg-[#e6f4ea] text-[#1e6b34]",
  bad: "bg-[#fde8e4] text-[#a3301a]",
  neutral: "bg-surface-container text-on-surface-variant",
};

export default async function KursDashboardPage() {
  const [meta, site] = await Promise.all([loadMeta(), loadSite()]);

  const impressions = meta.rows.reduce((s, r) => s + num(r.impressions), 0);
  const clicks = meta.rows.reduce((s, r) => s + num(r.inline_link_clicks), 0);
  const spend = meta.rows.reduce((s, r) => s + num(r.spend), 0);
  const besucher = new Set(site.events.map((e) => e.visitor_id)).size;
  const anmeldungen = site.anmeldungen.length;
  const bezahlt = site.anmeldungen.filter((a) => a.bezahlt_am).length;

  const ctr = pct(clicks, impressions);
  const cpc = clicks > 0 ? spend / clicks : null;
  const lp2int = pct(anmeldungen, besucher);
  const int2kauf = pct(bezahlt, anmeldungen);
  const lp2kauf = pct(bezahlt, besucher);

  const kpis: { label: string; ist: string; ziel: string; status: Status; basis: string }[] = [
    { label: "Anzeigen-CTR", ist: fmtPct(ctr), ziel: "1–2 %", status: rateStatus(ctr, 1, 2, clicks), basis: `${fmtInt(clicks)} Klicks / ${fmtInt(impressions)} Impressionen` },
    { label: "Klickpreis", ist: fmtEur(cpc), ziel: "0,50–1,50 €", status: costStatus(cpc, 0.5, 1.5, clicks), basis: `${fmtEur(spend)} / ${fmtInt(clicks)} Klicks` },
    { label: "Landingpage → Interessent", ist: fmtPct(lp2int), ziel: "5–10 %", status: rateStatus(lp2int, 5, 10, besucher), basis: `${fmtInt(anmeldungen)} Anmeldungen / ${fmtInt(besucher)} Besucher` },
    { label: "Interessent → Kauf", ist: fmtPct(int2kauf), ziel: "10–20 %", status: rateStatus(int2kauf, 10, 20, anmeldungen), basis: `${fmtInt(bezahlt)} bezahlt / ${fmtInt(anmeldungen)} Anmeldungen` },
    { label: "Landingpage → Kauf", ist: fmtPct(lp2kauf), ziel: "0,5–2 %", status: rateStatus(lp2kauf, 0.5, 2, besucher), basis: `${fmtInt(bezahlt)} bezahlt / ${fmtInt(besucher)} Besucher` },
  ];

  // Seite je utm_campaign
  const keys = new Set<string>();
  site.events.forEach((e) => keys.add(e.utm_campaign || "ohne"));
  site.anmeldungen.forEach((a) => keys.add(a.utm_campaign || "ohne"));
  const perUtm = [...keys].sort().map((k) => {
    const v = new Set(site.events.filter((e) => (e.utm_campaign || "ohne") === k).map((e) => e.visitor_id)).size;
    const an = site.anmeldungen.filter((a) => (a.utm_campaign || "ohne") === k);
    const bz = an.filter((a) => a.bezahlt_am).length;
    return { k, besucher: v, anmeldungen: an.length, bezahlt: bz };
  });

  return (
    <div className="px-4 sm:px-8 pt-10 pb-32 max-w-[1400px]">
      <div className="mb-8">
        <p className="font-label text-xs font-bold text-outline mb-1">Case-Seminar · Founding Cohort {KOHORTE} · /CaseStudy</p>
        <h1 className="font-headline text-4xl italic text-on-surface leading-none">Von der Anzeige bis zur Zahlung</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-8">
        <Tile label="Werbeausgaben" value={fmtEur(spend)} />
        <Tile label="Link-Klicks" value={fmtInt(clicks)} />
        <Tile label="Besucher" value={fmtInt(besucher)} />
        <Tile label="Anmeldungen" value={`${fmtInt(anmeldungen)} / 10`} />
        <Tile label="Bezahlt" value={fmtInt(bezahlt)} sub={fmtEur(bezahlt * PREIS_EUR)} />
        <Tile label="Kosten pro Kauf" value={bezahlt ? fmtEur(spend / bezahlt) : "–"} sub={anmeldungen ? `${fmtEur(spend / anmeldungen)} pro Anmeldung` : undefined} />
      </div>

      <Card title="Kennzahlen gegen Planwerte">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-outline">
              <tr><th className="py-2 pr-4 font-semibold">Kennzahl</th><th className="py-2 pr-4 font-semibold text-right">Ist</th><th className="py-2 pr-4 font-semibold text-right">Ziel</th><th className="py-2 pr-4 font-semibold">Status</th><th className="py-2 font-semibold">Basis</th></tr>
            </thead>
            <tbody>
              {kpis.map((k) => (
                <tr key={k.label} className="border-t border-outline-variant/40">
                  <td className="py-3 pr-4 font-semibold text-on-surface">{k.label}</td>
                  <td className="py-3 pr-4 text-right tabular-nums whitespace-nowrap">{k.ist}</td>
                  <td className="py-3 pr-4 text-right tabular-nums whitespace-nowrap text-outline">{k.ziel}</td>
                  <td className="py-3 pr-4"><span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${toneClass[k.status.tone]}`}>{k.status.label}</span></td>
                  <td className="py-3 text-outline">{k.basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mt-5">
        <Card title="Meta-Kampagnen (Name enthält „CaseStudy“, gesamte Laufzeit)">
          {meta.error ? (
            <p className="text-sm text-error">Meta-Daten nicht verfügbar: {meta.error}</p>
          ) : meta.rows.length === 0 ? (
            <p className="text-sm text-outline">Noch keine Kampagne gefunden. Benenne die Kampagnen im Werbeanzeigenmanager z. B. „CaseStudy A“ und „CaseStudy B“.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-outline"><tr><th className="py-2 pr-3 font-semibold">Kampagne</th><th className="py-2 pr-3 font-semibold text-right">Impr.</th><th className="py-2 pr-3 font-semibold text-right">Klicks</th><th className="py-2 pr-3 font-semibold text-right">CTR</th><th className="py-2 pr-3 font-semibold text-right">CPC</th><th className="py-2 font-semibold text-right">Ausgaben</th></tr></thead>
                <tbody>
                  {meta.rows.map((r) => {
                    const i = num(r.impressions), c = num(r.inline_link_clicks), s = num(r.spend);
                    return (
                      <tr key={r.campaign_id} className="border-t border-outline-variant/40">
                        <td className="py-2 pr-3">{r.campaign_name}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{fmtInt(i)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{fmtInt(c)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{fmtPct(pct(c, i))}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{fmtEur(c ? s / c : null)}</td>
                        <td className="py-2 text-right tabular-nums">{fmtEur(s)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Landingpage je utm_campaign">
          {perUtm.length === 0 ? (
            <p className="text-sm text-outline">Noch keine Besuche. Verlinke die Anzeigen mit ?utm_source=meta&utm_campaign=A1 (bzw. A2, B).</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-outline"><tr><th className="py-2 pr-3 font-semibold">Kampagne</th><th className="py-2 pr-3 font-semibold text-right">Besucher</th><th className="py-2 pr-3 font-semibold text-right">Anmeld.</th><th className="py-2 pr-3 font-semibold text-right">LP → Int.</th><th className="py-2 pr-3 font-semibold text-right">Bezahlt</th><th className="py-2 font-semibold text-right">LP → Kauf</th></tr></thead>
                <tbody>
                  {perUtm.map((r) => (
                    <tr key={r.k} className="border-t border-outline-variant/40">
                      <td className="py-2 pr-3">{r.k}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmtInt(r.besucher)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmtInt(r.anmeldungen)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmtPct(pct(r.anmeldungen, r.besucher))}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmtInt(r.bezahlt)}</td>
                      <td className="py-2 text-right tabular-nums">{fmtPct(pct(r.bezahlt, r.besucher))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-outline mt-3">Besucher werden ohne Cookie gezählt (Tages-Hash aus IP und Browser): dieselbe Person an zwei Tagen zählt zweimal.</p>
        </Card>
      </div>

      <Card title={`Anmeldungen (${anmeldungen})`} className="mt-5">
        {site.error && <p className="text-sm text-error mb-3">Datenbank: {site.error}</p>}
        {anmeldungen === 0 ? (
          <p className="text-sm text-outline">Noch keine Anmeldungen.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-outline"><tr><th className="py-2 pr-3 font-semibold">Datum</th><th className="py-2 pr-3 font-semibold">Name</th><th className="py-2 pr-3 font-semibold">E-Mail</th><th className="py-2 pr-3 font-semibold">Rolle</th><th className="py-2 pr-3 font-semibold">Ort</th><th className="py-2 pr-3 font-semibold">Kampagne</th><th className="py-2 font-semibold">Bezahlt</th></tr></thead>
              <tbody>
                {site.anmeldungen.map((a) => (
                  <tr key={a.id} className="border-t border-outline-variant/40">
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{new Date(a.created_at).toLocaleDateString("de-AT")}</td>
                    <td className="py-2 pr-3">{a.name}{a.case_lead ? " · Case Lead" : ""}</td>
                    <td className="py-2 pr-3 break-all"><a className="underline" href={`mailto:${a.email}`}>{a.email}</a></td>
                    <td className="py-2 pr-3">{a.rolle}</td>
                    <td className="py-2 pr-3">{a.ort}</td>
                    <td className="py-2 pr-3">{a.utm_campaign || "ohne"}</td>
                    <td className="py-2">
                      {"bezahlt_am" in a ? <BezahltToggle id={a.id} bezahltAm={a.bezahlt_am ?? null} /> : <span className="text-xs text-outline">SQL fehlt</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-[0_12px_32px_-4px_rgba(45,52,51,0.06)]">
      <div className="font-label text-xs font-bold text-outline mb-2">{label}</div>
      <div className="font-headline text-2xl text-on-surface leading-none tabular-nums">{value}</div>
      {sub && <div className="font-label text-xs text-outline mt-1">{sub}</div>}
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-surface-container-lowest rounded-2xl p-6 shadow-[0_12px_32px_-4px_rgba(45,52,51,0.06)] ${className}`}>
      <h2 className="font-label text-sm font-bold text-on-surface mb-4">{title}</h2>
      {children}
    </section>
  );
}
