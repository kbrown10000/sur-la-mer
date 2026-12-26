'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Disc3,
  ExternalLink,
  MessageSquareQuote,
  Mic,
  PhoneOff,
  Play,
  Radio,
  Send,
  Shuffle,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  BUFFETT_ALBUM_LINKS,
  BUFFETT_VOYAGE_TRACKS,
  COACH_MODES,
  SAILOR_COACH_QUICK_PROMPTS,
  type CoachModeId,
} from '@/data/cockpit-companion';
import {
  answerSailorQuestion,
  buildYoutubeEmbedUrl,
  buildYoutubeWatchUrl,
  getCoachCardsByMode,
  getNextWrappedIndex,
  type CoachAnswer,
} from '@/lib/sailor-coach';
import { playSunsetConch } from '@/lib/conch-audio';
import { useCrew } from '@/components/crew/CrewProvider';
import { useVoiceGuideSession } from '@/components/shared/useVoiceGuideSession';
import VoiceGuidePanel from '@/components/shared/VoiceGuidePanel';

export const COCKPIT_RADIO_EVENT = 'sur-la-mer:cockpit-companion';

export interface CockpitCompanionEventDetail {
  tab: 'voice' | 'coach' | 'radio';
  trackId?: string;
  autoPlay?: boolean;
}

export function dispatchCockpitCompanionEvent(detail: CockpitCompanionEventDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<CockpitCompanionEventDetail>(COCKPIT_RADIO_EVENT, { detail }));
}

type DockTab = 'voice' | 'coach' | 'radio';

export default function CockpitCompanionDock() {
  const { crew, isLoading: isCrewLoading, openAuthModal } = useCrew();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('voice');
  const [barExpanded, setBarExpanded] = useState(false);

  // Coach Salty state
  const [coachMode, setCoachMode] = useState<CoachModeId>('first-timer');
  const [cardIndex, setCardIndex] = useState(0);
  const [questionInput, setQuestionInput] = useState('');
  const [coachReply, setCoachReply] = useState<CoachAnswer | null>(null);
  const [copiedCard, setCopiedCard] = useState(false);

  // Buffett Radio state
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // Live Gemini Voice Guide session (persists across route navigation & minimize)
  const voiceSession = useVoiceGuideSession({
    crew,
    onSessionStarted: () => setIsPlaying(false),
    onPlayRadioTrack: (trackId) => {
      const idx = BUFFETT_VOYAGE_TRACKS.findIndex((t) => t.id === trackId);
      setTrackIndex(idx >= 0 ? idx : 0);
      setIsPlaying(true);
    },
    onStopRadio: () => setIsPlaying(false),
    onStatusAnnouncement: setStatusMessage,
  });
  const isVoiceLive = voiceSession.status === 'live' || voiceSession.status === 'connecting';

  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const compactTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const modeCards = getCoachCardsByMode(coachMode);
  const safeCardIndex = getNextWrappedIndex(cardIndex, modeCards.length, 0);
  const activeCard = modeCards[safeCardIndex] ?? modeCards[0];
  const activeTrack = BUFFETT_VOYAGE_TRACKS[trackIndex] ?? BUFFETT_VOYAGE_TRACKS[0];

  useEffect(() => {
    const handleCustomEvent = (event: Event) => {
      const custom = event as CustomEvent<CockpitCompanionEventDetail>;
      if (!custom.detail) return;
      setActiveTab(custom.detail.tab);
      setIsOpen(true);

      if (custom.detail.trackId) {
        const idx = BUFFETT_VOYAGE_TRACKS.findIndex((t) => t.id === custom.detail.trackId);
        if (idx >= 0) {
          setTrackIndex(idx);
        }
      }
      if (custom.detail.autoPlay) {
        setIsPlaying(true);
      }
    };

    window.addEventListener(COCKPIT_RADIO_EVENT, handleCustomEvent);
    return () => window.removeEventListener(COCKPIT_RADIO_EVENT, handleCustomEvent);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        window.requestAnimationFrame(() => {
          if (lastTriggerRef.current && lastTriggerRef.current.isConnected) {
            lastTriggerRef.current.focus();
          } else {
            compactTriggerRef.current?.focus();
          }
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  function openDock(tab: DockTab, triggerEl: HTMLButtonElement | null) {
    lastTriggerRef.current = triggerEl;
    setActiveTab(tab);
    setIsOpen(true);
  }

  function closeDock() {
    setIsOpen(false);
    window.requestAnimationFrame(() => {
      if (lastTriggerRef.current && lastTriggerRef.current.isConnected) {
        lastTriggerRef.current.focus();
      } else {
        compactTriggerRef.current?.focus();
      }
    });
  }

  function handleModeChange(nextMode: CoachModeId) {
    setCoachMode(nextMode);
    setCardIndex(0);
    setCopiedCard(false);
  }

  function handleCycleCard(step: number) {
    setCardIndex((prev) => getNextWrappedIndex(prev, modeCards.length, step));
    setCopiedCard(false);
  }

  function handleAskCoach(questionText: string) {
    const trimmed = questionText.trim();
    const reply = answerSailorQuestion(trimmed);
    setCoachReply(reply);
    setStatusMessage(`Coach Salty answered: ${reply.headline}`);
  }

  function handleQuestionSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    handleAskCoach(questionInput);
  }

  async function handleCopyQuote() {
    if (!activeCard || typeof navigator === 'undefined' || !navigator.clipboard) return;
    const text = `Coach Salty (S/V Sur La Mer): "${activeCard.headline}" — ${activeCard.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCard(true);
      setStatusMessage('Copied Coach Salty quote to clipboard.');
      window.setTimeout(() => setCopiedCard(false), 2200);
    } catch {
      setStatusMessage('Copy unavailable in this browser.');
    }
  }

  function handleSoundConch() {
    const fired = playSunsetConch();
    setStatusMessage(
      fired
        ? 'Sunset conch sounded—eyes on the western horizon for the Green Flash.'
        : 'Conch audio unavailable in this browser.'
    );
  }

  function handleSelectTrack(index: number, autoPlay = true) {
    const safeIdx = getNextWrappedIndex(index, BUFFETT_VOYAGE_TRACKS.length, 0);
    setTrackIndex(safeIdx);
    if (autoPlay) {
      setIsPlaying(true);
      setStatusMessage(`Now playing ${BUFFETT_VOYAGE_TRACKS[safeIdx].title} by Jimmy Buffett.`);
    }
  }

  function handleShuffleTrack() {
    if (BUFFETT_VOYAGE_TRACKS.length <= 1) return;
    const randomOffset = Math.floor(Math.random() * (BUFFETT_VOYAGE_TRACKS.length - 1)) + 1;
    handleSelectTrack(trackIndex + randomOffset, true);
  }

  const embedUrl = isPlaying ? buildYoutubeEmbedUrl(activeTrack.youtubeId, true) : null;
  const showFullBarOnDesktop = isVoiceLive || isPlaying || barExpanded || isOpen;

  return (
    <div
      className="fixed bottom-3 right-3 z-40 flex flex-col items-end gap-2 print:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* Screen-reader status announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {statusMessage}
      </div>

      {/* Persistent hidden player keeps Buffett Radio playing when minimized or viewing Coach Salty */}
      {isPlaying && embedUrl && (!isOpen || activeTab !== 'radio') && (
        <iframe
          key={`bg-${activeTrack.youtubeId}`}
          src={embedUrl}
          title={`${activeTrack.title} by ${activeTrack.artist} (background playback)`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          className="pointer-events-none fixed -left-[9999px] h-1 w-1 opacity-0"
          tabIndex={-1}
          aria-hidden="true"
        />
      )}

      {/* Expanded Cockpit Companion Drawer */}
      {isOpen && (
        <section
          id="cockpit-companion-drawer"
          role="dialog"
          aria-modal="false"
          aria-label="Voice Guide, Coach Salty, and Jimmy Buffett Cockpit Radio"
          className="flex max-h-[calc(100dvh-var(--nav-height)-92px)] w-[calc(100vw-1.5rem)] max-w-[416px] flex-col overflow-hidden rounded-2xl border border-[#1B576E] bg-[#FAFBF4] text-[#09384E] shadow-xl"
        >
          {/* Pelagic Header + Tab Bar */}
          <div className="shrink-0 border-b border-[#1B576E] bg-[#09384E] px-4 py-3 text-[#FAFBF4]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                  S/V SUR LA MER &bull; COCKPIT COMPANION
                </p>
                <h2 className="font-display text-2xl tracking-[0.04em] leading-none text-[#FAFBF4] uppercase mt-0.5">
                  {activeTab === 'voice'
                    ? 'VOYAGE VOICE GUIDE'
                    : activeTab === 'coach'
                      ? 'COACH SALTY MCGUFFIN'
                      : 'BUFFETT COCKPIT RADIO'}
                </h2>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeDock}
                aria-label="Minimize Cockpit Companion"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#1B576E] bg-[#062535] text-[#FAFBF4] transition-colors hover:bg-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-[#05202E] p-1"
              role="tablist"
              aria-label="Cockpit Companion Tabs"
            >
              <button
                id="cockpit-tab-voice"
                type="button"
                role="tab"
                aria-selected={activeTab === 'voice'}
                aria-controls="cockpit-tabpanel"
                onClick={() => setActiveTab('voice')}
                className={`inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors ${
                  activeTab === 'voice'
                    ? 'bg-[#FAFBF4] text-[#09384E]'
                    : 'text-[#CBE3E6] hover:text-[#FAFBF4]'
                }`}
              >
                <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Voice</span>
                {isVoiceLive && (
                  <>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-[#D84F29]"
                      aria-hidden="true"
                    />
                    <span className="sr-only"> (live)</span>
                  </>
                )}
              </button>
              <button
                id="cockpit-tab-coach"
                type="button"
                role="tab"
                aria-selected={activeTab === 'coach'}
                aria-controls="cockpit-tabpanel"
                onClick={() => setActiveTab('coach')}
                className={`inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors ${
                  activeTab === 'coach'
                    ? 'bg-[#FAFBF4] text-[#09384E]'
                    : 'text-[#CBE3E6] hover:text-[#FAFBF4]'
                }`}
              >
                <MessageSquareQuote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Coach</span>
              </button>
              <button
                id="cockpit-tab-radio"
                type="button"
                role="tab"
                aria-selected={activeTab === 'radio'}
                aria-controls="cockpit-tabpanel"
                onClick={() => setActiveTab('radio')}
                className={`inline-flex min-h-[40px] touch-manipulation items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors ${
                  activeTab === 'radio'
                    ? 'bg-[#FAFBF4] text-[#09384E]'
                    : 'text-[#CBE3E6] hover:text-[#FAFBF4]'
                }`}
              >
                <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Radio</span>
                {isPlaying && (
                  <>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-[#D84F29]"
                      aria-hidden="true"
                    />
                    <span className="sr-only"> (playing)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div
            id="cockpit-tabpanel"
            role="tabpanel"
            aria-labelledby={
              activeTab === 'voice'
                ? 'cockpit-tab-voice'
                : activeTab === 'coach'
                  ? 'cockpit-tab-coach'
                  : 'cockpit-tab-radio'
            }
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-4"
          >
            {activeTab === 'voice' ? (
              <VoiceGuidePanel
                crew={crew}
                isCrewLoading={isCrewLoading}
                openAuthModal={openAuthModal}
                session={voiceSession}
              />
            ) : activeTab === 'coach' ? (
              <>
                {/* Mode Selector */}
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Coaching topics">
                  {COACH_MODES.map((mode) => {
                    const selected = mode.id === coachMode;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => handleModeChange(mode.id)}
                        aria-pressed={selected}
                        className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
                          selected
                            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                            : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        {mode.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Current Pep Talk Card */}
                {activeCard && (
                  <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                        {activeCard.kicker}
                      </p>
                      <span className="font-mono text-[10px] font-bold tabular-nums text-[#53717F]">
                        {safeCardIndex + 1} / {modeCards.length}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#09384E] leading-snug">
                      {activeCard.headline}
                    </h3>
                    <p className="text-sm text-[#2D4E5E] leading-relaxed">{activeCard.body}</p>

                    {activeCard.saltyTranslation && (
                      <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-[11px] text-[#1B576E]">
                        {activeCard.saltyTranslation}
                      </div>
                    )}

                    <p className="border-t border-[#D4D7C5] pt-2 text-xs text-[#1B576E]">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                        DECK TIP:{' '}
                      </span>
                      {activeCard.practicalTip}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCycleCard(-1)}
                          aria-label="Previous Coach Salty tip"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCycleCard(1)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                        >
                          <span>Next Tip</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyQuote}
                          aria-label="Copy Coach Salty quote"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                        >
                          {copiedCard ? (
                            <Check className="h-3.5 w-3.5 text-[#1B7A5E]" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleSoundConch}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C39F58] bg-[#FAFBF4] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C] transition-colors hover:bg-[#E3F0F0]"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sound Conch</span>
                      </button>
                    </div>

                    {activeCard.ctaHref && activeCard.ctaLabel && (
                      <Link
                        href={activeCard.ctaHref}
                        onClick={() => setIsOpen(false)}
                        className="inline-flex items-center gap-1.5 pt-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B576E] underline underline-offset-4 hover:text-[#D84F29]"
                      >
                        <span>{activeCard.ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                )}

                {/* Ask Coach Salty Form */}
                <form onSubmit={handleQuestionSubmit} className="space-y-2">
                  <label
                    htmlFor="dock-coach-question"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]"
                  >
                    ASK COACH SALTY ANYTHING ABOUT THE VOYAGE
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="dock-coach-question"
                      name="coachQuestion"
                      type="text"
                      autoComplete="off"
                      value={questionInput}
                      onChange={(e) => setQuestionInput(e.target.value)}
                      placeholder="Seasickness, packing, head, music…"
                      className="min-w-0 flex-1 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-sm text-[#09384E] placeholder:text-[#53717F] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
                    />
                    <button
                      type="submit"
                      aria-label="Ask Coach Salty"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D84F29] text-white transition-colors hover:bg-[#BD3F1D]"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {SAILOR_COACH_QUICK_PROMPTS.slice(0, 4).map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => {
                          setQuestionInput(prompt);
                          handleAskCoach(prompt);
                        }}
                        className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-1 text-[11px] font-medium text-[#1B576E] transition-colors hover:bg-[#E3F0F0]"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </form>

                {coachReply && (
                  <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-3.5 text-[#FAFBF4] space-y-2">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                      COACH SALTY REPLIES
                    </p>
                    <p className="text-sm font-bold leading-snug">{coachReply.headline}</p>
                    <p className="text-xs text-[#E3F0F0] leading-relaxed">{coachReply.answer}</p>
                    <p className="text-xs text-[#C39F58]">{coachReply.practicalTip}</p>
                    <Link
                      href={coachReply.suggestedHref}
                      onClick={() => setIsOpen(false)}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] underline underline-offset-4 hover:text-[#C39F58]"
                    >
                      <span>{coachReply.suggestedLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </>
            ) : (
              /* Tab 2: Jimmy Buffett Cockpit Radio */
              <>
                <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-3.5 text-[#FAFBF4] space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                        TRACK {String(activeTrack.trackNumber).padStart(2, '0')} &bull;{' '}
                        <span className="tabular-nums">{activeTrack.duration}</span>
                      </p>
                      <h3 className="text-base font-bold text-[#FAFBF4] truncate mt-0.5">
                        {activeTrack.title}
                      </h3>
                      <p className="text-xs text-[#CBE3E6] truncate">
                        {activeTrack.artist} &bull; {activeTrack.voyageLeg}
                      </p>
                    </div>
                    <Disc3
                      className={`h-6 w-6 shrink-0 text-[#C39F58] ${isPlaying ? 'motion-safe:animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </div>

                  <p className="text-xs text-[#E3F0F0] leading-relaxed">
                    {activeTrack.coachLinerNote}
                  </p>

                  {/* Player Embed (Opt-in on Play) */}
                  {isPlaying && embedUrl ? (
                    <div className="overflow-hidden rounded-lg border border-[#1B576E] bg-[#05202E]">
                      <iframe
                        key={`vis-${activeTrack.youtubeId}`}
                        src={embedUrl}
                        title={`${activeTrack.title} by ${activeTrack.artist}`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-[175px] w-full border-0"
                      />
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[#1B576E] bg-[#05202E] px-3 py-2.5 text-xs text-[#CBE3E6]">
                      Tap <strong className="text-[#FAFBF4]">Play Track</strong> to stream official Jimmy Buffett audio right inside the cockpit while you browse.
                    </div>
                  )}

                  {/* Transport Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSelectTrack(trackIndex - 1, isPlaying)}
                        aria-label="Previous Jimmy Buffett track"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1B576E] bg-[#062535] text-[#FAFBF4] transition-colors hover:bg-[#1B576E]"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = !isPlaying;
                          setIsPlaying(next);
                          setStatusMessage(
                            next
                              ? `Playing ${activeTrack.title} by Jimmy Buffett.`
                              : 'Cockpit Radio paused.'
                          );
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D]"
                      >
                        {isPlaying ? (
                          <>
                            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            <span>Play Track</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectTrack(trackIndex + 1, isPlaying)}
                        aria-label="Next Jimmy Buffett track"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1B576E] bg-[#062535] text-[#FAFBF4] transition-colors hover:bg-[#1B576E]"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={handleShuffleTrack}
                        aria-label="Shuffle Jimmy Buffett track"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1B576E] bg-[#062535] text-[#C39F58] transition-colors hover:bg-[#1B576E]"
                      >
                        <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleSoundConch}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#C39F58]/60 bg-[#062535] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58] transition-colors hover:bg-[#1B576E]"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Conch</span>
                    </button>
                  </div>
                </div>

                {/* Setlist Picker */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                      9,350 NM BUFFETT SETLIST
                    </p>
                    <div className="flex items-center gap-3">
                      <Link
                        href="/sundowners#cockpit-arcade"
                        onClick={() => setIsOpen(false)}
                        className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C] underline underline-offset-2 hover:text-[#D84F29]"
                      >
                        Cockpit Arcade
                      </Link>
                      <Link
                        href="/sundowners#cockpit-jukebox"
                        onClick={() => setIsOpen(false)}
                        className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#1B576E] underline underline-offset-2 hover:text-[#D84F29]"
                      >
                        Full Jukebox
                      </Link>
                    </div>
                  </div>

                  <ul className="space-y-1">
                    {BUFFETT_VOYAGE_TRACKS.map((track, idx) => {
                      const active = idx === trackIndex;
                      return (
                        <li key={track.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectTrack(idx, true)}
                            aria-pressed={active}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                              active
                                ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                                : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#F2F4E7]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={`font-mono text-[11px] font-bold tabular-nums ${
                                  active ? 'text-[#E5CC8F]' : 'text-[#8C6B2C]'
                                }`}
                              >
                                {String(track.trackNumber).padStart(2, '0')}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold">{track.title}</div>
                                <div
                                  className={`truncate text-[11px] ${
                                    active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                                  }`}
                                >
                                  {track.voyageLeg}
                                </div>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {active && (
                                <span className="rounded-full bg-[#C39F58] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#09384E]">
                                  Playing
                                </span>
                              )}
                              <span
                                className={`font-mono text-[11px] tabular-nums ${
                                  active ? 'text-[#E5CC8F]' : 'text-[#53717F]'
                                }`}
                              >
                                {track.duration}
                              </span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* External Full-Stream Links */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[#D4D7C5] pt-3">
                  <a
                    href={buildYoutubeWatchUrl(activeTrack.youtubeId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={activeTrack.spotifySearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                  >
                    <span>Spotify</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={BUFFETT_ALBUM_LINKS.appleMusic}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                  >
                    <span>Apple Music</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Compact Desktop Idle Pill (lg+ when idle) */}
      {!showFullBarOnDesktop && (
        <div className="hidden lg:inline-flex items-center gap-0.5 rounded-full border border-[#C39F58]/70 bg-[#09384E]/95 p-1 text-[#FAFBF4] shadow-lg backdrop-blur-sm">
          <button
            ref={compactTriggerRef}
            type="button"
            onClick={(e) => openDock(activeTab, e.currentTarget)}
            aria-expanded={isOpen}
            aria-controls="cockpit-companion-drawer"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors hover:bg-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
          >
            <Compass className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
            <span>Cockpit</span>
          </button>
          <button
            type="button"
            onClick={() => setBarExpanded(true)}
            aria-label="Expand cockpit quick controls"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#CBE3E6] transition-colors hover:bg-[#1B576E] hover:text-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Minimized Floating Pill Bar (always on <lg; on lg+ when active/expanded/open) */}
      <div
        className={`${
          showFullBarOnDesktop ? 'flex' : 'flex lg:hidden'
        } items-center gap-1 rounded-full border border-[#C39F58]/70 bg-[#09384E]/95 p-1 lg:p-1.5 text-[#FAFBF4] shadow-lg backdrop-blur-sm`}
      >
        <button
          type="button"
          onClick={(e) => openDock('voice', e.currentTarget)}
          aria-expanded={isOpen && activeTab === 'voice'}
          aria-controls="cockpit-companion-drawer"
          className={`inline-flex min-h-[38px] lg:min-h-[36px] items-center gap-1.5 rounded-full px-2.5 lg:px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
            isVoiceLive
              ? 'bg-[#D84F29] text-white hover:bg-[#BD3F1D]'
              : 'text-[#FAFBF4] hover:bg-[#1B576E]'
          }`}
        >
          <Mic
            className={`h-4 w-4 ${isVoiceLive ? 'text-white' : 'text-[#C39F58]'}`}
            aria-hidden="true"
          />
          <span>{isVoiceLive ? 'Voice Live' : 'Voice Guide'}</span>
          {isVoiceLive && (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-[#FAFBF4]"
              aria-hidden="true"
            />
          )}
        </button>

        {isVoiceLive && (
          <button
            type="button"
            onClick={voiceSession.stopSession}
            aria-label="End Voice Guide call"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#FAFBF4]/30 bg-[#05202E] text-[#FAFBF4] transition-colors hover:bg-[#D84F29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4]"
          >
            <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <span className="h-5 w-px bg-[#1B576E]" aria-hidden="true" />

        <button
          type="button"
          onClick={(e) => openDock('coach', e.currentTarget)}
          aria-expanded={isOpen && activeTab === 'coach'}
          aria-controls="cockpit-companion-drawer"
          className="inline-flex min-h-[38px] lg:min-h-[36px] items-center gap-1.5 rounded-full px-2.5 lg:px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors hover:bg-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
        >
          <Compass className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
          <span className="hidden sm:inline">Coach Salty</span>
          <span className="sm:hidden">Coach</span>
        </button>

        <span className="h-5 w-px bg-[#1B576E]" aria-hidden="true" />

        <button
          type="button"
          onClick={(e) => openDock('radio', e.currentTarget)}
          aria-expanded={isOpen && activeTab === 'radio'}
          aria-controls="cockpit-companion-drawer"
          className="inline-flex min-h-[38px] lg:min-h-[36px] items-center gap-1.5 rounded-full px-2.5 lg:px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors hover:bg-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
        >
          <Radio className="h-4 w-4 text-[#C39F58]" aria-hidden="true" />
          <span className="max-w-[110px] truncate">
            {isPlaying ? activeTrack.title : 'Radio'}
          </span>
          {isPlaying && (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-[#D84F29]"
              aria-hidden="true"
            />
          )}
        </button>

        {isPlaying && (
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStatusMessage('Cockpit Radio stopped.');
            }}
            aria-label="Stop Buffett Radio"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#D84F29] text-white transition-colors hover:bg-[#BD3F1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4]"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          </button>
        )}

        {!isVoiceLive && !isPlaying && !isOpen && barExpanded && (
          <button
            type="button"
            onClick={() => setBarExpanded(false)}
            aria-label="Compact cockpit dock"
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-full text-[#CBE3E6] transition-colors hover:bg-[#1B576E] hover:text-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
