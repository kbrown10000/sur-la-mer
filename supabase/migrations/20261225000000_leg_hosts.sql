-- S/V Sur La Mer — Hosted / Sponsored Legs ("Family, Friends & Bots at Work Colleague Legs")
-- Migration: 20261225000000_leg_hosts.sql
-- Strict Row-Level Security (RLS):
-- - public.leg_hosts: PUBLIC SELECT (zero PII), service-role INSERT/UPDATE
-- - public.leg_host_contacts: ZERO PUBLIC POLICIES (service-role ONLY — strict PII isolation)

create table if not exists public.leg_hosts (
  id uuid primary key default gen_random_uuid(),
  leg_number integer unique not null check (leg_number between 1 and 11),
  host_name text not null check (char_length(host_name) between 2 and 60),
  theme text not null check (
    theme in ('family', 'friends', 'colleagues-bots', 'celebration')
  ),
  title text not null check (char_length(title) between 3 and 80),
  tagline text not null check (char_length(tagline) between 8 and 220),
  bots_at_work_summary text check (
    bots_at_work_summary is null or char_length(bots_at_work_summary) <= 240
  ),
  created_at timestamptz not null default now()
);

alter table public.leg_hosts enable row level security;

drop policy if exists "leg_hosts_public_read" on public.leg_hosts;
create policy "leg_hosts_public_read"
  on public.leg_hosts
  for select
  to anon, authenticated
  using (true);

create table if not exists public.leg_host_contacts (
  leg_host_id uuid primary key references public.leg_hosts(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 120),
  created_at timestamptz not null default now()
);

alter table public.leg_host_contacts enable row level security;
-- Intentionally ZERO public policies on leg_host_contacts.
