-- Migration: 20261226020000_live_vessel_tracker.sql
-- Adds public.vessel_positions (public read), public.vessel_tracker_feeds (ZERO public policies),
-- and optional geo-pin columns on public.voyage_dispatches.

-- 1. PUBLIC LIVE VESSEL TRACKING FIXES (PUBLIC SELECT, SERVICE-ROLE WRITES)
create table if not exists public.vessel_positions (
  id uuid primary key default gen_random_uuid(),
  voyage_id text not null default 'sb-to-amalfi-2027' check (char_length(voyage_id) between 1 and 120),
  corridor_id text,
  recorded_at timestamptz not null,
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  sog_kts double precision check (sog_kts is null or (sog_kts >= 0 and sog_kts <= 40)),
  cog_deg double precision check (cog_deg is null or (cog_deg >= 0 and cog_deg <= 360)),
  tws_kts double precision check (tws_kts is null or (tws_kts >= 0 and tws_kts <= 120)),
  twd_deg double precision check (twd_deg is null or (twd_deg >= 0 and twd_deg <= 360)),
  barometer_hpa double precision check (barometer_hpa is null or (barometer_hpa between 870 and 1080)),
  vessel_status text not null default 'underway'
    check (vessel_status in ('underway', 'anchored', 'moored', 'hove-to', 'pre-departure')),
  source text not null default 'skipper-checkin'
    check (source in ('skipper-checkin', 'garmin-inreach', 'predictwind', 'starlink-webhook', 'ais')),
  external_fix_id text,
  location_label text check (location_label is null or char_length(location_label) <= 100),
  note text check (note is null or char_length(note) <= 400),
  created_by_crew_id uuid references public.crew_accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  -- Non-partial UNIQUE constraint (PG default NULLS DISTINCT permits unlimited NULL manual check-ins
  -- AND satisfies PostgREST .upsert(..., { onConflict: 'source,external_fix_id' }) without SQLSTATE 42P10)
  constraint vessel_positions_source_ext_id_key unique (source, external_fix_id)
);

create index if not exists idx_vessel_positions_voyage_recorded
  on public.vessel_positions (voyage_id, recorded_at desc);

alter table public.vessel_positions enable row level security;

drop policy if exists "vessel_positions_public_read" on public.vessel_positions;
create policy "vessel_positions_public_read"
  on public.vessel_positions
  for select
  to anon, authenticated
  using (true);

-- 2. PRIVATE TRACKER FEED CONFIGURATION (ZERO PUBLIC POLICIES — SERVICE ROLE ONLY)
create table if not exists public.vessel_tracker_feeds (
  id uuid primary key default gen_random_uuid(),
  provider text not null unique check (provider in ('garmin-inreach', 'predictwind', 'ais')),
  feed_url text check (feed_url is null or char_length(feed_url) <= 500),
  vessel_mmsi text check (vessel_mmsi is null or vessel_mmsi ~ '^[0-9]{9}$'),
  active_voyage_id text not null default 'sb-to-amalfi-2027',
  enabled boolean not null default false,
  last_synced_at timestamptz,
  last_sync_status text,
  updated_at timestamptz not null default now()
);

alter table public.vessel_tracker_feeds enable row level security;
-- Intentionally ZERO public policies on public.vessel_tracker_feeds so private feed URLs/MMSI/tokens never leak.

-- 3. OPTIONAL GEO-PIN & VOYAGE COLUMNS ON EXISTING public.voyage_dispatches
alter table public.voyage_dispatches
  add column if not exists lat double precision check (lat is null or (lat between -90 and 90)),
  add column if not exists lon double precision check (lon is null or (lon between -180 and 180)),
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027',
  add column if not exists corridor_id text,
  add column if not exists position_fix_id uuid references public.vessel_positions(id) on delete set null;

create index if not exists idx_voyage_dispatches_voyage_published
  on public.voyage_dispatches (voyage_id, published_at desc);
