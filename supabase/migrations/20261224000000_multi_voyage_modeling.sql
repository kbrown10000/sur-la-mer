-- S/V Sur La Mer — Multi-Destination Voyage Modeling Additive Migration
-- Migration: 20261224000000_multi_voyage_modeling.sql
-- Strictly additive, 100% idempotent on re-run, zero destructive drops of user data.
-- Preserves zero-public-policy RLS on private tables (crew_accounts,
-- leg_registration_private_notes, rsvp_contacts).
-- Option A (Physical-Place Global Votes): public.anchorage_votes intentionally
-- retains primary key (anchorage_id, crew_id) WITHOUT adding a voyage_id column.

-- ---------------------------------------------------------------------------
-- 1. ADD voyage_id & corridor_id TO VOYAGE-SCOPED TABLES (FLAGSHIP DEFAULT)
--    (anchorage_votes intentionally remains physical-anchorage-scoped via PK (anchorage_id, crew_id))
-- ---------------------------------------------------------------------------
alter table public.leg_registrations
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027',
  add column if not exists corridor_id text;

alter table public.passage_plans
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027',
  add column if not exists corridor_id text;

alter table public.custom_anchorages
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027',
  add column if not exists corridor_id text;

alter table public.anchorage_notes
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027';

-- ---------------------------------------------------------------------------
-- 2. IDEMPOTENTLY RELAX leg_number (1..11 -> >= 1), UPDATE UNIQUE KEY,
--    AND RAISE MILEPOST / CUMULATIVE NM CAPS
-- ---------------------------------------------------------------------------
alter table public.leg_registrations drop constraint if exists leg_registrations_leg_number_check;
alter table public.leg_registrations add constraint leg_registrations_leg_number_check check (leg_number >= 1);
alter table public.leg_registrations drop constraint if exists leg_registrations_crew_id_leg_number_key;
alter table public.leg_registrations drop constraint if exists leg_registrations_crew_voyage_leg_key;
alter table public.leg_registrations add constraint leg_registrations_crew_voyage_leg_key unique (crew_id, voyage_id, leg_number);

alter table public.passage_plans drop constraint if exists passage_plans_leg_number_check;
alter table public.passage_plans add constraint passage_plans_leg_number_check check (leg_number >= 1);

alter table public.custom_anchorages drop constraint if exists custom_anchorages_leg_number_check;
alter table public.custom_anchorages add constraint custom_anchorages_leg_number_check check (leg_number >= 1);
alter table public.custom_anchorages drop constraint if exists custom_anchorages_milepost_nm_check;
alter table public.custom_anchorages add constraint custom_anchorages_milepost_nm_check check (milepost_nm between 0 and 25000);

alter table public.anchorage_votes drop constraint if exists anchorage_votes_leg_number_check;
alter table public.anchorage_votes add constraint anchorage_votes_leg_number_check check (leg_number >= 1);

alter table public.anchorage_notes drop constraint if exists anchorage_notes_leg_number_check;
alter table public.anchorage_notes add constraint anchorage_notes_leg_number_check check (leg_number >= 1);

alter table public.voyage_dispatches drop constraint if exists voyage_dispatches_cumulative_nm_check;
alter table public.voyage_dispatches add constraint voyage_dispatches_cumulative_nm_check check (cumulative_nm between 0 and 50000);

-- ---------------------------------------------------------------------------
-- 3. COMPOSITE (voyage_id, leg_number) INDEXES FOR VOYAGE-SCOPED READS & UNPINNING
-- ---------------------------------------------------------------------------
create index if not exists idx_leg_registrations_voyage_leg
  on public.leg_registrations (voyage_id, leg_number);

create index if not exists idx_passage_plans_voyage_leg
  on public.passage_plans (voyage_id, leg_number);

create index if not exists idx_custom_anchorages_voyage_leg
  on public.custom_anchorages (voyage_id, leg_number);

create index if not exists idx_anchorage_notes_voyage_leg
  on public.anchorage_notes (voyage_id, leg_number);

-- ---------------------------------------------------------------------------
-- 4. MULTI-DESTINATION VOYAGE SCENARIOS (PUBLIC SELECT, SERVICE-ROLE WRITES)
-- ---------------------------------------------------------------------------
create table if not exists public.voyage_scenarios (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (char_length(slug) between 3 and 80),
  crew_id uuid not null references public.crew_accounts(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  description text check (description is null or char_length(description) <= 400),
  vessel_profile_id text not null default 'jeanneau-so-49',
  origin_node_id text not null,
  destination_node_id text not null,
  corridor_refs jsonb not null default '[]'::jsonb,
  layovers jsonb not null default '[]'::jsonb,
  start_date date not null,
  naming_mode text not null default 'dual' check (naming_mode in ('dual', 'international', 'us-federal')),
  is_official boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.voyage_scenarios enable row level security;

drop policy if exists "voyage_scenarios_public_read" on public.voyage_scenarios;
create policy "voyage_scenarios_public_read"
  on public.voyage_scenarios
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_voyage_scenarios_origin_dest
  on public.voyage_scenarios (origin_node_id, destination_node_id, updated_at desc);
