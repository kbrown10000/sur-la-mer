'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  Check,
  Compass,
  Copy,
  DollarSign,
  Download,
  FileText,
  Globe,
  Printer,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  getVariantScenarioId,
  resolveKnownVoyageById,
  UPPER_LAKES_VARIANT_SUMMARY,
  VOYAGE_VARIANT_SUMMARIES,
  type ExtendedVariantCode,
} from '@/data/network/voyage-presets';
import {
  generateMultiLegFloatPlanText,
  generateMultiLegVoyageGpx,
  getVoyageGpxFilename,
} from '@/lib/nautical-gpx';
import type { VoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import {
  buildVoyageDossierUrl,
  isTransientDossierScenarioId,
  mapVesselIdToQueryParam,
  saveVoyageDossierDraft,
  shouldPersistDossierDraft,
} from '@/lib/voyage-dossier';
import {
  getVerdictBadgeClasses,
  VerdictIcon,
} from '@/components/voyages/VesselCompatibilityRibbon';
import type { VoyageBudgetSummary } from '@/types/budget';
import type { PlannerAnchorage } from '@/types/planner';
import type {
  RankedRouteCandidate,
  RouteVoteTier,
  VoyageRouteTally,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export interface ScenarioComparatorDrawerProps {
  activeScenario: VoyageScenario;
  activeTimeline: VoyageTimelineResult;
  activeLedger: VoyageRegulatoryLedger;
  activeBudgetSummary?: VoyageBudgetSummary;
  comparedCandidates: RankedRouteCandidate[];
  selectedCandidateId: string;
  onSelectCandidate: (candidate: RankedRouteCandidate) => void;
  vessel: VesselEnvelope;
  shareUrl: string;
  onLoadVariant?: (code: ExtendedVariantCode) => void;
  activeVariantCode?: ExtendedVariantCode | null;
  tallies?: Record<string, VoyageRouteTally>;
  myVotes?: Record<string, RouteVoteTier>;
  onVote?: (voyageId: string, tier: RouteVoteTier) => Promise<void>;
  onRemoveVote?: (voyageId: string) => Promise<void>;
  customAnchorages?: PlannerAnchorage[];
  onOpenDossier?: () => void;
  onInspectOnMap?: () => void;
}

function computePeakHazardRiskPct(timeline: VoyageTimelineResult): number {
  let peak = 0;
  for (const leg of timeline.legs) {
    const edge = CORRIDOR_EDGE_MAP.get(leg.edgeId);
    if (!edge || !edge.monthly.length) continue;
    const departMonth = new Date(leg.departDateIso).getUTCMonth();
    const row = edge.monthly[departMonth];
    if (row && Number.isFinite(row.stormRiskPct) && row.stormRiskPct > peak) {
      peak = row.stormRiskPct;
    }
  }
  return Math.round(peak);
}

function triggerClientBlobDownload(
  content: string,
  filename: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function formatMoney(amount: number, currency: string): string {
  const prefix = currency === 'EUR' ? '€' : currency === 'CAD' ? 'CA$' : '$';
  return `${prefix}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildScenarioForGpxExport(
  activeScenario: VoyageScenario,
  activeTimeline: VoyageTimelineResult
): VoyageScenario {
  return {
    ...activeScenario,
    defaultStartDateIso: activeTimeline.startDateIso.slice(0, 10),
  };
}

export default function ScenarioComparatorDrawer({
  activeScenario,
  activeTimeline,
  activeLedger,
  activeBudgetSummary,
  comparedCandidates,
  selectedCandidateId,
  onSelectCandidate,
  vessel,
  shareUrl,
  onLoadVariant,
  activeVariantCode = null,
  tallies,
  myVotes,
  onVote,
  onRemoveVote,
  customAnchorages,
  onOpenDossier,
  onInspectOnMap,
}: ScenarioComparatorDrawerProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const destNode = NAV_NODE_MAP.get(activeScenario.destinationNodeId);
  const isJoinableScenario =
    Boolean(resolveKnownVoyageById(activeScenario.id)) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      activeScenario.id
    );

  // Surface relevant secondary variant cards (A1/A3/A4, B3_CHICAGO, or C2/C3) when modeling those route families
  const relevantVariants = useMemo(() => {
    const origin = activeScenario.originNodeId;
    const dest = activeScenario.destinationNodeId;
    if (origin === 'santa-barbara' && (dest === 'toronto' || dest === 'key-west' || dest === 'miami' || dest === 'chicago-monroe')) {
      return VOYAGE_VARIANT_SUMMARIES.filter((v) => v.parentFamily === 'A');
    }
    if (origin === 'miami' && (dest === 'toronto' || dest === 'chicago-monroe')) {
      return [UPPER_LAKES_VARIANT_SUMMARY];
    }
    if (origin === 'gibraltar' && (dest === 'toronto' || dest === 'halifax' || dest === 'montreal')) {
      return VOYAGE_VARIANT_SUMMARIES.filter((v) => v.parentFamily === 'C');
    }
    return [];
  }, [activeScenario]);

  const dossierFallbackHref = useMemo(() => {
    const isCustomUnsaved =
      activeScenario.id.endsWith('-custom') ||
      (!activeScenario.isCuratedPreset &&
        !resolveKnownVoyageById(activeScenario.id) &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          activeScenario.id
        ));
    return buildVoyageDossierUrl({
      scenarioIdOrSlug: isCustomUnsaved ? undefined : activeScenario.id,
      origin: activeScenario.originNodeId,
      dest: activeScenario.destinationNodeId,
      startDateIso: activeTimeline.startDateIso.slice(0, 10),
      vesselId: vessel.id,
      variant: activeVariantCode ?? undefined,
    });
  }, [activeScenario, activeTimeline.startDateIso, vessel.id, activeVariantCode]);

  const handleCopyShareUrl = async () => {
    const targetUrl =
      shareUrl || (typeof window !== 'undefined' ? window.location.href : '');
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(targetUrl);
        setCopyStatus('copied');
        window.setTimeout(() => setCopyStatus('idle'), 2200);
      } else {
        setCopyStatus('error');
        window.setTimeout(() => setCopyStatus('idle'), 2600);
      }
    } catch {
      setCopyStatus('error');
      window.setTimeout(() => setCopyStatus('idle'), 2600);
    }
  };

  const handleDownloadGpx = () => {
    const syncedScenario = buildScenarioForGpxExport(activeScenario, activeTimeline);
    const xml = generateMultiLegVoyageGpx(
      syncedScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      vessel,
      undefined,
      customAnchorages
    );
    const filename = getVoyageGpxFilename(syncedScenario);
    triggerClientBlobDownload(xml, filename, 'application/gpx+xml;charset=utf-8');
  };

  const handleDownloadFloatPlan = () => {
    const text = generateMultiLegFloatPlanText(
      activeScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      vessel,
      activeTimeline,
      activeLedger,
      customAnchorages,
      activeBudgetSummary
    );
    const gpxName = getVoyageGpxFilename(activeScenario);
    const txtName = gpxName.replace(/\.gpx$/i, '-float-plan.txt');
    triggerClientBlobDownload(text, txtName, 'text/plain;charset=utf-8');
  };

  const handleLaunchDossier = () => {
    if (onOpenDossier) {
      onOpenDossier();
      return;
    }
    const knownStatic = resolveKnownVoyageById(activeScenario.id) ?? null;
    const isTransientId = isTransientDossierScenarioId(activeScenario.id);
    const isCustomUnsaved = shouldPersistDossierDraft({
      scenario: activeScenario,
      referenceMatch: knownStatic,
    });
    const draftKey = isCustomUnsaved
      ? saveVoyageDossierDraft({
          scenario: activeScenario,
          startDateIso: activeTimeline.startDateIso.slice(0, 10),
          vesselKey: mapVesselIdToQueryParam(vessel.id),
          customAnchorages,
          createdAtIso: new Date().toISOString(),
        })
      : null;
    const url = buildVoyageDossierUrl({
      scenarioIdOrSlug: isTransientId ? undefined : activeScenario.id,
      origin: activeScenario.originNodeId,
      dest: activeScenario.destinationNodeId,
      startDateIso: activeTimeline.startDateIso.slice(0, 10),
      vesselId: vessel.id,
      variant: activeVariantCode ?? undefined,
      draftKey,
    });
    if (typeof window !== 'undefined') {
      window.location.assign(url);
    }
  };

  const currencySummaries = Object.values(activeLedger.totalsByCurrency).filter(
    (s): s is NonNullable<typeof s> => Boolean(s)
  );

  return (
    <section
      aria-label="Scenario Comparator, Tolls, Clearances and Export"
      className="space-y-6"
    >
      {/* Export & Action Bar */}
      <div className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-5 sm:p-6 text-[#FAFBF4]">
        <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              CHARTPLOTTER EXPORT &amp; FLOAT PLAN DOSSIER
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none">
              {activeScenario.title}
            </h2>
            <p className="mt-1 font-mono text-xs text-[#CBE3E6] tabular-nums">
              {activeTimeline.totalDistanceNM.toLocaleString()} NM &bull;{' '}
              {activeTimeline.totalUnderwayDays} sea days &bull;{' '}
              {activeTimeline.totalLayoverDays} layover days &bull;{' '}
              {activeTimeline.totalLocks} locks &bull; Est. Net Tolls{' '}
              {formatMoney(activeLedger.estimatedUsdSummary.netCostUsd, 'USD')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {onInspectOnMap && (
              <button
                type="button"
                onClick={onInspectOnMap}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#FAFBF4] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] cursor-pointer"
              >
                <span>Inspect on Map</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#D84F29]" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadGpx}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4] cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Multi-Leg GPX 1.1</span>
            </button>
            {onOpenDossier ? (
              <button
                type="button"
                onClick={handleLaunchDossier}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#C39F58]/80 bg-[#FAFBF4]/15 hover:bg-[#FAFBF4]/25 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] cursor-pointer"
              >
                <Printer className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
                <span>Open Printable Dossier</span>
              </button>
            ) : (
              <Link
                href={dossierFallbackHref}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#C39F58]/80 bg-[#FAFBF4]/15 hover:bg-[#FAFBF4]/25 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <Printer className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
                <span>Open Printable Dossier</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleDownloadFloatPlan}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#C39F58]/60 bg-[#FAFBF4]/10 hover:bg-[#FAFBF4]/20 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] cursor-pointer"
            >
              <FileText className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
              <span>Float Plan (.txt)</span>
            </button>
            {isJoinableScenario && (
              <Link
                href={`/join?voyage=${encodeURIComponent(activeScenario.id)}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#C39F58]/60 bg-[#FAFBF4]/10 hover:bg-[#FAFBF4]/20 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <Anchor className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
                <span>Claim Legs</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#CBE3E6]/40 bg-[#062535] hover:bg-[#1B576E] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] cursor-pointer"
            >
              {copyStatus === 'copied' ? (
                <>
                  <Check className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
                  <span>URL Copied</span>
                </>
              ) : copyStatus === 'error' ? (
                <>
                  <Copy className="h-4 w-4 text-[#D84F29]" aria-hidden="true" />
                  <span>Copy Unavailable</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#CBE3E6]" aria-hidden="true" />
                  <span>Copy Shareable URL</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Side-by-Side Pareto Scenario Comparison Table */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2 pb-4 border-b border-[#D4D7C5]">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              PARETO-DISTINCT CORRIDOR COMPARISON
            </p>
            <h3 className="mt-1 font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-2">
              <Scale className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
              <span>Side-by-Side Modeled Alternatives ({comparedCandidates.length})</span>
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#53717F]">
            Click any alternative row to inspect its map track, timeline &amp; tolls
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D4D7C5] font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                <th className="py-2 pr-3">Alternative Corridor</th>
                <th className="py-2 pr-3 text-right">Distance</th>
                <th className="py-2 pr-3 text-right">Sea Days</th>
                <th className="py-2 pr-3 text-right">Layover</th>
                <th className="py-2 pr-3 text-right">Locks</th>
                <th className="py-2 pr-3">Rig / Mast</th>
                <th className="py-2 pr-3 text-right">Peak Risk</th>
                <th className="py-2 text-right">Verdict</th>
                {onInspectOnMap && (
                  <th className="py-2 pl-3 text-right">Chart</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4D7C5]/70 text-xs">
              {comparedCandidates.map((cand) => {
                const isSelected = cand.id === selectedCandidateId;
                const badge = getVerdictBadgeClasses(cand.overallVerdict);
                const peakRisk = computePeakHazardRiskPct(cand.timeline);
                const selectedCellBorder = isSelected ? 'border-y border-[#09384E]' : '';
                return (
                  <tr
                    key={cand.id}
                    onClick={() => onSelectCandidate(cand)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#CBE3E6]/65' : 'hover:bg-[#F2F4E7]/80'
                    }`}
                  >
                    <td className={`py-3 pr-3 ${selectedCellBorder}`}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectCandidate(cand);
                        }}
                        aria-pressed={isSelected}
                        className="inline-flex items-center gap-2 text-left rounded-md px-1 -mx-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
                      >
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            isSelected ? 'bg-[#D84F29]' : 'bg-[#1B576E]/50'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="font-bold text-[#09384E]">{cand.label}</span>
                        {isSelected && (
                          <span className="ml-1.5 inline-flex items-center rounded-full bg-[#09384E] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#FAFBF4]">
                            Active
                          </span>
                        )}
                      </button>
                      {cand.paretoTags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1.5 pl-4">
                          {cand.paretoTags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md border border-[#C39F58]/50 bg-[#FAFBF4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#8C6B2C]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className={`py-3 pr-3 text-right font-mono font-bold text-[#09384E] tabular-nums whitespace-nowrap ${selectedCellBorder}`}>
                      {cand.totalDistanceNM.toLocaleString()} NM
                    </td>
                    <td className={`py-3 pr-3 text-right font-mono text-[#2D4E5E] tabular-nums whitespace-nowrap ${selectedCellBorder}`}>
                      {cand.totalUnderwayDays}d
                    </td>
                    <td className={`py-3 pr-3 text-right font-mono text-[#2D4E5E] tabular-nums whitespace-nowrap ${selectedCellBorder}`}>
                      {cand.totalLayoverDays > 0 ? `${cand.totalLayoverDays}d` : '—'}
                    </td>
                    <td className={`py-3 pr-3 text-right font-mono font-bold text-[#09384E] tabular-nums ${selectedCellBorder}`}>
                      {cand.totalLocks}
                    </td>
                    <td className={`py-3 pr-3 font-mono text-[11px] whitespace-nowrap ${selectedCellBorder}`}>
                      {cand.mastUnstepRequired ? (
                        <span className="font-bold text-[#B45309]">Unstep Required</span>
                      ) : (
                        <span className="font-bold text-[#1B7A5E]">Mast-Up</span>
                      )}
                    </td>
                    <td className={`py-3 pr-3 text-right font-mono text-[#2D4E5E] tabular-nums whitespace-nowrap ${selectedCellBorder}`}>
                      {peakRisk}%
                    </td>
                    <td className={`py-3 text-right whitespace-nowrap ${selectedCellBorder}`}>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${badge.bg} ${badge.text} ${badge.border}`}
                      >
                        <VerdictIcon verdict={cand.overallVerdict} className="h-3 w-3" />
                        <span>{badge.label}</span>
                      </span>
                    </td>
                    {onInspectOnMap && (
                      <td className={`py-3 pl-3 text-right whitespace-nowrap ${selectedCellBorder}`}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCandidate(cand);
                            onInspectOnMap();
                          }}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#09384E] bg-[#09384E] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#FAFBF4] hover:bg-[#1B576E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
                        >
                          <span>Inspect on Map</span>
                          <ArrowRight className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Relevant Secondary Variant Reference Cards (A1/A3/A4, B3_CHICAGO, or C2/C3) */}
        {relevantVariants.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#D4D7C5]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] mb-2.5">
              LOADABLE CORRIDOR VARIANTS IN THIS ROUTE FAMILY
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {relevantVariants.map((variant) => {
                const variantId = getVariantScenarioId(variant.code);
                const isActiveVariant =
                  activeVariantCode === variant.code || activeScenario.id === variantId;
                const vBadge = getVerdictBadgeClasses(variant.expectedVerdict);
                const variantTally = tallies?.[variantId];
                const myVariantVote = myVotes?.[variantId];
                const displayCode =
                  variant.code === 'B3_CHICAGO'
                    ? 'Upper Lakes B3'
                    : `Variant ${variant.code}`;
                return (
                  <div
                    key={variant.code}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                      isActiveVariant
                        ? 'border-[#09384E] bg-[#E3F0F0]/55 ring-1 ring-[#09384E] shadow-sm'
                        : 'border-[#D4D7C5] bg-[#F2F4E7]/70'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums">
                          {displayCode} &bull; {variant.distanceNM.toLocaleString()} NM
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isActiveVariant && (
                            <span className="inline-flex items-center rounded-full bg-[#09384E] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#FAFBF4]">
                              Active
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${vBadge.bg} ${vBadge.text} ${vBadge.border}`}
                          >
                            {variant.expectedVerdict === 'CONDITIONAL_MAST_DOWN'
                              ? 'MAST DOWN'
                              : variant.expectedVerdict}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-xs font-bold text-[#09384E] leading-snug">
                        {variant.title}
                      </p>
                      <p className="mt-1 text-[11px] text-[#2D4E5E] leading-relaxed">
                        {variant.notes}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#D4D7C5]">
                      {onLoadVariant && (
                        <button
                          type="button"
                          aria-pressed={isActiveVariant}
                          onClick={() => {
                            onLoadVariant(variant.code);
                            onInspectOnMap?.();
                          }}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                            isActiveVariant
                              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                              : 'border-[#B08B4B] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                          }`}
                        >
                          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isActiveVariant ? 'Loaded on Map' : 'Load on Map'}</span>
                        </button>
                      )}

                      {onVote && (
                        <button
                          type="button"
                          aria-pressed={Boolean(myVariantVote)}
                          aria-label={
                            myVariantVote
                              ? `Remove vote for ${displayCode}`
                              : `Vote for ${displayCode}`
                          }
                          onClick={() => {
                            if (myVariantVote && onRemoveVote) {
                              void onRemoveVote(variantId);
                            } else {
                              void onVote(variantId, 'would_join');
                            }
                          }}
                          className={`inline-flex min-h-[38px] items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B7A5E] ${
                            myVariantVote
                              ? 'border-[#1B7A5E] bg-[#1B7A5E] text-white'
                              : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                          }`}
                        >
                          <Star className="h-3 w-3" aria-hidden="true" />
                          <span>{variantTally?.totalBackers ?? 0}</span>
                        </button>
                      )}

                      <Link
                        href={`/join?voyage=${encodeURIComponent(variantId)}`}
                        className="ml-auto inline-flex min-h-[38px] items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#1B576E] hover:text-[#D84F29] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] rounded"
                      >
                        <span>Claim Legs</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Two-Column Regulatory Dossier: Itemized 2026 Tolls + Border Clearances */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Itemized 2026 Tolls & Refundable Deposits Ledger */}
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D4D7C5]">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                VERSIONED TRANSIT FEE LEDGER
              </p>
              <h3 className="mt-1 font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-[#8C6B2C]" aria-hidden="true" />
                <span>2026 Tolls, Deposits &amp; Net Cost</span>
              </h3>
            </div>
          </div>

          {activeLedger.feeItems.length === 0 ? (
            <p className="mt-4 text-xs text-[#2D4E5E] leading-relaxed">
              No published canal or lock transit fees apply to this corridor selection (e.g., NYS Erie &amp; Oswego Canals are fee-free for recreational vessels). Budget local marina dockage and customs fees separately.
            </p>
          ) : (
            <>
              <div className="mt-4 space-y-2.5">
                {activeLedger.feeItems.map((item) => (
                  <div
                    key={`${item.edgeId}-${item.feeId}`}
                    className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#09384E]">{item.label}</div>
                        <div className="font-mono text-[10px] text-[#8C6B2C] mt-0.5">
                          Tariff: {item.tariffVersion} &bull; {item.corridorName}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-xs font-bold text-[#09384E]">
                          Net: {formatMoney(item.netCost, item.currency)}
                        </div>
                        <div className="text-[10px] text-[#53717F]">
                          Upfront: {formatMoney(item.upfrontCash, item.currency)}
                        </div>
                      </div>
                    </div>
                    {item.refundableDepositAmount > 0 && (
                      <div className="mt-1.5 font-mono text-[11px] text-[#1B7A5E] tabular-nums">
                        Includes {formatMoney(item.refundableDepositAmount, item.currency)} refundable deposit
                        {item.refundProcessingFee > 0
                          ? ` (less ${formatMoney(item.refundProcessingFee, item.currency)} refund fee)`
                          : ''}
                      </div>
                    )}
                    <p className="mt-1 text-[11px] text-[#2D4E5E] leading-relaxed">
                      {item.notes}
                    </p>
                  </div>
                ))}
              </div>

              {/* Currency & USD Totals Summary */}
              <div className="mt-4 rounded-xl border border-[#1B576E]/30 bg-[#E3F0F0]/70 p-4 space-y-2 min-w-0">
                {currencySummaries.map((cs) => (
                  <div
                    key={cs.currency}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 font-mono text-xs text-[#09384E] tabular-nums min-w-0"
                  >
                    <span className="font-bold shrink-0">{cs.currency} Subtotal</span>
                    <span className="break-words sm:text-right">
                      Upfront {formatMoney(cs.upfrontCash, cs.currency)} &minus; Deposit{' '}
                      {formatMoney(cs.refundableDeposits, cs.currency)} + Fee{' '}
                      {formatMoney(cs.refundProcessingFees, cs.currency)} ={' '}
                      <strong>{formatMoney(cs.netCost, cs.currency)} Net</strong>
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#1B576E]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 font-mono text-xs font-bold text-[#09384E] tabular-nums min-w-0">
                  <span className="shrink-0">Estimated Total (USD Normalized)</span>
                  <span className="break-words sm:text-right">
                    Upfront {formatMoney(activeLedger.estimatedUsdSummary.upfrontCashUsd, 'USD')} &bull; Net{' '}
                    {formatMoney(activeLedger.estimatedUsdSummary.netCostUsd, 'USD')}
                  </span>
                </div>
              </div>
            </>
          )}

          {activeLedger.speedSurchargeAdvisories.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#8C6B2C]/40 bg-[#F2F4E7] p-3 text-xs text-[#2D4E5E]">
              {activeLedger.speedSurchargeAdvisories.map((adv) => (
                <div key={adv.edgeId} className="flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{adv.advisory}</span>
                </div>
              ))}
            </div>
          )}

          <p className="mt-3 text-[11px] text-[#53717F] leading-relaxed">
            {activeLedger.freshnessDisclaimer}
          </p>
        </div>

        {/* Chronological Border Clearances + Destination Berthing Dossier */}
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="pb-3 border-b border-[#D4D7C5]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                CHRONOLOGICAL CUSTOMS &amp; SOVEREIGN PROTOCOL
              </p>
              <h3 className="mt-1 font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase leading-none flex items-center gap-2">
                <Globe className="h-5 w-5 text-[#1B576E]" aria-hidden="true" />
                <span>Border Clearances Checklist ({activeLedger.clearances.length})</span>
              </h3>
            </div>

            {activeLedger.clearances.length === 0 ? (
              <p className="mt-4 text-xs text-[#2D4E5E]">
                Domestic corridor sequence — no international customs border crossings triggered.
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {activeLedger.clearances.map((entry) => (
                  <li
                    key={`${entry.stepNumber}-${entry.rule.id}`}
                    className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/65 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[#09384E] flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#1B7A5E]" aria-hidden="true" />
                        <span>
                          Step {entry.stepNumber}: {entry.rule.jurisdiction}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] font-bold text-[#8C6B2C] tabular-nums">
                        {entry.fromCustomsZone} &rarr; {entry.toCustomsZone} &bull; v{entry.rule.lastVerifiedYear}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#2D4E5E] leading-relaxed">
                      {entry.rule.procedure}
                    </p>
                    {entry.rule.phoneOrPortal && (
                      <p className="mt-1 font-mono text-[11px] font-bold text-[#1B576E] tabular-nums">
                        Contact / Portal: {entry.rule.phoneOrPortal}
                      </p>
                    )}
                    {entry.rule.inTransitExemptionNote && (
                      <p className="mt-1 text-[11px] text-[#09384E] bg-[#E3F0F0]/70 rounded-lg px-2.5 py-1.5">
                        <strong>In-Transit Rule:</strong> {entry.rule.inTransitExemptionNote}
                      </p>
                    )}
                    {entry.rule.restrictionsWarning && (
                      <p className="mt-1 text-[11px] text-[#D84F29]">
                        <strong>Warning:</strong> {entry.rule.restrictionsWarning}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Destination Berthing Dossier (including Toronto Harbour Deep-Draft Advisory) */}
          {destNode && destNode.berthingNotes && (
            <div className="rounded-xl border border-[#C39F58] bg-[#F2F4E7] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-[#09384E]">
                  <Anchor className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                  <span>Destination Berthing Dossier: {destNode.name}</span>
                </div>
                {destNode.maxTransientLoaFt !== undefined && (
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#8C6B2C] tabular-nums">
                    Max Transient LOA: {destNode.maxTransientLoaFt} ft
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-[#2D4E5E] leading-relaxed">
                {destNode.berthingNotes}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
