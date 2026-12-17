import { createAdminClient } from "@/lib/supabase/admin";
import { icons } from "@/lib/og/icons";
import { renderOgImage } from "@/lib/og/render";

// Fallback-Vorschaubild für Funnels. Greift nur, wenn generateMetadata in
// page.tsx kein eigenes Bild (Job-Ad-Image / Hero-Block) gefunden hat —
// Next.js nutzt die Datei nur, wenn openGraph.images dort nicht gesetzt ist.

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Funnel";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("funnels")
    .select(
      "name, language, sales_program_id, job:jobs(title, company:companies(name)), sales_program:sales_programs(company:companies(name))",
    )
    .eq("slug", slug)
    .maybeSingle();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = data as any;
  const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v);
  const job = one(d?.job);
  const program = one(d?.sales_program);
  const isSales = Boolean(d?.sales_program_id);
  const en = (d?.language ?? "de").toLowerCase() === "en";
  const company = isSales ? one(program?.company)?.name : one(job?.company)?.name;

  if (isSales) {
    return renderOgImage({
      eyebrow: company ?? (en ? "Special offer" : "Special-Aktion"),
      title: d?.name ?? (en ? "Special offer" : "Special-Aktion"),
      subtitle: en ? "Discover now" : "Jetzt entdecken",
      icon: icons.Sparkles,
      accent: "#0095B3",
    });
  }
  return renderOgImage({
    eyebrow: company ?? (en ? "Now hiring" : "Wir stellen ein"),
    title: job?.title ?? d?.name ?? (en ? "Open position" : "Offene Stelle"),
    subtitle: en ? "Apply now — in just a few minutes" : "Jetzt bewerben — in wenigen Minuten",
    icon: icons.BriefcaseBusiness,
    accent: "#7257E8",
  });
}
