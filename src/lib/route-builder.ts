import { COASTAL_LEG_GUIDE_MAP } from '@/data/coastal-legs';
import { LEG_LIGHT_ANCHORAGES } from '@/data/leg-light-anchorages';
import { CANONICAL_PORTS } from '@/data/ports';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  evaluateOpposingCurrentFuelRange,
  projectCurrentAlongBearing,
} from '@/lib/corridor-physics';
import { parseFormattedCoords } from '@/lib/globe-geojson';
import { formatDDM, MANDATORY_GPX_DISCLAIMER } from '@/lib/nautical-gpx';
import {
  computeTrueWindAngle,
  degreesToCompass,
  formatShortDate,
} from '@/lib/passage-planner';
import {
  getOptimalSailConfiguration,
  getPointOfSailName,
  interpolatePolarSpeed,
} from '@/lib/polar-math';
import { calculateBearing, calculateDistanceNM } from '@/lib/voyage-math';
import type {
  EvaluatedPassageConditions,
  SailorPassage,
} from '@/types/passages';
import type {
  CustomRouteSummary,
  PlannerAnchorage,
  RouteHopResult,
  RoutePresetId,
  RouteStopSchedule,
  WatchCategory,
} from '@/types/planner';
import type { CoastalLegGuide, LegAnchorageStop } from '@/types/ports';
import type { VesselEnvelope } from '@/types/yacht';

export interface RouteBuilderOptions {
  preserveOrder?: boolean;
  direction?: 'forward' | 'reverse';
  currentVector?: { uKts: number; vKts: number };
  defaultStartDate?: Date;
  vessel?: VesselEnvelope;
}

/**
 * Canonical shared physical Featured stop ID for each leg's 0 NM departure port.
 * Reusing Leg N-1's Featured boundary harbor ID on Leg N ensures crew hearts (votes)
 * and anchorage tips (notes) carry seamlessly across boundary ports (e.g., Bermuda, Horta).
 */
export const BOUNDARY_DEPARTURE_STOP_IDS: Record<number, string> = {
  1: 'santa-barbara-harbor',
  2: 'medano-bay-cabo',
  3: 'zihuatanejo-bay',
  4: 'golfo-dulce-golfito',
  5: 'cayos-holandeses',
  6: 'george-town-seven-mile',
  7: 'staniel-cay-thunderball-pigs',
  8: 'st-georges-harbour-town-cut',
  9: 'horta-marina-peter-cafe',
  10: 'gibraltar-ocean-village-rock',
  11: 'palma-de-mallorca-la-seu',
};

const TIER_PRIORITY: Record<PlannerAnchorage['tier'], number> = {
  featured: 0,
  light: 1,
  custom: 2,
};

const HARBOR_NAME_REGEX =
  /\b(harbor|harbour|marina|port|puerto|porto|canal|dockyard|quay)\b/i;

function inferFeaturedKind(stop: LegAnchorageStop): PlannerAnchorage['kind'] {
  if (HARBOR_NAME_REGEX.test(stop.name)) {
    return 'harbor';
  }
  return 'anchorage';
}

function featuredStopToPlanner(
  stop: LegAnchorageStop,
  legNumber: number,
  overrides?: Partial<PlannerAnchorage>
): PlannerAnchorage | null {
  const parsed = parseFormattedCoords(stop.formattedCoords);
  if (!parsed) {
    return null;
  }

  return {
    id: stop.id,
    legNumber,
    tier: 'featured',
    kind: inferFeaturedKind(stop),
    isDeparturePort: legNumber === 1 && stop.id === BOUNDARY_DEPARTURE_STOP_IDS[1],
    isBonusSideTrip: Boolean(stop.isBonusSideTrip),
    name: stop.name,
    shortName: stop.shortName,
    subtitle: stop.subtitle,
    lat: parsed.lat,
    lon: parsed.lon,
    formattedCoords: formatDDM(parsed.lat, parsed.lon),
    milepostNM: stop.milepostNM,
    zoneLabel: stop.zoneLabel,
    country: stop.country,
    depthFt: stop.depthFt,
    holding: stop.holding,
    shelterQuality: stop.shelterQuality,
    vhfChannel: stop.vhfChannel,
    recommendedStay: stop.recommendedStay,
    vibeBadge: stop.vibeBadge,
    imageUrl: stop.imageUrl,
    imageAlt: stop.imageAlt,
    imageCredit: stop.imageCredit,
    experienceStory: stop.experienceStory,
    thingsToDo: stop.thingsToDo,
    localFoodDrink: stop.localFoodDrink,
    dinghyAndLanding: stop.dinghyAndLanding,
    skipperTip: stop.skipperTip,
    portSlug: stop.portSlug,
    ...overrides,
  };
}

function buildDeparturePortStop(legNumber: number): PlannerAnchorage | null {
  if (legNumber < 2 || legNumber > 11) {
    return null;
  }

  const boundaryId = BOUNDARY_DEPARTURE_STOP_IDS[legNumber];
  const prevGuideId = `leg-${legNumber - 1}` as CoastalLegGuide['id'];
  const prevGuide = COASTAL_LEG_GUIDE_MAP[prevGuideId];
  const canonicalPort = CANONICAL_PORTS[legNumber - 1];

  const prevBoundaryStop = prevGuide?.stops.find((s) => s.id === boundaryId);
  if (prevBoundaryStop) {
    const converted = featuredStopToPlanner(prevBoundaryStop, legNumber, {
      id: boundaryId,
      legNumber,
      tier: 'featured',
      kind: 'harbor',
      isDeparturePort: true,
      isBonusSideTrip: false,
      milepostNM: 0,
      zoneLabel: 'Departure Port',
      portSlug: canonicalPort?.slug ?? prevBoundaryStop.portSlug,
    });
    if (converted) {
      return converted;
    }
  }

  if (!canonicalPort) {
    return null;
  }

  return {
    id: boundaryId || `port-${canonicalPort.slug}`,
    legNumber,
    tier: 'featured',
    kind: 'harbor',
    isDeparturePort: true,
    isBonusSideTrip: false,
    name: canonicalPort.name,
    shortName: canonicalPort.shortName,
    subtitle: `Leg ${legNumber} canonical departure harbor`,
    lat: canonicalPort.coordinates.lat,
    lon: canonicalPort.coordinates.lon,
    formattedCoords: formatDDM(
      canonicalPort.coordinates.lat,
      canonicalPort.coordinates.lon
    ),
    milepostNM: 0,
    zoneLabel: 'Departure Port',
    country: canonicalPort.region,
    recommendedStay: canonicalPort.recommendedStay,
    vibeBadge: 'Departure Port',
    portSlug: canonicalPort.slug,
  };
}

/**
 * Returns the complete, ordered anchorage catalog for a voyage leg (1..11):
 * - Auto-prepends the canonical 0 NM departure port on Legs 2–11 (sharing Leg N-1's Featured ID)
 * - Merges all 10 Featured photo-verified stops + 12–15+ Light stops/waypoints + crew Custom pins
 * - Deduplicates by ID and sorts deterministically by milepostNM
 */
export function getLegAnchorageCatalog(
  legNumber: number,
  customAnchorages: PlannerAnchorage[] = []
): PlannerAnchorage[] {
  if (!Number.isInteger(legNumber) || legNumber < 1 || legNumber > 11) {
    return [];
  }

  const guideId = `leg-${legNumber}` as CoastalLegGuide['id'];
  const guide = COASTAL_LEG_GUIDE_MAP[guideId];
  if (!guide) {
    return [];
  }

  const seenIds = new Set<string>();
  const merged: PlannerAnchorage[] = [];

  const pushUnique = (stop: PlannerAnchorage | null) => {
    if (!stop || seenIds.has(stop.id)) {
      return;
    }
    seenIds.add(stop.id);
    merged.push(stop);
  };

  // 1. Prepend 0 NM departure port for Legs 2–11
  if (legNumber >= 2) {
    pushUnique(buildDeparturePortStop(legNumber));
  }

  // 2. Featured stops from coastal-legs.ts (untouched source of truth)
  for (const stop of guide.stops) {
    pushUnique(featuredStopToPlanner(stop, legNumber));
  }

  // 3. Light-profile stops & offshore routing waypoints
  const lightSeeds = LEG_LIGHT_ANCHORAGES[guideId] || [];
  for (const seed of lightSeeds) {
    pushUnique({
      ...seed,
      legNumber,
      tier: 'light',
      formattedCoords: formatDDM(seed.lat, seed.lon),
    });
  }

  // 4. Crew custom pins for this leg
  for (const custom of customAnchorages) {
    if (custom.legNumber !== legNumber) {
      continue;
    }
    pushUnique({
      ...custom,
      tier: 'custom',
      formattedCoords:
        custom.formattedCoords || formatDDM(custom.lat, custom.lon),
    });
  }

  merged.sort((a, b) => {
    if (a.milepostNM !== b.milepostNM) {
      return a.milepostNM - b.milepostNM;
    }
    const depDiff = (a.isDeparturePort ? 0 : 1) - (b.isDeparturePort ? 0 : 1);
    if (depDiff !== 0) {
      return depDiff;
    }
    const tierDiff = TIER_PRIORITY[a.tier] - TIER_PRIORITY[b.tier];
    if (tierDiff !== 0) {
      return tierDiff;
    }
    return a.name.localeCompare(b.name);
  });

  return merged;
}

function findDefaultEndIndex(catalog: PlannerAnchorage[]): number {
  for (let i = catalog.length - 1; i >= 0; i -= 1) {
    const stop = catalog[i];
    if (stop.tier === 'featured' && !stop.isBonusSideTrip) {
      return i;
    }
  }
  for (let i = catalog.length - 1; i >= 0; i -= 1) {
    if (!catalog[i].isBonusSideTrip) {
      return i;
    }
  }
  return Math.max(0, catalog.length - 1);
}

/**
 * Generates a curated Point A → Point B stop selection and default anchor-night pacing
 * for `'classic'`, `'gunkhole'`, or `'express'` presets.
 * Safely defaults `endStopId` to the last non-bonus Featured stop and normalizes inverted start/end IDs.
 */
export function buildPresetSelection(
  catalog: PlannerAnchorage[],
  preset: RoutePresetId,
  startId?: string,
  endId?: string,
  options?: RouteBuilderOptions
): {
  startStopId: string;
  endStopId: string;
  selectedStopIds: string[];
  nightsByStop: Record<string, number>;
} {
  if (!catalog || catalog.length === 0) {
    return {
      startStopId: '',
      endStopId: '',
      selectedStopIds: [],
      nightsByStop: {},
    };
  }

  const preserveOrder =
    options?.preserveOrder === true || options?.direction === 'reverse';
  const defaultStartIdx =
    options?.direction === 'reverse' ? findDefaultEndIndex(catalog) : 0;
  const defaultEndIdx =
    options?.direction === 'reverse' ? 0 : findDefaultEndIndex(catalog);

  let startIdx = startId
    ? catalog.findIndex((s) => s.id === startId)
    : defaultStartIdx;
  if (startIdx < 0) {
    startIdx = defaultStartIdx;
  }

  let endIdx = endId
    ? catalog.findIndex((s) => s.id === endId)
    : defaultEndIdx;
  if (endIdx < 0) {
    endIdx = defaultEndIdx;
  }

  // Normalize inverted Point A / Point B selection unless preserveOrder/reverse is requested
  if (!preserveOrder && startIdx > endIdx) {
    const tmp = startIdx;
    startIdx = endIdx;
    endIdx = tmp;
  }

  const startStop = catalog[startIdx];
  const endStop = catalog[endIdx];
  const slice =
    startIdx <= endIdx
      ? catalog.slice(startIdx, endIdx + 1)
      : catalog.slice(endIdx, startIdx + 1).reverse();
  const selectedIds = new Set<string>([startStop.id, endStop.id]);

  if (preset === 'classic') {
    for (const stop of slice) {
      if (
        (stop.tier === 'featured' || stop.isFamilyDestination) &&
        !stop.isBonusSideTrip
      ) {
        selectedIds.add(stop.id);
      }
    }
  } else if (preset === 'gunkhole') {
    const catalogWaypoints = catalog.filter((s) => s.kind === 'waypoint');
    const minWpMp =
      catalogWaypoints.length >= 2
        ? Math.min(...catalogWaypoints.map((w) => w.milepostNM))
        : -1;
    const maxWpMp =
      catalogWaypoints.length >= 2
        ? Math.max(...catalogWaypoints.map((w) => w.milepostNM))
        : -1;
    const excludeBypassWaypoints =
      catalogWaypoints.length >= 2 &&
      catalog.some(
        (s) =>
          s.kind !== 'waypoint' &&
          !s.isBonusSideTrip &&
          s.milepostNM > minWpMp &&
          s.milepostNM < maxWpMp
      );

    for (const stop of slice) {
      if (stop.isBonusSideTrip) {
        continue;
      }
      if (excludeBypassWaypoints && stop.kind === 'waypoint') {
        continue;
      }
      selectedIds.add(stop.id);
    }
  } else {
    // 'express': direct fast push — use offshore routing waypoints when present,
    // plus at most 1–2 major coastal staging stops spaced every ~250–350 NM.
    const innerSlice = slice.slice(1, -1);
    const offshoreWaypoints = innerSlice.filter((s) => s.kind === 'waypoint');
    // Always include any data-driven mandatory corner (e.g., Cape St. Vincent / Sagres on Leg 9)
    const mandatoryCorners = innerSlice.filter(
      (s) => s.isMandatoryCorner || s.id === 'sagres-cape-st-vincent'
    );

    if (offshoreWaypoints.length > 0) {
      for (const wp of offshoreWaypoints) {
        selectedIds.add(wp.id);
      }
    } else {
      const spanNM = Math.abs(endStop.milepostNM - startStop.milepostNM);
      const targetSpacing = Math.max(220, spanNM / 3);
      let lastMilepost = startStop.milepostNM;
      let addedCount = 0;
      for (const stop of innerSlice) {
        if (stop.tier !== 'featured' || stop.isBonusSideTrip) {
          continue;
        }
        if (
          Math.abs(stop.milepostNM - lastMilepost) >= targetSpacing &&
          Math.abs(endStop.milepostNM - stop.milepostNM) >= 120 &&
          addedCount < 2
        ) {
          selectedIds.add(stop.id);
          lastMilepost = stop.milepostNM;
          addedCount += 1;
        }
      }
    }

    for (const corner of mandatoryCorners) {
      selectedIds.add(corner.id);
    }
  }

  const selectedStops = slice.filter((s) => selectedIds.has(s.id));
  const selectedStopIds = selectedStops.map((s) => s.id);
  const nightsByStop: Record<string, number> = {};

  for (let i = 0; i < selectedStops.length; i += 1) {
    const stop = selectedStops[i];
    if (
      i === 0 ||
      (!preserveOrder && stop.isDeparturePort) ||
      stop.kind === 'waypoint'
    ) {
      nightsByStop[stop.id] = 0;
    } else if (stop.isFamilyDestination) {
      nightsByStop[stop.id] = preset === 'express' ? 2 : 3;
    } else if (i === selectedStops.length - 1) {
      nightsByStop[stop.id] = preset === 'express' ? 2 : 3;
    } else if (preset === 'express') {
      nightsByStop[stop.id] = 1;
    } else if (preset === 'gunkhole') {
      nightsByStop[stop.id] = stop.tier === 'featured' ? 2 : 1;
    } else {
      nightsByStop[stop.id] = 2;
    }
  }

  return {
    startStopId: startStop.id,
    endStopId: endStop.id,
    selectedStopIds,
    nightsByStop,
  };
}

function clampNights(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return 0;
  }
  return Math.max(0, Math.min(14, Math.round(raw)));
}

function getDefaultPassageStartDate(passage: SailorPassage): Date {
  // Voyage begins Oct 2027 (monthIndex >= 9 -> 2027; Jan..Sep -> 2028)
  const year = passage.plannedMonthIndex >= 9 ? 2027 : 2028;
  return new Date(Date.UTC(year, passage.plannedMonthIndex, 1, 14, 0, 0));
}

function classifyWatchCategory(sailHours: number): WatchCategory {
  if (sailHours > 28) {
    return 'Multi-Day Watch';
  }
  if (sailHours > 10) {
    return 'Overnight';
  }
  return 'Day-Hop';
}

/**
 * Computes live per-hop distance, true bearing, TWA, J49 polar speed (0.86 offshore realism
 * with >= 4.6 kts motor-sail VMG floor), watch category, and rolling arrival/departure schedule.
 *
 * Safely filters unknown/stale stop IDs, deduplicates, sorts by catalog progression, and
 * guards against zero-distance hops, head-to-wind (TWA < 38°), and zero-wind calms.
 */
export function computeCustomRoute(
  passage: SailorPassage,
  catalog: PlannerAnchorage[],
  selectedStopIds: string[],
  nightsByStop: Record<string, number>,
  conditions: EvaluatedPassageConditions,
  startDate?: Date,
  options?: RouteBuilderOptions
): CustomRouteSummary {
  const effectiveStart =
    startDate ?? options?.defaultStartDate ?? getDefaultPassageStartDate(passage);
  const startMs = Number.isFinite(effectiveStart.getTime())
    ? effectiveStart.getTime()
    : Date.UTC(2027, 10, 1, 14, 0, 0);
  const startDateIso = new Date(startMs).toISOString();

  const indexMap = new Map<string, { stop: PlannerAnchorage; idx: number }>();
  catalog.forEach((stop, idx) => {
    if (!indexMap.has(stop.id)) {
      indexMap.set(stop.id, { stop, idx });
    }
  });

  const uniqueSelected = new Set<string>();
  const resolved: { stop: PlannerAnchorage; idx: number }[] = [];
  for (const id of selectedStopIds || []) {
    if (uniqueSelected.has(id)) {
      continue;
    }
    const found = indexMap.get(id);
    if (found) {
      uniqueSelected.add(id);
      resolved.push(found);
    }
  }

  const preserveOrder =
    options?.preserveOrder === true || options?.direction === 'reverse';
  if (!preserveOrder) {
    resolved.sort((a, b) => a.idx - b.idx);
  }
  const orderedStops = resolved.map((r) => r.stop);

  if (orderedStops.length < 2) {
    const singleSchedule: RouteStopSchedule[] =
      orderedStops.length === 1
        ? [
            {
              stop: orderedStops[0],
              nightsAtAnchor: 0,
              arriveIso: startDateIso,
              departIso: startDateIso,
              cumulativeNM: 0,
            },
          ]
        : [];
    return {
      legNumber: passage.legNumber,
      stops: orderedStops,
      schedule: singleSchedule,
      hops: [],
      totalNM: 0,
      totalSailHours: 0,
      totalSailDays: 0,
      totalAnchorNights: 0,
      totalTripDays: 0,
      seaPct: 0,
      anchorPct: 0,
      overnightCount: 0,
      multiDayCount: 0,
      avgSogKts: 0,
      startDateIso,
      estimatedArrivalIso: startDateIso,
    };
  }

  const windDirDeg = Number.isFinite(conditions.windDirDeg)
    ? conditions.windDirDeg
    : 0;
  const avgWindKts = Number.isFinite(conditions.avgWindKts)
    ? Math.max(0, conditions.avgWindKts)
    : 0;

  let cursorMs = startMs;
  let cumulativeNM = 0;

  const firstStop = orderedStops[0];
  const firstNights =
    firstStop.isDeparturePort || firstStop.kind === 'waypoint'
      ? 0
      : clampNights(nightsByStop[firstStop.id]);
  const firstDepartMs = cursorMs + firstNights * 24 * 3600_000;

  const schedule: RouteStopSchedule[] = [
    {
      stop: firstStop,
      nightsAtAnchor: firstNights,
      arriveIso: startDateIso,
      departIso: new Date(firstDepartMs).toISOString(),
      cumulativeNM: 0,
    },
  ];
  cursorMs = firstDepartMs;

  const hops: RouteHopResult[] = [];
  let totalAnchorNights = firstNights;

  for (let i = 0; i < orderedStops.length - 1; i += 1) {
    const from = orderedStops[i];
    const to = orderedStops[i + 1];
    const rawDist = calculateDistanceNM(from.lat, from.lon, to.lat, to.lon);

    const hopDepartIso = new Date(cursorMs).toISOString();
    let distanceNM = 0;
    let bearingDeg = 0;
    let compassDir = degreesToCompass(0);
    let twa = 0;
    let tack: RouteHopResult['tack'] = 'Head-to-Wind';
    let pointOfSail = getPointOfSailName(0);
    let sailPlan = 'At Anchor / Zero-Distance Shift';
    let polarSpeedKts = 0;
    let sogKts = 0;
    let sailHours = 0;
    let watchCategory: WatchCategory = 'Day-Hop';
    let isMotorSailFloor = false;
    let projectedCurrentKts: number | undefined;
    let fuelRangeWarning: string | undefined;
    let impassableAgainstCurrent: boolean | undefined;

    if (Number.isFinite(rawDist) && rawDist >= 0.05) {
      distanceNM = Number(rawDist.toFixed(1));
      const rawBearing = calculateBearing(from.lat, from.lon, to.lat, to.lon);
      bearingDeg = Number.isFinite(rawBearing)
        ? ((Math.round(rawBearing) % 360) + 360) % 360
        : 0;
      compassDir = degreesToCompass(bearingDeg);

      const windAngle = computeTrueWindAngle(bearingDeg, windDirDeg);
      twa = windAngle.twa;
      tack = windAngle.tack;
      pointOfSail = getPointOfSailName(twa);

      const isHeadwind = twa < 38;
      const isCalm = avgWindKts < 5;
      const effectivePolarTwa = isHeadwind ? 45 : twa;
      const rawPolar = interpolatePolarSpeed(effectivePolarTwa, avgWindKts);
      const adjustedPolar = isHeadwind ? rawPolar * 0.68 : rawPolar;
      polarSpeedKts = Number(Math.max(0, adjustedPolar).toFixed(1));

      if (options?.currentVector) {
        const motorCruiseKts = options.vessel?.cruisingMotorSpeedKts ?? 6.8;
        const sailStwKts = adjustedPolar * 0.86;
        const stwKts =
          isHeadwind || isCalm
            ? Math.max(sailStwKts, motorCruiseKts)
            : Math.max(sailStwKts, 4.6);
        projectedCurrentKts = projectCurrentAlongBearing(
          options.currentVector,
          bearingDeg
        );
        const rawSogKts = Number((stwKts + projectedCurrentKts).toFixed(2));
        isMotorSailFloor = isHeadwind || isCalm || sailStwKts < 4.6;

        if (rawSogKts <= 0.5) {
          sogKts = 0;
          sailHours = 0;
          impassableAgainstCurrent = true;
          fuelRangeWarning =
            'Opposing current exceeds hull speed — tidal gate required (TIDAL_GATE_REQUIRED)';
        } else {
          sogKts = rawSogKts;
          sailHours = Number((distanceNM / sogKts).toFixed(1));
          impassableAgainstCurrent = false;
          if (isHeadwind || isCalm || isMotorSailFloor) {
            const fuelVessel = options.vessel ?? SUR_LA_MER_ENVELOPE;
            const fuelEval = evaluateOpposingCurrentFuelRange(
              distanceNM,
              fuelVessel,
              projectedCurrentKts
            );
            if (fuelEval.exceedsRange || fuelEval.marginalHeadwayWarning) {
              fuelRangeWarning = fuelEval.warningMessage;
            }
          }
        }
      } else {
        const realisticSog = (adjustedPolar + passage.currentAssistKts) * 0.86;
        isMotorSailFloor = isHeadwind || isCalm || realisticSog < 4.6;
        sogKts = Number(Math.max(4.6, realisticSog).toFixed(1));
        sailHours = Number((distanceNM / sogKts).toFixed(1));
      }

      sailPlan = isHeadwind
        ? 'Motor-Sail / Reefed Main VMG'
        : isCalm
          ? 'Yanmar 75HP Motor-Cruise'
          : getOptimalSailConfiguration(twa, avgWindKts);

      watchCategory = classifyWatchCategory(sailHours);
    }

    cursorMs += sailHours * 3600_000;
    const hopArriveIso = new Date(cursorMs).toISOString();
    cumulativeNM = Number((cumulativeNM + distanceNM).toFixed(1));

    const hopResult: RouteHopResult = {
      fromStopId: from.id,
      toStopId: to.id,
      fromName: from.shortName || from.name,
      toName: to.shortName || to.name,
      distanceNM,
      bearingDeg,
      compassDir,
      twa,
      tack,
      pointOfSail,
      sailPlan,
      polarSpeedKts,
      sogKts,
      sailHours,
      watchCategory,
      isMotorSailFloor,
      departIso: hopDepartIso,
      arriveIso: hopArriveIso,
    };
    if (projectedCurrentKts !== undefined) {
      hopResult.projectedCurrentKts = projectedCurrentKts;
    }
    if (fuelRangeWarning !== undefined) {
      hopResult.fuelRangeWarning = fuelRangeWarning;
    }
    if (impassableAgainstCurrent !== undefined) {
      hopResult.impassableAgainstCurrent = impassableAgainstCurrent;
    }
    hops.push(hopResult);

    const nightsAtTo =
      to.kind === 'waypoint' ? 0 : clampNights(nightsByStop[to.id]);
    const nextDepartMs = cursorMs + nightsAtTo * 24 * 3600_000;
    totalAnchorNights += nightsAtTo;

    schedule.push({
      stop: to,
      nightsAtAnchor: nightsAtTo,
      arriveIso: hopArriveIso,
      departIso: new Date(nextDepartMs).toISOString(),
      cumulativeNM,
    });

    cursorMs = nextDepartMs;
  }

  const totalNM = Number(
    hops.reduce((sum, h) => sum + h.distanceNM, 0).toFixed(1)
  );
  const totalSailHours = Number(
    hops.reduce((sum, h) => sum + h.sailHours, 0).toFixed(1)
  );
  const totalSailDays = Number((totalSailHours / 24).toFixed(1));
  const totalTripDays = Number((totalSailDays + totalAnchorNights).toFixed(1));
  const totalHours = totalSailHours + totalAnchorNights * 24;
  const seaPct =
    totalHours > 0 ? Math.round((totalSailHours / totalHours) * 100) : 0;
  const anchorPct = totalHours > 0 ? 100 - seaPct : 0;
  const overnightCount = hops.filter(
    (h) => h.watchCategory === 'Overnight'
  ).length;
  const multiDayCount = hops.filter(
    (h) => h.watchCategory === 'Multi-Day Watch'
  ).length;
  const passableNM = hops
    .filter((h) => !h.impassableAgainstCurrent && h.sailHours > 0)
    .reduce((sum, h) => sum + h.distanceNM, 0);
  const avgSogKts =
    totalSailHours > 0
      ? Number((passableNM / totalSailHours).toFixed(1))
      : 0;

  return {
    legNumber: passage.legNumber,
    stops: orderedStops,
    schedule,
    hops,
    totalNM,
    totalSailHours,
    totalSailDays,
    totalAnchorNights,
    totalTripDays,
    seaPct,
    anchorPct,
    overnightCount,
    multiDayCount,
    avgSogKts,
    startDateIso,
    estimatedArrivalIso: new Date(cursorMs).toISOString(),
  };
}

/**
 * Formats a clean, printable / copyable plain-text Float Plan containing vessel details,
 * stop-by-stop DDM coordinates, hop bearings, watch categories, totals, and the mandatory
 * planning-only navigation disclaimer.
 */
export function buildFloatPlanText(
  passage: SailorPassage,
  summary: CustomRouteSummary
): string {
  const lines: string[] = [];
  const startLabel = formatShortDate(new Date(summary.startDateIso));
  const finishLabel = formatShortDate(new Date(summary.estimatedArrivalIso));

  lines.push('================================================================');
  lines.push('S/V Sur La Mer — Jeanneau Sun Odyssey 49 — Passage Float Plan');
  lines.push('================================================================');
  lines.push(
    `Leg ${passage.legNumber}: ${passage.fromName} → ${passage.toName}`
  );
  lines.push(
    `Window: ${passage.plannedWindowLabel} | Start: ${startLabel} → Est. Finish: ${finishLabel}`
  );
  lines.push(
    `Totals: ${summary.totalNM} NM | ${summary.totalSailHours}h (${summary.totalSailDays}d) underway | ${summary.totalAnchorNights} anchor nights | Avg SOG: ${summary.avgSogKts} kts`
  );
  lines.push(
    `Watches: ${summary.overnightCount} Overnight, ${summary.multiDayCount} Multi-Day Watch | Balance: ${summary.seaPct}% sea / ${summary.anchorPct}% anchor`
  );
  lines.push('');
  lines.push('WAYPOINTS & ANCHORAGE SCHEDULE');
  lines.push('----------------------------------------------------------------');

  summary.schedule.forEach((entry, idx) => {
    const ddm = formatDDM(entry.stop.lat, entry.stop.lon);
    const arrStr = formatShortDate(new Date(entry.arriveIso));
    const depthStr = entry.stop.depthFt ? `${entry.stop.depthFt} ft` : 'Offshore';
    const nightsStr =
      entry.stop.kind === 'waypoint'
        ? 'Turning WP'
        : `${entry.nightsAtAnchor}n anchor`;
    lines.push(
      `${String(idx + 1).padStart(2, '0')}. ${entry.stop.name} [${entry.stop.kind.toUpperCase()}]`
    );
    lines.push(
      `    Pos: ${ddm} | Cum: ${entry.cumulativeNM} NM | Depth: ${depthStr} | ETA: ${arrStr} (${nightsStr})`
    );
    if (entry.stop.shelterQuality) {
      lines.push(`    Shelter: ${entry.stop.shelterQuality}`);
    }
  });

  if (summary.hops.length > 0) {
    lines.push('');
    lines.push('HOP-BY-HOP ROUTING & WATCH PROFILE');
    lines.push('----------------------------------------------------------------');
    summary.hops.forEach((hop, idx) => {
      const brg = `${String(hop.bearingDeg).padStart(3, '0')}°T (${hop.compassDir})`;
      lines.push(
        `Hop ${idx + 1}: ${hop.fromName} → ${hop.toName} | ${hop.distanceNM} NM | ${brg} | ${hop.sailHours}h @ ${hop.sogKts} kts | TWA ${hop.twa}° (${hop.pointOfSail}) | [${hop.watchCategory}]`
      );
    });
  }

  lines.push('');
  lines.push('MANDATORY NAVIGATION DISCLAIMER');
  lines.push('----------------------------------------------------------------');
  lines.push(MANDATORY_GPX_DISCLAIMER);
  lines.push('================================================================');

  return lines.join('\n');
}
