# Sailor Technical Chartroom & Passage Workbench Design

**Date:** 2026-12-21  
**Route Scope:** `/ports/[slug]?tab=sailor` (and the Sailor Technical Dossier section in the default `?tab=all` view) across all 12 canonical ports  
**Vessel Context:** *S/V Sur La Mer* — Jeanneau Sun Odyssey 49 (LOA 49.1 ft, Draft 7.0 ft / 2.15 m, Air Draft ~64 ft, Fuel 360 L, Fresh Water 700 L)

---

## 1. Intent & Why

Today, the Guest Guide (`FamilyVisitorGuide.tsx`, 836 lines) and Anchorage Explorer (`PortCoveExplorer.tsx` + `LegAnchoragesShowcase.tsx`) give visiting friends and families deep, interactive, location-specific richness. By contrast, the Sailor Technical Dossier (`SailorDossier.tsx`, 176 lines) is a lightweight summary: 3 static stat tiles, a small non-interactive SVG polar using hardcoded curve points, 3 plain-text hazard bullets, and two short paragraphs on customs and fuel.

The goal of this project is to upgrade `/ports/[slug]?tab=sailor` into a **genuine technical passage-planning and approach-briefing workbench** for the skipper and offshore watchstanders. A bluewater sailor landing on Cabo San Lucas (or any of the 12 milestones) should be able to inspect real nautical chart layers and bathymetry, click geo-located hazards and lights directly on the approach chart, export approach waypoints as a GPX file for OpenCPN/Navionics/B&G, evaluate the Jeanneau 49 polar & departure window across 12 months, check live local wind/swell/barometer conditions alongside planned seasonal climatology, and walk through actionable pilotage, clearance, and bunkering protocols.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Interactive Nautical Chartplotter on Every Port:** Render a MapLibre GL JS nautical chart combining Esri Ocean Bathymetry, Esri Satellite (toggleable for reef/breakwater inspection), and OpenSeaMap Seamarks (buoys, lighthouses, harbor marks, traffic separation schemes), overlaid with curated per-port approach tracks, waypoints, geo-referenced hazards, key lights/navaids, and bailout anchorages.
2. **Plotter-Ready Waypoint Export:** Provide 1-click **GPX 1.1 export** (`<wpt>` + `<rte>`) for each port's approach waypoints and safe entry track, plus a tabular waypoint/bearing/distance sheet (in NM and °T) that can be copied or cross-checked at the nav station.
3. **Interactive Polar & Seasonal Passage Planner:** Wire the existing `polar-math.ts` and `SAILOR_PASSAGES` datasets directly into `?tab=sailor` so sailors can scrub departure month, wind shift, and wind speed delta to inspect Jeanneau 49 polar speed, SOG (with current assist), daily run NM, ETA, heel angle, sail trim, 12-month storm risk, and multi-stretch leg hops.
4. **Live Marine Telemetry Clearly Separated from Climatology:** Surface live & 72-hour forecast conditions (wind kts/gusts/direction, swell height/period/direction, combined wave height, sea surface temp, barometric pressure) via a cached `/api/marine-weather` route backed by Open-Meteo Marine & Forecast APIs, explicitly badged as *"Live Conditions Today"* vs. *"Planned Voyage Window Climatology"* with graceful offline fallback.
5. **Actionable Offshore Pilotage, Clearance & Services Dossier:** Replace vague single-paragraph summaries with structured VHF watch channels, daylight vs. night-entry verdicts, tidal/current & swell-surge notes, step-by-step customs/immigration/Zarpe/TIP checklists, haul-out/fuel/water/rigging capabilities, and direct outbound pre-departure links (NGA NAVAREA warnings, Windy, PredictWind/PassageWeather).
6. **Consistent Coverage Across All 12 Canonical Ports:** Author structured chart & pilotage dossiers for all 12 ports (`santa-barbara`, `cabo-san-lucas`, `zihuatanejo`, `costa-rica`, `panama-san-blas`, `grand-cayman`, `exuma-cays`, `bermuda`, `horta-azores`, `gibraltar`, `mallorca`, `amalfi-italy`) with zero missing ports or placeholder stubs.

### Non-Goals
- Replacing certified primary electronic navigational charts (ENC/Navionics/C-MAP). Every chart view carries an unambiguous planning-only disclaimer.
- Integrating paid/API-key map or chart providers (Navionics API, C-MAP, Mapbox, Windy commercial keys).
- Relying on the NGA Maritime Safety Information live REST API (verified during recon to return HTTP 503 intermittently; we link to NGA MSI directly instead of making it a runtime dependency).
- Altering existing routes, guest guides (`FamilyVisitorGuide.tsx`), anchorage showcase (`LegAnchoragesShowcase.tsx`), `/passages`, `/yacht`, `/playbook`, or `/join` flows.

### Anti-Goals (What Would Make This a Failure)
- **Fake or ungrounded coordinates:** Waypoints plotted on dry land, hazards thousands of miles away from the approach, or fabricated buoy coordinates that contradict OpenSeaMap/real geography.
- **Confusing live weather with voyage-season weather:** Showing December cold-front wind in Palma without clearly distinguishing "Live Today" from "Planned July 2028 Climatology."
- **Dark-mode radar bloat:** Breaking the site's *Sunlit Hydrographic Chartroom* design language (`DESIGN.md`: `#F2F4E7` sailcloth ground, `#FAFBF4` vellum cards, `#09384E` pelagic navy telemetry bands, `#B08B4B` brass rules, `#D84F29` signal coral strictly for critical alerts & primary CTAs).
- **Regression in performance or test suite:** Breaking SSR/static build, WebGL fallback, or any of the existing Vitest tests.

---

## 3. Constraints

- **Stack:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS 3, MapLibre GL JS (`^6.23.1`), Lucide icons, Vitest.
- **Zero Paid API Keys:** All map tiles and weather APIs must work out-of-the-box with zero secret env vars:
  - `https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}` (verified 200 OK)
  - `https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Reference/MapServer/tile/{z}/{y}/{x}` (verified 200 OK)
  - `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}` (already in `src/lib/maplibre-style.ts`)
  - `https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png` (verified 200 OK with real seamarks across Pacific, Atlantic, and Med ports)
  - `https://marine-api.open-meteo.com/v1/marine` & `https://api.open-meteo.com/v1/forecast` (verified 200 OK)
- **WebGL Graceful Fallback:** On browsers/devices without WebGL2 (or during SSR/unit tests), the chartplotter must degrade cleanly to a static waypoint & hazard coordinate table without throwing or breaking the page.
- **Dual-Tab Rendering:** `SailorDossier` renders both on `/ports/[slug]?tab=sailor` (focused view) and inside `/ports/[slug]` (`tab=all`, stacked below Anchorages). Therefore, the MapLibre chart must lazy-mount via `IntersectionObserver` (matching `PortCoveExplorer.tsx`) so two WebGL maps don't compete unnecessarily when scrolling `tab=all`, and it must clean up its WebGL context cleanly on unmount.
- **Existing Data Contract:** Keep `CanonicalPort.sailorDossier` backwards-compatible so existing `ports-data.test.ts` and any other consumers remain green; layer the richer per-port technical dataset in dedicated `src/data/port-pilotage-*.ts` files (mirroring `src/data/port-lifestyle-*.ts`).

---

## 4. Approaches Considered

### Approach 1 — Full Offshore Chartroom & Passage Workbench (All 12 Ports) **[CHOSEN]**
Build the full interactive MapLibre nautical chartplotter (Ocean Bathymetry + Satellite toggle + OpenSeaMap Seamarks + curated GeoJSON approach tracks, hazards, lights, and bailouts + GPX export), cached `/api/marine-weather` live + 72h telemetry strip, interactive `polar-math.ts` / `SAILOR_PASSAGES` passage & departure-window planner, and structured pilotage/clearance/bunkering dossier across all 12 ports.
- **Why chosen:** Delivers genuine offshore passage-planning utility consistently across every milestone on the voyage, matching the depth already established on the Guest Guide tab.

### Approach 2 — Offline-First Digital Pilot Book (No Live Weather API)
Same interactive nautical chartplotter, GPX export, and structured technical pilotage across all 12 ports, without live Open-Meteo weather/swell fetching.
- **Trade-off rejected:** Eliminates live wind/swell/barometer situational awareness useful during actual pre-departure prep and harbor approach checks.

### Approach 3 — Cabo-First Deep Prototype, Then Scale to All 12
Build the full workbench with deep charted data only for Cabo San Lucas (and Santa Barbara) first, leaving the remaining 10 ports on auto-plotted fallbacks until a second pass.
- **Trade-off rejected:** User chose to go straight to full 12-port technical coverage in one cohesive build.

---

## 5. System Architecture & Component Design

### 5.1 Visual Hierarchy & Page Flow (`SailorDossier.tsx`)

```
+-------------------------------------------------------------------------+
| [1] APPROACH & PASSAGE COMMAND BAR (Pelagic Navy #09384E)               |
|  Leg NM | Inbound Bearing | Night Entry Verdict | VHF Working | Draft   |
|  [Export Approach GPX]  [NAVAREA Warnings ↗]  [Windy Live ↗]            |
+-------------------------------------------------------------------------+
| [2] INTERACTIVE NAUTICAL CHARTPLOTTER (PortNauticalChart.tsx)           |
|  Top Bar: [Ocean Bathymetry | 3D Satellite]  [Seamarks ON/OFF]          |
|           Layer Chips: [Approach Track] [Hazards] [Lights] [Bailouts]   |
|  +------------------------------------------------+-------------------+ |
|  | MapLibre GL Canvas (h-[440px] sm:h-[520px])    | Active Feature    | |
|  | - Esri Ocean Base + Reference / Satellite      | Inspector Panel   | |
|  | - OpenSeaMap Seamarks raster overlay           | (click any hazard,| |
|  | - Approach Route Line + Bearing Labels         |  waypoint, light, | |
|  | - Color-coded Hazard Zones / Markers           |  or bailout cove) | |
|  | - Lighthouses (flash char + NM range)          |                   | |
|  | - Fit Approach / Fit Harbor / Zoom controls    | + Waypoint Table  | |
|  +------------------------------------------------+-------------------+ |
|  Footer: Planning-only nav disclaimer + Chart Datum WGS-84 + GPX button |
+-------------------------------------------------------------------------+
| [3] LIVE MARINE CONDITIONS vs. PLANNED WINDOW (LiveMarineStrip.tsx)     |
|  Left: LIVE TODAY (Open-Meteo cached 15m)         Right: 72h Trend Mini |
|  Wind kts/gust/dir | Swell ft/sec/dir | Baro hPa | SST °F | 72h spark   |
+-------------------------------------------------------------------------+
| [4] JEANNEAU 49 PASSAGE & POLAR PLANNER (PassagePolarWorkbench.tsx)     |
|  Left (7 cols):                                   Right (5 cols):       |
|  - 12-Month Window Strip (clickable months)       - Interactive Polar   |
|  - Wind Shift (°) & Wind Delta (kts) scrubbers      SVG driven by real  |
|  - Real Polar Vb, SOG (+current), Daily NM, ETA,    polar-math.ts       |
|    Heel °, Optimal Sail Plan, Storm Risk %        - Dynamic TWA vector  |
|  - Multi-Stretch Hop Breakdown (SAILOR_PASSAGES)    & target speed      |
+-------------------------------------------------------------------------+
| [5] NAVIGATIONAL HAZARDS & APPROACH PILOTAGE MATRIX                     |
|  - Clickable Hazard Cards (synced to Chart: clicking flies chart there) |
|    Severity badge (Critical / Caution / Advisory), Lat/Lon, Min Depth,  |
|    Trigger Condition, Mitigation                                        |
|  - Approach & Pilotage Protocol (VHF, Tidal Range, Currents, Holding,   |
|    Night Entry, Bailout Harbors, Skipper Pro-Tip)                       |
+-------------------------------------------------------------------------+
| [6] CLEARANCE CHECKLIST & TECHNICAL PORT SERVICES                       |
|  Left: Customs / Immigration / Zarpe / TIP Step-by-Step Checklist       |
|  Right: Bunkering (Diesel/Water), Haul-Out / Travelift, Rigging/Engine  |
|         Repair, Chandlery & Provisioning, Pre-Departure Weather Links   |
+-------------------------------------------------------------------------+
| [7] WATCHSTANDER BERTH CTA BANNER (Preserved pelagic navy CTA to /join) |
+-------------------------------------------------------------------------+
```

### 5.2 Key Technical Decisions (Our Engineering Calls)

1. **Authoritative Coordinate Verification & Planning-Only GPX Standard *(Builder-Check Call)*:**
   - Every harbor entrance waypoint, light/navaid coordinate, flash characteristic, and range across all 12 ports will be verified during authoring against live **OpenStreetMap / OpenSeaMap seamark data** (Overpass API) and published pilot-book / World Port Index references — never guessed from memory.
   - Approach tracks will follow verifiable open water clear of breakwaters/reefs (cross-checked visually on Esri Satellite + OpenSeaMap tiles during QA).
   - Every exported GPX 1.1 file embeds an explicit `<metadata><desc>` disclaimer (*"Planning reference waypoints only — verify every waypoint, depth, and active Notice to Mariners against official ENC/Navionics before navigating"*) alongside the chart footer disclaimer.

2. **Multi-Approach Support for the 5 Regional / Multi-Harbor Ports *(Builder-Check Call)*:**
   - Five canonical ports span multi-harbor regions (15–70+ NM) where the customs/fuel port of entry differs from the headline cruising anchorage. Rather than forcing a single mismatched harbor, `PortPilotageDossier` supports `approaches: PortApproachPlan[]`:
     - **Single-harbor ports (7):** `santa-barbara`, `cabo-san-lucas`, `zihuatanejo`, `grand-cayman`, `bermuda`, `horta-azores`, `gibraltar` have 1 primary `PortApproachPlan`.
     - **Regional multi-harbor ports (5):** have 2 selectable `PortApproachPlan` tabs right in the chartplotter header (each with its own `chartCenter`, `offshoreWeatherPoint`, `approachWaypoints`, local `hazards`/`navaids`, and per-approach GPX export):
       - `costa-rica`: **Golfito / Golfo Dulce** (primary port of entry, customs & fuel) + **Bahía Drake** (outer roadstead anchorage)
       - `panama-san-blas`: **Shelter Bay / Colón Breakwater** (Canal staging, customs & fuel) + **San Blas — Cayos Holandeses** (reef pass anchorage)
       - `exuma-cays`: **Highbourne Cay & Bank Cut** (primary northern entry) + **Warderick Wells / Staniel Cay** (central park cuts)
       - `mallorca`: **Palma de Mallorca Bay** (primary port of entry, fuel & services) + **Port de Sóller** (NW coast refuge)
       - `amalfi-italy`: **Salerno / Marina d'Arechi & Amalfi Coast** (49-ft berthing, fuel & clearance) + **Capri Marina Grande & Positano** (island/roadstead approach)

3. **Separating Local Harbor Anchorages from Distant En-Route Stops *(Builder-Check Call)*:**
   - In `src/data/ports.ts`, `port.anchorages` mixes local coves with en-route staging stops 100–845 NM away (e.g., Bahía Tortugas 396 NM north of Cabo, Bahías de Huatulco 845 NM from Costa Rica).
   - The chartplotter and GPX exporter classify `port.anchorages` dynamically by great-circle distance from the active `PortApproachPlan.chartCenter`:
     - **Local Anchorages (`<= 30 NM`):** Plotted on the chart by default, included in `Fit Approach` bounds, and exported as `<wpt>` entries in the local approach GPX.
     - **En-Route Leg Stops (`> 30 NM`):** Placed in a separate opt-in chart layer (`En-Route Stops`, OFF by default), excluded from `Fit Approach` bounds, and excluded from the local approach GPX so distant stops never pollute a harbor approach file.

4. **MapLibre Nautical Style (`src/lib/maplibre-style.ts`):**
   - Add `createNauticalChartStyle(options)` alongside the existing `createSatelliteGlobeStyle`.
   - Include three raster sources inside a single MapLibre style so switching between **Nautical Bathymetry** (`World_Ocean_Base` + `World_Ocean_Reference`) and **Satellite** (`World_Imagery`) happens instantaneously via `setLayoutProperty(..., 'visibility', ...)` without destroying/recreating the map instance or losing user zoom/selection state.
   - Layer **OpenSeaMap Seamarks** (`https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png`, `minzoom: 6`, `maxzoom: 18`) above both basemaps with a live ON/OFF toggle (default ON).
   - Render custom GeoJSON layers on top of seamarks:
     - `approach-track` (solid/dashed pelagic/coral line with directional arrows + waypoint dots)
     - `hazard-zones` (semi-transparent hatched/filled polygons or circular danger buffers for shoals, reefs, gap-wind funnels, TSS zones) + `hazard-points` (color-coded by severity: Critical `#D84F29`, Caution `#B08B4B`, Advisory `#1B576E`)
     - `navaid-lights` (distinct light/beacon markers showing light sector/characteristic on click)
     - `bailout-coves` (emerald refuge markers)
     - `port-anchorages` (local `<= 30 NM` anchorages from `port.anchorages`, plus optional `En-Route Stops` toggle for `> 30 NM`)
   - Bidirectional sync: clicking a hazard card or waypoint row in the table flies the chart smoothly to that feature and highlights it; clicking a feature on the chart opens it in the right-hand Inspector Panel.

5. **Waypoint Math & GPX 1.1 Exporter (`src/lib/nautical-gpx.ts`):**
   - Pure TypeScript utility (no external XML library needed) with unit tests:
     - Computes great-circle leg distances (NM) and initial true bearings (`000°T–359°T`) between consecutive `approachWaypoints` using Haversine / forward azimuth math.
     - Generates standards-compliant **GPX 1.1** XML (`<gpx version="1.1" creator="S/V Sur La Mer">`) for the active `PortApproachPlan`, containing:
       - `<metadata>` with name, timestamp, and planning-only navigation disclaimer.
       - `<wpt>` elements for the active approach waypoints, local (`<= 30 NM`) anchorages, hazards (with `<sym>Danger</sym>` / `<cmt>`), and bailout coves.
       - `<rte>` containing `<rtept>` entries for the active safe approach track in order.
     - Escapes XML special characters properly and downloads cleanly as `sur-la-mer-<slug>-<approachId>-approach.gpx`.
     - Provides decimal-degree-to-DDM (`22°52.80'N, 109°54.60'W`) formatter since offshore sailors read Degrees & Decimal Minutes (`DD° MM.mm'`) on chartplotters and VHF.

6. **Cached Live Marine Weather API (`src/app/api/marine-weather/route.ts`):**
   - Accepts `?slug=<canonicalPortSlug>&approach=<approachId>` (validates strictly against `CANONICAL_PORT_SLUGS` and known approach IDs so it cannot be abused as an open SSRF/proxy endpoint for arbitrary coordinates!).
   - Resolves coordinates from the selected `PortApproachPlan.offshoreWeatherPoint` (placed 3–8 NM seaward of the harbor entrance so Open-Meteo Marine always hits a valid open-water grid cell).
   - Fetches in parallel from Open-Meteo with a 5-second `AbortSignal.timeout(5000)`:
     - Marine API (`marine-api.open-meteo.com/v1/marine`): current + 72h hourly `wave_height`, `wave_direction`, `wave_period`, `swell_wave_height`, `swell_wave_direction`, `swell_wave_period`, `sea_surface_temperature`.
     - Forecast API (`api.open-meteo.com/v1/forecast`): current + 72h hourly `wind_speed_10m`, `wind_direction_10m`, `wind_gusts_10m`, `pressure_msl` (`wind_speed_unit=kn`).
   - Uses `next: { revalidate: 900 }` (15-minute server-side cache) + `Cache-Control: public, s-maxage=900, stale-while-revalidate=1800`.
   - Converts metric wave heights (`m` -> `ft`) and temperatures (`°C` -> `°F` alongside `°C`), computes 3-hour barometer trend (`Rising` / `Steady` / `Falling`), and downsamples 72h forecast to 6-hour synoptic blocks (12 points) for a clean compact forecast strip.
   - If Open-Meteo times out or fails (or returns partial ocean data near inland bays), returns HTTP 200 with `{ status: 'fallback', ... }` or partial fields so the UI gracefully displays *"Live buoy/model feed temporarily unavailable — showing seasonal climatology"* without console errors.

7. **Passage Mapping for All 12 Ports:**
   - Ports `02` through `12` map to their **inbound** `SailorPassage` via `SAILOR_PASSAGES.find(p => p.joinPortSlug === port.slug)` (e.g., `cabo-san-lucas` -> `sb-to-cabo`, Leg 1).
   - Port `01` (`santa-barbara`, expedition origin) maps to its **outbound departure** leg (`sb-to-cabo`, Leg 1) labeled *"Departure Leg Preview: Santa Barbara → Cabo"*.
   - `SailPolarMiniSVG.tsx` is upgraded (or paired with an interactive wrapper inside `PassagePolarWorkbench.tsx`) to compute its polar envelope directly from `JEANNEAU_49_POLARS` / `interpolatePolarSpeed()` in `src/lib/polar-math.ts` instead of hardcoded points, reacting live as the sailor selects a month or adjusts wind speed/shift.

---

## 6. Structured Data Model (`src/types/pilotage.ts` & `src/data/port-pilotage-*.ts`)

Mirroring the clean split used in `port-lifestyle-pacific.ts` and `port-lifestyle-atlantic.ts`, author:
- `src/types/pilotage.ts` — strict TypeScript interfaces
- `src/data/port-pilotage-pacific.ts` — Ports 1–6 (`santa-barbara`, `cabo-san-lucas`, `zihuatanejo`, `costa-rica`, `panama-san-blas`, `grand-cayman`)
- `src/data/port-pilotage-atlantic.ts` — Ports 7–12 (`exuma-cays`, `bermuda`, `horta-azores`, `gibraltar`, `mallorca`, `amalfi-italy`)
- `src/data/port-pilotage.ts` — typed registry `PORT_PILOTAGE_BY_SLUG: Record<CanonicalPortSlug, PortPilotageDossier>` + `getPortPilotage(slug)`

### Core Types (`PortPilotageDossier` & `PortApproachPlan`)
- `PortApproachPlan`:
  - `id: string` (e.g. `'cabo-harbor'`, `'shelter-bay-canal'`, `'san-blas-holandeses'`)
  - `label: string` (short tab label, e.g. `"Shelter Bay / Canal Breakwater"`)
  - `subtitle: string`
  - `chartCenter: { lat: number; lon: number; zoom: number }` — framed cleanly over that harbor approach & entrance
  - `offshoreWeatherPoint: { lat: number; lon: number; label: string }` — open-water point 3–8 NM off the entrance for reliable Open-Meteo Marine queries
  - `nightEntryVerdict: 'Straightforward' | 'Caution — Unlit Traffic/Reefs' | 'Daylight Only'`
  - `nightEntryNotes: string`
  - `minApproachDepthFt: number` (checked against *Sur La Mer*'s 7.0 ft draft)
  - `approachWaypoints: Array<{ id: string; code: string; name: string; lat: number; lon: number; role: 'landfall' | 'turning' | 'entrance' | 'anchorage' | 'marina'; minDepthFt?: number; notes: string }>` (4–6 ordered waypoints per approach forming a real open-water track)
  - `hazards: Array<{ id: string; title: string; category: 'reef-shoal' | 'wind-acceleration' | 'shipping-traffic' | 'swell-surge' | 'fishing-gear' | 'current-tide' | 'wildlife-orca'; severity: 'critical' | 'caution' | 'advisory'; lat: number; lon: number; radiusNm?: number; triggerCondition: string; detail: string; mitigation: string }>` (3–6 real geo-referenced hazards per approach, >= 4 total per port)
  - `navaids: Array<{ id: string; name: string; type: 'lighthouse' | 'buoy' | 'beacon' | 'racon'; characteristic: string; rangeNm: number; lat: number; lon: number; notes: string }>` (2–4 verified lights/markers per approach)
  - `bailoutHarbors: Array<{ id: string; name: string; lat: number; lon: number; distanceNm: number; bearingDeg: number; shelterFrom: string; notes: string }>` (2–3 real alternate/bailout refuges per port/approach)
- `PortPilotageDossier`:
  - `slug: CanonicalPortSlug`
  - `navarea: { code: string; region: string; warningsUrl: string }` — e.g. `NAVAREA XII` (Eastern Pacific), `NAVAREA IV` (Caribbean/Western Atlantic), `NAVAREA II` (Azores/Gibraltar), `NAVAREA III` (Mediterranean)
  - `approaches: PortApproachPlan[]` (1 for single-harbor ports; 2 for the 5 regional multi-harbor ports)
  - `hydrography`:
    - `tidalRangeFt: string` (e.g., `"3.5–5.5 ft (semidiurnal)"`)
    - `currentNotes: string`
    - `swellExposure: string`
    - `vhfChannels: Array<{ channel: string; service: string; notes?: string }>` (Harbor Master, Marina, Coast Guard/Port Control, Cruisers Net)
  - `clearanceChecklist: { portOfEntry: string; officeHours: string; requiredDocs: string[]; steps: Array<{ step: string; detail: string }>; feesAndTiming: string; customsGotchas: string }`
  - `portServices: { fuelDock: string; waterQuality: string; haulOutMaxTons: string; repairCapabilities: string[]; chandleryAndProvisioning: string; medicalAndEmergency: string }`
  - `externalBriefingLinks: Array<{ label: string; url: string; kind: 'warnings' | 'weather' | 'charts' | 'customs' }>` (NGA MSI NAVAREA, Windy centered at port lat/lon, Noonsite clearance page, etc.)

---

## 7. Verification & Testing Strategy

1. **Automated Unit Tests (`tests/unit/port-pilotage.test.ts` & `tests/unit/nautical-gpx.test.ts`):**
   - Assert every one of the 12 `CANONICAL_PORT_SLUGS` has a complete `PortPilotageDossier` with >= 1 `PortApproachPlan` (and 2 approaches on the 5 regional ports), >= 4 approach waypoints per approach, >= 4 total geo-located hazards per port, >= 2 navaids per approach, >= 2 bailout harbors, >= 2 VHF channels, and >= 3 clearance steps.
   - Assert coordinate sanity: every approach waypoint, hazard, navaid, and offshore weather point has valid lat/lon bounds (`-90..90`, `-180..180`), and every local approach waypoint/navaid lies within a realistic radius of its own `PortApproachPlan.chartCenter` (catching typos or swapped lat/lon without breaking multi-harbor regional ports).
   - Assert distant en-route anchorages (`> 30 NM` from `chartCenter`) are excluded from local approach GPX exports.
   - Assert every approach's `minApproachDepthFt` is cleanly above or flagged against *Sur La Mer*'s 7.0 ft draft.
   - Assert GPX 1.1 generator produces well-formed XML, includes the planning-only `<metadata><desc>` disclaimer, properly escapes `&`, `<`, `>`, includes `<wpt>` and `<rtept>` nodes matching input order, and computes accurate Haversine NM distances & true bearings (`0°–359°`).
   - Assert `createNauticalChartStyle()` builds a valid MapLibre `StyleSpecification` with Ocean Bathymetry, Satellite, and OpenSeaMap Seamark sources/layers and zero API keys.
2. **API Route Validation (`tests/unit/marine-weather-api.test.ts`):**
   - Test `/api/marine-weather` slug validation (rejects unknown slugs with 400), unit conversions (m->ft, C->F, barometer trend), and graceful fallback response when upstream fetch fails.
3. **Full Project Verification:**
   - `npm test` (all existing 141+ tests + new tests pass)
   - `npm run build` (strict Next.js + TypeScript production build clean)
   - Live browser inspection on `/ports/cabo-san-lucas?tab=sailor` (and spot-check `/ports/gibraltar?tab=sailor` and `/ports/santa-barbara?tab=sailor`) verifying tiles render, seamarks toggle, hazards fly camera, GPX downloads, live marine weather loads, and mobile layout stays clean.

---

## 8. Left to the Builder

- Exact Tailwind utility classes, responsive breakpoints, and icon choices within the `DESIGN.md` Sunlit Hydrographic Chartroom palette.
- Exact MapLibre marker DOM styling, popup/inspector transitions, and debounce behavior on polar sliders.
- Exact Open-Meteo JSON parsing helpers and SVG sparkline styling for the 72-hour wind/swell mini-forecast.
- Exact file organization of helper sub-components under `src/components/ports/` (e.g., `PortNauticalChart.tsx`, `LiveMarineStrip.tsx`, `PassagePolarWorkbench.tsx`, `PilotageAndClearance.tsx`).
