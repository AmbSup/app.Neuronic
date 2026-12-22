-- Mediathek für den Social-Media-Content (LinkedIn, Instagram, TikTok, YouTube).
-- Fotos, Grafiken und Videos liegen im PRIVATEN Bucket content-media.
-- Zugriff nur über den Service-Role-Key (App-API und n8n), nie direkt aus dem Browser:
-- keine Storage-Policies, RLS auf der Tabelle ohne Policies.

insert into storage.buckets (id, name, public, allowed_mime_types)
values (
  'content-media', 'content-media', false,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm']
)
on conflict (id) do update
  set public = false,
      allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.media_assets (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  storage_path  text not null unique,
  preview_path  text,
  file_name     text not null check (char_length(file_name) <= 300),
  mime_type     text not null,
  size_bytes    bigint,
  width         int,
  height        int,
  duration_s    numeric(8,2),
  -- foto_ich = Foto von Martin, foto = sonstiges Foto, grafik, video, logo
  kind          text not null check (kind in ('foto_ich','foto','grafik','video','logo')),
  -- eigen = selbst erstellt, envato = Envato Elements, ki = KI-generiert
  source        text not null default 'eigen' check (source in ('eigen','envato','ki','andere')),
  -- Envato: Lizenz-/Projekt-Registrierung (Pflicht bei Envato Elements)
  license_note  text check (char_length(license_note) <= 500),
  title         text check (char_length(title) <= 200),
  description   text check (char_length(description) <= 2000),
  tags          text[] not null default '{}',
  -- Content-Blöcke: case = Business Cases, funnel = KI-Funnel, netzwerk = KI-Netzwerk & Videos
  themes        text[] not null default '{}' check (themes <@ array['case','funnel','netzwerk']),
  ai_tagged     boolean not null default false,
  used_count    int not null default 0,
  last_used_at  timestamptz,
  uploaded_by   uuid references auth.users(id) on delete set null,
  constraint media_assets_envato_license check (source <> 'envato' or license_note is not null)
);

create index if not exists media_assets_created_idx on public.media_assets (created_at desc);
create index if not exists media_assets_tags_idx on public.media_assets using gin (tags);
create index if not exists media_assets_themes_idx on public.media_assets using gin (themes);
create index if not exists media_assets_kind_idx on public.media_assets (kind);

alter table public.media_assets enable row level security;
-- Absichtlich keine Policies: nur Service-Role (App-Server, n8n) liest und schreibt.
revoke all on public.media_assets from anon, authenticated;
