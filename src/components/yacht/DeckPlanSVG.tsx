'use client';

import React, { useState } from 'react';
import { DECK_COMPARTMENTS } from '@/data/yacht-specs';
import { DeckCompartment } from '@/types/yacht';
import { Bed, Compass, ShieldCheck, Wind, X, CheckCircle2, ChevronRight, Anchor } from 'lucide-react';

export function DeckPlanSVG() {
  const [selectedCompartment, setSelectedCompartment] = useState<DeckCompartment | null>(
    DECK_COMPARTMENTS[0]
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const filteredCompartments = filterCategory === 'all'
    ? DECK_COMPARTMENTS
    : DECK_COMPARTMENTS.filter(c => c.category === filterCategory);

  const isHighlighted = (id: string) => {
    if (selectedCompartment?.id === id) return true;
    if (hoveredId === id) return true;
    return false;
  };

  return (
    <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-2xl">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-[#1e3a54]">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Compass className="w-4 h-4 text-cyan-400" />
            <span>Architectural Layout & Accommodation</span>
          </div>
          <h2 className="text-2xl font-bold text-white">Jeanneau Sun Odyssey 49 Cutaway</h2>
          <p className="text-slate-400 text-sm mt-1">
            Explore the 3-cabin Owner Version layout. Click any compartment for offshore comfort ratings, berth dimensions, and stowage specs.
          </p>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: 'All Zones' },
            { id: 'accommodation', label: 'Sleeping Cabins' },
            { id: 'social', label: 'Saloon' },
            { id: 'operational', label: 'Galley & Nav' },
            { id: 'helm', label: 'Cockpit & Deck' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterCategory(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filterCategory === tab.id
                  ? 'bg-cyan-500 text-[#081726] font-semibold shadow-md shadow-cyan-500/20'
                  : 'bg-[#0e2a47] text-slate-300 hover:text-white hover:bg-[#18395e] border border-[#1e3a54]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Diagram Canvas */}
      <div className="relative w-full overflow-x-auto pb-4 no-scrollbar">
        <div className="min-w-[800px] lg:min-w-[900px] mx-auto">
          <svg
            viewBox="0 0 940 340"
            className="w-full h-auto select-none drop-shadow-xl"
            role="img"
            aria-label="Jeanneau Sun Odyssey 49 Architectural Deck Plan"
          >
            <defs>
              {/* Gradients */}
              <linearGradient id="hullGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#081726" />
                <stop offset="50%" stopColor="#0f2b48" />
                <stop offset="100%" stopColor="#0a1d30" />
              </linearGradient>

              <linearGradient id="cabinActive" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.2" />
              </linearGradient>

              <linearGradient id="cabinNormal" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#133658" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#0d243b" stopOpacity="0.6" />
              </linearGradient>

              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Vessel Exterior Hull Boundary */}
            {/* Stern at x=60, Bow at x=890 */}
            <path
              d="M 60,90 
                 C 250,55 600,60 880,165 
                 C 895,170 895,170 880,175
                 C 600,280 250,285 60,250 
                 Z"
              fill="url(#hullGradient)"
              stroke="#22476b"
              strokeWidth="4"
            />

            {/* Rub rail / Deck line outline */}
            <path
              d="M 65,96 
                 C 250,62 600,68 870,168 
                 C 875,170 875,170 870,172
                 C 600,272 250,278 65,244 
                 Z"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.5"
              strokeDasharray="6 4"
              opacity="0.4"
            />

            {/* Centerline datum */}
            <line
              x1="55"
              y1="170"
              x2="880"
              y2="170"
              stroke="#38bdf8"
              strokeWidth="1"
              strokeDasharray="4 8"
              opacity="0.25"
            />

            {/* ================= COMPARTMENTS ================= */}

            {/* 1. Cockpit & Dual Wheel Helm (Stern x=65 to x=220) */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find(item => item.id === 'cockpit-transom');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('cockpit-transom')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-300"
            >
              <path
                d="M 65,100 L 220,95 L 220,245 L 65,240 Z"
                fill={isHighlighted('cockpit-transom') ? 'url(#cabinActive)' : 'url(#cabinNormal)'}
                stroke={isHighlighted('cockpit-transom') ? '#38bdf8' : '#1e3a54'}
                strokeWidth={isHighlighted('cockpit-transom') ? '2.5' : '1.5'}
                filter={isHighlighted('cockpit-transom') ? 'url(#glow)' : undefined}
              />
              {/* Teak transom swim platform */}
              <rect x="70" y="115" width="22" height="110" rx="3" fill="#182b3d" stroke="#2b4c6f" strokeWidth="1" />
              {/* Twin Steering Wheels */}
              <circle cx="130" cy="125" r="14" fill="none" stroke="#94a3b8" strokeWidth="2.5" />
              <circle cx="130" cy="125" r="3" fill="#38bdf8" />
              <circle cx="130" cy="215" r="14" fill="none" stroke="#94a3b8" strokeWidth="2.5" />
              <circle cx="130" cy="215" r="3" fill="#38bdf8" />
              {/* Cockpit Table */}
              <rect x="150" y="152" width="55" height="36" rx="4" fill="#1a3b5a" stroke="#38bdf8" strokeWidth="1" />
              {/* Bench Seats */}
              <path d="M 105,105 L 205,105 L 205,120 L 105,120 Z" fill="#122d48" />
              <path d="M 105,220 L 205,220 L 205,235 L 105,235 Z" fill="#122d48" />
              <text x="140" y="174" fill="#cbd5e1" fontSize="10" fontWeight="600" textAnchor="middle">
                Cockpit & Helm
              </text>
            </g>

            {/* Companionway Hatch & Steps (x=220 to 240, center) */}
            <rect x="220" y="152" width="22" height="36" rx="2" fill="#091a2b" stroke="#38bdf8" strokeWidth="1" />
            <line x1="225" y1="158" x2="238" y2="158" stroke="#64748b" strokeWidth="1.5" />
            <line x1="225" y1="165" x2="238" y2="165" stroke="#64748b" strokeWidth="1.5" />
            <line x1="225" y1="172" x2="238" y2="172" stroke="#64748b" strokeWidth="1.5" />
            <line x1="225" y1="179" x2="238" y2="179" stroke="#64748b" strokeWidth="1.5" />

            {/* 2. Port Aft Guest Cabin (x=220 to 390, y=95 to 168) */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find(item => item.id === 'port-aft-cabin');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('port-aft-cabin')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-300"
            >
              <path
                d="M 220,95 L 390,88 L 390,168 L 220,168 Z"
                fill={isHighlighted('port-aft-cabin') ? 'url(#cabinActive)' : 'url(#cabinNormal)'}
                stroke={isHighlighted('port-aft-cabin') ? '#38bdf8' : '#1e3a54'}
                strokeWidth={isHighlighted('port-aft-cabin') ? '2.5' : '1.5'}
                filter={isHighlighted('port-aft-cabin') ? 'url(#glow)' : undefined}
              />
              {/* Double Berth Cushion */}
              <rect x="235" y="105" width="130" height="50" rx="6" fill="#1b4166" stroke="#22d3ee" strokeWidth="1" strokeDasharray="2 2" />
              {/* Pillows */}
              <rect x="242" y="112" width="22" height="16" rx="2" fill="#38bdf8" opacity="0.8" />
              <rect x="242" y="132" width="22" height="16" rx="2" fill="#38bdf8" opacity="0.8" />
              <text x="310" y="140" fill="#f8fafc" fontSize="11" fontWeight="bold">
                Port Aft Cabin
              </text>
              <text x="310" y="155" fill="#94a3b8" fontSize="9">
                Double Berth (2)
              </text>
            </g>

            {/* 3. Starboard Aft Guest Cabin (x=220 to 390, y=172 to 245) */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find(item => item.id === 'starboard-aft-cabin');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('starboard-aft-cabin')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-300"
            >
              <path
                d="M 220,172 L 390,172 L 390,252 L 220,245 Z"
                fill={isHighlighted('starboard-aft-cabin') ? 'url(#cabinActive)' : 'url(#cabinNormal)'}
                stroke={isHighlighted('starboard-aft-cabin') ? '#38bdf8' : '#1e3a54'}
                strokeWidth={isHighlighted('starboard-aft-cabin') ? '2.5' : '1.5'}
                filter={isHighlighted('starboard-aft-cabin') ? 'url(#glow)' : undefined}
              />
              {/* Double Berth Cushion */}
              <rect x="235" y="185" width="130" height="50" rx="6" fill="#1b4166" stroke="#22d3ee" strokeWidth="1" strokeDasharray="2 2" />
              {/* Pillows */}
              <rect x="242" y="192" width="22" height="16" rx="2" fill="#38bdf8" opacity="0.8" />
              <rect x="242" y="212" width="22" height="16" rx="2" fill="#38bdf8" opacity="0.8" />
              <text x="310" y="212" fill="#f8fafc" fontSize="11" fontWeight="bold">
                Starboard Aft Cabin
              </text>
              <text x="310" y="227" fill="#94a3b8" fontSize="9">
                Double Berth (2)
              </text>
            </g>

            {/* 4. L-Shaped Sea Galley (Port side x=390 to 510, y=88 to 168) */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find(item => item.id === 'galley');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('galley')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-300"
            >
              <path
                d="M 390,88 L 510,80 L 510,168 L 390,168 Z"
                fill={isHighlighted('galley') ? 'url(#cabinActive)' : 'url(#cabinNormal)'}
                stroke={isHighlighted('galley') ? '#38bdf8' : '#1e3a54'}
                strokeWidth={isHighlighted('galley') ? '2.5' : '1.5'}
                filter={isHighlighted('galley') ? 'url(#glow)' : undefined}
              />
              {/* L-Countertop */}
              <path d="M 395,95 L 485,95 L 485,155 L 450,155 L 450,125 L 395,125 Z" fill="#1e3a54" stroke="#38bdf8" strokeWidth="1" />
              {/* Twin Sinks */}
              <rect x="405" y="102" width="16" height="14" rx="2" fill="#081726" stroke="#94a3b8" strokeWidth="1" />
              <rect x="425" y="102" width="16" height="14" rx="2" fill="#081726" stroke="#94a3b8" strokeWidth="1" />
              {/* Stove / Oven */}
              <rect x="458" y="100" width="22" height="20" rx="2" fill="#334155" stroke="#f59e0b" strokeWidth="1" />
              <circle cx="465" cy="110" r="3" fill="#f59e0b" />
              <circle cx="473" cy="110" r="3" fill="#f59e0b" />
              {/* Fridge/Freezer */}
              <rect x="456" y="128" width="24" height="22" rx="2" fill="#0f2b48" stroke="#38bdf8" strokeWidth="1" />
              <text x="445" y="160" fill="#f8fafc" fontSize="11" fontWeight="bold" textAnchor="middle">
                L-Galley
              </text>
            </g>

            {/* 5. Navigation Command Station (Starboard x=390 to 510, y=172 to 252) */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find(item => item.id === 'nav-station');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('nav-station')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-300"
            >
              <path
                d="M 390,172 L 510,172 L 510,258 L 390,252 Z"
                fill={isHighlighted('nav-station') ? 'url(#cabinActive)' : 'url(#cabinNormal)'}
                stroke={isHighlighted('nav-station') ? '#38bdf8' : '#1e3a54'}
                strokeWidth={isHighlighted('nav-station') ? '2.5' : '1.5'}
                filter={isHighlighted('nav-station') ? 'url(#glow)' : undefined}
              />
              {/* Chart Table */}
              <rect x="410" y="185" width="45" height="35" rx="3" fill="#1e3a54" stroke="#38bdf8" strokeWidth="1" />
              {/* Navigator Chair */}
              <circle cx="470" cy="202" r="9" fill="#0f2b48" stroke="#38bdf8" strokeWidth="1.5" />
              {/* Screen / Plotter */}
              <line x1="415" y1="188" x2="435" y2="188" stroke="#10b981" strokeWidth="2" />
              {/* Guest Head to the right/side */}
              <rect x="460" y="228" width="40" height="24" rx="3" fill="#132c45" stroke="#2b4c6f" strokeWidth="1" />
              <text x="440" y="235" fill="#f8fafc" fontSize="11" fontWeight="bold" textAnchor="middle">
                Nav Station
              </text>
              <text x="440" y="247" fill="#94a3b8" fontSize="9" textAnchor="middle">
                Starlink & Radar
              </text>
            </g>

            {/* 6. Main Saloon & Dinette (Center-Forward x=510 to 680) */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find(item => item.id === 'saloon-dinette');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('saloon-dinette')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-300"
            >
              <path
                d="M 510,80 L 680,70 L 680,270 L 510,258 Z"
                fill={isHighlighted('saloon-dinette') ? 'url(#cabinActive)' : 'url(#cabinNormal)'}
                stroke={isHighlighted('saloon-dinette') ? '#38bdf8' : '#1e3a54'}
                strokeWidth={isHighlighted('saloon-dinette') ? '2.5' : '1.5'}
                filter={isHighlighted('saloon-dinette') ? 'url(#glow)' : undefined}
              />
              {/* U-Shaped Settee on Starboard */}
              <path
                d="M 535,160 L 655,160 L 655,245 L 625,245 L 625,185 L 535,185 Z"
                fill="#1b4166"
                stroke="#22d3ee"
                strokeWidth="1.5"
              />
              {/* Dining Table with folding leaves */}
              <rect x="545" y="192" width="70" height="42" rx="4" fill="#182b3d" stroke="#f59e0b" strokeWidth="1.5" />
              {/* Port linear settee / sea berth */}
              <rect x="535" y="95" width="115" height="32" rx="4" fill="#1b4166" stroke="#22d3ee" strokeWidth="1" strokeDasharray="2 2" />
              {/* Mast post location */}
              <circle cx="670" cy="170" r="6" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
              <text x="595" y="145" fill="#f8fafc" fontSize="12" fontWeight="bold" textAnchor="middle">
                Main Saloon & Dinette
              </text>
              <text x="595" y="217" fill="#facc15" fontSize="9" textAnchor="middle">
                Convertible Sea-Berth (2)
              </text>
            </g>

            {/* 7. Forward Owner's Stateroom (Bow x=680 to 860) */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find(item => item.id === 'owner-suite');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('owner-suite')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-300"
            >
              <path
                d="M 680,70 L 860,165 L 680,270 Z"
                fill={isHighlighted('owner-suite') ? 'url(#cabinActive)' : 'url(#cabinNormal)'}
                stroke={isHighlighted('owner-suite') ? '#38bdf8' : '#1e3a54'}
                strokeWidth={isHighlighted('owner-suite') ? '2.5' : '1.5'}
                filter={isHighlighted('owner-suite') ? 'url(#glow)' : undefined}
              />
              {/* Island Queen Berth */}
              <path
                d="M 720,135 L 830,158 L 830,182 L 720,205 Z"
                fill="#1b4166"
                stroke="#38bdf8"
                strokeWidth="1.5"
              />
              {/* Twin Pillows */}
              <rect x="730" y="145" width="22" height="20" rx="2" fill="#38bdf8" />
              <rect x="730" y="175" width="22" height="20" rx="2" fill="#38bdf8" />
              {/* Owner En-suite Head & Shower on Port */}
              <rect x="688" y="85" width="36" height="42" rx="3" fill="#132c45" stroke="#2b4c6f" strokeWidth="1" />
              <text x="706" y="108" fill="#94a3b8" fontSize="8" textAnchor="middle">Head</text>
              {/* Bureau / Desk on Starboard */}
              <rect x="688" y="215" width="36" height="35" rx="3" fill="#132c45" stroke="#2b4c6f" strokeWidth="1" />
              <text x="706" y="235" fill="#94a3b8" fontSize="8" textAnchor="middle">Desk</text>
              <text x="775" y="174" fill="#ffffff" fontSize="12" fontWeight="bold" textAnchor="middle">
                Owner's Suite
              </text>
              <text x="775" y="190" fill="#94a3b8" fontSize="9" textAnchor="middle">
                Island Queen (2)
              </text>
            </g>

            {/* Forepeak Crash Bulkhead & Anchor Chain Locker (x=860 to 890) */}
            <path
              d="M 860,165 L 880,165 L 880,175 L 860,175 Z"
              fill="#0b2239"
              stroke="#f59e0b"
              strokeWidth="1.5"
            />
            <circle cx="870" cy="170" r="4" fill="#f59e0b" />
          </svg>
        </div>
      </div>

      {/* Compartment Legend Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-4 pt-4 border-t border-[#1e3a54]">
        {filteredCompartments.map((comp) => {
          const active = selectedCompartment?.id === comp.id;
          return (
            <button
              key={comp.id}
              onClick={() => setSelectedCompartment(comp)}
              onMouseEnter={() => setHoveredId(comp.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`text-left p-2.5 rounded-xl border transition-all text-xs flex flex-col justify-between ${
                active
                  ? 'bg-cyan-500/10 border-cyan-400 text-cyan-300 ring-1 ring-cyan-400/30'
                  : 'bg-[#081726]/60 border-[#182b3d] text-slate-300 hover:border-slate-600 hover:bg-[#0e2a47]'
              }`}
            >
              <div className="font-semibold line-clamp-1">{comp.name}</div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                <span>{comp.berthCount > 0 ? `${comp.berthCount} Berth${comp.berthCount > 1 ? 's' : ''}` : comp.category}</span>
                <ChevronRight className="w-3 h-3 text-cyan-400 opacity-60" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Compartment Detailed Drawer Card */}
      {selectedCompartment && (
        <div className="mt-6 bg-[#081726] border border-cyan-500/30 rounded-2xl p-6 relative overflow-hidden transition-all duration-300 shadow-xl">
          <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-cyan-400 via-sky-500 to-amber-400" />
          
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-cyan-950 text-cyan-400 border border-cyan-800 uppercase">
                  {selectedCompartment.category}
                </span>
                {selectedCompartment.berthCount > 0 && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-950 text-emerald-400 border border-emerald-800 flex items-center gap-1">
                    <Bed className="w-3 h-3" />
                    {selectedCompartment.berthCount} Sleeping Berths
                  </span>
                )}
              </div>
              <h3 className="text-xl font-bold text-white">{selectedCompartment.name}</h3>
              <p className="text-slate-300 text-sm mt-1">{selectedCompartment.description}</p>
            </div>

            <button
              onClick={() => setSelectedCompartment(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-[#182b3d] transition-colors"
              aria-label="Close detail panel"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#182b3d] text-sm">
            {/* Dimensions & Berth */}
            <div className="bg-[#0b2239]/80 p-4 rounded-xl border border-[#1e3a54]">
              <div className="flex items-center gap-2 text-cyan-400 font-semibold mb-1 text-xs">
                <Anchor className="w-4 h-4" />
                <span>Dimensions & Layout</span>
              </div>
              <p className="text-slate-200 text-xs leading-relaxed">{selectedCompartment.dimensions}</p>
            </div>

            {/* Offshore Underway vs Anchor Comfort */}
            <div className="bg-[#0b2239]/80 p-4 rounded-xl border border-[#1e3a54]">
              <div className="flex items-center gap-2 text-amber-400 font-semibold mb-1 text-xs">
                <ShieldCheck className="w-4 h-4" />
                <span>Offshore Passage Rating</span>
              </div>
              <div className="space-y-1 text-xs">
                <p className="text-slate-300">
                  <strong className="text-white">Underway:</strong> {selectedCompartment.comfortUnderway}
                </p>
                <p className="text-slate-300">
                  <strong className="text-white">At Anchor:</strong> {selectedCompartment.comfortAtAnchor}
                </p>
              </div>
            </div>

            {/* Ventilation & Climate */}
            <div className="bg-[#0b2239]/80 p-4 rounded-xl border border-[#1e3a54]">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold mb-1 text-xs">
                <Wind className="w-4 h-4" />
                <span>Ventilation & Hatches</span>
              </div>
              <p className="text-slate-200 text-xs leading-relaxed">{selectedCompartment.ventilation}</p>
            </div>
          </div>

          {/* Key Features Bullet List */}
          <div className="mt-4 pt-4 border-t border-[#182b3d]">
            <h4 className="text-xs uppercase font-bold tracking-wider text-slate-400 mb-2">Key Equipment & Amenities:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
              {selectedCompartment.features.map((feature, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs text-slate-200 bg-[#0e2a47] px-3 py-2 rounded-lg border border-[#1e3a54]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>{feature}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
