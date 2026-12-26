# Design System Master — S/V Sur La Mer (`sur-la-mer`)

> **Source of Truth for UI Implementation.** Read this file (and `DESIGN.md` for narrative/editorial intent) before building or updating any page, dashboard, table, modal, map overlay, or form.
> If a route-specific override exists in `design-system/pages/<route>.md`, its rules override this file for that route only.
> **Logic Protection:** Never alter API hooks, Supabase queries, state management, route handlers, or data-fetching logic while applying visual or usability refinements.

---

## 1. Visual Identity & Creative North Star

- **Theme:** *The Sunlit Hydrographic Chartroom* — daylight-first maritime chart paper paired with deep pelagic navy instrument bands, engraved nautical brass rules, and a single signal-buoy coral action color.
- **Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 3 · `lucide-react` · MapLibre GL · Supabase.
- **Canonical References:** `DESIGN.md`, `tailwind.config.ts`, `src/app/globals.css`.

---

## 2. Color Tokens (CSS Variables & Tailwind)

| Role | Token / Tailwind Class | CSS Variable | Hex | Usage |
|---|---|---|---|---|
| Page Ground | `sailcloth-100` | `--background` / `--chart-vellum` | `#F2F4E7` | Default page canvas on every route |
| Card / Surface | `sailcloth-50` | `--chart-card` / `--chart-sailcloth` | `#FAFBF4` | Cards, forms, modals, dossier surfaces |
| Secondary Surface | `sailcloth-200` | — | `#E8EBD8` | Subtle hover fills, inset chips |
| Structural Rule | `sailcloth-300` | `--chart-rule` | `#D4D7C5` | `1px` borders, table dividers |
| Ocean Band (Light) | `seafoam-100` | `--chart-seafoam` | `#E3F0F0` | Alternating bands, blueprint wells |
| Ocean Band (Mid) | `seafoam-200` / `seafoam-300` | `--chart-seafoam-muted` | `#CBE3E6` / `#A5CED4` | Flat-chart water fills, hover states |
| Primary Ink & Dark Band | `pelagic-900` | `--foreground` / `--chart-pelagic` | `#09384E` | Headings, body ink, telemetry strips, footer |
| Deep Instrument Well | `pelagic-950` | `--chart-pelagic-deep` | `#05202E` | Recessed dark telemetry cards |
| Secondary Ink / Links | `pelagic-700` / `pelagic-500` | `--chart-teal` | `#1B576E` / `#367684` | Interactive links, icons, focus borders |
| Brass Accent | `brass-400` / `brass-500` / `brass-600` / `brass-700` | `--chart-brass` / `--chart-brass-dark` | `#C39F58` / `#B08B4B` / `#8C6B2C` / `#6E521F` | Tick-rulers, section kickers (`brass-700` on `sailcloth-100`, `brass-600` on `sailcloth-50`, `brass-400` on `pelagic-900`), bezels |
| Primary CTA / Beacon | `coral-500` | `--chart-coral` | `#D84F29` | Primary CTAs, active route beacons, urgent alerts |
| Primary CTA Hover | `coral-600` | `--chart-coral-hover` | `#BD3F1D` | Hover/active state on primary buttons |
| Positive / Compliant | `reef-500` / `reef-600` | `--chart-reef` | `#1B7A5E` / `#145F49` | Safe climatology windows, readiness, Schengen OK |
| Secondary Copy | — | — | `#2D4E5E` | Body prose secondary ink |
| Muted Metadata | — | — | `#53717F` | Captions, timestamps, coordinates (verify ≥ 4.5:1 on light cards) |

---

## 3. Typography & Telemetry Rules

Loaded via `next/font/google` in `src/app/layout.tsx` (variable fonts, zero layout shift):

| Role | Tailwind Class | Font Family | Size / Line-Height | Tracking & Case |
|---|---|---|---|---|
| Display | `font-display` / `font-bebas` | `Bebas Neue`, sans-serif | `3rem–4.5rem` / `0.95` | `0.04em`, uppercase |
| Headline | `font-display` | `Bebas Neue`, sans-serif | `1.75rem–2.25rem` / `1.0` | `0.04em`, uppercase |
| Editorial Quote | `font-editorial` / `font-serif` | `Newsreader`, Georgia, serif | `1rem–1.25rem` / `1.5` | Normal / italic pull-quotes |
| Title | `font-sans` | `Public Sans`, system-ui | `1rem–1.125rem` / `1.3` | `-0.01em`, `font-bold` |
| Body | `font-sans` | `Public Sans`, system-ui | `0.875rem–1rem` / `1.6` | `0em`, max `60–75ch` |
| Telemetry / Label | `font-mono` | `JetBrains Mono`, monospace | `0.6875rem–0.75rem` / `1.2` | `0.14em–0.2em`, uppercase, `tabular-nums` |

- Always apply `tabular-nums` (`font-variant-numeric: tabular-nums`) to coordinates, nautical miles, speeds, fuel/water numbers, dates, countdowns, and numeric table columns.
- Use `text-wrap: balance` on display/section headings; use `…` (ellipsis character) instead of `...` in loading states (`"Saving…"`).

---

## 4. Layout, Spacing, Radii & Elevation

- **Container:** `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8` (1280px max width; `overflow-x: clip` on `body`).
- **Spacing Scale:** `4px` (`1`) · `8px` (`2`) · `16px` (`4`) · `24px` (`6`) · `32px` (`8`) · `48px` (`12`).
- **Radii:**
  - `8px` (`rounded-lg`) — compact utility controls & badges
  - `12px` (`rounded-xl`) — inputs, nested instrument tiles
  - `16px` (`rounded-2xl`) — primary cards, modals, blueprint panels
  - `9999px` (`rounded-full`) — primary/secondary CTA buttons and `3D GLOBE / FLAT CHART` mode switchers
  - `50%` — compass roses & Harbor Postmark Stamps only
- **Elevation:** Paper-first tonal layering (`sailcloth-100` → `sailcloth-50` → `seafoam-100` → `pelagic-900`) with `1px solid #D4D7C5` (light) or `1px solid #1B576E` (pelagic). Reserve shadows strictly for floating canvases, active popovers/dropdowns, and modals.

---

## 5. The Five Named Design Rules

1. **The Signal-Buoy Rule:** Reserve `coral-500` (`#D84F29`) strictly for primary conversion CTAs, live vessel beacons, and danger/prohibited alerts. Never flood secondary chips or decorative backgrounds with coral.
2. **The Daylight Paper Rule:** Every route opens on sunlit sailcloth (`#F2F4E7`) or elevated vellum (`#FAFBF4`). Use `pelagic-900` selectively for telemetry bands, instrument panels, and the footer—never revert to full-page dark themes or neon glows.
3. **The Tabular Telemetry Rule:** Every coordinate, NM distance, wind range, polar cell, and countdown uses `tabular-nums` so dynamic updates never cause horizontal jitter.
4. **The Plain-Text Kicker Rule:** Uppercase monospace kickers sit above headings as bare text in `brass-700` (`#6E521F`, `6.53:1` WCAG AA) on `sailcloth-100` (`#F2F4E7`) page ground, `brass-600` (`#8C6B2C`, `4.74:1` AA) on `sailcloth-50` (`#FAFBF4`) cards, and `brass-400` (`#C39F58`, `4.99:1` AA) on `pelagic-900` (`#09384E`) dark bands—never wrapped in pill badges.
5. **The Paper-First Rule:** Cards rest flat on the chart table with `1px` rules—no heavy dark drop shadows and no thick colored left borders (`border-l-4`).

---

## 6. Component & Interactive State Matrix

Every interactive surface must explicitly design and test all states:

| Component / State | Specification |
|---|---|
| **Primary Button** | `rounded-full bg-coral-500 text-white font-mono text-xs font-bold uppercase tracking-[0.14em] px-6 py-3 hover:bg-coral-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed` (min 44×44px touch target) |
| **Secondary Button** | `rounded-full bg-sailcloth-50 text-pelagic-900 border border-sailcloth-300 px-5 py-3 hover:bg-seafoam-100 focus-visible:ring-2 focus-visible:ring-pelagic-700 focus-visible:ring-offset-2` |
| **Inputs & Selects** | `bg-sailcloth-50 text-pelagic-900 border border-sailcloth-300 rounded-xl px-3.5 py-2.5 focus-visible:border-pelagic-700 focus-visible:ring-2 focus-visible:ring-pelagic-700/30`; always pair with a clickable `<label htmlFor>`, proper `type`/`inputMode`/`autoComplete`, and inline error text next to the field |
| **Loading State** | Reserve space to prevent CLS (`< 0.1`); use `sailcloth-200` pulse skeletons or inline spinner with `aria-busy="true"` and `"Loading…"` / `"Saving…"` copy; keep submit buttons enabled until submission starts |
| **Empty State** | Never render blank whitespace; show concise nautical context + a single clear recovery/creation action |
| **Error State** | Inline message with `role="alert"` or `aria-live="polite"` + explicit recovery action (`Try again` / next step); focus first invalid field on form submit |
| **Modals & Drawers** | Move focus inside on open, trap `Tab`/`Shift+Tab`, close on `Escape`, restore focus to trigger on close, and set `overscroll-behavior: contain` |
| **Data Tables & Lists** | Semantic `<table>`/`<th>` with `tabular-nums`, sticky header offset clear of focused rows (`scroll-margin-top`), horizontal scroll wrapper with keyboard-accessible scroll controls on narrow viewports |
| **3D Globe & MapLibre Canvases** | Provide keyboard/button fallbacks for zoom, reset, and milestone/anchorage selection; avoid hover-only information |

### 6.1 Canonical Selected / Active State Matrix

Every selector, toggle, selectable card, table row, and dropdown must exhibit unambiguous polarity inversion or high-contrast active state indicators:

1. **Tabs, Segmented Controls & Filter Pills (Light Ground):**
   - **Rest:** `bg-[#FAFBF4] border border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]`
   - **Active:** `bg-[#09384E] border border-[#09384E] text-[#FAFBF4] font-bold shadow-sm` (`11.95:1` AAA) + optional leading `Check` icon or `#C39F58` dot.
2. **Multi-Layer Toggles (Light Ground):**
   - **Rest:** `bg-[#FAFBF4] border border-[#D4D7C5] text-[#53717F]`
   - **Active:** `bg-[#09384E] border border-[#09384E] text-[#FAFBF4] font-semibold shadow-sm` + `h-2 w-2 rounded-full` semantic dot (`#C39F58` lights/hazards, `#1B7A5E` bailouts, `#D84F29` blocked/danger, `#367684` seamarks/currents) + `aria-pressed`.
3. **Dark Instrument Dock Toggles (`pelagic-900` `#09384E`):**
   - **Rest:** `border-[#367684]/70 bg-[#05202E]/75 text-[#CBE3E6] hover:border-[#C39F58] hover:text-[#FAFBF4]`
   - **Active Primary Tab:** `bg-[#FAFBF4] text-[#09384E] font-bold shadow-sm` (`11.95:1`)
   - **Active Layer Toggle:** `border-[#E5CC8F] bg-[#C39F58] text-[#09384E] font-bold shadow-sm` (`4.99:1` AA).
4. **Selectable Cards:**
   - **Rest:** `bg-[#FAFBF4] border border-[#D4D7C5] hover:border-[#8C6B2C]`
   - **Active:** `bg-[#E3F0F0]/55 border border-[#09384E] ring-1 ring-[#09384E] shadow-sm` (`0px` layout shift — no `border-2` jitter) + mandatory solid `bg-[#09384E] text-[#FAFBF4]` badge (`On Chart` / `Selected` / `Active`) rendered alongside any secondary badge (e.g., `Most Backed`).
5. **Selectable Table & Ledger Rows:**
   - **Rest:** `bg-[#FAFBF4] hover:bg-[#F2F4E7]`
   - **Active:** `bg-[#CBE3E6]/65 text-[#09384E] font-semibold` with `<td>` cell borders `border-y border-[#09384E]` (avoiding `ring-inset` on `<tr>` in `border-collapse` tables for Safari/WebKit compatibility) + inline `bg-[#09384E] text-[#FAFBF4]` micro-pill (`Active` / `Inspecting` / `Playing`) or `CheckCircle2` icon.
6. **Native `<select>` Dropdowns (`ChartSelect`):**
   - **Rest:** `appearance-none pr-9 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] font-semibold` + `ChevronDown` (`text-[#8C6B2C]`) + linked `<label htmlFor>` / `aria-label`.
   - **Active (non-default filter):** `border-[#09384E] ring-1 ring-[#09384E] bg-[#E3F0F0]/70 font-bold`.
7. **Focus, ARIA & Active Summary Strip Discipline:**
   - Never write bare `focus:outline-none` without `focus-visible:ring-2`.
   - Always set `aria-pressed` / `aria-selected` / `aria-current` / `aria-sort` on interactive state controls.
   - Use `--nav-height` (`84px` in Phase 1, `66px` in Phase 2) for sticky sub-bars and `scroll-padding-top`.

---

## 7. Next.js 15 & Tailwind Implementation Guardrails

- Use `next/image` with explicit `width`/`height` (or `fill` in a sized container) and meaningful `alt` text (`alt=""` if decorative).
- Use `lucide-react` or bespoke maritime SVGs (`aria-hidden="true"` on decorative icons; `aria-label` on every icon-only button). Never use Unicode emojis as UI icons.
- Use `<button>` for actions and `<Link>`/`<a>` for navigation—never `<div onClick>` or `<span onClick>`.
- Guard date/number formatting against SSR hydration mismatches and use `Intl.DateTimeFormat` / `Intl.NumberFormat`.
- Never use `transition: all`—list transitioned properties explicitly (`transition-colors`, `transition-transform`) and honor `prefers-reduced-motion`.
- Flex children containing long titles/labels must include `min-w-0` to prevent overflow.

---

## 8. Pre-PR Usability & Accessibility Checklist (`web-design-guidelines`)

Before opening a PR or finalizing any frontend change, run `web-design-guidelines` against all modified files in `src/app/` and `src/components/` and verify:

- [ ] Contrast ≥ 4.5:1 for normal text and ≥ 3:1 for large text / UI controls on both sailcloth and pelagic grounds.
- [ ] Visible `:focus-visible` rings on all controls (never `outline-none` without replacement) and sticky header does not obscure focused elements.
- [ ] Every icon-only button has `aria-label`; every form control has a linked `<label>`; async toasts/errors use `aria-live="polite"`.
- [ ] Modals/drawers trap focus, support `Escape`, restore focus, and set `overscroll-behavior: contain`.
- [ ] Destructive actions require confirmation or undo; no paste blocking (`onPaste` + `preventDefault`).
- [ ] Zero horizontal overflow on mobile (`375px` viewport) and minimum `44×44px` hit targets on touch controls.
- [ ] `npm run test` and `npm run build` pass with zero errors and untouched API/state contracts.
