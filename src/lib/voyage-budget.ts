import {
  BUDGET_RATE_DISCLAIMER,
  BUDGET_TARIFF_YEAR,
  CRUISING_PERMIT_AND_BOND_CATALOG,
  MAST_HANDLING_YARD_RATES,
  getLayoverMonthlyRatePerFt,
  getRegionalDieselRateUsdPerLiter,
  getRegionalMarinaSlipRatePerFt,
  getRegionalProvisioningMultiplier,
  type MastHandlingRateEntry,
} from '@/data/network/budget-rates';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import type { VoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import type { FuelLegStatus } from '@/lib/voyage-customizer';
import type {
  BudgetCategory,
  BudgetLineItem,
  CategoryBudgetTotals,
  LegBudgetRow,
  VoyageBudgetOptions,
  VoyageBudgetSummary,
} from '@/types/budget';
import type {
  CorridorEdge,
  NavNode,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export const DEFAULT_VOYAGE_BUDGET_OPTIONS: VoyageBudgetOptions = {
  crewCount: 4,
  marinaSharePct: 40,
  dailyFoodUsdPerPerson: 28,
  includeMastTrucking: false,
  waivePfRepatriationBond: false,
  contingencyPct: 10,
};

const ALL_BUDGET_CATEGORIES: readonly BudgetCategory[] = [
  'fuel',
  'tolls',
  'permits_bonds',
  'marina_slips',
  'layover_storage',
  'yard_mast',
  'provisioning',
  'contingency',
];

const FORBIDDEN_PROTO_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'tolocalestring',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Number(value.toFixed(2));
  return rounded === 0 ? 0 : rounded;
}

function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(value)));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Strictly sanitizes and clamps partial or untrusted VoyageBudgetOptions,
 * guarding against prototype-pollution keys and non-finite numeric values.
 */
export function sanitizeVoyageBudgetOptions(
  raw?: unknown
): VoyageBudgetOptions {
  if (!isPlainObject(raw)) {
    return { ...DEFAULT_VOYAGE_BUDGET_OPTIONS };
  }

  const readOwn = (key: string): unknown => {
    if (FORBIDDEN_PROTO_KEYS.has(key.toLowerCase()) || !Object.hasOwn(raw, key)) {
      return undefined;
    }
    return raw[key];
  };

  const rawIncludeTrucking = readOwn('includeMastTrucking');
  const rawWaivePf = readOwn('waivePfRepatriationBond');

  return {
    crewCount: clampInt(
      readOwn('crewCount'),
      1,
      8,
      DEFAULT_VOYAGE_BUDGET_OPTIONS.crewCount
    ),
    marinaSharePct: clampInt(
      readOwn('marinaSharePct'),
      0,
      100,
      DEFAULT_VOYAGE_BUDGET_OPTIONS.marinaSharePct
    ),
    dailyFoodUsdPerPerson: clampInt(
      readOwn('dailyFoodUsdPerPerson'),
      15,
      75,
      DEFAULT_VOYAGE_BUDGET_OPTIONS.dailyFoodUsdPerPerson
    ),
    includeMastTrucking:
      typeof rawIncludeTrucking === 'boolean'
        ? rawIncludeTrucking
        : DEFAULT_VOYAGE_BUDGET_OPTIONS.includeMastTrucking,
    waivePfRepatriationBond:
      typeof rawWaivePf === 'boolean'
        ? rawWaivePf
        : DEFAULT_VOYAGE_BUDGET_OPTIONS.waivePfRepatriationBond,
    contingencyPct: clampInt(
      readOwn('contingencyPct'),
      0,
      20,
      DEFAULT_VOYAGE_BUDGET_OPTIONS.contingencyPct
    ),
  };
}

/**
 * Returns true when the supplied budget options match DEFAULT_VOYAGE_BUDGET_OPTIONS
 * across all six configurable parameters.
 */
export function isDefaultBudgetOptions(
  options?: Partial<VoyageBudgetOptions> | null
): boolean {
  if (!options) return true;
  const sanitized = sanitizeVoyageBudgetOptions(options);
  return (
    sanitized.crewCount === DEFAULT_VOYAGE_BUDGET_OPTIONS.crewCount &&
    sanitized.marinaSharePct === DEFAULT_VOYAGE_BUDGET_OPTIONS.marinaSharePct &&
    sanitized.dailyFoodUsdPerPerson ===
      DEFAULT_VOYAGE_BUDGET_OPTIONS.dailyFoodUsdPerPerson &&
    sanitized.includeMastTrucking ===
      DEFAULT_VOYAGE_BUDGET_OPTIONS.includeMastTrucking &&
    sanitized.waivePfRepatriationBond ===
      DEFAULT_VOYAGE_BUDGET_OPTIONS.waivePfRepatriationBond &&
    sanitized.contingencyPct === DEFAULT_VOYAGE_BUDGET_OPTIONS.contingencyPct
  );
}

function createEmptyCategoryTotals(): Record<BudgetCategory, CategoryBudgetTotals> {
  return {
    fuel: { upfrontUsd: 0, refundableDepositUsd: 0, refundProcessingFeeUsd: 0, netUsd: 0 },
    tolls: { upfrontUsd: 0, refundableDepositUsd: 0, refundProcessingFeeUsd: 0, netUsd: 0 },
    permits_bonds: { upfrontUsd: 0, refundableDepositUsd: 0, refundProcessingFeeUsd: 0, netUsd: 0 },
    marina_slips: { upfrontUsd: 0, refundableDepositUsd: 0, refundProcessingFeeUsd: 0, netUsd: 0 },
    layover_storage: { upfrontUsd: 0, refundableDepositUsd: 0, refundProcessingFeeUsd: 0, netUsd: 0 },
    yard_mast: { upfrontUsd: 0, refundableDepositUsd: 0, refundProcessingFeeUsd: 0, netUsd: 0 },
    provisioning: { upfrontUsd: 0, refundableDepositUsd: 0, refundProcessingFeeUsd: 0, netUsd: 0 },
    contingency: { upfrontUsd: 0, refundableDepositUsd: 0, refundProcessingFeeUsd: 0, netUsd: 0 },
  };
}

function resolveMastHandlingRequirements(
  scenario: VoyageScenario,
  timeline: VoyageTimelineResult,
  vessel: VesselEnvelope,
  edgeMap: ReadonlyMap<string, CorridorEdge>
): MastHandlingRateEntry[] {
  const matchedEntries: MastHandlingRateEntry[] = [];
  const seenIds = new Set<string>();
  const opAirDraft = Number.isFinite(vessel.operationalAirDraftFt)
    ? vessel.operationalAirDraftFt
    : 67;

  const candidateEdgeIds = new Set<string>();
  for (const ref of scenario.corridorRefs) {
    candidateEdgeIds.add(ref.edgeId);
  }
  for (const leg of timeline.legs) {
    candidateEdgeIds.add(leg.edgeId);
  }

  for (const edgeId of candidateEdgeIds) {
    const edge = edgeMap.get(edgeId);
    const maxBridgeFt = edge?.constraints.maxFixedAirDraftFt;
    const needsUnstep =
      typeof maxBridgeFt === 'number' &&
      Number.isFinite(maxBridgeFt) &&
      opAirDraft > maxBridgeFt;

    if (!needsUnstep) continue;

    if (MAST_HANDLING_YARD_RATES.erieOswego.corridorIds.includes(edgeId)) {
      if (!seenIds.has(MAST_HANDLING_YARD_RATES.erieOswego.id)) {
        seenIds.add(MAST_HANDLING_YARD_RATES.erieOswego.id);
        matchedEntries.push(MAST_HANDLING_YARD_RATES.erieOswego);
      }
    } else if (
      MAST_HANDLING_YARD_RATES.greatLoopMobile.corridorIds.includes(edgeId)
    ) {
      if (!seenIds.has(MAST_HANDLING_YARD_RATES.greatLoopMobile.id)) {
        seenIds.add(MAST_HANDLING_YARD_RATES.greatLoopMobile.id);
        matchedEntries.push(MAST_HANDLING_YARD_RATES.greatLoopMobile);
      }
    }
  }

  if (matchedEntries.length === 0 && timeline.mastUnstepRequired) {
    matchedEntries.push(MAST_HANDLING_YARD_RATES.generic);
  }

  return matchedEntries;
}

/**
 * Pure deterministic Cruising Kitty, Voyage Budget & Per-Berth Cost Estimator.
 *
 * Composes official published canal/vignette tolls (`VoyageRegulatoryLedger`) and
 * stop-by-stop opposing-current fuel burn (`FuelLegStatus[]`) with 2026 regional
 * diesel tariffs, LOA-scaled transient slips vs anchor split, multi-month layover
 * storage, mast-handling yard fees, international permits & refundable bonds,
 * galley provisioning, and contingency reserve.
 */
export function computeVoyageBudget(
  scenario: VoyageScenario,
  timeline: VoyageTimelineResult,
  vessel: VesselEnvelope,
  ledger: VoyageRegulatoryLedger,
  fuelLedger: readonly FuelLegStatus[],
  rawOptions?: Partial<VoyageBudgetOptions>,
  nodeMap: ReadonlyMap<string, NavNode> = NAV_NODE_MAP,
  edgeMap: ReadonlyMap<string, CorridorEdge> = CORRIDOR_EDGE_MAP
): VoyageBudgetSummary {
  const options = sanitizeVoyageBudgetOptions(rawOptions);
  const safeLoaFt =
    Number.isFinite(vessel.loaFt) && vessel.loaFt > 0 ? vessel.loaFt : 49.08;

  const safeUnderwayDays =
    Number.isFinite(timeline.totalUnderwayDays) && timeline.totalUnderwayDays >= 0
      ? timeline.totalUnderwayDays
      : 0;
  const safeAnchorDays =
    Number.isFinite(timeline.totalAnchorDays) && timeline.totalAnchorDays >= 0
      ? timeline.totalAnchorDays
      : 0;
  const layoverDays =
    Number.isFinite(timeline.totalLayoverDays) && timeline.totalLayoverDays > 0
      ? Number(timeline.totalLayoverDays.toFixed(1))
      : 0;
  const activeCruisingDays = Math.max(
    1,
    Math.round(safeUnderwayDays + safeAnchorDays)
  );
  const totalElapsedDays =
    Number.isFinite(timeline.totalElapsedDays) && timeline.totalElapsedDays > 0
      ? Number(timeline.totalElapsedDays.toFixed(1))
      : Number((activeCruisingDays + layoverDays).toFixed(1));
  const safeTotalDistanceNM =
    Number.isFinite(timeline.totalDistanceNM) && timeline.totalDistanceNM > 0
      ? timeline.totalDistanceNM
      : 1;

  const fxRates = ledger.estimatedUsdSummary?.fxRatesUsed ?? {
    CAD: 0.72,
    EUR: 1.08,
  };
  const getFxToUsd = (currency: 'USD' | 'CAD' | 'EUR'): number => {
    if (currency === 'USD') return 1;
    const rate = fxRates[currency];
    return typeof rate === 'number' && Number.isFinite(rate) && rate > 0
      ? rate
      : currency === 'CAD'
        ? 0.72
        : 1.08;
  };

  const lineItems: BudgetLineItem[] = [];

  // -------------------------------------------------------------------------
  // 1. Official Published Canal & Vignette Tolls (from VoyageRegulatoryLedger)
  // -------------------------------------------------------------------------
  const legIndicesByEdgeId = new Map<string, number[]>();
  for (let i = 0; i < timeline.legs.length; i += 1) {
    const eid = timeline.legs[i].edgeId;
    const existing = legIndicesByEdgeId.get(eid);
    if (existing) {
      existing.push(i);
    } else {
      legIndicesByEdgeId.set(eid, [i]);
    }
  }

  const feeOccurrenceCounts = new Map<string, number>();
  const tollNetByLegArrayIndex = new Map<number, number>();

  for (const fee of ledger.feeItems) {
    const fx = getFxToUsd(fee.currency);
    const upfrontUsd = roundMoney(fee.upfrontCash * fx);
    const refundableDepositUsd = roundMoney(fee.refundableDepositAmount * fx);
    const refundProcessingFeeUsd = roundMoney(fee.refundProcessingFee * fx);
    const netUsd = roundMoney(
      upfrontUsd - refundableDepositUsd + refundProcessingFeeUsd
    );

    const occKey = `${fee.edgeId}\u0000${fee.feeId}`;
    const occurrence = feeOccurrenceCounts.get(occKey) ?? 0;
    feeOccurrenceCounts.set(occKey, occurrence + 1);
    const lineItemId =
      occurrence > 0
        ? `toll-${fee.edgeId}-${fee.feeId}-pass-${occurrence}`
        : `toll-${fee.edgeId}-${fee.feeId}`;

    const qtyLabel =
      fee.currency === 'USD'
        ? `${fee.quantity} ${fee.unit} (${fee.tariffVersion})`
        : `${fee.currency} ${fee.upfrontCash.toFixed(0)} @ ${fx.toFixed(2)} USD/${fee.currency} (${fee.tariffVersion})`;

    lineItems.push({
      id: lineItemId,
      category: 'tolls',
      label: fee.label,
      quantityLabel: qtyLabel,
      upfrontUsd,
      refundableDepositUsd,
      refundProcessingFeeUsd:
        refundProcessingFeeUsd > 0 ? refundProcessingFeeUsd : undefined,
      netUsd,
      source: 'published-tariff',
      notes: fee.notes,
    });

    if (timeline.legs.length > 0) {
      const matchingLegs = legIndicesByEdgeId.get(fee.edgeId);
      if (matchingLegs && matchingLegs.length > 0) {
        const targetLegIdx =
          matchingLegs[Math.min(occurrence, matchingLegs.length - 1)];
        tollNetByLegArrayIndex.set(
          targetLegIdx,
          roundMoney((tollNetByLegArrayIndex.get(targetLegIdx) ?? 0) + netUsd)
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. Per-Leg Fuel & Transient Marina Slips
  // -------------------------------------------------------------------------
  const fuelByLegIndex = new Map<number, FuelLegStatus>();
  for (const fl of fuelLedger) {
    fuelByLegIndex.set(fl.legIndex, fl);
  }

  // Track customs zones visited and which leg first enters each zone
  const originNode = nodeMap.get(scenario.originNodeId);
  const visitedZones = new Set<string>();
  const firstLegIndexByZone = new Map<string, number>();

  if (originNode?.customsZone) {
    visitedZones.add(originNode.customsZone);
  }
  for (let i = 0; i < timeline.legs.length; i += 1) {
    const leg = timeline.legs[i];
    const fromNode = nodeMap.get(leg.fromNodeId);
    const toNode = nodeMap.get(leg.toNodeId);
    if (fromNode?.customsZone) {
      visitedZones.add(fromNode.customsZone);
    }
    if (toNode?.customsZone) {
      visitedZones.add(toNode.customsZone);
      if (!firstLegIndexByZone.has(toNode.customsZone)) {
        firstLegIndexByZone.set(toNode.customsZone, i);
      }
    }
  }
  const enteredZonesFromBorder = new Set(
    ledger.clearances.map((c) => c.toCustomsZone)
  );

  // -------------------------------------------------------------------------
  // 3. International Cruising Permits & Refundable Bonds (Deduplicated vs Ledger)
  // -------------------------------------------------------------------------
  const permitNetByLegArrayIndex = new Map<number, number>();
  const hasFrenchPolynesiaBond = visitedZones.has('PF');

  for (const entry of CRUISING_PERMIT_AND_BOND_CATALOG) {
    if (!visitedZones.has(entry.customsZone)) {
      continue;
    }
    if (entry.requireBorderEntry && !enteredZonesFromBorder.has(entry.customsZone)) {
      continue;
    }
    if (entry.minLoaFt !== undefined && safeLoaFt < entry.minLoaFt) {
      continue;
    }
    // Dynamic prefix-based deduplication against official corridor ledger feeItems
    if (
      entry.dedupeFeeIdPrefix &&
      ledger.feeItems.some((f) => f.feeId.startsWith(entry.dedupeFeeIdPrefix!))
    ) {
      continue;
    }

    const fx = getFxToUsd(entry.currency);

    // French Polynesia repatriation bond with EU / VLS-TS waiver toggle
    if (entry.waivableByPfOption) {
      if (options.waivePfRepatriationBond) {
        lineItems.push({
          id: entry.id,
          category: 'permits_bonds',
          label: `${entry.label} (Waived — EU / VLS-TS)`,
          quantityLabel: `${options.crewCount} crew waived`,
          upfrontUsd: 0,
          refundableDepositUsd: 0,
          netUsd: 0,
          source: entry.source,
          notes: `${entry.notes} Waived via VLS-TS long-stay visa or EU passport exemption.`,
        });
      } else {
        const bondAmount = roundMoney(
          (entry.perCrewAmount ?? 0) * options.crewCount * fx
        );
        lineItems.push({
          id: entry.id,
          category: 'permits_bonds',
          label: entry.label,
          quantityLabel: `${options.crewCount} crew x $${(entry.perCrewAmount ?? 0).toLocaleString()} refundable`,
          upfrontUsd: bondAmount,
          refundableDepositUsd: bondAmount,
          netUsd: 0,
          source: entry.source,
          notes: entry.notes,
        });
      }
      continue;
    }

    const baseAmt =
      entry.smallVesselAmount !== undefined &&
      entry.smallVesselLoaCutoffFt !== undefined &&
      safeLoaFt <= entry.smallVesselLoaCutoffFt
        ? entry.smallVesselAmount
        : entry.vesselBaseAmount;
    const crewAmt = (entry.perCrewAmount ?? 0) * options.crewCount;
    const rawNativeTotal = baseAmt + crewAmt;
    const upfrontUsd = roundMoney(rawNativeTotal * fx);
    const refundableDepositUsd = entry.isRefundableDeposit ? upfrontUsd : 0;
    const netUsd = roundMoney(upfrontUsd - refundableDepositUsd);

    const qtyParts: string[] = [];
    if (baseAmt > 0) {
      qtyParts.push(
        entry.currency === 'EUR'
          ? `EUR ${baseAmt} @ ${fx.toFixed(2)}`
          : `1 vessel`
      );
    }
    if (entry.perCrewAmount && entry.perCrewAmount > 0) {
      qtyParts.push(`${options.crewCount} crew`);
    }

    lineItems.push({
      id: entry.id,
      category: 'permits_bonds',
      label: entry.label,
      quantityLabel: qtyParts.join(' + ') || '1 permit',
      upfrontUsd,
      refundableDepositUsd,
      netUsd,
      source: entry.source,
      notes: entry.notes,
    });

    const targetLegIdx = firstLegIndexByZone.get(entry.customsZone) ?? 0;
    if (timeline.legs.length > 0 && netUsd > 0) {
      permitNetByLegArrayIndex.set(
        targetLegIdx,
        roundMoney((permitNetByLegArrayIndex.get(targetLegIdx) ?? 0) + netUsd)
      );
    }
  }

  // Build leg breakdown while aggregating fuel, slips, and regional provisioning weight
  const legBreakdown: LegBudgetRow[] = [];
  let totalFuelLiters = 0;
  let totalFuelUsd = 0;
  let totalMarinaNights = 0;
  let totalAnchorNights = 0;
  let totalMarinaSlipUsd = 0;
  let weightedProvSum = 0;
  let weightedProvDays = 0;

  for (let i = 0; i < timeline.legs.length; i += 1) {
    const leg = timeline.legs[i];
    const fromNode = nodeMap.get(leg.fromNodeId);
    const toNode = nodeMap.get(leg.toNodeId);
    const fuelLeg = fuelByLegIndex.get(leg.legIndex);

    const fuelLiters =
      fuelLeg && Number.isFinite(fuelLeg.estimatedBurnLiters)
        ? Number(Math.max(0, fuelLeg.estimatedBurnLiters).toFixed(1))
        : 0;
    const fuelBasinId = toNode?.hasFuelDock
      ? toNode.basinId
      : (fromNode?.basinId ?? toNode?.basinId);
    const fuelNodeId = toNode?.hasFuelDock ? toNode.id : fromNode?.id;
    const fuelRateUsdPerL = getRegionalDieselRateUsdPerLiter(
      fuelBasinId,
      fuelNodeId
    );
    const fuelUsd = roundMoney(fuelLiters * fuelRateUsdPerL);

    const destNights =
      Number.isFinite(leg.anchorNightsAtDest) && leg.anchorNightsAtDest > 0
        ? Math.round(leg.anchorNightsAtDest)
        : 0;
    const interNights =
      typeof leg.intermediateAnchorNights === 'number' &&
      Number.isFinite(leg.intermediateAnchorNights) &&
      leg.intermediateAnchorNights > 0
        ? Math.round(leg.intermediateAnchorNights)
        : 0;
    const legPortNights = destNights + interNights;
    const marinaNights = Math.round(
      legPortNights * (options.marinaSharePct / 100)
    );
    const anchorNights = Math.max(0, legPortNights - marinaNights);

    const slipRatePerFt = getRegionalMarinaSlipRatePerFt(toNode?.basinId);
    const marinaSlipUsd = roundMoney(marinaNights * safeLoaFt * slipRatePerFt);

    const legTollUsd = tollNetByLegArrayIndex.get(i) ?? 0;
    const legPermitUsd = permitNetByLegArrayIndex.get(i) ?? 0;
    const tollsAndPermitsUsd = roundMoney(legTollUsd + legPermitUsd);
    const legNetTotalUsd = roundMoney(
      fuelUsd + marinaSlipUsd + tollsAndPermitsUsd
    );

    totalFuelLiters += fuelLiters;
    totalFuelUsd = roundMoney(totalFuelUsd + fuelUsd);
    totalMarinaNights += marinaNights;
    totalAnchorNights += anchorNights;
    totalMarinaSlipUsd = roundMoney(totalMarinaSlipUsd + marinaSlipUsd);

    const legActiveDays =
      (Number.isFinite(leg.underwayDays) ? Math.max(0, leg.underwayDays) : 0) +
      legPortNights;
    const provMult = getRegionalProvisioningMultiplier(
      toNode?.basinId ?? fromNode?.basinId
    );
    weightedProvSum += legActiveDays * provMult;
    weightedProvDays += legActiveDays;

    legBreakdown.push({
      legNumber: i + 1,
      edgeId: leg.edgeId,
      fromName: fromNode?.shortName ?? leg.fromNodeId,
      toName: toNode?.shortName ?? leg.toNodeId,
      distanceNM: Number.isFinite(leg.distanceNM) ? leg.distanceNM : 0,
      fuelLiters,
      fuelRateUsdPerL,
      fuelUsd,
      marinaNights,
      anchorNights,
      marinaSlipUsd,
      tollsAndPermitsUsd,
      legNetTotalUsd,
    });
  }

  // Fuel aggregate line item (exact match to sum of legBreakdown.fuelUsd)
  const roundedFuelLiters = Math.round(totalFuelLiters);
  const avgDieselRate =
    totalFuelLiters > 0 ? totalFuelUsd / totalFuelLiters : 1.45;
  lineItems.push({
    id: 'fuel-diesel-total',
    category: 'fuel',
    label: 'Marine Diesel (Opposing-Current Corridor Fuel Ledger)',
    quantityLabel: `${roundedFuelLiters.toLocaleString()} L @ $${avgDieselRate.toFixed(2)}/L avg (${legBreakdown.length} legs)`,
    upfrontUsd: totalFuelUsd,
    refundableDepositUsd: 0,
    netUsd: totalFuelUsd,
    source: 'estimated-rate',
    notes:
      'Computed from stop-by-stop opposing-current diesel burn priced at 2026 regional basin fuel dock tariffs.',
  });

  // Transient Marina Slips line item (exact match to sum of legBreakdown.marinaSlipUsd)
  if (totalMarinaNights > 0 || totalAnchorNights > 0) {
    const avgSlipPerFt =
      totalMarinaNights > 0
        ? totalMarinaSlipUsd / (totalMarinaNights * safeLoaFt)
        : 0;
    lineItems.push({
      id: 'marina-slips-transient',
      category: 'marina_slips',
      label: `Transient Marina Slips (${options.marinaSharePct}% Marina / ${100 - options.marinaSharePct}% Anchor)`,
      quantityLabel:
        totalMarinaNights > 0
          ? `${totalMarinaNights} slip nights x ${safeLoaFt.toFixed(1)} ft @ $${avgSlipPerFt.toFixed(2)}/ft (${totalAnchorNights} anchor)`
          : `0 slip nights (${totalAnchorNights} nights at anchor)`,
      upfrontUsd: totalMarinaSlipUsd,
      refundableDepositUsd: 0,
      netUsd: totalMarinaSlipUsd,
      source: 'estimated-rate',
      notes:
        'Transient slip fees scaled by vessel LOA and destination basin tariff; anchor nights priced at $0.',
    });
  }

  // -------------------------------------------------------------------------
  // 4. Multi-Month Seasonal / Winter Layover Storage (Guarded from daily slips & food)
  // -------------------------------------------------------------------------
  for (let idx = 0; idx < timeline.layovers.length; idx += 1) {
    const lv = timeline.layovers[idx];
    const stayDays = Number.isFinite(lv.stayDays) ? Math.max(0, lv.stayDays) : 0;
    if (stayDays <= 0) continue;

    const lvNode = nodeMap.get(lv.nodeId);
    const months = Math.max(0.5, Number((stayDays / 30).toFixed(2)));
    const ratePerFtMonth = getLayoverMonthlyRatePerFt(lvNode?.basinId);
    const layoverUsd = roundMoney(months * safeLoaFt * ratePerFtMonth);

    lineItems.push({
      id: `layover-storage-${lv.nodeId}-${idx}`,
      category: 'layover_storage',
      label: `Seasonal Layover Storage — ${lvNode?.shortName ?? lv.nodeName}`,
      quantityLabel: `${months.toFixed(1)} mo (${Math.round(stayDays)}d) x ${safeLoaFt.toFixed(1)} ft @ $${ratePerFtMonth}/ft/mo`,
      upfrontUsd: layoverUsd,
      refundableDepositUsd: 0,
      netUsd: layoverUsd,
      source: 'estimated-rate',
      notes:
        'Priced at monthly layover berth/hardstand rate rather than transient nightly slip or daily galley provisioning rates.',
    });
  }

  // -------------------------------------------------------------------------
  // 5. Mast Handling Yard Fees (+ Optional Flatbed Spar Trucking Toggle)
  // -------------------------------------------------------------------------
  const mastEntries = resolveMastHandlingRequirements(
    scenario,
    timeline,
    vessel,
    edgeMap
  );
  const hasMastHandling = mastEntries.length > 0;

  for (const mast of mastEntries) {
    lineItems.push({
      id: `yard-${mast.id}-crane`,
      category: 'yard_mast',
      label: mast.label,
      quantityLabel: 'Unstep + deck cradle + restep',
      upfrontUsd: mast.craneRoundTripUsd,
      refundableDepositUsd: 0,
      netUsd: mast.craneRoundTripUsd,
      source: 'estimated-rate',
      notes: mast.notes,
    });

    if (options.includeMastTrucking) {
      lineItems.push({
        id: `yard-${mast.id}-trucking`,
        category: 'yard_mast',
        label: mast.truckingLabel,
        quantityLabel: 'Dedicated flatbed spar haul',
        upfrontUsd: mast.flatbedTruckingUsd,
        refundableDepositUsd: 0,
        netUsd: mast.flatbedTruckingUsd,
        source: 'estimated-rate',
        notes: mast.truckingNotes,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 6. Galley Provisioning & Crew Kitty (Active Cruising Days ONLY)
  // -------------------------------------------------------------------------
  const avgProvMultiplier =
    weightedProvDays > 0
      ? Number((weightedProvSum / weightedProvDays).toFixed(2))
      : getRegionalProvisioningMultiplier(originNode?.basinId);
  const provisioningUsd = roundMoney(
    options.crewCount *
      activeCruisingDays *
      options.dailyFoodUsdPerPerson *
      avgProvMultiplier
  );

  lineItems.push({
    id: 'provisioning-galley-kitty',
    category: 'provisioning',
    label: 'Galley Provisioning & Shared Food Kitty',
    quantityLabel: `${options.crewCount} crew x ${activeCruisingDays} active days x $${options.dailyFoodUsdPerPerson}/day (${avgProvMultiplier.toFixed(2)}x regional)`,
    upfrontUsd: provisioningUsd,
    refundableDepositUsd: 0,
    netUsd: provisioningUsd,
    source: 'estimated-rate',
    notes:
      'Covers underway and active anchor cruising days only (excludes multi-month winter layover storage periods).',
  });

  // -------------------------------------------------------------------------
  // 7. Contingency Reserve (Applied to Net Operating Cost, excluding Refundable Deposits)
  // -------------------------------------------------------------------------
  const preContingencyCents = lineItems.reduce(
    (sum, item) => sum + Math.round(item.netUsd * 100),
    0
  );
  const preContingencyNetUsd = preContingencyCents / 100;
  const contingencyUsd =
    Math.round(
      (Math.max(0, preContingencyCents) * options.contingencyPct) / 100
    ) / 100;

  if (options.contingencyPct > 0) {
    lineItems.push({
      id: 'contingency-reserve',
      category: 'contingency',
      label: `Voyage Contingency & Spares Reserve (${options.contingencyPct}%)`,
      quantityLabel: `${options.contingencyPct}% of $${preContingencyNetUsd.toLocaleString()} net base`,
      upfrontUsd: contingencyUsd,
      refundableDepositUsd: 0,
      netUsd: contingencyUsd,
      source: 'estimated-rate',
      notes:
        'Buffer for unexpected repairs, weather delays, rig spares, and exchange-rate shifts (excludes refundable bond deposits).',
    });
  }

  // -------------------------------------------------------------------------
  // 8. Category Totals & Exact Global Accounting Identity
  // -------------------------------------------------------------------------
  const categoryTotals = createEmptyCategoryTotals();

  for (const item of lineItems) {
    const bucket = categoryTotals[item.category];
    bucket.upfrontUsd = roundMoney(bucket.upfrontUsd + item.upfrontUsd);
    bucket.refundableDepositUsd = roundMoney(
      bucket.refundableDepositUsd + item.refundableDepositUsd
    );
    bucket.refundProcessingFeeUsd = roundMoney(
      bucket.refundProcessingFeeUsd + (item.refundProcessingFeeUsd ?? 0)
    );
    bucket.netUsd = roundMoney(
      bucket.upfrontUsd -
        bucket.refundableDepositUsd +
        bucket.refundProcessingFeeUsd
    );
  }

  let totalUpfrontCashUsd = 0;
  let totalRefundableDepositsUsd = 0;
  let totalRefundProcessingFeesUsd = 0;

  for (const cat of ALL_BUDGET_CATEGORIES) {
    totalUpfrontCashUsd = roundMoney(
      totalUpfrontCashUsd + categoryTotals[cat].upfrontUsd
    );
    totalRefundableDepositsUsd = roundMoney(
      totalRefundableDepositsUsd + categoryTotals[cat].refundableDepositUsd
    );
    totalRefundProcessingFeesUsd = roundMoney(
      totalRefundProcessingFeesUsd + categoryTotals[cat].refundProcessingFeeUsd
    );
  }

  // Enforce exact arithmetic identity:
  // totalNetCostUsd = totalUpfrontCashUsd - totalRefundableDepositsUsd + totalRefundProcessingFeesUsd
  const totalNetCostUsd = roundMoney(
    totalUpfrontCashUsd -
      totalRefundableDepositsUsd +
      totalRefundProcessingFeesUsd
  );

  const safeCrewCount = Math.max(1, options.crewCount);
  const costPerCrewTotalUsd = roundMoney(totalNetCostUsd / safeCrewCount);
  const costPerCrewPerDayUsd = roundMoney(
    totalNetCostUsd / (safeCrewCount * Math.max(1, activeCruisingDays))
  );
  const costPerNmUsd = roundMoney(
    totalNetCostUsd / Math.max(1, safeTotalDistanceNM)
  );

  return {
    tariffYear: BUDGET_TARIFF_YEAR,
    vesselName: vessel.name,
    vesselLoaFt: safeLoaFt,
    options,
    activeCruisingDays,
    totalElapsedDays,
    layoverDays,
    totalUpfrontCashUsd,
    totalRefundableDepositsUsd,
    totalRefundProcessingFeesUsd,
    totalNetCostUsd,
    costPerCrewTotalUsd,
    costPerCrewPerDayUsd,
    costPerNmUsd,
    categoryTotals,
    lineItems,
    legBreakdown,
    hasMastHandling,
    hasFrenchPolynesiaBond,
    disclaimer: BUDGET_RATE_DISCLAIMER,
  };
}
