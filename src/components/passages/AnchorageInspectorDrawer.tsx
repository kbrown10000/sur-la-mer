'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  Compass,
  Copy,
  Droplets,
  Expand,
  FileWarning,
  Flag,
  Fuel,
  Globe,
  Heart,
  LifeBuoy,
  MapPin,
  MessageSquare,
  MinusCircle,
  Mountain,
  PlusCircle,
  Radio,
  Send,
  Shield,
  Ship,
  ShoppingBag,
  Signal,
  Trash2,
  Utensils,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import SurLaMerFitBadge from '@/components/shared/SurLaMerFitBadge';
import AnchoragePhotoLightbox, {
  normalizePhotoCredit,
} from '@/components/shared/AnchoragePhotoLightbox';
import {
  extractBottomLabel,
  inferAnchorageProfile,
} from '@/lib/anchorage-suitability';
import { formatShortDate } from '@/lib/passage-planner';
import type {
  AnchorageProfile,
  DinghyLandingType,
  MooringPolicy,
} from '@/types/anchorage-profile';
import type {
  AnchorageNoteRecord,
  AnchorageVoteSummary,
  PlannerAnchorage,
} from '@/types/planner';

export interface AnchorageInspectorDrawerProps {
  stop: PlannerAnchorage;
  isInRoute: boolean;
  isStartStop: boolean;
  isEndStop: boolean;
  canRemoveFromRoute: boolean;
  voteSummary: AnchorageVoteSummary;
  isVoting: boolean;
  notes: AnchorageNoteRecord[];
  canView3DCove: boolean;
  is3DCoveActive: boolean;
  onToggle3DCove: () => void;
  onToggleInRoute: (stopId: string) => void;
  onSetPointA: (stopId: string) => void;
  onSetPointB: (stopId: string) => void;
  onToggleVote: (stopId: string) => void;
  onPostNote: (
    stopId: string,
    body: string,
    onSuccess?: () => void
  ) => Promise<boolean>;
  onDeleteNote: (noteId: string, stopId: string) => Promise<void>;
  onDeleteCustomPin: (pinId: string) => Promise<void>;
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

function formatServiceValue(val?: boolean | string): string | null {
  if (val === undefined || val === false) return null;
  if (val === true) return 'Available';
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export default function AnchorageInspectorDrawer({
  stop,
  isInRoute,
  isStartStop,
  isEndStop,
  canRemoveFromRoute,
  voteSummary,
  isVoting,
  notes,
  canView3DCove,
  is3DCoveActive,
  onToggle3DCove,
  onToggleInRoute,
  onSetPointA,
  onSetPointB,
  onToggleVote,
  onPostNote,
  onDeleteNote,
  onDeleteCustomPin,
  onClose,
}: AnchorageInspectorDrawerProps) {
  const { crew } = useCrew();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [copiedCoords, setCopiedCoords] = useState(false);
  const [noteBody, setNoteBody] = useState('');
  const [postingNote, setPostingNote] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const [deletingPin, setDeletingPin] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const profile = useMemo(() => inferAnchorageProfile(stop), [stop]);
  const isOffshoreWaypoint = profile === 'offshore-waypoint';
  const bottomLabel = useMemo(
    () => extractBottomLabel(stop.holding, stop.bottomType),
    [stop.holding, stop.bottomType]
  );
  const cleanCredit = useMemo(
    () => normalizePhotoCredit(stop.imageCredit),
    [stop.imageCredit]
  );

  const hasPhoto = Boolean(
    typeof stop.imageUrl === 'string' &&
      stop.imageUrl.startsWith('/images/') &&
      !stop.imageUrl.includes('..') &&
      !stop.imageUrl.includes('\\') &&
      stop.photoFallback !== '3D_COVE_FALLBACK'
  );

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const canDeletePin =
    stop.tier === 'custom' &&
    Boolean(crew && (crew.isSkipper || crew.id === stop.createdByCrewId));

  const handleCopyCoords = async () => {
    try {
      await navigator.clipboard.writeText(stop.formattedCoords);
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteBody.trim();
    if (trimmed.length < 2) return;
    setPostingNote(true);
    try {
      const ok = await onPostNote(stop.id, trimmed, () => {
        setNoteBody('');
      });
      if (ok) {
        setNoteBody('');
      }
    } finally {
      setPostingNote(false);
    }
  };

  const handleRemoveNote = async (noteId: string) => {
    setDeletingNoteId(noteId);
    try {
      await onDeleteNote(noteId, stop.id);
    } finally {
      setDeletingNoteId(null);
    }
  };

  const handleRemovePin = async () => {
    if (!canDeletePin) return;
    setDeletingPin(true);
    try {
      await onDeleteCustomPin(stop.id);
    } finally {
      setDeletingPin(false);
    }
  };

  const tierLabel = stop.isFamilyDestination
    ? 'Special Family Destination'
    : stop.tier === 'custom'
      ? 'Crew Custom Pin'
      : stop.anchorageProfile
        ? PROFILE_LABELS[stop.anchorageProfile]
        : isOffshoreWaypoint
          ? PROFILE_LABELS['offshore-waypoint']
          : stop.tier === 'featured'
            ? stop.kind === 'harbor'
              ? 'Featured Harbor'
              : 'Featured Anchorage'
            : PROFILE_LABELS[profile];

  // Compute primary depth cell display with optional MHW tide readout
  const baseDepthFt = stop.controllingDepthMlwFt ?? stop.depthFt;
  const hasControllingBar =
    stop.controllingDepthMlwFt !== undefined &&
    stop.depthFt !== undefined &&
    stop.controllingDepthMlwFt !== stop.depthFt;
  const mhwDepthFt =
    baseDepthFt !== undefined && stop.tidalRangeFt && stop.tidalRangeFt > 0
      ? Number((baseDepthFt + stop.tidalRangeFt).toFixed(1))
      : null;

  // Stay / Swing cell copy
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

  return (
    <>
      <div
        role="region"
        aria-label={`Anchorage details for ${stop.name}`}
        className={`border rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3.5 ${
          stop.isFamilyDestination
            ? 'bg-[#FFFDF9] border-[#BE185D]/45 ring-1 ring-[#C39F58]/30'
            : 'bg-[#FAFBF4] border-[#C8B484]'
        }`}
      >
        {/* Top Slide-Over Navigation Bar */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#D4D7C5]">
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#09384E] bg-[#09384E] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] shadow-sm transition-colors hover:bg-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Back to Stop Ledger</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close stop inspector"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Header */}
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`font-mono text-[10px] font-bold uppercase tracking-[0.16em] ${
                stop.isFamilyDestination ? 'text-[#BE185D]' : 'text-[#8C6B2C]'
              }`}
            >
              {tierLabel} &middot;{' '}
              <span className="tabular-nums">{stop.milepostNM} NM</span>
            </span>
            {stop.isFamilyDestination && (
              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#BE185D] text-[#FAFBF4]">
                <Heart className="w-2.5 h-2.5 fill-current shrink-0" aria-hidden="true" />
                <span>Family Stop</span>
              </span>
            )}
            {stop.isDeparturePort && (
              <span className="font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#09384E] text-[#FAFBF4]">
                Departure Port
              </span>
            )}
            {stop.isBonusSideTrip && (
              <span className="font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#C39F58]/25 text-[#8C6B2C]">
                Bonus Side Trip
              </span>
            )}
            {stop.vibeBadge && !isOffshoreWaypoint && (
              <span className="font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#E3F0F0] text-[#1B576E]">
                {stop.vibeBadge}
              </span>
            )}
          </div>

          <h3 className="font-serif text-xl font-bold text-[#09384E] leading-tight">
            {stop.name}
          </h3>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#53717F]">
            <span>
              {stop.zoneLabel} &middot; {stop.country}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#1B576E] tabular-nums">
              <MapPin className="w-3 h-3 text-[#8C6B2C]" aria-hidden="true" />
              {stop.formattedCoords}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCoords()}
              className="inline-flex items-center gap-1 rounded font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E] hover:text-[#09384E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] cursor-pointer"
            >
              {copiedCoords ? (
                <>
                  <Check className="w-3 h-3 text-[#1B7A5E]" aria-hidden="true" />
                  <span className="text-[#1B7A5E]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>Copy Coords</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Primary Route & Vote Action Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={isInRoute && !canRemoveFromRoute}
            onClick={() => onToggleInRoute(stop.id)}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-full font-bold text-xs uppercase tracking-[0.1em] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              isInRoute
                ? 'bg-[#09384E] text-[#FAFBF4] hover:bg-[#1B576E]'
                : 'bg-[#D84F29] hover:bg-[#BD3F1D] text-white shadow-sm'
            }`}
          >
            {isInRoute ? (
              <>
                <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{canRemoveFromRoute ? 'Remove from Route' : 'In Route (Endpoint)'}</span>
              </>
            ) : (
              <>
                <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Include in Route</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isStartStop}
            onClick={() => onSetPointA(stop.id)}
            className={`min-h-[36px] px-3 py-1.5 rounded-full font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1 cursor-pointer ${
              isStartStop
                ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4] shadow-sm disabled:opacity-100'
                : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0] disabled:opacity-60'
            }`}
          >
            <Flag
              className={`w-3 h-3 ${isStartStop ? 'text-[#E5CC8F]' : 'text-[#1B7A5E]'}`}
              aria-hidden="true"
            />
            <span>{isStartStop ? 'Point A' : 'Set as Point A'}</span>
          </button>

          <button
            type="button"
            disabled={isEndStop}
            onClick={() => onSetPointB(stop.id)}
            className={`min-h-[36px] px-3 py-1.5 rounded-full font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1 cursor-pointer ${
              isEndStop
                ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4] shadow-sm disabled:opacity-100'
                : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#E3F0F0] disabled:opacity-60'
            }`}
          >
            <Flag
              className={`w-3 h-3 ${isEndStop ? 'text-[#E5CC8F]' : 'text-[#D84F29]'}`}
              aria-hidden="true"
            />
            <span>{isEndStop ? 'Point B' : 'Set as Point B'}</span>
          </button>

          <button
            type="button"
            disabled={isVoting}
            onClick={() => onToggleVote(stop.id)}
            aria-pressed={voteSummary.votedByMe}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-full font-mono text-[11px] font-bold tabular-nums border transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              voteSummary.votedByMe
                ? 'bg-[#D84F29] border-[#D84F29] text-[#FAFBF4]'
                : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#2D4E5E] hover:border-[#D84F29]/60 hover:text-[#D84F29]'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                voteSummary.votedByMe ? 'fill-current' : ''
              }`}
              aria-hidden="true"
            />
            <span>{voteSummary.count}</span>
          </button>

          {canView3DCove && !isOffshoreWaypoint && (
            <button
              type="button"
              onClick={onToggle3DCove}
              className={`min-h-[36px] px-3 py-1.5 rounded-full font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                is3DCoveActive
                  ? 'bg-[#09384E] text-[#C39F58] border-[#09384E]'
                  : 'bg-[#FAFBF4] text-[#09384E] border-[#C8B484] hover:bg-[#E3F0F0]'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{is3DCoveActive ? 'Back to Leg Chart' : '3D Cove View'}</span>
            </button>
          )}

          {canDeletePin && (
            <button
              type="button"
              disabled={deletingPin}
              onClick={() => void handleRemovePin()}
              className="min-h-[36px] px-3 py-1.5 rounded-full border border-[#D84F29]/40 bg-[#FAFBF4] hover:bg-[#D84F29]/10 text-[#D84F29] font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{deletingPin ? 'Deleting…' : 'Delete Pin'}</span>
            </button>
          )}
        </div>

        {voteSummary.voterHandles.length > 0 && (
          <p className="font-mono text-[10px] text-[#53717F]">
            Hearted by:{' '}
            {voteSummary.voterHandles.map((h) => `@${h}`).join(', ')}
          </p>
        )}

        {/* Profile-Dispatched Dossier Content (No Tier Gate!) */}
        {isOffshoreWaypoint ? (
          /* Offshore Waypoint: Compact Chart-Only Tactical Telemetry Card */
          <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-4 space-y-3">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              Offshore Routing &amp; GRIB Decision Gate
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] p-2.5">
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F]">
                  Coordinates
                </div>
                <div className="font-mono text-xs font-bold text-[#09384E] tabular-nums mt-0.5">
                  {stop.formattedCoords}
                </div>
              </div>
              <div className="rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] p-2.5">
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F]">
                  Leg Milepost
                </div>
                <div className="font-mono text-xs font-bold text-[#09384E] tabular-nums mt-0.5">
                  {stop.milepostNM} NM
                </div>
              </div>
              <div className="rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] p-2.5">
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F]">
                  Offshore Depth
                </div>
                <div className="font-mono text-xs font-bold text-[#09384E] tabular-nums mt-0.5">
                  {stop.depthFt ? `${stop.depthFt} ft` : '>2,500 m · Pelagic'}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#E3F0F0]/75 border border-[#CBE3E6] px-3 py-2.5 text-xs text-[#09384E] leading-relaxed">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E] mr-1.5">
                GRIB / Weather Routing Note:
              </span>
              {stop.skipperTip ||
                stop.subtitle ||
                'Open-ocean routing gate — verify synoptic GRIBs, trough timing, and landfall angle before committing.'}
            </div>

            {stop.createdByHandle && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FAFBF4] border border-[#C8B484] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#8C6B2C]">
                Pinned by @{stop.createdByHandle}
              </span>
            )}
          </div>
        ) : (
          /* Physical Anchorage / Harbor / Mooring / Marina Profiles */
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
            {/* Left Media Column — Single-WebGL Discipline (toggles LegRouteMap 3D viewport above) */}
            <div className="md:col-span-5 space-y-2">
              {canView3DCove && (
                <div
                  className="inline-flex items-center rounded-full border border-[#D4D7C5] bg-[#F2F4E7] p-0.5"
                  role="group"
                  aria-label="Cove media view mode"
                >
                  <button
                    type="button"
                    aria-pressed={!is3DCoveActive}
                    onClick={() => {
                      if (is3DCoveActive) onToggle3DCove();
                    }}
                    className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      !is3DCoveActive
                        ? 'bg-[#09384E] text-[#FAFBF4]'
                        : 'text-[#2D4E5E] hover:text-[#09384E]'
                    }`}
                  >
                    {hasPhoto ? (
                      <>
                        <Camera className="w-3 h-3" aria-hidden="true" />
                        <span>Photo</span>
                      </>
                    ) : (
                      <>
                        <Compass className="w-3 h-3" aria-hidden="true" />
                        <span>Leg Chart</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-pressed={is3DCoveActive}
                    onClick={() => {
                      if (!is3DCoveActive) onToggle3DCove();
                    }}
                    className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      is3DCoveActive
                        ? 'bg-[#09384E] text-[#C39F58]'
                        : 'text-[#2D4E5E] hover:text-[#09384E]'
                    }`}
                  >
                    <Globe className="w-3 h-3" aria-hidden="true" />
                    <span>3D Satellite</span>
                  </button>
                </div>
              )}

              {hasPhoto && stop.imageUrl ? (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label={`Expand photograph of ${stop.name}`}
                    className="group relative block w-full rounded-xl overflow-hidden border border-[#D4D7C5] bg-[#09384E] aspect-[16/10] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                  >
                    <img
                      src={stop.imageUrl}
                      alt={stop.imageAlt || stop.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-[#05202E]/35 via-[#05202E]/15 to-transparent"
                      aria-hidden="true"
                    />
                    <span
                      className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FAFBF4]/40 bg-[#09384E]/80 text-[#FAFBF4] backdrop-blur-sm transition-colors group-hover:border-[#C39F58] group-hover:bg-[#09384E]"
                      aria-hidden="true"
                    >
                      <Expand className="w-3.5 h-3.5" />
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
                  <div className="relative flex flex-col justify-between rounded-xl border border-[#D4D7C5] bg-[#E3F0F0] chart-grid-bg aspect-[16/10] p-4 overflow-hidden">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                        3D Satellite Cove
                      </span>
                      <Mountain
                        className="w-4 h-4 text-[#1B576E] shrink-0"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="space-y-1">
                      <p className="font-serif text-base font-bold text-[#09384E] leading-tight">
                        {stop.shortName}
                      </p>
                      <p className="font-mono text-[11px] text-[#1B576E] tabular-nums">
                        {stop.formattedCoords}
                      </p>
                    </div>

                    {canView3DCove && (
                      <button
                        type="button"
                        onClick={onToggle3DCove}
                        className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                          is3DCoveActive
                            ? 'bg-[#09384E] text-[#C39F58]'
                            : 'bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4]'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {is3DCoveActive
                            ? '3D Cove Active Above'
                            : 'Open 3D Cove Above'}
                        </span>
                      </button>
                    )}
                  </div>
                  <p className="font-mono text-[10px] text-[#53717F]">
                    3D Satellite Cove View &middot; Esri Imagery + AWS Terrarium
                  </p>
                </div>
              )}

              {stop.createdByHandle && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F4E7] border border-[#C8B484] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#8C6B2C]">
                  Pinned by @{stop.createdByHandle}
                </span>
              )}
            </div>

            {/* Right Telemetry & Scale-Appropriate Pilotage Column */}
            <div className="md:col-span-7 space-y-3 min-w-0">
              {/* 4-Cell Hydrographic Telemetry Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] p-2">
                  <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F] flex items-center gap-1">
                    <Anchor className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
                    <span>{hasControllingBar ? 'Bar / Depth' : 'Depth'}</span>
                  </div>
                  <div className="font-mono text-xs font-bold text-[#09384E] tabular-nums mt-0.5">
                    {baseDepthFt !== undefined ? `${baseDepthFt} ft MLW` : 'Charted'}
                  </div>
                  {(mhwDepthFt !== null ||
                    (hasControllingBar && stop.depthFt !== undefined)) && (
                    <div className="font-mono text-[9px] text-[#53717F] tabular-nums">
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

                <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] p-2">
                  <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F] flex items-center gap-1">
                    <Radio className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
                    <span>VHF</span>
                  </div>
                  <div className="font-mono text-xs font-bold text-[#09384E] tabular-nums mt-0.5 truncate">
                    {stop.vhfChannel || 'Ch 16'}
                  </div>
                </div>

                <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] p-2">
                  <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F] flex items-center gap-1">
                    <Waves className="w-3 h-3 text-[#1B7A5E]" aria-hidden="true" />
                    <span>Bottom</span>
                  </div>
                  <div
                    className="text-[11px] font-bold text-[#09384E] mt-0.5 truncate"
                    title={stop.holding || bottomLabel}
                  >
                    {bottomLabel}
                  </div>
                </div>

                <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] p-2">
                  <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F] flex items-center gap-1">
                    <Compass className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
                    <span>Stay / Swing</span>
                  </div>
                  <div className="font-mono text-[11px] font-bold text-[#09384E] mt-0.5 truncate tabular-nums">
                    {stayValue}
                  </div>
                  {staySubLabel && (
                    <div className="font-mono text-[9px] text-[#53717F] truncate">
                      {staySubLabel}
                    </div>
                  )}
                </div>
              </div>

              {/* Live S/V Sur La Mer Vessel-Fit Engine Readout */}
              <SurLaMerFitBadge input={stop} />

              {/* Wind / Swell Protection & Seabed/Mooring Block */}
              {(stop.shelterQuality ||
                stop.protectedFrom ||
                stop.exposedTo ||
                stop.mooringPolicy ||
                (stop.holding && stop.mooringPolicy !== 'mooring-only')) && (
                <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-3 space-y-1.5 text-xs text-[#2D4E5E]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] inline-flex items-center gap-1">
                      <Wind className="w-3 h-3" aria-hidden="true" />
                      <span>Shelter &amp; Berthing</span>
                    </span>
                    {stop.mooringPolicy && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#1B576E]/30 bg-[#E3F0F0] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#09384E]">
                        <LifeBuoy className="w-2.5 h-2.5" aria-hidden="true" />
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

                  {stop.shelterQuality && (
                    <p className="leading-relaxed">
                      <strong className="text-[#09384E]">Shelter:</strong>{' '}
                      {stop.shelterQuality}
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

              {/* Dinghy & Shore Landing Block (Visible on BOTH Featured and Light Stops!) */}
              {showDinghySection && (
                <div className="rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] p-3 space-y-1.5 text-xs text-[#2D4E5E]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E] inline-flex items-center gap-1.5">
                      <Ship className="w-3.5 h-3.5" aria-hidden="true" />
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
                          <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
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

              {/* Profile-Appropriate Shore Services Reality Strip */}
              {stop.anchorageProfile === 'wild-cove' ? (
                <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] px-3 py-2 text-xs text-[#2D4E5E] flex items-start gap-2">
                  <Shield className="w-3.5 h-3.5 text-[#8C6B2C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C] mr-1.5">
                      Shore Reality:
                    </span>
                    <span className="text-[#09384E]">
                      Self-sufficient hook &mdash; no shore services
                      {wildCoveShoreSummary
                        ? ` (${wildCoveShoreSummary})`
                        : ''}
                      .
                    </span>
                  </div>
                </div>
              ) : (
                hasStructuredShoreServices && (
                  <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-3 space-y-2 text-xs text-[#2D4E5E]">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                      Shore Services Reality
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {shoreWater && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                          <Droplets className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
                          <span>Water: {shoreWater}</span>
                        </span>
                      )}
                      {shoreFuel && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                          <Fuel className="w-3 h-3 text-[#8C6B2C]" aria-hidden="true" />
                          <span>Fuel: {shoreFuel}</span>
                        </span>
                      )}
                      {shoreGroceries && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                          <ShoppingBag className="w-3 h-3 text-[#1B7A5E]" aria-hidden="true" />
                          <span>Groceries: {shoreGroceries}</span>
                        </span>
                      )}
                      {shoreTrash && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                          <span>{shoreTrash}</span>
                        </span>
                      )}
                      {shoreCell && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] text-[#09384E]">
                          <Signal className="w-3 h-3 text-[#1B576E]" aria-hidden="true" />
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

              {/* Permits / MPA / Restrictions Callout (1px hairline rule) */}
              {stop.permitOrRestriction && (
                <div
                  className={`rounded-xl border px-3 py-2.5 text-xs flex items-start gap-2 ${
                    isStrictRestriction
                      ? 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#09384E]'
                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E]'
                  }`}
                >
                  <FileWarning
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      isStrictRestriction ? 'text-[#D84F29]' : 'text-[#8C6B2C]'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <span
                      className={`font-mono text-[10px] font-bold uppercase tracking-wider mr-1.5 ${
                        isStrictRestriction ? 'text-[#BD3F1D]' : 'text-[#8C6B2C]'
                      }`}
                    >
                      Permits &amp; Rules:
                    </span>
                    <span className="leading-relaxed">{stop.permitOrRestriction}</span>
                  </div>
                </div>
              )}

              {/* Experience Narrative or Subtitle */}
              {(stop.experienceStory || stop.subtitle) && (
                <p className="text-xs text-[#2D4E5E] leading-relaxed">
                  {stop.experienceStory || stop.subtitle}
                </p>
              )}

              {/* Ashore Highlights */}
              {stop.thingsToDo && stop.thingsToDo.length > 0 && (
                <div className="space-y-1">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C]">
                    Ashore Highlights
                  </p>
                  <ul className="space-y-1 text-xs text-[#2D4E5E]">
                    {stop.thingsToDo.slice(0, 3).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-[#C39F58] font-bold" aria-hidden="true">
                          &bull;
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Local Food & Drink */}
              {stop.localFoodDrink && (
                <p className="text-xs text-[#2D4E5E] flex items-start gap-1.5">
                  <Utensils
                    className="w-3.5 h-3.5 text-[#8C6B2C] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{stop.localFoodDrink}</span>
                </p>
              )}

              {/* Skipper Tip */}
              {stop.skipperTip && (
                <div className="rounded-xl bg-[#E3F0F0]/75 border border-[#CBE3E6] px-3 py-2 text-xs text-[#09384E] leading-relaxed">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E] mr-1.5">
                    Skipper Tip:
                  </span>
                  {stop.skipperTip}
                </div>
              )}

              {stop.portSlug && (
                <Link
                  href={`/ports/${stop.portSlug}`}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1B576E] hover:text-[#D84F29] transition-colors"
                >
                  <span>Open Full Port Dossier</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Crew Notes & Tips Mini-Thread */}
        <div className="pt-3 border-t border-[#D4D7C5] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                Crew Notes &amp; Tips ({notes.length})
              </span>
            </div>
            <span className="font-mono text-[10px] text-[#53717F]">
              {isOffshoreWaypoint
                ? 'Shared across all crew on this waypoint'
                : 'Shared across all crew on this harbor'}
            </span>
          </div>

          {notes.length > 0 ? (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {notes.map((n) => {
                const canDelete = Boolean(
                  crew && (crew.isSkipper || crew.id === n.crewId)
                );
                const dateLabel = formatShortDate(new Date(n.createdAt));
                return (
                  <div
                    key={n.id}
                    className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] px-3 py-2 flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: n.authorAvatarColor || '#1B576E',
                          }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-bold text-[#09384E]">
                          {n.authorDisplayName}
                        </span>
                        <span className="font-mono text-[10px] text-[#53717F]">
                          @{n.authorHandle}
                        </span>
                        {n.authorIsSkipper && (
                          <span className="font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#09384E] text-[#C39F58]">
                            Skipper
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                          &middot; {dateLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[#2D4E5E] leading-relaxed break-words">
                        {n.body}
                      </p>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        disabled={deletingNoteId === n.id}
                        onClick={() => void handleRemoveNote(n.id)}
                        aria-label="Delete note"
                        className="p-1 rounded text-[#53717F] hover:text-[#D84F29] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#53717F] italic">
              {isOffshoreWaypoint
                ? 'No crew tips here yet — drop a GRIB timing note, trough strategy, or routing tip!'
                : 'No crew tips here yet — drop a holding note, shore landing tip, or swell warning!'}
            </p>
          )}

          <form onSubmit={handleNoteSubmit} className="flex items-center gap-2">
            <input
              type="text"
              aria-label={`Add a crew tip or note for ${stop.shortName}`}
              minLength={2}
              maxLength={360}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder={
                crew
                  ? isOffshoreWaypoint
                    ? `Add a weather or routing note for ${stop.shortName}…`
                    : `Add a tip or note for ${stop.shortName}…`
                  : 'Add a crew tip (prompts quick crew sign-in)…'
              }
              className="flex-1 min-w-0 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2 text-xs text-[#09384E] placeholder:text-[#53717F]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 focus:border-[#1B576E]"
            />
            <button
              type="submit"
              disabled={postingNote || noteBody.trim().length < 2}
              className="min-h-[36px] px-4 py-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] font-mono text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3 h-3" aria-hidden="true" />
              <span>{postingNote ? 'Posting…' : 'Post'}</span>
            </button>
          </form>
        </div>
      </div>

      {hasPhoto && stop.imageUrl && (
        <AnchoragePhotoLightbox
          isOpen={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
          src={stop.imageUrl}
          alt={stop.imageAlt || stop.name}
          title={stop.name}
          subtitle={stop.experienceStory || stop.subtitle || stop.shelterQuality}
          formattedCoords={stop.formattedCoords}
          credit={stop.imageCredit}
        />
      )}
    </>
  );
}
