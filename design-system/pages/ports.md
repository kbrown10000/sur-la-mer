# Route Design Override — `/ports` (12 Milestones, Admiralty Ledger & Hubs)

> **Overrides [`design-system/MASTER.md`](../MASTER.md) for `/ports` (`src/app/ports/page.tsx`, `src/components/ports/PortComparisonTable.tsx`, `src/components/ports/AirportsAndMarinasGuide.tsx`) only.**
> **Logic Protection:** Preserve all port filtering, basin/view query-param hydration (`?region=&view=`), search matching, and table sorting state semantics.

---

## 1. Adaptive Container Widths (Test-Lock Preserved)

- **Editorial Grid View (Default):** Retains **`max-w-7xl mx-auto`** on the page header and milestone card grid to satisfy the `challenger-visual-craft.test.ts` layout lock and preserve comfortable editorial card proportions.
- **Data-Dense Workspace Views (`?view=table` Admiralty Ledger & `?view=hubs` Airports & Marinas):** Expand the active workspace container to **`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8`** so multi-column telemetry ledgers and airport/marina transfer matrices breathe on `1280×800`–`1512×982` laptops without horizontal squeezing.

---

## 2. Single Synchronized Filter Source of Truth

- **Unified Filter Bar (`ports-filter-bar`):** Owns basin tabs (`All`, `Pacific`, `Caribbean`, `Atlantic`, `Mediterranean`), view switcher (`Editorial Grid` | `Admiralty Ledger` | `Airports & Marinas`), and port search input in one consolidated control bar.
- **No Duplicate Ledger Filters:** Pass **`hideFilters`** (`hideFilters={true}`) to `<PortComparisonTable />` from `src/app/ports/page.tsx` so the Admiralty Ledger never renders a second unsynchronized basin/search toolbar beneath the page filter bar.
- **Mandatory Sort Indicators & ARIA:** Every sortable `<th>` in `PortComparisonTable` MUST render explicit directional icons (`ArrowUp` / `ArrowDown` from `lucide-react` on the active sort column, subtle neutral cue on inactive columns) and set semantic **`aria-sort="ascending" | "descending" | "none"`**.

---

## 3. Compact 11-Leg Coastal Rail & Active Selection Strip

- **11-Leg Coastal Anchorage Quick-Rail:**
  - Compact single-row `<HorizontalScrollRail>` (`~56px` tall) replacing multi-row link walls.
  - **Hard-Locked Literal Links (`tests/blackbox/navigation-integrity.test.ts:318-334`):** MUST preserve all 11 literal `/ports/<slug>#leg-<N>-anchorages` links verbatim in `src/app/ports/page.tsx`.
- **Active Selection Context (`ActiveSelectionBar`):**
  - Renders active region/basin count, current workspace view (`Editorial Grid` | `Admiralty Ledger` | `Airports & Marinas`), active search query chip (when non-empty), and a 1-click **`Clear Filters`** reset action whenever any filter or search is active.

---

## 4. Automated Test-Lock Invariants

- Retain `max-w-7xl` and `font-serif` headings in `src/app/ports/page.tsx` (`tests/blackbox/challenger-visual-craft.test.ts`).
- Retain all 11 literal `/ports/<slug>#leg-<N>-anchorages` hrefs (`tests/blackbox/navigation-integrity.test.ts`).
- Enforce zero `<main>`, zero raw Unicode emojis/dingbats (including `★`), zero `border-l-4`, and zero dark/neon hexes (`#79F0FA`, `#7BE4C4`, `#081726`, `#0b2239`) across `src/app/ports/page.tsx` and `src/components/ports/*` (`tests/unit/airports-and-marinas.test.ts`).
