-- Migration: 20261227000000_ship_maintenance_spares.sql
-- Adds 4 operational vessel maintenance & spares ledger tables in public.*:
--   1. public.vessel_hour_meters
--   2. public.vessel_maintenance_tasks
--   3. public.vessel_maintenance_logs
--   4. public.vessel_spares_ledger
--
-- Security / RLS model:
--   - Zero PII, zero private contacts, zero secrets in these vessel operational tables.
--   - Public SELECT-only RLS for anon & authenticated (mirrors voyage_readiness_state & vessel_positions).
--   - ZERO direct INSERT / UPDATE / DELETE policies for anon or authenticated;
--     all mutations execute server-side via /api/yacht/maintenance using the service-role client.
--   - Leaves all existing public tables and policies untouched.

-- 1. VESSEL HOUR METERS (Yanmar 4JH4-TE 75 HP, Aux Generator, Rainman RO Watermaker)
create table if not exists public.vessel_hour_meters (
  id uuid primary key default gen_random_uuid(),
  meter_key text not null unique check (char_length(meter_key) between 1 and 80),
  system_id text not null
    check (system_id in ('sys-sails', 'sys-engine', 'sys-water', 'sys-power', 'sys-comms', 'sys-safety')),
  label text not null check (char_length(label) between 1 and 120),
  current_hours numeric(8,1) not null default 0 check (current_hours >= 0 and current_hours <= 100000),
  updated_by_crew_id uuid references public.crew_accounts(id) on delete set null,
  updated_by_handle text check (updated_by_handle is null or char_length(updated_by_handle) <= 60),
  updated_at timestamptz not null default now()
);

alter table public.vessel_hour_meters enable row level security;

drop policy if exists "vessel_hour_meters_public_read" on public.vessel_hour_meters;
create policy "vessel_hour_meters_public_read"
  on public.vessel_hour_meters
  for select
  to anon, authenticated
  using (true);

-- 2. VESSEL MAINTENANCE TASKS (Interval Schedule)
create table if not exists public.vessel_maintenance_tasks (
  id uuid primary key default gen_random_uuid(),
  task_key text not null unique check (char_length(task_key) between 1 and 80),
  system_id text not null
    check (system_id in ('sys-sails', 'sys-engine', 'sys-water', 'sys-power', 'sys-comms', 'sys-safety')),
  title text not null check (char_length(title) between 1 and 140),
  meter_key text references public.vessel_hour_meters(meter_key) on delete set null,
  interval_hours integer check (interval_hours is null or (interval_hours > 0 and interval_hours <= 100000)),
  interval_days integer check (interval_days is null or (interval_days > 0 and interval_days <= 3650)),
  last_service_hours numeric(8,1) check (last_service_hours is null or (last_service_hours >= 0 and last_service_hours <= 100000)),
  last_service_at timestamptz,
  last_service_note text check (last_service_note is null or char_length(last_service_note) <= 300),
  last_serviced_by_handle text check (last_serviced_by_handle is null or char_length(last_serviced_by_handle) <= 60),
  critical_for_offshore boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.vessel_maintenance_tasks enable row level security;

drop policy if exists "vessel_maintenance_tasks_public_read" on public.vessel_maintenance_tasks;
create policy "vessel_maintenance_tasks_public_read"
  on public.vessel_maintenance_tasks
  for select
  to anon, authenticated
  using (true);

-- 3. VESSEL MAINTENANCE LOGS (Service & Meter Update Audit Trail)
create table if not exists public.vessel_maintenance_logs (
  id uuid primary key default gen_random_uuid(),
  task_key text check (task_key is null or char_length(task_key) <= 80),
  system_id text not null
    check (system_id in ('sys-sails', 'sys-engine', 'sys-water', 'sys-power', 'sys-comms', 'sys-safety')),
  meter_key text check (meter_key is null or char_length(meter_key) <= 80),
  hours_at_service numeric(8,1) check (hours_at_service is null or (hours_at_service >= 0 and hours_at_service <= 100000)),
  performed_at timestamptz not null default now(),
  summary text not null check (char_length(summary) between 1 and 240),
  parts_used text check (parts_used is null or char_length(parts_used) <= 240),
  logged_by_crew_id uuid references public.crew_accounts(id) on delete set null,
  logged_by_handle text not null check (char_length(logged_by_handle) between 1 and 60),
  created_at timestamptz not null default now()
);

create index if not exists idx_vessel_maintenance_logs_performed_at
  on public.vessel_maintenance_logs (performed_at desc);

alter table public.vessel_maintenance_logs enable row level security;

drop policy if exists "vessel_maintenance_logs_public_read" on public.vessel_maintenance_logs;
create policy "vessel_maintenance_logs_public_read"
  on public.vessel_maintenance_logs
  for select
  to anon, authenticated
  using (true);

-- 4. VESSEL SPARES LEDGER (Critical Offshore Spares Inventory)
create table if not exists public.vessel_spares_ledger (
  id uuid primary key default gen_random_uuid(),
  spare_key text not null unique check (char_length(spare_key) between 1 and 80),
  system_id text not null
    check (system_id in ('sys-sails', 'sys-engine', 'sys-water', 'sys-power', 'sys-comms', 'sys-safety')),
  name text not null check (char_length(name) between 1 and 140),
  part_number text check (part_number is null or char_length(part_number) <= 80),
  stowage_location text check (stowage_location is null or char_length(stowage_location) <= 120),
  quantity_on_hand integer not null default 0 check (quantity_on_hand >= 0 and quantity_on_hand <= 9999),
  min_required_qty integer not null default 1 check (min_required_qty >= 0 and min_required_qty <= 9999),
  unit text not null default 'pcs' check (char_length(unit) between 1 and 24),
  critical_for_offshore boolean not null default true,
  last_verified_at timestamptz,
  updated_by_handle text check (updated_by_handle is null or char_length(updated_by_handle) <= 60),
  updated_at timestamptz not null default now()
);

alter table public.vessel_spares_ledger enable row level security;

drop policy if exists "vessel_spares_ledger_public_read" on public.vessel_spares_ledger;
create policy "vessel_spares_ledger_public_read"
  on public.vessel_spares_ledger
  for select
  to anon, authenticated
  using (true);
