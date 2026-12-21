// Titelbild eines Funnels. Gleiche Auswahl für die Showcase-Karte und den
// Funnel-Player, damit Besucher auf der Funnel-Seite das Bild wiederfinden,
// mit dem sie geklickt haben.
//
// Priorität:
//   1. HERO_OVERRIDES (fest gepinnt pro Slug)
//   2. erstes sales_offers.image_url des Programms (nur Sales)
//   3. erster "image"-Block auf Page 1 (content.url)
//   4. erster "profile_header"-Block (content.image_url), typisch für Recruiting
//   5. kein Bild

// Per-Slug-Overrides: wenn die im Funnel gespeicherten Bilder optisch
// unpassend sind (z.B. Logo statt Hero). Unsplash-Stock ist hier OK.
export const HERO_OVERRIDES: Record<string, string> = {
  "photovoltaik-spezial-angebot":
    "https://images.unsplash.com/photo-1509391366360-2e959784a276?w=1200",
  "b2b-closer":
    "https://images.unsplash.com/photo-1521791136064-7986c2920216?w=1200",
  // Marketing-Dogfood-Funnels: KI-Anruf-Vibe (Headset / Handy / Interview)
  "demo-sales":
    "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=1200",
  "demo-sales-en":
    "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=1200",
  "demo-recruiting":
    "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1200",
  "demo-recruiting-en":
    "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1200",
};

type RawBlock = { type?: string; content?: Record<string, unknown> };

export function extractHeroFromBlocks(blocks: unknown): string | null {
  if (!Array.isArray(blocks)) return null;
  for (const b of blocks as RawBlock[]) {
    if (b?.type === "image" && typeof b.content?.url === "string" && b.content.url) {
      return b.content.url;
    }
  }
  for (const b of blocks as RawBlock[]) {
    if (b?.type === "profile_header" && typeof b.content?.image_url === "string" && b.content.image_url) {
      return b.content.image_url;
    }
  }
  return null;
}

export function resolveFunnelHero(input: {
  slug: string;
  offerImage?: string | null;
  firstPageBlocks?: unknown;
}): string | null {
  return (
    HERO_OVERRIDES[input.slug] ??
    input.offerImage ??
    extractHeroFromBlocks(input.firstPageBlocks) ??
    null
  );
}
