'use client';

import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Compass,
  Fuel,
  Lock,
  SlidersHorizontal,
  Snowflake,
  Waves,
  Wind,
} from 'lucide-react';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { evaluateOpposingCurrentFuelRange } from '@/lib/corridor-physics';
import {
  getVerdictBadgeClasses,
  VerdictIcon,
} from '@/components/voyages/VesselCompatibilityRibbon';
import type { VoyageCLayoverHubId } from '@/data/network/voyage-presets';
import type {
  SeasonalGateWindow,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export interface MultiSeasonTimelineProps {
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  vessel: VesselEnvelope;
  startDateIso: string;
  onChangeStartDate: (isoDate: string) => void;
  selectedLegIndex?: number | null;
  onSelectLeg?: (legIndex: number) => void;
  onSelectLayoverHub?: (hubId: VoyageCLayoverHubId) => void;
  activeLayoverHubId?: string;
  onAdjustLayoverResume?: (monthIndex: number, day: number) => void;
  onOpenStopCustomizer?: () => void;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatShortDate(iso: string): string {
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return datePart;
  return `${MONTH_SHORT[m - 1] ?? 'Jan'} ${d}, ${y}`;
}

function getGateIcon(gateType: SeasonalGateWindow['gateType']) {
  switch (gateType) {
    case 'tropical-cyclone':
      return <Wind className="h-3.5 w-3.5 text-[#D84F29]" aria-hidden="true" />;
    case 'sea-ice-icebergs':
      return <Snowflake className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />;
    case 'pleasure-craft-locks':
      return <Lock className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />;
    case 'scheduled-closure':
      return <AlertTriangle className="h-3.5 w-3.5 text-[#D84F29]" aria-hidden="true" />;
  }
}

export function computeStLawrenceFuelAdvisory(
  scenario: VoyageScenario,
  vessel: VesselEnvelope
) {
  const stLawrenceIds = new Set([
    'tadoussac-to-quebec-city',
    'quebec-city-to-montreal',
    'montreal-to-kingston-seaway',
  ]);
  const matchedEdges = scenario.corridorRefs
    .filter((ref) => stLawrenceIds.has(ref.edgeId) && ref.direction === 'forward')
    .map((ref) => CORRIDOR_EDGE_MAP.get(ref.edgeId))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));

  if (matchedEdges.length === 0) return null;

  const totalChannelNM = matchedEdges.reduce((sum, e) => sum + e.distanceNM, 0);
  const startNode = NAV_NODE_MAP.get(matchedEdges[0].fromNodeId);
  const endNode = NAV_NODE_MAP.get(
    matchedEdges[matchedEdges.length - 1].toNodeId
  );
  const stretchStartName = (
    startNode?.shortName ?? matchedEdges[0].fromNodeId
  )
    .split(',')[0]
    .trim();
  const stretchEndName = (
    endNode?.shortName ?? matchedEdges[matchedEdges.length - 1].toNodeId
  )
    .split(',')[0]
    .trim();

  const fuelRange = evaluateOpposingCurrentFuelRange(
    totalChannelNM,
    vessel,
    -2.8,
    {
      intermediateFuelStops: [
        'Tadoussac',
        'Quebec City',
        'Trois-Rivières',
        'Montreal',
      ],
      tidalGateRequired: true,
    }
  );
  const peakEbbCheck = evaluateOpposingCurrentFuelRange(
    110,
    vessel,
    -6.5,
    { tidalGateRequired: true }
  );

  const rangeComparisonText = fuelRange.exceedsRange
    ? `shorter than the ${totalChannelNM} NM ${stretchStartName} → ${stretchEndName} stretch`
    : `covering the ${totalChannelNM} NM ${stretchStartName} → ${stretchEndName} stretch (maintain fuel reserve and plan tidal gates before peak ebb)`;

  return {
    totalChannelNM,
    stretchStartName,
    stretchEndName,
    fuelRange,
    peakEbbCheck,
    rangeComparisonText,
    fuelStops: ['Tadoussac', 'Quebec City', 'Trois-Rivières', 'Montreal'],
  };
}

export default function MultiSeasonTimeline({
  scenario,
  timeline,
  vessel,
  startDateIso,
  onChangeStartDate,
  selectedLegIndex,
  onSelectLeg,
  onSelectLayoverHub,
  activeLayoverHubId,
  onAdjustLayoverResume,
  onOpenStopCustomizer,
}: MultiSeasonTimelineProps) {
  // Collect distinct 4-gate seasonal rules active along this scenario
  const seasonalGates = useMemo(() => {
    const seen = new Map<
      string,
      {
        corridorName: string;
        gate: SeasonalGateWindow;
      }
    >();
    for (const ref of scenario.corridorRefs) {
      const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
      if (!edge) continue;
      for (const gate of edge.constraints.seasonalGates ?? []) {
        const key = `${gate.gateType}:${gate.label}`;
        if (!seen.has(key)) {
          seen.set(key, { corridorName: edge.name, gate });
        }
      }
    }
    return Array.from(seen.values());
  }, [scenario]);

  // Detect St. Lawrence upriver stretch for opposing-current fuel range advisory
  const stLawrenceFuelAnalysis = useMemo(
    () => computeStLawrenceFuelAdvisory(scenario, vessel),
    [scenario, vessel]
  );

  // Detect westbound Strait of Gibraltar departure for reverse-direction tidal & orca tactics
  const hasWestboundGibraltar = useMemo(() => {
    return scenario.corridorRefs.some(
      (ref) =>
        ref.edgeId === 'gibraltar-to-canaries' ||
        ref.edgeId === 'gibraltar-to-azores-westbound' ||
        (ref.edgeId === 'horta-to-gibraltar' && ref.direction === 'reverse')
    );
  }, [scenario]);

  // Build unified horizontal timeline blocks (legs + layovers) scaled proportionally to elapsed days
  const timelineBlocks = useMemo(() => {
    const startMs = new Date(timeline.startDateIso).getTime();
    const endMs = new Date(timeline.endDateIso).getTime();
    const spanMs = Math.max(24 * 3600_000, endMs - startMs);

    interface BlockItem {
      id: string;
      kind: 'leg' | 'layover';
      label: string;
      sublabel: string;
      startPct: number;
      widthPct: number;
      verdict?: VoyageTimelineResult['overallVerdict'];
      legIndex?: number;
    }

    const items: BlockItem[] = [];

    timeline.legs.forEach((leg) => {
      const s = new Date(leg.departDateIso).getTime();
      const e = new Date(leg.arriveDateIso).getTime();
      const leftPct = Math.max(0, Math.min(98, ((s - startMs) / spanMs) * 100));
      const rawWidth = Math.max(2.2, ((e - s) / spanMs) * 100);
      const fromShort = NAV_NODE_MAP.get(leg.fromNodeId)?.shortName || leg.fromNodeId;
      const toShort = NAV_NODE_MAP.get(leg.toNodeId)?.shortName || leg.toNodeId;
      items.push({
        id: `leg-${leg.legIndex}-${leg.edgeId}`,
        kind: 'leg',
        label: `${fromShort} → ${toShort}`,
        sublabel: `${leg.distanceNM} NM • ${leg.underwayDays}d`,
        startPct: leftPct,
        widthPct: Math.min(100 - leftPct, rawWidth),
        verdict: leg.feasibility.verdict,
        legIndex: leg.legIndex,
      });
    });

    timeline.layovers.forEach((lv, idx) => {
      const s = new Date(lv.arriveDateIso).getTime();
      const e = new Date(lv.resumeDateIso).getTime();
      const leftPct = Math.max(0, Math.min(96, ((s - startMs) / spanMs) * 100));
      const rawWidth = Math.max(4, ((e - s) / spanMs) * 100);
      items.push({
        id: `layover-${idx}-${lv.nodeId}`,
        kind: 'layover',
        label: `${lv.nodeName} Layover`,
        sublabel: `${lv.stayDays}d (${lv.reason})`,
        startPct: leftPct,
        widthPct: Math.min(100 - leftPct, rawWidth),
      });
    });

    return items;
  }, [timeline]);

  const latestVerifiedYear = useMemo(() => {
    let yr = 2026;
    for (const item of seasonalGates) {
      if (item.gate.lastVerifiedYear > yr) yr = item.gate.lastVerifiedYear;
    }
    return yr;
  }, [seasonalGates]);

  return (
    <section
      aria-label="Multi-Season Timeline and Seasonal Gates"
      className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6"
    >
      {/* Header + Date Picker */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#D4D7C5]">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            MULTI-SEASON TIMELINE &amp; 4-GATE SEASONAL CALENDAR
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
            {timeline.spansCalendarYears.length > 1
              ? `MULTI-YEAR SCHEDULE (${timeline.spansCalendarYears.join(' → ')})`
              : `SINGLE-SEASON SCHEDULE (${timeline.spansCalendarYears[0] ?? 2027})`}
          </h2>
          <p className="mt-1.5 font-mono text-xs text-[#2D4E5E] tabular-nums">
            Depart {formatShortDate(timeline.startDateIso)} &rarr; Arrive {formatShortDate(timeline.endDateIso)} &bull;{' '}
            {timeline.totalUnderwayDays} sea days &bull; {timeline.totalAnchorDays} anchor days &bull;{' '}
            {timeline.totalLayoverDays} layover days ({timeline.totalElapsedDays} total days)
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {onOpenStopCustomizer && (
            <button
              type="button"
              onClick={onOpenStopCustomizer}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-full border border-[#B08B4B] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
              <span>Customize Stops &amp; Nights</span>
            </button>
          )}
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
              <span>Departure Date (UTC)</span>
            </span>
            <input
              type="date"
              aria-label="Voyage departure date"
              value={startDateIso.slice(0, 10)}
              min="2026-01-01"
              max="2032-12-31"
              onChange={(e) => {
                if (e.target.value) {
                  onChangeStartDate(e.target.value);
                }
              }}
              className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 font-mono text-xs font-bold text-[#09384E] tabular-nums focus:border-[#1B576E] focus-visible:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
            />
          </label>
        </div>
      </div>

      {/* Visual Horizontal Timeline Track */}
      <div className="mt-5">
        <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-2 tabular-nums">
          <span>{formatShortDate(timeline.startDateIso)}</span>
          <span className="text-[#8C6B2C]">
            {timeline.spansCalendarYears.join(' / ')} &bull; {timeline.totalDistanceNM.toLocaleString()} NM
          </span>
          <span>{formatShortDate(timeline.endDateIso)}</span>
        </div>

        <div className="relative h-12 w-full rounded-xl border border-[#D4D7C5] bg-[#E3F0F0]/60 overflow-visible">
          {timelineBlocks.map((block) => {
            if (block.kind === 'layover') {
              return (
                <div
                  key={block.id}
                  title={`${block.label}: ${block.sublabel}`}
                  style={{
                    left: `${block.startPct}%`,
                    width: `${block.widthPct}%`,
                    backgroundImage:
                      'repeating-linear-gradient(135deg, rgba(176,139,75,0.28) 0px, rgba(176,139,75,0.28) 6px, rgba(250,251,244,0.8) 6px, rgba(250,251,244,0.8) 12px)',
                  }}
                  className="absolute top-1 bottom-1 rounded-lg border border-[#B08B4B] flex items-center justify-center px-2 overflow-hidden"
                >
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#09384E] truncate">
                    {block.label} ({block.sublabel})
                  </span>
                </div>
              );
            }

            const barColor =
              block.verdict === 'BLOCKED'
                ? 'bg-[#D84F29]'
                : block.verdict === 'CONDITIONAL_MAST_DOWN'
                  ? 'bg-[#B45309]'
                  : block.verdict === 'CAUTION'
                    ? 'bg-[#8C6B2C]'
                    : 'bg-[#09384E]';
            const isSelected = selectedLegIndex === block.legIndex;

            return (
              <button
                key={block.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  block.legIndex !== undefined && onSelectLeg?.(block.legIndex)
                }
                title={`${block.label} (${block.sublabel}) — ${block.verdict}`}
                style={{
                  left: `${block.startPct}%`,
                  width: `${block.widthPct}%`,
                }}
                className={`absolute top-1.5 bottom-1.5 rounded-md ${barColor} ${
                  isSelected
                    ? 'ring-2 ring-[#C39F58] ring-offset-1 ring-offset-[#FAFBF4] z-10 shadow-sm'
                    : 'opacity-90 hover:opacity-100'
                } transition-opacity cursor-pointer`}
                aria-label={`${block.label} ${block.sublabel}`}
              />
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-2.5 flex flex-wrap items-center gap-4 font-mono text-[10px] uppercase tracking-[0.1em] text-[#53717F]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm bg-[#09384E]" aria-hidden="true" />
            <span>Underway (PASS)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm bg-[#8C6B2C]" aria-hidden="true" />
            <span>Caution Window</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm bg-[#B45309]" aria-hidden="true" />
            <span>Mast Unstep Leg</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm bg-[#D84F29]" aria-hidden="true" />
            <span>Seasonal/Physical Block</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-5 rounded-sm border border-[#B08B4B]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(135deg, rgba(176,139,75,0.35) 0px, rgba(176,139,75,0.35) 3px, #FAFBF4 3px, #FAFBF4 6px)',
              }}
              aria-hidden="true"
            />
            <span>Winter / Spring Layover Hub</span>
          </span>
        </div>
      </div>

      {/* Multi-Season Layover Cards */}
      {timeline.layovers.length > 0 && (
        <div className="mt-4 space-y-2.5">
          {timeline.layovers.map((lv, idx) => (
            <div
              key={`${lv.nodeId}-${idx}`}
              className="rounded-xl border border-[#C39F58] bg-[#F2F4E7] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                  <span className="font-bold text-sm text-[#09384E]">
                    {lv.nodeName} &mdash;{' '}
                    {lv.reason === 'winter-ice-closure'
                      ? 'Winter Layover Hub'
                      : lv.reason === 'spring-staging'
                        ? 'Spring Staging Pause'
                        : lv.reason}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#8C6B2C] tabular-nums">
                  {formatShortDate(lv.arriveDateIso)} &rarr; {formatShortDate(lv.resumeDateIso)} ({lv.stayDays} days)
                </span>
              </div>
              {lv.note && (
                <p className="mt-1.5 text-xs text-[#2D4E5E] leading-relaxed">
                  {lv.note}
                </p>
              )}
              {lv.recommendedHarbors.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                    Recommended Harbors:
                  </span>
                  {lv.recommendedHarbors.map((h) => (
                    <span
                      key={h}
                      className="rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              )}

              {/* Interactive Winter Layover Hub Switcher (Voyage C Gibraltar -> Toronto) */}
              {idx === 0 &&
                onSelectLayoverHub &&
                scenario.originNodeId === 'gibraltar' &&
                scenario.destinationNodeId === 'toronto' && (
                  <div className="mt-3 pt-3 border-t border-[#D4D7C5] flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C]">
                      Switch Winter Layover Hub:
                    </span>
                    {(
                      [
                        { id: 'st-martin', label: 'St. Martin (6,600 NM)' },
                        { id: 'antigua', label: 'Antigua (6,600 NM)' },
                        { id: 'nassau-bahamas', label: 'Nassau (7,345 NM)' },
                        { id: 'miami', label: 'Miami (7,345 NM)' },
                      ] as const
                    ).map((hub) => {
                      const isCurrent = (activeLayoverHubId ?? lv.nodeId) === hub.id;
                      return (
                        <button
                          key={hub.id}
                          type="button"
                          onClick={() => onSelectLayoverHub(hub.id)}
                          aria-pressed={isCurrent}
                          className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                            isCurrent
                              ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                              : 'border-[#B08B4B] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                          }`}
                        >
                          {hub.label}
                        </button>
                      );
                    })}
                  </div>
                )}

              {/* Interactive Resume Window Adjuster */}
              {idx === 0 && onAdjustLayoverResume && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                    Resume Window:
                  </span>
                  {(
                    [
                      { monthIndex: 4, day: 15, label: 'May 15' },
                      { monthIndex: 4, day: 25, label: 'May 25' },
                      { monthIndex: 5, day: 5, label: 'Jun 5' },
                      { monthIndex: 5, day: 15, label: 'Jun 15' },
                    ] as const
                  ).map((win) => {
                    const scenarioLv = scenario.layovers[0];
                    const isCurrent =
                      scenarioLv?.targetResumeMonthIndex === win.monthIndex &&
                      scenarioLv?.targetResumeDay === win.day;
                    return (
                      <button
                        key={win.label}
                        type="button"
                        onClick={() => onAdjustLayoverResume(win.monthIndex, win.day)}
                        aria-pressed={isCurrent}
                        className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center rounded-full border px-3 py-1 font-mono text-[10px] font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                          isCurrent
                            ? 'border-[#1B576E] bg-[#1B576E] text-[#FAFBF4]'
                            : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        {win.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* St. Lawrence Opposing-Current Fuel Range Callout */}
      {stLawrenceFuelAnalysis && (
        <div className="mt-4 rounded-xl border border-[#1B576E]/35 bg-[#E3F0F0]/75 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Fuel className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
              <h3 className="font-bold text-sm text-[#09384E]">
                St. Lawrence Upriver Opposing-Current Fuel &amp; Tidal Gate Advisory
              </h3>
            </div>
            <span className="font-mono text-xs font-bold text-[#8C6B2C] tabular-nums">
              {stLawrenceFuelAnalysis.fuelRange.effectiveRangeNM} NM Effective Range vs. {stLawrenceFuelAnalysis.totalChannelNM} NM Channel
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#2D4E5E] leading-relaxed tabular-nums">
            Against a sustained <strong className="text-[#09384E]">-2.8 kt</strong> St. Lawrence outflow,{' '}
            <em>{vessel.name}</em>&apos;s usable diesel ({vessel.fuelUsableLiters} L @ {vessel.fuelBurnLph} L/hr) yields{' '}
            <strong className="text-[#09384E]">{stLawrenceFuelAnalysis.fuelRange.effectiveRangeNM} NM</strong> over ground at{' '}
            {stLawrenceFuelAnalysis.fuelRange.effectiveSogKts.toFixed(1)} kts SOG &mdash;{' '}
            {stLawrenceFuelAnalysis.rangeComparisonText}. Peak ebb currents near Tadoussac/Quebec
            (-6.3 to -8.0 kts) drop net headway to{' '}
            <strong className="text-[#D84F29]">
              {stLawrenceFuelAnalysis.peakEbbCheck.effectiveRangeNM} NM (impassable; wait for flood tidal gate)
            </strong>.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#1B576E]">
              Mandatory Fuel Stops:
            </span>
            {stLawrenceFuelAnalysis.fuelStops.map((stop) => (
              <span
                key={stop}
                className="rounded-md border border-[#1B576E]/30 bg-[#FAFBF4] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#09384E]"
              >
                {stop}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Reverse-Direction Strait of Gibraltar Tidal & Orca Tactics */}
      {hasWestboundGibraltar && (
        <div className="mt-4 rounded-xl border border-[#8C6B2C]/40 bg-[#F2F4E7] p-4">
          <div className="flex items-center gap-2">
            <Waves className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
            <h3 className="font-bold text-sm text-[#09384E]">
              Westbound Strait of Gibraltar Tidal Gate &amp; GTOA Orca Protocol
            </h3>
          </div>
          <p className="mt-1.5 text-xs text-[#2D4E5E] leading-relaxed">
            Exiting the Mediterranean westbound opposes the permanent Atlantic surface inflow (-2.0 to -3.0 kts eastbound).
            Time departure to ride the <strong>westgoing coastal tidal stream</strong> along the Spanish shore (Tarifa &rarr; Cape Trafalgar)
            under a moderate <strong>easterly Levante</strong> window (avoiding 30+ kt Tarifa funneling), and observe the{' '}
            <strong>GTOA &lt;20 m shallow-contour orca protocol</strong> from Barbate past Cape Trafalgar before breaking offshore toward Las Palmas.
          </p>
        </div>
      )}

      {/* Leg-by-Leg Schedule Table */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#D4D7C5] font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
              <th className="py-2 pr-3">Leg</th>
              <th className="py-2 pr-3">Corridor</th>
              <th className="py-2 pr-3">Dates (UTC)</th>
              <th className="py-2 pr-3 text-right">NM</th>
              <th className="py-2 pr-3 text-right">Current</th>
              <th className="py-2 pr-3 text-right">Locks</th>
              <th className="py-2 text-right">Verdict</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D4D7C5]/70 text-xs">
            {timeline.legs.map((leg) => {
              const b = getVerdictBadgeClasses(leg.feasibility.verdict);
              const isSelected = selectedLegIndex === leg.legIndex;
              const selectedCellBorder = isSelected ? 'border-y border-[#09384E]' : '';
              return (
                <tr
                  key={`${leg.legIndex}-${leg.edgeId}`}
                  onClick={() => onSelectLeg?.(leg.legIndex)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#CBE3E6]/65 font-semibold' : 'hover:bg-[#F2F4E7]/70'
                  }`}
                >
                  <td className={`py-2.5 pr-3 font-mono font-bold text-[#8C6B2C] tabular-nums ${selectedCellBorder}`}>
                    {String(leg.legIndex + 1).padStart(2, '0')}
                  </td>
                  <td className={`py-2.5 pr-3 ${selectedCellBorder}`}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLeg?.(leg.legIndex);
                      }}
                      aria-pressed={isSelected}
                      className="text-left font-bold text-[#09384E] rounded-md px-1 -mx-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
                    >
                      {leg.corridorName}
                      {isSelected && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#09384E] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#FAFBF4]">
                          Inspecting
                        </span>
                      )}
                    </button>
                    {leg.feasibility.findings.length > 0 && (
                      <div className="mt-0.5 text-[11px] text-[#53717F]">
                        {leg.feasibility.findings
                          .slice(0, 2)
                          .map((f) => f.message)
                          .join(' • ')}
                      </div>
                    )}
                  </td>
                  <td className={`py-2.5 pr-3 font-mono text-[11px] text-[#2D4E5E] whitespace-nowrap tabular-nums ${selectedCellBorder}`}>
                    {formatShortDate(leg.departDateIso)} &rarr; {formatShortDate(leg.arriveDateIso)}
                  </td>
                  <td className={`py-2.5 pr-3 text-right font-mono font-bold text-[#09384E] tabular-nums ${selectedCellBorder}`}>
                    {leg.distanceNM.toLocaleString()}
                  </td>
                  <td className={`py-2.5 pr-3 text-right font-mono text-[#2D4E5E] tabular-nums ${selectedCellBorder}`}>
                    {leg.projectedCurrentKts === 0
                      ? '0.0 kt'
                      : `${leg.projectedCurrentKts > 0 ? '+' : ''}${leg.projectedCurrentKts.toFixed(1)} kt`}
                  </td>
                  <td className={`py-2.5 pr-3 text-right font-mono text-[#09384E] tabular-nums ${selectedCellBorder}`}>
                    {leg.lockCount}
                  </td>
                  <td className={`py-2.5 text-right whitespace-nowrap ${selectedCellBorder}`}>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${b.bg} ${b.text} ${b.border}`}
                    >
                      <VerdictIcon verdict={leg.feasibility.verdict} className="h-3 w-3" />
                      <span>{leg.feasibility.verdict === 'CONDITIONAL_MAST_DOWN' ? 'MAST DOWN' : leg.feasibility.verdict}</span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 4-Gate Seasonal Calendar Summary */}
      {seasonalGates.length > 0 && (
        <div className="mt-5 pt-4 border-t border-[#D4D7C5]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Active 4-Gate Seasonal Controls</span>
            </div>
            <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
              Last Verified Year: {latestVerifiedYear} &bull; Verify current-season SLSMC/NYS/USACE notices before departure
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {seasonalGates.slice(0, 6).map(({ corridorName, gate }) => (
              <div
                key={`${gate.gateType}-${gate.label}`}
                className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#09384E]">
                    {getGateIcon(gate.gateType)}
                    <span>{gate.label}</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                    v{gate.lastVerifiedYear}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#53717F]">
                  {gate.authority} ({corridorName})
                </p>
                <div className="mt-1.5 space-y-1">
                  {gate.windows.slice(0, 3).map((w, idx) => (
                    <div
                      key={`${w.startMmDd}-${w.endMmDd}-${idx}`}
                      className="text-[11px] text-[#2D4E5E] tabular-nums"
                    >
                      <span
                        className={`font-mono font-bold ${
                          w.severity === 'BLOCKED' ? 'text-[#D84F29]' : 'text-[#8C6B2C]'
                        }`}
                      >
                        {w.startMmDd}..{w.endMmDd} ({w.severity}):
                      </span>{' '}
                      {w.note}
                    </div>
                  ))}
                  {gate.specificClosureIso && (
                    <div className="text-[11px] text-[#D84F29] tabular-nums">
                      <span className="font-mono font-bold">
                        {gate.specificClosureIso.start}..{gate.specificClosureIso.end}:
                      </span>{' '}
                      {gate.specificClosureIso.note}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
