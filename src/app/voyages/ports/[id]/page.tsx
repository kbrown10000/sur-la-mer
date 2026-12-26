import React from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowRight,
  Compass,
  Fuel,
  MapPin,
  Navigation,
  Plane,
  Radio,
  ShieldCheck,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import NetworkPortAnchoragesSection from '@/components/voyages/NetworkPortAnchoragesSection';
import { BASIN_BY_ID } from '@/data/network/basins-and-aliases';
import { CORRIDOR_EDGES } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  NETWORK_DOSSIER_NODE_IDS,
  getNetworkPortDossier,
} from '@/data/network/port-dossiers';
import { CANONICAL_PORTS } from '@/data/ports';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { formatJurisdictionalName } from '@/lib/alias-resolver';
import { formatDDM } from '@/lib/nautical-gpx';
import { buildSocialMetadata } from '@/lib/social-metadata';

export const dynamicParams = false;

export function generateStaticParams(): Array<{ id: string }> {
  return NETWORK_DOSSIER_NODE_IDS.map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const node = NAV_NODE_MAP.get(id);
  const dossier = getNetworkPortDossier(id);
  if (!node || !dossier) {
    return buildSocialMetadata({
      title: 'Port Dossier Not Found — S/V Sur La Mer',
      description: 'Requested network port dossier was not found.',
      path: `/voyages/ports/${id}`,
      imagePath: '/og/passages.jpg',
      imageAlt: 'S/V Sur La Mer network port dossier directory',
    });
  }

  return buildSocialMetadata({
    title: `${node.name} Port Dossier | Marinas, Anchorages & Pilotage — S/V Sur La Mer`,
    ogTitle: `${node.shortName} — Port & Marina Dossier`,
    description: `${dossier.tagline}. Deep-draft marina fit (${SUR_LA_MER_ENVELOPE.draftFt.toFixed(1)} ft draft / ${SUR_LA_MER_ENVELOPE.operationalAirDraftFt.toFixed(1)} ft op. mast), staging anchorages, ${dossier.airport.iataCode} crew flights, and connected corridors.`,
    path: `/voyages/ports/${node.id}`,
    imagePath: '/og/passages.jpg',
    imageAlt: `${node.name} nautical port dossier for S/V Sur La Mer`,
  });
}

const WATER_TYPE_LABELS: Record<string, string> = {
  ocean: 'Offshore Ocean',
  coastal: 'Coastal',
  'tidal-estuary': 'Tidal Estuary',
  'inland-river': 'Inland River',
  'inland-canal': 'Inland Canal / Locks',
  'freshwater-lake': 'Freshwater Lake',
};

export default async function NetworkPortDossierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (CANONICAL_PORTS.some((p) => p.slug === id)) {
    redirect(`/ports/${id}`);
  }

  const node = NAV_NODE_MAP.get(id);
  const dossier = getNetworkPortDossier(id);

  if (!node || !dossier) {
    notFound();
  }

  const basin = BASIN_BY_ID.get(node.basinId);
  const basinLabel = basin
    ? formatJurisdictionalName(basin, 'dual')
    : dossier.regionLabel;

  const connectedEdges = CORRIDOR_EDGES.filter(
    (edge) => edge.fromNodeId === node.id || edge.toNodeId === node.id
  );

  const depthFits =
    node.minApproachDepthFt === undefined ||
    node.minApproachDepthFt >= SUR_LA_MER_ENVELOPE.draftFt + 1.0;

  const destCtaHref =
    node.id === 'santa-barbara'
      ? '/voyages?origin=santa-barbara&dest=toronto'
      : `/voyages?origin=santa-barbara&dest=${encodeURIComponent(node.id)}`;
  const departCtaHref =
    node.id === 'toronto'
      ? '/voyages?origin=toronto&dest=halifax'
      : `/voyages?origin=${encodeURIComponent(node.id)}&dest=toronto`;

  const isAnchorageFirst = dossier.primaryBerthingMode === 'anchorage-first';
  const isCanalLock = dossier.primaryBerthingMode === 'canal-lock';

  const marinasSection = (
    <section aria-labelledby="marinas-heading" className="space-y-4">
      <div>
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
          {isAnchorageFirst
            ? 'QUAYS, MOORINGS & SERVICE HARBORS'
            : isCanalLock
              ? 'CANAL LOCK STAGING & TRANSIENT BERTHING'
              : 'DEEP-DRAFT & TRANSIENT BERTHING'}
        </p>
        <h2
          id="marinas-heading"
          className="mt-1 font-display text-3xl tracking-[0.04em] text-[#09384E] uppercase"
        >
          {isAnchorageFirst
            ? `Nearby Quays, Moorings & Service Harbors (${dossier.marinas.length})`
            : `Vetted Marinas & Yards (${dossier.marinas.length})`}
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {dossier.marinas.map((marina) => {
          const keelMargin = marina.maxDraftFt - SUR_LA_MER_ENVELOPE.draftFt;
          return (
            <article
              key={marina.name}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-sm text-[#09384E] leading-snug">
                    {marina.name}
                  </h3>
                  <span className="rounded-md border border-[#D4D7C5] bg-[#F2F4E7] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1B576E] whitespace-nowrap shrink-0 tabular-nums">
                    {marina.vhfChannel}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                  <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7]/70 px-2.5 py-2">
                    <div className="text-[10px] uppercase text-[#53717F]">
                      Max Draft
                    </div>
                    <div className="font-bold text-[#09384E]">
                      {marina.maxDraftFt} ft{' '}
                      <span className="text-[10px] text-[#145F49]">
                        (+{keelMargin.toFixed(1)} ft)
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7]/70 px-2.5 py-2">
                    <div className="text-[10px] uppercase text-[#53717F]">
                      Max LOA
                    </div>
                    <div className="font-bold text-[#09384E]">
                      {marina.maxLoaFt} ft
                    </div>
                  </div>
                </div>

                <dl className="mt-3 space-y-1.5 text-xs text-[#2D4E5E]">
                  <div className="flex items-start gap-2">
                    <Fuel className="h-3.5 w-3.5 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Fuel Dock:</strong> {marina.fuelDock ? 'Yes — diesel on pier' : 'No fuel dock on site'}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Wrench className="h-3.5 w-3.5 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Haul-Out / Crane:</strong> {marina.haulOutOrCrane}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Anchor className="h-3.5 w-3.5 text-[#145F49] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Storage:</strong> {marina.winterStorage}
                    </span>
                  </div>
                </dl>
              </div>

              <p className="pt-3 border-t border-[#D4D7C5] text-xs text-[#2D4E5E] leading-relaxed">
                <strong className="text-[#09384E]">Skipper Tip:</strong> {marina.skipperTip}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );

  const logisticsSection = (
    <section
      aria-labelledby="logistics-heading"
      className={`${isAnchorageFirst ? '' : 'lg:col-span-5'} rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 space-y-5`}
    >
      <div>
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
          CREW SWAP &amp; SHORESIDE
        </p>
        <h2
          id="logistics-heading"
          className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase"
        >
          Airports &amp; Provisioning
        </h2>
      </div>

      <div className="rounded-xl border border-[#1B576E]/30 bg-[#E3F0F0]/70 p-4 space-y-1.5 text-xs">
        <div className="flex items-center gap-2 font-bold text-[#09384E]">
          <Plane className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
          <span>
            {dossier.airport.iataCode} &mdash; {dossier.airport.airportName}
          </span>
        </div>
        <p className="font-mono text-[11px] text-[#1B576E] tabular-nums">
          Transfer: {dossier.airport.transferMinutes}
        </p>
        <p className="text-[#2D4E5E] leading-relaxed">
          {dossier.airport.crewSwapNote}
        </p>
      </div>

      <dl className="space-y-3 text-xs text-[#2D4E5E]">
        <div className="flex items-start gap-2">
          <ShoppingBag className="h-4 w-4 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <dt className="font-bold text-[#09384E]">Groceries &amp; Markets</dt>
            <dd className="leading-relaxed">{dossier.provisioningAndShoreside.groceries}</dd>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Wrench className="h-4 w-4 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <dt className="font-bold text-[#09384E]">Chandlery &amp; Technical Support</dt>
            <dd className="leading-relaxed">{dossier.provisioningAndShoreside.chandlery}</dd>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Anchor className="h-4 w-4 text-[#145F49] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <dt className="font-bold text-[#09384E]">Sundowners &amp; Layover Fit</dt>
            <dd className="leading-relaxed">
              {dossier.provisioningAndShoreside.sundownerSpot} &mdash;{' '}
              {dossier.provisioningAndShoreside.layoverSuitability}
            </dd>
          </div>
        </div>
      </dl>
    </section>
  );

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] pb-20">
      {/* Header Band — Sunlit Hydrographic Chartroom */}
      <section className="border-b border-[#D4D7C5] bg-[#FAFBF4] chart-grid-bg py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-5">
            <Link
              href="/voyages"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#1B576E] hover:text-[#09384E] transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Voyage Route Studio</span>
            </Link>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C] mb-2">
                {dossier.regionLabel} &bull;{' '}
                {isAnchorageFirst
                  ? 'ANCHORAGE-FIRST EXPEDITION HUB'
                  : isCanalLock
                    ? 'CANAL LOCK STAGING HUB'
                    : 'NETWORK PORT DOSSIER'}
              </p>
              <h1 className="font-display text-5xl sm:text-6xl tracking-[0.04em] text-[#09384E] leading-[0.95] uppercase text-balance">
                {node.name}
              </h1>
              <p className="mt-2.5 text-base sm:text-lg font-semibold text-[#1B576E]">
                {dossier.tagline}
              </p>
              <p className="mt-3 text-sm sm:text-base text-[#2D4E5E] leading-relaxed max-w-3xl">
                {dossier.overview}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href={destCtaHref}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Model Route Here</span>
              </Link>
              <Link
                href={departCtaHref}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
              >
                <Navigation className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
                <span>Depart From Here</span>
              </Link>
            </div>
          </div>

          {/* Pelagic Key Telemetry Strip */}
          <div className="mt-8 rounded-2xl border border-[#1B576E] bg-[#09384E] p-4 sm:p-5 text-[#FAFBF4] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Coordinates
              </div>
              <div className="mt-1 font-mono text-xs font-bold tabular-nums">
                {formatDDM(node.lat, node.lon)}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Min Approach Depth
              </div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                {node.minApproachDepthFt !== undefined
                  ? `${node.minApproachDepthFt} ft`
                  : 'Deep'}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Sur La Mer Fit
              </div>
              <div
                className={`mt-1 font-mono text-xs font-bold ${
                  depthFits ? 'text-[#CBE3E6]' : 'text-[#D84F29]'
                }`}
              >
                {depthFits ? 'PASS (7\'1" Keel)' : 'CAUTION (Shallow)'}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Fuel / Mast Crane
              </div>
              <div className="mt-1 font-mono text-xs font-bold">
                {node.hasFuelDock ? 'Fuel Dock' : 'No Fuel'} &bull;{' '}
                {node.hasMastCrane ? 'Crane Hub' : 'No Crane'}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Customs Zone
              </div>
              <div className="mt-1 font-mono text-xs font-bold tabular-nums">
                {node.country} ({node.customsZone})
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                Fly-In Airport
              </div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                {dossier.airport.iataCode}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-8">
        {/* Approach Brief & Berthing Advisory */}
        <section
          aria-labelledby="approach-heading"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6"
        >
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            PILOTAGE &amp; APPROACH BRIEF
          </p>
          <h2
            id="approach-heading"
            className="mt-1 font-display text-3xl tracking-[0.04em] text-[#09384E] uppercase"
          >
            {basinLabel}
          </h2>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chart Reference</span>
              </div>
              <p className="mt-1.5 font-semibold text-[#09384E] leading-relaxed">
                {dossier.approachBrief.chartRef}
              </p>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E] flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Working VHF Channels</span>
              </div>
              <p className="mt-1.5 font-mono font-semibold text-[#09384E] leading-relaxed tabular-nums">
                {dossier.approachBrief.vhfWorking}
              </p>
            </div>
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B7A5E] flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tide &amp; Water Density</span>
              </div>
              <p className="mt-1.5 text-[#2D4E5E] leading-relaxed">
                {dossier.approachBrief.tidalOrWaterNote}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#C39F58]/70 bg-[#F2F4E7] p-4">
            <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-[#D84F29]" aria-hidden="true" />
              <span>Key Approach Hazards &amp; Clearances</span>
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-[#2D4E5E] list-disc pl-5">
              {dossier.approachBrief.approachHazards.map((hazard) => (
                <li key={hazard} className="leading-relaxed">
                  {hazard}
                </li>
              ))}
            </ul>
            {node.berthingNotes && (
              <p className="mt-3 pt-3 border-t border-[#D4D7C5] text-xs text-[#09384E] leading-relaxed">
                <strong>Skipper Berthing Note:</strong> {node.berthingNotes}
              </p>
            )}
          </div>
        </section>

        {/* Berthing-Mode-Ordered Anchorages & Marinas */}
        {isAnchorageFirst ? (
          <>
            <section
              aria-labelledby="anchorages-heading"
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 space-y-5"
            >
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                  PRIMARY BERTHING &bull; ANCHORAGE-FIRST HUB
                </p>
                <h2
                  id="anchorages-heading"
                  className="mt-1 font-display text-3xl tracking-[0.04em] text-[#09384E] uppercase"
                >
                  Curated Anchorages ({dossier.anchorages.length})
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-[#2D4E5E] max-w-3xl leading-relaxed">
                  <em>S/V Sur La Mer</em> stages primarily on the hook or verified moorings at this remote hub. Inspect live vessel-fit clearances, verified photos, and interactive 3D Satellite Cove views below before checking local service quays.
                </p>
              </div>

              <NetworkPortAnchoragesSection
                anchorages={dossier.anchorages}
                layout="grid"
              />
            </section>

            {marinasSection}

            {logisticsSection}
          </>
        ) : (
          <>
            {marinasSection}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <section
                aria-labelledby="anchorages-heading"
                className="lg:col-span-7 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 space-y-4"
              >
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                    {isCanalLock
                      ? 'CANAL LOCK STAGING & BAILOUT HOOKS'
                      : 'STAGING & BAILOUT HOOKS'}
                  </p>
                  <h2
                    id="anchorages-heading"
                    className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase"
                  >
                    Curated Anchorages ({dossier.anchorages.length})
                  </h2>
                </div>

                <NetworkPortAnchoragesSection
                  anchorages={dossier.anchorages}
                  layout="stack"
                />
              </section>

              {logisticsSection}
            </div>
          </>
        )}

        {/* Connected Maritime Corridors */}
        <section
          aria-labelledby="corridors-heading"
          className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6"
        >
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            GRAPH CONNECTIVITY ({connectedEdges.length} CORRIDORS)
          </p>
          <h2
            id="corridors-heading"
            className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase"
          >
            Connected Route Corridors
          </h2>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {connectedEdges.map((edge) => {
              const peerId =
                edge.fromNodeId === node.id ? edge.toNodeId : edge.fromNodeId;
              const peer = NAV_NODE_MAP.get(peerId);
              const href = `/voyages?origin=${encodeURIComponent(node.id)}&dest=${encodeURIComponent(peerId)}`;
              return (
                <Link
                  key={edge.id}
                  href={href}
                  className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 hover:bg-[#E3F0F0] p-4 flex flex-col justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C] tabular-nums">
                      <span>{WATER_TYPE_LABELS[edge.waterType] ?? edge.waterType}</span>
                      <span>{edge.distanceNM.toLocaleString()} NM</span>
                    </div>
                    <div className="mt-1 font-bold text-sm text-[#09384E] leading-snug">
                      {node.shortName} &harr; {peer?.shortName ?? peerId}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#53717F]">
                      {edge.name}
                      {edge.constraints.lockCount
                        ? ` • ${edge.constraints.lockCount} locks`
                        : ''}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#1B576E]">
                    <span>Model Corridor</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
