'use client';

import React, { useState } from 'react';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  Compass,
  Anchor,
  Radio,
  TrendingDown,
} from 'lucide-react';

const MONTHS_DATA = [
  { month: 'Oct 2027', leg: 'Santa Barbara → Cabo', pacRisk: 15, atlRisk: 25, ourExposure: 5, status: 'Departing late Oct as Cabo tropical storms cease' },
  { month: 'Nov 2027', leg: 'Cabo → Zihuatanejo', pacRisk: 5, atlRisk: 5, ourExposure: 2, status: 'NW following trade winds down Mexican coast' },
  { month: 'Dec 2027', leg: 'Zihua → Costa Rica', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Zero tropical cyclones; winter gap-wind coastal tactics' },
  { month: 'Jan 2028', leg: 'Costa Rica & Golfito', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Equatorial dry season with settled Pacific swell' },
  { month: 'Feb 2028', leg: 'Panama Canal & San Blas', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Dry season trades; Gatun Lake freshwater safe-haven' },
  { month: 'Mar 2028', leg: 'Panama → Grand Cayman', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Pre-season Caribbean trade reach, clear skies' },
  { month: 'Apr 2028', leg: 'Exumas → Bahamas', pacRisk: 0, atlRisk: 0, ourExposure: 0, status: 'Crystal turquoise banks well ahead of hurricane season' },
  { month: 'May 2028', leg: 'Bermuda → Azores', pacRisk: 5, atlRisk: 0, ourExposure: 3, status: 'Azores High springboard before Atlantic season opens June 1' },
  { month: 'Jun 2028', leg: 'Azores → Gibraltar', pacRisk: 0, atlRisk: 5, ourExposure: 0, status: 'Safely inside Mediterranean before Atlantic storms build' },
  { month: 'Jul 2028', leg: 'Mallorca & Balearics', pacRisk: 0, atlRisk: 30, ourExposure: 0, status: 'Mediterranean summer cruising, zero tropical cyclone exposure' },
  { month: 'Aug 2028', leg: 'Capri & Amalfi Coast', pacRisk: 0, atlRisk: 65, ourExposure: 0, status: 'Voyage triumphant in Italy while Atlantic basin hits peak' },
];

export function HurricaneMatrix() {
  const playbook = BLUEWATER_PLAYBOOKS.find((p) => p.id === 'hurricane-avoidance')!;
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(0);

  const activeMonth = MONTHS_DATA[selectedMonthIdx];

  return (
    <div className="space-y-8">
      {/* Hero Overview */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
          METEOROLOGICAL ROUTE STRATEGY
        </p>
        <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
          DUAL-HURRICANE AVOIDANCE &amp; CLIMATOLOGY VALLEY
        </h2>
        <p className="text-[#2D4E5E] text-sm lg:text-base mt-2.5 leading-relaxed max-w-4xl">
          {playbook.summary}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#D4D7C5]">
          <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
            <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
              Eastern Pacific Season
            </div>
            <div className="font-display text-2xl text-[#8C6B2C] mt-1 tracking-[0.03em]">
              MAY 15 – NOV 30
            </div>
            <div className="text-xs text-[#2D4E5E] mt-1">Cleared cleanly by late-Oct departure</div>
          </div>
          <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
            <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
              North Atlantic Season
            </div>
            <div className="font-display text-2xl text-[#BD3F1D] mt-1 tracking-[0.03em]">
              JUNE 1 – NOV 30
            </div>
            <div className="text-xs text-[#2D4E5E] mt-1">Inside the Mediterranean by June 1</div>
          </div>
          <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
            <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
              Max Route Exposure
            </div>
            <div className="font-display text-2xl text-[#1B7A5E] mt-1 tracking-[0.03em]">
              &lt; 3% STORM RISK
            </div>
            <div className="text-xs text-[#2D4E5E] mt-1">Verified against 50-year NOAA logs</div>
          </div>
        </div>
      </div>

      {/* Sunlit Climatology Valley SVG Chart */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-[#1B576E]" />
              <span>Seasonal Risk Valley Graph</span>
            </h3>
            <p className="text-xs text-[#2D4E5E] mt-1">
              Click any month column to inspect leg position, basin storm climatology, and route exposure.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-[#BD3F1D]">
              <span className="w-3 h-3 rounded-full bg-[#D84F29]/25 border border-[#D84F29]" /> Atlantic Risk
            </span>
            <span className="flex items-center gap-1.5 text-[#8C6B2C]">
              <span className="w-3 h-3 rounded-full bg-[#B08B4B]/25 border border-[#B08B4B]" /> Pacific Risk
            </span>
            <span className="flex items-center gap-1.5 text-[#09384E] font-bold">
              <span className="w-3 h-3 rounded-full bg-[#09384E]" /> S/V Sur La Mer
            </span>
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar bg-[#E3F0F0] border border-[#CBE3E6] rounded-xl p-3">
          <div className="min-w-[650px]">
            <svg viewBox="0 0 770 240" className="w-full h-auto select-none">
              {/* Grid Lines */}
              <line x1="50" y1="40" x2="730" y2="40" stroke="#9CBBC4" strokeDasharray="3 3" />
              <line x1="50" y1="90" x2="730" y2="90" stroke="#9CBBC4" strokeDasharray="3 3" />
              <line x1="50" y1="140" x2="730" y2="140" stroke="#9CBBC4" strokeDasharray="3 3" />
              <line x1="50" y1="190" x2="730" y2="190" stroke="#09384E" strokeWidth="1.5" />

              <text x="38" y="44" fill="#53717F" fontSize="9" fontWeight="700" textAnchor="end">High</text>
              <text x="38" y="94" fill="#53717F" fontSize="9" fontWeight="700" textAnchor="end">Med</text>
              <text x="38" y="144" fill="#53717F" fontSize="9" fontWeight="700" textAnchor="end">Low</text>
              <text x="38" y="194" fill="#53717F" fontSize="9" fontWeight="700" textAnchor="end">Zero</text>

              {/* Safe Climatology Valley Shaded Zone */}
              <rect
                x="110"
                y="26"
                width="380"
                height="164"
                fill="#1B7A5E"
                fillOpacity="0.1"
                stroke="#1B7A5E"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x="300"
                y="42"
                fill="#1B7A5E"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                SAFE CLIMATOLOGY VALLEY (NOVEMBER – MAY)
              </text>

              {/* Pacific Risk Curve */}
              <path
                d="M 50,160 Q 110,180 170,190 L 730,190"
                fill="none"
                stroke="#B08B4B"
                strokeWidth="2.5"
              />

              {/* Atlantic Risk Curve */}
              <path
                d="M 50,140 Q 110,180 170,190 L 430,190 Q 490,185 550,175 Q 610,140 670,110 Q 700,75 730,50"
                fill="none"
                stroke="#D84F29"
                strokeWidth="2.5"
              />

              {/* S/V Sur La Mer Track */}
              <path
                d="M 50,180 L 110,186 L 170,190 L 230,190 L 290,190 L 350,190 L 410,190 L 470,184 L 530,190 L 590,190 L 650,190 L 730,190"
                fill="none"
                stroke="#09384E"
                strokeWidth="3.5"
              />

              {/* Interactive Columns */}
              {MONTHS_DATA.map((d, idx) => {
                const x = 50 + idx * 62;
                const isSelected = selectedMonthIdx === idx;

                return (
                  <g
                    key={idx}
                    onClick={() => setSelectedMonthIdx(idx)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 25}
                      y="26"
                      width="50"
                      height="164"
                      fill={isSelected ? '#1B576E' : 'transparent'}
                      fillOpacity={isSelected ? '0.16' : '0'}
                      rx="4"
                    />
                    <circle
                      cx={x}
                      cy={190 - d.ourExposure * 2}
                      r={isSelected ? '6.5' : '4.5'}
                      fill={isSelected ? '#D84F29' : '#FAFBF4'}
                      stroke="#09384E"
                      strokeWidth="2"
                    />
                    <text
                      x={x}
                      y="214"
                      fill={isSelected ? '#09384E' : '#53717F'}
                      fontSize="9.5"
                      fontWeight={isSelected ? '700' : '600'}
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

        {/* Selected Month Readout Bar */}
        <div className="mt-4 bg-[#09384E] text-[#F2F4E7] p-4 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-display text-2xl tracking-[0.04em] text-white uppercase leading-none">
                {activeMonth.month}
              </span>
              <span className="font-mono text-[#C39F58] text-xs font-bold bg-[#062535] px-2.5 py-0.5 rounded border border-[#B08B4B]/40">
                {activeMonth.leg}
              </span>
            </div>
            <p className="text-[#CBE3E6] text-xs">{activeMonth.status}</p>
          </div>

          <div className="flex items-center gap-5 text-xs shrink-0 tabular-nums">
            <div>
              <span className="font-mono text-[#CBE3E6] block text-[10px] uppercase">Route Risk</span>
              <span className="font-mono text-[#7BE0B8] font-bold text-sm">
                {activeMonth.ourExposure}%
              </span>
            </div>
            <div className="border-l border-[#1B576E] pl-4">
              <span className="font-mono text-[#CBE3E6] block text-[10px] uppercase">Atlantic</span>
              <span className="font-mono text-white font-bold">{activeMonth.atlRisk}% Peak</span>
            </div>
            <div className="border-l border-[#1B576E] pl-4">
              <span className="font-mono text-[#CBE3E6] block text-[10px] uppercase">Pacific</span>
              <span className="font-mono text-white font-bold">{activeMonth.pacRisk}% Peak</span>
            </div>
          </div>
        </div>
      </div>

      {/* Rules, GRIB Protocol & Safe Havens */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
          <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-4 flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#1B576E]" />
            <span>Strategic Passage Windows</span>
          </h3>

          <div className="space-y-3">
            {playbook.stepsOrRules.map((step, idx) => (
              <div
                key={idx}
                className="bg-[#F2F4E7] p-4 rounded-xl border border-[#D4D7C5]"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h4 className="text-sm font-bold text-[#09384E]">{step.title}</h4>
                  {step.badge && (
                    <span className="font-mono px-2 py-0.5 rounded bg-[#B08B4B]/15 text-[#8C6B2C] border border-[#B08B4B]/40 text-[10px] font-bold shrink-0">
                      {step.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#2D4E5E] leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
            <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-4 flex items-center gap-2">
              <Radio className="w-5 h-5 text-[#1B576E]" />
              <span>Onboard GRIB &amp; Weather Protocol</span>
            </h3>

            <div className="space-y-3 text-xs text-[#2D4E5E]">
              <div className="bg-[#F2F4E7] p-3.5 rounded-xl border border-[#D4D7C5]">
                <strong className="text-[#09384E] block mb-1">Dual Satellite GRIB Retrieval</strong>
                Daily 0600 &amp; 1800 UTC high-resolution GRIB pulls (ECMWF &amp; GFS) via Starlink Maritime with Iridium GO! backup.
              </div>
              <div className="bg-[#F2F4E7] p-3.5 rounded-xl border border-[#D4D7C5]">
                <strong className="text-[#09384E] block mb-1">3-Hour Barometer Rule</strong>
                Continuous electronic barograph logging. Any drop exceeding 3.0 mb in 3 hours triggers immediate sail shortening and squall watch.
              </div>
              <div className="bg-[#F2F4E7] p-3.5 rounded-xl border border-[#D4D7C5]">
                <strong className="text-[#09384E] block mb-1">PredictWind Ensemble Routing</strong>
                4 independent weather models (ECMWF, SPIRE, UKMO, GFS) run side-by-side to optimize sea state and wind angles.
              </div>
            </div>
          </div>

          <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
            <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-3 flex items-center gap-2">
              <Anchor className="w-5 h-5 text-[#1B7A5E]" />
              <span>Certified Hurricane Holes</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-[#E3F0F0] p-3 rounded-xl border border-[#CBE3E6]">
                <span className="font-bold text-[#09384E] block">Gatun Lake (Panama)</span>
                <span className="text-[11px] text-[#1B7A5E] font-medium">
                  85ft freshwater lake ringed by 360° jungle hills.
                </span>
              </div>
              <div className="bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
                <span className="font-bold text-[#09384E] block">Bahía Tortugas (Baja)</span>
                <span className="text-[11px] text-[#2D4E5E]">
                  Deep enclosed bay shielded from SW Pacific swell.
                </span>
              </div>
              <div className="bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
                <span className="font-bold text-[#09384E] block">St. George&apos;s (Bermuda)</span>
                <span className="text-[11px] text-[#2D4E5E]">
                  Enclosed natural harbor behind Town Cut channel.
                </span>
              </div>
              <div className="bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
                <span className="font-bold text-[#09384E] block">Horta Breakwater (Azores)</span>
                <span className="text-[11px] text-[#2D4E5E]">
                  Massive volcanic sea wall directly beneath Mount Pico.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
