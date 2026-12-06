-- Case-Seminar „Silicon Valley am Diskussionstisch“
-- Einmal im Supabase SQL-Editor des Projekts ausführen (frsobblncygkmdtrarhq).
-- Legt die Tabelle für Anmeldungen an und eine Funktion, die nur Zahlen nach außen gibt:
-- Teilnehmerzahl der Kohorte und Stimmen pro Case. Namen und E-Mails bleiben privat.

create table if not exists public.kurs_anmeldungen (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  kohorte       text not null default '2027-03',
  name          text not null check (char_length(name) between 2 and 120),
  email         text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  rolle         text check (rolle in ('Studierende:r','Führungskraft','Andere')),
  ort           text check (ort in ('Wien','Online','Beides')),
  tage          text[] not null default '{}',
  case_lead     boolean not null default false,
  cases         text[] not null check (cardinality(cases) = 12),
  nachricht     text check (char_length(nachricht) <= 2000),
  einwilligung  boolean not null check (einwilligung)
);

-- Eine Anmeldung pro E-Mail und Kohorte
create unique index if not exists kurs_anmeldungen_email_kohorte
  on public.kurs_anmeldungen (kohorte, lower(email));

alter table public.kurs_anmeldungen enable row level security;

-- Besucher der Website dürfen sich nur eintragen, nichts lesen, ändern oder löschen
drop policy if exists "anmelden" on public.kurs_anmeldungen;
create policy "anmelden" on public.kurs_anmeldungen
  for insert to anon
  with check (kohorte = '2027-03' and einwilligung);

grant insert on public.kurs_anmeldungen to anon;

-- Öffentlicher Stand: nur Zahlen
create or replace function public.kurs_stand(p_kohorte text)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'teilnehmer', (select count(*) from kurs_anmeldungen where kohorte = p_kohorte),
    'stimmen', coalesce((
      select json_object_agg(c, n) from (
        select unnest(cases) as c, count(*) as n
        from kurs_anmeldungen where kohorte = p_kohorte
        group by 1
      ) t), '{}'::json)
  );
$$;

revoke all on function public.kurs_stand(text) from public;
grant execute on function public.kurs_stand(text) to anon, authenticated;

-- Deine Anmeldungen ansehen (im SQL-Editor):
-- select created_at, name, email, rolle, ort, tage, case_lead, cases, nachricht
-- from public.kurs_anmeldungen order by created_at;
