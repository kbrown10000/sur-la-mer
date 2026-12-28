# Supabase Migrations — Production Ops Ledger (`sur-la-mer`)

**Production Supabase Project:** `izojvprhlhxbmsoncpzl`  
**Audit Date:** 2026-12-28 (verified against production schema, RLS, constraints, and indexes)

## Applied Migrations Ledger

All repository migrations below are verified **100% applied** in production Supabase (`izojvprhlhxbmsoncpzl`), with all **27** `public.*` tables confirmed to have `rowsecurity = true`:

| Migration File | Scope / Summary | Production Status |
|---|---|---|
| `20261220000000_init_sur_la_mer.sql` | Initial core tables, RSVPs, and baseline RLS | Applied |
| `20261223000000_passages_planner_and_crew_auth.sql` | Passage planner tables, custom anchorages, and crew auth (`crew_accounts`) | Applied |
| `20261224000000_blue_dot_store.sql` | Blue Dot Store reservations and private contact tables | Applied |
| `20261224000000_multi_voyage_modeling.sql` | Multi-voyage scenarios (`voyage_scenarios`) and `voyage_id`/`corridor_id` columns on `custom_anchorages` | Applied |
| `20261225000000_leg_hosts.sql` | Leg hosts and private host contact tables | Applied |
| `20261225010000_voyage_route_votes.sql` | Alternate route ballot & crew endorsements (`public.voyage_route_votes`; merged on `main` in `8f5763b` / PR #3 after the initial 5-file audit) | Applied |
| `20261226000000_global_voyage_collaboration.sql` | Multi-voyage `leg_hosts` (`voyage_id`, `corridor_id`, `unique (voyage_id, leg_number)`, `leg_number >= 1`) and `corridor_id` + indexes on `anchorage_notes`; strict RLS preserved | Applied |
| `20261226010000_voyage_readiness_and_watches.sql` | Offshore watch bill config & pre-departure readiness checklist state (`public.voyage_readiness_state`, `unique (voyage_id, leg_number)`, public `SELECT`-only RLS, service-role writes) | Applied |
| `20261226020000_live_vessel_tracker.sql` | Live vessel position fixes (`public.vessel_positions`, `unique (source, external_fix_id)`, public `SELECT`-only RLS), private feed config (`public.vessel_tracker_feeds`, strictly zero public policies), and additive geo-pin columns (`lat`, `lon`, `voyage_id`, `corridor_id`, `position_fix_id`) on `public.voyage_dispatches` | Applied |
| `20261227000000_ship_maintenance_spares.sql` | Ship's maintenance log, engine/systems hour meters & critical spares ledger: 4 operational tables (`public.vessel_hour_meters`, `public.vessel_maintenance_tasks`, `public.vessel_maintenance_logs`, `public.vessel_spares_ledger`) with public `SELECT`-only RLS and zero direct client write policies | Applied (Wave 3 Phase 2) |
| `20261227010000_crew_logistics_hub.sql` | Crew-gated Logistics Hub: 3 strictly private tables (`public.crew_qualifications`, `public.voyage_berth_assignments`, `public.crew_travel_itineraries`) with RLS enabled and ZERO public policies (service-role ONLY via authenticated crew API) | Applied (2026-12-28; Wave 3 Phase 5 — 27/27 RLS-enabled `public.*` tables, ZERO public policies on all 3 private tables) |

## Production Guardrails

1. **Preserve `public.voyage_route_votes` untouched:**
   - Verified present in production with `rowsecurity = true` and live ballot data (`1` row at initial audit time, before `20261225010000_voyage_route_votes.sql` and `src/app/api/voyages/votes/route.ts` were merged onto `main`).
   - Do **not** drop, truncate, or weaken RLS on `public.voyage_route_votes` or any private zero-public-policy table (`crew_accounts`, `leg_registration_private_notes`, `rsvp_contacts`, `store_reservation_contacts`, `leg_host_contacts`, `vessel_tracker_feeds`, `crew_qualifications`, `voyage_berth_assignments`, `crew_travel_itineraries`).

2. **Migration Timestamp Naming Convention:**
   - **Do NOT retroactively rename** the two applied `20261224000000_*` migrations (`20261224000000_blue_dot_store.sql` and `20261224000000_multi_voyage_modeling.sql`). They were applied via the Supabase Management API and share the `20261224000000` prefix in git history.
   - Use **strictly unique timestamps `>= 20261226000000`** (`YYYYMMDDHHMMSS_<slug>.sql`) for all future migrations so `supabase db push` and Management API runs remain unambiguous.
