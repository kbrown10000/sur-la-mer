# Passages Interactive Anchorage Planner, Live Supabase DB & Light Crew Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an interactive Point A → Point B anchorage-to-anchorage route planner across all 11 legs (~250+ Featured, Light, and Custom stops) inside `/passages`, backed by a live Supabase Postgres database, light handle+password crew auth (`bluedot27`), collaborative drafts/votes/notes, GPX & float-plan exports, and casual leg registration on `/passages` and `/join`.

**Architecture:** We extend the existing Next.js 15 App Router + MapLibre GL + Supabase codebase with: (1) a zero-dependency `crypto.scrypt` + HMAC-signed `httpOnly` cookie crew auth layer and 7 new Postgres tables with strict RLS; (2) an expanded ~250-stop leg anchorage catalog auto-prepending `0 NM` departure ports on Legs 2–11 and feeding live per-hop polar/bearing/watch calculations synced to `SeasonalWorkbench`; (3) an interactive MapLibre leg route builder + stop inspector + casual leg registration embedded cleanly inside `/passages` and `/join`; and (4) full offline in-memory fallback so all Vitest suites pass without credentials.

**Tech Stack:** Next.js 15.1.7, React 19, TypeScript 5.7, Tailwind CSS 3.4, MapLibre GL 6.23, Zod 3.24, `@supabase/supabase-js` 2.48, Node `crypto`, Vitest 3.0.

**Spec:** `docs/superpowers/specs/2026-12-23-passages-anchorage-planner-design.md`

## Global Constraints

- Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v3, MapLibre GL v6 (`public/maplibre-gl-worker.js`), Zod, `@supabase/supabase-js` v2, Vitest.
- No extra auth/crypto npm dependencies — use Node `crypto.scryptSync`, `crypto.timingSafeEqual`, and `crypto.createHmac`.
- Sunlit hydrographic pilot-book palette (`#F2F4E7`, `#FAFBF4`, `#09384E`, `#1B576E`, `#D84F29`, `#C39F58`, `#8C6B2C`, `#1B7A5E`) and existing typography (`Bebas Neue`, `Newsreader`, `Public Sans`, `JetBrains Mono`).
- Never expose `password_hash`, `leg_registration_private_notes`, or `rsvp_contacts` to public API responses or client code.
- Boat invite code configured via `CREW_INVITE_CODE` (`bluedot27` in prod; dev fallback `bluedot27` only when `NODE_ENV !== 'production'`); skipper handles via `SKIPPER_HANDLES` (default `kevin,jeff`).
- Every new API route falls back gracefully to a `globalThis` in-memory store when Supabase env vars are absent so `npm test` and offline local dev always succeed.
- Preserve all 110 Featured anchorages in `src/data/leg-1-anchorages.ts`..`leg-11-anchorages.ts`, `/ports/[slug]` `LegAnchoragesShowcase`, the 3D home globe, and all existing Vitest unit & blackbox tests (including `RsvpForm.tsx` ARIA/honeypot assertions and `Navbar.tsx` landmark assertions).
- Every GPX export and float plan must include `MANDATORY_GPX_DISCLAIMER` from `src/lib/nautical-gpx.ts`.

## Review Focus

- **Legs 2–11 missing `0 NM` departure port:** Calling `getLegAnchorageCatalog(8)` (Bermuda → Horta) must prepend St. George's, Bermuda at `0 NM` so full-leg totals reach ~1,850 NM and emit a `Multi-Day Watch` hop rather than only ~180 NM inside the Azores. *(Pinned in Task 3)*
- **Inverted or invalid Point A / Point B selection:** If a user picks a Point B earlier than Point A (or loads a stale plan referencing a deleted custom stop), `computeCustomRoute` must safely normalize/filter invalid IDs without throwing or producing negative NM / `NaN` hours. *(Pinned in Task 3)*
- **Dead-into-wind or zero-distance hop:** Consecutive stops with identical coordinates or bearing directly into the wind (`TWA < 38°`) must produce finite, non-`NaN` sail hours using realistic motor-sail VMG (≥ 4.6 kts) and never divide by zero. *(Pinned in Task 3)*
- **Password hash & private note leakage + unauthorized mutations:** `GET /api/crew/me`, `GET /api/legs/registrations`, and `GET /api/passages/state` must never leak `password_hash` or another user's private skipper note to non-skippers; non-owners attempting `DELETE`/`PATCH` on another crew member's plan, custom pin, or note must receive `403`, and non-skippers attempting `POST /api/crew/reset-password` or `PATCH /api/legs/registrations` must receive `403`. *(Pinned in Tasks 2 & 4)*
- **Skipper in-place password reset preserves user data:** Resetting a handle's password via `POST /api/crew/reset-password` must allow login with the new password, reject the old password, and preserve the user's `crew_id`, leg registrations, saved plans, and custom anchorages. *(Pinned in Task 2)*

---

## File Structure Map

**Database & Core Libraries**
- `supabase/migrations/20261223000000_passages_planner_and_crew_auth.sql` — New tables (`crew_accounts`, `leg_registrations`, `leg_registration_private_notes`, `passage_plans`, `custom_anchorages`, `anchorage_votes`, `anchorage_notes`, `voyage_dispatches`) + RLS policies.
- `src/types/crew.ts` — Crew account, session, and leg registration types.
- `src/types/planner.ts` — Unified `PlannerAnchorage`, `RouteHopResult`, `CustomRouteSummary`, `SavedPassagePlan`, `AnchorageNote`, `PassageCollabState`.
- `src/lib/crew-auth.ts` — Handle validation, `scrypt` password hashing, HMAC session cookie signing/parsing, invite-code & skipper checks, request session extraction.
- `src/lib/planner-store.ts` — Offline in-memory `globalThis` fallback store for crew accounts, leg registrations, private notes, plans, custom anchorages, votes, and notes.
- `src/data/leg-light-anchorages.ts` — 12–15+ geographically verified Light-profile cruiser anchorages, bailouts, and offshore turning waypoints per leg (Legs 1–11).
- `src/lib/route-builder.ts` — Unified leg catalog builder (`0 NM` departure prepend), preset selectors, per-hop wind/polar/bearing/watch math, and float-plan formatter.
- `src/lib/nautical-gpx.ts` — Extend with `generateCustomPassageGpx` & `getCustomPassageGpxFilename`.

**API Routes**
- `src/app/api/crew/signup/route.ts`, `login/route.ts`, `logout/route.ts`, `me/route.ts`, `members/route.ts`, `reset-password/route.ts`
- `src/app/api/legs/registrations/route.ts`
- `src/app/api/passages/state/route.ts`
- `src/app/api/passages/plans/route.ts`, `plans/[id]/route.ts`
- `src/app/api/passages/custom-anchorages/route.ts`, `custom-anchorages/[id]/route.ts`
- `src/app/api/passages/votes/route.ts`
- `src/app/api/passages/notes/route.ts`, `notes/[id]/route.ts`
- Modify: `src/app/api/roster/route.ts` (merge live `leg_registrations`), `src/app/api/logbook/route.ts` (require Skipper session on `POST` when Supabase is configured).

**UI Components & Pages**
- `src/components/crew/CrewProvider.tsx`, `CrewAuthModal.tsx`
- Modify: `src/app/layout.tsx`, `src/components/navigation/Navbar.tsx`, `src/components/logbook/CaptainsLogbookFeed.tsx`
- `src/components/passages/LegCrewStrip.tsx`, `LegRouteMap.tsx`, `AnchorageInspectorDrawer.tsx`, `AnchorageRouteBuilder.tsx`
- Modify: `src/app/passages/page.tsx`, `src/components/passages/PassagesWorkbenchClient.tsx`
- `src/components/join/CasualLegSignupBoard.tsx`
- Modify: `src/app/join/page.tsx`

---

### Task 1: Baseline Install, Supabase Migration & Crew Auth / Offline Store Core

**Files:**
- Create: `supabase/migrations/20261223000000_passages_planner_and_crew_auth.sql`
- Create: `src/types/crew.ts`
- Create: `src/types/planner.ts`
- Create: `src/lib/crew-auth.ts`
- Create: `src/lib/planner-store.ts`
- Test: `tests/unit/crew-auth.test.ts`

**Interfaces:**
- Produces in `src/types/crew.ts`:
  - `CrewProfile`: `{ id: string; handle: string; displayName: string; isSkipper: boolean; avatarColor: string; privateNote?: string; createdAt: string }`
  - `LegRegistrationStatus`: `'in' | 'maybe' | 'confirmed'`
  - `LegParticipationRole`: `'sail_crew' | 'meet_at_anchor' | 'both'`
  - `LegRegistrationRecord`: `{ id: string; crewId: string; handle: string; displayName: string; isSkipper: boolean; avatarColor: string; legNumber: number; status: LegRegistrationStatus; participationRole: LegParticipationRole; partySize: number; note: string; updatedAt: string; privateNote?: string }`
- Produces in `src/types/planner.ts`:
  - `PlannerAnchorageTier`: `'featured' | 'light' | 'custom'`
  - `PlannerAnchorageKind`: `'anchorage' | 'harbor' | 'waypoint'`
  - `PlannerAnchorage`: `{ id: string; legNumber: number; tier: PlannerAnchorageTier; kind: PlannerAnchorageKind; isDeparturePort?: boolean; isBonusSideTrip?: boolean; name: string; shortName: string; subtitle?: string; lat: number; lon: number; formattedCoords: string; milepostNM: number; zoneLabel: string; country: string; depthFt?: number; holding?: string; shelterQuality?: string; vhfChannel?: string; recommendedStay?: string; vibeBadge?: string; imageUrl?: string; imageAlt?: string; imageCredit?: string; experienceStory?: string; thingsToDo?: string[]; localFoodDrink?: string; dinghyAndLanding?: string; skipperTip?: string; portSlug?: string; createdByHandle?: string; createdByDisplayName?: string; createdByCrewId?: string }`
  - `WatchCategory`: `'Day-Hop' | 'Overnight' | 'Multi-Day Watch'`
  - `RouteHopResult`, `CustomRouteSummary`, `SavedPassagePlan`, `AnchorageNoteRecord`, `PassageCollabState`
- Produces in `src/lib/crew-auth.ts`:
  - `CREW_COOKIE_NAME = 'slm_crew_session'`
  - `normalizeHandle(raw: string): string`
  - `hashPassword(password: string): string`
  - `verifyPassword(password: string, storedHash: string): boolean`
  - `signSessionToken(payload: { crewId: string; handle: string; exp: number }): string`
  - `verifySessionToken(token: string): { crewId: string; handle: string; exp: number } | null`
  - `verifyInviteCode(input: string): boolean`
  - `isSkipperHandle(handle: string): boolean`
  - `buildSessionCookie(token: string): { name: string; value: string; httpOnly: true; sameSite: 'lax'; secure: boolean; path: '/'; maxAge: number }`
  - `getCrewFromRequest(req: NextRequest): Promise<CrewProfile | null>`
- Produces in `src/lib/planner-store.ts`:
  - `resetFallbackPlannerStore()`, plus CRUD helpers for fallback `crew_accounts`, `leg_registrations`, `leg_registration_private_notes`, `passage_plans`, `custom_anchorages`, `anchorage_votes`, `anchorage_notes`.

- [ ] **Step 1: Install workspace dependencies and verify baseline tests pass**

Run: `npm ci && npm test`
Expected: All existing unit and blackbox tests pass (exit code 0).

- [ ] **Step 2: Create Supabase SQL migration `supabase/migrations/20261223000000_passages_planner_and_crew_auth.sql`**

Include `create table if not exists` + `enable row level security` + RLS policies matching Spec Section 4.3 for:
`crew_accounts` (zero public policies), `leg_registrations` (public select), `leg_registration_private_notes` (zero public policies), `passage_plans` (public select), `custom_anchorages` (public select), `anchorage_votes` (public select), `anchorage_notes` (public select), and `voyage_dispatches` (public select, matching all columns in `src/app/api/logbook/route.ts`).

- [ ] **Step 3: Create `src/types/crew.ts` and `src/types/planner.ts`**

Define all shared TypeScript interfaces listed in `Interfaces` above cleanly with Zod-friendly field shapes.

- [ ] **Step 4: Write failing unit tests in `tests/unit/crew-auth.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import {
  normalizeHandle,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  verifyInviteCode,
  isSkipperHandle,
} from '@/lib/crew-auth';

describe('Crew Auth Crypto & Session Helpers', () => {
  it('normalizes handles to lowercase trimmed slugs', () => {
    expect(normalizeHandle('  @Captain-Kev  ')).toBe('captain-kev');
  });

  it('hashes passwords with unique per-password salts and verifies via timingSafeEqual', () => {
    const h1 = hashPassword('sea-breeze-99');
    const h2 = hashPassword('sea-breeze-99');
    expect(h1).not.toBe(h2);
    expect(verifyPassword('sea-breeze-99', h1)).toBe(true);
    expect(verifyPassword('wrong-pass', h1)).toBe(false);
  });

  it('signs and verifies HMAC session tokens and rejects tampered or expired tokens', () => {
    const token = signSessionToken({
      crewId: 'crew-1',
      handle: 'kevin',
      exp: Date.now() + 60_000,
    });
    expect(verifySessionToken(token)?.handle).toBe('kevin');
    expect(verifySessionToken(token + 'x')).toBeNull();
    const expired = signSessionToken({
      crewId: 'crew-1',
      handle: 'kevin',
      exp: Date.now() - 1_000,
    });
    expect(verifySessionToken(expired)).toBeNull();
  });

  it('validates boat invite code case-insensitively and recognizes skipper handles', () => {
    expect(verifyInviteCode('  BlueDot27 ')).toBe(true);
    expect(verifyInviteCode('wrongcode')).toBe(false);
    expect(isSkipperHandle('kevin')).toBe(true);
    expect(isSkipperHandle('jeff')).toBe(true);
    expect(isSkipperHandle('sarah')).toBe(false);
  });
});
```

- [ ] **Step 5: Run test to verify it fails**

Run: `npx vitest run tests/unit/crew-auth.test.ts`
Expected: FAIL (module `@/lib/crew-auth` not found).

- [ ] **Step 6: Implement `src/lib/planner-store.ts` and `src/lib/crew-auth.ts`**

Use Node `crypto.randomBytes(16)` + `crypto.scryptSync(password, salt, 64)` stored as `scrypt$<saltHex>$<derivedHex>` and verified with `crypto.timingSafeEqual`. Sign tokens using `crypto.createHmac('sha256', secret)` where `secret` reads `process.env.CREW_SESSION_SECRET` (with a deterministic dev-only fallback when `NODE_ENV !== 'production'`). Implement `getCrewFromRequest(req)` reading `CREW_COOKIE_NAME` cookie and loading the crew profile from Supabase or `planner-store.ts`.

- [ ] **Step 7: Run test to verify it passes**

Run: `npx vitest run tests/unit/crew-auth.test.ts`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add supabase/migrations/20261223000000_passages_planner_and_crew_auth.sql src/types/crew.ts src/types/planner.ts src/lib/crew-auth.ts src/lib/planner-store.ts tests/unit/crew-auth.test.ts
git commit -m "feat(db): add passages planner schema, types, and light crew auth core"
```

---

### Task 2: Crew Auth, Skipper Tools, Leg Registration APIs & Roster/Logbook Integration

**Files:**
- Create: `src/app/api/crew/signup/route.ts`
- Create: `src/app/api/crew/login/route.ts`
- Create: `src/app/api/crew/logout/route.ts`
- Create: `src/app/api/crew/me/route.ts`
- Create: `src/app/api/crew/members/route.ts`
- Create: `src/app/api/crew/reset-password/route.ts`
- Create: `src/app/api/legs/registrations/route.ts`
- Modify: `src/app/api/roster/route.ts`
- Modify: `src/app/api/logbook/route.ts`
- Test: `tests/unit/crew-and-legs-api.test.ts`

**Interfaces:**
- Consumes: `src/lib/crew-auth.ts`, `src/lib/planner-store.ts`, `src/lib/supabase/server.ts`, `src/data/sailor-passages.ts`.
- Produces:
  - `POST /api/crew/signup` (`{ handle, displayName, password, inviteCode }`) → `201 { success: true, crew }` + `Set-Cookie: slm_crew_session`
  - `POST /api/crew/login` (`{ handle, password }`) → `200 { success: true, crew }` + `Set-Cookie`
  - `POST /api/crew/logout` → `200 { success: true }` + cleared cookie
  - `GET /api/crew/me` → `200 { success: true, crew: CrewProfile | null }`
  - `GET /api/crew/members` (skipper-only, `403` for non-skipper) → `200 { success: true, members: CrewProfile[] }`
  - `POST /api/crew/reset-password` (skipper-only, `{ handle, newPassword }`) → `200 { success: true }` (updates `password_hash` in place without deleting `crew_id`)
  - `GET /api/legs/registrations?leg=<1..11>` → `200 { success: true, registrations: LegRegistrationRecord[], fallback: boolean }` (never includes `privateNote` unless caller `isSkipper`, or caller is the row's own `crewId`)
  - `PUT /api/legs/registrations` (auth required) → upserts `{ legNumber, status, participationRole, partySize, note, privateNote? }`
  - `PATCH /api/legs/registrations` (skipper-only, `{ crewId, legNumber, status: 'confirmed' | 'in' }`)
  - `DELETE /api/legs/registrations?leg=<1..11>` (auth required) → removes current crew member's registration for that leg.

- [ ] **Step 1: Write failing integration tests in `tests/unit/crew-and-legs-api.test.ts`**

Cover:
1. Signup rejects wrong invite code (`403`), accepts `bluedot27` (`201`), sets `slm_crew_session` cookie, never returns `password_hash`, assigns `isSkipper: true` for `kevin` and `false` for `sarah`.
2. `PUT /api/legs/registrations` creates/updates Sarah's registration for Leg 1 with `privateNote: 'Call 555-0100'`, and `GET /api/legs/registrations?leg=1` unauthenticated returns Sarah's public fields WITHOUT `privateNote` and WITHOUT `password_hash`, while Kevin (skipper) DOES see `privateNote`.
3. `GET /api/roster` includes Sarah's Leg 1 registration mapped to `cabo-san-lucas` alongside seeded entries.
4. Non-skipper Sarah calling `PATCH /api/legs/registrations` or `POST /api/crew/reset-password` gets `403`.
5. Skipper Kevin calling `POST /api/crew/reset-password` for `sarah` rotates her password in place: old password fails login (`401`), new password succeeds (`200`), and Sarah's Leg 1 registration is still intact (`crewId` unchanged).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/crew-and-legs-api.test.ts`
Expected: FAIL (route modules not found).

- [ ] **Step 3: Implement the 6 `/api/crew/*` routes and `/api/legs/registrations/route.ts`**

Validate every input with Zod, rate-limit signup/login via `checkRateLimit`, use Supabase service-role client when configured, and fall back cleanly to `src/lib/planner-store.ts`. Ensure `privateNote` is stored in `leg_registration_private_notes` and stripped from public reads.

- [ ] **Step 4: Update `src/app/api/roster/route.ts` and `src/app/api/logbook/route.ts`**

- In `src/app/api/roster/route.ts`: merge grouped `leg_registrations` (mapping `legNumber` → `SAILOR_PASSAGES[legNumber - 1].joinPortSlug`, mapping `sail_crew` → `sail_leg`, `meet_at_anchor` → `port_visit`, `both` → `both`) into the returned `entries` list without duplicating existing `roster_entries`.
- In `src/app/api/logbook/route.ts`: inside `POST`, if `getSupabaseServerClient()` is non-null (live DB enabled), check `getCrewFromRequest(req)` and require `crew?.isSkipper === true` (returning `401`/`403` otherwise); keep offline fallback open so `tests/unit/logbook.test.ts` stays green.

- [ ] **Step 5: Run new and existing API tests**

Run: `npx vitest run tests/unit/crew-and-legs-api.test.ts tests/blackbox/rsvp-api.test.ts tests/unit/logbook.test.ts`
Expected: PASS across all 3 test files.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/crew src/app/api/legs src/app/api/roster/route.ts src/app/api/logbook/route.ts tests/unit/crew-and-legs-api.test.ts
git commit -m "feat(api): add light crew auth, skipper reset, leg registrations, and roster sync"
```

---

### Task 3: Expanded Anchorage Catalog (~250+ Stops), Per-Hop Route Math & Custom GPX Export

**Files:**
- Create: `src/data/leg-light-anchorages.ts`
- Create: `src/lib/route-builder.ts`
- Modify: `src/lib/nautical-gpx.ts`
- Test: `tests/unit/route-builder.test.ts`

**Interfaces:**
- Consumes: `COASTAL_LEG_GUIDE_MAP` (`src/data/coastal-legs.ts`), `CANONICAL_PORTS` (`src/data/ports.ts`), `SAILOR_PASSAGES` (`src/data/sailor-passages.ts`), `parseFormattedCoords` (`src/lib/globe-geojson.ts`), `calculateDistanceNM` / `calculateBearing` (`src/lib/voyage-math.ts`), `computeTrueWindAngle` / `degreesToCompass` (`src/lib/passage-planner.ts`), `interpolatePolarSpeed` / `getPointOfSailName` / `getOptimalSailConfiguration` (`src/lib/polar-math.ts`), `formatDDM` / `escapeXml` / `MANDATORY_GPX_DISCLAIMER` (`src/lib/nautical-gpx.ts`).
- Produces:
  - `LEG_LIGHT_ANCHORAGES: Record<CoastalLegGuide['id'], Omit<PlannerAnchorage, 'legNumber' | 'tier' | 'formattedCoords'>[]>` (12–15+ real, geographically ordered light anchorages/harbors/waypoints per leg across all 11 legs = 132–165+ extra stops, total ~245–275 stops including the 110 Featured stops).
  - `getLegAnchorageCatalog(legNumber: number, customAnchorages?: PlannerAnchorage[]): PlannerAnchorage[]` (auto-prepends canonical departure port at `0 NM` for Legs 2–11; merges Featured + Light + Custom; sorts by `milepostNM`; deduplicates IDs).
  - `buildPresetSelection(catalog: PlannerAnchorage[], preset: 'classic' | 'gunkhole' | 'express', startId?: string, endId?: string): { startStopId: string; endStopId: string; selectedStopIds: string[]; nightsByStop: Record<string, number> }`
  - `computeCustomRoute(passage: SailorPassage, catalog: PlannerAnchorage[], selectedStopIds: string[], nightsByStop: Record<string, number>, conditions: EvaluatedPassageConditions, startDate?: Date): CustomRouteSummary`
  - `buildFloatPlanText(passage: SailorPassage, summary: CustomRouteSummary): string`
  - In `src/lib/nautical-gpx.ts`: `generateCustomPassageGpx(params: { passageTitle: string; legNumber: number; planTitle: string; summary: CustomRouteSummary; generatedAt?: Date }): string` and `getCustomPassageGpxFilename(legNumber: number, planTitle?: string): string`.

- [ ] **Step 1: Write failing unit tests in `tests/unit/route-builder.test.ts`**

Assert:
1. Every leg `1..11` in `getLegAnchorageCatalog(leg)` has ≥ 22 stops (10 Featured + ≥ 12 Light), starts at `0 NM` (`catalog[0].milepostNM === 0`), has valid lat/lon bounds, and has unique IDs.
2. **Review Focus (Leg 8 departure port):** `getLegAnchorageCatalog(8)[0]` is St. George's, Bermuda at `0 NM`; `buildPresetSelection(cat, 'classic')` + `computeCustomRoute` produces total NM ≥ 1,650 and includes at least one `'Multi-Day Watch'` hop.
3. **Review Focus (inverted/stale stops):** Passing an unknown stop ID or reversed start/end order safely filters unknown IDs and orders along the route without throwing or producing `NaN` / negative NM.
4. **Review Focus (dead-into-wind & zero-distance hop):** Two identical coordinates yield `0 NM` / `0h` (never `NaN`); a hop directly head-to-wind (`TWA < 38°`) yields realistic finite speed ≥ 4.6 kts and finite sail hours.
5. `generateCustomPassageGpx` emits valid GPX 1.1 XML containing `MANDATORY_GPX_DISCLAIMER`, XML-escaped stop names, `<wpt>` tags for every selected stop, and `<rtept>` tags matching route order; `buildFloatPlanText` includes DDM coordinates, hop bearings, and `MANDATORY_GPX_DISCLAIMER`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/route-builder.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Create `src/data/leg-light-anchorages.ts`**

Author 12–15 geographically accurate, real-world cruiser anchorages, bailout harbors, and (for Legs 8 & 9) offshore turning waypoints for every leg `leg-1` through `leg-11` (e.g., Smugglers Cove, Prisoners Harbor, San Quintín, Isla San Benito, Bahía San Juanico, Bahía Santa María, Los Frailes on Leg 1; Chacala, Ipala, Barra de Potosí on Leg 2; Puerto Ángel, Barillas, Bahía Santa Elena, Islas Murciélago on Leg 3; Islas Secas, Bahía Honda, Contadora, Linton Bay, Coco Bandero on Leg 4; etc., up through Aeolian/Ventotene/Ischia/Sorrento on Leg 11). Ensure zero ID collisions with `leg-1-anchorages.ts`..`leg-11-anchorages.ts`.

- [ ] **Step 4: Implement `src/lib/route-builder.ts` and extend `src/lib/nautical-gpx.ts`**

- Auto-prepend canonical departure port from `CANONICAL_PORTS[legNumber - 1]` for Legs 2–11 (with `milepostNM: 0`, `isDeparturePort: true`, `tier: 'featured'`, using canonical ID `depart-<slug>` or shared physical port ID where appropriate—actually use `port-<slug>` so boundary ports share votes/notes cleanly!).
- Compute per-hop `distanceNM`, `bearingDeg`, `twa`, `tack`, `pointOfSail`, `sailPlan`, `sogKts` (polar speed + `passage.currentAssistKts`, 0.86 offshore realism factor, floor 4.6 kts), `sailHours`, `watchCategory` (`≤10h` Day-Hop, `10–28h` Overnight, `>28h` Multi-Day Watch), and cumulative arrival/departure dates.
- Add `generateCustomPassageGpx` and `getCustomPassageGpxFilename` in `src/lib/nautical-gpx.ts`.

- [ ] **Step 5: Run tests to verify pass**

Run: `npx vitest run tests/unit/route-builder.test.ts tests/unit/nautical-gpx.test.ts tests/unit/passage-planner.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/data/leg-light-anchorages.ts src/lib/route-builder.ts src/lib/nautical-gpx.ts tests/unit/route-builder.test.ts
git commit -m "feat(passages): expand 11-leg anchorage catalog to 250+ stops with per-hop route math and GPX export"
```

---

### Task 4: Passage Plans, Custom Anchorages, Votes & Notes API Routes

**Files:**
- Create: `src/app/api/passages/state/route.ts`
- Create: `src/app/api/passages/plans/route.ts`
- Create: `src/app/api/passages/plans/[id]/route.ts`
- Create: `src/app/api/passages/custom-anchorages/route.ts`
- Create: `src/app/api/passages/custom-anchorages/[id]/route.ts`
- Create: `src/app/api/passages/votes/route.ts`
- Create: `src/app/api/passages/notes/route.ts`
- Create: `src/app/api/passages/notes/[id]/route.ts`
- Test: `tests/unit/passages-collab-api.test.ts`

**Interfaces:**
- Consumes: `getCrewFromRequest` (`src/lib/crew-auth.ts`), `getSupabaseServerClient` (`src/lib/supabase/server.ts`), `src/lib/planner-store.ts`.
- Produces:
  - `GET /api/passages/state?leg=<1..11>` → `200 { success: true, state: PassageCollabState, fallback: boolean }`
  - `POST /api/passages/plans` (auth required) → `201 { success: true, plan: SavedPassagePlan }`
  - `PATCH /api/passages/plans/[id]` & `DELETE /api/passages/plans/[id]` (owner or skipper; `403` otherwise; only skipper can set `isOfficial: true`)
  - `POST /api/passages/custom-anchorages` (auth required; validates lat/lon/name) → `201 { success: true, anchorage: PlannerAnchorage }`
  - `DELETE /api/passages/custom-anchorages/[id]` (owner or skipper; `403` otherwise)
  - `POST /api/passages/votes` (auth required; toggles heart on `anchorageId`) → `200 { success: true, voted: boolean, count: number }`
  - `POST /api/passages/notes` (auth required) → `201 { success: true, note: AnchorageNoteRecord }`
  - `DELETE /api/passages/notes/[id]` (owner or skipper; `403` otherwise)

- [ ] **Step 1: Write failing integration tests in `tests/unit/passages-collab-api.test.ts`**

Assert:
1. Unauthenticated writes (`POST` plans, custom-anchorages, votes, notes) return `401`.
2. Authenticated crew member creates a draft plan, drops a custom anchorage, toggles a vote on & off, posts a note, and reads all of them back from `GET /api/passages/state?leg=1`.
3. **Review Focus (ownership/authorization):** A second non-skipper user receives `403` attempting to `PATCH`/`DELETE` the first user's plan, custom anchorage, or note, or setting `isOfficial: true`.
4. Skipper (`kevin`) can toggle `isOfficial: true` and moderate/delete a pin or note.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/passages-collab-api.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement all 8 `/api/passages/*` route handlers**

Use Zod schemas for all request bodies, verify ownership (`row.crew_id === crew.id || crew.isSkipper`), enforce Supabase queries with clean `planner-store.ts` fallback.

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/unit/passages-collab-api.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/passages tests/unit/passages-collab-api.test.ts
git commit -m "feat(api): add passage draft plans, custom pins, votes, and anchorage notes endpoints"
```

---

### Task 5: Global Crew Context, Light Auth Modal (with Skipper Tools) & Navbar Chip

**Files:**
- Create: `src/components/crew/CrewProvider.tsx`
- Create: `src/components/crew/CrewAuthModal.tsx`
- Modify: `src/app/layout.tsx`
- Modify: `src/components/navigation/Navbar.tsx`
- Modify: `src/components/logbook/CaptainsLogbookFeed.tsx`

**Interfaces:**
- Produces in `src/components/crew/CrewProvider.tsx`:
  - `CrewProvider` (wraps app in `layout.tsx`)
  - `useCrew(): { crew: CrewProfile | null; isLoading: boolean; refreshCrew: () => Promise<void>; openAuthModal: (opts?: { mode?: 'login' | 'signup' | 'account'; reason?: string; onAuthenticated?: (crew: CrewProfile) => void }) => void; logout: () => Promise<void> }`

- [ ] **Step 1: Implement `src/components/crew/CrewProvider.tsx` and `src/components/crew/CrewAuthModal.tsx`**

- `CrewAuthModal` renders a warm sunlit vellum dialog (`bg-[#FAFBF4] border-[#C8B484]`) with:
  - **Join Crew** tab: Display Name, Handle (`@sarah`), Password (min 6 chars), Boat Invite Code (texted by skipper, e.g. `bluedot27`).
  - **Sign In** tab: Handle + Password.
  - **My Crew Card** tab (when signed in): shows handle, avatar chip, Skipper badge if applicable, quick links to `/passages` & `/join`, Sign Out button.
  - **Skipper Tools** tab (visible only when `crew?.isSkipper === true`): loads `GET /api/crew/members` and lets Kevin/Jeff select any handle and set a temporary replacement password via `POST /api/crew/reset-password` (explicitly noting all saved routes/votes/legs stay intact).
- Support Escape key & backdrop click to close, accessible `role="dialog"` and `aria-modal="true"`.

- [ ] **Step 2: Wire `CrewProvider` into `src/app/layout.tsx`, add crew chip to `src/components/navigation/Navbar.tsx`, and add gentle Skipper sign-in check to `src/components/logbook/CaptainsLogbookFeed.tsx`**

- In `Navbar.tsx`: preserve every existing `aria-label`, `aria-expanded`, and link structure checked by `tests/blackbox/navigation-integrity.test.ts`; add a compact pill button (`Crew Sign-In` or `@handle`) next to the right-side CTA on desktop and inside the mobile drawer.
- In `CaptainsLogbookFeed.tsx`: if `POST /api/logbook` returns `401`/`403`, prompt `openAuthModal({ mode: 'login', reason: 'Sign in with a Skipper handle (kevin or jeff) to publish to the live Captain’s Logbook.' })`.

- [ ] **Step 3: Verify existing blackbox & unit tests still pass**

Run: `npx vitest run tests/blackbox/navigation-integrity.test.ts tests/blackbox/visual-editorial-polish.test.ts tests/unit/logbook.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/components/crew src/app/layout.tsx src/components/navigation/Navbar.tsx src/components/logbook/CaptainsLogbookFeed.tsx
git commit -m "feat(crew): add global light crew auth provider, modal with skipper tools, and navbar chip"
```

---

### Task 6: Interactive MapLibre Leg Route Chart, Anchorage Builder & Inline Crew Strip on `/passages`

**Files:**
- Create: `src/components/passages/LegCrewStrip.tsx`
- Create: `src/components/passages/LegRouteMap.tsx`
- Create: `src/components/passages/AnchorageInspectorDrawer.tsx`
- Create: `src/components/passages/AnchorageRouteBuilder.tsx`
- Modify: `src/components/passages/PassagesWorkbenchClient.tsx`
- Modify: `src/app/passages/page.tsx`

**Interfaces:**
- Consumes: `useCrew` (`src/components/crew/CrewProvider.tsx`), `getLegAnchorageCatalog` / `buildPresetSelection` / `computeCustomRoute` / `buildFloatPlanText` (`src/lib/route-builder.ts`), `generateCustomPassageGpx` / `getCustomPassageGpxFilename` (`src/lib/nautical-gpx.ts`), `createSatelliteGlobeStyle` / `hasWebGL2Support` / `MAPLIBRE_WORKER_URL` (`src/lib/maplibre-style.ts`), `CoastalStopCoveMap` (`src/components/ports/CoastalStopCoveMap.tsx`).
- Produces:
  - Full interactive `/passages` workflow: Passage Picker (with crew counts & `?leg=<id>&plan=<id>` URL sync) → `LegCrewStrip` → `SeasonalWorkbench` → `AnchorageRouteBuilder` (split `LegRouteMap` + interactive stop/hop ledger + `AnchorageInspectorDrawer` + Saved Drafts + GPX & Float Plan export) → `RisksAndJoysPanel` → `LandfallExplorer` → `AnchorageRhythmPlanner`.

- [ ] **Step 1: Build `src/components/passages/LegCrewStrip.tsx`**

Displays everyone registered for the active leg (`In!`, `Confirmed`, `Maybe` badges + avatar chips + hover/inline notes) plus one-click casual **"Count Me In"** / **"Maybe"** buttons (triggering `openAuthModal` if signed out), expandable quick drawer to tweak role (`Sailing Crew` / `Meet at Anchor` / `Both`), party size (1–6), casual hype note, optional private *"note to skipper / reach me at"*, withdraw button, and Skipper `Confirm Berth` toggle.

- [ ] **Step 2: Build `src/components/passages/LegRouteMap.tsx`**

Interactive MapLibre GL chart (dynamic client import with `ssr: false` and graceful SVG schematic fallback when WebGL2 is unavailable):
- Auto-fits bounds to the active leg's stops on leg switch.
- Renders:
  - Subtle background reference track along all leg stops.
  - Bright dashed active route line (`#D84F29` coral over `#FAFBF4` halo) connecting the currently selected Point A → Point B stops.
  - Distinct interactive markers: **In-Route** (numbered `#09384E` navy/coral badges), **Featured** (gold `#C39F58` pins), **Light** (teal `#1B7A5E` dots), **Offshore Waypoint** (brass diamonds), **Crew Custom Pin** (coral stars).
- Filter pills (`All`, `Featured`, `My Route`, `Crew ♥`), **"Drop Custom Pin"** click-on-map mode (captures clicked `lat`/`lon`, estimates nearest `milepostNM`, opens inline pin form), and **"3D Cove"** switcher when inspecting a Featured stop (lazy-loads `CoastalStopCoveMap`).

- [ ] **Step 3: Build `src/components/passages/AnchorageInspectorDrawer.tsx`**

Compact inspector panel for whichever stop is clicked on the map or list:
- Include/Exclude toggle button + **"Set as Point A"** / **"Set as Point B"** actions.
- For **Featured** stops: photo, depth/VHF/stay/zone telemetry, shelter & holding, experience story, top ashore highlights, skipper tip, and link to full `/ports/[slug]` dossier if applicable.
- For **Light** & **Custom** stops: DDM coordinates + copy button, depth/shelter/vibe summary, creator handle (and Delete button for owner/skipper on custom pins).
- For **all stops**: live **`♥` Vote** toggle + count and **Crew Notes & Tips** mini-thread (post a short note, delete own note).

- [ ] **Step 4: Build `src/components/passages/AnchorageRouteBuilder.tsx`**

Connects `LegRouteMap`, `AnchorageInspectorDrawer`, and live hop math:
- Header bar: **Point A ▾** → **Point B ▾** selectors, preset chips (`Featured Classic`, `Full Gunkhole`, `Express Push`), and **Saved Plans** dropdown (load any saved draft, `Save Draft` / `Update Draft` / `Duplicate`, `Copy Share Link`, Skipper `Pin Official` toggle).
- Split 12-column chartroom deck: 7-col `LegRouteMap` + 5-col scrollable Stop & Hop Ledger showing each selected stop (checkbox, nights-at-anchor `- / +`, `♥` button, click to inspect) interleaved with live **hop connectors** (`48 NM · 154°T · 7.1h · Broad Reach · Day-Hop` or `Overnight` / `Multi-Day Watch` badge reacting live to `SeasonalWorkbench` conditions!).
- Bottom telemetry & export strip: Total NM, Est. Sail Time, Anchor Nights, Overnight Watches, Sea vs. Anchor %, Est. Arrival Date, **Export Route GPX** (triggers browser `.gpx` download), and **Float Plan** modal (copy to clipboard + print-friendly view with `MANDATORY_GPX_DISCLAIMER`).

- [ ] **Step 5: Wire into `src/components/passages/PassagesWorkbenchClient.tsx` and `src/app/passages/page.tsx`**

Wrap `PassagesWorkbenchClient` in `<Suspense>` in `src/app/passages/page.tsx`, sync `?leg=<passage.id>&plan=<planId>` URL params cleanly, fetch leg registrations & collab state when leg changes, and pass live `evaluatedConditions` from `SeasonalWorkbench` directly into `AnchorageRouteBuilder`.

- [ ] **Step 6: Verify TypeScript build & test suite**

Run: `npx tsc --noEmit && npm test`
Expected: Zero TypeScript errors, all tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/components/passages src/app/passages/page.tsx
git commit -m "feat(passages): add interactive MapLibre anchorage route builder, drafts, votes, GPX, and leg crew strip"
```

---

### Task 7: Streamlined Friends-and-Family `/join` Leg Registration Board

**Files:**
- Create: `src/components/join/CasualLegSignupBoard.tsx`
- Modify: `src/app/join/page.tsx`

**Interfaces:**
- Consumes: `useCrew` (`src/components/crew/CrewProvider.tsx`), `SAILOR_PASSAGES` (`src/data/sailor-passages.ts`), `/api/legs/registrations`.

- [ ] **Step 1: Build `src/components/join/CasualLegSignupBoard.tsx`**

Warm, informal friends-and-family leg board:
- Top crew status card: if signed out, friendly one-click **"Sign In or Join with Boat Code (`bluedot27`)"** button; if signed in, greets `@handle` with summary of their picked legs and an optional single **"Private note to Kevin & Jeff (or best way to reach me)"** input (no required email/phone!).
- 11 clickable Leg cards (pre-highlighting any leg matching `?port=` or `?leg=`, and defaulting role from `?type=`): each card shows Leg number, route, dates, NM, live crew avatars already eyeing that leg, and quick **`In!`** / **`Maybe`** / **`Clear`** buttons + inline role/party/hype note editor + Skipper `Confirm` toggle.
- Deep-link button on each leg card: **"Plan anchorages on this leg →"** (`/passages?leg=<id>`).

- [ ] **Step 2: Integrate into `src/app/join/page.tsx` while preserving all existing blackbox contracts**

- Render `<CasualLegSignupBoard>` prominently at the top of the page.
- Keep `<RsvpForm>` right beneath it inside a tidy collapsible `<details>` ("Sending a quick note without creating a crew handle?") BEFORE the vessel photo strip, keeping `id="live-manifest-section"`, `<h1 className="font-serif ...">`, `?port=`/`?type=` parsing, and `<LiveRosterBoard>` intact so every existing test in `tests/blackbox/navigation-integrity.test.ts` and `visual-editorial-polish.test.ts` passes without modification.

- [ ] **Step 3: Run tests & typecheck**

Run: `npx tsc --noEmit && npm test`
Expected: PASS across all tests.

- [ ] **Step 4: Commit**

```bash
git add src/components/join/CasualLegSignupBoard.tsx src/app/join/page.tsx
git commit -m "feat(join): add casual friends-and-family leg signup board synced with crew accounts"
```

---

### Task 8: Provision Live Supabase DB, Wire Vercel Env Vars & Full End-to-End Verification

**Files:**
- Modify: `.env.example` (document `CREW_SESSION_SECRET`, `CREW_INVITE_CODE`, `SKIPPER_HANDLES`)

- [ ] **Step 1: Provision `sur-la-mer` Supabase Postgres project via Supabase Management API**

Check existing org ID via `GET https://api.supabase.com/v1/organizations` using `$SUPABASE_ACCESS_TOKEN`, create `sur-la-mer` project (region `us-west-1`), wait until `ACTIVE_HEALTHY`, and fetch its API keys (`anon` and `service_role`).

- [ ] **Step 2: Apply both SQL migrations to the live `sur-la-mer` Supabase database**

Run `supabase/migrations/20261220000000_init_sur_la_mer.sql` and `supabase/migrations/20261223000000_passages_planner_and_crew_auth.sql` via Supabase Management API SQL endpoint (`POST /v1/projects/{ref}/database/query`), and verify all 10 tables exist with RLS enabled (`relrowsecurity = true`).

- [ ] **Step 3: Configure Vercel environment variables on `sur-la-mer`**

Set on `prj_WHeH8XgukBJZHECD2hRveUJ2sgPX` (production + preview):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `CREW_SESSION_SECRET` (generated 32-byte random hex)
- `CREW_INVITE_CODE=bluedot27`
- `SKIPPER_HANDLES=kevin,jeff`

- [ ] **Step 4: Update `.env.example` and commit**

```bash
git add .env.example
git commit -m "docs(env): document crew auth and invite code environment variables"
```

- [ ] **Step 5: Run full verification suite (`npm test` + `npm run build` + `npm run lint`)**

Run: `npm test && npm run build`
Expected: 100% of unit & blackbox tests pass and production Next.js build compiles cleanly with zero errors.

- [ ] **Step 6: Live database & UI smoke verification**

Verify against a local `next start` connected to the live Supabase DB (or live Vercel deployment after push if requested) that `/passages` renders the interactive MapLibre leg route builder, signup/login works with `bluedot27`, saving a draft/vote/registration persists to Supabase, and `/api/crew/me` + `/api/legs/registrations` strip private fields cleanly. Clean up any smoke-test rows afterward.
