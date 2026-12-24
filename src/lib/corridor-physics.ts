import { JEANNEAU_49_POLARS } from '@/data/yacht-specs';
import { interpolatePolarSpeed } from '@/lib/polar-math';
import { calculateBearing, calculateDistanceNM } from '@/lib/voyage-math';
import type { FeasibilityFinding } from '@/types/routing';
import type { PolarMatrixRow, VesselEnvelope } from '@/types/yacht';

export interface CurrentVector2D {
  uKts: number;
  vKts: number;
}

export interface OpposingCurrentFuelRangeResult {
  distanceNM: number;
  projectedCurrentKts: number;
  cruisingMotorSpeedKts: number;
  rawSogKts: number;
  effectiveSogKts: number;
  maxMotoringHours: number;
  effectiveRangeNM: number;
  exceedsRange: boolean;
  impassableAgainstCurrent: boolean;
  marginalHeadwayWarning: boolean;
  warningMessage?: string;
  findings: FeasibilityFinding[];
}

export interface DirectionalHopInput {
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  vessel: VesselEnvelope;
  windDirDeg: number;
  avgWindKts: number;
  currentVector?: CurrentVector2D;
  polars?: PolarMatrixRow[];
  intermediateFuelStops?: string[];
  tidalGateRequired?: boolean;
}

export interface DirectionalHopResult {
  distanceNM: number;
  bearingDeg: number;
  twa: number;
  isHeadwind: boolean;
  isCalm: boolean;
  polarSpeedKts: number;
  stwKts: number;
  projectedCurrentKts: number;
  rawSogKts: number;
  sogKts: number;
  transitHours: number;
  impassableAgainstCurrent: boolean;
  fuelRange: OpposingCurrentFuelRangeResult;
}

/**
 * Projects a 2D geographic current vector (uKts = east, vKts = north)
 * onto a vessel's true track bearing in degrees (0 = N, 90 = E, 180 = S, 270 = W).
 * Positive values indicate assisting current; negative values indicate opposing current.
 */
export function projectCurrentAlongBearing(
  current: CurrentVector2D | undefined,
  bearingDeg: number
): number {
  if (!current || !Number.isFinite(bearingDeg)) {
    return 0;
  }
  if (!Number.isFinite(current.uKts) || !Number.isFinite(current.vKts)) {
    return 0;
  }
  const rad = (bearingDeg * Math.PI) / 180;
  const alongTrackKts =
    current.uKts * Math.sin(rad) + current.vKts * Math.cos(rad);
  const rounded = Number(alongTrackKts.toFixed(2));
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Computes great-circle Haversine length of a GeoJSON [lon, lat][] polyline in nautical miles.
 */
export function computePolylineDistanceNM(
  waypoints: [number, number][]
): number {
  if (!waypoints || waypoints.length < 2) {
    return 0;
  }
  let totalNM = 0;
  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const [lon1, lat1] = waypoints[i];
    const [lon2, lat2] = waypoints[i + 1];
    if (
      !Number.isFinite(lat1) ||
      !Number.isFinite(lon1) ||
      !Number.isFinite(lat2) ||
      !Number.isFinite(lon2)
    ) {
      continue;
    }
    const seg = calculateDistanceNM(lat1, lon1, lat2, lon2);
    if (Number.isFinite(seg) && seg > 0) {
      totalNM += seg;
    }
  }
  return Number(totalNM.toFixed(1));
}

/**
 * Computes overall initial true bearing along a [lon, lat][] polyline in the requested direction.
 */
export function computePolylineBearingDeg(
  waypoints: [number, number][],
  direction: 'forward' | 'reverse' = 'forward'
): number {
  if (!waypoints || waypoints.length < 2) {
    return 0;
  }
  const first = direction === 'reverse' ? waypoints[waypoints.length - 1] : waypoints[0];
  const last = direction === 'reverse' ? waypoints[0] : waypoints[waypoints.length - 1];
  const bearing = calculateBearing(first[1], first[0], last[1], last[0]);
  if (!Number.isFinite(bearing)) {
    return 0;
  }
  return Number((((bearing % 360) + 360) % 360).toFixed(1));
}

/**
 * Computes the distance-weighted projected current along a multi-waypoint [lon, lat][] polyline
 * for a homogeneous per-edge current vector.
 */
export function projectCurrentAlongPolyline(
  current: CurrentVector2D | undefined,
  waypoints: [number, number][],
  direction: 'forward' | 'reverse' = 'forward'
): number {
  if (!current || !waypoints || waypoints.length < 2) {
    return 0;
  }
  const ordered = direction === 'reverse' ? [...waypoints].reverse() : waypoints;
  let weightedSum = 0;
  let totalWeight = 0;

  for (let i = 0; i < ordered.length - 1; i += 1) {
    const [lon1, lat1] = ordered[i];
    const [lon2, lat2] = ordered[i + 1];
    const segNM = calculateDistanceNM(lat1, lon1, lat2, lon2);
    if (!Number.isFinite(segNM) || segNM <= 0) {
      continue;
    }
    const bearing = calculateBearing(lat1, lon1, lat2, lon2);
    const proj = projectCurrentAlongBearing(current, bearing);
    weightedSum += proj * segNM;
    totalWeight += segNM;
  }

  if (totalWeight <= 0) {
    return 0;
  }
  const avg = Number((weightedSum / totalWeight).toFixed(2));
  return Object.is(avg, -0) ? 0 : avg;
}

/**
 * Evaluates motoring fuel range over ground against an opposing (or assisting) current
 * without any artificial 1.5 kt SOG floor:
 * - rawSogKts <= 0.5: impassable against current (effectiveSogKts = 0, effectiveRangeNM = 0),
 *   emits CURRENT_EXCEEDS_HULL_SPEED + TIDAL_GATE_REQUIRED.
 * - 0.5 < rawSogKts < 1.5: true reduced range with explicit marginal-headway / high-burn warning.
 * - rawSogKts >= 1.5: true effectiveRangeNM = (fuelUsableLiters / fuelBurnLph) * rawSogKts.
 */
export function evaluateOpposingCurrentFuelRange(
  distanceNM: number,
  vessel: VesselEnvelope,
  projectedCurrentKts: number,
  options?: {
    intermediateFuelStops?: string[];
    tidalGateRequired?: boolean;
  }
): OpposingCurrentFuelRangeResult {
  const safeDistance = Math.max(0, Number.isFinite(distanceNM) ? distanceNM : 0);
  const safeCurrent = Number.isFinite(projectedCurrentKts) ? projectedCurrentKts : 0;
  const cruiseSpeed = Math.max(0, vessel.cruisingMotorSpeedKts);
  const rawSogKts = Number((cruiseSpeed + safeCurrent).toFixed(2));
  const exactMaxHours =
    vessel.fuelBurnLph > 0 ? Math.max(0, vessel.fuelUsableLiters) / vessel.fuelBurnLph : 0;
  const maxMotoringHours = Number(exactMaxHours.toFixed(1));
  const findings: FeasibilityFinding[] = [];

  const fuelStopsNote =
    options?.intermediateFuelStops && options.intermediateFuelStops.length > 0
      ? `Plan refueling stops at: ${options.intermediateFuelStops.join(', ')}.`
      : 'Plan an intermediate diesel stop or wait for favorable current/wind.';

  if (rawSogKts <= 0.5) {
    const warningMessage = `Opposing current (${safeCurrent.toFixed(1)} kts) reduces motoring SOG to ${rawSogKts.toFixed(2)} kts (<= 0.5 kt threshold) — impassable against current; tidal gate required.`;
    findings.push({
      code: 'CURRENT_EXCEEDS_HULL_SPEED',
      severity: 'BLOCKED',
      isPhysicalBlock: false,
      requiredValue: '> 0.5 kts SOG',
      vesselValue: `${cruiseSpeed.toFixed(1)} kts motor + (${safeCurrent.toFixed(1)} kts current) = ${rawSogKts.toFixed(2)} kts`,
      message: warningMessage,
      mitigation: 'Wait for flood tide / slack water window or coastal back-eddy relief before transiting.',
    });
    findings.push({
      code: 'TIDAL_GATE_REQUIRED',
      severity: 'CAUTION',
      isPhysicalBlock: false,
      message: 'Tidal gate timing is mandatory to achieve safe forward headway against peak opposing stream.',
      mitigation: 'Depart on favorable tidal stream or slack water.',
    });

    return {
      distanceNM: safeDistance,
      projectedCurrentKts: safeCurrent,
      cruisingMotorSpeedKts: cruiseSpeed,
      rawSogKts,
      effectiveSogKts: 0,
      maxMotoringHours,
      effectiveRangeNM: 0,
      exceedsRange: true,
      impassableAgainstCurrent: true,
      marginalHeadwayWarning: false,
      warningMessage,
      findings,
    };
  }

  const effectiveSogKts = rawSogKts;
  const effectiveRangeNM = Number((exactMaxHours * effectiveSogKts).toFixed(1));
  const exceedsRange = safeDistance > effectiveRangeNM;
  const marginalHeadwayWarning = rawSogKts < 1.5;

  const warnings: string[] = [];

  if (marginalHeadwayWarning) {
    warnings.push(
      `Marginal headway / high fuel burn: motoring SOG drops to ${effectiveSogKts.toFixed(2)} kts against ${safeCurrent.toFixed(1)} kts opposing current (${effectiveRangeNM} NM effective range).`
    );
  }

  if (exceedsRange) {
    const rangeMsg = `Corridor distance (${safeDistance} NM) exceeds effective motoring range over ground (${effectiveRangeNM} NM at ${effectiveSogKts.toFixed(1)} kts SOG with ${vessel.fuelUsableLiters} L usable fuel).`;
    warnings.push(rangeMsg);
    findings.push({
      code: 'FUEL_RANGE_EXCEEDED',
      severity: 'CAUTION',
      isPhysicalBlock: false,
      requiredValue: `${safeDistance} NM range`,
      vesselValue: `${effectiveRangeNM} NM effective range`,
      message: rangeMsg,
      mitigation: fuelStopsNote,
    });
  }

  if (options?.tidalGateRequired) {
    findings.push({
      code: 'TIDAL_GATE_REQUIRED',
      severity: 'INFO',
      isPhysicalBlock: false,
      message: 'Tidal gate timing recommended along this corridor to avoid peak opposing current.',
      mitigation: 'Time transit with favorable tidal stream.',
    });
  }

  return {
    distanceNM: safeDistance,
    projectedCurrentKts: safeCurrent,
    cruisingMotorSpeedKts: cruiseSpeed,
    rawSogKts,
    effectiveSogKts,
    maxMotoringHours,
    effectiveRangeNM,
    exceedsRange,
    impassableAgainstCurrent: false,
    marginalHeadwayWarning,
    warningMessage: warnings.length > 0 ? warnings.join(' ') : undefined,
    findings,
  };
}

function computeSymmetricTwa(courseHeadingDeg: number, windFromDeg: number): number {
  let diff = ((windFromDeg - courseHeadingDeg) % 360 + 360) % 360;
  if (diff > 180) {
    diff = 360 - diff;
  }
  return Math.round(diff);
}

/**
 * Evaluates a single directional hop using STW-before-current physics,
 * 2D vector current projection, and opposing-current fuel-range checks.
 */
export function evaluateDirectionalHop(
  params: DirectionalHopInput
): DirectionalHopResult {
  const rawDist = calculateDistanceNM(
    params.fromLat,
    params.fromLon,
    params.toLat,
    params.toLon
  );
  const distanceNM =
    Number.isFinite(rawDist) && rawDist >= 0.05 ? Number(rawDist.toFixed(1)) : 0;

  if (distanceNM === 0) {
    const zeroFuel = evaluateOpposingCurrentFuelRange(0, params.vessel, 0, {
      intermediateFuelStops: params.intermediateFuelStops,
      tidalGateRequired: params.tidalGateRequired,
    });
    return {
      distanceNM: 0,
      bearingDeg: 0,
      twa: 0,
      isHeadwind: false,
      isCalm: true,
      polarSpeedKts: 0,
      stwKts: 0,
      projectedCurrentKts: 0,
      rawSogKts: 0,
      sogKts: 0,
      transitHours: 0,
      impassableAgainstCurrent: false,
      fuelRange: zeroFuel,
    };
  }

  const rawBearing = calculateBearing(
    params.fromLat,
    params.fromLon,
    params.toLat,
    params.toLon
  );
  const bearingDeg = Number.isFinite(rawBearing)
    ? ((Math.round(rawBearing) % 360) + 360) % 360
    : 0;

  const twa = computeSymmetricTwa(bearingDeg, params.windDirDeg);
  const avgWindKts = Math.max(0, Number.isFinite(params.avgWindKts) ? params.avgWindKts : 0);
  const isHeadwind = twa < 38;
  const isCalm = avgWindKts < 5;

  const effectivePolarTwa = isHeadwind ? 45 : twa;
  const rawPolar = interpolatePolarSpeed(
    effectivePolarTwa,
    avgWindKts,
    params.polars ?? JEANNEAU_49_POLARS
  );
  const adjustedPolar = isHeadwind ? rawPolar * 0.68 : rawPolar;
  const polarSpeedKts = Number(Math.max(0, adjustedPolar).toFixed(1));

  const motorCruiseKts = params.vessel.cruisingMotorSpeedKts;
  const sailStwKts = adjustedPolar * 0.86;
  const stwKts =
    isHeadwind || isCalm
      ? Math.max(sailStwKts, motorCruiseKts)
      : Math.max(sailStwKts, 4.6);

  const projectedCurrentKts = projectCurrentAlongBearing(
    params.currentVector,
    bearingDeg
  );
  const rawSogKts = Number((stwKts + projectedCurrentKts).toFixed(2));
  const impassableAgainstCurrent = rawSogKts <= 0.5;
  const sogKts = impassableAgainstCurrent ? 0 : rawSogKts;
  const transitHours = impassableAgainstCurrent
    ? 0
    : Number((distanceNM / sogKts).toFixed(1));

  const fuelRange = evaluateOpposingCurrentFuelRange(
    distanceNM,
    params.vessel,
    projectedCurrentKts,
    {
      intermediateFuelStops: params.intermediateFuelStops,
      tidalGateRequired: params.tidalGateRequired,
    }
  );

  return {
    distanceNM,
    bearingDeg,
    twa,
    isHeadwind,
    isCalm,
    polarSpeedKts,
    stwKts: Number(stwKts.toFixed(2)),
    projectedCurrentKts,
    rawSogKts,
    sogKts,
    transitHours,
    impassableAgainstCurrent,
    fuelRange,
  };
}
