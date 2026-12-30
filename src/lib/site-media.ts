// Große Website-Videos liegen in Supabase Storage (öffentlicher Bucket "Public",
// Ordner site/videos/) statt in /public. So trägt nicht jedes Vercel-Deployment
// sie erneut mit (Deployment Storage). Vorschaubilder (Poster) bleiben in /public.
const BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/Public/site/videos`;

/** Öffentliche URL eines Website-Videos, z.B. siteVideo("n2/company.mp4"). */
export function siteVideo(path: string): string {
  return `${BASE}/${path}`;
}
