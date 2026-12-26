'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Compass,
  Gauge,
  Info,
  Layers,
  ShieldAlert,
  Ship,
  Wrench,
} from 'lucide-react';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { evaluateCorridorFeasibility } from '@/lib/transit-constraints';
import type {
  CorridorEdge,
  FeasibilityVerdict,
  RejectedCorridorDiagnostic,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export const SHOAL_CRUISER_ENVELOPE: VesselEnvelope = {
  id: 'shoal-cruiser-32',
  name: 'Shoal-Draft Cruiser (32 ft Comparison Profile)',
  loaMeters: 9.75,
  loaFt: 32.0,
  beamMeters: 3.35,
  beamFt: 11.0,
  draftMeters: 1.37,
  draftFt: 4.5,
  airDraftMeters: 12.8,
  airDraftFt: 42.0,
  mastheadMarginFt: 2.0,
  operationalAirDraftFt: 44.0,
  mastType: 'slab-reef',
  mastUnsteppable: true,
  unsteppedAirDraftFt: 11.5,
  unsteppedDeckOverhangFt: 3.0,
  cruisingMotorSpeedKts: 6.0,
  maxSustainedMotorSpeedKts: 6.8,
  fuelCapacityTotalLiters: 140,
  fuelUsableLiters: 112,
  fuelBurnLph: 2.2,
  freshWaterCapacityLiters: 240,
  watermakerRateLph: 0,
  freshwaterWatermakerAllowed: false,
};

export type VesselProfileKey = 'sur-la-mer' | 'shoal-cruiser';

export function getVesselProfileByKey(key: VesselProfileKey): VesselEnvelope {
  return key === 'shoal-cruiser' ? SHOAL_CRUISER_ENVELOPE : SUR_LA_MER_ENVELOPE;
}

const REFERENCE_EXCLUDED_CORRIDOR_IDS = [
  'miami-to-norfolk-icw',
  'okeechobee-waterway',
  'catskill-to-montreal-champlain-chambly',
  'kingston-to-chicago-trent-severn',
];

export interface VesselCompatibilityRibbonProps {
  vesselKey: VesselProfileKey;
  onSelectVesselKey: (key: VesselProfileKey) => void;
  vessel: VesselEnvelope;
  activeScenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  rejectedCorridors: RejectedCorridorDiagnostic[];
}

export function getVerdictBadgeClasses(verdict: FeasibilityVerdict): {
  bg: string;
  text: string;
  border: string;
  label: string;
} {
  switch (verdict) {
    case 'PASS':
      return {
        bg: 'bg-[#1B7A5E]/12',
        text: 'text-[#1B7A5E]',
        border: 'border-[#1B7A5E]/35',
        label: 'PASS',
      };
    case 'CAUTION':
      return {
        bg: 'bg-[#8C6B2C]/12',
        text: 'text-[#8C6B2C]',
        border: 'border-[#8C6B2C]/40',
        label: 'CAUTION',
      };
    case 'CONDITIONAL_MAST_DOWN':
      return {
        bg: 'bg-[#B45309]/12',
        text: 'text-[#B45309]',
        border: 'border-[#B45309]/40',
        label: 'CONDITIONAL — MAST UNSTEP',
      };
    case 'BLOCKED':
      return {
        bg: 'bg-[#D84F29]/12',
        text: 'text-[#D84F29]',
        border: 'border-[#D84F29]/45',
        label: 'BLOCKED',
      };
  }
}

export function VerdictIcon({
  verdict,
  className = 'h-3.5 w-3.5',
}: {
  verdict: FeasibilityVerdict;
  className?: string;
}) {
  switch (verdict) {
    case 'PASS':
      return <CheckCircle2 className={className} aria-hidden="true" />;
    case 'CAUTION':
      return <AlertTriangle className={className} aria-hidden="true" />;
    case 'CONDITIONAL_MAST_DOWN':
      return <Wrench className={className} aria-hidden="true" />;
    case 'BLOCKED':
      return <ShieldAlert className={className} aria-hidden="true" />;
  }
}

export default function VesselCompatibilityRibbon({
  vesselKey,
  onSelectVesselKey,
  vessel,
  activeScenario,
  timeline,
  rejectedCorridors,
}: VesselCompatibilityRibbonProps) {
  const [showExcluded, setShowExcluded] = useState(false);

  const limitingStats = useMemo(() => {
    let minDepthFt: number | undefined;
    let minDepthCorridor = '';
    let minBridgeFt: number | undefined;
    let minBridgeStructure = '';
    let maxMinSpeedKts: number | undefined;

    for (const ref of activeScenario.corridorRefs) {
      const edge: CorridorEdge | undefined = CORRIDOR_EDGE_MAP.get(ref.edgeId);
      if (!edge) continue;
      const c = edge.constraints;
      if (
        c.minControllingDepthFt !== undefined &&
        (minDepthFt === undefined || c.minControllingDepthFt < minDepthFt)
      ) {
        minDepthFt = c.minControllingDepthFt;
        minDepthCorridor = edge.name;
      }
      if (
        c.maxFixedAirDraftFt !== undefined &&
        (minBridgeFt === undefined || c.maxFixedAirDraftFt < minBridgeFt)
      ) {
        minBridgeFt = c.maxFixedAirDraftFt;
        minBridgeStructure = c.limitingStructureName || edge.name;
      }
      if (
        c.minRequiredMotorSpeedKts !== undefined &&
        (maxMinSpeedKts === undefined || c.minRequiredMotorSpeedKts > maxMinSpeedKts)
      ) {
        maxMinSpeedKts = c.minRequiredMotorSpeedKts;
      }
    }

    return {
      minDepthFt,
      minDepthCorridor,
      minBridgeFt,
      minBridgeStructure,
      maxMinSpeedKts,
    };
  }, [activeScenario]);

  // Evaluate reference inland corridors live against the active vessel so toggling to Shoal-Draft Cruiser
  // dynamically flips ICW / Trent-Severn / Okeechobee verdicts right in the disclosure panel.
  const excludedDiagnostics = useMemo(() => {
    const byId = new Map<
      string,
      {
        edgeId: string;
        name: string;
        verdict: FeasibilityVerdict;
        limitingStructure?: string;
        depthFt?: number;
        bridgeFt?: number;
        summary: string;
      }
    >();

    for (const rej of rejectedCorridors) {
      const edge = CORRIDOR_EDGE_MAP.get(rej.edgeId);
      byId.set(rej.edgeId, {
        edgeId: rej.edgeId,
        name: rej.corridorName,
        verdict: rej.verdict,
        limitingStructure: edge?.constraints.limitingStructureName,
        depthFt: edge?.constraints.minControllingDepthFt,
        bridgeFt: edge?.constraints.maxFixedAirDraftFt,
        summary: rej.summary,
      });
    }

    const probeStart = new Date('2027-05-20T00:00:00Z');
    const probeEnd = new Date('2027-05-26T00:00:00Z');
    for (const id of REFERENCE_EXCLUDED_CORRIDOR_IDS) {
      if (byId.has(id)) continue;
      const edge = CORRIDOR_EDGE_MAP.get(id);
      if (!edge) continue;
      const evalRes = evaluateCorridorFeasibility(edge, vessel, probeStart, probeEnd);
      const summary =
        evalRes.findings.length > 0
          ? evalRes.findings.map((f) => f.message).join(' • ')
          : 'Physically cleared under current vessel profile (seasonal gates still apply).';
      byId.set(id, {
        edgeId: edge.id,
        name: edge.name,
        verdict: evalRes.verdict,
        limitingStructure: edge.constraints.limitingStructureName,
        depthFt: edge.constraints.minControllingDepthFt,
        bridgeFt: edge.constraints.maxFixedAirDraftFt,
        summary,
      });
    }

    return Array.from(byId.values());
  }, [rejectedCorridors, vessel]);

  const badge = getVerdictBadgeClasses(timeline.overallVerdict);
  const isSurLaMer = vesselKey === 'sur-la-mer';

  return (
    <section
      aria-label="Vessel Compatibility Ribbon"
      className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6"
    >
      {/* Top Row: Kicker + Vessel Profile Toggle + Overall Verdict */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#D4D7C5]">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            VESSEL PHYSICAL &amp; RIG COMPATIBILITY ENVELOPE
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              {isSurLaMer ? 'S/V SUR LA MER (JEANNEAU SO 49)' : 'SHOAL-DRAFT CRUISER (32 FT PROFILE)'}
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] ${badge.bg} ${badge.text} ${badge.border}`}
            >
              <VerdictIcon verdict={timeline.overallVerdict} />
              <span>{badge.label}</span>
            </span>
          </div>
          <p className="mt-1.5 font-mono text-xs text-[#2D4E5E] tabular-nums">
            {isSurLaMer
              ? "49'1\" LOA • 7'1\" Draft • 64'6\" (~67' Op.) Air Draft • 14'6\" Unstepped • 360 L Fuel (288 L Usable)"
              : "32'0\" LOA • 4'6\" Draft • 42'0\" (44' Op.) Air Draft • 11'6\" Unstepped • 140 L Fuel (112 L Usable)"}
          </p>
        </div>

        {/* Vessel Comparison Toggle */}
        <div
          role="group"
          aria-label="Compare vessel profile"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-1 self-start lg:self-center"
        >
          <button
            type="button"
            aria-pressed={isSurLaMer}
            onClick={() => onSelectVesselKey('sur-la-mer')}
            className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
              isSurLaMer
                ? 'bg-[#09384E] text-[#FAFBF4]'
                : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
            }`}
          >
            <Ship className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sur La Mer (7&apos;1&quot; / 67&apos;)</span>
          </button>
          <button
            type="button"
            aria-pressed={!isSurLaMer}
            onClick={() => onSelectVesselKey('shoal-cruiser')}
            className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
              !isSurLaMer
                ? 'bg-[#1B576E] text-[#FAFBF4]'
                : 'text-[#2D4E5E] hover:bg-[#E3F0F0]'
            }`}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Shoal 32&apos; (4&apos;6&quot; / 42&apos;)</span>
          </button>
        </div>
      </div>

      {/* Middle Row: Limiting Route Envelope Readouts */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
              Limiting Depth
            </span>
            <Anchor className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-[#09384E] tabular-nums">
            {limitingStats.minDepthFt !== undefined ? `${limitingStats.minDepthFt.toFixed(1)} ft` : 'Deep Water'}
          </div>
          <p className="mt-0.5 text-[11px] text-[#53717F] truncate tabular-nums">
            vs. {vessel.draftFt.toFixed(2)} ft keel {limitingStats.minDepthCorridor ? `(${limitingStats.minDepthCorridor})` : '(open ocean)'}
          </p>
        </div>

        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
              Bridge Clearance
            </span>
            <Layers className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-[#09384E] tabular-nums">
            {limitingStats.minBridgeFt !== undefined ? `${limitingStats.minBridgeFt.toFixed(1)} ft` : 'Unrestricted'}
          </div>
          <p className="mt-0.5 text-[11px] text-[#53717F] truncate tabular-nums">
            {timeline.mastUnstepRequired
              ? `Unstep to ${vessel.unsteppedAirDraftFt ?? 14.5} ft • ${limitingStats.minBridgeStructure}`
              : `vs. ${vessel.operationalAirDraftFt.toFixed(1)} ft op. air draft`}
          </p>
        </div>

        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
              Total Locks
            </span>
            <Wrench className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-[#09384E] tabular-nums">
            {timeline.totalLocks} {timeline.totalLocks === 1 ? 'Lock' : 'Locks'}
          </div>
          <p className="mt-0.5 text-[11px] text-[#53717F] tabular-nums">
            {activeScenario.corridorRefs.length} corridors • {timeline.totalDistanceNM.toLocaleString()} NM
          </p>
        </div>

        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
              Min Motor Speed
            </span>
            <Gauge className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-[#09384E] tabular-nums">
            {limitingStats.maxMinSpeedKts !== undefined
              ? `${limitingStats.maxMinSpeedKts.toFixed(1)} kts req.`
              : `${vessel.cruisingMotorSpeedKts.toFixed(1)} kts cruise`}
          </div>
          <p className="mt-0.5 text-[11px] text-[#53717F] tabular-nums">
            Vessel: {vessel.cruisingMotorSpeedKts.toFixed(1)} cruise / {vessel.maxSustainedMotorSpeedKts.toFixed(1)} kts max
          </p>
        </div>
      </div>

      {!isSurLaMer && (
        <div className="mt-3 rounded-xl border border-[#1B576E]/30 bg-[#E3F0F0] px-4 py-2.5 text-xs text-[#09384E] flex items-start gap-2">
          <Info className="h-4 w-4 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Shoal-Draft Comparison Active:</strong> Dropping draft to 4&apos;6&quot; and mast height to 42&apos; dynamically flips the Atlantic ICW (from <span className="font-mono font-bold text-[#D84F29]">BLOCKED</span> to <span className="font-mono font-bold text-[#8C6B2C]">CAUTION</span>) and Trent-Severn Waterway (from <span className="font-mono font-bold text-[#D84F29]">BLOCKED</span> to <span className="font-mono font-bold text-[#B45309]">CONDITIONAL — MAST UNSTEP</span>). Switch back to <em>S/V Sur La Mer</em> for flagship Jeanneau 49 routing.
          </span>
        </div>
      )}

      {/* Expandable Excluded Corridors Disclosure */}
      <div className="mt-4 pt-3 border-t border-[#D4D7C5]">
        <button
          type="button"
          onClick={() => setShowExcluded((prev) => !prev)}
          aria-expanded={showExcluded}
          className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#1B576E] hover:text-[#09384E] transition-colors cursor-pointer"
        >
          <ShieldAlert className="h-4 w-4 text-[#D84F29]" aria-hidden="true" />
          <span>
            Why ICW / Okeechobee / Chambly / Trent-Severn are excluded ({excludedDiagnostics.length} inland corridors audited)
          </span>
          {showExcluded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {showExcluded && (
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
            {excludedDiagnostics.map((item) => {
              const itemBadge = getVerdictBadgeClasses(item.verdict);
              return (
                <div
                  key={item.edgeId}
                  className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/60 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-sm text-[#09384E] leading-snug">
                      {item.name}
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${itemBadge.bg} ${itemBadge.text} ${itemBadge.border}`}
                    >
                      <VerdictIcon verdict={item.verdict} className="h-3 w-3" />
                      <span>{itemBadge.label}</span>
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 font-mono text-[11px] text-[#53717F] tabular-nums">
                    {item.depthFt !== undefined && <span>Depth: {item.depthFt} ft</span>}
                    {item.bridgeFt !== undefined && <span>Max Bridge: {item.bridgeFt} ft</span>}
                    {item.limitingStructure && (
                      <span className="truncate">Limit: {item.limitingStructure}</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-[#2D4E5E] leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
