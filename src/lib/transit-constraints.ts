import {
  evaluateOpposingCurrentFuelRange,
  projectCurrentAlongPolyline,
} from '@/lib/corridor-physics';
import type {
  CorridorEdge,
  FeasibilityFinding,
  FeasibilityFindingCode,
  FeasibilityResult,
  FeasibilityVerdict,
  FindingSeverity,
  SeasonalGateWindow,
  WaterType,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export interface FeasibilityEvaluationOptions {
  direction?: 'forward' | 'reverse';
  /** Default: 0.5 ft for 'inland-canal', 1.0 ft otherwise */
  tideSafetyBufferFt?: number;
  /** Default: 0.75 ft for freshwater/inland (+0.15–0.20 ft buoyancy sinkage), 0.5 ft coastal */
  keelSafetyMarginFt?: number;
  /** Skip 4-gate seasonal checks (used in Stage 1 physical-feasibility graph pruning) */
  skipSeasonalGates?: boolean;
}

const VERDICT_RANK: Record<FeasibilityVerdict, number> = {
  PASS: 0,
  CAUTION: 1,
  CONDITIONAL_MAST_DOWN: 2,
  BLOCKED: 3,
};

const MAX_SEASONAL_SPAN_DAYS = 366;
const MS_PER_DAY = 24 * 3600_000;

export function isFreshwaterOrInland(waterType: WaterType): boolean {
  return (
    waterType === 'inland-canal' ||
    waterType === 'inland-river' ||
    waterType === 'freshwater-lake'
  );
}

/**
 * Deterministic verdict rollup precedence:
 * BLOCKED > CONDITIONAL_MAST_DOWN > CAUTION > PASS.
 * Findings with severity 'INFO' never downgrade 'PASS'.
 */
export function rollupVerdict(
  findings: ReadonlyArray<Pick<FeasibilityFinding, 'severity'>>
): FeasibilityVerdict {
  let verdict: FeasibilityVerdict = 'PASS';
  for (const finding of findings) {
    if (finding.severity === 'INFO') {
      continue;
    }
    const candidate: FeasibilityVerdict = finding.severity;
    if (VERDICT_RANK[candidate] > VERDICT_RANK[verdict]) {
      verdict = candidate;
    }
  }
  return verdict;
}

export function combineVerdicts(
  verdicts: ReadonlyArray<FeasibilityVerdict>
): FeasibilityVerdict {
  let combined: FeasibilityVerdict = 'PASS';
  for (const v of verdicts) {
    if (VERDICT_RANK[v] > VERDICT_RANK[combined]) {
      combined = v;
    }
  }
  return combined;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatUtcMmDd(date: Date): string {
  return `${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function formatUtcIsoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/**
 * Wrap-safe MM-DD interval check (naturally supports Dec 31 -> Jan 1 wrap and leap day 02-29).
 */
export function isMmDdInWindow(
  mmDd: string,
  startMmDd: string,
  endMmDd: string
): boolean {
  if (startMmDd <= endMmDd) {
    return mmDd >= startMmDd && mmDd <= endMmDd;
  }
  return mmDd >= startMmDd || mmDd <= endMmDd;
}

function mapGateTypeToFindingCode(
  gateType: SeasonalGateWindow['gateType']
): FeasibilityFindingCode {
  switch (gateType) {
    case 'pleasure-craft-locks':
      return 'LOCK_SEASON_CLOSED';
    case 'sea-ice-icebergs':
      return 'SEA_ICE_CLOSED';
    case 'scheduled-closure':
      return 'SCHEDULED_CLOSURE';
    case 'tropical-cyclone':
      return 'HURRICANE_PEAK_CAUTION';
  }
}

export function evaluateSeasonalGates(
  gates: SeasonalGateWindow[],
  transitStartDate: Date,
  transitEndDate: Date
): FeasibilityFinding[] {
  if (!gates || gates.length === 0) {
    return [];
  }
  const startMsRaw = transitStartDate.getTime();
  const endMsRaw = transitEndDate.getTime();
  if (!Number.isFinite(startMsRaw) || !Number.isFinite(endMsRaw)) {
    return [];
  }

  const orderedStart = startMsRaw <= endMsRaw ? transitStartDate : transitEndDate;
  const orderedEnd = startMsRaw <= endMsRaw ? transitEndDate : transitStartDate;

  const startUtcMidnight = Date.UTC(
    orderedStart.getUTCFullYear(),
    orderedStart.getUTCMonth(),
    orderedStart.getUTCDate()
  );
  const endUtcMidnight = Date.UTC(
    orderedEnd.getUTCFullYear(),
    orderedEnd.getUTCMonth(),
    orderedEnd.getUTCDate()
  );
  const totalDays = Math.min(
    MAX_SEASONAL_SPAN_DAYS,
    Math.max(1, Math.floor((endUtcMidnight - startUtcMidnight) / MS_PER_DAY) + 1)
  );

  // Precompute UTC date tuples once for all gates
  const daySamples: Array<{ mmDd: string; isoDate: string }> = [];
  for (let offset = 0; offset < totalDays; offset += 1) {
    const sample = new Date(startUtcMidnight + offset * MS_PER_DAY);
    daySamples.push({
      mmDd: formatUtcMmDd(sample),
      isoDate: formatUtcIsoDate(sample),
    });
  }

  const findings: FeasibilityFinding[] = [];

  for (const gate of gates) {
    let worstSeverity: 'BLOCKED' | 'CAUTION' | null = null;
    let matchedNote = '';
    let firstMatchedIso = '';

    const recordMatch = (
      severity: 'BLOCKED' | 'CAUTION',
      note: string,
      isoDate: string
    ) => {
      if (
        worstSeverity === null ||
        (worstSeverity === 'CAUTION' && severity === 'BLOCKED')
      ) {
        worstSeverity = severity;
        matchedNote = note;
        firstMatchedIso = isoDate;
      }
    };

    for (const day of daySamples) {
      if (gate.specificClosureIso) {
        const sc = gate.specificClosureIso;
        const scStart = sc.start.slice(0, 10);
        const scEnd = sc.end.slice(0, 10);
        if (day.isoDate >= scStart && day.isoDate <= scEnd) {
          recordMatch(sc.severity, sc.note, day.isoDate);
        }
      }

      for (const win of gate.windows) {
        if (isMmDdInWindow(day.mmDd, win.startMmDd, win.endMmDd)) {
          recordMatch(win.severity, win.note, day.isoDate);
        }
      }

      if (worstSeverity === 'BLOCKED') {
        break;
      }
    }

    if (worstSeverity !== null) {
      const code = mapGateTypeToFindingCode(gate.gateType);
      findings.push({
        code,
        severity: worstSeverity,
        isPhysicalBlock: false,
        limitingStructure: gate.label,
        requiredValue: `Open transit window (${gate.authority}, verified ${gate.lastVerifiedYear})`,
        vesselValue: `Transit date ${firstMatchedIso}`,
        message: `${gate.label}: ${matchedNote} (triggered on ${firstMatchedIso}; ${gate.authority}, verified ${gate.lastVerifiedYear}).`,
        mitigation:
          worstSeverity === 'BLOCKED'
            ? 'Adjust departure date or insert an upstream seasonal layover block until the gate reopens.'
            : 'Monitor official notices, weather routing, and seasonal lock operating days closely.',
      });
    }
  }

  return findings;
}

/**
 * Evaluates physical vessel envelope clearances, waterway rules, directional current / fuel range,
 * and 4-gate seasonal calendars for a single CorridorEdge transit.
 */
export function evaluateCorridorFeasibility(
  edge: CorridorEdge,
  vessel: VesselEnvelope,
  transitStartDate: Date,
  transitEndDate: Date,
  options?: FeasibilityEvaluationOptions
): FeasibilityResult {
  const findings: FeasibilityFinding[] = [];
  const constraints = edge.constraints;
  let mastUnstepRequired = false;

  const inlandFresh = isFreshwaterOrInland(edge.waterType);
  const keelMarginFt =
    options?.keelSafetyMarginFt ?? (inlandFresh ? 0.75 : 0.5);
  const tideBufferFt =
    options?.tideSafetyBufferFt ?? (edge.waterType === 'inland-canal' ? 0.5 : 1.0);

  // 1. Keel draft & shoaling gate
  if (constraints.minControllingDepthFt !== undefined) {
    const requiredDepthFt = Number((vessel.draftFt + keelMarginFt).toFixed(2));
    if (constraints.minControllingDepthFt < requiredDepthFt) {
      findings.push({
        code: 'DRAFT_BLOCKED',
        severity: 'BLOCKED',
        isPhysicalBlock: true,
        limitingStructure: constraints.limitingStructureName ?? edge.name,
        requiredValue: `${requiredDepthFt} ft (${vessel.draftFt} ft draft + ${keelMarginFt} ft margin)`,
        vesselValue: `${vessel.draftFt} ft draft`,
        message: `Controlling depth (${constraints.minControllingDepthFt} ft) is below required ${requiredDepthFt} ft (${vessel.draftFt} ft keel + ${keelMarginFt} ft ${inlandFresh ? 'freshwater/inland' : 'coastal'} safety margin).`,
        mitigation: 'Select a deeper offshore or ship-channel corridor.',
      });
    }
  }

  if (constraints.shoalingAdvisoryFt !== undefined) {
    if (constraints.shoalingAdvisoryFt < vessel.draftFt) {
      findings.push({
        code: 'DRAFT_SHOAL_BLOCKED',
        severity: 'BLOCKED',
        isPhysicalBlock: true,
        limitingStructure: constraints.limitingStructureName ?? edge.name,
        requiredValue: `> ${vessel.draftFt} ft MLW shoaling depth`,
        vesselValue: `${vessel.draftFt} ft draft`,
        message: `Chronic shoaling depth (${constraints.shoalingAdvisoryFt} ft MLW) is shallower than vessel draft (${vessel.draftFt} ft).`,
        mitigation: 'Route offshore around chronic shoaling stretches.',
      });
    } else {
      const shoalCautionMaxFt = Number((vessel.draftFt + 1.0).toFixed(2));
      if (constraints.shoalingAdvisoryFt <= shoalCautionMaxFt) {
        findings.push({
          code: 'DRAFT_SHOAL_CAUTION',
          severity: 'CAUTION',
          isPhysicalBlock: false,
          limitingStructure: constraints.limitingStructureName ?? edge.name,
          requiredValue: `> ${shoalCautionMaxFt.toFixed(2)} ft comfortable clearance`,
          vesselValue: `${vessel.draftFt} ft draft`,
          message: `Shoaling advisory (${constraints.shoalingAdvisoryFt} ft) leaves <= 1.0 ft under keel for ${vessel.draftFt} ft draft.`,
          mitigation: 'Transit on rising tide and check latest USACE/CHS survey depths.',
        });
      }
    }
  }

  // 2. Operational air draft gate
  if (constraints.maxFixedAirDraftFt !== undefined) {
    const requiredClearanceFt = Number(
      (vessel.airDraftFt + vessel.mastheadMarginFt + tideBufferFt).toFixed(2)
    );
    if (constraints.maxFixedAirDraftFt < requiredClearanceFt) {
      if (constraints.mastUnstepPermitted && vessel.mastUnsteppable) {
        if (
          vessel.unsteppedAirDraftFt === undefined ||
          !Number.isFinite(vessel.unsteppedAirDraftFt)
        ) {
          findings.push({
            code: 'AIR_DRAFT_BLOCKED',
            severity: 'BLOCKED',
            isPhysicalBlock: true,
            limitingStructure: constraints.limitingStructureName ?? edge.name,
            requiredValue: `<= ${constraints.maxFixedAirDraftFt} ft (explicit unsteppedAirDraftFt required)`,
            vesselValue: `${vessel.operationalAirDraftFt} ft mast-up; unstepped height unspecified`,
            message: `Fixed clearance (${constraints.maxFixedAirDraftFt} ft) requires mast unstepping, but vessel.unsteppedAirDraftFt is not explicitly defined.`,
            mitigation: 'Specify verified unsteppedAirDraftFt on VesselEnvelope or choose a mast-up corridor.',
          });
        } else {
          const unsteppedRequiredFt = Number(
            (vessel.unsteppedAirDraftFt + tideBufferFt).toFixed(2)
          );
          if (unsteppedRequiredFt <= constraints.maxFixedAirDraftFt) {
            mastUnstepRequired = true;
            const unstepHubs =
              constraints.unstepHubNodeIds && constraints.unstepHubNodeIds.length > 0
                ? constraints.unstepHubNodeIds.join(', ')
                : 'an approved mast-stepping yard';
            const restepHubs =
              constraints.restepHubNodeIds && constraints.restepHubNodeIds.length > 0
                ? constraints.restepHubNodeIds.join(', ')
                : 'the exit mast-stepping yard';

            findings.push({
              code: 'AIR_DRAFT_MAST_UNSTEP_REQUIRED',
              severity: 'CONDITIONAL_MAST_DOWN',
              isPhysicalBlock: false,
              limitingStructure: constraints.limitingStructureName ?? edge.name,
              requiredValue: `<= ${constraints.maxFixedAirDraftFt} ft fixed clearance`,
              vesselValue: `${vessel.operationalAirDraftFt} ft mast-up / ${vessel.unsteppedAirDraftFt} ft unstepped (+ ${tideBufferFt} ft buffer = ${unsteppedRequiredFt} ft)`,
              message: `Mast unstepping required: fixed clearance (${constraints.maxFixedAirDraftFt} ft) blocks ${requiredClearanceFt} ft operational air draft, but vessel clears unstepped (${unsteppedRequiredFt} ft).`,
              mitigation: `Unstep mast at ${unstepHubs}, transit mast-down, and restep at ${restepHubs}.`,
            });

            if (
              vessel.mastType === 'in-mast-furling' ||
              (vessel.unsteppedDeckOverhangFt ?? 0) > 6
            ) {
              const overhangNote =
                vessel.unsteppedDeckOverhangFt !== undefined
                  ? ` (~${vessel.unsteppedDeckOverhangFt} ft deck overhang on a ${vessel.loaFt} ft hull)`
                  : '';
              findings.push({
                code: 'MAST_FURLING_OVERHANG_WARNING',
                severity: 'CAUTION',
                isPhysicalBlock: false,
                limitingStructure: constraints.limitingStructureName ?? edge.name,
                vesselValue: `${vessel.mastType}${overhangNote}`,
                message: `Deck-carrying a heavy ${vessel.mastType} spar${overhangNote} increases unstepping cost and lock-wall overhang risk.`,
                mitigation: 'Consider professional crane rigging and commercial overland mast transport to the restepping yard.',
              });
            }

            if (
              constraints.highWaterAirDraftFt !== undefined &&
              unsteppedRequiredFt >= constraints.highWaterAirDraftFt
            ) {
              findings.push({
                code: 'AIR_DRAFT_HIGH_WATER_CAUTION',
                severity: 'CAUTION',
                isPhysicalBlock: false,
                limitingStructure: constraints.limitingStructureName ?? edge.name,
                requiredValue: `${constraints.highWaterAirDraftFt} ft high-water clearance`,
                vesselValue: `${vessel.unsteppedAirDraftFt} ft unstepped (+ ${tideBufferFt} ft buffer = ${unsteppedRequiredFt} ft)`,
                message: `High-water clearance (${constraints.highWaterAirDraftFt} ft) leaves less than ${tideBufferFt} ft net margin over unstepped height (${vessel.unsteppedAirDraftFt} ft).`,
                mitigation: 'Verify canal pool water level notices prior to transit and strip bimini/arch hardware if needed.',
              });
            }
          } else {
            findings.push({
              code: 'AIR_DRAFT_BLOCKED',
              severity: 'BLOCKED',
              isPhysicalBlock: true,
              limitingStructure: constraints.limitingStructureName ?? edge.name,
              requiredValue: `<= ${constraints.maxFixedAirDraftFt} ft fixed clearance`,
              vesselValue: `${unsteppedRequiredFt} ft even unstepped (${vessel.unsteppedAirDraftFt} ft + ${tideBufferFt} ft buffer)`,
              message: `Fixed clearance (${constraints.maxFixedAirDraftFt} ft) is too low even with mast unstepped (${unsteppedRequiredFt} ft required).`,
              mitigation: 'Select an alternate higher-clearance corridor.',
            });
          }
        }
      } else {
        findings.push({
          code: 'AIR_DRAFT_BLOCKED',
          severity: 'BLOCKED',
          isPhysicalBlock: true,
          limitingStructure: constraints.limitingStructureName ?? edge.name,
          requiredValue: `<= ${constraints.maxFixedAirDraftFt} ft fixed clearance`,
          vesselValue: `${requiredClearanceFt} ft (${vessel.airDraftFt} ft bare + ${vessel.mastheadMarginFt} ft gear + ${tideBufferFt} ft buffer)`,
          message: `Fixed vertical clearance (${constraints.maxFixedAirDraftFt} ft) blocks vessel operational air draft (${requiredClearanceFt} ft required; mast unstepping not permitted/available on this corridor).`,
          mitigation: 'Route offshore or choose a corridor with sufficient vertical clearance.',
        });
      }
    } else if (
      constraints.highWaterAirDraftFt !== undefined &&
      requiredClearanceFt >= constraints.highWaterAirDraftFt
    ) {
      findings.push({
        code: 'AIR_DRAFT_HIGH_WATER_CAUTION',
        severity: 'CAUTION',
        isPhysicalBlock: false,
        limitingStructure: constraints.limitingStructureName ?? edge.name,
        requiredValue: `${requiredClearanceFt.toFixed(1)} ft (high-water limit ${constraints.highWaterAirDraftFt.toFixed(1)} ft)`,
        vesselValue: `${(vessel.airDraftFt + vessel.mastheadMarginFt).toFixed(1)} ft operational air draft`,
        message: `High-water clearance (${constraints.highWaterAirDraftFt.toFixed(1)} ft) leaves less than ${tideBufferFt.toFixed(1)} ft margin for ${vessel.name} (${(vessel.airDraftFt + vessel.mastheadMarginFt).toFixed(1)} ft mast-up).`,
        mitigation: 'Verify current water levels before transit or wait for normal pool elevation.',
      });
    }
  }

  // 3. Dimensions (LOA / Beam) & Speed gates
  if (
    (constraints.maxLoaFt !== undefined && vessel.loaFt > constraints.maxLoaFt) ||
    (constraints.maxBeamFt !== undefined && vessel.beamFt > constraints.maxBeamFt)
  ) {
    const dimReasons: string[] = [];
    if (constraints.maxLoaFt !== undefined && vessel.loaFt > constraints.maxLoaFt) {
      dimReasons.push(`LOA ${vessel.loaFt} ft > ${constraints.maxLoaFt} ft max`);
    }
    if (constraints.maxBeamFt !== undefined && vessel.beamFt > constraints.maxBeamFt) {
      dimReasons.push(`Beam ${vessel.beamFt} ft > ${constraints.maxBeamFt} ft max`);
    }
    findings.push({
      code: 'BEAM_OR_LOA_BLOCKED',
      severity: 'BLOCKED',
      isPhysicalBlock: true,
      limitingStructure: constraints.limitingStructureName ?? edge.name,
      requiredValue: `Max LOA ${constraints.maxLoaFt ?? '—'} ft / Max Beam ${constraints.maxBeamFt ?? '—'} ft`,
      vesselValue: `LOA ${vessel.loaFt} ft / Beam ${vessel.beamFt} ft`,
      message: `Vessel dimensions exceed corridor limits: ${dimReasons.join('; ')}.`,
      mitigation: 'Select a corridor with larger lock/channel dimensions.',
    });
  }

  if (
    constraints.minRequiredMotorSpeedKts !== undefined &&
    vessel.cruisingMotorSpeedKts < constraints.minRequiredMotorSpeedKts
  ) {
    findings.push({
      code: 'MIN_SPEED_BLOCKED',
      severity: 'BLOCKED',
      isPhysicalBlock: true,
      limitingStructure: constraints.limitingStructureName ?? edge.name,
      requiredValue: `>= ${constraints.minRequiredMotorSpeedKts} kts sustained motor speed`,
      vesselValue: `${vessel.cruisingMotorSpeedKts} kts cruising motor speed`,
      message: `Vessel cruising motor speed (${vessel.cruisingMotorSpeedKts} kts) falls below minimum required speed (${constraints.minRequiredMotorSpeedKts} kts).`,
      mitigation: 'Requires tow assistance or higher sustained propulsion.',
    });
  }

  if (
    constraints.standardSpeedKts !== undefined &&
    vessel.maxSustainedMotorSpeedKts < constraints.standardSpeedKts
  ) {
    findings.push({
      code: 'STANDARD_SPEED_SURCHARGE',
      severity: 'INFO',
      isPhysicalBlock: false,
      limitingStructure: constraints.limitingStructureName ?? edge.name,
      requiredValue: `${constraints.standardSpeedKts} kts standard transit speed`,
      vesselValue: `${vessel.maxSustainedMotorSpeedKts} kts max sustained motor speed`,
      message: `Vessel max sustained speed (${vessel.maxSustainedMotorSpeedKts} kts) is below standard ${constraints.standardSpeedKts} kt threshold — slower-vessel scheduling/delay surcharge may apply.`,
      mitigation: 'Budget for canal delay tariff and confirm clean hull/propeller before transit.',
    });
  }

  // 4. Inland / freshwater watermaker advisory (INFO — never downgrades PASS)
  if (inlandFresh && !vessel.freshwaterWatermakerAllowed) {
    findings.push({
      code: 'WATERMAKER_INLAND_DISABLED',
      severity: 'INFO',
      isPhysicalBlock: false,
      message: `Freshwater/inland basin (${edge.waterType}): saltwater RO watermaker disabled to protect membranes from silt/pollutants.`,
      mitigation: 'Top up freshwater tanks at marina docks along the corridor.',
    });
  }

  // 5. Directional current, transit time & motor-dominated fuel range
  const direction = options?.direction ?? 'forward';
  const projectedCurrentKts = projectCurrentAlongPolyline(
    edge.currentVector,
    edge.waypoints,
    direction
  );
  const lockHours = constraints.lockTransitHoursEst ?? 0;
  const isMotorDominated =
    edge.style === 'canal-lock-transit' ||
    edge.style === 'inland-river' ||
    edge.style === 'tidal-estuary' ||
    edge.waterType === 'inland-canal' ||
    edge.waterType === 'inland-river' ||
    edge.waterType === 'tidal-estuary';

  let estimatedTransitHours: number;
  let effectiveFuelRangeNM: number | undefined;
  let tidalGateAlreadyEmitted = false;

  if (isMotorDominated) {
    const fuelEval = evaluateOpposingCurrentFuelRange(
      edge.distanceNM,
      vessel,
      projectedCurrentKts,
      {
        intermediateFuelStops: edge.intermediateFuelStops,
        tidalGateRequired: false,
      }
    );
    effectiveFuelRangeNM = fuelEval.effectiveRangeNM;
    const hasIntermediateFuelStops =
      Array.isArray(edge.intermediateFuelStops) &&
      edge.intermediateFuelStops.length > 0;

    for (const f of fuelEval.findings) {
      if (f.code === 'TIDAL_GATE_REQUIRED') {
        tidalGateAlreadyEmitted = true;
      }
      if (f.code === 'FUEL_RANGE_EXCEEDED' && hasIntermediateFuelStops) {
        findings.push({
          ...f,
          severity: 'INFO',
        });
      } else {
        findings.push(f);
      }
    }

    if (fuelEval.impassableAgainstCurrent || fuelEval.effectiveSogKts <= 0) {
      estimatedTransitHours = 0;
    } else {
      estimatedTransitHours = Number(
        (edge.distanceNM / fuelEval.effectiveSogKts + lockHours).toFixed(1)
      );
    }
  } else {
    const rawSpeed = Number(
      (vessel.cruisingMotorSpeedKts + projectedCurrentKts).toFixed(2)
    );
    if (rawSpeed <= 0.5) {
      effectiveFuelRangeNM = 0;
      estimatedTransitHours = 0;
      findings.push({
        code: 'CURRENT_EXCEEDS_HULL_SPEED',
        severity: 'BLOCKED',
        isPhysicalBlock: false,
        limitingStructure: constraints.limitingStructureName ?? edge.name,
        requiredValue: '> 0.5 kts positive SOG against current',
        vesselValue: `${vessel.cruisingMotorSpeedKts} kts cruising motor speed vs ${projectedCurrentKts.toFixed(1)} kts current (${rawSpeed.toFixed(2)} kts SOG)`,
        message: `Opposing current (${projectedCurrentKts.toFixed(1)} kts) reduces SOG to ${rawSpeed.toFixed(2)} kts (<= 0.5 kt threshold) — impassable against current; tidal gate required.`,
        mitigation: 'Wait for favorable tidal stream or slack water before attempting transit.',
      });
      if (!tidalGateAlreadyEmitted) {
        tidalGateAlreadyEmitted = true;
        findings.push({
          code: 'TIDAL_GATE_REQUIRED',
          severity: 'INFO',
          isPhysicalBlock: false,
          limitingStructure: constraints.limitingStructureName ?? edge.name,
          message: `Tidal gate timing required on ${edge.name} because opposing current (${projectedCurrentKts.toFixed(1)} kts) exceeds safe motoring headway.`,
          mitigation: 'Depart on favorable tidal stream or slack water.',
        });
      }
    } else {
      estimatedTransitHours = Number(
        (edge.distanceNM / rawSpeed + lockHours).toFixed(1)
      );
    }
  }

  if (constraints.tidalGateRequired && !tidalGateAlreadyEmitted) {
    findings.push({
      code: 'TIDAL_GATE_REQUIRED',
      severity: 'INFO',
      isPhysicalBlock: false,
      limitingStructure: constraints.limitingStructureName ?? edge.name,
      message: `Tidal gate timing required on ${edge.name} to avoid peak opposing tidal streams.`,
      mitigation: 'Time departure for favorable tidal stream or coastal slack margin.',
    });
  }

  // 6. 4-Gate Seasonal Calendar (when not skipped for Stage 1 physical pruning)
  const seasonalFindings = options?.skipSeasonalGates
    ? []
    : evaluateSeasonalGates(
        constraints.seasonalGates,
        transitStartDate,
        transitEndDate
      );
  findings.push(...seasonalFindings);

  const hasPhysicalBlock = findings.some(
    (f) => f.severity === 'BLOCKED' && f.isPhysicalBlock === true
  );
  const hasTemporalBlock = seasonalFindings.some(
    (f) => f.severity === 'BLOCKED'
  );
  const verdict = rollupVerdict(findings);

  return {
    edgeId: edge.id,
    verdict,
    hasPhysicalBlock,
    hasTemporalBlock,
    findings,
    mastUnstepRequired,
    estimatedTransitHours,
    effectiveFuelRangeNM,
  };
}
