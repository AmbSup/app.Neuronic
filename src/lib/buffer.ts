// Schlanker Client für die Buffer-API (https://developers.buffer.com).
// Schlüssel: BUFFER_API_KEY (Buffer → Settings → API; Scopes posts:write, assets:read, assets:write).
// Diese App legt in Buffer ausschließlich ENTWÜRFE an (saveToDraft: true).

const GRAPHQL = "https://api.buffer.com";
const UPLOADS = "https://uploads.buffer.com/uploads/url";

/** Kanäle der Organisation "My Organization" (aus Buffers list_channels, 23.12.2026). */
export const BUFFER_ORG_ID = process.env.BUFFER_ORG_ID ?? "5bdc2c10219a5d577174e89a";
export const BUFFER_CHANNELS: Record<"linkedin" | "instagram" | "tiktok", string> = {
  linkedin: process.env.BUFFER_CHANNEL_LINKEDIN ?? "6b2ad36601be4a856cb826bb",
  instagram: process.env.BUFFER_CHANNEL_INSTAGRAM ?? "68c3d2f376363a8367bd0d3b",
  tiktok: process.env.BUFFER_CHANNEL_TIKTOK ?? "69aab3863f3b94a1212026da",
};

export class BufferError extends Error {}

function apiKey() {
  const key = process.env.BUFFER_API_KEY;
  if (!key) throw new BufferError("BUFFER_API_KEY ist nicht gesetzt");
  return key;
}

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(GRAPHQL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await res.json().catch(() => null)) as { data?: T; errors?: { message: string; extensions?: { code?: string } }[] } | null;
  if (!res.ok || !json || json.errors?.length) {
    const e = json?.errors?.[0];
    throw new BufferError(`Buffer ${res.status}: ${e?.extensions?.code ?? ""} ${e?.message ?? "keine Antwort"}`.trim());
  }
  return json.data as T;
}

type AssetStatus = { id: string; status: "ready" | "processing" | "failed" };

/** Lädt ein Bild von einer öffentlich abrufbaren URL (z.B. signierte Supabase-URL) zu Buffer. */
export async function uploadImageFromUrl(url: string, filename: string): Promise<string> {
  const res = await fetch(UPLOADS, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json", Prefer: "wait=30" },
    body: JSON.stringify({ url, metadata: { filename, organizationId: BUFFER_ORG_ID } }),
  });
  const body = (await res.json().catch(() => null)) as (AssetStatus & { message?: string }) | null;
  if (!res.ok || !body?.id) throw new BufferError(`Buffer-Upload ${res.status}: ${body?.message ?? "unbekannter Fehler"}`);
  if (body.status === "ready") return body.id;
  if (body.status === "failed") throw new BufferError("Buffer konnte das Bild nicht verarbeiten");

  // Noch in Arbeit: abfragen, bis es bereit ist (5 s, dann verdoppeln, höchstens ~45 s insgesamt).
  let wait = 5000;
  for (let waited = 0; waited < 45000; waited += wait, wait = Math.min(wait * 2, 20000)) {
    await new Promise((r) => setTimeout(r, wait));
    const data = await gql<{ assets: { edges: { node: AssetStatus }[] } }>(
      `query Assets($input: AssetsInput!) { assets(input: $input) { edges { node { id status } } } }`,
      { input: { organizationId: BUFFER_ORG_ID, ids: [body.id] } },
    );
    const s = data.assets?.edges?.[0]?.node?.status;
    if (s === "ready") return body.id;
    if (s === "failed") throw new BufferError("Buffer konnte das Bild nicht verarbeiten");
  }
  throw new BufferError("Buffer verarbeitet das Bild noch (Zeitüberschreitung)");
}

export type DraftInput = {
  channel: keyof typeof BUFFER_CHANNELS;
  text: string;
  imageAssetId?: string;
  altText?: string;
};

/** Legt einen Entwurf an. Gibt die Buffer-Post-ID zurück. */
export async function createDraft(d: DraftInput): Promise<string> {
  const input: Record<string, unknown> = {
    channelId: BUFFER_CHANNELS[d.channel],
    schedulingType: "automatic",
    mode: "addToQueue",
    saveToDraft: true,
    text: d.text,
    assets: d.imageAssetId ? [{ image: { id: d.imageAssetId, metadata: { altText: d.altText ?? "" } } }] : [],
  };
  if (d.channel === "instagram") input.metadata = { instagram: { type: "post", shouldShareToFeed: true } };

  const data = await gql<{ createPost: { post?: { id: string }; message?: string } }>(
    `mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess { post { id } }
        ... on MutationError { message }
      }
    }`,
    { input },
  );
  const id = data.createPost?.post?.id;
  if (!id) throw new BufferError(`Buffer: ${data.createPost?.message ?? "Entwurf nicht angelegt"}`);
  return id;
}
