# Route Design Override — `/passages` (Passages Master-Detail Cockpit)

> **Overrides [`design-system/MASTER.md`](../MASTER.md) for `/passages` (`src/app/passages/page.tsx` & `src/components/passages/*`) only.**
> **Logic Protection:** Preserve all 9 state hooks, `fetchAllRegistrations` (`/api/legs/registrations`), `evaluatePassageSeason`, and `?leg=&plan=` URL sync in `PassagesWorkbenchClient.tsx`, plus all 18 state hooks, collaborative vote/note/pin API handlers, GPX export, and draft persistence in `AnchorageRouteBuilder.tsx`.

---

## 1. Layout Shell & Master-Detail Cockpit

- **Container:** Expands from `max-w-7xl` to **`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8`**.
- **Density Target:** **7–8 / 10** (`py-3.5` chartroom toolbar, `gap-5` master-detail gutter, `~54px` compact index rows).
- **Master-Detail Split (Active at `lg:` / `1024px+`):**
  - `grid-cols-1 lg:grid-cols-12 gap-5 items-start py-5`.
  - **Left Persistent Passage Index Rail (`lg:col-span-3`):** Sticky (`lg:sticky lg:top-[calc(var(--nav-height)+54px)] lg:max-h-[calc(100dvh-var(--nav-height)-70px)]`), compact sector filter at top, scrollable `overscroll-contain` list of all `visiblePassages` with inverted `bg-[#09384E] text-[#FAFBF4]` active row (`aria-current="true"`).
  - **Right Active Workbench Column (`lg:col-span-9 min-w-0`):** Starts near the top of the laptop fold (`y ≈ 215px` on `1280×800`), housing `LegCrewStrip` and the active workbench view.
  - **Compact Viewports (`<lg`):** Replaces the left rail with a single-row `<HorizontalScrollRail>` of passage selector pills (`data-rail-active="true"`).

---

## 2. Sticky Active Selection Bar & URL-Synced Views

- **Sticky Context Bar (`ActiveSelectionBar`):**
  - Mounted with `sticky` (`sticky top-[var(--nav-height)] z-30`, `min-h-[42px]`) and `maxWidthClass="max-w-[1440px]"`.
  - Displays active leg (`LEG NN: Short Title`), tabular distance (`NM`), evaluated month, wind speed/direction, and climatology verdict badge.
- **3-Tab URL-Synced Workbench Views (`?view=seasonal|map|rhythm`):**
  - Rendered in the `ActiveSelectionBar` actions slot (`role="tablist"`):
    1. **`Seasonal Wind & Trim`** (`seasonal`) — `SeasonalWorkbench`.
    2. **`Anchorage Map & GPX`** (`map`) — `AnchorageRouteBuilder` (`LegRouteMap` + Stop & Hop Ledger).
    3. **`Risks, Landfalls & Rhythm`** (`rhythm`) — `RisksAndJoysPanel`, `LandfallExplorer`, and `AnchorageRhythmPlanner`.
  - Switching views updates `?view=` via `window.history.replaceState` without disturbing `?leg=` or `?plan=`.
- **Preserved `#rhythm-planner` Mount & Anchor Jump:**
  - Keep `<a href="#rhythm-planner">` in the chartroom toolbar (switching `activeView` to `'rhythm'` on click) and mount `<div id="rhythm-planner" hidden={activeView !== 'rhythm'}>` so `id="rhythm-planner"` stays permanently in the DOM and hash navigation (`/#rhythm-planner`) hydrates directly into the Rhythm view (`navigation-integrity.test.ts`, `multi-destination-routing.test.ts`).
  - Keep cross-route `<Link href="/voyages">` visible in the toolbar (`ui-runtime-check.py:175`).

---

## 3. Map Viewport Clamp & In-Place Slide-Over Inspector

- **Map Canvas (`LegRouteMap`):**
  - Viewport-clamped height: **`h-[380px] sm:h-[420px] lg:h-[clamp(420px,calc(100dvh-260px),560px)]`**.
- **In-Place Slide-Over `AnchorageInspectorDrawer`:**
  - Mount inside the right **`lg:col-span-5`** Stop & Hop Ledger column (`relative overflow-hidden lg:h-[clamp(476px,calc(100dvh-204px),616px)]`) as an overlay panel (**`absolute inset-0 z-20`** with `bg-[#FAFBF4] overflow-y-auto overscroll-contain`), keeping `LegRouteMap` live and visible in the left `lg:col-span-7` column.
  - Top bar includes a prominent **`"← Back to Stop Ledger"`** button focused automatically on mount.
  - Supports **`Escape`** key dismissal and restores focus cleanly to the invoking ledger trigger row button via `window.requestAnimationFrame`.
- **Paper-First Stop Cards:**
  - Never use thick left-border accents (`border-l-[3px]` / `border-l-4`). Distinguish family-friendly stops with subtle vellum tint + `1px` inset ring/badge (`bg-[#FFF7FA] ring-1 ring-inset ring-[#BE185D]/25`), and highlight the inspected row with `bg-[#CBE3E6]/65 border-y border-[#09384E] font-semibold` plus a solid `bg-[#09384E] text-[#FAFBF4]` `"Inspecting"` micro-pill.
