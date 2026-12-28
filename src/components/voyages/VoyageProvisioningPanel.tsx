'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Clock, Droplets, Fuel, Utensils } from 'lucide-react';
import { getRegionalDieselRateUsdPerLiter } from '@/data/network/budget-rates';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  computeDynamicProvisioning,
  computeFuelStopLedger,
} from '@/lib/voyage-customizer';
import GalleyPackagerSection from '@/components/voyages/GalleyPackagerSection';
import type { GalleyDraftSnapshot } from '@/types/galley';
import type { VoyageScenario, VoyageTimelineResult } from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export interface VoyageProvisioningPanelProps {
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  vessel: VesselEnvelope;
  crewCount?: number;
  onCrewCountChange?: (n: number) => void;
  onGalleyDraftChange?: (snapshot: GalleyDraftSnapshot) => void;
  onOpenDossier?: () => void;
}

const CREW_COUNT_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export default function VoyageProvisioningPanel({
  scenario,
  timeline,
  vessel,
  crewCount: controlledCrewCount,
  onCrewCountChange,
  onGalleyDraftChange,
  onOpenDossier,
}: VoyageProvisioningPanelProps) {
  const hasInlandCanal = useMemo(
    () =>
      scenario.corridorRefs.some((r) => {
        const wt = CORRIDOR_EDGE_MAP.get(r.edgeId)?.waterType;
        return wt === 'inland-canal' || wt === 'inland-river';
      }),
    [scenario]
  );

  const [internalCrewCount, setInternalCrewCount] = useState<number>(4);
  const crewCount =
    typeof controlledCrewCount === 'number' && Number.isFinite(controlledCrewCount)
      ? Math.max(1, Math.min(8, Math.round(controlledCrewCount)))
      : internalCrewCount;

  const handleSelectCrewCount = (nextCrew: number) => {
    const clamped = Math.max(1, Math.min(8, Math.round(nextCrew)));
    if (onCrewCountChange) {
      onCrewCountChange(clamped);
    } else {
      setInternalCrewCount(clamped);
    }
  };

  const [watermakerHours, setWatermakerHours] = useState<number>(2);
  const [motoringPct, setMotoringPct] = useState<number>(
    hasInlandCanal ? 35 : 20
  );

  // Reset motoring share default cleanly whenever the active scenario changes
  useEffect(() => {
    setMotoringPct(hasInlandCanal ? 35 : 20);
  }, [scenario.id, hasInlandCanal]);

  // Identify longest non-stop corridor leg for offshore autonomy sizing
  const longestLeg = useMemo(() => {
    if (timeline.legs.length === 0) return null;
    return [...timeline.legs].sort((a, b) => b.distanceNM - a.distanceNM)[0];
  }, [timeline.legs]);

  const dynamicProv = useMemo(
    () =>
      computeDynamicProvisioning(
        timeline,
        vessel,
        crewCount,
        watermakerHours,
        motoringPct,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP
      ),
    [timeline, vessel, crewCount, watermakerHours, motoringPct]
  );

  const regionalFuelLedger = useMemo(
    () =>
      computeFuelStopLedger(
        scenario,
        timeline,
        vessel,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP,
        { motoringShareOverride: motoringPct / 100 }
      ),
    [scenario, timeline, vessel, motoringPct]
  );

  const { ledgerFuelLiters, estDieselCostUsd, avgDieselRatePerL } = useMemo(() => {
    let liters = 0;
    let usd = 0;
    for (const fl of regionalFuelLedger) {
      const fromNode = NAV_NODE_MAP.get(fl.fromNodeId);
      const toNode = NAV_NODE_MAP.get(fl.toNodeId);
      const basinId = toNode?.hasFuelDock
        ? toNode.basinId
        : (fromNode?.basinId ?? toNode?.basinId);
      const nodeId = toNode?.hasFuelDock ? toNode.id : fromNode?.id;
      const rate = getRegionalDieselRateUsdPerLiter(basinId, nodeId);
      const legLiters = Number.isFinite(fl.estimatedBurnLiters)
        ? Math.max(0, fl.estimatedBurnLiters)
        : 0;
      liters += legLiters;
      usd += legLiters * rate;
    }
    return {
      ledgerFuelLiters: Math.round(liters),
      estDieselCostUsd: Math.round(usd),
      avgDieselRatePerL: liters > 0 ? usd / liters : 1.45,
    };
  }, [regionalFuelLedger]);

  const longestLegDays = dynamicProv.longestLegDays;
  const legPlan = dynamicProv.longestLegPlan;
  const fullVoyagePlan = dynamicProv.fullVoyagePlan;
  const estimatedTotalFuelLiters =
    ledgerFuelLiters > 0 ? ledgerFuelLiters : dynamicProv.estimatedTotalFuelLiters;
  const refuelStopsNeeded =
    vessel.fuelUsableLiters > 0
      ? Math.max(1, Math.ceil(estimatedTotalFuelLiters / vessel.fuelUsableLiters))
      : dynamicProv.refuelStopsNeeded;

  const longestFrom = longestLeg
    ? NAV_NODE_MAP.get(longestLeg.fromNodeId)?.shortName ?? longestLeg.fromNodeId
    : '';
  const longestTo = longestLeg
    ? NAV_NODE_MAP.get(longestLeg.toNodeId)?.shortName ?? longestLeg.toNodeId
    : '';

  return (
    <div className="space-y-5">
      {/* Inland Freshwater RO Disablement Warning */}
      {dynamicProv.inlandRoDisabled && dynamicProv.inlandRoWarning && (
        <div
          role="status"
          className="rounded-xl border border-[#B08B4B] bg-[#F2F4E7] px-4 py-3 text-xs text-[#09384E] flex items-start gap-2.5"
        >
          <AlertTriangle
            className="h-4 w-4 text-[#8C6B2C] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
              INLAND FRESHWATER RO DISABLED
            </p>
            <p className="mt-0.5 text-xs text-[#2D4E5E] leading-relaxed">
              {dynamicProv.inlandRoWarning}
            </p>
          </div>
        </div>
      )}

      {/* Parameter Controls */}
      <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/75 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <span
            id="prov-crew-label"
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-2"
          >
            Active Crew Aboard ({crewCount})
          </span>
          <div
            role="group"
            aria-labelledby="prov-crew-label"
            className="grid grid-cols-4 sm:grid-cols-8 gap-1"
          >
            {CREW_COUNT_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => handleSelectCrewCount(n)}
                aria-pressed={crewCount === n}
                className={`min-h-[44px] sm:min-h-[40px] rounded-xl border font-mono text-xs font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                  crewCount === n
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="prov-watermaker-range"
            className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-2"
          >
            <span>Watermaker Hrs / Day</span>
            <span className="text-[#09384E] tabular-nums">{watermakerHours} h/day</span>
          </label>
          <input
            id="prov-watermaker-range"
            type="range"
            min={0}
            max={4}
            step={0.5}
            value={watermakerHours}
            onChange={(e) => setWatermakerHours(Number(e.target.value))}
            className="w-full accent-[#1B576E] cursor-pointer"
          />
          <p className="mt-1 font-mono text-[10px] text-[#53717F] tabular-nums">
            {vessel.watermakerRateLph > 0
              ? dynamicProv.inlandRoDisabled
                ? `Offshore: ${dynamicProv.offshoreWatermakerYieldLitersPerDay} L/day · Inland: 0 L/day (RO off)`
                : `Yield: ${dynamicProv.offshoreWatermakerYieldLitersPerDay} L/day (${vessel.freshwaterWatermakerAllowed ? 'RO ready' : 'Saltwater RO only'})`
              : 'No watermaker fitted on comparison profile'}
          </p>
        </div>

        <div>
          <label
            htmlFor="prov-motor-range"
            className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-2"
          >
            <span>Expected Motoring Share</span>
            <span className="text-[#09384E] tabular-nums">{motoringPct}%</span>
          </label>
          <input
            id="prov-motor-range"
            type="range"
            min={10}
            max={80}
            step={5}
            value={motoringPct}
            onChange={(e) => setMotoringPct(Number(e.target.value))}
            className="w-full accent-[#8C6B2C] cursor-pointer"
          />
          <p className="mt-1 font-mono text-[10px] text-[#53717F] tabular-nums">
            {vessel.fuelBurnLph} L/hr @ {vessel.cruisingMotorSpeedKts.toFixed(1)} kt calm cruise &bull;{' '}
            {dynamicProv.totalUnderwayDays}d sea + {dynamicProv.totalAnchorDays}d anchor
          </p>
        </div>
      </div>

      {/* Synchronized Outputs: Longest Non-Stop Leg + Full Voyage Logistics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 space-y-4">
          <div className="pb-3 border-b border-[#D4D7C5]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              CRITICAL AUTONOMY LEG (+7 DAY SAFETY RESERVE)
            </p>
            <h3 className="mt-1 font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              {longestLeg
                ? `${longestFrom} → ${longestTo} (${longestLeg.distanceNM.toLocaleString()} NM)`
                : 'Active Voyage'}
            </h3>
            <p className="mt-1 font-mono text-[11px] text-[#53717F] tabular-nums">
              {longestLegDays} sea days + 7 safety days = {legPlan.totalDaysWithReserve} provisioned days
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
              <div className="font-mono text-[10px] uppercase text-[#1B576E] flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Freshwater Balance</span>
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                {legPlan.water.netDailyBufferLiters >= 0 ? '+' : ''}
                {Math.round(legPlan.water.netDailyBufferLiters)} L/day
              </div>
              <div className="font-mono text-[10px] text-[#53717F] tabular-nums">
                Tank autonomy: {legPlan.water.waterAutonomousDays}d (no RO)
              </div>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
              <div className="font-mono text-[10px] uppercase text-[#8C6B2C] flex items-center gap-1">
                <Fuel className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Diesel Reserve</span>
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                {Math.round(legPlan.fuel.remainingReserveLiters)} L left
              </div>
              <div className="font-mono text-[10px] text-[#53717F] tabular-nums">
                Burn {Math.round(legPlan.fuel.plannedFuelBurnLiters)} / {legPlan.fuel.usableFuelLiters} L usable
              </div>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
              <div className="font-mono text-[10px] uppercase text-[#1B7A5E] flex items-center gap-1">
                <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dry Goods Target</span>
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                {legPlan.nutrition.dryGoodsKgEstimate} kg
              </div>
              <div className="font-mono text-[10px] text-[#53717F] tabular-nums">
                {legPlan.nutrition.proteinServingsTotal} protein meals
              </div>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3">
              <div className="font-mono text-[10px] uppercase text-[#53717F]">
                Max Calm Motor Range
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#09384E] tabular-nums">
                {Math.round(legPlan.fuel.motoringRangeNM)} NM
              </div>
              <div className="font-mono text-[10px] text-[#53717F] tabular-nums">
                {legPlan.fuel.maxMotoringHours} engine hrs
              </div>
            </div>
          </div>
        </div>

        {/* Full-Voyage Logistics + Watch Schedule */}
        <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 space-y-4">
          <div className="pb-3 border-b border-[#D4D7C5]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              FULL-VOYAGE FUEL BUDGET &amp; OFFSHORE WATCH BILL
            </p>
            <h3 className="mt-1 font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              {fullVoyagePlan.watchSchedule.rotationName}
            </h3>
            <p className="mt-1 text-xs text-[#2D4E5E]">
              {fullVoyagePlan.watchSchedule.description}
            </p>
          </div>

          <div className="rounded-xl border border-[#1B576E]/30 bg-[#E3F0F0]/70 p-3.5 grid grid-cols-3 gap-3 text-center font-mono tabular-nums">
            <div>
              <div className="text-[10px] uppercase text-[#53717F]">Est. Diesel</div>
              <div className="text-sm font-bold text-[#09384E]">
                {estimatedTotalFuelLiters.toLocaleString()} L
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#53717F]">Fuel Stops</div>
              <div className="text-sm font-bold text-[#09384E]">
                {refuelStopsNeeded}+ docks
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#53717F]">Est. Cost</div>
              <div className="text-sm font-bold text-[#6E521F]">
                ~${estDieselCostUsd.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {fullVoyagePlan.watchSchedule.shifts.map((shift) => (
              <div
                key={shift.watchGroup}
                className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7]/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="font-bold text-[#09384E] flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                  <span>{shift.watchGroup}</span>
                </span>
                <span className="font-mono text-[11px] text-[#2D4E5E] tabular-nums">
                  {shift.onDutyHours}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#53717F] leading-relaxed tabular-nums">
            Diesel estimate uses opposing-current corridor burn priced at 2026 regional basin rates (~${avgDieselRatePerL.toFixed(2)}/L avg); see the Cruising Kitty &amp; Budget tab for full voyage cost breakdown.
          </p>
        </div>
      </div>

      {/* Passage Galley Packager: Meal Plan, Hub Shopping List & SO 49 Locker Stowage Map */}
      <GalleyPackagerSection
        scenario={scenario}
        timeline={timeline}
        crewCount={crewCount}
        onGalleyDraftChange={onGalleyDraftChange}
        onOpenDossier={onOpenDossier}
      />
    </div>
  );
}
