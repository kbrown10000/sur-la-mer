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
import ActiveSelectionBar, {
  type ActiveSelectionChip,
} from '@/components/shared/ActiveSelectionBar';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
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

type PassageWorkbenchView = 'seasonal' | 'map' | 'rhythm';

const WORKBENCH_TABS: Array<{
  id: PassageWorkbenchView;
  label: string;
}> = [
  { id: 'seasonal', label: 'Seasonal Wind & Trim' },
  { id: 'map', label: 'Anchorage Map & GPX' },
  { id: 'rhythm', label: 'Risks, Landfalls & Rhythm' },
];

const SECTOR_TABS: Array<{
  id: 'all' | OceanSector;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'All 11 Passages', shortLabel: 'All 11' },
  {
    id: 'pacific-coastal',
    label: 'Pacific Coastal (3-Day Stretches)',
    shortLabel: 'Pacific',
  },
  { id: 'caribbean', label: 'Caribbean & Stream', shortLabel: 'Caribbean' },
  { id: 'atlantic-bluewater', label: 'Atlantic Bluewater', shortLabel: 'Atlantic' },
  { id: 'mediterranean', label: 'Mediterranean', shortLabel: 'Med' },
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
  const [activeView, setActiveView] = useState<PassageWorkbenchView>(() => {
    const raw = searchParams.get('view');
    if (raw === 'map' || raw === 'rhythm' || raw === 'seasonal') return raw;
    return 'seasonal';
  });

  // Sync #rhythm-planner hash deep links into Rhythm view without SSR hydration mismatch
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewFromHash = () => {
      if (window.location.hash === '#rhythm-planner') {
        setActiveView('rhythm');
      }
    };
    syncViewFromHash();
    window.addEventListener('hashchange', syncViewFromHash);
    return () => window.removeEventListener('hashchange', syncViewFromHash);
  }, []);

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

  // Sync URL cleanly when switching legs, plans, or workbench views
  const syncUrlParams = useCallback(
    (legId: string, planId: string | null, view?: PassageWorkbenchView) => {
      if (typeof window === 'undefined') return;
      const url = new URL(window.location.href);
      url.searchParams.set('leg', legId);
      if (planId) {
        url.searchParams.set('plan', planId);
      } else {
        url.searchParams.delete('plan');
      }
      if (view) {
        url.searchParams.set('view', view);
      }
      window.history.replaceState(
        null,
        '',
        `${url.pathname}${url.search}${url.hash}`
      );
    },
    []
  );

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

  const handleSelectView = useCallback(
    (view: PassageWorkbenchView) => {
      setActiveView(view);
      syncUrlParams(activePassage.id, activePlanId, view);
    },
    [activePassage.id, activePlanId, syncUrlParams]
  );

  const activeSelectionChips: ActiveSelectionChip[] = useMemo(() => {
    const verdictTone: ActiveSelectionChip['tone'] =
      evaluatedConditions.verdict === 'optimal'
        ? 'reef'
        : evaluatedConditions.verdict === 'shoulder'
          ? 'brass'
          : 'coral';

    return [
      {
        label: '',
        value: `${activePassage.totalNM.toLocaleString()} NM`,
        tone: 'default',
      },
      {
        label: '',
        value: evaluatedConditions.monthShort,
        tone: 'brass',
      },
      {
        label: '',
        value: `${evaluatedConditions.avgWindKts} kt ${evaluatedConditions.windDirLabel}`,
        tone: 'default',
      },
      {
        label: '',
        value: evaluatedConditions.verdict.toUpperCase(),
        tone: verdictTone,
      },
    ];
  }, [activePassage.totalNM, evaluatedConditions]);

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-16">
      {/* Band 1: Sleek Chartroom Toolbar */}
      <section className="relative overflow-hidden border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-3.5">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#6E521F]">
                SAILOR&apos;S INTERACTIVE PASSAGE WORKBENCH &middot; 9,350 NM
              </p>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 mt-0.5">
                <h1 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] leading-none uppercase">
                  THE PASSAGES
                </h1>
                <p className="text-xs sm:text-sm text-[#2D4E5E] truncate">
                  Seasonal wind sliders, anchorage chartroom, watch risks &amp; landfall choices across 11 expedition legs.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href={`/join?port=${activePassage.joinPortSlug}`}
                className="min-h-[38px] px-4 py-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-mono font-bold text-[11px] uppercase tracking-[0.12em] transition-colors shadow-sm inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <span>Claim Watch Berth</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <a
                href="#rhythm-planner"
                onClick={() => {
                  handleSelectView('rhythm');
                  window.requestAnimationFrame(() => {
                    document
                      .getElementById('rhythm-planner')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  });
                }}
                className="min-h-[38px] px-3.5 py-2 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-mono font-bold text-[11px] uppercase tracking-[0.1em] transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
              >
                <Compass className="w-3.5 h-3.5 text-[#1B576E]" aria-hidden="true" />
                <span>Anchor vs. Sea Planner</span>
              </a>
              <Link
                href="/voyages"
                className="min-h-[38px] px-3.5 py-2 rounded-full bg-[#F2F4E7] hover:bg-[#E3F0F0] border border-[#B08B4B] text-[#09384E] font-mono font-bold text-[11px] uppercase tracking-[0.1em] transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
              >
                <span>Route Studio</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#6E521F]" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Sticky Active Selection Bar + 3-Tab Workbench Switcher */}
      <ActiveSelectionBar
        sticky
        maxWidthClass="max-w-[1440px]"
        title={`LEG ${String(activePassage.legNumber).padStart(2, '0')}: ${activePassage.shortTitle}`}
        chips={activeSelectionChips}
        actions={
          <div
            role="tablist"
            aria-label="Passage workbench views"
            className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-0.5"
          >
            {WORKBENCH_TABS.map((tab) => {
              const isActive = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`passages-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`passages-panel-${tab.id}`}
                  onClick={() => handleSelectView(tab.id)}
                  className={`min-h-[30px] rounded-lg px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                    isActive
                      ? 'bg-[#09384E] text-[#FAFBF4] font-bold shadow-sm'
                      : 'text-[#2D4E5E] font-semibold hover:bg-[#E3F0F0] hover:text-[#09384E]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        }
      />

      {/* Band 3: Mobile & Tablet Compact 1-Row Passage Selector Rail */}
      <div className="lg:hidden max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 space-y-2.5">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter passages by ocean sector"
        >
          {SECTOR_TABS.map((tab) => {
            const active = sectorFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectSector(tab.id)}
                className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                  active
                    ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E] shadow-sm'
                    : 'bg-[#FAFBF4] text-[#2D4E5E] border-[#D4D7C5] hover:bg-[#E3F0F0] hover:text-[#09384E]'
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </div>

        <HorizontalScrollRail
          label="expedition passages"
          activeKey={activePassage.id}
          itemCount={visiblePassages.length}
          fadeFromClassName="from-[#F2F4E7]"
        >
          {visiblePassages.map((p) => {
            const isSelected = p.id === activePassage.id;
            return (
              <button
                key={p.id}
                type="button"
                data-rail-active={isSelected ? 'true' : undefined}
                aria-current={isSelected ? 'true' : undefined}
                onClick={() => handleSelectPassage(p.id)}
                className={`shrink-0 text-left rounded-xl border px-3 py-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                  isSelected
                    ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E] shadow-sm'
                    : 'bg-[#FAFBF4] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums ${
                      isSelected ? 'text-[#E5CC8F]' : 'text-[#6E521F]'
                    }`}
                  >
                    LEG {String(p.legNumber).padStart(2, '0')} &middot;{' '}
                    {p.totalNM.toLocaleString()} NM
                  </span>
                  {isSelected && (
                    <Navigation
                      className="w-3 h-3 text-[#C39F58] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div className="font-display text-base tracking-[0.04em] leading-tight uppercase mt-0.5">
                  {p.shortTitle}
                </div>
              </button>
            );
          })}
        </HorizontalScrollRail>
      </div>

      {/* Band 4: Laptop Master-Detail Cockpit */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-6 xl:px-8 py-5 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Persistent Passage Index Rail (lg+) */}
          <aside
            aria-label="Expedition passage index"
            className="hidden lg:flex lg:flex-col lg:col-span-3 lg:sticky lg:top-[calc(var(--nav-height)+54px)] lg:max-h-[calc(100dvh-var(--nav-height)-70px)] rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm"
          >
            {/* Compact Sticky Sector Filter Header */}
            <div className="shrink-0 border-b border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                  PASSAGE INDEX
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#53717F] tabular-nums">
                  {visiblePassages.length} of {SAILOR_PASSAGES.length} legs
                </span>
              </div>

              <div
                className="flex flex-wrap gap-1"
                role="group"
                aria-label="Filter passages by ocean sector"
              >
                {SECTOR_TABS.map((tab) => {
                  const active = sectorFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectSector(tab.id)}
                      className={`rounded-md px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] transition-colors cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
                        active
                          ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E] font-bold shadow-sm'
                          : 'bg-[#FAFBF4] text-[#2D4E5E] border-[#D4D7C5] font-semibold hover:bg-[#E3F0F0] hover:text-[#09384E]'
                      }`}
                    >
                      {tab.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Passage Index Rows */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-[#E5E7D8]">
              {visiblePassages.map((p) => {
                const isSelected = p.id === activePassage.id;
                const isPacific = p.sector === 'pacific-coastal';
                const legRegs = registrationsByLeg.get(p.legNumber) ?? [];
                const crewCount = legRegs.length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => handleSelectPassage(p.id)}
                    className={`w-full text-left px-3 py-2.5 transition-colors cursor-pointer flex flex-col gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D84F29] ${
                      isSelected
                        ? 'bg-[#09384E] text-[#FAFBF4]'
                        : 'bg-[#FAFBF4] hover:bg-[#E3F0F0] text-[#09384E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums ${
                          isSelected ? 'text-[#E5CC8F]' : 'text-[#6E521F]'
                        }`}
                      >
                        LEG {String(p.legNumber).padStart(2, '0')} &middot;{' '}
                        {p.totalNM.toLocaleString()} NM
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full tabular-nums ${
                            isSelected
                              ? 'bg-[#05202E] text-[#CBE3E6]'
                              : isPacific
                                ? 'bg-[#E3F0F0] text-[#1B576E]'
                                : 'bg-[#F2F4E7] text-[#6E521F]'
                          }`}
                        >
                          {isPacific ? 'Coastal' : `${p.typicalSeaDays}d`}
                        </span>
                        {isSelected && (
                          <Navigation
                            className="w-3 h-3 text-[#C39F58] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="font-display text-lg tracking-[0.04em] leading-none uppercase truncate">
                        {p.shortTitle}
                      </span>
                      {crewCount > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold tabular-nums shrink-0 ${
                            isSelected
                              ? 'bg-[#C39F58]/25 text-[#E5CC8F]'
                              : 'bg-[#E3F0F0] text-[#145F49]'
                          }`}
                        >
                          <Users className="w-2.5 h-2.5" aria-hidden="true" />
                          {crewCount}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Active Workbench Column */}
          <div className="lg:col-span-9 min-w-0 space-y-5">
            {/* 0. Inline Casual Leg Crew Strip */}
            <LegCrewStrip
              passage={activePassage}
              registrations={activeLegRegistrations}
              isLoading={loadingRegistrations}
              onRegistrationsChanged={fetchAllRegistrations}
            />

            {/* Tab 1: Seasonal Wind & Trim */}
            {activeView === 'seasonal' && (
              <div
                role="tabpanel"
                id="passages-panel-seasonal"
                aria-labelledby="passages-tab-seasonal"
              >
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
              </div>
            )}

            {/* Tab 2: Anchorage Map & GPX */}
            {activeView === 'map' && (
              <div
                role="tabpanel"
                id="passages-panel-map"
                aria-labelledby="passages-tab-map"
              >
                <AnchorageRouteBuilder
                  passage={activePassage}
                  conditions={evaluatedConditions}
                  monthIndex={monthIndex}
                  onMonthChange={setMonthIndex}
                  initialPlanId={activePlanId}
                  onActivePlanChange={handleActivePlanChange}
                />
              </div>
            )}

            {/* Tab 3: Risks, Landfalls & Rhythm */}
            {activeView === 'rhythm' && (
              <div
                role="tabpanel"
                id="passages-panel-rhythm"
                aria-labelledby="passages-tab-rhythm"
                className="space-y-5"
              >
                <RisksAndJoysPanel passage={activePassage} />
                <LandfallExplorer
                  passage={activePassage}
                  selectedOptionId={selectedLandfallId}
                  onSelectOption={setSelectedLandfallId}
                />
              </div>
            )}

            {/* Always-Mounted #rhythm-planner Target (Anchor Jump & Test Lock Safe) */}
            <div
              id="rhythm-planner"
              hidden={activeView !== 'rhythm'}
              className="scroll-mt-[calc(var(--nav-height)+64px)]"
            >
              <AnchorageRhythmPlanner />
            </div>
          </div>
        </div>

        {/* Sunlit Vellum Sailor Call-to-Action */}
        <section className="bg-[#FAFBF4] text-[#09384E] border border-[#C8B484] rounded-2xl p-6 lg:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#6E521F]">
              WATCH STANDERS &amp; COASTAL CREW WELCOME
            </p>
            <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              WHICH WATCH HAS YOUR NAME ON IT?
            </h2>
            <p className="text-[#2D4E5E] text-sm leading-relaxed">
              Whether you want a relaxed 3-day Baja coastal hop, a Tehuantepec tactical crossing, or 1,850 miles of deep Atlantic stars into Peter Caf&eacute; Sport, claim a berth aboard <em>S/V Sur La Mer</em>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href={`/join?port=${activePassage.joinPortSlug}`}
              className="min-h-[44px] px-6 py-3 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.14em] transition-colors shadow-sm inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
            >
              <span>Claim This Leg</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/yacht"
              className="min-h-[44px] px-5 py-3 rounded-full bg-[#F2F4E7] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#09384E] font-bold text-xs uppercase tracking-[0.12em] transition-colors inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
            >
              <Waves className="w-4 h-4 text-[#1B576E]" aria-hidden="true" />
              <span>J49 Polars &amp; Deck</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#8C6B2C]" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
