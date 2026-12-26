import { JEANNEAU_49_SPECS, SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import type {
  AnchorageProfile,
  AnchorageVesselFitMetadata,
  BottomType,
} from '@/types/anchorage-profile';
import type { VesselEnvelope } from '@/types/yacht';

const METERS_TO_FEET = 3.28084;
const BOW_ROLLER_FREEBOARD_FT = 5.0;
const COASTAL_DRAFT_MARGIN_FT = 0.5;
const FRESHWATER_DRAFT_MARGIN_FT = 0.75;
const BEAM_CLEARANCE_MARGIN_FT = 3.0;
const CHAIN_SCOPE_CAUTION_PCT = 85;
const COMFORT_DEPTH_FLOOR_FT = 10.0;

export type AnchorageFitVerdict =
  | 'OFFSHORE_WAYPOINT'
  | 'GOOD_FIT'
  | 'CAUTION_TIDE_OR_SCOPE'
  | 'MOORING_OR_STERN_TIE'
  | 'OUTER_ONLY_OR_DINGHY'
  | 'NO_GO_DRAFT_OR_BRIDGE';

export type AnchorageFitTone = 'neutral' | 'reef' | 'brass' | 'pelagic' | 'coral';

export interface AnchorageSuitabilityInput extends AnchorageVesselFitMetadata {
  kind?: 'anchorage' | 'harbor' | 'waypoint' | string;
  depthFt?: number;
}

export interface AnchorageSuitabilityVerdict {
  verdict: AnchorageFitVerdict;
  label: string;
  tone: AnchorageFitTone;
  effectiveDraftFloorFt: number;
  keelMarginMlwFt: number | null;
  effectiveFloorMarginFt: number | null;
  highWaterDepthFt: number | null;
  requiredChain5to1Ft: number | null;
  requiredChain7to1Ft: number | null;
  chainCapacityFt: number;
  chainScopePctOf80m: number | null;
  requiresMooringOrSternTie: boolean;
  watermakerAllowed: boolean;
  advisories: string[];
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function round1(value: number): number {
  return Number(value.toFixed(1));
}

function hasMooringAlternative(policy?: AnchorageVesselFitMetadata['mooringPolicy']): boolean {
  return (
    policy === 'mooring-only' ||
    policy === 'mooring-preferred' ||
    policy === 'stern-tie-required'
  );
}

/**
 * Pure deterministic vessel-fit engine evaluating any anchorage, minor harbor,
 * or waypoint against S/V Sur La Mer's exact dimensions, 80 m chain rode,
 * air draft, and watermaker salinity limits.
 */
export function evaluateAnchorageSuitability(
  input: AnchorageSuitabilityInput,
  envelope: VesselEnvelope = SUR_LA_MER_ENVELOPE,
  chainLengthMeters: number = JEANNEAU_49_SPECS.chainLengthMeters
): AnchorageSuitabilityVerdict {
  const draftFt = envelope.draftFt;
  const effectiveDraftFloorFt = round2(
    input.isFreshwaterOrTurbid
      ? draftFt + FRESHWATER_DRAFT_MARGIN_FT
      : draftFt + COASTAL_DRAFT_MARGIN_FT
  );
  const loaFt = envelope.loaFt;
  const beamFt = envelope.beamFt;
  const operationalAirDraftFt = envelope.operationalAirDraftFt;
  const chainCapacityFt = round2(chainLengthMeters * METERS_TO_FEET);

  const requiresMooringOrSternTie =
    input.mooringPolicy === 'mooring-only' ||
    input.mooringPolicy === 'mooring-preferred' ||
    input.mooringPolicy === 'stern-tie-required' ||
    input.mooringPolicy === 'wait-wall-only';

  const watermakerAllowed = !(
    input.watermakerSafe === false || input.isFreshwaterOrTurbid === true
  );

  // Rule 1: Offshore Waypoint — suppress cove depth & chain-scope math
  if (input.kind === 'waypoint' || input.anchorageProfile === 'offshore-waypoint') {
    return {
      verdict: 'OFFSHORE_WAYPOINT',
      label: 'Offshore Waypoint',
      tone: 'neutral',
      effectiveDraftFloorFt,
      keelMarginMlwFt: null,
      effectiveFloorMarginFt: null,
      highWaterDepthFt: null,
      requiredChain5to1Ft: null,
      requiredChain7to1Ft: null,
      chainCapacityFt,
      chainScopePctOf80m: null,
      requiresMooringOrSternTie: false,
      watermakerAllowed: true,
      advisories: [
        'Open-ocean routing / GRIB decision waypoint — no anchoring or harbor pilotage applies.',
      ],
    };
  }

  const checkDepthMlwFt =
    input.controllingDepthMlwFt !== undefined
      ? input.controllingDepthMlwFt
      : input.depthFt;
  const tidalRangeFt = input.tidalRangeFt ?? 0;

  const keelMarginMlwFt =
    checkDepthMlwFt !== undefined ? round2(checkDepthMlwFt - draftFt) : null;
  const effectiveFloorMarginFt =
    checkDepthMlwFt !== undefined
      ? round2(checkDepthMlwFt - effectiveDraftFloorFt)
      : null;

  // Refinement 1: Mooring-only and wait-wall-only do not deploy bow chain rode
  const isChainNulled =
    input.mooringPolicy === 'mooring-only' || input.mooringPolicy === 'wait-wall-only';
  const maxAnchorDepth = input.anchoringDepthRangeFt?.[1] ?? input.depthFt;
  const highWaterDepthFt =
    maxAnchorDepth !== undefined ? round2(maxAnchorDepth + tidalRangeFt) : null;

  const requiredChain5to1Ft =
    !isChainNulled && highWaterDepthFt !== null
      ? round2((highWaterDepthFt + BOW_ROLLER_FREEBOARD_FT) * 5)
      : null;
  const requiredChain7to1Ft =
    !isChainNulled && highWaterDepthFt !== null
      ? round2((highWaterDepthFt + BOW_ROLLER_FREEBOARD_FT) * 7)
      : null;
  const chainScopePctOf80m =
    requiredChain5to1Ft !== null && chainCapacityFt > 0
      ? round1((requiredChain5to1Ft / chainCapacityFt) * 100)
      : null;

  const advisories: string[] = [];

  // Pre-evaluate individual physical / operational checks
  const isInnerBasinNoGo =
    input.innerBasinNoGo === true || input.mooringPolicy === 'outer-anchor-only';

  // Refinement 2: Use checkDepthMlwFt (controllingDepthMlwFt ?? depthFt) in Rules 3a & 4a
  const isPermanentlySubDraft =
    checkDepthMlwFt !== undefined &&
    checkDepthMlwFt + tidalRangeFt < effectiveDraftFloorFt;

  const isTidalGateSubDraft =
    checkDepthMlwFt !== undefined &&
    checkDepthMlwFt < effectiveDraftFloorFt &&
    checkDepthMlwFt + tidalRangeFt >= effectiveDraftFloorFt;

  const isAirDraftBlocked =
    input.airDraftLimitFt !== undefined && input.airDraftLimitFt < operationalAirDraftFt;
  const isEntranceTooNarrow =
    input.entranceWidthFt !== undefined &&
    input.entranceWidthFt < beamFt + BEAM_CLEARANCE_MARGIN_FT;
  const isLoaBlockedWithoutMooring =
    input.maxLoaFt !== undefined &&
    input.maxLoaFt < loaFt &&
    !hasMooringAlternative(input.mooringPolicy);

  const hasAlternateBypass = input.hasAlternateUnobstructedApproach === true;

  const isUnbypassedAirDraftNoGo = isAirDraftBlocked && !hasAlternateBypass;
  const isUnbypassedWidthNoGo = isEntranceTooNarrow && !hasAlternateBypass;
  const isUnbypassedLoaNoGo = isLoaBlockedWithoutMooring && !hasAlternateBypass;

  // Refinement 3: Mirror airDraft, entranceWidth, and non-mooring maxLoa when bypassed
  const isBypassedApproachCaution =
    hasAlternateBypass &&
    (isAirDraftBlocked || isEntranceTooNarrow || isLoaBlockedWithoutMooring);

  const isShiftingBarHazard = input.shiftingBarHazard === true;

  const isChainScopeCaution =
    requiredChain5to1Ft !== null &&
    (requiredChain5to1Ft > chainCapacityFt ||
      (chainScopePctOf80m ?? 0) >= CHAIN_SCOPE_CAUTION_PCT);

  const isTightComfortDepth =
    checkDepthMlwFt !== undefined && checkDepthMlwFt < COMFORT_DEPTH_FLOOR_FT;

  const isTacticalApproachCaution =
    input.approachDifficulty === 'Tidal Gate' ||
    input.approachDifficulty === 'Slack-Water Pass' ||
    input.approachDifficulty === 'Pilotage Required';

  const isDinghyHazardCaution =
    input.dinghyLandingType === 'surf-beach' ||
    input.dinghyLandingType === 'crane-hoist';

  // Populate deterministic advisories
  if (isInnerBasinNoGo) {
    advisories.push(
      input.innerBasinNoGoReason ??
        'Inner basin or restricted zone is NO-GO for S/V Sur La Mer — anchor/stage outside and dinghy in.'
    );
  }

  if (isPermanentlySubDraft && checkDepthMlwFt !== undefined) {
    const mhwDepth = round2(checkDepthMlwFt + tidalRangeFt);
    advisories.push(
      `Controlling depth ${checkDepthMlwFt} ft MLW (${mhwDepth} ft MHW) falls below S/V Sur La Mer's ${effectiveDraftFloorFt} ft ${input.isFreshwaterOrTurbid ? 'freshwater' : 'coastal'} draft floor.`
    );
  } else if (isTidalGateSubDraft && checkDepthMlwFt !== undefined) {
    const mhwDepth = round2(checkDepthMlwFt + tidalRangeFt);
    advisories.push(
      `Tidal gate: ${checkDepthMlwFt} ft MLW clears ${effectiveDraftFloorFt} ft floor only near high water (${mhwDepth} ft MHW) in calm conditions.`
    );
  } else if (isTightComfortDepth && checkDepthMlwFt !== undefined) {
    advisories.push(
      `Tight depth (${checkDepthMlwFt} ft MLW; ${keelMarginMlwFt} ft under 7.08 ft keel) — monitor tide and surge closely.`
    );
  }

  if (isShiftingBarHazard) {
    advisories.push(
      'Shifting / breaking entrance bar hazard — confirm local pilotage, swell state, and high-water slack before committing.'
    );
  }

  if (isUnbypassedAirDraftNoGo && input.airDraftLimitFt !== undefined) {
    advisories.push(
      `Overhead clearance ${input.airDraftLimitFt} ft blocks S/V Sur La Mer's ${operationalAirDraftFt} ft operational mast height.`
    );
  }

  if (isUnbypassedWidthNoGo && input.entranceWidthFt !== undefined) {
    advisories.push(
      `Entrance width ${input.entranceWidthFt} ft is narrower than S/V Sur La Mer's ${(beamFt + BEAM_CLEARANCE_MARGIN_FT).toFixed(1)} ft minimum beam clearance.`
    );
  }

  if (isUnbypassedLoaNoGo && input.maxLoaFt !== undefined) {
    advisories.push(
      `Basin LOA limit (${input.maxLoaFt} ft) is shorter than S/V Sur La Mer (${loaFt} ft).`
    );
  }

  if (isBypassedApproachCaution) {
    advisories.push(
      input.alternateApproachNote ??
        'Secondary entrance is obstructed for S/V Sur La Mer — use the unobstructed primary approach only.'
    );
  }

  if (isChainScopeCaution && requiredChain5to1Ft !== null && highWaterDepthFt !== null) {
    if (requiredChain5to1Ft > chainCapacityFt) {
      advisories.push(
        `5:1 scope at ${highWaterDepthFt} ft MHW requires ${requiredChain5to1Ft} ft of chain — exceeds 80 m (${chainCapacityFt} ft) primary chain capacity.`
      );
    } else {
      advisories.push(
        `5:1 scope at ${highWaterDepthFt} ft MHW uses ${requiredChain5to1Ft} ft (${chainScopePctOf80m}% of 80 m chain; 7:1 storm scope ${requiredChain7to1Ft} ft exceeds chain length).`
      );
    }
  }

  if (isTacticalApproachCaution && input.approachDifficulty) {
    advisories.push(`Approach protocol: ${input.approachDifficulty}.`);
  }

  if (input.dinghyLandingType === 'crane-hoist') {
    advisories.push(
      'Dinghy landing requires electric gantry crane hoist with 3-point lifting bridle (no beach or floating dock).'
    );
  } else if (input.dinghyLandingType === 'surf-beach') {
    advisories.push(
      'Surf-beach dinghy landing hazard — assess shorebreak before launching inflatable tender.'
    );
  }

  if (requiresMooringOrSternTie) {
    const policyText: Record<string, string> = {
      'mooring-only': 'Mandatory mooring field — free anchoring prohibited or impractical.',
      'mooring-preferred': 'Mooring field preferred; check local fees and LOA tier for 49\'1".',
      'stern-tie-required': 'Stern-tie to shore required alongside bow anchor to hold swing room.',
      'wait-wall-only': 'Canal / lock wait-wall staging — fenders and long lines required.',
    };
    const msg = policyText[input.mooringPolicy ?? ''];
    if (msg) advisories.push(msg);
    if (input.maxLoaFt !== undefined && input.maxLoaFt < loaFt) {
      advisories.push(
        `Standard buoy/quay LOA cap (${input.maxLoaFt} ft) requires yacht-rated overnight mooring for ${loaFt} ft LOA.`
      );
    }
  }

  if (!watermakerAllowed) {
    advisories.push(
      `RO Watermaker Disabled — top off 700 L tanks at dock (${input.isFreshwaterOrTurbid ? `freshwater/turbid basin; ${effectiveDraftFloorFt} ft FW draft floor` : 'port/water quality lockout'}).`
    );
  }

  // Strict top-to-bottom priority precedence (Rules 2 -> 6)
  let verdict: AnchorageFitVerdict;
  let label: string;
  let tone: AnchorageFitTone;

  if (isInnerBasinNoGo) {
    // Rule 2
    verdict = 'OUTER_ONLY_OR_DINGHY';
    label = 'Outer Hook / Dinghy Only';
    tone = 'coral';
  } else if (
    isPermanentlySubDraft ||
    isUnbypassedAirDraftNoGo ||
    isUnbypassedWidthNoGo ||
    isUnbypassedLoaNoGo
  ) {
    // Rule 3
    verdict = 'NO_GO_DRAFT_OR_BRIDGE';
    label = 'No-Go: Draft / Clearance';
    tone = 'coral';
  } else if (
    isTidalGateSubDraft ||
    isShiftingBarHazard ||
    isBypassedApproachCaution ||
    isChainScopeCaution ||
    isTightComfortDepth ||
    isTacticalApproachCaution ||
    isDinghyHazardCaution
  ) {
    // Rule 4
    verdict = 'CAUTION_TIDE_OR_SCOPE';
    label = 'Caution: Tide / Scope / Gate';
    tone = 'brass';
  } else if (
    requiresMooringOrSternTie ||
    (input.maxLoaFt !== undefined && input.maxLoaFt < loaFt)
  ) {
    // Rule 5
    verdict = 'MOORING_OR_STERN_TIE';
    label = 'Mooring / Stern-Tie';
    tone = 'pelagic';
  } else {
    // Rule 6
    verdict = 'GOOD_FIT';
    label = 'Good Fit · Sur La Mer';
    tone = 'reef';
  }

  return {
    verdict,
    label,
    tone,
    effectiveDraftFloorFt,
    keelMarginMlwFt,
    effectiveFloorMarginFt,
    highWaterDepthFt,
    requiredChain5to1Ft,
    requiredChain7to1Ft,
    chainCapacityFt,
    chainScopePctOf80m,
    requiresMooringOrSternTie,
    watermakerAllowed,
    advisories,
  };
}

/**
 * Infer a canonical AnchorageProfile when an older or custom stop does not explicitly set one.
 */
export function inferAnchorageProfile(stop: {
  kind?: string;
  anchorageProfile?: AnchorageProfile;
}): AnchorageProfile {
  if (stop.anchorageProfile) {
    return stop.anchorageProfile;
  }
  if (stop.kind === 'waypoint') {
    return 'offshore-waypoint';
  }
  if (stop.kind === 'harbor') {
    return 'small-harbor';
  }
  return 'wild-cove';
}

const BOTTOM_TYPE_LABELS: Record<BottomType, string> = {
  sand: 'Sand',
  mud: 'Mud',
  'sand-mud': 'Sand / Mud',
  'coral-sand': 'Coral Sand',
  'rock-kelp': 'Rock / Kelp',
  clay: 'Clay',
  mooring: 'Mooring',
  'slips-or-wall': 'Slips / Wall',
};

/**
 * Extract a crisp seabed material label from structured `bottomType` or free-text `holding`
 * without ever emitting adjectives like "Good", "Clean", or "Temporary".
 */
export function extractBottomLabel(
  holding?: string,
  bottomType?: BottomType
): string {
  if (bottomType && BOTTOM_TYPE_LABELS[bottomType]) {
    return BOTTOM_TYPE_LABELS[bottomType];
  }
  if (!holding || !holding.trim()) {
    return 'Mixed / Chart';
  }

  const lower = holding.toLowerCase();

  if (/\bmooring|\bbuoy|\bballs?\b/.test(lower)) {
    return 'Mooring';
  }
  if (/\bslips?\b|\bdocks?\b|\bmarina\b|\bwall\b|\bquay\b|\bponton|\bpontoon/.test(lower)) {
    return 'Slips / Wall';
  }
  if (/\bcoral\b/.test(lower) && /\bsand\b/.test(lower)) {
    return 'Coral Sand';
  }
  if (/\bmud\b/.test(lower) && /\bclay\b/.test(lower)) {
    return 'Mud / Clay';
  }
  if (/\bsand\b/.test(lower) && /\bmud\b/.test(lower)) {
    return 'Sand / Mud';
  }
  if (/\bmarl\b/.test(lower) && /\bsand\b/.test(lower)) {
    return 'Sand / Marl';
  }
  if (/\brock\b|\bkelp\b/.test(lower)) {
    return 'Rock / Kelp';
  }
  if (/\bcoral\b|\breef\b/.test(lower)) {
    return 'Coral / Reef';
  }
  if (/\bclay\b/.test(lower)) {
    return 'Clay';
  }
  if (/\bmud\b|\bsilt\b|\bmarl\b/.test(lower)) {
    return 'Mud';
  }
  if (/\bsand\b/.test(lower)) {
    return 'Sand';
  }
  if (/\bgravel\b|\bshingle\b|\bpebble\b|\bstone\b/.test(lower)) {
    return 'Gravel';
  }
  if (/\bweed\b|\bgrass\b|\bposidonia\b/.test(lower)) {
    return 'Grass / Sand';
  }

  return 'Mixed / Chart';
}
