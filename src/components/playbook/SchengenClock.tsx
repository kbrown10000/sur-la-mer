'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  AlertTriangle,
  Globe2,
  Info,
  CheckCircle2,
  Anchor,
  ArrowRight,
} from 'lucide-react';

export function SchengenClock() {
  const playbook = BLUEWATER_PLAYBOOKS.find((p) => p.id === 'customs-schengen')!;

  const [azoresPortugalDays, setAzoresPortugalDays] = useState<number>(18);
  const [gibraltarDays, setGibraltarDays] = useState<number>(5);
  const [spainBalearicDays, setSpainBalearicDays] = useState<number>(24);
  const [italyAmalfiDays, setItalyAmalfiDays] = useState<number>(38);

  const totalSchengenDays = azoresPortugalDays + spainBalearicDays + italyAmalfiDays;
  const remainingSchengenDays = 90 - totalSchengenDays;
  const isOverstay = totalSchengenDays > 90;
  const isNearLimit = totalSchengenDays >= 85 && !isOverstay;
  const percentUsed = Math.min(100, Math.round((totalSchengenDays / 90) * 100));

  return (
    <div className="space-y-8">
      {/* Overview */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
          EUROPEAN UNION &amp; MARITIME CLEARANCES
        </p>
        <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
          SCHENGEN 90/180-DAY CLOCK &amp; CUSTOMS
        </h2>
        <p className="text-[#2D4E5E] text-sm lg:text-base mt-2.5 leading-relaxed max-w-4xl">
          {playbook.summary}
        </p>

        <div className="mt-6 bg-[#E3F0F0] border border-[#CBE3E6] rounded-xl p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-[#1B576E] shrink-0 mt-0.5" />
          <div className="text-xs text-[#2D4E5E] leading-relaxed">
            <strong className="text-[#09384E]">Crucial Rule for US &amp; Non-EU Sailors:</strong>{' '}
            Landfall in Horta, Azores (Portugal) officially starts your 90-day Schengen Area clock upon passport stamp. Days spent across Portugal, Spain, and Italy draw from one shared 90-day allowance—while British Gibraltar pauses the clock.
          </div>
        </div>
      </div>

      {/* Interactive 90-Day Allocator */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-5 border-b border-[#D4D7C5]">
          <div>
            <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase flex items-center gap-2">
              <Globe2 className="w-5 h-5 text-[#1B576E]" />
              <span>Interactive Schengen Day Allocator</span>
            </h3>
            <p className="text-xs text-[#2D4E5E] mt-1">
              Slide planned days across Europe. Notice how Gibraltar freezes the visa countdown!
            </p>
          </div>

          <span
            className={`font-mono px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 shrink-0 ${
              isOverstay
                ? 'bg-[#D84F29]/15 text-[#BD3F1D] border-[#D84F29]/40'
                : isNearLimit
                ? 'bg-[#B08B4B]/15 text-[#8C6B2C] border-[#B08B4B]/40'
                : 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/35'
            }`}
          >
            {isOverstay ? (
              <>
                <AlertTriangle className="w-4 h-4" /> Overstay Danger!
              </>
            ) : isNearLimit ? (
              <>
                <AlertTriangle className="w-4 h-4" /> Tight Buffer
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" /> Compliant ({remainingSchengenDays}d Buffer)
              </>
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Gauge */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 bg-[#09384E] text-[#F2F4E7] rounded-2xl border border-[#1B576E]">
            <div className="relative w-48 h-48 flex items-center justify-center">
              <svg viewBox="0 0 120 120" className="w-full h-full transform -rotate-90 select-none">
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke="#1B576E"
                  strokeWidth="10"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke={isOverstay ? '#D84F29' : isNearLimit ? '#C39F58' : '#7BE0B8'}
                  strokeWidth="10"
                  strokeDasharray={`${(percentUsed / 100) * 314} 314`}
                  strokeLinecap="round"
                  className="transition-all duration-300 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display text-5xl text-white tracking-[0.04em] tabular-nums leading-none">
                  {totalSchengenDays}
                </span>
                <span className="font-mono text-[10px] text-[#CBE3E6] font-bold mt-1">
                  OF 90 DAYS USED
                </span>
                <span
                  className={`font-mono text-[11px] font-bold mt-1 ${
                    isOverstay ? 'text-[#F28C6E]' : 'text-[#7BE0B8]'
                  }`}
                >
                  {remainingSchengenDays >= 0
                    ? `${remainingSchengenDays} days left`
                    : `${Math.abs(remainingSchengenDays)} days over`}
                </span>
              </div>
            </div>

            <div className="mt-4 text-center font-mono text-xs">
              <div className="text-[#CBE3E6]">
                Entry: <span className="text-[#C39F58] font-bold">May 15 (Horta, Azores)</span>
              </div>
              <div className="text-[#CBE3E6] mt-0.5">
                Finale: <span className="text-[#7BE0B8] font-bold">Aug 08 (Capri, Italy)</span>
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#F2F4E7] p-4 rounded-xl border border-[#D4D7C5]">
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="font-bold text-[#09384E] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1B576E]" />
                  1. Azores &amp; Mainland Portugal (Schengen)
                </span>
                <span className="font-mono text-[#1B576E] font-bold tabular-nums">
                  {azoresPortugalDays} Days
                </span>
              </div>
              <input
                type="range"
                min="7"
                max="30"
                value={azoresPortugalDays}
                onChange={(e) => setAzoresPortugalDays(Number(e.target.value))}
                className="w-full h-2 bg-[#E3F0F0] rounded-lg appearance-none cursor-pointer accent-[#1B576E]"
              />
              <div className="text-[11px] text-[#53717F] mt-1">
                Horta, Faial, Terceira, Sagres &amp; Lagos
              </div>
            </div>

            <div className="bg-[#B08B4B]/12 p-4 rounded-xl border border-[#B08B4B]/45">
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="font-bold text-[#09384E] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#8C6B2C]" />
                  2. Gibraltar Stopover (UK — ZERO Schengen Days!)
                </span>
                <span className="font-mono text-[#8C6B2C] font-bold tabular-nums">
                  {gibraltarDays} Days (0 Used)
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="14"
                value={gibraltarDays}
                onChange={(e) => setGibraltarDays(Number(e.target.value))}
                className="w-full h-2 bg-[#FAFBF4] rounded-lg appearance-none cursor-pointer accent-[#8C6B2C]"
              />
              <div className="text-[11px] text-[#8C6B2C] font-medium mt-1 flex items-center gap-1">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>British Overseas Territory outside Schengen — pauses the clock!</span>
              </div>
            </div>

            <div className="bg-[#F2F4E7] p-4 rounded-xl border border-[#D4D7C5]">
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="font-bold text-[#09384E] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#367684]" />
                  3. Spanish Med &amp; Balearics (Schengen)
                </span>
                <span className="font-mono text-[#1B576E] font-bold tabular-nums">
                  {spainBalearicDays} Days
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="40"
                value={spainBalearicDays}
                onChange={(e) => setSpainBalearicDays(Number(e.target.value))}
                className="w-full h-2 bg-[#E3F0F0] rounded-lg appearance-none cursor-pointer accent-[#367684]"
              />
              <div className="text-[11px] text-[#53717F] mt-1">
                Tarifa, Formentera, Cabrera, Palma de Mallorca &amp; Menorca
              </div>
            </div>

            <div className="bg-[#F2F4E7] p-4 rounded-xl border border-[#D4D7C5]">
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="font-bold text-[#09384E] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1B7A5E]" />
                  4. Italy: Sardinia, Capri &amp; Amalfi (Schengen)
                </span>
                <span className="font-mono text-[#1B7A5E] font-bold tabular-nums">
                  {italyAmalfiDays} Days
                </span>
              </div>
              <input
                type="range"
                min="14"
                max="50"
                value={italyAmalfiDays}
                onChange={(e) => setItalyAmalfiDays(Number(e.target.value))}
                className="w-full h-2 bg-[#E3F0F0] rounded-lg appearance-none cursor-pointer accent-[#1B7A5E]"
              />
              <div className="text-[11px] text-[#53717F] mt-1">
                La Maddalena, Ponza, Capri, Positano &amp; Amalfi finale
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 7-Nation Clearances */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
        <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-4 flex items-center gap-2">
          <Anchor className="w-5 h-5 text-[#1B576E]" />
          <span>7-Nation Customs &amp; Zarpe Sequence</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {playbook.stepsOrRules.map((rule, idx) => (
            <div
              key={idx}
              className="bg-[#F2F4E7] p-4 rounded-xl border border-[#D4D7C5] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h4 className="text-sm font-bold text-[#09384E]">{rule.title}</h4>
                  {rule.badge && (
                    <span className="font-mono px-2 py-0.5 rounded bg-[#E3F0F0] text-[#1B576E] border border-[#CBE3E6] text-[10px] font-bold shrink-0">
                      {rule.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#2D4E5E] leading-relaxed">{rule.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Contextual Link to Milestones */}
      <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            MEDITERRANEAN &amp; NON-SCHENGEN HAVENS
          </span>
          <h4 className="font-display text-xl text-[#09384E]">
            EXPLORE GIBRALTAR &amp; AMALFI COAST MILESTONES
          </h4>
          <p className="text-xs text-[#2D4E5E] max-w-xl leading-relaxed">
            Review entry customs, VAT exemptions, and anchorage berths for Non-Schengen Gibraltar (Milestone 09) and the Amalfi Coast Grand Finale (Milestone 12).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/ports/gibraltar"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#09384E] bg-[#FAFBF4] hover:bg-[#09384E] hover:text-[#FAFBF4] text-[#09384E] px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors shadow-2xs"
          >
            <span>Gibraltar Pilotage</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/ports/amalfi-italy"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-[#FAFBF4] px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors shadow-2xs"
          >
            <span>Amalfi Finale Dossier</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
