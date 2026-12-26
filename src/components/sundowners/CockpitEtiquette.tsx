'use client';

import React, { useState } from 'react';
import {
  COCKPIT_ETIQUETTE_RULES,
  READINESS_CHECKLIST,
  evaluateReadinessRank,
  type EtiquetteIconKey,
} from '@/data/sundowners';
import {
  CupSoda,
  Footprints,
  Waves,
  UtensilsCrossed,
  Snowflake,
  Volume2,
  CheckSquare,
  Square,
  RotateCcw,
  Award,
} from 'lucide-react';

const RULE_ICONS: Record<EtiquetteIconKey, React.ComponentType<{ className?: string }>> = {
  cup: CupSoda,
  footprints: Footprints,
  waves: Waves,
  utensils: UtensilsCrossed,
  snowflake: Snowflake,
  volume: Volume2,
};

export default function CockpitEtiquette() {
  const [checkedIds, setCheckedIds] = useState<string[]>(['tumbler']);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const readiness = evaluateReadinessRank(checkedIds.length, READINESS_CHECKLIST.length);

  return (
    <section aria-labelledby="cockpit-code-heading" className="space-y-8">
      <div className="space-y-1.5">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
          UNWRITTEN ANCHORAGE ETIQUETTE · ZERO PREACHINESS
        </p>
        <h2
          id="cockpit-code-heading"
          className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-[0.04em] text-[#09384E] leading-none uppercase"
        >
          HOW TO INSTANTLY BELONG IN ANY BAY
        </h2>
        <p className="text-sm sm:text-base text-[#2D4E5E] max-w-3xl leading-relaxed">
          Cruising etiquette isn&apos;t stiff yacht-club formality—it is practical kindness evolved on small boats far from hardware stores. Know these six habits and every cockpit in the fleet will greet you like an old hand.
        </p>
      </div>

      {/* Six Warm Unwritten Rule Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {COCKPIT_ETIQUETTE_RULES.map((rule) => {
          const Icon = RULE_ICONS[rule.icon];
          return (
            <article
              key={rule.id}
              className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#CBE3E6] bg-[#E3F0F0] text-[#1B576E]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#8C6B2C]">
                    RULE {rule.number}
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-[#09384E] leading-snug">
                    {rule.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#1B576E] mt-1">
                    {rule.tagline}
                  </p>
                </div>

                <p className="text-sm text-[#2D4E5E] leading-relaxed">
                  {rule.whyItMatters}
                </p>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3.5">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] mb-1">
                  HOW TO NAIL IT
                </div>
                <p className="text-xs text-[#09384E] leading-relaxed">
                  {rule.howToNailIt}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Interactive Pre-Dinghy Readiness Checklist */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
              BEFORE YOU UNTIE THE DINGHY
            </p>
            <h3 className="font-display text-3xl tracking-[0.04em] text-[#09384E] leading-none uppercase">
              READY TO COME ABOARD?
            </h3>
            <p className="text-sm text-[#2D4E5E] leading-relaxed">
              Check off the five sundowner essentials before stepping off the dock or swim ladder. Works equally well whether you are joining for one sunset in the Exumas or sailing across the Atlantic.
            </p>

            {/* Live Tabular Readiness Meter */}
            <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-5 text-[#EDF1ED] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#C39F58]">
                  <Award className="h-4 w-4" />
                  <span>COCKPIT RANK</span>
                </span>
                <span className="font-mono text-xs font-bold tabular-nums text-[#E5CC8F]">
                  {readiness.checked}/{readiness.total} ({readiness.percent}%)
                </span>
              </div>

              <div className="font-display text-3xl tracking-[0.04em] text-[#FAFBF4] leading-none">
                {readiness.rank.toUpperCase()}
              </div>

              <div className="h-2.5 w-full rounded-full bg-[#062535] overflow-hidden border border-[#1B576E]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${readiness.percent}%`,
                    backgroundColor: readiness.percent === 100 ? '#1B7A5E' : '#C39F58',
                  }}
                />
              </div>

              <p className="text-xs text-[#CBE3E6] leading-relaxed">
                {readiness.summary}
              </p>

              {checkedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCheckedIds([])}
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#CBE3E6] hover:text-[#FAFBF4] transition-colors"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset Checklist</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            {READINESS_CHECKLIST.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  aria-pressed={checked}
                  className={`w-full text-left rounded-xl border p-4 transition-colors flex items-start gap-3.5 ${
                    checked
                      ? 'bg-[#E3F0F0] border-[#1B7A5E] text-[#09384E]'
                      : 'bg-[#F2F4E7] border-[#D4D7C5] text-[#09384E] hover:bg-[#E3F0F0]/60'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {checked ? (
                      <CheckSquare className="h-5 w-5 text-[#1B7A5E]" />
                    ) : (
                      <Square className="h-5 w-5 text-[#53717F]" />
                    )}
                  </span>
                  <span className="space-y-0.5">
                    <span
                      className={`block text-sm font-bold leading-snug ${
                        checked ? 'text-[#09384E]' : 'text-[#09384E]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="block text-xs text-[#53717F] leading-relaxed">
                      {item.detail}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
