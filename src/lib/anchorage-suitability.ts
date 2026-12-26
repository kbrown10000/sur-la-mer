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

function toFiniteNumber(value?: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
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
  const draftFt = toFiniteNumber(envelope.draftFt) ?? SUR_LA_MER_ENVELOPE.draftFt;
  const effectiveDraftFloorFt = round2(
    input.isFreshwaterOrTurbid
      ? draftFt + FRESHWATER_DRAFT_MARGIN_FT
      : draftFt + COASTAL_DRAFT_MARGIN_FT
  );
  const loaFt = toFiniteNumber(envelope.loaFt) ?? SUR_LA_MER_ENVELOPE.loaFt;
  const beamFt = toFiniteNumber(envelope.beamFt) ?? SUR_LA_MER_ENVELOPE.beamFt;
  const operationalAirDraftFt =
    toFiniteNumber(envelope.operationalAirDraftFt) ??
    SUR_LA_MER_ENVELOPE.operationalAirDraftFt;
  const freshWaterCapacityLiters =
    toFiniteNumber(envelope.freshWaterCapacityLiters) ??
    SUR_LA_MER_ENVELOPE.freshWaterCapacityLiters;
  const safeChainLengthMeters = Math.max(
    0,
    toFiniteNumber(chainLengthMeters) ?? JEANNEAU_49_SPECS.chainLengthMeters
  );
  const chainCapacityFt = round2(safeChainLengthMeters * METERS_TO_FEET);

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

  const controllingDepthMlwFt = toFiniteNumber(input.controllingDepthMlwFt);
  const depthFt = toFiniteNumber(input.depthFt);
  const checkDepthMlwFt =
    controllingDepthMlwFt !== undefined ? controllingDepthMlwFt : depthFt;
  const tidalRangeFt = Math.max(0, toFiniteNumber(input.tidalRangeFt) ?? 0);
  const checkDepthMhwFt =
    checkDepthMlwFt !== undefined ? round2(checkDepthMlwFt + tidalRangeFt) : undefined;
  const minEntranceWidthFt = round2(beamFt + BEAM_CLEARANCE_MARGIN_FT);

  const airDraftLimitFt = toFiniteNumber(input.airDraftLimitFt);
  const entranceWidthFt = toFiniteNumber(input.entranceWidthFt);
  const maxLoaFt = toFiniteNumber(input.maxLoaFt);

  const keelMarginMlwFt =
    checkDepthMlwFt !== undefined ? round2(checkDepthMlwFt - draftFt) : null;
  const effectiveFloorMarginFt =
    checkDepthMlwFt !== undefined
      ? round2(checkDepthMlwFt - effectiveDraftFloorFt)
      : null;

  // Refinement 1: Mooring-only and wait-wall-only do not deploy bow chain rode
  const isChainNulled =
    input.mooringPolicy === 'mooring-only' || input.mooringPolicy === 'wait-wall-only';
  const finiteRangeDepths = Array.isArray(input.anchoringDepthRangeFt)
    ? input.anchoringDepthRangeFt
        .map((d) => toFiniteNumber(d))
        .filter((d): d is number => d !== undefined)
    : [];
  const maxAnchorDepth =
    finiteRangeDepths.length > 0 ? Math.max(...finiteRangeDepths) : depthFt;
  const highWaterDepthFt =
    maxAnchorDepth !== undefined ? round2(maxAnchorDepth + tidalRangeFt) : null;
  const effectiveChainWaterDepthFt =
    highWaterDepthFt !== null ? Math.max(0, highWaterDepthFt) : null;

  const requiredChain5to1Ft =
    !isChainNulled && effectiveChainWaterDepthFt !== null
      ? round2((effectiveChainWaterDepthFt + BOW_ROLLER_FREEBOARD_FT) * 5)
      : null;
  const requiredChain7to1Ft =
    !isChainNulled && effectiveChainWaterDepthFt !== null
      ? round2((effectiveChainWaterDepthFt + BOW_ROLLER_FREEBOARD_FT) * 7)
      : null;
  const chainScopePctOf80m =
    requiredChain5to1Ft !== null && chainCapacityFt > 0
      ? round1((requiredChain5to1Ft / chainCapacityFt) * 100)
      : null;

  const advisories: string[] = [];

  // Pre-evaluate individual physical / operational checks
  const isInnerBasinNoGo =
    input.innerBasinNoGo === true || input.mooringPolicy === 'outer-anchor-only';

  // Refinement 2: Use checkDepthMlwFt (controllingDepthMlwFt ?? depthFt) & rounded MHW in Rules 3a & 4a
  const isPermanentlySubDraft =
    checkDepthMhwFt !== undefined && checkDepthMhwFt < effectiveDraftFloorFt;

  const isTidalGateSubDraft =
    checkDepthMlwFt !== undefined &&
    checkDepthMhwFt !== undefined &&
    checkDepthMlwFt < effectiveDraftFloorFt &&
    checkDepthMhwFt >= effectiveDraftFloorFt;

  const isAirDraftBlocked =
    airDraftLimitFt !== undefined && airDraftLimitFt < operationalAirDraftFt;
  const isEntranceTooNarrow =
    entranceWidthFt !== undefined && entranceWidthFt < minEntranceWidthFt;
  const isLoaBlockedWithoutMooring =
    maxLoaFt !== undefined &&
    maxLoaFt < loaFt &&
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

  if (isPermanentlySubDraft && checkDepthMlwFt !== undefined && checkDepthMhwFt !== undefined) {
    advisories.push(
      `Controlling depth ${checkDepthMlwFt} ft MLW (${checkDepthMhwFt} ft MHW) falls below S/V Sur La Mer's ${effectiveDraftFloorFt} ft ${input.isFreshwaterOrTurbid ? 'freshwater' : 'coastal'} draft floor.`
    );
  } else if (isTidalGateSubDraft && checkDepthMlwFt !== undefined && checkDepthMhwFt !== undefined) {
    advisories.push(
      `Tidal gate: ${checkDepthMlwFt} ft MLW clears ${effectiveDraftFloorFt} ft floor only near high water (${checkDepthMhwFt} ft MHW) in calm conditions.`
    );
  } else if (isTightComfortDepth && checkDepthMlwFt !== undefined) {
    advisories.push(
      `Tight depth (${checkDepthMlwFt} ft MLW; ${keelMarginMlwFt} ft under ${draftFt} ft keel) — monitor tide and surge closely.`
    );
  }

  if (isShiftingBarHazard) {
    advisories.push(
      'Shifting / breaking entrance bar hazard — confirm local pilotage, swell state, and high-water slack before committing.'
    );
  }

  if (isUnbypassedAirDraftNoGo && airDraftLimitFt !== undefined) {
    advisories.push(
      `Overhead clearance ${airDraftLimitFt} ft blocks S/V Sur La Mer's ${operationalAirDraftFt} ft operational mast height.`
    );
  }

  if (isUnbypassedWidthNoGo && entranceWidthFt !== undefined) {
    advisories.push(
      `Entrance width ${entranceWidthFt} ft is narrower than S/V Sur La Mer's ${minEntranceWidthFt} ft minimum beam clearance.`
    );
  }

  if (isUnbypassedLoaNoGo && maxLoaFt !== undefined) {
    advisories.push(
      `Basin LOA limit (${maxLoaFt} ft) is shorter than S/V Sur La Mer (${loaFt} ft).`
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
        `5:1 scope at ${highWaterDepthFt} ft MHW requires ${requiredChain5to1Ft} ft of chain — exceeds ${safeChainLengthMeters} m (${chainCapacityFt} ft) primary chain capacity.`
      );
    } else {
      advisories.push(
        `5:1 scope at ${highWaterDepthFt} ft MHW uses ${requiredChain5to1Ft} ft (${chainScopePctOf80m}% of ${safeChainLengthMeters} m chain; 7:1 storm scope ${requiredChain7to1Ft} ft exceeds chain length).`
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
      'mooring-preferred': `Mooring field preferred; check local fees and LOA tier for ${loaFt} ft LOA.`,
      'stern-tie-required': 'Stern-tie to shore required alongside bow anchor to hold swing room.',
      'wait-wall-only': 'Canal / lock wait-wall staging — fenders and long lines required.',
    };
    const msg = policyText[input.mooringPolicy ?? ''];
    if (msg) advisories.push(msg);
    if (
      hasMooringAlternative(input.mooringPolicy) &&
      maxLoaFt !== undefined &&
      maxLoaFt < loaFt
    ) {
      advisories.push(
        `Standard buoy/quay LOA cap (${maxLoaFt} ft) requires yacht-rated overnight mooring for ${loaFt} ft LOA.`
      );
    }
  }

  if (!watermakerAllowed) {
    advisories.push(
      `RO Watermaker Disabled — top off ${freshWaterCapacityLiters} L tanks at dock (${input.isFreshwaterOrTurbid ? `freshwater/turbid basin; ${effectiveDraftFloorFt} ft FW draft floor` : 'port/water quality lockout'}).`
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
    (maxLoaFt !== undefined && maxLoaFt < loaFt)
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

function normalizeSeabedClause(raw: string): string {
  let s = raw.toLowerCase();

  // Strip cautionary / navigation parentheticals so avoidance notes do not override the seabed
  s = s.replace(
    /\(\s*(?:stay|anchor|strictly|avoid|respect|watch|clear|outside|or|plus|no anchoring|pre-book|enter|account|concession|moorings preferred|patchy|set |use |float |requires |day anchorage|strict |water drops|good holding|only in|50 overnight|draft|14 nm)[^)]*\)/g,
    ' '
  );

  // Strip non-seabed idioms, proper place names, and non-mooring navigation marks
  s = s.replace(/\brock-solid\b/g, ' ');
  s = s.replace(/\brock-cut\b/g, ' ');
  s = s.replace(/\brock\s+sound\b/g, ' ');
  s = s.replace(/\bstone\s+(?:island|breakwater)\b/g, ' ');
  s = s.replace(/\bswim\s+(?:buoys?|lines?|zone)\b/g, ' ');
  s = s.replace(/\bbuoyed\s+(?:fairway|channel)\b/g, ' ');
  s = s.replace(/\b(?:moat|fortress|bastion)\s+walls?\b/g, ' ');

  // Strip spatial landmark references ("outside marina entrance", "inside barrier reef", etc.)
  s = s.replace(
    /\boutside\s+(?:the\s+)?(?:[a-z0-9'’-]+\s+){0,4}?(?:wall|marina(?:\s+entrance)?|reef(?:\s+(?:shelf|edge|cut))?|kelp\s+fringe|coral(?:\s+swim\s+zone)?|posidonia(?:\s+seagrass)?|breakwater|jetties|jetty|entrance|channel|sandbar)\b/g,
    ' '
  );
  s = s.replace(/\bbehind\s+(?:the\s+)?(?:[a-z0-9'’-]+\s+){0,3}?(?:reef|breakwater)\b/g, ' ');
  s = s.replace(/\binside\s+(?:the\s+)?(?:[a-z0-9'’-]+\s+){0,4}?(?:barrier\s+reef|reef)\b/g, ' ');
  s = s.replace(/\binside\s+marina\s+[a-z0-9'’-]+(?:\s+[a-z0-9'’-]+){0,2}\b/g, ' ');
  s = s.replace(
    /\b(?:east|west|north|south)\s+of\s+(?:the\s+)?(?:[a-z0-9'’-]+\s+){0,5}?(?:marina(?:\s+breakwater)?|breakwater|pier)\b/g,
    ' '
  );
  s = s.replace(
    /\b(?:beneath|under)\s+(?:the\s+)?(?:[a-z0-9'’-]+\s+){0,5}?(?:marina\s+breakwater|breakwater|cliffs?)\b/g,
    ' '
  );
  s = s.replace(/\bnear\s+(?:the\s+)?(?:[a-z0-9'’-]+\s+){0,5}?pier\b/g, ' ');
  s = s.replace(/\boff\s+marina\s+[a-z0-9'’-]+\b/g, ' ');
  s = s.replace(/\bbaia\s+di\s+marina\s+[a-z0-9'’-]+\b/g, ' ');
  s = s.replace(/\bclear\s+of\s+[^,;.)]*?(?:reef|coral|fairway)\b/g, ' ');
  s = s.replace(/\b(?:avoid|respect)\s+[^,;.)]*?(?:posidonia|seagrass|coral|reef)\b/g, ' ');
  s = s.replace(/\bframed\s+by\s+[^,;.)]*?(?:limestone|cliffs?)\b/g, ' ');

  return s;
}

function classifySeabedClause(normalized: string): string | null {
  const hasMooring =
    /\bmoorings?\b|\beco-?buoys?\b|\bpark\s+buoys?\b|\bsteel\s+buoys?\b|\bbuoys?\s+only\b|\bballs?\b/.test(
      normalized
    );
  const hasSlipsOrWall =
    /\bslips?\b|\bdocks?\b|\bmarinas?\b|\bseawalls?\b|\bwall\b|\bquays?\b|\bwharf\b|\bwharves\b|\bberths?\b|\bmoorage\b|\bponton|\bpontoons?\b|\btie-?up\b/.test(
      normalized
    );
  const hasCoral = /\bcoral\b/.test(normalized);
  const hasReef = /\breef\b/.test(normalized);
  const hasSand = /\bsand(?:y)?\b/.test(normalized);
  const hasMud = /\bmud(?:dy)?\b|\bsilt\b/.test(normalized);
  const hasClay = /\bclay\b/.test(normalized);
  const hasMarl = /\bmarl\b/.test(normalized);
  const hasRock = /\brock(?:y)?\b|\bboulders?\b|\blimestone\s+shelf\b/.test(normalized);
  const hasKelp = /\bkelp\b/.test(normalized);
  const hasGravel = /\bgravel\b|\bshingle\b|\bpebble\b|\bstone\b/.test(normalized);
  const hasWeed = /\bweed\b|\bseagrass\b|\bgrass(?:y)?\b|\bposidonia\b/.test(normalized);

  if (hasMooring) {
    return 'Mooring';
  }
  if (hasSlipsOrWall) {
    return 'Slips / Wall';
  }
  if (hasCoral && hasSand) {
    return 'Coral Sand';
  }
  if (hasMud && hasClay) {
    return 'Mud / Clay';
  }
  if (hasSand && hasMud) {
    return 'Sand / Mud';
  }
  if (hasSand && hasMarl) {
    return 'Sand / Marl';
  }
  if (hasSand && hasRock && !hasKelp) {
    return 'Sand / Rock';
  }
  if (hasRock || hasKelp) {
    return 'Rock / Kelp';
  }
  if (hasSand) {
    return 'Sand';
  }
  if (hasCoral || hasReef) {
    return 'Coral / Reef';
  }
  if (hasClay) {
    return 'Clay';
  }
  if (hasMud || hasMarl) {
    return 'Mud';
  }
  if (hasGravel) {
    return 'Gravel';
  }
  if (hasWeed) {
    return 'Weed / Grass';
  }
  if (/\b(?:harbor|breakwater|full-service)\s+(?:basin|harbor)\b|\bbreakwater\s+harbor\b/.test(normalized)) {
    return 'Slips / Wall';
  }

  return null;
}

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

  // Evaluate the primary clause before secondary alternatives ("..., or slips at ...")
  const primaryClause = holding.split(/(?:\s*,\s*or\s+|\s+or\s+|\s*;\s*)/i)[0];
  const primaryLabel = classifySeabedClause(normalizeSeabedClause(primaryClause));
  if (primaryLabel) {
    return primaryLabel;
  }

  const fullLabel = classifySeabedClause(normalizeSeabedClause(holding));
  return fullLabel ?? 'Mixed / Chart';
}
