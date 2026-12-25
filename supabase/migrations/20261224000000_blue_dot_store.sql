-- S/V Sur La Mer — The Blue Dot Store (Batch 01 Print-Run Reservations & Votes)
-- Migration: 20261224000000_blue_dot_store.sql
-- Strict Row-Level Security (RLS):
-- - public.store_reservations: PUBLIC SELECT (zero PII), service-role INSERT
-- - public.store_reservation_contacts: ZERO PUBLIC POLICIES (service-role ONLY — strict PII isolation)
-- - public.store_item_votes: PUBLIC SELECT, service-role INSERT/DELETE

-- ---------------------------------------------------------------------------
-- 1. STORE RESERVATIONS (PUBLIC BOARD — ZERO PII)
-- ---------------------------------------------------------------------------
create table if not exists public.store_reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_code text unique not null check (char_length(reservation_code) between 6 and 24),
  display_name text not null check (char_length(display_name) between 2 and 60),
  handoff_method text not null check (
    handoff_method in ('santa_barbara', 'milestone_port', 'ship_home')
  ),
  handoff_port_slug text,
  crew_note text check (crew_note is null or char_length(crew_note) <= 240),
  items_json jsonb not null default '[]'::jsonb,
  total_items integer not null check (total_items between 1 and 100),
  estimated_total_usd integer not null check (estimated_total_usd between 1 and 10000),
  created_at timestamptz not null default now()
);

alter table public.store_reservations enable row level security;

drop policy if exists "store_reservations_public_read" on public.store_reservations;
create policy "store_reservations_public_read"
  on public.store_reservations
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_store_reservations_created_at
  on public.store_reservations (created_at desc);

-- ---------------------------------------------------------------------------
-- 2. STORE RESERVATION CONTACTS (PRIVATE — ZERO PUBLIC POLICIES)
-- ---------------------------------------------------------------------------
create table if not exists public.store_reservation_contacts (
  reservation_id uuid primary key references public.store_reservations(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 120),
  shipping_notes text check (shipping_notes is null or char_length(shipping_notes) <= 300),
  created_at timestamptz not null default now()
);

alter table public.store_reservation_contacts enable row level security;
-- Intentionally ZERO public policies on store_reservation_contacts.

-- ---------------------------------------------------------------------------
-- 3. STORE ITEM VOTES (PUBLIC SELECT, SERVICE-ROLE WRITES)
-- ---------------------------------------------------------------------------
create table if not exists public.store_item_votes (
  id uuid primary key default gen_random_uuid(),
  item_slug text not null check (char_length(item_slug) between 2 and 64),
  voter_key text not null check (char_length(voter_key) between 4 and 64),
  created_at timestamptz not null default now(),
  unique (item_slug, voter_key)
);

alter table public.store_item_votes enable row level security;

drop policy if exists "store_item_votes_public_read" on public.store_item_votes;
create policy "store_item_votes_public_read"
  on public.store_item_votes
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_store_item_votes_slug
  on public.store_item_votes (item_slug);
