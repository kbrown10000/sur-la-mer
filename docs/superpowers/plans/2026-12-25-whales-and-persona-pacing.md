# Whales Atlas Overhaul & Persona-Driven Voyage Pacing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix gray whale visibility and add an educational migration-pacing guide on `/whales`, build a multi-select Persona Pacing Studio wired to the real storm-gate timeline engine in `/voyages`, and sync Home's `ExperienceMatcher` to the same 6 personas.

**Architecture:** All whale GeoJSON color/bounds helpers live as pure functions in `src/lib/whales-geojson.ts`, and all persona blending, highlight overlap evaluation, and hurricane-gate verification live as pure functions in `src/lib/persona-pacing.ts` layered on top of the unmodified `FLAGSHIP_VOYAGE_SCENARIO` and `computeVoyageTimeline`. UI components on `/whales`, `/voyages`, and `/` consume those pure modules with URL deep-linking (`/voyages?persona=...`).

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 3, MapLibre GL JS, `lucide-react`, Vitest.

**Spec:** [docs/superpowers/specs/2026-12-25-whales-and-persona-pacing-design.md](file:///home/antigravity/kbrown10000/sur-la-mer/docs/superpowers/specs/2026-12-25-whales-and-persona-pacing-design.md)

## Global Constraints

- **Sunlit Hydrographic Chartroom (`design-system/MASTER.md`):** Keep all surfaces on `sailcloth-100` (`#F2F4E7`), `sailcloth-50` (`#FAFBF4`), and `seafoam-100` (`#E3F0F0`); reserve `pelagic-900` (`#09384E`) for ink/telemetry/active buttons and `coral-500` (`#D84F29`) strictly for primary CTAs and danger/blocked alerts.
- **No raw Unicode emojis** in UI controls, chips, tabs, or badges (`lucide-react` icons only); **no thick left-border callouts** (`border-l-4`) or pill-wrapped section kickers; apply `tabular-nums` to all coordinates, nights, dates, and counters.
- **Logic Protection:** Do NOT modify `FLAGSHIP_VOYAGE_SCENARIO`'s baseline `defaultAnchorDays`, `NAV_NODES`, `CORRIDOR_EDGES`, Supabase queries, crew auth, or `/api/**` routes.
- **Honest Timeline Coupling:** Caught/Missed highlight statuses and storm verdicts must be computed directly from `computeVoyageTimeline`, never hardcoded.
- **Verification Gate:** `npm run test`, `npm run lint`, and `npm run build` must all pass before completion.

## Review Focus

1. **Empty or invalid `?persona=` URL query params** (e.g., `?persona=bogus,whale-chaser` or `?persona=`): must sanitize silently to valid `VoyagePersonaId[]` without crashing or breaking `?scenario=`/`?to=` hydration.
2. **Year-wrapping seasonal highlight windows** (e.g., Dec 15 – Mar 15 spanning Dec→Jan): overlap math must handle Dec→Jan wrap-around cleanly across 2027→2028 without false misses.
3. **Terminal port (`amalfi-italy`) 0-night anchor stay:** highlight evaluation must apply the 45-day summer residency window (`[arrivalDate, arrivalDate + 45d]`) so summer Amalfi highlights evaluate realistically.
4. **Multi-persona storm-gate conflict (e.g., `whale-chaser` + `island-hopper`):** auto-storm guardrail must compress non-priority intermediate stays (or surface explicit storm-gate status) so no persona preset silently ships a `BLOCKED` hurricane leg.
5. **Single-zone or empty species bounds on `/whales`:** `computeSpeciesZonesBounds` must return `null` when no zones match and expand degenerate/small bounds safely so MapLibre `fitBounds` never throws.

---

## File Structure

- **Modify:** `src/lib/whales-geojson.ts` — Lead-species color resolver for `'all'` mode + `computeSpeciesZonesBounds` helper.
- **Modify:** `src/components/whales/WhaleMapLibreCanvas.tsx` — Full-track initial `fitBounds` (`[-122.5, 6.0]` to `[16.5, 43.0]`), auto-zoom on `selectedSpecies` change, reset-to-full-track.
- **Modify:** `src/components/whales/WhaleFlatChartCanvas.tsx` — Match lead-species coloring in `'all'` mode + auto-center/zoom when `selectedSpecies` changes.
- **Create:** `src/components/whales/WhaleMigrationPacingBand.tsx` — Educational migration direction & Mag Bay Go Slow vs. Go Fast comparison band with `/voyages?persona=...` CTAs.
- **Modify:** `src/app/whales/page.tsx` — Update hero intro copy to include Eastern Pacific gray whales & Magdalena Bay; mount `WhaleMigrationPacingBand`.
- **Create:** `src/types/persona-pacing.ts` — Shared types for `VoyagePersonaId`, `SeasonalHighlight`, `PersonaProfile`, `HighlightEvaluation`, `PersonaPacingPlan`.
- **Create:** `src/data/persona-highlights.ts` — 6 `PERSONA_PROFILES` and 16 curated `SEASONAL_HIGHLIGHTS` across the 12 flagship ports.
- **Create:** `src/lib/persona-pacing.ts` — `parsePersonaParam`, `evaluateHighlightOverlap`, `buildPersonaPacingPlan` (blending, auto-storm guardrail, `computeVoyageTimeline` execution, catch/miss evaluation).
- **Create:** `src/components/voyages/PersonaPacingStudio.tsx` — Multi-select Persona & Pacing Studio panel with Go Slow/Go Fast leg deltas, Catches vs. Misses ledger, Storm Gate badge, and Apply to Map & Timeline action.
- **Modify:** `src/components/voyages/VoyageModelerClient.tsx` — Hydrate `?persona=` URL param, sync persona query param, mount `PersonaPacingStudio`, wire Apply Pacing + Reset to Flagship handlers.
- **Modify:** `src/components/home/ExperienceMatcher.tsx` — Upgrade to the 6 shared personas with multi-select, keep Port Milestone cards (`Open Dossier` + `Reserve Spot`), add section-level CTA to `/voyages?persona=...` (and `/whales`).
- **Tests:** `tests/unit/whales-data.test.ts` (extend), `tests/unit/persona-highlights.test.ts` (create), `tests/unit/persona-pacing.test.ts` (create).

---

### Task 1: Whale GeoJSON Lead-Species Coloring & Species Bounds Helper

**Files:**
- Modify: `src/lib/whales-geojson.ts`
- Test: `tests/unit/whales-data.test.ts`

**Interfaces:**
- Consumes: `WHALE_SPECIES`, `WHALE_ZONES` (`src/data/whales.ts`), `WhaleSpeciesId`, `WhaleZone` (`src/types/whales.ts`).
- Produces:
  - `getLeadSpeciesColorForZone(zone: WhaleZone): string`
  - `computeSpeciesZonesBounds(activeSpecies: WhaleSpeciesId | 'all', zones?: WhaleZone[]): [[number, number], [number, number]] | null`
  - `FULL_VOYAGE_WHALE_BOUNDS: [[number, number], [number, number]]` (`[[-122.5, 6.0], [16.5, 43.0]]`)

- [ ] **Step 1: Write the failing unit tests in `tests/unit/whales-data.test.ts`**

Add a new `describe('Gray Whale Lead-Species Coloring & Bounds')` block testing:
```ts
it('uses lead species color (Burnished Brass #B08B4B) for Santa Barbara and Magdalena Bay in "all" mode', () => {
  const geo = buildWhaleZonesGeoJSON(WHALE_ZONES, 'all');
  const sb = geo.features.find((f) => f.properties?.id === 'santa-barbara-channel');
  const magBay = geo.features.find((f) => f.properties?.id === 'magdalena-bay-outer-baja');
  expect(sb?.properties?.activeSpeciesColor).toBe('#B08B4B');
  expect(magBay?.properties?.activeSpeciesColor).toBe('#B08B4B');
});

it('computes Pacific-only bounding box for gray whales and returns null for empty zones', () => {
  const bounds = computeSpeciesZonesBounds('gray', WHALE_ZONES);
  expect(bounds).not.toBeNull();
  expect(bounds![0][0]).toBeLessThanOrEqual(-120.4);
  expect(bounds![1][0]).toBeGreaterThanOrEqual(-109.35);
  expect(bounds![0][1]).toBeLessThanOrEqual(22.75);
  expect(bounds![1][1]).toBeGreaterThanOrEqual(34.42);
  expect(computeSpeciesZonesBounds('gray', [])).toBeNull();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/whales-data.test.ts`
Expected: FAIL (`computeSpeciesZonesBounds` not exported / `activeSpeciesColor` is `#0E7490` instead of `#B08B4B`).

- [ ] **Step 3: Implement `getLeadSpeciesColorForZone`, `FULL_VOYAGE_WHALE_BOUNDS`, and `computeSpeciesZonesBounds` in `src/lib/whales-geojson.ts`**

- Export `FULL_VOYAGE_WHALE_BOUNDS: [[number, number], [number, number]] = [[-122.5, 6.0], [16.5, 43.0]]`.
- Export `getLeadSpeciesColorForZone(zone: WhaleZone): string` selecting the highest `TIER_RANK` presence (`peak` > `strong` > `shoulder`, tie-broken by first entry in `zone.speciesPresence`) and returning its `WHALE_SPECIES` color (fallback `#0E7490`).
- Use `getLeadSpeciesColorForZone(zone)` in both `buildWhaleZonesGeoJSON` and `buildWhaleZoneCentroidsGeoJSON` when `activeSpecies === 'all'`.
- Export `computeSpeciesZonesBounds(activeSpecies: WhaleSpeciesId | 'all', zones: WhaleZone[] = WHALE_ZONES): [[number, number], [number, number]] | null` computing `[[minLon, minLat], [maxLon, maxLat]]` across all polygon vertices of `getZonesForSpecies(activeSpecies, zones)`, returning `null` if empty.

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/unit/whales-data.test.ts`
Expected: PASS (all existing + new assertions).

- [ ] **Step 5: Commit**

```bash
git add src/lib/whales-geojson.ts tests/unit/whales-data.test.ts
git commit -m "fix(whales): color non-peak zones by lead species and add species bounds helper"
```

---

### Task 2: `/whales` Full-Track Framing, Species Auto-Zoom & Educational Migration Pacing Band

**Files:**
- Modify: `src/components/whales/WhaleMapLibreCanvas.tsx`
- Modify: `src/components/whales/WhaleFlatChartCanvas.tsx`
- Create: `src/components/whales/WhaleMigrationPacingBand.tsx`
- Modify: `src/app/whales/page.tsx`

**Interfaces:**
- Consumes: `FULL_VOYAGE_WHALE_BOUNDS`, `computeSpeciesZonesBounds`, `getLeadSpeciesColorForZone` from `src/lib/whales-geojson.ts`.
- Produces: `WhaleMigrationPacingBand` default React component with links to `/voyages?persona=whale-chaser` and `/voyages?persona=techno-festival,yoga-wellness`.

- [ ] **Step 1: Update `WhaleMapLibreCanvas.tsx` initial framing, species auto-zoom, and reset**

- On `map.on('load')`, fit to `FULL_VOYAGE_WHALE_BOUNDS` (or `computeSpeciesZonesBounds(selectedSpecies)` if URL loaded with `?species=`) with responsive padding (`{ top: 48, bottom: 48, left: 36, right: 36 }` on desktop, `24` on compact) and `duration: 0`.
- Update the camera `useEffect` dependencies to `[selectedSpecies, selectedTheaterId, selectedZoneId]`:
  1. If `selectedZoneId` -> fit zone polygon bounds (existing behavior).
  2. Else if `selectedTheaterId` -> fit theater bounds (existing behavior).
  3. Else if `selectedSpecies !== 'all'` -> call `computeSpeciesZonesBounds(selectedSpecies)` and `map.fitBounds(bounds, { padding: 70, pitch: 40, maxZoom: 6.5, duration: 1500, essential: true })`.
  4. Else -> `map.fitBounds(FULL_VOYAGE_WHALE_BOUNDS, { padding: 40, pitch: 0, bearing: 0, duration: 1500, essential: true })`.
- Update `handleReset` to fit `FULL_VOYAGE_WHALE_BOUNDS`.

- [ ] **Step 2: Update `WhaleFlatChartCanvas.tsx` coloring and species auto-zoom**

- Replace the `peak`-only color lookup in `'all'` mode with `getLeadSpeciesColorForZone(zone)`.
- In the center/zoom `useEffect`, add `selectedSpecies` to dependencies: when `!selectedZoneId && !selectedTheaterId && selectedSpecies !== 'all'`, compute `computeSpeciesZonesBounds(selectedSpecies)` and center/zoom onto the midpoint of that bounding box.

- [ ] **Step 3: Create `src/components/whales/WhaleMigrationPacingBand.tsx` and mount in `src/app/whales/page.tsx`**

- Build a sunlit chartroom two-card educational band (`bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl`, bare uppercase `brass-600` kicker, `lucide-react` icons only, `tabular-nums` dates):
  - **Left card — Eastern Pacific Gray Whale Direction & Timing:** Explains that *S/V Sur La Mer* sails **south with the vanguard** (Late Oct Santa Barbara → Early Nov Baja), ahead of the Dec–Jan California southbound peak and Jan–Mar Magdalena Bay calving peak.
  - **Right card — The Mag Bay "Go Slow vs. Go Fast" Trade-Off:** Compares **Flagship Pace (Late Oct–Nov Baja)** vs. **Whale-Chaser Pace (Linger in Mag Bay Jan–Feb)** showing downstream Central America/Caribbean compression to still clear Atlantic hurricane season.
  - Primary coral CTA (`#D84F29`): `Test Whale-Chaser Pace in /voyages` → `/voyages?persona=whale-chaser`; secondary vellum link: `Compare Festival & Yoga Pace` → `/voyages?persona=techno-festival,yoga-wellness`.
- In `src/app/whales/page.tsx`, update the hero intro paragraph to mention Eastern Pacific gray whales in Santa Barbara & Magdalena Bay, and render `<WhaleMigrationPacingBand />` between `<WhaleAtlasClient />` and the Responsible Whale Seamanship section.

- [ ] **Step 4: Run whale tests and build check**

Run: `npx vitest run tests/unit/whales-data.test.ts tests/unit/whales-challenger.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/whales/WhaleMapLibreCanvas.tsx src/components/whales/WhaleFlatChartCanvas.tsx src/components/whales/WhaleMigrationPacingBand.tsx src/app/whales/page.tsx
git commit -m "feat(whales): frame full track, auto-zoom on species filter, and add migration pacing guide"
```

---

### Task 3: Persona Pacing Types & Curated Seasonal Highlights Catalog

**Files:**
- Create: `src/types/persona-pacing.ts`
- Create: `src/data/persona-highlights.ts`
- Test: `tests/unit/persona-highlights.test.ts`

**Interfaces:**
- Consumes: `CanonicalPortSlug` (`src/types/ports.ts`), `FeasibilityResult`, `VoyageScenario`, `VoyageTimelineResult` (`src/types/routing.ts`).
- Produces:
  - `VOYAGE_PERSONA_IDS` (`['whale-chaser', 'techno-festival', 'yoga-wellness', 'offshore-salt', 'island-hopper', 'remote-nomad'] as const`), `VoyagePersonaId`, `HighlightCategory`, `SeasonalHighlight`, `PersonaProfile`, `HighlightStatus`, `HighlightEvaluation`, `LegPacingDelta`, `PersonaPacingPlan` (`src/types/persona-pacing.ts`).
  - `PERSONA_PROFILES: PersonaProfile[]`, `PERSONA_PROFILE_MAP: ReadonlyMap<VoyagePersonaId, PersonaProfile>`, `SEASONAL_HIGHLIGHTS: SeasonalHighlight[]` (`src/data/persona-highlights.ts`).

- [ ] **Step 1: Write the failing catalog integrity tests in `tests/unit/persona-highlights.test.ts`**

Assert:
- `PERSONA_PROFILES` exports all 6 `VOYAGE_PERSONA_IDS` with non-empty `name`, `tagline`, `badge`, valid hex `accentHex`, and valid `legAnchorAdjustments` keys (all must exist in `CANONICAL_PORT_SLUGS`).
- `SEASONAL_HIGHLIGHTS` has `>= 14` highlights, unique IDs, valid `portSlug` in `CANONICAL_PORT_SLUGS`, valid `MM-DD` date strings (`windowStartMmDd`, `windowEndMmDd`, `peakStartMmDd`, `peakEndMmDd`), non-empty `personaTags`, and includes key anchors (`mag-bay-gray-whale-peak`, `costa-rica-envision-festival`, `azores-whale-triangle-peak`, `mallorca-balearic-electronic`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/persona-highlights.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Create `src/types/persona-pacing.ts` and `src/data/persona-highlights.ts`**

- Define all interfaces cleanly in `src/types/persona-pacing.ts`.
- Populate the 6 `PERSONA_PROFILES` and 16 `SEASONAL_HIGHLIGHTS` in `src/data/persona-highlights.ts` grounded in the spec's real-world windows across all 12 canonical ports.

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run tests/unit/persona-highlights.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types/persona-pacing.ts src/data/persona-highlights.ts tests/unit/persona-highlights.test.ts
git commit -m "feat(voyages): add persona pacing types and seasonal highlights catalog"
```

---

### Task 4: Deterministic Persona Pacing & Storm-Gate Engine

**Files:**
- Create: `src/lib/persona-pacing.ts`
- Test: `tests/unit/persona-pacing.test.ts`

**Interfaces:**
- Consumes: `FLAGSHIP_VOYAGE_SCENARIO` (`src/data/network/flagship-adapter.ts`), `CORRIDOR_EDGE_MAP` (`src/data/network/corridors.ts`), `NAV_NODE_MAP` (`src/data/network/nodes.ts`), `SUR_LA_MER_ENVELOPE` (`src/lib/vessel-envelope.ts`), `computeVoyageTimeline`, `addUtcDays`, `parseUtcIsoDate` (`src/lib/layover-engine.ts`), `PERSONA_PROFILE_MAP`, `SEASONAL_HIGHLIGHTS` (`src/data/persona-highlights.ts`).
- Produces:
  - `parsePersonaParam(raw: string | null | undefined): VoyagePersonaId[]`
  - `evaluateHighlightOverlap(highlight: SeasonalHighlight, arrivalIso: string, departureIso: string): HighlightEvaluation`
  - `buildPersonaPacingPlan(selectedPersonas: VoyagePersonaId[], vessel?: VesselEnvelope): PersonaPacingPlan`

- [ ] **Step 1: Write the failing engine tests in `tests/unit/persona-pacing.test.ts`**

Cover all spec behaviors + Review Focus items:
```ts
it('sanitizes empty, duplicate, and invalid ?persona= query strings', () => {
  expect(parsePersonaParam('')).toEqual([]);
  expect(parsePersonaParam(null)).toEqual([]);
  expect(parsePersonaParam('bogus,whale-chaser,whale-chaser,yoga-wellness')).toEqual([
    'whale-chaser',
    'yoga-wellness',
  ]);
});

it('handles year-wrapping Dec->Mar windows without false misses', () => {
  const magBay = SEASONAL_HIGHLIGHTS.find((h) => h.id === 'mag-bay-gray-whale-peak')!;
  const hit = evaluateHighlightOverlap(magBay, '2028-01-10', '2028-01-25');
  expect(hit.status).toBe('caught-peak');
  const earlyMiss = evaluateHighlightOverlap(magBay, '2027-11-04', '2027-11-12');
  expect(earlyMiss.status).toBe('missed');
  expect(earlyMiss.daysDeltaFromPeak).toBeLessThan(0);
});

it('whale-chaser catches Mag Bay gray whale peak AND Azores Whale Triangle peak with zero BLOCKED hurricane legs', () => {
  const plan = buildPersonaPacingPlan(['whale-chaser']);
  const magBay = plan.highlights.find((h) => h.highlight.id === 'mag-bay-gray-whale-peak');
  const azores = plan.highlights.find((h) => h.highlight.id === 'azores-whale-triangle-peak');
  expect(magBay?.status).toBe('caught-peak');
  expect(azores?.status).toBe('caught-peak');
  expect(plan.stormSummary.blockedLegs).toHaveLength(0);
});

it('techno-festival + yoga-wellness catches Costa Rica Envision Festival and visibly misses Mag Bay gray whale peak', () => {
  const plan = buildPersonaPacingPlan(['techno-festival', 'yoga-wellness']);
  const envision = plan.highlights.find((h) => h.highlight.id === 'costa-rica-envision-festival');
  const magBay = plan.highlights.find((h) => h.highlight.id === 'mag-bay-gray-whale-peak');
  expect(envision?.status).toBe('caught-peak');
  expect(magBay?.status).toBe('missed');
  expect(plan.stormSummary.blockedLegs).toHaveLength(0);
});

it('produces zero BLOCKED legs across all 6 single personas and key pairs, and never mutates FLAGSHIP_VOYAGE_SCENARIO', () => {
  const before = JSON.stringify(FLAGSHIP_VOYAGE_SCENARIO);
  for (const id of VOYAGE_PERSONA_IDS) {
    const plan = buildPersonaPacingPlan([id]);
    expect(plan.stormSummary.blockedLegs).toHaveLength(0);
  }
  const combo = buildPersonaPacingPlan(['whale-chaser', 'island-hopper']);
  expect(combo.stormSummary.blockedLegs).toHaveLength(0);
  expect(JSON.stringify(FLAGSHIP_VOYAGE_SCENARIO)).toBe(before);
});

it('evaluates terminal amalfi-italy highlights using a 45-day summer residency window', () => {
  const plan = buildPersonaPacingPlan(['techno-festival']);
  const amalfi = plan.highlights.find((h) => h.highlight.portSlug === 'amalfi-italy');
  expect(amalfi).toBeDefined();
  expect(amalfi?.status).not.toBe('missed');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/persona-pacing.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/lib/persona-pacing.ts` (and calibrate `PERSONA_PROFILES` anchor deltas in `src/data/persona-highlights.ts` if needed)**

- `parsePersonaParam`: split by `,`, trim, lowercase, filter by `VOYAGE_PERSONA_IDS`, deduplicate preserving order.
- `evaluateHighlightOverlap`: evaluate day-by-day (or interval overlap across the year(s) spanned by `[arrivalDate, departureDate]`) against wrap-safe `MM-DD` windows (`peakStartMmDd`..`peakEndMmDd`, then `windowStartMmDd`..`windowEndMmDd`), returning exact signed `daysDeltaFromPeak` and human-readable `reason`.
- `buildPersonaPacingPlan`:
  - Clone `FLAGSHIP_VOYAGE_SCENARIO`; blend `departureShiftDays` and per-destination `legAnchorAdjustments` (clamped `[2, 75]` on intermediate ports, `0` on `amalfi-italy`).
  - Run `computeVoyageTimeline` on both baseline and blended scenario.
  - Auto-storm guardrail: if any leg has `feasibility.verdict === 'BLOCKED'` due to `tropical-cyclone`, iteratively trim non-priority intermediate stays (respecting minimum 2 nights) until zero legs are blocked (up to 8 passes).
  - Evaluate all `SEASONAL_HIGHLIGHTS` (using `[arrivalDate, arrivalDate + 45d]` for `amalfi-italy`, and `[startDate, startDate + 4d]` for `santa-barbara` departure).
  - Build `legPacingDeltas` (`go-slow` when `deltaNights >= 3`, `go-fast` when `deltaNights <= -3`, else `steady`) and `stormSummary`.

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/unit/persona-pacing.test.ts tests/unit/persona-highlights.test.ts tests/unit/layover-engine.test.ts`
Expected: PASS (all persona pacing + existing layover-engine tests green).

- [ ] **Step 5: Commit**

```bash
git add src/lib/persona-pacing.ts src/data/persona-highlights.ts tests/unit/persona-pacing.test.ts
git commit -m "feat(voyages): implement deterministic persona pacing and storm-gate engine"
```

---

### Task 5: Persona Pacing Studio UI & `/voyages` Integration

**Files:**
- Create: `src/components/voyages/PersonaPacingStudio.tsx`
- Modify: `src/components/voyages/VoyageModelerClient.tsx`

**Interfaces:**
- Consumes: `PERSONA_PROFILES`, `buildPersonaPacingPlan`, `parsePersonaParam`, `VoyagePersonaId`, `PersonaPacingPlan`.
- Produces:
  - `PersonaPacingStudio` component accepting `{ selectedPersonas, isFlagshipActive, isApplied, onTogglePersona, onResetPersonas, onApplyPlan, onSwitchToFlagship }`.
  - `/voyages?persona=...` URL hydration & bidirectional sync inside `VoyageModelerClient.tsx`.

- [ ] **Step 1: Create `src/components/voyages/PersonaPacingStudio.tsx`**

Follow `design-system/MASTER.md` strictly:
- Sunlit vellum card (`bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl`), bare uppercase `brass-600` kicker (`PERSONA PACING STUDIO · GO SLOW / GO FAST`), `lucide-react` icons (`Waves`, `Disc3`, `Sun`, `Compass`, `Palmtree`, `Wifi`, `ShieldCheck`, `AlertTriangle`, `ArrowRight`, `RotateCcw`).
- Non-flagship guard banner when `!isFlagshipActive` with one-click `Switch to Flagship Route` button.
- Multi-select 6-persona chip grid (`aria-pressed`), active count, and `Reset to Flagship` button.
- Storm & Hurricane Gate summary badge (`ALL 11 LEGS CLEAR` in `#1B7A5E`, or `CAUTION` / `BLOCKED` status).
- **Go Slow / Go Fast Strip:** compact responsive leg chips showing port name, adjusted nights (`tabular-nums`), delta (`+30d GO SLOW` / `-10d GO FAST`), and arrival month/day.
- **Catches vs. Misses Trade-Off Ledger:** two columns (`What You Catch` vs. `What You Trade Off / Miss`), prioritized by selected personas, displaying real arrival dates (`tabular-nums`), status badge (`PEAK` / `SHOULDER` / `MISSED`), and trade-off reason.
- Primary coral CTA button (`#D84F29`): `Apply This Pacing to Map & Timeline` (or `Applied to Live Timeline` state when active).

- [ ] **Step 2: Wire `PersonaPacingStudio` and `?persona=` URL sync into `src/components/voyages/VoyageModelerClient.tsx`**

- Parse `searchParams.get('persona')` via `parsePersonaParam`.
- If `?persona=` is present on initial load (and no explicit non-flagship `?scenario=` overrides it), initialize `selectedPersonas`, compute `buildPersonaPacingPlan(initialPersonas)`, and apply its `scenario` + `defaultStartDateIso` to the active Flagship state so the map and `MultiSeasonTimeline` open directly on that persona pace.
- Keep `params.set('persona', selectedPersonas.join(','))` in the bidirectional URL sync `useEffect` (deleting `persona` when empty).
- Provide `onApplyPlan(plan)` that updates `customLoadedScenario` / `selectedCandidateId` / `startDateIso` to `plan.scenario` cleanly, and `onResetPersonas()` that clears `selectedPersonas` and restores `FLAGSHIP_VOYAGE_SCENARIO`.
- Mount `<PersonaPacingStudio ... />` cleanly in the `/voyages` Command Deck (right above `MultiSeasonTimeline` or in its own collapsible panel opened automatically when `selectedPersonas.length > 0`).

- [ ] **Step 3: Run typecheck / unit tests**

Run: `npx vitest run tests/unit/voyage-presets.test.ts tests/unit/persona-pacing.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/components/voyages/PersonaPacingStudio.tsx src/components/voyages/VoyageModelerClient.tsx
git commit -m "feat(voyages): add Persona Pacing Studio and ?persona= URL integration"
```

---

### Task 6: Sync Home `ExperienceMatcher.tsx` & Full Verification Gate

**Files:**
- Modify: `src/components/home/ExperienceMatcher.tsx`

**Interfaces:**
- Consumes: `VoyagePersonaId` (`src/types/persona-pacing.ts`).
- Produces: Multi-select 6-persona `ExperienceMatcher` preserving Port Milestone cards (`Open Dossier` + `Reserve Spot` `/join?port=<slug>`) and adding section-level CTAs to `/voyages?persona=...` (and `/whales` when `whale-chaser` is selected).

- [ ] **Step 1: Upgrade `src/components/home/ExperienceMatcher.tsx`**

- Expand `CATEGORIES` to the 6 shared personas (`whale-chaser`, `techno-festival`, `yoga-wellness`, `offshore-salt`, `island-hopper`, `remote-nomad`) using `lucide-react` icons (`Waves`, `Disc3`, `Sun`, `Compass`, `Palmtree`, `Wifi`).
- Support multi-select (`selectedIds: VoyagePersonaId[]`, defaulting to `['whale-chaser']` or `['offshore-salt']`, never empty—clicking the last active chip keeps it selected).
- Deduplicate and rank the top 3 matching Port Milestone cards across the selected persona(s), preserving the existing `Open Dossier` (`/ports/<slug>`) and `Reserve Spot` (`/join?port=<slug>`) links on every card.
- Add a clean bottom action bar linking to `/voyages?persona=${selectedIds.join(',')}` (`Simulate Go Slow / Go Fast Pace in Voyage Modeler →`) plus a secondary link to `/whales` when `whale-chaser` is selected.

- [ ] **Step 2: Run full verification suite (`test`, `lint`, `build`)**

Run:
```bash
npm run test
npm run lint
npm run build
```
Expected: All unit/blackbox tests PASS, 0 ESLint errors, production Next.js build succeeds cleanly.

- [ ] **Step 3: Commit**

```bash
git add src/components/home/ExperienceMatcher.tsx
git commit -m "feat(home): sync ExperienceMatcher to 6 multi-select voyage personas"
```
