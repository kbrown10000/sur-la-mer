# Route Design Override — `/voyages` (Voyage Route Studio)

> **Overrides [`design-system/MASTER.md`](../MASTER.md) for `/voyages` (`src/app/voyages/page.tsx` & `src/components/voyages/*`) only.**
> **Logic Protection:** Preserve all 34 state hooks, pathfinder memos (`findNavigableRoutes`), URL sync effects, `/api/voyages/*` & `/api/weather` fetchers, MapLibre invariants (`cooperativeGestures: true`, `MAPLIBRE_WORKER_URL`, `toAntimeridianSafeGeometry`), and exported pure helpers (`mapVesselProfileIdToKey`, `buildVoyageScenarioFromSaved`, `resolveInitialVoyageHydration`, `buildScenarioForGpxExport`, `computeStLawrenceFuelAdvisory`, `SHOAL_CRUISER_ENVELOPE`, `getVesselProfileByKey`).

---

## 1. Layout Shell & Density

- **Container:** Expands from `max-w-7xl` to **`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8`** for laptop-native chartroom ergonomics (`1280×800`–`1512×982`).
- **Density Target:** **7–8 / 10** (`p-3.5`–`p-4` card interiors, `gap-4` grid gutters, `py-3.5` header band).
- **2-Mode Workspace Switcher (`role="tablist"`):**
  - **Tab 1 — `Route Studio & Map`** (`workspaceMode === 'studio'`, default): slim header + sticky `ActiveSelectionBar` + compact route builder toolbar + side-by-side split-pane Map & Inspector Rail + `MultiSeasonTimeline` + `Route Deep-Dive Command Deck`.
  - **Tab 2 — `Crew Ballot & Compare`** (`workspaceMode === 'ballot'`): `<section id="route-ballot">` hosting `AlternateRouteBallot` (displaying both `Most Backed` and `On Chart` badges simultaneously, never ternary-suppressed, plus `"Inspect on Map"` action) and `ScenarioComparatorDrawer` directly below.
- **Deep-Link Hydration:** Initialize `workspaceMode` to `'ballot'` whenever `?view=ballot` or `window.location.hash === '#route-ballot'` is present on mount so cross-route links from `/join` land directly on the Crew Ballot.

---

## 2. Sticky Active Selection Bar & Split-Pane Proportions

- **Sticky Context Bar (`ActiveSelectionBar`):**
  - Mounted with `sticky` (`sticky top-[var(--nav-height)] z-30`, `min-h-[42px]`) and `maxWidthClass="max-w-[1440px]"`.
  - Displays active route title, tabular NM, sea days, vessel compatibility verdict, active naming/basin readout, and 1-click utility actions: **`GPX`** (Multi-Leg GPX 1.1 download directly from Tab 1), **`Dossier`**, and **`Save / Pitch`**.
- **Split-Pane Grid (Active at `lg:` / `1024px+`):**
  - `grid-cols-1 lg:grid-cols-12 gap-4 items-start` (`lg:col-span-8` Map + `lg:col-span-4` Inspector Rail; both columns include `min-w-0`).
- **Map Canvas (`VoyageCorridorMap`):**
  - Height clamped to viewport: **`h-[380px] sm:h-[420px] lg:h-[clamp(420px,calc(100dvh-250px),540px)]`**.
- **4-Tab Chartroom Inspector Rail (`lg:col-span-4`):**
  - Container height lock: **`lg:max-h-[clamp(520px,calc(100dvh-195px),660px)]`** with `flex flex-col overflow-hidden` and scrollable body (`flex-1 min-h-0 overflow-y-auto overscroll-contain`).
  - Tabs (`role="tablist"`, active inverted to `bg-[#09384E] text-[#FAFBF4] font-bold`):
    1. **`Telemetry`** — Destination live weather card + `CrewScenarioLibraryCard`.
    2. **`Leg Details`** — `CorridorLegInspector` (preserving `HorizontalScrollRail`, `role="group"`, `aria-label="Select route leg to inspect"`, `aria-label="Scroll route legs left"`, `aria-label="Scroll route legs right"`, `data-rail-active="true"`, `aria-pressed="true"`).
    3. **`Persona`** — `PersonaPacingStudio`.
    4. **`Vessel Fit`** — `VesselCompatibilityRibbon`.
- **`PersonaPacingStudio` Default State:**
  - Collapsed by default on initial load (`personaStudioOpen` defaults to `false` unless `?persona=` query param is present; selecting the Flagship preset must NOT force-open the studio above the map).

---

## 3. Automated E2E & Test-Lock Invariants

Every initial-load render of `/voyages` (Tab 1 `Route Studio & Map`) MUST keep the following live and interactive without switching tabs (`tests/e2e/ui-runtime-check.py:193-267`, `tests/blackbox/multi-destination-routing.test.ts`, `tests/unit/corridor-leg-inspector-rail.test.tsx`):

- Visible copy containing **`"Santa Barbara"`**, **`"Toronto"`**, and **`"Gibraltar"`**.
- Destination search input (`input[placeholder*="Lake America" i]`) immediately mounted on Tab 1; submitting `"Lake America"` surfaces `"Lake Ontario"` / `"EO 14422"` / `"NOAA"` authority note directly beneath the toolbar.
- Clickable naming-jurisdiction role buttons matching **`Dual`**, **`International`**, and **`U.S. Federal`**.
- Clickable Curated Preset quick-switch pill containing **`"Gibraltar"`** in a compact single-row `HorizontalScrollRail` on Tab 1.
- Clickable 1-click **`"GPX"`** button on Tab 1 triggering a valid Multi-Leg GPX 1.1 download (`<gpx`, `</gpx>`, `"NOT FOR PRIMARY NAVIGATION"` / `"OFFICIAL"`).
- Default optimization mode `'compare-all'`; zero `<main>`, zero `border-l-4`, zero neon hexes (`#79F0FA`, `#7BE4C4`), zero raw Unicode emojis, and `rel="noopener noreferrer"` on every `<a target="_blank">`.
