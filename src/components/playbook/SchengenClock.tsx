'use client';

import React, { useState } from 'react';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  Clock,
  ShieldCheck,
  AlertTriangle,
  Globe2,
  Calendar,
  Sparkles,
  Info,
  CheckCircle2,
  Anchor,
} from 'lucide-react';

export function SchengenClock() {
  const playbook = BLUEWATER_PLAYBOOKS.find(p => p.id === 'customs-schengen')!;

  // Interactive Day Allocation sliders
  const [azoresPortugalDays, setAzoresPortugalDays] = useState<number>(18);
  const [gibraltarDays, setGibraltarDays] = useState<number>(5); // Non-Schengen!
  const [spainBalearicDays, setSpainBalearicDays] = useState<number>(24);
  const [italyAmalfiDays, setItalyAmalfiDays] = useState<number>(38);

  const totalSchengenDays = azoresPortugalDays + spainBalearicDays + italyAmalfiDays;
  const remainingSchengenDays = 90 - totalSchengenDays;
  const isOverstay = totalSchengenDays > 90;
  const isNearLimit = totalSchengenDays >= 85 && !isOverstay;

  // Percentage for progress arc
  const percentUsed = Math.min(100, Math.round((totalSchengenDays / 90) * 100));

  return (
    <div className="space-y-8">
      {/* Hero Overview */}
      <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
        <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <Clock className="w-4 h-4 text-cyan-400" />
          <span>European Union & International Maritime Pilotage</span>
        </div>
        <h2 className="text-2xl lg:text-3xl font-extrabold text-white">
          Schengen 90/180-Day Clock & Customs Clearances
        </h2>
        <p className="text-slate-300 text-sm lg:text-base mt-2 leading-relaxed max-w-4xl">
          {playbook.summary}
        </p>

        {/* Highlight Key Fact */}
        <div className="mt-6 bg-[#081726] border border-cyan-500/30 rounded-xl p-4 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-300 leading-relaxed">
            <strong className="text-white">Crucial Rule for US & Non-EU Sailors:</strong> Landing in Horta, Azores (Portugal) is your official entry port into the European Schengen Area. Your 90-day visa-free tourist clock starts the moment your passport is stamped by Portuguese border police (AIMA/SEF). All days spent in Portugal, Spain, and Italy count against this single 90-day pool!
          </div>
        </div>
      </div>

      {/* Interactive 90-Day Schengen Simulator */}
      <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-6 border-b border-[#1e3a54]">
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Globe2 className="w-5 h-5 text-cyan-400" />
              <span>Interactive Schengen Visa Day Allocator</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Adjust your planned days across European stops. Notice how Gibraltar (British territory) freezes the Schengen clock!
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
              isOverstay
                ? 'bg-rose-950 text-rose-300 border-rose-800'
                : isNearLimit
                ? 'bg-amber-950 text-amber-300 border-amber-800'
                : 'bg-emerald-950 text-emerald-300 border-emerald-800'
            }`}>
              {isOverstay ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-400" /> Overstay Danger!
                </>
              ) : isNearLimit ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-400" /> Tight Buffer
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Compliant ({remainingSchengenDays} Days Buffer)
                </>
              )}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Dial / Progress Readout */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 bg-[#081726] rounded-2xl border border-[#182b3d]">
            <div className="relative w-48 h-48 flex items-center justify-center">
              {/* Radial Gauge SVG */}
              <svg viewBox="0 0 120 120" className="w-full h-full transform -rotate-90 select-none">
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke="#1e3a54"
                  strokeWidth="10"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke={isOverstay ? '#f43f5e' : isNearLimit ? '#f59e0b' : '#38bdf8'}
                  strokeWidth="10"
                  strokeDasharray={`${(percentUsed / 100) * 314} 314`}
                  strokeLinecap="round"
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-4xl font-extrabold text-white tracking-tight">
                  {totalSchengenDays}
                </span>
                <span className="text-xs text-slate-400 font-semibold">OF 90 DAYS USED</span>
                <span className={`text-[11px] font-bold mt-1 ${isOverstay ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {remainingSchengenDays >= 0 ? `${remainingSchengenDays} days remaining` : `${Math.abs(remainingSchengenDays)} days overstay`}
                </span>
              </div>
            </div>

            <div className="mt-4 text-center">
              <div className="text-xs font-semibold text-slate-300">
                Landfall: <span className="text-cyan-400">May 15 (Horta, Azores)</span>
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Target Departure: <span className="text-emerald-400">Aug 08 (Capri, Italy)</span>
              </div>
            </div>
          </div>

          {/* Allocation Sliders */}
          <div className="lg:col-span-7 space-y-4">
            {/* Slider 1: Azores & Portugal */}
            <div className="bg-[#081726]/80 p-4 rounded-xl border border-[#1e3a54]">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                  1. Azores & Portugal Mainland (Schengen)
                </span>
                <span className="font-mono text-cyan-400 font-bold">{azoresPortugalDays} Days</span>
              </div>
              <input
                type="range"
                min="7"
                max="30"
                value={azoresPortugalDays}
                onChange={(e) => setAzoresPortugalDays(Number(e.target.value))}
                className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
              <div className="text-[10px] text-slate-400 mt-1">Horta, Faial, Terceira, Sagres & Lagos</div>
            </div>

            {/* Slider 2: Gibraltar (Non-Schengen Clock Freeze!) */}
            <div className="bg-[#0e2a47] p-4 rounded-xl border border-amber-500/40 relative">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-bold text-amber-300 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  2. Gibraltar Stopover (UK — ZERO Schengen Days!)
                </span>
                <span className="font-mono text-amber-300 font-bold">{gibraltarDays} Days (0 Consumed)</span>
              </div>
              <input
                type="range"
                min="1"
                max="14"
                value={gibraltarDays}
                onChange={(e) => setGibraltarDays(Number(e.target.value))}
                className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-amber-400"
              />
              <div className="text-[10px] text-amber-200 mt-1 flex items-center gap-1">
                <Info className="w-3 h-3 text-amber-400 shrink-0" />
                <span>British Overseas Territory outside Schengen; free clock-pause refuge!</span>
              </div>
            </div>

            {/* Slider 3: Spanish Med & Balearics */}
            <div className="bg-[#081726]/80 p-4 rounded-xl border border-[#1e3a54]">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                  3. Spanish Med & Balearics / Mallorca (Schengen)
                </span>
                <span className="font-mono text-sky-400 font-bold">{spainBalearicDays} Days</span>
              </div>
              <input
                type="range"
                min="10"
                max="40"
                value={spainBalearicDays}
                onChange={(e) => setSpainBalearicDays(Number(e.target.value))}
                className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-sky-400"
              />
              <div className="text-[10px] text-slate-400 mt-1">Tarifa, Formentera, Cabrera, Palma de Mallorca & Menorca</div>
            </div>

            {/* Slider 4: Italy & Amalfi Coast */}
            <div className="bg-[#081726]/80 p-4 rounded-xl border border-[#1e3a54]">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  4. Italy: Sardinia, Capri & Amalfi Coast (Schengen)
                </span>
                <span className="font-mono text-emerald-400 font-bold">{italyAmalfiDays} Days</span>
              </div>
              <input
                type="range"
                min="14"
                max="50"
                value={italyAmalfiDays}
                onChange={(e) => setItalyAmalfiDays(Number(e.target.value))}
                className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
              <div className="text-[10px] text-slate-400 mt-1">La Maddalena, Ponza, Capri, Positano, Amalfi & final layover</div>
            </div>
          </div>
        </div>
      </div>

      {/* Sovereign Clearances Across 9,350 NM */}
      <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Anchor className="w-5 h-5 text-cyan-400" />
          <span>Complete 7-Nation Customs & Zarpe Clearance Sequence</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {playbook.stepsOrRules.map((rule, idx) => (
            <div key={idx} className="bg-[#081726] p-4 rounded-xl border border-[#1e3a54] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-bold text-white">{rule.title}</h4>
                  {rule.badge && (
                    <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800 text-[10px] font-semibold">
                      {rule.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{rule.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
