'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  Compass,
  LayoutGrid,
  Plane,
  ShieldCheck,
  Sparkles,
  Table2,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';
import { EXPEDITION_CALENDAR_MONTHS } from '@/data/expedition-calendar';
import { filterExpeditionMonths } from '@/lib/logbook-schema';
import {
  ExpeditionMonthWindow,
  GuestSweetSpotFilter,
  OceanBasinFilter,
} from '@/types/logbook';

const BASIN_FILTERS: { id: OceanBasinFilter; label: string }[] = [
  { id: 'all', label: 'All 4 Ocean Basins' },
  { id: 'pacific', label: 'Pacific Coast' },
  { id: 'caribbean', label: 'Caribbean & Bahamas' },
  { id: 'atlantic', label: 'Atlantic Crossing' },
  { id: 'mediterranean', label: 'Mediterranean' },
];

const SWEET_SPOT_FILTERS: { id: GuestSweetSpotFilter; label: string }[] = [
  { id: 'all', label: 'All 11 Months' },
  { id: 'family-prime', label: 'Prime Fly-In Months' },
  { id: 'zero-hurricane', label: '0% Hurricane Risk' },
  { id: 'bluewater-passage', label: 'Bluewater Passages' },
];

function getTierBadgeClasses(tier: ExpeditionMonthWindow['guestFitTier']): string {
  switch (tier) {
    case 'Prime Fly-In':
      return 'bg-[#1B7A5E]/15 text-[#145C46] border-[#1B7A5E]/35';
    case 'Peak Summer Finale':
      return 'bg-[#D84F29]/15 text-[#A53719] border-[#D84F29]/35';
    case 'Bluewater Passage':
      return 'bg-[#09384E]/15 text-[#09384E] border-[#09384E]/35';
    default:
      return 'bg-[#B08B4B]/20 text-[#6F521F] border-[#B08B4B]/45';
  }
}

export default function ExpeditionCalendarMatrix() {
  const [basin, setBasin] = useState<OceanBasinFilter>('all');
  const [sweetSpot, setSweetSpot] = useState<GuestSweetSpotFilter>('all');
  const [selectedMonthId, setSelectedMonthId] = useState<string>('2027-10');
  const [viewMode, setViewMode] = useState<'briefing' | 'matrix'>('briefing');

  const filteredMonths = useMemo(
    () => filterExpeditionMonths(EXPEDITION_CALENDAR_MONTHS, basin, sweetSpot),
    [basin, sweetSpot]
  );

  const selectedMonth = useMemo(() => {
    const match = filteredMonths.find((m) => m.id === selectedMonthId);
    return match ?? filteredMonths[0] ?? EXPEDITION_CALENDAR_MONTHS[0];
  }, [filteredMonths, selectedMonthId]);

  const handleSelectMonth = (monthId: string) => {
    setSelectedMonthId(monthId);
    if (viewMode === 'matrix') {
      setViewMode('briefing');
    }
  };

  return (
    <section
      id="calendar"
      className="border-b-2 border-[#D4D7C5] bg-[#F2F4E7] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        {/* Section Heading + View Switcher */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#8C6B2C]">
              <Calendar className="h-4 w-4" />
              <span>EXPEDITION CALENDAR &amp; WEATHER WINDOW MATRIX</span>
            </div>
            <h2 className="font-display text-3xl sm:text-5xl tracking-[0.04em] text-[#09384E] leading-none">
              WHERE IS SUR LA MER EVERY MONTH?
            </h2>
            <p className="text-sm sm:text-base text-[#365666] leading-relaxed">
              Match your vacation calendar against water temperatures, prevailing winds, zero-hurricane weather windows, festivals, and nonstop airport hubs from October 2027 through August 2028.
            </p>
          </div>

          <div className="inline-flex self-start rounded-xl border border-[#C8CCBA] bg-[#FAFBF4] p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setViewMode('briefing')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                viewMode === 'briefing'
                  ? 'bg-[#09384E] text-[#FAFBF4]'
                  : 'text-[#2D4E5E] hover:bg-[#E8EBD8]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Interactive Month Dossier</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                viewMode === 'matrix'
                  ? 'bg-[#09384E] text-[#FAFBF4]'
                  : 'text-[#2D4E5E] hover:bg-[#E8EBD8]'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Full 11-Month Admiralty Matrix</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-7 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mr-1">
                BASIN:
              </span>
              {BASIN_FILTERS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBasin(opt.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    basin === opt.id
                      ? 'bg-[#09384E] text-[#FAFBF4]'
                      : 'border border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:border-[#09384E]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="font-mono text-xs text-[#53717F] tabular-nums">
              Showing <strong className="text-[#09384E]">{filteredMonths.length}</strong> of 11 voyage months
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#E6E9D8] pt-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mr-1">
              CREW WINDOW:
            </span>
            {SWEET_SPOT_FILTERS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSweetSpot(opt.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  sweetSpot === opt.id
                    ? 'bg-[#8C6B2C] text-[#FAFBF4]'
                    : 'border border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:border-[#8C6B2C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filteredMonths.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-10 text-center space-y-3">
            <p className="font-display text-2xl tracking-[0.04em] text-[#09384E]">
              NO MONTHS MATCH THAT EXACT COMBINATION
            </p>
            <p className="text-sm text-[#4A6877]">
              Reset the basin or crew window filter to inspect all 11 expedition months.
            </p>
            <button
              type="button"
              onClick={() => {
                setBasin('all');
                setSweetSpot('all');
              }}
              className="rounded-full bg-[#09384E] px-5 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#1B576E]"
            >
              Show All 11 Months
            </button>
          </div>
        ) : (
          <>
            {/* Interactive 11-Month Timeline Selector Strip */}
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-11">
              {filteredMonths.map((month) => {
                const isSelected = selectedMonth.id === month.id && viewMode === 'briefing';
                return (
                  <button
                    key={month.id}
                    type="button"
                    onClick={() => handleSelectMonth(month.id)}
                    aria-pressed={isSelected}
                    className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-[#D84F29] bg-[#09384E] text-[#FAFBF4] shadow-md -translate-y-0.5'
                        : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:border-[#8C6B2C] hover:bg-[#FDFDF9]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-display text-lg tracking-[0.05em] leading-none ${
                            isSelected ? 'text-[#FAFBF4]' : 'text-[#09384E]'
                          }`}
                        >
                          {month.monthShort}
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            month.hurricaneRiskPct === 0
                              ? 'bg-[#1B7A5E]'
                              : 'bg-[#C39F58]'
                          }`}
                          title={`${month.hurricaneRiskPct}% historical hurricane risk`}
                        />
                      </div>
                      <p
                        className={`mt-1.5 text-[11px] font-semibold leading-snug line-clamp-2 ${
                          isSelected ? 'text-[#CBE3E6]' : 'text-[#365666]'
                        }`}
                      >
                        {month.headlineLocation.split('→')[0].trim()}
                      </p>
                    </div>

                    <div
                      className={`mt-3 flex items-center justify-between border-t pt-2 font-mono text-[10px] tabular-nums ${
                        isSelected
                          ? 'border-[#1B576E] text-[#C39F58]'
                          : 'border-[#E6E9D8] text-[#53717F]'
                      }`}
                    >
                      <span>{month.waterTempF}&deg;F H2O</span>
                      <span>{month.plannedNM} NM</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {viewMode === 'briefing' ? (
              /* Selected Month Dossier Card */
              <div className="mt-6 overflow-hidden rounded-3xl border-2 border-[#C8CCBA] bg-[#FAFBF4] shadow-xl">
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Left: Verified Cove Photography + Telemetry Strip */}
                  <div className="relative lg:col-span-5 min-h-[290px] sm:min-h-[360px] bg-[#09384E]">
                    <Image
                      src={selectedMonth.imageUrl}
                      alt={selectedMonth.imageAlt}
                      fill
                      sizes="(max-width: 1024px) 100vw, 42vw"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#09384E]/95 via-[#09384E]/35 to-transparent" />

                    <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[#09384E]/90 border border-[#C39F58]/60 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FAFBF4] backdrop-blur-sm">
                        MONTH {selectedMonth.monthIndex} OF 11 &bull;{' '}
                        {selectedMonth.basinLabel}
                      </span>
                      <span
                        className={`rounded-full border px-3 py-1 text-[11px] font-bold backdrop-blur-sm bg-[#FAFBF4]/95 ${getTierBadgeClasses(
                          selectedMonth.guestFitTier
                        )}`}
                      >
                        {selectedMonth.guestFitTier}
                      </span>
                    </div>

                    <div className="absolute bottom-5 left-5 right-5 text-[#FAFBF4] space-y-2">
                      <div className="font-mono text-xs uppercase tracking-[0.16em] text-[#C39F58]">
                        {selectedMonth.monthFull} &bull; LEG
                        {selectedMonth.legNumbers.length > 1 ? 'S' : ''}{' '}
                        {selectedMonth.legNumbers.join(', ')}
                      </div>
                      <h3 className="font-display text-3xl sm:text-4xl tracking-[0.03em] leading-tight">
                        {selectedMonth.headlineLocation}
                      </h3>
                      <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-xs text-[#CBE3E6] tabular-nums">
                        <span>+{selectedMonth.plannedNM.toLocaleString()} NM this month</span>
                        <span>&bull;</span>
                        <span>
                          {selectedMonth.cumulativeNM.toLocaleString()} / 9,350 NM cumulative
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Weather Telemetry, Weekly Track, Festival & Fly-In */}
                  <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
                    {/* 4-Tile Weather & Sea Telemetry Bar */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-xl border border-[#DCE0CE] bg-[#F2F4E7] p-3">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#53717F]">
                          <Thermometer className="h-3.5 w-3.5 text-[#D84F29]" />
                          <span>Air / Water</span>
                        </div>
                        <div className="mt-1 font-display text-2xl text-[#09384E] tabular-nums">
                          {selectedMonth.airTempF}&deg; / {selectedMonth.waterTempF}&deg;F
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#DCE0CE] bg-[#F2F4E7] p-3">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#53717F]">
                          <Wind className="h-3.5 w-3.5 text-[#1B576E]" />
                          <span>Prevailing Wind</span>
                        </div>
                        <div className="mt-1 text-xs font-bold text-[#09384E] leading-snug">
                          {selectedMonth.prevailingWind}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#DCE0CE] bg-[#F2F4E7] p-3">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#53717F]">
                          <Waves className="h-3.5 w-3.5 text-[#1B576E]" />
                          <span>Sea State</span>
                        </div>
                        <div className="mt-1 text-xs font-bold text-[#09384E] leading-snug">
                          {selectedMonth.seaState}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#DCE0CE] bg-[#F2F4E7] p-3">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#53717F]">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#1B7A5E]" />
                          <span>Hurricane Risk</span>
                        </div>
                        <div
                          className={`mt-1 font-display text-2xl tabular-nums ${
                            selectedMonth.hurricaneRiskPct === 0
                              ? 'text-[#1B7A5E]'
                              : 'text-[#8C6B2C]'
                          }`}
                        >
                          {selectedMonth.hurricaneRiskPct}%
                        </div>
                      </div>
                    </div>

                    {/* Weather Summary */}
                    <p className="text-sm text-[#2D4E5E] leading-relaxed">
                      {selectedMonth.weatherSummary}
                    </p>

                    {/* Week-by-Week Track */}
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                        <Compass className="h-3.5 w-3.5" />
                        <span>WEEK-BY-WEEK POSITIONING</span>
                      </div>
                      <div className="divide-y divide-[#E4E7D7] rounded-xl border border-[#DCE0CE] bg-[#FDFDF9]">
                        {selectedMonth.weeklyTrack.map((week) => (
                          <div
                            key={`${selectedMonth.id}-${week.weekLabel}`}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 px-4 py-3 text-xs"
                          >
                            <div className="sm:col-span-2 font-mono font-bold uppercase text-[#8C6B2C]">
                              {week.weekLabel}
                            </div>
                            <div className="sm:col-span-4 font-bold text-[#09384E]">
                              {week.location}
                            </div>
                            <div className="sm:col-span-6 text-[#365666]">
                              {week.activity}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Festival Spotlight + Fly-In Airport Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[#C39F58]/50 bg-[#F9F4E3] p-4 space-y-1.5">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>SIGNATURE FESTIVAL &bull; {selectedMonth.festivalHighlight.dates}</span>
                        </div>
                        <div className="text-sm font-bold text-[#09384E]">
                          {selectedMonth.festivalHighlight.name}
                        </div>
                        <p className="text-xs text-[#3D5561] leading-relaxed">
                          {selectedMonth.festivalHighlight.summary}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#BFD7DA] bg-[#E3F0F0] p-4 space-y-1.5">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E]">
                          <Plane className="h-3.5 w-3.5" />
                          <span>FLY-IN LOGISTICS FOR FRIENDS &amp; FAMILY</span>
                        </div>
                        <div className="text-sm font-bold text-[#09384E]">
                          {selectedMonth.nearestAirport}
                        </div>
                        <p className="text-xs text-[#2D4E5E] leading-relaxed">
                          {selectedMonth.flightFromCa}
                        </p>
                      </div>
                    </div>

                    {/* Direct Action Links */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Link
                        href={`/join?port=${selectedMonth.primaryPortSlug}`}
                        className="inline-flex items-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 text-xs font-bold text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] transition-colors"
                      >
                        <span>Claim a Berth in {selectedMonth.monthFull}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/ports/${selectedMonth.primaryPortSlug}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[#09384E] bg-[#FAFBF4] px-5 py-2.5 text-xs font-bold text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] transition-colors"
                      >
                        <span>Open Milestone Dossier &amp; Anchorages</span>
                      </Link>
                      {selectedMonth.secondaryPortSlug && (
                        <Link
                          href={`/ports/${selectedMonth.secondaryPortSlug}`}
                          className="font-mono text-xs font-semibold text-[#1B576E] underline hover:text-[#09384E]"
                        >
                          Also visits {selectedMonth.secondaryPortSlug.replace('-', ' ')} &rarr;
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Full 11-Month Admiralty Matrix Ledger */
              <div className="mt-6 overflow-hidden rounded-2xl border-2 border-[#C8CCBA] bg-[#FAFBF4] shadow-lg">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[920px]">
                    <thead>
                      <tr className="bg-[#09384E] text-[#FAFBF4] font-mono text-[11px] uppercase tracking-[0.12em]">
                        <th className="px-4 py-3.5">Month</th>
                        <th className="px-4 py-3.5">Route &amp; Position</th>
                        <th className="px-4 py-3.5">Air / H2O</th>
                        <th className="px-4 py-3.5">Wind</th>
                        <th className="px-4 py-3.5">Hurricane</th>
                        <th className="px-4 py-3.5">Mileage</th>
                        <th className="px-4 py-3.5">Fly-In Airport</th>
                        <th className="px-4 py-3.5">Crew Fit</th>
                        <th className="px-4 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E7D7] text-xs">
                      {filteredMonths.map((month) => (
                        <tr
                          key={month.id}
                          onClick={() => handleSelectMonth(month.id)}
                          className="cursor-pointer transition-colors hover:bg-[#E3F0F0]/60"
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="font-display text-lg tracking-[0.04em] text-[#09384E]">
                              {month.monthShort}
                            </div>
                            <div className="font-mono text-[10px] text-[#53717F]">
                              Leg {month.legNumbers.join(', ')}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 max-w-[260px]">
                            <div className="font-bold text-[#09384E]">
                              {month.headlineLocation}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#8C6B2C] truncate">
                              {month.festivalHighlight.name}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-mono font-semibold text-[#09384E] whitespace-nowrap tabular-nums">
                            {month.airTempF}&deg; / {month.waterTempF}&deg;F
                          </td>
                          <td className="px-4 py-3.5 text-[#2D4E5E] whitespace-nowrap">
                            {month.prevailingWind}
                          </td>
                          <td className="px-4 py-3.5 font-mono font-bold tabular-nums whitespace-nowrap">
                            <span
                              className={
                                month.hurricaneRiskPct === 0
                                  ? 'text-[#1B7A5E]'
                                  : 'text-[#8C6B2C]'
                              }
                            >
                              {month.hurricaneRiskPct}%
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-mono whitespace-nowrap tabular-nums">
                            <div className="font-bold text-[#09384E]">
                              +{month.plannedNM} NM
                            </div>
                            <div className="text-[10px] text-[#53717F]">
                              {month.cumulativeNM.toLocaleString()} total
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-[#2D4E5E] max-w-[160px]">
                            <div className="font-semibold text-[#09384E] truncate">
                              {month.nearestAirport}
                            </div>
                            <div className="text-[10px] text-[#53717F] truncate">
                              {month.flightFromCa}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getTierBadgeClasses(
                                month.guestFitTier
                              )}`}
                            >
                              {month.guestFitTier}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <Link
                              href={`/join?port=${month.primaryPortSlug}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 rounded-full bg-[#D84F29] px-3 py-1.5 text-[11px] font-bold text-[#FAFBF4] hover:bg-[#BD3F1D]"
                            >
                              <span>Join</span>
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-[#D4D7C5] bg-[#F2F4E7] px-4 py-2.5 font-mono text-[11px] text-[#53717F]">
                  Click any month row to open its full week-by-week dossier, cove photo, and festival briefing.
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
