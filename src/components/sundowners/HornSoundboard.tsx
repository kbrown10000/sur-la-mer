'use client';

import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  HORN_SIGNALS,
  TEN_MINUTE_DECK_CHALLENGES,
} from '@/data/cockpit-arcade';
import { evaluateDeckSurvivalScore } from '@/lib/cockpit-arcade';
import { playNauticalSound, type NauticalSoundId } from '@/lib/nautical-audio';

export default function HornSoundboard() {
  const [activeSound, setActiveSound] = useState<NauticalSoundId | null>(null);
  const [liveStatus, setLiveStatus] = useState('');

  // "Survive Your First 10 Minutes on Deck" mini-game state
  const [roundIdx, setRoundIdx] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const currentRound = TEN_MINUTE_DECK_CHALLENGES[roundIdx] ?? TEN_MINUTE_DECK_CHALLENGES[0];
  const chosenOption = currentRound.options.find((o) => o.id === selectedOptionId) ?? null;

  function triggerSound(id: NauticalSoundId, label: string) {
    const ok = playNauticalSound(id);
    setActiveSound(id);
    setLiveStatus(ok ? `Sounded ${label}.` : 'Audio unavailable in this browser.');
    window.setTimeout(() => {
      setActiveSound((prev) => (prev === id ? null : prev));
    }, 1200);
  }

  function handleAnswerRound(optionId: string) {
    if (selectedOptionId !== null) return;
    const option = currentRound.options.find((o) => o.id === optionId);
    if (!option) return;
    setSelectedOptionId(optionId);
    if (option.isCorrect) {
      setScore((prev) => prev + 1);
    }
  }

  function handleNextRound() {
    if (roundIdx + 1 >= TEN_MINUTE_DECK_CHALLENGES.length) {
      setFinished(true);
      return;
    }
    setRoundIdx((prev) => prev + 1);
    setSelectedOptionId(null);
  }

  function handleRestartDrill() {
    setRoundIdx(0);
    setSelectedOptionId(null);
    setScore(0);
    setFinished(false);
  }

  const finalVerdict = evaluateDeckSurvivalScore(score, TEN_MINUTE_DECK_CHALLENGES.length);

  return (
    <div id="horn-soundboard" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveStatus}
      </div>

      {/* Left 7 Cols: 7-Signal Nautical Soundboard */}
      <div className="lg:col-span-7 rounded-2xl border border-[#1B576E] bg-[#09384E] p-6 text-[#FAFBF4] space-y-5">
        <div className="border-b border-[#1B576E] pb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
              WEB AUDIO BRIDGE CONSOLE &bull; 7 MARITIME SIGNALS
            </p>
            <h3 className="font-display text-3xl tracking-[0.04em] uppercase leading-none mt-1">
              SHIP&apos;S HORN &amp; BELL SOUNDBOARD
            </h3>
            <p className="text-xs text-[#CBE3E6] mt-1">
              Tap any brass signal to hear the real horn or ship&apos;s bell—plus Coach Salty&apos;s honest harbor translation.
            </p>
          </div>
          <Bell className="h-5 w-5 shrink-0 text-[#C39F58]" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {HORN_SIGNALS.map((signal) => {
            const playing = activeSound === signal.id;
            return (
              <button
                key={signal.id}
                type="button"
                onClick={() => triggerSound(signal.id, signal.title)}
                className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                  playing
                    ? 'border-[#D84F29] bg-[#05202E]'
                    : 'border-[#1B576E] bg-[#062535] hover:border-[#C39F58] hover:bg-[#0E465F]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                      {signal.codeLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-[#A5CED4]">
                      <Volume2
                        className={`h-3.5 w-3.5 ${playing ? 'text-[#D84F29]' : 'text-[#C39F58]'}`}
                        aria-hidden="true"
                      />
                      {signal.durationBadge}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#FAFBF4]">{signal.title}</p>
                  <p className="text-[11px] text-[#A5CED4] leading-snug">{signal.officialRule}</p>
                </div>

                <p className="mt-3 border-t border-[#1B576E]/80 pt-2 text-xs text-[#E3F0F0]">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58]">
                    SALTY:{' '}
                  </span>
                  {signal.coachTranslation}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right 5 Cols: "Survive Your First 10 Minutes on Deck" Quick Drill */}
      <div className="lg:col-span-5 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 text-[#09384E] space-y-5">
        <div className="border-b border-[#D4D7C5] pb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              COACH SALTY&apos;S RAPID DRILL
            </p>
            <h3 className="font-display text-3xl tracking-[0.04em] uppercase leading-none mt-1">
              SURVIVE YOUR FIRST 10 MINUTES
            </h3>
          </div>
          <ShieldAlert className="h-5 w-5 shrink-0 text-[#D84F29]" aria-hidden="true" />
        </div>

        {!finished ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#53717F] tabular-nums">
              <span>
                ROUND {roundIdx + 1} / {TEN_MINUTE_DECK_CHALLENGES.length}
              </span>
              <span className="text-[#1B7A5E]">SCORE: {score}</span>
            </div>

            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-3">
              <p className="text-sm font-bold text-[#09384E] leading-snug">
                {currentRound.situation}
              </p>

              {currentRound.soundId && (
                <button
                  type="button"
                  onClick={() => triggerSound(currentRound.soundId!, 'Challenge horn signal')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#C39F58] bg-[#FAFBF4] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C] transition-colors hover:bg-[#E3F0F0]"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play Horn Clue</span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              {currentRound.options.map((opt) => {
                const isSelected = selectedOptionId === opt.id;
                const reveal = selectedOptionId !== null;
                let styleClass =
                  'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]';
                if (reveal && opt.isCorrect) {
                  styleClass = 'border-[#1B7A5E] bg-[#E3F0F0] text-[#09384E] font-semibold';
                } else if (reveal && isSelected && !opt.isCorrect) {
                  styleClass = 'border-[#D84F29] bg-[#F2F4E7] text-[#09384E]';
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={reveal}
                    onClick={() => handleAnswerRound(opt.id)}
                    className={`flex w-full items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors ${styleClass}`}
                  >
                    <span>{opt.label}</span>
                    {reveal && opt.isCorrect && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B7A5E]" aria-hidden="true" />
                    )}
                    {reveal && isSelected && !opt.isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0 text-[#D84F29]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {chosenOption && (
              <div
                className="rounded-xl border border-[#1B576E] bg-[#09384E] p-4 text-[#FAFBF4] space-y-3"
                aria-live="polite"
              >
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                  {chosenOption.isCorrect ? 'PASSING GRADE' : 'COACH SALTY BLOWS THE WHISTLE'}
                </p>
                <p className="text-xs sm:text-sm text-[#E3F0F0] leading-relaxed">
                  {chosenOption.coachReaction}
                </p>
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#D84F29] px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D]"
                >
                  <span>
                    {roundIdx + 1 >= TEN_MINUTE_DECK_CHALLENGES.length
                      ? 'See Final Verdict'
                      : 'Next Situation'}
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-5 text-[#FAFBF4] space-y-3" aria-live="polite">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58] tabular-nums">
              DRILL COMPLETE &bull; {score} / {TEN_MINUTE_DECK_CHALLENGES.length} CORRECT
            </p>
            <h4 className="font-display text-3xl tracking-[0.04em] uppercase leading-none">
              {finalVerdict.rank}
            </h4>
            <p className="text-sm text-[#E3F0F0] leading-relaxed">{finalVerdict.verdict}</p>
            <button
              type="button"
              onClick={handleRestartDrill}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#D84F29] px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Run Drill Again</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
