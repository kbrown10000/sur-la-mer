'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  Award,
  Check,
  Copy,
  Play,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  CREW_RANK_QUESTIONS,
  type CrewRankId,
} from '@/data/cockpit-arcade';
import {
  evaluateCrewRankQuiz,
  formatBoardingPassText,
} from '@/lib/cockpit-arcade';
import { getTrackById } from '@/lib/sailor-coach';
import { dispatchCockpitCompanionEvent } from '@/components/shared/CockpitCompanionDock';

export default function CrewRankQuiz() {
  const [guestName, setGuestName] = useState('');
  const [answers, setAnswers] = useState<Record<string, CrewRankId>>({});
  const [copied, setCopied] = useState(false);

  const answeredCount = Object.keys(answers).length;
  const isComplete = answeredCount === CREW_RANK_QUESTIONS.length;
  const assignedRank = isComplete ? evaluateCrewRankQuiz(answers) : null;
  const recommendedPort = assignedRank
    ? CANONICAL_PORTS.find((p) => p.slug === assignedRank.recommendedPort)
    : null;
  const themeTrack = assignedRank ? getTrackById(assignedRank.themeTrackId) : null;

  function handleSelectOption(questionId: string, rankId: CrewRankId) {
    setAnswers((prev) => ({ ...prev, [questionId]: rankId }));
    setCopied(false);
  }

  function handleReset() {
    setAnswers({});
    setCopied(false);
  }

  async function handleCopyPass() {
    if (!assignedRank || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(formatBoardingPassText(guestName, assignedRank));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Ignore clipboard permission denials cleanly
    }
  }

  return (
    <div id="crew-rank-quiz" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 Cols: 5-Question Quiz */}
      <div className="lg:col-span-7 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4D7C5] pb-4">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              60-SECOND CREW QUALIFICATION
            </p>
            <h3 className="font-display text-3xl tracking-[0.04em] uppercase leading-none text-[#09384E] mt-1">
              WHAT&apos;S YOUR CREW RANK?
            </h3>
          </div>
          <span className="font-mono text-xs font-bold tabular-nums text-[#1B576E]">
            {answeredCount} / {CREW_RANK_QUESTIONS.length} ANSWERED
          </span>
        </div>

        {/* Optional name input for the Boarding Pass */}
        <div className="space-y-1.5">
          <label
            htmlFor="boarding-pass-name"
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]"
          >
            NAME FOR YOUR BOARDING PASS (OPTIONAL)
          </label>
          <input
            id="boarding-pass-name"
            name="guestName"
            type="text"
            autoComplete="name"
            maxLength={40}
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Captain Katie, First Mate Dave…"
            className="w-full rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2.5 text-sm text-[#09384E] placeholder:text-[#53717F] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30"
          />
        </div>

        <ol className="space-y-4">
          {CREW_RANK_QUESTIONS.map((q, qIdx) => {
            const chosenRank = answers[q.id];
            return (
              <li
                key={q.id}
                className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2.5"
              >
                <p className="text-sm font-bold text-[#09384E]">
                  <span className="font-mono text-xs text-[#8C6B2C] mr-2 tabular-nums">
                    0{qIdx + 1}.
                  </span>
                  {q.prompt}
                </p>
                <div className="grid grid-cols-1 gap-1.5" role="group" aria-label={q.prompt}>
                  {q.options.map((opt) => {
                    const selected = chosenRank === opt.rankId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleSelectOption(q.id, opt.rankId)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs sm:text-sm transition-colors ${
                          selected
                            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] font-semibold'
                            : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Right 5 Cols: Vintage Boarding Pass Result */}
      <div className="lg:col-span-5 space-y-4">
        <div
          className="rounded-2xl border border-[#C39F58] bg-[#FAFBF4] shadow-sm overflow-hidden"
          aria-live="polite"
        >
          <div className="border-b border-[#1B576E] bg-[#09384E] px-5 py-4 text-[#FAFBF4]">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#C39F58]">
                S/V SUR LA MER &bull; BOARDING PASS
              </p>
              <Award className="h-5 w-5 text-[#C39F58]" aria-hidden="true" />
            </div>
            <p className="font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none mt-1">
              {assignedRank ? assignedRank.title : 'COMPLETE QUIZ TO ISSUE PASS'}
            </p>
          </div>

          {assignedRank && themeTrack ? (
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 border-b border-dashed border-[#D4D7C5] pb-4">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                    CREW MEMBER
                  </p>
                  <p className="truncate text-sm font-bold text-[#09384E] mt-0.5">
                    {guestName.trim() || 'Honorary Guest'}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                    VHF CALLSIGN
                  </p>
                  <p className="font-mono text-sm font-bold text-[#1B576E] tabular-nums mt-0.5">
                    {assignedRank.callsign}
                  </p>
                </div>
              </div>

              <p className="font-editorial italic text-base text-[#09384E]">
                &ldquo;{assignedRank.motto}&rdquo;
              </p>

              <p className="text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">
                {assignedRank.description}
              </p>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5 space-y-1.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  OFFICIAL ONBOARD DUTIES
                </p>
                <ul className="space-y-1 text-xs text-[#2D4E5E]">
                  {assignedRank.officialDuties.map((duty) => (
                    <li key={duty} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D84F29]" aria-hidden="true" />
                      <span>{duty}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#D4D7C5] bg-[#E3F0F0] p-3">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C]">
                    IDEAL MILESTONE
                  </p>
                  <p className="font-bold text-[#09384E] mt-0.5">
                    {recommendedPort ? recommendedPort.name : assignedRank.recommendedPort}
                  </p>
                </div>
                <div className="rounded-xl border border-[#D4D7C5] bg-[#E3F0F0] p-3">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8C6B2C]">
                    THEME ANTHEM
                  </p>
                  <p className="font-bold text-[#09384E] mt-0.5">{themeTrack.title}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyPass}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied Pass</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy &amp; Text Friends</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    dispatchCockpitCompanionEvent({
                      tab: 'radio',
                      trackId: themeTrack.id,
                      autoPlay: true,
                    })
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                >
                  <Play className="h-3.5 w-3.5 fill-current text-[#D84F29]" aria-hidden="true" />
                  <span>Play Theme</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
                  <span>Print</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#53717F] transition-colors hover:bg-[#F2F4E7]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retake</span>
                </button>
              </div>

              <Link
                href={`/join?port=${assignedRank.recommendedPort}`}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#1B576E] underline underline-offset-4 hover:text-[#D84F29]"
              >
                <Anchor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Claim Your {recommendedPort?.name ?? 'Voyage'} Berth</span>
              </Link>
            </div>
          ) : (
            <div className="p-6 space-y-3 text-center">
              <p className="text-sm text-[#2D4E5E] leading-relaxed">
                Answer all 5 questions on the left to mint your official{' '}
                <strong>S/V Sur La Mer Boarding Pass</strong>, salty crew title, and recommended milestone port.
              </p>
              <div className="mx-auto h-2 w-full max-w-[240px] overflow-hidden rounded-full bg-[#E8EBD8]">
                <div
                  className="h-full bg-[#D84F29] transition-transform duration-300 origin-left"
                  style={{
                    transform: `scaleX(${answeredCount / CREW_RANK_QUESTIONS.length})`,
                  }}
                />
              </div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] tabular-nums">
                {CREW_RANK_QUESTIONS.length - answeredCount} QUESTIONS LEFT
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
