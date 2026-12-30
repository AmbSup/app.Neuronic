-- Wissen für die Anruf-KI: Freitext pro Sales-Programm (Firma, Team, Berater,
-- Kernkompetenzen, Angebote, Referenzen, Preise, FAQ). Wird in den System-Prompt
-- jedes Calls gerendert (src/lib/vapi-prompts/builder.ts → buildKnowledgeBlock).
alter table public.sales_programs
  add column if not exists knowledge_text text;

alter table public.sales_programs
  drop constraint if exists sales_programs_knowledge_text_len;
alter table public.sales_programs
  add constraint sales_programs_knowledge_text_len
  check (knowledge_text is null or char_length(knowledge_text) <= 20000);
