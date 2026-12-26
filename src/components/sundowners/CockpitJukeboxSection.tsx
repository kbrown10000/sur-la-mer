'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  ChevronRight,
  Compass,
  Disc3,
  ExternalLink,
  MessageSquareQuote,
  Play,
  Radio,
  Send,
  Volume2,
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
  buildYoutubeWatchUrl,
  getCoachCardsByMode,
  getNextWrappedIndex,
  type CoachAnswer,
} from '@/lib/sailor-coach';
import { playSunsetConch } from '@/lib/conch-audio';
import { dispatchCockpitCompanionEvent } from '@/components/shared/CockpitCompanionDock';

export default function CockpitJukeboxSection() {
  const [coachMode, setCoachMode] = useState<CoachModeId>('first-timer');
  const [cardIndex, setCardIndex] = useState(0);
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState<CoachAnswer | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(BUFFETT_VOYAGE_TRACKS[0].id);
  const [conchAnnouncement, setConchAnnouncement] = useState('');

  const modeCards = getCoachCardsByMode(coachMode);
  const safeIdx = getNextWrappedIndex(cardIndex, modeCards.length, 0);
  const currentCard = modeCards[safeIdx] ?? modeCards[0];

  function handlePlayInDock(trackId: string) {
    setSelectedTrackId(trackId);
    dispatchCockpitCompanionEvent({ tab: 'radio', trackId, autoPlay: true });
  }

  function handleAsk(raw: string) {
    setReply(answerSailorQuestion(raw));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    handleAsk(question);
  }

  function handleConch() {
    const ok = playSunsetConch();
    setConchAnnouncement(
      ok
        ? 'Sunset conch sounded across the anchorage.'
        : 'Audio playback is unavailable in this browser.'
    );
  }

  return (
    <div id="cockpit-jukebox" className="scroll-mt-24 space-y-8">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {conchAnnouncement}
      </div>

      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
            COCKPIT STEREO &amp; MORALE OFFICER &bull; MARGARITAVILLE TO AMALFI
          </p>
          <h2 className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#09384E] leading-none uppercase">
            JIMMY BUFFETT JUKEBOX &amp; COACH SALTY
          </h2>
          <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
            Nine classic Jimmy Buffett tracks paired leg-by-leg with our 9,350 NM crossing—plus Coach Salty McGuffin, our resident deck comic translating terrifying sailing jargon into plain cockpit English.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handlePlayInDock(selectedTrackId)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white shadow-sm transition-colors hover:bg-[#BD3F1D]"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Launch Buffett Radio</span>
          </button>
          <button
            type="button"
            onClick={handleConch}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
          >
            <Volume2 className="h-4 w-4 text-[#8C6B2C]" aria-hidden="true" />
            <span>Sound 17:30 Conch</span>
          </button>
        </div>
      </div>

      {/* Two-Column Chartroom Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Jimmy Buffett Voyage Setlist */}
        <div className="lg:col-span-7 rounded-2xl border border-[#1B576E] bg-[#09384E] p-6 text-[#FAFBF4] shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1B576E] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#C39F58]/50 bg-[#05202E] text-[#C39F58]">
                <Disc3 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                  OFFICIAL AUDIO EMBEDS &bull; 9 VOYAGE TRACKS
                </p>
                <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none mt-0.5">
                  THE PARROTHEAD PASSAGE SETLIST
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={BUFFETT_ALBUM_LINKS.spotify}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#1B576E] bg-[#062535] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#CBE3E6] transition-colors hover:bg-[#1B576E] hover:text-[#FAFBF4]"
              >
                <span>Spotify</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href={BUFFETT_ALBUM_LINKS.appleMusic}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#1B576E] bg-[#062535] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#CBE3E6] transition-colors hover:bg-[#1B576E] hover:text-[#FAFBF4]"
              >
                <span>Apple Music</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>

          <ul className="divide-y divide-[#1B576E]/70">
            {BUFFETT_VOYAGE_TRACKS.map((track) => {
              const isSelected = track.id === selectedTrackId;
              return (
                <li
                  key={track.id}
                  className={`py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#062535] -mx-3 px-3 rounded-xl border border-[#E5CC8F] shadow-sm'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handlePlayInDock(track.id)}
                      aria-label={`Play ${track.title} by ${track.artist}`}
                      aria-pressed={isSelected}
                      className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D84F29] text-white transition-colors hover:bg-[#BD3F1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58]"
                    >
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    </button>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold tabular-nums text-[#C39F58]">
                          {String(track.trackNumber).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-bold text-[#FAFBF4]">{track.title}</span>
                        {isSelected && (
                          <span className="rounded-full bg-[#C39F58] px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#09384E]">
                            Playing
                          </span>
                        )}
                        <span className="font-mono text-[11px] tabular-nums text-[#A5CED4]">
                          {track.duration}
                        </span>
                      </div>
                      <p className="text-xs text-[#E3F0F0] leading-relaxed">
                        {track.coachLinerNote}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-0.5">
                        <Link
                          href={`/ports/${track.portSlug}`}
                          className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58] hover:underline"
                        >
                          <Compass className="h-3 w-3" aria-hidden="true" />
                          <span>{track.voyageLeg}</span>
                        </Link>
                        <a
                          href={buildYoutubeWatchUrl(track.youtubeId)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#A5CED4] hover:text-[#FAFBF4]"
                        >
                          <span>YouTube</span>
                          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right 5 Cols: Coach Salty McGuffin Desk */}
        <div
          id="sailor-coach"
          className="scroll-mt-24 lg:col-span-5 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 text-[#09384E] shadow-sm space-y-5"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[#D4D7C5] pb-4">
            <div className="space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
                BOSUN &amp; CHIEF MORALE OFFICER
              </p>
              <h3 className="font-display text-3xl tracking-[0.04em] uppercase leading-none">
                COACH SALTY MCGUFFIN
              </h3>
              <p className="text-xs text-[#53717F]">
                40 years at sea, zero patience for hard suitcases, 100% devoted to safe voyages and sunset laughs.
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] text-[#1B576E]">
              <MessageSquareQuote className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          {/* Coaching Topic Switcher */}
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Coach Salty topic modes">
            {COACH_MODES.map((mode) => {
              const active = mode.id === coachMode;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCoachMode(mode.id);
                    setCardIndex(0);
                  }}
                  className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                      : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                  }`}
                >
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em]">
                    {mode.shortLabel}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Pep Talk Card */}
          {currentCard && (
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  {currentCard.kicker}
                </p>
                <span className="font-mono text-[10px] font-bold tabular-nums text-[#53717F]">
                  {safeIdx + 1} / {modeCards.length}
                </span>
              </div>
              <h4 className="text-base font-bold text-[#09384E]">{currentCard.headline}</h4>
              <p className="text-sm text-[#2D4E5E] leading-relaxed">{currentCard.body}</p>
              {currentCard.saltyTranslation && (
                <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 font-mono text-[11px] text-[#1B576E]">
                  {currentCard.saltyTranslation}
                </div>
              )}
              <p className="border-t border-[#D4D7C5] pt-2 text-xs text-[#1B576E]">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                  COACH NOTE:{' '}
                </span>
                {currentCard.practicalTip}
              </p>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setCardIndex((prev) => getNextWrappedIndex(prev, modeCards.length, 1))}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                >
                  <span>Another Pep Talk</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {currentCard.ctaHref && currentCard.ctaLabel && (
                  <Link
                    href={currentCard.ctaHref}
                    className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#1B576E] hover:text-[#D84F29]"
                  >
                    <span>{currentCard.ctaLabel}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Ask Coach Salty Interactive Box */}
          <form onSubmit={handleSubmit} className="space-y-2.5 border-t border-[#D4D7C5] pt-4">
            <label
              htmlFor="sundowners-coach-input"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]"
            >
              GOT A NERVOUS QUESTION? ASK COACH SALTY
            </label>
            <div className="flex items-center gap-2">
              <input
                id="sundowners-coach-input"
                name="sundownersCoachQuestion"
                type="text"
                autoComplete="off"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about seasickness, sharks, Wi-Fi, Buffett…"
                className="min-w-0 flex-1 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
              />
              <button
                type="submit"
                aria-label="Submit question to Coach Salty"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#D84F29] text-white transition-colors hover:bg-[#BD3F1D]"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SAILOR_COACH_QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setQuestion(chip);
                    handleAsk(chip);
                  }}
                  className="rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 py-1 text-xs font-medium text-[#1B576E] transition-colors hover:bg-[#E3F0F0]"
                >
                  {chip}
                </button>
              ))}
            </div>
          </form>

          {reply && (
            <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-4 text-[#FAFBF4] space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                <Anchor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>COACH SALTY ON VHF CH. 68</span>
              </div>
              <p className="text-sm font-bold">{reply.headline}</p>
              <p className="text-xs text-[#E3F0F0] leading-relaxed">{reply.answer}</p>
              <p className="text-xs text-[#C39F58]">{reply.practicalTip}</p>
              <Link
                href={reply.suggestedHref}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] underline underline-offset-4 hover:text-[#C39F58]"
              >
                <span>{reply.suggestedLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-[#D4D7C5] bg-[#E3F0F0] px-3.5 py-2.5 text-xs text-[#09384E]">
            <span className="flex items-center gap-2 font-medium">
              <Radio className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
              <span>Coach Salty &amp; Buffett Radio stay docked on every page.</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
