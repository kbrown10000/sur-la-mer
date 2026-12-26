'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Users,
  Bot,
  Sparkles,
  Heart,
  Lock,
  CheckCircle2,
  Copy,
  Check,
  AlertCircle,
  Flag,
} from 'lucide-react';
import { useCrew } from '@/components/crew/CrewProvider';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import {
  LEG_HOST_THEMES,
  buildHostedLegShareMessage,
} from '@/data/leg-hosts';
import type {
  LegHostCreateResponse,
  LegHostRecord,
  LegHostTheme,
} from '@/types/leg-hosts';
import { FLAGSHIP_VOYAGE_ID } from '@/data/network/flagship-adapter';
import ChartSelect from '@/components/shared/ChartSelect';

export interface HostedLegOption {
  legNumber: number;
  shortTitle: string;
  windowLabel: string;
  corridorId?: string | null;
}

interface HostedLegModalProps {
  open: boolean;
  initialLegNumber: number;
  existingHostsByLeg: Map<number, LegHostRecord>;
  voyageId?: string;
  voyageTitle?: string;
  legOptions?: HostedLegOption[];
  onClose: () => void;
  onHostedSuccess: (host: LegHostRecord) => void;
}

export default function HostedLegModal({
  open,
  initialLegNumber,
  existingHostsByLeg,
  voyageId,
  voyageTitle,
  legOptions,
  onClose,
  onHostedSuccess,
}: HostedLegModalProps) {
  const { crew } = useCrew();
  const effectiveVoyageId = voyageId?.trim() || FLAGSHIP_VOYAGE_ID;
  const resolvedLegOptions: HostedLegOption[] = useMemo(
    () =>
      legOptions && legOptions.length > 0
        ? legOptions
        : SAILOR_PASSAGES.map((p) => ({
            legNumber: p.legNumber,
            shortTitle: p.shortTitle,
            windowLabel: p.plannedWindowLabel,
            corridorId: null,
          })),
    [legOptions]
  );

  const [legNumber, setLegNumber] = useState<number>(initialLegNumber);
  const [theme, setTheme] = useState<LegHostTheme>('family');
  const [hostName, setHostName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedHost, setSavedHost] = useState<LegHostRecord | null>(null);
  const [copied, setCopied] = useState(false);

  const activeVoyageIdRef = useRef(effectiveVoyageId);
  const openRef = useRef(open);
  const modalSessionRef = useRef(0);
  if (
    activeVoyageIdRef.current !== effectiveVoyageId ||
    openRef.current !== open
  ) {
    activeVoyageIdRef.current = effectiveVoyageId;
    openRef.current = open;
    modalSessionRef.current += 1;
  }

  useEffect(() => {
    setTitle('');
    setTagline('');
    setSubmitting(false);
  }, [effectiveVoyageId]);

  useEffect(() => {
    if (!open) {
      setSubmitting(false);
      return;
    }
    const validLeg = resolvedLegOptions.some((o) => o.legNumber === initialLegNumber)
      ? initialLegNumber
      : (resolvedLegOptions[0]?.legNumber ?? 1);
    setLegNumber(validLeg);
    setSavedHost(null);
    setErrorMessage(null);
    setCopied(false);
    setSubmitting(false);
  }, [open, initialLegNumber, effectiveVoyageId, resolvedLegOptions]);

  useEffect(() => {
    if (crew && !hostName) {
      setHostName(crew.displayName);
    }
  }, [crew, hostName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const existingHost = existingHostsByLeg.get(legNumber);
  const selectedLegOption = resolvedLegOptions.find((o) => o.legNumber === legNumber);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetVoyageId = effectiveVoyageId;
    const requestSession = modalSessionRef.current;
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/legs/hosts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voyageId: targetVoyageId,
          corridorId: selectedLegOption?.corridorId ?? null,
          legNumber,
          hostName,
          email,
          theme,
          title,
          tagline,
          website,
        }),
      });
      const data = (await res.json()) as LegHostCreateResponse;
      if (
        modalSessionRef.current !== requestSession ||
        activeVoyageIdRef.current !== targetVoyageId
      ) {
        return;
      }
      if (!res.ok || !data.success) {
        const firstErr = data.errors
          ? Object.values(data.errors).flat()[0]
          : undefined;
        setErrorMessage(
          firstErr || data.message || 'Unable to save leg sponsorship right now.'
        );
        return;
      }

      if (data.host) {
        setSavedHost(data.host);
        onHostedSuccess(data.host);
      }
    } catch {
      if (
        modalSessionRef.current === requestSession &&
        activeVoyageIdRef.current === targetVoyageId
      ) {
        setErrorMessage('Network hiccup — please check your connection and try again.');
      }
    } finally {
      if (
        modalSessionRef.current === requestSession &&
        activeVoyageIdRef.current === targetVoyageId
      ) {
        setSubmitting(false);
      }
    }
  };

  const handleCopyInvite = async () => {
    if (!savedHost) return;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    const savedOption = resolvedLegOptions.find(
      (o) => o.legNumber === savedHost.legNumber
    );
    const legLabel = savedOption
      ? `${savedOption.shortTitle} · ${savedOption.windowLabel}`
      : undefined;
    const text = buildHostedLegShareMessage(savedHost, origin, legLabel);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#062535]/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hosted-leg-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-[#C8B484] bg-[#FAFBF4] text-[#09384E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#D4D7C5] bg-[#F2F4E7]/95 px-5 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-2 min-w-0">
            <Flag className="h-4 w-4 text-[#D84F29] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="hosted-leg-modal-title"
                className="font-display text-2xl tracking-[0.05em] text-[#09384E] leading-none uppercase"
              >
                SPONSOR / HOST A VOYAGE LEG
              </h2>
              {voyageTitle && (
                <p className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C] truncate">
                  {voyageTitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close host leg modal"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-5">
          {savedHost ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-[#C39F58] bg-[#09384E] p-6 text-[#EDF1ED] space-y-4"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-[#C39F58] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58] tabular-nums">
                    LEG {String(savedHost.legNumber).padStart(2, '0')} HOST LIVE ON THE BOARD
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-[#FAFBF4] mt-1">
                    {savedHost.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#CBE3E6] mt-1">
                    Hosted by <strong className="text-[#FAFBF4]">{savedHost.hostName}</strong>.
                    Copy the ready-to-text invite below to rally your circle straight onto Leg{' '}
                    {savedHost.legNumber}.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] hover:bg-[#BD3F1D] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Invite Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy Circle Invite Text</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[#1B576E] bg-[#062535] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#CBE3E6] hover:text-[#FAFBF4] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
                >
                  Back to Leg Board
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <p className="text-sm text-[#2D4E5E] leading-relaxed">
                Want your family, close friends, or work crew to converge on the same stretch of
                the voyage? Anchor a leg as its informal <strong>Leg Host</strong>&mdash;no financial
                obligation, just good energy and a direct invite link so your people jump aboard
                together.
              </p>

              {/* Honeypot */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="leg-host-website">Website</label>
                <input
                  id="leg-host-website"
                  name="website"
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              {/* Leg Selector */}
              <label htmlFor="hosted-leg-select" className="space-y-1.5 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  1. Choose Voyage Leg *
                </span>
                <ChartSelect
                  id="hosted-leg-select"
                  value={legNumber}
                  onChange={(e) => setLegNumber(Number(e.target.value))}
                >
                  {resolvedLegOptions.map((opt) => {
                    const taken = existingHostsByLeg.get(opt.legNumber);
                    return (
                      <option key={opt.legNumber} value={opt.legNumber}>
                        Leg {String(opt.legNumber).padStart(2, '0')} &middot; {opt.shortTitle} (
                        {opt.windowLabel})
                        {taken ? ` — Currently: ${taken.title}` : ' — Open to Host'}
                      </option>
                    );
                  })}
                </ChartSelect>
              </label>

              {existingHost && (
                <div className="rounded-xl border border-[#C8B484] bg-[#F2F4E7] px-3.5 py-2.5 text-xs text-[#2D4E5E]">
                  <strong className="text-[#09384E]">Heads up:</strong> Leg {legNumber} is
                  currently anchored by <strong>{existingHost.hostName}</strong> (
                  <em>{existingHost.title}</em>). Submitting will update the host banner for this
                  leg, or pick an open leg above!
                </div>
              )}

              {/* Theme Picker */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  2. Crew Circle / Vibe *
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {LEG_HOST_THEMES.map((item) => {
                    const active = theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTheme(item.id)}
                        aria-pressed={active}
                        className={`rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                          active
                            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                            : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          {item.id === 'colleagues-bots' && (
                            <Bot className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                          )}
                          {item.id === 'family' && (
                            <Heart className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                          )}
                          {item.id === 'friends' && (
                            <Users className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                          )}
                          {item.id === 'celebration' && (
                            <Sparkles className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                          )}
                          <span>{item.label}</span>
                        </div>
                        <p
                          className={`mt-1 text-[11px] leading-snug ${
                            active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                          }`}
                        >
                          {item.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Host Name + Private Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1 block">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                    3. Host Name / Family / Team *
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    placeholder="e.g. Sharla & The Tahoe Crew"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                    4. Private Email (Skippers Only) *
                  </span>
                  <input
                    type="email"
                    required
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  5. Hosted Leg Title *
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    theme === 'colleagues-bots'
                      ? 'e.g. AI Agents & Tradewinds Sprint'
                      : 'e.g. Zihuatanejo Beach & Tacos Reunion'
                  }
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  6. Pitch to Your Circle (Public on Leg Card) *
                </span>
                <textarea
                  rows={2}
                  required
                  minLength={8}
                  maxLength={220}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Tell your friends, family, or colleagues why this is the week to meet us on the water!"
                  className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F]/70 focus:border-[#1B576E] focus:bg-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/35"
                />
              </label>

              <p className="flex items-center gap-1.5 text-[11px] text-[#53717F]">
                <Lock className="h-3.5 w-3.5 text-[#1B7A5E] shrink-0" aria-hidden="true" />
                <span>Your email stays strictly private with Jeff &amp; Kevin—never shown publicly.</span>
              </p>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#D84F29] bg-[#D84F29]/10 p-3 text-xs font-semibold text-[#BD3F1D]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E7D8] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] hover:bg-[#E3F0F0] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] shadow-sm hover:bg-[#BD3F1D] disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Claiming Host Slot…' : `Host Leg ${legNumber}`}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
