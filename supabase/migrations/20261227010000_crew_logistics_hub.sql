-- Migration: 20261227010000_crew_logistics_hub.sql
-- Crew-gated Logistics Hub: SO 49 berth allocations, crew flight arrival/departure tracker,
-- and sailing/medical qualifications.
-- STRICT SECURITY: RLS enabled with ZERO public access policies on ALL 3 tables (service-role ONLY).
-- Preserves public.voyage_route_votes and all 24 existing tables untouched.

-- 1. CREW QUALIFICATIONS & PRIVATE SAFETY PROFILE (1 row per crew_accounts.id)
create table if not exists public.crew_qualifications (
  crew_id uuid primary key references public.crew_accounts(id) on delete cascade,
  certifications text[] not null default '{}',
  offshore_nm integer not null default 0 check (offshore_nm between 0 and 250000),
  night_watch_experience boolean not null default false,
  can_stand_solo_watch boolean not null default false,
  first_aid_expiry date,
  dietary_notes text check (dietary_notes is null or char_length(dietary_notes) <= 240),
  -- Strictly self + skipper only (never returned to other crew members):
  emergency_contact_name text check (emergency_contact_name is null or char_length(emergency_contact_name) <= 100),
  emergency_contact_phone text check (emergency_contact_phone is null or char_length(emergency_contact_phone) <= 60),
  emergency_contact_relation text check (emergency_contact_relation is null or char_length(emergency_contact_relation) <= 60),
  medical_notes text check (medical_notes is null or char_length(medical_notes) <= 400),
  updated_at timestamptz not null default now()
);
alter table public.crew_qualifications enable row level security;
-- Intentionally ZERO public RLS policies (service-role ONLY via authenticated Next.js API routes).

-- 2. SUN ODYSSEY 49 BERTH ASSIGNMENTS (per voyage + leg + berth slot)
create table if not exists public.voyage_berth_assignments (
  id uuid primary key default gen_random_uuid(),
  voyage_id text not null default 'sb-to-amalfi-2027' check (char_length(voyage_id) between 1 and 120),
  leg_number integer not null check (leg_number between 1 and 30),
  berth_id text not null check (berth_id in (
    'owner-suite-port',
    'owner-suite-stbd',
    'port-aft-port',
    'port-aft-stbd',
    'stbd-aft-port',
    'stbd-aft-stbd',
    'saloon-port-sea',
    'saloon-stbd-sea'
  )),
  crew_id uuid references public.crew_accounts(id) on delete set null,
  occupant_label text check (occupant_label is null or char_length(occupant_label) <= 60),
  status text not null default 'requested' check (status in ('requested', 'assigned', 'confirmed')),
  note text check (note is null or char_length(note) <= 200),
  assigned_by_crew_id uuid references public.crew_accounts(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint voyage_berth_assignments_unique_slot unique (voyage_id, leg_number, berth_id)
);
create index if not exists idx_voyage_berth_assignments_voyage_leg
  on public.voyage_berth_assignments (voyage_id, leg_number);
alter table public.voyage_berth_assignments enable row level security;
-- Intentionally ZERO public RLS policies (service-role ONLY via authenticated Next.js API routes).

-- 3. CREW TRAVEL & FLIGHT ARRIVAL/DEPARTURE TRACKER (per crew + voyage + leg)
create table if not exists public.crew_travel_itineraries (
  id uuid primary key default gen_random_uuid(),
  voyage_id text not null default 'sb-to-amalfi-2027' check (char_length(voyage_id) between 1 and 120),
  leg_number integer not null check (leg_number between 1 and 30),
  crew_id uuid not null references public.crew_accounts(id) on delete cascade,
  arrival_iata text check (arrival_iata is null or arrival_iata ~ '^[A-Z]{3}$'),
  arrival_flight text check (arrival_flight is null or char_length(arrival_flight) <= 30),
  arrival_at timestamptz,
  departure_iata text check (departure_iata is null or departure_iata ~ '^[A-Z]{3}$'),
  departure_flight text check (departure_flight is null or char_length(departure_flight) <= 30),
  departure_at timestamptz,
  transfer_plan text check (transfer_plan is null or char_length(transfer_plan) <= 240),
  -- Strictly self + skipper only:
  booking_ref text check (booking_ref is null or char_length(booking_ref) <= 40),
  updated_at timestamptz not null default now(),
  constraint crew_travel_itineraries_unique_crew_leg unique (voyage_id, leg_number, crew_id)
);
create index if not exists idx_crew_travel_itineraries_voyage_leg
  on public.crew_travel_itineraries (voyage_id, leg_number);
alter table public.crew_travel_itineraries enable row level security;
-- Intentionally ZERO public RLS policies (service-role ONLY via authenticated Next.js API routes).
