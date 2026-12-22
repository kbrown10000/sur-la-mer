# Sundowners & Cruising Culture Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native inline execution) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `/sundowners` cruising culture and cockpit expectation-setting page for *S/V Sur La Mer* along with Approach B navigation and `/join` + `/ports/[slug]` funnel tie-ins.

**Architecture:** A typed data module (`src/data/sundowners.ts`) pairs cruising sundowner lore, evening timeline chapters, unwritten etiquette rules, readiness-rank helpers, and per-port pairing metadata directly with `CANONICAL_PORTS` from `src/data/ports.ts`. Modular client components under `src/components/sundowners/` compose the sunlit chartroom `/sundowners` page, with subtle links wired into `Navbar.tsx`, `Footer.tsx`, `src/app/join/page.tsx`, and `src/app/ports/[slug]/page.tsx`.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS, `lucide-react`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-sundowners-culture-page-design.md`

## Global Constraints

- Follow `DESIGN.md` ("The Sunlit Hydrographic Chartroom"): Sailcloth (`#F2F4E7`), Elevated Vellum (`#FAFBF4`), Bathymetric Seafoam (`#E3F0F0`), Pelagic Navy (`#09384E`), Nautical Brass (`#8C6B2C` / `#B08B4B` / `#C39F58`), Signal-Buoy Coral (`#D84F29`) strictly for primary CTAs.
- No raw Unicode emoji characters as UI icons—use `lucide-react` and custom inline maritime SVGs only.
- No pill-wrapped eyebrow kickers above headings and no thick colored left borders (`border-l-4`).
- Use `tabular-nums` on every timestamp, VHF channel, checklist count, and milestone number.
- Zero backend writes or PII storage for the interactive Guest Boat Card builder; reuse real photos from `public/images/vessel/`.
- Keep all existing Vitest tests and `npm run build` green.

## Review Focus

- `?port=<invalid-slug>` query param on `/sundowners` must fall back gracefully to showing all 12 milestones without throwing or breaking highlight state.
- Every `CanonicalPortSlug` in `CANONICAL_PORTS` must have a matching pairing entry in `PORT_SUNDOWNER_PAIRINGS` so no milestone renders undefined tasting notes or zero-proof pairings.
- `evaluateReadinessRank(checkedCount, totalCount)` must clamp out-of-range counts (`< 0`, `> total`, or `total === 0`) without `NaN` percentages.
- Guest Boat Card text-card formatter must gracefully substitute sensible defaults when optional fields (name, home port, pour) are empty or whitespace-only.
- Clipboard copy button in Guest Boat Card Studio must handle environments without `navigator.clipboard` safely without throwing uncaught exceptions.

---

### Task 1: Sundowners Data Module & Pure Helpers (TDD)

**Files:**
- Create: `tests/unit/sundowners-data.test.ts`
- Create: `src/data/sundowners.ts`

**Interfaces:**
- Consumes: `CANONICAL_PORTS`, `CanonicalPort`, `CanonicalPortSlug` from `@/data/ports` and `@/types/ports`
- Produces:
  - `SundownerTimelineStep`, `CockpitRule`, `ReadinessCheckItem`, `ReadinessRankResult`, `OffshoreClassicDrink`, `PortSundownerPairing`, `SundownerRegion`, `GuestBoatCardInput`
  - `SUNDOWNER_TIMELINE: SundownerTimelineStep[]`
  - `COCKPIT_ETIQUETTE_RULES: CockpitRule[]`
  - `READINESS_CHECKLIST: ReadinessCheckItem[]`
  - `OFFSHORE_CLASSIC_DRINKS: OffshoreClassicDrink[]`
  - `PORT_SUNDOWNER_PAIRINGS: Record<CanonicalPortSlug, PortSundownerPairing>`
  - `THREE_CRUISER_QUESTIONS: { question: string; whyWeAsk: string }[]`
  - `evaluateReadinessRank(checkedCount: number, totalCount?: number): ReadinessRankResult`
  - `formatGuestBoatCardText(input: GuestBoatCardInput): string`
  - `resolveValidPortSlug(rawSlug: string | null | undefined): CanonicalPortSlug | null`

- [ ] **Step 1:** Write failing unit tests in `tests/unit/sundowners-data.test.ts` covering:
  - 6 timeline steps from `08:30` through `21:00` (Cruiser's Midnight)
  - 6 cockpit etiquette rules and 5 readiness checklist items
  - 100% slug parity between `CANONICAL_PORTS` and `PORT_SUNDOWNER_PAIRINGS`, with non-empty `zeroProofAlt` and `galleyNibble` on every port
  - `evaluateReadinessRank` progression (`0 -> Shore Lubber`, `2 -> Dinghy Rookie`, `4 -> Cockpit Regular`, `5 -> Certified Sundowner Pro`) plus clamping for `-1`, `99`, and `totalCount = 0`
  - `formatGuestBoatCardText` output with complete values and with blank/whitespace inputs
  - `resolveValidPortSlug` valid slug vs invalid/null/undefined inputs
- [ ] **Step 2:** Run `npx vitest run tests/unit/sundowners-data.test.ts` and confirm it fails before implementation.
- [ ] **Step 3:** Implement `src/data/sundowners.ts` with rich, warm, authentic cruising culture copy and zero-proof parity.
- [ ] **Step 4:** Re-run `npx vitest run tests/unit/sundowners-data.test.ts` and confirm all assertions pass.

---

### Task 2: Interactive Sundowners Components

**Files:**
- Create: `src/components/sundowners/GinPennantSignal.tsx`
- Create: `src/components/sundowners/SundownerTimeline.tsx`
- Create: `src/components/sundowners/CockpitEtiquette.tsx`
- Create: `src/components/sundowners/BoatCardStudio.tsx`
- Create: `src/components/sundowners/DrinkLocker.tsx`

**Interfaces:**
- Consumes: All data & helpers from `@/data/sundowners`, `CANONICAL_PORTS` from `@/data/ports`, `VESSEL_PHOTO_MAP` from `@/data/vessel-gallery`.
- Produces:
  - `GinPennantSignal`: Interactive SVG starboard spreader + martini cocktail burgee toggle (`Quiet Watch` vs `17:30 Cockpit Open`) + live VHF Channel 68 morning net transcript card.
  - `SundownerTimeline`: 6-chapter clickable evening rhythm (`08:30` → `21:00`) with detail panel (`What's Happening`, `Guest Pro Tip`, `Aboard S/V Sur La Mer`).
  - `CockpitEtiquette`: 6 warm unwritten-rule vellum cards + interactive 5-item "Pre-Dinghy Cockpit Check" with live `tabular-nums` readiness bar and rank badge.
  - `BoatCardStudio`: Official *S/V Sur La Mer* pelagic-navy vessel card alongside interactive client-side Guest Boat Card preview + safe clipboard copy.
  - `DrinkLocker`: Region-filterable 12-milestone drink locker (`#drink-locker`) powered by `CANONICAL_PORTS` + Offshore Classics strip + `?port=<slug>` pre-highlight support.

- [ ] **Step 1:** Build `GinPennantSignal.tsx` and `SundownerTimeline.tsx`.
- [ ] **Step 2:** Build `CockpitEtiquette.tsx` and `BoatCardStudio.tsx`.
- [ ] **Step 3:** Build `DrinkLocker.tsx` with `useSearchParams` (wrapped in `Suspense` at the page boundary) for `?port=<slug>` highlighting.

---

### Task 3: `/sundowners` Page Route & Approach B Funnel Tie-Ins

**Files:**
- Create: `src/app/sundowners/page.tsx`
- Modify: `src/components/navigation/Navbar.tsx`
- Modify: `src/components/navigation/Footer.tsx`
- Modify: `src/app/join/page.tsx`
- Modify: `src/app/ports/[slug]/page.tsx`

- [ ] **Step 1:** Create `src/app/sundowners/page.tsx` exporting Next.js `Metadata`, composing the sunlit hero, photography showcase (`cockpit-brunch-channel-islands.jpg` & `aft-deck-davits-watch.jpg`), all 5 interactive bands, and the closing Pelagic Navy CTA band.
- [ ] **Step 2:** Add `{ href: '/sundowners', label: 'Sundowners' }` to `NAV_LINKS` in `src/components/navigation/Navbar.tsx` and add `Sundowners & Cruising Culture` link to `src/components/navigation/Footer.tsx`.
- [ ] **Step 3:** Add the compact *"First Time at Anchor? Read the Sundowners Cockpit Guide"* callout card to `src/app/join/page.tsx` above the Onboard Logistics Summary.
- [ ] **Step 4:** Add the `Cockpit Sundowner Culture & Drink Locker` link inside the `Harbor Signature Libation` card in `src/app/ports/[slug]/page.tsx` pointing to `/sundowners?port=${port.slug}#drink-locker` (preserving all unrelated edits on that file).

---

### Task 4: Full Verification, Spec Commit & Clean Merge

- [ ] **Step 1:** Run full test suite: `npm test` — confirm 100% pass.
- [ ] **Step 2:** Run lint and production build: `npm run lint` and `npm run build` — confirm zero TypeScript, ESLint, or static generation errors.
- [ ] **Step 3:** Inspect `git status` and `git diff`, stage only Sundowners spec/plan/code/test files (leaving unrelated parallel workspace changes untouched), commit cleanly, and verify clean git state / push to `origin/main` as requested.
