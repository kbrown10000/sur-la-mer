'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import {
  AlertTriangle,
  Anchor,
  Camera,
  Check,
  Compass,
  Copy,
  Droplets,
  Expand,
  FileWarning,
  Fuel,
  Globe,
  LifeBuoy,
  MapPin,
  Mountain,
  Radio,
  Shield,
  Ship,
  ShoppingBag,
  Signal,
  Trash2,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import type { SingleCoveTarget } from '@/components/ports/CoastalStopCoveMap';
import AnchoragePhotoLightbox, {
  normalizePhotoCredit,
} from '@/components/shared/AnchoragePhotoLightbox';
import SurLaMerFitBadge from '@/components/shared/SurLaMerFitBadge';
import {
  extractBottomLabel,
  inferAnchorageProfile,
} from '@/lib/anchorage-suitability';
import { formatDDM } from '@/lib/nautical-gpx';
import type { CorridorAnchorageCatalogItem } from '@/lib/voyage-customizer';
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

export interface AnchorageDetailModalProps {
  stop: CorridorAnchorageCatalogItem | null;
  onClose: () => void;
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
  'mooring-only': 'Mandatory Mooring Field',
  'stern-tie-required': 'Stern-Tie Required',
  'med-moor-or-slips': 'Med-Moor / Slips',
  'wait-wall-only': 'Canal / Lock Wait Wall',
  'outer-anchor-only': 'Outer Anchorage Only',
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
  'crane-hoist': { label: 'Crane Hoist Required', isHazard: true },
  'no-landing': { label: 'No Shore Landing', isHazard: false },
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function formatServiceValue(val?: boolean | string): string | null {
  if (val === undefined || val === false) return null;
  if (val === true) return 'Available';
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export default function AnchorageDetailModal({
  stop,
  onClose,
}: AnchorageDetailModalProps) {
  const headingId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [viewMode, setViewMode] = useState<'overview' | '3d-cove'>('overview');
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [copiedCoords, setCopiedCoords] = useState<boolean>(false);

  const lightboxOpenRef = useRef(lightboxOpen);
  lightboxOpenRef.current = lightboxOpen;

  const isOpen = stop !== null;
  const stopId = stop?.id ?? null;

  // Reset modal internal view state when switching inspected stop
  useEffect(() => {
    setViewMode('overview');
    setLightboxOpen(false);
    setCopiedCoords(false);
  }, [stopId]);

  // Focus trap, Escape close, body scroll lock & focus restoration
  useEffect(() => {
    if (!isOpen) return;

    if (typeof document !== 'undefined') {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      // Yield keyboard events to the nested photo lightbox while it is open
      if (lightboxOpenRef.current) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const container = dialogRef.current;
        if (!container) return;
        const focusable = Array.from(
          container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !container.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else {
          if (!active || active === last || !container.contains(active)) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      const toRestore = previousFocusRef.current;
      if (toRestore && typeof toRestore.focus === 'function') {
        requestAnimationFrame(() => {
          toRestore.focus();
        });
      }
    };
  }, [isOpen]);

  const formattedCoords = useMemo(
    () => (stop ? formatDDM(stop.lat, stop.lon) : ''),
    [stop]
  );

  const singleTarget = useMemo<SingleCoveTarget | null>(() => {
    if (!stop || !Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) {
      return null;
    }
    return {
      id: stop.id,
      name: stop.name,
      lat: stop.lat,
      lon: stop.lon,
      formattedCoords,
      depthFt: stop.depthFt,
      subtitle: stop.shelter,
    };
  }, [stop, formattedCoords]);

  const profile = useMemo<AnchorageProfile>(
    () => (stop ? inferAnchorageProfile(stop) : 'wild-cove'),
    [stop]
  );

  const bottomLabel = useMemo(
    () => (stop ? extractBottomLabel(stop.holding, stop.bottomType) : ''),
    [stop]
  );

  const cleanCredit = useMemo(
    () => (stop ? normalizePhotoCredit(stop.imageCredit) : null),
    [stop]
  );

  if (!stop) return null;

  const isOffshoreWaypoint = profile === 'offshore-waypoint';
  const hasPhoto = Boolean(
    typeof stop.imageUrl === 'string' &&
      stop.imageUrl.startsWith('/images/') &&
      !stop.imageUrl.includes('..') &&
      !stop.imageUrl.includes('\\') &&
      stop.photoFallback !== '3D_COVE_FALLBACK'
  );
  const canLaunch3DCove = Boolean(!isOffshoreWaypoint && singleTarget);

  const baseDepthFt = stop.controllingDepthMlwFt ?? stop.depthFt;
  const hasControllingBar =
    stop.controllingDepthMlwFt !== undefined &&
    stop.depthFt !== undefined &&
    stop.controllingDepthMlwFt !== stop.depthFt;
  const mhwDepthFt =
    baseDepthFt !== undefined && stop.tidalRangeFt && stop.tidalRangeFt > 0
      ? Number((baseDepthFt + stop.tidalRangeFt).toFixed(1))
      : null;

  const swingLabel = stop.swingRoom
    ? `${stop.swingRoom.charAt(0).toUpperCase()}${stop.swingRoom.slice(1)} swing`
    : null;
  const stayValue = stop.recommendedStay || swingLabel || '1–2 nights';
  const staySubLabel =
    stop.recommendedStay && swingLabel ? swingLabel : undefined;

  const dinghyMeta = stop.dinghyLandingType
    ? DINGHY_TYPE_META[stop.dinghyLandingType]
    : null;
  const showDinghySection = Boolean(stop.dinghyAndLanding || dinghyMeta);

  const shoreWater = formatServiceValue(stop.shoreServices?.water);
  const shoreFuel = formatServiceValue(stop.shoreServices?.fuel);
  const shoreGroceries = formatServiceValue(stop.shoreServices?.groceries);
  const shoreTrash = stop.shoreServices?.trash ? 'Trash' : null;
  const shoreCell =
    stop.shoreServices?.cellSignal && stop.shoreServices.cellSignal !== 'none'
      ? `Cell: ${stop.shoreServices.cellSignal}`
      : stop.shoreServices?.cellSignal === 'none'
        ? 'No Cell'
        : null;
  const hasStructuredShoreServices = Boolean(
    shoreWater ||
      shoreFuel ||
      shoreGroceries ||
      shoreTrash ||
      shoreCell ||
      stop.shoreServices?.summary
  );
  const wildCoveShoreSummary =
    stop.shoreServices?.summary?.trim().replace(/\.+$/, '') || '';

  const isStrictRestriction = Boolean(
    stop.permitOrRestriction &&
      /prohibit|no-anchor|no anchor|mandatory|permit|zone b|mpa|park|ban|illegal/i.test(
        stop.permitOrRestriction
      )
  );

  const sourceLabel =
    stop.source === 'custom-pin'
      ? `Crew Custom Pin${stop.createdByHandle ? ` · @${stop.createdByHandle}` : ''}`
      : stop.source === 'corridor-curated'
        ? 'Curated Corridor Anchorage'
        : stop.source === 'flagship-catalog'
          ? 'Flagship Leg Anchorage'
          : stop.source === 'port-dossier'
            ? 'Network Port Staging'
            : 'Corridor Fuel & Staging';

  const handleCopyCoords = async () => {
    try {
      await navigator.clipboard.writeText(formattedCoords);
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[90] flex items-center justify-center bg-pelagic-950/80 backdrop-blur-sm p-3 sm:p-6 overscroll-contain"
        onClick={onClose}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={headingId}
          className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] shadow-2xl overflow-hidden overscroll-contain"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header Bar */}
          <div className="flex items-start justify-between gap-4 border-b border-[#D4D7C5] bg-[#F2F4E7] px-4 sm:px-6 py-4">
            <div className="min-w-0 space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                {PROFILE_LABELS[profile]} &middot; {sourceLabel}
              </p>
              <h2
                id={headingId}
                className="font-serif text-xl sm:text-2xl font-bold text-[#09384E] leading-tight"
              >
                {stop.name}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#53717F]">
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#1B576E] tabular-nums">
                  <MapPin className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                  <span>{formattedCoords}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyCoords()}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E] hover:text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
                >
                  {copiedCoords ? (
                    <>
                      <Check className="h-3 w-3 text-[#145F49]" aria-hidden="true" />
                      <span className="text-[#145F49]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copy Coords</span>
                    </>
                  )}
                </button>
                {stop.isFuelStop && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#8C6B2C]/40 bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#6E521F]">
                    <Fuel className="h-3 w-3" aria-hidden="true" />
                    <span>Fuel Staging</span>
                  </span>
                )}
              </div>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close anchorage detail modal"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Dossier Body */}
          <div className="overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
            {isOffshoreWaypoint ? (
              /* Offshore Waypoint: Compact Chart-Only Telemetry Card */
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  Offshore Routing &amp; GRIB Decision Gate
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                    <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F]">
                      Coordinates
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-[#09384E] tabular-nums">
                      {formattedCoords}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                    <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F]">
                      Offshore Depth
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-[#09384E] tabular-nums">
                      {stop.depthFt ? `${stop.depthFt} ft` : '>2,500 m · Pelagic'}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-[#CBE3E6] bg-[#E3F0F0]/75 px-3.5 py-3 text-xs text-[#09384E] leading-relaxed">
                  <span className="mr-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                    GRIB / Weather Routing Note:
                  </span>
                  {stop.skipperTip ||
                    stop.note ||
                    'Open-ocean routing gate — verify synoptic GRIBs, trough timing, and landfall angle before committing.'}
                </div>
              </div>
            ) : (
              <>
                {/* Media + 3D Satellite Cove Switcher & Stage */}
                <div className="space-y-3">
                  {canLaunch3DCove && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        role="group"
                        aria-label="Anchorage visual view mode"
                        className="inline-flex items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] p-0.5"
                      >
                        <button
                          type="button"
                          aria-pressed={viewMode === 'overview'}
                          onClick={() => setViewMode('overview')}
                          className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                            viewMode === 'overview'
                              ? 'bg-[#09384E] text-[#FAFBF4]'
                              : 'text-[#2D4E5E] hover:text-[#09384E]'
                          }`}
                        >
                          {hasPhoto ? (
                            <>
                              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Photo</span>
                            </>
                          ) : (
                            <>
                              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Overview</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-pressed={viewMode === '3d-cove'}
                          onClick={() => setViewMode('3d-cove')}
                          className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                            viewMode === '3d-cove'
                              ? 'bg-[#09384E] text-[#C39F58]'
                              : 'text-[#2D4E5E] hover:text-[#09384E]'
                          }`}
                        >
                          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>3D Satellite</span>
                        </button>
                      </div>

                      {stop.approachDifficulty && (
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6E521F]">
                          Approach: {stop.approachDifficulty}
                        </span>
                      )}
                    </div>
                  )}

                  {viewMode === '3d-cove' && singleTarget ? (
                    <div className="space-y-1.5">
                      <div className="relative h-[300px] sm:h-[340px] w-full overflow-hidden rounded-xl border border-[#D4D7C5]">
                        <CoastalStopCoveMap singleTarget={singleTarget} />
                      </div>
                      <p className="font-mono text-[10px] text-[#53717F]">
                        3D Satellite Cove View &middot; Esri Imagery + AWS Terrarium
                      </p>
                    </div>
                  ) : hasPhoto && stop.imageUrl ? (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        aria-label={`Expand photograph of ${stop.name}`}
                        className="group relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#09384E] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                      >
                        <Image
                          src={stop.imageUrl}
                          alt={stop.imageAlt || stop.name}
                          fill
                          sizes="(max-width: 896px) 92vw, 820px"
                          unoptimized
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-[35%] bg-gradient-to-t from-pelagic-950/35 via-pelagic-950/15 to-transparent"
                          aria-hidden="true"
                        />
                        <span
                          className="absolute top-2.5 right-2.5 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-sailcloth-50/40 bg-pelagic-900/80 text-[#FAFBF4] backdrop-blur-sm transition-colors group-hover:border-[#C39F58] group-hover:bg-[#09384E]"
                          aria-hidden="true"
                        >
                          <Expand className="h-4 w-4" />
                        </span>
                      </button>
                      {cleanCredit && (
                        <p className="font-mono text-[10px] text-[#53717F] leading-snug">
                          Photo: {cleanCredit}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="relative flex aspect-[16/10] max-h-[260px] w-full flex-col justify-between overflow-hidden rounded-xl border border-[#D4D7C5] bg-[#E3F0F0] chart-grid-bg p-4 sm:p-5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6E521F]">
                            3D Satellite Cove &middot; Chart Summary
                          </span>
                          <Mountain
                            className="h-4 w-4 shrink-0 text-[#1B576E]"
                            aria-hidden="true"
                          />
                        </div>
                        <div className="space-y-1">
                          <p className="font-serif text-lg sm:text-xl font-bold text-[#09384E] leading-tight">
                            {stop.name}
                          </p>
                          <p className="font-mono text-xs text-[#1B576E] tabular-nums">
                            {formattedCoords}
                            {baseDepthFt !== undefined ? ` · ${baseDepthFt} ft MLW` : ''}
                          </p>
                        </div>
                        {canLaunch3DCove && (
                          <button
                            type="button"
                            onClick={() => setViewMode('3d-cove')}
                            className="inline-flex min-h-[44px] sm:min-h-[40px] self-start items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                          >
                            <Globe className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                            <span>Launch 3D Satellite Cove</span>
                          </button>
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-[#53717F]">
                        3D Satellite Cove View &middot; Esri Imagery + AWS Terrarium
                      </p>
                    </div>
                  )}
                </div>

                {/* Live S/V Sur La Mer Vessel-Fit Readout */}
                <SurLaMerFitBadge key={stop.id} input={stop} />

                {/* 4-Cell Hydrographic Telemetry Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                    <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#53717F]">
                      <Anchor className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                      <span>{hasControllingBar ? 'Bar / Depth' : 'Depth'}</span>
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-[#09384E] tabular-nums">
                      {baseDepthFt !== undefined ? `${baseDepthFt} ft MLW` : 'Charted'}
                    </div>
                    {(mhwDepthFt !== null ||
                      (hasControllingBar && stop.depthFt !== undefined)) && (
                      <div className="mt-0.5 font-mono text-[10px] text-[#53717F] tabular-nums">
                        {mhwDepthFt !== null ? `${mhwDepthFt} ft MHW` : null}
                        {mhwDepthFt !== null &&
                        hasControllingBar &&
                        stop.depthFt !== undefined
                          ? ' · '
                          : null}
                        {hasControllingBar && stop.depthFt !== undefined
                          ? `Basin ${stop.depthFt} ft`
                          : null}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                    <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#53717F]">
                      <Radio className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                      <span>VHF</span>
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-[#09384E] tabular-nums truncate">
                      {stop.vhfChannel || 'Ch 16'}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                    <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#53717F]">
                      <Waves className="h-3 w-3 text-[#145F49]" aria-hidden="true" />
                      <span>Bottom</span>
                    </div>
                    <div
                      className="mt-1 text-xs font-bold text-[#09384E] truncate"
                      title={stop.holding || bottomLabel}
                    >
                      {bottomLabel}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                    <div className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#53717F]">
                      <Compass className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                      <span>Stay / Swing</span>
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-[#09384E] tabular-nums truncate">
                      {stayValue}
                    </div>
                    {staySubLabel && (
                      <div className="mt-0.5 font-mono text-[10px] text-[#53717F] truncate">
                        {staySubLabel}
                      </div>
                    )}
                  </div>
                </div>

                {/* Wind / Swell Shelter & Berthing Block */}
                {(stop.shelter ||
                  stop.protectedFrom ||
                  stop.exposedTo ||
                  stop.mooringPolicy ||
                  (stop.holding && stop.mooringPolicy !== 'mooring-only') ||
                  stop.swingRoomNote) && (
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-1.5 text-xs text-[#2D4E5E]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                        <Wind className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Wind / Swell Shelter &amp; Berthing</span>
                      </span>
                      {stop.mooringPolicy && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#1B576E]/30 bg-[#E3F0F0] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#09384E]">
                          <LifeBuoy className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>{MOORING_POLICY_LABELS[stop.mooringPolicy]}</span>
                        </span>
                      )}
                    </div>

                    {(stop.protectedFrom || stop.exposedTo) && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                        {stop.protectedFrom && (
                          <span>
                            <strong className="text-[#145F49]">Protected:</strong>{' '}
                            {stop.protectedFrom}
                          </span>
                        )}
                        {stop.exposedTo && (
                          <span>
                            <strong className="text-[#BD3F1D]">Exposed:</strong>{' '}
                            {stop.exposedTo}
                          </span>
                        )}
                      </div>
                    )}

                    {stop.shelter && (
                      <p className="leading-relaxed">
                        <strong className="text-[#09384E]">Shelter:</strong>{' '}
                        {stop.shelter}
                      </p>
                    )}

                    {stop.holding && stop.mooringPolicy !== 'mooring-only' && (
                      <p className="leading-relaxed">
                        <strong className="text-[#09384E]">Holding:</strong>{' '}
                        {stop.holding}
                      </p>
                    )}

                    {stop.swingRoomNote && (
                      <p className="leading-relaxed">
                        <strong className="text-[#09384E]">Swing Room:</strong>{' '}
                        {stop.swingRoomNote}
                      </p>
                    )}
                  </div>
                )}

                {/* Dinghy & Shore Landing */}
                {showDinghySection && (
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5 space-y-1.5 text-xs text-[#2D4E5E]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E]">
                        <Ship className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Dinghy &amp; Shore Landing</span>
                      </span>
                      {dinghyMeta && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                            dinghyMeta.isHazard
                              ? 'border-[#D84F29]/45 bg-[#D84F29]/10 text-[#BD3F1D]'
                              : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E]'
                          }`}
                        >
                          {dinghyMeta.isHazard && (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{dinghyMeta.label}</span>
                        </span>
                      )}
                    </div>
                    {stop.dinghyAndLanding && (
                      <p className="leading-relaxed text-[#09384E]">
                        {stop.dinghyAndLanding}
                      </p>
                    )}
                  </div>
                )}

                {/* Shore Services Reality Strip */}
                {stop.anchorageProfile === 'wild-cove' ? (
                  <div className="flex items-start gap-2 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-xs text-[#2D4E5E]">
                    <Shield
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8C6B2C]"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="mr-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C]">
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
                    <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-2 text-xs text-[#2D4E5E]">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                        Shore Services Reality
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {shoreWater && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                            <Droplets className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                            <span>Water: {shoreWater}</span>
                          </span>
                        )}
                        {shoreFuel && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                            <Fuel className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                            <span>Fuel: {shoreFuel}</span>
                          </span>
                        )}
                        {shoreGroceries && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                            <ShoppingBag className="h-3 w-3 text-[#145F49]" aria-hidden="true" />
                            <span>Groceries: {shoreGroceries}</span>
                          </span>
                        )}
                        {shoreTrash && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                            <Trash2 className="h-3 w-3 text-[#53717F]" aria-hidden="true" />
                            <span>{shoreTrash}</span>
                          </span>
                        )}
                        {shoreCell && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                            <Signal className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                            <span>{shoreCell}</span>
                          </span>
                        )}
                      </div>
                      {stop.shoreServices?.summary && (
                        <p className="leading-relaxed text-[#2D4E5E]">
                          {stop.shoreServices.summary}
                        </p>
                      )}
                    </div>
                  )
                )}

                {/* Permits, Customs & MPA Restrictions (1px hairline rule) */}
                {stop.permitOrRestriction && (
                  <div
                    className={`rounded-xl border p-3.5 text-xs leading-relaxed ${
                      isStrictRestriction
                        ? 'border-[#D84F29]/45 bg-[#D84F29]/5 text-[#09384E]'
                        : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E]'
                    }`}
                  >
                    <p
                      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                        isStrictRestriction ? 'text-[#BD3F1D]' : 'text-[#8C6B2C]'
                      }`}
                    >
                      <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Permits, Customs &amp; Restrictions</span>
                    </p>
                    <p className="mt-1 text-[#09384E]">{stop.permitOrRestriction}</p>
                  </div>
                )}

                {/* Experience Story / Pilotage Context */}
                {(stop.experienceStory || stop.note) && (
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                      Anchorage Character &amp; Pilotage Brief
                    </p>
                    <p className="text-sm text-[#2D4E5E] leading-relaxed">
                      {stop.experienceStory || stop.note}
                    </p>
                  </div>
                )}

                {/* Skipper Tip */}
                {stop.skipperTip && (
                  <div className="rounded-xl border border-[#C39F58]/60 bg-[#F2F4E7] p-3.5 text-xs leading-relaxed text-[#09384E]">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                      Skipper Tip &middot; S/V Sur La Mer
                    </p>
                    <p className="mt-1 text-[#2D4E5E]">{stop.skipperTip}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {hasPhoto && stop.imageUrl && (
        <AnchoragePhotoLightbox
          isOpen={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
          src={stop.imageUrl}
          alt={stop.imageAlt || stop.name}
          title={stop.name}
          subtitle={stop.shelter || stop.experienceStory || stop.note}
          formattedCoords={formattedCoords}
          credit={stop.imageCredit}
        />
      )}
    </>
  );
}
