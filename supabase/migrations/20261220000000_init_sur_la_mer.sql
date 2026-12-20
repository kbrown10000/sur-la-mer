-- S/V Sur La Mer — Voyage Hub Database Schema
-- Migration: 20261220000000_init_sur_la_mer.sql
-- Enables strict Row-Level Security (RLS) and separates public roster entries from private contact info.

-- 1. PUBLIC NON-PII ROSTER TABLE
create table if not exists public.roster_entries (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(display_name) between 2 and 60),
  participation_type text not null check (participation_type in ('sail_leg', 'port_visit', 'both')),
  port_slugs text[] not null check (cardinality(port_slugs) >= 1),
  party_size integer not null default 1 check (party_size between 1 and 8),
  sailing_experience text check (sailing_experience in ('ocean_veteran', 'coastal_sailor', 'enthusiastic_rookie', 'land_lover')),
  hype_note text check (char_length(hype_note) <= 280),
  status text not null default 'interested' check (status in ('confirmed', 'interested', 'skipper')),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security on roster_entries
alter table public.roster_entries enable row level security;

-- Anon/Authenticated: Can read all public roster entries
drop policy if exists "roster_entries_public_read" on public.roster_entries;
create policy "roster_entries_public_read"
  on public.roster_entries
  for select
  to anon, authenticated
  using (true);

-- No public insert/update/delete policies for anon/authenticated.
-- Mutations run strictly through server route handlers via SUPABASE_SERVICE_ROLE_KEY.

-- 2. PRIVATE CONTACTS TABLE (STRICT PII ISOLATION)
create table if not exists public.rsvp_contacts (
  id uuid primary key default gen_random_uuid(),
  roster_entry_id uuid not null references public.roster_entries(id) on delete cascade,
  email text not null check (char_length(email) between 5 and 100),
  phone text check (char_length(phone) <= 30),
  private_notes text check (char_length(private_notes) <= 500),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security on rsvp_contacts
alter table public.rsvp_contacts enable row level security;

-- ZERO public policies on rsvp_contacts. Completely inaccessible to anon/authenticated.
-- Only server service role client or Supabase Dashboard admin can read/write.

-- 3. SEED SKIPPER ENTRY (Safe idempotent insert)
insert into public.roster_entries (
  id,
  display_name,
  participation_type,
  port_slugs,
  party_size,
  sailing_experience,
  hype_note,
  status,
  created_at
) values (
  '00000000-0000-0000-0000-000000000001',
  'Captain & Crew • S/V Sur La Mer',
  'both',
  array[
    'santa-barbara',
    'cabo-san-lucas',
    'zihuatanejo',
    'costa-rica',
    'panama-san-blas',
    'grand-cayman',
    'exuma-cays',
    'bermuda',
    'horta-azores',
    'gibraltar',
    'mallorca',
    'amalfi-italy'
  ],
  2,
  'ocean_veteran',
  'Casting off lines in Santa Barbara and moving the Blue Dot all the way to Italy!',
  'skipper',
  '2026-12-20T00:00:00Z'
) on conflict (id) do nothing;
