'use client';

import React, { useState } from 'react';
import { SUNDOWNER_TIMELINE } from '@/data/sundowners';
import { Clock, Compass, Sparkles, Anchor } from 'lucide-react';

export default function SundownerTimeline() {
  const [activeId, setActiveId] = useState<string>(SUNDOWNER_TIMELINE[1].id);

  const activeStep =
    SUNDOWNER_TIMELINE.find((step) => step.id === activeId) ?? SUNDOWNER_TIMELINE[0];

  return (
    <section aria-labelledby="evening-rhythm-heading" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
            ANCHORAGE CHRONOMETER · 08:30 TO 21:00
          </p>
          <h2
            id="evening-rhythm-heading"
            className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-[0.04em] text-[#09384E] leading-none uppercase"
          >
            THE EVENING RHYTHM AT ANCHOR
          </h2>
          <p className="text-sm sm:text-base text-[#2D4E5E] max-w-2xl leading-relaxed">
            Every bay from Baja to the Amalfi Coast runs on the same gentle clock. Tap any hour below to see how a sundowner unfolds from morning radio net to Cruiser&apos;s Midnight.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-2.5 font-mono text-xs text-[#09384E] shrink-0">
          <Clock className="h-4 w-4 text-[#8C6B2C]" />
          <span className="tabular-nums font-bold">CRUISER&apos;S MIDNIGHT = 21:00</span>
        </div>
      </div>

      {/* Horizontal / Grid Time Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {SUNDOWNER_TIMELINE.map((step) => {
          const isActive = step.id === activeStep.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setActiveId(step.id)}
              aria-pressed={isActive}
              className={`text-left rounded-xl border p-3.5 transition-all ${
                isActive
                  ? 'bg-[#09384E] border-[#09384E] text-[#FAFBF4] shadow-sm'
                  : 'bg-[#FAFBF4] border-[#D4D7C5] text-[#09384E] hover:bg-[#E3F0F0] hover:border-[#1B576E]'
              }`}
            >
              <div
                className={`font-mono text-lg font-bold tabular-nums leading-none ${
                  isActive ? 'text-[#C39F58]' : 'text-[#1B576E]'
                }`}
              >
                {step.time}
              </div>
              <div
                className={`font-mono text-[10px] font-bold uppercase tracking-[0.12em] mt-1.5 ${
                  isActive ? 'text-[#CBE3E6]' : 'text-[#8C6B2C]'
                }`}
              >
                {step.phaseLabel}
              </div>
              <div
                className={`text-xs font-bold mt-1 line-clamp-2 leading-snug ${
                  isActive ? 'text-[#FAFBF4]' : 'text-[#09384E]'
                }`}
              >
                {step.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Chapter Detail Dossier */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#D4D7C5] pb-4">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              {activeStep.phaseLabel}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] mt-0.5 uppercase">
              {activeStep.title}
            </h3>
          </div>
          <span className="font-display text-3xl sm:text-4xl text-[#1B576E] tabular-nums leading-none">
            {activeStep.time} LOCAL
          </span>
        </div>

        <p className="text-sm sm:text-base font-medium text-[#1B576E] mt-4">
          {activeStep.shortHook}
        </p>

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
              <Compass className="h-4 w-4 text-[#1B576E]" />
              <span>What&apos;s Happening</span>
            </div>
            <p className="text-sm text-[#2D4E5E] leading-relaxed">
              {activeStep.whatsHappening}
            </p>
          </div>

          <div className="rounded-xl border border-[#CBE3E6] bg-[#E3F0F0] p-4 space-y-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
              <Sparkles className="h-4 w-4 text-[#8C6B2C]" />
              <span>First-Timer Pro Tip</span>
            </div>
            <p className="text-sm text-[#2D4E5E] leading-relaxed">
              {activeStep.guestTip}
            </p>
          </div>

          <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-4 space-y-2 text-[#EDF1ED]">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
              <Anchor className="h-4 w-4 text-[#C39F58]" />
              <span>Aboard S/V Sur La Mer</span>
            </div>
            <p className="text-sm text-[#CBE3E6] leading-relaxed">
              {activeStep.aboardNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
