# Alternate Routes Selection & Crew Ballot — Design Specification

**Date:** 2026-12-25  
**Project:** *S/V Sur La Mer* — Move the Blue Dot (`sur-la-mer`)  
**Approach:** Unified "Choose Your Expedition" Loop across `/voyages`, `/join`, and `/`

---

## 1. Intent & Why

*S/V Sur La Mer*'s flagship voyage (`sb-to-amalfi-2027`) takes the crew 9,350 NM from Santa Barbara to the Amalfi Coast, while `/voyages` already models a 34-node, 46-corridor maritime graph including Lake Ontario (NOAA: Lake America), Florida → Toronto (St. Lawrence Seaway & Hudson/Erie–Oswego), Gibraltar → Toronto, and secondary corridor variants (`A1`, `A3`, `A4`, `C2`, `C3`).

Previously, alternate routes were buried in a technical modeler without:
- A compelling story for why crew or visiting family would choose each route.
- Zero-friction voting to signal demand (`#1 Pick` + `I'd Join`) with optional pitch notes.
- Interactive via-waypoint route building and clickable corridor variants.
- Multi-voyage leg sign-up on `/join` so crew can express interest on specific alternate-route legs.

This design turns `/voyages`, `/join`, and `/` into a cohesive expedition decision loop without disrupting the flagship Italy voyage.

## 2. Hard Invariants

1. `CURATED_VOYAGE_PRESETS` stays **exact length 5** (`sb-to-amalfi-2027`, `sb-to-lake-america-seaway`, `fl-to-toronto-seaway`, `fl-to-toronto-erie`, `gibraltar-to-toronto-trades`).
2. `NAV_NODES` stays **34**, `CORRIDOR_EDGES` stays **46**.
3. Homepage hero H1 (`MOVE THE BLUE DOT` / `9,350 NM TO ITALY`), `mobileChartOpen`, and all existing `/ports/[slug]`, `/passages`, `/yacht`, `/playbook`, `/sundowners`, `/whales`, `/logbook`, and `/store` surfaces remain untouched.
4. Sunlit Hydrographic Chartroom design rules apply everywhere: daylight `sailcloth-100`/`50` canvas, `pelagic-900` dark instrument accents, `coral-500` reserved for primary CTAs and active beacons, `tabular-nums`, `lucide-react` icons only (zero raw Unicode emojis/symbols), zero `border-l-4`, zero nested `<main>` tags.
5. `Navbar.tsx` keeps exact primary route paths (`/voyages` with no query/hash).

## 3. Data Model & Voting Semantics

- **Table:** `public.voyage_route_votes` (RLS public `SELECT`, zero public write policies; server-side mutations via service role, full in-memory parity in `src/lib/planner-store.ts`).
- **Two-tier ballot:**
  - `would_join` (approval voting): guests or signed-in crew may back multiple routes.
  - `top_pick` (single choice): selecting `top_pick` on a route atomically demotes any prior `top_pick` by that same voter on another route to `would_join`.
- **Identity:**
  - Signed-in crew bind server-side to `crew:${caller.id}` with `crew_id = caller.id` (publicly exposing only handle, displayName, avatarColor, isSkipper).
  - Guests use a `localStorage`-persisted `anon_*` voter key (rejected if prefixed with `crew:`) plus an optional display name and 1-line pitch note (`<= 220` chars).
- **Leg demand aggregation:** `/api/voyages/votes` aggregates distinct crew counts and total party-size berths from `leg_registrations` grouped by `voyage_id` alongside vote tallies.

## 4. Core Capabilities

1. **Clickable Reference Variants (`A1`, `A3`, `A4`, `C2`, `C3`):** `buildScenarioFromVariant` constructs valid connected `VoyageScenario` records (auto-detecting reversed edges such as `A4`'s Great Lakes descent) under canonical IDs `variant-a1`..`variant-c3`.
2. **Must-Stop Via Waypoints (`0–2`):** `findNavigableRoutes` accepts optional `viaNodeIds?: string[]` and stitches multi-objective K-shortest segments into cycle-free full paths (beam-capped at 18 combinations), preserving single-segment behavior when empty.
3. **Alternate Route Ballot (`AlternateRouteBallot` on `/voyages`):** Photo-backed editorial cards with live `#1 Pick`, `Would Join`, `Legs Claimed`, inline pitch note entry, tab filters (`All Routes`, `5 Curated Routes`, `Crew-Pitched`), and direct `Claim Legs` links to `/join?voyage=<id>`.
4. **Multi-Voyage `/join` Switcher (`CasualLegSignupBoard`):** Preserves the exact 11-leg flagship view by default and switches smoothly to adapted timeline legs (with inline multi-season layover banners) for any curated, variant, or saved custom voyage.
5. **Homepage Discovery Band (`AlternateRoutesShowcase` on `/`):** Places the live expedition ballot directly between the Dual Pitch / Experience Matcher band and the Telemetry HUD / Seasonal Passage Graph.
