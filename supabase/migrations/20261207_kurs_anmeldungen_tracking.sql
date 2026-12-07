-- Case-Seminar: Kampagnen-Zuordnung und Zahlungsstatus für kurs_anmeldungen.
-- Einmal im Supabase SQL-Editor des Projekts frsobblncygkmdtrarhq ausführen.

alter table public.kurs_anmeldungen
  add column if not exists utm_source   text check (char_length(utm_source)   <= 100),
  add column if not exists utm_medium   text check (char_length(utm_medium)   <= 100),
  add column if not exists utm_campaign text check (char_length(utm_campaign) <= 100),
  add column if not exists bezahlt_am   timestamptz;

-- Neue Spalten im API-Cache bekannt machen
notify pgrst, 'reload schema';

-- Direkte Einträge über den öffentlichen Schlüssel dürfen sich nicht selbst als bezahlt markieren
drop policy if exists "anmelden" on public.kurs_anmeldungen;
create policy "anmelden" on public.kurs_anmeldungen
  for insert to anon
  with check (kohorte = '2027-03' and einwilligung and bezahlt_am is null);
