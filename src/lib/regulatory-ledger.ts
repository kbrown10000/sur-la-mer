import type {
  BorderClearanceRule,
  CorridorEdge,
  CorridorFeeItem,
  NavNode,
  VoyageScenario,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export type LedgerCurrency = CorridorFeeItem['currency'];

export interface RegulatoryFeeLedgerEntry {
  edgeId: string;
  corridorName: string;
  feeId: string;
  label: string;
  currency: LedgerCurrency;
  unit: CorridorFeeItem['unit'];
  quantity: number;
  unitAmount: number;
  upfrontCash: number;
  refundableDepositAmount: number;
  refundProcessingFee: number;
  netCost: number;
  tariffVersion: string;
  notes: string;
}

export interface CurrencyFeeSummary {
  currency: LedgerCurrency;
  upfrontCash: number;
  refundableDeposits: number;
  refundProcessingFees: number;
  netCost: number;
  items: RegulatoryFeeLedgerEntry[];
}

export interface ChronologicalClearanceEntry {
  stepNumber: number;
  legIndex: number;
  edgeId: string;
  fromNodeId: string;
  toNodeId: string;
  fromCustomsZone: string;
  toCustomsZone: string;
  rule: BorderClearanceRule;
}

export interface SpeedSurchargeAdvisory {
  edgeId: string;
  corridorName: string;
  vesselMaxSpeedKts: number;
  standardSpeedKts: number;
  advisory: string;
}

export interface VoyageRegulatoryLedger {
  scenarioId: string;
  vesselId: string;
  clearances: ChronologicalClearanceEntry[];
  feeItems: RegulatoryFeeLedgerEntry[];
  totalsByCurrency: Partial<Record<LedgerCurrency, CurrencyFeeSummary>>;
  estimatedUsdSummary: {
    upfrontCashUsd: number;
    refundableDepositsUsd: number;
    refundProcessingFeesUsd: number;
    netCostUsd: number;
    fxRatesUsed: { CAD: number; EUR: number };
  };
  speedSurchargeAdvisories: SpeedSurchargeAdvisory[];
  freshnessDisclaimer: string;
}

const REFERENCE_FX_TO_USD: Record<LedgerCurrency, number> = {
  USD: 1.0,
  CAD: 0.72,
  EUR: 1.08,
};

const SCHENGEN_ZONES = new Set(['ES', 'PT', 'IT']);

const SOVEREIGN_CLEARANCE_BY_ZONE: ReadonlyMap<string, BorderClearanceRule> = new Map([
  [
    'CA',
    {
      id: 'cbsa-trs-entry',
      jurisdiction: 'Canada (CBSA)',
      triggerOnEnteringCustomsZone: 'CA',
      authority: 'Canada Border Services Agency (CBSA) — Telephone Reporting Centre',
      procedure:
        'Report immediately upon arrival at a designated marine telephone reporting site (Halifax, Kingston, Toronto, Port Credit, etc.) via CBSA TRC before any crew steps ashore.',
      phoneOrPortal: '1-888-226-7277',
      skipperOnlyShoreRule: true,
      restrictionsWarning:
        'Skipper only may step ashore to place the call if no cellular/VHF service is available; strict zero-tolerance declaration required for firearms, flares/pyrotechnics, cannabis, and alcohol/tobacco.',
      lastVerifiedYear: 2026,
    },
  ],
  [
    'US',
    {
      id: 'cbp-roam-entry',
      jurisdiction: 'United States (CBP)',
      triggerOnEnteringCustomsZone: 'US',
      authority: 'U.S. Customs and Border Protection (CBP)',
      procedure:
        'Report immediately upon arrival in U.S. waters (Key West, Miami, NYC, Oswego, Chicago, etc.) via the CBP ROAM mobile application or designated marine reporting station.',
      phoneOrPortal: 'https://roam.cbp.dhs.gov (CBP ROAM App)',
      skipperOnlyShoreRule: true,
      restrictionsWarning:
        'Hold valid DTOPS annual user-fee decal for vessels >= 30 ft; foreign nationals require valid visas/ESTA (B1/B2 for private yachts).',
      lastVerifiedYear: 2026,
    },
  ],
  [
    'PA',
    {
      id: 'panama-acp-96h-zarpe',
      jurisdiction: 'Panama (ACP & AMP)',
      triggerOnEnteringCustomsZone: 'PA',
      authority: 'Autoridad del Canal de Panamá (ACP) & Panama Maritime Authority (AMP)',
      procedure:
        'Submit 96-hour ACP pre-arrival notice through a certified yacht transit agent, clear immigration/customs and admeasurement at Balboa or Shelter Bay, and secure outbound Zarpe.',
      phoneOrPortal: 'https://pancanal.com (ACP Form 4352)',
      skipperOnlyShoreRule: false,
      restrictionsWarning:
        'Confirm minimum 5 kt sustained motoring speed and 8 kt standard speed tariff rules before lock scheduling.',
      lastVerifiedYear: 2026,
    },
  ],
  [
    'MX',
    {
      id: 'mexico-tip-fmm',
      jurisdiction: 'Mexico (INM / Port Captain)',
      triggerOnEnteringCustomsZone: 'MX',
      authority: 'Instituto Nacional de Migración (INM) & Capitanía de Puerto',
      procedure:
        'Clear into Mexico at first port of entry (Ensenada or Cabo San Lucas): obtain Temporary Import Permit (TIP) for vessel, FMM tourist cards for crew, and coastal Zarpe.',
      phoneOrPortal: 'Banjército TIP / Capitanía de Puerto',
      skipperOnlyShoreRule: false,
      lastVerifiedYear: 2026,
    },
  ],
  [
    'CR',
    {
      id: 'costa-rica-zarpe',
      jurisdiction: 'Costa Rica (Migración / Port Captain)',
      triggerOnEnteringCustomsZone: 'CR',
      authority: 'Dirección General de Migración & Capitanía de Puerto (Golfito / Quepos)',
      procedure:
        'Present outbound Zarpe from Mexico, complete vessel cruising permit and crew immigration stamps, and request outbound Zarpe for Panama.',
      lastVerifiedYear: 2026,
    },
  ],
  [
    'KY',
    {
      id: 'cayman-customs',
      jurisdiction: 'Cayman Islands (CBC)',
      triggerOnEnteringCustomsZone: 'KY',
      authority: 'Cayman Islands Customs & Border Control',
      procedure:
        'Hail Port Security on VHF 16 on approach to George Town, hoist Q-flag, and clear immigration/customs at the Royal Watler / George Town dock.',
      lastVerifiedYear: 2026,
    },
  ],
  [
    'BS',
    {
      id: 'bahamas-click2clear',
      jurisdiction: 'Bahamas (Customs & Immigration)',
      triggerOnEnteringCustomsZone: 'BS',
      authority: 'Bahamas Customs Department',
      procedure:
        'Pre-register vessel, crew manifest, and cruising permit online via Bahamas Click2Clear before arrival; clear in person at Port of Entry with skipper only going ashore initially.',
      phoneOrPortal: 'https://www.bahamascustoms.gov.bs (Click2Clear)',
      skipperOnlyShoreRule: true,
      lastVerifiedYear: 2026,
    },
  ],
  [
    'BM',
    {
      id: 'bermuda-sailclear',
      jurisdiction: 'Bermuda (HM Customs)',
      triggerOnEnteringCustomsZone: 'BM',
      authority: 'Bermuda HM Customs & Bermuda Radio (ZBM)',
      procedure:
        'Submit pre-arrival notification via SailClear at least 48h prior, hail Bermuda Radio on VHF 16/27 approaching Town Cut, and clear at Ordnance Island, St. George\'s.',
      phoneOrPortal: 'https://www.sailclear.com',
      skipperOnlyShoreRule: true,
      lastVerifiedYear: 2026,
    },
  ],
  [
    'UK-GI',
    {
      id: 'gibraltar-hm-customs',
      jurisdiction: 'Gibraltar (HM Customs / Port Authority)',
      triggerOnEnteringCustomsZone: 'UK-GI',
      authority: 'Gibraltar Port Authority & HM Customs',
      procedure:
        'Contact Gibraltar Port Control on VHF 12 on approach and clear immigration/customs at Marina Bay or Queensway Quay.',
      inTransitExemptionNote:
        'Non-Schengen UK territory — clearing out of Spain/Portugal into Gibraltar pauses the 90/180-day Schengen clock.',
      lastVerifiedYear: 2026,
    },
  ],
  [
    'LC',
    {
      id: 'st-lucia-sailclear',
      jurisdiction: 'Saint Lucia (Customs & Immigration)',
      triggerOnEnteringCustomsZone: 'LC',
      authority: 'Saint Lucia Customs & Excise Department',
      procedure:
        'Pre-file crew and vessel manifest on SailClear and clear in at Rodney Bay Marina Customs & Immigration office.',
      phoneOrPortal: 'https://www.sailclear.com',
      skipperOnlyShoreRule: true,
      lastVerifiedYear: 2026,
    },
  ],
  [
    'AG',
    {
      id: 'antigua-esearclear',
      jurisdiction: 'Antigua and Barbuda (Customs & Immigration)',
      triggerOnEnteringCustomsZone: 'AG',
      authority: 'Antigua & Barbuda Customs (eSeaClear)',
      procedure:
        'Pre-register via eSeaClear prior to arrival and clear in at Nelson\'s Dockyard (English Harbour) or Falmouth Harbour.',
      phoneOrPortal: 'https://www.eseaclear.com',
      skipperOnlyShoreRule: true,
      lastVerifiedYear: 2026,
    },
  ],
  [
    'MF',
    {
      id: 'st-martin-clearance',
      jurisdiction: 'Saint Martin / Sint Maarten',
      triggerOnEnteringCustomsZone: 'MF',
      authority: 'French St. Martin (Marigot) / Dutch Sint Maarten (Simpson Bay Bridge)',
      procedure:
        'Clear customs & immigration at Marigot (French side — EU outer territory) or Simpson Bay / Philipsburg (Dutch side — SailClear) depending on berthing lagoon.',
      phoneOrPortal: 'https://www.sailclear.com',
      skipperOnlyShoreRule: true,
      lastVerifiedYear: 2026,
    },
  ],
]);

function createSchengenRule(toZone: string): BorderClearanceRule {
  const countryLabel =
    toZone === 'PT'
      ? 'Portugal (Azores / Schengen)'
      : toZone === 'ES'
        ? 'Spain (Schengen)'
        : 'Italy (Schengen)';
  return {
    id: `schengen-entry-${toZone.toLowerCase()}`,
    jurisdiction: `${countryLabel} — Schengen Area`,
    triggerOnEnteringCustomsZone: toZone,
    authority: 'Schengen Border Guard / Maritime Police (Polícia Marítima / Guardia Civil / Capitaneria)',
    procedure:
      'Present passports for formal Schengen entry stamp upon entering the Schengen Area. Non-EU crew are strictly limited to 90 days within any rolling 180-day window across all Schengen member states.',
    restrictionsWarning:
      'Track rolling 90/180-day Schengen clock carefully; verify vessel VAT / Temporary Admission status (18-month EU TA limit for non-EU flagged yachts).',
    lastVerifiedYear: 2026,
  };
}

function toNodeMap(
  nodes: ReadonlyMap<string, NavNode> | readonly NavNode[]
): ReadonlyMap<string, NavNode> {
  if (nodes instanceof Map) {
    return nodes as ReadonlyMap<string, NavNode>;
  }
  return new Map((nodes as readonly NavNode[]).map((n) => [n.id, n]));
}

function toEdgeMap(
  edges: ReadonlyMap<string, CorridorEdge> | readonly CorridorEdge[]
): ReadonlyMap<string, CorridorEdge> {
  if (edges instanceof Map) {
    return edges as ReadonlyMap<string, CorridorEdge>;
  }
  return new Map((edges as readonly CorridorEdge[]).map((e) => [e.id, e]));
}

function roundMoney(value: number): number {
  return Number(value.toFixed(2));
}

/**
 * Computes the chronological border clearance checklist, versioned itemized transit fee ledger
 * (explicitly separating upfront cash, refundable deposits, refund processing fees, and net cost),
 * and vessel speed-surcharge advisories for a VoyageScenario.
 */
export function computeVoyageRegulatoryLedger(
  scenario: VoyageScenario,
  nodes: ReadonlyMap<string, NavNode> | readonly NavNode[],
  edges: ReadonlyMap<string, CorridorEdge> | readonly CorridorEdge[],
  vessel: VesselEnvelope
): VoyageRegulatoryLedger {
  const nodeMap = toNodeMap(nodes);
  const edgeMap = toEdgeMap(edges);

  const clearances: ChronologicalClearanceEntry[] = [];
  const feeItems: RegulatoryFeeLedgerEntry[] = [];
  const speedSurchargeAdvisories: SpeedSurchargeAdvisory[] = [];

  const originNode = nodeMap.get(scenario.originNodeId);
  let currentCustomsZone = originNode?.customsZone ?? '';
  let stepNumber = 0;

  for (let legIndex = 0; legIndex < scenario.corridorRefs.length; legIndex += 1) {
    const ref = scenario.corridorRefs[legIndex];
    const edge = edgeMap.get(ref.edgeId);
    if (!edge) {
      continue;
    }

    const fromNodeId =
      ref.direction === 'reverse' ? edge.toNodeId : edge.fromNodeId;
    const toNodeId =
      ref.direction === 'reverse' ? edge.fromNodeId : edge.toNodeId;
    const fromNode = nodeMap.get(fromNodeId);
    const toNode = nodeMap.get(toNodeId);

    const effectiveFromZone = fromNode?.customsZone || currentCustomsZone;
    const toZone = toNode?.customsZone || effectiveFromZone;
    const emittedRuleIdsThisLeg = new Set<string>();

    // 1. Emit any explicit corridor-level clearance requirements (e.g., Snell & Eisenhower continuous-transit, Panama 96h ACP)
    for (const rule of edge.clearanceRequirements ?? []) {
      const zoneMatches =
        !rule.triggerOnEnteringCustomsZone ||
        rule.triggerOnEnteringCustomsZone === toZone;
      const corridorMatches =
        !rule.appliesOnCorridorIds ||
        rule.appliesOnCorridorIds.includes(edge.id);

      if (zoneMatches && corridorMatches && !emittedRuleIdsThisLeg.has(rule.id)) {
        emittedRuleIdsThisLeg.add(rule.id);
        stepNumber += 1;
        clearances.push({
          stepNumber,
          legIndex,
          edgeId: edge.id,
          fromNodeId,
          toNodeId,
          fromCustomsZone: effectiveFromZone,
          toCustomsZone: toZone,
          rule,
        });
      }
    }

    // 2. Emit sovereign border clearance whenever entering a different customs zone
    if (toZone && effectiveFromZone && toZone !== effectiveFromZone) {
      let sovereignRule: BorderClearanceRule | undefined;

      if (SCHENGEN_ZONES.has(toZone)) {
        // Only emit Schengen 90/180 entry when crossing from a non-Schengen zone into Schengen
        if (!(SCHENGEN_ZONES.has(effectiveFromZone) && SCHENGEN_ZONES.has(toZone))) {
          sovereignRule = createSchengenRule(toZone);
        }
      } else {
        sovereignRule = SOVEREIGN_CLEARANCE_BY_ZONE.get(toZone);
      }

      if (sovereignRule && !emittedRuleIdsThisLeg.has(sovereignRule.id)) {
        emittedRuleIdsThisLeg.add(sovereignRule.id);
        stepNumber += 1;
        clearances.push({
          stepNumber,
          legIndex,
          edgeId: edge.id,
          fromNodeId,
          toNodeId,
          fromCustomsZone: effectiveFromZone,
          toCustomsZone: toZone,
          rule: sovereignRule,
        });
      }
    }

    if (toZone) {
      currentCustomsZone = toZone;
    }

    // 3. Aggregate versioned corridor fees
    for (const fee of edge.fees ?? []) {
      const rawQty =
        fee.unit === 'per-foot'
          ? (fee.quantity ?? Math.ceil(vessel.loaFt))
          : fee.unit === 'per-lock'
            ? (fee.quantity ?? edge.constraints.lockCount ?? 1)
            : (fee.quantity ?? 1);
      const quantity = Number.isFinite(rawQty) ? Math.max(0, rawQty) : 0;
      const upfrontCash = roundMoney(fee.amount * quantity);
      const refundableDepositAmount = roundMoney(
        fee.refundableDepositAmount ?? 0
      );
      const refundProcessingFee = roundMoney(fee.refundProcessingFee ?? 0);
      const netCost = roundMoney(
        upfrontCash - refundableDepositAmount + refundProcessingFee
      );

      feeItems.push({
        edgeId: edge.id,
        corridorName: edge.name,
        feeId: fee.id,
        label: fee.label,
        currency: fee.currency,
        unit: fee.unit,
        quantity,
        unitAmount: fee.amount,
        upfrontCash,
        refundableDepositAmount,
        refundProcessingFee,
        netCost,
        tariffVersion: fee.tariffVersion,
        notes: fee.notes,
      });
    }

    // 4. Speed surcharge advisory (e.g., Panama Canal $550 delay tariff when maxSustainedMotorSpeedKts < 8.0)
    if (
      edge.constraints.standardSpeedKts !== undefined &&
      vessel.maxSustainedMotorSpeedKts < edge.constraints.standardSpeedKts
    ) {
      const isAcpTariff = (edge.fees ?? []).some((f) =>
        /ACP/i.test(f.tariffVersion)
      );
      speedSurchargeAdvisories.push({
        edgeId: edge.id,
        corridorName: edge.name,
        vesselMaxSpeedKts: vessel.maxSustainedMotorSpeedKts,
        standardSpeedKts: edge.constraints.standardSpeedKts,
        advisory: isAcpTariff
          ? `Vessel max sustained speed (${vessel.maxSustainedMotorSpeedKts} kts) is below ACP 8.0 kt standard transit speed — budget potential $550 ACP delay tariff if transit slows (meets 5.0 kt abort minimum).`
          : `Vessel max sustained speed (${vessel.maxSustainedMotorSpeedKts} kts) is below standard ${edge.constraints.standardSpeedKts} kt corridor transit speed — delay surcharge may apply.`,
      });
    }
  }

  // Group fee totals by currency
  const totalsByCurrency: Partial<Record<LedgerCurrency, CurrencyFeeSummary>> = {};
  for (const item of feeItems) {
    let bucket = totalsByCurrency[item.currency];
    if (!bucket) {
      bucket = {
        currency: item.currency,
        upfrontCash: 0,
        refundableDeposits: 0,
        refundProcessingFees: 0,
        netCost: 0,
        items: [],
      };
      totalsByCurrency[item.currency] = bucket;
    }
    bucket.upfrontCash = roundMoney(bucket.upfrontCash + item.upfrontCash);
    bucket.refundableDeposits = roundMoney(
      bucket.refundableDeposits + item.refundableDepositAmount
    );
    bucket.refundProcessingFees = roundMoney(
      bucket.refundProcessingFees + item.refundProcessingFee
    );
    bucket.netCost = roundMoney(bucket.netCost + item.netCost);
    bucket.items.push(item);
  }

  // Compute transparent USD-normalized estimate preserving exact accounting identity after rounding
  let rawUpfrontUsd = 0;
  let rawDepositsUsd = 0;
  let rawProcessingUsd = 0;

  for (const [currency, summary] of Object.entries(totalsByCurrency) as Array<
    [LedgerCurrency, CurrencyFeeSummary]
  >) {
    const rate = REFERENCE_FX_TO_USD[currency];
    rawUpfrontUsd += summary.upfrontCash * rate;
    rawDepositsUsd += summary.refundableDeposits * rate;
    rawProcessingUsd += summary.refundProcessingFees * rate;
  }

  const upfrontCashUsd = roundMoney(rawUpfrontUsd);
  const refundableDepositsUsd = roundMoney(rawDepositsUsd);
  const refundProcessingFeesUsd = roundMoney(rawProcessingUsd);
  const netCostUsd = roundMoney(
    upfrontCashUsd - refundableDepositsUsd + refundProcessingFeesUsd
  );

  return {
    scenarioId: scenario.id,
    vesselId: vessel.id,
    clearances,
    feeItems,
    totalsByCurrency,
    estimatedUsdSummary: {
      upfrontCashUsd,
      refundableDepositsUsd,
      refundProcessingFeesUsd,
      netCostUsd,
      fxRatesUsed: {
        CAD: REFERENCE_FX_TO_USD.CAD,
        EUR: REFERENCE_FX_TO_USD.EUR,
      },
    },
    speedSurchargeAdvisories,
    freshnessDisclaimer:
      'Tariffs, lock schedules, and customs clearance rules reflect 2026 published authorities (ACP Form 4352 Rev. May 26, 2026; SLSMC/GLS 2026; NYS Canal Corp 2026; CBSA/CBP 2026). Always verify current-season notices before departure.',
  };
}
