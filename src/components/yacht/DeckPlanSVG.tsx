'use client';

import React, { useState } from 'react';
import { DECK_COMPARTMENTS } from '@/data/yacht-specs';
import { DeckCompartment } from '@/types/yacht';
import { Bed, ShieldCheck, Wind, X, CheckCircle2, ChevronRight, Anchor } from 'lucide-react';

export function DeckPlanSVG() {
  const [selectedCompartment, setSelectedCompartment] = useState<DeckCompartment | null>(
    DECK_COMPARTMENTS[0]
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const filteredCompartments =
    filterCategory === 'all'
      ? DECK_COMPARTMENTS
      : DECK_COMPARTMENTS.filter((c) => c.category === filterCategory);

  const isHighlighted = (id: string) => {
    if (selectedCompartment?.id === id) return true;
    if (hoveredId === id) return true;
    return false;
  };

  return (
    <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-5 border-b border-[#D4D7C5]">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
            ARCHITECTURAL CUTAWAY · 3-CABIN OWNER LAYOUT
          </p>
          <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
            JEANNEAU SUN ODYSSEY 49 DECK PLAN
          </h2>
          <p className="text-[#2D4E5E] text-sm mt-2 max-w-2xl">
            Inspect every cabin, saloon sea-berth, and helm station. Click any compartment on the naval blueprint for berth dimensions, ventilation, and offshore comfort ratings.
          </p>
        </div>

        {/* Category Filter Tabs */}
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
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                filterCategory === tab.id
                  ? 'bg-[#09384E] text-[#F2F4E7]'
                  : 'bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E] border border-[#D4D7C5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sunlit Hydrographic Naval Blueprint SVG */}
      <div className="relative w-full overflow-x-auto pb-4 no-scrollbar bg-[#E3F0F0] border border-[#CBE3E6] rounded-xl p-4">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#53717F] mb-2 px-2">
          <span>STERN / TRANSOM (0 FT)</span>
          <span>LOA 49 FT 1 IN (14.98 M) · BEAM 14 FT 9 IN</span>
          <span>BOW / FOREPEAK (49 FT)</span>
        </div>

        <div className="min-w-[800px] lg:min-w-[900px] mx-auto">
          <svg
            viewBox="0 0 940 340"
            className="w-full h-auto select-none"
            role="img"
            aria-label="Jeanneau Sun Odyssey 49 Architectural Deck Plan"
          >
            <defs>
              <linearGradient id="sunlitHull" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FAFBF4" />
                <stop offset="50%" stopColor="#F2F4E7" />
                <stop offset="100%" stopColor="#FAFBF4" />
              </linearGradient>

              <linearGradient id="zoneActive" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1B576E" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#D84F29" stopOpacity="0.14" />
              </linearGradient>

              <linearGradient id="zoneNormal" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FAFBF4" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#F2F4E7" stopOpacity="0.85" />
              </linearGradient>
            </defs>

            {/* Exterior Hull Boundary */}
            <path
              d="M 60,90
                 C 250,55 600,60 880,165
                 C 895,170 895,170 880,175
                 C 600,280 250,285 60,250
                 Z"
              fill="url(#sunlitHull)"
              stroke="#09384E"
              strokeWidth="3.5"
            />

            {/* Rub rail / Deck sheer outline */}
            <path
              d="M 65,96
                 C 250,62 600,68 870,168
                 C 875,170 875,170 870,172
                 C 600,272 250,278 65,244
                 Z"
              fill="none"
              stroke="#B08B4B"
              strokeWidth="1.5"
              strokeDasharray="6 4"
              opacity="0.7"
            />

            {/* Centerline datum */}
            <line
              x1="55"
              y1="170"
              x2="880"
              y2="170"
              stroke="#1B576E"
              strokeWidth="1"
              strokeDasharray="4 8"
              opacity="0.3"
            />

            {/* 1. Cockpit & Dual Wheel Helm */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find((item) => item.id === 'cockpit-transom');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('cockpit-transom')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-200"
            >
              <path
                d="M 65,100 L 220,95 L 220,245 L 65,240 Z"
                fill={isHighlighted('cockpit-transom') ? 'url(#zoneActive)' : 'url(#zoneNormal)'}
                stroke={isHighlighted('cockpit-transom') ? '#D84F29' : '#09384E'}
                strokeWidth={isHighlighted('cockpit-transom') ? '2.5' : '1.25'}
              />
              {/* Teak swim platform */}
              <rect x="70" y="115" width="22" height="110" rx="3" fill="#E3D4B4" stroke="#8C6B2C" strokeWidth="1" />
              {/* Twin Steering Wheels */}
              <circle cx="130" cy="125" r="14" fill="none" stroke="#09384E" strokeWidth="2.5" />
              <circle cx="130" cy="125" r="3" fill="#B08B4B" />
              <circle cx="130" cy="215" r="14" fill="none" stroke="#09384E" strokeWidth="2.5" />
              <circle cx="130" cy="215" r="3" fill="#B08B4B" />
              {/* Teak Cockpit Table */}
              <rect x="150" y="152" width="55" height="36" rx="4" fill="#E3D4B4" stroke="#8C6B2C" strokeWidth="1.2" />
              {/* Bench Seats */}
              <path d="M 105,105 L 205,105 L 205,120 L 105,120 Z" fill="#CBE3E6" stroke="#1B576E" strokeWidth="0.75" />
              <path d="M 105,220 L 205,220 L 205,235 L 105,235 Z" fill="#CBE3E6" stroke="#1B576E" strokeWidth="0.75" />
              <text x="145" y="174" fill="#09384E" fontSize="10" fontWeight="700" textAnchor="middle">
                Cockpit &amp; Helm
              </text>
            </g>

            {/* Companionway Hatch & Steps */}
            <rect x="220" y="152" width="22" height="36" rx="2" fill="#E3D4B4" stroke="#09384E" strokeWidth="1" />
            <line x1="225" y1="158" x2="238" y2="158" stroke="#09384E" strokeWidth="1.5" />
            <line x1="225" y1="165" x2="238" y2="165" stroke="#09384E" strokeWidth="1.5" />
            <line x1="225" y1="172" x2="238" y2="172" stroke="#09384E" strokeWidth="1.5" />
            <line x1="225" y1="179" x2="238" y2="179" stroke="#09384E" strokeWidth="1.5" />

            {/* 2. Port Aft Guest Cabin */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find((item) => item.id === 'port-aft-cabin');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('port-aft-cabin')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-200"
            >
              <path
                d="M 220,95 L 390,88 L 390,168 L 220,168 Z"
                fill={isHighlighted('port-aft-cabin') ? 'url(#zoneActive)' : 'url(#zoneNormal)'}
                stroke={isHighlighted('port-aft-cabin') ? '#D84F29' : '#09384E'}
                strokeWidth={isHighlighted('port-aft-cabin') ? '2.5' : '1.25'}
              />
              <rect x="235" y="105" width="130" height="50" rx="6" fill="#E3F0F0" stroke="#1B576E" strokeWidth="1" strokeDasharray="3 2" />
              <rect x="242" y="112" width="22" height="16" rx="2" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
              <rect x="242" y="132" width="22" height="16" rx="2" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
              <text x="312" y="134" fill="#09384E" fontSize="11" fontWeight="700" textAnchor="middle">
                Port Aft Cabin
              </text>
              <text x="312" y="148" fill="#53717F" fontSize="9" textAnchor="middle">
                Double Berth (2)
              </text>
            </g>

            {/* 3. Starboard Aft Guest Cabin */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find((item) => item.id === 'starboard-aft-cabin');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('starboard-aft-cabin')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-200"
            >
              <path
                d="M 220,172 L 390,172 L 390,252 L 220,245 Z"
                fill={isHighlighted('starboard-aft-cabin') ? 'url(#zoneActive)' : 'url(#zoneNormal)'}
                stroke={isHighlighted('starboard-aft-cabin') ? '#D84F29' : '#09384E'}
                strokeWidth={isHighlighted('starboard-aft-cabin') ? '2.5' : '1.25'}
              />
              <rect x="235" y="185" width="130" height="50" rx="6" fill="#E3F0F0" stroke="#1B576E" strokeWidth="1" strokeDasharray="3 2" />
              <rect x="242" y="192" width="22" height="16" rx="2" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
              <rect x="242" y="212" width="22" height="16" rx="2" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
              <text x="312" y="212" fill="#09384E" fontSize="11" fontWeight="700" textAnchor="middle">
                Starboard Aft
              </text>
              <text x="312" y="226" fill="#53717F" fontSize="9" textAnchor="middle">
                Double Berth (2)
              </text>
            </g>

            {/* 4. L-Shaped Sea Galley */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find((item) => item.id === 'galley');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('galley')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-200"
            >
              <path
                d="M 390,88 L 510,80 L 510,168 L 390,168 Z"
                fill={isHighlighted('galley') ? 'url(#zoneActive)' : 'url(#zoneNormal)'}
                stroke={isHighlighted('galley') ? '#D84F29' : '#09384E'}
                strokeWidth={isHighlighted('galley') ? '2.5' : '1.25'}
              />
              <path d="M 395,95 L 485,95 L 485,155 L 450,155 L 450,125 L 395,125 Z" fill="#E3D4B4" stroke="#8C6B2C" strokeWidth="1" />
              <rect x="405" y="102" width="16" height="14" rx="2" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
              <rect x="425" y="102" width="16" height="14" rx="2" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
              <rect x="458" y="100" width="22" height="20" rx="2" fill="#09384E" stroke="#B08B4B" strokeWidth="1" />
              <circle cx="465" cy="110" r="3" fill="#D84F29" />
              <circle cx="473" cy="110" r="3" fill="#D84F29" />
              <rect x="456" y="128" width="24" height="22" rx="2" fill="#CBE3E6" stroke="#1B576E" strokeWidth="1" />
              <text x="445" y="160" fill="#09384E" fontSize="11" fontWeight="700" textAnchor="middle">
                L-Galley
              </text>
            </g>

            {/* 5. Navigation Command Station */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find((item) => item.id === 'nav-station');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('nav-station')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-200"
            >
              <path
                d="M 390,172 L 510,172 L 510,258 L 390,252 Z"
                fill={isHighlighted('nav-station') ? 'url(#zoneActive)' : 'url(#zoneNormal)'}
                stroke={isHighlighted('nav-station') ? '#D84F29' : '#09384E'}
                strokeWidth={isHighlighted('nav-station') ? '2.5' : '1.25'}
              />
              <rect x="410" y="185" width="45" height="35" rx="3" fill="#E3D4B4" stroke="#8C6B2C" strokeWidth="1" />
              <circle cx="470" cy="202" r="9" fill="#CBE3E6" stroke="#09384E" strokeWidth="1.5" />
              <line x1="415" y1="188" x2="438" y2="188" stroke="#1B7A5E" strokeWidth="2.5" />
              <rect x="460" y="228" width="40" height="24" rx="3" fill="#E3F0F0" stroke="#1B576E" strokeWidth="1" />
              <text x="442" y="236" fill="#09384E" fontSize="11" fontWeight="700" textAnchor="middle">
                Nav Station
              </text>
              <text x="442" y="248" fill="#53717F" fontSize="9" textAnchor="middle">
                Starlink &amp; Radar
              </text>
            </g>

            {/* 6. Main Saloon & Dinette */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find((item) => item.id === 'saloon-dinette');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('saloon-dinette')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-200"
            >
              <path
                d="M 510,80 L 680,70 L 680,270 L 510,258 Z"
                fill={isHighlighted('saloon-dinette') ? 'url(#zoneActive)' : 'url(#zoneNormal)'}
                stroke={isHighlighted('saloon-dinette') ? '#D84F29' : '#09384E'}
                strokeWidth={isHighlighted('saloon-dinette') ? '2.5' : '1.25'}
              />
              <path
                d="M 535,160 L 655,160 L 655,245 L 625,245 L 625,185 L 535,185 Z"
                fill="#CBE3E6"
                stroke="#1B576E"
                strokeWidth="1.2"
              />
              <rect x="545" y="192" width="70" height="42" rx="4" fill="#E3D4B4" stroke="#8C6B2C" strokeWidth="1.5" />
              <rect x="535" y="95" width="115" height="32" rx="4" fill="#E3F0F0" stroke="#1B576E" strokeWidth="1" strokeDasharray="3 2" />
              <circle cx="670" cy="170" r="6" fill="#B08B4B" stroke="#09384E" strokeWidth="1.5" />
              <text x="595" y="145" fill="#09384E" fontSize="12" fontWeight="700" textAnchor="middle">
                Main Saloon &amp; Dinette
              </text>
              <text x="595" y="217" fill="#8C6B2C" fontSize="9" fontWeight="700" textAnchor="middle">
                Sea-Berth (2)
              </text>
            </g>

            {/* 7. Forward Owner's Stateroom */}
            <g
              onClick={() => {
                const c = DECK_COMPARTMENTS.find((item) => item.id === 'owner-suite');
                if (c) setSelectedCompartment(c);
              }}
              onMouseEnter={() => setHoveredId('owner-suite')}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-all duration-200"
            >
              <path
                d="M 680,70 L 860,165 L 680,270 Z"
                fill={isHighlighted('owner-suite') ? 'url(#zoneActive)' : 'url(#zoneNormal)'}
                stroke={isHighlighted('owner-suite') ? '#D84F29' : '#09384E'}
                strokeWidth={isHighlighted('owner-suite') ? '2.5' : '1.25'}
              />
              <path
                d="M 720,135 L 830,158 L 830,182 L 720,205 Z"
                fill="#E3F0F0"
                stroke="#1B576E"
                strokeWidth="1.5"
              />
              <rect x="730" y="145" width="22" height="20" rx="2" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
              <rect x="730" y="175" width="22" height="20" rx="2" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
              <rect x="688" y="85" width="36" height="42" rx="3" fill="#CBE3E6" stroke="#1B576E" strokeWidth="1" />
              <text x="706" y="109" fill="#09384E" fontSize="8" fontWeight="600" textAnchor="middle">
                Head
              </text>
              <rect x="688" y="215" width="36" height="35" rx="3" fill="#E3D4B4" stroke="#8C6B2C" strokeWidth="1" />
              <text x="706" y="235" fill="#09384E" fontSize="8" fontWeight="600" textAnchor="middle">
                Desk
              </text>
              <text x="782" y="172" fill="#09384E" fontSize="11" fontWeight="700" textAnchor="middle">
                Owner&apos;s Suite
              </text>
              <text x="782" y="186" fill="#53717F" fontSize="9" textAnchor="middle">
                Island Queen (2)
              </text>
            </g>

            {/* Forepeak Anchor Locker */}
            <path d="M 860,165 L 880,165 L 880,175 L 860,175 Z" fill="#09384E" stroke="#B08B4B" strokeWidth="1.5" />
            <circle cx="870" cy="170" r="4" fill="#D84F29" />
          </svg>
        </div>
      </div>

      {/* Compartment Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-5 pt-5 border-t border-[#D4D7C5]">
        {filteredCompartments.map((comp) => {
          const active = selectedCompartment?.id === comp.id;
          return (
            <button
              key={comp.id}
              onClick={() => setSelectedCompartment(comp)}
              onMouseEnter={() => setHoveredId(comp.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`text-left p-3 rounded-xl border transition-colors text-xs flex flex-col justify-between ${
                active
                  ? 'bg-[#09384E] border-[#09384E] text-[#F2F4E7] shadow-sm'
                  : 'bg-[#F2F4E7] border-[#D4D7C5] text-[#09384E] hover:border-[#1B576E] hover:bg-[#E3F0F0]'
              }`}
            >
              <div className="font-bold line-clamp-1">{comp.name}</div>
              <div
                className={`flex items-center justify-between text-[11px] mt-1 ${
                  active ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                }`}
              >
                <span>
                  {comp.berthCount > 0
                    ? `${comp.berthCount} Berth${comp.berthCount > 1 ? 's' : ''}`
                    : comp.category}
                </span>
                <ChevronRight
                  className={`w-3 h-3 ${active ? 'text-[#C39F58]' : 'text-[#1B576E]'}`}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Compartment Detail Drawer */}
      {selectedCompartment && (
        <div className="mt-6 bg-[#F2F4E7] border border-[#D4D7C5] rounded-2xl p-6 relative overflow-hidden">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="font-mono px-2 py-0.5 rounded text-[10px] font-bold bg-[#09384E] text-[#F2F4E7] uppercase tracking-wider">
                  {selectedCompartment.category}
                </span>
                {selectedCompartment.berthCount > 0 && (
                  <span className="font-mono px-2 py-0.5 rounded text-[10px] font-bold bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30 flex items-center gap-1">
                    <Bed className="w-3 h-3" />
                    {selectedCompartment.berthCount} Sleeping Berths
                  </span>
                )}
              </div>
              <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase">
                {selectedCompartment.name}
              </h3>
              <p className="text-[#2D4E5E] text-sm mt-1">{selectedCompartment.description}</p>
            </div>

            <button
              onClick={() => setSelectedCompartment(null)}
              className="text-[#53717F] hover:text-[#09384E] p-1.5 rounded-lg hover:bg-[#E3F0F0] transition-colors"
              aria-label="Close detail panel"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#D4D7C5] text-sm">
            <div className="bg-[#FAFBF4] p-4 rounded-xl border border-[#D4D7C5]">
              <div className="flex items-center gap-2 text-[#1B576E] font-bold mb-1.5 text-xs uppercase tracking-wider">
                <Anchor className="w-4 h-4" />
                <span>Dimensions &amp; Layout</span>
              </div>
              <p className="text-[#2D4E5E] text-xs leading-relaxed">
                {selectedCompartment.dimensions}
              </p>
            </div>

            <div className="bg-[#FAFBF4] p-4 rounded-xl border border-[#D4D7C5]">
              <div className="flex items-center gap-2 text-[#8C6B2C] font-bold mb-1.5 text-xs uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>Offshore Passage Rating</span>
              </div>
              <div className="space-y-1 text-xs text-[#2D4E5E]">
                <p>
                  <strong className="text-[#09384E]">Underway:</strong>{' '}
                  {selectedCompartment.comfortUnderway}
                </p>
                <p>
                  <strong className="text-[#09384E]">At Anchor:</strong>{' '}
                  {selectedCompartment.comfortAtAnchor}
                </p>
              </div>
            </div>

            <div className="bg-[#FAFBF4] p-4 rounded-xl border border-[#D4D7C5]">
              <div className="flex items-center gap-2 text-[#1B7A5E] font-bold mb-1.5 text-xs uppercase tracking-wider">
                <Wind className="w-4 h-4" />
                <span>Ventilation &amp; Hatches</span>
              </div>
              <p className="text-[#2D4E5E] text-xs leading-relaxed">
                {selectedCompartment.ventilation}
              </p>
            </div>
          </div>

          {/* Key Features */}
          <div className="mt-4 pt-4 border-t border-[#D4D7C5]">
            <h4 className="font-mono text-[11px] uppercase font-bold tracking-wider text-[#53717F] mb-2.5">
              Key Equipment &amp; Amenities
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
              {selectedCompartment.features.map((feature, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 text-xs text-[#09384E] bg-[#FAFBF4] px-3 py-2 rounded-lg border border-[#D4D7C5]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1B7A5E] shrink-0" />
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
