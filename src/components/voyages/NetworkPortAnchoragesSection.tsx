'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import {
  AlertTriangle,
  Anchor,
  Camera,
  Compass,
  Droplets,
  Expand,
  FileWarning,
  Fuel,
  Globe,
  LifeBuoy,
  Mountain,
  Radio,
  Shield,
  Ship,
  ShoppingBag,
  Signal,
  Trash2,
  Waves,
} from 'lucide-react';
import type { SingleCoveTarget } from '@/components/ports/CoastalStopCoveMap';
import AnchoragePhotoLightbox, {
  normalizePhotoCredit,
} from '@/components/shared/AnchoragePhotoLightbox';
import SurLaMerFitBadge from '@/components/shared/SurLaMerFitBadge';
import type { NetworkAnchorageSpot } from '@/data/network/port-dossiers';
import {
  evaluateAnchorageSuitability,
  extractBottomLabel,
  inferAnchorageProfile,
} from '@/lib/anchorage-suitability';
import { formatDDM } from '@/lib/nautical-gpx';
import type {
  AnchorageProfile,
  DinghyLandingType,
  MooringPolicy,
} from '@/types/anchorage-profile';

const CoastalStopCoveMap = dynamic(
  () => import('@/components/ports/CoastalStopCoveMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#E3F0F0] chart-grid-bg">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#B08B4B] bg-[#09384E] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#FAFBF4]">
          <Globe className="h-3.5 w-3.5 animate-spin text-[#C39F58]" aria-hidden="true" />
          <span>Loading 3D Cove&hellip;</span>
        </span>
      </div>
    ),
  }
);

export interface NetworkPortAnchoragesSectionProps {
  anchorages: readonly NetworkAnchorageSpot[];
  layout?: 'grid' | 'stack';
  compactFitBadge?: boolean;
}

const PROFILE_LABELS: Record<AnchorageProfile, string> = {
  'wild-cove': 'Wild Cove',
  'village-anchorage': 'Village Anchorage',
  'mooring-field': 'Mooring Field',
  'small-harbor': 'Small Harbor',
  'marina-hub': 'Marina Hub',
  'offshore-waypoint': 'Offshore Waypoint',
};

const MOORING_POLICY_LABELS: Record<MooringPolicy, string> = {
  'anchor-free': 'Free Anchoring',
  'mooring-preferred': 'Mooring Preferred',
  'mooring-only': 'Mandatory Mooring',
  'stern-tie-required': 'Stern-Tie Required',
  'med-moor-or-slips': 'Med-Moor / Slips',
  'wait-wall-only': 'Wait Wall',
  'outer-anchor-only': 'Outer Hook Only',
};

const DINGHY_TYPE_META: Record<
  DinghyLandingType,
  { label: string; isHazard: boolean }
> = {
  'calm-dock': { label: 'Calm Dock', isHazard: false },
  'calm-beach': { label: 'Calm Beach', isHazard: false },
  'surf-beach': { label: 'Surf-Beach Hazard', isHazard: true },
  'surging-quay': { label: 'Surging Quay', isHazard: false },
  'rocky-shore': { label: 'Rocky Shore', isHazard: false },
  'crane-hoist': { label: 'Crane Hoist', isHazard: true },
  'no-landing': { label: 'No Landing', isHazard: false },
};

function formatServiceValue(val?: boolean | string): string | null {
  if (val === undefined || val === false) return null;
  if (val === true) return 'Available';
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

interface AnchorageCardItemProps {
  spot: NetworkAnchorageSpot;
  cardKey: string;
  is3DActive: boolean;
  onToggle3D: (key: string | null) => void;
  onOpenLightbox: (spot: NetworkAnchorageSpot, coords: string) => void;
  compactFitBadge: boolean;
}

function NetworkAnchorageCard({
  spot,
  cardKey,
  is3DActive,
  onToggle3D,
  onOpenLightbox,
  compactFitBadge,
}: AnchorageCardItemProps) {
  const formattedCoords = useMemo(
    () => formatDDM(spot.lat, spot.lon),
    [spot.lat, spot.lon]
  );

  const singleTarget = useMemo<SingleCoveTarget>(
    () => ({
      id: spot.id || cardKey,
      name: spot.name,
      lat: spot.lat,
      lon: spot.lon,
      formattedCoords,
      depthFt: spot.depthFt,
      subtitle: spot.shelter,
    }),
    [spot.id, cardKey, spot.name, spot.lat, spot.lon, formattedCoords, spot.depthFt, spot.shelter]
  );

  const profile = inferAnchorageProfile(spot);
  const bottomLabel = extractBottomLabel(spot.holding, spot.bottomType);
  const cleanCredit = normalizePhotoCredit(spot.imageCredit);
  const evaluation = useMemo(() => evaluateAnchorageSuitability(spot), [spot]);

  const hasPhoto = Boolean(
    typeof spot.imageUrl === 'string' &&
      spot.imageUrl.startsWith('/images/') &&
      !spot.imageUrl.includes('..') &&
      !spot.imageUrl.includes('\\') &&
      spot.photoFallback !== '3D_COVE_FALLBACK'
  );

  const baseDepthFt = spot.controllingDepthMlwFt ?? spot.depthFt;
  const hasControllingBar =
    spot.controllingDepthMlwFt !== undefined &&
    spot.controllingDepthMlwFt !== spot.depthFt;
  const mhwDepthFt =
    spot.tidalRangeFt && spot.tidalRangeFt > 0
      ? Number((baseDepthFt + spot.tidalRangeFt).toFixed(1))
      : null;

  const dinghyMeta = spot.dinghyLandingType
    ? DINGHY_TYPE_META[spot.dinghyLandingType]
    : null;

  const shoreWater = formatServiceValue(spot.shoreServices?.water);
  const shoreFuel = formatServiceValue(spot.shoreServices?.fuel);
  const shoreGroceries = formatServiceValue(spot.shoreServices?.groceries);
  const shoreTrash = spot.shoreServices?.trash ? 'Trash' : null;
  const shoreCell =
    spot.shoreServices?.cellSignal && spot.shoreServices.cellSignal !== 'none'
      ? `Cell: ${spot.shoreServices.cellSignal}`
      : spot.shoreServices?.cellSignal === 'none'
        ? 'No Cell'
        : null;
  const hasStructuredShoreServices = Boolean(
    shoreWater ||
      shoreFuel ||
      shoreGroceries ||
      shoreTrash ||
      shoreCell ||
      spot.shoreServices?.summary
  );
  const wildCoveShoreSummary =
    spot.shoreServices?.summary?.trim().replace(/\.+$/, '') || '';

  const isStrictRestriction = Boolean(
    spot.permitOrRestriction &&
      /prohibit|no-anchor|no anchor|mandatory|permit|zone b|mpa|park|ban|illegal/i.test(
        spot.permitOrRestriction
      )
  );

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 space-y-3.5">
      <div className="space-y-3">
        {/* Card Header + Media Toggle */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                {PROFILE_LABELS[profile]}
              </span>
              {spot.mooringPolicy && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#1B576E]/30 bg-[#E3F0F0] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#09384E]">
                  <LifeBuoy className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{MOORING_POLICY_LABELS[spot.mooringPolicy]}</span>
                </span>
              )}
            </div>
            <h3 className="flex items-center gap-1.5 font-serif text-base sm:text-lg font-bold text-[#09384E] leading-snug">
              <Anchor className="h-4 w-4 shrink-0 text-[#145F49]" aria-hidden="true" />
              <span>{spot.name}</span>
            </h3>
            <p className="font-mono text-[11px] font-semibold text-[#1B576E] tabular-nums">
              {formattedCoords}
              {spot.recommendedStay ? ` · ${spot.recommendedStay}` : ''}
            </p>
          </div>

          <div
            role="group"
            aria-label={`View mode for ${spot.name}`}
            className="inline-flex shrink-0 items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] p-0.5"
          >
            <button
              type="button"
              aria-pressed={!is3DActive}
              onClick={() => {
                if (is3DActive) onToggle3D(null);
              }}
              className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                !is3DActive
                  ? 'bg-[#09384E] text-[#FAFBF4]'
                  : 'text-[#2D4E5E] hover:text-[#09384E]'
              }`}
            >
              {hasPhoto ? (
                <>
                  <Camera className="h-3 w-3" aria-hidden="true" />
                  <span>Photo</span>
                </>
              ) : (
                <>
                  <Compass className="h-3 w-3" aria-hidden="true" />
                  <span>Overview</span>
                </>
              )}
            </button>
            <button
              type="button"
              aria-pressed={is3DActive}
              onClick={() => onToggle3D(is3DActive ? null : cardKey)}
              className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                is3DActive
                  ? 'bg-[#09384E] text-[#C39F58]'
                  : 'text-[#2D4E5E] hover:text-[#09384E]'
              }`}
            >
              <Globe className="h-3 w-3" aria-hidden="true" />
              <span>3D Satellite</span>
            </button>
          </div>
        </div>

        {/* Media Stage: Verified Photo + Lightbox OR Standalone 3D Satellite Cove (mounted strictly on demand) */}
        {is3DActive ? (
          <div className="space-y-1">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#D4D7C5]">
              <CoastalStopCoveMap singleTarget={singleTarget} />
            </div>
            <p className="font-mono text-[10px] text-[#53717F]">
              3D Satellite Cove View &middot; Esri Imagery + AWS Terrarium
            </p>
          </div>
        ) : hasPhoto && spot.imageUrl ? (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onOpenLightbox(spot, formattedCoords)}
              aria-label={`Expand photograph of ${spot.name}`}
              className="group relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#09384E] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              <Image
                src={spot.imageUrl}
                alt={spot.imageAlt || spot.name}
                fill
                sizes="(max-width: 768px) 94vw, 560px"
                unoptimized
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[35%] bg-gradient-to-t from-pelagic-950/35 via-pelagic-950/15 to-transparent"
                aria-hidden="true"
              />
              <span
                className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sailcloth-50/40 bg-pelagic-900/80 text-[#FAFBF4] backdrop-blur-sm transition-colors group-hover:border-[#C39F58] group-hover:bg-[#09384E]"
                aria-hidden="true"
              >
                <Expand className="h-3.5 w-3.5" />
              </span>
            </button>
            {cleanCredit && (
              <p className="font-mono text-[10px] text-[#53717F] leading-snug">
                Photo: {cleanCredit}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-1">
            <div className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#E3F0F0] chart-grid-bg p-3.5">
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  3D Satellite Cove
                </span>
                <Mountain className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="font-serif text-base font-bold text-[#09384E]">
                  {spot.name}
                </p>
                <p className="font-mono text-[11px] text-[#1B576E] tabular-nums">
                  {formattedCoords} &middot; {baseDepthFt} ft MLW
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggle3D(cardKey)}
                className="inline-flex min-h-[44px] sm:min-h-[36px] self-start items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <Globe className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                <span>Launch 3D Satellite Cove</span>
              </button>
            </div>
            <p className="font-mono text-[10px] text-[#53717F]">
              3D Satellite Cove View &middot; Esri Imagery + AWS Terrarium
            </p>
          </div>
        )}

        {/* Live S/V Sur La Mer Vessel-Fit Badge */}
        <SurLaMerFitBadge
          input={spot}
          evaluation={evaluation}
          compact={compactFitBadge}
          defaultExpanded={false}
        />

        {/* Compact Hydrographic Telemetry Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] p-2">
            <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#53717F]">
              <Anchor className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
              <span>{hasControllingBar ? 'Bar / Depth' : 'Depth'}</span>
            </div>
            <div className="mt-0.5 font-mono text-xs font-bold text-[#09384E] tabular-nums">
              {baseDepthFt} ft MLW
            </div>
            {(mhwDepthFt !== null || hasControllingBar) && (
              <div className="font-mono text-[9px] text-[#53717F] tabular-nums">
                {mhwDepthFt !== null ? `${mhwDepthFt} ft MHW` : null}
                {mhwDepthFt !== null && hasControllingBar ? ' · ' : null}
                {hasControllingBar ? `Basin ${spot.depthFt} ft` : null}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] p-2">
            <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#53717F]">
              <Waves className="h-3 w-3 text-[#145F49]" aria-hidden="true" />
              <span>Bottom</span>
            </div>
            <div
              className="mt-0.5 text-[11px] font-bold text-[#09384E] truncate"
              title={spot.holding}
            >
              {bottomLabel}
            </div>
          </div>

          <div className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] p-2">
            <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#53717F]">
              <Radio className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
              <span>VHF</span>
            </div>
            <div className="mt-0.5 font-mono text-[11px] font-bold text-[#09384E] tabular-nums truncate">
              {spot.vhfChannel || 'Ch 16'}
            </div>
          </div>
        </div>

        {/* Dinghy & Watermaker Operational Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {dinghyMeta && (
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                dinghyMeta.isHazard
                  ? 'border-[#D84F29]/45 bg-[#D84F29]/10 text-[#BD3F1D]'
                  : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E]'
              }`}
            >
              {dinghyMeta.isHazard ? (
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Ship className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
              )}
              <span>Dinghy: {dinghyMeta.label}</span>
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
              evaluation.watermakerAllowed
                ? 'border-[#1B7A5E]/35 bg-[#1B7A5E]/10 text-[#145F49]'
                : 'border-[#8C6B2C]/45 bg-[#F2F4E7] text-[#6E521F]'
            }`}
          >
            <Droplets className="h-3 w-3" aria-hidden="true" />
            <span>
              {evaluation.watermakerAllowed ? 'RO Watermaker OK' : 'RO Disabled'}
            </span>
          </span>

          {spot.approachDifficulty && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#F2F4E7] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#2D4E5E]">
              <Compass className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
              <span>{spot.approachDifficulty}</span>
            </span>
          )}
        </div>

        {/* Shelter, Holding & Note */}
        <div className="space-y-1 text-xs text-[#2D4E5E] leading-relaxed">
          <p>
            <strong className="text-[#09384E]">Shelter:</strong> {spot.shelter}
            {spot.mooringPolicy !== 'mooring-only' ? (
              <>
                {' '}
                &bull; <strong className="text-[#09384E]">Holding:</strong>{' '}
                {spot.holding}
              </>
            ) : null}
          </p>
          {spot.dinghyAndLanding && (
            <p>
              <strong className="text-[#09384E]">Dinghy Landing:</strong>{' '}
              {spot.dinghyAndLanding}
            </p>
          )}
          <p>{spot.note}</p>
        </div>

        {/* Shore Services Reality Strip */}
        {spot.anchorageProfile === 'wild-cove' ? (
          <div className="flex items-start gap-2 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3 py-2 text-xs text-[#2D4E5E]">
            <Shield
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8C6B2C]"
              aria-hidden="true"
            />
            <div>
              <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C]">
                Shore Reality:
              </span>
              <span className="text-[#09384E]">
                Self-sufficient hook &mdash; no shore services
                {wildCoveShoreSummary ? ` (${wildCoveShoreSummary})` : ''}.
              </span>
            </div>
          </div>
        ) : (
          hasStructuredShoreServices && (
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-2.5 space-y-1.5 text-xs">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                Shore Services Reality
              </p>
              <div className="flex flex-wrap gap-1.5">
                {shoreWater && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#D4D7C5] bg-[#FAFBF4] px-1.5 py-0.5 font-mono text-[10px] text-[#09384E]">
                    <Droplets className="h-2.5 w-2.5 text-[#1B576E]" aria-hidden="true" />
                    <span>Water: {shoreWater}</span>
                  </span>
                )}
                {shoreFuel && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#D4D7C5] bg-[#FAFBF4] px-1.5 py-0.5 font-mono text-[10px] text-[#09384E]">
                    <Fuel className="h-2.5 w-2.5 text-[#8C6B2C]" aria-hidden="true" />
                    <span>Fuel: {shoreFuel}</span>
                  </span>
                )}
                {shoreGroceries && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#D4D7C5] bg-[#FAFBF4] px-1.5 py-0.5 font-mono text-[10px] text-[#09384E]">
                    <ShoppingBag className="h-2.5 w-2.5 text-[#145F49]" aria-hidden="true" />
                    <span>Groceries: {shoreGroceries}</span>
                  </span>
                )}
                {shoreTrash && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#D4D7C5] bg-[#FAFBF4] px-1.5 py-0.5 font-mono text-[10px] text-[#09384E]">
                    <Trash2 className="h-2.5 w-2.5 text-[#53717F]" aria-hidden="true" />
                    <span>{shoreTrash}</span>
                  </span>
                )}
                {shoreCell && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#D4D7C5] bg-[#FAFBF4] px-1.5 py-0.5 font-mono text-[10px] text-[#09384E]">
                    <Signal className="h-2.5 w-2.5 text-[#1B576E]" aria-hidden="true" />
                    <span>{shoreCell}</span>
                  </span>
                )}
              </div>
              {spot.shoreServices?.summary && (
                <p className="text-[11px] text-[#2D4E5E] leading-snug">
                  {spot.shoreServices.summary}
                </p>
              )}
            </div>
          )
        )}

        {/* Permit / Restriction Callout (1px hairline rule) */}
        {spot.permitOrRestriction && (
          <div
            className={`rounded-xl border px-3 py-2 text-[11px] leading-snug ${
              isStrictRestriction
                ? 'border-[#D84F29]/45 bg-[#D84F29]/5 text-[#09384E]'
                : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E]'
            }`}
          >
            <span
              className={`inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider mr-1.5 ${
                isStrictRestriction ? 'text-[#BD3F1D]' : 'text-[#8C6B2C]'
              }`}
            >
              <FileWarning className="h-3 w-3" aria-hidden="true" />
              <span>Permits / Rules:</span>
            </span>
            <span>{spot.permitOrRestriction}</span>
          </div>
        )}
      </div>

      {/* Skipper Tip Footer */}
      {spot.skipperTip && (
        <div className="border-t border-[#D4D7C5] pt-3 text-xs text-[#2D4E5E] leading-relaxed">
          <strong className="text-[#09384E]">Skipper Tip:</strong>{' '}
          {spot.skipperTip}
        </div>
      )}
    </article>
  );
}

export default function NetworkPortAnchoragesSection({
  anchorages,
  layout = 'stack',
  compactFitBadge = false,
}: NetworkPortAnchoragesSectionProps) {
  const [active3DCoveKey, setActive3DCoveKey] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    spot: NetworkAnchorageSpot;
    coords: string;
  } | null>(null);

  return (
    <>
      <div
        className={
          layout === 'grid'
            ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
            : 'space-y-4'
        }
      >
        {anchorages.map((spot) => {
          const cardKey = spot.id || spot.name;
          return (
            <NetworkAnchorageCard
              key={cardKey}
              spot={spot}
              cardKey={cardKey}
              is3DActive={active3DCoveKey === cardKey}
              onToggle3D={setActive3DCoveKey}
              onOpenLightbox={(s, coords) => setLightboxState({ spot: s, coords })}
              compactFitBadge={compactFitBadge}
            />
          );
        })}
      </div>

      {lightboxState?.spot.imageUrl && (
        <AnchoragePhotoLightbox
          isOpen={true}
          onClose={() => setLightboxState(null)}
          src={lightboxState.spot.imageUrl}
          alt={lightboxState.spot.imageAlt || lightboxState.spot.name}
          title={lightboxState.spot.name}
          subtitle={lightboxState.spot.note || lightboxState.spot.shelter}
          formattedCoords={lightboxState.coords}
          credit={lightboxState.spot.imageCredit}
        />
      )}
    </>
  );
}
