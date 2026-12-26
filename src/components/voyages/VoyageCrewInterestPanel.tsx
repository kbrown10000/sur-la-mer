'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Bot,
  Check,
  Copy,
  Flag,
  Heart,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import HostedLegModal, {
  type HostedLegOption,
} from '@/components/join/HostedLegModal';
import ChartSelect from '@/components/shared/ChartSelect';
import VoyageCorridorNotesPanel, {
  type CorridorNoteLegOption,
} from '@/components/voyages/VoyageCorridorNotesPanel';
import {
  buildHostedLegShareMessage,
  getLegHostThemeMeta,
} from '@/data/leg-hosts';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { CURATED_VOYAGE_PRESETS } from '@/data/network/voyage-presets';
import type {
  LegParticipationRole,
  LegRegistrationRecord,
  LegRegistrationStatus,
} from '@/types/crew';
import type { LegHostRecord, LegHostsResponse } from '@/types/leg-hosts';
import type { VoyageScenario, VoyageTimelineResult } from '@/types/routing';

export interface VoyageCrewInterestPanelProps {
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  isSavedScenario: boolean;
  onRequestSaveScenario: () => void;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Strips an unsaved `-custom` suffix ONLY when the base ID matches a known curated preset.
 * Saved scenario UUIDs and `dyn-*` routes are returned unchanged.
 */
export function normalizeCrewVoyageId(scenarioId: string): string {
  if (scenarioId.endsWith('-custom')) {
    const base = scenarioId.slice(0, -'-custom'.length);
    if (CURATED_VOYAGE_PRESETS.some((p) => p.id === base)) {
      return base;
    }
  }
  return scenarioId;
}

export default function VoyageCrewInterestPanel({
  scenario,
  timeline,
  isSavedScenario,
  onRequestSaveScenario,
}: VoyageCrewInterestPanelProps) {
  const { crew, openAuthModal } = useCrew();
  const effectiveVoyageId = useMemo(
    () => normalizeCrewVoyageId(scenario.id),
    [scenario.id]
  );
  const isCurated = CURATED_VOYAGE_PRESETS.some((p) => p.id === effectiveVoyageId);
  const canPersistRegistrations =
    isCurated || isSavedScenario || UUID_REGEX.test(effectiveVoyageId);

  const [registrations, setRegistrations] = useState<LegRegistrationRecord[]>([]);
  const [legHosts, setLegHosts] = useState<LegHostRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingLeg, setEditingLeg] = useState<number | null>(null);
  const [confirmingKey, setConfirmingKey] = useState<string | null>(null);
  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [hostModalLeg, setHostModalLeg] = useState<number>(1);
  const [copiedHostLeg, setCopiedHostLeg] = useState<number | null>(null);

  const [status, setStatus] = useState<LegRegistrationStatus>('in');
  const [role, setRole] = useState<LegParticipationRole>('sail_crew');
  const [partySize, setPartySize] = useState<number>(1);
  const [note, setNote] = useState<string>('');
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'saving' | 'ok' | 'error';
    text?: string;
  }>({ kind: 'idle' });

  const activeVoyageIdRef = useRef(effectiveVoyageId);
  const sessionEpochRef = useRef(0);
  const mutationSeqRef = useRef(0);
  if (activeVoyageIdRef.current !== effectiveVoyageId) {
    activeVoyageIdRef.current = effectiveVoyageId;
    sessionEpochRef.current += 1;
    mutationSeqRef.current += 1;
  }
  const regsSeqRef = useRef(0);
  const hostsSeqRef = useRef(0);

  const fetchRegs = useCallback(
    async (signal?: AbortSignal) => {
      const targetVoyageId = effectiveVoyageId;
      const requestEpoch = sessionEpochRef.current;
      const seq = ++regsSeqRef.current;
      if (!canPersistRegistrations) {
        setRegistrations([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(
          `/api/legs/registrations?voyageId=${encodeURIComponent(targetVoyageId)}`,
          { cache: 'no-store', signal }
        );
        if (
          res.ok &&
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          regsSeqRef.current === seq
        ) {
          const data = await res.json();
          if (
            !signal?.aborted &&
            activeVoyageIdRef.current === targetVoyageId &&
            sessionEpochRef.current === requestEpoch &&
            regsSeqRef.current === seq &&
            Array.isArray(data?.registrations)
          ) {
            setRegistrations(data.registrations);
          }
        }
      } catch {
        // Ignore abort / offline errors gracefully
      } finally {
        if (
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          regsSeqRef.current === seq
        ) {
          setLoading(false);
        }
      }
    },
    [canPersistRegistrations, effectiveVoyageId]
  );

  const fetchHosts = useCallback(
    async (signal?: AbortSignal) => {
      const targetVoyageId = effectiveVoyageId;
      const requestEpoch = sessionEpochRef.current;
      const seq = ++hostsSeqRef.current;
      if (!canPersistRegistrations) {
        setLegHosts([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/legs/hosts?voyageId=${encodeURIComponent(targetVoyageId)}`,
          { cache: 'no-store', signal }
        );
        if (
          res.ok &&
          !signal?.aborted &&
          activeVoyageIdRef.current === targetVoyageId &&
          sessionEpochRef.current === requestEpoch &&
          hostsSeqRef.current === seq
        ) {
          const data = (await res.json()) as LegHostsResponse;
          if (
            !signal?.aborted &&
            activeVoyageIdRef.current === targetVoyageId &&
            sessionEpochRef.current === requestEpoch &&
            hostsSeqRef.current === seq &&
            data.success &&
            Array.isArray(data.hosts)
          ) {
            setLegHosts(data.hosts);
          }
        }
      } catch {
        // Ignore abort / offline errors gracefully
      }
    },
    [canPersistRegistrations, effectiveVoyageId]
  );

  useEffect(() => {
    const controller = new AbortController();
    setRegistrations([]);
    setLegHosts([]);
    setEditingLeg(null);
    setConfirmingKey(null);
    setFeedback({ kind: 'idle' });
    setLoading(false);
    void fetchRegs(controller.signal);
    void fetchHosts(controller.signal);
    return () => controller.abort();
  }, [fetchRegs, fetchHosts]);

  const regsByLeg = useMemo(() => {
    const map = new Map<number, LegRegistrationRecord[]>();
    for (const reg of registrations) {
      const list = map.get(reg.legNumber) ?? [];
      list.push(reg);
      map.set(reg.legNumber, list);
    }
    return map;
  }, [registrations]);

  const hostsByLeg = useMemo(() => {
    const map = new Map<number, LegHostRecord>();
    for (const host of legHosts) {
      map.set(host.legNumber, host);
    }
    return map;
  }, [legHosts]);

  const hostedLegOptions: HostedLegOption[] = useMemo(
    () =>
      timeline.legs.map((leg) => {
        const fromShort = NAV_NODE_MAP.get(leg.fromNodeId)?.shortName ?? leg.fromNodeId;
        const toShort = NAV_NODE_MAP.get(leg.toNodeId)?.shortName ?? leg.toNodeId;
        return {
          legNumber: leg.legIndex + 1,
          shortTitle: `${fromShort} → ${toShort}`,
          windowLabel: leg.departDateIso.slice(0, 10),
          corridorId: leg.edgeId,
        };
      }),
    [timeline.legs]
  );

  const noteLegOptions: CorridorNoteLegOption[] = useMemo(
    () =>
      timeline.legs.map((leg) => {
        const fromShort = NAV_NODE_MAP.get(leg.fromNodeId)?.shortName ?? leg.fromNodeId;
        const toShort = NAV_NODE_MAP.get(leg.toNodeId)?.shortName ?? leg.toNodeId;
        return {
          legNumber: leg.legIndex + 1,
          corridorId: leg.edgeId,
          fromNodeId: leg.fromNodeId,
          toNodeId: leg.toNodeId,
          label: `${fromShort} → ${toShort}`,
        };
      }),
    [timeline.legs]
  );

  const closeEditor = () => {
    mutationSeqRef.current += 1;
    setEditingLeg(null);
    setFeedback({ kind: 'idle' });
  };

  const openEditor = (legNumber: number) => {
    if (!crew) {
      openAuthModal({
        mode: 'login',
        reason: 'Sign in with your crew account to raise your hand for specific legs on this voyage.',
        onAuthenticated: () => {
          mutationSeqRef.current += 1;
          setEditingLeg(legNumber);
        },
      });
      return;
    }
    mutationSeqRef.current += 1;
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
    const targetVoyageId = effectiveVoyageId;
    const requestEpoch = sessionEpochRef.current;
    const reqSeq = ++mutationSeqRef.current;
    setFeedback({ kind: 'saving' });
    try {
      const res = await fetch('/api/legs/registrations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voyageId: targetVoyageId,
          corridorId,
          legNumber,
          status: status === 'confirmed' ? 'in' : status,
          participationRole: role,
          partySize,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (
        activeVoyageIdRef.current !== targetVoyageId ||
        sessionEpochRef.current !== requestEpoch
      ) {
        return;
      }
      if (!res.ok) {
        if (mutationSeqRef.current === reqSeq) {
          setFeedback({
            kind: 'error',
            text: data?.message || 'Could not update leg signup.',
          });
        }
        return;
      }
      if (mutationSeqRef.current === reqSeq) {
        setFeedback({
          kind: 'ok',
          text: `Signed up for Leg ${legNumber}.`,
        });
        setEditingLeg((prev) => (prev === legNumber ? null : prev));
      }
      void fetchRegs();
    } catch {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch &&
        mutationSeqRef.current === reqSeq
      ) {
        setFeedback({ kind: 'error', text: 'Network error saving signup.' });
      }
    }
  };

  const handleWithdraw = async (legNumber: number) => {
    if (!crew) return;
    const targetVoyageId = effectiveVoyageId;
    const requestEpoch = sessionEpochRef.current;
    const reqSeq = ++mutationSeqRef.current;
    setFeedback({ kind: 'saving' });
    try {
      const res = await fetch(
        `/api/legs/registrations?voyageId=${encodeURIComponent(targetVoyageId)}&leg=${legNumber}`,
        { method: 'DELETE' }
      );
      if (
        activeVoyageIdRef.current !== targetVoyageId ||
        sessionEpochRef.current !== requestEpoch
      ) {
        return;
      }
      if (res.ok) {
        if (mutationSeqRef.current === reqSeq) {
          setFeedback({ kind: 'ok', text: `Withdrew from Leg ${legNumber}.` });
          setEditingLeg((prev) => (prev === legNumber ? null : prev));
        }
        void fetchRegs();
      } else if (mutationSeqRef.current === reqSeq) {
        setFeedback({ kind: 'error', text: 'Unable to remove signup.' });
      }
    } catch {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch &&
        mutationSeqRef.current === reqSeq
      ) {
        setFeedback({ kind: 'error', text: 'Network error removing signup.' });
      }
    }
  };

  const handleSkipperToggleConfirm = async (reg: LegRegistrationRecord) => {
    if (!crew?.isSkipper) return;
    const targetVoyageId = effectiveVoyageId;
    const requestEpoch = sessionEpochRef.current;
    const key = `${reg.crewId}:${reg.legNumber}`;
    setConfirmingKey(key);
    setFeedback({ kind: 'idle' });
    try {
      const nextStatus: 'confirmed' | 'in' =
        reg.status === 'confirmed' ? 'in' : 'confirmed';
      const res = await fetch('/api/legs/registrations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voyageId: targetVoyageId,
          crewId: reg.crewId,
          legNumber: reg.legNumber,
          status: nextStatus,
        }),
      });
      const data = await res.json();
      if (
        activeVoyageIdRef.current !== targetVoyageId ||
        sessionEpochRef.current !== requestEpoch
      ) {
        return;
      }
      if (!res.ok) {
        setFeedback({
          kind: 'error',
          text: data?.message || 'Could not update berth confirmation.',
        });
        return;
      }
      setFeedback({
        kind: 'ok',
        text:
          nextStatus === 'confirmed'
            ? `Confirmed ${reg.displayName}'s berth on Leg ${reg.legNumber}.`
            : `Moved ${reg.displayName} back to In on Leg ${reg.legNumber}.`,
      });
      await fetchRegs();
    } catch {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        setFeedback({ kind: 'error', text: 'Network error updating confirmation.' });
      }
    } finally {
      if (
        activeVoyageIdRef.current === targetVoyageId &&
        sessionEpochRef.current === requestEpoch
      ) {
        setConfirmingKey((prev) => (prev === key ? null : prev));
      }
    }
  };

  const handleCopyHostedLegInvite = async (host: LegHostRecord, legLabel: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    const text = buildHostedLegShareMessage(host, origin, legLabel);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedHostLeg(host.legNumber);
      setTimeout(() => setCopiedHostLeg(null), 2200);
    } catch {
      setCopiedHostLeg(null);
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
          All 9 curated global voyages and saved crew scenarios support live per-leg crew registrations, hosted legs, and corridor notes backed by Supabase. Save this variant or custom port pair to collect crew interest leg-by-leg.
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] tabular-nums">
            LIVE MULTI-VOYAGE LEG REGISTRATIONS ({registrations.length} TOTAL &bull; {legHosts.length} HOSTED)
          </p>
          <p className="text-xs text-[#2D4E5E]">
            Scoped to <code className="font-mono text-[#09384E]">{effectiveVoyageId}</code> — sign up as offshore sailing crew, sponsor a leg for your circle, or log corridor anchorage notes.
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
              ? 'border-[#D84F29]/40 bg-[#D84F29]/10 text-[#9B2F12]'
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
          const legHost = hostsByLeg.get(legNumber);
          const myReg = crew
            ? legRegs.find((r) => r.crewId === crew.id)
            : undefined;
          const fromShort = NAV_NODE_MAP.get(leg.fromNodeId)?.shortName ?? leg.fromNodeId;
          const toShort = NAV_NODE_MAP.get(leg.toNodeId)?.shortName ?? leg.toNodeId;
          const legLabel = `${fromShort} → ${toShort} · ${leg.departDateIso.slice(0, 10)}`;
          const isEditing = editingLeg === legNumber;

          return (
            <div
              key={`${legNumber}-${leg.edgeId}`}
              className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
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

                  {legHost && (
                    <div
                      className={`rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
                        legHost.theme === 'colleagues-bots'
                          ? 'border-[#1B576E] bg-[#09384E] text-[#FAFBF4]'
                          : 'border-[#C8B484] bg-[#E3F0F0] text-[#09384E]'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div
                          className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] ${
                            legHost.theme === 'colleagues-bots'
                              ? 'text-[#C39F58]'
                              : 'text-[#6E521F]'
                          }`}
                        >
                          {legHost.theme === 'colleagues-bots' && (
                            <Bot className="h-3 w-3" aria-hidden="true" />
                          )}
                          {legHost.theme === 'family' && (
                            <Heart className="h-3 w-3" aria-hidden="true" />
                          )}
                          {legHost.theme === 'friends' && (
                            <Users className="h-3 w-3" aria-hidden="true" />
                          )}
                          {legHost.theme === 'celebration' && (
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{getLegHostThemeMeta(legHost.theme).badgeLabel}</span>
                        </div>
                        <div className="text-xs font-bold">
                          {legHost.title}{' '}
                          <span
                            className={`font-normal ${
                              legHost.theme === 'colleagues-bots'
                                ? 'text-[#CBE3E6]'
                                : 'text-[#2D4E5E]'
                            }`}
                          >
                            &mdash; {legHost.hostName}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleCopyHostedLegInvite(legHost, legLabel)}
                        className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          legHost.theme === 'colleagues-bots'
                            ? 'border-[#C39F58]/70 bg-[#062535] text-[#C39F58] hover:bg-[#1B576E] hover:text-[#FAFBF4]'
                            : 'border-[#09384E]/30 bg-[#FAFBF4] text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4]'
                        }`}
                      >
                        {copiedHostLeg === legHost.legNumber ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Invite</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {legRegs.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {legRegs.map((reg) => {
                        const confirmKey = `${reg.crewId}:${reg.legNumber}`;
                        return (
                          <span
                            key={reg.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1 font-mono text-[10px] font-bold text-[#09384E]"
                          >
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: reg.avatarColor || '#1B576E' }}
                              aria-hidden="true"
                            />
                            <span className="tabular-nums">
                              {reg.displayName} ({reg.status}
                              {reg.partySize > 1 ? ` · ×${reg.partySize}` : ''})
                            </span>
                            {crew?.isSkipper && (
                              <button
                                type="button"
                                disabled={confirmingKey === confirmKey}
                                onClick={() => void handleSkipperToggleConfirm(reg)}
                                className={`ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                                  reg.status === 'confirmed'
                                    ? 'bg-[#1B7A5E] text-[#FAFBF4] hover:bg-[#145F49]'
                                    : 'border border-[#C8B484] bg-[#FAFBF4] text-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4]'
                                }`}
                              >
                                <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>
                                  {reg.status === 'confirmed' ? 'Confirmed' : 'Confirm'}
                                </span>
                              </button>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="font-mono text-[10px] text-[#53717F]">
                      No crew signed up yet — first berth open.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setHostModalLeg(legNumber);
                      setHostModalOpen(true);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] hover:bg-[#E3F0F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
                  >
                    <Flag className="h-3 w-3 text-[#D84F29]" aria-hidden="true" />
                    <span>{legHost ? 'Update Host' : 'Host This Leg'}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={Boolean(myReg)}
                    onClick={() => (isEditing ? closeEditor() : openEditor(legNumber))}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                      myReg
                        ? 'border-[#1B7A5E] bg-[#1B7A5E] text-[#FAFBF4] hover:bg-[#145F49] shadow-sm'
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
              </div>

              {isEditing && crew && (
                <form
                  onSubmit={(e) => handleSave(e, legNumber, leg.edgeId)}
                  className="pt-3 border-t border-[#D4D7C5] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
                >
                  <div>
                    <label
                      htmlFor={`leg-${legNumber}-status`}
                      className="block font-mono text-[10px] uppercase font-bold text-[#53717F] mb-1"
                    >
                      Status
                    </label>
                    <ChartSelect
                      id={`leg-${legNumber}-status`}
                      selectSize="sm"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as LegRegistrationStatus)}
                      className="rounded-lg"
                    >
                      <option value="in">I&apos;m In</option>
                      <option value="maybe">Interested / Maybe</option>
                    </ChartSelect>
                  </div>

                  <div>
                    <label
                      htmlFor={`leg-${legNumber}-role`}
                      className="block font-mono text-[10px] uppercase font-bold text-[#53717F] mb-1"
                    >
                      Role
                    </label>
                    <ChartSelect
                      id={`leg-${legNumber}-role`}
                      selectSize="sm"
                      value={role}
                      onChange={(e) => setRole(e.target.value as LegParticipationRole)}
                      className="rounded-lg"
                    >
                      <option value="sail_crew">Sail Crew</option>
                      <option value="meet_at_anchor">Meet in Port</option>
                      <option value="both">Both</option>
                    </ChartSelect>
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
                      className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-2 font-mono text-[#09384E] tabular-nums focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/25"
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
                      className="w-full rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-2 text-[#09384E] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/25"
                    />
                  </div>

                  <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2">
                    {myReg ? (
                      <button
                        type="button"
                        disabled={feedback.kind === 'saving'}
                        onClick={() => handleWithdraw(legNumber)}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#D84F29] hover:underline disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] rounded"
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
                        onClick={closeEditor}
                        className="rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-1.5 font-mono text-[11px] font-bold uppercase text-[#2D4E5E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={feedback.kind === 'saving'}
                        className="rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] disabled:opacity-50 px-5 py-1.5 font-mono text-[11px] font-bold uppercase text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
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

      {/* Embedded Crew Corridor & Anchorage Notes Thread */}
      <VoyageCorridorNotesPanel
        voyageId={effectiveVoyageId}
        legs={noteLegOptions}
      />

      {/* Multi-Voyage Hosted Leg Modal */}
      <HostedLegModal
        open={hostModalOpen}
        initialLegNumber={hostModalLeg}
        existingHostsByLeg={hostsByLeg}
        voyageId={effectiveVoyageId}
        voyageTitle={scenario.shortTitle ?? scenario.title}
        legOptions={hostedLegOptions}
        onClose={() => setHostModalOpen(false)}
        onHostedSuccess={(newHost) => {
          if (
            activeVoyageIdRef.current !== effectiveVoyageId ||
            (newHost.voyageId && newHost.voyageId !== effectiveVoyageId)
          ) {
            return;
          }
          setLegHosts((prev) => {
            const next = prev.filter((h) => h.legNumber !== newHost.legNumber);
            return [...next, newHost].sort((a, b) => a.legNumber - b.legNumber);
          });
          void fetchHosts();
        }}
      />
    </div>
  );
}
