-- Migration: 20261226010000_voyage_readiness_and_watches.sql
-- Persisted Offshore Watch Bill configuration & Pre-Departure Readiness Checklist state per voyage/leg.
-- Strictly additive & idempotent; public SELECT (zero PII), service-role authenticated writes only.

create table if not exists public.voyage_readiness_state (
  id uuid primary key default gen_random_uuid(),
  voyage_id text not null check (char_length(voyage_id) between 1 and 120),
  leg_number integer not null default 0 check (leg_number >= 0 and leg_number <= 30),
  watch_config jsonb not null default '{}'::jsonb,
  checklist_items jsonb not null default '{}'::jsonb,
  custom_items jsonb not null default '[]'::jsonb,
  updated_by_crew_id uuid references public.crew_accounts(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint voyage_readiness_state_voyage_leg_key unique (voyage_id, leg_number)
);
-- Note: unique (voyage_id, leg_number) already creates its backing B-tree index; no redundant index needed.

alter table public.voyage_readiness_state enable row level security;

drop policy if exists "voyage_readiness_state_public_read" on public.voyage_readiness_state;
create policy "voyage_readiness_state_public_read"
  on public.voyage_readiness_state
  for select
  to anon, authenticated
  using (true);
-- ZERO direct anon/authenticated write policies; all mutations validated server-side via service-role key.
