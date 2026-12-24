# Multi-Destination Route Modeling — Phased Engineering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan phase-by-phase and task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Evolve `sur-la-mer` from a single hardcoded 12-port / 11-leg / 9,350 NM *Santa Barbara → Amalfi Coast* app into a backward-compatible **Composable Voyage Graph & Multi-Destination Route Modeler** supporting arbitrary origins and destinations — including **Voyage A** (*Santa Barbara → Lake America / Lake Ontario / Toronto* & *Gulf of America*), **Voyage B** (*Florida → Toronto*), and **Voyage C** (*Gibraltar → Atlantic → Toronto*) — while preserving 100% of the flagship voyage and all **44 existing Vitest suites** (`37` unit + `7` blackbox).

**Architecture:** Five additive, independently verifiable engineering phases: (1) Typed `VesselEnvelope`, core routing types, `TransitConstraints` feasibility engine, 2D vector current projection, and bidirectional `route-builder.ts` core; (2) Seeded North America / Great Lakes / Westbound Atlantic corridor graph, multi-jurisdiction alias registry (`Lake Ontario` / `Lake America`, `Gulf of Mexico` / `Gulf of America`), 4-gate seasonal/layover calendars, regulatory & versioned fee ledger (fixing stale Panama Canal fees in `src/data/playbooks.ts:112-116`), and 5 curated voyage presets including the flagship adapter; (3) Unbounded MapLibre / GeoJSON / unified multi-basin climatology generalization, antimeridian slerp splitting, and inland `/api/marine-weather` support; (4) Additive Supabase migration (`20261224000000_multi_voyage_modeling.sql`), `planner-store.ts` parity, and multi-voyage API routes (`/api/voyages/scenarios`, relaxed Zod bounds); and (5) `/voyages` Multi-Destination Route Modeler UI, Vessel Compatibility Ribbon, Multi-Season Layover Timeline, Scenario Comparator, Multi-Leg GPX 1.1 / Float Plan export, and non-breaking navigation entry points.

**Tech Stack:** Next.js `15.1.7`, React `19.0.0`, TypeScript `5.7.3`, Tailwind CSS `3.4.17`, MapLibre GL `6.23.1`, Zod `3.24.2`, `@supabase/supabase-js` `2.48.1`, Vitest `3.0.5`.

**Spec:** `docs/superpowers/specs/2026-12-23-multi-destination-route-modeling-design.md`

---

## Global Constraints

- **Zero Paid Map or Routing APIs:** Continue using zero-key MapLibre GL v6 (`public/maplibre-gl-worker.js`) + Esri Ocean/Topo/Satellite + OpenSeaMap seamarks + AWS Terrarium DEM + Open-Meteo.
- **Zero Flagship Regressions:** Preserve `CANONICAL_PORTS` (12 milestones), `SAILOR_PASSAGES` (11 legs), `ROUTE_TRACK`, all 110 Featured anchorages (`src/data/leg-1-anchorages.ts`..`leg-11-anchorages.ts`), `/ports/[slug]`, the `/` hero (`"MOVE THE BLUE DOT — 9,350 NM TO ITALY"`), all 9 flagship routes, and all **44 existing Vitest suites** (`37` unit + `7` blackbox) — with only additive `/voyages` primary-route registration in `tests/blackbox/navigation-integrity.test.ts:36-46,141-167` and chainable `.eq()` mock support in the live-Supabase unit mocks (`tests/unit/passages-collab-api.test.ts:1023-1105`, `tests/unit/crew-and-legs-api.test.ts:814-833`).
- **Sunlit Hydrographic Pilot-Book Aesthetic:** `#F2F4E7` chart paper, `#FAFBF4` vellum, `#09384E` pelagic navy, `#1B576E` ocean slate, `#D84F29` coral, `#C39F58` / `#8C6B2C` brass, `#1B7A5E` kelp green; `Bebas Neue`, `Newsreader`, `Public Sans`, `JetBrains Mono`.
- **Strict Security & RLS Preservation:** Never weaken RLS on `crew_accounts`, `leg_registration_private_notes`, or `rsvp_contacts`; validate `/api/marine-weather` strictly against server-side `NAV_NODES` + `CANONICAL_PORTS` allowlists and `buoy-adapter.ts` against a hardcoded station allowlist + fixed host (zero SSRF); enforce `checkRateLimit`, Zod array/slug/UUID bounds, and owner-or-skipper `403` checks (incl. `isOfficial` on BOTH `POST` and `PATCH`) on all scenario mutations.
- **Offline Fallback Parity:** Every new or updated persistence route must have 100% parity in `src/lib/planner-store.ts` (`globalThis.__surLaMerPlannerStore`) so `npx vitest run` and offline dev pass without Supabase credentials.
- **Mandatory Navigation Disclaimers:** Every GPX 1.1 export and Float Plan retains `MANDATORY_GPX_DISCLAIMER` (`src/lib/nautical-gpx.ts:12`), and every seasonal/tariff badge displays its `lastVerifiedYear` / `tariffVersion`.

---

## Review Focus

- **Air Draft + Masthead Margin + Water-Level Buffer & `FindingSeverity` Rollup:** Evaluating *S/V Sur La Mer* (`64.5'` bare mast + `2.5'` masthead gear + `1.0'` coastal tide margin = `68.0'` required; `0.5'` buffer on regulated canal pools) must mark ICW (`56'` Julia Tuttle / `64'` Wilkerson / `65'` std + `5.5–6.5'` shoals) as `BLOCKED`, Eastern Erie/Oswego (`21'` bridges, `14'` depth) and Western Erie (`15.5'` nominal / `15.0'` high-water caution) as `CONDITIONAL_MAST_DOWN` with an in-mast furling overhang warning (`~10.5 ft`), and Panama Canal / St. Lawrence Seaway (`116.5'` clearance, `26'6"` draft) / Welland Canal as **`PASS`** (advisory findings `WATERMAKER_INLAND_DISABLED` & `STANDARD_SPEED_SURCHARGE` use `severity: 'INFO'` and never downgrade `PASS`). *(Pinned in Tasks 1.2 & 2.1)*
- **Pleasure Craft vs. Commercial Lock Dates & SLSMC May 11–14 Gap:** Arriving at Montreal on `April 15`, **`May 12`** (closed gap between Pre-Open `May 8–10` and Official `May 15–Sep 7`), or `October 25` must fail `pleasure-craft-locks` (`LOCK_SEASON_CLOSED`) even though commercial Seaway vessels run late March–late December. *(Pinned in Task 1.2 & 1.3)*
- **Bidirectional Physics, Opposing-Current Fuel Math (`rawSog <= 0.5`) & Wind Y-Sign:** Reversing Gibraltar (`270°T` westbound) flips current assist to `-2.2 kts` and triggers coastal tidal-gate rules; St. Lawrence upriver (`-2.8 kts`) drops effective fuel range over ground from `515.4 NM` to `303.2 NM`, while Tadoussac ebb **`-6.3` to `-9.0 kts`** yields `rawSogKts <= 0.5 → effectiveRangeNM = 0` (`CURRENT_EXCEEDS_HULL_SPEED` + `TIDAL_GATE_REQUIRED`) instead of clamping to `+1.5 kts` (and **`-5.4` to `-6.2 kts`**, incl. `-6.0 kts` → `rawSog = +0.80 kt`, `60.6 NM`, triggers the `0.5 < rawSogKts < 1.5` high-burn / marginal-headway warning); `route-builder.ts:589-591` applies the motoring/motor-sail floor (`cruisingMotorSpeedKts` in headwind/calm, `4.6 kts` motor-sail) to **speed through water (STW) BEFORE adding `projectedCurrentKts`** with a `rawSogKts <= 0.5` impassable guard (never dividing by `<= 0`); `voyage-math.ts:getWindVector` negates `v = -vNorth` to preserve screen-space Y-down compatibility with `tests/unit/voyage-math.test.ts:117-122`. *(Pinned in Tasks 1.4 & 3.1)*
- **Dual-Jurisdiction Naming & No Hardcoded Route Branches:** Searching `"Lake America"`, `"Lake Ontario"`, `"Gulf of America"`, or `"Gulf of Mexico"` must resolve to immutable canonical IDs (`lake-ontario`, `gulf-of-mexico`) and respect `'dual' | 'international' | 'us-federal'` display modes. *(Pinned in Task 2.1)*
- **Flagship Backward Compatibility:** Calling `getBoatPosition(550)`, `buildPlannedRouteGeoJSON()`, `buildSailedTrackGeoJSON(550)`, `computeCustomRoute(...)`, `GET /api/passages/state?leg=1` (and `?leg=12 → 400`), `GET /api/legs/registrations?leg=99 → 400`, and `GET /api/marine-weather?slug=santa-barbara` (and empty query `400` matching `/slug/i`) with legacy signatures must return identical outputs to pre-migration behavior. *(Pinned across Phases 1–4)*

---

## Architecture & Dependency Graph Across Phases 1–5

```
Phase 1: Core Types, VesselEnvelope, Feasibility, Vector Currents & Bidirectional Route-Builder
   │  (Zero UI changes; 100% pure TS + unit tests)
   ▼
Phase 2: Seeded Maritime Graph, Alias Registry, 4-Gate Calendars, Regulatory Ledger & 5 Presets
   │  (Depends on Phase 1 types/evaluators; includes Playbooks May 2026 Panama fee update)
   ├─────────────────────────────────────────────┐
   ▼                                             ▼
Phase 3: Unbounded MapLibre, GeoJSON,       Phase 4: Additive Supabase Migration,
         Climatology & Inland Weather API            planner-store Parity & Scenario APIs
   │  (Depends on Phase 1 & 2 nodes/edges)       │  (Depends on Phase 1 & 2 scenario types)
   └──────────────────────┬──────────────────────┘
                          ▼
Phase 5: /voyages Multi-Destination Route Modeler UI, Comparator, GPX Export & Navbar Entry
      (Integrates Phases 1–4; full 4-Tier Verification & Regression Sign-Off)
```

*Note:* Phases 3 and 4 have no mutual code dependencies once Phase 2 lands and may be executed in parallel by two workers.

---

## File Structure Map

**Phase 1 — Vessel Envelope, Routing Core & Physics**
- Modify: `src/types/yacht.ts` (`:1-48`), `src/data/yacht-specs.ts` (`:8-55`), `src/lib/polar-math.ts` (`:1,34-54`), `src/lib/provisioning-math.ts` (`:6-17,23-97`), `src/lib/route-builder.ts` (`:271-313,366,422-430,449-592`), `src/types/passages.ts` (`:1-12`), `src/types/voyage.ts` (`:77-84`)
- Create: `src/types/routing.ts`, `src/lib/corridor-physics.ts`, `src/lib/transit-constraints.ts`, `src/lib/layover-engine.ts`, `src/lib/corridor-router.ts`
- Tests: `tests/unit/vessel-envelope.test.ts`, `tests/unit/transit-constraints.test.ts`, `tests/unit/corridor-physics.test.ts`, `tests/unit/layover-engine.test.ts`, `tests/unit/corridor-router.test.ts`

**Phase 2 — Seeded Network, Alias Registry, Regulatory Ledger & Presets**
- Create: `src/data/network/basins-and-aliases.ts`, `src/data/network/nodes.ts`, `src/data/network/corridors.ts`, `src/data/network/flagship-adapter.ts`, `src/data/network/voyage-presets.ts`, `src/lib/alias-resolver.ts`, `src/lib/regulatory-ledger.ts`
- Modify: `src/data/playbooks.ts` (`:112-116` May 2026 Panama ACP Form 4352 update)
- Tests: `tests/unit/alias-resolver.test.ts`, `tests/unit/regulatory-ledger.test.ts`, `tests/unit/voyage-presets.test.ts`

**Phase 3 — Unbounded Maps, Unified Climatology & Inland Weather**
- Create: `src/lib/climatology-field.ts`, `src/lib/buoy-adapter.ts`
- Modify: `src/lib/voyage-math.ts` (`:4-49,108-203`), `src/lib/globe-geojson.ts` (`:126-174,198-265,286,294-414,576,652`), `src/components/home/SatelliteGlobeMap.tsx` (`:80-86,233,723,774,794`), `src/components/home/WindOverlayCanvas.tsx` (`:36-47,109-120`), `src/types/pilotage.ts` (`:160-184`), `src/lib/marine-weather.ts` (`:96-102,134-268`), `src/app/api/marine-weather/route.ts` (`:16-50`)
- Tests: `tests/unit/climatology-field.test.ts`, `tests/unit/antimeridian-geojson.test.ts`, extend `tests/unit/marine-weather-api.test.ts`

**Phase 4 — Additive Supabase Schema, Store Parity & Multi-Voyage APIs**
- Create: `supabase/migrations/20261224000000_multi_voyage_modeling.sql`, `src/app/api/voyages/scenarios/route.ts`, `src/app/api/voyages/scenarios/[id]/route.ts`
- Modify: `src/lib/planner-store.ts` (`:81-117,222-297,323-328,361-367` + scenario CRUD), `src/lib/logbook-schema.ts` (`:47-50,73`), `src/app/api/passages/state/route.ts` (`:37,70-131`), `src/app/api/passages/plans/route.ts` (`:31,101-106`), `src/app/api/passages/plans/[id]/route.ts` (`:116-120,154-161`), `src/app/api/passages/custom-anchorages/route.ts` (`:14`), `src/app/api/passages/votes/route.ts` (`:29`), `src/app/api/passages/notes/route.ts` (`:30`), `src/app/api/legs/registrations/route.ts` (`:29,41,53,75-85,288-321,510-518,638-643`), `src/app/api/roster/route.ts` (`:67,178-183`)
- Tests: `tests/unit/voyage-scenarios-api.test.ts`, extend `tests/unit/passages-collab-api.test.ts` (`:1023-1105` chainable `.eq()` mocks) & `tests/unit/crew-and-legs-api.test.ts` (`:814-833` chainable `.eq()` mocks)

**Phase 5 — `/voyages` Route Modeler UI, Comparator & Multi-Leg Export**
- Create: `src/app/voyages/page.tsx`, `src/components/voyages/VoyageModelerClient.tsx`, `src/components/voyages/VesselCompatibilityRibbon.tsx`, `src/components/voyages/MultiSeasonTimeline.tsx`, `src/components/voyages/ScenarioComparatorDrawer.tsx`, `src/components/voyages/VoyageCorridorMap.tsx`
- Modify: `src/lib/nautical-gpx.ts` (`:325-421` multi-leg GPX export), `src/components/navigation/Navbar.tsx` (`:15-31`), `src/components/passages/PassagesWorkbenchClient.tsx` (`:29-35,191-225`), `tests/blackbox/navigation-integrity.test.ts` (`:36-46,141-167` — additive `/voyages` primary-route registration)
- Tests: `tests/unit/multi-leg-gpx.test.ts`, `tests/blackbox/multi-destination-routing.test.ts`

---

## Phase 1: Vessel Envelope, Routing Core, Feasibility Engine & Bidirectional Physics

*Goal: Deliver all pure TypeScript domain types, vessel clearance logic, 4-gate seasonal checks, multi-season layover math, 2D current vectors, and reverse-capable `route-builder.ts` with zero UI modifications.*

### Task 1.1: Typed `VesselEnvelope` & Parameterized Polar / Provisioning Math

**Files:**
- Modify: `src/types/yacht.ts` (`:1-48` — add optional envelope fields + export `MastRigType`, `VesselEnvelope`)
- Modify: `src/data/yacht-specs.ts` (`:8-55` — populate canonical decimal-ft constants `loaFt: 49.08`, `beamFt: 14.67`, `draftFt: 7.08`, `airDraftMeters: 19.66`, `airDraftFeet: "64' 6\""`, `airDraftFt: 64.5`, `mastheadMarginFt: 2.5`, `mastType: 'in-mast-furling'`, `mastUnsteppable: true`, `unsteppedAirDraftFt: 14.5`, `unsteppedDeckOverhangFt: 10.5` [deck-stepped J49 spar `~9.4–11.5 ft`; confirm w/ skipper], `cruisingMotorSpeedKts: 6.8`, `maxSustainedMotorSpeedKts: 7.8`, `fuelBurnLph: 3.8`, `freshwaterWatermakerAllowed: false`; export `SUR_LA_MER_ENVELOPE` and `getVesselEnvelope()`)
- Modify: `src/lib/polar-math.ts` (`:34-54` — add optional `polars: PolarMatrixRow[] = JEANNEAU_49_POLARS` parameter)
- Modify: `src/lib/provisioning-math.ts` (`:23-97` — add optional `vessel?: Partial<VesselEnvelope>` parameter)
- Create Test: `tests/unit/vessel-envelope.test.ts`

**Acceptance Criteria:**
- `SUR_LA_MER_ENVELOPE.operationalAirDraftFt === 67.0` (`64.5 + 2.5`), `loaFt` `toBeCloseTo(49.08, 1)` (`49'1"`), `draftFt` `toBeCloseTo(7.08, 1)` (`7'1"`), `airDraftFt === 64.5`, `unsteppedDeckOverhangFt === 10.5`, `fuelUsableLiters === 288`.
- Existing calls `interpolatePolarSpeed(90, 15)` and `calculateProvisioningPlan({ crewCount: 4, passageDays: 10 })` return byte-for-byte identical results to baseline.
- Passing a custom shoal-draft vessel (`draftFt: 4.5`, `airDraftFt: 42`) to `calculateProvisioningPlan` and `interpolatePolarSpeed` reflects the custom parameters.

- [ ] **Step 1:** Extend `src/types/yacht.ts:1-48` and populate `JEANNEAU_49_SPECS` + `SUR_LA_MER_ENVELOPE` in `src/data/yacht-specs.ts:8-55`.
- [ ] **Step 2:** Parameterize `src/lib/polar-math.ts:34-54` and `src/lib/provisioning-math.ts:23-97` with default J49 fallbacks.
- [ ] **Step 3:** Add `tests/unit/vessel-envelope.test.ts` and verify:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/vessel-envelope.test.ts tests/unit/polar-math.test.ts tests/unit/provisioning-math.test.ts tests/unit/yacht-deck.test.ts
  ```

---

### Task 1.2: Core Routing Types (`src/types/routing.ts`) & `TransitConstraints` Evaluator

**Files:**
- Create: `src/types/routing.ts` (exact interfaces from Spec §5 Pillar 2 & Pillar 3: `GeoBounds`, `HydrographicBasin`, `WaterType`, `NamingDisplayMode`, `KnownCustomsZone`, `GeographicAlias`, `BasinRecord`, `NavNode`, `SeasonalGateInterval`, `SeasonalGateWindow`, `TransitConstraints`, `CorridorFeeItem`, `BorderClearanceRule`, `CorridorEdge`, `LayoverBlock`, `VoyageScenario`, `FeasibilityVerdict`, `FindingSeverity`, `FeasibilityFinding`, `FeasibilityResult`, `RouteOptimizationMode`, `RouteGraph`, `RouteQuery`, `RejectedCorridorDiagnostic`, `RankedRouteCandidate`, `RouteSearchResult`)
- Modify: `src/types/passages.ts` (`:1-12` — export additive `ExpandedOceanSector` & `ExpandedPassageStyle`)
- Modify: `src/types/voyage.ts` (`:77-84` — export `GeoBounds` interface & widen optional hazard basin types without breaking existing `StormZoneDefinition`)
- Create: `src/lib/transit-constraints.ts` (`evaluateCorridorFeasibility(edge, vessel, transitStartDate, transitEndDate, options?)`)
- Create Test: `tests/unit/transit-constraints.test.ts`

**Acceptance Criteria:**
- `evaluateCorridorFeasibility` implements explicit verdict rollup precedence (`BLOCKED > CONDITIONAL_MAST_DOWN > CAUTION > PASS`) with `FindingSeverity = 'INFO' | 'CAUTION' | 'CONDITIONAL_MAST_DOWN' | 'BLOCKED'` so `'INFO'` advisories (`WATERMAKER_INLAND_DISABLED`, `STANDARD_SPEED_SURCHARGE`) NEVER downgrade Panama Canal, St. Lawrence Seaway, or Welland Canal from `'PASS'` to `'CAUTION'`.
- Enforces keel safety margin (`0.75 ft` freshwater/inland reflecting `+0.15–0.20 ft` buoyancy sinkage; `0.5 ft` saltwater/coastal) and disambiguates shoaling: `shoalingAdvisoryFt < vessel.draftFt` → `BLOCKED` (`DRAFT_SHOAL_BLOCKED`), `vessel.draftFt <= shoalingAdvisoryFt <= vessel.draftFt + 1.0` → `CAUTION` (`DRAFT_SHOAL_CAUTION`).
- Enforces operational air draft (`1.0 ft` coastal tide buffer; `0.5 ft` regulated canal-pool buffer): requires explicit `unsteppedAirDraftFt` when `mastUnsteppable === true` (no silent `?? 15` fallback), passes Western Erie `15.5 ft` nominal as `CONDITIONAL_MAST_DOWN` (`14.5 + 0.5 = 15.0 <= 15.5`) and emits `AIR_DRAFT_HIGH_WATER_CAUTION` on `15.0 ft` high-water rather than silently flipping to `BLOCKED`; marks ICW (`56'`/`64'`/`65'`), Okeechobee (`49'`), Chambly (`6.5'`), Trent-Severn (`6.0'`), Rideau (`5.0'`) as `BLOCKED`, Eastern Erie/Oswego (`21'` bridges, `14'` depth) as `CONDITIONAL_MAST_DOWN` + `MAST_FURLING_OVERHANG_WARNING`, and Seaway/Panama as `PASS`.
- Evaluates `SeasonalGateWindow.windows[]` day-by-day in UTC `(month, day)` wrap-safely across `Dec 31 → Jan 1` and leap year `2028-02-29`, strictly flagging `LOCK_SEASON_CLOSED` on Montreal arrival `2028-04-15`, **`2028-05-12`** (SLSMC closed `May 11–14` gap), and `2028-10-25`.
- Emits `WATERMAKER_INLAND_DISABLED` (`severity: 'INFO'`) whenever `edge.waterType` is `'inland-canal' | 'inland-river' | 'freshwater-lake'` and `vessel.freshwaterWatermakerAllowed === false`.

- [ ] **Step 1:** Create `src/types/routing.ts` and additive exports in `src/types/passages.ts` & `src/types/voyage.ts:77-84`.
- [ ] **Step 2:** Write `tests/unit/transit-constraints.test.ts` covering all physical, rollup-precedence, Western Erie high-water, and 4-gate seasonal rules incl. SLSMC `May 11–14` & leap year `2028-02-29` (TDD red).
- [ ] **Step 3:** Implement `src/lib/transit-constraints.ts` (TDD green) and verify:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/transit-constraints.test.ts
  ```

---

### Task 1.3: Multi-Season Layover Engine & Two-Stage Pareto Corridor Pathfinder

**Files:**
- Create: `src/lib/layover-engine.ts` (`computeVoyageTimeline(scenario, edgeMap, nodeMap, vessel, startDateIso)` + `proposeLayoverBlocks(...)`)
- Create: `src/lib/corridor-router.ts` (`findNavigableRoutes(query, graph, vessel): RouteSearchResult`)
- Create Tests: `tests/unit/layover-engine.test.ts`, `tests/unit/corridor-router.test.ts`

**Acceptance Criteria:**
- `computeVoyageTimeline` advances a multi-year UTC cursor cleanly across two calendar years, using **`resumeDate = max(targetResumeDate, addUtcDays(arriveDate, layover.minStayDays))`** (preventing naive layover date wrap bugs) and supporting both winter layovers (Voyage C1 resuming `May 15–Jun 1`) and Voyage A2's 60–75 day spring Caribbean/Florida staging block (bypassing `route-builder.ts:423`'s 14-night cap).
- `findNavigableRoutes(query, graph, vessel)` returns `RouteSearchResult` (`{ candidates, rejectedCorridors, diagnostics }`) using a **2-stage search** solving the Multi-Season Pathfinder Paradox:
  1. **Stage 1 (Physical-Feasibility K-Shortest Search):** Prunes ONLY physical hard blocks (`DRAFT_BLOCKED`, `DRAFT_SHOAL_BLOCKED`, `AIR_DRAFT_BLOCKED`, `BEAM_OR_LOA_BLOCKED`, `MIN_SPEED_BLOCKED` — plus `CONDITIONAL_MAST_DOWN` when `mode === 'mast-up-only'`) into `rejectedCorridors[]` while keeping temporal/seasonal gates deferrable.
  2. **Stage 2 (Timeline & Layover Synthesis):** Runs `computeVoyageTimeline` + `proposeLayoverBlocks` on each path, advancing the clock at upstream `isWinterLayoverHub` nodes (`antigua`, `st-martin`, `nassau-bahamas`, `miami` — NOT `bermuda`) to the next open gate window so **Voyage C1 (`gibraltar → toronto`, departing `2027-11-15`) is found and ranked #1** rather than statically pruned! *(Assert `overallVerdict !== 'BLOCKED'` on zero-night Nov 15 synthetic inputs, which touch late-Nov hurricane / early-Jun residual-ice `CAUTION` shoulders cleanly, or include Las Palmas / Halifax staging nights as in the C1 preset for clean `'PASS'`.)*
- Handles disconnected graph pairs cleanly (returns `candidates: []` + actionable `diagnostics` without throwing or looping infinitely).

- [ ] **Step 1:** Implement `src/lib/layover-engine.ts` and `tests/unit/layover-engine.test.ts`.
- [ ] **Step 2:** Implement `src/lib/corridor-router.ts` and `tests/unit/corridor-router.test.ts`.
- [ ] **Step 3:** Verify:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/layover-engine.test.ts tests/unit/corridor-router.test.ts
  ```

---

### Task 1.4: 2D Vector Current Projection, Opposing-Current Fuel Range & Bidirectional `route-builder.ts`

**Files:**
- Create: `src/lib/corridor-physics.ts` (`projectCurrentAlongBearing`, `computePolylineDistanceNM`, `evaluateOpposingCurrentFuelRange`, `evaluateDirectionalHop`)
- Modify: `src/lib/route-builder.ts` (`:271-313,366,422-430,449-592` — add optional `options?: { preserveOrder?: boolean; direction?: 'forward' | 'reverse'; currentVector?: { uKts: number; vKts: number }; defaultStartDate?: Date; vessel?: VesselEnvelope }` with 100% backward-compatible defaults; replace hardcoded `'sagres-cape-st-vincent'` check at `:366` with `stop.isMandatoryCorner || stop.id === 'sagres-cape-st-vincent'`; at `:589-591`, when `options.currentVector` is provided, apply the motoring/motor-sail floor to **speed through water (STW) BEFORE adding `projectedCurrentKts`**: `motorCruiseKts = options.vessel?.cruisingMotorSpeedKts ?? 6.8`, `sailStwKts = adjustedPolar * 0.86`, `stwKts = (isHeadwind || isCalm) ? Math.max(sailStwKts, motorCruiseKts) : Math.max(sailStwKts, 4.6)`, `rawSogKts = stwKts + projectedCurrentKts`, with a `rawSogKts <= 0.5` guard flagging `impassableAgainstCurrent` / `TIDAL_GATE_REQUIRED` and never dividing by `<= 0`)
- Modify: `src/types/planner.ts` (add optional `isMandatoryCorner?: boolean`, `fuelRangeWarning?: string`, `projectedCurrentKts?: number` on `PlannerAnchorage` / `RouteHopResult`)
- Create Test: `tests/unit/corridor-physics.test.ts`

**Acceptance Criteria:**
- `projectCurrentAlongBearing({ uKts: 2.2, vKts: 0 }, 90) === 2.2` (Gibraltar eastbound) and `projectCurrentAlongBearing({ uKts: 2.2, vKts: 0 }, 270) === -2.2` (Gibraltar westbound).
- `route-builder.ts:589-591` STW-before-current physics verified: calm or `10 kt` headwind + `-2.8 kt` St. Lawrence outflow yields **`+4.0 kts`** (`35.0 hrs` for `140 NM`, never negative hours); calm + `-2.2 kt` Gibraltar WB yields **`+4.6 kts`** (`30.4 hrs`); `-7.5 kt` Tadoussac ebb cleanly flags `impassableAgainstCurrent` (never negative hours or `Infinity`/`NaN`).
- `evaluateOpposingCurrentFuelRange` removes the `Math.max(1.5, ...)` floor:
  - At `-2.8 kts` over `415 NM` (Tadoussac → Kingston channel): `rawSogKts = 4.0`, `effectiveRangeNM = 303.2 NM < 415 NM` → `exceedsRange: true` (`FUEL_RANGE_EXCEEDED`).
  - At **`-6.3` to `-9.0 kts`** (Tadoussac peak ebb, e.g., `-6.3`, `-7.5`, `-8.0`, `-9.0 kts`): `rawSogKts <= 0.5` → returns `{ impassableAgainstCurrent: true, effectiveSogKts: 0, effectiveRangeNM: 0 }` and emits `CURRENT_EXCEEDS_HULL_SPEED` + `TIDAL_GATE_REQUIRED`.
  - At **`-5.4` to `-6.2 kts`** (including **`-6.0 kts`** → `rawSogKts = +0.80 kt`, `effectiveRangeNM = 60.6 NM`, `impassableAgainstCurrent: false`): `0.5 < rawSogKts < 1.5` returns true `effectiveRangeNM` with an explicit high-burn / marginal-headway warning.
- `computeCustomRoute(..., { preserveOrder: true })` preserves reverse stop ordering (`Gibraltar → Azores`) without sorting by `idx` (`route-builder.ts:483`), while default calls (`preserveOrder` & `currentVector` omitted) pass 100% of existing `tests/unit/route-builder.test.ts` assertions.

- [ ] **Step 1:** Implement `src/lib/corridor-physics.ts` and `tests/unit/corridor-physics.test.ts`.
- [ ] **Step 2:** Apply minimal additive option extensions to `src/types/planner.ts` and `src/lib/route-builder.ts` (including `:589-591` STW-before-current motor floor & `<= 0.5 kt` impassable guard).
- [ ] **Step 3:** Verify Phase 1 complete:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/corridor-physics.test.ts tests/unit/route-builder.test.ts tests/unit/passage-planner.test.ts
  ```

---

## Phase 2: Seeded Maritime Graph, Alias Registry, Regulatory Ledger & 5 Curated Presets

*Goal: Populate verified North America / Gulf / Great Lakes / St. Lawrence / Westbound Atlantic nodes & water-following corridors, multi-jurisdiction aliases, regulatory/fee ledgers (including the May 2026 Panama fix), and all 5 curated voyage presets.*

### Task 2.1: Multi-Jurisdiction Basin & Alias Registry (`Lake America` ↔ `Lake Ontario`, `Gulf of America` ↔ `Gulf of Mexico`)

**Files:**
- Create: `src/data/network/basins-and-aliases.ts` (canonical `BASIN_REGISTRY`: `lake-ontario` with EO 14422 / NOAA Coast Pilot 6 `"Lake America"` + CHS `"Lake Ontario"`, `gulf-of-mexico` with Jan 2025 EO `"Gulf of America"` + international `"Gulf of Mexico"`, plus `east-pacific`, `panama-canal`, `caribbean`, `us-east-coast`, `north-atlantic`, `st-lawrence-seaway`, `erie-oswego-canal`, `mediterranean`)
- Create: `src/lib/alias-resolver.ts` (`resolveDestinationQuery(query, nodes, basins)`, `formatJurisdictionalName(entity, mode: NamingDisplayMode = 'dual')`)
- Create Test: `tests/unit/alias-resolver.test.ts`

**Acceptance Criteria:**
- `resolveDestinationQuery('Lake America')` and `resolveDestinationQuery('Lake Ontario')` both resolve cleanly to `basinId: 'lake-ontario'` and primary destination node `'toronto'`, surfacing the NOAA EO 14422 vs. CHS naming authority note.
- `resolveDestinationQuery('Gulf of America')` and `resolveDestinationQuery('Gulf of Mexico')` both resolve cleanly to `basinId: 'gulf-of-mexico'`.
- `formatJurisdictionalName(lakeOntario, 'dual')` outputs `'Lake Ontario (NOAA: Lake America)'`; `'international'` outputs `'Lake Ontario'`; `'us-federal'` outputs `'Lake America'`.

- [ ] **Step 1:** Create `src/data/network/basins-and-aliases.ts` and `src/lib/alias-resolver.ts`.
- [ ] **Step 2:** Add `tests/unit/alias-resolver.test.ts` and run:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/alias-resolver.test.ts
  ```

---

### Task 2.2: Seeded `NavNode`s & Water-Following `CorridorEdge`s (Voyages A, B, C + Blocked Reference Corridors)

**Files:**
- Create: `src/data/network/nodes.ts` — Verified connected graph of **34 `NAV_NODES`** (zero orphaned nodes; every node attached to ≥1 `CorridorEdge`):
  - **12 Flagship canonical ports** (using exact `CANONICAL_PORT_SLUGS` linked via `portSlug`): `santa-barbara`, `cabo-san-lucas`, `zihuatanejo`, `costa-rica`, `panama-san-blas`, `grand-cayman`, `exuma-cays`, `bermuda`, `horta-azores`, `gibraltar`, `mallorca`, `amalfi-italy`
  - **Gulf & Florida hubs (4):** `key-west`, `miami` (`isWinterLayoverHub: true`), `tampa-bay`, `mobile-al` (`hasMastCrane: true`)
  - **US East Coast & Inland NY hubs (4):** `norfolk-va`, `new-york-harbor`, `catskill-albany` (`kind: 'mast-step-yard'`, `hasMastCrane: true`), `oswego-ny` (`hasMastCrane: true`)
  - **Maritimes, St. Lawrence & Great Lakes (7):** `halifax`, `cabot-strait`, `tadoussac` (`hasFuelDock: true`), `quebec-city` (`hasFuelDock: true`), `montreal` (`hasFuelDock: true`), `kingston`, `toronto` (`43.6363, -79.3915`, `maxTransientLoaFt: 50`, berthing dossier noting Marina Quay West north wall & north-wall shore-power flood-damage caveat + **John Quay [`45–120 ft`]** / HTO Park West / RCYC / Port Credit backups)
  - **Stretch Upper Lakes (2):** `welland-canal`, `chicago-monroe`
  - **Westbound Atlantic hubs (5):** `las-palmas-canaries`, `st-lucia`, `antigua` (`isWinterLayoverHub: true`), `st-martin` (`isWinterLayoverHub: true`), `nassau-bahamas` (`isWinterLayoverHub: true`)
- Create: `src/data/network/corridors.ts` — Water-following **`CORRIDOR_EDGES`** (**35** new corridor edges + **11** Flagship Adapter edges = **46** total edges) with explicit `fromNodeId → toNodeId` endpoints, verified waypoints, hydrographically homogeneous 2D `currentVector`, 12-month climatology, typed `SeasonalGateWindow.windows[]`, `TransitConstraints`, and 2026 `fees`:
  - **Gulf & Florida connectors (5):** `panama-to-key-west` (`panama-san-blas → key-west`, `1,080 NM` via Yucatán Channel), **`key-west-to-miami`** (`key-west → miami`, `142 NM` Florida Straits; `1,080 + 142 = 1,222 NM` Panama → Miami), `key-west-to-tampa` (`key-west → tampa-bay`, `220 NM`), `tampa-to-mobile` (`tampa-bay → mobile-al`, `355 NM`), `panama-to-mobile` (`panama-san-blas → mobile-al`, `1,343 NM`)
  - **Offshore Atlantic + 6 Hydrographically Homogeneous St. Lawrence / Seaway Edges (7; `Halifax → Toronto = 270 + 430 + 110 + 140 + 165 + 145 = 1,260 NM`):**
    - `miami-to-halifax-offshore` (`miami → halifax`, `1,360 NM`, Gulf Stream `+2.0–3.5 kts`)
    - `halifax-to-cabot-strait` (`halifax → cabot-strait`, `270 NM`, SW Nova Scotia coastal current — no hairpin distortion!)
    - `cabot-to-tadoussac` (`cabot-strait → tadoussac`, `430 NM`, Gulf of St. Lawrence sea-ice/icebergs & Gaspé current)
    - `tadoussac-to-quebec-city` (`tadoussac → quebec-city`, `110 NM`, `6.3–9 kt` peak ebb tidal gate + fuel dock)
    - `quebec-city-to-montreal` (`quebec-city → montreal`, `140 NM`, `-2.5..-3.5 kt` opposing river current, `intermediateFuelStops: ['Trois-Rivières']`)
    - `montreal-to-kingston-seaway` (`montreal → kingston`, `165 NM`, 7 MLO locks, `-2.3 kt` channel current, `26'6"` draft, `116.5'` clearance, **2026 SLSMC pleasure craft typed `windows[]`: Closed `10-19..05-07`, Pre-open `05-08..05-10`, Closed gap `05-11..05-14`, Official `05-15..09-07` [St-Lambert Up 09:00 / Down 18:00; Upper Beauharnois Up 16:00 / Down 11:00; Iroquois 3 daily 10:00/13:00/17:00 Up & 10:30/13:30/17:30 Down], Late `09-08..10-18` [Upbound Mon/Wed/Fri/Sun, Downbound Tue/Thu/Sat]**, `~$25 CAD × 5 + $30 USD × 2`; note `Tadoussac → Kingston` = `110 + 140 + 165 = 415 NM` meandered channel / `~380 NM` Haversine centerline)
    - `kingston-to-toronto` (`kingston → toronto`, `145 NM`, Lake Ontario `<0.6 kt` current)
  - **Offshore NYC + Hudson / Eastern Erie–Oswego Mast-Down (4; sum = `1,468 NM`):**
    - `miami-to-nyc-offshore` (`miami → new-york-harbor`, `1,050 NM`)
    - `nyc-to-catskill-hudson` (`new-york-harbor → catskill-albany`, `135 NM`)
    - `catskill-to-oswego-erie-oswego` (`catskill-albany → oswego-ny`, `163 NM`, `14'` depth, `21'` bridges, 30 locks, free 2026, May 15–Oct 14, `mastUnstepPermitted: true`)
    - `oswego-to-toronto` (`oswego-ny → toronto`, `120 NM`)
  - **Blocked & Impractical Diagnostic Corridors (6):** `miami-to-norfolk-icw` (`miami → norfolk-va`, `1,090 NM`, `56'` Julia Tuttle / `64'` Wilkerson / `65'` std + `5.5–6.5'` shoals), `norfolk-to-nyc-coastal` (`norfolk-va → new-york-harbor`, `260 NM`), `okeechobee-waterway` (`miami → tampa-bay`, `295 NM`, `49'` + USACE Notice `2026-015` `2027-01-04..2027-04-30`), `catskill-to-montreal-champlain-chambly` (`catskill-albany → montreal`, `220 NM`, `6.5'` Chambly draft + `17'` Champlain), `kingston-to-chicago-trent-severn` (`kingston → chicago-monroe`, `610 NM`, `6.0'` Trent-Severn draft), `mobile-to-chicago-great-loop` (`mobile-al → chicago-monroe`, `1,550 NM`, `19'1"` Lemont bridge)
  - **Stretch Upper Lakes (2):** `toronto-to-welland` (`toronto → welland-canal`, `26 NM`), `welland-to-chicago` (`welland-canal → chicago-monroe`, `760 NM`, 8 Welland locks — **2026 Regular May 1–Sep 27 [Upbound Mon/Wed/Fri/Sun, Downbound Tue/Thu/Sat] + Late Oct 3–25 [weekends: Upbound Sat, Downbound Sun]** — explicitly NOT used by Atlantic→Toronto routes)
  - **Westbound Atlantic Explicit Node-to-Node Corridors (11):**
    - `gibraltar-to-canaries` (`gibraltar → las-palmas-canaries`, `700 NM`, westbound Strait inflow `-2.2 kts` + Levante tidal gate + GTOA `<20 m` orca contour)
    - `canaries-to-st-lucia-trades` (`las-palmas-canaries → st-lucia`, `2,750 NM`, Nov–Feb NE trades)
    - `st-lucia-to-antigua` (`st-lucia → antigua`, `185 NM`)
    - `antigua-to-st-martin` (`antigua → st-martin`, `90 NM`)
    - `st-martin-to-bermuda` (`st-martin → bermuda`, `865 NM`)
    - `st-martin-to-nassau` (`st-martin → nassau-bahamas`, `840 NM`)
    - `nassau-to-miami` (`nassau-bahamas → miami`, `160 NM`)
    - `gibraltar-to-azores-westbound` (`gibraltar → horta-azores`, `1,030 NM`)
    - `azores-to-bermuda-westbound` (`horta-azores → bermuda`, `2,150 NM`, south-arc around Azores High at `~28.5°N`; note direct rhumb line `~1,790 NM` faces headwinds/calms)
    - `azores-to-halifax-direct` (`horta-azores → halifax`, `1,686 NM`, upwind/fog/icebergs)
    - `bermuda-to-halifax` (`bermuda → halifax`, `750 NM`)

**Acceptance Criteria:**
- Open-water & coastal corridor polylines have computed Haversine lengths within **±8%** of their seeded `distanceNM` (no cross-land shortcuts; **±10%** for legacy `SAILOR_PASSAGES`-derived corridors such as `gibraltar-to-azores-westbound` `1,030 NM`), while meandering inland river/canal/ICW corridors assert `polylineHaversineNM <= distanceNM <= polylineHaversineNM * maxMeanderFactor` (or dense channel-centerline waypoints matching official nautical-mile canal lengths). Every `fromNodeId` / `toNodeId` exists in `NAV_NODES`, **zero nodes are orphaned** (all 34 nodes have degree ≥ 1), and continuous mast-up paths exist for `santa-barbara → amalfi-italy`, `santa-barbara → toronto`, `miami → toronto`, and `gibraltar → toronto`.
- `montreal-to-kingston-seaway` uses **7 MLO locks** and does **not** traverse `welland-canal`.

- [ ] **Step 1:** Create `src/data/network/nodes.ts` and `src/data/network/corridors.ts`.
- [ ] **Step 2:** Verify graph referential integrity, zero-orphan connectivity, and exact corridor sums via unit tests in Task 2.3.

---

### Task 2.3: Flagship Adapter, Regulatory & Fee Ledger, Stale Panama Playbook Fix & 5 Curated Presets

**Files:**
- Create: `src/data/network/flagship-adapter.ts` (adapts existing `CANONICAL_PORTS`, `SAILOR_PASSAGES`, and `ROUTE_TRACK` into `FLAGSHIP_VOYAGE_SCENARIO` `'sb-to-amalfi-2027'` with zero mutation to legacy files)
- Create: `src/lib/regulatory-ledger.ts` (`computeVoyageRegulatoryLedger(scenario, nodes, edges, vessel)` — outputs chronological border clearances [CBSA TRC `1-888-226-7277`, CBP ROAM, Snell/Eisenhower continuous-transit rules, Schengen 90/180, Panama 96h ACP/Zarpe, Bahamas Click2Clear, Bermuda SailClear] + itemized fees separating upfront cash, refundable deposits, refund processing fees, and net cost)
- Create: `src/data/network/voyage-presets.ts` — `CURATED_VOYAGE_PRESETS` containing all **5** explicit canonical presets:
  1. **`sb-to-amalfi-2027`** (Flagship — `9,350 NM`, 12 ports, 11 legs)
  2. **`sb-to-lake-america-seaway`** (Voyage A2 — `7,082 NM` exact sum [`3,240 + 1,080 + 142 + 1,360 + 1,260`], Mast-Up `PASS`, single-season Oct→Jul with 60–75 day spring Caribbean/FL staging `LayoverBlock` Mar–Apr; plus A1 Gulf staging `4,320–4,583 NM` & A3 Erie/Oswego `5,930 NM` variants)
  3. **`fl-to-toronto-seaway`** (Voyage B1 — `2,620 NM` exact sum [`1,360 + 1,260`], Mast-Up `PASS`, 7 MLO locks, May 5–20 departure window)
  4. **`fl-to-toronto-erie`** (Voyage B2 — `1,468 NM` exact sum [`1,050 + 135 + 163 + 120`], `CONDITIONAL_MAST_DOWN`, 30 locks, free 2026, May 5–20 departure window)
  5. **`gibraltar-to-toronto-trades`** (Voyage C1 — `6,600 NM` exact sum via St. Lucia/Antigua/SXM/Bermuda [`700 + 2,750 + 185 + 90 + 865 + 750 + 1,260`] — or `7,345 NM` via Nassau/Miami + B1 / `6,193 NM` via Nassau/Miami + B2 — spanning **`9–10 months across two calendar years`** with Caribbean winter `LayoverBlock` resuming **`May 15–Jun 1`**; plus C2 Azores–Bermuda south-arc `5,190 NM` & C3 Northern Direct `3,976 NM` variants)
- Modify: `src/data/playbooks.ts` (`:112-116` — update Panama Canal budget breakdown from stale `~$1,750 (<50ft)` / `~$890` buffer to **ACP Form 4352 Rev. May 26, 2026: `$3,975` upfront (`<65 ft` tier, incl. `$1,060` refundable security buffer returned less `$25` processing fee = `$2,940` net) + agent/fenders/line handlers + 5 kt min / 8 kt standard speed check**)
- Create Tests: `tests/unit/regulatory-ledger.test.ts`, `tests/unit/voyage-presets.test.ts`

**Acceptance Criteria:**
- `CURATED_VOYAGE_PRESETS` exports all **5** canonical scenarios (`CURATED_VOYAGE_PRESETS.length === 5`); `sb-to-amalfi-2027` matches `TOTAL_VOYAGE_NM = 9350` and all 12 `CANONICAL_PORTS`; every preset's distance equals the exact sum of its `corridorRefs` edges.
- `computeVoyageRegulatoryLedger` for Voyage A2 lists ACP Form 4352 `$3,975` upfront (`$1,060` refundable buffer less `$25` processing fee = `$2,940` net), SLSMC 5 Canadian + 2 U.S. locks, CBSA TRC `1-888-226-7277`, and U.S. Snell/Eisenhower in-transit note.
- All existing playbook & route tests stay green after updating `src/data/playbooks.ts:112-116`.

- [ ] **Step 1:** Implement `src/data/network/flagship-adapter.ts`, `src/lib/regulatory-ledger.ts`, and `src/data/network/voyage-presets.ts`.
- [ ] **Step 2:** Update stale Panama Canal fee copy in `src/data/playbooks.ts:112-116`.
- [ ] **Step 3:** Add `tests/unit/regulatory-ledger.test.ts` and `tests/unit/voyage-presets.test.ts`, then run:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/regulatory-ledger.test.ts tests/unit/voyage-presets.test.ts tests/unit/alias-resolver.test.ts
  ```

---

## Phase 3: Unbounded MapLibre / GeoJSON, Unified Climatology & Inland Weather API

*Goal: Remove all latitude/progress clamps, unify multi-basin wind/current/storm fields (preserving Y-axis sign conventions), add antimeridian splitting without breaking existing callers, and extend `/api/marine-weather` safely to all registered coastal & inland nodes.*

### Task 3.1: Dynamic `GeoBounds`, `(N-1)*100` Progress, Unified Climatology & Antimeridian GeoJSON

**Files:**
- Create: `src/lib/climatology-field.ts` (`getBasinWindVector(lon, lat, monthNum)` strictly returning geographic `{ uEast, vNorth }` with `+vNorth = North`, `getBasinHazardHeat(monthNum, basin)`, `MULTI_BASIN_CURRENTS`, `MULTI_BASIN_HAZARD_ZONES` — covering East Pac, Gulf Loop Current, Gulf Stream, Labrador Current, St. Lawrence outflow/ice, Great Lakes gales/ice, Azores High, Canary Trades, W. Med)
- Modify: `src/lib/voyage-math.ts`:
  - `:4-49` — add optional `bounds: GeoBounds = FLAGSHIP_BOUNDS` to `projectMercator`/`unprojectMercator`, clamping `mercatorY` latitudes to `[-85.0511, 85.0511]` (no pole `±Infinity`).
  - `:108-147` — in `getBoatPosition`, guard `track.length < 2 || portIndices.length < 2` (returning `track[0]` cleanly with `maxProgress = 0`), compute `maxProgress = Math.max(0, (portIndices.length - 1) * 100)`, and normalize longitude deltas across the antimeridian `dLon = ((pB.lon - pA.lon + 540) % 360) - 180` (wrapping result back to `[-180, 180]`), passing the normalized `dLon` into `headingRad = Math.atan2(-(mercatorY(pB.lat) - mercatorY(pA.lat)), dLon)` (`src/lib/voyage-math.ts:132-135`) so 2D Mercator icon rotation does not flip 180° across `±180°`.
  - `:152-203` — delegate `getWindVector` to `climatology-field.ts` **explicitly negating `v = -vNorth`** to preserve screen-space Y-down compatibility with `tests/unit/voyage-math.test.ts:117-122`.
- Modify: `src/lib/globe-geojson.ts`:
  - `:126-174` — delegate `getWindVectorAt` to `climatology-field.ts` keeping `dx = uEast, dy = +vNorth`.
  - `:198-265` — keep `densifyGreatCircleCoords(coords, maxSegmentDeg): [number, number][]` return type **100% untouched** (preserving 4 callers at `:286,348,576,652` and `tests/unit/globe-geojson.test.ts:233`). Add dedicated `splitAntimeridianCoords(coords: [number, number][]): [number, number][][]` inserting exact interpolated `[+180, crossLat]` / `[-180, crossLat]` crossing vertices on both halves (eliminating the ~140 NM dateline gap), plus `toAntimeridianSafeGeometry` / `buildVoyageTrackGeoJSON` returning `Feature<LineString | MultiLineString>`.
  - `:294-414` — add optional `voyageTrack` / `portIndices` / `milestones` parameters defaulting to flagship constants; in `buildBoatFeatureGeoJSON` (`:363`), replace hardcoded `clamped < 1096` with `clamped < Math.max(0, maxProgress - 4)` so <11-leg voyages compute accurate arrival headings.
- Create Tests: `tests/unit/climatology-field.test.ts`, `tests/unit/antimeridian-geojson.test.ts`

**Acceptance Criteria:**
- `projectMercator(-64.5, 49.5, 1000, 500, { lonMin: -126, lonMax: 20.5, latMin: 4, latMax: 56 })` projects Gulf of St. Lawrence / Sept-Îles inside `[0..500]`; `projectMercator(0, -90, ...)` returns finite coordinates (no `±Infinity`).
- `getBoatPosition` on `N = 1` track returns `track[0]` cleanly without throwing; `getBoatPosition(50, [{ lon: 175, lat: 20 }, { lon: -175, lat: 20 }], [0, 1])` places the boat near `±180°` (NOT `lon = 0°`) with `heading ≈ 0 rad` East (NOT `-π` West); `buildBoatFeatureGeoJSON` on a 1-leg eastbound track at `progress = 100` reports heading `~90°` (NOT `0°`); default `getBoatPosition(1100)` preserves 100% of `tests/unit/voyage-math.test.ts` (including `:117-122` `vec.v > 0` for Baja wind).
- `splitAntimeridianCoords(densifyGreatCircleCoords([[175, 20], [-175, 20]]))` returns 2 coordinate arrays meeting seamlessly at `[180, crossLat]` and `[-180, crossLat]` with zero dateline gap, while `densifyGreatCircleCoords([[-10, 20]])` continues passing `tests/unit/globe-geojson.test.ts:233`.

- [ ] **Step 1:** Create `src/lib/climatology-field.ts`.
- [ ] **Step 2:** Generalize `src/lib/voyage-math.ts` and `src/lib/globe-geojson.ts` with flagship defaults, Y-sign wrapper, antimeridian helpers, and `maxProgress - 4` heading fix.
- [ ] **Step 3:** Add unit tests and verify:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/climatology-field.test.ts tests/unit/antimeridian-geojson.test.ts tests/unit/voyage-math.test.ts tests/unit/globe-geojson.test.ts
  ```

---

### Task 3.2: Unclamped Globe Camera, Dynamic Wind Overlay & Regex Guardrails

**Files:**
- Modify: `src/components/home/SatelliteGlobeMap.tsx` (`:80-86,233,723,774,794` — accept optional `voyageScenario?: VoyageScenario` and `comparisonScenarios?: VoyageScenario[]`; remove hardcoded `Math.min(40, ...)` / `Math.min(39, ...)` latitude clamps when active voyage exceeds `40°N`; compute dynamic `maxProgress`. **CRITICAL GUARDRAIL:** Do **NOT** mutate the flagship anchorages `useEffect` locked by exact source regexes in `tests/unit/globe-playback-stability.test.ts:39-41`, `tests/blackbox/challenger-visual-craft.test.ts:113`, and `tests/blackbox/visual-editorial-polish.test.ts:33` — render non-flagship corridor overlays in a separate `useEffect` or inside `VoyageCorridorMap.tsx`)
- Modify: `src/components/home/WindOverlayCanvas.tsx` (`:36-47` mount spawn **AND** `:109-120` animation-loop kill-box & respawn bounds — drive BOTH from `bounds: GeoBounds` via `boundsRef`, defaulting to flagship bounds so streamlines animate continuously across `48°–52°N` St. Lawrence & Great Lakes without Frame-1 culling)

**Acceptance Criteria:**
- Passing `toronto` (`43.64°N`) or `tadoussac` (`48.14°N`) centers the orbital globe cleanly without clamping camera latitude to `39°–40°N`, and `WindOverlayCanvas` animates particles continuously across `48°–52°N` without `:109-120` killing them.
- Default `/` flagship usage (no `voyageScenario` prop passed) renders identically and passes `tests/unit/globe-playback-stability.test.ts`, `tests/blackbox/challenger-visual-craft.test.ts`, and `tests/blackbox/visual-editorial-polish.test.ts`.

- [ ] **Step 1:** Update `SatelliteGlobeMap.tsx` (preserving flagship anchorages `useEffect` verbatim) and `WindOverlayCanvas.tsx:36-47,109-120` with optional voyage/bounds props.
- [ ] **Step 2:** Run:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/globe-playback-stability.test.ts tests/blackbox/challenger-visual-craft.test.ts tests/blackbox/visual-editorial-polish.test.ts
  ```

---

### Task 3.3: Inland Weather API Generalization (`src/types/pilotage.ts`, `/api/marine-weather`) + Hardened Buoy Adapter

**Files:**
- Modify: `src/types/pilotage.ts` (`:160-184` — widen `LiveMarineWeatherResponse.portSlug` to `CanonicalPortSlug | string`, add optional `nodeId?: string` and `marineMode?: 'ocean-marine' | 'inland-wind-only' | 'inland-buoy'`)
- Create: `src/lib/buoy-adapter.ts` (optional zero-key NOAA NDBC / Environment Canada Great Lakes station adapter with a **hardcoded server-side station ID allowlist map** [e.g., `'toronto' → ['45159', '45012']`], **fixed upstream host guard** [`ndbc.noaa.gov` / `api.weather.gc.ca`], `AbortSignal.timeout(4000)`, **`next: { revalidate: 900 }` caching**, and silent graceful fallback)
- Modify: `src/lib/marine-weather.ts` (`:96-102,134-268` — widen `PortWeatherTarget.slug`, `createFallbackMarineWeather`, and `normalizeOpenMeteoResponses` to `CanonicalPortSlug | string` + optional `nodeId`/`marineMode`; add `getNodeWeatherTarget(nodeId)` backed strictly by `NAV_NODES`; skip Open-Meteo `/v1/marine` when `target.isInland === true`, fetch `/v1/forecast` wind/gusts/barometer, tag `marineMode: 'ocean-marine' | 'inland-wind-only' | 'inland-buoy'`)
- Modify: `src/app/api/marine-weather/route.ts` (`:16-50` — accept `?nodeId=<id>` in addition to legacy `?slug=<CanonicalPortSlug>&approach=<id>`, returning HTTP `400` for any unregistered slug or nodeId to preserve SSRF protection; **preserve the word `"slug"`** in the missing-parameter `400` error text to match `/slug/i` at `tests/unit/marine-weather-api.test.ts:283-288`)
- Modify Test: `tests/unit/marine-weather-api.test.ts`

**Acceptance Criteria:**
- `GET /api/marine-weather?slug=santa-barbara` remains 100% unchanged; empty query returns `400` with error matching `/slug/i` (`marine-weather-api.test.ts:287`).
- `GET /api/marine-weather?nodeId=toronto` compiles cleanly under `tsc --noEmit` and returns HTTP `200` with wind/gusts/barometer and `marineMode: 'inland-wind-only'` (or `'inland-buoy'`) without failing on null ocean wave data.
- `GET /api/marine-weather?nodeId=http://169.254.169.254` or `?nodeId=unknown-port` returns HTTP `400`, and `buoy-adapter.ts` rejects any station ID outside its hardcoded allowlist.

- [ ] **Step 1:** Update `src/types/pilotage.ts:160-184`, create hardened `src/lib/buoy-adapter.ts`, and generalize `src/lib/marine-weather.ts` + `src/app/api/marine-weather/route.ts`.
- [ ] **Step 2:** Extend `tests/unit/marine-weather-api.test.ts` and verify:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/marine-weather-api.test.ts
  ```

---

## Phase 4: Additive Supabase Migration, `planner-store.ts` Parity & Multi-Voyage APIs

*Goal: Persist multi-destination scenarios and remove hardcoded `1..11` DB/API ceilings with 100% idempotent, additive backward compatibility and strict cross-voyage isolation.*

### Task 4.1: Additive, Idempotent Supabase SQL Migration (`20261224000000_multi_voyage_modeling.sql`)

**Files:**
- Create: `supabase/migrations/20261224000000_multi_voyage_modeling.sql` (exact DDL from Spec §5.3):
  - Adds `voyage_id text not null default 'sb-to-amalfi-2027'` & `corridor_id text` to `leg_registrations`, `passage_plans`, `custom_anchorages`, and `voyage_id` to `anchorage_notes`.
  - **Option A — Physical-Place Global Votes (`anchorage_votes`):** Does **NOT** add a conflicting `voyage_id` column to `public.anchorage_votes`; preserves `primary key (anchorage_id, crew_id)` (`20261223000000:141`) explicitly as physical-anchorage-scoped across shared anchorages (matching `src/lib/route-builder.ts:32-34` and `src/app/api/passages/state/route.ts:114-131` `votesByShared`/`notesByShared`), relaxing only `anchorage_votes_leg_number_check` to `leg_number >= 1`.
  - Relaxes `leg_number` `CHECK (leg_number >= 1)` across all 5 tables; **drops BOTH `leg_registrations_crew_id_leg_number_key` AND `if exists leg_registrations_crew_voyage_leg_key` immediately BEFORE adding `unique (crew_id, voyage_id, leg_number)`** (preventing Postgres `42P07` on re-run).
  - Adds composite indexes `(voyage_id, leg_number)` across `leg_registrations`, `passage_plans`, `custom_anchorages`, and `anchorage_notes`.
  - Raises `custom_anchorages.milepost_nm` to `25000` and `voyage_dispatches.cumulative_nm` to `50000`; creates `public.voyage_scenarios` with public `SELECT` RLS and service-role writes.

**Acceptance Criteria:**
- Migration is **100% idempotent** when executed twice consecutively (every `ADD CONSTRAINT <name>` preceded by `DROP CONSTRAINT IF EXISTS <name>`, every column/index/table uses `if not exists`), drops zero user data, preserves zero-public-policy RLS on `crew_accounts` and `leg_registration_private_notes`, and passes dry-run SQL syntax validation.

- [ ] **Step 1:** Author `supabase/migrations/20261224000000_multi_voyage_modeling.sql`.

---

### Task 4.2: In-Memory `planner-store.ts` Parity, Multi-Voyage API Scoping & Security Hardening

**Files:**
- Modify: `src/lib/planner-store.ts` (`:81-117,222-297,323-328,361-367` — add `voyageScenarios: FallbackVoyageScenario[]` CRUD helpers; default `voyageId = 'sb-to-amalfi-2027'` on existing records; scope `listFallbackLegRegistrations` / `deleteFallbackLegRegistration` (`:222-297`) and `isOfficial` unpinning (`:323-328,361-367`) strictly by `voyageId`)
- Modify: `src/lib/logbook-schema.ts` (`:47-50,73` — raise `cumulativeNM.max(50000)` to match the SQL constraint and accept registered `NavNode` IDs alongside `CANONICAL_PORT_SLUGS`)
- Create: `src/app/api/voyages/scenarios/route.ts` (`GET` list curated + crew scenarios filtered by optional `origin`/`dest`; `POST` authenticated crew create with **`checkRateLimit('scenarios:' + ip, ...)`**, strict Zod bounds [`corridorRefs.max(30)`, `layovers.max(10)`, slug regex `/^[a-z0-9][a-z0-9-]{2,79}$/` + reserved-preset collision check + prototype-key rejection], and explicit **`isOfficial && !caller.isSkipper => 403`**)
- Create: `src/app/api/voyages/scenarios/[id]/route.ts` (`GET` single scenario; `PATCH`/`DELETE` authenticated owner-or-skipper with **`checkRateLimit`**, strict **generic UUID format regex validation** `/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i` [matching `src/app/api/passages/plans/[id]/route.ts:17-18`, preventing Postgres `22P02`], explicit **`isOfficial && !caller.isSkipper => 403`** on `PATCH`, returning `401` unauthenticated and `403` non-owner/non-skipper)
- Modify (all enforcing **voyage-aware leg validation `1 <= legNumber <= getVoyageLegCount(voyageId)`**, which strictly enforces **`1..11`** when `voyageId === 'sb-to-amalfi-2027'` including omitted default):
  - `src/app/api/passages/state/route.ts` (`:37,70-131` — accept optional `voyageId`, enforce `1..getVoyageLegCount(voyageId)`, filter leg-scoped queries by `voyage_id`, preserve physical-anchorage `votesByShared`/`notesByShared`)
  - `src/app/api/passages/plans/route.ts` (`:31,101-106` — optional `voyageId`/`corridorId`, voyage-aware leg check, scope `.update({ is_official: false })` by `.eq('voyage_id', voyageId)`)
  - `src/app/api/passages/plans/[id]/route.ts` (`:116-120,154-161` — select `voyage_id` at `:118` and scope `.update({ is_official: false })` by `.eq('voyage_id', existing.voyage_id)` so pinning Toronto Leg 1 never unpins Flagship Italy Leg 1)
  - `src/app/api/passages/custom-anchorages/route.ts` (`:14` — optional `voyageId`/`corridorId`, voyage-aware leg check, `milepostNM <= 25000`)
  - `src/app/api/passages/votes/route.ts` (`:29` — voyage-aware leg check; votes remain physical-anchorage-scoped per Option A)
  - `src/app/api/passages/notes/route.ts` (`:30` — optional `voyageId`, voyage-aware leg check)
  - `src/app/api/legs/registrations/route.ts` (`:29,41,53,75-85,288-321,510-518,638-643` — optional `voyageId` default `'sb-to-amalfi-2027'`, voyage-aware leg check, update `:316` `.upsert(..., { onConflict: 'crew_id,voyage_id,leg_number' })`, persist `voyage_id`, and filter ALL `GET`/`PUT`/`PATCH`/`DELETE` queries by `.eq('voyage_id', voyageId)`)
  - `src/app/api/roster/route.ts` (`:67,164,178-183` — export `GET(req?: NextRequest)` with **optional `req`** [`req?.nextUrl?.searchParams.get('voyageId') ?? 'sb-to-amalfi-2027'`] so all 4 existing 0-arg test callers continue compiling cleanly, and filter `leg_registrations` by `.eq('voyage_id', voyageId)` so non-flagship Leg 1 sign-ups never leak onto Flagship Cabo)
- Create Test: `tests/unit/voyage-scenarios-api.test.ts`
- Modify Tests: `tests/unit/passages-collab-api.test.ts` (`:1023-1105` — support chainable `.eq()` filters in the `fakeSupabase` mock while keeping `:95-98` `?leg=12 → 400` unmodified), `tests/unit/crew-and-legs-api.test.ts` (`:814-833` — support chainable `.eq()` filters in the `fakeSupabase` mock while keeping `:719-725` `?leg=99 → 400` unmodified)

**Acceptance Criteria:**
- Authenticated crew can `POST`/`PATCH`/`DELETE` multi-leg `voyage_scenarios` (including layover blocks & naming preference) in both Supabase and offline fallback modes; rate limits, Zod array/slug/reserved-preset/prototype-key bounds, invalid UUID `400`, and `isOfficial` non-skipper `403` on BOTH `POST` and `PATCH` are verified; zero PII/password hashes ever returned.
- Legacy calls omitting `voyageId` default to `'sb-to-amalfi-2027'` (`1..11` strictly enforced), keeping `tests/unit/passages-collab-api.test.ts:95-98` (`?leg=12 → 400`) and `tests/unit/crew-and-legs-api.test.ts:719-725` (`?leg=99 → 400`) 100% green without altering their expectations.
- Pinning an Official Plan on Toronto Leg 1 leaves Flagship Italy Leg 1 Official Plan untouched; registering on Toronto Leg 1 does not leak onto `GET /api/roster`; `POST /api/logbook` accepts `cumulativeNM <= 50000` and registered `NavNode` IDs.

- [ ] **Step 1:** Extend `src/lib/planner-store.ts` and `src/lib/logbook-schema.ts`.
- [ ] **Step 2:** Create `/api/voyages/scenarios` and `/api/voyages/scenarios/[id]` with full rate-limit/Zod/RBAC/UUID hardening, and update all 8 existing API route files (`passages/{state,plans,plans/[id],custom-anchorages,votes,notes}`, `legs/registrations`, `roster`).
- [ ] **Step 3:** Add `tests/unit/voyage-scenarios-api.test.ts`, update the chainable `.eq()` mocks in `passages-collab-api.test.ts:1023-1105` & `crew-and-legs-api.test.ts:814-833`, and verify:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/voyage-scenarios-api.test.ts tests/unit/passages-collab-api.test.ts tests/unit/crew-and-legs-api.test.ts
  ```

---

## Phase 5: `/voyages` Route Modeler UI, Comparator, Multi-Leg Export & Non-Breaking Entry

*Goal: Deliver the interactive Multi-Destination Route Modeler & Scenario Comparator UI, multi-leg GPX 1.1 / Float Plan export, and full 4-tier verification.*

### Task 5.1: Multi-Leg GPX 1.1 & Float Plan Exporter

**Files:**
- Modify: `src/lib/nautical-gpx.ts` (`:325-421` — add `generateMultiLegVoyageGpx(scenario, resolvedEdges, nodes, vessel)` emitting `<metadata>` with `MANDATORY_GPX_DISCLAIMER`, `<wpt>` pins for ports/locks/fuel stops/layovers, and ordered `<rte>` tracks per corridor, plus `getVoyageGpxFilename(scenario)`)
- Create Test: `tests/unit/multi-leg-gpx.test.ts`

**Acceptance Criteria:**
- Output XML is valid GPX 1.1, properly XML-escaped via `escapeXml` (`nautical-gpx.ts:62`), contains `MANDATORY_GPX_DISCLAIMER`, includes all corridor turning waypoints & lock notes, and preserves existing `generateApproachGpx` / `generateCustomPassageGpx` outputs.

- [ ] **Step 1:** Extend `src/lib/nautical-gpx.ts` and create `tests/unit/multi-leg-gpx.test.ts`.
- [ ] **Step 2:** Verify:
  ```bash
  npx tsc --noEmit && npx vitest run tests/unit/multi-leg-gpx.test.ts tests/unit/nautical-gpx.test.ts
  ```

---

### Task 5.2: `/voyages` Multi-Destination Route Modeler & Comparator UI

**Files:**
- Create: `src/components/voyages/VesselCompatibilityRibbon.tsx` (shows *Sur La Mer* `49'1" × 7'1" × 64'6" (~67' op.) • 360 L` vs. active route's limiting bridge/depth/locks/speed + `PASS / CAUTION / MAST DOWN / BLOCKED` pills + expandable *"Why ICW / Chambly / Trent-Severn are excluded"* panel)
- Create: `src/components/voyages/MultiSeasonTimeline.tsx` (multi-year `<input type="date">` picker, horizontal sea-leg & hatched winter/spring layover bars, 4-gate lock/ice/cyclone indicators, and St. Lawrence fuel-stop callouts)
- Create: `src/components/voyages/ScenarioComparatorDrawer.tsx` (side-by-side comparison table across 2–3 modeled routes: NM, sea days, layover days, locks, mast stepping, peak storm/ice risk, itemized 2026 tolls/deposits, border clearance checklist, URL copy, GPX 1.1 & Float Plan download)
- Create: `src/components/voyages/VoyageCorridorMap.tsx` (MapLibre GL switcher between 3D Orbital Globe & 2D Nautical Mercator `createNauticalChartStyle` with corridor water-type line styling, clickable lock/bridge clearance markers, overlaid multi-track comparison, and **MANDATORY `cooperativeGestures: true`** per `tests/blackbox/navigation-integrity.test.ts:894-902`)
- Create: `src/components/voyages/VoyageModelerClient.tsx` (Origin→Destination search with `"Lake America"`/`"Gulf of America"` alias resolution, `Dual | International | US Federal` naming toggle, all **5** curated preset cards, save-scenario flow via `useCrew()`, URL state sync `?origin=&dest=&scenario=&compare=&start=&naming=`)
- Create: `src/app/voyages/page.tsx` (**MANDATORY GUARDRAIL:** MUST NOT render a `<main>` tag — `src/app/layout.tsx` owns the sole `<main id="main-content">` landmark per `tests/blackbox/navigation-integrity.test.ts:911-918`)
- Modify: `src/components/navigation/Navbar.tsx` (`:15-31` — add `{ href: '/voyages', label: 'Route Modeler', description: 'Model any destination, locks & corridors' }` inside `ROUTE_LINKS`)
- Modify: `src/components/passages/PassagesWorkbenchClient.tsx` (`:191-225` — add subtle `"Model another destination (Toronto, Lake America, Gibraltar →)"` pill linking to `/voyages`)
- Modify: `tests/blackbox/navigation-integrity.test.ts` (`:36-46,141-167` — add `'/voyages'` to `PRIMARY_ROUTE_FILES` and `expectedPaths` as an intentional Phase 5 primary route registration while keeping all 9 flagship routes' assertions untouched)

**Acceptance Criteria:**
- Visiting `/voyages` loads cleanly with SSR/RSC + zero console errors + zero nested `<main>` tags + `cooperativeGestures: true`; selecting any of the 5 presets or typing `"Lake America"`, `"Florida → Toronto"`, or `"Gibraltar → Toronto"` immediately renders Pareto-distinct corridors, clearance verdicts, layover timelines, live inland/coastal weather, and downloadable GPX 1.1.
- Zero regressions across all 9 flagship routes and all **44 existing Vitest suites** (with additive `/voyages` primary-route registration in `tests/blackbox/navigation-integrity.test.ts` and chainable `.eq()` mock support in the live-Supabase API unit tests).

- [ ] **Step 1:** Build the 5 `/voyages` components (enforcing `cooperativeGestures: true`) and `src/app/voyages/page.tsx` (with zero `<main>` tags).
- [ ] **Step 2:** Wire non-breaking entry links in `Navbar.tsx:15-31` and `PassagesWorkbenchClient.tsx:191-225`, and register `'/voyages'` additively in `tests/blackbox/navigation-integrity.test.ts:36-46,141-167`.
- [ ] **Step 3:** Add `tests/blackbox/multi-destination-routing.test.ts` covering end-to-end Voyage A, B, C & flagship parity.
- [ ] **Step 4:** Full build & test verification gate:
  ```bash
  npx tsc --noEmit && npx vitest run && npm run build
  ```

---

## 4-Tier Verification & Regression Test Matrix

### Tier 1: Unit & Feature Coverage (All 14 `PROJECT.md` Features)

| # | Feature (`PROJECT.md`) | Primary Test File(s) | Key Assertions |
|---|---|---|---|
| 1 | Typed Vessel Physical & Rig Envelope | `tests/unit/vessel-envelope.test.ts` | `airDraftFt = 64.5`, `operationalAirDraftFt = 67.0`, `loaFt ≈ 49.08`, `draftFt ≈ 7.08`, `unsteppedDeckOverhangFt = 10.5`, parameterized polars & provisioning |
| 2 | Canonical Destination & Multi-Jurisdiction Alias Registry | `tests/unit/alias-resolver.test.ts` | `"Lake America"`/`"Lake Ontario"` → `lake-ontario`; `"Gulf of America"`/`"Gulf of Mexico"` → `gulf-of-mexico`; `dual`/`international`/`us-federal` labels |
| 3 | Directed Maritime Corridor Graph & Pathfinding | `tests/unit/corridor-router.test.ts` | 2-stage search (physical prune + layover deferral), Pareto-distinct candidate ranking, `mast-up-only` filter, `rejectedCorridors[]` diagnostics, cycle/disconnected safety |
| 4 | Bridge, Depth, Lock & Speed Feasibility Engine | `tests/unit/transit-constraints.test.ts` | `FindingSeverity` `'INFO'` preserves `PASS` (Seaway/Panama/Welland); `CONDITIONAL_MAST_DOWN` (Eastern/Western Erie + overhang & high-water caution); `BLOCKED` (ICW/Okeechobee/Chambly/Trent-Severn/Rideau) |
| 5 | Unified 4-Gate Seasonal Calendar | `tests/unit/transit-constraints.test.ts` | Tropical cyclones, St. Lawrence sea ice/icebergs, SLSMC **May 11–14 closed gap** & NYS pleasure craft dates, USACE scheduled closures, Dec 31 wrap & 2028 leap year `02-29` |
| 6 | Multi-Season Layover Stopover Modeling | `tests/unit/layover-engine.test.ts` | 2-calendar-year timeline advancing via `max(targetResumeDate, arriveDate + minStayDays)` across C1 winter layover (`May 15–Jun 1`) & A2 spring staging |
| 7 | Directional Vector Current, Wind & Fuel-Range Physics | `tests/unit/corridor-physics.test.ts` | `projectCurrentAlongBearing` sign flip, reverse `computeCustomRoute`, `route-builder.ts:589-591` STW-before-current motor floor & `<= 0.5 kt` guard, `-6.0 kt` high-burn (`60.6 NM`) vs `-6.3..-9.0 kt` (`0 NM`) impassable ebb, `v = -vNorth` wind sign |
| 8 | Border Clearance, Permits & Versioned Fee Ledger | `tests/unit/regulatory-ledger.test.ts` | CBSA TRC `1-888-226-7277`, CBP ROAM, Snell/Eisenhower in-transit, May 2026 ACP Form 4352 `$3,975` / `$1,060` buffer less `$25` fee = `$2,940` net |
| 9 | Unbounded Multi-Basin MapLibre Visualization | `tests/unit/climatology-field.test.ts`, `tests/unit/antimeridian-geojson.test.ts` | Unclamped `lat > 47.2°N` / `40°N`, `WindOverlayCanvas:109-120` bounds, `N < 2` & antimeridian `dLon` (incl. `headingRad` `:132-135`), `maxProgress - 4`, `splitAntimeridianCoords` with `±180°` vertices |
| 10 | Inland Weather API Generalization | `tests/unit/marine-weather-api.test.ts` | `src/types/pilotage.ts` widened; `nodeId=toronto` returns `200` `inland-wind-only`; empty query `400` matches `/slug/i`; SSRF/unlisted buoy rejected |
| 11 | Additive Supabase Persistence & API Generalization | `tests/unit/voyage-scenarios-api.test.ts`, `tests/unit/passages-collab-api.test.ts`, `tests/unit/crew-and-legs-api.test.ts` | `voyage_scenarios` CRUD + rate-limit/Zod/UUID/`401`/`403` + `onConflict` + scoped `is_official` unpin & `/api/roster` (`GET(req?: NextRequest)`) + `1..getVoyageLegCount(voyageId)` + `logbook-schema.ts` `50000 NM` |
| 12 | `/voyages` Route Modeler UI, Comparator & Multi-Leg GPX | `tests/unit/multi-leg-gpx.test.ts`, `tests/blackbox/multi-destination-routing.test.ts` | Valid multi-leg GPX 1.1 with `MANDATORY_GPX_DISCLAIMER`, URL sync, side-by-side comparison, no `<main>` tag, `cooperativeGestures: true` |
| 13 | Detailed Domain Blueprints for Voyages A, B, C | `tests/unit/voyage-presets.test.ts` | All 5 presets, 34 nodes (0 orphans), 46 edges, exact corridor-sum distances, verdicts, and timelines match verified maritime blueprints |
| 14 | Flagship Backward Compatibility | All **44 existing Vitest suites** (`37` unit + `7` blackbox) | Zero flagship regressions on `sb-to-amalfi-2027`, 9 flagship routes, 12 canonical ports, 9,350 NM hero, 110 anchorages (with additive `/voyages` registration & chainable `.eq()` mocks) |

### Tier 2: Boundary & Corner Cases (All 12 Maritime Domain Edge Cases)

| # | Edge Case | Concrete Test Input | Expected Verified Output |
|---|---|---|---|
| 1 | Dual-Jurisdiction Basin Naming | Search `"Lake America"` & `"Gulf of America"` under `dual` vs `international` vs `us-federal` | Resolves to canonical `lake-ontario` & `gulf-of-mexico`; formats dual NOAA/CHS labels with EO 14422 note |
| 2 | SLSMC Commercial vs. Pleasure Craft Trap & May 11–14 Gap | Arrive `montreal` on `2028-04-15`, **`2028-05-12`**, or `2028-10-25` | `verdict: 'BLOCKED'`, finding `LOCK_SEASON_CLOSED` (2026 pleasure craft: Pre-open May 8–10, **Closed May 11–14**, Official May 15–Sep 7, Late Sep 8–Oct 18) |
| 3 | Masthead Margin vs. 65 ft ICW Bridges & Shoals | `SUR_LA_MER_ENVELOPE` (`64.5' + 2.5' + 1.0' = 68.0'`, `7.08'` draft) on ICW (`56'` Miami, `64'` NC, `65'` std, `5.5–6.5'` shoals) | `verdict: 'BLOCKED'`, `AIR_DRAFT_BLOCKED` naming Julia Tuttle / Wilkerson + `DRAFT_SHOAL_BLOCKED` (`< 7.08'`) |
| 4 | In-Mast Furling Unstepping, Overhang & Western Erie High-Water | `SUR_LA_MER_ENVELOPE` on `catskill-to-oswego-erie-oswego` (`21'` bridges) and Western Erie (`15.5'` nominal / `15.0'` high-water) | `verdict: 'CONDITIONAL_MAST_DOWN'` + `AIR_DRAFT_MAST_UNSTEP_REQUIRED` + `MAST_FURLING_OVERHANG_WARNING` (`10.5 ft` overhang) + `AIR_DRAFT_HIGH_WATER_CAUTION` on Western Erie `15.0'` |
| 5 | Chambly / Trent-Severn / Rideau Draft Trap | `SUR_LA_MER_ENVELOPE` (`7.08'` draft) on Chambly (`6.5'`), Trent-Severn (`6.0'`), Rideau (`5.0'`) | `verdict: 'BLOCKED'`, `DRAFT_BLOCKED` on all three |
| 6 | Panama Canal May 2026 Fee & Speed Check | 49'1" yacht with `4.5 kt` motor vs. `6.8 kt` (`7.8 kt` max) on `panama-canal` | `4.5 kt` → `BLOCKED` (`MIN_SPEED_BLOCKED`); `6.8/7.8 kt` → **`PASS`** + `INFO` `STANDARD_SPEED_SURCHARGE` (`<8 kt` `$550`) + `INFO` `WATERMAKER_INLAND_DISABLED`; fee `$3,975` upfront (`$1,060` refundable less `$25` = `$2,940` net) |
| 7 | Welland Canal Unnecessary for Toronto | `findNavigableRoutes({ originNodeId: 'miami', destinationNodeId: 'toronto', ... })` | Winning `fl-to-toronto-seaway` uses **7 MLO locks** (`montreal-to-kingston-seaway`) and asserts `!edgeIds.includes('toronto-to-welland')` & `!edgeIds.includes('welland-to-chicago')` |
| 8 | St. Lawrence Opposing Current Fuel Range & Impassable Ebb | `tadoussac → kingston` (`110 + 140 + 165 = 415 NM` channel / `~380 NM` Haversine) at `-2.8 kt`, `-6.0 kt` marginal ebb, AND `-6.3`/`-8.0 kt` peak ebb (`288 L` usable) | At `-2.8 kt`: range drops from `515.4 NM` to **`303.2 NM`** → `FUEL_RANGE_EXCEEDED` + Tadoussac/Quebec/Trois-Rivières/Montreal fuel stops; at `-6.0 kt`: `rawSogKts = +0.80` → **`60.6 NM`** high-burn / marginal-headway warning (`impassableAgainstCurrent: false`); at `-6.3` / `-8.0 kt`: `rawSogKts <= 0.5` → **`effectiveRangeNM = 0`**, `CURRENT_EXCEEDS_HULL_SPEED` + `TIDAL_GATE_REQUIRED` |
| 9 | Gibraltar Westbound Seasonal Paradox (2-Stage Pathfinder) | `findNavigableRoutes` for `gibraltar → toronto` departing `2027-11-15` without manual layover | Stage 1 retains physical path; Stage 2 proposes `LayoverBlock` at `st-martin` resuming `May 15–Jun 1`, returning **C1 ranked #1** (`overallVerdict !== 'BLOCKED'` on zero-night Nov 15 synthetic inputs, or clean **`PASS`** with Las Palmas/Halifax staging nights as in the C1 preset; 9–10 mos spanning 2 calendar years) rather than pruning it |
| 10 | Toronto Harbour Deep-Draft Berth Warning | Destination node `toronto` evaluated for `49'1" × 7'1"` vessel in Sep | Emits berthing advisory: Marina Quay West limited 50' north-wall slips + north-wall shore-power flood caveat + late-season lake-level depth check (`+0.15–0.20'` freshwater sinkage) + **John Quay (`45–120'`)** / HTO Park West / RCYC / Port Credit backups |
| 11 | U.S. Snell & Eisenhower In-Transit Rules | Ledger for `montreal-to-kingston-seaway` | Lists CBSA TRC `1-888-226-7277`, strict firearms/weapons warning, AND U.S. Snell/Eisenhower Massena NY continuous-transit vs. CBP ROAM note |
| 12 | Reverse-Direction Strait of Gibraltar | `gibraltar-to-canaries` westbound (`~255°–270°T`) | Projected current negative (`-2.2 kts`), `TIDAL_GATE_REQUIRED` (westgoing coastal stream + easterly Levante), GTOA `<20 m` orca protocol |

### Tier 3: Cross-Feature Combinations
1. **Alternate Shoal-Draft Vessel Profile + Pathfinder + Feasibility:** Swap vessel to a `32 ft`, `4'6"` draft, `42'` mast cruiser (`mastUnsteppable: true`, `unsteppedAirDraftFt: 11.5`) → verify **ICW flips from `BLOCKED` to `CAUTION`** (shoal margin) and **Trent-Severn (`22'` fixed bridges) flips from `BLOCKED` (`DRAFT_BLOCKED`) to `CONDITIONAL_MAST_DOWN`** automatically (noting a `<= 18'` air-draft shoal cruiser/trawler flips Trent-Severn all the way to **`PASS`**), while *Sur La Mer* keeps both `BLOCKED`.
2. **Multi-Season Voyage C + Save Scenario + Reload URL + Export Multi-Leg GPX + Inland Weather:** Create & save a customized *Gibraltar → Antigua (Layover) → Toronto* scenario via `POST /api/voyages/scenarios`, fetch `GET /api/marine-weather?nodeId=toronto`, and export GPX 1.1 → verify persistence, wind-only weather degradation, and valid multi-leg GPX XML.
3. **Skipper vs. Crew RBAC on Multi-Voyage Scenarios:** Non-owner attempting `PATCH`/`DELETE /api/voyages/scenarios/[id]` or non-skipper passing `isOfficial: true` on `POST`/`PATCH` gets `403`; Skipper (`kevin`/`jeff`) can pin `isOfficial: true` or moderate.

### Tier 4: Real-World E2E Voyage Scenarios
1. **Regression — Flagship `sb-to-amalfi-2027`:** Zero regressions across all 9 flagship routes and all **44 existing Vitest suites** (`37` unit + `7` blackbox), with additive `/voyages` primary-route registration in `tests/blackbox/navigation-integrity.test.ts` and chainable `.eq()` mock support in existing live-Supabase API unit tests.
2. **Voyage A (`Santa Barbara → Lake America / Toronto`):** Searching `"Lake America"` from Santa Barbara surfaces **A2 Mast-Up Seaway (`7,082 NM`, `PASS`, single-season Oct→Jul with 60–75d spring staging block)** ahead of **A3 Erie/Oswego (`5,930 NM`, `CONDITIONAL_MAST_DOWN`)** and **A4 Great Loop (`6,919 NM`, NOT REC.)**, while excluding Chambly/ICW with explanations.
3. **Voyage B (`Florida → Toronto`):** Surfaces **B1 Offshore + Seaway (`2,620 NM`, `PASS`, 7 locks, St. Lawrence fuel & tidal advisories)** side-by-side with **B2 Offshore + Hudson/Erie–Oswego (`1,468 NM`, `CONDITIONAL_MAST_DOWN`, 30 locks, free)** and documents **B3 ICW/Chambly** as `BLOCKED`.
4. **Voyage C (`Gibraltar → Toronto`):** Surfaces **C1 Trade-Wind Southern Arc + Winter Layover (`6,600 NM` via SXM/Bermuda or `7,345 NM` via Nassau/Miami + B1, `PASS`, 9–10 months spanning two calendar years)** vs. **C2 Mid-Latitude Azores–Bermuda South-Arc (`5,190 NM`, `PASS`, narrow May–Jun window)** vs. **C3 Direct Northern Westbound (`3,976 NM`, `CAUTION`, upwind/fog/icebergs)** with reverse-direction Gibraltar tidal tactics.

---

## Data Freshness & Annual Maintenance Checklist

Maritime schedules, tolls, and legal basin names change annually. Review these 6 items each **March–April** prior to cruising season and bump `lastVerifiedYear` / `tariffVersion` in `src/data/network/`:

- [ ] **SLSMC Pleasure Craft Schedule & Tolls (`greatlakes-seaway.com/en/pleasure-craft/`):** Verify Canadian MLO lock opening/closing dates (2026 baseline: Pre-open May 8–10, **Closed May 11–14**, Official May 15–Sep 7, Late Sep 8–Oct 18 with Upbound Mon/Wed/Fri/Sun & Downbound Tue/Thu/Sat), per-lock fixed times (**St-Lambert** Up 09:00 / Down 18:00; **Upper Beauharnois** Up 16:00 / Down 11:00; **Iroquois** 3 daily 10:00/13:00/17:00 Up & 10:30/13:30/17:30 Down), **Welland 2026 Regular (May 1–Sep 27: Upbound Mon/Wed/Fri/Sun, Downbound Tue/Thu/Sat) + Late Season (Oct 3–25 weekends: Upbound Sat, Downbound Sun)**, and per-lock CAD/USD fees (`~$25 CAD` CA / `$30 USD` US).
- [ ] **NYS Canal Corporation (`canals.ny.gov`):** Confirm Eastern Erie & Oswego Canal opening/closing dates (2026 baseline: May 15–Oct 14), fee-free recreational policy, and high-water bridge clearance advisories (incl. Western Erie `15.0 ft` high-water notices).
- [ ] **Panama Canal Authority (`pancanal.com` — ACP Form 4352 & N01 Vessel Requirements):** Confirm `<65 ft` handline tariff (`$3,975` upfront / `$1,060` refundable buffer less `$25` processing fee = `$2,940` net as of May 26, 2026), Gatun Lake draft restrictions, and 5 kt / 8 kt speed rules; sync `src/data/playbooks.ts:112-116` and `src/data/network/corridors.ts`.
- [ ] **USACE Lock Closures & ICW Shoaling Notices:** Update `specificClosureIso` entries (e.g., Okeechobee USACE Notice `2026-015` Jan 4–Apr 30, 2027) and NOAA Local Notice to Mariners shoal depth advisories.
- [ ] **Border & Customs Protocols (CBSA & U.S. CBP):** Confirm CBSA TRC (`1-888-226-7277`) TRS/M site list, CBP ROAM app procedures, and current-season continuous-transit rules at U.S. Snell & Eisenhower Locks (Massena, NY).
- [ ] **EO 14422 / "Lake America" Litigation Watch:** Track Monroe County / City of Rochester federal litigation and NOAA Coast Pilot 6 updates; update `authorityNote` in `src/data/network/basins-and-aliases.ts` if federal nomenclature changes (zero migration required because canonical ID `lake-ontario` never changes).
