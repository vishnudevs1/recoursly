-- Recoursly Phase 3: dispute packs.
--
-- Adds three columns to the disputes table. Safe to run more than once.
--   details           the extra answers from the dispute form (requested resolution, timeline, ...)
--   evidence_summary  the "what happened" text shown on the evidence summary page
--   updated_at        when the dispute pack was last changed
alter table public.disputes
  add column if not exists details jsonb not null default '{}'::jsonb,
  add column if not exists evidence_summary text,
  add column if not exists updated_at timestamptz not null default now();
