'use client';

import React from 'react';
import Link from 'next/link';
import { LandfallOption, SailorPassage } from '@/types/passages';
import {
  Anchor,
  ArrowRight,
  Compass,
  MapPin,
  Plane,
  Sunrise,
  Utensils,
} from 'lucide-react';

interface LandfallExplorerProps {
  passage: SailorPassage;
  selectedOptionId: string;
  onSelectOption: (id: string) => void;
}

export default function LandfallExplorer({
  passage,
  selectedOptionId,
  onSelectOption,
}: LandfallExplorerProps) {
  const activeOption: LandfallOption =
    passage.landfallOptions.find((o) => o.id === selectedOptionId) ??
    passage.landfallOptions[0];

  const adjustedNM = Math.max(120, passage.totalNM + activeOption.distanceDeltaNM);

  return (
    <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            THE JOY OF LANDFALL &amp; CHOICES AT THE END OF THE RUN
          </p>
          <h3 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
            LANDFALL OPTIONS FOR {passage.shortTitle.toUpperCase()}
          </h3>
          <p className="text-sm text-[#2D4E5E] leading-relaxed">
            {passage.landfallIntro} Pick how you want to end this stretch—whether you want the full iconic port, an earlier wild island stop, or an easy-flight marina.
          </p>
        </div>

        <Link
          href={`/join?port=${activeOption.joinPortSlug}`}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.12em] transition-colors shadow-sm shrink-0"
        >
          <span>Join This Passage</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* 3 Interactive Landfall Choice Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {passage.landfallOptions.map((opt) => {
          const isSelected = opt.id === activeOption.id;
          const deltaLabel =
            opt.distanceDeltaNM === 0
              ? 'Canonical Target'
              : opt.distanceDeltaNM < 0
              ? `${opt.distanceDeltaNM} NM Earlier`
              : `+${opt.distanceDeltaNM} NM Detour`;

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectOption(opt.id)}
              className={`text-left rounded-xl border p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-[#09384E] text-[#FAFBF4] border-[#09384E] shadow-md'
                  : 'bg-[#F2F4E7] text-[#09384E] border-[#D4D7C5] hover:bg-[#E3F0F0]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                      isSelected ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
                    }`}
                  >
                    {opt.vibeTag}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-bold tabular-nums px-2 py-0.5 rounded ${
                      isSelected
                        ? 'bg-[#062535] text-[#CBE3E6]'
                        : 'bg-[#FAFBF4] text-[#1B576E] border border-[#D4D7C5]'
                    }`}
                  >
                    {deltaLabel}
                  </span>
                </div>

                <div className="font-display text-2xl tracking-[0.04em] leading-tight uppercase">
                  {opt.name}
                </div>
                <div
                  className={`font-mono text-[11px] flex items-center gap-1 ${
                    isSelected ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                  }`}
                >
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>{opt.region}</span>
                </div>
              </div>

              <div
                className={`pt-2 border-t text-xs flex items-center justify-between font-mono ${
                  isSelected
                    ? 'border-[#1B576E] text-[#C39F58]'
                    : 'border-[#D4D7C5] text-[#1B576E]'
                }`}
              >
                <span>Approach: {opt.approachDifficulty}</span>
                <span className="font-bold">{isSelected ? 'Selected' : 'Inspect →'}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Landfall Deep-Dive: First 24 Hours Ashore */}
      <div className="rounded-xl border border-[#CBE3E6] bg-[#E3F0F0]/60 p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#1B576E]">
            <Sunrise className="w-4 h-4 text-[#D84F29]" />
            <span>FIRST 24 HOURS AFTER LANDFALL · {activeOption.name.toUpperCase()}</span>
          </div>

          <p className="text-sm sm:text-base text-[#09384E] leading-relaxed font-medium">
            {activeOption.whyPickThis}
          </p>

          <div className="rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] p-4 space-y-1.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8C6B2C]">
              THE LANDFALL RITUAL (ENGINE OFF, HOOK SET)
            </div>
            <p className="text-sm text-[#2D4E5E] leading-relaxed">
              {activeOption.first24Hours}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-2.5">
          <div className="rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] p-3.5 flex items-start gap-2.5">
            <Compass className="w-4 h-4 text-[#1B576E] shrink-0 mt-0.5" />
            <div>
              <div className="font-mono text-[10px] uppercase font-bold text-[#53717F]">
                Adjusted Leg Distance
              </div>
              <div className="text-sm font-bold text-[#09384E] font-mono tabular-nums">
                {adjustedNM.toLocaleString()} NM total from {passage.fromName}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] p-3.5 flex items-start gap-2.5">
            <Anchor className="w-4 h-4 text-[#1B7A5E] shrink-0 mt-0.5" />
            <div>
              <div className="font-mono text-[10px] uppercase font-bold text-[#53717F]">
                Where We Drop the Hook / Tie Up
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#09384E]">
                {activeOption.anchorageOrMarina}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] p-3.5 flex items-start gap-2.5">
            <Utensils className="w-4 h-4 text-[#8C6B2C] shrink-0 mt-0.5" />
            <div>
              <div className="font-mono text-[10px] uppercase font-bold text-[#53717F]">
                First Toast &amp; Meal Ashore
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#09384E]">
                {activeOption.signatureDrinkOrMeal}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAFBF4] border border-[#D4D7C5] p-3.5 flex items-start gap-2.5">
            <Plane className="w-4 h-4 text-[#1B576E] shrink-0 mt-0.5" />
            <div>
              <div className="font-mono text-[10px] uppercase font-bold text-[#53717F]">
                Crew Swap &amp; Visitor Flights
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#09384E]">
                {activeOption.crewSwapEase}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
