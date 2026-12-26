'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  AlertTriangle,
  Anchor,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Eye,
  Fuel,
  Globe,
  Lock,
  MapPin,
  Minus,
  Plane,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import SurLaMerFitBadge from '@/components/shared/SurLaMerFitBadge';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  extractBottomLabel,
  inferAnchorageProfile,
} from '@/lib/anchorage-suitability';
import { formatDDM } from '@/lib/nautical-gpx';
import {
  computeCrewChangeWindows,
  computeDynamicProvisioning,
  computeFuelStopLedger,
  computeIntermediateAnchorNights,
  computeLockDeadlineHeadroom,
  getCorridorAnchorageCatalog,
  type CorridorAnchorageCatalogItem,
} from '@/lib/voyage-customizer';
import type { AnchorageProfile } from '@/types/anchorage-profile';
import type { PlannerAnchorage } from '@/types/planner';
import type {
  CorridorRef,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

const PROFILE_LABELS: Record<AnchorageProfile, string> = {
  'wild-cove': 'Wild Cove',
  'village-anchorage': 'Village Anchorage',
  'mooring-field': 'Mooring Field',
  'small-harbor': 'Small Harbor',
  'marina-hub': 'Marina Hub',
  'offshore-waypoint': 'Offshore Waypoint',
};

export interface StopCustomizerPanelProps {
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  vessel: VesselEnvelope;
  customAnchorages: PlannerAnchorage[];
  onUpdateCorridorRef: (legIndex: number, patch: Partial<CorridorRef>) => void;
  onResetAllNights: () => void;
  onCustomAnchorageCreated: (pin: PlannerAnchorage) => void;
  onCustomAnchorageDeleted: (pinId: string) => void;
  pinDropMode: boolean;
  onTogglePinDropMode: (active: boolean) => void;
  pickedCoords: { lat: number; lon: number } | null;
  onClearPickedCoords: () => void;
  selectedLegIndex?: number | null;
  onSelectLeg?: (legIndex: number) => void;
  onInspectStop?: (stop: CorridorAnchorageCatalogItem) => void;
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

export default function StopCustomizerPanel({
  scenario,
  timeline,
  vessel,
  customAnchorages,
  onUpdateCorridorRef,
  onResetAllNights,
  onCustomAnchorageCreated,
  onCustomAnchorageDeleted,
  pinDropMode,
  onTogglePinDropMode,
  pickedCoords,
  onClearPickedCoords,
  selectedLegIndex,
  onSelectLeg,
  onInspectStop,
}: StopCustomizerPanelProps) {
  const { crew, openAuthModal } = useCrew();

  const [expandedLegIndex, setExpandedLegIndex] = useState<number | null>(
    selectedLegIndex ?? 0
  );
  const [showFuelLedger, setShowFuelLedger] = useState<boolean>(false);
  const [showCrewWindows, setShowCrewWindows] = useState<boolean>(true);

  // Pin Custom Stop form state (scoped to the currently expanded corridor)
  const [pinFormOpenForLeg, setPinFormOpenForLeg] = useState<number | null>(null);
  const [pinName, setPinName] = useState<string>('');
  const [pinLat, setPinLat] = useState<string>('');
  const [pinLon, setPinLon] = useState<string>('');
  const [pinDepthFt, setPinDepthFt] = useState<string>('');
  const [pinShelter, setPinShelter] = useState<string>('');
  const [pinNote, setPinNote] = useState<string>('');
  const [pinSaving, setPinSaving] = useState<boolean>(false);
  const [pinFeedback, setPinFeedback] = useState<{
    kind: 'error' | 'success';
    text: string;
  } | null>(null);

  // Two-step inline delete confirmation
  const [confirmDeletePinId, setConfirmDeletePinId] = useState<string | null>(null);
  const [deletingPinId, setDeletingPinId] = useState<string | null>(null);

  // Sync expanded leg when selectedLegIndex changes from map/timeline click
  useEffect(() => {
    if (selectedLegIndex !== null && selectedLegIndex !== undefined) {
      setExpandedLegIndex(selectedLegIndex);
    }
  }, [selectedLegIndex]);

  // Populate coordinates when user clicks the chart in pinDropMode
  useEffect(() => {
    if (!pickedCoords) return;
    setPinLat(pickedCoords.lat.toFixed(5));
    setPinLon(pickedCoords.lon.toFixed(5));
    if (pinFormOpenForLeg === null) {
      const targetLeg = expandedLegIndex ?? 0;
      setExpandedLegIndex(targetLeg);
      setPinFormOpenForLeg(targetLeg);
    }
    onTogglePinDropMode(false);
    onClearPickedCoords();
  }, [
    pickedCoords,
    pinFormOpenForLeg,
    expandedLegIndex,
    onTogglePinDropMode,
    onClearPickedCoords,
  ]);

  // Reset crosshair pin-drop mode whenever StopCustomizerPanel unmounts
  useEffect(() => {
    return () => {
      onTogglePinDropMode(false);
    };
  }, [onTogglePinDropMode]);

  // Live domain recalculations
  const lockDeadlines = useMemo(
    () => computeLockDeadlineHeadroom(scenario, timeline, CORRIDOR_EDGE_MAP),
    [scenario, timeline]
  );

  const fuelLedger = useMemo(
    () =>
      computeFuelStopLedger(
        scenario,
        timeline,
        vessel,
        CORRIDOR_EDGE_MAP,
        NAV_NODE_MAP
      ),
    [scenario, timeline, vessel]
  );

  const provisioning = useMemo(() => {
    const hasInland = scenario.corridorRefs.some((r) => {
      const wt = CORRIDOR_EDGE_MAP.get(r.edgeId)?.waterType;
      return wt === 'inland-canal' || wt === 'inland-river';
    });
    return computeDynamicProvisioning(
      timeline,
      vessel,
      4,
      2,
      hasInland ? 35 : 20,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP
    );
  }, [scenario, timeline, vessel]);

  const crewWindows = useMemo(
    () => computeCrewChangeWindows(scenario, timeline, NAV_NODE_MAP),
    [scenario, timeline]
  );

  // Summary strip aggregates
  const worstDeadline = useMemo(() => {
    if (lockDeadlines.length === 0) return null;
    return [...lockDeadlines].sort((a, b) => a.daysSlack - b.daysSlack)[0];
  }, [lockDeadlines]);

  const minFuelLeg = useMemo(() => {
    if (fuelLedger.length === 0) return null;
    return [...fuelLedger].sort(
      (a, b) => a.minFuelInLegLiters - b.minFuelInLegLiters
    )[0];
  }, [fuelLedger]);

  const idealCrewSwapCount = useMemo(
    () => crewWindows.filter((w) => w.suitability === 'ideal').length,
    [crewWindows]
  );

  const deadlinesByLeg = useMemo(() => {
    const map = new Map<number, typeof lockDeadlines>();
    for (const item of lockDeadlines) {
      const existing = map.get(item.legIndex) ?? [];
      existing.push(item);
      map.set(item.legIndex, existing);
    }
    return map;
  }, [lockDeadlines]);

  const fuelByLeg = useMemo(() => {
    const map = new Map<number, (typeof fuelLedger)[number]>();
    for (const item of fuelLedger) {
      map.set(item.legIndex, item);
    }
    return map;
  }, [fuelLedger]);

  const handleNightsChange = (legIndex: number, nextRaw: number) => {
    const clamped = Math.max(0, Math.min(365, Math.round(nextRaw)));
    onUpdateCorridorRef(legIndex, { anchorNightsAtDest: clamped });
  };

  const handleToggleIntermediateStop = (
    legIndex: number,
    ref: CorridorRef,
    stop: CorridorAnchorageCatalogItem
  ) => {
    const currentSelected = new Set(ref.selectedAnchorageIds ?? []);
    const currentNights = { ...(ref.intermediateNightsByStop ?? {}) };

    if (currentSelected.has(stop.id)) {
      currentSelected.delete(stop.id);
      delete currentNights[stop.id];
    } else {
      currentSelected.add(stop.id);
      if (currentNights[stop.id] === undefined) {
        currentNights[stop.id] = stop.isFuelStop ? 0 : 1;
      }
    }

    onUpdateCorridorRef(legIndex, {
      selectedAnchorageIds: Array.from(currentSelected),
      intermediateNightsByStop: currentNights,
    });
  };

  const handleIntermediateNightsChange = (
    legIndex: number,
    ref: CorridorRef,
    stopId: string,
    nextNights: number
  ) => {
    const clamped = Math.max(0, Math.min(30, Math.round(nextNights)));
    const currentSelected = new Set(ref.selectedAnchorageIds ?? []);
    currentSelected.add(stopId);
    const currentNights = {
      ...(ref.intermediateNightsByStop ?? {}),
      [stopId]: clamped,
    };
    onUpdateCorridorRef(legIndex, {
      selectedAnchorageIds: Array.from(currentSelected),
      intermediateNightsByStop: currentNights,
    });
  };

  const handleOpenPinForm = (legIndex: number) => {
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: 'Sign in with your crew account to pin a custom anchorage or fuel stop along this corridor.',
        onAuthenticated: () => {
          setExpandedLegIndex(legIndex);
          setPinFormOpenForLeg(legIndex);
        },
      });
      return;
    }
    const edge = CORRIDOR_EDGE_MAP.get(scenario.corridorRefs[legIndex]?.edgeId ?? '');
    if (pinFormOpenForLeg === legIndex) {
      setPinFormOpenForLeg(null);
      onTogglePinDropMode(false);
      return;
    }
    setPinFeedback(null);
    setPinName('');
    if (edge && edge.waypoints.length > 0) {
      const mid = edge.waypoints[Math.floor(edge.waypoints.length / 2)];
      setPinLat(mid[1].toFixed(4));
      setPinLon(mid[0].toFixed(4));
    } else {
      setPinLat('');
      setPinLon('');
    }
    setPinDepthFt('');
    setPinShelter('');
    setPinNote('');
    setPinFormOpenForLeg(legIndex);
  };

  const handleSubmitCustomPin = async (
    e: React.FormEvent,
    legIndex: number,
    corridorId: string
  ) => {
    e.preventDefault();
    if (!crew) {
      openAuthModal({ mode: 'login' });
      return;
    }

    const cleanName = pinName.trim();
    const latTrimmed = pinLat.trim();
    const lonTrimmed = pinLon.trim();
    const latNum = latTrimmed === '' ? Number.NaN : Number(latTrimmed);
    const lonNum = lonTrimmed === '' ? Number.NaN : Number(lonTrimmed);
    const depthNum = pinDepthFt.trim() ? Math.round(Number(pinDepthFt)) : null;

    if (cleanName.length < 2) {
      setPinFeedback({ kind: 'error', text: 'Enter a stop name (2–80 characters).' });
      return;
    }
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setPinFeedback({ kind: 'error', text: 'Enter a valid latitude between -90 and 90.' });
      return;
    }
    if (!Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
      setPinFeedback({ kind: 'error', text: 'Enter a valid longitude between -180 and 180.' });
      return;
    }
    if (depthNum !== null && (!Number.isFinite(depthNum) || depthNum < 1 || depthNum > 300)) {
      setPinFeedback({ kind: 'error', text: 'Depth must be between 1 and 300 ft.' });
      return;
    }

    setPinSaving(true);
    setPinFeedback(null);
    try {
      const res = await fetch('/api/passages/custom-anchorages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voyageId: scenario.id.replace(/-custom$/, ''),
          corridorId,
          legNumber: legIndex + 1,
          name: cleanName,
          lat: latNum,
          lon: lonNum,
          milepostNM: 0,
          depthFt: depthNum,
          shelterNote: pinShelter.trim() || undefined,
          vibeNote: pinNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.anchorage) {
        setPinFeedback({
          kind: 'error',
          text: data?.message || 'Could not save custom stop pin.',
        });
        return;
      }

      const createdPin = data.anchorage as PlannerAnchorage;
      onCustomAnchorageCreated(createdPin);

      // Auto-select the newly pinned stop on this corridor
      const ref = scenario.corridorRefs[legIndex];
      if (ref) {
        const nextSelected = Array.from(
          new Set([...(ref.selectedAnchorageIds ?? []), createdPin.id])
        );
        const nextNights = {
          ...(ref.intermediateNightsByStop ?? {}),
          [createdPin.id]: 1,
        };
        onUpdateCorridorRef(legIndex, {
          selectedAnchorageIds: nextSelected,
          intermediateNightsByStop: nextNights,
        });
      }

      setPinFeedback({
        kind: 'success',
        text: `Pinned "${createdPin.name}" (${formatDDM(createdPin.lat, createdPin.lon)}) onto this corridor.`,
      });
      setPinName('');
      setPinDepthFt('');
      setPinShelter('');
      setPinNote('');
      setPinFormOpenForLeg(null);
      onTogglePinDropMode(false);
    } catch {
      setPinFeedback({
        kind: 'error',
        text: 'Network error saving custom stop. Please try again.',
      });
    } finally {
      setPinSaving(false);
    }
  };

  const handleDeleteCustomPin = async (pinId: string, legIndex: number) => {
    setDeletingPinId(pinId);
    setPinFeedback(null);
    try {
      const res = await fetch(
        `/api/passages/custom-anchorages/${encodeURIComponent(pinId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPinFeedback({
          kind: 'error',
          text: data?.message || 'Could not remove custom pin.',
        });
        return;
      }
      onCustomAnchorageDeleted(pinId);
      const ref = scenario.corridorRefs[legIndex];
      if (ref?.selectedAnchorageIds?.includes(pinId)) {
        const nextSelected = ref.selectedAnchorageIds.filter((id) => id !== pinId);
        const nextNights = { ...(ref.intermediateNightsByStop ?? {}) };
        delete nextNights[pinId];
        onUpdateCorridorRef(legIndex, {
          selectedAnchorageIds: nextSelected,
          intermediateNightsByStop: nextNights,
        });
      }
      setConfirmDeletePinId(null);
    } catch {
      setPinFeedback({
        kind: 'error',
        text: 'Network error deleting custom pin.',
      });
    } finally {
      setDeletingPinId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Live Telemetry Summary Strip (Pelagic Instrument Band) */}
      <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-4 sm:p-5 text-[#FAFBF4]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1B576E]">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              INTERACTIVE DAY-BY-DAY STOP CUSTOMIZER &amp; ANCHORAGE PLANNER
            </p>
            <p className="mt-1 text-xs text-[#CBE3E6]">
              Adjust port nights, toggle curated intermediate anchorages, or pin custom stops — lock deadlines, diesel reserves, provisioning &amp; crew-swap windows recalculate live.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetAllNights}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border border-[#C39F58]/70 bg-[#05202E] hover:bg-[#1B576E] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
            <span>Reset Nights</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Metric 1: Lock Headroom */}
          <div
            data-testid="customizer-lock-headroom-card"
            className={`rounded-xl border p-3.5 ${
              worstDeadline?.status === 'overdue'
                ? 'border-[#D84F29] bg-[#D84F29]/20'
                : worstDeadline?.status === 'tight'
                  ? 'border-[#C39F58] bg-[#05202E]'
                  : 'border-[#1B576E] bg-[#05202E]'
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6]">
              <Lock className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
              <span>Lock Headroom</span>
            </div>
            {worstDeadline ? (
              <>
                <div
                  className={`mt-1.5 font-mono text-lg font-bold tabular-nums ${
                    worstDeadline.status === 'overdue'
                      ? 'text-[#FAFBF4]'
                      : worstDeadline.status === 'tight'
                        ? 'text-[#C39F58]'
                        : 'text-[#FAFBF4]'
                  }`}
                >
                  {worstDeadline.daysSlack < 0
                    ? `${Math.abs(worstDeadline.daysSlack)}d OVERDUE`
                    : `+${worstDeadline.daysSlack}d slack`}
                </div>
                <p className="mt-0.5 text-[11px] text-[#CBE3E6] leading-snug">
                  {worstDeadline.deadlineLabel}
                </p>
              </>
            ) : (
              <>
                <div className="mt-1.5 font-mono text-lg font-bold text-[#FAFBF4]">
                  No Lock Gates
                </div>
                <p className="mt-0.5 text-[11px] text-[#CBE3E6]">
                  Open-water routing with zero seasonal lock closures
                </p>
              </>
            )}
          </div>

          {/* Metric 2: Min Fuel Reserve */}
          <div
            data-testid="customizer-fuel-reserve-card"
            className={`rounded-xl border p-3.5 ${
              minFuelLeg?.reserveBreach
                ? 'border-[#D84F29] bg-[#D84F29]/20'
                : 'border-[#1B576E] bg-[#05202E]'
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6]">
              <Fuel className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
              <span>Min Fuel Reserve</span>
            </div>
            {minFuelLeg ? (
              <>
                <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#FAFBF4]">
                  {Math.max(0, Math.round(minFuelLeg.minFuelInLegLiters))} L (
                  {minFuelLeg.endFuelPct.toFixed(0)}%)
                </div>
                <p className="mt-0.5 text-[11px] text-[#CBE3E6] leading-snug tabular-nums">
                  {minFuelLeg.reserveBreach
                    ? `Below ${minFuelLeg.reserveFloorLiters} L (20%) floor`
                    : `Floor ${minFuelLeg.reserveFloorLiters} L • ${vessel.fuelCapacityTotalLiters} L cap`}
                </p>
              </>
            ) : (
              <div className="mt-1.5 font-mono text-lg font-bold text-[#FAFBF4] tabular-nums">
                {vessel.fuelCapacityTotalLiters} L
              </div>
            )}
          </div>

          {/* Metric 3: Total Nights + Provisioning Days */}
          <div className="rounded-xl border border-[#1B576E] bg-[#05202E] p-3.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6]">
              <Utensils className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
              <span>Nights &amp; Provisioning</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#FAFBF4]">
              {timeline.totalAnchorDays}n anchor &bull; {provisioning.totalActiveCruisingDays}d active
            </div>
            <p className="mt-0.5 text-[11px] text-[#CBE3E6] leading-snug tabular-nums">
              {provisioning.fullVoyagePlan.nutrition.dryGoodsKgEstimate} kg dry goods
              {provisioning.inlandRoDisabled ? ' • Inland RO Off' : ''}
            </p>
          </div>

          {/* Metric 4: Crew-Swap Windows */}
          <div className="rounded-xl border border-[#1B576E] bg-[#05202E] p-3.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6]">
              <Plane className="h-3.5 w-3.5 text-[#C39F58] shrink-0" aria-hidden="true" />
              <span>Crew-Swap Windows</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#FAFBF4]">
              {idealCrewSwapCount} Ideal Airport {idealCrewSwapCount === 1 ? 'Hub' : 'Hubs'}
            </div>
            <p className="mt-0.5 text-[11px] text-[#CBE3E6] leading-snug truncate">
              {crewWindows
                .filter((w) => w.iataCode)
                .slice(0, 5)
                .map((w) => w.iataCode)
                .join(' · ') || 'Verify local airfields'}
            </p>
          </div>
        </div>
      </div>

      {/* Actionable Overdue Lock Deadline Banner (Signal-Buoy Coral strictly for overdue alerts) */}
      {lockDeadlines.some((d) => d.status === 'overdue') && (
        <div
          role="alert"
          data-testid="lock-deadline-overdue-alert"
          className="rounded-xl border border-[#D84F29] bg-[#D84F29]/10 p-4 space-y-2"
        >
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#BD3F1D]">
            <AlertTriangle className="h-4 w-4 text-[#D84F29] shrink-0" aria-hidden="true" />
            <span>Lock / Seasonal Deadline Overdue</span>
          </div>
          {lockDeadlines
            .filter((d) => d.status === 'overdue')
            .map((d) => (
              <div
                key={`${d.legIndex}-${d.gateLabel}`}
                className="text-xs text-[#09384E] leading-relaxed"
              >
                <strong className="font-mono text-[#BD3F1D] tabular-nums">
                  Leg {String(d.legIndex + 1).padStart(2, '0')} ({Math.abs(d.daysSlack)}d overdue):
                </strong>{' '}
                {d.suggestion}
              </div>
            ))}
        </div>
      )}

      {/* Inland Freshwater RO Advisory */}
      {provisioning.inlandRoWarning && (
        <div className="rounded-xl border border-[#B08B4B] bg-[#F2F4E7] px-4 py-3 text-xs text-[#09384E] flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{provisioning.inlandRoWarning}</span>
        </div>
      )}

      {/* Feedback Status Banner */}
      {pinFeedback && (
        <div
          role={pinFeedback.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            pinFeedback.kind === 'error'
              ? 'border-[#D84F29] bg-[#D84F29]/10 text-[#BD3F1D]'
              : 'border-[#1B7A5E]/50 bg-[#1B7A5E]/10 text-[#145F49]'
          }`}
        >
          {pinFeedback.text}
        </div>
      )}

      {/* Per-Stop Itinerary Rows */}
      <div className="space-y-3">
        {timeline.legs.map((leg) => {
          const ref = scenario.corridorRefs[leg.legIndex];
          const edge = CORRIDOR_EDGE_MAP.get(leg.edgeId);
          if (!ref || !edge) return null;

          const fromNode = NAV_NODE_MAP.get(leg.fromNodeId);
          const toNode = NAV_NODE_MAP.get(leg.toNodeId);
          const destLabel = toNode?.shortName ?? leg.toNodeId;
          const fromLabel = fromNode?.shortName ?? leg.fromNodeId;
          const isExpanded = expandedLegIndex === leg.legIndex;
          const legDeadlines = deadlinesByLeg.get(leg.legIndex) ?? [];
          const legFuel = fuelByLeg.get(leg.legIndex);
          const catalog = getCorridorAnchorageCatalog(
            edge,
            customAnchorages,
            leg.toNodeId
          );
          const selectedStopSet = new Set(ref.selectedAnchorageIds ?? []);
          const selectedCount = catalog.filter((item) =>
            selectedStopSet.has(item.id)
          ).length;
          const interNights = computeIntermediateAnchorNights(ref);

          return (
            <div
              key={`${leg.legIndex}-${leg.edgeId}`}
              data-testid={`stop-customizer-row-${leg.legIndex}`}
              className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden"
            >
              {/* Row Header */}
              <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C] tabular-nums">
                      LEG {String(leg.legIndex + 1).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLeg?.(leg.legIndex);
                        setExpandedLegIndex(isExpanded ? null : leg.legIndex);
                      }}
                      className="text-left font-bold text-sm sm:text-base text-[#09384E] hover:text-[#1B576E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] rounded"
                    >
                      {fromLabel} &rarr; {destLabel}
                    </button>
                    <span className="font-mono text-[11px] text-[#53717F] tabular-nums">
                      {leg.distanceNM.toLocaleString()} NM &bull; {leg.underwayDays}d sea
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#2D4E5E] tabular-nums">
                    <span>
                      Depart {formatShortDate(leg.departDateIso)} &rarr; Arrive{' '}
                      {formatShortDate(leg.arriveDateIso)}
                    </span>
                    {interNights > 0 && (
                      <span className="rounded-md border border-[#1B576E]/30 bg-[#E3F0F0] px-2 py-0.5 text-[10px] font-bold text-[#1B576E]">
                        +{interNights}n intermediate
                      </span>
                    )}
                    {legDeadlines.map((dl) => (
                      <span
                        key={dl.gateLabel}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          dl.status === 'overdue'
                            ? 'border-[#D84F29] bg-[#D84F29] text-white'
                            : dl.status === 'tight'
                              ? 'border-[#B08B4B] bg-[#C39F58]/20 text-[#8C6B2C]'
                              : 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#145F49]'
                        }`}
                      >
                        <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {dl.daysSlack < 0
                            ? `${Math.abs(dl.daysSlack)}d overdue (${dl.deadlineDateIso.slice(5)})`
                            : `+${dl.daysSlack}d before ${dl.deadlineDateIso.slice(5)}`}
                        </span>
                      </span>
                    ))}
                    {legFuel && legFuel.reserveBreach && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#D84F29] bg-[#D84F29]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#BD3F1D]">
                        <Fuel className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Fuel Breach ({Math.max(0, Math.round(legFuel.minFuelInLegLiters))} L)</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Port Nights Stepper + Expand Anchorages Button */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <div className="flex items-center gap-1.5 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-1">
                    <button
                      type="button"
                      aria-label={`Decrease anchor nights at ${destLabel}`}
                      onClick={() =>
                        handleNightsChange(leg.legIndex, leg.anchorNightsAtDest - 1)
                      }
                      disabled={leg.anchorNightsAtDest <= 0}
                      className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <label className="flex flex-col items-center px-1">
                      <span className="sr-only">Anchor nights at {destLabel}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={365}
                        aria-label={`Anchor nights at ${destLabel}`}
                        value={leg.anchorNightsAtDest}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (Number.isFinite(parsed)) {
                            handleNightsChange(leg.legIndex, parsed);
                          }
                        }}
                        className="w-14 min-h-[44px] sm:min-h-[36px] rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] text-center font-mono text-xs font-bold text-[#09384E] tabular-nums focus:border-[#1B576E] focus-visible:outline-none focus:ring-2 focus:ring-[#1B576E]/30"
                      />
                    </label>

                    <button
                      type="button"
                      aria-label={`Increase anchor nights at ${destLabel}`}
                      onClick={() =>
                        handleNightsChange(leg.legIndex, leg.anchorNightsAtDest + 1)
                      }
                      className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="pr-2 font-mono text-[10px] font-bold uppercase text-[#53717F]">
                      nights
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedLegIndex(isExpanded ? null : leg.legIndex)
                    }
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#09384E] tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                  >
                    <Anchor className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                    <span>
                      Stops ({selectedCount}/{catalog.length})
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[#53717F]" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[#53717F]" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Expandable Intermediate Anchorages & Custom Pins Drawer */}
              {isExpanded && (
                <div className="border-t border-[#D4D7C5] bg-[#F2F4E7]/70 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                        INTERMEDIATE ANCHORAGES &amp; CUSTOM PINS &mdash; {edge.name}
                      </p>
                      <p className="text-xs text-[#2D4E5E] mt-0.5">
                        Toggle intermediate anchorages or fuel docks along this leg; toggled stops export directly into your GPX 1.1 route and shift downstream lock deadlines.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenPinForm(leg.legIndex)}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border border-[#09384E] bg-[#09384E] hover:bg-[#1B576E] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                      <span>
                        {pinFormOpenForLeg === leg.legIndex
                          ? 'Close Pin Form'
                          : 'Pin Custom Stop'}
                      </span>
                    </button>
                  </div>

                  {/* Pin Custom Stop Form */}
                  {pinFormOpenForLeg === leg.legIndex && (
                    <form
                      onSubmit={(e) =>
                        handleSubmitCustomPin(e, leg.legIndex, edge.id)
                      }
                      className="rounded-xl border border-[#B08B4B] bg-[#FAFBF4] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E]">
                          New Crew Stop Pin on {edge.name}
                        </h4>
                        <button
                          type="button"
                          aria-pressed={pinDropMode}
                          onClick={() => {
                            const next = !pinDropMode;
                            onTogglePinDropMode(next);
                            if (next && typeof window !== 'undefined') {
                              document
                                .querySelector('[aria-label="Interactive Voyage Corridor Map"]')
                                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }
                          }}
                          className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                            pinDropMode
                              ? 'border-[#D84F29] bg-[#D84F29] text-white'
                              : 'border-[#1B576E] bg-[#E3F0F0] text-[#09384E] hover:bg-[#CBE3E6]'
                          }`}
                        >
                          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {pinDropMode ? 'Click Chart Now…' : 'Pick on Chart'}
                          </span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`pin-name-${leg.legIndex}`}
                            className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                          >
                            Anchorage / Stop Name
                          </label>
                          <input
                            id={`pin-name-${leg.legIndex}`}
                            type="text"
                            required
                            maxLength={80}
                            value={pinName}
                            onChange={(e) => setPinName(e.target.value)}
                            placeholder="e.g., Baddeck Bay Anchorage"
                            className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-xs font-semibold text-[#09384E] focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`pin-lat-${leg.legIndex}`}
                            className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                          >
                            Latitude (DD)
                          </label>
                          <input
                            id={`pin-lat-${leg.legIndex}`}
                            type="number"
                            step="any"
                            required
                            value={pinLat}
                            onChange={(e) => setPinLat(e.target.value)}
                            className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 font-mono text-xs font-bold text-[#09384E] tabular-nums focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`pin-lon-${leg.legIndex}`}
                            className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                          >
                            Longitude (DD)
                          </label>
                          <input
                            id={`pin-lon-${leg.legIndex}`}
                            type="number"
                            step="any"
                            required
                            value={pinLon}
                            onChange={(e) => setPinLon(e.target.value)}
                            className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 font-mono text-xs font-bold text-[#09384E] tabular-nums focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`pin-depth-${leg.legIndex}`}
                            className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                          >
                            Depth (ft, optional)
                          </label>
                          <input
                            id={`pin-depth-${leg.legIndex}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={300}
                            value={pinDepthFt}
                            onChange={(e) => setPinDepthFt(e.target.value)}
                            placeholder="24"
                            className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 font-mono text-xs font-bold text-[#09384E] tabular-nums focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`pin-shelter-${leg.legIndex}`}
                            className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                          >
                            Shelter Quality
                          </label>
                          <input
                            id={`pin-shelter-${leg.legIndex}`}
                            type="text"
                            maxLength={200}
                            value={pinShelter}
                            onChange={(e) => setPinShelter(e.target.value)}
                            placeholder="All-around mud holding"
                            className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-xs text-[#09384E] focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`pin-note-${leg.legIndex}`}
                            className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
                          >
                            Crew / Pilotage Note
                          </label>
                          <input
                            id={`pin-note-${leg.legIndex}`}
                            type="text"
                            maxLength={240}
                            value={pinNote}
                            onChange={(e) => setPinNote(e.target.value)}
                            placeholder="Quiet overnight staging before morning flood tide"
                            className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-xs text-[#09384E] focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPinFormOpenForLeg(null);
                            onTogglePinDropMode(false);
                          }}
                          className="min-h-[44px] sm:min-h-[36px] rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-4 py-1.5 font-mono text-[11px] font-bold uppercase text-[#2D4E5E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={pinSaving}
                          className="min-h-[44px] sm:min-h-[36px] rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] disabled:opacity-50 px-5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                        >
                          {pinSaving ? 'Saving…' : 'Save Pin'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Catalog + Custom Pins Grid */}
                  {catalog.length === 0 ? (
                    <p className="text-xs text-[#53717F]">
                      No curated intermediate stops cataloged on this offshore leg yet. Use &ldquo;Pin Custom Stop&rdquo; above to add a crew anchorage or waypoint.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {catalog.map((stop) => {
                        const isSelected = selectedStopSet.has(stop.id);
                        const stopNights =
                          ref.intermediateNightsByStop?.[stop.id] ?? 0;
                        const canDelete =
                          stop.source === 'custom-pin' &&
                          crew &&
                          (crew.isSkipper || crew.id === stop.createdByCrewId);
                        const profile = inferAnchorageProfile(stop);
                        const isOffshoreWaypoint =
                          profile === 'offshore-waypoint';
                        const hasVerifiedPhoto = Boolean(
                          typeof stop.imageUrl === 'string' &&
                            stop.imageUrl.startsWith('/images/') &&
                            !stop.imageUrl.includes('..') &&
                            !stop.imageUrl.includes('\\') &&
                            stop.photoFallback !== '3D_COVE_FALLBACK'
                        );
                        const displayDepthFt =
                          stop.controllingDepthMlwFt ?? stop.depthFt;
                        const bottomLabel = extractBottomLabel(
                          stop.holding,
                          stop.bottomType
                        );

                        return (
                          <div
                            key={stop.id}
                            className={`rounded-xl border p-3 transition-colors ${
                              isSelected
                                ? 'border-[#1B7A5E] bg-[#FAFBF4]'
                                : 'border-[#D4D7C5] bg-[#FAFBF4]/75'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              {/* Crisp aspect-[16/10] Thumbnail or 3D Cove Fallback Badge */}
                              {hasVerifiedPhoto && stop.imageUrl ? (
                                onInspectStop ? (
                                  <button
                                    type="button"
                                    onClick={() => onInspectStop(stop)}
                                    aria-label={`Inspect photograph and details for ${stop.name}`}
                                    className="group relative h-14 w-20 shrink-0 aspect-[16/10] overflow-hidden rounded-lg border border-[#D4D7C5] bg-[#09384E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                                  >
                                    <Image
                                      src={stop.imageUrl}
                                      alt={stop.imageAlt || stop.name}
                                      fill
                                      sizes="80px"
                                      unoptimized
                                      className="object-cover transition-transform duration-200 group-hover:scale-105"
                                    />
                                  </button>
                                ) : (
                                  <div className="relative h-14 w-20 shrink-0 aspect-[16/10] overflow-hidden rounded-lg border border-[#D4D7C5] bg-[#09384E]">
                                    <Image
                                      src={stop.imageUrl}
                                      alt={stop.imageAlt || stop.name}
                                      fill
                                      sizes="80px"
                                      unoptimized
                                      className="object-cover"
                                    />
                                  </div>
                                )
                              ) : isOffshoreWaypoint ? (
                                <div
                                  className="flex h-14 w-20 shrink-0 aspect-[16/10] flex-col items-center justify-center gap-0.5 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-center"
                                  aria-hidden="true"
                                >
                                  <Compass className="h-3.5 w-3.5 text-[#53717F]" />
                                  <span className="font-mono text-[8px] font-bold uppercase tracking-wider text-[#53717F]">
                                    Waypoint
                                  </span>
                                </div>
                              ) : (
                                <div
                                  className="flex h-14 w-20 shrink-0 aspect-[16/10] flex-col items-center justify-center gap-0.5 rounded-lg border border-[#C39F58]/60 bg-[#E3F0F0] chart-grid-bg text-center"
                                  aria-hidden="true"
                                >
                                  <Globe className="h-3.5 w-3.5 text-[#1B576E]" />
                                  <span className="font-mono text-[8px] font-bold uppercase tracking-wider text-[#09384E]">
                                    3D Cove
                                  </span>
                                </div>
                              )}

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-xs text-[#09384E]">
                                    {stop.name}
                                  </span>
                                  <span className="rounded border border-[#D4D7C5] bg-[#F2F4E7] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#53717F]">
                                    {PROFILE_LABELS[profile]}
                                  </span>
                                  {stop.isFuelStop && (
                                    <span className="rounded border border-[#8C6B2C]/40 bg-[#F2F4E7] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#6E521F]">
                                      Fuel Stop
                                    </span>
                                  )}
                                  {stop.source === 'custom-pin' && (
                                    <span className="rounded border border-[#1B576E]/40 bg-[#E3F0F0] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#1B576E]">
                                      @{stop.createdByHandle ?? 'crew'}
                                    </span>
                                  )}
                                </div>

                                {!isOffshoreWaypoint && (
                                  <SurLaMerFitBadge input={stop} compact />
                                )}

                                <div className="font-mono text-[10px] text-[#53717F] tabular-nums">
                                  {formatDDM(stop.lat, stop.lon)}
                                  {displayDepthFt !== undefined
                                    ? ` · ${displayDepthFt} ft`
                                    : ''}
                                  {!isOffshoreWaypoint
                                    ? ` · ${bottomLabel}`
                                    : ''}
                                  {stop.shelter ? ` · ${stop.shelter}` : ''}
                                </div>

                                {(stop.note || stop.skipperTip) && (
                                  <p className="text-[11px] text-[#2D4E5E] leading-snug line-clamp-2">
                                    {stop.note || stop.skipperTip}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-col items-end gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  aria-pressed={isSelected}
                                  aria-label={`${isSelected ? 'Remove' : 'Add'} ${stop.name} on ${edge.name}`}
                                  onClick={() =>
                                    handleToggleIntermediateStop(
                                      leg.legIndex,
                                      ref,
                                      stop
                                    )
                                  }
                                  className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                                    isSelected
                                      ? 'border-[#1B7A5E] bg-[#1B7A5E] text-white'
                                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                                  }`}
                                >
                                  {isSelected && (
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  <span>{isSelected ? 'Added' : 'Include'}</span>
                                </button>

                                {onInspectStop && (
                                  <button
                                    type="button"
                                    aria-label={`Inspect ${stop.name} anchorage details`}
                                    onClick={() => onInspectStop(stop)}
                                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#1B576E] hover:bg-[#E3F0F0] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#1B576E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                  >
                                    <Eye className="h-3 w-3" aria-hidden="true" />
                                    <span>Inspect</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Intermediate Stop Nights + Two-Step Inline Delete */}
                            {(isSelected || canDelete) && (
                              <div className="mt-2.5 pt-2.5 border-t border-[#D4D7C5]/70 flex flex-wrap items-center justify-between gap-2">
                                {isSelected ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono text-[10px] font-bold uppercase text-[#53717F]">
                                      Stopover:
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Decrease nights at ${stop.name}`}
                                      disabled={stopNights <= 0}
                                      onClick={() =>
                                        handleIntermediateNightsChange(
                                          leg.legIndex,
                                          ref,
                                          stop.id,
                                          stopNights - 1
                                        )
                                      }
                                      className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0] disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                    >
                                      <Minus className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                    <span className="min-w-[2.5rem] text-center font-mono text-xs font-bold text-[#09384E] tabular-nums">
                                      {stopNights}n
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Increase nights at ${stop.name}`}
                                      onClick={() =>
                                        handleIntermediateNightsChange(
                                          leg.legIndex,
                                          ref,
                                          stop.id,
                                          stopNights + 1
                                        )
                                      }
                                      className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[30px] sm:min-w-[30px] items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                    >
                                      <Plus className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                ) : (
                                  <span />
                                )}

                                {canDelete && (
                                  <div className="flex items-center gap-1.5">
                                    {confirmDeletePinId === stop.id ? (
                                      <>
                                        <button
                                          type="button"
                                          disabled={deletingPinId === stop.id}
                                          onClick={() =>
                                            handleDeleteCustomPin(
                                              stop.id,
                                              leg.legIndex
                                            )
                                          }
                                          className="min-h-[44px] sm:min-h-[30px] rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-3 py-1 font-mono text-[10px] font-bold uppercase text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                                        >
                                          {deletingPinId === stop.id
                                            ? 'Removing…'
                                            : 'Confirm Delete'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeletePinId(null)
                                          }
                                          className="min-h-[44px] sm:min-h-[30px] rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1 font-mono text-[10px] font-bold text-[#53717F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        aria-label={`Delete custom pin ${stop.name}`}
                                        onClick={() =>
                                          setConfirmDeletePinId(stop.id)
                                        }
                                        className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:border-[#D84F29] hover:text-[#BD3F1D] px-2.5 py-1 font-mono text-[10px] font-bold text-[#53717F] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                                      >
                                        <Trash2
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        <span>Delete</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Collapsible Stop-by-Stop Fuel Reserve Ledger */}
      <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden">
        <button
          type="button"
          aria-expanded={showFuelLedger}
          onClick={() => setShowFuelLedger((prev) => !prev)}
          className="w-full min-h-[44px] px-4 py-3.5 flex items-center justify-between gap-3 bg-[#F2F4E7]/70 hover:bg-[#E3F0F0]/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
        >
          <span className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#09384E]">
            <Fuel className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
            <span>Stop-by-Stop Diesel Reserve Ledger ({fuelLedger.length} Legs)</span>
          </span>
          {showFuelLedger ? (
            <ChevronUp className="h-4 w-4 text-[#53717F]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#53717F]" aria-hidden="true" />
          )}
        </button>

        {showFuelLedger && (
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#D4D7C5] font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F]">
                  <th className="py-2 pr-3">Corridor</th>
                  <th className="py-2 pr-3 text-right">Start Tank</th>
                  <th className="py-2 pr-3 text-right">Est. Burn</th>
                  <th className="py-2 pr-3 text-right">End Reserve</th>
                  <th className="py-2 text-right">Refuel Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D7C5]/70">
                {fuelLedger.map((row) => (
                  <tr key={`${row.legIndex}-${row.edgeId}`}>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-[#09384E]">
                        {row.corridorName}
                      </div>
                      {row.warning && (
                        <div
                          className={`mt-0.5 text-[11px] ${
                            row.reserveBreach
                              ? 'text-[#BD3F1D] font-semibold'
                              : 'text-[#8C6B2C]'
                          }`}
                        >
                          {row.warning}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#2D4E5E]">
                      {Math.round(row.startFuelLiters)} L
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#09384E]">
                      -{Math.round(row.estimatedBurnLiters)} L
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-mono font-bold tabular-nums ${
                        row.reserveBreach
                          ? 'text-[#D84F29]'
                          : row.status === 'caution'
                            ? 'text-[#8C6B2C]'
                            : 'text-[#1B7A5E]'
                      }`}
                    >
                      {Math.max(0, Math.round(row.endFuelLiters))} L ({row.endFuelPct.toFixed(0)}%)
                    </td>
                    <td className="py-2.5 text-right font-mono text-[10px] uppercase">
                      {row.refueledMidLeg
                        ? `Mid-leg (${row.toggledFuelStops[0]})`
                        : row.refueledAtDest
                          ? 'Fuel Dock Reset'
                          : 'Carry Forward'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Crew-Change Airport Windows */}
      <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden">
        <button
          type="button"
          aria-expanded={showCrewWindows}
          onClick={() => setShowCrewWindows((prev) => !prev)}
          className="w-full min-h-[44px] px-4 py-3.5 flex items-center justify-between gap-3 bg-[#F2F4E7]/70 hover:bg-[#E3F0F0]/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
        >
          <span className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#09384E]">
            <Plane className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
            <span>
              Crew-Change Airport Windows ({idealCrewSwapCount} Ideal Hubs)
            </span>
          </span>
          {showCrewWindows ? (
            <ChevronUp className="h-4 w-4 text-[#53717F]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#53717F]" aria-hidden="true" />
          )}
        </button>

        {showCrewWindows && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {crewWindows.map((win) => (
              <div
                key={`${win.legIndex}-${win.nodeId}`}
                className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/60 p-3.5 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-[#09384E] truncate">
                      {win.shortName}
                    </div>
                    <div className="font-mono text-[10px] text-[#53717F] tabular-nums">
                      {win.isOrigin
                        ? `Depart ${formatShortDate(win.departDateIso)}`
                        : `${formatShortDate(win.arriveDateIso)} → ${formatShortDate(win.departDateIso)}`}
                    </div>
                  </div>
                  {win.iataCode && (
                    <span className="rounded-md border border-[#09384E]/25 bg-[#09384E] px-2 py-0.5 font-mono text-[11px] font-bold text-[#FAFBF4] tabular-nums shrink-0">
                      {win.iataCode}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      win.suitability === 'ideal'
                        ? 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#145F49]'
                        : win.suitability === 'tight'
                          ? 'border-[#B08B4B]/60 bg-[#FAFBF4] text-[#8C6B2C]'
                          : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F]'
                    }`}
                  >
                    {win.suitability === 'ideal' && (
                      <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{win.suitabilityLabel}</span>
                  </span>
                </div>

                {win.airportName && (
                  <p className="text-[11px] text-[#2D4E5E] leading-snug">
                    {win.airportName}
                    {win.transferDuration ? ` (${win.transferDuration})` : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
