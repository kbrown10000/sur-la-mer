'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Heart,
  Lock,
  Sailboat,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import { SEEDED_LEG_HOSTS, getLegHostThemeMeta } from '@/data/leg-hosts';
import type { LegHostRecord, LegHostsResponse } from '@/types/leg-hosts';
import type {
  CrewProfile,
  LegParticipationRole,
  LegRegistrationRecord,
  LegRegistrationsResponse,
  LegRegistrationStatus,
} from '@/types/crew';
import type { SailorPassage } from '@/types/passages';

export interface LegCrewStripProps {
  passage: SailorPassage;
  registrations: LegRegistrationRecord[];
  isLoading?: boolean;
  onRegistrationsChanged: () => Promise<void> | void;
}

const ROLE_OPTIONS: { value: LegParticipationRole; label: string; short: string }[] = [
  { value: 'sail_crew', label: 'Sailing Crew', short: 'Sail Crew' },
  { value: 'meet_at_anchor', label: 'Meet at Anchor', short: 'At Anchor' },
  { value: 'both', label: 'Both / Flexible', short: 'Both' },
];

function getInitials(displayName: string, handle: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || handle || 'C').slice(0, 2).toUpperCase();
}

function getRoleShortLabel(role: LegParticipationRole): string {
  return ROLE_OPTIONS.find((r) => r.value === role)?.short ?? 'Both';
}

export default function LegCrewStrip({
  passage,
  registrations,
  isLoading = false,
  onRegistrationsChanged,
}: LegCrewStripProps) {
  const { crew, openAuthModal, refreshCrew } = useCrew();

  const myReg = useMemo(
    () => (crew ? registrations.find((r) => r.crewId === crew.id) ?? null : null),
    [crew, registrations]
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [role, setRole] = useState<LegParticipationRole>('both');
  const [partySize, setPartySize] = useState<number>(1);
  const [note, setNote] = useState<string>('');
  const [privateNote, setPrivateNote] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [confirmingCrewId, setConfirmingCrewId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [legHosts, setLegHosts] = useState<LegHostRecord[]>(SEEDED_LEG_HOSTS);

  useEffect(() => {
    let active = true;
    fetch('/api/legs/hosts', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LegHostsResponse | null) => {
        if (active && data?.success && Array.isArray(data.hosts)) {
          setLegHosts(data.hosts);
        }
      })
      .catch(() => {
        // Keep seeded hosts offline
      });
    return () => {
      active = false;
    };
  }, []);

  const activeHost = useMemo(
    () => legHosts.find((h) => h.legNumber === passage.legNumber) ?? null,
    [legHosts, passage.legNumber]
  );

  // Sync draft editor whenever leg, user, or user's existing registration changes
  useEffect(() => {
    setRole(myReg?.participationRole ?? 'both');
    setPartySize(myReg?.partySize ?? 1);
    setNote(myReg?.note ?? '');
    setPrivateNote(myReg?.privateNote ?? crew?.privateNote ?? '');
    setStatusMessage(null);
    setErrorMessage(null);
  }, [passage.legNumber, myReg, crew?.privateNote]);

  // Close drawer smoothly on leg change
  useEffect(() => {
    setDrawerOpen(false);
  }, [passage.legNumber]);

  const sortedRegistrations = useMemo(() => {
    const rank: Record<LegRegistrationStatus, number> = {
      confirmed: 0,
      in: 1,
      maybe: 2,
    };
    return [...registrations].sort((a, b) => {
      const rDiff = rank[a.status] - rank[b.status];
      if (rDiff !== 0) return rDiff;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [registrations]);

  const totalHeadcount = useMemo(
    () => registrations.reduce((sum, r) => sum + (r.partySize || 1), 0),
    [registrations]
  );

  const submitRegistration = async (
    targetStatus: LegRegistrationStatus,
    overrides?: {
      participationRole?: LegParticipationRole;
      partySize?: number;
      note?: string;
      privateNote?: string;
    },
    authedCrew?: CrewProfile
  ) => {
    const activeCrew = authedCrew ?? crew;
    if (!activeCrew) {
      openAuthModal({
        mode: 'signup',
        reason: `Create a quick handle with the boat invite code or sign in to join Leg ${passage.legNumber}: ${passage.shortTitle}.`,
        onAuthenticated: (signedIn) => {
          void submitRegistration(targetStatus, overrides, signedIn);
        },
      });
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const payloadRole = overrides?.participationRole ?? role;
    const payloadParty = overrides?.partySize ?? partySize;
    const payloadNote = (overrides?.note ?? note).trim();
    const hasExplicitPrivateNote = overrides?.privateNote !== undefined;
    const payloadPrivate = hasExplicitPrivateNote
      ? overrides.privateNote!.trim()
      : undefined;

    try {
      const res = await fetch('/api/legs/registrations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          legNumber: passage.legNumber,
          status: targetStatus,
          participationRole: payloadRole,
          partySize: payloadParty,
          note: payloadNote,
          ...(hasExplicitPrivateNote ? { privateNote: payloadPrivate } : {}),
        }),
      });
      const data = (await res.json()) as LegRegistrationsResponse;
      if (!res.ok || !data.success) {
        setErrorMessage(data.message || 'Could not save your leg signup.');
        return;
      }
      setStatusMessage(
        targetStatus === 'confirmed'
          ? `Saved your confirmed Leg ${passage.legNumber} berth details!`
          : targetStatus === 'in'
            ? `You're on the Leg ${passage.legNumber} crew list!`
            : `Marked as Maybe for Leg ${passage.legNumber}.`
      );
      await onRegistrationsChanged();
      if (hasExplicitPrivateNote) {
        await refreshCrew();
      }
    } catch {
      setErrorMessage('Network error saving your leg signup.');
    } finally {
      setSaving(false);
    }
  };

  const handleWithdraw = async () => {
    if (!crew || !myReg) return;
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/legs/registrations?leg=${passage.legNumber}`,
        { method: 'DELETE', cache: 'no-store' }
      );
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !data.success) {
        setErrorMessage(data.message || 'Could not remove your signup.');
        return;
      }
      setDrawerOpen(false);
      setStatusMessage(`Withdrew from Leg ${passage.legNumber}.`);
      await onRegistrationsChanged();
    } catch {
      setErrorMessage('Network error withdrawing from this leg.');
    } finally {
      setSaving(false);
    }
  };

  const handleSkipperToggleConfirm = async (reg: LegRegistrationRecord) => {
    if (!crew?.isSkipper) return;
    const nextStatus: 'confirmed' | 'in' =
      reg.status === 'confirmed' ? 'in' : 'confirmed';
    setConfirmingCrewId(reg.crewId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/legs/registrations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          crewId: reg.crewId,
          legNumber: passage.legNumber,
          status: nextStatus,
        }),
      });
      const data = (await res.json()) as LegRegistrationsResponse;
      if (!res.ok || !data.success) {
        setErrorMessage(data.message || 'Could not update berth confirmation.');
        return;
      }
      setStatusMessage(
        nextStatus === 'confirmed'
          ? `Confirmed ${reg.displayName}'s berth on Leg ${passage.legNumber}.`
          : `Moved ${reg.displayName} back to In! status.`
      );
      await onRegistrationsChanged();
    } catch {
      setErrorMessage('Network error updating confirmation.');
    } finally {
      setConfirmingCrewId(null);
    }
  };

  const handleSaveDrawer = (e: React.FormEvent) => {
    e.preventDefault();
    const target: LegRegistrationStatus = myReg?.status ?? 'in';
    void submitRegistration(target, {
      participationRole: role,
      partySize,
      note,
      privateNote,
    });
  };

  const isInOrConfirmed = myReg?.status === 'in' || myReg?.status === 'confirmed';
  const isMaybe = myReg?.status === 'maybe';

  return (
    <section
      aria-label={`Crew eyeing Leg ${passage.legNumber}`}
      className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-4 sm:p-5 shadow-sm space-y-4"
    >
      {/* Top Row: Title + Quick Count Me In / Maybe Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            WHO&apos;S EYEING LEG {String(passage.legNumber).padStart(2, '0')} &middot;{' '}
            {passage.shortTitle}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              CREW ROLL CALL
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F0F0] border border-[#CBE3E6] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#09384E] tabular-nums">
              <Users className="w-3.5 h-3.5 text-[#1B576E]" />
              {isLoading
                ? 'Loading...'
                : registrations.length === 0
                  ? 'First berth open'
                  : `${registrations.length} crew (${totalHeadcount} ${
                      totalHeadcount === 1 ? 'person' : 'people'
                    })`}
            </span>
          </div>
        </div>

        {/* One-Click Casual Registration Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void submitRegistration(
                myReg?.status === 'confirmed' ? 'confirmed' : 'in'
              )
            }
            className={`min-h-[40px] px-4 py-2 rounded-full font-bold text-xs uppercase tracking-[0.12em] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
              isInOrConfirmed
                ? 'bg-[#09384E] text-[#FAFBF4] border border-[#09384E]'
                : 'bg-[#D84F29] hover:bg-[#BD3F1D] text-white shadow-sm'
            }`}
          >
            {isInOrConfirmed ? (
              <CheckCircle2 className="w-4 h-4 text-[#C39F58]" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            <span>
              {myReg?.status === 'confirmed'
                ? 'Berth Confirmed'
                : isInOrConfirmed
                  ? "I'm In!"
                  : 'Count Me In'}
            </span>
          </button>

          <button
            type="button"
            disabled={saving}
            aria-pressed={isMaybe}
            onClick={() => void submitRegistration('maybe')}
            className={`min-h-[40px] px-4 py-2 rounded-full font-bold text-xs uppercase tracking-[0.12em] transition-colors inline-flex items-center gap-1.5 cursor-pointer border disabled:opacity-60 ${
              isMaybe
                ? 'bg-[#8C6B2C] text-[#FAFBF4] border-[#8C6B2C] shadow-sm'
                : 'bg-[#F2F4E7] hover:bg-[#E3F0F0] text-[#09384E] border-[#D4D7C5]'
            }`}
          >
            {isMaybe && <Check className="w-3.5 h-3.5 text-[#FAFBF4]" />}
            <span>Maybe</span>
          </button>

          {crew && (
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-expanded={drawerOpen}
              className="min-h-[40px] px-3.5 py-2 rounded-full bg-[#FAFBF4] hover:bg-[#E3F0F0] border border-[#D4D7C5] text-[#1B576E] font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{myReg ? 'Edit My Details' : 'Add Role & Note'}</span>
              {drawerOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Hosted / Sponsored Leg Banner (when active leg has a Host/Sponsor) */}
      {activeHost ? (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
            activeHost.theme === 'colleagues-bots'
              ? 'border-[#1B576E] bg-[#09384E] text-[#EDF1ED]'
              : 'border-[#C8B484] bg-[#E3F0F0] text-[#09384E]'
          }`}
        >
          <div className="space-y-0.5">
            <div
              className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${
                activeHost.theme === 'colleagues-bots' ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
              }`}
            >
              {activeHost.theme === 'colleagues-bots' && <Bot className="h-3.5 w-3.5" />}
              {activeHost.theme === 'family' && <Heart className="h-3.5 w-3.5" />}
              {activeHost.theme === 'friends' && <Users className="h-3.5 w-3.5" />}
              {activeHost.theme === 'celebration' && <Sparkles className="h-3.5 w-3.5" />}
              <span>
                {getLegHostThemeMeta(activeHost.theme).badgeLabel} &bull; {activeHost.hostName}
              </span>
            </div>
            <div className="text-sm font-bold leading-snug">{activeHost.title}</div>
            <p
              className={`text-xs leading-relaxed ${
                activeHost.theme === 'colleagues-bots' ? 'text-[#CBE3E6]' : 'text-[#2D4E5E]'
              }`}
            >
              {activeHost.tagline}
            </p>
          </div>
          <Link
            href={`/join?leg=${passage.legNumber}`}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ${
              activeHost.theme === 'colleagues-bots'
                ? 'bg-[#C39F58] text-[#09384E] hover:bg-[#D6B778]'
                : 'bg-[#09384E] text-[#FAFBF4] hover:bg-[#1B576E]'
            }`}
          >
            <span>Rally / Join Circle &rarr;</span>
          </Link>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#C8B484] bg-[#F2F4E7]/80 px-3.5 py-2 text-xs text-[#2D4E5E]">
          <span>
            <strong className="text-[#09384E]">Leg {passage.legNumber} is open to host:</strong>{' '}
            Sponsor it for your family, friends, or work crew so everyone joins together.
          </span>
          <Link
            href={`/join?leg=${passage.legNumber}`}
            className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#09384E] underline decoration-[#C39F58] underline-offset-4 hover:text-[#D84F29]"
          >
            <Flag className="h-3 w-3 text-[#D84F29]" />
            <span>Host on /join &rarr;</span>
          </Link>
        </div>
      )}

      {/* Feedback Banners */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#D84F29]/40 bg-[#D84F29]/10 px-3.5 py-2 text-xs text-[#09384E]"
        >
          <AlertCircle className="w-4 h-4 text-[#D84F29] shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-[#1B7A5E]/30 bg-[#E3F0F0] px-3.5 py-2 text-xs text-[#09384E]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#1B7A5E] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Registered Crew Chips Strip */}
      {sortedRegistrations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D4D7C5] bg-[#F2F4E7]/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#2D4E5E]">
          <span>
            No one has claimed Leg {passage.legNumber} yet &mdash; tap{' '}
            <strong className="text-[#09384E]">Count Me In</strong> or{' '}
            <strong className="text-[#09384E]">Maybe</strong> to put your name on the chartroom board.
          </span>
          {!crew && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#8C6B2C] shrink-0">
              Friends &amp; family invite code required once
            </span>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          {sortedRegistrations.map((reg) => {
            const isConfirmed = reg.status === 'confirmed';
            const isRegMaybe = reg.status === 'maybe';
            const isMe = crew?.id === reg.crewId;
            return (
              <div
                key={reg.id}
                className={`rounded-xl border px-3 py-2 flex flex-col gap-1.5 min-w-[210px] max-w-full sm:max-w-[320px] transition-colors ${
                  isConfirmed
                    ? 'bg-[#E3F0F0]/75 border-[#1B7A5E]/40'
                    : isMe
                      ? 'bg-[#FAFBF4] border-[#8C6B2C]'
                      : 'bg-[#F2F4E7]/80 border-[#D4D7C5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-7 h-7 rounded-full text-[#FAFBF4] font-mono text-[10px] font-bold flex items-center justify-center shrink-0 border border-[#09384E]/15"
                      style={{ backgroundColor: reg.avatarColor || '#1B576E' }}
                      aria-hidden="true"
                    >
                      {getInitials(reg.displayName, reg.handle)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-[#09384E] truncate">
                          {reg.displayName}
                        </span>
                        {reg.isSkipper && (
                          <span className="font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#09384E] text-[#C39F58]">
                            Skipper
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-[#53717F] truncate">
                        @{reg.handle} &middot; {getRoleShortLabel(reg.participationRole)}
                        {reg.partySize > 1 ? ` · Party of ${reg.partySize}` : ''}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                      isConfirmed
                        ? 'bg-[#1B7A5E] text-[#FAFBF4]'
                        : isRegMaybe
                          ? 'bg-[#C39F58]/25 text-[#8C6B2C] border border-[#C39F58]/50'
                          : 'bg-[#09384E] text-[#FAFBF4]'
                    }`}
                  >
                    {isConfirmed ? 'Confirmed' : isRegMaybe ? 'Maybe' : 'In!'}
                  </span>
                </div>

                {reg.note && (
                  <p className="text-xs text-[#2D4E5E] leading-snug italic">
                    &ldquo;{reg.note}&rdquo;
                  </p>
                )}

                {/* Skipper-only Private Note & Berth Confirm Toggle */}
                {crew?.isSkipper && (
                  <div className="pt-1.5 border-t border-[#D4D7C5]/80 flex flex-col gap-1.5">
                    {reg.privateNote && (
                      <div className="flex items-start gap-1.5 rounded-lg bg-[#FAFBF4] border border-[#C8B484]/70 px-2 py-1 text-[11px] text-[#09384E]">
                        <Lock className="w-3 h-3 text-[#8C6B2C] shrink-0 mt-0.5" />
                        <span className="leading-snug">{reg.privateNote}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={confirmingCrewId === reg.crewId}
                      onClick={() => void handleSkipperToggleConfirm(reg)}
                      className={`self-start inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50 ${
                        isConfirmed
                          ? 'bg-[#FAFBF4] border border-[#D4D7C5] text-[#2D4E5E] hover:bg-[#F2F4E7]'
                          : 'bg-[#1B7A5E] text-[#FAFBF4] hover:bg-[#14614A]'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>
                        {confirmingCrewId === reg.crewId
                          ? 'Updating...'
                          : isConfirmed
                            ? 'Unconfirm'
                            : 'Confirm Berth'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Expandable Inline Drawer for Signed-In Crew Member */}
      {crew && drawerOpen && (
        <form
          onSubmit={handleSaveDrawer}
          className="rounded-xl border border-[#C8B484] bg-[#F2F4E7] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sailboat className="w-4 h-4 text-[#1B576E]" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                Your Leg {passage.legNumber} Berth Preferences (@{crew.handle})
              </span>
            </div>
            {myReg && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleWithdraw()}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 border border-[#D84F29]/40 bg-[#FAFBF4] hover:bg-[#D84F29]/10 text-[#D84F29] font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" />
                <span>Withdraw from Leg</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Participation Role */}
            <div className="space-y-1.5">
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#53717F]">
                How do you want to join?
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ROLE_OPTIONS.map((opt) => {
                  const active = role === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRole(opt.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                          : 'bg-[#FAFBF4] text-[#2D4E5E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Party Size 1–6 */}
            <div className="space-y-1.5">
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#53717F]">
                Party Size (1&ndash;6)
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPartySize(num)}
                    className={`w-9 h-9 rounded-lg font-mono text-xs font-bold tabular-nums border transition-colors cursor-pointer ${
                      partySize === num
                        ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]'
                        : 'bg-[#FAFBF4] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Casual Public Hype Note */}
            <label className="block space-y-1">
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#53717F]">
                Casual Crew Note (visible to friends on board)
              </span>
              <input
                type="text"
                maxLength={240}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Bringing spear gear & night-watch espresso!"
                className="w-full rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35 focus:border-[#1B576E]"
              />
            </label>

            {/* Optional Private Note to Skipper */}
            <label className="block space-y-1">
              <span className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C]">
                <Lock className="w-3 h-3" />
                <span>Private note to Kevin &amp; Jeff (optional)</span>
              </span>
              <input
                type="text"
                maxLength={400}
                value={privateNote}
                onChange={(e) => setPrivateNote(e.target.value)}
                placeholder="Best way to reach you, flight flexibility, etc."
                className="w-full rounded-lg border border-[#C8B484] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6B2C]/40 focus:border-[#8C6B2C]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="px-4 py-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] font-mono text-[11px] font-bold uppercase tracking-wider hover:bg-[#E3F0F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white font-bold text-xs uppercase tracking-[0.12em] transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Leg Details'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
