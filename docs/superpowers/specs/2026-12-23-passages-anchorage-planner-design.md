# Passages Interactive Anchorage Planner, Live Supabase DB & Light Crew Login — Design Spec

**Date:** 2026-12-23  
**Project:** *S/V Sur La Mer* — Move the Blue Dot (`sur-la-mer`)  
**Status:** Approved

---

## 1. Intent & Why

The `/passages` page currently excels at seasonal weather climatology, wind-angle polars, risks/joys, and whole-voyage pacing (`PassagesWorkbenchClient`, `SeasonalWorkbench`, `LandfallExplorer`, `AnchorageRhythmPlanner`), while 110 rich, photo-verified anchorages across all 11 legs sit unconnected in `src/data/coastal-legs.ts` (shown only as a read-only gallery on `/ports/[slug]`). Meanwhile, the app is wired for Supabase in code, but no live database is connected in production—so RSVPs, logbook posts, and any collaborative planning reset on reload.

This project turns `/passages` into an **exciting, playful, yet technically trustworthy anchorage-to-anchorage passage workbench** backed by a live **Supabase Postgres** database and **lightweight friends-and-family crew login**. Friends, family, and skippers can pick any of the 11 legs, choose flexible Point A → Point B start/end stops, toggle among ~240–260+ real coves (plus drop their own custom pins), see live hop-by-hop miles, bearings, J49 polar sail hours, and overnight-watch flags react to the seasonal wind slider, save & share draft itineraries, vote and swap notes on anchorages, export a real chartplotter `.gpx` / float plan, and casually click **"Count me in"** to register for legs—both right inside `/passages` and on a warmer, streamlined `/join` page.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Interactive Point A → Point B Anchorage Builder inside `/passages`**
   - Works for all **11 voyage legs** (`leg-1` through `leg-11`), mapped 1-to-1 to `SAILOR_PASSAGES` (`legNumber: 1..11`).
   - Every leg starts at its true `0 NM` departure port (Leg 1 already includes Santa Barbara at `0 NM`; Legs 2–11 automatically prepend their canonical departure port from `CANONICAL_PORTS` at `0 NM` so full-leg routes and GPX tracks span the real passage distance).
   - Flexible start/end stops along the selected leg (e.g., board at Ensenada and hop off at Mag Bay, or run the full Santa Barbara → Cabo stretch).
   - Interactive **MapLibre GL multi-stop leg chart** displaying all stops for the active leg (Featured, Light, Offshore Waypoints, and Crew Custom Pins) with a live route line connecting selected stops in order, plus quick toggle to the existing 3D satellite cove viewer (`CoastalStopCoveMap`) when inspecting a single stop.
   - Click any stop on the map or stop list to include/exclude it, adjust nights at anchor per stop, inspect its details drawer, heart/upvote (`♥`) it, or leave a short crew tip/note.
   - Drop **custom crew anchorages/waypoints** directly by clicking on the map or entering coordinates + name + optional depth/shelter/note.
2. **Expanded Anchorage Catalog (~240–260+ Real Stops)**
   - Keep all **110 existing Featured photo-verified stops** (`src/data/leg-1-anchorages.ts`..`leg-11-anchorages.ts`) untouched so `/ports/[slug]` and the 3D hero globe remain 100% intact.
   - Add **12–15+ additional real Light-profile cruiser anchorages & bailout harbors per leg** (`src/data/leg-light-anchorages.ts`), incorporating/deduplicating coordinates from `src/data/ports.ts` and `src/data/port-pilotage-*.ts` plus real cruising bays, islands, and staging harbors along each leg's corridor.
   - On open-ocean legs (Legs 8 & 9), cluster Light stops across the departure and arrival island archipelagos/coasts (Bermuda + Azores for Leg 8; Azores + Madeira + Algarve/Andalusia for Leg 9) plus 1–2 realistic offshore turning waypoints (`kind: 'waypoint'`) so ocean GPX arcs are realistic.
   - Light stops carry a lightweight profile (`id`, `name`, `lat`, `lon`, `milepostNM`, `zoneLabel`, `country`, `tier: 'light'`, `kind: 'anchorage' | 'harbor' | 'waypoint'`, optional concise `depthFt`, `shelterSummary`, `vibeTag`; no photo required).
3. **Live Technical Hop-by-Hop Calculations (Synced with Seasonal Wind Workbench)**
   - Each hop between consecutive selected stops computes:
     - Great-circle distance in NM (`calculateDistanceNM`) and true initial bearing in °T (`calculateBearing`).
     - Per-hop True Wind Angle (TWA), tack, point of sail, J49 polar speed + leg current assist (`computeTrueWindAngle`, `interpolatePolarSpeed`, `getOptimalSailConfiguration`), using the active `SeasonalWorkbench` month, wind-shift, and wind-speed delta.
     - Estimated sail hours, automatic watch-character badge (**Day-Hop** ≤ 10h, **Overnight** 10–28h, **Multi-Day Watch** > 28h), and rolling arrival/departure dates based on nights at anchor per stop.
   - Live route summary strip: total NM, total sail hours/days, total nights at anchor, sea-vs-anchor %, and count of overnight/multi-day watches.
4. **Save, Share, Collaborate & Export**
   - Save named draft itineraries per leg to Supabase (e.g., *"Kevin's Baja Gunkhole"*, *"Fast 3-Day Pushes"*), browse/load saved drafts from other crew, duplicate a draft as your own, and edit/delete your own drafts (skippers can also flag one draft per leg as the **Official Boat Plan**).
   - Shareable URLs (`/passages?leg=sb-to-cabo&plan=<planId>`) that open the exact leg and saved itinerary.
   - Upvote/heart (`♥`) any anchorage (Featured, Light, or Custom) and post short crew tips/notes per anchorage.
   - Export the active custom route as a valid **GPX 1.1** file (`nautical-gpx.ts` extension) including mandatory planning disclaimer, `<wpt>` entries for each selected anchorage (with depth/shelter/notes), and `<rte>` track—plus a clean **Copy / Print Float Plan** view.
5. **Live Supabase Database & Light Friends-and-Family Auth**
   - Provision a real `sur-la-mer` Supabase Postgres project, apply all migrations (`roster_entries`, `rsvp_contacts`, `voyage_dispatches`, and the new crew/planner tables), and configure environment variables on Vercel.
   - **Light personal handle + password login**, gated on first signup by the shared boat invite code (`bluedot27`, stored in `CREW_INVITE_CODE` env var so it can be rotated anytime). No email verification loop.
   - Handles `kevin` and `jeff` (`SKIPPER_HANDLES=kevin,jeff`) automatically receive **Skipper** privileges: confirming leg berths, pinning an Official Boat Plan, moderating stray pins/notes, and **resetting a friend's forgotten password in place** without losing any data.
   - Public visitors can freely browse the entire site, explore the chart, toggle stops, and export GPX; signing in is prompted smoothly in a modal when saving a plan, voting/commenting, dropping a custom pin, or registering for a leg.
   - Maintain full graceful offline/in-memory fallback when Supabase env vars are absent (local dev, CI, Vitest).
6. **Casual, Informal Leg Registration (Passages + `/join`)**
   - Inline **"Who's Eyeing Leg N"** bar right on `/passages` showing signed-up crew chips and a quick **"Count Me In" / "Maybe" / "Out"** toggle (role: *Sailing Crew*, *Meet at Anchor / Fly-In*, or *Both*; party size 1–6; short casual hype note; optional private *"note to skipper / best way to reach me"* box—no required email or phone).
   - Streamline `/join` to use the exact same casual crew login + multi-leg picker + live crew-by-leg manifest, dropping the stiff formal email/phone boarding pass while preserving `/api/rsvp` and `/api/roster` backward compatibility for existing tests and the home page's `LiveRosterStrip`.

### Non-Goals
- **Cross-leg mega-route stitching** (e.g., planning Santa Barbara → Panama in a single stop list). Each planning session operates within one of the 11 legs (with flexible start/end stops inside that leg).
- **Navigational chart / ENC replacement.** Every route view and GPX export retains the mandatory planning-only disclaimer (`MANDATORY_GPX_DISCLAIMER`).
- **Real-time WebSocket presence or simultaneous multi-cursor editing.** Standard request/response persistence and refresh on action is sufficient.
- **Automated transactional email verification or email-link password resets.** Skipper handles invite code distribution and in-place password resets directly inside Skipper Tools.

### Anti-Goals
- **No sterile enterprise spreadsheet feel.** Preserve the sunlit hydrographic pilot-book aesthetic (`#F2F4E7` chart paper, `#FAFBF4` vellum, `#09384E` pelagic navy, `#1B576E` ocean slate, `#D84F29` coral, `#C39F58` / `#8C6B2C` brass, `#1B7A5E` kelp green; Bebas Neue display, Newsreader editorial, Public Sans body, JetBrains Mono telemetry).
- **No visual overload from 25 dense cards at once.** Featured stops stay rich; Light stops stay compact pills/rows until clicked; filter toggles (`All`, `Featured`, `My Route`, `Crew ♥`) keep the map and list clean.
- **No regressions to existing surfaces.** Do not break `/ports/[slug]` `LegAnchoragesShowcase`, the home 3D globe, or existing Vitest unit/blackbox tests.

---

## 3. Approaches Considered

| Approach | Summary | Trade-Offs |
|---|---|---|
| **Approach A (Selected): Unified Interactive Chartroom inside `/passages` + Supabase Backend** | Embed the multi-stop MapLibre anchorage builder, expanded ~250-stop catalog, saved plans, votes/notes, custom pins, GPX/float-plan export, and inline casual leg registration directly inside `/passages`, wired to `SeasonalWorkbench` so month/wind changes live-update hop ETAs. | Weather, chart, anchorages, crew votes, and leg sign-ups work together seamlessly in one place. Longer page height mitigated via clean view tabs (`All / Featured / My Route`) and focused drawers. |
| **Approach B: Dedicated Full-Screen `/planner` Studio Linked from `/passages`** | Leave `/passages` as weather/risks/landfalls and move the map + anchorage builder to a separate `/planner?leg=1` route. | Full-viewport map on entry, *but* splits the workflow across two pages so seasonal wind sliders on `/passages` no longer feed live hop ETAs unless duplicated. |
| **Approach C: List-First Anchorage Builder (No Multi-Stop Leg Map)** | Build interactive stop toggles, hop table, DB persistence, and GPX inside `/passages`, using only the single-cove 3D viewer on click. | Fastest to build and lightest GPU load, *but* loses the visual joy of seeing 20+ coves strung along the coastline and clicking chart pins to shape a passage. |

**Why Approach A:** Seeing the coastline with 20+ real anchorages, clicking pins to snap a route between Point A and Point B, watching polar sail hours and overnight-watch badges respond live to the month slider, and clicking *"Count me in"* right above the chart best delivers *playful + technically useful* in one cohesive experience.

---

## 4. Decided Architecture & Behavior

### 4.1 User-Confirmed Decisions
- **Tone:** Playful to explore, with genuine technical depth (real distances, bearings, J49 polar times, watch flags, depth/shelter/VHF, GPX/float plan).
- **Database:** Provision and connect a live Supabase Postgres project for `sur-la-mer` and wire it to Vercel.
- **Auth Model:** Light personal **handle + password** per friend/family member, gated on first signup by the shared boat invite code (`bluedot27`, configurable via `CREW_INVITE_CODE` env var). No email verification.
- **Skipper Privileges:** Both `kevin` and `jeff` (`SKIPPER_HANDLES=kevin,jeff`) automatically get Skipper privileges (confirming berths, pinning an Official Boat Plan per leg, moderating pins/notes, and resetting a friend's password in place).
- **Registration Feel:** Casual, friends-and-family leg registration directly on `/passages` and streamlined on `/join` — dropping required email/phone fields in favor of handle + leg picker + one optional private *"note to skipper / best way to reach me"* box.
- **Route Scope:** Within any of the 11 legs, with flexible Point A → Point B start/end stop selection inside the leg.
- **Anchorage Catalog:** All 110 existing Featured stops + 12–15+ new Light-profile anchorages per leg (~240–260+ total) + user-dropped custom pins.
- **Layout:** Approach A — unified interactive chartroom inside `/passages`.

### 4.2 Agent Calls (Marked `[Agent Call]` for Verification During Review)
1. **`[Agent Call]` Public browse, sign-in on action:** Anyone with the link can browse the site, explore the map, toggle stops, and export GPX without logging in. Signing in is prompted only when saving a draft plan, voting/commenting on a stop, dropping a custom pin, or registering for a leg.
2. **`[Agent Call]` Custom `scrypt` + signed-cookie session (zero extra auth dependencies):** Store crew accounts in `public.crew_accounts` with Node `crypto.scrypt` salted password hashes (strictly locked down via RLS so `anon` can never read it; all auth runs server-side via `SUPABASE_SERVICE_ROLE_KEY`), issuing an HMAC-SHA256 signed `httpOnly`, `SameSite=Lax`, `Secure` (in prod) cookie (`slm_crew_session`, 30-day expiry).
3. **`[Agent Call]` Auto-prepend `0 NM` Departure Ports for Legs 2–11:** Because only Leg 1's existing `LEG_1_ANCHORAGES` starts at its departure port (`0 NM`), the unified planner catalog automatically prepends each leg's canonical departure port from `CANONICAL_PORTS` at `0 NM` for Legs 2–11 (e.g., Cabo for Leg 2, St. George's Bermuda for Leg 8, Horta for Leg 9) with `isDeparturePort: true`. That ensures every leg spans its real full mileage, accurately flags multi-day bluewater watches, and exports complete Point A → Point B GPX tracks.
4. **`[Agent Call]` Bluewater Legs 8 & 9 Light Stops:** Cluster the 12–15 additional Light stops for Legs 8 & 9 across their departure/arrival archipelagos and coasts plus 1–2 realistic offshore routing waypoints (`kind: 'waypoint'`) so ocean passages remain meaningful to plot and export.
5. **`[Agent Call]` Unifying `leg_registrations` with `/join` and legacy `/api/roster`:**
   - `leg_registrations` (+ locked `leg_registration_private_notes` for the optional private skipper note) is the primary live table powering both `/passages` and the streamlined `/join` UI.
   - `GET /api/roster` merges `leg_registrations` (mapping each crew member's registered `leg_number`s to `SAILOR_PASSAGES[i].joinPortSlug`s) with existing/seeded `roster_entries`, so the home page's `LiveRosterStrip` and `/join` automatically reflect live crew sign-ups without duplicate entries.
   - Keep `POST /api/rsvp` working cleanly behind the scenes so existing API/blackbox tests (`tests/blackbox/rsvp-api.test.ts`, `tests/unit/rsvp-validation.test.ts`) stay 100% green.
6. **`[Agent Call]` Protecting `POST /api/logbook` once `voyage_dispatches` is live:** When Supabase is configured in production, `POST /api/logbook` requires an authenticated Skipper session (`is_skipper = true`) so random internet visitors cannot write to the live Captain's Logbook. In offline fallback mode (when Supabase env vars are unset), it remains open so existing `tests/unit/logbook.test.ts` continues to pass alongside new auth tests.
7. **`[Agent Call]` In-place Skipper Password Reset:** Provide `POST /api/crew/reset-password` (requires `is_skipper = true`) and a compact "Skipper Tools" panel inside the Crew Account modal so Kevin or Jeff can set a new temporary password for any handle in place—rotating `password_hash` without touching `crew_id` or losing any plans, pins, votes, or leg registrations.
8. **`[Agent Call]` Per-hop wind/polar math:** Each hop computes its own true bearing from Stop *i* to Stop *i+1* and evaluates `computeTrueWindAngle(hopBearingDeg, effectiveWindDeg)` against the J49 polar (`interpolatePolarSpeed`) plus leg `currentAssistKts` (using the realistic 0.86 offshore factor and minimum 4.6 kts motor-sail VMG when dead into the wind).
9. **`[Agent Call]` Shared physical `anchorage_id` across boundary ports:** Votes and notes key on `anchorage_id` so hearts/tips on a shared harbor (e.g., Horta or Bermuda) carry cleanly whether you arrive on Leg N or depart on Leg N+1.

### 4.3 Database Schema (Supabase Postgres)

Migration `supabase/migrations/20261223000000_passages_planner_and_crew_auth.sql` (applied on the new `sur-la-mer` Supabase project alongside `20261220000000_init_sur_la_mer.sql`):

- **`public.crew_accounts`** (RLS enabled, ZERO `anon`/`authenticated` policies — server service-role only)
  - `id uuid primary key default gen_random_uuid()`
  - `handle text unique not null` (lowercase `a-z0-9_-`, 2–24 chars)
  - `display_name text not null` (2–40 chars)
  - `password_hash text not null` (`scrypt` salt + derived key)
  - `is_skipper boolean not null default false`
  - `avatar_color text not null default '#1B576E'`
  - `created_at timestamptz not null default now()`
- **`public.leg_registrations`** (RLS enabled: public `SELECT` of non-PII crew leg signups; server service-role for writes)
  - `id uuid primary key default gen_random_uuid()`
  - `crew_id uuid not null references public.crew_accounts(id) on delete cascade`
  - `leg_number integer not null check (leg_number between 1 and 11)`
  - `status text not null check (status in ('in', 'maybe', 'confirmed')) default 'in'`
  - `participation_role text not null check (participation_role in ('sail_crew', 'meet_at_anchor', 'both')) default 'both'`
  - `party_size integer not null default 1 check (party_size between 1 and 6)`
  - `note text check (char_length(note) <= 240)`
  - `updated_at timestamptz not null default now()`
  - `unique (crew_id, leg_number)`
- **`public.leg_registration_private_notes`** (RLS enabled, ZERO `anon`/`authenticated` policies — server service-role only, strict privacy isolation for optional "note to skipper / reach me at")
  - `crew_id uuid primary key references public.crew_accounts(id) on delete cascade`
  - `contact_or_note text not null check (char_length(contact_or_note) <= 400)`
  - `updated_at timestamptz not null default now()`
- **`public.passage_plans`** (RLS enabled: public `SELECT` for shared plans; server service-role for writes)
  - `id uuid primary key default gen_random_uuid()`
  - `leg_number integer not null check (leg_number between 1 and 11)`
  - `crew_id uuid not null references public.crew_accounts(id) on delete cascade`
  - `title text not null check (char_length(title) between 2 and 80)`
  - `description text check (char_length(description) <= 300)`
  - `start_stop_id text not null`
  - `end_stop_id text not null`
  - `selected_stop_ids text[] not null`
  - `nights_by_stop jsonb not null default '{}'::jsonb`
  - `month_index integer not null check (month_index between 0 and 11)`
  - `is_official boolean not null default false`
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
- **`public.custom_anchorages`** (RLS enabled: public `SELECT`; server service-role for writes)
  - `id uuid primary key default gen_random_uuid()`
  - `leg_number integer not null check (leg_number between 1 and 11)`
  - `crew_id uuid not null references public.crew_accounts(id) on delete cascade`
  - `name text not null check (char_length(name) between 2 and 80)`
  - `lat double precision not null check (lat between -90 and 90)`
  - `lon double precision not null check (lon between -180 and 180)`
  - `milepost_nm integer not null default 0`
  - `depth_ft integer check (depth_ft is null or depth_ft between 1 and 300)`
  - `shelter_note text check (char_length(shelter_note) <= 200)`
  - `vibe_note text check (char_length(vibe_note) <= 240)`
  - `created_at timestamptz not null default now()`
- **`public.anchorage_votes`** (RLS enabled: public `SELECT`; server service-role for writes)
  - `anchorage_id text not null`
  - `leg_number integer not null check (leg_number between 1 and 11)`
  - `crew_id uuid not null references public.crew_accounts(id) on delete cascade`
  - `created_at timestamptz not null default now()`
  - `primary key (anchorage_id, crew_id)`
- **`public.anchorage_notes`** (RLS enabled: public `SELECT`; server service-role for writes)
  - `id uuid primary key default gen_random_uuid()`
  - `anchorage_id text not null`
  - `leg_number integer not null check (leg_number between 1 and 11)`
  - `crew_id uuid not null references public.crew_accounts(id) on delete cascade`
  - `body text not null check (char_length(body) between 2 and 360)`
  - `created_at timestamptz not null default now()`
- **`public.voyage_dispatches`** (RLS enabled: public `SELECT`; server service-role for writes) — matching the exact columns queried by `src/app/api/logbook/route.ts` so the Captain's Logbook also persists cleanly in Supabase.

### 4.4 API Surface
- **Auth & Skipper Tools:**
  - `GET /api/crew/me` — returns `{ crew: { id, handle, displayName, isSkipper, avatarColor, privateNote } | null }`.
  - `POST /api/crew/signup` — validates `{ handle, displayName, password, inviteCode }`, hashes password (`scrypt`), inserts `crew_accounts`, sets `httpOnly` session cookie.
  - `POST /api/crew/login` — verifies `{ handle, password }`, sets `httpOnly` session cookie.
  - `POST /api/crew/logout` — clears cookie.
  - `GET /api/crew/members` (skipper-only) & `POST /api/crew/reset-password` (skipper-only) — lets Kevin/Jeff rotate a handle's `password_hash` in place without deleting the account.
- **Leg Registration:**
  - `GET /api/legs/registrations?leg=<1..11>` — returns leg registrations (all legs if `leg` omitted) joined with crew `handle`, `displayName`, `isSkipper`, `avatarColor` (plus skipper-only `privateNote` when caller `is_skipper`).
  - `PUT /api/legs/registrations` — authenticated upsert for current user's registration on a leg (`legNumber`, `status`, `participationRole`, `partySize`, `note`, optional `privateNote`).
  - `DELETE /api/legs/registrations?leg=<n>` — authenticated withdraw from a leg.
  - `PATCH /api/legs/registrations` — skipper-only berth confirmation toggle (`crewId`, `legNumber`, `status: 'confirmed' | 'in'`).
- **Passage Plans & Collaborative Anchorages:**
  - `GET /api/passages/state?leg=<1..11>` — returns `{ plans, customAnchorages, votesByAnchorage, notesByAnchorage }` for the active leg in one round-trip.
  - `POST /api/passages/plans` / `PATCH /api/passages/plans/[id]` / `DELETE /api/passages/plans/[id]` — authenticated CRUD (owner or skipper for update/delete; skipper can toggle `isOfficial`).
  - `POST /api/passages/custom-anchorages` / `DELETE /api/passages/custom-anchorages/[id]` — authenticated add/delete custom pin (owner or skipper for delete).
  - `POST /api/passages/votes` — authenticated toggle heart (`anchorageId`, `legNumber`).
  - `POST /api/passages/notes` / `DELETE /api/passages/notes/[id]` — authenticated add/delete anchorage tip/comment (owner or skipper for delete).

### 4.5 Passages Page Flow (`/passages`)
1. **Top Passage Picker** (4 sector tabs + 11 leg cards, enhanced with live crew-count badges like `3 eyeing` and URL sync `?leg=<id>&plan=<planId>`).
2. **Inline Leg Crew Strip ("Who's Eyeing Leg N")** — right above the workbench: shows registered crew avatars/chips + casual **"Count Me In" / "Maybe"** buttons + quick inline drawer to set role/party/note/optional private skipper note (and skipper confirm button).
3. **Seasonal Wind & Polar Workbench** (`SeasonalWorkbench`, preserved) — month slider, wind shift, breeze delta, wind rose SVG.
4. **Interactive Anchorage-to-Anchorage Route Builder** (NEW centerpiece section directly below the Seasonal Workbench, keeping the classic 4-stage `passage.stretches` overview available right underneath):
   - **Point A / Point B selectors** + quick route presets (`Featured Classic`, `Full Gunkhole`, `Express Push`) + **Saved Drafts bar** (`Load / Save Draft / Duplicate / Share Link`).
   - **Left 7 cols (desktop) — Interactive MapLibre Leg Chart:**
     - Displays the leg track, all ~22–26 stops (Featured gold pins, Light teal dots, Offshore Waypoint diamonds, Custom coral pins, numbered active route pins), and the live dashed route connecting selected stops in order.
     - Map filter pills (`All`, `Featured`, `My Route`, `Crew ♥`) + **"Drop Custom Pin"** click-to-place mode + **"3D Cove View"** toggle when inspecting a Featured stop.
     - WebGL2-unavailable graceful SVG schematic fallback.
   - **Right 5 cols (desktop) — Interactive Stop & Hop Ledger:**
     - Shows Point A → intermediate stops → Point B with live hop connector rows (`48 NM · 154°T · 7.1h · Day-Hop` or `142 NM · 138°T · 21.4h · Overnight Watch`).
     - Per-stop toggle checkbox, nights-at-anchor stepper (`0–7n`), `♥` vote button with count, and click-to-inspect drawer (Featured photo + shelter/holding/things-to-do, or Light/Custom coords + depth/shelter + crew notes thread).
   - **Bottom Telemetry & Export Bar:**
     - Live totals: `Total NM`, `Est. Sail Time`, `Nights at Anchor`, `Overnight Watches`, `Sea vs. Anchor %`, `Est. Arrival Date`.
     - Actions: **Export Route GPX**, **Copy / Print Float Plan**, **Save Draft Plan**.
5. **Honest Risks & Joys**, **Landfall Explorer**, and **Whole-Voyage Anchorage Rhythm Planner** (preserved below).

---

## 5. Constraints & Technical Guardrails

- **Framework & Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v3, MapLibre GL v6 (`public/maplibre-gl-worker.js`), Zod, `@supabase/supabase-js` v2, Vitest.
- **Zero Unnecessary Dependencies:** Password hashing (`crypto.scryptSync` / `timingSafeEqual`) and session signing (`crypto.createHmac`) use Node's standard `crypto` module.
- **Security & Privacy:** Never expose `password_hash`, `leg_registration_private_notes`, or `rsvp_contacts` in any public API response or client bundle. Rate-limit signup/login via `checkRateLimit`. Validate all payloads with Zod.
- **Offline / Test Resilience:** Every new API route uses `getSupabaseServerClient()` and falls back gracefully to a `globalThis` in-memory store when Supabase env vars are absent so `npm test` and offline local dev always work.
- **Existing Tests:** All existing Vitest unit & blackbox tests remain green; add comprehensive unit tests for the new hop math, GPX route builder, auth/session crypto helpers, anchorage catalog integrity, and API routes.

---

## 6. What's Left to the Builder

- Exact component decomposition, CSS/responsive polish, and map marker styling consistent with `DESIGN.md`.
- Curating the exact 12–15 additional real Light-profile anchorages & waypoints per leg (`src/data/leg-light-anchorages.ts`) with geographically accurate coordinates, monotonic `milepostNM`, and verified deduplication against the 110 Featured stops.
- Provisioning the `sur-la-mer` Supabase project (via Supabase Management API), running migrations, and setting Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CREW_SESSION_SECRET`, `CREW_INVITE_CODE=bluedot27`, `SKIPPER_HANDLES=kevin,jeff`).
- Writing unit & integration tests covering hop calculations, GPX generation, auth/session handling, and API fallback behavior.
