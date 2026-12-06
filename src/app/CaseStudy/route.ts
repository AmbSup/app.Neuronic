import html from "./case-study-html";

// Öffentliche Kursseite unter /CaseStudy. Anmeldungen gehen per Publishable Key
// direkt an Supabase (Tabelle kurs_anmeldungen, nur INSERT erlaubt; Zahlen über rpc kurs_stand).
export const dynamic = "force-static";

export function GET() {
  const body = html
    .replace("__SB_URL__", process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")
    .replace("__SB_KEY__", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "");
  return new Response(body, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
