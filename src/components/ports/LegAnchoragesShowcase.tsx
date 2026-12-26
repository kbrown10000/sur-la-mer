'use client';

import React, { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Check,
  MapPin,
  Navigation,
  Radio,
  ShieldCheck,
  Ship,
  UserPlus,
  Utensils,
  Wind,
  Calendar,
  Camera,
  Globe,
  Crosshair,
  Heart,
} from 'lucide-react';
import { COASTAL_LEG_GUIDES, COASTAL_LEG_GUIDE_MAP } from '@/data/coastal-legs';
import { parseFormattedCoords } from '@/lib/globe-geojson';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
import type { CoastalLegGuide, LegAnchorageStop } from '@/types/ports';

const CoastalStopCoveMap = dynamic(() => import('./CoastalStopCoveMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#E3F0F0]">
      <div className="flex items-center gap-2 rounded-full border border-[#B08B4B] bg-[#09384E] px-3.5 py-1.5 font-mono text-[11px] text-[#FAFBF4]">
        <Globe className="h-3.5 w-3.5 animate-spin text-[#E5CC8F]" aria-hidden="true" />
        <span>Loading 3D Satellite Cove&hellip;</span>
      </div>
    </div>
  ),
});

export interface CoastalGlobeFocusPayload {
  lon: number;
  lat: number;
  stop: LegAnchorageStop;
  leg: CoastalLegGuide;
}

interface LegAnchoragesShowcaseProps {
  id?: string;
  initialLegId?: CoastalLegGuide['id'];
  initialStopId?: string;
  compactHeader?: boolean;
  onFlyHeroGlobeToStop?: (payload: CoastalGlobeFocusPayload) => void;
}

export default function LegAnchoragesShowcase({
  id,
  initialLegId = 'leg-1',
  initialStopId,
  compactHeader = false,
  onFlyHeroGlobeToStop,
}: LegAnchoragesShowcaseProps) {
  const [activeLegId, setActiveLegId] = useState<CoastalLegGuide['id']>(initialLegId);
  const activeLeg = COASTAL_LEG_GUIDE_MAP[activeLegId] || COASTAL_LEG_GUIDES[0];

  const [selectedZone, setSelectedZone] = useState<string>('all');
  const [activeStopId, setActiveStopId] = useState<string>(
    initialStopId || activeLeg.stops[0].id
  );
  const [mediaView, setMediaView] = useState<'photo' | 'satellite3d'>('photo');
  const [copiedCoords, setCopiedCoords] = useState(false);
  const spotlightRef = useRef<HTMLDivElement | null>(null);

  const totalLiveStops = useMemo(
    () => COASTAL_LEG_GUIDES.reduce((sum, leg) => sum + leg.stops.length, 0),
    []
  );

  const visibleStops = useMemo(() => {
    if (selectedZone === 'all') return activeLeg.stops;
    return activeLeg.stops.filter((s) => s.zone === selectedZone);
  }, [activeLeg, selectedZone]);

  const activeIndex = useMemo(() => {
    const idx = visibleStops.findIndex((s) => s.id === activeStopId);
    return idx >= 0 ? idx : 0;
  }, [visibleStops, activeStopId]);

  const activeStop = visibleStops[activeIndex] || activeLeg.stops[0];

  const handleSwitchLeg = (legId: CoastalLegGuide['id']) => {
    const nextLeg = COASTAL_LEG_GUIDE_MAP[legId];
    if (!nextLeg) return;
    setActiveLegId(legId);
    setSelectedZone('all');
    setActiveStopId(nextLeg.stops[0].id);
    setCopiedCoords(false);
  };

  const handleSelectZone = (zone: string) => {
    setSelectedZone(zone);
    const nextList =
      zone === 'all'
        ? activeLeg.stops
        : activeLeg.stops.filter((s) => s.zone === zone);
    if (nextList.length > 0 && !nextList.some((s) => s.id === activeStopId)) {
      setActiveStopId(nextList[0].id);
    }
  };

  const handleSelectStop = (id: string, scrollToSpotlight = false) => {
    setActiveStopId(id);
    setCopiedCoords(false);
    if (scrollToSpotlight && spotlightRef.current) {
      spotlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleStep = (delta: number) => {
    const nextIdx = (activeIndex + delta + visibleStops.length) % visibleStops.length;
    handleSelectStop(visibleStops[nextIdx].id);
  };

  const handleCopyCoords = () => {
    navigator.clipboard?.writeText(activeStop.formattedCoords);
    setCopiedCoords(true);
    setTimeout(() => setCopiedCoords(false), 2000);
  };

  const handleFlyHeroGlobe = () => {
    if (!onFlyHeroGlobeToStop) return;
    const parsed = parseFormattedCoords(activeStop.formattedCoords);
    if (!parsed) return;
    onFlyHeroGlobeToStop({
      lon: parsed.lon,
      lat: parsed.lat,
      stop: activeStop,
      leg: activeLeg,
    });
  };

  const containerId = id || `${activeLeg.id}-anchorages`;

  return (
    <div id={containerId} className="space-y-8 scroll-mt-28">
      {/* Multi-Leg Coastal Pilot Selector Bar — Single-Row Scrollable Rail */}
      <div className="space-y-2 rounded-2xl border border-[#C9CDBB] bg-[#FAFBF4] p-2.5 sm:p-3 shadow-sm">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
            Select Coastal Leg ({COASTAL_LEG_GUIDES.length} Legs)
          </span>
          <span className="font-mono text-[10px] text-[#53717F]">
            {totalLiveStops} Photo-Verified Anchorages Live
          </span>
        </div>
        <HorizontalScrollRail
          label="coastal legs"
          leftAriaLabel="Scroll coastal legs left"
          rightAriaLabel="Scroll coastal legs right"
          activeKey={activeLeg.id}
          itemCount={COASTAL_LEG_GUIDES.length}
          trackClassName="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x pb-0.5"
        >
          {COASTAL_LEG_GUIDES.map((leg) => {
            const isActive = leg.id === activeLeg.id;
            return (
              <button
                key={leg.id}
                type="button"
                data-rail-active={isActive ? 'true' : undefined}
                onClick={() => handleSwitchLeg(leg.id)}
                className={`inline-flex min-h-[44px] sm:min-h-[40px] shrink-0 snap-start items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  isActive
                    ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                    : 'bg-[#F2F4E7] text-[#2D4E5E] hover:text-[#09384E] border border-[#D4D7C5]'
                }`}
              >
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold tabular-nums ${
                    isActive
                      ? 'bg-[#D84F29] text-[#FAFBF4]'
                      : 'bg-[#FAFBF4] text-[#8C6B2C] border border-[#D4D7C5]'
                  }`}
                >
                  {leg.totalNM} NM
                </span>
                <span>{leg.shortTabLabel}</span>
              </button>
            );
          })}
        </HorizontalScrollRail>
      </div>

      {/* Header & Leg Passage Telemetry */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#C9CDBB] pb-6">
        <div className="space-y-2.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#8C6B2C] font-bold uppercase tracking-wider">
            <Compass className="w-4 h-4 text-[#D84F29]" />
            <span>{activeLeg.routeLabel}</span>
            <span className="text-[#C8CBB8]">&bull;</span>
            <span className="text-[#1B576E]">{activeLeg.window}</span>
          </div>

          <h2
            className={`font-display tracking-[0.02em] text-[#09384E] leading-[0.95] ${
              compactHeader
                ? 'text-3xl sm:text-4xl lg:text-5xl'
                : 'text-4xl sm:text-5xl lg:text-6xl'
            }`}
          >
            {activeLeg.heading}
          </h2>

          <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
            {activeLeg.summary}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2.5 text-center">
            <span className="font-display text-2xl sm:text-3xl text-[#09384E] tabular-nums block leading-none">
              {activeLeg.totalNM}
            </span>
            <span className="font-mono text-[10px] uppercase text-[#53717F] mt-1 block">
              Leg NM
            </span>
          </div>
          <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2.5 text-center">
            <span className="font-display text-2xl sm:text-3xl text-[#D84F29] tabular-nums block leading-none">
              {activeLeg.stops.length}
            </span>
            <span className="font-mono text-[10px] uppercase text-[#53717F] mt-1 block">
              Anchorages
            </span>
          </div>
          <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2.5 text-center">
            <span className="font-display text-2xl sm:text-3xl text-[#1B7A5E] block leading-none">
              {activeLeg.windBadge}
            </span>
            <span className="font-mono text-[10px] uppercase text-[#53717F] mt-1 block">
              {activeLeg.windSubtitle}
            </span>
          </div>
        </div>
      </div>

      {/* Special Family Detour Callout on Leg 6 (Miami — Brickell: Liam & Felicity) */}
      {activeLeg.id === 'leg-6' && (
        <div className="rounded-2xl border border-[#BE185D]/35 bg-[#FFFDF9] p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative h-20 w-28 sm:h-24 sm:w-36 rounded-xl overflow-hidden border border-[#C8B484] bg-[#09384E] shrink-0 shadow-sm">
              <img
                src="/images/leg-6/miami-brickell-liam-felicity.jpg"
                alt="Liam and Felicity smiling together in the golden-hour cockpit aboard S/V Sur La Mer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#BE185D]">
                <Heart className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                <span>SPECIAL FAMILY STOP &middot; 475 NM</span>
              </div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-[#09384E] leading-snug">
                Miami &mdash; Brickell (Liam &amp; Felicity&rsquo;s Home Port)
              </h3>
              <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">
                Before jumping the Gulf Stream to Bimini, <em>S/V Sur La Mer</em> ducks into Biscayne Bay to reunite with Liam and Felicity in Brickell for waterfront dinners and a golden-hour bay sail.
              </p>
            </div>
          </div>

          <Link
            href="/passages?leg=cayman-to-exumas"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#BE185D] hover:bg-[#9D174D] text-[#FAFBF4] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors shadow-sm shrink-0"
          >
            <span>Plan via Miami</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Zone Filter Bar + Prev/Next Stepper */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
          {activeLeg.zoneFilters.map((filter) => {
            const active = selectedZone === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => handleSelectZone(filter.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'bg-[#FAFBF4] text-[#2D4E5E] hover:text-[#09384E] border border-[#D4D7C5]'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-xs text-[#53717F] tabular-nums mr-1">
            Stop {activeIndex + 1} of {visibleStops.length}
          </span>
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Previous coastal anchorage"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] text-xs font-bold text-[#09384E] hover:border-[#09384E] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Next coastal anchorage"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#09384E] text-xs font-bold text-[#FAFBF4] hover:bg-[#1B576E] transition-colors"
          >
            <span>Next Stop</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Coastal Milepost Track */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 sm:p-4 shadow-sm">
        <HorizontalScrollRail
          label="coastal stops"
          leftAriaLabel="Scroll coastal stops left"
          rightAriaLabel="Scroll coastal stops right"
          activeKey={`${activeLeg.id}:${selectedZone}:${activeStop.id}`}
          itemCount={visibleStops.length}
          trackClassName="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
        >
          {visibleStops.map((stop, idx) => {
            const isActive = stop.id === activeStop.id;
            return (
              <React.Fragment key={stop.id}>
                <button
                  type="button"
                  data-rail-active={isActive ? 'true' : undefined}
                  onClick={() => handleSelectStop(stop.id)}
                  className={`group flex items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                    isActive
                      ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E] shadow-sm'
                      : 'bg-[#F2F4E7] text-[#09384E] border-[#D4D7C5] hover:border-[#8C6B2C]'
                  }`}
                >
                  <span
                    className={`flex items-center justify-center w-6 h-6 rounded-md font-mono text-[11px] font-bold shrink-0 ${
                      isActive
                        ? 'bg-[#D84F29] text-[#FAFBF4]'
                        : 'bg-[#FAFBF4] text-[#8C6B2C] border border-[#D4D7C5]'
                    }`}
                  >
                    {stop.order}
                  </span>
                  <div className="leading-tight">
                    <span className="block text-xs font-bold whitespace-nowrap">
                      {stop.shortName}
                    </span>
                    <span
                      className={`block font-mono text-[10px] tabular-nums ${
                        isActive ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                      }`}
                    >
                      {stop.isBonusSideTrip ? '+110 NM Bonus' : `${stop.milepostNM} NM`}
                    </span>
                  </div>
                </button>
                {idx < visibleStops.length - 1 && (
                  <span className="h-[2px] w-4 bg-[#C8CBB8] shrink-0 hidden sm:block" />
                )}
              </React.Fragment>
            );
          })}
        </HorizontalScrollRail>
      </div>

      {/* Featured Anchorage Editorial Spread */}
      <div
        ref={spotlightRef}
        className="rounded-2xl border border-[#C9CDBB] bg-[#FAFBF4] overflow-hidden shadow-sm"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Real Photograph / 3D Satellite Cove Switcher + Hydrographic Specs */}
          <div className="lg:col-span-6 bg-[#F2F4E7] border-b lg:border-b-0 lg:border-r border-[#D4D7C5] flex flex-col justify-between">
            <div>
              <div
                className={`relative w-full overflow-hidden bg-[#E3F0F0] transition-colors ${
                  mediaView === 'satellite3d'
                    ? 'h-[310px] sm:h-[360px]'
                    : 'aspect-[16/10]'
                }`}
              >
                {mediaView === 'satellite3d' ? (
                  <CoastalStopCoveMap
                    leg={activeLeg}
                    activeStopId={activeStop.id}
                    onSelectStop={(id) => handleSelectStop(id)}
                  />
                ) : (
                  <>
                    <img
                      src={activeStop.imageUrl}
                      alt={activeStop.imageAlt}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute bottom-2.5 right-2.5 max-w-[92%] rounded-md bg-[#09384E]/80 backdrop-blur-sm px-2.5 py-1 font-mono text-[10px] text-[#FAFBF4] truncate">
                      Photo: {activeStop.imageCredit}
                    </div>
                  </>
                )}

                {/* Top-Left Stop Badge */}
                <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[60%]">
                  <span className="rounded-md bg-[#09384E]/90 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FAFBF4] tabular-nums">
                    STOP {activeStop.order} &bull; {activeStop.milepostLabel}
                  </span>
                  {mediaView === 'photo' && (
                    <span className="hidden sm:inline-block rounded-md bg-[#FAFBF4]/95 border border-[#D4D7C5] px-2.5 py-1 text-[11px] font-bold text-[#09384E]">
                      {activeStop.vibeBadge}
                    </span>
                  )}
                </div>

                {/* Top-Right Brushed-Brass PHOTO / 3D SATELLITE Switcher */}
                <div
                  className="absolute top-2.5 right-2.5 z-20 inline-flex items-center rounded-full border border-[#C39F58] bg-gradient-to-b from-[#9E7936] to-[#7B5D25] p-0.5 shadow-md"
                  role="group"
                  aria-label="Anchorage view mode"
                >
                  <button
                    type="button"
                    aria-pressed={mediaView === 'photo'}
                    onClick={() => setMediaView('photo')}
                    className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4] ${
                      mediaView === 'photo'
                        ? 'bg-[#E5CC8F] text-[#09384E] shadow-sm'
                        : 'text-[#FAFBF4]/90 hover:text-[#FAFBF4]'
                    }`}
                  >
                    <Camera className="h-3 w-3" aria-hidden="true" />
                    <span>Photo</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={mediaView === 'satellite3d'}
                    onClick={() => setMediaView('satellite3d')}
                    className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4] ${
                      mediaView === 'satellite3d'
                        ? 'bg-[#E5CC8F] text-[#09384E] shadow-sm'
                        : 'text-[#FAFBF4]/90 hover:text-[#FAFBF4]'
                    }`}
                  >
                    <Globe className="h-3 w-3" aria-hidden="true" />
                    <span>3D Satellite</span>
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                {/* GPS Coordinate Strip with 3D Cove & Hero Globe Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#09384E] bg-[#FAFBF4] rounded-xl px-3.5 py-2.5 border border-[#D4D7C5]">
                  <div className="flex items-center gap-2 truncate">
                    <MapPin className="w-4 h-4 text-[#D84F29] shrink-0" />
                    <span className="font-bold">{activeStop.formattedCoords}</span>
                    <span className="text-[#53717F] hidden sm:inline">
                      &bull; {activeStop.country}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setMediaView((v) => (v === 'satellite3d' ? 'photo' : 'satellite3d'))
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8C6B2C] hover:text-[#D84F29] transition-colors"
                      title={
                        mediaView === 'satellite3d'
                          ? 'Switch back to verified anchorage photograph'
                          : `Inspect ${activeStop.shortName} in 3D satellite terrain`
                      }
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>{mediaView === 'satellite3d' ? 'Photo' : '3D Cove'}</span>
                    </button>
                    {onFlyHeroGlobeToStop && (
                      <button
                        type="button"
                        onClick={handleFlyHeroGlobe}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1B576E] hover:text-[#D84F29] transition-colors"
                        title={`Fly the main 3D Earth globe directly into ${activeStop.shortName}`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Fly Globe</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCopyCoords}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1B576E] hover:text-[#D84F29]"
                    >
                      {copiedCoords ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#1B7A5E]" />
                          <span className="text-[#1B7A5E]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy GPS</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* 4-Cell Hydrographic Telemetry */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                    <div className="flex items-center gap-1 text-[#53717F] mb-1">
                      <Anchor className="w-3.5 h-3.5 text-[#8C6B2C]" />
                      <span className="font-mono text-[10px] uppercase">Depth</span>
                    </div>
                    <span className="font-mono font-bold text-[#09384E] text-sm tabular-nums block">
                      {activeStop.depthFt} ft
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                    <div className="flex items-center gap-1 text-[#53717F] mb-1">
                      <Radio className="w-3.5 h-3.5 text-[#1B576E]" />
                      <span className="font-mono text-[10px] uppercase">VHF</span>
                    </div>
                    <span className="font-mono font-bold text-[#09384E] text-sm truncate block">
                      {activeStop.vhfChannel}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                    <div className="flex items-center gap-1 text-[#53717F] mb-1">
                      <Calendar className="w-3.5 h-3.5 text-[#1B7A5E]" />
                      <span className="font-mono text-[10px] uppercase">Stay</span>
                    </div>
                    <span className="font-bold text-[#09384E] text-xs truncate block">
                      {activeStop.recommendedStay}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                    <div className="flex items-center gap-1 text-[#53717F] mb-1">
                      <Wind className="w-3.5 h-3.5 text-[#1B576E]" />
                      <span className="font-mono text-[10px] uppercase">Zone</span>
                    </div>
                    <span className="font-bold text-[#09384E] text-xs truncate block">
                      {activeStop.zoneLabel}
                    </span>
                  </div>
                </div>

                {/* Holding, Shelter & Dinghy */}
                <div className="space-y-2.5 text-xs text-[#2D4E5E]">
                  <div className="flex items-start gap-2.5 rounded-xl bg-[#E3F0F0]/80 border border-[#CBE3E6] p-3">
                    <ShieldCheck className="w-4 h-4 text-[#1B576E] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[#09384E]">Shelter &amp; Holding: </span>
                      <span>
                        {activeStop.shelterQuality}. {activeStop.holding}.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] p-3">
                    <Ship className="w-4 h-4 text-[#8C6B2C] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[#09384E]">Dinghy &amp; Ashore Access: </span>
                      <span>{activeStop.dinghyAndLanding}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Actual Cruising Experience & Things To Do */}
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div>
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#1B576E]">
                  {activeStop.country} &bull; {activeStop.milepostLabel}
                </div>
                <h3 className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-[0.02em] text-[#09384E] leading-none mt-1">
                  {activeStop.name}
                </h3>
                <p className="text-sm font-semibold text-[#53717F] mt-1.5">
                  {activeStop.subtitle}
                </p>
              </div>

              {/* Actual Experience Narrative */}
              <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-4 sm:p-5 space-y-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C6B2C] block">
                  What It Actually Feels Like
                </span>
                <p className="text-sm text-[#09384E] leading-relaxed">
                  {activeStop.experienceStory}
                </p>
              </div>

              {/* Things To Do Along The Way */}
              <div className="space-y-3">
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#09384E] flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#D84F29]" />
                  <span>Things To Do Along the Way &amp; Ashore</span>
                </h4>
                <ol className="space-y-2.5">
                  {activeStop.thingsToDo.map((activity, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-sm text-[#2D4E5E] leading-snug"
                    >
                      <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#E3F0F0] border border-[#A5CED4] font-mono text-[10px] font-bold text-[#09384E] shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{activity}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Eat/Drink + Skipper Approach Tip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#FFF7ED] border border-[#E6C9A2] p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                    <Utensils className="w-3.5 h-3.5 text-[#D84F29]" />
                    <span>Eat &amp; Drink Ashore</span>
                  </div>
                  <p className="text-xs font-medium text-[#09384E] leading-relaxed">
                    {activeStop.localFoodDrink}
                  </p>
                </div>

                <div className="rounded-xl bg-[#E3F0F0]/70 border border-[#CBE3E6] p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                    <Navigation className="w-3.5 h-3.5 text-[#1B576E]" />
                    <span>Skipper Approach Note</span>
                  </div>
                  <p className="text-xs text-[#2D4E5E] leading-relaxed">
                    {activeStop.skipperTip}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-[#E5E7D8] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/join?port=${activeStop.portSlug || activeLeg.defaultJoinPort}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-[#FAFBF4] text-xs font-bold transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{activeLeg.ctaLabel}</span>
                </Link>
                {activeStop.portSlug && (
                  <Link
                    href={`/ports/${activeStop.portSlug}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F2F4E7] hover:bg-[#E3F0F0] border border-[#C9CDBB] text-[#09384E] text-xs font-bold transition-colors"
                  >
                    <span>Milestone Dossier</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleStep(1)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B576E] hover:text-[#D84F29] transition-colors"
              >
                <span>Next Anchorage</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* All Active Leg Anchorages Visual Photo Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl sm:text-3xl tracking-[0.03em] text-[#09384E]">
            ALL LEG {activeLeg.legNumber} ANCHORAGES AT A GLANCE
          </h3>
          <span className="font-mono text-xs text-[#53717F]">
            Click any cove to open full experience &amp; ashore notes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {visibleStops.map((stop) => {
            const isSelected = stop.id === activeStop.id;
            return (
              <button
                key={stop.id}
                type="button"
                onClick={() => handleSelectStop(stop.id, true)}
                className={`group text-left rounded-2xl overflow-hidden border transition-colors flex flex-col bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  isSelected
                    ? 'border-[#D84F29] ring-2 ring-[#D84F29]/25 shadow-md'
                    : 'border-[#D4D7C5] hover:border-[#8C6B2C] shadow-sm'
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E3F0F0]">
                  <img
                    src={stop.imageUrl}
                    alt={stop.imageAlt}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2 left-2 rounded-md bg-[#09384E]/90 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FAFBF4] tabular-nums">
                    {stop.order} &bull; {stop.isBonusSideTrip ? 'Bonus' : `${stop.milepostNM} NM`}
                  </span>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <h4 className="font-display text-xl tracking-[0.02em] text-[#09384E] leading-tight group-hover:text-[#D84F29] transition-colors">
                      {stop.shortName}
                    </h4>
                    <p className="text-[11px] text-[#53717F] line-clamp-2 mt-1 leading-snug">
                      {stop.subtitle}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#E5E7D8] flex items-center justify-between font-mono text-[10px] text-[#1B576E]">
                    <span className="truncate">{stop.vibeBadge}</span>
                    <span className="font-bold text-[#8C6B2C] shrink-0">
                      {stop.depthFt} ft
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
