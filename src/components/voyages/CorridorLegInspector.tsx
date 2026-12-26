'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Fuel,
  Navigation,
  Radio,
  ShieldAlert,
  Waves,
  Wind,
} from 'lucide-react';
import { getCorridorTacticalBriefing } from '@/data/network/corridor-briefings';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  computePolylineBearingDeg,
  evaluateOpposingCurrentFuelRange,
} from '@/lib/corridor-physics';
import {
  getOptimalSailConfiguration,
  getPointOfSailName,
  interpolatePolarSpeed,
  normalizeTwa,
} from '@/lib/polar-math';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
import LiveDepartureWindowPanel from '@/components/voyages/LiveDepartureWindowPanel';
import {
  getVerdictBadgeClasses,
  VerdictIcon,
} from '@/components/voyages/VesselCompatibilityRibbon';
import type { WindowVerdict } from '@/types/passages';
import type { VoyageScenario, VoyageTimelineResult } from '@/types/routing';
import type { CorridorWeatherWindowResponse } from '@/types/weather-router';
import type { VesselEnvelope } from '@/types/yacht';

export interface CorridorLegInspectorProps {
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  vessel: VesselEnvelope;
  selectedLegIndex: number | null;
  onSelectLeg: (legIndex: number) => void;
  onWeatherWindowLoaded?: (analysis: CorridorWeatherWindowResponse | null) => void;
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

function getMonthBarStyle(verdict: WindowVerdict, isActive: boolean, isDepart: boolean) {
  const departRing = isDepart ? 'ring-2 ring-[#C39F58] ring-offset-1' : '';
  if (isActive) {
    return `bg-[#09384E] border-[#09384E] text-[#FAFBF4] font-bold shadow-sm ${departRing}`;
  }
  switch (verdict) {
    case 'optimal':
      return `bg-[#1B7A5E]/18 border-[#1B7A5E]/50 text-[#145F49] ${departRing}`;
    case 'shoulder':
      return `bg-[#E3F0F0] border-[#367684]/50 text-[#09384E] ${departRing}`;
    case 'caution':
      return `bg-[#8C6B2C]/16 border-[#8C6B2C]/50 text-[#6F5320] ${departRing}`;
    case 'avoid':
      return `bg-[#D84F29]/15 border-[#D84F29]/50 text-[#A8381A] ${departRing}`;
  }
}

function getMonthVerdictDotClass(verdict: WindowVerdict) {
  switch (verdict) {
    case 'optimal':
      return 'bg-[#1B7A5E]';
    case 'shoulder':
      return 'bg-[#367684]';
    case 'caution':
      return 'bg-[#C39F58]';
    case 'avoid':
      return 'bg-[#D84F29]';
  }
}

function getDossierHref(nodeId: string): string {
  const node = NAV_NODE_MAP.get(nodeId);
  if (node?.portSlug) return `/ports/${node.portSlug}`;
  return `/voyages/ports/${encodeURIComponent(nodeId)}`;
}

export default function CorridorLegInspector({
  scenario,
  timeline,
  vessel,
  selectedLegIndex,
  onSelectLeg,
  onWeatherWindowLoaded,
}: CorridorLegInspectorProps) {
  const safeIndex =
    selectedLegIndex !== null &&
    selectedLegIndex >= 0 &&
    selectedLegIndex < timeline.legs.length
      ? selectedLegIndex
      : 0;
  const activeLeg = timeline.legs[safeIndex];

  const departureMonth = useMemo(() => {
    if (!activeLeg) return 0;
    const m = new Date(activeLeg.departDateIso).getUTCMonth();
    return Number.isInteger(m) && m >= 0 && m <= 11 ? m : 0;
  }, [activeLeg]);

  const [previewMonth, setPreviewMonth] = useState<number>(departureMonth);

  useEffect(() => {
    setPreviewMonth(departureMonth);
  }, [activeLeg?.edgeId, activeLeg?.legIndex, departureMonth]);

  if (!activeLeg) return null;

  const edge = CORRIDOR_EDGE_MAP.get(activeLeg.edgeId);
  const ref = scenario.corridorRefs[safeIndex];
  const direction = ref?.direction ?? 'forward';
  const fromNode = NAV_NODE_MAP.get(activeLeg.fromNodeId);
  const toNode = NAV_NODE_MAP.get(activeLeg.toNodeId);
  const verdictBadge = getVerdictBadgeClasses(activeLeg.feasibility.verdict);

  const bearingDeg = edge
    ? computePolylineBearingDeg(edge.waypoints, direction)
    : 0;
  const monthRow = edge?.monthly[previewMonth] ?? edge?.monthly[0];
  const avgWindKts = monthRow
    ? (monthRow.windMinKts + monthRow.windMaxKts) / 2
    : 12;
  const windComingFrom = monthRow?.windDirDeg ?? 0;
  const rawAngleDiff = windComingFrom - bearingDeg;
  const twa = normalizeTwa(rawAngleDiff);
  const pointOfSail = getPointOfSailName(twa);
  const polarSpeedKts = interpolatePolarSpeed(twa, avgWindKts);
  const isMotorDominant =
    edge?.waterType === 'inland-canal' ||
    edge?.waterType === 'inland-river' ||
    twa < 38 ||
    avgWindKts < 7;
  const stwKts = isMotorDominant
    ? Math.max(polarSpeedKts * 0.86, vessel.cruisingMotorSpeedKts)
    : Math.max(polarSpeedKts * 0.86, 4.6);
  const netSogKts = Number(
    Math.max(0.5, stwKts + activeLeg.projectedCurrentKts).toFixed(1)
  );
  const sailPlan =
    edge?.waterType === 'inland-canal'
      ? 'Diesel Canal Propulsion (No-Wake Speed Zones)'
      : edge?.waterType === 'inland-river'
        ? `Motor-Sail / Diesel (${vessel.cruisingMotorSpeedKts.toFixed(1)} kt cruise)`
        : getOptimalSailConfiguration(twa, avgWindKts);

  const fuelEval =
    activeLeg.projectedCurrentKts < -0.5 || isMotorDominant
      ? evaluateOpposingCurrentFuelRange(
          activeLeg.distanceNM,
          vessel,
          activeLeg.projectedCurrentKts
        )
      : null;

  const briefing = getCorridorTacticalBriefing(activeLeg.edgeId, direction);

  return (
    <section
      aria-label="Corridor Leg Inspector, Polar Sail Plan, and 12-Month Climatology"
      className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6"
    >
      {/* Header + Prev/Next Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#D4D7C5]">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            CORRIDOR LEG INSPECTOR &bull; POLARS, 12-MONTH CLIMATOLOGY &amp; PILOTAGE
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              LEG {String(safeIndex + 1).padStart(2, '0')}:{' '}
              {fromNode?.shortName ?? activeLeg.fromNodeId} &rarr;{' '}
              {toNode?.shortName ?? activeLeg.toNodeId}
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${verdictBadge.bg} ${verdictBadge.text} ${verdictBadge.border}`}
            >
              <VerdictIcon verdict={activeLeg.feasibility.verdict} className="h-3 w-3" />
              <span>{verdictBadge.label}</span>
            </span>
          </div>
          <p className="mt-1 font-mono text-xs text-[#2D4E5E] tabular-nums">
            {activeLeg.corridorName} &bull; {activeLeg.distanceNM.toLocaleString()} NM &bull;{' '}
            {activeLeg.underwayDays}d underway &bull; {activeLeg.lockCount} locks
            {direction === 'reverse' ? ' • Reverse Transit' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={safeIndex <= 0}
            onClick={() => onSelectLeg(Math.max(0, safeIndex - 1))}
            aria-label="Inspect previous leg"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] disabled:opacity-40 disabled:cursor-not-allowed px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Prev</span>
          </button>
          <span className="font-mono text-xs font-bold text-[#8C6B2C] px-1 tabular-nums">
            {safeIndex + 1} / {timeline.legs.length}
          </span>
          <button
            type="button"
            disabled={safeIndex >= timeline.legs.length - 1}
            onClick={() =>
              onSelectLeg(Math.min(timeline.legs.length - 1, safeIndex + 1))
            }
            aria-label="Inspect next leg"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] disabled:opacity-40 disabled:cursor-not-allowed px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Quick Leg Pill Selector */}
      <div
        role="group"
        aria-label="Select route leg to inspect"
        className="mt-4"
      >
        <HorizontalScrollRail
          label="route legs"
          activeKey={`pill-${safeIndex}-${activeLeg.edgeId}`}
          itemCount={timeline.legs.length}
          trackClassName="flex items-center gap-1.5 overflow-x-auto py-1 no-scrollbar"
          fadeFromClassName="from-[#FAFBF4]"
        >
          {timeline.legs.map((leg) => {
            const isCurrent = leg.legIndex === safeIndex;
            const destShort = (NAV_NODE_MAP.get(leg.toNodeId)?.shortName ?? leg.toNodeId)
              .split(',')[0]
              .trim();
            return (
              <button
                key={`pill-${leg.legIndex}-${leg.edgeId}`}
                type="button"
                data-rail-active={isCurrent ? 'true' : undefined}
                onClick={() => onSelectLeg(leg.legIndex)}
                aria-pressed={isCurrent}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center shrink-0 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                  isCurrent
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                {String(leg.legIndex + 1).padStart(2, '0')} · {destShort}
              </button>
            );
          })}
        </HorizontalScrollRail>
      </div>

      {/* Polar Speed & Sail Plan Deck (Pelagic Telemetry Band) */}
      <div className="mt-4 rounded-2xl border border-[#1B576E] bg-[#09384E] p-4 sm:p-5 text-[#FAFBF4]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1B576E]">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58] flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Polar Performance &amp; Sail Plan ({MONTH_SHORT[previewMonth]} Climatology)
            </span>
          </span>
          {previewMonth !== departureMonth ? (
            <button
              type="button"
              onClick={() => setPreviewMonth(departureMonth)}
              className="font-mono text-[10px] font-bold uppercase text-[#CBE3E6] hover:text-white underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] rounded"
            >
              Reset to departure month ({MONTH_SHORT[departureMonth]})
            </button>
          ) : (
            <span className="font-mono text-[10px] text-[#CBE3E6] uppercase tracking-[0.1em]">
              Active Departure Month
            </span>
          )}
        </div>

        <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <div className="font-mono text-[10px] uppercase text-[#C39F58]">Bearing</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums">
              {String(Math.round(bearingDeg)).padStart(3, '0')}&deg;T
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase text-[#C39F58] flex items-center gap-1">
              <Wind className="h-3 w-3" aria-hidden="true" />
              <span>Prevailing Wind</span>
            </div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums">
              {monthRow ? `${monthRow.windDirLabel} ${monthRow.windMinKts}–${monthRow.windMaxKts} kt` : '—'}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase text-[#C39F58]">TWA &amp; Sail Point</div>
            <div className="mt-1 font-mono text-sm font-bold tabular-nums">
              {Math.round(twa)}&deg; &middot; {pointOfSail.split(' ')[0]}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase text-[#C39F58]">Polar STW</div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums">
              {polarSpeedKts.toFixed(1)} kt
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase text-[#C39F58] flex items-center gap-1">
              <Waves className="h-3 w-3" aria-hidden="true" />
              <span>Current Set</span>
            </div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums">
              {activeLeg.projectedCurrentKts === 0
                ? '0.0 kt'
                : `${activeLeg.projectedCurrentKts > 0 ? '+' : ''}${activeLeg.projectedCurrentKts.toFixed(1)} kt`}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase text-[#C39F58]">Est. Net SOG</div>
            <div className="mt-1 font-mono text-base font-bold text-[#CBE3E6] tabular-nums">
              {netSogKts.toFixed(1)} kt
            </div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-[#1B576E]/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#CBE3E6]">
            <strong className="text-white">Sail Plan:</strong> {sailPlan}
            {monthRow ? ` • Swell ${monthRow.swellFt} • Storm Risk ${monthRow.stormRiskPct}%` : ''}
          </span>
          {fuelEval && fuelEval.exceedsRange && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-[#FAFBF4] bg-[#D84F29] px-2.5 py-1 rounded-full">
              <Fuel className="h-3 w-3" aria-hidden="true" />
              <span>Fuel Stop Required ({fuelEval.effectiveRangeNM} NM Eff. Range)</span>
            </span>
          )}
        </div>
      </div>

      {/* 12-Month Climatology Bar Strip */}
      {edge && edge.monthly.length === 12 && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              12-Month Climatology Window (Click Any Month to Preview)
            </span>
            <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
              Gold ring = active departure ({MONTH_SHORT[departureMonth]})
            </span>
          </div>

          <div
            role="group"
            aria-label="Preview month climatology"
            className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5"
          >
            {edge.monthly.map((m) => {
              const isSelected = m.monthIndex === previewMonth;
              const isDepart = m.monthIndex === departureMonth;
              return (
                <button
                  key={m.monthIndex}
                  type="button"
                  onClick={() => setPreviewMonth(m.monthIndex)}
                  aria-pressed={isSelected}
                  className={`rounded-xl border px-2 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${getMonthBarStyle(
                    m.verdict,
                    isSelected,
                    isDepart
                  )}`}
                >
                  <div className="font-mono text-[10px] font-bold uppercase">
                    {MONTH_SHORT[m.monthIndex]}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] tabular-nums">
                    {m.stormRiskPct}%
                  </div>
                  <span
                    className={`block h-1.5 w-1.5 rounded-full mx-auto mt-1 ${getMonthVerdictDotClass(m.verdict)}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {monthRow && (
            <p className="mt-2.5 text-xs text-[#2D4E5E] leading-relaxed rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 px-3.5 py-2.5">
              <strong className="font-mono uppercase text-[11px] text-[#09384E]">
                {MONTH_SHORT[monthRow.monthIndex]} ({monthRow.verdict}):
              </strong>{' '}
              {monthRow.seasonalNote}
            </p>
          )}
        </div>
      )}

      {/* Live 7-Day Departure Window Advisor & NDBC/EC Buoy Telemetry */}
      {edge && (
        <LiveDepartureWindowPanel
          edge={edge}
          direction={direction}
          vessel={vessel}
          fromNode={fromNode}
          toNode={toNode}
          onLoaded={onWeatherWindowLoaded}
        />
      )}

      {/* Tactical Seamanship Brief */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/60 p-4 space-y-2.5 text-xs">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] flex items-center gap-1.5">
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tactical Routing &amp; Fuel Strategy</span>
          </div>
          <p className="text-[#09384E] font-medium leading-relaxed">
            {briefing.tacticalSummary}
          </p>
          <p className="text-[#2D4E5E] leading-relaxed">
            <strong className="text-[#09384E]">Fuel Strategy:</strong> {briefing.fuelStrategy}
          </p>
          <p className="font-mono text-[11px] text-[#1B576E] flex items-center gap-1.5 tabular-nums">
            <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{briefing.vhfChannels}</span>
          </p>
          <div className="pt-2 border-t border-[#D4D7C5] flex flex-wrap gap-2">
            <Link
              href={getDossierHref(activeLeg.fromNodeId)}
              className="inline-flex items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase text-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            >
              <span>Origin Dossier: {fromNode?.shortName ?? activeLeg.fromNodeId}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
            <Link
              href={getDossierHref(activeLeg.toNodeId)}
              className="inline-flex items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase text-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            >
              <span>Dest Dossier: {toNode?.shortName ?? activeLeg.toNodeId}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/60 p-4 space-y-3 text-xs">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#D84F29] flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Watchout Hazards</span>
            </div>
            <ul className="mt-1.5 space-y-1 text-[#2D4E5E] list-disc pl-4">
              {briefing.watchoutHazards.map((hazard) => (
                <li key={hazard} className="leading-relaxed">
                  {hazard}
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2.5 border-t border-[#D4D7C5]">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bailout &amp; Fuel Refuge Harbors</span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {briefing.bailoutHarbors.map((harbor) => (
                <span
                  key={harbor}
                  className="rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#09384E]"
                >
                  {harbor}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
