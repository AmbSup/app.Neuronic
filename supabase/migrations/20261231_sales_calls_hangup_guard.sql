-- GPT-Live Aufleg-Wächter (/api/webhook/vapi-gpt-live): Zeitstempel aus dem
-- Live-Verlauf, damit der Server den Anruf nach einer Verabschiedung beendet,
-- wenn die KI das Auflegen nicht selbst auslöst.
alter table public.sales_calls
  add column if not exists live_farewell_at timestamptz,
  add column if not exists live_customer_spoke_at timestamptz,
  add column if not exists live_end_requested_at timestamptz;
comment on column public.sales_calls.live_farewell_at is 'GPT-Live Aufleg-Wächter: Zeitpunkt der letzten Verabschiedung im Live-Verlauf';
comment on column public.sales_calls.live_customer_spoke_at is 'GPT-Live Aufleg-Wächter: letzte inhaltliche Wortmeldung des Kunden';
comment on column public.sales_calls.live_end_requested_at is 'GPT-Live Aufleg-Wächter: end-call über Vapi Live Call Control angefordert';
