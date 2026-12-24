# Multi-Destination Route Modeling Architecture — Design Specification

**Date:** 2026-12-23  
**Project:** *S/V Sur La Mer* — Move the Blue Dot (`sur-la-mer`)  
**Status:** Proposed Architecture (`/plan` — Read-Only Design & Planning Milestone)  
**Authoritative Request:** `.agents/teamwork/ORIGINAL_REQUEST.md`

---

## 1. Executive Summary, Goals & Non-Goals

### 1.1 Why Multi-Destination Modeling Cannot Simply Append Legs

`sur-la-mer` is currently a high-craft Next.js 15 / React 19 / TypeScript / MapLibre GL v6 / Supabase application engineered around a single canonical **9,350 NM, 12-milestone, 11-leg eastbound voyage** (*Santa Barbara, CA → Capri & the Amalfi Coast, Italy*, Oct 28, 2027 – Aug 2028). Its newer Passage Workbench (`src/lib/route-builder.ts`, `src/lib/polar-math.ts`, `src/lib/nautical-gpx.ts`, and zero-key global MapLibre tiles in `src/lib/maplibre-style.ts`) already provides reusable Haversine geodesy, spherical SLERP great-circle arcs, Jeanneau Sun Odyssey 49 bilinear polar VMG math, collaborative Supabase + offline-fallback persistence, and GPX 1.1 export.

However, modeling arbitrary destinations — specifically the skipper's three target voyages converging on **Lake Ontario / "Lake America" (Toronto)** — exposes deep single-voyage invariants that cannot be solved by appending `leg-12..N`:

1. **Closed Topology & Unidirectional Ordering:** `CANONICAL_PORT_SLUGS` (`src/types/ports.ts:1-16`), `CoastalLegGuide['id']` (`src/types/ports.ts:140-152`), `ROUTE_TRACK` (`src/data/route-track.ts:3-36`), `getLegAnchorageCatalog` (`src/lib/route-builder.ts:174-180`), and 5 Postgres tables (`supabase/migrations/20261223000000_passages_planner_and_crew_auth.sql:38,78,109,138,165`) hard-bound legs to `1..11`. Worse, `buildPresetSelection` (`src/lib/route-builder.ts:309-313`) and `computeCustomRoute` (`src/lib/route-builder.ts:483`) forcibly sort stops forward and swap inverted endpoints — blocking reverse-direction passages like **Gibraltar → Azores westbound**.
2. **Missing Physical Vessel Clearance & Waterway Constraints:** *S/V Sur La Mer* carries a `7' 1"` (`2.15 m`) deep fin keel (`src/data/yacht-specs.ts:19-20`) and a `64' 6"` bare in-mast furling spar (`src/components/yacht/DeckPlanSVG.tsx:1470`, `~67 ft` operational with masthead VHF/Windex/radar) — yet `airDraft` is **completely untyped** on `YachtSpecifications` (`src/types/yacht.ts:1-48`). Without automated bridge height, channel depth, lock dimension, and minimum motoring speed checks, the app cannot distinguish the **sole mast-up deep-draft route** into Toronto (St. Lawrence Seaway) from conditional mast-down corridors (Hudson → Erie/Oswego) or hard-blocked waterways (ICW, Okeechobee, Chambly, Trent-Severn, Rideau).
3. **Inadequate Single-Basin Seasonality & No Multi-Season Layovers:** Existing storm logic (`src/lib/globe-geojson.ts:126-140`, `src/lib/passage-planner.ts:248-313`) checks only East Pacific and Atlantic tropical cyclones and hardcodes `Oct 28, 2027` (`src/lib/passage-planner.ts:187`). Northern and inland voyages require **four seasonal gates** (tropical cyclones, sea ice/icebergs, **pleasure-craft-specific** canal lock seasons, and scheduled closures) plus **explicit multi-season layovers** to resolve the Gibraltar-to-Toronto seasonal paradox.
4. **Scalar Currents & Map/Latitude Clamps:** `currentAssistKts` (`src/lib/route-builder.ts:589`, `src/lib/passage-planner.ts:129`) is a directionless scalar that fails on opposing 2–4+ kt St. Lawrence river outflow or westbound Gibraltar Strait inflow. Simultaneously, `LAT_MAX = 47.2` (`src/lib/voyage-math.ts:7`), `SatelliteGlobeMap` camera clamps (`lat <= 40°N` at `src/components/home/SatelliteGlobeMap.tsx:84` and `<= 39°N` at `:723,794`), and solid North America `LAND_POLYGONS` (`src/data/route-track.ts:111-177`) clip off the Gulf of St. Lawrence (`48°–50°N`) and draw Lake Ontario / Toronto on solid land in `FlatChartCanvas`.

### 1.2 Architectural Strategy: Backward-Compatible Composable Voyage Graph

We introduce a **5-Pillar Composable Voyage Graph** underneath and alongside the existing flagship voyage:
- **Zero Flagship Regression Guarantee:** The canonical 9,350 NM *Santa Barbara → Amalfi Coast* expedition is registered as the default flagship scenario (`voyageId = 'sb-to-amalfi-2027'`). All existing exports (`CANONICAL_PORTS`, `SAILOR_PASSAGES`, `ROUTE_TRACK`, `PASSAGE_LEGS`), all 110 Featured anchorages, all 9 flagship routes & editorial surfaces, and all **44 existing Vitest suites** (`37` unit + `7` blackbox, verified in `tests/`) pass with zero flagship regressions (requiring only additive `/voyages` primary-route registration in `tests/blackbox/navigation-integrity.test.ts` and chainable `.eq()` mock support in the live-Supabase unit mocks).
- **Any-to-Any Extensibility:** Reusable `NavNode`s (carrying multi-jurisdictional aliases and `waterType`) and bidirectional water-following `CorridorEdge`s (carrying 2D current vectors, `TransitConstraints`, 12-month climatology, and 4-gate calendars) compose into any multi-leg, multi-season `VoyageScenario`.

### 1.3 Goals, Non-Goals & Anti-Goals

#### Goals
1. Deliver a typed `VesselEnvelope` (`airDraftMeters`, `mastheadMarginFt`, `mastType`, `unsteppedAirDraftFt`, `cruisingMotorSpeedKts`, `maxSustainedMotorSpeedKts`, fuel burn, watermaker rules) powering automated corridor compatibility checks for *S/V Sur La Mer* and future vessel profiles.
2. Provide a canonical destination & **multi-jurisdictional geographic alias registry** resolving `"Lake America"` ↔ `"Lake Ontario"` and `"Gulf of America"` ↔ `"Gulf of Mexico"` cleanly across NOAA and Canadian CHS charts.
3. Model and compare Pareto-distinct corridor alternatives for **Voyage A** (*Santa Barbara → Lake America / Lake Ontario / Toronto* + *Gulf of America* staging), **Voyage B** (*Florida → Toronto*), and **Voyage C** (*Gibraltar → Atlantic → Toronto*), plus any future ocean or inland destination.
4. Enforce **4-gate seasonality** (tropical cyclones, sea ice/icebergs, pleasure-craft lock schedules, maintenance closures), **multi-season layover blocks**, **2D directional vector current projection**, **opposing-current fuel-range validation**, and **border clearance + versioned transit fee ledgers**.
5. Unbound MapLibre visualization beyond `47.2°N` / `40°N`, generalize `/api/marine-weather` for registered inland/freshwater nodes, ship an additive Supabase migration with `planner-store.ts` parity, and expose a non-breaking `/voyages` Multi-Destination Route Modeler & Scenario Comparator UI.

#### Non-Goals
- **No electronic navigational chart (ENC) / chartplotter replacement:** Every modeled route, lock note, and GPX 1.1 export retains `MANDATORY_GPX_DISCLAIMER` (`src/lib/nautical-gpx.ts:12`) and annual schedule verification disclaimers.
- **No live paid routing APIs or paid map keys:** Preserve the zero-API-key stack (MapLibre GL v6 + Esri Ocean/Topo/Satellite + OpenSeaMap seamarks + AWS Terrarium DEM + Open-Meteo).
- **No automatic land-avoidance mesh rasterization over raw global bathymetry:** Water-following geometry is encoded directly in curated `CorridorEdge.waypoints` polylines (verified against hydrographic charts) rather than shipping a multi-hundred-MB global coastline raster.
- **No changes to source code in this `/plan` milestone:** This specification and its paired implementation plan govern subsequent engineering phases.

#### Anti-Goals
- **No silent degradation of the flagship Italy site:** Do not alter the `/` hero (`"MOVE THE BLUE DOT — 9,350 NM TO ITALY"`), the 12-port `/ports` directory, or existing `?leg=1..11` API contracts.
- **No hardcoded single-route hacks:** Never add `if (voyageId === 'toronto')` branches; all clearance, seasonal, layover, and regulatory logic must be strictly data-driven.
- **No sterile SaaS dashboard bloat:** Maintain the sunlit hydrographic pilot-book aesthetic (`#F2F4E7` chart paper, `#FAFBF4` vellum, `#09384E` pelagic navy, `#1B576E` ocean slate, `#D84F29` coral, `#C39F58` / `#8C6B2C` brass, `#1B7A5E` kelp green; Bebas Neue / Newsreader / Public Sans / JetBrains Mono).

---

## 2. "Lake America" Disambiguation & Multi-Jurisdictional Geography

### 2.1 Authoritative Aug–Dec 2026 Hydrographic & Legal Context

All three routes named in `.agents/teamwork/ORIGINAL_REQUEST.md:3` (*"sailing into Lake America from santa barbara"*, *"a leg from florida to toronto"*, *"from Gibralter accross and up to toronto"*) converge directly on **Lake Ontario / "Lake America"**, where **Toronto** sits on the northwestern shore (`43°38.18'N, 79°23.49'W`):

- **Primary Basin — Lake Ontario / "Lake America":**
  - On **August 27, 2026**, U.S. **Executive Order 14422** (*"Honoring the American History of the Great Lakes and Renaming Lake Ontario as Lake America"*) directed U.S. federal agencies to rename Lake Ontario to **Lake America**.
  - **NOAA U.S. Coast Pilot 6, Chapter 4** already prints *"Lake America"* verbatim (e.g., *"That part of the St. Lawrence River from Montreal upstream to Lake America is part of the St. Lawrence Seaway..."*; *"From Ogdensburg to Lake America, the fall of the river is only 1 foot (0.3 meter) and the current velocity in many channels is less than 0.6 knot."*).
  - **Canadian & International Authorities Retain "Lake Ontario":** The Canadian Hydrographic Service (CHS `CEN 301` / Chart `#2085`), Canada Border Services Agency (CBSA), St. Lawrence Seaway Management Corporation (SLSMC), and international hydrographic bodies exclusively use **"Lake Ontario"**.
  - **Active December 2026 Litigation:** New York municipal authorities (Monroe County and the City of Rochester) filed federal litigation in December 2026 challenging EO 14422. Federal U.S. naming could therefore shift again via court injunction or executive action.
- **Linked Transit Basin — Gulf of Mexico / "Gulf of America":**
  - A January 2025 U.S. Executive Order similarly renamed the **Gulf of Mexico** to the **Gulf of America** across U.S. federal publications (NOAA/USCG/GNIS), while Mexican, Canadian, and international charts retain **Gulf of Mexico**.
  - Voyage A (*Santa Barbara → Panama Canal → Yucatán Channel → Florida Straits / Gulf staging*) directly transits or stages in this basin, and some cruisers colloquially refer to either basin when planning a Pacific-to-North-America passage.

### 2.2 Architectural Solution: Canonical Basin IDs + Multi-Jurisdictional Alias Registry

Because mariners sailing from U.S. waters into Toronto actively cross-reference **NOAA charts / Coast Pilot** alongside **CHS charts / SLSMC guides**, hardcoding either label alone creates real navigational confusion — and breaks if litigation alters U.S. federal naming.

- **Immutable Canonical IDs:** Every hydrographic basin and port uses a stable, chart-neutral canonical slug: `lake-ontario`, `gulf-of-mexico`, `toronto`, `st-lawrence-seaway`, etc. All graph edges, database foreign keys, and saved URLs reference **only** the canonical ID.
- **Multi-Jurisdictional Alias & Display Preference Registry:** Each `NavNode` and `BasinRecord` stores structured `aliases` tagged with `jurisdiction` (`'international' | 'us-federal' | 'canadian-chs' | 'colloquial'`) and optional `authorityNote` (e.g., `"US EO 14422 / NOAA Coast Pilot 6 (Aug 2026)"`).
- **Search & Display Behavior:**
  - Searching `"Lake America"`, `"Lake Ontario"`, `"Toronto"`, `"Gulf of America"`, or `"Gulf of Mexico"` resolves deterministically to the canonical entity with zero ambiguity.
  - A lightweight user display preference (`'dual' | 'international' | 'us-federal'`, defaulting to `'dual'`) formats dual-jurisdiction basins transparently — e.g., **`Lake Ontario (NOAA: Lake America)`** and **`Gulf of Mexico (NOAA: Gulf of America)`** — with a one-line tooltip noting the active U.S. NOAA vs. Canadian CHS split.

---

## 3. Vessel Physical Envelope & Waterway Compatibility (*S/V Sur La Mer*)

### 3.1 Verified Vessel Envelope (*S/V Sur La Mer* — Jeanneau Sun Odyssey 49)

Existing specifications verified in `src/data/yacht-specs.ts:8-55`, `src/lib/provisioning-math.ts:6-15`, `src/components/yacht/DeckPlanSVG.tsx:1470`, and `src/components/ports/SailorDossier.tsx:159`:

| Parameter | Metric | Imperial | Repo Source & Modeling Notes |
|---|---|---|---|
| **Model / Designer** | Jeanneau Sun Odyssey 49 (3-Cabin Owner) | Philippe Briand | `src/data/yacht-specs.ts:9-12` |
| **LOA / Hull Length** | `14.98 m` / `14.73 m` | `49' 1"` / `48' 3"` | `src/data/yacht-specs.ts:13-16` (qualifies for ACP `<65 ft` tier; tight for Toronto 50 ft transient slips) |
| **Beam** | `4.49 m` | `14' 8"` | `src/data/yacht-specs.ts:17-18` (clears all major lock chambers easily) |
| **Draft (Deep Fin Keel)** | `2.15 m` | `7' 1"` (`7.08 ft`) | `src/data/yacht-specs.ts:19-20` (hard-blocks 6.5' Chambly, 6' Trent-Severn, 5' Rideau, 5.5–6.5' ICW shoals; note **`+0.15–0.20 ft` freshwater buoyancy sinkage** plus cruising load → evaluator applies `0.75–1.0 ft` inland keel safety margin vs. `0.5 ft` open-coastal) |
| **Air Draft (Bare Mast)** | **`19.66 m`** *(untyped today)* | **`64' 6"`** (`64.5 ft`) | Currently UI text only (`src/components/yacht/DeckPlanSVG.tsx:1470`, `SailorDossier.tsx:159`); **missing from `src/types/yacht.ts:1-48`** |
| **Operational Air Draft** | **`~20.42 m`** *(bare + 0.76 m gear)* | **`~67' 0"`** | Bare `64' 6"` + configurable `mastheadMarginFt` (default `+2.5 ft` for VHF whip, Windex, radar/anchor light) + `tideSafetyBufferFt` (`+1.0 ft` tidal coastal; `+0.5 ft` regulated canal pools) |
| **Rig / Mast Type** | `112 m²` total (`48 m²` main, `64 m²` genoa, `145 m²` asym) | **In-mast furling sloop (deck-stepped)** | `src/data/yacht-specs.ts:26-30`; heavy deck-stepped furling spar (`~58.5 ft` extrusion) is expensive/complex to unstep & creates **`~9.4–11.5 ft` (`10.5 ft` modeled)** overhang on a `49'1"` hull if deck-carried through tight canal locks (confirm exact spar/crutch overhang with skipper) |
| **Unstepped Air Draft** | `~4.4 m` (est. w/ bimini/arch down) | `~14' 6"` *(confirm w/ skipper)* | Required explicitly whenever `mastUnsteppable === true` to evaluate `21 ft` Eastern Erie/Oswego, `15.5 ft` Western Erie, and `19' 1"` Chicago bridges |
| **Propulsion** | Yanmar 4JH4-TE `75 HP` shaft drive, 3-blade Flexofold | `6.8 kts` calm cruise / `~7.8 kts` max sustained | `src/data/yacht-specs.ts:31-32`, `src/lib/provisioning-math.ts:14` (meets Panama 5 kt min; triggers `$550` 8 kt standard advisory if `< 8.0 kts`) |
| **Fuel & Calm Range** | `360 L` (`240 L` tank + `120 L` jerry cans); `288 L` usable (20% reserve) | **`515.4 NM`** calm water (`3.8 L/hr` @ `6.8 kts`) | `src/data/yacht-specs.ts:33-35`, `src/lib/provisioning-math.ts:10-14,45-46`; **drops to `303.2 NM` over ground** at `-2.8 kt` St. Lawrence opposing current (and `0 NM` impassable against `-6.3` to `-9.0 kt` Tadoussac peak ebb) |
| **Water & Watermaker** | `700 L` tanks + `60 L/hr` RO watermaker | Salt-water RO only | `src/data/yacht-specs.ts:36-37`; RO membranes should **not** run in silted/brackish canals or polluted river basins (`freshwaterWatermakerAllowed: false`) |

### 3.2 Complete Waterway Compatibility Matrix (*S/V Sur La Mer*)

| Waterway / Corridor | Controlling Depth | Fixed Vertical Clearance | Locks & Vessel Rules | Pleasure Craft Season (2026) | Tolls / Fees (2026) | Verdict for *Sur La Mer* | Authoritative Source |
|---|---|---|---|---|---|---|---|
| **Panama Canal** (Original 1914 Locks — Handline) | `39.5 ft` (`12.0 m`) TFW (Gatun-dependent) | `~190–201 ft` (Bridge of the Americas) | 3 lock flights (Miraflores, Pedro Miguel, Gatun; 85' lift); max 125' handline; **min 5 kt speed** (aborted if `<5 kt`), **8 kt standard** (`$550` delay tariff if slower); skipper + 4 line handlers + ACP Advisor | Year-round (`96h+` notice; advance reservation recommended) | **ACP Form 4352 (Rev. May 26, 2026):** **`$3,975` upfront** (`<65 ft` tier), incl. **`$1,060` refundable buffer** returned less `$25` processing fee (**`$2,940` net**) + agent/fenders/handlers *(flags stale `~$1,750` in `src/data/playbooks.ts:112-116`!)* | **`PASS`** *(+ `INFO` speed & inland-watermaker advisories)* | ACP Form 4352 (May 2026), ACP N01-2026 |
| **St. Lawrence River & Seaway (MLO: Montreal → Lake Ontario)** | `36 ft+` to Montreal; **`27 ft` channel / `26' 6"` (`8.08 m`) max draft** | **`116.5 ft` (`35.5 m`)** strict legal max (33 CFR § 401.3) | **7 locks** (5 Canadian: St-Lambert, Côte Ste-Catherine, Lower & Upper Beauharnois, Iroquois; 2 U.S.: **Snell, Eisenhower** in Massena, NY; `226 ft` lift); min 20' LOA / 900 kg. **Per-lock 2026 fixed lockages:** **St-Lambert** = `1` fixed daily lockage (Up `09:00` / Down `18:00`); **Upper Beauharnois** = Up `16:00` / Down `11:00`; **Iroquois** = `3` daily lockages (Up `10:00`/`13:00`/`17:00`, Down `10:30`/`13:30`/`17:30`) | Commercial: late Mar–late Dec. **Pleasure Craft (2026 CA locks): Pre-open May 8–10; CLOSED May 11–14; Official May 15–Sep 7; Late Season Sep 8–Oct 18** (day-of-week directional limits: **Upbound Mon/Wed/Fri/Sun**, Downbound Tue/Thu/Sat). **CLOSED Oct 19–May 7** | CA locks: `~$25 CAD/lock` (online discount); U.S. locks (Snell/Eisenhower): `$30 USD/lock` (`~$185–$210` total MLO one-way) | **`PASS` — SOLE MAST-UP, DEEP-DRAFT ROUTE TO TORONTO** | 33 CFR Part 401; SLSMC 2026 Pleasure Craft Guide; CHS `CEN 301` |
| **Welland Canal** (Lake Ontario ↔ Lake Erie) | `27 ft` / `26' 6"` max draft | `116.5 ft` (`35.5 m`) | **8 Canadian locks**; 1 pleasure craft transit/day (~12 hrs; VHF 14): **Upbound (Lake Ontario → Lake Erie) Mon/Wed/Fri/Sun** (09:00 start); **Downbound Tue/Thu/Sat** (07:00 start) | **2026 Regular Schedule: May 1–Sep 27** (Upbound Mon/Wed/Fri/Sun, Downbound Tue/Thu/Sat); **Late Season: Oct 3–25** (weekends only: **Upbound Sat, Downbound Sun**); **CLOSED Oct 26–Apr 30** | `~$25–$30 CAD/lock` (`~$200–$240`) | **`PASS` (MAST-UP) — NOT NEEDED FOR TORONTO** (only for Upper Lakes or Great Loop approaches) | SLSMC Pleasure Craft Guide 2026 |
| **Hudson River → Eastern Erie → Oswego Canal → Lake Ontario** | **`14 ft`** (Waterford → Oswego); deep ship channel on Hudson | Hudson `135+ ft` (GW Bridge `195 ft`); **Eastern Erie/Oswego: `21 ft` (`20.5 ft` practical)** | Troy Federal Lock + 22 Erie locks (E-2..E-23) + 7 Oswego locks (O-1..O-8 excl. O-4) = **30 locks**; VHF 13; 08:00–18:00 (select locks to 21:00 May 16–Sep 10) | **May 15 – Oct 14, 2026** (weather/high-water permitting) | **`$0` (Free for recreational vessels in 2026)** | **`CONDITIONAL_MAST_DOWN`** (Draft `7'1"` clears `14'`, but `64'6"` deck-stepped in-mast furling spar must unstep on Hudson [Catskill/Kingston/Albany], deck-carry w/ **`~10.5 ft` overhang** or truck to Oswego, and restep) | NYS Canal Corp (2026); NOAA Coast Pilot 2 Ch. 12 & CP 6 Ch. 14 |
| **Western Erie Canal** (Three Rivers → Buffalo / Lake Erie) | `12 ft` | **`15.5 ft` nominal** (`15.0 ft` in high water; regulated canal pool uses `0.5 ft` water-level buffer) | Locks E-24 to E-35 + lift bridges | May 15 – Oct 14, 2026 | `$0` (Free in 2026) | **`CONDITIONAL_MAST_DOWN`** (`14.5 + 0.5 = 15.0 ft <= 15.5 ft` nominal; emits `CAUTION` on `15.0 ft` high-water; inferior to Oswego for Toronto because it adds Welland descent) | NYS Canal Corp (2026) |
| **Atlantic ICW** (Miami → Norfolk) | `12 ft` project (`7–10 ft` S. FL), **chronic GA/SC/NC shoals `5.5–6.5 ft` MLW**; Dismal Swamp `6.1 ft` | `65 ft` MHW standard, EXCEPT **Julia Tuttle (Miami SM 1087.1) = `56 ft`** & **Wilkerson (NC) = `64 ft`** | Hundreds of bascule/swing bridges; 1–2 locks VA/NC | Year-round | Free | **`BLOCKED`** (`~67'` op. air draft + `1'` tide = `68'` fails `56'` Miami, `64'` NC & `65'` std bridges; `7'1"` draft grounds on `5.5–6.5'` GA/SC/NC shoals → **must route offshore Atlantic**) | NOAA Charts / USACE |
| **Okeechobee Waterway** (Cross-Florida) | Variable lake level (`~5–6 ft` dry) | **`49 ft`** (Port Mayaca RR lift bridge) | 5 locks (07:00–17:00) | **Scheduled USACE closure Jan 4 – Apr 30, 2027** (USACE Notice `2026-015`: W.P. Franklin Jan 4–Mar 1, Ortona Mar 1–Apr 30) | Free | **`BLOCKED`** (`64'6"` > `49'`, low depth, major maintenance closure → round Florida Keys / Dry Tortugas) | USACE Notice `2026-015` (Oct 2026) |
| **Hudson → Champlain → Richelieu → Chambly Canal → St. Lawrence** | Champlain `12 ft`; **Chambly Canal `6.5 ft` (`2.0 m`)**; St-Ours `8 ft` | Champlain **`17 ft`**; Chambly `29 ft` | Champlain (11) + Chambly (9 small manual, max `112'×22'`) + St-Ours (1) | Mid-May – mid-October | NYS free; Parks Canada fee/ft | **`BLOCKED`** (**Draft `7'1"` > `6'6"` controlling depth** + mast unstepping required) | Parks Canada / IJC |
| **Trent-Severn & Rideau Canals** (Ontario Inland) | **Trent-Severn `6.0 ft`** (`5 ft` rec.); **Rideau `5.0 ft`** (`4 ft` rec.) | `22 ft` (Trent-Severn); `22 ft` (Rideau) | 44 locks (Trent-Severn); 47 locks (Rideau) | Mid-May – mid-October | Parks Canada fee/ft | **`BLOCKED`** (**Draft `7'1"` exceeds controlling depths**) | Parks Canada / CHS `CEN 309` |
| **GIWW (Florida Panhandle)** | `12 ft` project | **`50 ft`** fixed bridges (DuPont, Brooks, Navarre) | 7 locks (LA/TX) | Year-round | Free | **`BLOCKED` (Mast-Up)** (`64'6"` > `50'` → route offshore Gulf of Mexico/America) | NOAA GIWW |
| **Great Loop Inland Rivers** (Mobile → Tenn-Tom → Illinois → Chicago) | `9 ft` maintained channel | Tenn-Tom `52 ft`; **Chicago Sanitary & Ship Canal Mile 300.6 (Lemont RR): `19' 1"`–`19' 6"`** (unavoidable); downtown Chicago `17' 6"` | `~150+` locks; commercial barge tow priority | Northern lakes/locks May–Oct | USACE free; Welland paid | **`CONDITIONAL_MAST_DOWN` / IMPRACTICAL** (Unstep in Mobile, `1,550 NM` upriver motoring, then detour Huron→Erie→Welland since Trent-Severn is draft-blocked) | USACE / AGLCA |

### 3.3 St. Lawrence Hydrography, Sea Ice & Toronto Harbour Berthing Constraints

- **St. Lawrence River Tidal & Outflow Regimes (CHS `ATL 111/112`, NOAA CP 6 Ch. 4):**
  - Astronomical tide propagates upstream to **Trois-Rivières** and vanishes on Lac Saint-Pierre.
  - Below Quebec City (Saguenay/Tadoussac → Île aux Coudres → Quebec), combined ebb tide + river outflow reaches **6–9 knots** with steep tide rips/overfalls; northbound yachts **must time daylight flood tides** (attempting to motor against a `-6` to `-9 kt` ebb produces negative/near-zero SOG!).
  - Quebec City → Montreal: constant opposing river current (`2–4+ knots`, peaking at St. Mary's Current near Montreal) with weak/zero flood relief above Rapides Richelieu.
  - Montreal → Ogdensburg (MLO Seaway): `~2.3 knots` channel outflow (up to `2.4–3.4 knots` near Cornwall bridge); Ogdensburg → Lake Ontario: `< 0.6 knots`.
  - Salt-to-freshwater transition occurs around `47°13'N, 70°52'W` (`ATL 111`) — automatic trigger to disable RO watermaker prompts (`INFO` advisory) and switch to freshwater/marina fill planning.
- **Sea Ice & Icebergs (Canadian Coast Guard Ice Navigation 2026; International Ice Patrol):**
  - Gulf of St. Lawrence sea ice forms in December, peaks in March, clears the southern Gulf by ~mid-May, and can linger north of Anticosti Island into **early June**. Lighted buoys are pulled in winter and swapped for unlit spars (`ATL 111`).
  - Grand Banks / Cabot Strait iceberg risk peaks **April–June** alongside dense advection fog.
  - **Practical safe yachting arrival window** for Nova Scotia / Gulf of St. Lawrence: **mid-June through September**, exiting or entering Lake Ontario strictly before October gales and the **October 18** SLSMC pleasure craft closure.
- **Toronto Harbour Berthing (`43°38.18'N, 79°23.49'W`, CHS Chart `#2085`):**
  - Downtown Harbourfront Centre's **Marina Quay West** is built primarily for 24–34 ft yachts; only limited **north-wall transient slips accommodate ~50 ft LOA** (advance reservation required), and **north-wall shore power has suffered flood-damage limitations** — confirm pedestal service in advance.
  - Late-summer / autumn Lake Ontario levels drop seasonally, requiring explicit depth verification for *Sur La Mer*'s `7' 1"` keel (plus `~0.15–0.20 ft` freshwater buoyancy sinkage). Recommended deep-draft & large-yacht backups in the `toronto` node dossier: **John Quay (`45–120 ft` transient berths)**, **HTO Park West (berth #222)**, **Royal Canadian Yacht Club (RCYC)**, and **Port Credit**.

---

## 4. Detailed Domain Blueprints for the Three User-Requested Voyages

*(Every voyage total below equals the exact arithmetic sum of the seeded water-following `CorridorEdge` distances in Plan Task 2.2, verified via Haversine geodesy with river/canal meander adjustments noted explicitly.)*

### 4.1 Voyage A: Santa Barbara, CA → Lake America (Lake Ontario / Toronto) [and Gulf of America Staging]

Voyage A reuses the flagship voyage's verified Pacific trunk (`Santa Barbara → Cabo → Zihuatanejo → Costa Rica → Panama Canal`, `860 + 650 + 1,220 + 510 = 3,240 NM`) and branches north through the Yucatán Channel (`panama-to-key-west` `1,080 NM` + `key-west-to-miami` `142 NM` = `1,222 NM` to Miami, or `panama-to-mobile` `1,343 NM`) into the Gulf of Mexico / "Gulf of America" and Florida Straits.

| Option | Corridor Chain | Exact Corridor Sum | Vessel Verdict (J49) | Calendar / Seasonal Fit | Recommendation |
|---|---|---|---|---|---|
| **A1 (Gulf Staging / Termination)** | SB → Panama (`3,240 NM`) → Yucatán Channel → Key West (`+1,080` = `4,320 NM`) / Tampa Bay (`+220` = `4,540 NM`) / Mobile (`+1,343` = `4,583 NM`) | **`4,320–4,583 NM`** | **`PASS` (Mast-Up)** | Single season: Depart SB late Oct → Panama Feb → Gulf Mar–Apr (clear before Jun 1 hurricanes) | Clean staging option if terminating in Gulf of America / Florida |
| **A2 (St. Lawrence Seaway — RECOMMENDED)** | SB → Panama (`3,240 NM`) → Key West (`1,080 NM`) → Miami (`142 NM`) → Offshore Gulf Stream → Halifax (`1,360 NM`) → 6 St. Lawrence/Seaway edges (`270 + 430 + 110 + 140 + 165 + 145 = 1,260 NM`, 7 MLO locks) → **Toronto** | **`7,082 NM`** | **`PASS` (Mast-Up)** | **CLEAN SINGLE-SEASON FIT (9 mos w/ spring staging block):** Oct 28 SB → Feb Panama → **[60–75 day spring Caribbean/FL staging `LayoverBlock` Mar–Apr — bypasses `route-builder.ts:423`'s 14-night stop cap]** → mid-May Gulf Stream → mid-Jun Halifax (ice clear) → late Jun/Jul Seaway (prime May 15–Sep 7 window) → **Toronto Jul** | **PRIMARY RECOMMENDED** — Zero mast unstepping; threads every hurricane, gap-wind, ice, and lock gate in one continuous 9-month season |
| **A3 (Hudson / Erie–Oswego Shortcut)** | Same to Miami (`4,462 NM`) → Offshore Atlantic to NYC (`1,050 NM`) → Hudson to Catskill/Albany (`135 NM`, Unstep Mast) → Eastern Erie & Oswego Canals (`163 NM`, 30 locks) → Oswego → Toronto (`120 NM`) | **`5,930 NM`** | **`CONDITIONAL_MAST_DOWN`** | Single season: Spring staging in FL/Bahamas → Arrive Hudson mid-May (NYS Canals open May 15–Oct 14) → Toronto Jun | `1,152 NM` shorter than A2, but heavy `64'6"` in-mast furling unstepping + `~10.5 ft` overhang/trucking hassle |
| **A4 (America's Great Loop Inland)** | SB → Panama (`3,240 NM`) → Mobile (`1,343 NM`, Unstep Mast) → Tenn-Tom / Illinois → Chicago (`1,550 NM`, `19'1"` bridge) → Huron/Erie → Welland (`760 NM`, 8 locks) → Toronto (`26 NM`) | **`6,919 NM`** | **`CONDITIONAL_MAST_DOWN` / NOT REC.** | Multi-month upriver motoring (`1,550 NM` against river current; Trent-Severn `6'` blocked) | **NOT RECOMMENDED** for a `49'1" / 7'1"` bluewater sloop |

**Key Domain Guardrails on Voyage A:**
- Leave Santa Barbara **late Oct** (post-East Pacific hurricane season May 15–Nov 30 off Baja); thread **Tehuantepec & Papagayo** winter katabatic gap winds (Dec–Jan, 35–50 kt NE jets, hugging 1 NM shoreline in 10 fm).
- Clear Panama Canal in **Feb** dry season (ACP Form 4352 `$3,975` upfront / `$1,060` refundable buffer less `$25` fee = `$2,940` net, 5 kt min / 8 kt std speed check).
- **Mandatory Spring Staging Block (Voyage A2):** At normal flagship cruising pace without a spring pause, departing Santa Barbara Oct 28 lands in Halifax in March (`SEA_ICE` & `SLSMC_CLOSED`). Because `src/lib/route-builder.ts:423` caps individual anchorage stays at `14` nights (`Math.min(14, ...)`), Voyage A2 models an explicit **60–75 day spring Caribbean/Florida staging `LayoverBlock` (Mar–Apr)** so the vessel rides the **Loop Current / Florida Current** (`+2.0–3.5 kts`) north in mid-May (pre-June 1 hurricanes) and reaches Halifax ice-clear in mid-June.

---

### 4.2 Voyage B: Florida (Miami / Ft. Lauderdale / Key West) → Toronto

| Option | Corridor Chain | Exact Corridor Sum | Vessel Verdict (J49) | Key Operational Nuances |
|---|---|---|---|---|
| **B1 — Offshore Atlantic + St. Lawrence Seaway (PRIMARY)** | Miami → Offshore Gulf Stream past Cape Hatteras → Halifax (`1,360 NM`) → Cabot Strait (`270 NM`) → Tadoussac (`430 NM`) → Quebec City (`110 NM`) → Montreal (`140 NM`, via Trois-Rivières fuel dock) → 7 MLO Seaway Locks to Kingston (`165 NM`) → **Toronto** (`145 NM`) [`Halifax → Toronto = 1,260 NM`] | **`2,620 NM`** | **`PASS` (Mast-Up)** | **Gulf Stream (+2.0–3.5 kts)** northbound to ~35°N; depart FL **May 5–20** (post-winter Hatteras gales, pre-Jun 1 hurricanes); reach NS **mid-Jun+** (post-sea-ice/icebergs, fog watch); **tidal gate below Quebec** (`6.3–9 kt` ebb renders headway `0 NM` / impassable if mistimed; `5.4–6.2 kt` ebb yields marginal high-burn headway); **2–4+ kt opposing river current** Quebec→Montreal + `-2.3 kt` MLO Seaway slashes effective fuel range over ground from `515.4 NM` to **`303.2 NM`** at `-2.8 kts` across the `415 NM` channel (`~380 NM` Haversine centerline) `Tadoussac → Kingston` stretch → mandatory diesel stops at **Tadoussac, Quebec City, Trois-Rivières, Montreal/Valleyfield**; clear CBSA once in NS (`1-888-226-7277`); U.S. Snell/Eisenhower in-transit rules. |
| **B2 — Offshore NYC + Hudson + Eastern Erie/Oswego (MAST-DOWN)** | Miami → Offshore Atlantic to NYC (`1,050 NM`, skipping ICW) → Hudson River to Catskill/Albany (`135 NM`) → Eastern Erie & Oswego Canals (`163 NM`, 30 locks, free in 2026) → Oswego → Toronto (`120 NM`) | **`1,468 NM`** | **`CONDITIONAL_MAST_DOWN`** | Must route **offshore** FL→NYC (ICW blocked by `56'` Miami / `64'` NC / `65'` std bridges & `5.5–6.5'` GA/SC/NC shoals); clean zero-caution departure window **May 5–20**; unstep `64'6"` furling mast at Catskill/Kingston/Albany (`21'` bridges; `14'` depth passes `7'1"` keel; `~10.5 ft` deck overhang warning); open **May 15–Oct 14**; 100% domestic U.S. until clearing CBSA across Lake Ontario (Toronto/Port Credit/Kingston). |
| **B3 — ICW / Hudson → Champlain → Chambly → St. Lawrence** | Miami → Norfolk ICW (`1,090 NM`) → NYC (`260 NM`) [or Offshore NYC `1,050 NM`] → Catskill (`135 NM`) → Champlain/Chambly → Montreal (`220 NM`) → Seaway → Toronto (`310 NM`) | `1,715 NM` (offshore NYC) / `2,015 NM` (via ICW) | **`BLOCKED`** | **Hard-blocked** by Chambly Canal `6.5 ft` depth (`< 7'1"` draft), `17 ft` Champlain bridges, and ICW `56'–65'` bridges & `5.5–6.5'` shoals. |

---

### 4.3 Voyage C: Gibraltar → Across the Atlantic → Up to Toronto

#### The Atlantic-to-Great-Lakes Seasonal Paradox (Why Multi-Season Layovers Are Mandatory)
Unlike Voyage A (which fits in one Oct→Jul season with a spring Florida staging pause), **Gibraltar → Toronto westbound exposes a fundamental meteorological & ice-gate contradiction**:
- **Optimal Westbound Atlantic Window (Nov–Feb):** Clean downwind NE Trade Winds from the Canary Islands to the Caribbean open *after* Atlantic hurricane season ends (Nov 30) — landing in North America between **December and March**, precisely when the **St. Lawrence Seaway (closed Oct 19–May 7 & May 11–14)** and **NYS Canals (closed Oct 15–May 14)** are frozen shut.
- **Open Seaway Lock Window (May 15–Oct 18):** Departing Gibraltar in May–June to reach Montreal while locks are open pushes the boat into either the light/variable Azores High belt or a punishing **upwind westbound North Atlantic beat** against prevailing W/SW westerlies, the opposing Gulf Stream/North Atlantic Drift, Grand Banks advection fog, and spring icebergs.

Therefore, the architecture **must support multi-season voyages spanning two calendar years with explicit layover blocks** rather than forcing single-year schedules.

| Option | Corridor Chain | Exact Corridor Sum | Vessel Verdict | Seasonal Strategy & Seamanship Trade-Off |
|---|---|---|---|---|
| **C1 — Trade-Wind Southern Arc + Winter Layover (RECOMMENDED)** | Gibraltar → Las Palmas, Canaries (`700 NM`, Oct–Nov) → NE Trade-Wind Transatlantic to St. Lucia (`2,750 NM`, late Nov–Jan, 16–22 days downwind) → Antigua (`185 NM`) → St. Martin (`90 NM`) → **[WINTER LAYOVER Jan–mid-May in Antigua / St. Martin / Bahamas / FL; resume `May 15–Jun 1`]** → Bermuda (`865 NM`) → Halifax (`750 NM`) → St. Lawrence & 7 MLO Locks → **Toronto** (`1,260 NM`) *(Alt via FL: St. Martin → Nassau `840 NM` → Miami `160 NM` + B1 `2,620 NM` or B2 `1,468 NM`)* | **`6,600 NM`** (via St. Lucia/Antigua/SXM/Bermuda) or **`7,345 NM`** (via Nassau/Miami + B1) or **`6,193 NM`** (via Nassau/Miami + B2 mast-down) | **`PASS` (Mast-Up via Seaway)** | **RECOMMENDED:** Downwind trade-wind crossing, zero winter North Atlantic gales, zero hurricane-peak exposure, optimal late-June/July Seaway arrival. Spans **`9–10 months across two calendar years`** (Oct/Nov Year 1 → Jul Year 2) with winter layover resuming **`May 15–Jun 1`** (reaching Halifax mid-June ice-clear and Toronto late June/July). |
| **C2 — Mid-Latitude Arc (Azores → Bermuda South-Arc → Halifax → Seaway)** | Gibraltar → Horta, Azores (`1,030 NM`) → Bermuda south-arc around Azores High at `~28.5°N` (`2,150 NM`; note direct rhumb line is `~1,790 NM` but faces Azores High calms/headwinds) → Halifax (`750 NM`) → St. Lawrence & Seaway → **Toronto** (`1,260 NM`) | **`5,190 NM`** | **`PASS` (Mast-Up)** | Single-season **tight late-spring window (May–Jun)**: must dip south of Azores High (`~28.5°N`) for light E/SE trades, cross Gulf Stream to Halifax carefully, and beat both Aug–Oct hurricane ramp-up and Oct 18 Seaway closure. |
| **C3 — Direct Northern Westbound (Gibraltar → Azores → Halifax → Seaway)** | Gibraltar → Horta (`1,030 NM`) → Halifax direct (`1,686 NM`) → St. Lawrence & Seaway → **Toronto** (`1,260 NM`) | **`3,976 NM`** | **`CAUTION` (Weather/Ice)** | Shortest mileage, **hardest seamanship**: sustained upwind beat against W/SW westerlies + opposing North Atlantic Drift/Gulf Stream, heavy Grand Banks fog, spring icebergs (Apr–Jun). Narrow **Jun–Jul** window only, requiring aggressive GRIB routing & heavy-weather crew. |

**Reverse-Direction Gibraltar Exit Tactics (Critical Fix vs. Existing Repo):**
- Existing `src/data/playbooks.ts:157-161` models only **eastbound** Strait entry riding the `+1.5–2.5 kt` Atlantic surface inflow.
- **Westbound exit (Voyage C)** fights that inflow and therefore requires: (1) timing the **westgoing tidal stream along the shallow northern or southern coastal margins**, (2) waiting in Gibraltar/La Línea for a moderate **easterly Levante (`15–25 kts`)** rather than beating into a westerly Poniente (watching for steep wind-against-tide chop if Levante exceeds 25–30 kts), and (3) maintaining the **GTOA `<20 m` depth contour orca protocol** (`src/data/playbooks.ts:145-155`) westbound toward Cape St. Vincent / Madeira / Canaries.

---

## 5. Target Software Architecture (5 Pillars + Contracts)

```
┌────────────────────────────────────────────────────────────────────────────┐
│  UI Layer: /voyages (Multi-Destination Studio & Comparator) + /passages   │
│  [Voyage Switcher] [Vessel Clearance Ribbon] [Layover Timeline] [GPX 1.1] │
└───────────────┬──────────────────────────────────────────┬─────────────────┘
                │                                          │
                ▼                                          ▼
┌────────────────────────────────────┐  ┌────────────────────────────────────┐
│  Pillar 3 & 4: Routing & Physics   │  │  Pillar 5: Map, Weather & Storage  │
│  • TransitConstraints Evaluator    │  │  • Unbounded MapLibre + GeoJSON    │
│  • 4-Gate Calendar & Layover Eng.  │  │  • Unified Climatology Field       │
│  • Dijkstra/K-Shortest Pathfinder  │  │  • /api/marine-weather (Node list) │
│  • 2D Vector Current + Fuel Range  │  │  • Additive Supabase + Store Parity│
│  • Border Clearance & Fee Ledger   │  └──────────────────┬─────────────────┘
└───────────────┬────────────────────┘                     │
                │                                          │
                ▼                                          ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  Pillar 1 & 2: VesselEnvelope + Canonical NavNode / CorridorEdge Graph     │
│  • JEANNEAU_49_SPECS (+ airDraft, mastType, fuelBurn) + VesselRegistry     │
│  • Multi-Jurisdiction Alias Registry ('lake-ontario' <-> 'Lake America')   │
│  • Flagship Adapter ('sb-to-amalfi-2027' -> 100% legacy export parity)     │
└────────────────────────────────────────────────────────────────────────────┘
```

### Pillar 1: Typed `VesselEnvelope` & Parameterized Physics

Extend `YachtSpecifications` in `src/types/yacht.ts:1-48` with **optional** (backward-compatible) physical clearance and propulsion envelope fields, populated in `JEANNEAU_49_SPECS` (`src/data/yacht-specs.ts:8-55`), and export a normalized `VesselEnvelope` extractor:

```ts
// src/types/yacht.ts (additive extension to YachtSpecifications)
export type MastRigType = 'in-mast-furling' | 'slab-reef' | 'hinged-tabernacle' | 'unstayed';

export interface VesselEnvelope {
  id: string;
  name: string;
  loaMeters: number;
  loaFt: number;
  beamMeters: number;
  beamFt: number;
  draftMeters: number;
  draftFt: number;
  /** Bare mast height above DWL (e.g., 19.66 m / 64.5 ft for Sur La Mer) */
  airDraftMeters: number;
  airDraftFt: number;
  /** Masthead VHF/Windex/radar allowance added to bare air draft (default 2.5 ft) */
  mastheadMarginFt: number;
  /** Operational air draft = airDraftFt + mastheadMarginFt (e.g., ~67.0 ft) */
  operationalAirDraftFt: number;
  mastType: MastRigType;
  mastUnsteppable: boolean;
  /** Height with mast down / bimini & arch folded (required when mastUnsteppable === true; e.g., 14.5 ft) */
  unsteppedAirDraftFt?: number;
  /** Approx. spar overhang past bow/stern if deck-carried (~9.4–11.5 ft for deck-stepped J49; modeled as 10.5 ft, confirm w/ skipper) */
  unsteppedDeckOverhangFt?: number;
  /** Sustained calm-water motoring speed (kts) for canal minimum checks (e.g., 6.8 kts) */
  cruisingMotorSpeedKts: number;
  /** Maximum sustained motoring speed (kts) for ACP 8-kt standard check (e.g., 7.8 kts) */
  maxSustainedMotorSpeedKts: number;
  fuelCapacityTotalLiters: number;
  fuelUsableLiters: number;
  fuelBurnLph: number;
  freshWaterCapacityLiters: number;
  watermakerRateLph: number;
  freshwaterWatermakerAllowed: boolean;
}
```

**Physics Parameterization (100% backward compatible):**
- `interpolatePolarSpeed(twa, tws, polars = JEANNEAU_49_POLARS)` (`src/lib/polar-math.ts:34-54`) accepts an optional `PolarMatrixRow[]` argument (defaulting to `JEANNEAU_49_POLARS`).
- `calculateProvisioningPlan(inputs, vessel?: Partial<VesselEnvelope>)` (`src/lib/provisioning-math.ts:23-97`) reads fuel capacity, reserve fraction, burn rate, motor cruise speed, water tankage, and watermaker yield from `vessel` when supplied, falling back to existing exported constants (`:6-17`).

---

### Pillar 2: Canonical `NavNode`, Bidirectional `CorridorEdge` Graph & `VoyageScenario` Registry

Create `src/types/routing.ts` (reusing `MonthlyClimatology` from `src/types/passages.ts` and exporting `GeoBounds` shared with `src/types/voyage.ts:77-84`) defining the canonical graph primitives:

```ts
// src/types/routing.ts
import type { MonthlyClimatology } from '@/types/passages';

export interface GeoBounds {
  lonMin: number;
  lonMax: number;
  latMin: number;
  latMax: number;
}

export type HydrographicBasin =
  | 'east_pacific'
  | 'panama_canal'
  | 'caribbean'
  | 'gulf_of_mexico'
  | 'us_east_coast'
  | 'north_atlantic'
  | 'st_lawrence_estuary'
  | 'st_lawrence_seaway'
  | 'great_lakes'
  | 'inland_canal_us'
  | 'inland_river_us'
  | 'mediterranean';

export type WaterType =
  | 'ocean'
  | 'coastal'
  | 'tidal-estuary'
  | 'inland-canal'
  | 'inland-river'
  | 'freshwater-lake';

export type NamingDisplayMode = 'dual' | 'international' | 'us-federal';

export type KnownCustomsZone =
  | 'US' | 'CA' | 'MX' | 'CR' | 'PA' | 'KY' | 'BS' | 'BM'
  | 'LC' | 'AG' | 'MF' | 'UK-GI' | 'PT' | 'ES' | 'IT';

export interface GeographicAlias {
  label: string;
  jurisdiction: 'international' | 'us-federal' | 'canadian-chs' | 'colloquial';
  authorityNote?: string;
}

export interface BasinRecord {
  id: string; // immutable canonical ID: 'lake-ontario', 'gulf-of-mexico', etc.
  canonicalName: string; // 'Lake Ontario', 'Gulf of Mexico'
  aliases: GeographicAlias[];
  waterType: WaterType;
}

export interface NavNode {
  id: string; // e.g., 'santa-barbara', 'panama-san-blas', 'miami', 'halifax', 'montreal', 'toronto', 'gibraltar'
  name: string;
  shortName: string;
  kind: 'port' | 'anchorage' | 'canal-gate' | 'lock-system' | 'ocean-waypoint' | 'mast-step-yard';
  country: string;
  /** Open ISO-3166 territory code union so Grand Cayman ('KY') and future destinations never require type edits */
  customsZone: KnownCustomsZone | (string & {});
  basinId: string; // FK -> BasinRecord.id (e.g., 'lake-ontario')
  basin: HydrographicBasin;
  waterType: WaterType;
  lat: number;
  lon: number;
  aliases?: GeographicAlias[];
  minApproachDepthFt?: number;
  maxTransientLoaFt?: number;
  hasFuelDock?: boolean;
  hasMastCrane?: boolean;
  isWinterLayoverHub?: boolean;
  berthingNotes?: string;
  portSlug?: string; // links to CANONICAL_PORTS when present
  weatherTarget: {
    lat: number;
    lon: number;
    label: string;
    isInland: boolean;
  };
}

export interface SeasonalGateInterval {
  /** Inclusive MM-DD boundaries; year-wrapping ranges (e.g., '10-19'..'05-07') are evaluated wrap-safely */
  startMmDd: string;
  endMmDd: string;
  severity: 'BLOCKED' | 'CAUTION';
  note: string;
}

export interface SeasonalGateWindow {
  gateType: 'tropical-cyclone' | 'sea-ice-icebergs' | 'pleasure-craft-locks' | 'scheduled-closure';
  label: string;
  /**
   * Typed recurring MM-DD windows supporting multi-segment closures & shoulders —
   * e.g., SLSMC 2026: [{ '10-19'..'05-07', BLOCKED }, { '05-08'..'05-10', CAUTION, 'Pre-open' },
   * { '05-11'..'05-14', BLOCKED, 'Closed gap before official opening' }, { '09-08'..'10-18', CAUTION, 'Late season directional days' }]
   */
  windows: SeasonalGateInterval[];
  /** Optional exact multi-year ISO closure override (e.g., Okeechobee 2027-01-04..2027-04-30) */
  specificClosureIso?: { start: string; end: string; severity: 'BLOCKED' | 'CAUTION'; note: string };
  authority: string;
  lastVerifiedYear: number;
}

export interface TransitConstraints {
  minControllingDepthFt?: number;
  shoalingAdvisoryFt?: number;
  maxFixedAirDraftFt?: number;
  /** Optional high-water reduced clearance (e.g., Western Erie 15.0 ft vs 15.5 ft nominal) */
  highWaterAirDraftFt?: number;
  limitingStructureName?: string; // e.g., 'Julia Tuttle Causeway (56 ft)', 'Chambly Canal (6.5 ft)'
  maxBeamFt?: number;
  maxLoaFt?: number;
  minRequiredMotorSpeedKts?: number; // e.g., 5.0 kts Panama Canal abort floor
  standardSpeedKts?: number; // e.g., 8.0 kts Panama Canal standard ($550 delay tariff)
  lockCount?: number;
  lockTransitHoursEst?: number;
  mastUnstepPermitted?: boolean;
  unstepHubNodeIds?: string[];
  restepHubNodeIds?: string[];
  tidalGateRequired?: boolean; // e.g., Tadoussac -> Quebec City flood tide, Gibraltar westbound
  seasonalGates: SeasonalGateWindow[];
  hazardTags: Array<
    | 'hurricane-belt'
    | 'gap-winds'
    | 'icebergs-fog'
    | 'sea-ice'
    | 'orca-contour'
    | 'gulf-stream-north-wall'
    | 'strong-river-current'
    | 'shoaling'
    | 'commercial-shipping'
    | 'lock-overhang-risk'
  >;
}

export interface CorridorFeeItem {
  id: string;
  label: string;
  currency: 'USD' | 'CAD' | 'EUR';
  amount: number;
  refundableDepositAmount?: number;
  refundProcessingFee?: number; // e.g., $25 ACP administrative fee on $1,060 buffer
  unit: 'flat' | 'per-lock' | 'per-foot';
  quantity?: number;
  tariffVersion: string; // e.g., 'ACP Form 4352 Rev. May 26, 2026'
  notes: string;
}

export interface BorderClearanceRule {
  id: string;
  jurisdiction: string; // e.g., 'Canada (CBSA)', 'United States (CBP)'
  triggerOnEnteringCustomsZone?: string;
  appliesOnCorridorIds?: string[];
  authority: string;
  procedure: string;
  phoneOrPortal?: string; // e.g., '1-888-226-7277', 'CBP ROAM app', 'SailClear', 'Click2Clear'
  skipperOnlyShoreRule?: boolean;
  inTransitExemptionNote?: string; // e.g., U.S. Snell & Eisenhower Locks continuous-transit rule
  restrictionsWarning?: string;
  lastVerifiedYear: number;
}

export interface CorridorEdge {
  id: string; // e.g., 'miami-to-halifax-offshore', 'montreal-to-kingston-seaway'
  name: string;
  fromNodeId: string;
  toNodeId: string;
  reversible: boolean;
  sector: ExpandedOceanSector;
  style: ExpandedPassageStyle;
  waterType: WaterType;
  /** Water-following [lon, lat][] polyline so tracks never slice across continents */
  waypoints: [number, number][];
  distanceNM: number;
  /** 2D geographic current vector (u = east kts, v = north kts) — homogeneous per edge */
  currentVector?: { uKts: number; vKts: number; peakOpposingKts?: number; label: string };
  /** Optional intermediate fuel/staging harbor labels (e.g., Trois-Rivières on quebec-city-to-montreal) */
  intermediateFuelStops?: string[];
  constraints: TransitConstraints;
  monthly: MonthlyClimatology[];
  fees: CorridorFeeItem[];
  clearanceRequirements?: BorderClearanceRule[];
  legacyLegNumber?: number; // 1..11 for flagship Italy voyage edges
  anchorageCatalogRef?: string;
}

export interface LayoverBlock {
  nodeId: string;
  reason: 'winter-ice-closure' | 'hurricane-season' | 'spring-staging' | 'refit-or-cruising';
  minStayDays: number;
  targetResumeMonthIndex: number; // 0..11 (e.g., 4 = May; targetResumeDay defaults to 15 for May 15–Jun 1)
  targetResumeDay?: number;
  recommendedHarbors: string[];
  note: string;
}

export interface VoyageScenario {
  /**
   * Canonical curated presets (5):
   * 1. 'sb-to-amalfi-2027'          (Flagship — 9,350 NM)
   * 2. 'sb-to-lake-america-seaway'  (Voyage A2 — 7,082 NM)
   * 3. 'fl-to-toronto-seaway'       (Voyage B1 — 2,620 NM)
   * 4. 'fl-to-toronto-erie'         (Voyage B2 — 1,468 NM)
   * 5. 'gibraltar-to-toronto-trades'(Voyage C1 — 6,600 NM)
   */
  id: string;
  slug: string;
  title: string;
  tagline: string;
  isFlagship?: boolean;
  isCuratedPreset?: boolean;
  vesselProfileId: string; // defaults to 'jeanneau-so-49'
  originNodeId: string;
  destinationNodeId: string;
  defaultStartDateIso: string;
  corridorRefs: Array<{
    edgeId: string;
    direction: 'forward' | 'reverse';
    anchorNightsAtDest?: number;
  }>;
  layovers: LayoverBlock[];
  bounds: GeoBounds;
}
```

**Expanded Unions (`src/types/passages.ts:1-12` — strictly additive):**
- Keep existing `OceanSector` (`'pacific-coastal' | 'caribbean' | 'atlantic-bluewater' | 'mediterranean'`) and add `'gulf-of-mexico' | 'us-east-coast' | 'north-atlantic-westbound' | 'st-lawrence-great-lakes' | 'inland-waterways'` as `ExpandedOceanSector` (or widen `OceanSector` while keeping `/passages` sector tabs filtered to active voyage sectors).
- Keep existing `PassageStyle` and add `'canal-lock-transit' | 'tidal-estuary' | 'inland-river' | 'freshwater-lake' | 'icw-coastal'`.

**Flagship Adapter (`src/data/network/flagship-adapter.ts`):**
- Wraps existing `CANONICAL_PORTS`, `SAILOR_PASSAGES`, and `ROUTE_TRACK` into `VoyageScenario` `'sb-to-amalfi-2027'` with `legacyLegNumber: 1..11` without mutating or duplicating a single existing anchorage or port file.

---

### Pillar 3: Feasibility Engine, 4-Gate Seasonal Calendar, Layover Engine & Pareto Pathfinder

#### 3.1 `TransitConstraints` Feasibility Evaluator (`src/lib/transit-constraints.ts`)
```ts
export type FeasibilityVerdict = 'PASS' | 'CAUTION' | 'CONDITIONAL_MAST_DOWN' | 'BLOCKED';
/** Advisory findings ('INFO') inform crew without downgrading a 'PASS' corridor verdict */
export type FindingSeverity = 'INFO' | 'CAUTION' | 'CONDITIONAL_MAST_DOWN' | 'BLOCKED';

export interface FeasibilityFinding {
  code:
    | 'DRAFT_BLOCKED'
    | 'DRAFT_SHOAL_BLOCKED'
    | 'DRAFT_SHOAL_CAUTION'
    | 'AIR_DRAFT_BLOCKED'
    | 'AIR_DRAFT_MAST_UNSTEP_REQUIRED'
    | 'AIR_DRAFT_HIGH_WATER_CAUTION'
    | 'MAST_FURLING_OVERHANG_WARNING'
    | 'BEAM_OR_LOA_BLOCKED'
    | 'MIN_SPEED_BLOCKED'
    | 'STANDARD_SPEED_SURCHARGE'
    | 'LOCK_SEASON_CLOSED'
    | 'SEA_ICE_CLOSED'
    | 'SCHEDULED_CLOSURE'
    | 'HURRICANE_PEAK_CAUTION'
    | 'FUEL_RANGE_EXCEEDED'
    | 'CURRENT_EXCEEDS_HULL_SPEED'
    | 'TIDAL_GATE_REQUIRED'
    | 'WATERMAKER_INLAND_DISABLED';
  severity: FindingSeverity;
  /** True for vessel-geometry/speed physical blocks; false for date-deferrable seasonal gates */
  isPhysicalBlock?: boolean;
  limitingStructure?: string;
  requiredValue?: string;
  vesselValue?: string;
  message: string;
  mitigation?: string;
}

export interface FeasibilityResult {
  edgeId: string;
  verdict: FeasibilityVerdict;
  hasPhysicalBlock: boolean;
  hasTemporalBlock: boolean;
  findings: FeasibilityFinding[];
  mastUnstepRequired: boolean;
  estimatedTransitHours: number;
  effectiveFuelRangeNM?: number;
}

// Canonical signature (aligned across Spec, Plan & PROJECT.md)
export function evaluateCorridorFeasibility(
  edge: CorridorEdge,
  vessel: VesselEnvelope,
  transitStartDate: Date,
  transitEndDate: Date,
  options?: {
    direction?: 'forward' | 'reverse';
    tideSafetyBufferFt?: number; // default: 0.5 ft for 'inland-canal', 1.0 ft otherwise
    keelSafetyMarginFt?: number; // default: 0.75 ft for freshwater/inland (+0.15–0.20 ft sinkage), 0.5 ft coastal
    skipSeasonalGates?: boolean; // used in Stage 1 physical-feasibility graph pruning
  }
): FeasibilityResult;
```

**Deterministic Evaluation & Rollup Rules:**
1. **Verdict Rollup Precedence:** `BLOCKED > CONDITIONAL_MAST_DOWN > CAUTION > PASS`. Findings with `severity: 'INFO'` (`WATERMAKER_INLAND_DISABLED`, `STANDARD_SPEED_SURCHARGE`) are surfaced in the UI & ledger **without downgrading `'PASS'` to `'CAUTION'`** (preserving `'PASS'` on Panama Canal, St. Lawrence Seaway, and Welland Canal!).
2. **Keel Draft & Shoaling Gate:**
   - Default keel safety margin: `0.75 ft` for `'inland-canal' | 'inland-river' | 'freshwater-lake'` (accounting for `~0.15–0.20 ft` freshwater buoyancy sinkage + cruising load) and `0.5 ft` for saltwater/coastal corridors (configurable `0.75–1.0 ft` inland via `options.keelSafetyMarginFt`).
   - `if (constraints.minControllingDepthFt < vessel.draftFt + keelMarginFt)` → **`BLOCKED`** (`DRAFT_BLOCKED`, `isPhysicalBlock: true`; e.g., Chambly `6.5'`, Trent-Severn `6.0'`, Rideau `5.0'` vs. `7.08'` draft).
   - **Disambiguated Shoaling:** `if (shoalingAdvisoryFt < vessel.draftFt)` → **`BLOCKED`** (`DRAFT_SHOAL_BLOCKED`, `isPhysicalBlock: true`, e.g., ICW `5.5–6.5 ft` shoals vs. `7.08 ft` keel); `else if (shoalingAdvisoryFt <= vessel.draftFt + 1.0)` → **`CAUTION`** (`DRAFT_SHOAL_CAUTION`).
3. **Operational Air Draft Gate:**
   - Water-level buffer: `tideBufferFt = options?.tideSafetyBufferFt ?? (edge.waterType === 'inland-canal' ? 0.5 : 1.0)` (regulated canal pools use `0.5 ft`; tidal coastal corridors use `1.0 ft`).
   - Compute `requiredClearanceFt = vessel.airDraftFt + vessel.mastheadMarginFt + tideBufferFt` (`64.5 + 2.5 + 1.0 = 68.0 ft` on tidal ICW).
   - If `maxFixedAirDraftFt < requiredClearanceFt`:
     - When `mastUnstepPermitted && vessel.mastUnsteppable`: **require explicit `vessel.unsteppedAirDraftFt`** (never silently guess `15 ft`; if undefined, fail closed to `BLOCKED`). If `vessel.unsteppedAirDraftFt + tideBufferFt <= maxFixedAirDraftFt` → **`CONDITIONAL_MAST_DOWN`** (`AIR_DRAFT_MAST_UNSTEP_REQUIRED`, plus `MAST_FURLING_OVERHANG_WARNING` [`CAUTION`] whenever `vessel.mastType === 'in-mast-furling'` or `(vessel.unsteppedDeckOverhangFt ?? 0) > 6`).
     - **Western Erie High-Water Guard:** On regulated canal pools (`tideBufferFt = 0.5 ft`), *Sur La Mer* (`14.5 + 0.5 = 15.0 ft`) clears Western Erie's `15.5 ft` nominal clearance as **`CONDITIONAL_MAST_DOWN`**, and if `highWaterAirDraftFt` (`15.0 ft`) leaves `< 0.5 ft` net margin (`14.5 + 0.5 >= highWaterAirDraftFt`), emits **`AIR_DRAFT_HIGH_WATER_CAUTION` (`CAUTION`)** rather than silently flipping nominal Western Erie to `BLOCKED`.
     - Else (e.g., ICW `56'`/`64'`/`65'`, Okeechobee `49'`, GIWW `50'`) → **`BLOCKED`** (`AIR_DRAFT_BLOCKED`, `isPhysicalBlock: true`).
4. **Speed, Lock Dimensions & Watermaker Gate:**
   - Check `loaFt <= maxLoaFt`, `beamFt <= maxBeamFt` (`BEAM_OR_LOA_BLOCKED`, `isPhysicalBlock: true`), and `cruisingMotorSpeedKts >= minRequiredMotorSpeedKts` (`MIN_SPEED_BLOCKED`, `isPhysicalBlock: true` for Panama `5 kt` abort floor).
   - If `maxSustainedMotorSpeedKts < standardSpeedKts` (Panama `7.8 < 8.0 kts`), emit **`STANDARD_SPEED_SURCHARGE` (`severity: 'INFO'`)** noting the `$550` ACP delay tariff without downgrading `'PASS'`.
   - If `edge.waterType` is `'inland-canal' | 'inland-river' | 'freshwater-lake'` and `!vessel.freshwaterWatermakerAllowed`, emit **`WATERMAKER_INLAND_DISABLED` (`severity: 'INFO'`)**.
5. **4-Gate Seasonal Calendar Gate (Wrap-Safe & Leap-Year-2028-Safe):**
   - Given UTC passage interval `[transitStartDate, transitEndDate]` (`transitStartDate <= transitEndDate`), iterate day-by-day in UTC (clamped to max 366 days) extracting `(month, day)` formatted as `'MM-DD'` — naturally handling year boundaries (`Dec 31 → Jan 1`) and **leap year `2028-02-29`** (comparing `'02-29'` cleanly between `'02-28'` and `'03-01'` without fragile day-of-year integer offsets).
   - For each `SeasonalGateWindow`, evaluate `specificClosureIso` (exact UTC ISO date overlap) and every entry in `windows[]` using wrap-safe check (`w.startMmDd <= w.endMmDd ? (d >= w.startMmDd && d <= w.endMmDd) : (d >= w.startMmDd || d <= w.endMmDd)`):
     - `pleasure-craft-locks`: **Strictly checks pleasure-craft dates, NOT commercial shipping dates**:
       - SLSMC MLO 2026: `10-19..05-07` (`BLOCKED`), `05-08..05-10` (`CAUTION`, Pre-Open), **`05-11..05-14` (`BLOCKED`, closed gap before official opening)**, `09-08..10-18` (`CAUTION`, Late Season directional days).
       - Welland 2026: `10-26..04-30` (`BLOCKED`), `09-28..10-02` (`BLOCKED`, gap before Late Season), `10-03..10-25` (`CAUTION`, weekends only: Upbound Sat, Downbound Sun).
       - NYS Canals 2026: `10-15..05-14` (`BLOCKED`).
     - `sea-ice-icebergs`: Gulf of St. Lawrence / Cabot Strait (`12-01..05-15` `BLOCKED`, `05-16..06-15` `CAUTION` for residual Anticosti ice & Grand Banks icebergs).
     - `scheduled-closure`: Exact ISO maintenance windows (e.g., Okeechobee USACE Notice `2026-015`: `2027-01-04..2027-04-30` `BLOCKED`).
     - `tropical-cyclone`: East Pacific (`05-15..11-30`), Atlantic/Gulf/Caribbean (`06-01..07-31` & `11-01..11-30` `CAUTION`, `08-01..10-31` peak `BLOCKED`/high-risk).

#### 3.2 Multi-Season Layover Engine (`src/lib/layover-engine.ts`)
- Canonical signature (aligned across Spec, Plan & `PROJECT.md`):
  ```ts
  export function computeVoyageTimeline(
    scenario: VoyageScenario,
    edgeMap: ReadonlyMap<string, CorridorEdge>,
    nodeMap: ReadonlyMap<string, NavNode>,
    vessel: VesselEnvelope,
    startDateIso: string
  ): VoyageTimelineResult;
  ```
- Replaces the single-year `Oct 28, 2027` loop in `src/lib/passage-planner.ts:175-328` with a multi-year UTC calendar cursor.
- **Layover Resume Rule (Eliminating Boundary Bugs):** When a `LayoverBlock` triggers at an `isWinterLayoverHub` node (`antigua`, `st-martin`, `nassau-bahamas`, `miami` — excluding `bermuda` at `32°N` winter gales so auto-layover picks Caribbean/FL hubs matching Plan Task 2.2) — or during Voyage A2's spring staging pause — compute `minDepartDate = addUtcDays(arriveDate, layover.minStayDays)` and the target resume date (`targetResumeMonthIndex`, `targetResumeDay ?? 15`, advancing to next calendar year only if strictly before `arriveDate`), then set **`resumeDate = max(targetResumeDate, minDepartDate)`**. For Voyage C1 departing Gibraltar `2027-11-15`, wintering in Antigua/St. Martin and resuming **`May 15–Jun 1`** lands in Halifax mid-June (ice-clear) and Toronto late June/July across **9–10 months spanning two calendar years** without false storm/ice errors.

#### 3.3 Two-Stage Multi-Season Pareto Route Finder (`src/lib/corridor-router.ts`)
```ts
// src/types/routing.ts (continued)
export type RouteOptimizationMode =
  | 'mast-up-only'
  | 'fastest'
  | 'shortest'
  | 'lowest-risk'
  | 'compare-all';

export interface RouteGraph {
  nodes: ReadonlyMap<string, NavNode>;
  edges: ReadonlyMap<string, CorridorEdge>;
}

export interface RouteQuery {
  originNodeId: string;
  destinationNodeId: string;
  startDateIso: string;
  mode: RouteOptimizationMode;
  allowMultiSeasonLayovers?: boolean; // default: true
  maxCandidates?: number; // default: 3
}

export interface RejectedCorridorDiagnostic {
  edgeId: string;
  corridorName: string;
  verdict: 'BLOCKED';
  reasons: FeasibilityFinding[];
  summary: string;
}

export interface RankedRouteCandidate {
  id: string;
  label: string;
  scenario: VoyageScenario;
  overallVerdict: FeasibilityVerdict;
  totalDistanceNM: number;
  totalUnderwayDays: number;
  totalLayoverDays: number;
  totalLocks: number;
  mastUnstepRequired: boolean;
  timeline: VoyageTimelineResult;
  legFeasibility: FeasibilityResult[];
  paretoTags: string[]; // e.g., ['Mast-Up PASS', 'Shortest Distance', 'Lowest Weather Risk']
}

export interface RouteSearchResult {
  candidates: RankedRouteCandidate[];
  rejectedCorridors: RejectedCorridorDiagnostic[];
  diagnostics: string[];
}

// Canonical signature (aligned across Spec, Plan & PROJECT.md)
export function findNavigableRoutes(
  query: RouteQuery,
  graph: RouteGraph,
  vessel: VesselEnvelope
): RouteSearchResult;
```

- **Solving the Multi-Season Pathfinder Paradox (2-Stage Search):**
  - **Stage 1 (Physical-Feasibility K-Shortest Search):** Run Yen's K-shortest / multi-objective Dijkstra over `graph.edges`, calling `evaluateCorridorFeasibility(..., { skipSeasonalGates: true })` to prune **ONLY physical hard blocks** (`DRAFT_BLOCKED`, `DRAFT_SHOAL_BLOCKED`, `AIR_DRAFT_BLOCKED`, `BEAM_OR_LOA_BLOCKED`, `MIN_SPEED_BLOCKED` — plus `CONDITIONAL_MAST_DOWN` when `mode === 'mast-up-only'`). Every pruned well-known corridor (ICW, Okeechobee, Chambly, Trent-Severn, Rideau) is recorded in `rejectedCorridors[]` with structured human-readable reasons. **Temporal/seasonal gates (`LOCK_SEASON_CLOSED`, `SEA_ICE_CLOSED`, `SCHEDULED_CLOSURE`) are NOT statically pruned in Stage 1.**
  - **Stage 2 (Timeline Evaluation & Layover Synthesis):** For each physically feasible candidate path, run `computeVoyageTimeline(...)`. If a downstream edge hits a deferrable seasonal block (`hasTemporalBlock === true`) and `query.allowMultiSeasonLayovers !== false`, invoke `proposeLayoverBlocks(...)` to insert an automatic `LayoverBlock` at the nearest upstream `isWinterLayoverHub` node (`antigua`, `st-martin`, `nassau-bahamas`, `miami` — NOT `bermuda`) advancing the clock via `max(targetResumeDate, arriveDate + minStayDays)` to the next open gate window, then re-evaluate full 4-gate feasibility and rank the Top 2–3 Pareto-distinct candidates.
  - **Guaranteed Result for Voyage C1 (`Gibraltar → Toronto`, `2027-11-15`):** Stage 1 finds the Trade-Wind Southern Arc path cleanly; Stage 2 detects that arriving Montreal in Jan/Feb hits `LOCK_SEASON_CLOSED`, synthesizes the Caribbean winter `LayoverBlock` at `st-martin` (resuming `May 15–Jun 1`), re-evaluates without seasonal blocks (`overallVerdict !== 'BLOCKED'` on zero-night synthetic inputs, or clean **`PASS`** with Las Palmas/Halifax staging nights in the C1 preset), and ranks **C1 #1** instead of pruning it!

---

### Pillar 4: Directional Vector Currents, Fuel-Range Physics & Regulatory Ledger

#### 4.1 2D Vector Current Projection & Bidirectional `route-builder.ts`
Replace scalar `passage.currentAssistKts` (`src/lib/route-builder.ts:589`, `src/lib/passage-planner.ts:129,202`) with true 2D vector projection onto each hop's forward azimuth bearing $\theta$:

```ts
// src/lib/corridor-physics.ts
export function projectCurrentAlongBearing(
  current: { uKts: number; vKts: number } | undefined,
  bearingDeg: number
): number {
  if (!current) return 0;
  const rad = (bearingDeg * Math.PI) / 180;
  // Unit bearing vector: east = sin(theta), north = cos(theta)
  const alongTrackKts = current.uKts * Math.sin(rad) + current.vKts * Math.cos(rad);
  return Number(alongTrackKts.toFixed(2));
}
```

- **Concrete Real-World Behavior (Homogeneous Per-Edge Vectors):**
  - Gulf Stream northbound (`u = +1.0, v = +2.3`, heading `025°T`) → **`+2.51 kts` boost** northbound, **`-2.51 kts` penalty** southbound.
  - Strait of Gibraltar (`u = +2.2, v = 0.0`): eastbound (`090°T`) → **`+2.2 kts` boost**; westbound (`270°T`, Voyage C) → **`-2.2 kts` opposing current** (triggers `TIDAL_GATE_REQUIRED` coastal margin strategy!).
  - St. Lawrence River upriver (`quebec-city-to-montreal`, `u = +2.4, v = +1.8`, heading `235°T` SW) → **`-3.0 kts` opposing current**! Because the Halifax → Toronto route is split into **6 hydrographically homogeneous edges** (`halifax-to-cabot-strait`, `cabot-to-tadoussac`, `tadoussac-to-quebec-city`, `quebec-city-to-montreal`, `montreal-to-kingston-seaway`, `kingston-to-toronto`), river outflow never projects a false tailwind onto the NE-bearing Nova Scotia coast!
- **Reverse Stop Ordering & Opposing-Current Realism in `src/lib/route-builder.ts`:**
  - Add an optional `options?: { preserveOrder?: boolean; direction?: 'forward' | 'reverse'; currentVector?: { uKts: number; vKts: number }; defaultStartDate?: Date; vessel?: VesselEnvelope }` parameter to `buildPresetSelection` (`:271-313`) and `computeCustomRoute` (`:449-592`).
  - Default behavior (`preserveOrder = false`) stays **100% identical** for all existing flagship tests (normalizing inverted Point A/B). When `preserveOrder = true` (or `direction === 'reverse'`), `computeCustomRoute` preserves explicit sequence order without sorting by `idx` (`:483`), replaces the hardcoded Leg-9 `'sagres-cape-st-vincent'` check (`:366`) with a data-driven `stop.isMandatoryCorner` flag, and derives start date from the active voyage rather than `monthIndex >= 9 ? 2027 : 2028` (`:428`).
  - **Fix `route-builder.ts:589-591` STW-Before-Current Motor Floor & Impassable Guard:** When `options.currentVector` is provided, apply the `0.86` offshore realism factor and the motoring/motor-sail floor to **speed through water (STW) BEFORE adding `projectedCurrentKts`**, and guard `rawSogKts <= 0.5` so `sailHours` is never divided by `<= 0` (legacy calls without `currentVector` retain byte-for-byte baseline output):
    ```ts
    const motorCruiseKts = options.vessel?.cruisingMotorSpeedKts ?? 6.8;
    const sailStwKts = adjustedPolar * 0.86;
    const stwKts = (isHeadwind || isCalm)
      ? Math.max(sailStwKts, motorCruiseKts)
      : Math.max(sailStwKts, 4.6);
    const rawSogKts = stwKts + projectedCurrentKts;
    // If rawSogKts <= 0.5 -> flag impassableAgainstCurrent / TIDAL_GATE_REQUIRED (never divide by <= 0)
    ```
    Verified math: calm or `10 kt` headwind + `-2.8 kt` St. Lawrence outflow yields **`+4.0 kts`** (`35.0 hrs` for `140 NM`, instead of negative hours from dropping the floor); calm + `-2.2 kt` Gibraltar westbound yields **`+4.6 kts`** (`30.4 hrs`); and `-7.5 kt` Tadoussac ebb cleanly flags `impassableAgainstCurrent` / `TIDAL_GATE_REQUIRED` (never negative hours or `Infinity`/`NaN`).

#### 4.2 Opposing-Current Effective Fuel-Range Validator
When a hop or river corridor is motoring-dominated (headwind `TWA < 38°`, calm `< 5 kts`, or `style === 'canal-lock-transit' | 'inland-river' | 'tidal-estuary'`):
$$\text{rawSogKts} = \text{vessel.cruisingMotorSpeedKts} + \text{projectedCurrentKts}$$
- **No Artificial `1.5 kt` Floor:**
  - If `rawSogKts <= 0.5`: return `{ impassableAgainstCurrent: true, effectiveSogKts: 0, effectiveRangeNM: 0 }` and emit **`CURRENT_EXCEEDS_HULL_SPEED`** + **`TIDAL_GATE_REQUIRED`** (for *Sur La Mer*'s `6.8 kt` cruise, exact cutoff is **`-6.3` to `-9.0 kts`**, e.g., `-6.3`, `-7.5`, `-8.0`, `-9.0 kts` peak Tadoussac ebb → `0 NM` / impassable flood-tide gate rather than inventing `+113.7 NM` of forward headway!).
  - If `0.5 < rawSogKts < 1.5`: compute true $\text{effectiveRangeNM} = (\text{fuelUsableLiters} / \text{fuelBurnLph}) \times \text{rawSogKts}$ with an explicit high-burn / marginal-headway warning (`impassableAgainstCurrent: false`; for *Sur La Mer*, covers **`-5.4` to `-6.2 kts`**, including **`-6.0 kts`** → `rawSogKts = +0.80 kt`, `60.6 NM` effective range).
  - Otherwise (`rawSogKts >= 1.5`): compute $\text{effectiveRangeNM} = (\text{fuelUsableLiters} / \text{fuelBurnLph}) \times \text{rawSogKts}$.
- On the St. Lawrence upriver (`6.8 kts - 2.8 kts = 4.0 kts` SOG), *Sur La Mer*'s `288 L` usable diesel (`75.8 hrs`) drops from **`515.4 NM`** calm-water range to **`303.2 NM` over ground** — automatically emitting `FUEL_RANGE_EXCEEDED` across the `415 NM` channel (`~380 NM` Haversine centerline) `Tadoussac → Kingston` upriver+Seaway stretch (`110 + 140 + 165 = 415 NM`) and highlighting mandatory fuel docks (`Tadoussac`, `Quebec City`, `Trois-Rivières`, `Montreal/Valleyfield`).

#### 4.3 Unified Multi-Basin Wind, Current & Hazard Field (`src/lib/climatology-field.ts`)
Consolidates the two diverging wind functions (`src/lib/voyage-math.ts:152-203` and `src/lib/globe-geojson.ts:146-174`) into a single basin-aware climatology field (keeping legacy exports as thin wrappers):
- **Mandatory Y-Axis Coordinate Convention Guard:** `climatology-field.ts:getBasinWindVector(lon, lat, monthNum)` strictly returns **geographic convention `{ uEast, vNorth }` (`+uEast = East`, `+vNorth = North`)**.
  - `src/lib/globe-geojson.ts:getWindVectorAt` returns `{ dx: uEast, dy: vNorth }` (`+dy = North`, matching `WindOverlayCanvas.tsx:106` & `FlatChartCanvas.tsx:460,650`).
  - `src/lib/voyage-math.ts:getWindVector` **explicitly negates `v = -vNorth`** (`+v = South`, screen-space Y-down) to preserve 100% backward compatibility with `tests/unit/voyage-math.test.ts:117-122` (`expect(vec.v).toBeGreaterThan(0)` for southward Baja wind).
- **Added Basin Climatology:**
  - **Gulf of Mexico / America:** Loop Current (`+2–3 kts` clockwise), winter northers (Nov–Mar), hurricane zone (Jun–Nov).
  - **U.S. East Coast & Gulf Stream:** Cape Hatteras winter gales (Nov–Apr), Gulf Stream north wall.
  - **Grand Banks, Labrador & Gulf of St. Lawrence:** Labrador coastal current (`-0.5–1.0 kt`), spring icebergs & advection fog (Apr–Jun), winter sea ice (Dec–mid-May).
  - **St. Lawrence River & Great Lakes:** Prevailing SW/W summer lake breezes, autumn gales (Oct–Nov), winter freeze-up (Dec–Apr).
  - **Westbound Canary / Trade-Wind Belt (`14°–28°N`):** Reliable NE trades (Nov–Apr) and Azores High seasonal migration.

#### 4.4 Border Clearance & Versioned Transit Fee Ledger (`src/lib/regulatory-ledger.ts`)
Computes a chronological sovereign crossing & budget dossier for any composed `VoyageScenario`:
- **Border Clearances (`BorderClearanceRule`):**
  - **Canada (CBSA):** Report immediately upon entering Canadian waters at a designated **Telephone Reporting Site (TRS/M)** via **CBSA TRC `1-888-226-7277`** (or NEXUS Marine); only skipper steps ashore to call; strict zero-tolerance firearms/restricted-items declaration.
  - **U.S. Entry & Seaway In-Transit:** **CBP ROAM app** for Florida, NYC, Oswego, or any U.S. Lake Ontario landing; explicit callout for **U.S. Snell & Eisenhower Locks (Massena, NY)** inside Canadian MLO Seaway transit (continuous transit without mooring/landing onshore vs. CBP reporting if tying up).
  - **Existing International Regimes:** Schengen 90/180 clock (Gibraltar/Spain/Portugal/Italy), Panama Zarpe & 96h ACP pre-arrival notice, Mexico TIP/FMM, Bahamas Click2Clear, Bermuda SailClear.
- **Versioned Transit Fee Ledger:** Separates **upfront cash required**, **refundable security deposits**, **refund processing fees**, and **net transit cost** with explicit `tariffVersion` tags (fixing the stale `~$1,750` Panama toll in `src/data/playbooks.ts:112-116` to May 26, 2026 ACP Form 4352 `$3,975` upfront / `$1,060` refundable buffer less `$25` processing fee = **`$2,940` net**).

---

### Pillar 5: Unbounded MapLibre Visualization, Inland Weather, Additive Persistence & `/voyages` UI

#### 5.1 Unbounded Multi-Basin MapLibre Visualization
1. **Dynamic `GeoBounds`, Pole Clamping & Progress Scale:**
   - Extend `projectMercator(lon, lat, width, height, bounds = FLAGSHIP_BOUNDS)` and `unprojectMercator(...)` (`src/lib/voyage-math.ts:4-49`) so legacy callers keep `LON_MIN=-126..20.5, LAT_MIN=4.0..47.2` while multi-destination routes dynamically fit up to `56°N+` (Gulf of St. Lawrence, Anticosti, Belle Isle, Lake Superior). Clamp `mercatorY` input latitudes to `[-85.0511, 85.0511]` to prevent `±Infinity` near poles.
   - Generalize `getBoatPosition` (`src/lib/voyage-math.ts:108-147`) and GeoJSON builders (`src/lib/globe-geojson.ts:294-414`) to accept an optional `voyage` / `maxProgress = Math.max(0, (portIndices.length - 1) * 100)` (defaulting to `1100` when omitted):
     - Guard `track.length < 2 || portIndices.length < 2` (returning `track[0]` cleanly with `maxProgress = 0` instead of indexing `track[-1]`).
     - Normalize longitude deltas across the antimeridian: `dLon = ((pB.lon - pA.lon + 540) % 360) - 180` and wrap the interpolated result back to `[-180, 180]` so trans-Pacific midpoints stay near `±180°` rather than jumping to `lon = 0°` (West Africa); also pass this normalized `dLon` into `headingRad = Math.atan2(-(mercatorY(pB.lat) - mercatorY(pA.lat)), dLon)` (`src/lib/voyage-math.ts:132-135`) so 2D Mercator icon rotation does not flip 180° across `±180°`.
     - In `buildBoatFeatureGeoJSON` (`src/lib/globe-geojson.ts:363`), replace hardcoded `clamped < 1096` with `clamped < Math.max(0, maxProgress - 4)` so voyages with `< 11` legs compute accurate arrival headings instead of defaulting to `0°`.
2. **Unclamped Orbital Globe, Wind Particle Respawn Box & Regex Guard:**
   - Remove the hardcoded `lat <= 40°N` / `39°N` camera clamps (`src/components/home/SatelliteGlobeMap.tsx:83-85,723,794`) when rendering non-flagship voyages, and parameterize **BOTH** the mount particle spawn (`src/components/home/WindOverlayCanvas.tsx:36-47`) **AND** the animation-loop particle kill-box & respawn bounds (`src/components/home/WindOverlayCanvas.tsx:109-120`) via `bounds: GeoBounds` (`boundsRef`) so St. Lawrence (`48°–52°N`) wind streamlines are never culled on Frame 1.
   - **Flagship `SatelliteGlobeMap.tsx` Regex Guardrail:** Do **NOT** mutate the flagship anchorages `useEffect` in `SatelliteGlobeMap.tsx` (locked by exact source regexes in `tests/unit/globe-playback-stability.test.ts:39-41`, `tests/blackbox/challenger-visual-craft.test.ts:113`, and `tests/blackbox/visual-editorial-polish.test.ts:33`); render non-flagship corridor overlays in a separate `useEffect` or inside the dedicated `VoyageCorridorMap.tsx` component.
   - **Antimeridian (`±180°`) Splitting Without Breaking Existing Callers:** Keep `densifyGreatCircleCoords(coords, maxSegmentDeg): [number, number][]` (`src/lib/globe-geojson.ts:252-255`) return type **100% untouched** (preserving all 4 existing callers at `src/lib/globe-geojson.ts:286,348,576,652` and `tests/unit/globe-geojson.test.ts:233`). Add a dedicated `splitAntimeridianCoords(coords: [number, number][]): [number, number][][]` helper that inserts exact linearly-interpolated `[+180, crossLat]` and `[-180, crossLat]` boundary vertices on both halves of every `|Δlon| > 180°` crossing (eliminating the ~140 NM visual dateline gap), and emit `Feature<LineString | MultiLineString>` via `toAntimeridianSafeGeometry` / `buildVoyageTrackGeoJSON`.
3. **2D Flat Mode for Inland / Great Lakes Routes:**
   - `FlatChartCanvas.tsx` draws hand-authored `LAND_POLYGONS` (`src/data/route-track.ts:111-177`) with **no Great Lakes or St. Lawrence water cutouts**. Rather than hand-maintaining inland polygon cutouts, **multi-destination and inland routes render 2D Flat Chart mode via MapLibre GL 2D Mercator (`createNauticalChartStyle` at `src/lib/maplibre-style.ts:124`) inside `VoyageCorridorMap.tsx`**, which already renders Esri `World_Topo_Map` + OpenSeaMap seamarks globally to `z17` with zero API keys! `FlatChartCanvas` remains strictly for the flagship `/` flat fallback.
4. **Corridor Styling, Clearance Pins & Multi-Track Comparison:**
   - Style edges distinctly by `waterType` (solid pelagic navy for offshore ocean, dashed teal for coastal, amber lock-line for canals/Seaway, crimson dashed for blocked corridors in comparison view).
   - Render interactive GeoJSON clearance/lock markers at choke points (Miraflores, St-Lambert, Snell/Eisenhower, Troy Lock, Oswego, Julia Tuttle 56' bridge, Chambly 6.5' lock) showing depth/air-draft vs. *Sur La Mer*.
   - Support rendering 2–3 overlaid `VoyageScenario` tracks simultaneously in comparison mode, always enabling `cooperativeGestures: true` (`tests/blackbox/navigation-integrity.test.ts:894-902`).

#### 5.2 Inland Weather API Generalization (`src/types/pilotage.ts`, `src/lib/marine-weather.ts` & `src/app/api/marine-weather/route.ts`)
- **Type Widening (`src/types/pilotage.ts:160-184` & `src/lib/marine-weather.ts:96-102,224-268`):** Widen `LiveMarineWeatherResponse.portSlug` to `CanonicalPortSlug | string`, add optional `nodeId?: string` and `marineMode?: 'ocean-marine' | 'inland-wind-only' | 'inland-buoy'`, and widen `PortWeatherTarget.slug`, `createFallbackMarineWeather`, and `normalizeOpenMeteoResponses` so non-flagship inland nodes compile cleanly under `tsc --noEmit`.
- **Backward-Compatible Route & Missing-Param 400 Contract:** Extend `GET /api/marine-weather` to accept `?nodeId=<NavNode.id>` alongside legacy `?slug=<CanonicalPortSlug>&approach=<id>`, validating strictly against the server-side `NAV_NODES` + `CANONICAL_PORTS` registry (zero SSRF). Keep the word `"slug"` in the empty-query `400` error message (e.g., `"Missing required port slug or nodeId parameter"`) so `tests/unit/marine-weather-api.test.ts:283-288` (`/slug/i`) passes unmodified.
- **Inland Degradation & Hardened Buoy Adapter (`src/lib/buoy-adapter.ts`):** When `target.isInland === true` (e.g., `toronto`, `montreal`, `quebec-city`, `oswego-ny`, `chicago-monroe`), bypass `marine-api.open-meteo.com/v1/marine`, fetch `api.open-meteo.com/v1/forecast` (10m wind, gusts, barometer), and return `marineMode: 'inland-wind-only'` (or `'inland-buoy'` via `src/lib/buoy-adapter.ts`). `buoy-adapter.ts` MUST enforce a **hardcoded server-side station allowlist map** (e.g., `'toronto' → ['45159', '45012']`), **fixed upstream host guard** (`ndbc.noaa.gov` / `api.weather.gc.ca`), `4`-second `AbortSignal.timeout(4000)`, and `next: { revalidate: 900 }` caching with silent graceful fallback to `'inland-wind-only'`.

#### 5.3 Additive Supabase Persistence, Live API Scoping & Security Hardening
Migration `supabase/migrations/20261224000000_multi_voyage_modeling.sql` (strictly additive, 100% idempotent on re-run, zero destructive drops of user data):

- **`anchorage_votes` PK Decision (Option A — Physical-Place Global Votes):** `public.anchorage_votes` intentionally retains its existing `primary key (anchorage_id, crew_id)` (`20261223000000:141`) **without** adding a conflicting `voyage_id` column. Crew "heart" votes on shared physical anchorages (e.g., Santa Barbara, Cabo San Lucas, Panama, Bermuda, Gibraltar) are **physical-anchorage-scoped across voyages**, consistent with `src/lib/route-builder.ts:32-34` and `src/app/api/passages/state/route.ts:114-131` (`votesByShared` / `notesByShared`). Only `anchorage_votes_leg_number_check` is relaxed to `leg_number >= 1`. `public.anchorage_notes` adds `voyage_id` + composite index `(voyage_id, leg_number)` for leg-scoped notes while shared physical harbor tips (`notesByShared` in `state/route.ts:114-131`) remain cross-voyage visible by `anchorage_id`.

```sql
-- 1. Add voyage_id & corridor_id to voyage-scoped planner/crew tables with flagship default
--    (anchorage_votes intentionally remains physical-anchorage-scoped via PK (anchorage_id, crew_id))
alter table public.leg_registrations
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027',
  add column if not exists corridor_id text;

alter table public.passage_plans
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027',
  add column if not exists corridor_id text;

alter table public.custom_anchorages
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027',
  add column if not exists corridor_id text;

alter table public.anchorage_notes
  add column if not exists voyage_id text not null default 'sb-to-amalfi-2027';

-- 2. Idempotently relax rigid leg_number (1..11) -> (>= 1) & raise cumulative_nm cap (12000 -> 50000)
alter table public.leg_registrations drop constraint if exists leg_registrations_leg_number_check;
alter table public.leg_registrations add constraint leg_registrations_leg_number_check check (leg_number >= 1);
alter table public.leg_registrations drop constraint if exists leg_registrations_crew_id_leg_number_key;
alter table public.leg_registrations drop constraint if exists leg_registrations_crew_voyage_leg_key;
alter table public.leg_registrations add constraint leg_registrations_crew_voyage_leg_key unique (crew_id, voyage_id, leg_number);

alter table public.passage_plans drop constraint if exists passage_plans_leg_number_check;
alter table public.passage_plans add constraint passage_plans_leg_number_check check (leg_number >= 1);

alter table public.custom_anchorages drop constraint if exists custom_anchorages_leg_number_check;
alter table public.custom_anchorages add constraint custom_anchorages_leg_number_check check (leg_number >= 1);
alter table public.custom_anchorages drop constraint if exists custom_anchorages_milepost_nm_check;
alter table public.custom_anchorages add constraint custom_anchorages_milepost_nm_check check (milepost_nm between 0 and 25000);

alter table public.anchorage_votes drop constraint if exists anchorage_votes_leg_number_check;
alter table public.anchorage_votes add constraint anchorage_votes_leg_number_check check (leg_number >= 1);

alter table public.anchorage_notes drop constraint if exists anchorage_notes_leg_number_check;
alter table public.anchorage_notes add constraint anchorage_notes_leg_number_check check (leg_number >= 1);

alter table public.voyage_dispatches drop constraint if exists voyage_dispatches_cumulative_nm_check;
alter table public.voyage_dispatches add constraint voyage_dispatches_cumulative_nm_check check (cumulative_nm between 0 and 50000);

-- 3. Composite (voyage_id, leg_number) indexes for fast voyage-scoped reads & unpinning
create index if not exists idx_leg_registrations_voyage_leg
  on public.leg_registrations (voyage_id, leg_number);

create index if not exists idx_passage_plans_voyage_leg
  on public.passage_plans (voyage_id, leg_number);

create index if not exists idx_custom_anchorages_voyage_leg
  on public.custom_anchorages (voyage_id, leg_number);

create index if not exists idx_anchorage_notes_voyage_leg
  on public.anchorage_notes (voyage_id, leg_number);

-- 4. New multi-destination voyage scenarios table (public SELECT, service-role writes)
create table if not exists public.voyage_scenarios (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (char_length(slug) between 3 and 80),
  crew_id uuid not null references public.crew_accounts(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  description text check (description is null or char_length(description) <= 400),
  vessel_profile_id text not null default 'jeanneau-so-49',
  origin_node_id text not null,
  destination_node_id text not null,
  corridor_refs jsonb not null default '[]'::jsonb,
  layovers jsonb not null default '[]'::jsonb,
  start_date date not null,
  naming_mode text not null default 'dual' check (naming_mode in ('dual', 'international', 'us-federal')),
  is_official boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.voyage_scenarios enable row level security;
drop policy if exists "voyage_scenarios_public_read" on public.voyage_scenarios;
create policy "voyage_scenarios_public_read"
  on public.voyage_scenarios for select to anon, authenticated using (true);

create index if not exists idx_voyage_scenarios_origin_dest
  on public.voyage_scenarios (origin_node_id, destination_node_id, updated_at desc);
```

- **Live API Scoping, `onConflict` & Voyage-Aware Leg Validation:**
  1. **Voyage-Aware Leg Validation (`1 <= legNumber <= getVoyageLegCount(voyageId)`):** Across `/api/passages/{state,plans,custom-anchorages,votes,notes}` and `/api/legs/registrations`, accept optional `voyageId` defaulting to `'sb-to-amalfi-2027'`, and validate `1 <= legNumber <= getVoyageLegCount(voyageId)`. When `voyageId === 'sb-to-amalfi-2027'` (including omitted default), this strictly enforces **`1..11`**, keeping `tests/unit/passages-collab-api.test.ts:95-98` (`?leg=12 → 400`) and `tests/unit/crew-and-legs-api.test.ts:719-725` (`?leg=99 → 400`) 100% green without changing their expectations!
  2. **`src/app/api/legs/registrations/route.ts` (`:29,41,53,75-85,288-321,510-518,638-643`) & `src/lib/planner-store.ts:222-297`:** Update `.upsert(..., { onConflict: 'crew_id,voyage_id,leg_number' })` at `:316` (preventing Postgres `42P10`), persist `voyage_id`, and filter ALL `GET`, `PUT`, `PATCH`, and `DELETE` queries by `.eq('voyage_id', voyageId)`.
  3. **Official Plan Unpin Scoping:** Update `src/app/api/passages/plans/route.ts:101-106`, **`src/app/api/passages/plans/[id]/route.ts:116-120,154-161`** (selecting `voyage_id` at `:118` and scoping `.update({ is_official: false })` by `.eq('voyage_id', existing.voyage_id)`), and `src/lib/planner-store.ts:323-328,361-367` so pinning an Official Plan on Toronto Leg 1 never unpins Flagship Italy Leg 1.
  4. **Flagship Roster Isolation (`src/app/api/roster/route.ts:67,164,178-183`):** Keep `export async function GET(req?: NextRequest)` (`:164`) with **optional `req`** (`req?.nextUrl?.searchParams.get('voyageId') ?? 'sb-to-amalfi-2027'`) so the 4 existing 0-arg test callers continue compiling cleanly, and filter `leg_registrations` by `.eq('voyage_id', voyageId)` so non-flagship Leg 1 sign-ups never leak onto Flagship Cabo.
  5. **Logbook Schema Parity (`src/lib/logbook-schema.ts:47-50,73`):** Raise `cumulativeNM.max(50000)` to match the SQL constraint and accept registered `NavNode` IDs alongside `CANONICAL_PORT_SLUGS`.
  6. **New `/api/voyages/scenarios` & `/api/voyages/scenarios/[id]` Security Hardening:** Match the existing `scrypt`/HMAC session auth + `globalThis.__surLaMerPlannerStore` (`src/lib/planner-store.ts:81-117`) fallback parity, and enforce:
     - `checkRateLimit('scenarios:' + ip, ...)` on `POST`/`PATCH`/`DELETE`;
     - Strict Zod bounds: `corridorRefs.max(30)`, `layovers.max(10)`, slug regex `/^[a-z0-9][a-z0-9-]{2,79}$/` + reserved-preset collision check against `CURATED_VOYAGE_PRESETS` + prototype-key rejection (`__proto__`, `constructor`, `prototype`);
     - Explicit `isOfficial === true && !caller.isSkipper => HTTP 403` on **BOTH `POST` and `PATCH`** (plus owner-or-skipper `403` on `PATCH`/`DELETE`);
     - Strict generic UUID format regex validation (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`, matching `src/app/api/passages/plans/[id]/route.ts:17-18`) on `/api/voyages/scenarios/[id]` before querying Postgres (returning `400` instead of Postgres `22P02`).

#### 5.4 Non-Breaking `/voyages` Route Modeler & Scenario Comparator UX
- **New Route `/voyages` (`src/app/voyages/page.tsx`)** linked cleanly inside `Navbar.tsx:15-31` (`ROUTE_LINKS`), registered additively in `tests/blackbox/navigation-integrity.test.ts:36-46,141-167` (`PRIMARY_ROUTE_FILES` & `expectedPaths`), plus a subtle voyage-preset switcher pill inside `/passages` (`PassagesWorkbenchClient.tsx:29-35,191-225`). `src/app/voyages/page.tsx` MUST NOT render a nested `<main>` tag (`tests/blackbox/navigation-integrity.test.ts:911-918`).
- **5 Core UI Panels on `/voyages`:**
  1. **Origin → Destination & 5-Preset Bar:** Fuzzy search supporting `"Lake America"`, `"Lake Ontario"`, `"Toronto"`, `"Gulf of America"`, `"Florida"`, `"Gibraltar"`, `"Santa Barbara"`, plus 1-click preset cards for all **5** canonical presets: **(1) `sb-to-amalfi-2027`** (*SB → Amalfi Flagship, 9,350 NM*), **(2) `sb-to-lake-america-seaway`** (*SB → Lake America / Toronto Seaway, 7,082 NM*), **(3) `fl-to-toronto-seaway`** (*Florida → Toronto Seaway Mast-Up, 2,620 NM*), **(4) `fl-to-toronto-erie`** (*Florida → Toronto Erie/Oswego Mast-Down, 1,468 NM*), and **(5) `gibraltar-to-toronto-trades`** (*Gibraltar → Toronto Trade-Wind + Winter Layover, 6,600 NM*). Includes the `Dual / International / US Federal` naming pill.
  2. **Vessel Compatibility Ribbon:** Displays *Sur La Mer*'s `49'1" LOA • 7'1" Draft • 64'6" (~67' Op.) Air Draft • 360 L Fuel` against the active route's limiting depth, bridge, lock count, and minimum speed with `PASS` / `CAUTION` / `MAST DOWN` / `BLOCKED` badges — plus an expandable *"Why ICW / Chambly / Trent-Severn are excluded"* disclosure.
  3. **Interactive MapLibre Globe / 2D Nautical Chart (`VoyageCorridorMap.tsx`):** Dedicated MapLibre GL switcher between 3D Orbital Globe & 2D Nautical Mercator (`createNauticalChartStyle` at `src/lib/maplibre-style.ts:124`, with `cooperativeGestures: true`), displaying color-coded corridor types, clickable lock/bridge clearance markers, and overlaid multi-scenario comparison tracks without touching the flagship anchorages effect in `SatelliteGlobeMap.tsx`.
  4. **Multi-Season Layover Timeline & 4-Gate Calendar:** Real `<input type="date">` multi-year departure picker + horizontal timeline showing active sea legs, hatched winter/spring layover blocks, lock-season open/close bars (incl. SLSMC May 11–14 closed gap), sea-ice bars, and opposing-current fuel-stop markers.
  5. **Side-by-Side Scenario Comparator + Export Drawer:** Compares 2–3 alternatives (e.g., *Seaway Mast-Up 2,620 NM* vs. *Erie/Oswego Mast-Down 1,468 NM*, or *Gibraltar Trade-Wind 6,600 NM* vs. *Azores–Bermuda 5,190 NM* vs. *Northern Direct 3,976 NM*) across NM, underway days, layover days, lock count, mast stepping, peak storm/ice risk, itemized 2026 tolls/deposits, border clearance checklist, URL sharing (`/voyages?origin=miami&dest=toronto&compare=fl-to-toronto-seaway,fl-to-toronto-erie`), and **Multi-Leg GPX 1.1 + Float Plan Export** (`src/lib/nautical-gpx.ts:325-408`).

---

## 6. Verified Codebase Bottleneck Map (`file:line` Inventory)

Every anchor below was directly verified against the repository on 2026-12-23:

| Subsystem | Verified `file:line` Anchor | Current Single-Route Coupling | Architectural Fix |
|---|---|---|---|
| **Vessel Envelope** | `src/types/yacht.ts:1-48`<br>`src/data/yacht-specs.ts:8-55`<br>`src/components/yacht/DeckPlanSVG.tsx:1470`<br>`src/components/ports/SailorDossier.tsx:159` | `airDraft` (`64'6"` bare / `~67'` op.), `mastType`, `unsteppedAirDraftFt`, `cruisingMotorSpeedKts`, and `maxSustainedMotorSpeedKts` are untyped text only | Add typed `VesselEnvelope` fields to `YachtSpecifications` & `JEANNEAU_49_SPECS` |
| **Polars & Provisioning** | `src/lib/polar-math.ts:1,34-54`<br>`src/lib/provisioning-math.ts:6-17,23-97` | Imports `JEANNEAU_49_POLARS` & J49 tank/burn constants directly | Add optional `polars` / `vessel` params defaulting to J49 |
| **Closed Slugs & Leg Unions** | `src/types/ports.ts:1-16,140-152`<br>`src/types/passages.ts:1-12`<br>`src/types/voyage.ts:77-84`<br>`src/lib/rsvp-schema.ts:40-45` | 12-slug `CANONICAL_PORT_SLUGS`, `'leg-1'..'leg-11'`, 4 `OceanSector`s, 2 `StormZoneDefinition.basin`s | Introduce `src/types/routing.ts` open node/corridor/basin IDs & `GeoBounds`; keep flagship unions intact for legacy surfaces |
| **Route Builder Core** | `src/lib/route-builder.ts:32-48,112,178,233-246,309-313,366,422-430,483,553,589-591` | `legNumber 1..11` guard, swaps inverted endpoints, sorts ascending `idx`, hardcoded `'sagres-cape-st-vincent'`, `14`-night cap, `2027/2028` year, scalar `currentAssistKts`, `0.86` scaling on current & `4.6 kt` floor | Add `preserveOrder` / `direction` mode, `isMandatoryCorner` flag, voyage start date, polyline distance, `projectCurrentAlongBearing`, and STW-before-current motor floor + `<= 0.5 kt` impassable guard |
| **Rhythm & Guardrails** | `src/lib/passage-planner.ts:129,187,202,250-295`<br>`src/components/passages/AnchorageRhythmPlanner.tsx:36-41,57-59` | Hardcoded `Oct 28, 2027`, `pacificCoastalMode`, literal `sb-to-cabo` & `bermuda-to-horta` guardrails | Replace with data-driven 4-gate calendar + multi-season `LayoverBlock` timeline engine |
| **Projection & Progress** | `src/lib/voyage-math.ts:4-9,25-49,108-147,152-203`<br>`src/lib/globe-geojson.ts:126-174,252-265,286,294-414,576,652` | `LAT_MAX = 47.2`, `TOTAL_VOYAGE_NM = 9350`, `0..1100` clamp, `clamped < 1096` heading, 2 wind fields with inverted Y-signs (`+v` South vs `+dy` North), no antimeridian split | Dynamic `GeoBounds`, pole clamp, `N < 2` & antimeridian `dLon` guard (incl. `headingRad` `:132-135`), `maxProgress - 4`, unified `climatology-field.ts` (`v = -vNorth` in `voyage-math.ts`), `splitAntimeridianCoords` helper |
| **Map Renderers** | `src/components/home/SatelliteGlobeMap.tsx:80-86,233,723,774,794`<br>`src/components/home/WindOverlayCanvas.tsx:36-47,109-120`<br>`src/components/home/FlatChartCanvas.tsx:24,144-165,690`<br>`src/data/route-track.ts:111-177` | Globe camera clamped `lat <= 39°–40°N`, wind spawn & respawn kill-box clamped `<= 47°N`, `LAND_POLYGONS` lack Great Lakes cutouts | Dynamic orbital framing + `boundsRef` on `:36-47,109-120`; leave flagship anchorages `useEffect` untouched; MapLibre 2D Mercator (`VoyageCorridorMap.tsx`) for multi-destination flat views |
| **Home / UI Coupling** | `src/app/page.tsx:42,52,65`<br>`src/components/home/HeroSection.tsx:155-160,236-251`<br>`src/components/home/TelemetryHUD.tsx:35,58,67`<br>`src/components/home/PassageGraphSVG.tsx:11-24`<br>`src/components/ports/PassagePolarWorkbench.tsx:98-103`<br>`src/app/ports/page.tsx:25-28`<br>`src/data/expedition-calendar.ts:11-21` | Flagship 12-port / 9,350 NM copy & `santa-barbara` origin assumptions | Preserve untouched for flagship default `/` & `/ports`; route multi-destination UX through `/voyages` + `/passages` switcher |
| **Weather API & Types** | `src/types/pilotage.ts:160-184`<br>`src/lib/marine-weather.ts:96-102,134-268`<br>`src/app/api/marine-weather/route.ts:29-44` | `portSlug: CanonicalPortSlug` strict union; rejects slugs outside 12 flagship ports; always calls ocean marine endpoint | Widen `LiveMarineWeatherResponse` + `PortWeatherTarget` (`nodeId`, `marineMode`); accept `?nodeId=` against `NAV_NODES` allowlist (keeping `"slug"` in 400 error); hardened `buoy-adapter.ts` |
| **Database, APIs & Schemas** | `supabase/migrations/20261223000000_passages_planner_and_crew_auth.sql:38,46,78,109,114,138,141,165,202`<br>`src/app/api/passages/{state,plans,custom-anchorages,votes,notes}/route.ts`<br>`src/app/api/passages/plans/[id]/route.ts:116-120,154-161`<br>`src/app/api/legs/registrations/route.ts:29,41,53,75-85,288-321,510-518,638-643`<br>`src/app/api/roster/route.ts:67,164,178-183`<br>`src/lib/logbook-schema.ts:47-50,73`<br>`src/lib/planner-store.ts:81-117,222-297,323-328,361-367` | `CHECK (leg_number between 1 and 11)`, `unique (crew_id, leg_number)` + `onConflict: 'crew_id,leg_number'`, unscoped `is_official` unpin & roster query, `cumulativeNM <= 12000`, Zod `.max(11)` | Idempotent migration `20261224000000_multi_voyage_modeling.sql`, composite `(voyage_id, leg_number)` indexes, Option A `anchorage_votes` PK, voyage-aware `1..getVoyageLegCount(voyageId)`, `onConflict: 'crew_id,voyage_id,leg_number'`, scoped unpins/roster (`GET(req?: NextRequest)`), hardened `/api/voyages/scenarios`, `logbook-schema.ts` raise |
| **Stale Tariff Data** | `src/data/playbooks.ts:112-116` | Lists Panama Canal toll as `~$1,750 (<50ft)` / `~$890` buffer | Update to May 26, 2026 ACP Form 4352 (`$3,975` upfront incl. `$1,060` refundable buffer less `$25` processing fee = `$2,940` net) & link to versioned fee ledger |

---

## 7. Risks, Trade-Offs & Open Questions for the Skipper

### 7.1 Architectural Trade-Offs
1. **Curated Water-Following Polylines vs. Automated Global Bathymetry Routing:** Curating verified `CorridorEdge.waypoints` keeps bundle size small (<50 KB), runs pathfinding in `<5 ms` client-side with zero paid APIs, and ensures tracks honor real shipping lanes, TSS, and canal centers — at the cost of requiring a new `CorridorEdge` record when adding an entirely new ocean basin (e.g., South Pacific).
2. **Dedicated `/voyages` Studio vs. Overloading `/` Homepage:** Placing the Multi-Destination Route Modeler at `/voyages` (with a preset switcher on `/passages`) avoids destabilizing the flagship `/` editorial storytelling and preserves all 9 flagship primary routes with only an additive `'/voyages'` entry in `tests/blackbox/navigation-integrity.test.ts:36-46,141-167`.
3. **MapLibre 2D Mercator vs. Patching `FlatChartCanvas` Polygons:** Delegating inland/multi-basin 2D charts to `createNauticalChartStyle` (`src/lib/maplibre-style.ts:124`) inside `VoyageCorridorMap.tsx` eliminates maintaining manual Great Lakes/river cutouts in `LAND_POLYGONS` and provides real `z17` topo + OpenSeaMap seamarks out of the box.

### 7.2 Operational & Data-Freshness Risks
- **Annual Canal Schedule & Tariff Drift:** SLSMC pleasure-craft dates/tolls (incl. per-lock St-Lambert/Beauharnois/Iroquois times & Welland Regular/Late schedules), NYS Canals fees/openings, and Panama ACP Form 4352 tariffs change every spring. Every `SeasonalGateWindow` and `CorridorFeeItem` must display `lastVerifiedYear` / `tariffVersion` with a *"Verify current season schedule before departure"* banner.
- **Active EO 14422 Naming Litigation:** Dec 2026 Monroe County / Rochester federal lawsuits could alter U.S. federal naming of Lake Ontario / "Lake America". Storing immutable `lake-ontario` IDs + dynamic aliases insulates code and saved database records completely.
- **Snell & Eisenhower Lock CBP Rules:** Continuous-transit exemptions at U.S. Massena locks can be tightened seasonally; the regulatory checklist must advise confirming current-season CBP ROAM requirements before departing Montreal.

### 7.3 Open Questions for the Skipper (Confirm Before Phase 2 Data Lock)
1. **Exact Masthead Operational Height, Unstepped Height & Spar Overhang:** Can you confirm *S/V Sur La Mer*'s exact masthead-to-waterline height including VHF whip, radar, and Windex (currently modeled as `64' 6"` bare + `2' 6"` gear = `67' 0"` operational), bimini/arch-folded height (`14' 6"` modeled), and deck-stepped spar crutch overhang (`~10.5 ft` modeled)?
2. **Appetite for Mast Unstepping:** Should the default pathfinder filter set `mast-up-only` ON by default (hiding Hudson/Erie–Oswego unless toggled), or show Mast-Down alternatives side-by-side with an explicit amber `CONDITIONAL — MAST UNSTEP` badge? *(Design recommends showing both side-by-side with clear verdict badges so the `1,152 NM` trade-off is immediately transparent.)*
3. **Preferred Winter Layover Hub for Voyage C (Gibraltar → Toronto):** If modeling the multi-season Southern Trade-Wind Arc, do you prefer wintering/hauling in **Antigua / St. Martin**, **Bahamas**, **South Florida**, or **Bermuda** as the default layover preset?
4. **Future Destinations Beyond Lake Ontario / Toronto:** Should Phase 2 seed nodes strictly through Toronto (Lake Ontario), or also include **Welland Canal → Lake Erie → Lake Huron → Chicago (Lake Michigan)** to support full Great Lakes exploration out of the box? *(Design recommends including Welland + Chicago as Phase 2 stretch nodes so the Welland Canal distinction is demonstrated live.)*

---

## 8. Backward-Compatibility Guarantees

To protect `PRODUCT.md` commitments and keep all **44 existing Vitest test suites** (`37` unit + `7` blackbox) green with zero flagship regressions:
1. **Flagship Defaults & Strict Flagship Bounds Everywhere:** Every updated math, GeoJSON, route-builder, weather, and API function defaults its optional `voyage` / `bounds` / `vessel` / `voyageId` parameters to the flagship `'sb-to-amalfi-2027'` Santa Barbara → Amalfi Coast values, and enforces `1 <= legNumber <= getVoyageLegCount(voyageId)` (`1..11` for flagship). Only two targeted, additive updates touch existing test files: registering `'/voyages'` in `tests/blackbox/navigation-integrity.test.ts:36-46,141-167` and supporting chainable `.eq()` filters in the live-Supabase query mocks inside `tests/unit/passages-collab-api.test.ts:1023-1105` & `tests/unit/crew-and-legs-api.test.ts:814-833` — with **zero** flagship behavioral expectations weakened.
2. **Untouched Legacy Data Files:** `src/data/ports.ts`, `src/data/coastal-legs.ts`, `src/data/leg-1-anchorages.ts`..`leg-11-anchorages.ts`, `src/data/leg-light-anchorages.ts`, and `src/data/sailor-passages.ts` remain unaltered (only `src/data/playbooks.ts:112-116` receives the verified May 2026 Panama ACP Form 4352 cost correction, with its unit test verified).
3. **Zero Breaking DB Changes:** All Supabase schema changes in `20261224000000_multi_voyage_modeling.sql` are strictly additive and 100% idempotent (`DEFAULT 'sb-to-amalfi-2027'`, `DROP CONSTRAINT IF EXISTS`, relaxed `CHECK (leg_number >= 1)`, composite `(voyage_id, leg_number)` indexes, Option A physical-place `anchorage_votes` PK), preserving every existing crew account, leg registration, passage plan, vote, note, and logbook dispatch.
4. **Preserved Public/Private RLS Boundaries:** `crew_accounts`, `leg_registration_private_notes`, and `rsvp_contacts` retain zero public policies; `voyage_scenarios` follows the identical public-`SELECT` / service-role-write RLS pattern with full `globalThis.__surLaMerPlannerStore` offline fallback parity.
