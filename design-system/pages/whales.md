# Route Design Override — `/whales` (Whales of the Voyage Atlas)

> **Overrides [`design-system/MASTER.md`](../MASTER.md) for `/whales` (`src/app/whales/page.tsx` & `src/components/whales/*`) only.**
> **Logic Protection:** Preserve `<Suspense>` wrapper, `?species=&zone=` bidirectional URL synchronization, and all cetacean dataset filtering/selection logic in `WhaleAtlasClient.tsx`.

---

## 1. Layout Shell & Density

- **Container:** Expands from `max-w-7xl` to **`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8`** across the sunlit header, sticky toolbar, active selection bar, and Map + Dossier workspace.
- **Density Target:** **7 / 10** (`py-5 lg:py-6` header, `gap-5` split workspace, compact `~52px` filter toolbar).
- **Header Kicker Contrast:** All bare monospace kickers sitting on `#F2F4E7` / `.chart-grid-bg` ground use `brass-700` **`text-[#6E521F]`** (`6.53:1` WCAG AA) rather than `brass-600` `#8C6B2C`.

---

## 2. Single-Row Sticky Toolbar & Active Selection Context

- **Sticky Filter Toolbar (`~52px`):**
  - Anchored at **`sticky top-[var(--nav-height)] z-30`** (never `top-16`, eliminating sticky nav overlap).
  - Single-row layout on laptop (`xl:`): Species filter pills in a single-row native `overflow-x-auto no-scrollbar` horizontal flex rail (`role="group"`, never invalid `scrollbar-none`) on the left paired with a compact Marine Theater `<ChartSelect>` / segmented selector on the right.
  - Every filter control sets `aria-pressed` / `aria-label` and uses canonical `bg-[#09384E] text-[#FAFBF4]` active inversion (`design-system/MASTER.md` §6.1).
- **Active Selection Context (`ActiveSelectionBar`):**
  - Displays current active species, marine theater, and selected sanctuary/zone (plus count of matching zones) with tabular numerals and a 1-click **`Reset Filters`** button whenever any species, theater, or zone filter is active.
  - Includes an `sr-only` `aria-live="polite"` readout for assistive technologies.

---

## 3. Side-by-Side Map & Scrollable Dossier

- **Split Workspace (`lg:grid-cols-12 gap-5 items-start`):**
  - **Left `lg:col-span-8 min-w-0` (`WhaleAtlasMap`):** Height clamped to **`h-[420px] sm:h-[460px] lg:h-[clamp(420px,calc(100dvh-210px),560px)]`** so the entire map + toolbar fit cleanly inside a single `1280×800`–`1440×900` laptop viewport.
  - **Right `lg:col-span-4 min-w-0` (`WhaleSightingDossier`):** Height matched to the map column with **`lg:max-h-[clamp(472px,calc(100dvh-158px),612px)] lg:overflow-y-auto overscroll-contain`** so scrolling sanctuary dossiers never hijacks or pushes the map out of view.

---

## 4. Automated Test-Lock Invariants

- **Zero Raw Unicode Emojis:** Strictly enforced across `src/app/whales/page.tsx` and all `src/components/whales/*.tsx` (`tests/unit/whales-challenger.test.ts`). Use `lucide-react` or bespoke maritime SVGs exclusively.
- **URL Synchronization:** Keep `?species=` and `?zone=` query parameter hydration and `window.history.replaceState` syncing intact (`tests/blackbox/whales-atlas.test.ts`).
- **No `border-l-4` or Invalid Tailwind v4 Shadows:** Use crisp `1px` `border-[#D4D7C5]` rules and standard `shadow-sm`.
