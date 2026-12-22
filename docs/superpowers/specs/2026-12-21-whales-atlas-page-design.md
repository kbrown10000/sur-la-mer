# Whales of the Voyage Atlas — Design Spec

**Date:** 2026-12-21  
**Project:** S/V Sur La Mer — Move the Blue Dot (`sur-la-mer`)  
**Route:** `/whales` (plus links in `Navbar` and `Footer`)  
**Status:** Ready for user approval (builder-checked)

---

## 1. Intent & Why

Along *S/V Sur La Mer*'s 9,350-nautical-mile passage from Santa Barbara to the Amalfi Coast (Late October 2027 – August 2028), the yacht crosses some of the richest cetacean corridors on Earth—from autumn migrations in the Santa Barbara Channel and calving bays in Mexico and Costa Rica to Bermuda's spring humpback seamounts, the Azores' deep-water sperm and blue whale trenches, and the Strait of Gibraltar's resident pilot whales and Iberian orcas.

This page exists to:
1. **Give visitors an interactive whale atlas tied directly to our route:** Let friends, family, and prospective passage crew filter by whale species, explore key feeding/calving/migration zones on an interactive map, and zoom straight into the five major whale theaters along the track.
2. **Tell the honest seasonal truth:** Show where *S/V Sur La Mer*'s actual Oct 2027–Aug 2028 dates hit peak whale activity versus shoulder seasons (e.g., peak humpbacks in Zihuatanejo/Costa Rica in Dec–Jan and Bermuda in May, peak sperm/blue/fin whales in the Azores in late May–Jun, versus passing Baja's gray whale lagoons in early November ahead of the Jan–Apr calving peak).
3. **Convert excitement into confirmed legs:** Connect every whale hotspot directly into `/join?port=<slug>`, `/ports/<slug>`, and (for Iberian orcas) `/playbook`.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Keep **whales & cetaceans** strictly as the hero subject of the page and map layers, with compact "Bonus Wildlife on This Leg" text notes per zone (e.g., Baja whale sharks, Cayman stingrays, Costa Rica turtles, offshore bioluminescence) rather than diluting the map with non-whale polygons.
- Provide a **single, responsive interactive map** (`WhaleAtlasMap`) built on the repo's existing zero-API-key MapLibre GL JS satellite + 3D terrain stack (`src/lib/maplibre-style.ts`), paired with a **Sunlit Hydrographic Flat Chart** toggle and automatic WebGL2 fallback (`WhaleFlatChartCanvas`) reusing `LAND_POLYGONS`, `SMALL_ISLANDS`, `ROUTE_TRACK`, and `projectMercator`.
- Support filtering by **7 canonical whale species** (`all` + individual species) and jumping smoothly to **5 Whale Theaters** with automated camera fit/fly-to transitions.
- Pair the map with a live **Sighting Dossier** card/drawer, an interactive **Oct 2027–Aug 2028 Voyage Whale Calendar**, **Species Field ID Cards** with custom inline SVG silhouettes/blow profiles, and a concise **Responsible Whale Seamanship** note.
- Reference `CANONICAL_PORTS` (`src/data/ports.ts`) and `ROUTE_TRACK` (`src/data/route-track.ts`) as single sources of truth for port slugs, coordinates, and arrival windows.
- Stay 100% faithful to `DESIGN.md` ("The Sunlit Hydrographic Chartroom") and keep all existing Vitest tests + new unit tests + `npm run build` green.

### Non-Goals
- No live/real-time external marine-sighting API integrations, AIS feeds, or user-submitted sighting logs (no new database tables or backend routes).
- No non-whale marine wildlife polygons or separate wildlife tabs (non-whale mentions stay strictly as compact bonus notes inside each whale zone's dossier).
- No multiple concurrent WebGL map instances on the page (Approach B was rejected to preserve mobile performance and cross-ocean species comparison).
- No edits to `/ports/[slug]` internals beyond linking *out* to them from `/whales`. (We make one minimal surgical addition to `/playbook`—reading an optional `?tab=` query param—so clicking the Iberian Orca link from `/whales` lands directly on the Iberian Orca Advisory tab rather than defaulting to Hurricane Avoidance.)

### Anti-Goals (What Would Make This Fail)
- Overpromising guaranteed sightings or misrepresenting seasonal timing (honest bluewater reality is a core product principle in `PRODUCT.md`).
- Breaking `DESIGN.md` rules: no dark full-page backgrounds, no neon glows, no thick colored left borders (`border-l-4`), no pill-wrapped eyebrow kickers above headings, no Signal-Buoy Coral flooded across species chips/polygons, and no raw Unicode emojis as UI icons.
- Cramping the top navigation bar on tablet/desktop viewports (`md`/`lg`) when adding the `Whales` link.
- Using external map tokens or paid raster tiles.

---

## 3. Approaches Considered

| Approach | Summary | Trade-Offs | Decision |
|---|---|---|---|
| **A. Unified Whale Atlas + Theater Fly-To** | One flagship full-route interactive MapLibre map (plus sunlit flat-chart mode/fallback) with a 7-species filter rail, 5 Whale Theater fly-to pills, interactive GeoJSON habitat zones & migration corridors, Sighting Dossier, Voyage Whale Calendar, and Species Field ID Cards. | Answers both *"where does each whale live?"* and *"what will I see on my leg?"* on one fast WebGL canvas; zooms closely into one theater at a time on selection. | **Selected** |
| **B. Overview Chart + 5 Regional Interactive Maps** | Compact flat overview at top followed by 5 stacked, lazily mounted MapLibre regional maps—one per whale theater. | Immediately displays multiple zoomed-in regional maps while scrolling, but heavier on mobile WebGL resources and harder to compare one species across both oceans on a single canvas. | Not selected |
| **C. Species-First Interactive Monograph** | Page pivots entirely around one selected whale species at a time with a dedicated species map and leg list. | Deepest per-species narrative, but weak for visitors deciding which port/leg to join based on all whales in a region. | Not selected |

---

## 4. Constraints & Architecture

### Technical Stack & Files
- **Framework:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS, `maplibre-gl`, `lucide-react`.
- **New Type Definitions (`src/types/whales.ts`):**
  - `WhaleSpeciesId`: `'humpback' | 'gray' | 'blue' | 'sperm' | 'fin' | 'pilot' | 'orca'`
  - `WhaleTheaterId`: `'california-baja' | 'mexico-costa-rica' | 'bermuda-banks' | 'azores-trench' | 'gibraltar-med'`
  - `OverlapTier`: `'peak' | 'strong' | 'shoulder'`
  - `WhaleSpecies`, `WhaleTheater`, `WhaleZoneSpeciesPresence` (`{ speciesId: WhaleSpeciesId; tier: OverlapTier; seasonalNote: string }`), `WhaleZone`, `WhaleMigrationCorridor`
- **New Canonical Dataset (`src/data/whales.ts`):**
  - `WHALE_SPECIES` (7 species)
  - `WHALE_THEATERS` (5 geographic fly-to regions with `center: [lon, lat]`, `zoom`, `pitch`, `bearing`, and `bounds: [[west, south], [east, north]]`)
  - `WHALE_ZONES` (14 key single-ring GeoJSON `Polygon` zones along the route, each referencing a valid `CanonicalPortSlug` from `CANONICAL_PORTS` and carrying per-species `speciesPresence` tiers so multi-species zones never misstate a shoulder-season species as peak/strong)
  - `WHALE_MIGRATION_CORRIDORS` (dashed directional GeoJSON LineStrings illustrating major seasonal migration highways: Eastern Pacific Gray/Humpback corridor, Western Atlantic Bermuda Humpback highway, Mid-Atlantic Azores Blue/Fin track, Gibraltar Strait exchange)
- **New GeoJSON & Filtering Helpers (`src/lib/whales-geojson.ts`):**
  - Pure, unit-tested builders: `buildWhaleZonesGeoJSON(zones, activeSpecies)`, `buildWhaleZoneCentroidsGeoJSON(zones, activeSpecies)`, `buildMigrationCorridorsGeoJSON(corridors, activeSpecies)`, `getZonesForSpecies(speciesId)`, `getZoneTierForSpecies(zone, activeSpecies)` (returns the species-specific `OverlapTier` when filtered to a species, or the zone's highest present `OverlapTier` when viewing `'all'`), and `getSpeciesCalendarMatrix()` (mapping the 7 species × 12 `CANONICAL_PORTS` milestones using each zone's per-species `OverlapTier` and target `zoneId`).
- **New Route & Components:**
  - `src/app/whales/page.tsx` — Server Component with SEO metadata, sunlit hero, `<Suspense>`-wrapped `WhaleAtlasClient`, Responsible Whale Seamanship band, and closing Pelagic CTA band.
  - `src/components/whales/WhaleAtlasClient.tsx` — Main client orchestrator managing `selectedSpecies`, `selectedTheaterId`, `selectedZoneId`, `mapMode` (`'satellite' | 'chart'`), and URL query sync (`?species=` and `?zone=` initial read via `useSearchParams`).
  - `src/components/whales/WhaleAtlasMap.tsx` — Dynamic client wrapper switching cleanly between `WhaleMapLibreCanvas.tsx` (satellite + 3D terrain on zoom-in, default flat Mercator projection so 122°W–16°E stays visible at once) and `WhaleFlatChartCanvas.tsx` (sunlit bathymetric Mercator canvas fallback & toggle).
  - `src/components/whales/WhaleSightingDossier.tsx` — Contextual detail panel displaying the selected `WhaleZone` (or overview stats for the active species/theater when no single zone is selected).
  - `src/components/whales/WhaleCalendarMatrix.tsx` — Interactive Oct 2027–Aug 2028 Species × Milestone sighting matrix; clicking any populated cell selects that species + zone and smoothly scrolls/focuses the map.
  - `src/components/whales/WhaleSpeciesCards.tsx` — 7 field-guide cards featuring custom inline SVG whale silhouettes + characteristic blow/spout shapes (`WhaleSilhouetteSVG.tsx`), physical specs in `tabular-nums`, and a one-click `"Show on Map"` button.
- **Navigation & Deep-Link Updates:**
  - `src/components/navigation/Navbar.tsx` — Add `{ href: '/whales', label: 'Whales' }` to `NAV_LINKS` (7 links total) and shift the desktop-bar / mobile-drawer responsive breakpoint from `md` (`768px`) to `lg` (`1024px`) with `gap-5 xl:gap-7` and `text-[14px] xl:text-[15px]` so all 7 links + `Claim a Berth` stay cleanly single-line on desktop while `768px–1023px` tablets use the clean mobile drawer (with `Claim a Berth` still visible in the header).
  - `src/components/navigation/Footer.tsx` — Add `Whales of the Voyage Atlas` link to `CHARTROOM DESK`.
  - `src/app/playbook/page.tsx` — Add lightweight optional `?tab=<playbookId>` query-param initialization (validated against known playbook IDs) so `/playbook?tab=iberian-orca` opens directly to the Iberian Orca Advisory.

### Design System Compliance (`DESIGN.md`)
- **Daylight Paper Rule:** Alternating bands of Sailcloth Paper (`#F2F4E7`), Elevated Vellum (`#FAFBF4`), and Bathymetric Seafoam (`#E3F0F0`) separated by `1px` Chart Rule (`#D4D7C5`), with selective Deep Pelagic Navy (`#09384E` / `#062535`) for map chrome, active selections, and closing CTA.
- **Signal-Buoy Rule:** Reserve Signal-Buoy Coral (`#D84F29`) strictly for primary conversion CTAs (`Claim a Berth`, `Join This Whale Leg`) and the Iberian Orca safety-protocol warning tag—never use coral as a generic species fill color.
- **Species Map Palette (Distinct, Daylight & Satellite Legible):**
  - Humpback: Coastal Teal (`#0E7490`)
  - Gray Whale: Burnished Brass (`#B08B4B`)
  - Blue Whale: Pelagic Azure (`#1D4ED8`)
  - Sperm Whale: Deep Indigo Slate (`#4338CA`)
  - Fin Whale: Reef Emerald (`#1B7A5E`)
  - Pilot Whale: Warm Amber Ochre (`#B45309`)
  - Iberian Orca: Charcoal Pelagic (`#1E293B`) with crisp high-contrast dashed outline & Safety Advisory indicator
- **Typography & Icons:** `Bebas Neue` display/headlines, `Public Sans` narrative copy, `JetBrains Mono` with `tabular-nums` for coordinates, nautical miles, lengths/weights, and dates; bare Burnished Brass uppercase monospace kickers (no pill badges); `lucide-react` + bespoke inline SVGs only (zero Unicode emojis).

---

## 5. Canonical Whale & Geographic Content Blueprint

### 5.1 The 7 Whale Species

| ID | Common & Scientific Name | Size & Blow Signature | Voyage Highlight |
|---|---|---|---|
| `humpback` | **Humpback Whale** (*Megaptera novaeangliae*) | 45–52 ft · 10–13 ft bushy V-shaped blow; raised black-and-white scalloped flukes | Headliner across both oceans: Mexico/Costa Rica calving (Dec–Jan) & Bermuda spring migration (May) |
| `gray` | **Gray Whale** (*Eschrichtius robustus*) | 40–49 ft · 10–12 ft heart-shaped twin spout; mottled slate back, no dorsal fin | Santa Barbara Channel autumn southbound kickoff (Late Oct) & Baja lagoon approaches (Nov shoulder) |
| `blue` | **Blue Whale** (*Balaenoptera musculus*) | 80–100 ft · 30 ft towering vertical column; tiny rear dorsal fin | Santa Barbara Channel late-season lingerers (Oct shoulder) & **Azores spring northbound peak (Late May)** |
| `sperm` | **Sperm Whale** (*Physeter macrocephalus*) | 36–59 ft · 10–15 ft bushy spout angled 45° forward-left; broad triangular fluke | Year-round resident canyon giants in **Horta/Pico, Azores (Late May–Jun peak)** & deep Med canyons |
| `fin` | **Fin Whale** (*Balaenoptera physalus*) | 65–80 ft · 20 ft tall narrow vertical spout; prominent falcate dorsal fin | Second-largest whale on Earth: **Azores (May–Jun)**, **Gibraltar Strait (Jun)**, & **Balearic/Tyrrhenian Med (Jun–Aug)** |
| `pilot` | **Pilot Whale** (*Globicephala* spp.) | 12–20 ft · Low subtle puff; bulbous forehead & thick sickle-shaped dorsal fin | Resident social pods in the **Strait of Gibraltar (Mid Jun peak)**, plus Costa Rica, Exuma Sound, & Azores |
| `orca` | **Iberian Orca** (*Orcinus orca* — Gladis pod) | 20–26 ft · Sharp quick puff; unmistakable 6 ft tall black dorsal fin & white eyepatch | **Cape St. Vincent → Strait of Gibraltar (Mid Jun)** — active seasonal overlap; directly links to `/playbook` `<20m` shallow-water protocol |

### 5.2 The 5 Whale Theaters & 14 Key Habitat Zones (Per-Species Overlap Tiers)

Every zone stores `speciesPresence: { speciesId, tier, seasonalNote }[]` so multi-species waters reflect honest, species-specific odds for *S/V Sur La Mer*'s exact arrival window:

1. **Theater 1 — California & Baja Corridor** (`california-baja`)
   - **Santa Barbara Channel & Channel Islands Trench** (`santa-barbara`, Late Oct 2027) — `gray: strong`, `humpback: strong`, `blue: shoulder`. Upwelling trough between Santa Cruz/Santa Rosa islands and the mainland. Bonus wildlife: California sea lions, bald eagles, mega-pods of common dolphins.
   - **Magdalena Bay & Outer Baja Coast** (`cabo-san-lucas`, Early Nov 2027) — `gray: shoulder`, `humpback: shoulder`. Honest timing callout: early southbound gray whale scouts arrive in Nov while the famous lagoon calving spectacle peaks Jan–Apr; humpbacks begin staging southward. Bonus wildlife: La Paz/Espíritu Santo whale sharks & sea lion colonies.
   - **Gorda Banks & Cabo San Lucas Shelf** (`cabo-san-lucas`, Early Nov 2027) — `humpback: strong`, `gray: shoulder`. Steep submarine drop-off east of El Arco where early-season humpbacks breach within sight of the anchorage while gray whales are only beginning to round Baja. Bonus wildlife: jumping mobula rays & striped marlin.

2. **Theater 2 — Mexican Riviera & Costa Rica** (`mexico-costa-rica`)
   - **Bahía de Banderas to Zihuatanejo Coast** (`zihuatanejo`, Late Nov–Dec 2027) — `humpback: peak`. Warm sheltered winter nursery where North Pacific humpbacks sing, breach, and calve right outside Playa La Ropa and Punta Mita. Bonus wildlife: olive ridley sea turtles & spotted dolphins.
   - **Osa Peninsula, Bahía Drake & Marino Ballena** (`costa-rica`, Jan 2028) — `humpback: peak`, `pilot: strong`. One of the longest humpback seasons on Earth (both Northern & Southern hemisphere stocks); January hits prime Northern Hemisphere calving right alongside Caño Island, with offshore pilot whale pods along the shelf break. Bonus wildlife: scarlet macaws, humpback song audible on snorkel, spinner dolphins.
   - **Gulf of Panama & Pearl Islands Shelf** (`panama-san-blas`, Feb 2028) — `pilot: strong`, `humpback: shoulder`. Northern humpbacks taper off by February (Southern Hemisphere stock peaks Jul–Oct), while offshore pilot whales and dolphins patrol the Punta Mala shelf break. Bonus wildlife: San Blas spotted eagle rays & reef starfish.

3. **Theater 3 — Caribbean Trenches & Bermuda Banks** (`bermuda-banks`)
   - **Cayman Trench Wall** (`grand-cayman`, Mar 2028) — `pilot: shoulder`, `sperm: shoulder`. Just offshore of George Town's shallow coral shelf, the Cayman Trench plunges past 6,000 meters, drawing occasional deep-water pilot whale and sperm whale pods past the wall. Bonus wildlife: Grand Cayman Stingray City, Caribbean reef sharks & hawksbill turtles.
   - **Exuma Sound Drop-Off** (`exuma-cays`, Apr 2028) — `pilot: shoulder`, `sperm: shoulder`, `humpback: shoulder`. The mile-deep abyssal tongue hugging the east side of the Exumas acts as a quiet spring corridor for transient sperm/pilot pods and northbound Atlantic humpbacks. Bonus wildlife: Exuma nurse sharks, swimming pigs & Bahamian rock iguanas.
   - **Challenger & Argus Seamount Banks, Bermuda** (`bermuda`, May 2028) — `humpback: peak`. As thousands of North Atlantic humpbacks migrate north from Silver Bank to Greenland/New England, they pause to feed and socialize over Bermuda's twin submerged volcanic banks 15–25 NM SW of St. George's. Bonus wildlife: Bermuda longtails (white-tailed tropicbirds), Sargasso Sea flying fish & mahi-mahi.

4. **Theater 4 — Azores Mid-Atlantic Trench** (`azores-trench`)
   - **Faial–Pico–São Jorge Channel (The Whale Triangle)** (`horta-azores`, Late May–Jun 2028) — `sperm: peak`, `blue: peak`, `fin: peak`, `pilot: strong`. Arguably the single greatest whale-watching stop of the entire 9,350 NM voyage: volcanic underwater cliffs plunge past 2,000 meters just miles off Horta, concentrating resident sperm whales alongside the spring northbound passage of blue and fin whales—still spotted from historic coastal *vigia* lookouts. Bonus wildlife: Cory's shearwaters, Atlantic spotted & Risso's dolphins, loggerhead turtles.

5. **Theater 5 — Strait of Gibraltar & Western Mediterranean** (`gibraltar-med`)
   - **Cape St. Vincent to Gulf of Cádiz Shelf (Iberian Orca Corridor)** (`gibraltar`, Mid Jun 2028) — `orca: peak`. Primary seasonal feeding corridor for the tuna-hunting Gladis orca pod; framed with calm, transparent seamanship and a direct link to `/playbook?tab=iberian-orca` (`<20m` coastal contour routing, GT Orca Atlántica daily check). Bonus wildlife: Atlantic bluefin tuna runs & gannets.
   - **Strait of Gibraltar Deep Channel** (`gibraltar`, Mid Jun 2028) — `pilot: peak`, `fin: peak`, `orca: peak`, `sperm: strong`. Nutrient-rich inflow current funnels resident long-finned pilot whales, transiting fin whales, and hunting sperm whales through the 8-mile narrows right beneath the Rock. Bonus wildlife: Barbary macaques ashore, striped & common dolphin superpods.
   - **Balearic Submarine Canyons (Mallorca & Menorca)** (`mallorca`, Late Jun 2028) — `fin: strong`, `sperm: strong`. Deep submarine canyons and steep bathymetric trenches north and west of Mallorca/Menorca host early-summer Mediterranean fin whales and deep-diving sperm whales. Bonus wildlife: Mediterranean loggerhead turtles & Posidonia seagrass coves.
   - **Tyrrhenian & Sardinia–Capri Basin** (`amalfi-italy`, Jul–Aug 2028) — `fin: strong`, `sperm: shoulder`. Along our final passage from Sardinia's Strait of Bonifacio past Ponza to Capri and Amalfi, deep Tyrrhenian canyons attract summer Pelagos-corridor fin whales and occasional resident sperm whales. Bonus wildlife: glowing night bioluminescence, Mediterranean mobula rays & cliffside swifts.

---

## 6. Key Design Calls & What's Left to the Builder

### Design Calls Made Here (for User Confirmation)
1. **Default Map Projection on `/whales`:** Flat Mercator MapLibre satellite view spanning the full Atlantic/Pacific voyage corridor (122°W → 16°E) so every species' multi-ocean habitats are immediately visible at once without curving around the back of a globe—then smoothly pitching into 3D terrain (`pitch: 48–54°`) whenever the user clicks a Whale Theater or individual Zone. Users can also flip to the **Sunlit Hydrographic Flat Chart** (`WhaleFlatChartCanvas`) at any time (and browsers without WebGL2 fall back to it automatically).
2. **14 Clean Single-Ring Marine Polygons Covering All 12 Milestones:** Split both Caribbean (`Cayman Trench Wall` → `grand-cayman` and `Exuma Sound Drop-Off` → `exuma-cays`, avoiding a polygon spanning Cuba) and Western Mediterranean (`Balearic Submarine Canyons` → `mallorca` and `Tyrrhenian & Sardinia–Capri Basin` → `amalfi-italy`) so every milestone `01–12` has its own clickable map zone and Voyage Whale Calendar column.
3. **Per-Species Overlap Tiers Within Each Zone:** Each `WhaleZone` declares an explicit `OverlapTier` per present species (`speciesPresence[]`) so multi-species zones stay strictly truthful on both the dossier and calendar (e.g., Early Nov Cabo shows `humpback: strong` and `gray: shoulder`, and Late Oct Santa Barbara shows `gray/humpback: strong` and `blue: shoulder`).
4. **Navbar Breakpoint Adjustment (`md` → `lg`) & `/playbook?tab=` Deep-Link:** Adding `Whales` as the 7th nav link won't fit single-line at `768px` tablet width, so `Navbar.tsx` shifts its desktop links/mobile drawer breakpoint from `md` (`768px`) to `lg` (`1024px`) while keeping `Claim a Berth` visible on tablets. In `src/app/playbook/page.tsx`, we add a small `?tab=` query-param hook so the Gibraltar Orca CTA opens directly to the Iberian Orca Advisory tab.
5. **URL Deep-Linking on `/whales`:** Support optional `?species=<id>&zone=<id>` query params so friends can share a specific whale filter or hotspot directly via text message.

### Left to the Builder
- Exact polygon vertex arrays (valid closed single-ring GeoJSON `Polygon` coordinates) and migration corridor waypoints, provided they accurately cover the named marine geographies above (staying over water) and stay visually crisp at zoom 1.5–10.
- Exact SVG path geometry for the 7 bespoke whale silhouettes & blow profiles (must be crisp chartroom-style vector artwork in Pelagic Navy / Coastal Teal / Nautical Brass).
- Responsive breakpoint fine-tuning for the Sighting Dossier layout (side-by-side 8/4 split on `lg+`, cleanly stacked below the map on `<lg`) and the Calendar Matrix (horizontal scroll container with sticky species column on narrow mobile screens).
- Unit test coverage in `tests/unit/whales-data.test.ts` validating: all 7 species, all 5 theaters, all 14 zones reference valid `CANONICAL_PORTS` slugs, valid closed GeoJSON polygons (`>= 4` vertices with first === last), per-species overlap tier integrity, calendar matrix completeness across all 12 milestones, and filter helpers—plus ensuring all existing tests and `npm run build` pass.
