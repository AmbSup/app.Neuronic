-- Bedarfstest Kromatic: jeder Klick auf "Interesse melden" auf /kromatic.
-- Kein öffentlicher Zugriff: Schreiben nur über /api/kromatic/interest (Service-Role),
-- Lesen nur in der Operator-Auswertung.
create table if not exists public.kromatic_interest (
  id uuid primary key default gen_random_uuid(),
  product_id text not null check (char_length(product_id) <= 64),
  variant text check (char_length(variant) <= 40),
  email text check (char_length(email) <= 254),
  consent boolean not null default false,
  visitor_id text check (char_length(visitor_id) <= 64),
  created_at timestamptz not null default now(),
  constraint kromatic_interest_email_needs_consent check (email is null or consent)
);
create index if not exists kromatic_interest_product_idx on public.kromatic_interest (product_id);
alter table public.kromatic_interest enable row level security;
