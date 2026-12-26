'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import ChartSelect from '@/components/shared/ChartSelect';
import type { AnchorageNoteRecord } from '@/types/planner';

export interface CorridorNoteLegOption {
  legNumber: number;
  corridorId: string;
  fromNodeId: string;
  toNodeId: string;
  label: string;
}

export interface VoyageCorridorNotesPanelProps {
  voyageId: string;
  legs: CorridorNoteLegOption[];
}

function formatNoteDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

/**
 * Filters corridor/anchorage notes for a selected leg without allowing
 * cross-voyage corridor notes (which carry their source voyage's legNumber)
 * to bleed into an unrelated leg with the same legNumber in the active voyage.
 */
export function filterCorridorNotesForLeg(
  notes: AnchorageNoteRecord[],
  filterLeg: string,
  voyageId: string,
  legByNumber: ReadonlyMap<number, CorridorNoteLegOption>,
  legByCorridorId: ReadonlyMap<string, CorridorNoteLegOption>
): AnchorageNoteRecord[] {
  if (filterLeg === 'all') return notes;
  const targetNum = Number(filterLeg);
  const targetLeg = legByNumber.get(targetNum);
  return notes.filter((n) => {
    if (targetLeg?.corridorId && n.corridorId === targetLeg.corridorId) {
      return true;
    }
    if (n.corridorId && legByCorridorId.has(n.corridorId)) {
      return false;
    }
    return n.voyageId === voyageId && n.legNumber === targetNum;
  });
}

export default function VoyageCorridorNotesPanel({
  voyageId,
  legs,
}: VoyageCorridorNotesPanelProps) {
  const { crew, openAuthModal } = useCrew();
  const [notes, setNotes] = useState<AnchorageNoteRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterLeg, setFilterLeg] = useState<string>('all');
  const [selectedLegNumber, setSelectedLegNumber] = useState<number>(
    legs[0]?.legNumber ?? 1
  );
  const [noteBody, setNoteBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  const corridorIdsKey = useMemo(() => {
    const unique = Array.from(
      new Set(
        legs
          .map((l) => l.corridorId?.trim())
          .filter((id): id is string => Boolean(id))
      )
    ).slice(0, 30);
    return unique.join(',');
  }, [legs]);

  const activeKey = `${voyageId}::${corridorIdsKey}`;
  const activeKeyRef = useRef(activeKey);
  const sessionEpochRef = useRef(0);
  if (activeKeyRef.current !== activeKey) {
    activeKeyRef.current = activeKey;
    sessionEpochRef.current += 1;
  }
  const fetchSeqRef = useRef(0);

  const firstLegNumberRef = useRef<number>(legs[0]?.legNumber ?? 1);
  firstLegNumberRef.current = legs[0]?.legNumber ?? 1;

  useEffect(() => {
    fetchSeqRef.current += 1;
    setFilterLeg('all');
    setSelectedLegNumber(firstLegNumberRef.current);
    setFeedback(null);
    setNotes([]);
    setSubmitting(false);
    setDeletingId(null);
  }, [voyageId, corridorIdsKey]);

  useEffect(() => {
    if (legs.length === 0) return;
    setSelectedLegNumber((prev) =>
      legs.some((l) => l.legNumber === prev) ? prev : legs[0].legNumber
    );
  }, [legs]);

  const fetchNotes = useCallback(
    async (signal?: AbortSignal) => {
      if (!voyageId) {
        setLoading(false);
        return;
      }
      const requestKey = `${voyageId}::${corridorIdsKey}`;
      const requestEpoch = sessionEpochRef.current;
      const seq = ++fetchSeqRef.current;
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set('voyageId', voyageId);
        if (corridorIdsKey) {
          params.set('corridorIds', corridorIdsKey);
        }
        const res = await fetch(`/api/passages/notes?${params.toString()}`, {
          cache: 'no-store',
          signal,
        });
        if (
          !res.ok ||
          signal?.aborted ||
          activeKeyRef.current !== requestKey ||
          sessionEpochRef.current !== requestEpoch ||
          fetchSeqRef.current !== seq
        ) {
          return;
        }
        const data = (await res.json()) as {
          success?: boolean;
          notes?: AnchorageNoteRecord[];
        };
        if (
          !signal?.aborted &&
          activeKeyRef.current === requestKey &&
          sessionEpochRef.current === requestEpoch &&
          fetchSeqRef.current === seq &&
          data.success &&
          Array.isArray(data.notes)
        ) {
          setNotes(data.notes);
        }
      } catch {
        // Ignore abort / transient offline fetch errors
      } finally {
        if (
          !signal?.aborted &&
          activeKeyRef.current === requestKey &&
          sessionEpochRef.current === requestEpoch &&
          fetchSeqRef.current === seq
        ) {
          setLoading(false);
        }
      }
    },
    [voyageId, corridorIdsKey]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchNotes(controller.signal);
    return () => controller.abort();
  }, [fetchNotes]);

  const legByNumber = useMemo(() => {
    const map = new Map<number, CorridorNoteLegOption>();
    for (const leg of legs) {
      map.set(leg.legNumber, leg);
    }
    return map;
  }, [legs]);

  const legByCorridorId = useMemo(() => {
    const map = new Map<string, CorridorNoteLegOption>();
    for (const leg of legs) {
      if (leg.corridorId && !map.has(leg.corridorId)) {
        map.set(leg.corridorId, leg);
      }
    }
    return map;
  }, [legs]);

  const visibleNotes = useMemo(
    () =>
      filterCorridorNotesForLeg(
        notes,
        filterLeg,
        voyageId,
        legByNumber,
        legByCorridorId
      ),
    [notes, filterLeg, voyageId, legByNumber, legByCorridorId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: 'Sign in with your crew handle to share anchorage and corridor tips.',
      });
      return;
    }

    const trimmed = noteBody.trim();
    if (trimmed.length < 2) {
      setFeedback({
        kind: 'error',
        text: 'Please write at least 2 characters for your crew note.',
      });
      return;
    }

    const targetLeg = legByNumber.get(selectedLegNumber) ?? legs[0];
    if (!targetLeg) return;

    const requestKey = activeKeyRef.current;
    const requestEpoch = sessionEpochRef.current;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/passages/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voyageId,
          corridorId: targetLeg.corridorId,
          anchorageId: targetLeg.toNodeId,
          legNumber: targetLeg.legNumber,
          body: trimmed,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        note?: AnchorageNoteRecord;
        message?: string;
      };
      if (
        activeKeyRef.current !== requestKey ||
        sessionEpochRef.current !== requestEpoch
      ) {
        return;
      }
      if (!res.ok || !data.success || !data.note) {
        setFeedback({
          kind: 'error',
          text: data.message || 'Could not post crew note right now.',
        });
        return;
      }
      setNotes((prev) => [data.note!, ...prev.filter((n) => n.id !== data.note!.id)]);
      setNoteBody('');
      setFeedback({
        kind: 'ok',
        text: `Posted crew note on Leg ${targetLeg.legNumber}.`,
      });
    } catch {
      if (
        activeKeyRef.current === requestKey &&
        sessionEpochRef.current === requestEpoch
      ) {
        setFeedback({
          kind: 'error',
          text: 'Network error posting note. Please try again.',
        });
      }
    } finally {
      if (
        activeKeyRef.current === requestKey &&
        sessionEpochRef.current === requestEpoch
      ) {
        setSubmitting(false);
      }
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!crew) return;
    const requestKey = activeKeyRef.current;
    const requestEpoch = sessionEpochRef.current;
    setDeletingId(noteId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/passages/notes/${encodeURIComponent(noteId)}`, {
        method: 'DELETE',
      });
      if (
        activeKeyRef.current !== requestKey ||
        sessionEpochRef.current !== requestEpoch
      ) {
        return;
      }
      if (res.ok) {
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
        setFeedback({ kind: 'ok', text: 'Deleted crew note.' });
      } else {
        const data = (await res.json().catch(() => null)) as { message?: string } | null;
        if (
          activeKeyRef.current !== requestKey ||
          sessionEpochRef.current !== requestEpoch
        ) {
          return;
        }
        setFeedback({
          kind: 'error',
          text: data?.message || 'Unable to delete note right now.',
        });
      }
    } catch {
      if (
        activeKeyRef.current === requestKey &&
        sessionEpochRef.current === requestEpoch
      ) {
        setFeedback({ kind: 'error', text: 'Network error deleting note.' });
      }
    } finally {
      if (
        activeKeyRef.current === requestKey &&
        sessionEpochRef.current === requestEpoch
      ) {
        setDeletingId((prev) => (prev === noteId ? null : prev));
      }
    }
  };

  return (
    <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D4D7C5] pb-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            CREW CORRIDOR &amp; ANCHORAGE NOTES ({notes.length})
          </p>
          <p className="text-xs text-[#2D4E5E] mt-0.5">
            Share harbor tips, anchoring depth notes, provisioning spots, and flight connections across every leg of this voyage.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {loading && (
            <span className="font-mono text-[10px] text-[#53717F]" aria-live="polite">
              Syncing notes…
            </span>
          )}
          {legs.length > 1 && (
            <div className="w-44">
              <label htmlFor={`corridor-notes-filter-${voyageId}`} className="sr-only">
                Filter crew notes by leg
              </label>
              <ChartSelect
                id={`corridor-notes-filter-${voyageId}`}
                aria-label="Filter crew notes by leg"
                selectSize="sm"
                active={filterLeg !== 'all'}
                value={filterLeg}
                onChange={(e) => setFilterLeg(e.target.value)}
              >
                <option value="all">All Legs ({notes.length})</option>
                {legs.map((leg) => (
                  <option key={`${leg.legNumber}-${leg.corridorId}`} value={String(leg.legNumber)}>
                    Leg {String(leg.legNumber).padStart(2, '0')} · {leg.label}
                  </option>
                ))}
              </ChartSelect>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            feedback.kind === 'error'
              ? 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#9B2F12]'
              : 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#11523E]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Notes Composer */}
      {crew ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/75 p-3.5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4 min-w-0">
              <label
                htmlFor={`corridor-note-leg-${voyageId}`}
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
              >
                Leg / Corridor
              </label>
              <ChartSelect
                id={`corridor-note-leg-${voyageId}`}
                selectSize="sm"
                value={selectedLegNumber}
                onChange={(e) => setSelectedLegNumber(Number(e.target.value))}
              >
                {legs.map((leg) => (
                  <option key={`${leg.legNumber}-${leg.corridorId}`} value={leg.legNumber}>
                    Leg {String(leg.legNumber).padStart(2, '0')} · {leg.label}
                  </option>
                ))}
              </ChartSelect>
            </div>

            <div className="sm:col-span-6 min-w-0">
              <label
                htmlFor={`corridor-note-body-${voyageId}`}
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] mb-1"
              >
                Anchorage or Passage Note (as @{crew.handle})
              </label>
              <input
                id={`corridor-note-body-${voyageId}`}
                type="text"
                minLength={2}
                maxLength={360}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="e.g. Great holding in 25 ft sand; customs dock closes at 16:00…"
                className="w-full rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F]/75 focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting || noteBody.trim().length < 2}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full bg-[#09384E] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#FAFBF4] hover:bg-[#1B576E] transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <Send className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                <span>{submitting ? 'Posting…' : 'Post'}</span>
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/75 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#2D4E5E] min-w-0">
            <MessageSquare className="h-4 w-4 text-[#8C6B2C] shrink-0" aria-hidden="true" />
            <span>Sign in with your crew handle to post anchorage intel and corridor notes.</span>
          </div>
          <button
            type="button"
            onClick={() =>
              openAuthModal({
                mode: 'login',
                reason: 'Sign in with your crew account to share anchorage and corridor notes.',
              })
            }
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#B08B4B] bg-[#FAFBF4] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#09384E] hover:bg-[#E3F0F0] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
            <span>Sign In to Post Note</span>
          </button>
        </div>
      )}

      {/* Notes Thread */}
      {visibleNotes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D4D7C5] bg-[#F2F4E7]/40 px-4 py-6 text-center">
          <MessageSquare className="h-5 w-5 text-[#8C6B2C] mx-auto mb-1.5" aria-hidden="true" />
          <p className="text-xs font-semibold text-[#09384E]">
            No corridor notes logged yet for this selection.
          </p>
          <p className="text-[11px] text-[#53717F] mt-0.5">
            Drop an anchorage tip, fuel dock note, or airport transfer idea above.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5" aria-label="Crew corridor and anchorage notes">
          {visibleNotes.map((note) => {
            const matchedLeg =
              (note.corridorId ? legByCorridorId.get(note.corridorId) : undefined) ??
              legByNumber.get(note.legNumber);
            const canDelete = Boolean(
              crew && (crew.id === note.crewId || crew.isSkipper)
            );

            return (
              <li
                key={note.id}
                className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/55 px-3.5 py-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: note.authorAvatarColor || '#1B576E' }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-bold text-[#09384E]">
                      {note.authorDisplayName}
                    </span>
                    <span className="font-mono text-[10px] text-[#53717F]">
                      @{note.authorHandle}
                    </span>
                    {note.authorIsSkipper && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#C39F58] bg-[#09384E] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#C39F58]">
                        <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Skipper</span>
                      </span>
                    )}
                    <span className="rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1B576E] tabular-nums">
                      Leg {String(matchedLeg?.legNumber ?? note.legNumber).padStart(2, '0')}
                      {matchedLeg ? ` · ${matchedLeg.label}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                      {formatNoteDate(note.createdAt)}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        disabled={deletingId === note.id}
                        onClick={() => void handleDelete(note.id)}
                        aria-label={`Delete note by ${note.authorDisplayName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] text-[#53717F] hover:border-[#D84F29] hover:text-[#D84F29] transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-[#2D4E5E] leading-relaxed">
                  {note.body}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
