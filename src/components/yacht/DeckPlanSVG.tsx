'use client';

import React, { useState } from 'react';
import { DECK_COMPARTMENTS } from '@/data/yacht-specs';
import { DeckCompartment } from '@/types/yacht';
import {
  Bed,
  ShieldCheck,
  Wind,
  X,
  CheckCircle2,
  ChevronRight,
  Anchor,
  Compass,
  Layers,
} from 'lucide-react';

type BlueprintView = 'cutaway' | 'profile';

// Verified Philippe Briand Jeanneau Sun Odyssey 49 (LH 14.73m / Beam 4.49m = 3.28:1)
// Length in SVG = 847px (x=68 transom centerline to x=915 stemhead), Max Beam = 256px (y=72..328) -> 3.31:1
// Max beam sits at x=455 (~54.3% aft from stemhead), carrying generous cruising beam aft to a 72% cambered reverse transom.
const HULL_OUTER_PATH =
  'M 76,108 C 175,92 325,72 455,72 C 570,72 665,86 745,114 C 805,135 874,168 912,196 Q 917,200 912,204 C 874,232 805,265 745,286 C 665,314 570,328 455,328 C 325,328 175,308 76,292 Q 63,200 76,108 Z';

// Teak side deck inner boundary (~16px inboard of sheerline for topsides laminate + recessed toe rail + side deck)
const HULL_INNER_PATH =
  'M 84,122 C 180,107 328,88 455,88 C 565,88 656,101 734,128 C 790,147 854,176 894,197 Q 898,200 894,203 C 854,224 790,253 734,272 C 656,299 565,312 455,312 C 328,312 180,293 84,278 Q 72,200 84,122 Z';

// Fine gold cove-stripe inset just inside outer sheerline
const HULL_COVE_PATH =
  'M 78,112 C 177,96 326,76 455,76 C 568,76 663,90 742,118 C 801,138 869,170 907,197 Q 911,200 907,203 C 869,230 801,262 742,282 C 663,310 568,324 455,324 C 326,324 177,304 78,288 Q 66,200 78,112 Z';

// Stanchion coordinates along port sheerline (mirrored to starboard around y=200)
const STANCHION_POINTS: Array<[number, number]> = [
  [120, 102],
  [215, 89],
  [315, 79],
  [415, 73],
  [515, 74],
  [615, 83],
  [710, 104],
  [795, 134],
  [865, 168],
];

// Station foot marks (0 ft at x=68 transom to 49 ft at x=915 stemhead -> ~17.29 px/ft)
const FOOT_STATIONS = [0, 10, 20, 30, 40, 49].map((ft) => ({
  ft,
  x: Math.round(68 + ft * 17.29),
}));

export function DeckPlanSVG() {
  const [selectedCompartment, setSelectedCompartment] = useState<DeckCompartment | null>(
    DECK_COMPARTMENTS[0]
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [activeView, setActiveView] = useState<BlueprintView>('cutaway');

  const filteredCompartments =
    filterCategory === 'all'
      ? DECK_COMPARTMENTS
      : DECK_COMPARTMENTS.filter((c) => c.category === filterCategory);

  const isHighlighted = (id: string) =>
    selectedCompartment?.id === id || hoveredId === id;

  const isDimmedByFilter = (id: string) => {
    if (filterCategory === 'all') return false;
    const comp = DECK_COMPARTMENTS.find((c) => c.id === id);
    return comp ? comp.category !== filterCategory : false;
  };

  const selectById = (id: string) => {
    const found = DECK_COMPARTMENTS.find((item) => item.id === id);
    if (found) setSelectedCompartment(found);
  };

  const zoneFill = (id: string) => {
    if (selectedCompartment?.id === id) return 'url(#zoneSelected)';
    if (hoveredId === id) return 'url(#zoneHover)';
    return 'url(#zoneParchment)';
  };

  const zoneStroke = (id: string) => {
    if (selectedCompartment?.id === id) return '#D84F29';
    if (hoveredId === id) return '#1B576E';
    return '#1B576E';
  };

  const zoneStrokeWidth = (id: string) => (isHighlighted(id) ? 2.2 : 0.9);

  return (
    <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6 pb-5 border-b border-[#D4D7C5]">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1.5">
            PHILIPPE BRIAND NAVAL ARCHITECTURE · 3-CABIN OWNER&apos;S VERSION
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#09384E] leading-tight">
            Jeanneau Sun Odyssey 49 Lines &amp; Deck Plan
          </h2>
          <p className="text-[#2D4E5E] text-sm mt-2 max-w-2xl leading-relaxed">
            Scale-accurate hull lines (LOA 49&apos;1&quot; &times; Beam 14&apos;8&quot;, 3.34:1 ratio). Toggle between the interactive 3-cabin interior cutaway and S/V Sur La Mer&apos;s starboard hull, deep fin bulb keel, and fractional rig elevation.
          </p>
        </div>

        {/* View Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div
            role="tablist"
            aria-label="Naval blueprint view mode"
            className="inline-flex items-center p-1 rounded-full bg-[#F2F4E7] border border-[#D4D7C5] self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'cutaway'}
              onClick={() => setActiveView('cutaway')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                activeView === 'cutaway'
                  ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                  : 'text-[#2D4E5E] hover:text-[#09384E]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Interior Cutaway</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'profile'}
              onClick={() => setActiveView('profile')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                activeView === 'profile'
                  ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                  : 'text-[#2D4E5E] hover:text-[#09384E]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Hull &amp; Sail Profile</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs (Cutaway Mode) */}
      {activeView === 'cutaway' && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All 7 Zones' },
              { id: 'accommodation', label: 'Sleeping Cabins (3)' },
              { id: 'social', label: 'Saloon' },
              { id: 'operational', label: 'Galley & Nav' },
              { id: 'helm', label: 'Cockpit & Helms' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCategory(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  filterCategory === tab.id
                    ? 'bg-[#09384E] text-[#FAFBF4]'
                    : 'bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:text-[#09384E] border border-[#D4D7C5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#53717F]">
            Click any compartment to inspect berths &amp; offshore specs
          </span>
        </div>
      )}

      {/* Sunlit Hydrographic Naval Blueprint Canvas */}
      <div className="relative w-full overflow-x-auto pb-3 no-scrollbar bg-[#E3F0F0] border border-[#CBE3E6] rounded-xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4 text-[10px] font-mono uppercase tracking-[0.12em] text-[#2D4E5E] mb-3 px-1 min-w-[840px] lg:min-w-[920px] mx-auto">
          <span className="whitespace-nowrap">
            {activeView === 'cutaway'
              ? 'STERN · TRANSOM & DAVITS (0 FT)'
              : 'STARBOARD PROFILE · S/V SUR LA MER'}
          </span>
          <span className="text-[#8C6B2C] font-bold whitespace-nowrap">
            LOA 49&apos;1&quot; · LWL 42&apos;3&quot; · BEAM 14&apos;8&quot; · DRAFT 7&apos;1&quot;
          </span>
          <span className="whitespace-nowrap text-right">
            {activeView === 'cutaway'
              ? 'BOW · FOREPEAK & ROCNA 33 (49 FT)'
              : 'FRACTIONAL SLOOP · 1,205 FT²'}
          </span>
        </div>

        <div className="min-w-[840px] lg:min-w-[920px] mx-auto">
          {activeView === 'cutaway' ? (
            /* =====================================================================
               VIEW 1: SCALE-ACCURATE OVERHEAD 3-CABIN INTERIOR CUTAWAY & DECK PLAN
               ===================================================================== */
            <svg
              viewBox="0 0 1000 415"
              className="w-full h-auto select-none"
              role="img"
              aria-label="Jeanneau Sun Odyssey 49 Scale-Accurate Naval Deck Plan and 3-Cabin Interior Cutaway"
            >
              <defs>
                {/* Hydrographic Drafting Grid */}
                <pattern
                  id="hydroGrid"
                  width="25"
                  height="25"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 25 0 L 0 0 0 25"
                    fill="none"
                    stroke="#CBE3E6"
                    strokeWidth="0.6"
                  />
                </pattern>

                {/* Teak Side Deck Longitudinal Plank Pattern */}
                <pattern
                  id="teakDeckPlanks"
                  width="40"
                  height="5"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="40" height="5" fill="#E6DAC0" />
                  <line
                    x1="0"
                    y1="5"
                    x2="40"
                    y2="5"
                    stroke="#B08B4B"
                    strokeWidth="0.55"
                    opacity="0.45"
                  />
                </pattern>

                {/* Cabin Sole Teak & Holly Pattern */}
                <pattern
                  id="teakHollySole"
                  width="30"
                  height="6"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="30" height="6" fill="#F2EAD9" />
                  <line
                    x1="0"
                    y1="5.5"
                    x2="30"
                    y2="5.5"
                    stroke="#C39F58"
                    strokeWidth="0.6"
                    opacity="0.35"
                  />
                </pattern>

                {/* Compartment Fills */}
                <linearGradient id="zoneParchment" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FAFBF4" stopOpacity="0.96" />
                  <stop offset="100%" stopColor="#F2F4E7" stopOpacity="0.92" />
                </linearGradient>

                <linearGradient id="zoneHover" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#E3F0F0" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#CBE3E6" stopOpacity="0.72" />
                </linearGradient>

                <linearGradient id="zoneSelected" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1B576E" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#C39F58" stopOpacity="0.22" />
                </linearGradient>

                <filter id="hullShadow" x="-4%" y="-8%" width="108%" height="120%">
                  <feDropShadow
                    dx="0"
                    dy="5"
                    stdDeviation="5"
                    floodColor="#09384E"
                    floodOpacity="0.16"
                  />
                </filter>

                {/* Exact Inner Hull ClipPath so every cabin & joinery wall curves organically with the hull */}
                <clipPath id="so49InnerClip">
                  <path d={HULL_INNER_PATH} />
                </clipPath>

                {/* Outer Hull ClipPath for Teak Side Deck */}
                <clipPath id="so49OuterClip">
                  <path d={HULL_OUTER_PATH} />
                </clipPath>
              </defs>

              {/* Background Chartroom Water Grid */}
              <rect
                x="0"
                y="0"
                width="1000"
                height="415"
                rx="8"
                fill="url(#hydroGrid)"
              />

              {/* Port / Starboard Orientation Labels */}
              <text
                x="18"
                y="26"
                fill="#53717F"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="700"
                letterSpacing="1.4"
              >
                PORT SIDE (TOP)
              </text>
              <text
                x="18"
                y="398"
                fill="#53717F"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="700"
                letterSpacing="1.4"
              >
                STARBOARD SIDE (BOTTOM)
              </text>

              {/* Top & Stern Architectural Callout Leaders */}
              <g fontSize="8.5" fontFamily="monospace" fill="#2D4E5E">
                {/* Stern Davits (Placed cleanly below davits so top-left PORT label has breathing room) */}
                <line x1="48" y1="266" x2="48" y2="314" stroke="#B08B4B" strokeWidth="0.9" strokeDasharray="2 2" />
                <text x="48" y="326" textAnchor="middle" fontWeight="700" fill="#8C6B2C">
                  STERN DAVITS
                </text>
                <text x="48" y="336" textAnchor="middle" fontSize="7.5" fill="#53717F">
                  800W Solar Arch
                </text>

                {/* Cockpit Overhead Projection Callout */}
                <line x1="286" y1="44" x2="286" y2="95" stroke="#1B576E" strokeWidth="0.9" strokeDasharray="2 2" />
                <text x="286" y="30" textAnchor="middle" fontWeight="700" fill="#09384E">
                  AFT CABINS UNDER COCKPIT
                </text>
                <text x="286" y="40" textAnchor="middle" fontSize="7.5" fill="#53717F">
                  Dashed line = overhead cockpit seats
                </text>

                {/* Mast Compression Post */}
                <line x1="626" y1="44" x2="626" y2="82" stroke="#8C6B2C" strokeWidth="0.9" strokeDasharray="2 2" />
                <circle cx="626" cy="83" r="2.2" fill="#8C6B2C" />
                <text x="626" y="30" textAnchor="middle" fontWeight="700" fill="#8C6B2C">
                  DECK-STEPPED MAST
                </text>
                <text x="626" y="40" textAnchor="middle" fontSize="7.5" fill="#53717F">
                  J = 18&apos;7&quot; aft of stem
                </text>

                {/* Forepeak Sail Locker & Rocna */}
                <line x1="874" y1="44" x2="874" y2="178" stroke="#1B576E" strokeWidth="0.9" strokeDasharray="2 2" />
                <text x="874" y="30" textAnchor="middle" fontWeight="700" fill="#09384E">
                  SAIL LOCKER &amp; ROCNA 33
                </text>
                <text x="874" y="40" textAnchor="middle" fontSize="7.5" fill="#53717F">
                  80m chain · 1500W windlass
                </text>
              </g>

              {/* Custom Stainless Stern Arch / Dinghy Davits (Aft of Transom) */}
              <g opacity="0.88">
                {/* Davit arms projecting aft */}
                <path
                  d="M 74,126 L 38,136 C 32,138 30,144 30,152 L 30,248 C 30,256 32,262 38,264 L 74,274"
                  fill="none"
                  stroke="#53717F"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Solar panel frames mounted across stern arch */}
                <rect
                  x="36"
                  y="144"
                  width="24"
                  height="112"
                  rx="3"
                  fill="#1B576E"
                  fillOpacity="0.14"
                  stroke="#1B576E"
                  strokeWidth="1"
                  strokeDasharray="3 2"
                />
                <line x1="48" y1="144" x2="48" y2="256" stroke="#1B576E" strokeWidth="0.7" opacity="0.5" />
                <line x1="36" y1="181" x2="60" y2="181" stroke="#1B576E" strokeWidth="0.7" opacity="0.5" />
                <line x1="36" y1="219" x2="60" y2="219" stroke="#1B576E" strokeWidth="0.7" opacity="0.5" />
              </g>

              {/* Stainless Bow Stemhead Fitting, Double Anchor Roller & Rocna 33 */}
              <g>
                {/* Stainless double anchor roller */}
                <path
                  d="M 902,193 L 946,195 L 946,205 L 902,207 Z"
                  fill="#DDE6E8"
                  stroke="#09384E"
                  strokeWidth="1.5"
                />
                {/* Rocna 33 Anchor fluke & roll-bar silhouette */}
                <path
                  d="M 936,197 L 958,200 L 936,203 L 942,200 Z"
                  fill="#53717F"
                  stroke="#09384E"
                  strokeWidth="1"
                />
                <path
                  d="M 947,192 C 956,195 956,205 947,208"
                  fill="none"
                  stroke="#09384E"
                  strokeWidth="1.5"
                />
                {/* Forestay tang & Genoa furler drum */}
                <circle cx="916" cy="200" r="4.5" fill="#FAFBF4" stroke="#09384E" strokeWidth="1.6" />
                <circle cx="916" cy="200" r="1.8" fill="#C39F58" />
              </g>

              {/* ============================================================
                  EXTERIOR HULL SHELL: NAVY TOPSIDES + GOLD COVE + TEAK DECKS
                  ============================================================ */}
              <g filter="url(#hullShadow)">
                {/* Outer Deep Pelagic Navy Hull Skin */}
                <path
                  d={HULL_OUTER_PATH}
                  fill="url(#teakDeckPlanks)"
                  stroke="#09384E"
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
                {/* Gold Cove Stripe Accent (S/V Sur La Mer Signature Detail) */}
                <path
                  d={HULL_COVE_PATH}
                  fill="none"
                  stroke="#C39F58"
                  strokeWidth="1.6"
                  opacity="0.92"
                />
              </g>

              {/* Inner Hull Liner Backdrop */}
              <path
                d={HULL_INNER_PATH}
                fill="url(#teakHollySole)"
                stroke="#09384E"
                strokeWidth="1.4"
              />

              {/* ============================================================
                  CLIPPED INTERIOR COMPARTMENTS (100% ORGANIC HULL CURVATURE!)
                  ============================================================ */}
              <g clipPath="url(#so49InnerClip)">
                {/* ----------------------------------------------------------
                    1. COCKPIT, TWIN HELMS & SUGAR-SCOOP TRANSOM (x=66..226)
                   ---------------------------------------------------------- */}
                <g
                  onClick={() => selectById('cockpit-transom')}
                  onMouseEnter={() => setHoveredId('cockpit-transom')}
                  onMouseLeave={() => setHoveredId(null)}
                  opacity={isDimmedByFilter('cockpit-transom') ? 0.35 : 1}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    x="60"
                    y="70"
                    width="166"
                    height="260"
                    fill={
                      isHighlighted('cockpit-transom')
                        ? zoneFill('cockpit-transom')
                        : '#EFE6D1'
                    }
                    stroke={zoneStroke('cockpit-transom')}
                    strokeWidth={zoneStrokeWidth('cockpit-transom')}
                  />

                  {/* Sugar-Scoop Teak Swim Platform Steps (Port & Starboard + Center Walk-Through) */}
                  <rect
                    x="74"
                    y="116"
                    width="28"
                    height="56"
                    rx="4"
                    fill="#DFCFAF"
                    stroke="#8C6B2C"
                    strokeWidth="1"
                  />
                  <rect
                    x="74"
                    y="228"
                    width="28"
                    height="56"
                    rx="4"
                    fill="#DFCFAF"
                    stroke="#8C6B2C"
                    strokeWidth="1"
                  />
                  {/* Center Walk-Through Swim Step & Fold-Down Ladder */}
                  <rect
                    x="70"
                    y="176"
                    width="34"
                    height="48"
                    rx="3"
                    fill="#E9DEC4"
                    stroke="#8C6B2C"
                    strokeWidth="0.9"
                  />
                  <line x1="74" y1="186" x2="84" y2="186" stroke="#53717F" strokeWidth="1.5" />
                  <line x1="74" y1="196" x2="84" y2="196" stroke="#53717F" strokeWidth="1.5" />
                  <line x1="74" y1="206" x2="84" y2="206" stroke="#53717F" strokeWidth="1.5" />
                  <line x1="74" y1="216" x2="84" y2="216" stroke="#53717F" strokeWidth="1.5" />

                  {/* Port & Starboard Helm Seats */}
                  <rect
                    x="104"
                    y="112"
                    width="22"
                    height="46"
                    rx="4"
                    fill="#DFCFAF"
                    stroke="#8C6B2C"
                    strokeWidth="0.9"
                  />
                  <rect
                    x="104"
                    y="242"
                    width="22"
                    height="46"
                    rx="4"
                    fill="#DFCFAF"
                    stroke="#8C6B2C"
                    strokeWidth="0.9"
                  />

                  {/* TWIN STEERING WHEELS (True Overhead Edge-On Naval Representation!) */}
                  {/* Port Wheel + Pedestal Binnacle */}
                  <rect
                    x="136"
                    y="141"
                    width="14"
                    height="22"
                    rx="3"
                    fill="#FAFBF4"
                    stroke="#09384E"
                    strokeWidth="1.2"
                  />
                  <circle cx="143" cy="152" r="3.5" fill="#1B576E" />
                  <rect
                    x="130"
                    y="133"
                    width="5.5"
                    height="38"
                    rx="2.5"
                    fill="#09384E"
                    stroke="#C39F58"
                    strokeWidth="0.9"
                  />
                  {/* Starboard Wheel + Pedestal Binnacle */}
                  <rect
                    x="136"
                    y="237"
                    width="14"
                    height="22"
                    rx="3"
                    fill="#FAFBF4"
                    stroke="#09384E"
                    strokeWidth="1.2"
                  />
                  <circle cx="143" cy="248" r="3.5" fill="#1B576E" />
                  <rect
                    x="130"
                    y="229"
                    width="5.5"
                    height="38"
                    rx="2.5"
                    fill="#09384E"
                    stroke="#C39F58"
                    strokeWidth="0.9"
                  />

                  {/* Cockpit Coaming Bench Seats */}
                  <rect
                    x="154"
                    y="108"
                    width="68"
                    height="36"
                    rx="4"
                    fill="#FAFBF4"
                    stroke="#1B576E"
                    strokeWidth="1"
                  />
                  <rect
                    x="154"
                    y="256"
                    width="68"
                    height="36"
                    rx="4"
                    fill="#FAFBF4"
                    stroke="#1B576E"
                    strokeWidth="1"
                  />

                  {/* Central Folding-Leaf Teak Cockpit Table */}
                  <rect
                    x="162"
                    y="174"
                    width="56"
                    height="52"
                    rx="5"
                    fill="#D8C299"
                    stroke="#8C6B2C"
                    strokeWidth="1.3"
                  />
                  <line
                    x1="166"
                    y1="188"
                    x2="214"
                    y2="188"
                    stroke="#8C6B2C"
                    strokeWidth="0.8"
                    strokeDasharray="3 2"
                  />
                  <line
                    x1="166"
                    y1="212"
                    x2="214"
                    y2="212"
                    stroke="#8C6B2C"
                    strokeWidth="0.8"
                    strokeDasharray="3 2"
                  />

                  {/* Label Pill */}
                  <rect
                    x="105"
                    y="188"
                    width="102"
                    height="24"
                    rx="12"
                    fill="#FAFBF4"
                    fillOpacity="0.94"
                    stroke={isHighlighted('cockpit-transom') ? '#D84F29' : '#1B576E'}
                    strokeWidth="1"
                  />
                  <text
                    x="156"
                    y="203"
                    fill="#09384E"
                    fontSize="9.5"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    Cockpit &amp; Helms
                  </text>
                </g>

                {/* ----------------------------------------------------------
                    2. PORT AFT GUEST CABIN (x=226..366, Port y=70..180)
                    (Tucked physically underneath the forward cockpit benches!)
                   ---------------------------------------------------------- */}
                <g
                  onClick={() => selectById('port-aft-cabin')}
                  onMouseEnter={() => setHoveredId('port-aft-cabin')}
                  onMouseLeave={() => setHoveredId(null)}
                  opacity={isDimmedByFilter('port-aft-cabin') ? 0.35 : 1}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    x="226"
                    y="70"
                    width="140"
                    height="110"
                    fill={zoneFill('port-aft-cabin')}
                    stroke={zoneStroke('port-aft-cabin')}
                    strokeWidth={zoneStrokeWidth('port-aft-cabin')}
                  />
                  {/* Large Double Berth Mattress */}
                  <rect
                    x="234"
                    y="108"
                    width="96"
                    height="66"
                    rx="6"
                    fill="#E3F0F0"
                    stroke="#1B576E"
                    strokeWidth="1.1"
                  />
                  {/* Twin Pillows Aft */}
                  <rect x="240" y="114" width="20" height="24" rx="3" fill="#FAFBF4" stroke="#1B576E" strokeWidth="0.9" />
                  <rect x="240" y="144" width="20" height="24" rx="3" fill="#FAFBF4" stroke="#1B576E" strokeWidth="0.9" />
                  {/* Cedar Hanging Locker & Bench Seat */}
                  <rect x="336" y="102" width="24" height="32" rx="3" fill="#E3D4B4" stroke="#8C6B2C" strokeWidth="0.9" />
                  {/* Cabin Door Swing Arc */}
                  <path
                    d="M 366,154 Q 348,154 348,172"
                    fill="none"
                    stroke="#8C6B2C"
                    strokeWidth="0.9"
                    strokeDasharray="2 2"
                  />
                  {/* Label Pill */}
                  <rect
                    x="244"
                    y="128"
                    width="94"
                    height="28"
                    rx="6"
                    fill="#FAFBF4"
                    fillOpacity="0.94"
                    stroke={isHighlighted('port-aft-cabin') ? '#D84F29' : '#CBE3E6'}
                    strokeWidth="1"
                  />
                  <text x="291" y="140" fill="#09384E" fontSize="9.5" fontWeight="700" textAnchor="middle">
                    Port Aft Cabin
                  </text>
                  <text x="291" y="151" fill="#53717F" fontSize="8" fontFamily="monospace" textAnchor="middle">
                    DOUBLE BERTH (2)
                  </text>
                </g>

                {/* ----------------------------------------------------------
                    3. STARBOARD AFT GUEST CABIN (x=226..366, Stbd y=220..330)
                   ---------------------------------------------------------- */}
                <g
                  onClick={() => selectById('starboard-aft-cabin')}
                  onMouseEnter={() => setHoveredId('starboard-aft-cabin')}
                  onMouseLeave={() => setHoveredId(null)}
                  opacity={isDimmedByFilter('starboard-aft-cabin') ? 0.35 : 1}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    x="226"
                    y="220"
                    width="140"
                    height="110"
                    fill={zoneFill('starboard-aft-cabin')}
                    stroke={zoneStroke('starboard-aft-cabin')}
                    strokeWidth={zoneStrokeWidth('starboard-aft-cabin')}
                  />
                  {/* Large Double Berth Mattress */}
                  <rect
                    x="234"
                    y="226"
                    width="96"
                    height="66"
                    rx="6"
                    fill="#E3F0F0"
                    stroke="#1B576E"
                    strokeWidth="1.1"
                  />
                  {/* Twin Pillows Aft */}
                  <rect x="240" y="232" width="20" height="24" rx="3" fill="#FAFBF4" stroke="#1B576E" strokeWidth="0.9" />
                  <rect x="240" y="262" width="20" height="24" rx="3" fill="#FAFBF4" stroke="#1B576E" strokeWidth="0.9" />
                  {/* Cedar Hanging Locker */}
                  <rect x="336" y="266" width="24" height="32" rx="3" fill="#E3D4B4" stroke="#8C6B2C" strokeWidth="0.9" />
                  {/* Cabin Door Swing Arc */}
                  <path
                    d="M 366,246 Q 348,246 348,228"
                    fill="none"
                    stroke="#8C6B2C"
                    strokeWidth="0.9"
                    strokeDasharray="2 2"
                  />
                  {/* Label Pill */}
                  <rect
                    x="244"
                    y="244"
                    width="94"
                    height="28"
                    rx="6"
                    fill="#FAFBF4"
                    fillOpacity="0.94"
                    stroke={isHighlighted('starboard-aft-cabin') ? '#D84F29' : '#CBE3E6'}
                    strokeWidth="1"
                  />
                  <text x="291" y="256" fill="#09384E" fontSize="9.5" fontWeight="700" textAnchor="middle">
                    Stbd Aft Cabin
                  </text>
                  <text x="291" y="267" fill="#53717F" fontSize="8" fontFamily="monospace" textAnchor="middle">
                    DOUBLE BERTH (2)
                  </text>
                </g>

                {/* ----------------------------------------------------------
                    CENTERLINE ENGINE BOX & COMPANIONWAY STEPS (x=226..374, y=180..220)
                    Physically accurate: Companionway sits OVER the Yanmar 75HP engine,
                    descending directly between the Port Galley & Starboard Head/Nav!
                   ---------------------------------------------------------- */}
                <g>
                  {/* Aft removable centerline divider between twin aft cabins */}
                  <rect x="226" y="180" width="46" height="40" fill="#EAE2CE" stroke="#1B576E" strokeWidth="0.9" />
                  <line x1="226" y1="200" x2="272" y2="200" stroke="#8C6B2C" strokeWidth="1" strokeDasharray="3 2" />

                  {/* Insulated Yanmar 4JH4-TE 75HP Engine Compartment */}
                  <rect
                    x="272"
                    y="181"
                    width="70"
                    height="38"
                    rx="3"
                    fill="#DDE6E8"
                    stroke="#09384E"
                    strokeWidth="1.2"
                  />
                  <text
                    x="307"
                    y="198"
                    fill="#09384E"
                    fontSize="7.5"
                    fontFamily="monospace"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    YANMAR
                  </text>
                  <text
                    x="307"
                    y="208"
                    fill="#53717F"
                    fontSize="7"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    75 HP
                  </text>

                  {/* Curved Teak Companionway Stairs Descending into Main Living Space */}
                  <rect
                    x="342"
                    y="180"
                    width="34"
                    height="40"
                    rx="2"
                    fill="#DFCFAF"
                    stroke="#09384E"
                    strokeWidth="1.2"
                  />
                  <line x1="350" y1="183" x2="350" y2="217" stroke="#8C6B2C" strokeWidth="1.3" />
                  <line x1="358" y1="183" x2="358" y2="217" stroke="#8C6B2C" strokeWidth="1.3" />
                  <line x1="366" y1="183" x2="366" y2="217" stroke="#8C6B2C" strokeWidth="1.3" />
                  <path d="M 347,200 L 372,200 M 367,196 L 372,200 L 367,204" fill="none" stroke="#09384E" strokeWidth="1.2" />
                </g>

                {/* ----------------------------------------------------------
                    4. AFT GUEST HEAD + NAVIGATION COMMAND STATION (x=366..482, Port y=70..180)
                    Positioned on Port immediately forward of the Port Aft Cabin & Companionway
                   ---------------------------------------------------------- */}
                <g
                  onClick={() => selectById('nav-station')}
                  onMouseEnter={() => setHoveredId('nav-station')}
                  onMouseLeave={() => setHoveredId(null)}
                  opacity={isDimmedByFilter('nav-station') ? 0.35 : 1}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    x="366"
                    y="70"
                    width="116"
                    height="110"
                    fill={zoneFill('nav-station')}
                    stroke={zoneStroke('nav-station')}
                    strokeWidth={zoneStrokeWidth('nav-station')}
                  />
                  {/* Aft Guest Day Head & Shower Compartment (Port Aft) */}
                  <rect
                    x="368"
                    y="84"
                    width="48"
                    height="90"
                    fill="#E3F0F0"
                    stroke="#1B576E"
                    strokeWidth="1"
                  />
                  {/* Marine Head & Corner Vanity Sink */}
                  <ellipse cx="384" cy="112" rx="8" ry="6.5" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
                  <rect x="392" y="152" width="18" height="14" rx="3.5" fill="#FAFBF4" stroke="#1B576E" strokeWidth="0.9" />
                  <text x="392" y="138" fill="#1B576E" fontSize="7.2" fontFamily="monospace" fontWeight="700" textAnchor="middle">
                    AFT HEAD
                  </text>

                  {/* Forward-Facing Navigation Chart Table */}
                  <rect
                    x="436"
                    y="92"
                    width="40"
                    height="50"
                    rx="3"
                    fill="#E6DAC0"
                    stroke="#8C6B2C"
                    strokeWidth="1.1"
                  />
                  {/* Electronics Repeaters / Starlink Console Outboard */}
                  <rect x="441" y="96" width="30" height="9" rx="2" fill="#09384E" />
                  <line x1="445" y1="100.5" x2="458" y2="100.5" stroke="#1B7A5E" strokeWidth="2" />
                  {/* Navigator Seat */}
                  <path
                    d="M 426,104 C 434,104 434,132 426,132 C 419,132 419,104 426,104 Z"
                    fill="#CBE3E6"
                    stroke="#09384E"
                    strokeWidth="1.1"
                  />

                  {/* Label Pill */}
                  <rect
                    x="414"
                    y="148"
                    width="64"
                    height="26"
                    rx="6"
                    fill="#FAFBF4"
                    fillOpacity="0.95"
                    stroke={isHighlighted('nav-station') ? '#D84F29' : '#CBE3E6'}
                    strokeWidth="1"
                  />
                  <text x="446" y="159" fill="#09384E" fontSize="8.8" fontWeight="700" textAnchor="middle">
                    Nav Station
                  </text>
                  <text x="446" y="169" fill="#53717F" fontSize="7" fontFamily="monospace" textAnchor="middle">
                    STARLINK · AIS
                  </text>
                </g>

                {/* ----------------------------------------------------------
                    5. MAIN SALOON & PORT U-DINETTE (x=482..656, Port y=70..226)
                    Port U-shaped cream leather settee, folding teak table & centerline bench
                   ---------------------------------------------------------- */}
                <g
                  onClick={() => selectById('saloon-dinette')}
                  onMouseEnter={() => setHoveredId('saloon-dinette')}
                  onMouseLeave={() => setHoveredId(null)}
                  opacity={isDimmedByFilter('saloon-dinette') ? 0.35 : 1}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    x="482"
                    y="70"
                    width="174"
                    height="156"
                    fill={zoneFill('saloon-dinette')}
                    stroke={zoneStroke('saloon-dinette')}
                    strokeWidth={zoneStrokeWidth('saloon-dinette')}
                  />

                  {/* Port U-Shaped Teak Dinette Settee (Seats 8) */}
                  <path
                    d="M 492,90 L 644,90 L 644,174 L 616,174 L 616,118 L 520,118 L 520,174 L 492,174 Z"
                    fill="#CBE3E6"
                    stroke="#1B576E"
                    strokeWidth="1.2"
                  />

                  {/* Folding-Leaf Rectangular Teak Dining Table */}
                  <rect
                    x="526"
                    y="124"
                    width="82"
                    height="54"
                    rx="4"
                    fill="#DFCFAF"
                    stroke="#8C6B2C"
                    strokeWidth="1.4"
                  />
                  <line
                    x1="526"
                    y1="151"
                    x2="608"
                    y2="151"
                    stroke="#8C6B2C"
                    strokeWidth="0.9"
                    strokeDasharray="3 2"
                  />

                  {/* Centerline Bench Stool Opposite the Starboard Galley */}
                  <rect
                    x="534"
                    y="186"
                    width="66"
                    height="18"
                    rx="4"
                    fill="#E3F0F0"
                    stroke="#1B576E"
                    strokeWidth="1.1"
                  />

                  {/* Deck-Stepped Mast Compression Post (Exact Briand J-Station!) */}
                  <circle
                    cx="626"
                    cy="200"
                    r="6.5"
                    fill="#C39F58"
                    stroke="#09384E"
                    strokeWidth="1.8"
                  />
                  <circle cx="626" cy="200" r="2.2" fill="#09384E" />

                  {/* Overhead Saloon Hatch Outline (Dashed) */}
                  <rect
                    x="550"
                    y="96"
                    width="38"
                    height="24"
                    rx="3"
                    fill="none"
                    stroke="#53717F"
                    strokeWidth="0.9"
                    strokeDasharray="3 2"
                    opacity="0.55"
                  />

                  {/* Label Pill */}
                  <rect
                    x="504"
                    y="136"
                    width="126"
                    height="30"
                    rx="6"
                    fill="#FAFBF4"
                    fillOpacity="0.95"
                    stroke={isHighlighted('saloon-dinette') ? '#D84F29' : '#CBE3E6'}
                    strokeWidth="1"
                  />
                  <text x="567" y="149" fill="#09384E" fontSize="9.5" fontWeight="700" textAnchor="middle">
                    Main Saloon &amp; Dinette
                  </text>
                  <text x="567" y="160" fill="#8C6B2C" fontSize="7.6" fontFamily="monospace" fontWeight="700" textAnchor="middle">
                    PORT U-SETTEE · SEATS 8
                  </text>
                </g>

                {/* ----------------------------------------------------------
                    6. FULL-LENGTH STARBOARD SEA GALLEY (x=366..656, Starboard y=226..330)
                    Runs longitudinally along the entire starboard side of the saloon
                   ---------------------------------------------------------- */}
                <g
                  onClick={() => selectById('galley')}
                  onMouseEnter={() => setHoveredId('galley')}
                  onMouseLeave={() => setHoveredId(null)}
                  opacity={isDimmedByFilter('galley') ? 0.35 : 1}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    x="366"
                    y="226"
                    width="290"
                    height="104"
                    fill={zoneFill('galley')}
                    stroke={zoneStroke('galley')}
                    strokeWidth={zoneStrokeWidth('galley')}
                  />

                  {/* Full-Length Longitudinal Starboard Corian Worktop */}
                  <path
                    d="M 370,268 L 650,268 L 650,322 L 370,322 Z"
                    fill="#E6DAC0"
                    stroke="#8C6B2C"
                    strokeWidth="1.2"
                  />
                  {/* Stainless Offshore Grab Rail Along Full Inboard Counter Edge */}
                  <line
                    x1="376"
                    y1="272"
                    x2="644"
                    y2="272"
                    stroke="#53717F"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />

                  {/* Twin Deep Stainless Sinks (Aft End of Galley) */}
                  <rect x="380" y="278" width="22" height="22" rx="2.5" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
                  <rect x="406" y="278" width="22" height="22" rx="2.5" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />

                  {/* Gimbaled 2-Burner Propane Stove & Oven (Midships) */}
                  <rect x="454" y="278" width="42" height="28" rx="2.5" fill="#09384E" stroke="#C39F58" strokeWidth="1" />
                  <circle cx="468" cy="292" r="4.5" fill="none" stroke="#D84F29" strokeWidth="1.4" />
                  <circle cx="482" cy="292" r="4.5" fill="none" stroke="#D84F29" strokeWidth="1.4" />

                  {/* Top-Load Freezer + Front-Opening Stainless Fridge + Forward Pantry */}
                  <rect x="516" y="278" width="64" height="26" rx="2.5" fill="#CBE3E6" stroke="#1B576E" strokeWidth="1" />
                  <line x1="548" y1="278" x2="548" y2="304" stroke="#1B576E" strokeWidth="0.9" />
                  <rect x="590" y="278" width="52" height="24" rx="2.5" fill="#DFCFAF" stroke="#8C6B2C" strokeWidth="1" />

                  {/* Label Pill in Open Galley Walkway */}
                  <rect
                    x="432"
                    y="233"
                    width="158"
                    height="28"
                    rx="6"
                    fill="#FAFBF4"
                    fillOpacity="0.95"
                    stroke={isHighlighted('galley') ? '#D84F29' : '#CBE3E6'}
                    strokeWidth="1"
                  />
                  <text x="511" y="245" fill="#09384E" fontSize="9.5" fontWeight="700" textAnchor="middle">
                    Starboard Sea Galley
                  </text>
                  <text x="511" y="256" fill="#53717F" fontSize="7.6" fontFamily="monospace" textAnchor="middle">
                    FULL-LENGTH · ALONG SALOON
                  </text>
                </g>

                {/* ----------------------------------------------------------
                    7. FORWARD OWNER'S STATEROOM (x=656..836, Full Beam Master)
                   ---------------------------------------------------------- */}
                <g
                  onClick={() => selectById('owner-suite')}
                  onMouseEnter={() => setHoveredId('owner-suite')}
                  onMouseLeave={() => setHoveredId(null)}
                  opacity={isDimmedByFilter('owner-suite') ? 0.35 : 1}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    x="656"
                    y="70"
                    width="180"
                    height="260"
                    fill={zoneFill('owner-suite')}
                    stroke={zoneStroke('owner-suite')}
                    strokeWidth={zoneStrokeWidth('owner-suite')}
                  />

                  {/* Private En-Suite Owner's Head + Separate Stall Shower (Port Forward Bulkhead) */}
                  <rect
                    x="658"
                    y="102"
                    width="62"
                    height="72"
                    fill="#E3F0F0"
                    stroke="#1B576E"
                    strokeWidth="1"
                  />
                  {/* Separate Shower Partition */}
                  <line x1="696" y1="102" x2="696" y2="174" stroke="#1B576E" strokeWidth="0.9" strokeDasharray="3 2" />
                  <ellipse cx="674" cy="150" rx="8" ry="6" fill="#FAFBF4" stroke="#1B576E" strokeWidth="0.9" />
                  <circle cx="708" cy="144" r="5" fill="none" stroke="#1B576E" strokeWidth="0.9" />
                  <text x="677" y="128" fill="#1B576E" fontSize="7" fontFamily="monospace" fontWeight="700" textAnchor="middle">
                    HEAD
                  </text>

                  {/* Owner's Dressing Desk, Vanity Seat & Cedar Locker (Starboard) */}
                  <rect
                    x="658"
                    y="226"
                    width="58"
                    height="58"
                    fill="#E6DAC0"
                    stroke="#8C6B2C"
                    strokeWidth="1"
                  />
                  <circle cx="688" cy="236" r="6" fill="#FAFBF4" stroke="#8C6B2C" strokeWidth="0.9" />
                  <text x="687" y="264" fill="#8C6B2C" fontSize="7.3" fontFamily="monospace" fontWeight="700" textAnchor="middle">
                    DESK
                  </text>

                  {/* Walk-Around Centerline Island Queen Berth */}
                  <path
                    d="M 728,154 L 826,170 L 826,230 L 728,246 Z"
                    fill="#E3F0F0"
                    stroke="#1B576E"
                    strokeWidth="1.3"
                  />
                  {/* Twin Pillows */}
                  <rect x="735" y="164" width="20" height="28" rx="3" fill="#FAFBF4" stroke="#1B576E" strokeWidth="0.9" />
                  <rect x="735" y="208" width="20" height="28" rx="3" fill="#FAFBF4" stroke="#1B576E" strokeWidth="0.9" />

                  {/* Overhead Owner Hatch Outline */}
                  <rect
                    x="764"
                    y="186"
                    width="34"
                    height="28"
                    rx="3"
                    fill="none"
                    stroke="#53717F"
                    strokeWidth="0.85"
                    strokeDasharray="3 2"
                    opacity="0.55"
                  />

                  {/* Label Pill */}
                  <rect
                    x="726"
                    y="186"
                    width="98"
                    height="28"
                    rx="6"
                    fill="#FAFBF4"
                    fillOpacity="0.95"
                    stroke={isHighlighted('owner-suite') ? '#D84F29' : '#CBE3E6'}
                    strokeWidth="1"
                  />
                  <text x="775" y="198" fill="#09384E" fontSize="9.5" fontWeight="700" textAnchor="middle">
                    Owner&apos;s Suite
                  </text>
                  <text x="775" y="209" fill="#53717F" fontSize="7.8" fontFamily="monospace" textAnchor="middle">
                    ISLAND QUEEN (2)
                  </text>
                </g>

                {/* ----------------------------------------------------------
                    FOREPEAK WALK-IN SAIL LOCKER & ANCHOR CHAIN WELL (x=836..900)
                   ---------------------------------------------------------- */}
                <g>
                  <rect
                    x="836"
                    y="130"
                    width="42"
                    height="140"
                    fill="#DDE6E8"
                    stroke="#09384E"
                    strokeWidth="1.2"
                  />
                  <rect
                    x="878"
                    y="150"
                    width="28"
                    height="100"
                    fill="#09384E"
                    fillOpacity="0.16"
                    stroke="#09384E"
                    strokeWidth="1.1"
                  />
                  {/* Electric Windlass */}
                  <circle cx="888" cy="200" r="5" fill="#C39F58" stroke="#09384E" strokeWidth="1.2" />
                  <text
                    x="857"
                    y="198"
                    fill="#09384E"
                    fontSize="7"
                    fontFamily="monospace"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    SAIL
                  </text>
                  <text
                    x="857"
                    y="207"
                    fill="#53717F"
                    fontSize="6.5"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    LOCKER
                  </text>
                </g>

                {/* ----------------------------------------------------------
                    ARCHITECTURAL OVERHEAD COCKPIT PROJECTION (Dashed Overlay)
                    Shows clearly how the cockpit benches extend forward over the aft cabins
                    to the companionway hatch!
                   ---------------------------------------------------------- */}
                <path
                  d="M 226,112 L 344,112 L 344,158 L 376,176 M 226,288 L 344,288 L 344,242 L 376,224"
                  fill="none"
                  stroke="#09384E"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                  opacity="0.45"
                  pointerEvents="none"
                />
                {/* Section Cutaway Break Line between Exterior Cockpit & Interior Floorplan */}
                <path
                  d="M 226,80 L 226,184 L 220,192 L 232,208 L 226,216 L 226,320"
                  fill="none"
                  stroke="#09384E"
                  strokeWidth="2"
                  pointerEvents="none"
                />
              </g>

              {/* Re-stroke Inner Hull Liner Cleanly On Top */}
              <path
                d={HULL_INNER_PATH}
                fill="none"
                stroke="#09384E"
                strokeWidth="1.5"
                pointerEvents="none"
              />

              {/* Subtle Centerline Hydrographic Datum */}
              <line
                x1="60"
                y1="200"
                x2="946"
                y2="200"
                stroke="#1B576E"
                strokeWidth="0.7"
                strokeDasharray="6 6"
                opacity="0.25"
                pointerEvents="none"
              />

              {/* Deck Stanchions & Lifelines Along Port & Starboard Sheerline */}
              <g pointerEvents="none">
                {STANCHION_POINTS.map(([sx, sy], idx) => (
                  <React.Fragment key={idx}>
                    <circle cx={sx} cy={sy} r="2.2" fill="#FAFBF4" stroke="#09384E" strokeWidth="1" />
                    <circle cx={sx} cy={400 - sy} r="2.2" fill="#FAFBF4" stroke="#09384E" strokeWidth="1" />
                  </React.Fragment>
                ))}
                {/* Stainless Bow Pulpit Rails */}
                <path
                  d="M 865,168 L 916,192 L 926,200 L 916,208 L 865,232"
                  fill="none"
                  stroke="#09384E"
                  strokeWidth="1.5"
                  opacity="0.75"
                />
              </g>

              {/* Max Beam Vertical Dimension Arrow at Station x=455 */}
              <g pointerEvents="none" fontSize="8.5" fontFamily="monospace" fill="#8C6B2C" fontWeight="700">
                <line x1="972" y1="72" x2="972" y2="328" stroke="#B08B4B" strokeWidth="1" />
                <line x1="966" y1="72" x2="978" y2="72" stroke="#B08B4B" strokeWidth="1" />
                <line x1="966" y1="328" x2="978" y2="328" stroke="#B08B4B" strokeWidth="1" />
                <line x1="455" y1="72" x2="966" y2="72" stroke="#B08B4B" strokeWidth="0.6" strokeDasharray="3 4" opacity="0.55" />
                <line x1="455" y1="328" x2="966" y2="328" stroke="#B08B4B" strokeWidth="0.6" strokeDasharray="3 4" opacity="0.55" />
                <text
                  x="984"
                  y="200"
                  textAnchor="middle"
                  transform="rotate(-90 984 200)"
                >
                  MAX BEAM 14&apos; 8&quot; (4.49 M)
                </text>
              </g>

              {/* Bottom Station Foot Ruler (0 FT to 49 FT) */}
              <g fontFamily="monospace" fontSize="8.5" fill="#53717F">
                <line x1="68" y1="364" x2="915" y2="364" stroke="#1B576E" strokeWidth="1" opacity="0.55" />
                {FOOT_STATIONS.map(({ ft, x }) => (
                  <g key={ft}>
                    <line x1={x} y1="358" x2={x} y2="370" stroke="#1B576E" strokeWidth="1" opacity="0.75" />
                    <text x={x} y="382" textAnchor="middle" fontWeight="700">
                      {ft}&apos;
                    </text>
                  </g>
                ))}
                <text x="492" y="398" textAnchor="middle" fontSize="8.5" fill="#09384E" fontWeight="700" letterSpacing="1.2">
                  SCALE STATION RULER · LOA 49&apos; 1&quot; (14.98 M) · L/B RATIO 3.34 : 1
                </text>
              </g>
            </svg>
          ) : (
            /* =====================================================================
               VIEW 2: STARBOARD HULL LINES, DEEP FIN BULB KEEL & SAIL PLAN PROFILE
               Accurate to Philippe Briand's Jeanneau Sun Odyssey 49 + S/V Sur La Mer
               ===================================================================== */
            <svg
              viewBox="0 0 1000 420"
              className="w-full h-auto select-none"
              role="img"
              aria-label="S/V Sur La Mer Jeanneau Sun Odyssey 49 Starboard Hull Lines, Deep Fin Bulb Keel, and Fractional Sail Plan Elevation"
            >
              <defs>
                <pattern
                  id="profileGrid"
                  width="25"
                  height="25"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 25 0 L 0 0 0 25"
                    fill="none"
                    stroke="#CBE3E6"
                    strokeWidth="0.6"
                  />
                </pattern>

                <linearGradient id="navyTopsides" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#0D4560" />
                  <stop offset="55%" stopColor="#09384E" />
                  <stop offset="100%" stopColor="#062535" />
                </linearGradient>

                <linearGradient id="underbodyTeal" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#1B7A5E" />
                  <stop offset="100%" stopColor="#135443" />
                </linearGradient>

                <linearGradient id="waterColumn" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#1B576E" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#09384E" stopOpacity="0.04" />
                </linearGradient>

                <linearGradient id="sailClothGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FAFBF4" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#E9ECE0" stopOpacity="0.75" />
                </linearGradient>
              </defs>

              {/* Background Chart Grid */}
              <rect x="0" y="0" width="1000" height="420" rx="8" fill="url(#profileGrid)" />

              {/* Sub-Waterline Ocean Wash */}
              <rect x="0" y="276" width="1000" height="144" fill="url(#waterColumn)" />

              {/* Design Waterline (DWL) Datum */}
              <line
                x1="20"
                y1="276"
                x2="980"
                y2="276"
                stroke="#1B576E"
                strokeWidth="1.2"
                strokeDasharray="8 4"
                opacity="0.65"
              />
              <text
                x="28"
                y="270"
                fill="#1B576E"
                fontSize="8.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                DWL (DESIGN WATERLINE)
              </text>

              {/* ============================================================
                  LOWER RIG, BOOM, SPREADERS & SAILS (Scale 14.5 px/ft)
                  Mast at x=562 (exact J=18.6ft aft of bow stem x=830)
                  ============================================================ */}
              <g>
                {/* Roller-Furling Genoa Lower Triangle */}
                <path
                  d="M 822,196 L 672,34 L 566,34 L 566,184 L 788,196 Z"
                  fill="url(#sailClothGrad)"
                  stroke="#53717F"
                  strokeWidth="1"
                  opacity="0.88"
                />
                {/* Genoa Furler UV Sun Cover along Forestay */}
                <line x1="824" y1="196" x2="674" y2="34" stroke="#09384E" strokeWidth="2.8" />
                <line x1="824" y1="196" x2="674" y2="34" stroke="#FAFBF4" strokeWidth="1" strokeDasharray="6 4" />

                {/* Mainsail Lower Panel */}
                <path
                  d="M 556,34 L 464,34 L 296,170 L 556,170 Z"
                  fill="url(#sailClothGrad)"
                  stroke="#53717F"
                  strokeWidth="1"
                  opacity="0.92"
                />
                {/* Reefing Battens */}
                <line x1="364" y1="115" x2="556" y2="115" stroke="#B08B4B" strokeWidth="0.8" strokeDasharray="4 3" />
                <line x1="418" y1="72" x2="556" y2="72" stroke="#B08B4B" strokeWidth="0.8" strokeDasharray="4 3" />

                {/* Swept-Back Aluminum Mast Spar + Lower Spreader */}
                <rect x="557" y="28" width="9" height="156" fill="#D4DEE0" stroke="#09384E" strokeWidth="1.2" />
                <line x1="561" y1="88" x2="530" y2="82" stroke="#09384E" strokeWidth="2" />
                {/* Shrouds to chainplates */}
                <line x1="561" y1="34" x2="532" y2="210" stroke="#53717F" strokeWidth="0.9" />
                <line x1="561" y1="88" x2="518" y2="211" stroke="#53717F" strokeWidth="0.9" />
                {/* Architectural Mast Break Zigzag at Top */}
                <path
                  d="M 452,34 L 548,34 L 556,26 L 566,42 L 574,34 L 686,34"
                  fill="none"
                  stroke="#8C6B2C"
                  strokeWidth="1.3"
                />
                <text x="562" y="20" textAnchor="middle" fontFamily="monospace" fontSize="8" fill="#8C6B2C" fontWeight="700">
                  MAST CONTINUES TO 64&apos;6&quot; AIR DRAFT (SEE 1:1 SAIL PLAN →)
                </text>

                {/* Boom (E = 18'8" -> 270px from x=558 aft to x=288) + Navy Stack-Pack Cover */}
                <path
                  d="M 556,166 L 290,168 L 290,178 L 556,177 Z"
                  fill="#09384E"
                  stroke="#062535"
                  strokeWidth="1"
                />
                {/* Rigid Boom Vang */}
                <line x1="557" y1="186" x2="486" y2="177" stroke="#53717F" strokeWidth="2.2" />
              </g>

              {/* ============================================================
                  DECK SUPERSTRUCTURE, DODGER, BIMINI & STERN DAVITS
                  ============================================================ */}
              <g>
                {/* Custom Stainless Stern Dinghy Davits & 800W Solar Arch */}
                <path
                  d="M 122,213 L 116,134 L 78,138 L 78,162 M 120,162 L 78,162"
                  fill="none"
                  stroke="#53717F"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* 800W Solar Panel Array atop Stern Arch */}
                <path d="M 74,132 L 138,130 L 138,136 L 74,138 Z" fill="#1B576E" stroke="#09384E" strokeWidth="1" />
                {/* West Marine RIB Tender Silhouette Suspended on Davits */}
                <path
                  d="M 68,168 C 68,158 104,158 110,168 C 110,178 68,178 68,168 Z"
                  fill="#FAFBF4"
                  stroke="#53717F"
                  strokeWidth="1.2"
                />
                <line x1="72" y1="168" x2="106" y2="168" stroke="#53717F" strokeWidth="1.4" />

                {/* Dark Navy Bimini Top Over Cockpit & Helms */}
                <path
                  d="M 142,144 L 274,142 L 278,152 L 140,152 Z"
                  fill="#09384E"
                  stroke="#062535"
                  strokeWidth="1"
                />
                <line x1="154" y1="152" x2="146" y2="212" stroke="#53717F" strokeWidth="1.4" />
                <line x1="258" y1="152" x2="262" y2="212" stroke="#53717F" strokeWidth="1.4" />

                {/* Dark Navy Offshore Spray Dodger over Companionway */}
                <path
                  d="M 306,154 L 352,154 L 378,184 L 306,188 Z"
                  fill="#09384E"
                  stroke="#062535"
                  strokeWidth="1"
                />
                {/* Clear Eisenglass Dodger Window */}
                <path d="M 328,160 L 350,160 L 368,181 L 328,181 Z" fill="#CBE3E6" opacity="0.72" />

                {/* Twin Steering Wheel Profile + Binnacle */}
                <circle cx="192" cy="196" r="15" fill="none" stroke="#09384E" strokeWidth="2.2" />
                <line x1="192" y1="181" x2="192" y2="211" stroke="#09384E" strokeWidth="1" />
                <line x1="177" y1="196" x2="207" y2="196" stroke="#09384E" strokeWidth="1" />
                <rect x="200" y="190" width="7" height="23" rx="2" fill="#FAFBF4" stroke="#09384E" strokeWidth="1.1" />

                {/* Sleek Low-Profile Philippe Briand White Coachroof */}
                <path
                  d="M 296,214 L 336,184 C 420,177 565,176 665,184 L 722,202 L 296,214 Z"
                  fill="#FAFBF4"
                  stroke="#09384E"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                {/* Iconic Jeanneau Sun Odyssey Teardrop Coachroof Windows */}
                <path
                  d="M 412,193 C 455,187 520,186 558,189 L 555,198 L 410,200 Z"
                  fill="#09384E"
                  opacity="0.82"
                />
                <path
                  d="M 578,189 C 618,189 658,192 690,200 L 578,198 Z"
                  fill="#09384E"
                  opacity="0.82"
                />

                {/* Stainless Bow Pulpit, Stanchions & Double Lifelines */}
                <path
                  d="M 118,212 L 118,190 M 118,190 L 826,174 L 836,198"
                  fill="none"
                  stroke="#53717F"
                  strokeWidth="1"
                />
                <line x1="118" y1="200" x2="828" y2="186" stroke="#53717F" strokeWidth="0.8" />
                {[220, 320, 420, 520, 620, 720, 800].map((sx) => (
                  <line
                    key={sx}
                    x1={sx}
                    y1={212 - (sx > 600 ? (sx - 600) * 0.05 : 0)}
                    x2={sx}
                    y2={190 - (sx > 600 ? (sx - 600) * 0.06 : 0)}
                    stroke="#53717F"
                    strokeWidth="1.1"
                  />
                ))}

                {/* Stainless Bow Stemhead Roller & Rocna 33 Anchor */}
                <path d="M 824,196 L 848,194 L 847,202 L 824,204 Z" fill="#DDE6E8" stroke="#09384E" strokeWidth="1.2" />
                <path d="M 844,200 L 853,207 L 840,209 Z" fill="#53717F" stroke="#09384E" strokeWidth="0.9" />
              </g>

              {/* ============================================================
                  UNDERWATER APPENDAGES: DEEP FIN BULB KEEL, PROP & SPADE RUDDER
                  ============================================================ */}
              <g>
                {/* Cast-Iron Deep Fin Keel with Weighted Torpedo Bulb (Draft 7'1" = 103px below DWL) */}
                <path
                  d="M 564,292 L 522,368 L 538,370 C 546,372 546,379 536,381 L 456,381 C 448,380 448,372 456,370 L 464,368 L 470,292 Z"
                  fill="#135443"
                  stroke="#09384E"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Subtle bulb highlight line */}
                <line x1="460" y1="375" x2="534" y2="375" stroke="#FAFBF4" strokeWidth="0.9" opacity="0.35" />

                {/* Yanmar 75HP Shaft, P-Strut & 3-Blade Flexofold Propeller */}
                <line x1="390" y1="292" x2="342" y2="320" stroke="#53717F" strokeWidth="2.8" />
                <line x1="358" y1="292" x2="352" y2="314" stroke="#09384E" strokeWidth="2.2" />
                <ellipse cx="338" cy="322" rx="6" ry="3.5" fill="#C39F58" stroke="#09384E" strokeWidth="1" transform="rotate(-28 338 322)" />

                {/* Deep Balanced Spade Rudder */}
                <path
                  d="M 270,285 L 260,362 C 254,366 238,366 232,360 L 228,283 Z"
                  fill="#135443"
                  stroke="#09384E"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </g>

              {/* ============================================================
                  HULL BODY: NAVY TOPSIDES + GOLD COVE + WHITE BOOT + TEAL BOTTOM
                  ============================================================ */}
              <g>
                {/* Underbody Antifouling Canoe Body (Below DWL) */}
                <path
                  d="M 200,276 C 310,296 630,298 812,276 Z"
                  fill="url(#underbodyTeal)"
                  stroke="#09384E"
                  strokeWidth="1.2"
                />

                {/* Deep Flag Navy Topsides (Exact S/V Sur La Mer Silhouette) */}
                <path
                  d="M 118,212
                     C 260,217 480,218 650,210
                     C 735,206 792,202 830,198
                     L 812,276
                     L 200,276
                     C 172,271 146,258 130,248
                     L 118,212 Z"
                  fill="url(#navyTopsides)"
                  stroke="#062535"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />

                {/* Gold Cove Stripe & Classic Jeanneau Bow Arrow Accent (From sur-la-mer-slip.jpg!) */}
                <path
                  d="M 122,223 C 265,228 480,229 650,221 C 722,218 760,216 785,214"
                  fill="none"
                  stroke="#C39F58"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Signature Jeanneau forward gold flourish */}
                <path
                  d="M 792,214 L 821,210 L 814,217 Z"
                  fill="#C39F58"
                />

                {/* Double White Boot Stripe Above Waterline */}
                <line x1="194" y1="270" x2="813" y2="270" stroke="#FAFBF4" strokeWidth="2.2" />
                <line x1="198" y1="274" x2="812" y2="274" stroke="#FAFBF4" strokeWidth="1" opacity="0.85" />

                {/* Hull Portlights (Forward Owner's Suite & Main Saloon) */}
                <rect x="698" y="232" width="22" height="7" rx="3.5" fill="#E3F0F0" stroke="#C39F58" strokeWidth="0.9" />
                <rect x="572" y="236" width="26" height="8" rx="4" fill="#E3F0F0" stroke="#C39F58" strokeWidth="0.9" />
                <rect x="466" y="238" width="24" height="8" rx="4" fill="#E3F0F0" stroke="#C39F58" strokeWidth="0.9" />

                {/* Sugar-Scoop Reverse Transom Step Detail */}
                <path d="M 130,248 L 146,246 L 140,234 L 124,234" fill="none" stroke="#E6DAC0" strokeWidth="1.5" />
              </g>

              {/* ============================================================
                  FRAMED 1:1 TRUE-SCALE SAIL PLAN INSET CARTOUCHE (Upper Right)
                  ============================================================ */}
              <g transform="translate(866, 16)">
                <rect
                  x="0"
                  y="0"
                  width="124"
                  height="232"
                  rx="8"
                  fill="#FAFBF4"
                  fillOpacity="0.95"
                  stroke="#C39F58"
                  strokeWidth="1.2"
                />
                <text
                  x="62"
                  y="16"
                  textAnchor="middle"
                  fontFamily="monospace"
                  fontSize="8"
                  fontWeight="700"
                  fill="#8C6B2C"
                  letterSpacing="0.8"
                >
                  1:1 SAIL PLAN
                </text>
                {/* True 1:1 Scale Miniature Sailboat (2.2 px/ft: LOA=106px, Mast=142px) */}
                <g transform="translate(9, 16)">
                  {/* Waterline */}
                  <line x1="0" y1="158" x2="106" y2="158" stroke="#1B576E" strokeWidth="0.8" strokeDasharray="3 2" />
                  {/* Mainsail (P=52.2'=117px, E=18.7'=42px) */}
                  <path d="M 63,16 L 63,135 L 21,135 Q 46,74 63,16 Z" fill="#E3F0F0" stroke="#09384E" strokeWidth="1" />
                  {/* 130% Genoa (I=55.8'=125px, J=18.6'=42px) */}
                  <path d="M 65,10 L 103,142 L 65,138 Z" fill="#FAFBF4" stroke="#1B576E" strokeWidth="1" />
                  {/* Mast & Boom */}
                  <line x1="64" y1="8" x2="64" y2="145" stroke="#09384E" strokeWidth="1.8" />
                  <line x1="20" y1="136" x2="64" y2="136" stroke="#09384E" strokeWidth="1.5" />
                  {/* Hull + Fin Keel + Rudder */}
                  <path d="M 4,146 L 105,144 L 100,158 L 14,158 Z" fill="#09384E" />
                  <path d="M 64,158 L 58,174 L 47,174 L 49,158 Z" fill="#1B7A5E" />
                  <path d="M 22,158 L 20,171 L 15,171 L 15,158 Z" fill="#1B7A5E" />
                </g>
                {/* Exact Rig Dimensions */}
                <g fontFamily="monospace" fontSize="7.4" fill="#2D4E5E" textAnchor="middle">
                  <text x="62" y="204" fontWeight="700" fill="#09384E">
                    I 55.8&apos; · J 18.6&apos;
                  </text>
                  <text x="62" y="215">
                    P 52.2&apos; · E 18.7&apos;
                  </text>
                  <text x="62" y="226" fill="#1B7A5E" fontWeight="700">
                    1,205 FT² (112 M²)
                  </text>
                </g>
              </g>

              {/* ============================================================
                  NAVAL DIMENSION CALLOUTS (LWL, DRAFT, KEEL & RUDDER)
                  ============================================================ */}
              <g fontFamily="monospace" fontSize="8.5" fontWeight="700">
                {/* LWL Dimension Bar Below Keel */}
                <line x1="200" y1="402" x2="812" y2="402" stroke="#09384E" strokeWidth="1" />
                <line x1="200" y1="280" x2="200" y2="407" stroke="#09384E" strokeWidth="0.7" strokeDasharray="3 3" opacity="0.5" />
                <line x1="812" y1="280" x2="812" y2="407" stroke="#09384E" strokeWidth="0.7" strokeDasharray="3 3" opacity="0.5" />
                <rect x="404" y="392" width="204" height="18" rx="9" fill="#FAFBF4" stroke="#CBE3E6" strokeWidth="1" />
                <text x="506" y="404" textAnchor="middle" fill="#09384E">
                  LWL 42&apos; 3&quot; (12.88 M) · 86% WATERLINE
                </text>

                {/* Vertical Draft Callout */}
                <line x1="598" y1="276" x2="598" y2="381" stroke="#8C6B2C" strokeWidth="1.2" />
                <line x1="592" y1="276" x2="604" y2="276" stroke="#8C6B2C" strokeWidth="1.2" />
                <line x1="544" y1="381" x2="604" y2="381" stroke="#8C6B2C" strokeWidth="1.2" strokeDasharray="3 2" />
                <text x="612" y="324" fill="#8C6B2C">
                  DRAFT 7&apos; 1&quot; (2.15 M)
                </text>
                <text x="612" y="336" fill="#2D4E5E" fontWeight="600" fontSize="7.8">
                  Cast-Iron Deep Fin Bulb Keel
                </text>
                <text x="612" y="347" fill="#53717F" fontWeight="500" fontSize="7.5">
                  Ballast 8,267 lbs (30% Disp.)
                </text>

                {/* Rudder & Folding Prop Labels */}
                <line x1="246" y1="364" x2="246" y2="380" stroke="#1B576E" strokeWidth="0.9" />
                <text x="246" y="389" textAnchor="middle" fill="#1B576E" fontSize="7.8">
                  SPADE RUDDER
                </text>

                <line x1="338" y1="328" x2="338" y2="350" stroke="#1B576E" strokeWidth="0.9" />
                <text x="338" y="359" textAnchor="middle" fill="#1B576E" fontSize="7.5">
                  FLEXOFOLD 3-BLADE
                </text>
              </g>
            </svg>
          )}
        </div>
      </div>

      {/* Compartment Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-5 pt-5 border-t border-[#D4D7C5]">
        {filteredCompartments.map((comp) => {
          const active = selectedCompartment?.id === comp.id;
          return (
            <button
              key={comp.id}
              type="button"
              onClick={() => {
                setSelectedCompartment(comp);
                if (activeView !== 'cutaway') setActiveView('cutaway');
              }}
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
              <h3 className="font-serif text-2xl font-semibold tracking-tight text-[#09384E]">
                {selectedCompartment.name}
              </h3>
              <p className="text-[#2D4E5E] text-sm mt-1">{selectedCompartment.description}</p>
            </div>

            <button
              type="button"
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
