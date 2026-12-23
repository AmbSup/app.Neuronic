import { createClient } from "@supabase/supabase-js";

// Privater Bucket content-media und Tabelle media_assets: Zugriff nur serverseitig
// über den Service-Role-Key. Die Tabelle ist (noch) nicht in src/types/database.ts,
// daher ein untypisierter Client.
export function contentAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
