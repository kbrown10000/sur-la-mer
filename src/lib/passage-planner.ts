import {
  interpolatePolarSpeed,
  getPointOfSailName,
  getOptimalSailConfiguration,
  estimateDailyPassageRunNM,
  calculateVesselHeelAngle,
} from '@/lib/polar-math';
import {
  EvaluatedPassageConditions,
  RhythmLegResult,
  SailorPassage,
  VoyageRhythmSummary,
} from '@/types/passages';

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const MONTH_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/**
 * Computes True Wind Angle (0..180 deg) and Tack given vessel course heading (0..360)
 * and meteorological wind direction ("wind blowing FROM" in degrees 0..360).
 */
export function computeTrueWindAngle(
  courseHeadingDeg: number,
  windFromDeg: number
): { twa: number; tack: 'Port' | 'Starboard' | 'Dead Downwind' | 'Head-to-Wind' } {
  const course = ((courseHeadingDeg % 360) + 360) % 360;
  const wind = ((windFromDeg % 360) + 360) % 360;
  // Signed relative angle in (-180, 180]: positive = wind from starboard side, negative = wind from port side
  let rel = ((wind - course + 540) % 360) - 180;
  if (rel === -180) rel = 180;

  const absTwa = Math.round(Math.abs(rel));
  if (absTwa <= 12) {
    return { twa: absTwa, tack: 'Head-to-Wind' };
  }
  if (absTwa >= 170) {
    return { twa: absTwa, tack: 'Dead Downwind' };
  }
  return {
    twa: absTwa,
    tack: rel > 0 ? 'Starboard' : 'Port',
  };
}

/**
 * Formats a compass degree (0..360) to 16-point cardinal label.
 */
export function degreesToCompass(deg: number): string {
  const dirs = [
    'N',
    'NNE',
    'NE',
    'ENE',
    'E',
    'ESE',
    'SE',
    'SSE',
    'S',
    'SSW',
    'SW',
    'WSW',
    'W',
    'WNW',
    'NW',
    'NNW',
  ];
  const norm = ((deg % 360) + 360) % 360;
  const idx = Math.round(norm / 22.5) % 16;
  return dirs[idx];
}

/**
 * Evaluates a passage for a specific calendar month (0..11), with optional
 * interactive wind-direction shift (degrees) and wind-speed delta (kts).
 */
export function evaluatePassageSeason(
  passage: SailorPassage,
  monthIndex: number,
  windShiftDeg: number = 0,
  windSpeedDeltaKts: number = 0
): EvaluatedPassageConditions {
  const m = ((Math.round(monthIndex) % 12) + 12) % 12;
  const clim = passage.monthly[m] ?? passage.monthly[0];

  const effectiveWindDeg = (((clim.windDirDeg + windShiftDeg) % 360) + 360) % 360;
  const effectiveWindMin = Math.max(4, Math.min(45, clim.windMinKts + windSpeedDeltaKts));
  const effectiveWindMax = Math.max(
    effectiveWindMin + 2,
    Math.min(50, clim.windMaxKts + windSpeedDeltaKts)
  );
  const avgWindKts = Number(((effectiveWindMin + effectiveWindMax) / 2).toFixed(1));

  const { twa, tack } = computeTrueWindAngle(passage.courseHeadingDeg, effectiveWindDeg);
  const pointOfSail = getPointOfSailName(twa);

  // If dead into the wind (<38°), realistic sailors tack at 45° or motor-sail (~5.5 kts VMG)
  const effectivePolarTwa = twa < 38 ? 45 : twa;
  const rawPolarSpeed = interpolatePolarSpeed(effectivePolarTwa, avgWindKts);
  const polarSpeedKts =
    twa < 38 ? Number(Math.max(4.6, rawPolarSpeed * 0.68).toFixed(1)) : Number(rawPolarSpeed.toFixed(1));

  const sogKts = Number(Math.max(3.8, polarSpeedKts + passage.currentAssistKts).toFixed(1));
  const dailyRunNM = estimateDailyPassageRunNM(polarSpeedKts, passage.currentAssistKts);
  // Real offshore averages run ~85% of theoretical polar over 24h (squalls, sail changes, coastal rounding)
  const effectiveDailyNM = Math.max(85, dailyRunNM * 0.86);
  const estimatedDays = Number((passage.totalNM / effectiveDailyNM).toFixed(1));

  const sailPlan = getOptimalSailConfiguration(twa, avgWindKts);
  const heelAngleDeg = calculateVesselHeelAngle(twa, avgWindKts);

  return {
    monthIndex: m,
    monthShort: MONTH_SHORT[m],
    monthFull: MONTH_FULL[m],
    windDirDeg: effectiveWindDeg,
    windDirLabel: windShiftDeg === 0 ? clim.windDirLabel : degreesToCompass(effectiveWindDeg),
    windMinKts: effectiveWindMin,
    windMaxKts: effectiveWindMax,
    avgWindKts,
    twa,
    tack,
    pointOfSail,
    polarSpeedKts,
    sogKts,
    dailyRunNM: Math.round(effectiveDailyNM),
    estimatedDays,
    sailPlan,
    heelAngleDeg,
    swellFt: clim.swellFt,
    stormRiskPct: clim.stormRiskPct,
    verdict: clim.verdict,
    seasonalNote: clim.seasonalNote,
    isOptimalMonth: passage.bestMonths.includes(m),
  };
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base.getTime());
  next.setUTCDate(next.getUTCDate() + Math.round(days));
  return next;
}

/**
 * Computes a loose, rolling "Duration & Time at Anchorage" voyage timeline.
 * Not a rigid schedule — gives sailors an intuitive feel for the sea-vs-anchor ratio
 * and flags seasonal storm windows if lingering drifts into hurricane peaks.
 */
export function calculateVoyageRhythm(
  passages: SailorPassage[],
  anchorDaysById: Record<string, number>,
  options: {
    /** Start date (defaults to Oct 28, 2027) */
    startDate?: Date;
    /** Target cruising average speed in knots (5.5..8.0, default 6.8) */
    avgSpeedKts?: number;
    /** Extra coastal anchorage nights on Pacific legs when gunkholing */
    pacificCoastalMode?: 'coastal-hops' | 'three-day-pushes';
  } = {}
): VoyageRhythmSummary {
  const startDate = options.startDate ?? new Date(Date.UTC(2027, 9, 28)); // Oct 28, 2027
  const avgSpeedKts = Math.max(4.5, Math.min(8.5, options.avgSpeedKts ?? 6.8));
  const pacificMode = options.pacificCoastalMode ?? 'coastal-hops';

  let cursor = new Date(startDate.getTime());
  let totalNM = 0;
  let totalSeaDays = 0;
  let totalAnchorDays = 0;
  const legs: RhythmLegResult[] = [];

  for (const p of passages) {
    const departDate = new Date(cursor.getTime());
    const departMonthIndex = departDate.getUTCMonth();

    // Sea days scale with chosen average cruising speed + current assist
    const effectiveSpeed = Math.max(4.2, avgSpeedKts + p.currentAssistKts * 0.6);
    const baseSeaDays = p.totalNM / (effectiveSpeed * 24);
    // In Pacific coastal-hops mode, add a little cushion for tucking into coves along the way
    const pacificHopSeaFactor =
      p.sector === 'pacific-coastal' && pacificMode === 'coastal-hops' ? 1.12 : 1.0;
    const seaDays = Number(Math.max(1.5, baseSeaDays * pacificHopSeaFactor).toFixed(1));

    const arriveDate = addDays(departDate, Math.ceil(seaDays));
    const arriveMonthIndex = arriveDate.getUTCMonth();

    const baseAnchor = anchorDaysById[p.id] ?? p.defaultAnchorDays;
    const coastalBonus =
      p.sector === 'pacific-coastal' && pacificMode === 'coastal-hops' ? 4 : 0;
    const anchorDays = Math.max(1, Math.round(baseAnchor + coastalBonus));

    const clim = p.monthly[departMonthIndex] ?? p.monthly[0];

    legs.push({
      passageId: p.id,
      legNumber: p.legNumber,
      shortTitle: p.shortTitle,
      sector: p.sector,
      seaDays,
      anchorDays,
      departDate,
      arriveDate,
      departMonthIndex,
      arriveMonthIndex,
      verdictAtDeparture: clim.verdict,
      stormRiskAtDeparture: clim.stormRiskPct,
    });

    totalNM += p.totalNM;
    totalSeaDays += seaDays;
    totalAnchorDays += anchorDays;

    cursor = addDays(arriveDate, anchorDays);
  }

  const roundedSea = Number(totalSeaDays.toFixed(1));
  const totalDays = Math.round(roundedSea + totalAnchorDays);
  const totalMonths = Number((totalDays / 30.4).toFixed(1));
  const pctAtAnchor = totalDays > 0 ? Math.round((totalAnchorDays / totalDays) * 100) : 0;
  const pctAtSea = 100 - pctAtAnchor;

  // Compute friendly sailor guardrails
  const guardrails: VoyageRhythmSummary['guardrails'] = [];

  const bajaLeg = legs.find((l) => l.passageId === 'sb-to-cabo');
  if (bajaLeg && (bajaLeg.departMonthIndex === 8 || (bajaLeg.departMonthIndex === 9 && bajaLeg.departDate.getUTCDate() < 20))) {
    guardrails.push({
      severity: 'warn',
      title: 'Early Baja Departure (Pacific Cyclone Tail)',
      detail:
        'Leaving Santa Barbara before Oct 20 risks late-season Eastern Pacific tropical storms off Cabo. Waiting until late Oct–Nov drops storm risk dramatically.',
    });
  }

  const atlanticLeg = legs.find((l) => l.passageId === 'bermuda-to-horta');
  if (atlanticLeg) {
    const m = atlanticLeg.departMonthIndex;
    if (m === 4 || (m === 5 && atlanticLeg.departDate.getUTCDate() <= 15)) {
      guardrails.push({
        severity: 'good',
        title: 'North Atlantic Sweet Spot Locked In',
        detail: `Departing Bermuda in ${MONTH_FULL[m]} threads the Azores High springboard cleanly before Atlantic hurricane season ramps up.`,
      });
    } else if (m >= 6 && m <= 9) {
      guardrails.push({
        severity: 'warn',
        title: 'Bermuda → Azores Drifted Into Hurricane Season',
        detail: `With this much lingering earlier, you hit Bermuda in ${MONTH_FULL[m]}. Either trim a few anchorage days in the Pacific/Caribbean, or plan to pause for a season and cross next May.`,
      });
    } else if (m >= 10 || m <= 2) {
      guardrails.push({
        severity: 'warn',
        title: 'Bermuda → Azores Drifted Into Winter Gale Season',
        detail: `Reaching Bermuda in ${MONTH_FULL[m]} lands squarely in North Atlantic winter gales—best to winter in the Caribbean or US East Coast and cross in May.`,
      });
    } else if (m === 3) {
      guardrails.push({
        severity: 'watch',
        title: 'Early Spring North Atlantic Crossing',
        detail: `Departing Bermuda in ${MONTH_FULL[m]} means colder water and stronger spring North Atlantic lows—waiting until May smooths the ride.`,
      });
    } else {
      guardrails.push({
        severity: 'watch',
        title: 'Late-June Atlantic Shoulder',
        detail:
          'Mid-to-late June is still workable with PredictWind routing, though watching early tropical waves off Cabo Verde becomes essential.',
      });
    }
  }

  const avoidLegs = legs.filter((l) => l.verdictAtDeparture === 'avoid');
  if (avoidLegs.length > 0 && guardrails.every((g) => g.severity !== 'warn')) {
    guardrails.push({
      severity: 'warn',
      title: `${avoidLegs.length} Leg(s) Slip Into Off-Season Weather`,
      detail: `Check ${avoidLegs.map((l) => l.shortTitle).join(', ')}—sliding anchor time slightly earlier keeps you in the trade-wind groove.`,
    });
  }

  if (guardrails.length === 0) {
    guardrails.push({
      severity: 'good',
      title: 'Clean Dual-Basin Weather Corridor',
      detail:
        'Your loose pace threads cleanly between the Eastern Pacific storm tail and the Atlantic hurricane peak while preserving plenty of hammock days at anchor.',
    });
  }

  return {
    legs,
    totalNM,
    totalSeaDays: roundedSea,
    totalAnchorDays,
    totalDays,
    totalMonths,
    pctAtAnchor,
    pctAtSea,
    startDate,
    finishDate: cursor,
    guardrails,
  };
}

export function formatShortDate(d: Date): string {
  const m = MONTH_SHORT[d.getUTCMonth()];
  const day = d.getUTCDate();
  const yr = String(d.getUTCFullYear()).slice(2);
  return `${m} ${day} '${yr}`;
}
