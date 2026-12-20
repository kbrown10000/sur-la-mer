'use client';

import React, { useState } from 'react';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  ShieldAlert,
  Wind,
  CheckCircle2,
  Calendar,
  Compass,
  Anchor,
  Radio,
  TrendingDown,
  Info,
} from 'lucide-react';

const MONTHS_DATA = [
  { month: 'Oct 2027', leg: 'Santa Barbara → Cabo', pacRisk: 15, atlRisk: 25, ourExposure: 5, status: 'Departing late Oct as Cabo storms cease' },
  { month: 'Nov 2027', leg: 'Cabo → Zihuatanejo', pacRisk: 5, atlRisk: 5, ourExposure: 2, status: 'NW following winds down Mexican coast' },
  { month: 'Dec 2027', leg: 'Zihua → Costa Rica', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Zero tropical cyclones; winter gap wind tactics' },
  { month: 'Jan 2028', leg: 'Costa Rica & Golfito', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Equatorial calm; calm Pacific swell' },
  { month: 'Feb 2028', leg: 'Panama Canal & San Blas', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Dry season trades, Gatun Lake freshwater safe-haven' },
  { month: 'Mar 2028', leg: 'Panama → Grand Cayman', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Pre-season Caribbean trades, flat water' },
  { month: 'Apr 2028', leg: 'Exumas → Bahamas', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Crystal banks, spring calm before hurricane season' },
  { month: 'May 2028', leg: 'Bermuda → Azores', pacRisk: 5, atlRisk: 0, ourExposure: 3, status: 'Azores High spring springboard, Atlantic season opens June 1' },
  { month: 'Jun 2028', leg: 'Azores → Gibraltar', pacRisk: 0, atlRisk: 5, ourExposure: 0, status: 'Safe inside Mediterranean before Atlantic peak' },
  { month: 'Jul 2028', leg: 'Mallorca & Balearics', pacRisk: 0, atlRisk: 30, ourExposure: 0, status: 'Mediterranean summer cruising, zero Atlantic exposure' },
  { month: 'Aug 2028', leg: 'Capri & Amalfi Coast', pacRisk: 0, atlRisk: 65, ourExposure: 0, status: 'Voyage complete in Italy while Atlantic hits peak' },
];

export function HurricaneMatrix() {
  const playbook = BLUEWATER_PLAYBOOKS.find(p => p.id === 'hurricane-avoidance')!;
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(0);

  const activeMonth = MONTHS_DATA[selectedMonthIdx];

  return (
    <div className="space-y-8">
      {/* Hero Overview */}
      <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
        <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span>Meteorological Route Strategy</span>
        </div>
        <h2 className="text-2xl lg:text-3xl font-extrabold text-white">
          Dual-Hurricane Avoidance & The Climatology Valley
        </h2>
        <p className="text-slate-300 text-sm lg:text-base mt-2 leading-relaxed max-w-4xl">
          {playbook.summary}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#1e3a54]">
          <div className="bg-[#081726] p-4 rounded-xl border border-[#182b3d]">
            <div className="text-xs text-slate-400 uppercase font-semibold">Eastern Pacific Season</div>
            <div className="text-lg font-bold text-amber-400 mt-1">May 15 – Nov 30</div>
            <div className="text-xs text-slate-400 mt-1">Cleared by our late Oct departure</div>
          </div>
          <div className="bg-[#081726] p-4 rounded-xl border border-[#182b3d]">
            <div className="text-xs text-slate-400 uppercase font-semibold">North Atlantic Season</div>
            <div className="text-lg font-bold text-amber-400 mt-1">June 1 – Nov 30</div>
            <div className="text-xs text-slate-400 mt-1">Entered Mediterranean prior to June 1</div>
          </div>
          <div className="bg-[#081726] p-4 rounded-xl border border-[#182b3d]">
            <div className="text-xs text-slate-400 uppercase font-semibold">Max Route Exposure</div>
            <div className="text-lg font-bold text-emerald-400 mt-1">&lt; 3% Storm Probability</div>
            <div className="text-xs text-emerald-400 mt-1">Calculated off 50-year NOAA logs</div>
          </div>
        </div>
      </div>

      {/* SVG Risk Valley Graph */}
      <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-cyan-400" />
              <span>The Seasonal Risk Valley Graph</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any month column to inspect vessel passage, storm climatology, and real-time safe havens.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-rose-400">
              <span className="w-3 h-3 rounded-full bg-rose-500/30 border border-rose-500" /> Atlantic Risk
            </span>
            <span className="flex items-center gap-1.5 text-amber-400">
              <span className="w-3 h-3 rounded-full bg-amber-500/30 border border-amber-500" /> Pacific Risk
            </span>
            <span className="flex items-center gap-1.5 text-cyan-400 font-bold">
              <span className="w-3 h-3 rounded-full bg-cyan-400" /> S/V Sur La Mer Track
            </span>
          </div>
        </div>

        {/* SVG Curve */}
        <div className="overflow-x-auto no-scrollbar">
          <div className="min-w-[650px]">
            <svg viewBox="0 0 770 240" className="w-full h-auto select-none">
              <defs>
                <linearGradient id="riskValleyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              <line x1="50" y1="40" x2="730" y2="40" stroke="#1e3a54" strokeDasharray="3 3" />
              <line x1="50" y1="90" x2="730" y2="90" stroke="#1e3a54" strokeDasharray="3 3" />
              <line x1="50" y1="140" x2="730" y2="140" stroke="#1e3a54" strokeDasharray="3 3" />
              <line x1="50" y1="190" x2="730" y2="190" stroke="#1e3a54" strokeWidth="1.5" />

              <text x="35" y="44" fill="#64748b" fontSize="9" textAnchor="end">High</text>
              <text x="35" y="94" fill="#64748b" fontSize="9" textAnchor="end">Med</text>
              <text x="35" y="144" fill="#64748b" fontSize="9" textAnchor="end">Low</text>
              <text x="35" y="194" fill="#64748b" fontSize="9" textAnchor="end">Zero</text>

              {/* Shaded Valley Zone (Nov to May) */}
              <rect x="110" y="30" width="380" height="160" fill="#10b981" fillOpacity="0.05" stroke="#10b981" strokeWidth="1" strokeDasharray="4 4" />
              <text x="300" y="45" fill="#34d399" fontSize="10" fontWeight="bold" textAnchor="middle">
                SAFE CLIMATOLOGY VALLEY (NOVEMBER – MAY)
              </text>

              {/* Pacific Risk Line (Amber) */}
              {/* Oct: 15%, Nov: 5%, Dec..Aug: 0% */}
              <path
                d="M 50,160 Q 110,180 170,190 L 730,190"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
                opacity="0.8"
              />

              {/* Atlantic Risk Line (Rose) */}
              {/* Oct: 25%, Nov: 5%, Dec..Apr: 0%, May: 5%, Jun: 10%, Jul: 30%, Aug: 65% */}
              <path
                d="M 50,140 Q 110,180 170,190 L 430,190 Q 490,185 550,175 Q 610,140 670,110 Q 700,75 730,50"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2"
                opacity="0.8"
              />

              {/* S/V Sur La Mer Actual Route Exposure Line (Cyan, hugging the bottom) */}
              <path
                d="M 50,180 L 110,186 L 170,190 L 230,190 L 290,190 L 350,190 L 410,190 L 470,184 L 530,190 L 590,190 L 650,190 L 730,190"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="3.5"
              />

              {/* Interactive Month Columns & Waypoints */}
              {MONTHS_DATA.map((d, idx) => {
                const x = 50 + idx * 62;
                const isSelected = selectedMonthIdx === idx;

                return (
                  <g
                    key={idx}
                    onClick={() => setSelectedMonthIdx(idx)}
                    className="cursor-pointer"
                  >
                    {/* Hover highlight column */}
                    <rect
                      x={x - 25}
                      y="30"
                      width="50"
                      height="160"
                      fill={isSelected ? '#38bdf8' : 'transparent'}
                      fillOpacity={isSelected ? '0.15' : '0.0'}
                      rx="4"
                      className="transition-all"
                    />

                    {/* Dot on vessel line */}
                    <circle
                      cx={x}
                      cy={190 - (d.ourExposure * 2)}
                      r={isSelected ? '6' : '4'}
                      fill={isSelected ? '#38bdf8' : '#081726'}
                      stroke="#38bdf8"
                      strokeWidth="2"
                    />

                    {/* Month label */}
                    <text
                      x={x}
                      y="215"
                      fill={isSelected ? '#38bdf8' : '#94a3b8'}
                      fontSize="9"
                      fontWeight={isSelected ? 'bold' : 'normal'}
                      textAnchor="middle"
                    >
                      {d.month.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Month Details Strip */}
        <div className="mt-4 bg-[#081726] p-4 rounded-xl border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-white font-bold text-base">{activeMonth.month}</span>
              <span className="text-cyan-400 text-xs font-semibold bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                {activeMonth.leg}
              </span>
            </div>
            <p className="text-slate-300 text-xs">{activeMonth.status}</p>
          </div>

          <div className="flex items-center gap-4 text-xs shrink-0">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase">Route Exposure</span>
              <span className="text-emerald-400 font-bold text-sm">{activeMonth.ourExposure}% Risk</span>
            </div>
            <div className="border-l border-[#1e3a54] pl-4">
              <span className="text-slate-400 block text-[10px] uppercase">Atlantic Basin</span>
              <span className="text-slate-200 font-bold">{activeMonth.atlRisk}% Peak</span>
            </div>
            <div className="border-l border-[#1e3a54] pl-4">
              <span className="text-slate-400 block text-[10px] uppercase">Pacific Basin</span>
              <span className="text-slate-200 font-bold">{activeMonth.pacRisk}% Peak</span>
            </div>
          </div>
        </div>
      </div>

      {/* Rules, GRIB Protocol & Safe Havens */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Rules & Passages */}
        <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Compass className="w-5 h-5 text-cyan-400" />
            <span>Strategic Passage Windows</span>
          </h3>

          <div className="space-y-3">
            {playbook.stepsOrRules.map((step, idx) => (
              <div key={idx} className="bg-[#081726] p-4 rounded-xl border border-[#1e3a54]">
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-sm font-bold text-white">{step.title}</h4>
                  {step.badge && (
                    <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-400 border border-amber-800 text-[10px] font-bold">
                      {step.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Onboard GRIB & Weather Protocol */}
        <div className="space-y-6">
          <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Radio className="w-5 h-5 text-indigo-400" />
              <span>Onboard Forecasting & GRIB Protocol</span>
            </h3>

            <div className="space-y-3 text-xs text-slate-300">
              <div className="bg-[#081726] p-3 rounded-lg border border-[#1e3a54]">
                <strong className="text-white block mb-1">Dual Satellite GRIB Retrieval</strong>
                Daily 0600 & 1800 UTC high-resolution GRIB downloads (ECMWF & GFS models) via Starlink Maritime with backup Iridium GO! offshore data link.
              </div>
              <div className="bg-[#081726] p-3 rounded-lg border border-[#1e3a54]">
                <strong className="text-white block mb-1">3-Hour Barometer Rule</strong>
                Continuous electronic barograph logging. Any pressure drop exceeding 3.0 millibars in a 3-hour period triggers immediate storm preparation and sail shortening.
              </div>
              <div className="bg-[#081726] p-3 rounded-lg border border-[#1e3a54]">
                <strong className="text-white block mb-1">PredictWind Routing Algorithms</strong>
                Ensemble weather routing running 4 independent meteorology models (ECMWF, SPIRE, UKMO, GFS) computing optimal course lines for waves and winds.
              </div>
            </div>
          </div>

          {/* Hurricane Safe Haven Ports */}
          <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
            <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
              <Anchor className="w-5 h-5 text-emerald-400" />
              <span>Certified Hurricane Holes on Route</span>
            </h3>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-[#081726] p-2.5 rounded-lg border border-[#182b3d]">
                <span className="font-bold text-white block">Gatun Lake (Panama)</span>
                <span className="text-[11px] text-emerald-400">85ft elevation freshwater lake, 360° jungle hills. Ultimate shelter.</span>
              </div>
              <div className="bg-[#081726] p-2.5 rounded-lg border border-[#182b3d]">
                <span className="font-bold text-white block">Bahía Tortugas (Baja)</span>
                <span className="text-[11px] text-slate-400">Deep semi-enclosed bay protected from SW swells.</span>
              </div>
              <div className="bg-[#081726] p-2.5 rounded-lg border border-[#182b3d]">
                <span className="font-bold text-white block">St. George's (Bermuda)</span>
                <span className="text-[11px] text-slate-400">Enclosed natural harbor behind narrow Town Cut channel.</span>
              </div>
              <div className="bg-[#081726] p-2.5 rounded-lg border border-[#182b3d]">
                <span className="font-bold text-white block">Horta Breakwater (Azores)</span>
                <span className="text-[11px] text-slate-400">Massive volcanic stone sea wall facing Mount Pico.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
