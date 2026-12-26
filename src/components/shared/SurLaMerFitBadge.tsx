'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Info,
  LifeBuoy,
  OctagonAlert,
  Ruler,
} from 'lucide-react';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  evaluateAnchorageSuitability,
  type AnchorageFitVerdict,
  type AnchorageSuitabilityInput,
  type AnchorageSuitabilityVerdict,
} from '@/lib/anchorage-suitability';
import type { MooringPolicy } from '@/types/anchorage-profile';

export interface SurLaMerFitBadgeProps {
  /** Structured anchorage metadata used to evaluate vessel-fit deterministically */
  input?: AnchorageSuitabilityInput;
  /** Optional precomputed verdict; when omitted, computed live from `input` */
  evaluation?: AnchorageSuitabilityVerdict;
  /** Compact inline chip mode for dense cards and lists */
  compact?: boolean;
  /** Suppress offshore waypoints by default in cove UI unless explicitly opted in */
  showOffshoreWaypoint?: boolean;
  /** Override initial expansion of the skipper advisories panel in full mode */
  defaultExpanded?: boolean;
  className?: string;
}

function getMooringChipLabel(policy?: MooringPolicy): string {
  if (policy === 'stern-tie-required') return 'Stern-Tie';
  if (policy === 'wait-wall-only') return 'Wait Wall';
  return 'Mooring Field';
}

function formatSignedFt(value: number): string {
  const rounded = Number(value.toFixed(1));
  return `${rounded >= 0 ? '+' : ''}${rounded.toFixed(1)} ft`;
}

function getVerdictStyle(verdict: AnchorageFitVerdict): {
  pillClass: string;
  icon: 'check' | 'warn' | 'mooring' | 'alert' | 'info';
} {
  switch (verdict) {
    case 'GOOD_FIT':
      return {
        pillClass:
          'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#145F49]',
        icon: 'check',
      };
    case 'CAUTION_TIDE_OR_SCOPE':
      return {
        pillClass:
          'border-[#8C6B2C]/45 bg-[#C39F58]/20 text-[#6E521F]',
        icon: 'warn',
      };
    case 'MOORING_OR_STERN_TIE':
      return {
        pillClass:
          'border-[#1B576E]/40 bg-[#E3F0F0] text-[#09384E]',
        icon: 'mooring',
      };
    case 'OUTER_ONLY_OR_DINGHY':
      return {
        pillClass:
          'border-[#D84F29]/45 bg-[#D84F29]/10 text-[#BD3F1D]',
        icon: 'alert',
      };
    case 'NO_GO_DRAFT_OR_BRIDGE':
      return {
        pillClass:
          'border-[#9A3115] bg-[#BD3F1D] text-[#FAFBF4]',
        icon: 'alert',
      };
    case 'OFFSHORE_WAYPOINT':
    default:
      return {
        pillClass:
          'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E]',
        icon: 'info',
      };
  }
}

function VerdictIcon({
  kind,
  className = 'h-3.5 w-3.5 shrink-0',
}: {
  kind: 'check' | 'warn' | 'mooring' | 'alert' | 'info';
  className?: string;
}) {
  switch (kind) {
    case 'check':
      return <CheckCircle2 className={className} aria-hidden="true" />;
    case 'warn':
      return <AlertTriangle className={className} aria-hidden="true" />;
    case 'mooring':
      return <LifeBuoy className={className} aria-hidden="true" />;
    case 'alert':
      return <OctagonAlert className={className} aria-hidden="true" />;
    case 'info':
    default:
      return <Info className={className} aria-hidden="true" />;
  }
}

export default function SurLaMerFitBadge({
  input,
  evaluation,
  compact = false,
  showOffshoreWaypoint = false,
  defaultExpanded,
  className = '',
}: SurLaMerFitBadgeProps) {
  const result = useMemo<AnchorageSuitabilityVerdict | null>(() => {
    if (evaluation) return evaluation;
    if (!input) return null;
    return evaluateAnchorageSuitability(input);
  }, [evaluation, input]);

  const initialOpen =
    defaultExpanded ??
    Boolean(
      result &&
        result.advisories.length > 0 &&
        result.verdict !== 'GOOD_FIT'
    );
  const [advisoriesOpen, setAdvisoriesOpen] = useState(initialOpen);

  const verdict = result?.verdict;
  const hasAdvisories = Boolean(result && result.advisories.length > 0);
  useEffect(() => {
    if (defaultExpanded !== undefined) {
      setAdvisoriesOpen(defaultExpanded);
    } else {
      setAdvisoriesOpen(
        Boolean(verdict && verdict !== 'GOOD_FIT' && hasAdvisories)
      );
    }
  }, [verdict, hasAdvisories, defaultExpanded]);

  if (!result) return null;
  if (result.verdict === 'OFFSHORE_WAYPOINT' && !showOffshoreWaypoint) {
    return null;
  }

  const style = getVerdictStyle(result.verdict);
  const showOrthogonalMooringChip =
    result.requiresMooringOrSternTie &&
    result.verdict === 'CAUTION_TIDE_OR_SCOPE';
  const mooringChipLabel = getMooringChipLabel(input?.mooringPolicy);
  const showRoDisabledChip = !result.watermakerAllowed;
  const isFreshwaterFloor =
    input?.isFreshwaterOrTurbid === true || result.effectiveDraftFloorFt >= 7.8;

  const summaryTitle =
    result.advisories.length > 0
      ? result.advisories.join(' · ')
      : result.label;

  if (compact) {
    return (
      <div
        className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}
        title={summaryTitle}
      >
        <span
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${style.pillClass}`}
        >
          <VerdictIcon kind={style.icon} className="h-3 w-3 shrink-0" />
          <span>{result.label}</span>
        </span>

        {showOrthogonalMooringChip && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#1B576E]/35 bg-[#E3F0F0] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E]">
            <LifeBuoy className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{mooringChipLabel}</span>
          </span>
        )}

        {showRoDisabledChip && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#8C6B2C]/45 bg-[#F2F4E7] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#6E521F]">
            <Droplets className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>RO Disabled</span>
          </span>
        )}
      </div>
    );
  }

  const hasChainScope =
    result.requiredChain5to1Ft !== null && result.requiredChain7to1Ft !== null;
  const chain5to1Exceeds =
    result.requiredChain5to1Ft !== null &&
    result.requiredChain5to1Ft > result.chainCapacityFt;
  const chain5to1Tight =
    result.chainScopePctOf80m !== null && result.chainScopePctOf80m >= 85;
  const chain7to1Exceeds =
    result.requiredChain7to1Ft !== null &&
    result.requiredChain7to1Ft > result.chainCapacityFt;

  return (
    <div
      role="region"
      className={`rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-2.5 ${className}`}
      aria-label={`S/V Sur La Mer vessel fit: ${result.label}`}
    >
      {/* Bare uppercase brass kicker + Verdict & Orthogonal Chips */}
      <div className="space-y-1.5">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
          S/V Sur La Mer Vessel Fit &middot;{' '}
          <span className="tabular-nums">
            {SUR_LA_MER_ENVELOPE.draftFt.toFixed(2)} ft Keel
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] ${style.pillClass}`}
          >
            <VerdictIcon kind={style.icon} className="h-3.5 w-3.5 shrink-0" />
            <span>{result.label}</span>
          </span>

          {showOrthogonalMooringChip && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-[#1B576E]/35 bg-[#E3F0F0] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E]">
              <LifeBuoy className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{mooringChipLabel}</span>
            </span>
          )}

          {showRoDisabledChip && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-[#8C6B2C]/45 bg-[#F2F4E7] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#6E521F]">
              <Droplets className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>RO Disabled</span>
            </span>
          )}
        </div>
      </div>

      {/* Tabular Telemetry Readout (Keel Margin, Floor Margin, Optional 5:1 & 7:1 Scope) */}
      {(result.keelMarginMlwFt !== null ||
        result.effectiveFloorMarginFt !== null ||
        hasChainScope) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          {(result.keelMarginMlwFt !== null ||
            result.effectiveFloorMarginFt !== null) && (
            <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-2 space-y-1">
              <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                <Ruler className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                <span>Under-Keel Margin (MLW)</span>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 font-mono tabular-nums">
                {result.keelMarginMlwFt !== null && (
                  <span
                    className={`font-bold ${
                      result.keelMarginMlwFt < 0.5
                        ? 'text-[#BD3F1D]'
                        : result.keelMarginMlwFt < 3.0
                          ? 'text-[#6E521F]'
                          : 'text-[#09384E]'
                    }`}
                  >
                    {formatSignedFt(result.keelMarginMlwFt)}{' '}
                    <span className="font-normal text-[10px] text-[#53717F]">
                      vs {SUR_LA_MER_ENVELOPE.draftFt.toFixed(2)} ft keel
                    </span>
                  </span>
                )}
                {result.effectiveFloorMarginFt !== null && (
                  <span
                    className={`text-[10px] font-semibold ${
                      result.effectiveFloorMarginFt < 0
                        ? 'text-[#BD3F1D]'
                        : 'text-[#2D4E5E]'
                    }`}
                  >
                    {formatSignedFt(result.effectiveFloorMarginFt)} vs{' '}
                    {result.effectiveDraftFloorFt.toFixed(2)} ft{' '}
                    {isFreshwaterFloor ? 'FW floor' : 'coastal floor'}
                  </span>
                )}
              </div>
            </div>
          )}

          {hasChainScope &&
            result.requiredChain5to1Ft !== null &&
            result.requiredChain7to1Ft !== null && (
              <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-2 space-y-1">
                <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                  <Anchor
                    className="h-3 w-3 text-[#8C6B2C]"
                    aria-hidden="true"
                  />
                  <span>
                    80 m Chain Scope
                    {result.highWaterDepthFt !== null
                      ? ` (${result.highWaterDepthFt.toFixed(1)} ft MHW)`
                      : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 font-mono tabular-nums">
                  <span
                    className={`font-bold ${
                      chain5to1Exceeds
                        ? 'text-[#BD3F1D]'
                        : chain5to1Tight
                          ? 'text-[#6E521F]'
                          : 'text-[#09384E]'
                    }`}
                  >
                    5:1 {Math.round(result.requiredChain5to1Ft)} ft
                    {result.chainScopePctOf80m !== null
                      ? ` (${result.chainScopePctOf80m}%)`
                      : ''}
                  </span>
                  <span
                    className={`text-[10px] font-semibold ${
                      chain7to1Exceeds ? 'text-[#6E521F]' : 'text-[#2D4E5E]'
                    }`}
                  >
                    7:1 {Math.round(result.requiredChain7to1Ft)} ft /{' '}
                    {Math.round(result.chainCapacityFt)} ft
                  </span>
                </div>
              </div>
            )}
        </div>
      )}

      {/* Expandable Skipper Advisories (1px sailcloth-300 hairline rule) */}
      {result.advisories.length > 0 && (
        <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7]">
          <button
            type="button"
            onClick={() => setAdvisoriesOpen((v) => !v)}
            aria-expanded={advisoriesOpen}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] hover:bg-[#E8EBD8]/60 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] transition-colors cursor-pointer"
          >
            <span className="tabular-nums">
              Skipper Advisories ({result.advisories.length})
            </span>
            {advisoriesOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-[#53717F]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-[#53717F]" aria-hidden="true" />
            )}
          </button>

          {advisoriesOpen && (
            <ul className="border-t border-[#D4D7C5] px-3 py-2 space-y-1.5 text-xs text-[#2D4E5E]">
              {result.advisories.map((advisory, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-snug">
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${
                      result.tone === 'coral'
                        ? 'bg-[#D84F29]'
                        : result.tone === 'brass'
                          ? 'bg-[#8C6B2C]'
                          : 'bg-[#1B576E]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{advisory}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
