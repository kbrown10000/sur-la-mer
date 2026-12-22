'use client';

import React from 'react';
import { SailorPassage } from '@/types/passages';
import {
  Clock,
  Compass,
  ShieldAlert,
  Sparkles,
  Sun,
} from 'lucide-react';

interface RisksAndJoysPanelProps {
  passage: SailorPassage;
}

const SEVERITY_LABEL = {
  high: { text: 'HIGH RESPECT', cls: 'text-[#BD3F1D] bg-[#D84F29]/12 border-[#D84F29]/35' },
  respect: { text: 'SEAMANSHIP', cls: 'text-[#8C6B2C] bg-[#B08B4B]/15 border-[#B08B4B]/40' },
  tactical: { text: 'TACTICAL', cls: 'text-[#1B576E] bg-[#E3F0F0] border-[#CBE3E6]' },
};

export default function RisksAndJoysPanel({ passage }: RisksAndJoysPanelProps) {
  return (
    <div className="space-y-6">
      {/* Side-by-Side Honest Risks & Deep Joys */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: Honest Offshore Risks & Skipper Mitigations */}
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-7 shadow-sm flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#BD3F1D]">
                HONEST BLUEWATER REALITY
              </p>
              <h3 className="font-display text-3xl tracking-[0.04em] text-[#09384E] uppercase flex items-center gap-2 mt-0.5">
                <ShieldAlert className="w-6 h-6 text-[#D84F29] shrink-0" />
                <span>RISKS &amp; WHAT DEMANDS RESPECT</span>
              </h3>
              <p className="text-xs sm:text-sm text-[#2D4E5E] mt-1">
                Every sea leg has teeth. Respecting them openly is how you turn hard miles into safe, joyful stories.
              </p>
            </div>

            <div className="space-y-3.5">
              {passage.risks.map((risk) => {
                const badge = SEVERITY_LABEL[risk.severity];
                return (
                  <div
                    key={risk.title}
                    className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-[#09384E]">
                        {risk.title}
                      </h4>
                      <span
                        className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${badge.cls}`}
                      >
                        {badge.text}
                      </span>
                    </div>
                    <p className="text-xs text-[#2D4E5E] leading-relaxed">
                      {risk.detail}
                    </p>
                    <div className="rounded-lg bg-[#FAFBF4] border border-[#D4D7C5] px-3 py-2 text-xs text-[#09384E]">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#1B7A5E] mr-1.5">
                        Sur La Mer Play:
                      </span>
                      {risk.mitigation}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: The Deep Joy of Being Out on Passage (Pelagic Navy Anchor Card) */}
        <div className="rounded-2xl border border-[#1B576E] bg-[#09384E] text-[#F2F4E7] p-6 sm:p-7 shadow-md flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
                WHY SAILORS LEAVE THE DOCK
              </p>
              <h3 className="font-display text-3xl tracking-[0.04em] text-[#FAFBF4] uppercase flex items-center gap-2 mt-0.5">
                <Sun className="w-6 h-6 text-[#C39F58] shrink-0" />
                <span>THE JOY OF BEING ON PASSAGE</span>
              </h3>
              <p className="text-xs sm:text-sm text-[#CBE3E6] mt-1">
                What happens after the shoreline drops below the stern—when watch rhythm, starlight, and salt air take over.
              </p>
            </div>

            <div className="space-y-3.5">
              {passage.joys.map((joy) => (
                <div
                  key={joy.title}
                  className="rounded-xl border border-[#1B576E] bg-[#062535] p-4 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#FAFBF4] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C39F58] shrink-0" />
                      <span>{joy.title}</span>
                    </h4>
                    <span className="font-mono text-[10px] font-bold uppercase text-[#C39F58]">
                      {joy.moment}
                    </span>
                  </div>
                  <p className="text-xs text-[#CBE3E6] leading-relaxed">
                    {joy.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Watch Rhythm Strip inside the Pelagic Card */}
          <div className="pt-4 border-t border-[#1B576E] space-y-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
              <Clock className="w-3.5 h-3.5" />
              <span>HOW THE DAYS &amp; WATCHES FEEL</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {passage.watchRhythm.map((phase) => (
                <div
                  key={phase.phase}
                  className="rounded-lg bg-[#09384E] border border-[#1B576E] p-3 space-y-1"
                >
                  <div className="font-mono text-[10px] font-bold uppercase text-[#C39F58]">
                    {phase.phase}
                  </div>
                  <p className="text-[11px] text-[#EDF1ED] leading-snug">
                    {phase.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Pacific vs Atlantic Sailor Callout Note */}
      <div className="rounded-2xl border border-[#CBE3E6] bg-[#E3F0F0]/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Compass className="w-5 h-5 text-[#1B576E] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-[#09384E] leading-relaxed">
            <strong>Pacific vs. Atlantic Rhythm:</strong> On the Pacific side (California &rarr; Panama), we mostly coastal-cruise from bay to bay with selective 2–3 day offshore stretches (Baja capes, Tehuantepec, Papagayo). Once through the Canal, the Exumas &rarr; Bermuda (5 days) and Bermuda &rarr; Azores (11 days) deliver true multi-week ocean zen.
          </div>
        </div>
      </div>
    </div>
  );
}
