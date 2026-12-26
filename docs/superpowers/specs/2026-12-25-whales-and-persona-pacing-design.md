# Whales Atlas Overhaul & Persona-Driven Voyage Pacing Design

**Date:** 2026-12-25  
**Repository:** `kbrown10000/sur-la-mer` (S/V Sur La Mer — The Blue Dot Expedition)  
**Selected Approach:** Approach A — Educational `/whales` Overhaul + Persona Pacing Studio in `/voyages` (with Home `ExperienceMatcher` sync)

---

## 1. Intent & Why

Users exploring the Blue Dot site noticed that Eastern Pacific gray whales appeared missing from `/whales`—even though *S/V Sur La Mer* sails from Santa Barbara down the Baja coast past Magdalena Bay—and raised two deeper product needs:

1. **Educational clarity on `/whales`:** Explain *why* sightings happen when they do (migration direction vs. voyage timing), fix map framing/color bugs that currently hide gray whales, and show the real "go slow vs. go fast" pacing trade-off of lingering in Baja for peak gray whale calving vs. staying on the flagship timetable.
2. **Persona-driven Go Slow / Go Fast routing:** Sailing a 9,350 NM multi-season passage is a series of timing trade-offs between wildlife windows, music/techno festivals, yoga/wellness retreats, island cruising, and hard weather/hurricane gates. Crew and skippers should be able to pick one or more personas (e.g., *Whale Chaser*, *Techno & Festivals*, *Yoga & Wellness*, *Offshore Salt*, *Island Hopper* — including combinations like *Yoga + Techno*) and see how their priorities shift leg pacing, what experiences they **catch vs. miss**, and whether every leg remains **storm-safe** under the existing 4-gate weather engine.

**Audience:** Both the skipper (weighing real schedule/pacing trade-offs for *Sur La Mer*) and guest crew/friends (discovering which legs, festivals, retreats, and whale windows match their vibe).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Fix Gray Whale visibility on `/whales`:**
  - Frame the full Santa Barbara (`120°W`) → Amalfi (`15°E`) route on initial MapLibre load so California/Baja is never clipped off-screen.
  - Auto-fit/fly the map camera whenever a species filter chip (e.g., `Gray Whale (3)`) is clicked, in both Satellite (`WhaleMapLibreCanvas`) and Flat Chart (`WhaleFlatChartCanvas`) modes.
  - Color non-peak zones in `"All Cetaceans"` mode using their lead (highest-tier, first-listed) species color so Santa Barbara & Magdalena Bay render in Gray Whale brass (`#B08B4B`) rather than defaulting to Humpback teal (`#0E7490`).
  - Surface Magdalena Bay clearly in the `/whales` hero copy and educational pacing guide.
- **Add an educational Migration Direction & Pacing Trade-Off band on `/whales`:**
  - Plain-language explanation of southbound vs. northbound Eastern Pacific gray whale migration (you sail *with* the southbound vanguard in Late Oct–Nov, ahead of the Dec–Jan California peak and Jan–Mar Mag Bay calving peak).
  - Interactive or side-by-side comparison of **Flagship Pace (Late Oct–Nov Baja)** vs. **Linger in Mag Bay (Jan–Feb Calving)** showing the downstream ripple effect (faster Central America/Caribbean legs to still make the May Atlantic weather window), with a direct CTA link into `/voyages?persona=whale-chaser`.
- **Build a Persona & Pacing Studio inside `/voyages`:**
  - Multi-select persona chips supporting 5 personas:
    1. `whale-chaser` — **Whale Chaser** (Baja gray whales, Costa Rica humpbacks, Azores sperm/blue/fin whales)
    2. `techno-festival` — **Techno & Festivals** (Baja Ha-Ha/Cabo fiesta, Costa Rica *Envision* / *BPM* electronic festivals, Mallorca/Ibiza summer electronic & Nit de Sant Joan, Amalfi summer nights)
    3. `yoga-wellness` — **Yoga & Wellness** (Todos Santos/Baja surf-yoga, Costa Rica *Envision* / Nosara / Osa wellness, Exumas/San Blas slow digital detox, Mallorca/Menorca caleta retreats)
    4. `offshore-salt` — **Offshore Bluewater Salt** (long downwind trades, Azores High transatlantic, Gibraltar strait tactics)
    5. `island-hopper` — **Tropical Island Hopper** (San Blas, Grand Cayman, Exuma Cays, Balearic caletas)
  - Combining multiple personas (e.g., `yoga-wellness` + `techno-festival`) blends their pacing weights deterministically—for example, skipping an extended Mag Bay gray whale layover to land in Costa Rica in late February for **Envision Festival** (Uvita / Marino Ballena — yoga + electronic music).
  - Real timeline & storm verification via the existing [`computeVoyageTimeline`](file:///home/antigravity/kbrown10000/sur-la-mer/src/lib/layover-engine.ts) engine on `FLAGSHIP_VOYAGE_SCENARIO` (`sb-to-amalfi-2027`):
    - Per-leg **Go Slow / Go Fast** stay adjustments (`anchorNightsAtDest` delta vs. Flagship, plus optional departure-date shift when needed).
    - **Catches vs. Misses Trade-Off Ledger:** every seasonal highlight (whales, festivals, wellness, culture) evaluated against the computed `[arrivalDate, departureDate]` window at its port, labeled `CAUGHT (PEAK)`, `CAUGHT (SHOULDER)`, or `MISSED` (with days early/late and why).
    - **Storm & Hurricane Gate Verification:** surfaces the real 4-gate feasibility verdict (`PASS` / `CAUTION` / `BLOCKED`) from `computeVoyageTimeline` for every leg so pacing trade-offs visibly respect Eastern Pacific and Atlantic hurricane seasons.
  - Deep-linkable URL state: `/voyages?persona=yoga-wellness,techno-festival` loads the Flagship scenario with that persona mix active.
- **Sync Home [`ExperienceMatcher.tsx`](file:///home/antigravity/kbrown10000/sur-la-mer/src/components/home/ExperienceMatcher.tsx):**
  - Update the homepage matcher to support multi-select across the **6 crew vibes**—adding *Whale Chaser*, *Techno & Festivals* (evolving *Harbor Fiestas & Culture*), and *Yoga & Wellness* alongside the existing *Offshore Bluewater Salt*, *Tropical Island Hopping*, and *Remote Work & Digital Nomad* (preserving the Starlink Gen 3 pitch).
  - Keep the **Port Milestone cards** with their existing `Open Dossier` (`/ports/<slug>`) and `Reserve Spot` (`/join?port=<slug>`) conversion CTAs, and add a section-level CTA linking straight into `/voyages?persona=...` (plus `/whales` when *Whale Chaser* is selected).

### Non-Goals
- Do **not** alter `FLAGSHIP_VOYAGE_SCENARIO`'s baseline `defaultAnchorDays`, the core routing graph topology (`NAV_NODES`, `CORRIDOR_EDGES`), Supabase schema/migrations, crew authentication flows, or existing `/api/**` route handlers.
- Do **not** add a new top-level navigation route (keep navigation focused on existing `/whales`, `/voyages`, and `/`).
- Do **not** apply persona pacing to non-flagship alternate routes (e.g., Great Lakes / Toronto presets); when a non-flagship scenario is active in `/voyages`, show a clear note that Persona Pacing applies to the Flagship `Santa Barbara → Amalfi` passage with a one-click button to switch to Flagship.

### Anti-Goals (What Would Make This a Failure)
- Hardcoding fake "caught/missed" badges that disagree with the actual arrival/departure dates computed by `computeVoyageTimeline`.
- Allowing a persona preset to silently push *Sur La Mer* into a `BLOCKED` hurricane window without loudly flagging it or constraining the pacing to stay `PASS`/`CAUTION`.
- Violating *The Sunlit Hydrographic Chartroom* design rules (`design-system/MASTER.md`): no dark-mode-only sections, no raw Unicode emojis in UI controls/badges, no thick left-border callouts, no pill-wrapped kickers, and strict `tabular-nums` on all dates, nights, and coordinates.

---

## 3. Constraints

- **Design System:** Strictly follow `design-system/MASTER.md` and `DESIGN.md` (`sailcloth-100` `#F2F4E7`, `sailcloth-50` `#FAFBF4`, `pelagic-900` `#09384E`, `brass-600` `#8C6B2C`, `coral-500` `#D84F29` for primary CTAs/alerts only, `reef-500` `#1B7A5E` for safe windows, `lucide-react` icons only).
- **Logic Protection:** Existing `FLAGSHIP_VOYAGE_SCENARIO`, `computeVoyageTimeline`, `evaluateCorridorFeasibility`, `WHALE_ZONES` polygon integrity, and existing Vitest suites must remain passing without breaking API contracts.
- **Verification Gate:** `npm run test`, `npm run lint`, and `npm run build` must all pass cleanly.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **A (Selected)** | **Educational `/whales` Overhaul + Persona Pacing Studio in `/voyages` (+ Home sync)** | Larger scope across `/whales`, `/voyages`, and Home, but reuses the real `layover-engine.ts` + 4-gate storm engine so Go Slow / Go Fast trade-offs are genuinely computed and seaworthy. | **Picked** |
| **B** | `/whales` fix + static curated persona cards on Home only | Faster to build, but pacing trade-offs are hardcoded copy with no live storm-gate verification or real arrival-date math. | Rejected |
| **C** | `/whales` fix + brand-new standalone `/vibe` page | Dedicated shareable URL, but duplicates `/voyages` and `/passages` and bloats top-level navigation. | Rejected |

---

## 5. Detailed Design

### Part 1: `/whales` Map Fixes & Educational Upgrade

1. **Full-Track Initial Framing (`WhaleMapLibreCanvas.tsx`):**
   - Replace the hardcoded `center: [-55, 28], zoom: 2.2` initial camera (which clipped Santa Barbara at `-119.85°W` and Amalfi at `+13.8°E`) with `fitBounds([[-122.5, 6.0], [16.5, 43.0]], { padding: ... })` on map load and on Reset View.
2. **Auto-Zoom on Species Selection (`WhaleMapLibreCanvas.tsx` & `WhaleFlatChartCanvas.tsx`):**
   - When `selectedSpecies` changes to a specific species (and no specific `selectedZoneId` is pinned), compute the bounding box of `getZonesForSpecies(selectedSpecies)` and smoothly `fitBounds` (MapLibre) / center+zoom (Flat Chart) to those zones. Clicking **Gray Whale (3)** immediately frames California & Baja from Santa Barbara down to Cabo.
   - When `selectedSpecies` returns to `'all'` and no theater/zone is selected, return to the full-voyage bounds.
3. **Accurate Zone Coloring in "All Cetaceans" Mode (`src/lib/whales-geojson.ts` & `WhaleFlatChartCanvas.tsx`):**
   - In `buildWhaleZonesGeoJSON`, `buildWhaleZoneCentroidsGeoJSON`, and `WhaleFlatChartCanvas`: when `activeSpecies === 'all'`, pick the color of the **highest-ranked species** in `zone.speciesPresence` (`peak` > `strong` > `shoulder`, tie-broken by first listed) instead of falling back to Humpback teal `#0E7490`.
   - Result: `santa-barbara-channel` (Gray Whale `strong`, listed first) and `magdalena-bay-outer-baja` (Gray Whale `shoulder`, listed first) render in **Burnished Brass (`#B08B4B`)**, making gray whale territory immediately visible on first load.
4. **Educational "Migration Direction & Go-Slow Trade-Off" Section (`src/components/whales/WhaleMigrationPacingBand.tsx` mounted in `src/app/whales/page.tsx`):**
   - Placed between the Map/Dossier and the Calendar Matrix (or right below the Calendar Matrix—builder's call for best flow).
   - **Left Card — Migration Biology & Direction:** Explains that *Sur La Mer* sails **south with the Eastern Pacific gray whale vanguard** (Late Oct Santa Barbara → Early Nov Baja), ahead of the Dec–Jan California peak and Jan–Mar Mag Bay lagoon calving peak.
   - **Right Card — The Mag Bay "Go Slow vs. Go Fast" Trade-Off:** Compares two real pacing profiles side-by-side (matching real `computeVoyageTimeline` dates):
     - *Flagship Pace (Late Oct–Nov Baja):* Catch early gray whale scouts + Baja Ha-Ha + peak Costa Rica humpbacks (Dec–Jan) + relaxed Panama/Caribbean + spring Atlantic crossing.
     - *Mag Bay Whale-Chaser Pace (Linger into Jan–Feb):* Stay for peak gray whale mother-calf encounters in Mag Bay, then adjust Central America/Caribbean stays to still hit the prime May Azores Whale Triangle window before Atlantic hurricane season.
   - Includes a coral primary CTA: **Test This Pacing in Voyage Modeler →** linking to `/voyages?persona=whale-chaser`, plus a secondary link to compare a festival-first pace (`/voyages?persona=techno-festival,yoga-wellness`).
   - Update `/whales` hero intro paragraph (`src/app/whales/page.tsx`) to mention Eastern Pacific gray whales in Santa Barbara & Magdalena Bay alongside humpbacks, sperm whales, and pilot whales.

### Part 2: Seasonal Highlights Catalog & Persona Pacing Engine

1. **New Types (`src/types/persona-pacing.ts`):**
   - `VoyagePersonaId = 'whale-chaser' | 'techno-festival' | 'yoga-wellness' | 'offshore-salt' | 'island-hopper' | 'remote-nomad'` *(Call made: kept `remote-nomad` so the homepage Starlink Gen 3 persona stays unified with `/voyages` rather than being dropped.)*
   - `HighlightCategory = 'whales' | 'techno-festival' | 'yoga-wellness' | 'bluewater' | 'island-culture'`
   - `SeasonalHighlight`:
     - `id`, `title`, `portSlug` (matches `CANONICAL_PORTS` / `NAV_NODES` IDs), `regionLabel`, `category`, `personaTags: VoyagePersonaId[]`
     - `windowStartMmDd`, `windowEndMmDd`, `peakStartMmDd`, `peakEndMmDd` (wrap-safe `MM-DD` strings, matching `transit-constraints.ts` conventions)
     - `shortDescription`, `tradeOffNote`
   - `PersonaProfile`:
     - `id`, `name`, `tagline`, `iconKey`, `accentHex`
     - `departureShiftDays`: number (relative to Flagship Oct 28 start, bounded so Pacific hurricane season is never violated)
     - `legAnchorAdjustments`: `Record<string, number>` (delta nights per destination `portSlug` relative to `FLAGSHIP_VOYAGE_SCENARIO` defaults, e.g. `+35` at `cabo-san-lucas` for Mag Bay/Baja lingering, `-12` at `zihuatanejo`, etc.)
   - `HighlightEvaluation`:
     - `highlight`, `status: 'caught-peak' | 'caught-shoulder' | 'missed'`, `arrivalDateIso`, `departureDateIso`, `daysDeltaFromPeak: number`, `reason: string`
   - `PersonaPacingPlan`:
     - `selectedPersonas: VoyagePersonaId[]`
     - `scenario: VoyageScenario` (cloned from `FLAGSHIP_VOYAGE_SCENARIO` with blended `defaultStartDateIso` and `anchorNightsAtDest`)
     - `timeline: VoyageTimelineResult` (real output of `computeVoyageTimeline`)
     - `baselineTimeline: VoyageTimelineResult` (Flagship output for delta comparison)
     - `legPacingDeltas`: per-leg `{ edgeId, toNodeId, portName, baselineNights, adjustedNights, deltaNights, paceTag: 'go-slow' | 'go-fast' | 'steady', arrivalIso, departIso, feasibility }`
     - `highlights: HighlightEvaluation[]` (split into `caught` and `missed`, prioritized by selected personas)
     - `stormSummary`: `{ overallVerdict, blockedLegs, cautionLegs, hurricaneClearNote }`

2. **Curated Seasonal Highlights Catalog (`src/data/persona-highlights.ts`):**
   Grounded in real-world calendars and existing port lifestyle/whale data across the 12 flagship ports (14–18 highlights total), including:
   - **Santa Barbara:** Gray Whale Southbound Vanguard (Late Oct–Nov) & Channel Islands Humpback Feeding (Oct–Nov)
   - **Baja / Mag Bay / Cabo:** Baja Ha-Ha & Día de los Muertos Fiesta (Early Nov), **Magdalena Bay Gray Whale Calving Peak (Jan 15–Mar 15)**, Todos Santos Surf & Yoga Season (Nov–Mar)
   - **Zihuatanejo:** Humpback Bay Nursery & Christmas Posadas (Dec–Jan), Zihua Guitar Festival (Mar)
   - **Costa Rica (Osa / Uvita / Marino Ballena):** **Envision Festival — Yoga & Electronic/Techno (Feb 20–Mar 5)**, BPM Electronic Festival / Guanacaste (Jan 10–Jan 25), Marino Ballena Humpback Calving (Dec–Mar), Nosara & Osa Jungle Yoga Retreats (Dec–Apr)
   - **Panama & San Blas:** Guna Yala Dry-Season Reef & Digital Detox (Jan–Apr), Casco Viejo Rooftop Nightlife (Jan–Mar)
   - **Grand Cayman & Exuma Cays:** Exuma Flat-Water Island Hopping & Easter Regatta (Mar–Apr)
   - **Bermuda:** Spring Humpback Migration Banks (Apr–May)
   - **Azores (Horta / Pico):** **The Whale Triangle — Blue, Fin & Sperm Peak (May 10–Jun 15; shoulder Apr 15–Jun 30)**
   - **Gibraltar:** Resident Pilot Whales & Iberian Orca `<20m` Corridor (May 1–Jun 30)
   - **Mallorca & Menorca:** **Balearic Summer Electronic / Ibiza Crossing & Nit de Sant Joan (Jun 20–Jul 31; shoulder May 15–Aug 31)**, Serra de Tramuntana Yoga & Caleta Sailing (May 15–Jul 31)
   - **Amalfi & Capri:** Ravello Festival & Amalfi Cliffside Summer Finale (Jun 20–Aug 31)

3. **Deterministic Multi-Persona Blending (`src/lib/persona-pacing.ts`):**
   - **Baseline Flagship untouched (Call made):** `FLAGSHIP_VOYAGE_SCENARIO` (`defaultStartDateIso: '2027-10-28'`, 160 default anchor days) is never mutated, preserving all existing tests and timeline outputs. Note that unmodified Flagship arrives in Azores ~Apr 20 and Amalfi ~May 28 (with `anchorNightsAtDest: 0` at the terminal port).
   - **Terminal residency evaluation (Call made):** Because the final leg (`mallorca → amalfi-italy`) has `anchorNightsAtDest: 0` in `FLAGSHIP_VOYAGE_SCENARIO`, highlight evaluation treats the final destination as a 45-day summer residency (`[arrivalDate, arrivalDate + 45d]`) so summer Amalfi events are evaluated realistically rather than as a 0-day touch-and-go.
   - When 1 persona is selected, apply its `departureShiftDays` and `legAnchorAdjustments` directly to a clone of `FLAGSHIP_VOYAGE_SCENARIO` (clamping `anchorNightsAtDest` to `[2, 75]` for intermediate ports).
   - When 2+ personas are selected (e.g., `yoga-wellness` + `techno-festival`, or `whale-chaser` + `techno-festival`), average their `departureShiftDays` and per-leg `legAnchorAdjustments` (rounded to whole nights), then run `computeVoyageTimeline`.
   - **Auto-Storm Guardrail:** After computing the blended timeline, verify that no leg is `BLOCKED` by a `tropical-cyclone` gate; if a combination drifts into a hurricane block (e.g., lingering too long in Baja pushes the Atlantic crossing past June), automatically compress non-priority intermediate stays (flagged clearly in `legPacingDeltas` as `go-fast` to beat hurricane season) or surface the exact storm-gate warning if a conflict is irreconcilable.
   - **Overlap Evaluation:** For each `SeasonalHighlight`, check whether `[legArrivalDate, legDepartureDate]` at `highlight.portSlug` overlaps `[peakStartMmDd, peakEndMmDd]` (`caught-peak`), `[windowStartMmDd, windowEndMmDd]` (`caught-shoulder`), or neither (`missed`, with signed days early/late).

### Part 3: Persona Pacing Studio UI in `/voyages` & Home Sync

1. **New Component (`src/components/voyages/PersonaPacingStudio.tsx`) mounted in `VoyageModelerClient.tsx`:**
   - Positioned cleanly as an expandable/collapsible or tabbed instrument panel in the `/voyages` Command Deck (open automatically when `?persona=` is present in URL, or toggled via a **Persona & Pacing** control).
   - **Persona Multi-Select Bar:** 6 chips with `lucide-react` icons (`Waves`, `Disc3`, `Sun`, `Compass`, `Palmtree`, `Wifi`—zero emojis), allowing single or combined selection + a **Reset to Flagship** button.
   - **Go Slow / Go Fast Strip:** Horizontal/grid summary of legs where nights changed vs. Flagship (`GO SLOW +30d` in `reef-500`, `GO FAST -12d` in `brass-600`, `STEADY` in muted ink), plus a **"Apply This Pacing to Map & Timeline"** action that updates the active scenario's `startDate` and `corridorRefs` inside `VoyageModelerClient` so the map, `MultiSeasonTimeline`, and `CorridorLegInspector` all reflect the chosen persona schedule live!
   - **Catches vs. Misses Trade-Off Ledger:** Two clean vellum columns (`What You Catch` vs. `What You Trade Off / Miss`), filterable or sorted by the selected personas, showing exact arrival dates (`tabular-nums`) and why (e.g., *"Caught: Envision Festival (Yoga & Techno), Costa Rica — Arriving Feb 22"* vs. *"Missed: Mag Bay Gray Whale Peak — Passed Baja in Nov, 65 days before Jan–Mar calving peak"*).
   - **Storm & Hurricane Gate Badge:** Crisp summary ribbon (`ALL 11 LEGS CLEAR` in `reef-500`, or `CAUTION` / `BLOCKED` callout) pulled directly from `timeline.overallFeasibility`.
   - **Non-Flagship Guard:** If the user is viewing a Toronto/Great Lakes preset in `/voyages`, show a compact vellum notice with a button to switch to `Santa Barbara → Amalfi (Flagship)` to run Persona Pacing.
2. **URL Sync in `VoyageModelerClient.tsx`:**
   - Support `?persona=whale-chaser` or `?persona=yoga-wellness,techno-festival` on `/voyages` load: auto-selects Flagship scenario, activates those personas, applies the computed pacing to the timeline, and scrolls/focuses cleanly without breaking existing `?scenario=` or `?to=` query params.
3. **Homepage `ExperienceMatcher.tsx` Sync:**
   - Upgrade from 4 single-select categories to the shared **6 personas** (`whale-chaser`, `techno-festival`, `yoga-wellness`, `offshore-salt`, `island-hopper`, `remote-nomad`) with multi-select support, preserving the sunlit chartroom Port Milestone cards (`Open Dossier` + `Reserve Spot` `/join?port=<slug>` CTAs).
   - Add a section-level CTA linking straight to `/voyages?persona=<selected>` (plus a secondary link to `/whales` when `whale-chaser` is active).

---

## 6. What's Left to the Builder

- Exact vertical placement of `WhaleMigrationPacingBand` on `/whales` (above vs. below `WhaleCalendarMatrix`) and `PersonaPacingStudio` within `VoyageModelerClient.tsx` (as a dedicated Command Deck section vs. panel tab).
- Exact tuning of the per-persona `legAnchorAdjustments` numbers relative to unmodified `FLAGSHIP_VOYAGE_SCENARIO` so that:
  - `whale-chaser` alone catches Mag Bay Gray Whale Peak (Jan–Feb) AND Azores Whale Triangle Peak (May) while staying clear of Atlantic hurricane season.
  - `techno-festival` + `yoga-wellness` catches Costa Rica's Envision Festival (late Feb) AND Balearic summer electronic season (late Jun/Jul), while visibly trading off Mag Bay gray whale peak.
  - All 6 single personas and key pairs produce `PASS` or `CAUTION` (zero `BLOCKED` hurricane legs) as verified by Vitest unit tests.
- Unit tests covering `whales-geojson.ts` color selection, `persona-pacing.ts` blending/overlap/storm-gate invariants, and pre-PR accessibility checks (`web-design-guidelines`).
