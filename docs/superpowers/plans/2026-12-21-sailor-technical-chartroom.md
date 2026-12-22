# Sailor Technical Chartroom & Passage Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `/ports/[slug]?tab=sailor` (and the sailor section on `?tab=all`) across all 12 canonical ports into an interactive offshore nautical chartplotter, GPX exporter, live marine telemetry strip, Jeanneau 49 polar/departure-window planner, and structured pilotage/clearance/services dossier.

**Architecture:** Author OpenSeaMap/OSM-verified multi-approach pilotage datasets for all 12 ports (`src/data/port-pilotage-*.ts`) behind a strict TypeScript contract (`src/types/pilotage.ts`). Add a zero-API-key MapLibre nautical chart style (Esri Ocean Bathymetry + Satellite + OpenSeaMap Seamarks + custom GeoJSON approach/hazard/navaid/bailout layers), a pure GPX 1.1 & waypoint-math module (`src/lib/nautical-gpx.ts`), a cached `/api/marine-weather` proxy over Open-Meteo Marine & Forecast APIs, and modular React components orchestrated by `src/components/ports/SailorDossier.tsx`.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS 3, MapLibre GL JS (`^6.23.1`), Lucide icons, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-sailor-technical-chartroom-design.md`

## Global Constraints

- **Zero paid API keys or secret tokens:** Only use verified zero-key endpoints (`server.arcgisonline.com` World_Ocean_Base / World_Ocean_Reference / World_Imagery, `tiles.openseamap.org/seamark/{z}/{x}/{y}.png`, `marine-api.open-meteo.com/v1/marine`, `api.open-meteo.com/v1/forecast`). Never depend on live NGA MSI REST API (verified 503).
- **Sunlit Hydrographic Chartroom design system (`DESIGN.md`):** Sailcloth ground `#F2F4E7`, elevated vellum `#FAFBF4`, pelagic navy `#09384E`, coastal teal `#1B576E`, burnished brass `#8C6B2C`/`#B08B4B`, reef emerald `#1B7A5E`, signal coral `#D84F29` strictly for critical alerts and primary CTAs. Tabular monospace (`font-mono tabular-nums`) for all coordinates, bearings, distances, knots, depths, and pressures.
- **Planning-only navigation disclaimer:** Every chart view and every exported GPX `<metadata><desc>` must explicitly state that waypoints and overlays are for planning reference only and must be verified against official ENC / Navionics charts and active Notices to Mariners.
- **Vessel draft reference:** *S/V Sur La Mer* (Jeanneau Sun Odyssey 49) draft is `7.0 ft` (`2.15 m`); fuel `360 L`, fresh water `700 L`.
- **Backwards compatibility:** Preserve `CanonicalPort.sailorDossier` schema, all existing routes, and all 141 existing Vitest tests.
- **WebGL & SSR safety:** MapLibre chartplotter must lazy-mount via `IntersectionObserver`, check `hasWebGL2Support()`, degrade cleanly to a tabular waypoint/hazard view without throwing when WebGL2 is unavailable, and clean up its map instance on unmount.

## Review Focus

1. **XML injection / malformed GPX from special characters:** Port, hazard, or waypoint names containing `&`, `<`, `>`, `"`, or `'` (e.g., `"Shelter Bay & Colón"`, `"Land's End"`) must be XML-escaped in GPX 1.1 output — pinned in Task 1 (`nautical-gpx.test.ts`).
2. **Distant en-route anchorages polluting local approach GPX & chart bounds:** `port.anchorages` contains stops 100–845 NM away (e.g., Bahías de Huatulco 845 NM from Costa Rica, Bahía Tortugas 396 NM from Cabo); local anchorages must be partitioned at `<= 30 NM` from the active approach `chartCenter` so distant stops never enter local GPX or `Fit Approach` bounds — pinned in Task 1 & Task 3.
3. **SSRF / invalid slug abuse and partial/null marine grids in `/api/marine-weather`:** Unknown slugs or approaches must return HTTP `400`; upstream timeouts, non-200 errors, or `null` wave fields from Open-Meteo must return HTTP `200` with `{ status: 'fallback' }` or safe `null` numeric fields without crashing — pinned in Task 4 (`marine-weather-api.test.ts`).
4. **Cross-dateline / coordinate typo / swapped lat-lon errors across 12 ports & 17 approaches:** Every waypoint, hazard, navaid, and offshore weather point must be validated within strict bounds and within a sane local radius of its own `PortApproachPlan.chartCenter` — pinned in Task 3 (`port-pilotage.test.ts`).
5. **Origin port (`santa-barbara`) & multi-approach state transitions:** `santa-barbara` has `legNM === 0` and maps to outbound Leg 1 (`sb-to-cabo`) rather than an inbound leg; switching between approaches on the 5 regional ports must update the chart center, active hazards/waypoints, GPX filename, and live marine weather query cleanly without stale selection state — pinned in Task 6 & Task 7.

---

## Task 1: Pilotage Types, Nautical Math & GPX 1.1 Exporter + MapLibre Nautical Style

**Files:**
- Create: `src/types/pilotage.ts`
- Create: `src/lib/nautical-gpx.ts`
- Modify: `src/lib/maplibre-style.ts`
- Test: `tests/unit/nautical-gpx.test.ts`

**Interfaces:**
- Consumes: `CanonicalPortSlug`, `Anchorage` from `@/types/ports`; `calculateDistanceNM`, `calculateBearing` from `@/lib/voyage-math`
- Produces:
  - Types in `src/types/pilotage.ts`: `NightEntryVerdict`, `WaypointRole`, `HazardCategory`, `HazardSeverity`, `NavaidType`, `VhfChannelEntry`, `ApproachWaypoint`, `ChartHazard`, `NavaidLight`, `BailoutHarbor`, `PortApproachPlan`, `ClearanceChecklist`, `PortTechnicalServices`, `ExternalBriefingLink`, `PortPilotageDossier`, `LiveMarineForecastBlock`, `LiveMarineWeatherResponse`
  - Functions in `src/lib/nautical-gpx.ts`:
    - `formatDDM(lat: number, lon: number): string`
    - `escapeXml(value: string): string`
    - `computeApproachLegs(waypoints: ApproachWaypoint[]): Array<{ from: ApproachWaypoint; to: ApproachWaypoint; distanceNm: number; bearingDeg: number; cumulativeNm: number }>`
    - `partitionAnchoragesByRadius(anchorages: Anchorage[], centerLat: number, centerLon: number, maxRadiusNm?: number): { local: Anchorage[]; enRoute: Anchorage[] }`
    - `buildHazardCirclePolygon(lat: number, lon: number, radiusNm: number, steps?: number): [number, number][]`
    - `generateApproachGpx(params: { portName: string; portSlug: CanonicalPortSlug; approach: PortApproachPlan; localAnchorages: Anchorage[]; generatedAt?: Date }): string`
    - `getApproachGpxFilename(portSlug: CanonicalPortSlug, approachId: string): string`
  - Exports in `src/lib/maplibre-style.ts`:
    - `ESRI_OCEAN_BASE_TILES`, `ESRI_OCEAN_REFERENCE_TILES`, `OPENSEAMAP_SEAMARK_TILES`
    - `OCEAN_BASE_SOURCE_ID`, `OCEAN_REF_SOURCE_ID`, `SEAMARK_SOURCE_ID`
    - `NAUTICAL_LAYER_IDS` (`oceanBase`, `oceanRef`, `satellite`, `referenceLabels`, `seamarks`)
    - `createNauticalChartStyle(options?: { initialBasemap?: 'nautical' | 'satellite'; showSeamarks?: boolean }): StyleSpecification`

- [ ] **Step 1: Write the failing test in `tests/unit/nautical-gpx.test.ts`**

Create `tests/unit/nautical-gpx.test.ts` testing:
1. `formatDDM(22.88, -109.91)` -> `"22°52.80'N, 109°54.60'W"` and southern/eastern hemisphere signs (`formatDDM(-12.5, 14.25)` -> `"12°30.00'S, 014°15.00'E"`).
2. `computeApproachLegs` on a 3-waypoint Cabo approach returns 2 legs with positive NM distances, bearings in `[0, 360)`, and monotonically increasing `cumulativeNm`.
3. `partitionAnchoragesByRadius` splits anchorages at `30 NM` (a 1 NM local anchorage goes into `local`, a 396 NM Bahía Tortugas anchorage goes into `enRoute`).
4. `buildHazardCirclePolygon(22.88, -109.91, 0.5, 24)` returns a closed ring (`length === 25`, first point equals last point) with all points ~0.5 NM from center (within `±0.03 NM`).
5. `generateApproachGpx` returns valid GPX 1.1 XML containing:
   - `version="1.1"` and planning-only disclaimer in `<metadata><desc>`
   - XML-escaped names (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`) when waypoint/hazard names contain special characters (`"Land's End & <Reef>"`)
   - `<wpt>` entries for approach waypoints, local anchorages, hazards (`<sym>Danger</sym>`), and bailout harbors
   - `<rte>` with `<rtept>` entries in exact waypoint order
   - excludes any distant anchorage not passed in `localAnchorages`
6. `createNauticalChartStyle()` returns a `StyleSpecification` with `version: 8`, `projection.type === 'mercator'`, sources `OCEAN_BASE_SOURCE_ID`, `OCEAN_REF_SOURCE_ID`, `SATELLITE_SOURCE_ID`, `SEAMARK_SOURCE_ID`, layers in `NAUTICAL_LAYER_IDS`, and zero API-key query parameters in tile URLs.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/nautical-gpx.test.ts`
Expected: FAIL (modules `@/types/pilotage`, `@/lib/nautical-gpx`, and `createNauticalChartStyle` not found).

- [ ] **Step 3: Create `src/types/pilotage.ts`**

Define all interfaces pinned in the spec Section 6 & Task 1 Interfaces block (`PortPilotageDossier`, `PortApproachPlan`, `ApproachWaypoint`, `ChartHazard`, `NavaidLight`, `BailoutHarbor`, `ClearanceChecklist`, `PortTechnicalServices`, `ExternalBriefingLink`, `LiveMarineForecastBlock`, `LiveMarineWeatherResponse`).

- [ ] **Step 4: Implement `src/lib/nautical-gpx.ts`**

Implement `formatDDM`, `escapeXml`, `computeApproachLegs` (delegating to `calculateDistanceNM` and `calculateBearing` from `@/lib/voyage-math`), `partitionAnchoragesByRadius` (default `maxRadiusNm = 30`), `buildHazardCirclePolygon` (geodesic offset ring in `[lon, lat]` order for GeoJSON), `getApproachGpxFilename`, and `generateApproachGpx` with the mandatory planning-only disclaimer in `<metadata><desc>`.

- [ ] **Step 5: Add `createNauticalChartStyle` to `src/lib/maplibre-style.ts`**

Keep `createSatelliteGlobeStyle` untouched. Add `ESRI_OCEAN_BASE_TILES`, `ESRI_OCEAN_REFERENCE_TILES`, `OPENSEAMAP_SEAMARK_TILES`, source/layer ID constants, and `createNauticalChartStyle` with all three raster basemap/overlay sources in one style so toggling Ocean Bathymetry vs. Satellite or Seamarks ON/OFF uses `setLayoutProperty(..., 'visibility', ...)` with zero map reloads.

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx vitest run tests/unit/nautical-gpx.test.ts`
Expected: PASS (all assertions green).

- [ ] **Step 7: Commit Task 1**

```powershell
git add src/types/pilotage.ts src/lib/nautical-gpx.ts src/lib/maplibre-style.ts tests/unit/nautical-gpx.test.ts
git commit -m "feat(pilotage): add pilotage types, GPX 1.1 exporter, and MapLibre nautical style"
```

---

## Task 2: OpenSeaMap-Verified Pilotage Datasets — Pacific & Western Caribbean (Ports 1–6)

**Files:**
- Create: `src/data/port-pilotage-pacific.ts`

**Interfaces:**
- Consumes: `PortPilotageDossier` from `@/types/pilotage`
- Produces: `PACIFIC_PORT_PILOTAGE: Pick<Record<CanonicalPortSlug, PortPilotageDossier>, 'santa-barbara' | 'cabo-san-lucas' | 'zihuatanejo' | 'costa-rica' | 'panama-san-blas' | 'grand-cayman'>`

- [ ] **Step 1: Query OpenStreetMap Overpass API for real seamark lights, buoys & harbor entrances for Ports 1–6**

Run a one-off Node script against `https://overpass-api.de/api/interpreter` (for bounding boxes around Santa Barbara, Cabo San Lucas, Zihuatanejo, Golfito, Bahía Drake, Colón/Shelter Bay, Cayos Holandeses, and George Town Grand Cayman) to pull real surveyed `seamark:type` nodes (`light_major`, `light_minor`, `buoy_safe_water`, `buoy_lateral`, `harbour`, `anchorage`) with exact lat/lon, `seamark:light:character`, and `seamark:light:range`. Cross-check any sparse tropical reef passes against published World Port Index / sailing directions coordinates so zero points sit on dry land.

- [ ] **Step 2: Author `src/data/port-pilotage-pacific.ts`**

Author complete, technically rigorous `PortPilotageDossier` entries for all 6 Pacific & Western Caribbean milestones:
1. **`santa-barbara`** (1 approach: `sb-harbor` — Stearns Wharf / Breakwater sandspit shoaling, Channel Islands TSS, kelp mats, breakwater light `Fl G 4s`, SBA/USCG VHF 16/12/71, departure prep).
2. **`cabo-san-lucas`** (1 approach: `cabo-harbor` — Land's End / El Arco, Cabo Falso lighthouse, Roca Pelícano, cruise tender/panga traffic corridor, inner marina channel sandbar, Marina Cabo San Lucas API / TIP / FMM clearance, VHF 16/22A/88A).
3. **`zihuatanejo`** (1 approach: `zihua-bay` — Punta Garrobo lighthouse, Roca Negra reef off Las Gatas, Piedra Solitaria, outer bay swell wrap, Port Captain / INM clearance at downtown pier, VHF 16/22A).
4. **`costa-rica`** (2 approaches: `golfito-golfo-dulce` [primary customs/fuel/protected bay, Punta Banco, Cabo Matapalo swell refraction, Golfito inner bar/channel] + `bahia-drake` [outer roadstead anchorage, Isla del Caño rocks, shorebreak dinghy hazard]).
5. **`panama-san-blas`** (2 approaches: `shelter-bay-canal` [Cristóbal Breakwater entrance, commercial anchorage flats, Panama Canal Signal Station VHF 12, Shelter Bay Marina clearance/agent/admeasurer] + `san-blas-holandeses` [Cayos Holandeses western reef pass, daylight sun-overhead coral eyeballing, Guna Yala cruising fees]).
6. **`grand-cayman`** (1 approach: `george-town` — Hog Sty Bay, West Bay / Seven Mile cruise mooring field & coral heads, North Sound Main Channel draft caution for 7.0 ft keel, Port Security VHF 16, Customs/Immigration at George Town dock).

Each approach must include:
- Valid `chartCenter` and open-water `offshoreWeatherPoint` (3–8 NM seaward)
- 4–6 ordered open-water `approachWaypoints`
- 3–5 geo-located `hazards` (with realistic `radiusNm` where applicable, trigger condition, detail, mitigation)
- 2–4 verified `navaids` (lights/buoys with characteristic & range NM)
- 2–3 `bailoutHarbors`
- Full `hydrography`, `clearanceChecklist`, `portServices`, `navarea`, and `externalBriefingLinks` (NGA MSI NAVAREA XII/IV, Windy centered at port coords, Noonsite).

- [ ] **Step 3: Type-check `src/data/port-pilotage-pacific.ts`**

Run: `npx tsc --noEmit`
Expected: Exit code 0 (zero TypeScript errors).

- [ ] **Step 4: Commit Task 2**

```powershell
git add src/data/port-pilotage-pacific.ts
git commit -m "feat(pilotage): add verified nautical pilotage dossiers for Pacific and Western Caribbean ports"
```

---

## Task 3: OpenSeaMap-Verified Pilotage Datasets — Atlantic & Mediterranean (Ports 7–12) + Registry & Integrity Tests

**Files:**
- Create: `src/data/port-pilotage-atlantic.ts`
- Create: `src/data/port-pilotage.ts`
- Test: `tests/unit/port-pilotage.test.ts`

**Interfaces:**
- Consumes: `PortPilotageDossier` from `@/types/pilotage`, `PACIFIC_PORT_PILOTAGE` from `@/data/port-pilotage-pacific`, `CANONICAL_PORTS` from `@/data/ports`, `calculateDistanceNM` from `@/lib/voyage-math`
- Produces:
  - `PORT_PILOTAGE_BY_SLUG: Record<CanonicalPortSlug, PortPilotageDossier>`
  - `getPortPilotage(slug: CanonicalPortSlug): PortPilotageDossier`
  - `getPortApproach(slug: CanonicalPortSlug, approachId?: string): PortApproachPlan`

- [ ] **Step 1: Query OpenStreetMap Overpass API for real seamark lights, buoys & harbor entrances for Ports 7–12**

Run the Overpass query script for Exuma Cays (Highbourne Cay Cut, Warderick Wells, Staniel Cay), Bermuda (St. George's Town Cut, Kitchen Shoals, North Rock, St. David's Head), Horta Azores (Horta Breakwater, Ponta da Espalamaca, Pico Channel), Gibraltar (Europa Point, Algeciras Bay TSS, Ocean Village / Queensway Quay), Mallorca (Palma de Mallorca Bay, Porto Pi, Port de Sóller), and Amalfi/Salerno/Capri (Salerno Marina d'Arechi, Capo d'Orso, Amalfi harbor, Capri Marina Grande).

- [ ] **Step 2: Author `src/data/port-pilotage-atlantic.ts` and `src/data/port-pilotage.ts`**

Author complete `PortPilotageDossier` entries for Ports 7–12:
7. **`exuma-cays`** (2 approaches: `highbourne-cut` [Exuma Sound to Great Bahama Bank cut, 3–4 kt tidal rage against E swell, 7.0 ft draft timing on rising tide] + `warderick-staniel` [Exuma Park moorings, Big Rock Cut / Dotham Cut shallow bars]).
8. **`bermuda`** (1 approach: `st-georges-town-cut` — Bermuda Radio VHF 16/27 mandatory 30 NM call-in, Kitchen Shoals & North East Breakers reef shelf, St. David's Lighthouse, Town Cut narrow dredged channel, Ordnance Island Customs).
9. **`horta-azores`** (1 approach: `horta-faial` — Canal do Faial / Pico wind acceleration & ferry crossing, Ponta da Espalamaca light, outer breakwater surge, Horta Marina Reception / Policia Maritima / Schengen entry).
10. **`gibraltar`** (1 approach: `gibraltar-bay` — Strait of Gibraltar TSS & eastbound surface current, Tarifa Traffic VHF 10, Europa Point lighthouse, Iberian Orca shallow-shelf advisory, Queensway Quay / Ocean Village clearance).
11. **`mallorca`** (2 approaches: `palma-bay` [Cabo Blanco / Cala Figuera lights, Palma commercial ferry traffic, Club de Mar / Real Club Náutico / Marina Port de Mallorca fuel & haul-out] + `port-de-soller` [Tramuntana cliff katabatics, narrow harbor mouth NW swell closure, Punta sa Creu light]).
12. **`amalfi-italy`** (2 approaches: `salerno-amalfi` [Salerno Marina d'Arechi deep-water 49-ft berthing/fuel/services, Capo d'Orso light, Amalfi/Positano high-speed hydrofoil wash & Posidonia anchoring rules] + `capri-positano` [Capri Marina Grande tight ferry traffic, Faraglioni rocks, Punta Carena lighthouse]).

Create `src/data/port-pilotage.ts` exporting `PORT_PILOTAGE_BY_SLUG`, `getPortPilotage(slug)`, and `getPortApproach(slug, approachId)`.

- [ ] **Step 3: Write comprehensive integrity tests in `tests/unit/port-pilotage.test.ts`**

Assert across all 12 `CANONICAL_PORT_SLUGS`:
1. Every slug exists in `PORT_PILOTAGE_BY_SLUG` and `getPortPilotage(slug)` returns matching `slug`.
2. The 5 regional ports (`costa-rica`, `panama-san-blas`, `exuma-cays`, `mallorca`, `amalfi-italy`) each have `approaches.length === 2`; the other 7 ports have `approaches.length >= 1`.
3. Every approach has:
   - `>= 4` ordered `approachWaypoints`, `>= 2` `navaids`, `>= 3` `hazards` (and `>= 4` total hazards per port), `>= 2` `bailoutHarbors`
   - `minApproachDepthFt >= 8` (safe clearance for *Sur La Mer*'s 7.0 ft draft) OR explicitly flags `Daylight Only` / tidal-window note
   - Coordinate sanity: all waypoints, navaids, hazards, and `offshoreWeatherPoint` have valid lat/lon bounds (`-90..90`, `-180..180`); every approach waypoint and navaid lies within `35 NM` of its own `approach.chartCenter`; every `offshoreWeatherPoint` lies within `1–20 NM` of `approach.chartCenter`.
4. Every port has `>= 2` VHF channels, `>= 3` clearance checklist steps, non-empty `fuelDock` / `haulOutMaxTons`, and `>= 2` `externalBriefingLinks` starting with `https://`.
5. Running `partitionAnchoragesByRadius` + `generateApproachGpx` on every port's primary approach produces valid GPX 1.1 XML excluding distant `> 30 NM` en-route anchorages (explicitly verifying Bahías de Huatulco is excluded from Costa Rica GPX and Bahía Tortugas is excluded from Cabo GPX).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/port-pilotage.test.ts tests/unit/nautical-gpx.test.ts`
Expected: PASS (all assertions green).

- [ ] **Step 5: Commit Task 3**

```powershell
git add src/data/port-pilotage-atlantic.ts src/data/port-pilotage.ts tests/unit/port-pilotage.test.ts
git commit -m "feat(pilotage): add Atlantic/Med pilotage dossiers, registry, and 12-port integrity tests"
```

---

## Task 4: Cached Live Marine Weather Helper & `/api/marine-weather` Route

**Files:**
- Create: `src/lib/marine-weather.ts`
- Create: `src/app/api/marine-weather/route.ts`
- Test: `tests/unit/marine-weather-api.test.ts`

**Interfaces:**
- Consumes: `CANONICAL_PORT_SLUGS`, `CanonicalPortSlug` from `@/types/ports`; `getPortApproach` from `@/data/port-pilotage`; `LiveMarineWeatherResponse` from `@/types/pilotage`
- Produces:
  - `src/lib/marine-weather.ts`:
    - `metersToFeet(m: number | null | undefined): number | null`
    - `celsiusToFahrenheit(c: number | null | undefined): number | null`
    - `computeBarometerTrend(pressures: Array<number | null | undefined>): 'Rising' | 'Steady' | 'Falling'`
    - `normalizeOpenMeteoResponses(params: { slug: CanonicalPortSlug; approachId: string; pointLabel: string; lat: number; lon: number; marineJson: Record<string, unknown> | null; forecastJson: Record<string, unknown> | null }): LiveMarineWeatherResponse`
    - `createFallbackMarineWeather(params: { slug: CanonicalPortSlug; approachId: string; pointLabel: string; lat: number; lon: number; reason: string }): LiveMarineWeatherResponse`
  - `GET /api/marine-weather?slug=<slug>&approach=<approachId>` returning `LiveMarineWeatherResponse` (`status: 'live' | 'fallback'`), HTTP `400` on invalid slug/approach, `Cache-Control: public, s-maxage=900, stale-while-revalidate=1800`.

- [ ] **Step 1: Write the failing test in `tests/unit/marine-weather-api.test.ts`**

Test:
1. `metersToFeet(1.5)` -> `4.9` (`null` -> `null`), `celsiusToFahrenheit(26)` -> `78.8` (`null` -> `null`).
2. `computeBarometerTrend([1012.0, 1012.5, 1013.2, 1014.0])` -> `'Rising'`; `[1015.0, 1014.0, 1013.2, 1012.5]` -> `'Falling'`; `[1013.0, 1013.2, 1013.1, 1013.3]` -> `'Steady'`.
3. `normalizeOpenMeteoResponses` converts a realistic Open-Meteo marine + forecast payload into `status: 'live'` with wind kts/gusts/dir, swell ft/period/dir, pressure hPa + trend, SST °F/°C, and 12 downsampled 6-hour forecast blocks (72h). Also handles `null` marine fields gracefully without throwing.
4. `GET` handler from `src/app/api/marine-weather/route.ts`:
   - Rejects missing or unknown `slug` (e.g., `?slug=invalid-port`) with HTTP `400`.
   - Rejects unknown `approach` ID for a valid slug with HTTP `400`.
   - When mocked `global.fetch` returns valid Open-Meteo JSON, returns HTTP `200` with `status: 'live'` and `Cache-Control` containing `s-maxage=900`.
   - When mocked `global.fetch` throws a network/timeout error, returns HTTP `200` with `status: 'fallback'` and non-empty `fallbackReason`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/marine-weather-api.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/lib/marine-weather.ts` and `src/app/api/marine-weather/route.ts`**

Implement unit helpers, barometer 3h trend (`>= +1.2 hPa` Rising, `<= -1.2 hPa` Falling, else Steady), 6-hour synoptic downsampling across 72h, strict slug/approach validation (zero arbitrary lat/lon proxying), parallel Open-Meteo Marine + Forecast fetches with `AbortSignal.timeout(5000)` and `next: { revalidate: 900 }`, and graceful fallback handling.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/marine-weather-api.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit Task 4**

```powershell
git add src/lib/marine-weather.ts src/app/api/marine-weather/route.ts tests/unit/marine-weather-api.test.ts
git commit -m "feat(api): add cached Open-Meteo marine weather route with fallback handling"
```

---

## Task 5: Interactive Nautical Chartplotter (`PortNauticalChart.tsx`) & Live Marine Telemetry (`LiveMarineStrip.tsx`)

**Files:**
- Create: `src/components/ports/PortNauticalChart.tsx`
- Create: `src/components/ports/LiveMarineStrip.tsx`

**Interfaces:**
- `PortNauticalChart` props:
  ```ts
  export type ChartSelectedFeature =
    | { kind: 'waypoint'; id: string }
    | { kind: 'hazard'; id: string }
    | { kind: 'navaid'; id: string }
    | { kind: 'bailout'; id: string }
    | { kind: 'anchorage'; name: string };

  export interface PortNauticalChartProps {
    port: CanonicalPort;
    pilotage: PortPilotageDossier;
    activeApproach: PortApproachPlan;
    onSelectApproach: (approachId: string) => void;
    selectedFeature: ChartSelectedFeature | null;
    onSelectFeature: (feature: ChartSelectedFeature | null) => void;
    onExportGpx: () => void;
  }
  ```
- `LiveMarineStrip` props:
  ```ts
  export interface LiveMarineStripProps {
    port: CanonicalPort;
    approach: PortApproachPlan;
  }
  ```

- [ ] **Step 1: Build `src/components/ports/PortNauticalChart.tsx`**

Implement the MapLibre GL JS nautical chartplotter following `DESIGN.md`:
- Lazy-mount via `IntersectionObserver` (`rootMargin: '260px'`) and check `hasWebGL2Support()` — if WebGL2 is unavailable, render a clean sunlit vellum waypoint & hazard coordinate table fallback instead of returning null or throwing.
- Top Chartroom Control Bar (`#09384E`):
  - If `pilotage.approaches.length > 1`, show selectable approach tabs (`activeApproach.id`).
  - Instant basemap switcher (`Nautical Bathymetry` vs `Satellite`) toggling `NAUTICAL_LAYER_IDS` visibility without recreating the map.
  - `Seamarks` toggle (OpenSeaMap buoys/lights, default ON) + layer filter chips (`Approach`, `Hazards`, `Lights`, `Bailouts`, `Local Coves`, and opt-in `En-Route` when `enRoute.length > 0`).
- MapLibre GeoJSON sources & layers updated cleanly when `activeApproach` or layer toggles change:
  - `approach-track` (solid pelagic/coral line + waypoint circles/labels)
  - `hazard-zones` (semi-transparent polygons built with `buildHazardCirclePolygon` for hazards with `radiusNm`) + clickable severity-coded hazard pins (`critical`: `#D84F29`, `caution`: `#B08B4B`, `advisory`: `#1B576E`)
  - `navaid-lights` (distinct brass/amber beacon markers)
  - `bailout-coves` (reef emerald `#1B7A5E` markers)
  - `local-anchorages` (from `partitionAnchoragesByRadius`, `<= 30 NM`) and optional `enroute-anchorages` (`> 30 NM`)
- Bidirectional sync: when `selectedFeature` changes (from clicking a hazard card below or a waypoint row), `map.flyTo` smoothly to that feature's coordinates (`zoom: 13.5`) and display its full details in the right-hand **Feature Inspector & Waypoint Sheet** (bearing `°T`, leg NM, cumulative NM, DDM coordinates via `formatDDM`, depth vs. 7.0 ft draft).
- Camera controls (`Fit Approach`, `Reset View`) + footer bar with **Chart Datum WGS-84**, **Planning-Only Disclaimer**, and **Download GPX 1.1** button.

- [ ] **Step 2: Build `src/components/ports/LiveMarineStrip.tsx`**

Implement the live marine weather telemetry card:
- Fetches `/api/marine-weather?slug=${port.slug}&approach=${approach.id}` on mount / approach change with an `AbortController`.
- Explicitly contrasts **"Live Offshore Conditions Today"** (showing `approach.offshoreWeatherPoint.label` + timestamp) vs. **"Planned Window Climatology (`port.arrivalWindow`)"** so sailors never confuse current season with voyage season.
- Displays tabular monospace instruments: Wind (kts + gusts + compass dir), Swell (ft + period s + dir), Combined Waves (ft), Barometer (hPa + Rising/Steady/Falling badge), Sea Surface Temp (°F / °C), plus a compact 72-hour 6-hour synoptic mini-strip (time, wind kts, swell ft).
- Graceful loading skeleton and clean climatology-fallback banner if `status === 'fallback'` or fetch fails.

- [ ] **Step 3: Type-check & verify build of new components**

Run: `npx tsc --noEmit`
Expected: Exit code 0.

- [ ] **Step 4: Commit Task 5**

```powershell
git add src/components/ports/PortNauticalChart.tsx src/components/ports/LiveMarineStrip.tsx
git commit -m "feat(ports): add interactive MapLibre nautical chartplotter and live marine telemetry strip"
```

---

## Task 6: Interactive Jeanneau 49 Polar & Seasonal Passage Workbench

**Files:**
- Modify: `src/components/ports/SailPolarMiniSVG.tsx`
- Create: `src/components/ports/PassagePolarWorkbench.tsx`

**Interfaces:**
- Consumes: `SAILOR_PASSAGES` from `@/data/sailor-passages`; `evaluatePassageSeason`, `MONTH_SHORT`, `MONTH_FULL` from `@/lib/passage-planner`; `interpolatePolarSpeed` from `@/lib/polar-math`
- Produces:
  - Upgraded `SailPolarMiniSVG` (backwards-compatible props, plus optional `twsKts?: number` and `heelAngleDeg?: number`, plotting the true Jeanneau 49 curve sampled from `interpolatePolarSpeed(twa, twsKts)` across 40°–180° instead of hardcoded points)
  - `PassagePolarWorkbench({ port }: { port: CanonicalPort })`

- [ ] **Step 1: Upgrade `src/components/ports/SailPolarMiniSVG.tsx` to use real `polar-math.ts` interpolation**

Keep all existing props backwards-compatible so any other caller continues working unchanged. Add optional `twsKts?: number` (default `18`) and `heelAngleDeg?: number`. Generate the polar envelope dynamically by sampling `interpolatePolarSpeed(twa, twsKts)` at `[40, 45, 55, 65, 80, 90, 110, 125, 140, 155, 170, 180]`, and compute `estimatedSpeed` via `interpolatePolarSpeed(polarTwa, twsKts)` when `targetSpeedKts` is not explicitly supplied.

- [ ] **Step 2: Create `src/components/ports/PassagePolarWorkbench.tsx`**

Implement the interactive passage & departure-window planner:
- Resolve `passage` from `SAILOR_PASSAGES`:
  - If `port.slug === 'santa-barbara'`, use `SAILOR_PASSAGES[0]` (`sb-to-cabo`) badged *"Outbound Departure Leg: Santa Barbara → Cabo"*.
  - Otherwise find `SAILOR_PASSAGES.find(p => p.joinPortSlug === port.slug)`.
- Interactive state:
  - `selectedMonth` (defaults to `passage.plannedMonthIndex`) — 12-month clickable bar color-coded by `verdict` (`optimal` reef emerald, `shoulder` coastal teal, `caution` burnished brass, `avoid` signal coral) with planned voyage month highlighted.
  - `windShiftDeg` slider (`-45°` to `+45°`, step `5°`) and `windDeltaKts` slider (`-8` to `+12 kts`, step `2 kts`) + Reset button.
- Compute `evaluated = evaluatePassageSeason(passage, selectedMonth, windShiftDeg, windDeltaKts)` and display:
  - Tabular telemetry: True Course, Wind Dir/Speed, TWA & Tack, Polar Speed (Vb), SOG (with `passage.currentAssistKts`), Est. 24h Run (NM), Est. Passage Days, Heel Angle (°), Storm Risk %, Optimal Jeanneau 49 Sail Plan, and Seasonal Note.
  - Live-synced `SailPolarMiniSVG` on the right receiving `polarTwa={evaluated.twa}`, `twsKts={evaluated.avgWindKts}`, `targetSpeedKts={evaluated.polarSpeedKts}`, `heelAngleDeg={evaluated.heelAngleDeg}`.
  - Multi-Stretch Hop Breakdown (`passage.stretches`: hop label, NM, days, character badge, routing note) and Watch Rhythm (`passage.watchRhythm`).

- [ ] **Step 3: Type-check & run existing polar + passage planner tests**

Run: `npx tsc --noEmit; npx vitest run tests/unit/polar-math.test.ts tests/unit/passage-planner.test.ts`
Expected: Exit code 0 and all tests PASS.

- [ ] **Step 4: Commit Task 6**

```powershell
git add src/components/ports/SailPolarMiniSVG.tsx src/components/ports/PassagePolarWorkbench.tsx
git commit -m "feat(ports): wire live Jeanneau 49 polar and seasonal passage planner into sailor tab"
```

---

## Task 7: Pilotage/Clearance Dossier, `SailorDossier.tsx` Assembly & Full End-to-End Verification

**Files:**
- Create: `src/components/ports/PilotageAndClearance.tsx`
- Modify: `src/components/ports/SailorDossier.tsx`

**Interfaces:**
- Consumes: `getPortPilotage` from `@/data/port-pilotage`; `generateApproachGpx`, `getApproachGpxFilename`, `partitionAnchoragesByRadius`, `formatDDM` from `@/lib/nautical-gpx`; `PortNauticalChart`, `LiveMarineStrip`, `PassagePolarWorkbench`
- Produces: Complete upgraded `SailorDossier({ port }: { port: CanonicalPort })`

- [ ] **Step 1: Create `src/components/ports/PilotageAndClearance.tsx`**

Implement sections [5] and [6] from the spec:
- **Geo-Located Navigational Hazards Grid:** Each hazard from `activeApproach.hazards` rendered as an interactive button/card with severity badge (`CRITICAL` coral, `CAUTION` brass, `ADVISORY` teal), category label, DDM coordinates, trigger condition, detail, mitigation, and *"Inspect on Chart"* action that calls `onSelectFeature({ kind: 'hazard', id: hazard.id })` and scrolls/flies the chart to it.
- **Approach Hydrography, VHF & Bailout Refuges:**
  - VHF channel working table (`pilotage.hydrography.vhfChannels`)
  - Night-entry verdict & notes, Min Approach Depth vs. *Sur La Mer* 7.0 ft draft clearance calculation (`minApproachDepthFt - 7` ft under-keel clearance), Tidal Range, Currents, Swell Exposure
  - Clickable Bailout Harbors (`activeApproach.bailoutHarbors`, synced to chart) + preserved Skipper's Offshore Pro-Tip (`port.sailorDossier.skipperProTip`)
- **Clearance, Immigration & Zarpe/TIP Checklist (`pilotage.clearanceChecklist`):**
  - Port of entry, office hours, required documents pill list, numbered step-by-step check-in sequence, fees/timing, and customs/Schengen gotchas box.
- **Bunkering, Haul-Out, Repair & Pre-Departure Briefing (`pilotage.portServices` + `pilotage.externalBriefingLinks`):**
  - High-flow diesel & potable water quality (referencing 360 L diesel / 700 L water tanks), haul-out travelift max tons, repair capabilities, chandlery/provisioning, medical/emergency contact notes, and outbound briefing buttons (`NAVAREA Warnings ↗`, `Windy Live ↗`, `Noonsite Customs ↗`).

- [ ] **Step 2: Assemble `src/components/ports/SailorDossier.tsx`**

Refactor `SailorDossier.tsx` to coordinate the full Sailor Technical Chartroom:
- Resolve `pilotage = getPortPilotage(port.slug)`.
- Manage `activeApproachId` (resetting to `pilotage.approaches[0].id` when `port.slug` changes) and `selectedFeature: ChartSelectedFeature | null` (resetting to `null` when approach changes).
- Implement `handleExportGpx()` using `partitionAnchoragesByRadius` + `generateApproachGpx` + browser Blob download (`getApproachGpxFilename`).
- Render in exact spec order:
  1. **Approach & Passage Command Bar** (`#09384E` pelagic navy instrument bar: Leg NM, Night-Entry Verdict, Min Approach Depth vs. 7.0 ft draft, Primary VHF, NAVAREA badge, 1-click Export Approach GPX button, quick Windy/NAVAREA links).
  2. **`PortNauticalChart`** (with ref so clicking *"Inspect on Chart"* on a hazard card below smoothly brings the chart into view and flies to the hazard).
  3. **`LiveMarineStrip`** (live Open-Meteo marine conditions vs. planned seasonal window).
  4. **`PassagePolarWorkbench`** (interactive Jeanneau 49 polar & 12-month passage planner).
  5. **`PilotageAndClearance`** (geo-located hazards, VHF/hydrography/bailouts, clearance checklist, services/repairs).
  6. **Watchstander Berth CTA Banner** (preserved pelagic navy CTA linking to `/join?port=${port.slug}`).

- [ ] **Step 3: Run full automated test suite and production Next.js build**

Run:
```powershell
npm test; if ($LASTEXITCODE -eq 0) { npm run build }
```
Expected: All existing 141+ Vitest tests and all new pilotage/GPX/marine-weather tests PASS, and `npm run build` completes with zero TypeScript or Next.js errors.

- [ ] **Step 4: Live browser verification on local dev server**

Start local dev server (`npm run dev`), open `/ports/cabo-san-lucas?tab=sailor`, `/ports/panama-san-blas?tab=sailor` (multi-approach), and `/ports/santa-barbara?tab=sailor` (origin port) in the browser subagent, and verify:
- Nautical Ocean Bathymetry + OpenSeaMap Seamarks + custom approach/hazard overlays render cleanly with zero console errors.
- Toggling Satellite view, Seamarks, and Approach tabs (Shelter Bay vs. San Blas) updates the chart cleanly.
- Clicking a hazard card flies the chart and updates the Feature Inspector.
- Live Marine Strip loads real Open-Meteo data (or displays clean fallback).
- Interactive polar month/wind sliders update Vb, SOG, ETA, and SVG vector live.
- Mobile viewport layout has zero horizontal overflow.

- [ ] **Step 5: Commit Task 7**

```powershell
git add src/components/ports/PilotageAndClearance.tsx src/components/ports/SailorDossier.tsx
git commit -m "feat(ports): launch full Sailor Technical Chartroom and Passage Workbench across all 12 ports"
```
