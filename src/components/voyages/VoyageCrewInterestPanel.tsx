'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import type {
  LegParticipationRole,
  LegRegistrationRecord,
  LegRegistrationStatus,
} from '@/types/crew';
import type { VoyageScenario, VoyageTimelineResult } from '@/types/routing';

export interface VoyageCrewInterestPanelProps {
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  isSavedScenario: boolean;
  onRequestSaveScenario: () => void;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function VoyageCrewInterestPanel({
  scenario,
  timeline,
  isSavedScenario,
  onRequestSaveScenario,
}: VoyageCrewInterestPanelProps) {
  const { crew, openAuthModal } = useCrew();
  const isCurated = CURATED_VOYAGE_PRESETS.some((p) => p.id === scenario.id);
  const canPersistRegistrations =
    isCurated || isSavedScenario || UUID_REGEX.test(scenario.id);

  const [registrations, setRegistrations] = useState<LegRegistrationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingLeg, setEditingLeg] = useState<number | null>(null);
  const [status, setStatus] = useState<LegRegistrationStatus>('in');
  const [role, setRole] = useState<LegParticipationRole>('sail_crew');
  const [partySize, setPartySize] = useState<number>(1);
  const [note, setNote] = useState<string>('');
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'saving' | 'ok' | 'error';
    text?: string;
  }>({ kind: 'idle' });

  const fetchRegs = useCallback(async () => {
    if (!canPersistRegistrations) {
      setRegistrations([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `/api/legs/registrations?voyageId=${encodeURIComponent(scenario.id)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.registrations)) {
          setRegistrations(data.registrations);
        }
      }
    } catch {
      // Ignore network/offline errors gracefully
    } finally {
      setLoading(false);
    }
  }, [canPersistRegistrations, scenario.id]);

  useEffect(() => {
    setEditingLeg(null);
    setFeedback({ kind: 'idle' });
    fetchRegs();
  }, [fetchRegs]);

  const regsByLeg = useMemo(() => {
    const map = new Map<number, LegRegistrationRecord[]>();
    for (const reg of registrations) {
      const list = map.get(reg.legNumber) ?? [];
      list.push(reg);
      map.set(reg.legNumber, list);
    }
    return map;
  }, [registrations]);

  const openEditor = (legNumber: number) => {
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: 'Sign in with your crew account to raise your hand for specific legs on this voyage.',
        onAuthenticated: () => {
          setEditingLeg(legNumber);
        },
      });
      return;
    }
    const mine = (regsByLeg.get(legNumber) ?? []).find((r) => r.crewId === crew.id);
    setStatus(mine?.status === 'confirmed' ? 'in' : mine?.status ?? 'in');
    setRole(mine?.participationRole ?? 'sail_crew');
    setPartySize(mine?.partySize ?? 1);
    setNote(mine?.note ?? '');
    setFeedback({ kind: 'idle' });
    setEditingLeg(legNumber);
  };

  const handleSave = async (e: React.FormEvent, legNumber: number, corridorId: string) => {
    e.preventDefault();
    if (!crew) return;
    setFeedback({ kind: 'saving' });
    try {
      const res = await fetch('/api/legs/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voyageId: scenario.id,
          corridorId,
          legNumber,
          status: status === 'confirmed' ? 'in' : status,
          participationRole: role,
          partySize,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          kind: 'error',
          text: data?.message || 'Could not update leg signup.',
        });
        return;
      }
      setFeedback({
        kind: 'ok',
        text: `Signed up for Leg ${legNumber}.`,
      });
      setEditingLeg(null);
      await fetchRegs();
    } catch {
      setFeedback({ kind: 'error', text: 'Network error saving signup.' });
    }
  };

  const handleWithdraw = async (legNumber: number) => {
    if (!crew) return;
    setFeedback({ kind: 'saving' });
    try {
      const res = await fetch(
        `/api/legs/registrations?voyageId=${encodeURIComponent(scenario.id)}&leg=${legNumber}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setFeedback({ kind: 'ok', text: `Withdrew from Leg ${legNumber}.` });
        setEditingLeg(null);
        await fetchRegs();
      } else {
        setFeedback({ kind: 'error', text: 'Unable to remove signup.' });
      }
    } catch {
      setFeedback({ kind: 'error', text: 'Network error removing signup.' });
    }
  };

  if (!canPersistRegistrations) {
    return (
      <div className="rounded-xl border border-[#C39F58]/70 bg-[#F2F4E7]/75 p-6 text-center space-y-3">
        <Users className="h-7 w-7 text-[#8C6B2C] mx-auto" aria-hidden="true" />
        <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase">
          Save This Custom Route to Open Crew Sign-Ups
        </h3>
        <p className="text-xs text-[#2D4E5E] max-w-lg mx-auto leading-relaxed">
          All 5 curated presets and saved crew scenarios support live per-leg crew registrations backed by Supabase. Save this variant or custom port pair to collect crew interest leg-by-leg.
        </p>
        <button
          type="button"
          onClick={onRequestSaveScenario}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 cursor-pointer"
        >
          <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
          <span>Save Scenario to Open Crew Sign-Ups</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            LIVE MULTI-VOYAGE LEG REGISTRATIONS ({registrations.length} TOTAL)
          </p>
          <p className="text-xs text-[#2D4E5E]">
            Scoped to <code className="font-mono text-[#09384E]">{scenario.id}</code> — sign up as offshore sailing crew or harbor visitor without affecting the flagship Amalfi roster.
          </p>
        </div>
        {loading && (
          <span className="font-mono text-[11px] text-[#53717F]" aria-live="polite">
            Syncing roster…
          </span>
        )}
      </div>

      {feedback.text && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            feedback.kind === 'error'
              ? 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#D84F29]'
              : 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#145F49]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="space-y-2.5">
        {timeline.legs.map((leg) => {
          const legNumber = leg.legIndex + 1;
          const legRegs = regsByLeg.get(legNumber) ?? [];
          const myReg = crew
            ? legRegs.find((r) => r.crewId === crew.id)
            : undefined;
          const fromShort = NAV_NODE_MAP.get(leg.fromNodeId)?.shortName ?? leg.fromNodeId;
          const toShort = NAV_NODE_MAP.get(leg.toNodeId)?.shortName ?? leg.toNodeId;
          const isEditing = editingLeg === legNumber;

          return (
            <div
              key={`${legNumber}-${leg.edgeId}`}
              className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase text-[#8C6B2C] tabular-nums">
                      Leg {String(legNumber).padStart(2, '0')}
                    </span>
                    <span className="font-bold text-sm text-[#09384E]">
                      {fromShort} &rarr; {toShort}
                    </span>
                    <span className="font-mono text-[11px] text-[#53717F] tabular-nums">
                      {leg.distanceNM.toLocaleString()} NM &bull; {leg.departDateIso.slice(0, 10)}
                    </span>
                  </div>

                  {legRegs.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {legRegs.map((reg) => (
                        <span
                          key={reg.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#09384E]"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: reg.avatarColor || '#1B576E' }}
                            aria-hidden="true"
                          />
                          <span>
                            {reg.displayName} ({reg.status}
                            {reg.partySize > 1 ? ` · ×${reg.partySize}` : ''})
                          </span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 font-mono text-[10px] text-[#53717F]">
                      No crew signed up yet — first berth open.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => (isEditing ? setEditingLeg(null) : openEditor(legNumber))}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                    myReg
                      ? 'border-[#1B7A5E]/50 bg-[#1B7A5E]/12 text-[#145F49] hover:bg-[#1B7A5E]/20'
                      : 'border-[#B08B4B] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  {myReg ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Update</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                      <span>Join Leg</span>
                    </>
                  )}
                </button>
              </div>

              {isEditing && crew && (
                <form
                  onSubmit={(e) => handleSave(e, legNumber, leg.edgeId)}
                  className="mt-3 pt-3 border-t border-[#D4D7C5] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
                >
                  <div>
                    <label
                      htmlFor={`leg-${legNumber}-status`}
                      className="block font-mono text-[10px] uppercase font-bold text-[#53717F] mb-1"
                    >
                      Status
                    </label>
                    <select
                      id={`leg-${legNumber}-status`}
                      value={status}
                      onChange={(e) => setStatus(e.target.value as LegRegistrationStatus)}
                      className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-2 text-[#09384E] focus:border-[#1B576E] focus:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                    >
                      <option value="in">I&apos;m In</option>
                      <option value="maybe">Interested / Maybe</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`leg-${legNumber}-role`}
                      className="block font-mono text-[10px] uppercase font-bold text-[#53717F] mb-1"
                    >
                      Role
                    </label>
                    <select
                      id={`leg-${legNumber}-role`}
                      value={role}
                      onChange={(e) => setRole(e.target.value as LegParticipationRole)}
                      className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-2 text-[#09384E] focus:border-[#1B576E] focus:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                    >
                      <option value="sail_crew">Sail Crew</option>
                      <option value="meet_at_anchor">Meet in Port</option>
                      <option value="both">Both</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`leg-${legNumber}-party`}
                      className="block font-mono text-[10px] uppercase font-bold text-[#53717F] mb-1"
                    >
                      Party Size
                    </label>
                    <input
                      id={`leg-${legNumber}-party`}
                      type="number"
                      min={1}
                      max={6}
                      value={partySize}
                      onChange={(e) =>
                        setPartySize(Math.max(1, Math.min(6, Number(e.target.value) || 1)))
                      }
                      className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-2 font-mono text-[#09384E] tabular-nums focus:border-[#1B576E] focus:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`leg-${legNumber}-note`}
                      className="block font-mono text-[10px] uppercase font-bold text-[#53717F] mb-1"
                    >
                      Note (Optional)
                    </label>
                    <input
                      id={`leg-${legNumber}-note`}
                      type="text"
                      maxLength={240}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Watch prefs, flights…"
                      className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-2 text-[#09384E] focus:border-[#1B576E] focus:outline-none focus:ring-2 focus:ring-[#1B576E]/25"
                    />
                  </div>

                  <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2">
                    {myReg ? (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(legNumber)}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#D84F29] hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove My Signup</span>
                      </button>
                    ) : (
                      <span className="font-mono text-[10px] text-[#53717F]">
                        Posting as @{crew.handle}
                      </span>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingLeg(null)}
                        className="rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-1.5 font-mono text-[11px] font-bold uppercase text-[#2D4E5E] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={feedback.kind === 'saving'}
                        className="rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] disabled:opacity-50 px-5 py-1.5 font-mono text-[11px] font-bold uppercase text-white cursor-pointer"
                      >
                        {feedback.kind === 'saving' ? 'Saving…' : 'Save Signup'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
