'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Compass,
  Copy,
  Flag,
  Heart,
  MapPin,
  MessageSquare,
  MinusCircle,
  Mountain,
  PlusCircle,
  Radio,
  Send,
  Shield,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import { formatShortDate } from '@/lib/passage-planner';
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
    : stop.tier === 'featured'
      ? 'Featured Pilot Stop'
      : stop.tier === 'custom'
        ? 'Crew Custom Pin'
        : stop.kind === 'waypoint'
          ? 'Offshore Waypoint'
          : 'Cruiser Anchorage';

  return (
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
          className="p-1.5 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 cursor-pointer shrink-0"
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
              <Heart className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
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
          {stop.vibeBadge && (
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
              <MinusCircle className="w-3.5 h-3.5" />
              <span>{canRemoveFromRoute ? 'Remove from Route' : 'In Route (Endpoint)'}</span>
            </>
          ) : (
            <>
              <PlusCircle className="w-3.5 h-3.5" />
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
          <Flag className={`w-3 h-3 ${isStartStop ? 'text-[#E5CC8F]' : 'text-[#1B7A5E]'}`} />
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
          <Flag className={`w-3 h-3 ${isEndStop ? 'text-[#E5CC8F]' : 'text-[#D84F29]'}`} />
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
          />
          <span>{voteSummary.count}</span>
        </button>

        {canView3DCove && (
          <button
            type="button"
            onClick={onToggle3DCove}
            className={`min-h-[36px] px-3 py-1.5 rounded-full font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              is3DCoveActive
                ? 'bg-[#09384E] text-[#C39F58] border-[#09384E]'
                : 'bg-[#FAFBF4] text-[#09384E] border-[#C8B484] hover:bg-[#E3F0F0]'
            }`}
          >
            <Mountain className="w-3.5 h-3.5" />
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
            <Trash2 className="w-3.5 h-3.5" />
            <span>{deletingPin ? 'Deleting...' : 'Delete Pin'}</span>
          </button>
        )}
      </div>

      {voteSummary.voterHandles.length > 0 && (
        <p className="font-mono text-[10px] text-[#53717F]">
          Hearted by:{' '}
          {voteSummary.voterHandles.map((h) => `@${h}`).join(', ')}
        </p>
      )}

      {/* Featured Stop or Special Family Destination Rich Pilot Dossier vs. Light/Custom Summary */}
      {stop.tier === 'featured' || stop.isFamilyDestination ? (
        <div className="space-y-3 pt-1">
          {stop.imageUrl && (
            <div className="space-y-1.5">
              <div className="relative rounded-xl overflow-hidden border border-[#D4D7C5] bg-[#09384E] aspect-[16/10]">
                <img
                  src={stop.imageUrl}
                  alt={stop.imageAlt || stop.name}
                  className="w-full h-full object-cover"
                />
              </div>
              {stop.imageCredit && (
                <p className="font-mono text-[9px] text-[#53717F]">
                  Photo: {stop.imageCredit}
                </p>
              )}
            </div>
          )}

          <div className="space-y-3">
            {/* Telemetry Pills */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] p-2">
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F] flex items-center gap-1">
                  <Anchor className="w-3 h-3 text-[#1B576E]" />
                  <span>Depth</span>
                </div>
                <div className="font-mono text-xs font-bold text-[#09384E] tabular-nums mt-0.5">
                  {stop.depthFt ? `${stop.depthFt} ft` : 'Offshore'}
                </div>
              </div>
              <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] p-2">
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F] flex items-center gap-1">
                  <Radio className="w-3 h-3 text-[#1B576E]" />
                  <span>VHF</span>
                </div>
                <div className="font-mono text-xs font-bold text-[#09384E] tabular-nums mt-0.5 truncate">
                  {stop.vhfChannel || 'Ch 16'}
                </div>
              </div>
              <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] p-2">
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F] flex items-center gap-1">
                  <Compass className="w-3 h-3 text-[#1B576E]" />
                  <span>Stay</span>
                </div>
                <div className="font-mono text-xs font-bold text-[#09384E] mt-0.5 truncate">
                  {stop.recommendedStay || '1–2 nights'}
                </div>
              </div>
              <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] p-2">
                <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F] flex items-center gap-1">
                  <Shield className="w-3 h-3 text-[#1B576E]" />
                  <span>Holding</span>
                </div>
                <div className="text-[11px] font-semibold text-[#09384E] mt-0.5 truncate">
                  {stop.holding || 'Sand / Mud'}
                </div>
              </div>
            </div>

            {stop.shelterQuality && (
              <p className="text-xs text-[#2D4E5E] leading-relaxed">
                <strong className="text-[#09384E]">Shelter:</strong>{' '}
                {stop.shelterQuality}
              </p>
            )}

            {stop.experienceStory && (
              <p className="text-xs text-[#2D4E5E] leading-relaxed">
                {stop.experienceStory}
              </p>
            )}

            {stop.thingsToDo && stop.thingsToDo.length > 0 && (
              <div className="space-y-1">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C]">
                  Ashore Highlights
                </p>
                <ul className="space-y-1 text-xs text-[#2D4E5E]">
                  {stop.thingsToDo.slice(0, 3).map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-[#C39F58] font-bold">&bull;</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {stop.localFoodDrink && (
              <p className="text-xs text-[#2D4E5E] flex items-start gap-1.5">
                <Utensils className="w-3.5 h-3.5 text-[#8C6B2C] shrink-0 mt-0.5" />
                <span>{stop.localFoodDrink}</span>
              </p>
            )}

            {stop.skipperTip && (
              <div className="rounded-xl bg-[#E3F0F0]/75 border border-[#CBE3E6] px-3 py-2 text-xs text-[#09384E]">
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
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-[#F2F4E7] border border-[#D4D7C5] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-mono font-bold text-[#09384E] tabular-nums">
              Depth: {stop.depthFt ? `~${stop.depthFt} ft` : 'Offshore / Deep'}
            </span>
            {stop.shelterQuality && (
              <span className="text-[#2D4E5E]">
                <strong className="text-[#09384E]">Shelter:</strong>{' '}
                {stop.shelterQuality}
              </span>
            )}
            {stop.createdByHandle && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FAFBF4] border border-[#C8B484] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#8C6B2C]">
                Pinned by @{stop.createdByHandle}
              </span>
            )}
          </div>
          {stop.subtitle && (
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              {stop.subtitle}
            </p>
          )}
        </div>
      )}

      {/* Crew Notes & Tips Mini-Thread */}
      <div className="pt-3 border-t border-[#D4D7C5] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>
              Crew Notes &amp; Tips ({notes.length})
            </span>
          </div>
          <span className="font-mono text-[10px] text-[#53717F]">
            Shared across all crew on this harbor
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
                        <span className="font-mono text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-[#09384E] text-[#C39F58]">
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
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-[#53717F] italic">
            No crew tips here yet &mdash; drop a holding note, taco stand tip, or swell warning!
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
                ? `Add a tip or note for ${stop.shortName}…`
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
  );
}
