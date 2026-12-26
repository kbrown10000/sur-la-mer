# Smaller Anchorages: Scale-Appropriate Dossiers, Live Vessel-Fit & Verified Media — Design Specification

**Date:** 2026-12-26 (Iteration 2 — Remediated & Empirically Verified)  
**Project:** *S/V Sur La Mer* — Move the Blue Dot (`sur-la-mer`)  
**Status:** Proposed — Ready for User Approval (Promote to `docs/superpowers/specs/2026-12-26-smaller-anchorages-appropriate-dossier-design.md`)  
**Authoritative Request:** `.agents/teamwork/ORIGINAL_REQUEST.md` — *"can we do more research and get pictures and info about the smaller anchorages align all the routs? what ca you find out? /plan then, come back with a plan to make this appropriate for the anchorage."*  
**Research & Photo Manifest Basis:** `RESEARCH_FINDINGS.md` & `PHOTO_MANIFEST.json` (`schemaVersion: 1.1.0`, 288 physical smaller anchorages + 5 offshore waypoints = 293 entries; 255 live-verified Wikimedia Commons photos + 33 `3D_COVE_FALLBACK`s + 5 `CHART_ONLY_WAYPOINT`s)  
**Verified Repo Baseline:** `npx tsc --noEmit` exit `0`; `npm run test` **78/78 files, 808/808 tests PASS** (requires `npm ci` on clean checkout).

---

## 1. Intent & Why

Across *S/V Sur La Mer*'s **9 curated voyage presets**, **6 reference variants**, **50 `NavNode`s**, and **70 `CorridorEdge`s**, the 12 flagship milestone ports (45 embedded anchorages) and 110 Featured leg stops (`src/data/leg-1-anchorages.ts`..`leg-11-anchorages.ts`) already feature complete photography and cruiser guides. However, the **smaller anchorages along all routes** suffer from three structural failures:

1. **Content & Media Desert:**
   - **150 of 151** physical Flagship Light stops (`src/data/leg-light-anchorages.ts`) have zero photos and zero cruiser prose (`experienceStory`, `dinghyAndLanding`, `skipperTip`, shore-services reality).
   - **76 of 76** non-flagship Network Port staging anchorages (`src/data/network/port-dossiers.ts`) have zero photos, VHF, dinghy landing, or vessel-fit metadata.
   - **59 of 70** non-flagship corridors have no structured intermediate anchorage catalog; `getCorridorAnchorageCatalog()` (`src/lib/voyage-customizer.ts:1185-1302`) strips photo/prose fields and linearly interpolates **66** plain-text `intermediateFuelStops` strings (`"<Name> (Fuel & Staging)"`) onto corridor polylines.
2. **Inappropriate UI Templates (Both Extremes):**
   - On `/passages`, `AnchorageInspectorDrawer.tsx:340` hard-gates rich UI on `stop.tier === 'featured' || stop.isFamilyDestination`, crushing all 155 non-family Light stops into a bare 3-line box that hides even existing `holding` and `vhfChannel` fields (and drops `dinghyAndLanding` on Featured stops too), while `LegRouteMap.tsx:291-294` and `AnchorageRouteBuilder.tsx:323-328` block 3D Satellite Cove View for every Light and Crew Custom stop.
   - Conversely, on `/voyages/ports/[id]/page.tsx:293-395` and `RoutePortDossiersPanel.tsx:180-236`, remote anchorage-only hubs (Nuku Hiva, Bequia, Qaqortoq, Nuuk, Cabot Strait, Bar Harbor) are forced into a **marina-first / airport-first** template ("Vetted Marinas & Yards" above "Curated Anchorages"), while `VoyageDossierPrintClient.tsx:1286-1341` omits `pd.anchorages` completely.
3. **Zero Per-Anchorage *S/V Sur La Mer* Vessel-Fit Computation:**
   - *S/V Sur La Mer* is a **49'1" LOA, 14'8" beam, 7'1" (7.08 ft SW / 7.58 ft coastal floor / 7.83 ft FW floor) deep fin keel** sloop with **67.0 ft operational air draft**, **80 m (262.47 ft) of 10 mm chain** (`47.49 ft` max MHW depth at 5:1 scope, `32.50 ft` at 7:1 storm scope), **aft-davit inflatable dinghy**, and a **saltwater-only RO watermaker**.
   - Single-number `depthFt` fields currently conceal **hard NO-GO inner basins/overhead wires** (Ventotene Porto Romano, Stiniva gap, Ieranto Zone B, Mobile Weeks Bay, Key West Garrison Bight, Little Cayman South Hole Sound), **sub-draft low-water bars** (Boot Key 6.0 ft, Little Harbour 5.5 ft, Guadiana 6.6 ft, Bahía del Sol shifting breaking bar), **10–19 ft spring-tide scope multipliers**, **Posidonia / MPA no-anchor statutes**, and **freshwater RO lockouts**.

This design introduces a **Scale-Appropriate Anchorage Profile system**, a **pure deterministic Vessel-Fit engine**, **62 new curated non-flagship corridor anchorages**, and a **byte-budgeted local media + universal 3D Satellite Cove View pipeline** so every stop—from a wild uninhabited Baja bight to a Greenland glacial fjord or Mediterranean eco-buoy cala—renders the exact pilotage, photography, and vessel-fit guidance appropriate for that anchorage.

---

## 2. Goals, Non-Goals & Hard Invariants

### Goals
- Make every smaller anchorage across all routes visually authentic and operationally seaworthy for *S/V Sur La Mer*.
- Match UI sections to the stop's real maritime character via **6 canonical `AnchorageProfile` tiers** (`wild-cove`, `village-anchorage`, `mooring-field`, `small-harbor`, `marina-hub`, `offshore-waypoint`).
- Compute live, deterministic ***S/V Sur La Mer* Vessel-Fit verdicts** from structured hydrographic/regulatory fields + `SUR_LA_MER_ENVELOPE` + `JEANNEAU_49_SPECS.chainLengthMeters` (never hardcoded strings).
- Bundle all **255 live-verified open-licensed Wikimedia Commons photos** as optimized local static JPEGs (`<= 1200px`, `<= 110 KB` soft target, `<= 160 KB` hard Vitest cap, `<= 28 MB` total directory cap) under `public/images/anchorages/`, unlock universal **3D Satellite Cove View** (with strict single-WebGL-context discipline on `/passages`) for the **33 `3D_COVE_FALLBACK` stops** and all physical stops, and isolate the **5 `offshore-waypoint` stops** as chart-only schematic cards.
- Fix all 19 verified codebase data bugs, duplicate drifts, and UI omissions (`AnchorageCard.tsx:152`, `AnchorageInspectorDrawer.tsx:170,222-229,340`, `LegAnchoragesShowcase.tsx:263`, `CoastalStopCoveMap.tsx:126`, `VoyageDossierPrintClient.tsx:1286`, etc.).

### Non-Goals
- Do **not** convert wild coves or small village anchorages into full `/ports/[slug]` milestone pages with passport stamps, hotel grids, or festival calendars.
- Do **not** alter Supabase database schemas, `/api/**` route handlers, crew authentication, GPX 1.1 generation math, or corridor routing/weather physics (`AGENTS.md` Logic Protection).
- Do **not** hotlink external Wikimedia URLs at runtime or add `images.remotePatterns` to `next.config.ts`.
- Do **not** modify the 110 Featured stops' exact counts (`10/leg`) or the 10 real yacht photos in `public/images/vessel/`.

### Hard Invariants (Must Stay 100% Green)
1. **Existing Unit & Blackbox Suites (Explicit Invariant Guardrails):**
   - **`tests/unit/route-builder.test.ts:50-52` (`seed.depthFt >= 8`):** Every stop in `LEG_LIGHT_ANCHORAGES` MUST keep `depthFt >= 8` (representing inner basin or outer anchorage depth). Any entrance bar or shoal shallower than `8 ft` (e.g., `boot-key-harbor-marathon` 6.0 ft MLW, `little-harbour-abacos` 5.5 ft MLW, `guadiana-vila-real-ayamonete` 6.6 ft LLW, `sancti-petri-chiclana` 7.2 ft LLW, `green-turtle-cay-abacos` 7.0 ft MLW) MUST be stored strictly in `controllingDepthMlwFt` — NEVER lower `seed.depthFt` below `8`!
   - **`tests/unit/route-builder.test.ts:451-466` (`>= 0.5 NM` separation on Legs 3–5):** All Light stops on Legs 3–5 must remain `>= 0.5 NM` from every Featured stop on the same leg (verified live: reconciled `bahia-del-sol-el-salvador` at `(13.277, -88.895)` is **`3.761 NM`** from Featured `el-salvador-estuary`; reconciled `east-lemmon-cays-san-blas` at `(9.563, -78.860)` is **`1.939 NM`** from Featured `chichime-san-blas`).
   - **`tests/unit/voyages-deep-dossiers.test.ts:90, 99, 112`:** All 38 non-flagship hubs retain `marinas.length >= 2`, `anchorages.length >= 2`, and 3-letter `airport.iataCode`.
   - **`tests/unit/voyage-customizer.test.ts:265-267` & `tests/unit/voyage-dossier.test.ts:187`:** `montreal-to-kingston-seaway` MUST retain `>= 1` `source === 'fuel-stop' && isFuelStop` entry (its non-curated Seaway fuel stops `Salaberry-de-Valleyfield`, `Cornwall`, `Prescott` stay intact), and `miami-to-charleston` MUST preserve exact ID `'fuel-miami-to-charleston-fort-lauderdale-port-everglades'`.
   - **`tests/unit/leg-1..11-anchorages.test.ts`, `tests/unit/voyage-dossier.test.ts:41-42` (`0 <main>`, `0 NaN`, `0 Unicode emojis`), and `tests/blackbox/{visual-editorial-polish,challenger-visual-craft}.test.ts`** must all remain 100% green.
2. **Sunlit Hydrographic Chartroom (`DESIGN.md`, `design-system/MASTER.md`, `AGENTS.md`):** Daylight `sailcloth-100` (`#F2F4E7`) & `sailcloth-50` (`#FAFBF4`) ground; selective `pelagic-900` (`#09384E`) instrument bands; `coral-500` (`#D84F29` / `#BD3F1D` text) strictly for primary CTAs, live beacons, and `NO_GO` / urgent safety alerts; bare uppercase `brass-600` (`#8C6B2C`) kickers (no pills); `1px` `sailcloth-300` (`#D4D7C5`) borders (no `border-l-4`); `tabular-nums` on every coordinate/depth/NM/scope metric; `lucide-react` icons only (zero Unicode emojis or `♥` symbols); light `30–35%` photo scrims; zero synthetic neon `#79F0FA`; `cooperativeGestures: true` on WebGL maps; `min-h-[44px] min-w-[44px]` touch targets on interactive buttons.
3. **Zero External Runtime Photo Dependencies:** Every `imageUrl` resolves to a local static file under `public/images/` verified by Vitest (`fs.existsSync`, `10_000 < size <= 160_000` for new anchorage assets, `du -sh public/images/anchorages <= 28 MB`).

---

## 3. Approaches Considered

| Approach | Summary | Pros | Cons | Decision |
|---|---|---|---|---|
| **A. Expand Every Stop to Full Milestone Port Dossier** | Reuse `/ports/[slug]` layout (Passport Stamp, Marinas, Airports, Dining, Hotels) for all 288 stops. | Uniform codebase. | Misleading & cluttered for wild coves (empty airports/hotels/marinas); violates "appropriate for the anchorage". | **Rejected** |
| **B. Keep Light Stops Minimal + Hotlink Wikimedia URLs** | Keep 3-line drawer, link directly to `upload.wikimedia.org` / `thumb.wikimedia.org`. | Zero repo byte growth. | Fragile 403/rate-limits/offline failure; violates zero-hotlink `next.config.ts` precedent; leaves non-flagship corridors un-modeled and unsafe stops unflagged. | **Rejected** |
| **C. Tiered 6-Profile Anchorage Architecture + Pure Vessel-Fit Engine + Compressed Local Media + Universal 3D Cove Fallback** | Introduce 6 canonical `AnchorageProfile` layouts, pure `evaluateAnchorageSuitability()`, 62 curated corridor anchorages, compressed `<= 1200px` local JPEGs (`<= 110 KB` target, ~21.7 MB total), and universal 3D Satellite Cove View fallback. | Scale-appropriate UX; 100% deterministic vessel-fit safety; zero external image fragility; strictly additive & backwards-compatible with all existing tests. | Adds ~20–25 MB compressed JPEGs to `public/images/anchorages/` (mitigated by strict `<= 110 KB` Pillow target & automated ingestion script). | **Selected** |

---

## 4. Decided Architecture & Behavior

*Note: Items reflecting the user's explicit prompt (`ORIGINAL_REQUEST.md`) are marked **[User-Confirmed]**; technical implementation defaults are explicitly marked **[Agent Call]**.*

### 4.1 Tiered Scale-Appropriate Anchorage Profiles (`AnchorageProfile`) — [User-Confirmed Concept / Agent Call Taxonomy]

Every anchorage/stop carries a canonical `anchorageProfile` governing which UI sections render across `/passages`, `/voyages`, `/voyages/ports/[id]`, `/ports/[slug]`, and `/voyages/dossier`:

| Profile (`AnchorageProfile`) | Representative Stops | Visual Header | Telemetry Strip | Pilotage & Shore Blocks Rendered | Blocks Explicitly Suppressed |
|---|---|---|---|---|---|
| **`wild-cove`** | Santa Cruz Is., Baja bights, San Blas, Seaflower atolls, Cala Pi, Daniel's Bay, Valley Cove, Hvalsey Fjord | Photo (`aspect-[16/10]`) + **Photo / 3D Cove** toggle (defaults to **3D Cove** if `3D_COVE_FALLBACK`) | Depth (MLW/MHW), Bottom/Holding, *Sur La Mer* Fit Badge, 5:1 Chain Scope, Approach Gate | Wind/Swell Sectors, Swing Room, Dinghy Landing, **Self-Sufficiency Reality ("No shore services")**, Permits/MPA, Skipper Tip | Marina Slips, Haul-Out, Fuel Dock, Airport Transfers, Restaurant Grid |
| **`village-anchorage`** | Chacala, Punta Abreojos, Santa Catalina, Black Point, Road Bay, Kotor/Perast, Baddeck, Bay Bulls | Photo + **Photo / 3D Cove** toggle | Depth, Bottom/Holding, VHF, *Sur La Mer* Fit Badge, Swing/Stay | Wind/Swell Sectors, Dinghy Landing & Security, Compact Shore Reality (groceries/fuel by jerry can/water), Ashore Highlights, Local Food, Skipper Tip | Haul-Out Yard, Commercial Airport Transfer Table |
| **`mooring-field`** | Avalon, Boot Key, Exuma Park, Pitons Bay, Bonaire, Les Saintes, Colombier, Tabarca, PortsIB calas, Niue Alofi, Bora Bora | Photo + **Photo / 3D Cove** toggle | Depth, **Mooring Policy & LOA Cap (`49'1"`)**, VHF / Booking Portal, *Sur La Mer* Fit Badge (+ orthogonal `Mooring Field` pill when bar alert active) | **Mandatory Mooring / No-Anchor Callout** (fees, booking portal, LOA tier), Dinghy Landing (incl. Niue crane hoist), Shelter, Skipper Tip | Free-Swing Anchor Advice (when prohibited) |
| **`small-harbor`** | Las Hadas, No Name Harbor, Lajes do Pico, Ciutadella, Ventotene (Porto Nuovo), Hydra, Monemvasia, Waterford Wall, Port Weller Wait Wall | Photo + **Photo / 3D Cove** toggle | Controlling Entrance Depth, Basin Depth, VHF, *Sur La Mer* Fit Badge, Turning/LOA Limit | **Entrance Bar / Lock / Surge / Seiche Alert**, Mooring/Quay Tactics (med-moor/wait-wall rules), Shore Services, Skipper Tip | Large Shipyard Tables (unless present) |
| **`marina-hub`** | Ventura, Shelter Is., Puerto Los Cabos, Marina Chiapas, Pez Vela, Barcadere, Chub Cay, Vilamoura, Alcaidesa, Almerimar, Burnham, Tropea | Photo + **Photo / 3D Cove** toggle | Entrance/Basin Depth, Max Draft/LOA, VHF, *Sur La Mer* Fit Badge | Fuel/Water/Travelift/Customs Summary, Dinghy/Pontoon Access, Crew-Swap/Provisioning, Skipper Tip | Wild-Cove Self-Sufficiency Banner |
| **`offshore-waypoint`** | `leg8-wp-*` (3), `leg9-wp-*` (2) | **Chart-Only Schematic Card** (no cove photo, **no 3D Cove button**) | Lat/Lon (`tabular-nums`), Milepost NM, Basin/Depth (`>2,500 m`) | Tactical Weather/GRIB Routing Note, Landfall Decision Gate | Photo, 3D Cove Button, Holding, VHF Harbor Hail, Dinghy, Ashore/Food |

*Optional Regional Character Tags (`[Agent Call]`):* `maritimeCharacter?: 'volcanic-shelf' | 'coral-atoll-pass' | 'reef-lagoon' | 'glacial-fjord' | 'tight-cala' | 'tidal-bar-river' | 'canal-wait-wall' | 'posidonia-mpa' | 'surf-beach' | 'freshwater'` preserves fine-grained regional pilotage chips without fragmenting the 6 core UI layouts.

---

### 4.2 Unified Additive TypeScript Schema — [Agent Call]

All new fields are **strictly optional** so existing 110 Featured stops, 45 canonical anchorages, 38 port dossiers, and custom Supabase pins compile and pass all existing tests untouched.

#### A. Shared Anchorage Metadata Module (`src/types/anchorage-profile.ts` — Create)
```ts
export type AnchorageProfile =
  | 'wild-cove'
  | 'village-anchorage'
  | 'mooring-field'
  | 'small-harbor'
  | 'marina-hub'
  | 'offshore-waypoint';

export type BottomType =
  | 'sand'
  | 'mud'
  | 'sand-mud'
  | 'coral-sand'
  | 'rock-kelp'
  | 'clay'
  | 'mooring'
  | 'slips-or-wall';

export type MooringPolicy =
  | 'anchor-free'
  | 'mooring-preferred'
  | 'mooring-only'
  | 'stern-tie-required'
  | 'med-moor-or-slips'
  | 'wait-wall-only'
  | 'outer-anchor-only';

export type ApproachDifficulty =
  | 'Straightforward'
  | 'Daylight Only'
  | 'High-Sun Eyeball'
  | 'Tidal Gate'
  | 'Slack-Water Pass'
  | 'Pilotage Required';

export type DinghyLandingType =
  | 'calm-dock'
  | 'calm-beach'
  | 'surf-beach'
  | 'surging-quay'
  | 'rocky-shore'
  | 'crane-hoist'
  | 'no-landing';

export type AnchoragePhotoFallback = '3D_COVE_FALLBACK' | 'CHART_ONLY_WAYPOINT';

export interface AnchorageShoreServices {
  water?: boolean | string;
  fuel?: boolean | string;
  groceries?: boolean | string;
  trash?: boolean;
  cellSignal?: 'strong' | 'weak' | 'none' | string;
  summary?: string;
}

export interface AnchorageVesselFitMetadata {
  anchorageProfile?: AnchorageProfile;
  maritimeCharacter?: string;
  bottomType?: BottomType;
  controllingDepthMlwFt?: number;       // Entrance bar / shoalest controlling depth at MLW (never lower seed.depthFt < 8!)
  anchoringDepthRangeFt?: [number, number]; // Typical drop depth [min, max] at MLW
  tidalRangeFt?: number;                // Spring tidal range (e.g., 15 ft Las Perlas / Nuuk / Tadoussac)
  airDraftLimitFt?: number;             // Fixed bridge / overhead cable clearance (e.g., 50, 55, 56, 66.5)
  maxLoaFt?: number;                    // Basin / buoy LOA cap (e.g., 39.4 ft Porto Romano, 45 ft Bonaire yellow)
  entranceWidthFt?: number;             // Narrow sea-gap / lock / channel width (e.g., 14.8 ft Stiniva)
  hasAlternateUnobstructedApproach?: boolean; // True when secondary approach has low bridge/gap but primary inlet is clear (Cape May Inlet, Nassau West, Bermuda West)
  alternateApproachNote?: string;       // Actionable routing instruction (e.g., "Enter via Atlantic Cape May Inlet (~20 ft); avoid 55 ft Cape May Canal")
  shiftingBarHazard?: boolean;          // True for dangerous breaking/shifting bars even if charted nominal depth >= 8 ft (e.g., Bahía del Sol)
  isFreshwaterOrTurbid?: boolean;       // Triggers 7.83 ft FW draft floor & watermakerSafe: false
  watermakerSafe?: boolean;             // Explicit override (false in freshwater/brackish/urban/turbid)
  mooringPolicy?: MooringPolicy;
  innerBasinNoGo?: boolean;             // True for Porto Romano, Stiniva, Ieranto Zone B, Weeks Bay, Garrison Bight, South Hole Sound
  innerBasinNoGoReason?: string;
  protectedFrom?: string;
  exposedTo?: string;
  swingRoom?: 'tight' | 'moderate' | 'generous';
  swingRoomNote?: string;
  approachDifficulty?: ApproachDifficulty;
  dinghyLandingType?: DinghyLandingType;
  shoreServices?: AnchorageShoreServices;
  permitOrRestriction?: string;
  photoFallback?: AnchoragePhotoFallback;
  canonicalPlaceId?: string;            // Harmonizes Leg 6/Miami, Leg 8/Leg 9 duplicates
}
```

#### B. Existing Interfaces Extended Additively
1. **`PlannerAnchorage` (`src/types/planner.ts:5-43`):** `extends AnchorageVesselFitMetadata` (already contains `imageUrl?`, `imageAlt?`, `imageCredit?`, `experienceStory?`, `thingsToDo?`, `localFoodDrink?`, `dinghyAndLanding?`, `skipperTip?`, `recommendedStay?`). `LightAnchorageSeed` (`src/data/leg-light-anchorages.ts:4`) inherits automatically, and `getLegAnchorageCatalog()` (`src/lib/route-builder.ts:226-231`) spreads `...seed` automatically!
2. **`Anchorage` (`src/types/ports.ts:24-42`):** `extends Pick<AnchorageVesselFitMetadata, 'anchorageProfile' | 'bottomType' | 'controllingDepthMlwFt' | 'tidalRangeFt' | 'mooringPolicy' | 'swingRoom' | 'approachDifficulty' | 'dinghyLandingType' | 'permitOrRestriction'>` (fixes `AnchorageCard.tsx:152` cleanly).
3. **`NetworkAnchorageSpot` & `NetworkPortDossier` (`src/data/network/port-dossiers.ts:14-51`):**
   - `NetworkAnchorageSpot` extends `AnchorageVesselFitMetadata` + adds `id?: string`, `vhfChannel?: string`, `imageUrl?: string`, `imageAlt?: string`, `imageCredit?: string`, `dinghyAndLanding?: string`, `skipperTip?: string`, `recommendedStay?: string`.
   - `NetworkPortDossier` adds `primaryBerthingMode?: 'marina-hub' | 'anchorage-first' | 'canal-lock'` (keeps `marinas: NetworkMarinaEntry[]` length `>= 2` intact so `tests/unit/voyages-deep-dossiers.test.ts:90` never breaks!).
4. **`CorridorAnchorageCatalogItem` (`src/lib/voyage-customizer.ts:160-176`):**
   - Add `'corridor-curated'` to `source` union (`'flagship-catalog' | 'corridor-curated' | 'port-dossier' | 'fuel-stop' | 'custom-pin'`).
   - Pass through `imageUrl?`, `imageAlt?`, `imageCredit?`, `vhfChannel?`, `experienceStory?`, `dinghyAndLanding?`, `skipperTip?`, `recommendedStay?`, `isFuelStop?: boolean`, plus all `AnchorageVesselFitMetadata` fields.
5. **New Module `src/data/network/corridor-anchorages.ts` (Create):**
   - Exports `CuratedCorridorAnchorage` extending `AnchorageVesselFitMetadata` with:
     - `id: string`, `name: string`, `corridorIds: readonly string[]` (100% present in `CORRIDOR_EDGE_MAP`), `lat: number`, `lon: number`, `depthFt: number`, `holding: string`, `shelterQuality: string`, `vhfChannel?: string`, `imageUrl?: string`, `imageAlt?: string`, `imageCredit?: string`, `dinghyAndLanding?: string`, `experienceStory?: string`, `skipperTip: string`, `recommendedStay?: string`,
     - **`replacesFuelStopLabels?: readonly string[]`** — exact raw `intermediateFuelStops` labels replaced by this curated stop (e.g., `['Fakarava / Rotoava']`, `['Bora Bora']`, `['Shelburne, NS']`, `['Bonaire (Kralendijk)']`, `['Baddeck']`),
     - **`isFuelStop?: boolean`** — preserves fuel-stop filtering metadata when a curated stop also supplies diesel/staging.
   - Exports `CURATED_CORRIDOR_ANCHORAGES: readonly CuratedCorridorAnchorage[]` housing all **62 researched non-flagship corridor stops** (`12` Caribbean Arc + `13` E. Med/Adriatic + `14` North America + `23` South Pacific & High-Lat N. Atlantic).
   - Wired inside `getCorridorAnchorageCatalog()` (`src/lib/voyage-customizer.ts:1185-1302`) at **Step 1.5 (immediately after Flagship catalog and BEFORE `port-dossier` and Step 3 synthetic `intermediateFuelStops`)**:
     - Collect `suppressedFuelLabels = new Set<string>()` from `stop.replacesFuelStopLabels.map(s => s.trim().toLowerCase())` across all matching curated stops on that edge.
     - In Step 3 (`lines 1253-1271`), skip emitting `` `${clean} (Fuel & Staging)` `` whenever `suppressedFuelLabels.has(clean.toLowerCase())`!
     - **Result:** Cleanly suppresses all 18+ overlapping `"<Name> (Fuel & Staging)"` linearly interpolated ghost pins WITHOUT breaking untouched fuel stops like `montreal-to-kingston-seaway` (`tests/unit/voyage-customizer.test.ts:265-267`) or `'fuel-miami-to-charleston-fort-lauderdale-port-everglades'` (`tests/unit/voyage-dossier.test.ts:187`)!

---

### 4.3 *S/V Sur La Mer* Live Vessel-Fit Computation Engine (`src/lib/anchorage-suitability.ts`) — [User-Confirmed Concept / Agent Call Formula]

A pure, zero-side-effect TypeScript module reading `SUR_LA_MER_ENVELOPE` (`VesselEnvelope`, `src/data/yacht-specs.ts:114-142`) and `JEANNEAU_49_SPECS.chainLengthMeters` (`src/data/yacht-specs.ts:64`, since `chainLengthMeters` is NOT a property of `VesselEnvelope`):

```ts
export type AnchorageFitVerdict =
  | 'OFFSHORE_WAYPOINT'
  | 'GOOD_FIT'
  | 'CAUTION_TIDE_OR_SCOPE'
  | 'MOORING_OR_STERN_TIE'
  | 'OUTER_ONLY_OR_DINGHY'
  | 'NO_GO_DRAFT_OR_BRIDGE';

export interface AnchorageSuitabilityInput extends AnchorageVesselFitMetadata {
  kind?: 'anchorage' | 'harbor' | 'waypoint' | string;
  depthFt?: number;
}

export interface AnchorageSuitabilityVerdict {
  verdict: AnchorageFitVerdict;
  label: string;
  tone: 'neutral' | 'reef' | 'brass' | 'pelagic' | 'coral'; // Sunlit Chartroom tokens
  effectiveDraftFloorFt: number;       // 7.58 ft coastal (+0.50 margin) | 7.83 ft freshwater (+0.75 sinkage/margin)
  keelMarginMlwFt: number | null;      // (controllingDepthMlwFt ?? depthFt) - envelope.draftFt (raw 7.08 ft keel margin)
  effectiveFloorMarginFt: number | null; // (controllingDepthMlwFt ?? depthFt) - effectiveDraftFloorFt (clarifies FW floor vs SW!)
  highWaterDepthFt: number | null;     // (maxAnchorDepth ?? depthFt) + (tidalRangeFt ?? 0)
  requiredChain5to1Ft: number | null;  // (highWaterDepthFt + 5) * 5
  requiredChain7to1Ft: number | null;  // (highWaterDepthFt + 5) * 7
  chainCapacityFt: number;             // chainLengthMeters * 3.28084 (= 262.47 ft for 80 m)
  chainScopePctOf80m: number | null;   // (requiredChain5to1Ft / chainCapacityFt) * 100
  requiresMooringOrSternTie: boolean;  // Orthogonal! True for mooring-only/preferred/stern-tie/wait-wall even when verdict is CAUTION_TIDE_OR_SCOPE
  watermakerAllowed: boolean;          // False if watermakerSafe === false || isFreshwaterOrTurbid
  advisories: string[];                // Deterministic, actionable skipper bullets
}

export function evaluateAnchorageSuitability(
  input: AnchorageSuitabilityInput,
  envelope: VesselEnvelope = SUR_LA_MER_ENVELOPE,
  chainLengthMeters: number = JEANNEAU_49_SPECS.chainLengthMeters
): AnchorageSuitabilityVerdict;
```

#### Deterministic Evaluation Rules (Strict Priority Order — Verified Against 14 Adversarial Stress Cases)

**Constants & Precomputation:**
- `draftFt = envelope.draftFt` (`7.08`), `effectiveDraftFloorFt = input.isFreshwaterOrTurbid ? envelope.draftFt + 0.75 : envelope.draftFt + 0.50` (`7.83 ft` FW / `7.58 ft` coastal), `loaFt = envelope.loaFt` (`49.08`), `beamFt = envelope.beamFt` (`14.67`), `operationalAirDraftFt = envelope.operationalAirDraftFt` (`67.0`), `chainCapacityFt = chainLengthMeters * 3.28084` (`262.47 ft`), `bowRollerFreeboardFt = 5.0` → 5:1 max MHW depth = `47.49 ft`, 7:1 storm max MHW depth = `32.50 ft`.
- `checkDepthMlwFt = input.controllingDepthMlwFt ?? input.depthFt`
- `keelMarginMlwFt = checkDepthMlwFt != null ? checkDepthMlwFt - draftFt : null`
- `effectiveFloorMarginFt = checkDepthMlwFt != null ? checkDepthMlwFt - effectiveDraftFloorFt : null`
- `maxAnchorDepth = input.anchoringDepthRangeFt?.[1] ?? input.depthFt`
- `highWaterDepthFt = maxAnchorDepth != null ? maxAnchorDepth + (input.tidalRangeFt ?? 0) : null`
- `requiredChain5to1Ft = highWaterDepthFt != null ? (highWaterDepthFt + 5) * 5 : null`
- `requiredChain7to1Ft = highWaterDepthFt != null ? (highWaterDepthFt + 5) * 7 : null`
- `chainScopePctOf80m = requiredChain5to1Ft != null ? (requiredChain5to1Ft / chainCapacityFt) * 100 : null`
- `requiresMooringOrSternTie = ['mooring-only', 'mooring-preferred', 'stern-tie-required', 'wait-wall-only'].includes(input.mooringPolicy ?? '')`
- `watermakerAllowed = !(input.watermakerSafe === false || input.isFreshwaterOrTurbid === true)`

**Priority Precedence (Evaluated Strictly Top-to-Bottom):**

1. **Rule 1 — `OFFSHORE_WAYPOINT` (Neutral — suppressed in cove UI):**
   - `input.kind === 'waypoint' || input.anchorageProfile === 'offshore-waypoint'`.
2. **Rule 2 — `OUTER_ONLY_OR_DINGHY` (Coral alert — evaluated BEFORE hard `NO_GO_DRAFT_OR_BRIDGE` so stops with documented safe outer anchorages/harbors do NOT falsely brand the whole stop unnavigable!):**
   - `input.innerBasinNoGo === true || input.mooringPolicy === 'outer-anchor-only'`
   - *Covers:* `ventotene-porto-romano` (use Porto Nuovo), `south-hole-sound-little-cayman` (anchor outside barrier reef), `mobile-weeks-bay` (anchor outside Mobile Point), `key-west-fleming-key-garrison-bight` (use Man of War Harbor), `stingray-city`, `vis-komiza-stiniva` (anchor outside gap), `punta-campanella-ieranto` (use Recommone).
3. **Rule 3 — `NO_GO_DRAFT_OR_BRIDGE` (Coral `#D84F29` alert — hard physical blockers with NO outer-bay or unobstructed-approach bypass):**
   - Permanently sub-draft even at high water: `input.controllingDepthMlwFt !== undefined && (input.controllingDepthMlwFt + (input.tidalRangeFt ?? 0)) < effectiveDraftFloorFt` *(catches e.g. `4.0 ft MLW + 2.0 ft tide = 6.0 ft MHW < 7.58 ft` and `5.5 ft MLW + 1.8 ft tide = 7.3 ft MHW < 7.58 ft`!)*.
   - Blocked overhead clearance with no alternate unobstructed approach: `input.airDraftLimitFt !== undefined && input.airDraftLimitFt < operationalAirDraftFt && !input.hasAlternateUnobstructedApproach`.
   - Impassable narrow entrance with no alternate unobstructed approach: `input.entranceWidthFt !== undefined && input.entranceWidthFt < (envelope.beamFt + 3.0) && !input.hasAlternateUnobstructedApproach`.
   - Hard LOA limit with no alternate unobstructed approach and no mooring/stern-tie alternative: `input.maxLoaFt !== undefined && input.maxLoaFt < envelope.loaFt && !input.hasAlternateUnobstructedApproach && !['mooring-only', 'mooring-preferred', 'stern-tie-required'].includes(input.mooringPolicy ?? '')`.
4. **Rule 4 — `CAUTION_TIDE_OR_SCOPE` (Brass `#8C6B2C` badge — evaluated ABOVE `MOORING_OR_STERN_TIE` so grounding bars & chain limits are NEVER masked by a routine mooring pill!):**
   - Sub-draft tidal gate (navigable at high water): `input.controllingDepthMlwFt !== undefined && input.controllingDepthMlwFt < effectiveDraftFloorFt && (input.controllingDepthMlwFt + (input.tidalRangeFt ?? 0)) >= effectiveDraftFloorFt` *(catches `boot-key-harbor-marathon` 6.0+2.0=8.0 ft EVEN though it is `mooring-only` — emitting BOTH `CAUTION_TIDE_OR_SCOPE` AND `requiresMooringOrSternTie: true`! Also catches `little-harbour-abacos` 5.5+3.0=8.5 ft, `guadiana`, `sancti-petri`, `green-turtle-cay`!)*.
   - Shifting breaking bar hazard: `input.shiftingBarHazard === true` *(catches `bahia-del-sol-el-salvador`!)*.
   - Blocked secondary entrance with unobstructed primary approach: `input.airDraftLimitFt !== undefined && input.airDraftLimitFt < operationalAirDraftFt && input.hasAlternateUnobstructedApproach === true` *(catches `corridor-cape-may-harbor` 55 ft Canal → `"Enter via Atlantic Cape May Inlet"` and Nassau Paradise Island Bridge West approach!)*.
   - Chain-scope / 7:1 storm-scope ceiling: `requiredChain5to1Ft !== null && (requiredChain5to1Ft > chainCapacityFt || (chainScopePctOf80m ?? 0) >= 85)` *(catches Somes Sound `42 ft MHW` → `235 ft = 89.5% >= 85%` [exceeds 7:1 storm scope `329 ft`!], Qoornoq `45 ft MHW` → `250 ft = 95.2%` [and `60 ft MHW` at max shelf → `325 ft > 262.47 ft`!], and Fatu Hiva `58 ft MHW` → `315 ft > 262.47 ft`!)*.
   - Tight comfort depth: `checkDepthMlwFt !== undefined && checkDepthMlwFt < 10.0`.
   - Tactical approach / surf or crane dinghy landing hazards: `input.approachDifficulty` in `['Tidal Gate', 'Slack-Water Pass', 'Pilotage Required']` OR `input.dinghyLandingType` in `['surf-beach', 'crane-hoist']`.
5. **Rule 5 — `MOORING_OR_STERN_TIE` (Pelagic `#1B576E` badge):**
   - `input.mooringPolicy` in `['mooring-only', 'mooring-preferred', 'stern-tie-required', 'wait-wall-only']` OR (`input.maxLoaFt !== undefined && input.maxLoaFt < envelope.loaFt` with mooring-field alternate such as Bonaire STINAPA 45-ft yellow dive buoy cap → Kralendijk overnight moorings).
6. **Rule 6 — `GOOD_FIT` (Reef `#1B7A5E` badge):**
   - All depth, air-draft, beam, LOA, bar, chain-scope, and mooring checks clear cleanly.

**Always-Appended Orthogonal Advisories:**
- **Freshwater / Turbid RO Lockout (`!watermakerAllowed`):** Appends `"RO Watermaker Disabled — top off 700 L tanks at dock"` (`freshwaterWatermakerAllowed: false`) and displays `effectiveDraftFloorFt` (`7.83 ft FW`) + `effectiveFloorMarginFt` clearly alongside `keelMarginMlwFt`.
- **Orthogonal Mooring Pill (`requiresMooringOrSternTie && verdict === 'CAUTION_TIDE_OR_SCOPE'`):** Renders a secondary compact `Mooring Field` / `Stern-Tie` chip beside the amber caution badge so skippers immediately see BOTH the tidal/bar alert AND the mooring requirement (e.g., Boot Key Harbor, Bahía del Sol).

---

### 4.4 Asset-Appropriate Media Pipeline & Storage Budget — [Agent Call]

1. **Zero External Hotlinks:** Preserve `next.config.ts` (`{ reactStrictMode: true }` only) and the repo's 100% local static-asset contract. Store all new anchorage photography under:
   - `public/images/anchorages/leg-1/` .. `leg-11/` (121 Flagship Light photos)
   - `public/images/anchorages/network/` (74 Network Port staging photos)
   - `public/images/anchorages/corridors/` (60 Curated Corridor photos)
   *(Total: 255 new `.jpg` files; zero modifications to existing 223 files in `public/images/`.)*
2. **Strict Compression & Byte Budget (Aligned Per-File & Directory Caps):**
   - Existing `public/images/` is **86 MB** (223 files, ~388 KiB avg).
   - Every newly ingested anchorage photo MUST be **unconditionally re-encoded** to progressive RGB JPEG via **`python3` Pillow (`PIL 13.0.0`, pre-installed in the environment; `sharp` and `ffmpeg` are absent)** — automatically converting the single PNG Commons source (`pm-saint-pierre-miquelon`) cleanly to `.jpg` and stripping EXIF metadata.
   - Resize to **`width <= 1200px`** (preserving landscape aspect ratio), stepping JPEG quality (`82 -> 74 -> 66 -> 58`) until **`bytes <= 110_000`** (`110 KB` soft target; hard Vitest ceiling **`10_000 < bytes <= 160_000`**; hard directory ceiling **`du -sh public/images/anchorages <= 28 MB`**). Because `255 × 110 KB = 28.05 MB` (with realistic average ~80–85 KB ≈ **21.0–21.7 MB**), the per-file target and `28 MB` directory test stay 100% mathematically aligned!
3. **Reproducible Ingestion & Normalization Tool (`scripts/ingest-anchorage-photos.mjs` — Create):**
   - Prerequisite on clean checkout: run `npm ci` first (`node_modules` is absent in a fresh checkout).
   - Consumes `scripts/data/anchorage-photo-manifest.json` (promoted from `.agents/teamwork/worker_plan_2/PHOTO_MANIFEST.json`, `schemaVersion: 1.1.0`). Note: group `network-staging` hubs strictly by **`entry.routeOrLeg`** (NOT `stopId.split('::')[0]`, as `research_2` uses `hub::slug` while `research_3..5` use bare slugs).
   - Downloads from `thumbUrl1200` with polite `User-Agent: SurLaMerAssetIngest/1.0`, `350 ms` pacing, exponential retry on HTTP 429/5xx, verifies HTTP 200 + `image/*` MIME, invokes `python3` Pillow (`PIL`) to unconditionally decode, convert to RGB, resize `<= 1200px`, and save progressive JPEG `<= 110 KB` (`<= 160 KB` hard ceiling) at `public<proposedLocalPath>`.
   - Normalizes `imageCredit` cleanly to `'Author · Wikimedia Commons (License)'` (stripping any redundant leading `'Photo: '` so `AnchorageInspectorDrawer.tsx:353` never prints `"Photo: Photo: ..."`).
   - Emits a machine-readable ingestion summary verifying 255/255 files downloaded, sized, and attributed.
4. **Universal 3D Satellite Cove View Fallback & Single-WebGL Discipline:**
   - Every `3D_COVE_FALLBACK` stop (33 stops) uses the interactive MapLibre **3D Satellite Cove View** (Esri World Imagery + AWS Terrarium DEM, `cooperativeGestures: true`, `#79F0FA` purged) as its primary visual hero, with caption `"3D Satellite Cove View · Esri Imagery + AWS Terrarium"`.
   - **Single-WebGL-Context Discipline on `/passages`:** Because `LegRouteMap` already owns the primary WebGL2 viewport immediately above `AnchorageInspectorDrawer`, the drawer's **`Photo` / `3D Satellite`** pill toggles the shared **`onToggle3DCove`** viewport in `LegRouteMap` (with a crisp 3D-cove preview card/trigger inside the drawer when `photoFallback === '3D_COVE_FALLBACK'`) rather than mounting a second simultaneous MapLibre WebGL2 canvas beneath the chart. Standalone inline `CoastalStopCoveMap singleTarget` mounts are reserved for **`AnchorageDetailModal`** (`/voyages`) and **`/voyages/ports/[id]`** where no live leg chart sits directly above.
   - All 5 `offshore-waypoint` stops render a compact **Chart-Only Waypoint Telemetry Card** (no photo, no 3D cove button).

---

### 4.5 Sunlit Hydrographic Chartroom UI Upgrades — [User-Confirmed Concept / Agent Call Component Specs]

Every UI update MUST invoke `ui-ux-pro-max` before coding and pass `web-design-guidelines` pre-PR audit (`AGENTS.md:7-9`):

1. **`src/components/passages/AnchorageInspectorDrawer.tsx` & `src/components/ports/LegAnchoragesShowcase.tsx`:**
   - **Remove line 340 hard gate** (`stop.tier === 'featured' || stop.isFamilyDestination`). Render layout strictly by `inferAnchorageProfile(stop)`.
   - **Always render** the 4-cell telemetry strip (`Depth` + MHW, `VHF`, `Bottom/Holding` via `extractBottomLabel`, `Stay/Swing`) and the live **`SurLaMerFitBadge`** (`evaluateAnchorageSuitability(stop)`).
   - **Render `stop.dinghyAndLanding`** (with `DinghyLandingType` icon + warning chip for `surf-beach` / `crane-hoist`), **`ShoreServicesStrip`** (`"Self-sufficient hook — no shore services"` on `wild-cove` stops), **`permitOrRestriction`** callout (`1px` `sailcloth-300` or `coral-500/40` border — **never `border-l-4`**), and click-to-expand photo lightbox trigger.
   - **Replace BOTH legacy Unicode `♥` symbols** (`AnchorageInspectorDrawer.tsx:170` AND `LegAnchoragesShowcase.tsx:263`) with `<Heart className="w-3 h-3" aria-hidden="true" />`.
   - **Upgrade drawer close button hit target** (`AnchorageInspectorDrawer.tsx:222-229`) from `p-1.5` (~28×28px) to `min-h-[44px] min-w-[44px]` (`design-system/MASTER.md:119`).
   - **Image Element & Lint Policy:** Existing components (`AnchorageInspectorDrawer`, `AnchorageCard`) render local static `/images/**` assets with `<img loading="lazy" decoding="async" ... />` inside explicit `aspect-[16/10]` containers; new modal/lightbox surfaces (`AnchoragePhotoLightbox`, `AnchorageDetailModal`) may use `next/image` (`fill` + `sizes` inside explicit `aspect-[16/10]` containers) or `<img>` with `loading="lazy" decoding="async"` consistently so `npm run lint` (`next/core-web-vitals`) stays cleanly passing without introducing eslint-disable suppressions.
2. **`src/components/ports/CoastalStopCoveMap.tsx` + `LegRouteMap.tsx:291-294` + `AnchorageRouteBuilder.tsx:323-328`:**
   - Add optional `singleTarget?: { id: string; name: string; lat: number; lon: number; formattedCoords: string; depthFt?: number; subtitle?: string }` prop mode to `CoastalStopCoveMap.tsx` (retaining existing `leg` prop 100% backwards-compatible).
   - Set **`cooperativeGestures: true`** on the MapLibre instance (`CoastalStopCoveMap.tsx:85-102`), preserve clean SVG fallback if WebGL2 is unavailable, and **purge legacy forbidden neon cyan `'line-color': '#79F0FA'` at `CoastalStopCoveMap.tsx:126` → `'#C39F58'` (brass) or `'#367684'` (seafoam-dark)**.
   - Change `canView3DCove` in `LegRouteMap.tsx:291-294` and `AnchorageRouteBuilder.tsx:323-328` from `coastalLegGuide.stops.some(...)` to `Boolean(inspectedStop && inspectedStop.kind !== 'waypoint' && Number.isFinite(inspectedStop.lat) && Number.isFinite(inspectedStop.lon))`.
3. **`src/components/ports/AnchorageCard.tsx`:**
   - Fix line 152 (`anchorage.holding.split(' ')[0]`): read `extractBottomLabel(anchorage.holding, anchorage.bottomType)` so `"Good"` / `"Clean"` never prints as Bottom type.
   - Add click-to-expand lightbox trigger on photo + compact `SurLaMerFitBadge` when depth/bottom triggers caution (e.g., Grand Cayman North Sound 8 ft).
4. **`src/components/shared/AnchoragePhotoLightbox.tsx` (Create):**
   - Reusable accessible modal lightbox modeled on `VesselPhotoGallery.tsx:350-427` (focus-trap, `Escape` close, focus restoration, `overscroll-behavior: contain`, light `30–35%` caption bar, `tabular-nums`, `Photo: <imageCredit>`, `44×44px` close button with `aria-label`).
5. **`src/components/voyages/VoyageModelerClient.tsx`, `StopCustomizerPanel.tsx`, `VoyageCorridorMap.tsx` & `AnchorageDetailModal.tsx`:**
   - Plumb enriched `selectedIntermediateStops` (carrying optional `imageUrl`, `anchorageProfile`, `fitEvaluation`, `skipperTip`, etc.) and `inspectedVoyageStop` modal state through **`VoyageModelerClient.tsx`** into `StopCustomizerPanel`, `VoyageCorridorMap`, and `AnchorageDetailModal`.
   - Upgrade `StopCustomizerPanel.tsx:1007-1179` cards with crisp `w-20 h-14` (`aspect-[16/10]`) thumbnail (or 3D-cove chip for `3D_COVE_FALLBACK`), `anchorageProfile` badge, live `SurLaMerFitBadge`, and `"Inspect"` button opening `AnchorageDetailModal`.
   - Upgrade `VoyageCorridorMap.tsx:1083-1146` popups with **strict XSS safety**: validate `typeof stop.imageUrl === 'string' && stop.imageUrl.startsWith('/images/')` before rendering any popup thumbnail (never allowing external, `data:`, or `javascript:` URIs from custom pins!) and use **`setDOMContent`** with an `onInspectStop` callback for the `"Inspect Stop"` button (avoiding unsafe raw HTML click injection).
6. **`src/app/voyages/ports/[id]/page.tsx` & `src/components/voyages/RoutePortDossiersPanel.tsx`:**
   - Set `primaryBerthingMode: 'anchorage-first'` on the exact **6** anchorage-dominant hubs (**`nuku-hiva-marquesas`**, **`bequia-grenadines`**, **`qaqortoq-greenland`**, **`nuuk-greenland`**, **`cabot-strait`**, **`bar-harbor-maine`** — keeping `st-lucia` as `'marina-hub'` due to IGY Rodney Bay Marina) and `'canal-lock'` on the exact **3** canal hubs (**`welland-canal`**, **`catskill-albany`**, **`oswego-ny`**).
   - When `primaryBerthingMode === 'anchorage-first'`, render **"Curated Anchorages"** (upgraded with `aspect-[16/10]` photos, standalone 3D Cove toggle, `SurLaMerFitBadge`, dinghy landing, watermaker status, and skipper tips) **ABOVE** `marinas[]`, and relabel `marinas[]` heading to **"Nearby Quays, Moorings & Service Harbors"** — keeping `marinas.length >= 2` 100% intact for `voyages-deep-dossiers.test.ts:90`!
7. **`src/components/voyages/VoyageDossierPrintClient.tsx:1286-1341`:**
   - Update Section 5 heading to `"NORMALIZED PORT, MARINA & ANCHORAGE REFERENCE SHEETS"`.
   - Render `pd.anchorages` beneath `pd.marinas` (showing name, `depthFt`, `holding`, `shelter`, and computed *Sur La Mer* fit summary — zero Unicode emojis, print-safe `print-avoid-break`).

---

## 5. Constraints & Technical Guardrails

1. **`AGENTS.md` Logic Protection:** Zero changes to `src/app/api/**`, `src/lib/supabase/**`, `src/lib/crew-auth.ts`, `src/lib/planner-store.ts`, `src/lib/nautical-gpx.ts`, `src/lib/corridor-router.ts`, `src/lib/corridor-physics.ts`, `src/lib/layover-engine.ts`, or `supabase/migrations/`.
2. **Design System Compliance:** Verified by `tests/blackbox/visual-editorial-polish.test.ts`, `tests/blackbox/challenger-visual-craft.test.ts`, and `web-design-guidelines` skill run against all modified `src/app/` and `src/components/` files.
3. **`.gitignore` Hygiene:** `.agents/` is currently untracked (not in `.gitignore`); keep `.agents/` strictly out of git staging during implementation commits.
4. **Data Disclaimer Compliance:** Every newly added coordinate/depth in `leg-light-anchorages.ts`, `port-dossiers.ts`, and `corridor-anchorages.ts` remains subject to `MANDATORY_GPX_DISCLAIMER` (`src/lib/nautical-gpx.ts:23-24`) — charts and live soundings always supersede web planning data.
5. **Verification Gates:** `npx tsc --noEmit`, `npm run test`, `npm run lint`, and `npm run build` MUST all exit 0 before merge.
