-- Migration: 20261226000000_global_voyage_collaboration.sql
-- Extends public.leg_hosts and public.anchorage_notes across all 9 global voyages + saved scenarios.
-- Preserves public.voyage_route_votes untouched and maintains ZERO public policies on private contact tables.

-- 1. Multi-voyage support on public.leg_hosts (existing flagship rows default to 'sb-to-amalfi-2027')
alter table public.leg_hosts
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027',
  add column if not exists corridor_id text;

alter table public.leg_hosts drop constraint if exists leg_hosts_leg_number_check;
alter table public.leg_hosts add constraint leg_hosts_leg_number_check check (leg_number >= 1);

alter table public.leg_hosts drop constraint if exists leg_hosts_leg_number_key;
alter table public.leg_hosts drop constraint if exists leg_hosts_voyage_leg_key;
alter table public.leg_hosts add constraint leg_hosts_voyage_leg_key unique (voyage_id, leg_number);
-- Note: unique (voyage_id, leg_number) already creates its backing B-tree index; no redundant index needed.

alter table public.leg_hosts enable row level security;
alter table public.leg_host_contacts enable row level security;
-- ZERO public policies on public.leg_host_contacts (service-role ONLY).

-- 2. Corridor-level scoping on public.anchorage_notes
alter table public.anchorage_notes
  add column if not exists corridor_id text;

create index if not exists idx_anchorage_notes_corridor
  on public.anchorage_notes (corridor_id)
  where corridor_id is not null;

create index if not exists idx_anchorage_notes_voyage_corridor
  on public.anchorage_notes (voyage_id, corridor_id);
