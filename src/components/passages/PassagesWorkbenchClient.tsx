'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCrew } from '@/components/crew/CrewProvider';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import { evaluatePassageSeason } from '@/lib/passage-planner';
import type {
  LegRegistrationRecord,
  LegRegistrationsResponse,
} from '@/types/crew';
import { OceanSector } from '@/types/passages';
import SeasonalWorkbench from './SeasonalWorkbench';
import RisksAndJoysPanel from './RisksAndJoysPanel';
import LandfallExplorer from './LandfallExplorer';
import AnchorageRhythmPlanner from './AnchorageRhythmPlanner';
import LegCrewStrip from './LegCrewStrip';
import AnchorageRouteBuilder from './AnchorageRouteBuilder';
import {
  ArrowRight,
  ChevronRight,
  Compass,
  Navigation,
  Users,
  Waves,
} from 'lucide-react';

const SECTOR_TABS: Array<{ id: 'all' | OceanSector; label: string }> = [
  { id: 'all', label: 'All 11 Passages' },
  { id: 'pacific-coastal', label: 'Pacific Coastal (3-Day Stretches)' },
  { id: 'caribbean', label: 'Caribbean & Stream' },
  { id: 'atlantic-bluewater', label: 'Atlantic Bluewater' },
  { id: 'mediterranean', label: 'Mediterranean' },
];

function resolvePassageFromParam(rawLeg: string | null) {
  if (!rawLeg) return SAILOR_PASSAGES[0];
  const normalized = rawLeg.trim().toLowerCase();
  return (
    SAILOR_PASSAGES.find(
      (p) =>
        p.id.toLowerCase() === normalized ||
        String(p.legNumber) === normalized
    ) ?? SAILOR_PASSAGES[0]
  );
}

export default function PassagesWorkbenchClient() {
  const searchParams = useSearchParams();
  const { crew } = useCrew();

  const initialPassage = useMemo(
    () => resolvePassageFromParam(searchParams.get('leg')),
    // Initialize once from current searchParams
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [sectorFilter, setSectorFilter] = useState<'all' | OceanSector>('all');
  const [selectedPassageId, setSelectedPassageId] = useState<string>(
    initialPassage.id
  );
  const [activePlanId, setActivePlanId] = useState<string | null>(() => {
    const raw = searchParams.get('plan');
    return raw && raw.trim() ? raw.trim() : null;
  });
  const [monthIndex, setMonthIndex] = useState<number>(
    initialPassage.plannedMonthIndex
  );
  const [windShiftDeg, setWindShiftDeg] = useState<number>(0);
  const [windSpeedDelta, setWindSpeedDelta] = useState<number>(0);
  const [selectedLandfallId, setSelectedLandfallId] = useState<string>(
    initialPassage.landfallOptions[0].id
  );

  const [allRegistrations, setAllRegistrations] = useState<
    LegRegistrationRecord[]
  >([]);
  const [loadingRegistrations, setLoadingRegistrations] = useState(true);

  const fetchAllRegistrations = useCallback(async () => {
    try {
      const res = await fetch('/api/legs/registrations', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as LegRegistrationsResponse;
      if (data.success && Array.isArray(data.registrations)) {
        setAllRegistrations(data.registrations);
      }
    } catch {
      // Keep current registrations cleanly if offline
    } finally {
      setLoadingRegistrations(false);
    }
  }, []);

  useEffect(() => {
    void fetchAllRegistrations();
  }, [fetchAllRegistrations, crew?.id]);

  // Sync URL cleanly when switching legs or loading/saving a plan
  const syncUrlParams = useCallback((legId: string, planId: string | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('leg', legId);
    if (planId) {
      url.searchParams.set('plan', planId);
    } else {
      url.searchParams.delete('plan');
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const visiblePassages = useMemo(() => {
    if (sectorFilter === 'all') return SAILOR_PASSAGES;
    return SAILOR_PASSAGES.filter((p) => p.sector === sectorFilter);
  }, [sectorFilter]);

  const activePassage = useMemo(
    () =>
      SAILOR_PASSAGES.find((p) => p.id === selectedPassageId) ??
      SAILOR_PASSAGES[0],
    [selectedPassageId]
  );

  const registrationsByLeg = useMemo(() => {
    const map = new Map<number, LegRegistrationRecord[]>();
    for (const reg of allRegistrations) {
      const existing = map.get(reg.legNumber) ?? [];
      existing.push(reg);
      map.set(reg.legNumber, existing);
    }
    return map;
  }, [allRegistrations]);

  const activeLegRegistrations = useMemo(
    () => registrationsByLeg.get(activePassage.legNumber) ?? [],
    [registrationsByLeg, activePassage.legNumber]
  );

  const evaluatedConditions = useMemo(
    () =>
      evaluatePassageSeason(
        activePassage,
        monthIndex,
        windShiftDeg,
        windSpeedDelta
      ),
    [activePassage, monthIndex, windShiftDeg, windSpeedDelta]
  );

  const handleSelectPassage = (id: string) => {
    const next = SAILOR_PASSAGES.find((p) => p.id === id);
    if (!next) return;
    setSelectedPassageId(next.id);
    setActivePlanId(null);
    setMonthIndex(next.plannedMonthIndex);
    setWindShiftDeg(0);
    setWindSpeedDelta(0);
    setSelectedLandfallId(next.landfallOptions[0].id);
    syncUrlParams(next.id, null);
  };

  const handleActivePlanChange = useCallback(
    (planId: string | null) => {
      setActivePlanId(planId);
      syncUrlParams(activePassage.id, planId);
    },
    [activePassage.id, syncUrlParams]
  );

  const handleSelectSector = (sector: 'all' | OceanSector) => {
    setSectorFilter(sector);
    if (sector !== 'all') {
      const firstInSector = SAILOR_PASSAGES.find((p) => p.sector === sector);
      if (firstInSector && activePassage.sector !== sector) {
        handleSelectPassage(firstInSector.id);
      }
    }
  };

  const handleSnapToSweetSpot = () => {
    setMonthIndex(activePassage.plannedMonthIndex);
    setWindShiftDeg(0);
    setWindSpeedDelta(0);
  };

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-20">
      {/* Sunlit Hydrographic Pilot-Book Header */}
      <section className="relative overflow-hidden border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C] mb-2">
                SAILOR&apos;S INTERACTIVE PASSAGE WORKBENCH &middot; 9,350 NM
              </p>
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl tracking-[0.04em] text-[#09384E] leading-[0.95] uppercase">
                THE PASSAGES
              </h1>
              <p className="text-lg sm:text-xl text-[#1B576E] font-semibold mt-2">
                Seasonal Wind Sliders, Interactive Anchorage Chartroom, Points of Sail, Risks &amp; Landfall Choices
              </p>
              <p className="text-[#2D4E5E] text-sm sm:text-base max-w-3xl mt-3 leading-relaxed">
                Built for sailors eyeing a watch aboard <em>S/V Sur La Mer</em>. On the Pacific side, expect relaxed coastal cruising punctuated by a few exhilarating 2&ndash;3 day offshore stretches; east of Panama, stretch your sea legs across the Caribbean, Gulf Stream, and the 11-day North Atlantic crossing to Horta.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href={`/join?port=${activePassage.joinPortSlug}`}
                className="px-6 py-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.14em] transition-colors shadow-sm flex items-center gap-2"
              >
                <span>Claim a Watch Berth</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#rhythm-planner"
                className="px-5 py-3 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] transition-colors flex items-center gap-1.5"
              >
                <Compass className="w-4 h-4 text-[#1B576E]" />
                <span>Anchor vs. Sea Planner</span>
              </a>
              <Link
                href="/voyages"
                className="px-4 py-3 rounded-full bg-[#F2F4E7] hover:bg-[#E3F0F0] border border-[#B08B4B] text-[#09384E] font-mono font-bold text-[11px] uppercase tracking-[0.1em] transition-colors flex items-center gap-1.5"
              >
                <span>Model another destination (Toronto, Lake America, Gibraltar)</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#8C6B2C]" />
              </Link>
            </div>
          </div>

          {/* Brass Latitude Rule */}
          <div className="brass-latitude-ruler my-8" />

          {/* Ocean Sector Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {SECTOR_TABS.map((tab) => {
              const active = sectorFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectSector(tab.id)}
                  className={`rounded-full px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer border ${
                    active
                      ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                      : 'bg-[#FAFBF4] text-[#2D4E5E] border-[#D4D7C5] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Horizontal Scrollable / Grid Passage Picker Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
            {visiblePassages.map((p) => {
              const isSelected = p.id === activePassage.id;
              const isPacific = p.sector === 'pacific-coastal';
              const legRegs = registrationsByLeg.get(p.legNumber) ?? [];
              const crewCount = legRegs.length;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPassage(p.id)}
                  className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E] shadow-md'
                      : 'bg-[#FAFBF4] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums ${
                        isSelected ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
                      }`}
                    >
                      LEG {String(p.legNumber).padStart(2, '0')} &middot;{' '}
                      {p.totalNM.toLocaleString()} NM
                    </span>
                    <span
                      className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        isSelected
                          ? 'bg-[#062535] text-[#CBE3E6]'
                          : isPacific
                          ? 'bg-[#E3F0F0] text-[#1B576E]'
                          : 'bg-[#F2F4E7] text-[#8C6B2C]'
                      }`}
                    >
                      {isPacific ? 'Coastal / 3d' : `${p.typicalSeaDays}d Sea`}
                    </span>
                  </div>

                  <div className="font-display text-xl tracking-[0.04em] leading-none uppercase">
                    {p.shortTitle}
                  </div>

                  <div
                    className={`flex items-center justify-between gap-2 font-mono text-[10px] ${
                      isSelected ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                    }`}
                  >
                    <span className="truncate">Best: {p.bestDatesLabel}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {crewCount > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold tabular-nums ${
                            isSelected
                              ? 'bg-[#C39F58]/25 text-[#C39F58]'
                              : 'bg-[#E3F0F0] text-[#1B7A5E]'
                          }`}
                        >
                          <Users className="w-2.5 h-2.5" />
                          {crewCount} eyeing
                        </span>
                      )}
                      {isSelected && (
                        <Navigation className="w-3 h-3 text-[#C39F58] shrink-0" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Interactive Chartroom Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        {/* 0. Inline Casual Leg Crew Strip */}
        <LegCrewStrip
          passage={activePassage}
          registrations={activeLegRegistrations}
          isLoading={loadingRegistrations}
          onRegistrationsChanged={fetchAllRegistrations}
        />

        {/* 1. Seasonal Slider + Live Wind Rose & Point of Sail + Passage Stages */}
        <SeasonalWorkbench
          passage={activePassage}
          monthIndex={monthIndex}
          windShiftDeg={windShiftDeg}
          windSpeedDelta={windSpeedDelta}
          conditions={evaluatedConditions}
          onMonthChange={setMonthIndex}
          onWindShiftChange={setWindShiftDeg}
          onWindSpeedDeltaChange={setWindSpeedDelta}
          onSnapToSweetSpot={handleSnapToSweetSpot}
        />

        {/* 2. Interactive Anchorage-to-Anchorage Route Builder (MapLibre + Hop Ledger + Drafts + GPX) */}
        <AnchorageRouteBuilder
          passage={activePassage}
          conditions={evaluatedConditions}
          monthIndex={monthIndex}
          onMonthChange={setMonthIndex}
          initialPlanId={activePlanId}
          onActivePlanChange={handleActivePlanChange}
        />

        {/* 3. Honest Risks vs. Deep Joy of Being on Passage */}
        <RisksAndJoysPanel passage={activePassage} />

        {/* 4. The Joy of Landfall & Various Landfall Options */}
        <LandfallExplorer
          passage={activePassage}
          selectedOptionId={selectedLandfallId}
          onSelectOption={setSelectedLandfallId}
        />

        {/* 5. Loose Duration & Time-at-Anchorage Planner */}
        <div id="rhythm-planner" className="scroll-mt-24">
          <AnchorageRhythmPlanner />
        </div>

        {/* Sunlit Vellum Sailor Call-to-Action */}
        <section className="bg-[#FAFBF4] text-[#09384E] border border-[#C8B484] rounded-2xl p-8 lg:p-10 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
              WATCH STANDERS &amp; COASTAL CREW WELCOME
            </p>
            <h2 className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              WHICH WATCH HAS YOUR NAME ON IT?
            </h2>
            <p className="text-[#2D4E5E] text-sm sm:text-base leading-relaxed">
              Whether you want a relaxed 3-day Baja coastal hop, a Tehuantepec tactical crossing, or 1,850 miles of deep Atlantic stars into Peter Caf&eacute; Sport, claim a berth aboard <em>S/V Sur La Mer</em>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href={`/join?port=${activePassage.joinPortSlug}`}
              className="min-h-[44px] px-6 py-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.14em] transition-colors shadow-sm flex items-center gap-2"
            >
              <span>Claim This Leg</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/yacht"
              className="min-h-[44px] px-5 py-3 rounded-full bg-[#F2F4E7] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] transition-colors flex items-center gap-1.5"
            >
              <Waves className="w-4 h-4 text-[#1B576E]" />
              <span>J49 Polars &amp; Deck</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#8C6B2C]" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
