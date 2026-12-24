import { JEANNEAU_49_POLARS } from '@/data/yacht-specs';
import type { PolarMatrixRow } from '@/types/yacht';

export const POLAR_TWA_STEPS = [45, 60, 90, 120, 150, 180];
export const POLAR_TWS_STEPS = [10, 15, 20, 25];

/**
 * Normalizes any wind angle to 0–180 degrees (symmetric for port/starboard tack)
 */
export function normalizeTwa(rawTwa: number): number {
  let angle = Math.abs(rawTwa) % 360;
  if (angle > 180) {
    angle = 360 - angle;
  }
  return angle;
}

/**
 * Classifies a True Wind Angle (TWA) into its traditional Point of Sail designation
 */
export function getPointOfSailName(twa: number): string {
  const norm = normalizeTwa(twa);
  if (norm < 38) return 'In Irons (No-Go Zone)';
  if (norm <= 52) return 'Close-Hauled';
  if (norm <= 75) return 'Close Reach';
  if (norm <= 105) return 'Beam Reach';
  if (norm <= 135) return 'Broad Reach';
  if (norm <= 165) return 'Deep Broad Reach';
  return 'Dead Run';
}

/**
 * Returns boat speed for an exact grid intersection in the supplied polar matrix
 */
function getGridSpeed(
  polars: PolarMatrixRow[],
  twaIdx: number,
  twsIdx: number
): number {
  const row = polars[twaIdx];
  if (!row) return 0;
  switch (twsIdx) {
    case 0:
      return row.tws10;
    case 1:
      return row.tws15;
    case 2:
      return row.tws20;
    case 3:
      return row.tws25;
    default:
      return row.tws15;
  }
}

/**
 * Bilinear interpolation of expected boat speed in knots (Vb)
 * given True Wind Angle (TWA: 0–180°), True Wind Speed (TWS in knots),
 * and an optional vessel polar matrix (defaults to Jeanneau Sun Odyssey 49).
 */
export function interpolatePolarSpeed(
  twa: number,
  tws: number,
  polars: PolarMatrixRow[] = JEANNEAU_49_POLARS
): number {
  if (
    !polars ||
    polars.length === 0 ||
    !Number.isFinite(twa) ||
    !Number.isFinite(tws)
  ) {
    return 0;
  }

  const orderedPolars =
    polars === JEANNEAU_49_POLARS
      ? polars
      : [...polars].sort((a, b) => a.twa - b.twa);
  const twaSteps =
    polars === JEANNEAU_49_POLARS
      ? POLAR_TWA_STEPS
      : orderedPolars.map((row) => row.twa);
  const minPolarTwa = twaSteps[0];

  const normTwa = normalizeTwa(twa);

  // In the no-go zone (< 35 degrees), boat cannot generate lift
  if (normTwa < 35) {
    return 0;
  }
  if (normTwa < minPolarTwa) {
    // Ramp up from 35° to minimum polar TWA (45° for J49)
    const speedAtMinTwa = interpolatePolarSpeed(minPolarTwa, tws, orderedPolars);
    const span = minPolarTwa - 35;
    const fraction = (normTwa - 35) / span;
    return Number((speedAtMinTwa * fraction).toFixed(2));
  }

  // TWS handling: scale down below 10 kts, clamp with slight reef leveling above 25 kts
  if (tws <= 0) return 0;
  if (tws < 10) {
    const speedAt10 = interpolatePolarSpeed(normTwa, 10, orderedPolars);
    return Number((speedAt10 * (tws / 10)).toFixed(2));
  }

  const effectiveTws = Math.min(30, tws);
  // Locate TWA interval
  let twa0Idx = 0;
  if (normTwa >= twaSteps[twaSteps.length - 1]) {
    twa0Idx = twaSteps.length - 1;
  } else {
    for (let i = 0; i < twaSteps.length - 1; i++) {
      if (normTwa >= twaSteps[i] && normTwa <= twaSteps[i + 1]) {
        twa0Idx = i;
        break;
      }
    }
  }
  const twa1Idx = Math.min(twaSteps.length - 1, twa0Idx + 1);
  const twa0 = twaSteps[twa0Idx];
  const twa1 = twaSteps[twa1Idx];
  const tTwa = twa1 === twa0 ? 0 : (normTwa - twa0) / (twa1 - twa0);

  // Locate TWS interval
  let tws0Idx = 0;
  for (let j = 0; j < POLAR_TWS_STEPS.length - 1; j++) {
    if (effectiveTws >= POLAR_TWS_STEPS[j] && effectiveTws <= POLAR_TWS_STEPS[j + 1]) {
      tws0Idx = j;
      break;
    }
  }
  if (effectiveTws >= 25) {
    tws0Idx = POLAR_TWS_STEPS.length - 2;
  }
  const tws1Idx = tws0Idx + 1;
  const tws0 = POLAR_TWS_STEPS[tws0Idx];
  const tws1 = POLAR_TWS_STEPS[tws1Idx];
  const tTws = Math.min(1, Math.max(0, (effectiveTws - tws0) / (tws1 - tws0)));

  // 4 bounding corner speeds
  const q00 = getGridSpeed(orderedPolars, twa0Idx, tws0Idx);
  const q10 = getGridSpeed(orderedPolars, twa1Idx, tws0Idx);
  const q01 = getGridSpeed(orderedPolars, twa0Idx, tws1Idx);
  const q11 = getGridSpeed(orderedPolars, twa1Idx, tws1Idx);

  // Bilinear interpolation
  const speedAtTwa0 = q00 + tTws * (q01 - q00);
  const speedAtTwa1 = q10 + tTws * (q11 - q10);
  let finalSpeed = speedAtTwa0 + tTwa * (speedAtTwa1 - speedAtTwa0);

  // Heavy air (> 25 kts) reefing factor
  if (tws > 25) {
    const extraWind = tws - 25;
    // Boat speed plateaus or slightly decreases upwind due to heavy seas & reefing
    if (normTwa <= 60) {
      finalSpeed -= extraWind * 0.08;
    } else {
      finalSpeed += extraWind * 0.04; // slight downwind surfing boost
    }
  }

  return Number(Math.max(0, finalSpeed).toFixed(2));
}

/**
 * Returns tactical sail selection guidance based on TWA and TWS
 */
export function getOptimalSailConfiguration(twa: number, tws: number): string {
  const norm = normalizeTwa(twa);

  if (norm < 38) {
    return 'In Irons — Fall off to 45° or start Yanmar diesel';
  }

  if (tws >= 28) {
    return '2nd Reef Main + Furled Staysail (Heavy Air Mode)';
  }

  if (tws >= 20) {
    if (norm <= 60) {
      return '1st Reef Main + Furled 110% Genoa (Heeling Control)';
    }
    if (norm <= 110) {
      return '1st Reef Main + Working Genoa';
    }
    return '1st Reef Main + Poled Genoa';
  }

  if (norm <= 50) {
    return 'Full Main + Flat Sheeted 130% Genoa';
  }

  if (norm <= 75) {
    return 'Full Main + Cracked 130% Genoa';
  }

  if (norm <= 110) {
    if (tws < 14) {
      return 'Full Main + Code 0 Light Reacher';
    }
    return 'Full Main + 130% Genoa';
  }

  if (norm <= 155) {
    if (tws <= 18) {
      return 'Full Main + Asymmetrical Cruising Spinnaker in Sock';
    }
    return 'Full Main + Poled-Out Genoa';
  }

  // Dead run 156–180
  return 'Poled-Out Genoa + Prevented Mainsail (Wing-on-Wing)';
}

/**
 * Estimates 24-hour day run in Nautical Miles from boat speed and ocean current assist
 */
export function estimateDailyPassageRunNM(
  boatSpeedKts: number,
  currentAssistKts: number = 0
): number {
  const speedOverGround = Math.max(0, boatSpeedKts + currentAssistKts);
  return Number((speedOverGround * 24).toFixed(1));
}

/**
 * Calculates estimated heel angle in degrees for crew comfort metrics
 */
export function calculateVesselHeelAngle(twa: number, tws: number): number {
  const norm = normalizeTwa(twa);
  if (norm < 35 || tws <= 5) return 0;

  // Maximum heel on close-hauled (45°) and close reach (60°), minimal on dead run
  const angleFactor = Math.sin((norm * Math.PI) / 180);
  const upwindBias = norm <= 90 ? 1.4 : Math.max(0.2, (180 - norm) / 90);
  const heel = (tws / 25) * 18 * angleFactor * upwindBias;
  return Number(Math.min(32, Math.max(0, heel)).toFixed(1));
}
