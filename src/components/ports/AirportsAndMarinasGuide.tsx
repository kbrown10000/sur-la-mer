'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  MILESTONE_TRAVEL_HUBS,
  SECURE_MARINA_HUBS,
  getBonusLegMarinas,
  getMarinasForMilestone,
} from '@/data/airports-and-marinas';
import { OceanBasin, SecureMarinaHub, TransferMode, hasOnSiteStay } from '@/types/hubs';
import PassportStampSVG from './PassportStampSVG';
import {
  Anchor,
  ArrowRight,
  Car,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Hotel,
  MapPin,
  Navigation,
  Plane,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Wrench,
} from 'lucide-react';

interface AirportsAndMarinasGuideProps {
  selectedBasin: 'all' | OceanBasin;
  searchQuery: string;
  onClearFilters?: () => void;
}

export interface HubFilterOptions {
  selectedBasin: 'all' | OceanBasin;
  searchQuery?: string;
  onlyAttachedStay?: boolean;
  onlyNonstopCa?: boolean;
  onlyOnRoute?: boolean;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u201B\u02BC\u2032]/g, "'")
    .replace(/\./g, '')
    .replace(/[-\u2013\u2014]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function marinaCoreMatchesQuery(marina: SecureMarinaHub, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const coreHaystack = normalizeText(
    [
      marina.name,
      marina.location,
      marina.country,
      marina.nearestAirportCode,
      marina.attachedStay.label,
      marina.attachedStay.propertyName,
    ].join(' ')
  );
  return coreHaystack.includes(normalizedQuery);
}

function marinaMatchesQuery(marina: SecureMarinaHub, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const haystack = normalizeText(
    [
      marina.name,
      marina.location,
      marina.country,
      marina.detourLabel,
      marina.nearestAirportCode,
      marina.airportTransfer,
      marina.attachedStay.label,
      marina.attachedStay.propertyName,
      marina.attachedStay.detail,
      marina.skipperNote,
      ...marina.securityHighlights,
    ].join(' ')
  );
  return haystack.includes(normalizedQuery);
}

export function marinaMatchesToggles(
  marina: SecureMarinaHub,
  options: Pick<HubFilterOptions, 'onlyAttachedStay' | 'onlyOnRoute'>
): boolean {
  if (options.onlyAttachedStay && !hasOnSiteStay(marina.attachedStay.kind)) {
    return false;
  }
  if (options.onlyOnRoute && marina.detourType !== 'on-route') {
    return false;
  }
  return true;
}

export function filterMilestoneHubs({
  selectedBasin,
  searchQuery = '',
  onlyAttachedStay = false,
  onlyNonstopCa = false,
  onlyOnRoute = false,
}: HubFilterOptions) {
  const normalizedQuery = normalizeText(searchQuery);

  return CANONICAL_PORTS.map((port) => {
    const hub = MILESTONE_TRAVEL_HUBS[port.slug];
    const { primary, alternates } = getMarinasForMilestone(port.slug);
    // Direct alternates render inline/expandable on milestone cards;
    // bonus en-route leg hubs render in the dedicated staging strip below to avoid duplication.
    const directAlternates = alternates.filter((m) => !m.isBonusLegHub);
    const candidateMarinas = [primary, ...directAlternates];
    const matchingMarinas = candidateMarinas.filter((m) =>
      marinaMatchesToggles(m, { onlyAttachedStay, onlyOnRoute })
    );
    const matchingDirectAlternates = directAlternates.filter((alt) =>
      matchingMarinas.some((m) => m.id === alt.id)
    );
    const primaryMatchesToggles = matchingMarinas.some((m) => m.id === primary.id);

    const alternateMatchesSearchOrToggle =
      matchingDirectAlternates.length > 0 &&
      (!primaryMatchesToggles ||
        (Boolean(normalizedQuery) &&
          !marinaCoreMatchesQuery(primary, normalizedQuery) &&
          matchingDirectAlternates.some((alt) => marinaMatchesQuery(alt, normalizedQuery))));

    return {
      port,
      hub,
      primary,
      directAlternates,
      matchingMarinas,
      alternateMatchesSearchOrToggle,
    };
  }).filter(({ port, hub, primary, directAlternates, matchingMarinas }) => {
    if (selectedBasin !== 'all' && hub.basin !== selectedBasin) {
      return false;
    }

    if (matchingMarinas.length === 0) {
      return false;
    }

    if (
      onlyNonstopCa &&
      !(
        hub.primaryAirport.nonstopFromCa ||
        Boolean(hub.backupAirport?.nonstopFromCa) ||
        matchingMarinas.some((m) => m.nonstopFromCa)
      )
    ) {
      return false;
    }

    if (normalizedQuery) {
      const candidateMarinas = [primary, ...directAlternates];
      const excludedMarinas = candidateMarinas.filter(
        (m) => !matchingMarinas.some((matched) => matched.id === m.id)
      );
      const matchesExcludedMarina = excludedMarinas.some((m) =>
        marinaCoreMatchesQuery(m, normalizedQuery)
      );

      const milestoneIdentityHaystack = normalizeText(
        [
          port.shortName,
          port.region,
          port.arrivalWindow,
          hub.primaryAirport.code,
          hub.primaryAirport.name,
          hub.backupAirport?.code ?? '',
          hub.backupAirport?.name ?? '',
          hub.flightFromCa,
          hub.flightFromUsEast,
        ].join(' ')
      );

      const milestoneNotesHaystack = normalizeText(
        [
          port.name,
          hub.primaryAirport.transferDuration,
          hub.primaryAirport.transferNote,
          hub.backupAirport?.transferNote ?? '',
          hub.leaveBoatVerdict,
        ].join(' ')
      );

      const matchesIdentity = milestoneIdentityHaystack.includes(normalizedQuery);
      const matchesMatchingCore = matchingMarinas.some((m) =>
        marinaCoreMatchesQuery(m, normalizedQuery)
      );
      const matchesMatchingFull =
        !matchesExcludedMarina &&
        matchingMarinas.some((m) => marinaMatchesQuery(m, normalizedQuery));
      const matchesNotes =
        !matchesExcludedMarina && milestoneNotesHaystack.includes(normalizedQuery);

      if (!matchesIdentity && !matchesMatchingCore && !matchesMatchingFull && !matchesNotes) {
        return false;
      }
    }

    return true;
  });
}

export function filterBonusMarinas({
  selectedBasin,
  searchQuery = '',
  onlyAttachedStay = false,
  onlyNonstopCa = false,
  onlyOnRoute = false,
}: HubFilterOptions): SecureMarinaHub[] {
  const normalizedQuery = normalizeText(searchQuery);

  return getBonusLegMarinas(selectedBasin).filter((marina) => {
    if (!marinaMatchesToggles(marina, { onlyAttachedStay, onlyOnRoute })) {
      return false;
    }
    if (onlyNonstopCa && !marina.nonstopFromCa) {
      return false;
    }
    if (normalizedQuery && !marinaMatchesQuery(marina, normalizedQuery)) {
      return false;
    }
    return true;
  });
}

function renderTransferIcon(mode: TransferMode) {
  switch (mode) {
    case 'walk':
      return <Navigation className="w-3.5 h-3.5 text-[#1B7A5E] shrink-0" />;
    case 'hopper-or-ferry':
      return <Ship className="w-3.5 h-3.5 text-[#1B576E] shrink-0" />;
    case 'taxi':
    case 'shuttle':
    default:
      return <Car className="w-3.5 h-3.5 text-[#1B7A5E] shrink-0" />;
  }
}

export default function AirportsAndMarinasGuide({
  selectedBasin,
  searchQuery,
  onClearFilters,
}: AirportsAndMarinasGuideProps) {
  const [onlyAttachedStay, setOnlyAttachedStay] = useState(false);
  const [onlyNonstopCa, setOnlyNonstopCa] = useState(false);
  const [onlyOnRoute, setOnlyOnRoute] = useState(false);
  const [expandedAlternates, setExpandedAlternates] = useState<Record<string, boolean>>({});

  const normalizedQuery = normalizeText(searchQuery);

  useEffect(() => {
    setExpandedAlternates({});
  }, [selectedBasin, normalizedQuery, onlyAttachedStay, onlyNonstopCa, onlyOnRoute]);

  const totalOnSiteStayCount = useMemo(
    () => SECURE_MARINA_HUBS.filter((m) => hasOnSiteStay(m.attachedStay.kind)).length,
    []
  );

  const milestoneRows = useMemo(
    () =>
      filterMilestoneHubs({
        selectedBasin,
        searchQuery: normalizedQuery,
        onlyAttachedStay,
        onlyNonstopCa,
        onlyOnRoute,
      }),
    [selectedBasin, onlyAttachedStay, onlyNonstopCa, onlyOnRoute, normalizedQuery]
  );

  const filteredBonusMarinas = useMemo(
    () =>
      filterBonusMarinas({
        selectedBasin,
        searchQuery: normalizedQuery,
        onlyAttachedStay,
        onlyNonstopCa,
        onlyOnRoute,
      }),
    [selectedBasin, onlyAttachedStay, onlyNonstopCa, onlyOnRoute, normalizedQuery]
  );

  const hasAnyActiveFilter =
    selectedBasin !== 'all' ||
    Boolean(normalizedQuery) ||
    onlyAttachedStay ||
    onlyNonstopCa ||
    onlyOnRoute;

  const handleResetAll = () => {
    setOnlyAttachedStay(false);
    setOnlyNonstopCa(false);
    setOnlyOnRoute(false);
    setExpandedAlternates({});
    onClearFilters?.();
  };

  const toggleAlternates = (slug: string, currentlyOpen: boolean) => {
    setExpandedAlternates((prev) => ({ ...prev, [slug]: !currentlyOpen }));
  };

  return (
    <div className="space-y-6" data-testid="airports-and-marinas-guide">
      {/* Compact 4-Metric Ribbon + Quick Filter Bar */}
      <section className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              AIRPORTS &amp; SECURE LEAVE-THE-BOAT MARINAS &bull; S/V SUR LA MER (49.1 FT LOA &middot; 7.0 FT DRAFT)
            </p>
            <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">
              Every milestone pairs direct fly-in airport logistics (taxi, shuttle, or hopper) with an honest berth verdict and vetted gated marinas—including attached resort hotels and condos.
            </p>
          </div>
        </div>

        {/* 4-Metric Telemetry Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5">
            <span className="font-display text-2xl sm:text-3xl text-[#09384E] tabular-nums block leading-none">
              {CANONICAL_PORTS.length}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#53717F] mt-1 block">
              Milestone Airports
            </span>
          </div>
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5">
            <span className="font-display text-2xl sm:text-3xl text-[#1B576E] tabular-nums block leading-none">
              {SECURE_MARINA_HUBS.length}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#53717F] mt-1 block">
              Vetted Safe Marinas
            </span>
          </div>
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5">
            <span className="font-display text-2xl sm:text-3xl text-[#8C6B2C] tabular-nums block leading-none">
              {totalOnSiteStayCount}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#53717F] mt-1 block">
              Attached Hotel / Condo
            </span>
          </div>
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5">
            <span className="font-display text-2xl sm:text-3xl text-[#1B7A5E] tabular-nums block leading-none">
              7.0&apos; / 49&apos;
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#53717F] mt-1 block">
              Draft &amp; LOA Cleared
            </span>
          </div>
        </div>

        {/* 3 Focused Quick Toggles + Live Count */}
        <div className="pt-3 border-t border-[#E5E7D8] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyAttachedStay((prev) => !prev)}
              aria-pressed={onlyAttachedStay}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 min-h-[36px] text-xs font-bold border transition-colors ${
                onlyAttachedStay
                  ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                  : 'bg-[#F2F4E7] text-[#2D4E5E] border-[#D4D7C5] hover:border-[#09384E] hover:text-[#09384E]'
              }`}
            >
              <Hotel className="w-3.5 h-3.5" />
              <span>Attached Hotel / Condo</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyNonstopCa((prev) => !prev)}
              aria-pressed={onlyNonstopCa}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 min-h-[36px] text-xs font-bold border transition-colors ${
                onlyNonstopCa
                  ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                  : 'bg-[#F2F4E7] text-[#2D4E5E] border-[#D4D7C5] hover:border-[#09384E] hover:text-[#09384E]'
              }`}
            >
              <Plane className="w-3.5 h-3.5" />
              <span>Nonstop from CA</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyOnRoute((prev) => !prev)}
              aria-pressed={onlyOnRoute}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 min-h-[36px] text-xs font-bold border transition-colors ${
                onlyOnRoute
                  ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                  : 'bg-[#F2F4E7] text-[#2D4E5E] border-[#D4D7C5] hover:border-[#09384E] hover:text-[#09384E]'
              }`}
            >
              <Anchor className="w-3.5 h-3.5" />
              <span>0 NM On-Route Only</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-[#53717F] tabular-nums">
              Showing {milestoneRows.length} milestone{milestoneRows.length === 1 ? '' : 's'} &middot;{' '}
              {filteredBonusMarinas.length} en-route hub{filteredBonusMarinas.length === 1 ? '' : 's'}
            </span>
            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#1B576E] hover:text-[#09384E] underline decoration-[#C39F58] underline-offset-4 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 12 Milestone Paired Airport + Leave-the-Boat Marina Cards */}
      {milestoneRows.length > 0 && (
        <div className="space-y-4">
          {milestoneRows.map(({ port, hub, primary, directAlternates, alternateMatchesSearchOrToggle }) => {
            const isAlternatesOpen =
              expandedAlternates[port.slug] ?? alternateMatchesSearchOrToggle;

            return (
              <article
                key={port.slug}
                data-testid={`milestone-hub-card-${port.slug}`}
                className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden shadow-sm hover:border-[#987B48] transition-colors"
              >
                {/* Thin Palette Accent Strip */}
                <div
                  className="h-1.5 w-full"
                  style={{
                    backgroundImage: `linear-gradient(to right, ${port.palette.primary}, ${port.palette.secondary}, ${port.palette.accent})`,
                  }}
                />

                {/* Milestone Card Header */}
                <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7D8] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="rounded-md bg-[#09384E] px-2 py-0.5 font-mono text-[11px] font-bold text-[#FAFBF4] tabular-nums shrink-0">
                      #{port.orderNumber}
                    </span>
                    <div className="hidden sm:block shrink-0">
                      <PassportStampSVG slug={port.slug} size={36} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-2xl tracking-[0.03em] text-[#09384E] leading-none truncate">
                        {port.shortName.toUpperCase()}
                      </h3>
                      <p className="font-mono text-[11px] text-[#53717F] mt-0.5 truncate">
                        {port.arrivalWindow} &middot; {port.region}
                      </p>
                    </div>
                  </div>

                  {/* Honest Leave-Boat Verdict Badge */}
                  {hub.canLeaveBoatAtMilestone ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30 px-3 py-1 font-mono text-[11px] font-bold">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Safe to Leave Boat at Milestone</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29]/12 text-[#BD3F1D] border border-[#D84F29]/30 px-3 py-1 font-mono text-[11px] font-bold">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>Detour Required &mdash; Do Not Leave at Anchorage</span>
                    </span>
                  )}
                </div>

                {/* 2-Column Split: Left = Fly-In Airport, Right = Secure Leave-Boat Marina */}
                <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7D8]">
                  {/* LEFT PANEL — MILESTONE FLY-IN AIRPORT */}
                  <div className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0">
                    <div className="space-y-3">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                        MILESTONE FLY-IN AIRPORT (TAXI / TRANSFER)
                      </p>

                      {/* Primary Airport IATA & Tags */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#09384E] px-2.5 py-1 font-mono text-sm font-bold text-[#FAFBF4] tracking-wider tabular-nums">
                          {hub.primaryAirport.code}
                        </span>
                        <span className="text-sm font-bold text-[#09384E] leading-snug">
                          {hub.primaryAirport.name}
                        </span>
                        {hub.primaryAirport.nonstopFromCa && (
                          <span className="rounded-md bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30 px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                            Nonstop CA
                          </span>
                        )}
                        {hub.primaryAirport.usPreclearance && (
                          <span className="rounded-md bg-[#E3F0F0] text-[#1B576E] border border-[#CBE3E6] px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                            US Preclearance
                          </span>
                        )}
                      </div>

                      {/* Door-to-Dock Transfer Well */}
                      <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 space-y-1">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#09384E] tabular-nums">
                          {renderTransferIcon(hub.primaryAirport.transferMode)}
                          <span>{hub.primaryAirport.transferDuration}</span>
                        </div>
                        <p className="text-xs text-[#2D4E5E] leading-relaxed">
                          {hub.primaryAirport.transferNote}
                        </p>
                      </div>

                      {/* CA & US East Flight Times */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7]/70 px-3 py-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#53717F] block">
                            CA (SBA / LAX)
                          </span>
                          <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums leading-snug block mt-0.5">
                            {hub.flightFromCa}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7]/70 px-3 py-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#53717F] block">
                            US East (JFK / MIA / BOS)
                          </span>
                          <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums leading-snug block mt-0.5">
                            {hub.flightFromUsEast}
                          </span>
                        </div>
                      </div>

                      {/* Backup Airport Row */}
                      {hub.backupAirport && (
                        <div className="rounded-lg border border-[#E5E7D8] bg-[#FAFBF4] px-3 py-2 text-xs text-[#2D4E5E] space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold uppercase text-[#53717F]">
                              Backup:
                            </span>
                            <span className="rounded bg-[#1B576E] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FAFBF4]">
                              {hub.backupAirport.code}
                            </span>
                            <span className="font-semibold text-[#09384E]">
                              {hub.backupAirport.name}
                            </span>
                            {hub.backupAirport.usPreclearance && (
                              <span className="rounded bg-[#E3F0F0] text-[#1B576E] border border-[#CBE3E6] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                                US Preclearance
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#53717F] tabular-nums">
                            {hub.backupAirport.transferDuration} &mdash; {hub.backupAirport.transferNote}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Milestone Dossier Link */}
                    <div className="pt-2 border-t border-[#E5E7D8]">
                      <Link
                        href={`/ports/${port.slug}#destination-logistics`}
                        className="text-xs font-medium text-[#1B576E] hover:text-[#D84F29] underline decoration-[#C39F58] underline-offset-4 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <span>Open {port.shortName} Fly-In Dossier</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* RIGHT PANEL — SECURE LEAVE-THE-BOAT MARINA */}
                  <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                          PRIMARY LEAVE-THE-BOAT MARINA
                        </p>
                        {primary.detourType === 'on-route' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums">
                            ON-ROUTE &middot; {primary.detourLabel}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#B08B4B]/20 text-[#8C6B2C] border border-[#B08B4B]/40 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums">
                            DETOUR &middot; {primary.detourLabel}
                          </span>
                        )}
                      </div>

                      {/* Marina Title, Location & Verdict */}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <h4 className="text-base sm:text-lg font-bold text-[#09384E]">
                            {primary.name}
                          </h4>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#53717F]">
                            <MapPin className="w-3 h-3 text-[#8C6B2C] shrink-0" />
                            <span>
                              {primary.location}, {primary.country}
                            </span>
                          </span>
                        </div>
                        <p className="text-xs text-[#2D4E5E] leading-relaxed">
                          {hub.leaveBoatVerdict}
                        </p>
                      </div>

                      {/* Attached Hotel / Condo Seafoam Highlight Well */}
                      <div className="rounded-xl border border-[#CBE3E6] bg-[#E3F0F0]/75 p-3 flex items-start gap-2.5">
                        <Hotel className="w-4 h-4 text-[#1B576E] shrink-0 mt-0.5" />
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                            {primary.attachedStay.label}
                          </p>
                          <p className="text-xs sm:text-sm font-bold text-[#09384E] leading-snug">
                            {primary.attachedStay.propertyName}
                          </p>
                          <p className="text-xs text-[#2D4E5E] leading-relaxed">
                            {primary.attachedStay.detail}
                          </p>
                        </div>
                      </div>

                      {/* Specs, Airport Transfer & Security Chips */}
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#F2F4E7] border border-[#D4D7C5] px-2 py-0.5 text-[#09384E] font-bold tabular-nums">
                          <Anchor className="w-3 h-3 text-[#1B576E] shrink-0" />
                          <span>
                            Max {primary.maxDraftFt}&apos; draft &middot; {primary.maxLoaFt}&apos; LOA
                          </span>
                        </span>

                        {primary.haulOutAvailable && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#1B7A5E]/10 border border-[#1B7A5E]/30 px-2 py-0.5 text-[#1B7A5E] font-bold">
                            <Wrench className="w-3 h-3 shrink-0" />
                            <span>Haul-Out / Yard</span>
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 rounded-md bg-[#F2F4E7] border border-[#D4D7C5] px-2 py-0.5 text-[#2D4E5E] tabular-nums">
                          <Plane className="w-3 h-3 text-[#1B576E] shrink-0" />
                          <span>
                            {primary.nearestAirportCode} &middot; {primary.airportTransfer}
                          </span>
                        </span>

                        {primary.securityHighlights.slice(0, 2).map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-md bg-[#F2F4E7] border border-[#D4D7C5] px-2 py-0.5 text-[#2D4E5E]"
                          >
                            <ShieldCheck className="w-3 h-3 text-[#1B7A5E] shrink-0" />
                            <span>{item}</span>
                          </span>
                        ))}
                      </div>

                      {/* Skipper Note */}
                      <p className="text-xs text-[#2D4E5E] italic leading-relaxed">
                        Skipper note: {primary.skipperNote}
                      </p>
                    </div>

                    {/* Footer: External Marina Link + Expandable Direct Alternate */}
                    <div className="space-y-2.5 pt-2.5 border-t border-[#E5E7D8]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <a
                          href={primary.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#1B576E] hover:text-[#D84F29] transition-colors"
                        >
                          <span>Marina Website</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>

                        {directAlternates.length > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleAlternates(port.slug, isAlternatesOpen)}
                            aria-expanded={isAlternatesOpen}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] hover:border-[#09384E] px-2.5 py-1 font-mono text-[11px] font-bold text-[#09384E] tabular-nums transition-colors"
                          >
                            <span>
                              Alternate: {directAlternates[0].name} ({directAlternates[0].detourLabel})
                              {directAlternates.length > 1
                                ? ` +${directAlternates.length - 1} more`
                                : ''}
                            </span>
                            {isAlternatesOpen ? (
                              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                            )}
                          </button>
                        )}
                      </div>

                      {/* Expanded Direct Alternate Sub-Card(s) */}
                      {directAlternates.length > 0 && isAlternatesOpen && (
                        <div className="space-y-2">
                          {directAlternates.map((alt) => (
                            <div
                              key={alt.id}
                              className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C] block">
                                    ALTERNATE SECURE MARINA
                                  </span>
                                  <h5 className="text-sm font-bold text-[#09384E]">
                                    {alt.name}{' '}
                                    <span className="font-mono text-[11px] font-normal text-[#53717F]">
                                      &middot; {alt.location}
                                    </span>
                                  </h5>
                                </div>
                                <span
                                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums border ${
                                    alt.detourType === 'on-route'
                                      ? 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/30'
                                      : 'bg-[#B08B4B]/20 text-[#8C6B2C] border-[#B08B4B]/40'
                                  }`}
                                >
                                  {alt.detourType === 'on-route' ? 'ON-ROUTE' : 'DETOUR'} &middot;{' '}
                                  {alt.detourLabel}
                                </span>
                              </div>

                              <div className="rounded-lg bg-[#E3F0F0]/75 border border-[#CBE3E6] px-3 py-2 text-xs text-[#2D4E5E] flex items-start gap-2">
                                <Hotel className="w-3.5 h-3.5 text-[#1B576E] shrink-0 mt-0.5" />
                                <div>
                                  <strong className="text-[#09384E]">
                                    {alt.attachedStay.propertyName}
                                  </strong>{' '}
                                  ({alt.attachedStay.label}) &mdash; {alt.attachedStay.detail}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#2D4E5E] tabular-nums">
                                <span>
                                  Max {alt.maxDraftFt}&apos; draft &middot; {alt.maxLoaFt}&apos; LOA &middot;{' '}
                                  {alt.nearestAirportCode} ({alt.airportTransfer})
                                </span>
                                <a
                                  href={alt.websiteUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-bold text-[#1B576E] hover:text-[#D84F29] transition-colors"
                                >
                                  <span>Website</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>

                              <p className="text-xs text-[#2D4E5E] italic leading-relaxed">
                                {alt.skipperNote}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Strategic En-Route Detour Resort Marinas Strip (5 Bonus Leg Hubs) */}
      {filteredBonusMarinas.length > 0 && (
        <section
          data-testid="bonus-leg-marinas-section"
          className="space-y-4 pt-4 border-t border-[#C9CDBB]"
        >
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              STRATEGIC EN-ROUTE STAGING &bull; BONUS LEG-DETOUR RESORT MARINAS
            </p>
            <h3 className="font-serif font-bold text-2xl sm:text-3xl text-[#09384E] tracking-tight">
              Mid-Passage Bailout &amp; Crew-Swap Resort Marinas
            </h3>
            <p className="text-xs sm:text-sm text-[#2D4E5E] max-w-3xl leading-relaxed">
              High-value gated resort marinas positioned between major milestones along the Baja, Mexican Gold Coast, and Azores tracks—ideal for quick California or Boston crew rotations without disrupting the voyage schedule.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredBonusMarinas.map((marina) => (
              <article
                key={marina.id}
                data-testid={`bonus-marina-card-${marina.id}`}
                className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 shadow-sm hover:border-[#987B48] transition-colors flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-base sm:text-lg font-bold text-[#09384E] leading-snug">
                        {marina.name}
                      </h4>
                      <p className="font-mono text-[11px] text-[#53717F] mt-0.5">
                        {marina.location}, {marina.country}
                      </p>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums border shrink-0 ${
                        marina.detourType === 'on-route'
                          ? 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/30'
                          : 'bg-[#B08B4B]/20 text-[#8C6B2C] border-[#B08B4B]/40'
                      }`}
                    >
                      {marina.detourType === 'on-route' ? 'ON-ROUTE' : 'DETOUR'} &middot;{' '}
                      {marina.detourLabel}
                    </span>
                  </div>

                  {/* Attached Hotel / Condo Seafoam Inset */}
                  <div className="rounded-xl border border-[#CBE3E6] bg-[#E3F0F0]/75 p-3 flex items-start gap-2.5">
                    <Hotel className="w-4 h-4 text-[#1B576E] shrink-0 mt-0.5" />
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                        {marina.attachedStay.label}
                      </p>
                      <p className="text-xs sm:text-sm font-bold text-[#09384E] leading-snug">
                        {marina.attachedStay.propertyName}
                      </p>
                      <p className="text-xs text-[#2D4E5E] leading-relaxed">
                        {marina.attachedStay.detail}
                      </p>
                    </div>
                  </div>

                  {/* Telemetry Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#F2F4E7] border border-[#D4D7C5] px-2 py-0.5 text-[#09384E] font-bold tabular-nums">
                      <Anchor className="w-3 h-3 text-[#1B576E] shrink-0" />
                      <span>
                        Max {marina.maxDraftFt}&apos; draft &middot; {marina.maxLoaFt}&apos; LOA
                      </span>
                    </span>
                    {marina.haulOutAvailable && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#1B7A5E]/10 border border-[#1B7A5E]/30 px-2 py-0.5 text-[#1B7A5E] font-bold">
                        <Wrench className="w-3 h-3 shrink-0" />
                        <span>Haul-Out</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#F2F4E7] border border-[#D4D7C5] px-2 py-0.5 text-[#2D4E5E] tabular-nums">
                      <Plane className="w-3 h-3 text-[#1B576E] shrink-0" />
                      <span>
                        {marina.nearestAirportCode} &middot; {marina.airportTransfer}
                      </span>
                    </span>
                  </div>

                  <p className="text-xs text-[#2D4E5E] italic leading-relaxed">
                    {marina.skipperNote}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#E5E7D8] flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={marina.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#1B576E] hover:text-[#D84F29] transition-colors"
                  >
                    <span>Inspect Marina</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  {marina.nonstopFromCa && (
                    <span className="rounded-md bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30 px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                      CA Nonstop Access
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Contextual Empty State */}
      {milestoneRows.length === 0 && filteredBonusMarinas.length === 0 && (
        <div className="text-center py-14 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-8 space-y-3">
          <Anchor className="w-10 h-10 text-[#8C6B2C] mx-auto" />
          <h3 className="font-serif font-bold text-2xl text-[#09384E]">
            NO AIRPORTS OR MARINAS MATCH YOUR FILTERS
          </h3>
          <p className="text-sm text-[#53717F] max-w-md mx-auto">
            Try clearing one of the quick filters (Attached Hotel / Condo, Nonstop from CA, 0 NM On-Route) or switching ocean basins.
          </p>
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] px-5 py-2 text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All Filters</span>
          </button>
        </div>
      )}
    </div>
  );
}
