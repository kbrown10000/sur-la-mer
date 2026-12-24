'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  Clock,
  DollarSign,
  Shield,
  Layers,
  ArrowRight,
} from 'lucide-react';

const CANAL_STAGES = [
  {
    stage: '6 Weeks Prior',
    title: 'Agent Booking & Documentation',
    location: 'Panama City / Balboa',
    duration: 'Advance Prep',
    description:
      'Appoint certified transit agent, submit vessel registration and crew passports, prep admeasurement fees.',
    elevation: 0,
    lockType: 'Administrative',
  },
  {
    stage: 'Day -3',
    title: 'Admeasurement & Buffer Inspection',
    location: 'Flamenco Marina / Playita Anchorage',
    duration: '2 Hours',
    description:
      'Canal admeasurer boards S/V Sur La Mer, verifies LOA (49ft), speed capability (5 kt min / 8 kt std), head facilities, and safety gear.',
    elevation: 0,
    lockType: 'Inspection',
  },
  {
    stage: 'Day 1 (15:00)',
    title: 'Advisor Boarding & Pacific Lock Approach',
    location: 'Balboa Mooring Area',
    duration: '3 Hours',
    description:
      'Canal Advisor arrives via pilot launch. S/V Sur La Mer motors toward Miraflores Locks while 4 line handlers take bow and stern cleats.',
    elevation: 0,
    lockType: 'Pacific Transit',
  },
  {
    stage: 'Day 1 (18:00)',
    title: 'Miraflores & Pedro Miguel Ascent (+85 ft)',
    location: 'Miraflores & Pedro Miguel Locks',
    duration: '4 Hours',
    description:
      'Raft center-chamber between vessels. Catch monkey-fist messenger lines, secure 125ft polypropylene lines as turbulent inflow lifts the yacht 85 feet.',
    elevation: 85,
    lockType: 'Lockage Ascent',
  },
  {
    stage: 'Day 1 (22:00)',
    title: 'Gatun Lake Overnight Mooring',
    location: 'Gatun Lake Freshwater Mooring',
    duration: 'Overnight',
    description:
      'Advisor disembarks via pilot boat. Crew spends a calm night moored in warm freshwater 85ft above sea level surrounded by rainforest.',
    elevation: 85,
    lockType: 'Overnight Anchor',
  },
  {
    stage: 'Day 2 (07:00)',
    title: 'Gatun Lake Crossing (28 NM Motor)',
    location: 'Banana Cut & Gatun Channel',
    duration: '4 Hours',
    description:
      'Fresh Canal Advisor boards. Motor 28 NM across the jungle lake alongside Panamax container ships in the buoyed ship channel.',
    elevation: 85,
    lockType: 'Lake Passage',
  },
  {
    stage: 'Day 2 (12:00)',
    title: 'Gatun Locks Descent (-85 ft) to Caribbean',
    location: 'Gatun Locks (3 Chambers)',
    duration: '3 Hours',
    description:
      'Step down smoothly through 3 consecutive lock flights back to Caribbean sea level. Cast off messenger lines as the final gates part.',
    elevation: 0,
    lockType: 'Lockage Descent',
  },
  {
    stage: 'Day 2 (16:00)',
    title: 'Clearance & Berth at Shelter Bay',
    location: 'Shelter Bay Marina / Colón',
    duration: 'Completed',
    description:
      'Disembark advisor and return rented tire fenders and lines. Welcome to the Caribbean Sea!',
    elevation: 0,
    lockType: 'Caribbean Arrival',
  },
];

export function CanalTimeline() {
  const playbook = BLUEWATER_PLAYBOOKS.find((p) => p.id === 'panama-canal')!;
  const [selectedStageIdx, setSelectedStageIdx] = useState<number>(3);

  const activeStage = CANAL_STAGES[selectedStageIdx];

  return (
    <div className="space-y-8">
      {/* Hero Overview */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
          OCEAN-TO-OCEAN ENGINEERING RITE OF PASSAGE
        </p>
        <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
          PANAMA CANAL 49-FT TRANSIT CHOREOGRAPHY
        </h2>
        <p className="text-[#2D4E5E] text-sm lg:text-base mt-2.5 leading-relaxed max-w-4xl">
          {playbook.summary}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-[#D4D7C5]">
          <div className="bg-[#E3F0F0] p-3.5 rounded-xl border border-[#CBE3E6]">
            <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
              Mooring Lines
            </div>
            <div className="font-display text-xl text-[#09384E] mt-1 tracking-[0.03em]">
              4× 125 FT (3/4&quot;)
            </div>
            <div className="text-[11px] text-[#2D4E5E]">Polypropylene mandatory</div>
          </div>
          <div className="bg-[#E3F0F0] p-3.5 rounded-xl border border-[#CBE3E6]">
            <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
              Fenders Aboard
            </div>
            <div className="font-display text-xl text-[#8C6B2C] mt-1 tracking-[0.03em]">
              6× WRAPPED TIRES
            </div>
            <div className="text-[11px] text-[#2D4E5E]">Wrapped in heavy plastic</div>
          </div>
          <div className="bg-[#E3F0F0] p-3.5 rounded-xl border border-[#CBE3E6]">
            <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
              Crew On Deck
            </div>
            <div className="font-display text-xl text-[#1B7A5E] mt-1 tracking-[0.03em]">
              4 LINE HANDLERS
            </div>
            <div className="text-[11px] text-[#2D4E5E]">+ Skipper &amp; Canal Advisor</div>
          </div>
          <div className="bg-[#E3F0F0] p-3.5 rounded-xl border border-[#CBE3E6]">
            <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
              Lake Elevation
            </div>
            <div className="font-display text-xl text-[#1B576E] mt-1 tracking-[0.03em]">
              +85 FEET (26 M)
            </div>
            <div className="text-[11px] text-[#2D4E5E]">Freshwater Gatun Lake</div>
          </div>
        </div>
      </div>

      {/* Sunlit Elevation Staircase */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#1B576E]" />
              <span>Two-Day Transit Elevation Profile</span>
            </h3>
            <p className="text-xs text-[#2D4E5E] mt-1">
              Click any milestone node along the lock staircase to inspect piloting and line-handling details.
            </p>
          </div>
          <div className="font-mono text-[11px] font-bold text-[#1B576E] bg-[#E3F0F0] px-3 py-1.5 rounded-lg border border-[#CBE3E6]">
            Pacific (Balboa) → Gatun (+85ft) → Caribbean (Colón)
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar mb-5 bg-[#E3F0F0] border border-[#CBE3E6] rounded-xl p-3">
          <div className="min-w-[700px]">
            <svg viewBox="0 0 800 200" className="w-full h-auto select-none">
              <defs>
                <linearGradient id="sunlitLake" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#1B7A5E" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#1B7A5E" stopOpacity="0.06" />
                </linearGradient>
                <linearGradient id="sunlitSea" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#1B576E" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#1B576E" stopOpacity="0.08" />
                </linearGradient>
              </defs>

              {/* Pacific */}
              <rect x="40" y="140" width="180" height="40" fill="url(#sunlitSea)" />
              <text x="120" y="164" fill="#09384E" fontSize="10" fontWeight="700" textAnchor="middle">
                PACIFIC OCEAN (0 FT)
              </text>

              {/* Step Up */}
              <path
                d="M 220,140 L 260,140 L 260,95 L 300,95 L 300,50 L 500,50"
                fill="none"
                stroke="#09384E"
                strokeWidth="3"
              />

              {/* Gatun Lake */}
              <rect x="300" y="50" width="220" height="90" fill="url(#sunlitLake)" />
              <text x="410" y="92" fill="#09384E" fontSize="12" fontWeight="700" textAnchor="middle">
                GATUN LAKE (+85 FT)
              </text>
              <text x="410" y="110" fill="#2D4E5E" fontSize="9.5" textAnchor="middle">
                Freshwater Overnight Mooring
              </text>

              {/* Step Down */}
              <path
                d="M 520,50 L 550,50 L 550,80 L 580,80 L 580,110 L 610,110 L 610,140 L 760,140"
                fill="none"
                stroke="#09384E"
                strokeWidth="3"
              />

              {/* Caribbean */}
              <rect x="610" y="140" width="150" height="40" fill="url(#sunlitSea)" />
              <text x="685" y="164" fill="#09384E" fontSize="10" fontWeight="700" textAnchor="middle">
                CARIBBEAN SEA (0 FT)
              </text>

              {/* Nodes */}
              {CANAL_STAGES.map((s, idx) => {
                const x = 50 + idx * 92;
                const y = s.elevation === 85 ? 50 : 140;
                const isSelected = selectedStageIdx === idx;

                return (
                  <g
                    key={idx}
                    onClick={() => setSelectedStageIdx(idx)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? '9' : '6'}
                      fill={isSelected ? '#D84F29' : '#FAFBF4'}
                      stroke="#09384E"
                      strokeWidth={isSelected ? '2.5' : '1.75'}
                    />
                    <text
                      x={x}
                      y={y + (s.elevation === 85 ? -14 : 22)}
                      fill={isSelected ? '#BD3F1D' : '#09384E'}
                      fontSize="9.5"
                      fontWeight={isSelected ? '700' : '600'}
                      textAnchor="middle"
                    >
                      {s.stage.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Stage Card */}
        <div className="bg-[#09384E] text-[#F2F4E7] rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="font-mono text-[11px] uppercase font-bold text-[#C39F58] bg-[#062535] px-2.5 py-0.5 rounded border border-[#B08B4B]/40">
                  {activeStage.stage}
                </span>
                <span className="font-mono text-xs text-[#CBE3E6] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#C39F58]" /> {activeStage.duration}
                </span>
                <span className="font-mono text-xs text-[#7BE0B8] font-semibold">
                  Elev: {activeStage.elevation} ft
                </span>
              </div>
              <h4 className="font-display text-2xl tracking-[0.04em] text-white uppercase leading-none">
                {activeStage.title}
              </h4>
            </div>

            <div className="font-mono text-xs text-[#CBE3E6] bg-[#062535] px-3 py-1.5 rounded-lg border border-[#1B576E] shrink-0">
              Station: <strong className="text-white">{activeStage.location}</strong>
            </div>
          </div>

          <p className="text-sm text-[#F2F4E7] leading-relaxed bg-[#062535]/70 p-3.5 rounded-lg border border-[#1B576E]">
            {activeStage.description}
          </p>
        </div>
      </div>

      {/* Budget & Line Handler Guide */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
          <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#1B7A5E]" />
            <span>Transit Financial Ledger (49-ft Yacht)</span>
          </h3>

          <div className="space-y-2.5 text-xs tabular-nums">
            <div className="flex justify-between items-center bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
              <div>
                <span className="font-bold text-[#09384E] block">Panama Canal Authority Toll (Net)</span>
                <span className="text-[#53717F] text-[11px]">
                  ACP Form 4352 (Rev. May 26, 2026), &lt;65 ft tier ($3,975 upfront incl. buffer; 5 kt min / 8 kt std)
                </span>
              </div>
              <span className="font-mono text-[#1B7A5E] font-bold text-sm">$2,940</span>
            </div>

            <div className="flex justify-between items-center bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
              <div>
                <span className="font-bold text-[#09384E] block">Lines &amp; Tire Fenders Rental</span>
                <span className="text-[#53717F] text-[11px]">
                  4× 125ft 3/4&quot; lines + 6 wrapped heavy tires
                </span>
              </div>
              <span className="font-mono text-[#09384E] font-bold text-sm">$400</span>
            </div>

            <div className="flex justify-between items-center bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
              <div>
                <span className="font-bold text-[#09384E] block">Certified Transit Agent Fee</span>
                <span className="text-[#53717F] text-[11px]">
                  Documentation, admeasurement scheduling &amp; zarpe
                </span>
              </div>
              <span className="font-mono text-[#09384E] font-bold text-sm">$450</span>
            </div>

            <div className="flex justify-between items-center bg-[#F2F4E7] p-3 rounded-xl border border-[#D4D7C5]">
              <div>
                <span className="font-bold text-[#09384E] block">Refundable Security Buffer</span>
                <span className="text-[#53717F] text-[11px]">
                  $1,060 upfront buffer returned less $25 fee on zero-delay transit ($550 delay tariff if &lt;8 kts)
                </span>
              </div>
              <span className="font-mono text-[#8C6B2C] font-bold text-sm">$1,060</span>
            </div>

            <div className="flex justify-between items-center bg-[#09384E] p-3.5 rounded-xl text-white font-bold text-sm">
              <span>Estimated Net Budget ($4,825 Upfront):</span>
              <span className="font-mono text-[#C39F58]">~$3,790</span>
            </div>
          </div>
        </div>

        <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
          <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#8C6B2C]" />
            <span>Visiting Line Handler Brief</span>
          </h3>

          <div className="space-y-3 text-xs text-[#2D4E5E] leading-relaxed">
            <div className="bg-[#F2F4E7] p-3.5 rounded-xl border border-[#D4D7C5]">
              <strong className="text-[#09384E] block mb-1">Work Gloves &amp; Closed-Toe Shoes</strong>
              Wet 3/4&quot; polypropylene lines under lock turbulence cause instant rope burn. Pack leather work gloves and grippy deck shoes.
            </div>
            <div className="bg-[#F2F4E7] p-3.5 rounded-xl border border-[#D4D7C5]">
              <strong className="text-[#09384E] block mb-1">Monkey-Fist Messenger Lines</strong>
              Let the weighted knot land on deck (never catch with your face!), tie a swift bowline to your 125ft line, and feed up cleanly.
            </div>
            <div className="bg-[#F2F4E7] p-3.5 rounded-xl border border-[#D4D7C5]">
              <strong className="text-[#09384E] block mb-1">Cleat Surge Control</strong>
              Never wrap rope around hands or wrists. Hold a figure-eight wrap on deck cleats and ease smoothly with lock water levels.
            </div>
            <div className="bg-[#F2F4E7] p-3.5 rounded-xl border border-[#D4D7C5]">
              <strong className="text-[#09384E] block mb-1">Advisor Hospitality</strong>
              Keep chilled water, fresh coffee, and hot galley plates ready for our Panamanian Canal Advisor throughout the two-day transit.
            </div>
          </div>
        </div>
      </div>

      {/* Contextual Link to Milestone Dossier */}
      <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            CORRESPONDING VOYAGE MILESTONE · LEG 4
          </span>
          <h4 className="font-display text-xl text-[#09384E]">
            EXPLORE MILESTONE 05: PANAMA CANAL &amp; SAN BLAS ISLANDS
          </h4>
          <p className="text-xs text-[#2D4E5E] max-w-xl leading-relaxed">
            Inspect our 3 verified anchorages (Flamenco Marina, Gatun Lake, and Chichime Cays), pilotage clearance rules, and family visitor guide.
          </p>
        </div>
        <Link
          href="/ports/panama-san-blas"
          className="inline-flex items-center gap-2 rounded-full bg-[#09384E] hover:bg-[#1B576E] text-[#FAFBF4] px-5 py-2.5 text-xs font-bold whitespace-nowrap transition-colors shadow-sm shrink-0"
        >
          <span>Open Panama Milestone Dossier</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
