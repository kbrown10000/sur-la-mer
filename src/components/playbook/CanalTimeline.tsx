'use client';

import React, { useState } from 'react';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  Ship,
  CheckCircle2,
  Clock,
  DollarSign,
  AlertCircle,
  Shield,
  Layers,
  ChevronRight,
  Anchor,
} from 'lucide-react';

const CANAL_STAGES = [
  {
    stage: '6 Weeks Prior',
    title: 'Agent Booking & Documentation',
    location: 'Panama City / Balboa',
    duration: 'Advance Prep',
    description: 'Appoint certified transit agent, submit vessel registration and crew passports, prep admeasurement fees.',
    elevation: 0,
    lockType: 'Administrative',
  },
  {
    stage: 'Day -3',
    title: 'Admeasurement & Buffer Inspection',
    location: 'Flamenco Marina / Playita Anchorage',
    duration: '2 Hours',
    description: 'Canal admeasurer boards S/V Sur La Mer, verifies LOA (49ft), speed capability (>8 kts), head facilities, and safety gear.',
    elevation: 0,
    lockType: 'Inspection',
  },
  {
    stage: 'Day 1 (15:00)',
    title: 'Advisor Boarding & Pacific Lock Approach',
    location: 'Balboa Mooring Area',
    duration: '3 Hours',
    description: 'Canal Advisor arrives via pilot launch. S/V Sur La Mer motors toward Miraflores Locks. 4 line handlers take stations on bow and stern cleats.',
    elevation: 0,
    lockType: 'Pacific Transit',
  },
  {
    stage: 'Day 1 (18:00)',
    title: 'Miraflores & Pedro Miguel Ascent (+85 ft)',
    location: 'Miraflores & Pedro Miguel Locks',
    duration: '4 Hours',
    description: 'Raft center-chamber between tugs or catamarans. Catch monkey-fist messenger lines, secure 125ft polypropylene lines. Water surges in, lifting vessel 85 feet above sea level.',
    elevation: 85,
    lockType: 'Lockage Ascent',
  },
  {
    stage: 'Day 1 (22:00)',
    title: 'Gatun Lake Overnight Mooring',
    location: 'Gatun Lake Freshwater Mooring',
    duration: 'Overnight',
    description: 'Advisor disembarks via pilot boat. Crew enjoys a calm, starry night anchored in warm, clean freshwater 85ft above sea level surrounded by rainforest.',
    elevation: 85,
    lockType: 'Overnight Anchor',
  },
  {
    stage: 'Day 2 (07:00)',
    title: 'Gatun Lake Crossing (28 NM Motor)',
    location: 'Banana Cut & Gatun Channel',
    duration: '4 Hours',
    description: 'Fresh Canal Advisor boards. Motor 28 nautical miles across jungle lake, steering clear of Panamax and Neopanamax container ships in the marked channel.',
    elevation: 85,
    lockType: 'Lake Passage',
  },
  {
    stage: 'Day 2 (12:00)',
    title: 'Gatun Locks Descent (-85 ft) to Caribbean',
    location: 'Gatun Locks (3 Chambers)',
    duration: '3 Hours',
    description: 'Step down through 3 continuous lock flights back to sea level. Water drains out smoothly into the Caribbean. Cast off messenger lines.',
    elevation: 0,
    lockType: 'Lockage Descent',
  },
  {
    stage: 'Day 2 (16:00)',
    title: 'Clearance & Berth at Shelter Bay',
    location: 'Shelter Bay Marina / Colón',
    duration: 'Completed',
    description: 'Disembark advisor and rented line-handlers. Return tire fenders. Welcome to the Caribbean Sea!',
    elevation: 0,
    lockType: 'Caribbean Arrival',
  },
];

export function CanalTimeline() {
  const playbook = BLUEWATER_PLAYBOOKS.find(p => p.id === 'panama-canal')!;
  const [selectedStageIdx, setSelectedStageIdx] = useState<number>(3); // Pedro Miguel

  const activeStage = CANAL_STAGES[selectedStageIdx];

  return (
    <div className="space-y-8">
      {/* Hero Overview */}
      <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
        <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <Ship className="w-4 h-4 text-cyan-400" />
          <span>Ocean-to-Ocean Engineering Rites of Passage</span>
        </div>
        <h2 className="text-2xl lg:text-3xl font-extrabold text-white">
          Panama Canal 49-ft Transit Choreography
        </h2>
        <p className="text-slate-300 text-sm lg:text-base mt-2 leading-relaxed max-w-4xl">
          {playbook.summary}
        </p>

        {/* Mandatory Requirements Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-[#1e3a54]">
          <div className="bg-[#081726] p-3 rounded-xl border border-[#182b3d]">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Mooring Lines</div>
            <div className="text-sm font-bold text-cyan-400 mt-1">4x 125 ft (3/4")</div>
            <div className="text-[10px] text-slate-400">Polypropylene mandatory</div>
          </div>
          <div className="bg-[#081726] p-3 rounded-xl border border-[#182b3d]">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Fenders Aboard</div>
            <div className="text-sm font-bold text-amber-400 mt-1">6x Wrapped Tires</div>
            <div className="text-[10px] text-slate-400">Wrapped in plastic/burlap</div>
          </div>
          <div className="bg-[#081726] p-3 rounded-xl border border-[#182b3d]">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Crew On Deck</div>
            <div className="text-sm font-bold text-emerald-400 mt-1">4 Line Handlers</div>
            <div className="text-[10px] text-slate-400">+ Skipper & Canal Advisor</div>
          </div>
          <div className="bg-[#081726] p-3 rounded-xl border border-[#182b3d]">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Lake Elevation</div>
            <div className="text-sm font-bold text-sky-400 mt-1">+85 Feet (26 m)</div>
            <div className="text-[10px] text-slate-400">Freshwater Gatun Lake</div>
          </div>
        </div>
      </div>

      {/* Interactive Elevation Profile & Timeline */}
      <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-400" />
              <span>Two-Day Transit Elevation Profile</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any stage on the lock staircase to reveal choreography, lines, and piloting protocols.
            </p>
          </div>
          <div className="text-xs text-cyan-400 bg-cyan-950/60 px-3 py-1.5 rounded-lg border border-cyan-800">
            Pacific Ocean (Balboa) → Gatun Lake (+85ft) → Caribbean Sea (Colón)
          </div>
        </div>

        {/* SVG Elevation Staircase */}
        <div className="overflow-x-auto no-scrollbar mb-6">
          <div className="min-w-[700px]">
            <svg viewBox="0 0 800 200" className="w-full h-auto select-none">
              <defs>
                <linearGradient id="lakeWater" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#0891b2" stopOpacity="0.1" />
                </linearGradient>
                <linearGradient id="oceanWater" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.1" />
                </linearGradient>
              </defs>

              {/* Pacific Sea Level (Left) */}
              <rect x="40" y="140" width="180" height="40" fill="url(#oceanWater)" />
              <text x="120" y="165" fill="#38bdf8" fontSize="10" fontWeight="bold" textAnchor="middle">
                PACIFIC OCEAN (0 FT)
              </text>

              {/* Miraflores & Pedro Miguel Locks Step Up */}
              <path
                d="M 220,140 L 260,140 L 260,95 L 300,95 L 300,50 L 500,50"
                fill="none"
                stroke="#64748b"
                strokeWidth="3"
              />

              {/* Gatun Lake High Plateau (+85 ft) */}
              <rect x="300" y="50" width="220" height="90" fill="url(#lakeWater)" />
              <text x="410" y="90" fill="#22d3ee" fontSize="12" fontWeight="bold" textAnchor="middle">
                GATUN LAKE (+85 FT)
              </text>
              <text x="410" y="110" fill="#94a3b8" fontSize="9" textAnchor="middle">
                Freshwater Overnight Mooring
              </text>

              {/* Gatun Locks Step Down */}
              <path
                d="M 520,50 L 550,50 L 550,80 L 580,80 L 580,110 L 610,110 L 610,140 L 760,140"
                fill="none"
                stroke="#64748b"
                strokeWidth="3"
              />

              {/* Caribbean Sea Level (Right) */}
              <rect x="610" y="140" width="150" height="40" fill="url(#oceanWater)" />
              <text x="685" y="165" fill="#38bdf8" fontSize="10" fontWeight="bold" textAnchor="middle">
                CARIBBEAN SEA (0 FT)
              </text>

              {/* Waypoint Nodes */}
              {CANAL_STAGES.map((s, idx) => {
                const x = 50 + idx * 90;
                // Calculate y from elevation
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
                      fill={isSelected ? '#f59e0b' : '#0b2239'}
                      stroke={isSelected ? '#ffffff' : '#38bdf8'}
                      strokeWidth={isSelected ? '2.5' : '1.5'}
                    />
                    <text
                      x={x}
                      y={y + (s.elevation === 85 ? -14 : 22)}
                      fill={isSelected ? '#f59e0b' : '#cbd5e1'}
                      fontSize="9"
                      fontWeight={isSelected ? 'bold' : 'normal'}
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

        {/* Selected Stage Detail Card */}
        <div className="bg-[#081726] border border-cyan-500/40 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs uppercase font-bold text-amber-400 bg-amber-950/60 px-2.5 py-0.5 rounded border border-amber-800">
                  {activeStage.stage}
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" /> {activeStage.duration}
                </span>
                <span className="text-xs text-cyan-400 font-medium">
                  Elevation: {activeStage.elevation} ft
                </span>
              </div>
              <h4 className="text-lg font-bold text-white">{activeStage.title}</h4>
            </div>

            <div className="text-xs text-slate-400 bg-[#0e2a47] px-3 py-1.5 rounded-lg border border-[#1e3a54] shrink-0">
              Location: <strong className="text-white">{activeStage.location}</strong>
            </div>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed bg-[#0b2239]/60 p-3.5 rounded-lg border border-[#182b3d]">
            {activeStage.description}
          </p>
        </div>
      </div>

      {/* Financial Breakdown & Line Handler Advice */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Realistic Financial Breakdown */}
        <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            <span>Transit Financial Breakdown (49-ft Vessel)</span>
          </h3>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center bg-[#081726] p-3 rounded-lg border border-[#182b3d]">
              <div>
                <span className="font-bold text-white block">Panama Canal Authority Toll</span>
                <span className="text-slate-400 text-[11px]">Official tariff for private vessels under 50 ft LOA</span>
              </div>
              <span className="font-mono text-emerald-400 font-bold text-sm">$1,750</span>
            </div>

            <div className="flex justify-between items-center bg-[#081726] p-3 rounded-lg border border-[#182b3d]">
              <div>
                <span className="font-bold text-white block">Mooring Lines & Tire Fenders Rental</span>
                <span className="text-slate-400 text-[11px]">4x 125ft 3/4" lines + 6 wrapped heavy tires</span>
              </div>
              <span className="font-mono text-white font-bold text-sm">$400</span>
            </div>

            <div className="flex justify-between items-center bg-[#081726] p-3 rounded-lg border border-[#182b3d]">
              <div>
                <span className="font-bold text-white block">Certified Transit Agent Fee</span>
                <span className="text-slate-400 text-[11px]">Handled paperwork, admeasurement booking & clearance</span>
              </div>
              <span className="font-mono text-white font-bold text-sm">$450</span>
            </div>

            <div className="flex justify-between items-center bg-[#081726] p-3 rounded-lg border border-[#182b3d]">
              <div>
                <span className="font-bold text-white block">Security Buffer Deposit</span>
                <span className="text-slate-400 text-[11px]">100% refundable by Canal Authority if transit has zero delays</span>
              </div>
              <span className="font-mono text-amber-400 font-bold text-sm">$890</span>
            </div>

            <div className="flex justify-between items-center bg-cyan-950/40 p-3 rounded-lg border border-cyan-800 text-white font-bold text-sm">
              <span>Total Estimated Budget (Excl. Refund):</span>
              <span className="font-mono text-cyan-300">~$2,600 – $3,100</span>
            </div>
          </div>
        </div>

        {/* Pro Tips for Visiting Line Handlers */}
        <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <span>Visiting Line Handler Guidelines</span>
          </h3>

          <div className="space-y-3 text-xs text-slate-300">
            <div className="bg-[#081726] p-3 rounded-lg border border-[#182b3d]">
              <strong className="text-white block mb-1">Work Gloves & Closed-Toe Shoes</strong>
              Handling wet 3/4" polypropylene ropes under tension can cause severe rope burns. Heavy leather gardening or sailing gloves and grippy sneakers are required.
            </div>
            <div className="bg-[#081726] p-3 rounded-lg border border-[#182b3d]">
              <strong className="text-white block mb-1">Catching Monkey-Fist Messenger Lines</strong>
              Canal wall line-throwers launch a weighted monkey-fist knotted line to your deck. Catch it or let it land on deck (never with your face!), quickly tie your 125ft line via bowline, and feed it up as they haul.
            </div>
            <div className="bg-[#081726] p-3 rounded-lg border border-[#182b3d]">
              <strong className="text-white block mb-1">Active Cleat Surge Management</strong>
              Never wrap rope around your hands. Keep a figure-eight wrap around the deck cleat, easing line out smoothly as the boat rises or lowers to prevent surging.
            </div>
            <div className="bg-[#081726] p-3 rounded-lg border border-[#182b3d]">
              <strong className="text-white block mb-1">Hospitality for the Canal Advisor</strong>
              The Panamanian advisor is captain of the transit. Stock cold water, fresh brewed coffee, sodas, and hot meals. A well-fed advisor ensures prime center-chamber lock pairings!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
