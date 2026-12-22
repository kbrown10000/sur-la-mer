# Sundowners & Cruising Culture Page — Design Spec

**Date:** 2026-12-21  
**Project:** S/V Sur La Mer — Move the Blue Dot (`sur-la-mer`)  
**Route:** `/sundowners` (plus navigation & funnel tie-ins on `/join` and `/ports/[slug]`)  
**Status:** Draft (pending user approval)

---

## 1. Intent & Why

Cruising is not just passage-making and weather routing—it is a distinct floating social culture whose daily heartbeat is the **sundowner**, the sunset cockpit gathering at anchor. For *S/V Sur La Mer* (a 9,350 NM voyage from Santa Barbara to the Amalfi Coast), many visiting friends, partners, and family members will be stepping onto an anchored sailboat for the first time.

This feature serves two equal purposes:
1. **Celebrate and embody cruising culture:** Share the warmth, humor, traditions, and camaraderie of sunset cockpit life across the whole voyage—not tied to any single bay.
2. **Set expectations warmly before arrival:** Teach first-time guests the unwritten rules of anchorage etiquette (BYOB + unbreakable cup, shoes off, zero wake, bringing a nibble, respecting ice/amps, boat cards, and Cruiser's Midnight at 9:00 PM) so everyone steps out of the dinghy feeling like an insider rather than wondering what to do.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Give cruising culture first-class visibility alongside routes, vessel specs, and seamanship playbooks.
- Make expectation-setting genuinely fun and interactive rather than a dry list of rules.
- Pull regional pours and milestone references directly from `CANONICAL_PORTS` in `src/data/ports.ts` so drink and port data stays single-source-of-truth.
- Include zero-proof / mocktail parity so non-drinkers feel equally welcome in the cockpit ritual.
- Connect the culture guide cleanly into the guest RSVP funnel (`/join`) and port dossiers (`/ports/[slug]`).
- Maintain strict visual fidelity to `DESIGN.md` ("The Sunlit Hydrographic Chartroom") and keep the existing Vitest suite and Next.js production build green.

### Non-Goals
- No backend persistence, database tables, or user authentication for the Guest Boat Card preview (strictly client-side interactive fun, zero PII stored).
- No single-anchorage storytelling focus; all anchorages and legs are represented as part of universal cruising culture.
- No heavy third-party charting/animation libraries or external API calls.

### Anti-Goals (What Would Make This Fail)
- Sounding preachy, scolding, or like HOA rules instead of a joyful friend welcoming you aboard.
- Breaking `DESIGN.md` by using dark full-page backgrounds, neon glows, thick colored left borders (`border-l-4`), pill-wrapped eyebrow kickers, or raw Unicode emojis as UI icons.
- Making non-drinkers feel excluded (sundowners are about the sunset and the people, alcoholic or not).
- Duplicating port metadata by hand instead of referencing `CANONICAL_PORTS`.

---

## 3. Approaches Considered

| Approach | Summary | Trade-Offs | Decision |
|---|---|---|---|
| **A. Standalone `/sundowners` Page** | Dedicated top-level route added to the navbar and footer with interactive timeline, etiquette checklist, boat cards, and 12-milestone drink locker. | Clean and self-contained, but visitors who jump straight into `/join` or `/ports/[slug]` might miss the expectation-setting before RSVPing. | Not selected |
| **B. Standalone `/sundowners` Page + Subtle Funnel Tie-Ins** | Everything in Approach A, plus a compact "First Time at Anchor?" callout on `/join` and a direct link from each port's `Harbor Signature Libation` card on `/ports/[slug]` into `/sundowners?port=<slug>#drink-locker`. | Touches two existing pages alongside the new route, but ensures cruising culture gets equal billing *and* actually reaches guests at the moment they claim a berth. | **Selected** |
| **C. 6th Tab Inside `/playbook`** | Adds Sundowners as a tab inside `/playbook` next to the Family Packing Checklist. | Keeps the navbar at 4 links, but buries the most joyful, shareable culture page inside technical offshore manuals. | Not selected |

---

## 4. Constraints & Architecture

- **Framework:** Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS.
- **Design System (`DESIGN.md`):**
  - Daylight-first alternating bands: Sailcloth Paper (`#F2F4E7`), Elevated Vellum (`#FAFBF4`), Bathymetric Seafoam (`#E3F0F0`), bordered by `1px` Chart Rule (`#D4D7C5`).
  - Selective Deep Pelagic Navy (`#09384E` / `#062535`) anchor surfaces (hero signal panel, boat card display, closing CTA).
  - Plain-text uppercase monospace kickers in Burnished Brass (`#8C6B2C`), `Bebas Neue` display/headlines, `Public Sans` body prose, `JetBrains Mono` with `tabular-nums` for times, VHF channels, and milestone indices.
  - Signal-Buoy Coral (`#D84F29`) strictly reserved for primary conversion CTAs (`Claim a Berth`).
  - Icons strictly via `lucide-react` and crisp bespoke inline SVGs (no raw Unicode emoji UI icons).
- **Photography:** Reuse authentic vessel & cockpit photography already in `public/images/vessel/` (`cockpit-brunch-channel-islands.jpg`, `aft-deck-davits-watch.jpg`, `dinghy-beach-cove.jpg`, `sur-la-mer-anchored-cove.jpg`).
- **Testing:** Add focused unit tests in `tests/unit/sundowners-data.test.ts` validating data integrity, port-slug parity with `CANONICAL_PORTS`, and readiness-tier helper logic; ensure all existing Vitest tests and `npm run build` pass.

---

## 5. Page Blueprint & Functional Design

### 5.1 Route: `/sundowners` (`src/app/sundowners/page.tsx`)

1. **Sunlit Hero & Interactive Gin Pennant Signal**
   - Kicker: `CRUISING CULTURE · COCKPIT FIELD GUIDE`
   - Display headline: `SUNDOWNERS AT ANCHOR`
   - Subheadline celebrating *"sun over the yardarm"* and welcoming friends, family, and fellow cruisers into the daily sunset ritual aboard *S/V Sur La Mer*.
   - **Interactive Gin Pennant Hoist Module** (custom inline SVG showing a sailboat mast, starboard spreader, and traditional martini-glass cocktail burgee):
     - Visitors toggle between **Pennant Lowered (Working Watch / Quiet Boat)** and **Pennant Hoisted (17:30 Cockpit Open)**.
     - Updates a live **VHF Channel 68 Morning Net Transcript** card showing how cruisers announce an evening gathering across the anchorage.
   - Real vessel photography strip featuring `cockpit-brunch-channel-islands.jpg` and `aft-deck-davits-watch.jpg`.

2. **The Evening Rhythm: 08:30 to Cruiser's Midnight (`SundownerTimeline.tsx`)**
   - Interactive 6-step timeline with tabular timestamps (`08:30`, `16:30`, `17:15`, `17:45`, `18:12`, `21:00`):
     1. `08:30` — **The Morning VHF Net**: Weather, anchor tips, spare-parts barter, and the casual sundowner hail.
     2. `16:30` — **Gin Pennant Up & Cockpit Reset**: Teak table cleared, cushions set, shoe basket by the transom, ice ratio checked.
     3. `17:15` — **No-Wake Dinghy Arrival**: Idle slowly through the anchorage, hail *"Coming aboard!"*, tie painter neatly astern, leave sandy shore shoes in the tender.
     4. `17:45` — **Cockpit Stories & The Three Questions**: *Where are you from? Where are you headed? How long have you been out?* (plus the unspoken fourth: *What broke on the boat this week?*).
     5. `18:12` — **Conch Shell & Green Flash Watch**: Blowing the conch (*pū*) or sunset horn as the sun kisses the horizon, scanning for the split-second emerald refraction.
     6. `21:00` — **Cruiser's Midnight**: Stern lights on for the dinghy ride back, quiet voices across calm water, rested for dawn wind.
   - Clicking any step reveals a rich detail card with **"What's Happening"**, **"Guest Pro Tip"**, and **"On *S/V Sur La Mer*"** flavor.

3. **The Unwritten Cockpit Code & "Ready to Dinghy Over?" Check (`CockpitEtiquette.tsx`)**
   - Six warm, humorous vellum cards covering the essential expectations:
     - **BYOB + Your Own Tumbler** (insulated stainless/unbreakable cup, alcoholic or zero-proof).
     - **Shoes Off at the Transom** (bare feet or clean non-marking deck shoes protect varnished teak).
     - **Zero Wake in the Bay** (idle speed keeps every neighbor's drink on the table).
     - **Bring a Shareable Nibble** (simple galley-friendly bites—nuts, olives, fruit, chips, ceviche).
     - **Respect the Ice Economy** (solar amps and freezer space are precious; bringing shore ice earns instant royalty status).
     - **Sound Carries Over Water** (wrap before dinner unless invited to stay, keep music mellow, turn on dinghy lights after dusk).
   - **Interactive 5-Item Readiness Checklist** ("Pre-Dinghy Cockpit Check"): clicking checkboxes updates a `tabular-nums` readiness gauge and awards a lighthearted rank (`Shore Lubber` → `Dinghy Rookie` → `Cockpit Regular` → `Certified Sundowner Pro`).

4. **Boat Cards & The Three Cruiser Questions (`BoatCardStudio.tsx`)**
   - Explains the cruising tradition of swapping **Boat Cards** (because everyone remembers the vessel name before the crew's).
   - Left column: Authentic ***S/V Sur La Mer* Official Vessel Card** rendered in crisp Pelagic Navy + Nautical Brass with vessel specs, home port (Santa Barbara, CA), skippers (Jeff Burton & Kevin Brown), route (`9,350 NM · Santa Barbara → Amalfi`), and VHF channels (`Ch 16 / 68`).
   - Right column: Interactive **Guest Boat Card Builder** (client-side only): visitors enter their name, home port, dream milestone (select from `CANONICAL_PORTS`), and signature sunset pour (alcoholic or zero-proof), updating a live visual maritime boat card with a **"Copy Text Boat Card"** button (clipboard copy with confirmation state).

5. **The 9,350 NM Sundowner Drink Locker (`DrinkLocker.tsx`, `#drink-locker`)**
   - Driven directly from `CANONICAL_PORTS` paired with curated per-port metadata in `src/data/sundowners.ts` (regional region tag, galley-friendly tasting/ingredient note, zero-proof alternative, and suggested nibble).
   - Filterable by ocean region (`All 12 Milestones`, `Pacific & Mexico`, `Caribbean & Atlantic`, `Mediterranean`).
   - Supports optional `?port=<slug>` query parameter (via `Suspense`-wrapped client component) to automatically highlight and scroll-target a specific milestone's pour when linked from `/ports/[slug]`.
   - Includes a compact sidebar/strip celebrating timeless **Offshore Classics** (*Painkiller*, *Dark 'n' Stormy*, *Ti' Punch*, *Zero-Proof Lime & Ginger Fizz*).
   - Every port card links cleanly to `/ports/[slug]` and `/join?port=[slug]`.

6. **Closing Pelagic CTA Band**
   - Warm invitation to save a seat in *S/V Sur La Mer*'s cockpit (`Claim a Berth` → `/join`, secondary `Explore 12 Milestones` → `/ports`).

### 5.2 Navigation & Funnel Tie-Ins (Approach B)

- **`src/components/navigation/Navbar.tsx`**: Add `{ href: '/sundowners', label: 'Sundowners' }` to `NAV_LINKS` (desktop + mobile drawer).
- **`src/components/navigation/Footer.tsx`**: Add `Sundowners & Cruising Culture` link under `CHARTROOM DESK`.
- **`src/app/join/page.tsx`**: Add a compact, scannable vellum callout banner right above the Onboard Logistics Summary inviting first-time guests to preview the cockpit vibe and unwritten cruising norms (`/sundowners`) before boarding.
- **`src/app/ports/[slug]/page.tsx`**: Add a clean link inside the existing `Harbor Signature Libation` card pointing to `/sundowners?port=${port.slug}#drink-locker` (`Cockpit Sundowner Culture & Drink Locker →`).

---

## 6. Data & Module Plan (Left to Builder for Fine Details)

- `src/data/sundowners.ts`: Typed data structures for timeline chapters, cockpit etiquette rules, readiness checklist items & rank evaluator function, classic cruising pours, and per-port sundowner pairings keyed by `CanonicalPortSlug` (verified against `CANONICAL_PORTS`).
- `src/components/sundowners/`: Modular client components (`GinPennantSignal.tsx`, `SundownerTimeline.tsx`, `CockpitEtiquette.tsx`, `BoatCardStudio.tsx`, `DrinkLocker.tsx`).
- `src/app/sundowners/page.tsx`: Page route with SEO metadata and `Suspense` boundary for `?port=` query param handling.
- Exact micro-copy phrasing, SVG geometry details, responsive breakpoint grids, and test assertions are left to the builder within `DESIGN.md` constraints.
