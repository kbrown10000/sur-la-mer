-- S/V Sur La Mer — Alternate Route Ballot & Crew Endorsements
-- Migration: 20261225010000_voyage_route_votes.sql
-- Strictly additive, idempotent on re-run.
-- Public collaboration table: SELECT allowed for anon/authenticated;
-- ALL writes run server-side via SUPABASE_SERVICE_ROLE_KEY.

create table if not exists public.voyage_route_votes (
  id uuid primary key default gen_random_uuid(),
  voyage_id text not null check (char_length(voyage_id) between 2 and 120),
  voter_key text not null check (char_length(voter_key) between 4 and 80),
  crew_id uuid references public.crew_accounts(id) on delete set null,
  voter_name text check (voter_name is null or char_length(voter_name) between 1 and 40),
  preference_tier text not null default 'would_join' check (
    preference_tier in ('top_pick', 'would_join')
  ),
  pitch_note text check (pitch_note is null or char_length(pitch_note) <= 220),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (voyage_id, voter_key)
);

alter table public.voyage_route_votes enable row level security;

drop policy if exists "voyage_route_votes_public_read" on public.voyage_route_votes;
create policy "voyage_route_votes_public_read"
  on public.voyage_route_votes
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_voyage_route_votes_voyage
  on public.voyage_route_votes (voyage_id, preference_tier);

create index if not exists idx_voyage_route_votes_voter
  on public.voyage_route_votes (voter_key, preference_tier);
