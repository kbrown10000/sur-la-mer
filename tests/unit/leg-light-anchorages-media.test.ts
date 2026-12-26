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
 * - Wave 3B: + Legs 5–7 (Caribbean, Bahamas & Bermuda)
 * - Wave 3C: + Legs 8–11 (Azores, Madeira, Iberia, Med & Adriatic + 5 waypoints)
 */
const COVERED_LEGS = [1, 2, 3, 4] as const;

const EXPECTED_WAVE_COUNTS = {
  total: 57,
  withPhoto: 34,
  coveFallback: 23,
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

    const withPhoto = covered.filter(({ stop }) => Boolean(stop.imageUrl));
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
        expect(
          size,
          `Image "${stop.imageUrl}" exceeds 160 KB hard cap (${size} bytes)`
        ).toBeLessThanOrEqual(160_000);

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
});
