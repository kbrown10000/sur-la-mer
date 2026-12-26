import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { LEG_LIGHT_ANCHORAGES, type LightAnchorageSeed } from '@/data/leg-light-anchorages';
import { evaluateAnchorageSuitability } from '@/lib/anchorage-suitability';
import type { AnchorageProfile, BottomType } from '@/types/anchorage-profile';
import type { CoastalLegGuide } from '@/types/ports';
import { normalizeImageCredit } from '../../scripts/ingest-anchorage-photos.mjs';

interface PhotoManifestEntry {
  stopId: string;
  region: string;
  bucket: string;
  routeOrLeg: string;
  name: string;
  photoStatus:
    | 'VERIFIED_EXACT'
    | 'VERIFIED_REGIONAL'
    | '3D_COVE_FALLBACK'
    | 'CHART_ONLY_WAYPOINT';
  imageCredit?: string;
  altDraft?: string;
  proposedLocalPath?: string | null;
}

interface PhotoManifest {
  entries: PhotoManifestEntry[];
}

/**
 * Legs enforced by this suite. Extended wave-by-wave across Phase 3:
 * - Wave 3A: Legs 1–4 (Pacific Americas, 57 stops: 34 photos + 23 3D_COVE_FALLBACK)
 * - Wave 3B: + Legs 5–7 (Caribbean, Bahamas & Bermuda, 43 stops: 36 new photos + 1 preserved Miami photo + 6 3D_COVE_FALLBACK)
 * - Wave 3C: + Legs 8–11 (Azores, Madeira, Iberia, Med & Adriatic + 5 waypoints)
 */
const COVERED_LEGS = [1, 2, 3, 4, 5, 6, 7] as const;

const EXPECTED_WAVE_COUNTS = {
  total: 100,
  legs5To7Total: 43,
  withPhoto: 71,
  withNewAnchoragePhoto: 70,
  preservedFamilyPhoto: 1,
  coveFallback: 29,
  offshoreWaypoints: 0,
};

const VALID_PHYSICAL_PROFILES = new Set<AnchorageProfile>([
  'wild-cove',
  'village-anchorage',
  'mooring-field',
  'small-harbor',
  'marina-hub',
]);

const VALID_BOTTOM_TYPES = new Set<BottomType>([
  'sand',
  'mud',
  'sand-mud',
  'coral-sand',
  'rock-kelp',
  'clay',
  'mooring',
  'slips-or-wall',
]);

const UNICODE_EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

const MANIFEST_PATH = path.resolve(
  process.cwd(),
  'scripts/data/anchorage-photo-manifest.json'
);
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

const MANIFEST: PhotoManifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const MANIFEST_BY_ID = new Map<string, PhotoManifestEntry>(
  MANIFEST.entries.map((entry) => [entry.stopId, entry])
);

function getCoveredLightStops(): Array<{ legNumber: number; stop: LightAnchorageSeed }> {
  const result: Array<{ legNumber: number; stop: LightAnchorageSeed }> = [];
  for (const legNumber of COVERED_LEGS) {
    const legKey = `leg-${legNumber}` as CoastalLegGuide['id'];
    for (const stop of LEG_LIGHT_ANCHORAGES[legKey]) {
      result.push({ legNumber, stop });
    }
  }
  return result;
}

function collectProseStrings(stop: LightAnchorageSeed): string[] {
  const strings: string[] = [];
  const candidates: Array<unknown> = [
    stop.name,
    stop.shortName,
    stop.subtitle,
    stop.holding,
    stop.shelterQuality,
    stop.vhfChannel,
    stop.recommendedStay,
    stop.vibeBadge,
    stop.imageAlt,
    stop.imageCredit,
    stop.experienceStory,
    stop.localFoodDrink,
    stop.dinghyAndLanding,
    stop.skipperTip,
    stop.protectedFrom,
    stop.exposedTo,
    stop.swingRoomNote,
    stop.permitOrRestriction,
    stop.alternateApproachNote,
    stop.innerBasinNoGoReason,
    stop.shoreServices?.summary,
    typeof stop.shoreServices?.water === 'string' ? stop.shoreServices.water : undefined,
    typeof stop.shoreServices?.fuel === 'string' ? stop.shoreServices.fuel : undefined,
    typeof stop.shoreServices?.groceries === 'string' ? stop.shoreServices.groceries : undefined,
    typeof stop.shoreServices?.cellSignal === 'string' ? stop.shoreServices.cellSignal : undefined,
    ...(stop.thingsToDo ?? []),
  ];

  for (const value of candidates) {
    if (typeof value === 'string' && value.length > 0) {
      strings.push(value);
    }
  }
  return strings;
}

describe('Flagship Light Anchorages Media, Pilotage & Vessel-Fit Integrity (Covered Legs)', () => {
  const covered = getCoveredLightStops();

  it('matches exact stop, verified photo, and 3D cove fallback counts for covered legs', () => {
    expect(covered).toHaveLength(EXPECTED_WAVE_COUNTS.total);

    const legs5To7 = covered.filter(({ legNumber }) => legNumber >= 5 && legNumber <= 7);
    expect(legs5To7).toHaveLength(EXPECTED_WAVE_COUNTS.legs5To7Total);

    const withPhoto = covered.filter(({ stop }) => Boolean(stop.imageUrl));
    const withNewAnchoragePhoto = covered.filter(
      ({ stop }) => Boolean(stop.imageUrl?.startsWith('/images/anchorages/'))
    );
    const preservedFamilyPhoto = covered.filter(
      ({ stop }) => stop.isFamilyDestination && stop.imageUrl === '/images/leg-6/miami-brickell-liam-felicity.jpg'
    );
    const coveFallback = covered.filter(
      ({ stop }) => stop.photoFallback === '3D_COVE_FALLBACK'
    );
    const waypoints = covered.filter(
      ({ stop }) =>
        stop.kind === 'waypoint' ||
        stop.anchorageProfile === 'offshore-waypoint' ||
        stop.photoFallback === 'CHART_ONLY_WAYPOINT'
    );

    expect(withPhoto).toHaveLength(EXPECTED_WAVE_COUNTS.withPhoto);
    expect(withNewAnchoragePhoto).toHaveLength(EXPECTED_WAVE_COUNTS.withNewAnchoragePhoto);
    expect(preservedFamilyPhoto).toHaveLength(EXPECTED_WAVE_COUNTS.preservedFamilyPhoto);
    expect(coveFallback).toHaveLength(EXPECTED_WAVE_COUNTS.coveFallback);
    expect(waypoints).toHaveLength(EXPECTED_WAVE_COUNTS.offshoreWaypoints);

    // Every physical stop must have either a local imageUrl OR 3D_COVE_FALLBACK, never both
    for (const { stop } of covered) {
      if (stop.kind === 'waypoint') continue;
      const hasPhoto = Boolean(stop.imageUrl);
      const hasFallback = stop.photoFallback === '3D_COVE_FALLBACK';
      expect(
        hasPhoto !== hasFallback,
        `Stop "${stop.id}" must set exclusively imageUrl OR photoFallback: '3D_COVE_FALLBACK'`
      ).toBe(true);
    }
  });

  it('validates every local photo against disk existence, byte budget (10 KB < size <= 160 KB), alt text, normalized credit, and manifest path', () => {
    for (const { stop } of covered) {
      const manifestEntry = MANIFEST_BY_ID.get(stop.id);
      if (stop.imageUrl) {
        expect(
          stop.imageUrl.startsWith('/images/'),
          `Stop "${stop.id}" imageUrl must be a local /images/ path`
        ).toBe(true);

        if (manifestEntry) {
          expect(
            manifestEntry.photoStatus.startsWith('VERIFIED_'),
            `Stop "${stop.id}" has imageUrl but manifest status is "${manifestEntry.photoStatus}"`
          ).toBe(true);
          expect(
            stop.imageUrl,
            `Stop "${stop.id}" imageUrl must match manifest proposedLocalPath`
          ).toBe(manifestEntry.proposedLocalPath);
          if (manifestEntry.imageCredit) {
            expect(stop.imageCredit).toBe(normalizeImageCredit(manifestEntry.imageCredit));
          }
        }

        const diskPath = path.resolve(PUBLIC_DIR, stop.imageUrl.replace(/^\/+/, ''));
        expect(fs.existsSync(diskPath), `Missing image file on disk for "${stop.id}": ${diskPath}`).toBe(
          true
        );

        const size = fs.statSync(diskPath).size;
        expect(
          size,
          `Image "${stop.imageUrl}" too small (${size} bytes <= 10,000)`
        ).toBeGreaterThan(10_000);
        if (stop.imageUrl.startsWith('/images/anchorages/')) {
          expect(
            size,
            `Image "${stop.imageUrl}" exceeds 160 KB hard cap (${size} bytes)`
          ).toBeLessThanOrEqual(160_000);
        }

        expect(
          stop.imageAlt && stop.imageAlt.trim().length > 15,
          `Stop "${stop.id}" needs descriptive imageAlt (>15 chars)`
        ).toBe(true);

        expect(
          stop.imageCredit && stop.imageCredit.trim().length > 0,
          `Stop "${stop.id}" missing imageCredit`
        ).toBe(true);
        expect(
          /^photo\s*:/i.test(stop.imageCredit ?? ''),
          `Stop "${stop.id}" imageCredit must not start with "Photo:" ("${stop.imageCredit}")`
        ).toBe(false);
      } else if (stop.photoFallback === '3D_COVE_FALLBACK') {
        expect(stop.imageUrl, `Fallback stop "${stop.id}" must not set imageUrl`).toBeUndefined();
        if (manifestEntry) {
          expect(
            manifestEntry.photoStatus,
            `Stop "${stop.id}" marked 3D_COVE_FALLBACK but manifest status is "${manifestEntry.photoStatus}"`
          ).toBe('3D_COVE_FALLBACK');
        }
      }
    }
  });

  it('validates anchorageProfile, bottomType, pilotage prose, depthFt >= 8, and NaN-free vessel-fit computation for every covered stop', () => {
    for (const { stop } of covered) {
      if (stop.kind === 'waypoint') continue;

      expect(
        stop.anchorageProfile && VALID_PHYSICAL_PROFILES.has(stop.anchorageProfile),
        `Stop "${stop.id}" has missing or invalid anchorageProfile: "${String(stop.anchorageProfile)}"`
      ).toBe(true);

      expect(
        stop.bottomType && VALID_BOTTOM_TYPES.has(stop.bottomType),
        `Stop "${stop.id}" has missing or invalid bottomType: "${String(stop.bottomType)}"`
      ).toBe(true);

      expect(
        typeof stop.skipperTip === 'string' && stop.skipperTip.trim().length > 20,
        `Stop "${stop.id}" requires non-empty skipperTip (>20 chars)`
      ).toBe(true);

      expect(
        typeof stop.dinghyAndLanding === 'string' && stop.dinghyAndLanding.trim().length > 10,
        `Stop "${stop.id}" requires non-empty dinghyAndLanding (>10 chars)`
      ).toBe(true);

      expect(
        typeof stop.experienceStory === 'string' && stop.experienceStory.trim().length > 30,
        `Stop "${stop.id}" requires non-empty experienceStory (>30 chars)`
      ).toBe(true);

      expect(
        stop.depthFt,
        `Stop "${stop.id}" violates depthFt >= 8 hard invariant`
      ).toBeGreaterThanOrEqual(8);

      // Wild coves must suppress ashore restaurant fluff
      if (stop.anchorageProfile === 'wild-cove') {
        expect(
          stop.localFoodDrink,
          `Wild cove "${stop.id}" should not include localFoodDrink restaurant fluff`
        ).toBeUndefined();
      }

      const fit = evaluateAnchorageSuitability(stop);
      const numericMetrics = [
        fit.effectiveDraftFloorFt,
        fit.keelMarginMlwFt,
        fit.effectiveFloorMarginFt,
        fit.highWaterDepthFt,
        fit.requiredChain5to1Ft,
        fit.requiredChain7to1Ft,
        fit.chainCapacityFt,
        fit.chainScopePctOf80m,
      ];
      for (const metric of numericMetrics) {
        if (metric !== null) {
          expect(
            Number.isFinite(metric),
            `Stop "${stop.id}" produced non-finite suitability metric: ${String(metric)}`
          ).toBe(true);
        }
      }
    }
  });

  it('contains zero raw Unicode emojis across all prose strings on covered legs', () => {
    for (const { stop } of covered) {
      for (const prose of collectProseStrings(stop)) {
        expect(
          UNICODE_EMOJI_PATTERN.test(prose),
          `Stop "${stop.id}" contains forbidden Unicode emoji in: "${prose}"`
        ).toBe(false);
      }
    }
  });

  it('preserves critical Pacific Americas (Legs 1–4) vessel-fit, tidal range, bar hazard, and watermaker flags', () => {
    const byId = new Map(covered.map(({ stop }) => [stop.id, stop]));

    // Bahía del Sol: shifting bar + mooring-preferred -> CAUTION_TIDE_OR_SCOPE + requiresMooringOrSternTie
    const bahiaDelSol = byId.get('bahia-del-sol-el-salvador')!;
    expect(bahiaDelSol.shiftingBarHazard).toBe(true);
    expect(bahiaDelSol.mooringPolicy).toBe('mooring-preferred');
    const bahiaFit = evaluateAnchorageSuitability(bahiaDelSol);
    expect(bahiaFit.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(bahiaFit.requiresMooringOrSternTie).toBe(true);

    // Marina Ixtapa & Marina Mazatlán: seasonal shoaling entrances -> CAUTION_TIDE_OR_SCOPE while keeping depthFt >= 8
    const ixtapa = byId.get('marina-ixtapa-bailout')!;
    expect(ixtapa.depthFt).toBeGreaterThanOrEqual(8);
    expect(evaluateAnchorageSuitability(ixtapa).verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    const mazatlan = byId.get('marina-mazatlan-nuevo')!;
    expect(mazatlan.depthFt).toBeGreaterThanOrEqual(8);
    expect(evaluateAnchorageSuitability(mazatlan).verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    // Río Chagres: freshwater/brackish RO lockout
    const chagres = byId.get('rio-chagres-river-mouth')!;
    expect(chagres.isFreshwaterOrTurbid).toBe(true);
    expect(chagres.watermakerSafe).toBe(false);
    const chagresFit = evaluateAnchorageSuitability(chagres);
    expect(chagresFit.watermakerAllowed).toBe(false);
    expect(chagresFit.verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    // Pacific Panama 15+ ft spring tidal range stops
    for (const id of [
      'isla-otoque-panama',
      'isla-chapera-las-perlas',
      'isla-saboga-las-perlas',
      'isla-taboga-panama-bay',
    ]) {
      const stop = byId.get(id)!;
      expect(stop.tidalRangeFt, `Expected >= 15 ft tidalRangeFt on ${id}`).toBeGreaterThanOrEqual(
        15
      );
    }

    // Avalon Bay: mandatory mooring field
    const avalon = byId.get('avalon-bay-catalina')!;
    expect(avalon.mooringPolicy).toBe('mooring-only');
    const avalonFit = evaluateAnchorageSuitability(avalon);
    expect(avalonFit.verdict).toBe('MOORING_OR_STERN_TIE');
    expect(avalonFit.requiresMooringOrSternTie).toBe(true);
    expect(avalonFit.requiredChain5to1Ft).toBeNull();

    // Severe surf-beach stops trigger surf-beach caution
    for (const id of ['punta-lobos-todos-santos', 'bahia-tartar-puerto-escondido']) {
      const stop = byId.get(id)!;
      expect(stop.dinghyLandingType).toBe('surf-beach');
      expect(evaluateAnchorageSuitability(stop).verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    }
  });

  it('preserves critical Caribbean, Bahamas & Bermuda (Legs 5–7) vessel-fit, bridge-bypass, MPA, and Miami family stop invariants', () => {
    const byId = new Map(covered.map(({ stop }) => [stop.id, stop]));

    // South Hole Sound (Little Cayman): 4-5 ft inner barrier reef lagoon -> OUTER_ONLY_OR_DINGHY + 3D_COVE_FALLBACK
    const southHole = byId.get('south-hole-sound-little-cayman')!;
    expect(southHole.depthFt).toBeGreaterThanOrEqual(8);
    expect(southHole.innerBasinNoGo).toBe(true);
    expect(southHole.photoFallback).toBe('3D_COVE_FALLBACK');
    expect(southHole.imageUrl).toBeUndefined();
    expect(evaluateAnchorageSuitability(southHole).verdict).toBe('OUTER_ONLY_OR_DINGHY');

    // Boot Key Harbor (Marathon): 6.0 ft MLW bar + 2.0 ft tide + mooring-only -> CAUTION_TIDE_OR_SCOPE + requiresMooringOrSternTie
    const bootKey = byId.get('boot-key-harbor-marathon')!;
    expect(bootKey.depthFt).toBeGreaterThanOrEqual(8);
    expect(bootKey.controllingDepthMlwFt).toBe(6.0);
    expect(bootKey.tidalRangeFt).toBe(2.0);
    expect(bootKey.mooringPolicy).toBe('mooring-only');
    const bootKeyFit = evaluateAnchorageSuitability(bootKey);
    expect(bootKeyFit.verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    expect(bootKeyFit.requiresMooringOrSternTie).toBe(true);
    expect(bootKeyFit.requiredChain5to1Ft).toBeNull();

    // Little Harbour (Abacos): 5.5 ft MLW bar + 3.0 ft tide -> CAUTION_TIDE_OR_SCOPE while keeping depthFt >= 8
    const littleHarbour = byId.get('little-harbour-abacos')!;
    expect(littleHarbour.depthFt).toBeGreaterThanOrEqual(8);
    expect(littleHarbour.controllingDepthMlwFt).toBe(5.5);
    expect(littleHarbour.tidalRangeFt).toBe(3.0);
    expect(evaluateAnchorageSuitability(littleHarbour).verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    // Green Turtle Cay (White Sound): 7.0 ft MLW channel + 2.5 ft tide -> CAUTION_TIDE_OR_SCOPE while keeping depthFt >= 8
    const greenTurtle = byId.get('green-turtle-cay-abacos')!;
    expect(greenTurtle.depthFt).toBeGreaterThanOrEqual(8);
    expect(greenTurtle.controllingDepthMlwFt).toBe(7.0);
    expect(greenTurtle.tidalRangeFt).toBe(2.5);
    expect(evaluateAnchorageSuitability(greenTurtle).verdict).toBe('CAUTION_TIDE_OR_SCOPE');

    // Bermuda bridge-gated stops with unobstructed alternate approach -> CAUTION_TIDE_OR_SCOPE (never NO_GO)
    for (const id of ['ferry-reach-bermuda', 'elys-harbour-bermuda']) {
      const stop = byId.get(id)!;
      expect(stop.hasAlternateUnobstructedApproach).toBe(true);
      expect(stop.alternateApproachNote && stop.alternateApproachNote.length > 20).toBe(true);
      expect(evaluateAnchorageSuitability(stop).verdict).toBe('CAUTION_TIDE_OR_SCOPE');
    }

    // Seaflower Biosphere Reserve outer atolls: 3D_COVE_FALLBACK + Navy/Seaflower permit rules
    for (const id of [
      'albuquerque-cays-seaflower',
      'courtown-cays-bolivar',
      'roncador-bank-lee',
      'serranilla-bank-west-cay',
    ]) {
      const stop = byId.get(id)!;
      expect(stop.photoFallback).toBe('3D_COVE_FALLBACK');
      expect(stop.imageUrl).toBeUndefined();
      expect(stop.permitOrRestriction).toMatch(/seaflower/i);
      expect(stop.permitOrRestriction).toMatch(/navy|armada|dimar/i);
    }

    // Exuma Cays Land & Sea Park: strict No-Take + mooring-only
    for (const id of [
      'shroud-cay-north-exumas',
      'hawksbill-cay-exuma-park',
      'cambridge-cay-mooring-field',
    ]) {
      const stop = byId.get(id)!;
      expect(stop.mooringPolicy).toBe('mooring-only');
      expect(stop.permitOrRestriction).toMatch(/no-take/i);
      expect(stop.permitOrRestriction).toMatch(/exuma cays land & sea park|eclsp/i);
    }

    // No Name Harbor cross-route canonicalPlaceId
    const noName = byId.get('no-name-harbor-key-biscayne')!;
    expect(noName.canonicalPlaceId).toBe('no-name-harbor-key-biscayne');

    // Preserved Miami family stop (Liam & Felicity)
    const miami = byId.get('miami-brickell-liam-felicity')!;
    expect(miami.isFamilyDestination).toBe(true);
    expect(miami.imageUrl).toBe('/images/leg-6/miami-brickell-liam-felicity.jpg');
    expect(miami.imageCredit).toBe('Family Photo · Aboard S/V Sur La Mer');
    expect(miami.anchorageProfile).toBe('marina-hub');
    expect(miami.bottomType).toBe('slips-or-wall');

    // Iter 2 Exuma photo swap on Little Farmer's Cay
    const littleFarmers = byId.get('little-farmers-cay-exumas')!;
    expect(littleFarmers.imageUrl).toBe('/images/anchorages/leg-6/little-farmers-cay-exumas.jpg');
    expect(littleFarmers.imageCredit).toBe('James St. John · Wikimedia Commons (CC BY 2.0)');
  });
});

