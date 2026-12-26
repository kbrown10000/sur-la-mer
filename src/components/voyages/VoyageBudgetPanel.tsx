'use client';

import React, { useMemo } from 'react';
import {
  Anchor,
  Check,
  FileSpreadsheet,
  Fuel,
  Info,
  Printer,
  RotateCcw,
  ShieldCheck,
  Wallet,
  Wrench,
} from 'lucide-react';
import { MAST_HANDLING_YARD_RATES } from '@/data/network/budget-rates';
import {
  DEFAULT_VOYAGE_BUDGET_OPTIONS,
  isDefaultBudgetOptions,
} from '@/lib/voyage-budget';
import type {
  BudgetCategory,
  VoyageBudgetOptions,
  VoyageBudgetSummary,
} from '@/types/budget';

export interface VoyageBudgetPanelProps {
  summary: VoyageBudgetSummary;
  options: VoyageBudgetOptions;
  onChangeOptions: (next: VoyageBudgetOptions) => void;
  onOpenDossier?: () => void;
}

const CREW_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const CATEGORY_META: Readonly<
  Record<BudgetCategory, { label: string; barClass: string }>
> = {
  fuel: { label: 'Marine Diesel', barClass: 'bg-[#1B576E]' },
  tolls: { label: 'Canal & Vignette Tolls', barClass: 'bg-[#09384E]' },
  permits_bonds: { label: 'Permits & Bonds (Net)', barClass: 'bg-[#367684]' },
  marina_slips: { label: 'Transient Marina Slips', barClass: 'bg-[#8C6B2C]' },
  layover_storage: { label: 'Layover Storage', barClass: 'bg-[#6E521F]' },
  yard_mast: { label: 'Mast Unstep & Yard', barClass: 'bg-[#D84F29]' },
  provisioning: { label: 'Galley Provisioning', barClass: 'bg-[#1B7A5E]' },
  contingency: { label: 'Contingency Reserve', barClass: 'bg-[#53717F]' },
};

const CATEGORY_ORDER: readonly BudgetCategory[] = [
  'provisioning',
  'marina_slips',
  'layover_storage',
  'tolls',
  'fuel',
  'yard_mast',
  'permits_bonds',
  'contingency',
];

function formatUsd(amount: number, decimals = 0): string {
  if (!Number.isFinite(amount)) return '$0';
  const rounded = Number(amount.toFixed(decimals));
  const normalized = rounded === 0 ? 0 : rounded;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(normalized);
}

export default function VoyageBudgetPanel({
  summary,
  options,
  onChangeOptions,
  onOpenDossier,
}: VoyageBudgetPanelProps) {
  const isCustom = !isDefaultBudgetOptions(options);

  const updateOption = <K extends keyof VoyageBudgetOptions>(
    key: K,
    value: VoyageBudgetOptions[K]
  ) => {
    onChangeOptions({
      ...options,
      [key]: value,
    });
  };

  const activeCategoryRows = useMemo(() => {
    const netBase = Math.max(1, summary.totalNetCostUsd);
    return CATEGORY_ORDER.map((cat) => {
      const totals = summary.categoryTotals[cat];
      const pct = Math.max(0, Math.min(100, (totals.netUsd / netBase) * 100));
      return {
        category: cat,
        label: CATEGORY_META[cat].label,
        barClass: CATEGORY_META[cat].barClass,
        totals,
        pct,
      };
    }).filter(
      (row) =>
        row.totals.upfrontUsd > 0 ||
        row.totals.netUsd > 0 ||
        row.totals.refundableDepositUsd > 0
    );
  }, [summary]);

  const totalDistanceNM = useMemo(
    () =>
      summary.legBreakdown.reduce(
        (acc, leg) => acc + (Number.isFinite(leg.distanceNM) ? leg.distanceNM : 0),
        0
      ),
    [summary.legBreakdown]
  );

  const mastTruckingDeltaUsd = useMemo(() => {
    const matchedTotal = Object.values(MAST_HANDLING_YARD_RATES).reduce(
      (sum, entry) =>
        summary.lineItems.some((item) => item.id === `yard-${entry.id}-crane`)
          ? sum + entry.flatbedTruckingUsd
          : sum,
      0
    );
    return matchedTotal > 0
      ? matchedTotal
      : MAST_HANDLING_YARD_RATES.generic.flatbedTruckingUsd;
  }, [summary.lineItems]);

  return (
    <div className="space-y-5">
      {/* Pelagic 5-Metric KPI Command Strip */}
      <div
        aria-label="Cruising kitty and voyage budget totals"
        className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-4 sm:p-5 text-[#FAFBF4] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[#1B576E]">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              {summary.tariffYear} SHARED CRUISING KITTY &amp; PER-BERTH ESTIMATE
            </p>
            <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none text-[#FAFBF4] flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#C39F58] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {summary.vesselName} ({summary.vesselLoaFt.toFixed(1)} ft LOA)
              </span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isCustom && (
              <button
                type="button"
                onClick={() => onChangeOptions({ ...DEFAULT_VOYAGE_BUDGET_OPTIONS })}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border border-[#367684] bg-[#05202E] hover:border-[#C39F58] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#CBE3E6] hover:text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Defaults</span>
              </button>
            )}
            {onOpenDossier && (
              <button
                type="button"
                onClick={onOpenDossier}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border border-[#C39F58] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-1 focus-visible:ring-offset-[#09384E]"
              >
                <Printer className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                <span>Print Section 07 Dossier</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* KPI 1: Est. Net Total */}
          <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/85 p-3.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
              Est. Net Voyage Cost
            </p>
            <p className="mt-1 font-display text-3xl tracking-[0.04em] text-[#FAFBF4] tabular-nums leading-none">
              {formatUsd(summary.totalNetCostUsd)}
            </p>
            <p className="mt-1.5 font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              {summary.activeCruisingDays} active days
              {summary.layoverDays > 0 ? ` + ${Math.round(summary.layoverDays)}d layover` : ''}
            </p>
          </div>

          {/* KPI 2: Upfront Cash & Refundable Deposits */}
          <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/85 p-3.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6]">
              Upfront Cash Required
            </p>
            <p className="mt-1 font-display text-3xl tracking-[0.04em] text-[#FAFBF4] tabular-nums leading-none">
              {formatUsd(summary.totalUpfrontCashUsd)}
            </p>
            <p className="mt-1.5 font-mono text-[10px] text-[#C39F58] tabular-nums">
              {summary.totalRefundableDepositsUsd > 0
                ? `${formatUsd(summary.totalRefundableDepositsUsd)} refundable${
                    summary.totalRefundProcessingFeesUsd > 0
                      ? ` (+${formatUsd(summary.totalRefundProcessingFeesUsd)} fee)`
                      : ''
                  }`
                : 'No refundable transit bonds'}
            </p>
          </div>

          {/* KPI 3: Per-Crew Share */}
          <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/85 p-3.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6]">
              Per-Crew Total Share
            </p>
            <p className="mt-1 font-display text-3xl tracking-[0.04em] text-[#FAFBF4] tabular-nums leading-none">
              {formatUsd(summary.costPerCrewTotalUsd)}
            </p>
            <p className="mt-1.5 font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              Split evenly across {summary.options.crewCount} berth
              {summary.options.crewCount === 1 ? '' : 's'}
            </p>
          </div>

          {/* KPI 4: Per-Crew / Day Kitty */}
          <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/85 p-3.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
              Per-Crew / Day Kitty
            </p>
            <p className="mt-1 font-display text-3xl tracking-[0.04em] text-[#FAFBF4] tabular-nums leading-none">
              {formatUsd(summary.costPerCrewPerDayUsd, 2)}
            </p>
            <p className="mt-1.5 font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              Active cruising days only ({summary.activeCruisingDays}d)
            </p>
          </div>

          {/* KPI 5: Cost per NM */}
          <div className="rounded-xl border border-[#1B576E] bg-[#05202E]/85 p-3.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6]">
              Cost per Nautical Mile
            </p>
            <p className="mt-1 font-display text-3xl tracking-[0.04em] text-[#FAFBF4] tabular-nums leading-none">
              {formatUsd(summary.costPerNmUsd, 2)}
            </p>
            <p className="mt-1.5 font-mono text-[10px] text-[#CBE3E6] tabular-nums">
              Across {Math.round(totalDistanceNM).toLocaleString()} NM modeled
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Budget & Kitty Tuning Controls */}
      <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/80 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Crew Count Selector [1..8] */}
          <div>
            <span
              id="budget-crew-count-label"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F] mb-2"
            >
              Crew Sharing Kitty ({options.crewCount})
            </span>
            <div
              role="group"
              aria-labelledby="budget-crew-count-label"
              className="grid grid-cols-4 sm:grid-cols-8 gap-1"
            >
              {CREW_OPTIONS.map((n) => {
                const active = options.crewCount === n;
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateOption('crewCount', n)}
                    className={`min-h-[44px] sm:min-h-[40px] rounded-xl border font-mono text-xs font-bold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      active
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 font-mono text-[10px] text-[#53717F]">
              Synced live with Provisioning &amp; Tanks tab
            </p>
          </div>

          {/* Marina vs Anchor Split Slider */}
          <div>
            <label
              htmlFor="budget-marina-share"
              className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F] mb-2"
            >
              <span>Marina vs. Anchor</span>
              <span className="text-[#09384E] tabular-nums">
                {options.marinaSharePct}% / {100 - options.marinaSharePct}%
              </span>
            </label>
            <input
              id="budget-marina-share"
              type="range"
              min={0}
              max={100}
              step={5}
              value={options.marinaSharePct}
              onChange={(e) =>
                updateOption('marinaSharePct', Number(e.target.value))
              }
              className="w-full accent-[#09384E] cursor-pointer"
            />
            <p className="mt-1.5 font-mono text-[10px] text-[#53717F] tabular-nums">
              0% = all anchor ($0 slips) &bull; 100% = transient marinas
            </p>
          </div>

          {/* Daily Food Kitty Slider */}
          <div>
            <label
              htmlFor="budget-daily-food"
              className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F] mb-2"
            >
              <span>Daily Galley Food</span>
              <span className="text-[#09384E] tabular-nums">
                ${options.dailyFoodUsdPerPerson}/person/day
              </span>
            </label>
            <input
              id="budget-daily-food"
              type="range"
              min={15}
              max={75}
              step={1}
              value={options.dailyFoodUsdPerPerson}
              onChange={(e) =>
                updateOption('dailyFoodUsdPerPerson', Number(e.target.value))
              }
              className="w-full accent-[#1B7A5E] cursor-pointer"
            />
            <p className="mt-1.5 font-mono text-[10px] text-[#53717F] tabular-nums">
              Scaled by regional provisioning index (excludes layovers)
            </p>
          </div>

          {/* Contingency Reserve Slider */}
          <div>
            <label
              htmlFor="budget-contingency"
              className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F] mb-2"
            >
              <span>Spares &amp; Contingency</span>
              <span className="text-[#09384E] tabular-nums">
                {options.contingencyPct}%
              </span>
            </label>
            <input
              id="budget-contingency"
              type="range"
              min={0}
              max={20}
              step={1}
              value={options.contingencyPct}
              onChange={(e) =>
                updateOption('contingencyPct', Number(e.target.value))
              }
              className="w-full accent-[#8C6B2C] cursor-pointer"
            />
            <p className="mt-1.5 font-mono text-[10px] text-[#53717F] tabular-nums">
              Applied to net operating cost (excludes refundable bonds)
            </p>
          </div>
        </div>

        {/* Contextual Corridor Toggles (Erie-Oswego Mast Trucking / French Polynesia Bond Waiver) */}
        {(summary.hasMastHandling || summary.hasFrenchPolynesiaBond) && (
          <div className="pt-3 border-t border-[#D4D7C5] flex flex-wrap items-center gap-3">
            {summary.hasMastHandling && (
              <button
                type="button"
                aria-pressed={options.includeMastTrucking}
                onClick={() =>
                  updateOption('includeMastTrucking', !options.includeMastTrucking)
                }
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  options.includeMastTrucking
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                }`}
              >
                {options.includeMastTrucking ? (
                  <Check className="h-4 w-4 text-[#C39F58] shrink-0" aria-hidden="true" />
                ) : (
                  <Wrench className="h-4 w-4 text-[#8C6B2C] shrink-0" aria-hidden="true" />
                )}
                <span>
                  <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.08em]">
                    Overland Flatbed Spar Trucking (+{formatUsd(mastTruckingDeltaUsd)})
                  </span>
                  <span
                    className={`block text-[11px] ${
                      options.includeMastTrucking ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                    }`}
                  >
                    Ship 64&apos;6&quot; spar overland instead of deck cradle (~10.5 ft overhang)
                  </span>
                </span>
              </button>
            )}

            {summary.hasFrenchPolynesiaBond && (
              <button
                type="button"
                aria-pressed={options.waivePfRepatriationBond}
                onClick={() =>
                  updateOption(
                    'waivePfRepatriationBond',
                    !options.waivePfRepatriationBond
                  )
                }
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  options.waivePfRepatriationBond
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                }`}
              >
                {options.waivePfRepatriationBond ? (
                  <Check className="h-4 w-4 text-[#C39F58] shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-[#1B7A5E] shrink-0" aria-hidden="true" />
                )}
                <span>
                  <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.08em]">
                    Waive French Polynesia Bond (EU Passport / VLS-TS)
                  </span>
                  <span
                    className={`block text-[11px] ${
                      options.waivePfRepatriationBond ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                    }`}
                  >
                    Removes $1,800/crew refundable repatriation caution deposit
                  </span>
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Category Share Breakdown + Accounting Identity Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#D4D7C5]">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                COST ALLOCATION BY CATEGORY
              </p>
              <h4 className="mt-0.5 font-display text-xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
                NET VOYAGE BUDGET MIX
              </h4>
            </div>
            <span className="font-mono text-[11px] font-bold text-[#09384E] tabular-nums">
              {formatUsd(summary.totalNetCostUsd)} net
            </span>
          </div>

          <div className="space-y-2.5">
            {activeCategoryRows.map((row) => (
              <div key={row.category} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#09384E]">{row.label}</span>
                  <span className="font-mono text-[11px] text-[#2D4E5E] tabular-nums">
                    <strong className="text-[#09384E]">
                      {formatUsd(row.totals.netUsd)}
                    </strong>{' '}
                    ({row.pct.toFixed(0)}%)
                    {row.totals.refundableDepositUsd > 0 && (
                      <span className="text-[#6E521F]">
                        {' '}
                        &bull; +{formatUsd(row.totals.refundableDepositUsd)} bond
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#E8EBD8] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${row.barClass}`}
                    style={{ width: `${Math.max(row.totals.netUsd > 0 ? 2 : 0, row.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Exact Accounting Identity Card */}
        <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="pb-2.5 border-b border-[#D4D7C5]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                CASHFLOW RECONCILIATION
              </p>
              <h4 className="mt-0.5 font-display text-xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
                UPFRONT VS. NET IDENTITY
              </h4>
            </div>

            <dl className="space-y-2 text-xs font-mono tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#2D4E5E]">Total Upfront Cash</dt>
                <dd className="font-bold text-[#09384E]">
                  {formatUsd(summary.totalUpfrontCashUsd, 2)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#1B7A5E]">Less Refundable Deposits</dt>
                <dd className="font-bold text-[#1B7A5E]">
                  {summary.totalRefundableDepositsUsd > 0
                    ? `-${formatUsd(summary.totalRefundableDepositsUsd, 2)}`
                    : formatUsd(0, 2)}
                </dd>
              </div>
              {summary.totalRefundProcessingFeesUsd > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#6E521F]">Plus Refund Processing Fees</dt>
                  <dd className="font-bold text-[#6E521F]">
                    +{formatUsd(summary.totalRefundProcessingFeesUsd, 2)}
                  </dd>
                </div>
              )}
              <div className="pt-2 border-t border-[#D4D7C5] flex items-center justify-between gap-2 text-sm">
                <dt className="font-bold text-[#09384E]">Est. Net Voyage Cost</dt>
                <dd className="font-bold text-[#09384E]">
                  {formatUsd(summary.totalNetCostUsd, 2)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7]/85 p-3 text-[11px] text-[#2D4E5E] flex items-start gap-2">
            <Info className="h-3.5 w-3.5 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              Published canal tolls match Section 04 of the Passage Dossier to the exact dollar, including ACP Form 4352 refundable deposit &amp; $25 refund fee and CAD/EUR FX conversion.
            </p>
          </div>
        </div>
      </div>

      {/* Itemized Ledger Table */}
      <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2 pb-2.5 border-b border-[#D4D7C5]">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              LINE-BY-LINE CRUISE LEDGER
            </p>
            <h4 className="mt-0.5 font-display text-xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-1.5">
              <FileSpreadsheet className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
              <span>Itemized Tariffs, Bonds &amp; Operating Costs ({summary.lineItems.length})</span>
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em]">
            <span className="rounded-md border border-[#1B576E]/35 bg-[#E3F0F0] px-2 py-0.5 text-[#1B576E]">
              PUBLISHED {summary.tariffYear} TARIFF
            </span>
            <span className="rounded-md border border-[#B08B4B]/50 bg-[#F2F4E7] px-2 py-0.5 text-[#6E521F]">
              ESTIMATED RATE
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#D4D7C5] font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                <th className="py-2 pr-3">Line Item</th>
                <th className="py-2 pr-3">Rate Source</th>
                <th className="py-2 pr-3 text-right">Upfront Cash</th>
                <th className="py-2 pr-3 text-right">Refundable</th>
                <th className="py-2 text-right">Est. Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D7C5]/60">
              {summary.lineItems.map((item) => (
                <tr key={item.id} className="hover:bg-[#F2F4E7]/60">
                  <td className="py-2.5 pr-3 align-top">
                    <div className="font-bold text-[#09384E]">{item.label}</div>
                    <div className="font-mono text-[10px] text-[#53717F] tabular-nums mt-0.5">
                      {item.quantityLabel}
                    </div>
                    <div className="text-[11px] text-[#2D4E5E] mt-0.5 leading-snug">
                      {item.notes}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 align-top whitespace-nowrap">
                    {item.source === 'published-tariff' ? (
                      <span className="inline-flex rounded-md border border-[#1B576E]/35 bg-[#E3F0F0] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#1B576E]">
                        PUBLISHED {summary.tariffYear} TARIFF
                      </span>
                    ) : (
                      <span className="inline-flex rounded-md border border-[#B08B4B]/50 bg-[#F2F4E7] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#6E521F]">
                        ESTIMATED RATE
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 align-top text-right font-mono tabular-nums text-[#09384E] whitespace-nowrap">
                    {formatUsd(item.upfrontUsd, 2)}
                  </td>
                  <td className="py-2.5 pr-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                    {item.refundableDepositUsd > 0 ? (
                      <span className="text-[#1B7A5E] font-semibold">
                        -{formatUsd(item.refundableDepositUsd, 2)}
                        {item.refundProcessingFeeUsd && item.refundProcessingFeeUsd > 0 ? (
                          <span className="block text-[10px] text-[#6E521F]">
                            +{formatUsd(item.refundProcessingFeeUsd, 2)} proc. fee
                          </span>
                        ) : null}
                      </span>
                    ) : (
                      <span className="text-[#53717F]">—</span>
                    )}
                  </td>
                  <td className="py-2.5 align-top text-right font-mono font-bold tabular-nums text-[#09384E] whitespace-nowrap">
                    {formatUsd(item.netUsd, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#09384E] bg-[#F2F4E7]/85 font-mono text-xs font-bold text-[#09384E] tabular-nums">
                <td className="py-2.5 pr-3" colSpan={2}>
                  TOTAL ({summary.options.crewCount} crew &bull; {formatUsd(summary.costPerCrewTotalUsd, 2)}/crew &bull; {formatUsd(summary.costPerCrewPerDayUsd, 2)}/crew/day)
                </td>
                <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                  {formatUsd(summary.totalUpfrontCashUsd, 2)}
                </td>
                <td className="py-2.5 pr-3 text-right text-[#1B7A5E] whitespace-nowrap">
                  {summary.totalRefundableDepositsUsd > 0
                    ? `-${formatUsd(summary.totalRefundableDepositsUsd, 2)}`
                    : '—'}
                  {summary.totalRefundProcessingFeesUsd > 0 && (
                    <span className="block text-[10px] text-[#6E521F]">
                      +{formatUsd(summary.totalRefundProcessingFeesUsd, 2)} fee
                    </span>
                  )}
                </td>
                <td className="py-2.5 text-right whitespace-nowrap">
                  {formatUsd(summary.totalNetCostUsd, 2)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Per-Leg Cost Breakdown Table */}
      <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2 pb-2.5 border-b border-[#D4D7C5]">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              CORRIDOR LEG ECONOMICS
            </p>
            <h4 className="mt-0.5 font-display text-xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-1.5">
              <Anchor className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
              <span>Per-Leg Fuel, Slip &amp; Toll Breakdown ({summary.legBreakdown.length} Legs)</span>
            </h4>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#53717F]">
            <Fuel className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
            <span>Regional 2026 diesel &amp; slip tariffs</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#D4D7C5] font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                <th className="py-2 pr-3">Leg</th>
                <th className="py-2 pr-3 text-right">NM</th>
                <th className="py-2 pr-3 text-right">Diesel Burn</th>
                <th className="py-2 pr-3 text-right">Fuel Cost</th>
                <th className="py-2 pr-3 text-right">Marina / Anchor</th>
                <th className="py-2 pr-3 text-right">Slips</th>
                <th className="py-2 pr-3 text-right">Tolls &amp; Permits</th>
                <th className="py-2 text-right">Leg Direct Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D7C5]/60 font-mono text-[11px] tabular-nums">
              {summary.legBreakdown.map((leg) => (
                <tr key={`leg-budget-${leg.legNumber}-${leg.edgeId}`} className="hover:bg-[#F2F4E7]/60">
                  <td className="py-2 pr-3 font-sans">
                    <span className="font-mono text-[10px] font-bold text-[#8C6B2C] mr-1.5">
                      L{String(leg.legNumber).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-[#09384E]">
                      {leg.fromName} &rarr; {leg.toName}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-right text-[#2D4E5E] whitespace-nowrap">
                    {Math.round(leg.distanceNM).toLocaleString()}
                  </td>
                  <td className="py-2 pr-3 text-right text-[#2D4E5E] whitespace-nowrap">
                    {Math.round(leg.fuelLiters).toLocaleString()} L{' '}
                    <span className="text-[10px] text-[#53717F]">
                      (@${leg.fuelRateUsdPerL.toFixed(2)})
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-right text-[#09384E] whitespace-nowrap">
                    {formatUsd(leg.fuelUsd, 2)}
                  </td>
                  <td className="py-2 pr-3 text-right text-[#2D4E5E] whitespace-nowrap">
                    {leg.marinaNights}m / {leg.anchorNights}a
                  </td>
                  <td className="py-2 pr-3 text-right text-[#09384E] whitespace-nowrap">
                    {formatUsd(leg.marinaSlipUsd, 2)}
                  </td>
                  <td className="py-2 pr-3 text-right text-[#09384E] whitespace-nowrap">
                    {leg.tollsAndPermitsUsd > 0 ? formatUsd(leg.tollsAndPermitsUsd, 2) : '—'}
                  </td>
                  <td className="py-2 text-right font-bold text-[#09384E] whitespace-nowrap">
                    {formatUsd(leg.legNetTotalUsd, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-[11px] text-[#53717F] leading-relaxed pt-2 border-t border-[#D4D7C5]/70">
          {summary.disclaimer}
        </p>
      </div>
    </div>
  );
}
