-- S/V Sur La Mer — Passages Interactive Anchorage Planner, Live Logbook & Light Crew Auth Schema
-- Migration: 20261223000000_passages_planner_and_crew_auth.sql
-- Enables strict Row-Level Security (RLS) on all tables.
-- Private tables (crew_accounts, leg_registration_private_notes) have ZERO public policies (service-role only).
-- Public collaboration tables allow SELECT for anon/authenticated; all mutations run server-side via SUPABASE_SERVICE_ROLE_KEY.

-- Align initial skipper roster display_name with frontend seed copy (idempotent)
update public.roster_entries
set display_name = 'Jeff Burton & Kevin Brown • S/V Sur La Mer'
where id = '00000000-0000-0000-0000-000000000001'
  and display_name = 'Captain & Crew • S/V Sur La Mer';

-- ---------------------------------------------------------------------------
-- 1. CREW ACCOUNTS (PRIVATE — ZERO PUBLIC POLICIES, SERVICE-ROLE ONLY)
-- ---------------------------------------------------------------------------
create table if not exists public.crew_accounts (
  id uuid primary key default gen_random_uuid(),
  handle text unique not null check (
    char_length(handle) between 2 and 24
    and handle ~ '^[a-z0-9][a-z0-9_-]{1,23}$'
  ),
  display_name text not null check (char_length(display_name) between 2 and 40),
  password_hash text not null,
  is_skipper boolean not null default false,
  avatar_color text not null default '#1B576E' check (char_length(avatar_color) between 4 and 20),
  created_at timestamptz not null default now()
);

alter table public.crew_accounts enable row level security;
-- Intentionally ZERO public policies on crew_accounts.

-- ---------------------------------------------------------------------------
-- 2. LEG REGISTRATIONS (PUBLIC SELECT, SERVICE-ROLE WRITES)
-- ---------------------------------------------------------------------------
create table if not exists public.leg_registrations (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null references public.crew_accounts(id) on delete cascade,
  leg_number integer not null check (leg_number between 1 and 11),
  status text not null default 'in' check (status in ('in', 'maybe', 'confirmed')),
  participation_role text not null default 'both' check (
    participation_role in ('sail_crew', 'meet_at_anchor', 'both')
  ),
  party_size integer not null default 1 check (party_size between 1 and 6),
  note text check (note is null or char_length(note) <= 240),
  updated_at timestamptz not null default now(),
  unique (crew_id, leg_number)
);

alter table public.leg_registrations enable row level security;

drop policy if exists "leg_registrations_public_read" on public.leg_registrations;
create policy "leg_registrations_public_read"
  on public.leg_registrations
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_leg_registrations_leg_number
  on public.leg_registrations (leg_number);

-- ---------------------------------------------------------------------------
-- 3. LEG REGISTRATION PRIVATE NOTES (PRIVATE — ZERO PUBLIC POLICIES)
-- ---------------------------------------------------------------------------
create table if not exists public.leg_registration_private_notes (
  crew_id uuid primary key references public.crew_accounts(id) on delete cascade,
  contact_or_note text not null check (char_length(contact_or_note) <= 400),
  updated_at timestamptz not null default now()
);

alter table public.leg_registration_private_notes enable row level security;
-- Intentionally ZERO public policies on leg_registration_private_notes.

-- ---------------------------------------------------------------------------
-- 4. PASSAGE PLANS (PUBLIC SELECT, SERVICE-ROLE WRITES)
-- ---------------------------------------------------------------------------
create table if not exists public.passage_plans (
  id uuid primary key default gen_random_uuid(),
  leg_number integer not null check (leg_number between 1 and 11),
  crew_id uuid not null references public.crew_accounts(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  description text check (description is null or char_length(description) <= 300),
  start_stop_id text not null,
  end_stop_id text not null,
  selected_stop_ids text[] not null,
  nights_by_stop jsonb not null default '{}'::jsonb,
  month_index integer not null check (month_index between 0 and 11),
  is_official boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.passage_plans enable row level security;

drop policy if exists "passage_plans_public_read" on public.passage_plans;
create policy "passage_plans_public_read"
  on public.passage_plans
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_passage_plans_leg_official_updated
  on public.passage_plans (leg_number, is_official desc, updated_at desc);

-- ---------------------------------------------------------------------------
-- 5. CUSTOM ANCHORAGES (PUBLIC SELECT, SERVICE-ROLE WRITES)
-- ---------------------------------------------------------------------------
create table if not exists public.custom_anchorages (
  id uuid primary key default gen_random_uuid(),
  leg_number integer not null check (leg_number between 1 and 11),
  crew_id uuid not null references public.crew_accounts(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  milepost_nm integer not null default 0 check (milepost_nm between 0 and 5000),
  depth_ft integer check (depth_ft is null or depth_ft between 1 and 300),
  shelter_note text check (shelter_note is null or char_length(shelter_note) <= 200),
  vibe_note text check (vibe_note is null or char_length(vibe_note) <= 240),
  created_at timestamptz not null default now()
);

alter table public.custom_anchorages enable row level security;

drop policy if exists "custom_anchorages_public_read" on public.custom_anchorages;
create policy "custom_anchorages_public_read"
  on public.custom_anchorages
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_custom_anchorages_leg_number
  on public.custom_anchorages (leg_number);

-- ---------------------------------------------------------------------------
-- 6. ANCHORAGE VOTES (PUBLIC SELECT, SERVICE-ROLE WRITES)
-- ---------------------------------------------------------------------------
create table if not exists public.anchorage_votes (
  anchorage_id text not null,
  leg_number integer not null check (leg_number between 1 and 11),
  crew_id uuid not null references public.crew_accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (anchorage_id, crew_id)
);

alter table public.anchorage_votes enable row level security;

drop policy if exists "anchorage_votes_public_read" on public.anchorage_votes;
create policy "anchorage_votes_public_read"
  on public.anchorage_votes
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_anchorage_votes_leg_number
  on public.anchorage_votes (leg_number);

create index if not exists idx_anchorage_votes_anchorage_id
  on public.anchorage_votes (anchorage_id);

-- ---------------------------------------------------------------------------
-- 7. ANCHORAGE NOTES (PUBLIC SELECT, SERVICE-ROLE WRITES)
-- ---------------------------------------------------------------------------
create table if not exists public.anchorage_notes (
  id uuid primary key default gen_random_uuid(),
  anchorage_id text not null,
  leg_number integer not null check (leg_number between 1 and 11),
  crew_id uuid not null references public.crew_accounts(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 360),
  created_at timestamptz not null default now()
);

alter table public.anchorage_notes enable row level security;

drop policy if exists "anchorage_notes_public_read" on public.anchorage_notes;
create policy "anchorage_notes_public_read"
  on public.anchorage_notes
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_anchorage_notes_leg_anchorage_created
  on public.anchorage_notes (leg_number, anchorage_id, created_at desc);

create index if not exists idx_anchorage_notes_anchorage_id
  on public.anchorage_notes (anchorage_id);

-- ---------------------------------------------------------------------------
-- 8. VOYAGE DISPATCHES (CAPTAIN'S LOGBOOK — PUBLIC SELECT, SERVICE-ROLE WRITES)
-- Exact 19 queried columns matching src/app/api/logbook/route.ts
-- ---------------------------------------------------------------------------
create table if not exists public.voyage_dispatches (
  id text primary key default gen_random_uuid()::text,
  log_number text not null,
  title text not null check (char_length(title) between 5 and 120),
  author text not null check (char_length(author) between 2 and 60),
  role text not null default 'Skipper • S/V Sur La Mer' check (char_length(role) between 2 and 60),
  category text not null check (
    category in ('refit-prep', 'route-weather', 'harbor-dispatch', 'passage-log', 'crew-sundowners')
  ),
  published_at timestamptz not null default now(),
  location_label text not null check (char_length(location_label) between 3 and 80),
  formatted_coords text not null check (char_length(formatted_coords) between 5 and 40),
  cumulative_nm integer not null default 0 check (cumulative_nm between 0 and 12000),
  wind_telemetry text not null check (char_length(wind_telemetry) between 2 and 40),
  sea_state text not null check (char_length(sea_state) between 2 and 50),
  barometer_hpa integer not null default 1016 check (barometer_hpa between 940 and 1060),
  source text not null default 'Captain Desk' check (
    source in ('Captain Desk', 'Starlink Maritime', 'Garmin inReach', 'PredictWind GPS')
  ),
  summary text not null check (char_length(summary) between 12 and 260),
  body text not null check (char_length(body) between 20 and 2000),
  image_url text,
  image_alt text,
  port_slug text,
  created_at timestamptz not null default now()
);

alter table public.voyage_dispatches enable row level security;

drop policy if exists "voyage_dispatches_public_read" on public.voyage_dispatches;
create policy "voyage_dispatches_public_read"
  on public.voyage_dispatches
  for select
  to anon, authenticated
  using (true);

create index if not exists idx_voyage_dispatches_published_at
  on public.voyage_dispatches (published_at desc);

-- Idempotent seed of the 6 baseline Captain's Logbook dispatches
insert into public.voyage_dispatches (
  id,
  log_number,
  title,
  author,
  role,
  category,
  published_at,
  location_label,
  formatted_coords,
  cumulative_nm,
  wind_telemetry,
  sea_state,
  barometer_hpa,
  source,
  summary,
  body,
  image_url,
  image_alt,
  port_slug
) values
  (
    'dispatch-006',
    'LOG #006',
    'All 110 Coastal Anchorages Charted — California to Amalfi Complete',
    'Kevin Brown',
    'Co-Skipper • Navigation & Systems',
    'route-weather',
    '2026-12-21T20:30:00Z',
    'Santa Barbara Harbor • Chartroom Desk',
    '34°24.4′N, 119°41.3′W',
    0,
    'WNW 11 kts',
    '2 ft channel swell',
    1018,
    'Captain Desk',
    'Every single leg from Santa Barbara through Baja, Central America, Panama, Cayman, Exumas, Bermuda, Azores, Gibraltar, Balearics, and Italy is now photo-verified and live on the 3D satellite globe.',
    'We just crossed a huge planning milestone tonight: all 11 legs and 110 individual bays, atolls, fjords, and cliffside anchorages along our 9,350-nautical-mile track are locked into the pilot atlas with real dinghy landing notes, holding depths, VHF channels, and local food stops. Seeing the complete route stretch from Stearns Wharf all the way to Positano makes October 2027 feel closer than ever.',
    '/images/leg-11/positano-amalfi.jpg',
    'Positano twilight cliffs on the Amalfi Coast — our 9,350 NM destination',
    'amalfi-italy'
  ),
  (
    'dispatch-005',
    'LOG #005',
    'Strait of Gibraltar & Balearics Posidonia Routing Brief Locked',
    'Jeff Burton',
    'Co-Skipper • Watch Captain',
    'route-weather',
    '2026-12-18T17:15:00Z',
    'Santa Barbara Harbor • Marina 1',
    '34°24.4′N, 119°41.3′W',
    0,
    'NW 14 kts',
    '3 ft Santa Barbara Channel',
    1016,
    'Captain Desk',
    'Finalized our Iberian <20m depth orca safety protocol, Cape Trafalgar flood-tide timing into Gibraltar, and Cabrera National Park 20-day buoy calendar alarm.',
    'Reviewed our spring 2028 eastern Atlantic approach notes over sundowners in the cockpit. The key to Leg 9 and Leg 10 is pure timing: stay inside the 20-meter contour rounding Sagres and Cape Trafalgar, catch the +3 kt eastbound Strait inflow past Tarifa, refuel duty-free in Gibraltar, and drop strictly on white sand patches across Formentera and Menorca to protect ancient Posidonia seagrass meadows.',
    '/images/leg-9/gibraltar-rock.jpg',
    'Aerial view of the Rock of Gibraltar and Mediterranean entrance',
    'gibraltar'
  ),
  (
    'dispatch-004',
    'LOG #004',
    'Starlink Gen 3 Maritime & Garmin inReach Tracking Architecture Ready',
    'Kevin Brown',
    'Co-Skipper • Navigation & Systems',
    'refit-prep',
    '2026-12-14T22:00:00Z',
    'Santa Barbara Harbor • Vessel Electrical Bench',
    '34°24.4′N, 119°41.3′W',
    0,
    'W 9 kts',
    '1 ft harbor flat',
    1020,
    'Starlink Maritime',
    'Built our dual-redundancy offshore telemetry stack so family and friends can track Sur La Mer’s live blue dot and read daily mid-ocean dispatches even 1,000 miles from land.',
    'Starlink Gen 3 flat high-performance dish handles weather GRIB downloads, PredictWind routing, and photo dispatches from mid-ocean, while a Garmin inReach Mini 2 + Iridium backup guarantees continuous 4-hour GPS pings even if the main house bank is isolated. Once we untie from Marina 1, every position report posts straight into this logbook feed.',
    '/images/leg-8/horta-marina-faial.jpg',
    'Horta Marina harbor and Monte da Guia in the Azores',
    'horta-azores'
  ),
  (
    'dispatch-003',
    'LOG #003',
    'Santa Cruz Island Shakedown: Testing Asymmetric Spinnaker & Watch Rotations',
    'Jeff Burton',
    'Co-Skipper • Watch Captain',
    'passage-log',
    '2026-12-08T01:40:00Z',
    'Pelican Bay, Santa Cruz Island',
    '34°01.9′N, 119°42.2′W',
    24,
    'WNW 17 kts',
    '4 ft Channel chop',
    1015,
    'PredictWind GPS',
    'S/V Sur La Mer hit 8.4 knots SOG on a beam reach across the Santa Barbara Channel before dropping the Rocna in glassy 28-foot kelp-rimmed water at Pelican Bay.',
    'Nothing beats real salt spray to dial in a 49-footer. We shook out the asymmetrical chute at 140° TWA, clocked steady 8.2–8.4 knots with the autopilot effortlessly holding course, and spent a dead-quiet night at Pelican Bay testing our new lithium inverter bank and cockpit espresso setup at sunrise. The Jeanneau 49 feels built for big water.',
    '/images/leg-1/santa-cruz-cove.jpg',
    'Sunlit sea cliffs and emerald waters of Santa Cruz Island',
    'santa-barbara'
  ),
  (
    'dispatch-002',
    'LOG #002',
    'Crew & Family Berth Sign-Ups Open for All 12 Milestones',
    'Kevin Brown & Jeff Burton',
    'Skippers • S/V Sur La Mer',
    'crew-sundowners',
    '2026-12-02T19:00:00Z',
    'Santa Barbara Harbor • Cockpit Sundowners',
    '34°24.4′N, 119°41.3′W',
    0,
    'SW 7 kts',
    'Calm harbor ripple',
    1019,
    'Captain Desk',
    'Whether you want to stand 2:00 AM Atlantic starlight watches or fly into Cabo, Exumas, Mallorca, or Positano for harbor cocktails — the expedition manifest is live.',
    'The best part of moving the blue dot is sharing the coves with the people we love. Use the 11-Month Expedition Calendar above to match your vacation weeks against our weather windows and festivals, then claim a berth on the Join page so we can coordinate airport pickups and mooring buoys ahead of time.',
    '/images/leg-6/staniel-cay-pig-beach.jpg',
    'Crystal turquoise waters and anchorages around Staniel Cay in the Exuma Cays',
    'exuma-cays'
  ),
  (
    'dispatch-001',
    'LOG #001',
    'Decision Made: Moving the Blue Dot Off the Home Screen',
    'Jeff Burton & Kevin Brown',
    'Co-Skippers • S/V Sur La Mer',
    'harbor-dispatch',
    '2026-11-24T16:30:00Z',
    'Santa Barbara Harbor • Slip C-14',
    '34°24.4′N, 119°41.3′W',
    0,
    'NW 10 kts',
    '2 ft coastal swell',
    1021,
    'Captain Desk',
    'Entry #001 in the official expedition logbook: trading a stationary blue dot on Google Maps for 9,350 nautical miles across four ocean basins.',
    'Two guys in our mid-fifties looked at the calendar and realized "someday" is not a waypoint on any nautical chart. Today we opened the official logbook for S/V Sur La Mer: 10 months, 12 major milestones, 110 anchorages, one Panama Canal, one Atlantic Ocean, and a celebratory Prosecco anchored beneath the cliffs of Positano in August 2028.',
    '/images/leg-4/panama-canal.jpg',
    'Historic Panama Canal lock chamber linking Pacific and Caribbean oceans',
    'panama-san-blas'
  )
on conflict (id) do nothing;
