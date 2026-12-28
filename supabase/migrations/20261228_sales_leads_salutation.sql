alter table public.sales_leads
  add column if not exists salutation text
    check (salutation in ('Herr', 'Frau'));

comment on column public.sales_leads.salutation is
  'Anrede für den KI-Anruf: Herr oder Frau. NULL = unbekannt, dann spricht die KI den vollen Namen.';
