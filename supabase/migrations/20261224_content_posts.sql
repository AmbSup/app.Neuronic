-- Redaktionsplan: eine Zeile pro Veröffentlichungstag und Kanal.
-- Der tägliche n8n-Ablauf ruft /api/content-plan/prepare auf. Die Route erzeugt für
-- alle "geplant"-Zeilen des Zieltags die Grafik und legt in Buffer einen ENTWURF an.
-- Veröffentlicht wird nie automatisch: Martin plant die Entwürfe in Buffer selbst ein.

create table if not exists public.content_posts (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  publish_date    date not null,
  block           text not null,                 -- z.B. 'business-cases-1'
  day_no          int  not null check (day_no between 1 and 31),
  case_key        text,                          -- z.B. 'svb'
  kind            text not null check (kind in ('frage', 'aufloesung', 'rueckblick', 'sonstiges')),
  channel         text not null check (channel in ('linkedin', 'instagram', 'tiktok', 'youtube')),
  text            text not null,
  first_comment   text,                          -- manuell zu posten (Gratis-Plan von Buffer)
  graphic         jsonb,                         -- Eingabe für /api/content-graphics
  media_asset_id  uuid references public.media_assets(id) on delete set null,
  buffer_asset_id text,
  buffer_post_id  text,
  status          text not null default 'geplant'
                  check (status in ('geplant', 'entwurf', 'fehler', 'veroeffentlicht', 'uebersprungen')),
  error           text,
  prepared_at     timestamptz,
  unique (publish_date, channel)
);

create index if not exists content_posts_date_status on public.content_posts (publish_date, status);

create or replace function public.content_posts_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists content_posts_touch on public.content_posts;
create trigger content_posts_touch before update on public.content_posts
  for each row execute function public.content_posts_touch();

-- Nur serverseitig über den Service-Role-Key.
alter table public.content_posts enable row level security;
revoke all on public.content_posts from anon, authenticated;
