# Smaller Anchorages: Scale-Appropriate Dossiers, Live Vessel-Fit & Verified Media — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform all **288 physical smaller anchorages & minor harbors** (+ **5 offshore waypoints**) across *S/V Sur La Mer*'s flagship and multi-destination routes from bare 3-line stubs or plain-text strings into scale-appropriate, vessel-fit-verified, locally photographed (or 3D-cove-backed) maritime dossiers across `/passages`, `/voyages`, `/voyages/ports/[id]`, `/ports/[slug]`, and `/voyages/dossier`.

**Architecture:** All *S/V Sur La Mer* vessel-fit physics (`7.08 ft` keel / `7.58 ft` coastal floor / `7.83 ft` freshwater floor, `49.08 ft` LOA, `14.67 ft` beam, `67.0 ft` operational air draft, `80 m / 262.47 ft` chain 5:1 & 7:1 scope vs. MHW tidal range, watermaker salinity) live in a pure deterministic module (`src/lib/anchorage-suitability.ts`) reading directly from `SUR_LA_MER_ENVELOPE` and `JEANNEAU_49_SPECS.chainLengthMeters` (`src/data/yacht-specs.ts`). Additive optional metadata (`src/types/anchorage-profile.ts`) extends `PlannerAnchorage`, `Anchorage`, `NetworkAnchorageSpot`, `NetworkPortDossier`, and `CorridorAnchorageCatalogItem`, while a new static catalog (`src/data/network/corridor-anchorages.ts`) supplies all 62 curated non-flagship corridor stops ahead of synthetic `intermediateFuelStops` interpolation (with explicit `replacesFuelStopLabels` deduplication). All 255 live-verified Wikimedia Commons images are ingested locally (`<= 1200px`, `<= 110 KB` soft target / `<= 160 KB` hard Vitest cap via `python3` Pillow) via `scripts/ingest-anchorage-photos.mjs`, with universal MapLibre 3D Satellite Cove View fallback (single-WebGL discipline on `/passages`) for the 33 `3D_COVE_FALLBACK` stops and Chart-Only cards for the 5 `offshore-waypoint` stops.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 3, MapLibre GL JS v6, `lucide-react`, Vitest, Node.js ESM + `python3` Pillow (`PIL 13.0.0`, pre-installed in environment).

**Verified Baseline:** `npx tsc --noEmit` exit `0`; `npm run test` **78/78 files, 808/808 tests PASS** *(clean repo checkout requires `npm ci` first — see Phase 0)*.

**Spec:** `docs/superpowers/specs/2026-12-26-smaller-anchorages-appropriate-dossier-design.md` *(promote from `.agents/teamwork/worker_plan_2/DESIGN_SPEC.md` in Phase 0)*

---

## Global Constraints

- **Pre-UI Design Skill (`AGENTS.md:7`):** Before coding Phase 2, Phase 4 UI, or Phase 5 UI components, invoke `ui-ux-pro-max` and re-read `design-system/MASTER.md` and `DESIGN.md`.
- **Sunlit Hydrographic Chartroom (`DESIGN.md`, `design-system/MASTER.md`):** Keep all routes on `sailcloth-100` (`#F2F4E7`) and `sailcloth-50` (`#FAFBF4`), `pelagic-900` (`#09384E`) selectively for ink/telemetry/footer, `coral-500` (`#D84F29`, `#BD3F1D` small text) strictly for primary CTAs, beacons, and `NO_GO` alerts. Bare uppercase `brass-600` (`#8C6B2C`) kickers (no pills); `1px` `sailcloth-300` (`#D4D7C5`) borders (no `border-l-4`); light `30–35%` photo scrims; zero neon `#79F0FA`; `tabular-nums` on every numeric/coord/depth/scope cell; `lucide-react` icons only (**zero raw Unicode emojis or `♥` symbols**); `cooperativeGestures: true` on WebGL maps; `min-h-[44px] min-w-[44px]` minimum touch targets.
- **Logic Protection (`AGENTS.md:8`):** Do **NOT** modify `src/app/api/**`, `src/lib/supabase/**`, `src/lib/crew-auth.ts`, `src/lib/planner-store.ts`, `src/lib/nautical-gpx.ts`, `src/lib/corridor-router.ts`, `src/lib/corridor-physics.ts`, `src/lib/layover-engine.ts`, `supabase/migrations/`, or `next.config.ts`.
- **Local Asset Byte Budget:** All 255 new local `.jpg` files under `public/images/anchorages/` MUST be unconditionally transcoded via Python Pillow (`PIL`) to progressive RGB JPEG (`width <= 1200px`, **`<= 110 KB` soft compression target**, **`10_000 < bytes <= 160_000` hard Vitest cap**, **`du -sh public/images/anchorages <= 28 MB`** directory ceiling) with normalized `'Author · Wikimedia Commons (License)'` credits (zero NC/ND licenses, zero external runtime hotlinks).
- **Pre-PR Usability Check (`AGENTS.md:9`):** Run `web-design-guidelines` against all modified files in `src/app/` and `src/components/` in Phase 5.
- **Git Hygiene:** Keep `.agents/` completely unstaged (not in `.gitignore`).
- **Verification Gate:** `npx tsc --noEmit`, `npm run test`, `npm run lint`, and `npm run build` must all pass before completion.

---

## Review Focus (Hard Test Invariants & Safety Contracts)

1. **Strict `evaluateAnchorageSuitability()` Precedence (Phase 1):**
   - Rule 1 `OFFSHORE_WAYPOINT` → Rule 2 `OUTER_ONLY_OR_DINGHY` (`ventotene-porto-romano`, `vis-komiza-stiniva`, `punta-campanella-ieranto`, `mobile-weeks-bay`, `key-west-fleming-key-garrison-bight`, `south-hole-sound-little-cayman`) → Rule 3 `NO_GO_DRAFT_OR_BRIDGE` (permanently sub-draft MHW `(ctrl + tide) < floor`, un-bypassed air-draft `< 67.0 ft`, un-bypassed `entranceWidthFt < 17.67 ft`, un-bypassed non-mooring `maxLoaFt < 49.08 ft`) → Rule 4 `CAUTION_TIDE_OR_SCOPE` (sub-draft tidal gates like `boot-key-harbor-marathon` [6.0+2.0 ft + `requiresMooringOrSternTie: true`], `little-harbour-abacos` [5.5+3.0 ft], `guadiana`, `sancti-petri`; `shiftingBarHazard: true` for `bahia-del-sol-el-salvador`; unobstructed-bypass bridge warnings like `corridor-cape-may-harbor` 55 ft Canal → Atlantic Inlet; chain scope `> 262.47 ft` OR `>= 85%` of 80 m catching Somes Sound `42 ft MHW` [89.5%] and Qoornoq `45/60 ft MHW` [95.2%/123.8%]) → Rule 5 `MOORING_OR_STERN_TIE` (Bonaire 45 ft LOA cap + `mooring-only`, Pitons, Niue, Cumberland) → Rule 6 `GOOD_FIT`.
2. **Existing `route-builder.test.ts` Hard Invariants (Phase 1 & Phase 3):**
   - `tests/unit/route-builder.test.ts:50-52`: `seed.depthFt >= 8` on ALL `LEG_LIGHT_ANCHORAGES` — NEVER drop `depthFt` below `8`; record shoaler bars strictly in `controllingDepthMlwFt`!
   - `tests/unit/route-builder.test.ts:451-466`: `>= 0.5 NM` separation between Light and Featured stops on Legs 3–5 (verified `3.761 NM` for reconciled `bahia-del-sol-el-salvador` and `1.939 NM` for reconciled `east-lemmon-cays-san-blas`).
3. **Existing `voyage-customizer.test.ts` & `voyage-dossier.test.ts` Fuel-Stop Invariants (Phase 4):**
   - `tests/unit/voyage-customizer.test.ts:265-267`: `montreal-to-kingston-seaway` MUST retain `>= 1` `source === 'fuel-stop' && isFuelStop` entry.
   - `tests/unit/voyage-dossier.test.ts:187`: `'fuel-miami-to-charleston-fort-lauderdale-port-everglades'` MUST remain selectable by exact ID.
   - Use `CuratedCorridorAnchorage.replacesFuelStopLabels` (`suppressedFuelLabels.has(clean.toLowerCase())`) in Step 3 of `getCorridorAnchorageCatalog()` (`src/lib/voyage-customizer.ts:1253-1271`) so only truly overlapping `"<Name> (Fuel & Staging)"` ghost pins are suppressed.
4. **Preserving `marinas.length >= 2` Invariant on the 6 `anchorage-first` Hubs (Phase 4):**
   - `tests/unit/voyages-deep-dossiers.test.ts:90` asserts `dossier.marinas.length >= 2` for all 38 hubs. Reordering Anchorages above Marinas on the exact **6** `anchorage-first` hubs (`nuku-hiva-marquesas`, `bequia-grenadines`, `qaqortoq-greenland`, `nuuk-greenland`, `cabot-strait`, `bar-harbor-maine`) and **3** `canal-lock` hubs (`welland-canal`, `catskill-albany`, `oswego-ny`) must preserve `marinas.length >= 2`.
5. **Single-WebGL-Context & XSS Discipline (Phase 2 & Phase 4):**
   - On `/passages`, `AnchorageInspectorDrawer`'s `Photo / 3D Satellite` pill toggles the shared `onToggle3DCove` viewport in `LegRouteMap` (no dual simultaneous WebGL2 canvases!).
   - In `VoyageCorridorMap.tsx:1083-1146`, validate `imageUrl.startsWith('/images/')` and use `setDOMContent` with an `onInspectStop` callback so custom pins can never inject arbitrary URLs or HTML.
6. **Credit Normalization, Hub Grouping & Zero Unicode Emojis (Phase 0, 2, 4, 5):**
   - Strip leading `'Photo: '` from manifest credits during ingestion; group `network-staging` hubs by **`routeOrLeg`** (not `stopId.split('::')[0]`); replace literal `♥` in BOTH `AnchorageInspectorDrawer.tsx:170` and `LegAnchoragesShowcase.tsx:263`; keep `VoyageDossierPrintClient` SSR at `0 <main>`, `0 NaN`, `0 Unicode emojis`.

---

## File Structure Map

### Create
- `docs/superpowers/specs/2026-12-26-smaller-anchorages-appropriate-dossier-design.md` — Promoted Design Spec
- `docs/superpowers/plans/2026-12-26-smaller-anchorages-appropriate-dossier.md` — Promoted TDD Implementation Plan
- `scripts/data/anchorage-photo-manifest.json` — Promoted verbatim consolidated manifest (`PHOTO_MANIFEST.json` v1.1.0)
- `scripts/ingest-anchorage-photos.mjs` — Reproducible Wikimedia Commons downloader, unconditional `python3` Pillow JPEG optimizer (`<= 1200px`, `<= 110 KB` soft target / `<= 160 KB` hard cap), credit normalizer & verifier
- `src/types/anchorage-profile.ts` — Shared `AnchorageProfile`, `BottomType`, `MooringPolicy`, `ApproachDifficulty`, `DinghyLandingType`, `AnchorageShoreServices`, `AnchorageVesselFitMetadata`
- `src/lib/anchorage-suitability.ts` — Pure *S/V Sur La Mer* Vessel-Fit computation engine + `inferAnchorageProfile()` + `extractBottomLabel()`
- `src/data/network/corridor-anchorages.ts` — 62 curated non-flagship corridor anchorages (12 Carib Arc + 13 E. Med/Adriatic + 14 N. America + 23 South Pacific & High-Lat N. Atlantic) with `replacesFuelStopLabels` & `isFuelStop`
- `src/components/shared/SurLaMerFitBadge.tsx` — Reusable Sunlit Chartroom verdict badge + orthogonal `Mooring Field` / `RO Disabled` pills + expandable scope/keel telemetry strip
- `src/components/shared/AnchoragePhotoLightbox.tsx` — Accessible click-to-expand photo modal (focus-trap, `Escape`, caption/credit, `44×44px` close)
- `src/components/voyages/AnchorageDetailModal.tsx` — Scale-appropriate inspector modal for `/voyages` stop customizer & map popups (Photo / standalone 3D Cove switcher + Vessel-Fit + Dinghy/Shore reality)
- `public/images/anchorages/{leg-1..11,network,corridors}/*.jpg` — 255 compressed local Wikimedia Commons photographs (`<= 28 MB` total)

### Modify
- `src/types/planner.ts` — Extend `PlannerAnchorage` with optional `AnchorageVesselFitMetadata`
- `src/types/ports.ts` — Extend `Anchorage` with optional profile/bottom/suitability fields
- `src/data/leg-light-anchorages.ts` — Fix 6 verified Pacific/Caribbean data bugs + enrich all 150 physical Light stops (preserving `depthFt >= 8`) & tag 5 offshore waypoints
- `src/data/network/port-dossiers.ts` — Extend `NetworkAnchorageSpot` & `NetworkPortDossier` (`primaryBerthingMode`), fix 3 verified North America depth/hazard bugs, enrich all 76 staging anchorages across 38 hubs
- `src/lib/voyage-customizer.ts` — Wire `CURATED_CORRIDOR_ANCHORAGES` into `getCorridorAnchorageCatalog()` at Step 1.5 with `suppressedFuelLabels` filtering in Step 3, pass through photo/pilotage/suitability fields on `CorridorAnchorageCatalogItem`
- `src/components/ports/CoastalStopCoveMap.tsx` — Add `singleTarget` prop mode, add `cooperativeGestures: true`, purge legacy neon `'line-color': '#79F0FA'` (line 126) → `'#C39F58'` / `'#367684'`, preserve WebGL2 SVG fallback
- `src/components/ports/AnchorageCard.tsx` — Fix line 152 `holding.split(' ')[0]` via `extractBottomLabel()`, add lightbox trigger & fit badge
- `src/components/ports/LegAnchoragesShowcase.tsx` — Replace legacy literal `♥` at line 263 with `<Heart className="w-3 h-3" aria-hidden="true" />`
- `src/components/passages/AnchorageInspectorDrawer.tsx` — Remove line 340 hard tier gate, render profile-appropriate sections, `dinghyAndLanding`, `SurLaMerFitBadge`, `ShoreServicesStrip`, shared `onToggle3DCove` Photo/3D switcher (single-WebGL discipline), lightbox, replace literal `♥` at line 170 with `Heart`, upgrade close button at lines 222–229 to `min-h-[44px] min-w-[44px]`
- `src/components/passages/LegRouteMap.tsx` — Unlock `canView3DCove` (lines 291–294) for all non-waypoint stops
- `src/components/passages/AnchorageRouteBuilder.tsx` — Unlock `canView3DCoveForInspected` (lines 323–328) for all non-waypoint stops & pass `singleTarget` to `CoastalStopCoveMap`
- `src/components/voyages/VoyageModelerClient.tsx` — Plumb enriched `selectedIntermediateStops` & `AnchorageDetailModal` inspect state to `StopCustomizerPanel` and `VoyageCorridorMap`
- `src/components/voyages/StopCustomizerPanel.tsx` — Add thumbnails, profile & fit chips, and `Inspect` button launching `AnchorageDetailModal`
- `src/components/voyages/VoyageCorridorMap.tsx` — Upgrade stop popups (lines 1083–1146) with strict `/images/` prefix-validated thumbnail, depth/fit summary, and `setDOMContent` `onInspectStop` action
- `src/components/voyages/RoutePortDossiersPanel.tsx` — Respect `primaryBerthingMode`, render anchorage thumbnails & fit badges
- `src/app/voyages/ports/[id]/page.tsx` — Respect `primaryBerthingMode` (lead with Anchorages on the 6 `anchorage-first` hubs), render anchorage photos, standalone 3D Cove toggle & fit badges
- `src/lib/voyage-dossier.ts` — Optional `anchorageProfile?`, `fitVerdictLabel?`, `skipperTip?` pass-through on `PrintablePortAnchorage`
- `src/components/voyages/VoyageDossierPrintClient.tsx` — Render `pd.anchorages` in Section 5 (lines 1286–1341) with print-safe *Sur La Mer* fit notes

### Test
- **Create:** `tests/unit/anchorage-photo-manifest.test.ts` — Validates manifest integrity, licenses, unique IDs, zero backticks, 62/62 valid `corridorIds`, credit normalization
- **Create:** `tests/unit/anchorage-suitability.test.ts` — Unit tests for `evaluateAnchorageSuitability()` (all 14 stress cases + all 6 verdicts + orthogonal `requiresMooringOrSternTie` / `watermakerAllowed` / `effectiveFloorMarginFt`) and `extractBottomLabel()`
- **Create:** `tests/unit/leg-light-anchorages-media.test.ts` — Verifies all 150 physical Light stops (121 local `.jpg` files `10_000 < size <= 160_000`, 29 `3D_COVE_FALLBACK`), 5 `offshore-waypoint` stops, and fixed coordinate/depth/VHF regressions
- **Create:** `tests/unit/corridor-anchorages.test.ts` — Verifies all 62 curated corridor stops + 76 network staging stops (134 local `.jpg` files `10_000 < size <= 160_000`, 4 `3D_COVE_FALLBACK`), `getCorridorAnchorageCatalog()` priority + `replacesFuelStopLabels` suppression ahead of synthetic `intermediateFuelStops`, and zero duplicate names
- **Extend:** `tests/unit/voyage-customizer.test.ts`, `tests/unit/voyage-dossier.test.ts`, `tests/unit/voyages-deep-dossiers.test.ts`

---

## Phase 0: Environment Bootstrap, Spec & Manifest Promotion + Reproducible Photo Ingestion Tooling

### Task 0.1: Bootstrap Dependencies, Promote Spec/Plan/Manifest & Build Pillow Photo Ingestion Script

**Files:**
- Create: `docs/superpowers/specs/2026-12-26-smaller-anchorages-appropriate-dossier-design.md`
- Create: `docs/superpowers/plans/2026-12-26-smaller-anchorages-appropriate-dossier.md`
- Create: `scripts/data/anchorage-photo-manifest.json`
- Create: `scripts/ingest-anchorage-photos.mjs`
- Test: `tests/unit/anchorage-photo-manifest.test.ts`

**Interfaces:**
- Prerequisite: Run `npm ci` in repo root (clean checkout lacks `node_modules`) and confirm baseline `npx tsc --noEmit && npm run test` (`78/78` files, `808/808` tests) + `python3 -c "import PIL; print(PIL.__version__)"` (`PIL 13.0.0`, already installed; `sharp`/`ffmpeg` absent).
- Consumes: `.agents/teamwork/worker_plan_2/PHOTO_MANIFEST.json` (`schemaVersion: 1.1.0`, `293` entries: `255` verified, `33` `3D_COVE_FALLBACK`, `5` `CHART_ONLY_WAYPOINT`, `0` backticks, `62/62` valid `corridorIds[]`).
- Produces: CLI `node scripts/ingest-anchorage-photos.mjs [--region research_1..5] [--bucket ...] [--dry-run]` downloading & unconditionally re-encoding verified Wikimedia Commons photos via `python3` Pillow (`width <= 1200px`, progressive RGB JPEG, `<= 110 KB` soft target, `<= 160 KB` hard fail) + pure `normalizeImageCredit(raw: string)` helper.

- [ ] **Step 1:** Run `npm ci` and verify baseline `npx tsc --noEmit && npm run test` exits `0` (`78` files, `808` tests).
- [ ] **Step 2:** Copy `DESIGN_SPEC.md`, `IMPLEMENTATION_PLAN.md`, and `PHOTO_MANIFEST.json` from `.agents/teamwork/worker_plan_2/` into their canonical repo paths (`docs/superpowers/specs/...`, `docs/superpowers/plans/...`, `scripts/data/anchorage-photo-manifest.json`).
- [ ] **Step 3:** Write failing Vitest suite `tests/unit/anchorage-photo-manifest.test.ts` asserting:
  - Manifest parses cleanly with `entries.length === 293` (`255` `VERIFIED_*`, `33` `3D_COVE_FALLBACK`, `5` `CHART_ONLY_WAYPOINT`).
  - Zero duplicate `stopId`s, zero duplicate `commonsFile`s, zero duplicate `proposedLocalPath`s, zero backticks anywhere in `routeOrLeg` or `fallbackReason`.
  - Zero `-NC`, `-ND`, `NonCommercial`, or `NoDerivs` licenses.
  - All `62` `corridor-intermediate` entries carry non-empty `corridorIds[]` with `100%` present in `CORRIDOR_EDGE_MAP`.
  - All `76` `network-staging` entries group by `routeOrLeg` cleanly across `38/38` hubs (`2` per hub).
  - Every `VERIFIED_*` entry has `https://commons.wikimedia.org/` page URL and `https://(thumb|upload).wikimedia.org/` download URL.
- [ ] **Step 4:** Run `npx vitest run tests/unit/anchorage-photo-manifest.test.ts` → verify expected failure until manifest is copied and credit normalizer is implemented.
- [ ] **Step 5:** Implement `scripts/ingest-anchorage-photos.mjs` with:
  - Polite `User-Agent: SurLaMerAssetIngest/1.0`, `350ms` pacing, exponential retry on HTTP 429/5xx, HTTP 200 + `image/*` MIME verification.
  - **Unconditional `python3` Pillow (`PIL`) RGB JPEG re-encoding** (even if source is PNG like `pm-saint-pierre-miquelon` or already `< 1200px`), resizing to `maxWidth: 1200` (`LANCZOS`), stepping progressive JPEG quality (`82 -> 74 -> 66 -> 58`) until `bytes <= 110_000` (hard fail if `<= 10_000` or `> 160_000`).
  - Idempotent skip if target file already exists and satisfies `10_000 < bytes <= 160_000` unless `--force` is passed.
  - `--region` and `--bucket` filters so Phase 3 & Phase 4 can ingest in clean reviewable waves.
- [ ] **Step 6:** Run `npx vitest run tests/unit/anchorage-photo-manifest.test.ts` and `node scripts/ingest-anchorage-photos.mjs --dry-run` → verify PASS.
- [ ] **Step 7:** Commit (`feat(anchorages): add design spec, photo manifest, and Pillow ingestion pipeline`).

---

## Phase 1: Shared Anchorage Types, Live Vessel-Fit Engine & Codebase Data Bug Fixes

### Task 1.1: Shared Profile Types & Pure *S/V Sur La Mer* Vessel-Fit Engine

**Files:**
- Create: `src/types/anchorage-profile.ts`
- Create: `src/lib/anchorage-suitability.ts`
- Modify: `src/types/planner.ts`
- Modify: `src/types/ports.ts`
- Test: `tests/unit/anchorage-suitability.test.ts`

**Interfaces:**
- Consumes: `SUR_LA_MER_ENVELOPE`, `VesselEnvelope`, `JEANNEAU_49_SPECS` (`src/data/yacht-specs.ts:12-142`).
- Produces:
  - `evaluateAnchorageSuitability(input: AnchorageSuitabilityInput, envelope?: VesselEnvelope, chainLengthMeters?: number): AnchorageSuitabilityVerdict` *(defaults to `SUR_LA_MER_ENVELOPE` and `JEANNEAU_49_SPECS.chainLengthMeters`)*
  - `inferAnchorageProfile(stop: { kind?: string; anchorageProfile?: AnchorageProfile }): AnchorageProfile`
  - `extractBottomLabel(holding?: string, bottomType?: BottomType): string`

- [ ] **Step 1:** Write failing unit tests in `tests/unit/anchorage-suitability.test.ts` covering all 14 stress-test cases:
  1. `OFFSHORE_WAYPOINT`: `kind: 'waypoint'` → `OFFSHORE_WAYPOINT`.
  2. `GOOD_FIT`: 24 ft coastal sand bay + 4 ft tide → `GOOD_FIT` (`keelMarginMlwFt ≈ +16.92`, `effectiveFloorMarginFt ≈ +16.42`, `requiredChain5to1Ft = 165`, `watermakerAllowed: true`).
  3. `NO_GO_DRAFT_OR_BRIDGE` (permanently sub-draft): `controllingDepthMlwFt: 4.0, tidalRangeFt: 2.0` (`6.0 ft MHW < 7.58 ft`) AND `controllingDepthMlwFt: 5.5, tidalRangeFt: 1.8` (`7.3 ft MHW < 7.58 ft`) → `NO_GO_DRAFT_OR_BRIDGE`.
  4. `NO_GO_DRAFT_OR_BRIDGE` (blocked-only bridge): `airDraftLimitFt: 66.5` (no unobstructed alternate) vs `67.0 ft` → `NO_GO_DRAFT_OR_BRIDGE`.
  5. `NO_GO_DRAFT_OR_BRIDGE` (un-bypassed non-mooring LOA cap): `maxLoaFt: 39.4` with no `mooringPolicy` alternate → `NO_GO_DRAFT_OR_BRIDGE`.
  6. `OUTER_ONLY_OR_DINGHY` (takes precedence over `NO_GO`!): `ventotene-porto-romano` (`controllingDepthMlwFt: 5.25, tidalRangeFt: 1.0, innerBasinNoGo: true`), `south-hole-sound-little-cayman` (`4.5 ft, innerBasinNoGo: true`), `mobile-weeks-bay` (`4.0 ft, airDraftLimitFt: 56, innerBasinNoGo: true`), `key-west-fleming-key-garrison-bight` (`airDraftLimitFt: 50, innerBasinNoGo: true`) → all `OUTER_ONLY_OR_DINGHY`.
  7. `CAUTION_TIDE_OR_SCOPE` + orthogonal `requiresMooringOrSternTie: true`: `boot-key-harbor-marathon` (`controllingDepthMlwFt: 6.0, tidalRangeFt: 2.0, mooringPolicy: 'mooring-only'`) → `CAUTION_TIDE_OR_SCOPE` AND `requiresMooringOrSternTie === true`!
  8. `CAUTION_TIDE_OR_SCOPE` (shifting breaking bar): `bahia-del-sol-el-salvador` (`depthFt: 14, shiftingBarHazard: true, mooringPolicy: 'mooring-preferred'`) → `CAUTION_TIDE_OR_SCOPE` AND `requiresMooringOrSternTie === true`.
  9. `CAUTION_TIDE_OR_SCOPE` (blocked secondary bridge with unobstructed primary approach): `corridor-cape-may-harbor` (`airDraftLimitFt: 55, hasAlternateUnobstructedApproach: true`) → `CAUTION_TIDE_OR_SCOPE` (NEVER `NO_GO_DRAFT_OR_BRIDGE`!).
  10. `CAUTION_TIDE_OR_SCOPE` (chain-scope `>= 85%` / `> 262.47 ft`): Somes Sound (`depthFt: 30, tidalRangeFt: 12` → `42 ft MHW`, `235 ft = 89.5%`), Qoornoq (`30 + 15 = 45 ft MHW → 250 ft = 95.2%`, and `anchoringDepthRangeFt: [25, 45] + 15 = 60 ft MHW → 325 ft`), Fatu Hiva (`55 + 3 = 58 ft MHW → 315 ft`) → all `CAUTION_TIDE_OR_SCOPE`.
  11. `MOORING_OR_STERN_TIE`: Bonaire (`mooringPolicy: 'mooring-only', maxLoaFt: 45`), Pitons Bay, Niue Alofi, Cumberland Bay stern-tie → `MOORING_OR_STERN_TIE` + `requiresMooringOrSternTie: true`.
  12. Freshwater sinkage floor (`7.83 ft`): `controllingDepthMlwFt: 7.6, isFreshwaterOrTurbid: true` → `NO_GO_DRAFT_OR_BRIDGE`, `effectiveDraftFloorFt === 7.83`, `effectiveFloorMarginFt < 0`, `watermakerAllowed === false`.
  13. `extractBottomLabel("Good sand holding")` returns `"Sand"` (never `"Good"`), `extractBottomLabel("Clean mud & clay")` returns `"Mud / Clay"`, and structured `bottomType: 'coral-sand'` returns `"Coral Sand"`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/anchorage-suitability.test.ts` → verify FAIL.
- [ ] **Step 3:** Create `src/types/anchorage-profile.ts`, implement `src/lib/anchorage-suitability.ts`, and extend `src/types/planner.ts` + `src/types/ports.ts` additively.
- [ ] **Step 4:** Run `npx vitest run tests/unit/anchorage-suitability.test.ts` and `npx tsc --noEmit` → verify PASS.
- [ ] **Step 5:** Commit (`feat(anchorages): add anchorage profile types and Sur La Mer suitability engine`).

### Task 1.2: Fix Verified Codebase Data Accuracy Bugs (`leg-light-anchorages.ts` & `port-dossiers.ts`)

**Files:**
- Modify: `src/data/leg-light-anchorages.ts` (lines 280–296, 607–622, 708–724, 831–846, 933–975, 1290–1295)
- Modify: `src/data/network/port-dossiers.ts` (lines 816–823, 1044–1051, 1106–1113)
- Test: `tests/unit/route-builder.test.ts`, `tests/unit/voyages-deep-dossiers.test.ts`, `tests/unit/anchorage-suitability.test.ts`

- [ ] **Step 1:** Add targeted regression assertions in `tests/unit/anchorage-suitability.test.ts` verifying:
  - `playa-venao-azuero` subtitle says `"west of Punta Mala"` (not `"east"`).
  - `isla-grande-puerto-lindo.milepostNM < linton-bay-marina-panama.milepostNM`.
  - `boot-key-harbor-marathon` keeps `depthFt >= 8` (for `route-builder.test.ts:51`) while setting `controllingDepthMlwFt: 6.0` (not `8ft controlling depth`), and evaluates to `CAUTION_TIDE_OR_SCOPE` + `requiresMooringOrSternTie: true`.
  - `bahia-del-sol-el-salvador` sits at `(13.277, -88.895)` (`shiftingBarHazard: true`) and `east-lemmon-cays-san-blas` at `(9.563, -78.860)` (both preserving `route-builder.test.ts:451-466` `>= 0.5 NM` separation).
  - `mobile-weeks-bay` and `key-west-fleming-key-garrison-bight` carry `innerBasinNoGo: true` and evaluate to `OUTER_ONLY_OR_DINGHY`.
  - `norfolk-hospital-point` carries `controllingDepthMlwFt: 8.5`.
  - `puerto-los-cabos-san-jose` lists VHF `22A` and `marina-pez-vela-quepos` lists VHF `69` / `14 ft`.
- [ ] **Step 2:** Run tests → verify FAIL on existing stale data.
- [ ] **Step 3:** Apply the exact 9 verified data corrections in `src/data/leg-light-anchorages.ts` and `src/data/network/port-dossiers.ts` (keeping `seed.depthFt >= 8` and `>= 0.5 NM` separation intact).
- [ ] **Step 4:** Run `npx vitest run tests/unit/route-builder.test.ts tests/unit/voyages-deep-dossiers.test.ts tests/unit/anchorage-suitability.test.ts` → verify PASS.
- [ ] **Step 5:** Commit (`fix(anchorages): correct verified depth, VHF, milepost, and hazard data bugs`).

---

## Phase 2: Scale-Appropriate Chartroom UI Components & Universal 3D Satellite Cove View

> **Mandatory Step Before Writing UI (`AGENTS.md:7`):** Invoke `ui-ux-pro-max` and review `design-system/MASTER.md` + `DESIGN.md`.

### Task 2.1: Reusable `SurLaMerFitBadge` & Accessible `AnchoragePhotoLightbox`

**Files:**
- Create: `src/components/shared/SurLaMerFitBadge.tsx`
- Create: `src/components/shared/AnchoragePhotoLightbox.tsx`

- [ ] **Step 1:** Build `SurLaMerFitBadge.tsx` rendering compact Sunlit Chartroom verdict pill (`reef-500` `#1B7A5E` for `GOOD_FIT`, `brass-600` `#8C6B2C` for `CAUTION_TIDE_OR_SCOPE`, `pelagic-700` `#1B576E` for `MOORING_OR_STERN_TIE`, `coral-500` `#D84F29` / `#BD3F1D` for `OUTER_ONLY_OR_DINGHY` & `NO_GO_DRAFT_OR_BRIDGE`) with `lucide-react` icons only, orthogonal secondary `Mooring Field` / `Stern-Tie` pill whenever `requiresMooringOrSternTie && verdict === 'CAUTION_TIDE_OR_SCOPE'`, optional `RO Watermaker Disabled` pill, `tabular-nums` keel margin / `effectiveFloorMarginFt` (`7.58 ft` coastal vs `7.83 ft` FW) & 5:1/7:1 MHW chain readout, and expandable skipper advisories list (`1px` `sailcloth-300` rule, **zero `border-l-4`**).
- [ ] **Step 2:** Build `AnchoragePhotoLightbox.tsx` with focus-trap, `Escape` dismissal, focus restoration to trigger button, `overscroll-behavior: contain`, `min-h-[44px] min-w-[44px]` close button with `aria-label`, light `30–35%` bottom caption gradient, `Photo: <imageCredit>` attribution, and clean `next/image` (`fill` + `sizes="90vw"`) or `<img>` (`loading="eager" decoding="async"`) matching repo lint rules with zero lint warnings.
- [ ] **Step 3:** Verify `npx tsc --noEmit` passes.

### Task 2.2: Unlock Universal 3D Satellite Cove View & Purge Legacy Neon Cyan (`CoastalStopCoveMap.tsx`, `LegRouteMap.tsx`, `AnchorageRouteBuilder.tsx`)

**Files:**
- Modify: `src/components/ports/CoastalStopCoveMap.tsx` (lines 19–145)
- Modify: `src/components/passages/LegRouteMap.tsx` (lines 291–308, 920–930)
- Modify: `src/components/passages/AnchorageRouteBuilder.tsx` (lines 323–328 + 3D cove render callsite)

- [ ] **Step 1:** Extend `CoastalStopCoveMapProps` to accept EITHER `{ leg: CoastalLegGuide; activeStopId: string; onSelectStop: (id: string) => void }` (existing callers unchanged) OR `{ singleTarget: { id: string; name: string; lat: number; lon: number; formattedCoords: string; depthFt?: number; subtitle?: string } }`.
- [ ] **Step 2:** In `CoastalStopCoveMap.tsx`:
  - Add **`cooperativeGestures: true`** to the `maplibregl.Map` constructor (`lines 85-102`).
  - **Purge legacy forbidden neon cyan** `'line-color': '#79F0FA'` at **`CoastalStopCoveMap.tsx:126`** → **`'#C39F58'`** (brass) or **`'#367684'`** (seafoam-dark) per `DESIGN.md:212`.
  - Preserve clean SVG fallback if WebGL2 is unavailable.
- [ ] **Step 3:** Update `canView3DCove` in `LegRouteMap.tsx:291-294` and `canView3DCoveForInspected` in `AnchorageRouteBuilder.tsx:323-328` to return `Boolean(inspectedStop && inspectedStop.kind !== 'waypoint' && Number.isFinite(inspectedStop.lat) && Number.isFinite(inspectedStop.lon))`.
- [ ] **Step 4:** When the inspected stop is a Light or Crew Custom stop, render `CoastalStopCoveMap` in `singleTarget` mode inside `LegRouteMap`'s shared 3D viewport (preserving strict single-WebGL-context discipline on `/passages`).

### Task 2.3: Un-Gate & Right-Size `AnchorageInspectorDrawer.tsx`, Fix `AnchorageCard.tsx:152` & Purge `♥` in `LegAnchoragesShowcase.tsx:263`

**Files:**
- Modify: `src/components/passages/AnchorageInspectorDrawer.tsx` (lines 165–180, 220–232, 339–485)
- Modify: `src/components/ports/AnchorageCard.tsx` (lines 50–175)
- Modify: `src/components/ports/LegAnchoragesShowcase.tsx` (lines 255–270)

- [ ] **Step 1:** In `AnchorageInspectorDrawer.tsx`:
  - Replace literal `♥` (**line 170**) with `<Heart className="w-3 h-3" aria-hidden="true" />`.
  - Upgrade close button hit target (**lines 222–229**) from `p-1.5` to `min-h-[44px] min-w-[44px]` (`design-system/MASTER.md:119`).
  - Remove the hard `stop.tier === 'featured' || stop.isFamilyDestination` branch at **line 340**.
  - Dispatch layout by `inferAnchorageProfile(stop)`:
    - **`offshore-waypoint`:** Render compact tactical waypoint card (Coords, Milepost NM, Offshore Depth, GRIB/Weather Routing Note); suppress photo frame, 3D Cove switcher, Holding, VHF harbor hail, Dinghy, and Ashore blocks.
    - **All physical profiles (`wild-cove`, `village-anchorage`, `mooring-field`, `small-harbor`, `marina-hub`):**
      - Left media column (**single-WebGL discipline**): render `Photo` / `3D Satellite` toggle pill that triggers `onToggle3DCove` on the shared `LegRouteMap` viewport above (do NOT mount a second simultaneous MapLibre WebGL2 canvas inside the drawer!). When `stop.imageUrl` exists, render `<img loading="lazy" decoding="async" ... />` inside `aspect-[16/10]` with click-to-expand `AnchoragePhotoLightbox` and `Photo: {stop.imageCredit}` below; when `photoFallback === '3D_COVE_FALLBACK'` (no `imageUrl`), render a crisp Sunlit Chartroom 3D-Satellite Cove hero trigger card that activates `onToggle3DCove` cleanly with zero broken `<img>` tags.
      - Right telemetry column: 4-cell grid (`Depth` with MHW if tidal, `VHF`, `Bottom` via `extractBottomLabel`, `Stay / Swing`), live `<SurLaMerFitBadge />`, Wind/Swell Protection block, **`stop.dinghyAndLanding`** block (with surf-beach / crane-hoist warning chip when applicable — now visible on BOTH Featured and Light stops!), profile-appropriate **Shore Services Reality Strip** (`"Self-sufficient hook — no shore services"` for `wild-cove`), **`permitOrRestriction`** box (`1px` rule, no `border-l-4`), and optional `experienceStory`, `thingsToDo`, `localFoodDrink`, `skipperTip`.
- [ ] **Step 2:** In `AnchorageCard.tsx:152`, replace `anchorage.holding.split(' ')[0]` with `extractBottomLabel(anchorage.holding, anchorage.bottomType)`, wire click-to-expand `AnchoragePhotoLightbox`, add `loading="lazy" decoding="async"` on `<img>`, and show compact `<SurLaMerFitBadge />` when verdict is non-`GOOD_FIT` (e.g., Grand Cayman North Sound 8 ft).
- [ ] **Step 3:** In `LegAnchoragesShowcase.tsx:263`, replace literal `♥ SPECIAL FAMILY STOP` with `<Heart className="w-3 h-3" aria-hidden="true" /> <span>SPECIAL FAMILY STOP &middot; 475 NM</span>`.
- [ ] **Step 4:** Run `npx vitest run tests/blackbox/visual-editorial-polish.test.ts tests/blackbox/challenger-visual-craft.test.ts` and `npm run lint` → verify PASS.
- [ ] **Step 5:** Commit (`feat(ui): unlock scale-appropriate anchorage inspector, universal 3D cove, lightbox, and bottom-type fix`).

---

## Phase 3: Flagship Light Anchorages Data & Compressed Local Photos (Legs 1–11 in Batched Waves)

*(Incremental rollout checkpoint after each wave so diffs stay reviewable and every leg is test-locked immediately.)*

### Task 3.1 (Wave 3A): Pacific Americas — Flagship Legs 1–4 (57 Stops: 34 Photos + 23 `3D_COVE_FALLBACK`)

**Files:**
- Create: `public/images/anchorages/leg-1..4/*.jpg` (34 compressed JPEGs via `node scripts/ingest-anchorage-photos.mjs --region research_1`)
- Modify: `src/data/leg-light-anchorages.ts` (Legs 1–4, lines 21–1000)
- Create: `tests/unit/leg-light-anchorages-media.test.ts`

- [ ] **Step 1:** Run `node scripts/ingest-anchorage-photos.mjs --region research_1` and verify all 34 files exist under `public/images/anchorages/leg-1..4/` with `10_000 < size <= 160_000`.
- [ ] **Step 2:** Populate all 57 Legs 1–4 stops in `src/data/leg-light-anchorages.ts` directly from `.agents/teamwork/research_1/handoff.md` + normalized manifest credits (`anchorageProfile`, `bottomType`, `controllingDepthMlwFt`, `shiftingBarHazard`, `tidalRangeFt`, `isFreshwaterOrTurbid`, `watermakerSafe`, `swingRoom`, `approachDifficulty`, `dinghyLandingType`, `dinghyAndLanding`, `shoreServices`, `permitOrRestriction`, `experienceStory`, `skipperTip`, `imageUrl`/`imageAlt`/`imageCredit` on 34 stops, `photoFallback: '3D_COVE_FALLBACK'` on 23 stops; keep `depthFt >= 8` on all stops!).
- [ ] **Step 3:** Create `tests/unit/leg-light-anchorages-media.test.ts` enforcing disk existence, size bounds (`10_000 < bytes <= 160_000`), non-empty `imageAlt` (>15 chars), normalized `imageCredit` (no double `Photo:`), and non-empty `skipperTip` & `anchorageProfile` for Legs 1–4.
- [ ] **Step 4:** Run `npx vitest run tests/unit/leg-light-anchorages-media.test.ts tests/unit/route-builder.test.ts` → verify PASS.
- [ ] **Step 5:** Commit (`feat(anchorages): enrich flagship legs 1-4 light anchorages with pilotage and verified photos`).

### Task 3.2 (Wave 3B): Caribbean, Bahamas & Bermuda — Flagship Legs 5–7 (42 Stops: 36 Photos + 6 `3D_COVE_FALLBACK`)

**Files:**
- Create: `public/images/anchorages/leg-5..7/*.jpg` (36 compressed JPEGs via `node scripts/ingest-anchorage-photos.mjs --region research_2 --bucket flagship-light` — includes Iter 2 verified Exuma swap for `little-farmers-cay-exumas`)
- Modify: `src/data/leg-light-anchorages.ts` (Legs 5–7, lines 1002–1757; preserve existing `miami-brickell-liam-felicity` intact!)
- Extend: `tests/unit/leg-light-anchorages-media.test.ts`

- [ ] **Step 1:** Run `node scripts/ingest-anchorage-photos.mjs --region research_2 --bucket flagship-light` (36 files).
- [ ] **Step 2:** Populate all 42 un-enriched Legs 5–7 stops from `.agents/teamwork/research_2/handoff.md`, including critical shallow/bridge/MPA fields (`south-hole-sound-little-cayman` `innerBasinNoGo: true`, `boot-key-harbor-marathon` `controllingDepthMlwFt: 6.0` + `depthFt >= 8`, `little-harbour-abacos` `controllingDepthMlwFt: 5.5`, `green-turtle-cay-abacos` `controllingDepthMlwFt: 7.0`, `ferry-reach-bermuda` & `elys-harbour-bermuda` `hasAlternateUnobstructedApproach: true`, Seaflower & Exuma Park rules, `canonicalPlaceId: 'no-name-harbor-key-biscayne'`).
- [ ] **Step 3:** Extend `tests/unit/leg-light-anchorages-media.test.ts` to cover Legs 5–7.
- [ ] **Step 4:** Run `npx vitest run tests/unit/leg-light-anchorages-media.test.ts tests/unit/route-builder.test.ts` → verify PASS.
- [ ] **Step 5:** Commit (`feat(anchorages): enrich flagship legs 5-7 light anchorages with pilotage and verified photos`).

### Task 3.3 (Wave 3C): Azores, Madeira, Iberia, Med & Adriatic — Flagship Legs 8–11 (51 Physical Stops + 5 Offshore Waypoints: 51 Photos)

**Files:**
- Create: `public/images/anchorages/leg-8..11/*.jpg` (51 compressed JPEGs via `node scripts/ingest-anchorage-photos.mjs --region research_3 --bucket flagship-light`)
- Modify: `src/data/leg-light-anchorages.ts` (Legs 8–11, lines 1759–2712)
- Extend: `tests/unit/leg-light-anchorages-media.test.ts`

- [ ] **Step 1:** Run `node scripts/ingest-anchorage-photos.mjs --region research_3 --bucket flagship-light` (51 files).
- [ ] **Step 2:** Populate all 51 physical Legs 8–11 stops + tag all 5 `leg8-wp-*` / `leg9-wp-*` entries with `anchorageProfile: 'offshore-waypoint'` and `photoFallback: 'CHART_ONLY_WAYPOINT'` from `.agents/teamwork/research_3/handoff.md` (including `ventotene-porto-romano` `innerBasinNoGo: true`, `punta-campanella-ieranto` Zone B `innerBasinNoGo: true`, `guadiana-vila-real-ayamonete` `controllingDepthMlwFt: 6.6` & `sancti-petri-chiclana` `controllingDepthMlwFt: 7.2` [keeping `depthFt >= 8`], Posidonia/PortsIB 15 m buoy tier, Ciutadella *Rissaga*, and `canonicalPlaceId` for Leg 8↔9 Azores overlaps).
- [ ] **Step 3:** Extend `tests/unit/leg-light-anchorages-media.test.ts` to cover all 11 legs (asserting 121 new local photos + 1 Miami family photo + 29 `3D_COVE_FALLBACK` + 5 `CHART_ONLY_WAYPOINT` = 156 total Light stops).
- [ ] **Step 4:** Run `npx vitest run tests/unit/leg-light-anchorages-media.test.ts tests/unit/route-builder.test.ts` → verify PASS.
- [ ] **Step 5:** Commit (`feat(anchorages): enrich flagship legs 8-11 light anchorages and offshore waypoints`).

---

## Phase 4: Non-Flagship Network Staging, Curated Corridor Anchorages & `/voyages` UI Upgrades

### Task 4.1: Enrich All 76 Network Staging Anchorages Across 38 Non-Flagship Hubs (`port-dossiers.ts`)

**Files:**
- Create: `public/images/anchorages/network/*.jpg` (74 compressed JPEGs via `node scripts/ingest-anchorage-photos.mjs --bucket network-staging`)
- Modify: `src/data/network/port-dossiers.ts`
- Extend: `tests/unit/voyages-deep-dossiers.test.ts`

- [ ] **Step 1:** Run `node scripts/ingest-anchorage-photos.mjs --bucket network-staging` (74 files; `norfolk-little-creek` & `nuku-hiva-daniels-bay-hakatea` stay `3D_COVE_FALLBACK`; optional daylight swap advisory for `key-west-fleming-key-garrison-bight` if desired). Group hub records strictly by `entry.routeOrLeg`.
- [ ] **Step 2:** Extend `NetworkAnchorageSpot` and `NetworkPortDossier` interfaces in `src/data/network/port-dossiers.ts:14-51`.
- [ ] **Step 3:** Populate all 76 staging anchorages across all 38 hubs using `research_2` (18 stops), `research_3` (8 stops), `research_4` (34 stops), and `research_5` (16 stops), setting `primaryBerthingMode: 'anchorage-first'` on the exact **6** anchorage-dominant hubs (**`nuku-hiva-marquesas`**, **`bequia-grenadines`**, **`qaqortoq-greenland`**, **`nuuk-greenland`**, **`cabot-strait`**, **`bar-harbor-maine`** — keeping `st-lucia` as `'marina-hub'`) and `'canal-lock'` on the exact **3** canal hubs (**`welland-canal`**, **`catskill-albany`**, **`oswego-ny`**), while **preserving `marinas.length >= 2` on all 38 hubs**.
- [ ] **Step 4:** Extend `tests/unit/voyages-deep-dossiers.test.ts` to assert all 76 staging anchorages carry valid `anchorageProfile`, `skipperTip`, and either a valid disk photo (`10_000 < bytes <= 160_000`) or `photoFallback: '3D_COVE_FALLBACK'`.
- [ ] **Step 5:** Run `npx vitest run tests/unit/voyages-deep-dossiers.test.ts` → verify PASS.
- [ ] **Step 6:** Commit (`feat(voyages): enrich all 76 network staging anchorages with vessel-fit and verified photos`).

### Task 4.2: Create Curated Non-Flagship Corridor Anchorages (`corridor-anchorages.ts`) & Wire `getCorridorAnchorageCatalog()`

**Files:**
- Create: `public/images/anchorages/corridors/*.jpg` (60 compressed JPEGs via `node scripts/ingest-anchorage-photos.mjs --bucket corridor-intermediate` — includes unconditional Pillow PNG→JPEG conversion for `pm-saint-pierre-miquelon`)
- Create: `src/data/network/corridor-anchorages.ts` (all 62 stops: 12 Carib Arc + 13 E. Med/Adriatic [with `milos-adamantas-kleftiko` on `['syracuse-to-athens', 'corfu-to-athens']`] + 14 N. America + 23 South Pacific & High-Lat N. Atlantic)
- Modify: `src/lib/voyage-customizer.ts` (lines 160–176, 1185–1302)
- Create: `tests/unit/corridor-anchorages.test.ts`
- Extend: `tests/unit/voyage-customizer.test.ts`

**Interfaces:**
- Consumes: `CURATED_CORRIDOR_ANCHORAGES` (`src/data/network/corridor-anchorages.ts`), `getLegAnchorageCatalog` (`src/lib/route-builder.ts`).
- Produces: Upgraded `CorridorAnchorageCatalogItem` preserving `imageUrl`, `imageAlt`, `imageCredit`, `vhfChannel`, `dinghyAndLanding`, `experienceStory`, `skipperTip`, `isFuelStop`, and `AnchorageVesselFitMetadata`, with `source: 'corridor-curated'` ordered at Step 1.5 ahead of `port-dossier` and Step 3 synthetic `fuel-stop` interpolation, suppressing duplicate `(Fuel & Staging)` ghost pins via `suppressedFuelLabels.has(clean.toLowerCase())`.

- [ ] **Step 1:** Run `node scripts/ingest-anchorage-photos.mjs --bucket corridor-intermediate` (60 files; `tu-toau-anse-amyot` & `me-roque-island-downeast` stay `3D_COVE_FALLBACK`).
- [ ] **Step 2:** Write failing tests in `tests/unit/corridor-anchorages.test.ts` asserting:
  - `CURATED_CORRIDOR_ANCHORAGES` has `62` unique stops (`60` verified disk JPEGs `10_000 < bytes <= 160_000` + `2` `3D_COVE_FALLBACK`).
  - Every referenced `corridorId` exists in `CORRIDOR_EDGE_MAP`.
  - `getCorridorAnchorageCatalog(edge)` on `marquesas-to-tahiti`, `tahiti-to-fiji`, `amalfi-to-sicily`, `corfu-to-split`, `syracuse-to-athens`, `grenadines-to-grenada`, `cabot-to-tadoussac`, and `st-johns-to-qaqortoq` returns real `corridor-curated` items with real coordinates, photos/fallbacks, and vessel-fit metadata ahead of synthetic `fuel-stop` fallbacks, suppresses overlapping `"<Name> (Fuel & Staging)"` duplicates via `replacesFuelStopLabels`, and preserves `imageUrl` & `skipperTip` on flagship corridors too.
  - Preserves `montreal-to-kingston-seaway` `fuel-stop` entries (`tests/unit/voyage-customizer.test.ts:265-267`) and `'fuel-miami-to-charleston-fort-lauderdale-port-everglades'` (`tests/unit/voyage-dossier.test.ts:187`).
- [ ] **Step 3:** Run `npx vitest run tests/unit/corridor-anchorages.test.ts` → verify FAIL.
- [ ] **Step 4:** Create `src/data/network/corridor-anchorages.ts` from `research_2..5` + `PHOTO_MANIFEST.json` (`corridorIds[]`) and update `src/lib/voyage-customizer.ts` (`CorridorAnchorageCatalogItem` & `getCorridorAnchorageCatalog()` with `suppressedFuelLabels` in Step 3).
- [ ] **Step 5:** Run `npx vitest run tests/unit/corridor-anchorages.test.ts tests/unit/voyage-customizer.test.ts tests/unit/voyage-dossier.test.ts` → verify PASS.
- [ ] **Step 6:** Commit (`feat(voyages): add 62 curated non-flagship corridor anchorages and propagate media metadata`).

### Task 4.3: Upgrade `/voyages` Surfaces (`VoyageModelerClient`, `StopCustomizerPanel`, `VoyageCorridorMap`, `RoutePortDossiersPanel`, `/voyages/ports/[id]`)

> **Pre-UI Check (`AGENTS.md:7`):** Confirm `ui-ux-pro-max` guidelines & `design-system/MASTER.md` compliance.

**Files:**
- Create: `src/components/voyages/AnchorageDetailModal.tsx`
- Modify: `src/components/voyages/VoyageModelerClient.tsx` (plumb enriched `selectedIntermediateStops` & `AnchorageDetailModal` inspect state)
- Modify: `src/components/voyages/StopCustomizerPanel.tsx` (lines 1001–1179)
- Modify: `src/components/voyages/VoyageCorridorMap.tsx` (lines 1083–1146)
- Modify: `src/components/voyages/RoutePortDossiersPanel.tsx` (lines 180–256)
- Modify: `src/app/voyages/ports/[id]/page.tsx` (lines 292–430)

- [ ] **Step 1:** Create `AnchorageDetailModal.tsx` (focus-trap, `Escape`, `overscroll-behavior: contain`, `min-h-[44px] min-w-[44px]` close button, Photo / standalone 3D Cove toggle via `CoastalStopCoveMap singleTarget`, `<SurLaMerFitBadge />`, Dinghy Landing, Shore Services Reality, Permits/Customs, Skipper Tip, click-to-expand `AnchoragePhotoLightbox`).
- [ ] **Step 2:** Wire `VoyageModelerClient.tsx` to pass enriched `selectedIntermediateStops` (carrying `imageUrl`, `anchorageProfile`, `skipperTip`, suitability inputs) to `VoyageCorridorMap` and manage `inspectedStop` state for `AnchorageDetailModal` triggered from either `StopCustomizerPanel` or `VoyageCorridorMap`.
- [ ] **Step 3:** Upgrade `StopCustomizerPanel.tsx` stop cards to display `w-20 h-14` (`aspect-[16/10]`) thumbnail (`loading="lazy" decoding="async"`, or 3D Cove indicator for `3D_COVE_FALLBACK`), `anchorageProfile` chip, `<SurLaMerFitBadge compact />`, and `"Inspect"` button opening `AnchorageDetailModal`.
- [ ] **Step 4:** Upgrade `VoyageCorridorMap.tsx:1083-1146` popups using **`setDOMContent`** (building safe DOM nodes with `textContent` and an `onInspectStop` click listener) and enforcing strict **`typeof stop.imageUrl === 'string' && stop.imageUrl.startsWith('/images/')`** validation before creating any popup `<img>` thumbnail so custom pins can NEVER inject external, `data:`, or `javascript:` URLs!
- [ ] **Step 5:** Update `src/app/voyages/ports/[id]/page.tsx` and `RoutePortDossiersPanel.tsx` so the **6** `primaryBerthingMode === 'anchorage-first'` hubs render **"Curated Anchorages"** (with `aspect-[16/10]` photos, standalone 3D Cove toggle, `<SurLaMerFitBadge />`, dinghy/watermaker chips, and skipper tips) **ABOVE** `marinas[]` (relabeled `"Nearby Quays, Moorings & Service Harbors"`).
- [ ] **Step 6:** Run `npx vitest run tests/unit/voyages-deep-dossiers.test.ts tests/blackbox/visual-editorial-polish.test.ts` and `npm run lint` → verify PASS.
- [ ] **Step 7:** Commit (`feat(voyages): add scale-appropriate anchorage cards, detail modal, and anchorage-first hub layouts`).

---

## Phase 5: Printable Dossier Anchorages, Usability Audit & Final Verification Gate

### Task 5.1: Render `pd.anchorages` in Printable Passage Dossier (`VoyageDossierPrintClient.tsx`)

**Files:**
- Modify: `src/lib/voyage-dossier.ts` (lines 70–78, optional `anchorageProfile?`, `fitVerdictLabel?`, `skipperTip?` pass-through)
- Modify: `src/components/voyages/VoyageDossierPrintClient.tsx` (lines 1286–1341)
- Extend: `tests/unit/voyage-dossier.test.ts`

- [ ] **Step 1:** Extend `tests/unit/voyage-dossier.test.ts` with an SSR render assertion verifying `VoyageDossierPrintClient` renders `pd.anchorages` names & depths in Section 5 while maintaining **0 `<main>` tags, 0 `NaN`, and 0 Unicode emojis**.
- [ ] **Step 2:** Run `npx vitest run tests/unit/voyage-dossier.test.ts` → verify new assertion FAILS.
- [ ] **Step 3:** Update `VoyageDossierPrintClient.tsx:1286-1341` to update Section 5 heading to `"NORMALIZED PORT, MARINA & ANCHORAGE REFERENCE SHEETS"` and render `pd.anchorages` cleanly in print-safe typography (`tabular-nums`, `print-avoid-break`, zero emojis).
- [ ] **Step 4:** Run `npx vitest run tests/unit/voyage-dossier.test.ts` → verify PASS.
- [ ] **Step 5:** Commit (`feat(dossier): render curated anchorages and vessel-fit summaries in printable passage dossier`).

### Task 5.2: Pre-PR Usability Audit (`web-design-guidelines`) & Final Full Verification Gate

- [ ] **Step 1:** Run `web-design-guidelines` against ALL modified/created files in `src/app/` and `src/components/`:
  - `src/components/shared/SurLaMerFitBadge.tsx`
  - `src/components/shared/AnchoragePhotoLightbox.tsx`
  - `src/components/ports/CoastalStopCoveMap.tsx`
  - `src/components/ports/AnchorageCard.tsx`
  - `src/components/ports/LegAnchoragesShowcase.tsx`
  - `src/components/passages/AnchorageInspectorDrawer.tsx`
  - `src/components/passages/LegRouteMap.tsx`
  - `src/components/passages/AnchorageRouteBuilder.tsx`
  - `src/components/voyages/AnchorageDetailModal.tsx`
  - `src/components/voyages/VoyageModelerClient.tsx`
  - `src/components/voyages/StopCustomizerPanel.tsx`
  - `src/components/voyages/VoyageCorridorMap.tsx`
  - `src/components/voyages/RoutePortDossiersPanel.tsx`
  - `src/components/voyages/VoyageDossierPrintClient.tsx`
  - `src/app/voyages/ports/[id]/page.tsx`
- [ ] **Step 2:** Fix any contrast, focus-trap, keyboard-navigation, `aria-label`, `44×44px` touch target, or mobile `375px` overflow issues surfaced by `web-design-guidelines`.
- [ ] **Step 3:** Verify `public/images/anchorages/` total size stays within byte budget (`<= 28 MB` for all 255 files): `du -sh public/images/anchorages`.
- [ ] **Step 4:** Run the full mandatory verification gate:
  ```bash
  npx tsc --noEmit && npm run test && npm run lint && npm run build
  ```
  Expected: All 4 commands exit `0` with zero errors, zero broken flagship/vessel/network invariants, and zero changes to `src/app/api/**`, `supabase/`, or `next.config.ts`.
