export type BudgetCategory =
  | 'fuel'
  | 'tolls'
  | 'permits_bonds'
  | 'marina_slips'
  | 'layover_storage'
  | 'yard_mast'
  | 'provisioning'
  | 'contingency';

export interface VoyageBudgetOptions {
  crewCount: number; // clamped int [1, 8], default 4
  marinaSharePct: number; // clamped [0, 100], default 40
  dailyFoodUsdPerPerson: number; // clamped [15, 75], default 28
  includeMastTrucking: boolean; // Erie-Oswego flatbed spar haul (+$2,400), default false
  waivePfRepatriationBond: boolean; // Crew holds EU passport / VLS-TS visa, default false
  contingencyPct: number; // clamped [0, 20], default 10
}

export interface BudgetLineItem {
  id: string;
  category: BudgetCategory;
  label: string;
  quantityLabel: string;
  upfrontUsd: number;
  refundableDepositUsd: number;
  refundProcessingFeeUsd?: number; // e.g. $25 ACP Form 4352 deposit refund processing fee
  netUsd: number; // exact: upfrontUsd - refundableDepositUsd + (refundProcessingFeeUsd ?? 0)
  source: 'published-tariff' | 'estimated-rate';
  notes: string;
}

export interface LegBudgetRow {
  legNumber: number;
  edgeId: string;
  fromName: string;
  toName: string;
  distanceNM: number;
  fuelLiters: number;
  fuelRateUsdPerL: number;
  fuelUsd: number;
  marinaNights: number;
  anchorNights: number;
  marinaSlipUsd: number;
  tollsAndPermitsUsd: number;
  legNetTotalUsd: number;
}

export interface CategoryBudgetTotals {
  upfrontUsd: number;
  refundableDepositUsd: number;
  refundProcessingFeeUsd: number;
  netUsd: number;
}

export interface VoyageBudgetSummary {
  tariffYear: number;
  vesselName: string;
  vesselLoaFt: number;
  options: VoyageBudgetOptions;
  activeCruisingDays: number; // underway + anchor days (excluding multi-month winter layovers)
  totalElapsedDays: number;
  layoverDays: number;
  totalUpfrontCashUsd: number;
  totalRefundableDepositsUsd: number;
  totalRefundProcessingFeesUsd: number; // sourced from ledger.estimatedUsdSummary.refundProcessingFeesUsd
  totalNetCostUsd: number; // exact: totalUpfrontCashUsd - totalRefundableDepositsUsd + totalRefundProcessingFeesUsd
  costPerCrewTotalUsd: number;
  costPerCrewPerDayUsd: number; // totalNetCostUsd / (crewCount * Math.max(1, activeCruisingDays))
  costPerNmUsd: number;
  categoryTotals: Record<BudgetCategory, CategoryBudgetTotals>;
  lineItems: BudgetLineItem[];
  legBreakdown: LegBudgetRow[];
  hasMastHandling: boolean;
  hasFrenchPolynesiaBond: boolean;
  disclaimer: string;
}
