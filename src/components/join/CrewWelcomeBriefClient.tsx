'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useCrew } from '@/components/crew/CrewProvider';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { resolveKnownVoyageById } from '@/data/network/voyage-presets';
import {
  evaluateTravelWindowAlignment,
  scoreQualificationRecord,
} from '@/lib/crew-qualifications';
import { computeCrewChangeWindows } from '@/lib/voyage-customizer';
import { adaptVoyageToJoinableLegs } from '@/lib/voyage-leg-adapter';
import {
  SAILING_CERT_CATALOG,
  SO49_BERTH_CATALOG,
  type CrewLogisticsApiResponse,
  type CrewLogisticsSnapshot,
} from '@/types/crew-logistics';
import type { SavedScenarioSummary } from '@/components/voyages/VoyageModelerClient';
import type { VoyageScenario } from '@/types/routing';
import {
  Anchor,
  ArrowLeft,
  Award,
  BedDouble,
  CheckSquare,
  Compass,
  Lock,
  Plane,
  Printer,
  Radio,
  ShieldCheck,
  Square,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';

export interface CrewWelcomeBriefClientProps {
  initialScenario: VoyageScenario;
  requestedVoyageId: string | null;
  initialLegNumber: number;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CERT_LABEL_MAP = new Map(
  SAILING_CERT_CATALOG.map((c) => [c.code, c.shortLabel])
);

const BERTH_LABEL_MAP = new Map(
  SO49_BERTH_CATALOG.map((b) => [b.id, b.label])
);

interface PackingGroup {
  id: string;
  title: string;
  items: readonly { id: string; label: string; note: string }[];
}

const SOFT_DUFFEL_PACKING_GROUPS: readonly PackingGroup[] = [
  {
    id: 'foul-weather',
    title: 'Foul-Weather & Deck Kit',
    items: [
      {
        id: 'pack-foulies',
        label: 'Offshore breathable foul-weather jacket & salopettes',
        note: 'Essential for night watches & tradewind spray',
      },
      {
        id: 'pack-base-layers',
        label: 'Merino wool base layers + fleece mid-layer + warm watch beanie',
        note: '02:00 helm shifts chill quickly even in subtropical latitudes',
      },
      {
        id: 'pack-deck-shoes',
        label: 'Non-marking closed-toe deck shoes & sea boots (or quick-dry sandals for harbor)',
        note: 'Zero black-marking soles on teak or fiberglass decks',
      },
      {
        id: 'pack-gloves',
        label: 'Sailing gloves + UV sun hoodie + polarized sunglasses w/ retainer strap',
        note: 'High-glare tropical & offshore deck protection',
      },
    ],
  },
  {
    id: 'bags-cabin',
    title: 'Soft Bags Only & Cabin Essentials',
    items: [
      {
        id: 'pack-soft-duffel',
        label: 'Collapsible soft duffel bag (60–80L max) + 20L waterproof dry bag',
        note: 'NO hard-sided roller suitcases — cabins stow flat duffels only',
      },
      {
        id: 'pack-headlamp',
        label: 'Rechargeable headlamp with dedicated RED night-vision mode',
        note: 'White light is never used on deck or in saloon during night watches',
      },
      {
        id: 'pack-tumbler',
        label: 'Insulated 20–24 oz spill-proof mug / Sundowner tumbler',
        note: 'Doubles for 04:00 coffee on watch and sunset cockpit pours',
      },
      {
        id: 'pack-towel',
        label: 'Quick-dry microfiber towel + reef-safe sunscreen + ear plugs/sleep mask',
        note: 'Off-watch daytime rest in cabin or saloon sea berth',
      },
    ],
  },
  {
    id: 'safety-meds',
    title: 'Personal Safety & Seasickness Prep',
    items: [
      {
        id: 'pack-pfd',
        label: 'Personal inflatable PFD + harness + double-clip tether (optional; boat carries certified kits)',
        note: 'Notify skippers if bringing airline CO2 cartridges (carry-on rules apply)',
      },
      {
        id: 'pack-seasick',
        label: 'Preferred seasickness remedies (scopolamine patch, meclizine, or ginger chews)',
        note: 'Start preventive dosing 12–24 hours BEFORE cast-off',
      },
      {
        id: 'pack-rx',
        label: '30+ days of personal prescription medications in original labeled bottles',
        note: 'Keep extra buffer for weather delays; note allergies on Crew Logistics Hub',
      },
    ],
  },
  {
    id: 'docs',
    title: 'Documents & Clearance Paperwork',
    items: [
      {
        id: 'pack-passport',
        label: 'Passport valid 6+ months beyond final arrival + 2 paper photocopies',
        note: 'Required for customs crew lists, marinas, and Schengen/Caribbean entry',
      },
      {
        id: 'pack-insurance',
        label: 'Travel/offshore medical evacuation insurance card (DAN / World Nomads / Global Rescue)',
        note: 'Verify policy covers offshore sailing beyond 12 NM',
      },
      {
        id: 'pack-certs',
        label: 'Copies of sailing/VHF/First Aid certifications + debit card with zero foreign fees',
        note: 'Helpful for harbor formalities and shoreside provisioning',
      },
    ],
  },
];

function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Not set';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }).format(d) + ' UTC'
  );
}

function formatUtcDate(iso: string | null | undefined): string {
  if (!iso) return 'TBD';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export default function CrewWelcomeBriefClient({
  initialScenario,
  requestedVoyageId,
  initialLegNumber,
}: CrewWelcomeBriefClientProps) {
  const { crew, openAuthModal } = useCrew();
  const [scenario, setScenario] = useState<VoyageScenario>(initialScenario);
  const [checkedPackIds, setCheckedPackIds] = useState<Record<string, boolean>>({});
  const [includeEmergencyOnPrint, setIncludeEmergencyOnPrint] = useState(false);

  // Crew-gated logistics snapshot — ONLY fetched when crew !== null
  const [logistics, setLogistics] = useState<CrewLogisticsSnapshot | null>(null);
  const [logisticsLoading, setLogisticsLoading] = useState(false);

  const needsSavedUuidLookup = Boolean(
    requestedVoyageId &&
      !resolveKnownVoyageById(requestedVoyageId) &&
      UUID_REGEX.test(requestedVoyageId)
  );
  const [savedUuidResolvedFor, setSavedUuidResolvedFor] = useState<string | null>(
    () => (needsSavedUuidLookup ? null : (requestedVoyageId ?? ''))
  );
  const isPendingSavedUuid =
    needsSavedUuidLookup && savedUuidResolvedFor !== requestedVoyageId;

  // Hydrate saved UUID scenario if requested
  useEffect(() => {
    if (!needsSavedUuidLookup || !requestedVoyageId) {
      return;
    }
    const controller = new AbortController();
    fetch('/api/voyages/scenarios', { signal: controller.signal, cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { scenarios?: SavedScenarioSummary[] } | null) => {
        if (controller.signal.aborted) return;
        if (Array.isArray(data?.scenarios)) {
          const found = data.scenarios.find((s) => s.id === requestedVoyageId);
          if (found) {
            setScenario({
              id: found.id,
              slug: found.slug,
              title: found.title,
              tagline: found.description || `Pitched by @${found.authorHandle}`,
              vesselProfileId: found.vesselProfileId || 'jeanneau-so-49',
              originNodeId: found.originNodeId,
              destinationNodeId: found.destinationNodeId,
              defaultStartDateIso: found.startDate,
              corridorRefs: found.corridorRefs,
              layovers: found.layovers,
              bounds: { lonMin: -125, lonMax: 20, latMin: 5, latMax: 55 },
            });
          }
        }
      })
      .catch(() => {
        // Keep initialScenario
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSavedUuidResolvedFor(requestedVoyageId);
        }
      });
    return () => controller.abort();
  }, [needsSavedUuidLookup, requestedVoyageId]);

  const { legs, timeline } = useMemo(
    () => adaptVoyageToJoinableLegs(scenario),
    [scenario]
  );

  const legNumber = Math.max(1, Math.min(legs.length || 1, initialLegNumber));
  const activeLeg = legs[legNumber - 1] ?? legs[0];

  const crewChangeWindows = useMemo(
    () => computeCrewChangeWindows(scenario, timeline, NAV_NODE_MAP),
    [scenario, timeline]
  );

  const departWindow = crewChangeWindows[legNumber - 1] ?? crewChangeWindows[0] ?? null;
  const arriveWindow = crewChangeWindows[legNumber] ?? null;

  // Strictly client-hydrated ONLY when crew is signed in (ZERO calls for guests)
  useEffect(() => {
    if (!crew) {
      setLogistics(null);
      setLogisticsLoading(false);
      return;
    }
    if (isPendingSavedUuid) {
      setLogistics(null);
      setLogisticsLoading(true);
      return;
    }
    const controller = new AbortController();
    setLogisticsLoading(true);
    fetch(
      `/api/crew/logistics?voyageId=${encodeURIComponent(scenario.id)}&leg=${legNumber}`,
      {
        signal: controller.signal,
        cache: 'no-store',
      }
    )
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as CrewLogisticsApiResponse;
      })
      .then((data) => {
        if (controller.signal.aborted || !data?.success) return;
        setLogistics(data);
      })
      .catch(() => {
        // Non-blocking fallback
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLogisticsLoading(false);
        }
      });

    return () => controller.abort();
  }, [crew, isPendingSavedUuid, scenario.id, legNumber]);

  const myBerth = useMemo(() => {
    if (!crew || !logistics) return null;
    return logistics.berths.find((b) => b.crewId === crew.id) ?? null;
  }, [crew, logistics]);

  const myItinerary = useMemo(() => {
    if (!crew || !logistics) return null;
    return logistics.itineraries.find((it) => it.crewId === crew.id) ?? null;
  }, [crew, logistics]);

  const myTravelAlignment = useMemo(
    () => evaluateTravelWindowAlignment(myItinerary, departWindow, arriveWindow),
    [myItinerary, departWindow, arriveWindow]
  );

  const myQualification = logistics?.myQualification ?? null;
  const myScoredWatch = useMemo(
    () => (myQualification ? scoreQualificationRecord(myQualification) : null),
    [myQualification]
  );

  const togglePackingItem = (id: string) => {
    setCheckedPackIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalPackItems = SOFT_DUFFEL_PACKING_GROUPS.reduce(
    (sum, g) => sum + g.items.length,
    0
  );
  const packedCount = Object.values(checkedPackIds).filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-16 print:bg-white print:pb-0">
      {/* Screen-only Print Toolbar */}
      <div className="print:hidden sticky top-[var(--nav-height,66px)] z-30 border-b border-[#D4D7C5] bg-[#FAFBF4]/95 backdrop-blur">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/join?voyage=${encodeURIComponent(scenario.id)}&leg=${legNumber}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
          >
            <ArrowLeft className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
            <span>Back to /join</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            {crew && (
              <button
                type="button"
                aria-pressed={includeEmergencyOnPrint}
                onClick={() => setIncludeEmergencyOnPrint((v) => !v)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                  includeEmergencyOnPrint
                    ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4]'
                    : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                }`}
              >
                {includeEmergencyOnPrint ? (
                  <CheckSquare className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
                ) : (
                  <Square className="h-4 w-4 text-[#53717F]" aria-hidden="true" />
                )}
                <span>Include Emergency Contact on Print Copy</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Brief Document — Strictly <article> landmark (no nested main landmark) */}
      <article className="mx-auto max-w-5xl px-4 sm:px-6 pt-6 space-y-6 print:max-w-none print:px-0 print:pt-0 print:space-y-4">
        {/* 1. Document Masthead */}
        <header className="rounded-2xl border border-[#1B576E] bg-[#09384E] text-[#FAFBF4] p-5 sm:p-7 print-avoid-break">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1B576E] pb-4">
            <div className="space-y-1.5 min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#C39F58]">
                S/V SUR LA MER · JEANNEAU SUN ODYSSEY 49 · CREW WELCOME &amp; PACKING BRIEF
              </p>
              <h1 className="font-display text-3xl sm:text-4xl tracking-[0.04em] uppercase leading-none text-[#FAFBF4]">
                {scenario.title}
              </h1>
              <p className="font-serif text-sm sm:text-base text-[#CBE3E6]">
                Leg {String(legNumber).padStart(2, '0')}:{' '}
                <strong className="text-[#FAFBF4]">
                  {activeLeg?.shortTitle ?? 'Expedition Leg'}
                </strong>
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 shrink-0 font-mono tabular-nums">
              <div className="rounded-xl border border-[#1B576E] bg-[#05202E] px-3 py-2">
                <span className="block text-[9px] uppercase text-[#C39F58]">Distance</span>
                <span className="text-sm font-bold text-[#FAFBF4]">
                  {Math.round(activeLeg?.distanceNM ?? 0).toLocaleString('en-US')} NM
                </span>
              </div>
              <div className="rounded-xl border border-[#1B576E] bg-[#05202E] px-3 py-2">
                <span className="block text-[9px] uppercase text-[#C39F58]">Underway</span>
                <span className="text-sm font-bold text-[#FAFBF4]">
                  {activeLeg?.underwayDays ?? 0} days
                </span>
              </div>
              <div className="rounded-xl border border-[#1B576E] bg-[#05202E] px-3 py-2">
                <span className="block text-[9px] uppercase text-[#C39F58]">Cast-Off</span>
                <span className="text-sm font-bold text-[#FAFBF4]">
                  {activeLeg?.departDateLabel ?? 'TBD'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#CBE3E6] font-mono">
            <span>Co-Skippers: Jeff Burton &amp; Kevin Brown</span>
            <span>Vessel: 49&apos;1&quot; Jeanneau Sun Odyssey 49 · 3 Cabins · 2 Heads · Starlink Maritime</span>
          </div>
        </header>

        {/* 2. Crew-Gated Personalized Logistics Block (ONLY hydrated when signed in) */}
        {!crew ? (
          <section
            aria-label="Personalized crew logistics sign-in prompt"
            className="print:hidden rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  PERSONALIZED CREW LOGISTICS (CREW-ONLY)
                </p>
                <p className="text-sm font-bold text-[#09384E] mt-0.5">
                  Sign in with your crew handle to attach your assigned berth, flights &amp; certs to this printout.
                </p>
                <p className="text-xs text-[#53717F] mt-0.5">
                  Public guests can print the full airport guide, vessel orientation, and soft-duffel packing checklist below with zero private crew data included.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openAuthModal({ mode: 'login' })}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            >
              <UserCheck className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
              <span>Sign In as Crew</span>
            </button>
          </section>
        ) : (
          <section
            aria-labelledby="brief-personal-logistics-heading"
            className="rounded-2xl border border-[#09384E] bg-[#FAFBF4] p-5 sm:p-6 space-y-4 print-avoid-break"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4D7C5] pb-3">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  PERSONALIZED CREW BRIEFING · @{crew.handle}
                </p>
                <h2
                  id="brief-personal-logistics-heading"
                  className="font-serif font-bold text-lg text-[#09384E]"
                >
                  {crew.displayName}&apos;s Berth, Flights &amp; Watch Readiness
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#09384E] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#FAFBF4]">
                <Lock className="h-3 w-3 text-[#C39F58]" aria-hidden="true" />
                <span>Private Crew Copy</span>
              </span>
            </div>

            {logisticsLoading ? (
              <p className="font-mono text-xs text-[#53717F]">
                Loading your personalized berth, flights &amp; qualifications…
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Assigned Berth */}
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                    <BedDouble className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                    <span>Assigned Cabin / Berth · Leg {legNumber}</span>
                  </div>
                  {myBerth ? (
                    <>
                      <p className="text-sm font-bold text-[#09384E]">
                        {BERTH_LABEL_MAP.get(myBerth.berthId) ?? myBerth.berthId}{' '}
                        <span className="ml-1 rounded bg-[#09384E] px-2 py-0.5 font-mono text-[10px] uppercase text-[#FAFBF4]">
                          {myBerth.status}
                        </span>
                      </p>
                      {myBerth.note && (
                        <p className="text-xs text-[#2D4E5E]">{myBerth.note}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-[#2D4E5E]">
                      No berth assigned yet for Leg {legNumber}. Request a berth in the Crew Logistics Hub on /join.
                    </p>
                  )}
                </div>

                {/* Personal Flight & Alignment */}
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                      <Plane className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                      <span>Personal Flight Itinerary</span>
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        myTravelAlignment.status === 'aligned'
                          ? 'bg-[#1B7A5E] text-white'
                          : myTravelAlignment.status === 'tight-buffer'
                            ? 'bg-[#E8EBD8] text-[#6E521F] border border-[#C39F58]'
                            : myTravelAlignment.status === 'outside-window'
                              ? 'bg-[#D84F29] text-white'
                              : 'bg-[#FAFBF4] text-[#53717F]'
                      }`}
                    >
                      {myTravelAlignment.statusLabel}
                    </span>
                  </div>
                  {myItinerary ? (
                    <div className="space-y-1 text-xs text-[#2D4E5E] font-mono tabular-nums">
                      <p>
                        <strong className="text-[#09384E]">In:</strong>{' '}
                        {myItinerary.arrivalIata ?? '—'} {myItinerary.arrivalFlight ?? ''} ·{' '}
                        {formatUtcTimestamp(myItinerary.arrivalAt)}
                      </p>
                      <p>
                        <strong className="text-[#09384E]">Out:</strong>{' '}
                        {myItinerary.departureIata ?? '—'} {myItinerary.departureFlight ?? ''} ·{' '}
                        {formatUtcTimestamp(myItinerary.departureAt)}
                      </p>
                      {myItinerary.transferPlan && (
                        <p className="font-sans text-xs">
                          <strong className="text-[#09384E]">Transfer:</strong>{' '}
                          {myItinerary.transferPlan}
                        </p>
                      )}
                      {myItinerary.bookingRef && (
                        <p className="text-[11px] text-[#09384E]">
                          Booking Ref: <strong>{myItinerary.bookingRef}</strong>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#2D4E5E]">
                      No flights logged for Leg {legNumber} yet.
                    </p>
                  )}
                </div>

                {/* Qualifications */}
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                    <Award className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                    <span>Qualifications &amp; Watch Tier</span>
                  </div>
                  {myQualification && myScoredWatch ? (
                    <>
                      <p className="text-sm font-bold text-[#09384E] tabular-nums">
                        {myScoredWatch.tierLabel} (Score {myScoredWatch.score}/100) ·{' '}
                        {myQualification.offshoreNm.toLocaleString('en-US')} NM
                      </p>
                      <p className="text-xs text-[#2D4E5E]">
                        {myQualification.certifications.length > 0
                          ? myQualification.certifications
                              .map((code) => CERT_LABEL_MAP.get(code) ?? code)
                              .join(' · ')
                          : 'No certifications selected yet.'}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-[#2D4E5E]">
                      Complete your Qualifications &amp; Watch Readiness card on /join to populate Watch Captain suggestions.
                    </p>
                  )}
                </div>

                {/* Emergency Contact Status (Default "On file" unless opt-in print toggle enabled) */}
                <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                      <ShieldCheck className="h-4 w-4 text-[#1B7A5E]" aria-hidden="true" />
                      <span>Emergency Contact Status</span>
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        myQualification?.hasEmergencyContactOnFile
                          ? 'bg-[#1B7A5E] text-white'
                          : 'bg-[#E8EBD8] text-[#6E521F]'
                      }`}
                    >
                      {myQualification?.hasEmergencyContactOnFile
                        ? 'On file'
                        : 'Pending'}
                    </span>
                  </div>

                  {myQualification?.hasEmergencyContactOnFile ? (
                    includeEmergencyOnPrint ? (
                      <div className="text-xs text-[#09384E] space-y-0.5">
                        <p className="font-bold">
                          {myQualification.emergencyContactName}
                          {myQualification.emergencyContactRelation
                            ? ` (${myQualification.emergencyContactRelation})`
                            : ''}
                        </p>
                        {myQualification.emergencyContactPhone && (
                          <p className="font-mono tabular-nums">
                            {myQualification.emergencyContactPhone}
                          </p>
                        )}
                        {myQualification.medicalNotes && (
                          <p className="text-[#2D4E5E]">
                            Medical notes: {myQualification.medicalNotes}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#2D4E5E]">
                        Verified on file with the skippers (redacted from print copy by default for privacy — enable &ldquo;Include Emergency Contact on Print Copy&rdquo; above if desired).
                      </p>
                    )
                  ) : (
                    <p className="text-xs text-[#2D4E5E]">
                      Please log an emergency contact in the Crew Logistics Hub before cast-off.
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 3. Departure & Arrival IATA Airports & Transfer Guide */}
        <section
          aria-labelledby="brief-airports-heading"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-4 print-avoid-break"
        >
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              SECTION 01 · CREW-CHANGE AIRPORTS &amp; HARBOR TRANSFERS
            </p>
            <h2
              id="brief-airports-heading"
              className="mt-0.5 font-display text-2xl tracking-[0.04em] uppercase leading-none text-[#09384E]"
            >
              IATA Flight Hubs &amp; Transfer Notes
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  Embarkation Port
                </span>
                <span className="rounded bg-[#09384E] px-2 py-0.5 font-mono text-xs font-bold text-[#FAFBF4]">
                  {departWindow?.iataCode ?? 'NO IATA'}
                </span>
              </div>
              <h3 className="font-serif font-bold text-base text-[#09384E]">
                {departWindow?.nodeName ?? activeLeg?.fromName ?? 'Departure Port'}
              </h3>
              <p className="text-xs text-[#2D4E5E]">
                <strong>Airport:</strong>{' '}
                {departWindow?.airportName ?? 'Regional charter / overland transfer'}
              </p>
              <p className="text-xs text-[#2D4E5E] font-mono tabular-nums">
                <strong>Transfer:</strong> {departWindow?.transferDuration ?? 'Confirm w/ skipper'} ·{' '}
                <strong>Cast-Off:</strong> {formatUtcDate(departWindow?.departDateIso)}
              </p>
              {departWindow?.crewSwapNote && (
                <p className="text-xs text-[#53717F]">{departWindow.crewSwapNote}</p>
              )}
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  Disembarkation Port
                </span>
                <span className="rounded bg-[#09384E] px-2 py-0.5 font-mono text-xs font-bold text-[#FAFBF4]">
                  {arriveWindow?.iataCode ?? 'NO IATA'}
                </span>
              </div>
              <h3 className="font-serif font-bold text-base text-[#09384E]">
                {arriveWindow?.nodeName ?? activeLeg?.toName ?? 'Arrival Port'}
              </h3>
              <p className="text-xs text-[#2D4E5E]">
                <strong>Airport:</strong>{' '}
                {arriveWindow?.airportName ?? 'Regional charter / overland transfer'}
              </p>
              <p className="text-xs text-[#2D4E5E] font-mono tabular-nums">
                <strong>Transfer:</strong> {arriveWindow?.transferDuration ?? 'Confirm w/ skipper'} ·{' '}
                <strong>Vessel ETA:</strong> {formatUtcDate(arriveWindow?.arriveDateIso)}
              </p>
              {arriveWindow?.crewSwapNote && (
                <p className="text-xs text-[#53717F]">{arriveWindow.crewSwapNote}</p>
              )}
            </div>
          </div>
        </section>

        {/* 4. Sun Odyssey 49 Cabin, Galley & Starlink Orientation */}
        <section
          aria-labelledby="brief-vessel-heading"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-4 print-avoid-break"
        >
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              SECTION 02 · VESSEL ORIENTATION
            </p>
            <h2
              id="brief-vessel-heading"
              className="mt-0.5 font-display text-2xl tracking-[0.04em] uppercase leading-none text-[#09384E]"
            >
              Sun Odyssey 49 Cabin, Galley &amp; Starlink Systems
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#09384E]">
                <Users className="h-4 w-4 text-[#D84F29]" aria-hidden="true" />
                <span>3 Cabins + Lee-Cloth Sea Berths</span>
              </div>
              <p className="text-xs text-[#2D4E5E] leading-relaxed">
                Forward Owner&apos;s Suite + Port &amp; Starboard Aft Doubles + amidships Saloon sea berths with canvas lee cloths. Maximum <strong>4 crew underway</strong> on offshore legs; up to <strong>6 guests</strong> comfortably at anchor.
              </p>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#09384E]">
                <Compass className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                <span>Offshore Sea Galley &amp; Water</span>
              </div>
              <p className="text-xs text-[#2D4E5E] leading-relaxed">
                Eno 2-burner gimbaled propane stove &amp; oven (solenoid shutoff), 140L front-loading fridge + 100L top-loading freezer, 700L fresh water tanks + 60 L/hr watermaker (saltwater foot pump for rinsing).
              </p>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#09384E]">
                <Radio className="h-4 w-4 text-[#1B7A5E]" aria-hidden="true" />
                <span>Starlink Maritime &amp; Power</span>
              </div>
              <p className="text-xs text-[#2D4E5E] leading-relaxed">
                50–150 Mbps Starlink underway and at anchor backed by 800W solar and a 600Ah lithium house bank. 12V USB-C outlets in cabins; avoid high-draw hair dryers or space heaters.
              </p>
            </div>
          </div>
        </section>

        {/* 5. Soft-Duffel Offshore Packing Checklist (Lucide Square/CheckSquare ONLY) */}
        <section
          aria-labelledby="brief-packing-heading"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-4 print-break-before"
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                SECTION 03 · SOFT-DUFFEL ONLY (ZERO HARD ROLLERBAGS)
              </p>
              <h2
                id="brief-packing-heading"
                className="mt-0.5 font-display text-2xl tracking-[0.04em] uppercase leading-none text-[#09384E]"
              >
                Offshore Crew Packing Checklist
              </h2>
            </div>
            <span className="print:hidden font-mono text-xs font-bold text-[#1B576E] tabular-nums">
              {packedCount} / {totalPackItems} Packed
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SOFT_DUFFEL_PACKING_GROUPS.map((group) => (
              <div
                key={group.id}
                className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2.5 print-avoid-break"
              >
                <h3 className="font-serif font-bold text-sm text-[#09384E] border-b border-[#D4D7C5] pb-1.5">
                  {group.title}
                </h3>
                <ul className="space-y-2">
                  {group.items.map((item) => {
                    const checked = Boolean(checkedPackIds[item.id]);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={checked}
                          onClick={() => togglePackingItem(item.id)}
                          className="w-full min-h-[44px] sm:min-h-[36px] flex items-start gap-2.5 rounded-lg p-1.5 text-left hover:bg-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                        >
                          {checked ? (
                            <CheckSquare
                              className="h-4 w-4 shrink-0 text-[#1B7A5E] mt-0.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <Square
                              className="h-4 w-4 shrink-0 text-[#53717F] mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                          <span className="min-w-0">
                            <span
                              className={`block text-xs font-bold ${
                                checked
                                  ? 'line-through text-[#53717F]'
                                  : 'text-[#09384E]'
                              }`}
                            >
                              {item.label}
                            </span>
                            <span className="block text-[11px] text-[#53717F]">
                              {item.note}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Safety, Watch Etiquette & Sundowners Quick Card */}
        <section
          aria-labelledby="brief-etiquette-heading"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 sm:p-6 space-y-4 print-avoid-break"
        >
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              SECTION 04 · SAFETY, WATCHES &amp; COCKPIT CULTURE
            </p>
            <h2
              id="brief-etiquette-heading"
              className="mt-0.5 font-display text-2xl tracking-[0.04em] uppercase leading-none text-[#09384E]"
            >
              Onboard Safety, Watch Handover &amp; Sundowners Etiquette
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#09384E]">
                <Anchor className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                <span>Offshore Watch &amp; Deck Safety Rules</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#2D4E5E] list-disc pl-4">
                <li>
                  <strong>Clip In Early:</strong> PFD + tether mandatory on deck from dusk to dawn, anytime wind exceeds 20 kts, or when leaving the cockpit solo.
                </li>
                <li>
                  <strong>Wake the Skipper:</strong> Always call Jeff or Kevin immediately for AIS CPA &lt; 1 NM, squalls, wind shift &gt; 25°, gear noise, or any gut uncertainty.
                </li>
                <li>
                  <strong>Red Light &amp; Quiet Handovers:</strong> Arrive in the cockpit 10 minutes early for watch handover; use red headlamps only after dark.
                </li>
                <li>
                  <strong>One Hand for the Boat:</strong> Never walk forward without three points of contact; keep hatches dogged offshore.
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#E3F0F0] p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#09384E]">
                <Sun className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
                <span>At Anchor: Sundowners &amp; Cruiser&apos;s Midnight</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#2D4E5E] list-disc pl-4">
                <li>
                  <strong>Dry Boat Underway:</strong> Zero alcohol on offshore passages; first celebratory pour waits until the anchor is dug in and set.
                </li>
                <li>
                  <strong>Golden Hour Tradition:</strong> 17:30–19:00 cockpit sundowners with BYOB insulated tumblers, regional pours, and shared galley cleanup.
                </li>
                <li>
                  <strong>Cruiser&apos;s Midnight (21:00):</strong> Rested crews sail safely — quiet hours start early before dawn departures.
                </li>
                <li>
                  <strong>Marine Heads Rule:</strong> Nothing enters the marine toilet that you did not eat or drink first; freshwater flush conservatively offshore.
                </li>
              </ul>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
