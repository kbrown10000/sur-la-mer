'use client';

import React, { useState } from 'react';
import { Radio, Flag, Sun, Moon } from 'lucide-react';

function GinPennantMastSVG({ hoisted }: { hoisted: boolean }) {
  return (
    <svg
      viewBox="0 0 280 220"
      className="w-full h-auto max-w-[280px] mx-auto select-none"
      role="img"
      aria-label={
        hoisted
          ? 'Starboard spreader with Gin Pennant cocktail burgee hoisted high'
          : 'Starboard spreader with Gin Pennant lowered for quiet watch'
      }
    >
      {/* Sunlit / twilight horizon wash */}
      <defs>
        <linearGradient id="sundownerSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={hoisted ? '#09384E' : '#1B576E'} />
          <stop offset="68%" stopColor={hoisted ? '#1B576E' : '#367684'} />
          <stop offset="100%" stopColor={hoisted ? '#C39F58' : '#7CA6B0'} />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="280" height="220" rx="14" fill="url(#sundownerSky)" />

      {/* Low sunset disc & horizon line */}
      <circle
        cx="216"
        cy={hoisted ? 156 : 112}
        r={hoisted ? 24 : 18}
        fill={hoisted ? '#E8B866' : '#FAFBF4'}
        opacity={hoisted ? 0.92 : 0.72}
        className="transition-all duration-500"
      />
      <rect x="0" y="168" width="280" height="52" fill="#062535" opacity="0.88" />
      <line x1="0" y1="168" x2="280" y2="168" stroke="#C39F58" strokeWidth="1.2" opacity="0.65" />

      {/* Subtle sunlit water shimmer */}
      {hoisted && (
        <g stroke="#E8B866" strokeWidth="1.5" strokeLinecap="round" opacity="0.55">
          <line x1="196" y1="176" x2="236" y2="176" />
          <line x1="202" y1="184" x2="230" y2="184" />
          <line x1="208" y1="192" x2="224" y2="192" />
        </g>
      )}

      {/* Mast & Starboard Spreader */}
      <rect x="78" y="18" width="7" height="170" rx="2" fill="#FAFBF4" />
      {/* Port spreader (short) */}
      <line x1="78" y1="68" x2="40" y2="63" stroke="#FAFBF4" strokeWidth="3.5" strokeLinecap="round" />
      {/* Starboard spreader (prominent) */}
      <line x1="85" y1="68" x2="156" y2="63" stroke="#FAFBF4" strokeWidth="4" strokeLinecap="round" />
      {/* Shroud wire */}
      <line x1="85" y1="22" x2="156" y2="63" stroke="#CBE3E6" strokeWidth="1.2" opacity="0.7" />
      <line x1="156" y1="63" x2="144" y2="168" stroke="#CBE3E6" strokeWidth="1.2" opacity="0.7" />

      {/* Flag Halyard running from starboard spreader */}
      <line
        x1="138"
        y1="64"
        x2="138"
        y2="168"
        stroke="#C39F58"
        strokeWidth="1.3"
        strokeDasharray="3 3"
      />

      {/* Gin Pennant Burgee — animates smoothly up or down the halyard */}
      <g
        transform={hoisted ? 'translate(138, 69)' : 'translate(138, 128)'}
        className="transition-transform duration-500"
      >
        {/* Triangular pennant in Pelagic Navy with Brass border */}
        <polygon
          points="0,0 74,17 0,34"
          fill={hoisted ? '#062535' : '#2D4E5E'}
          stroke="#C39F58"
          strokeWidth="1.8"
          opacity={hoisted ? 1 : 0.65}
        />
        {/* Crisp Cocktail Glass Emblem inside pennant */}
        <g transform="translate(12, 7)" stroke="#FAFBF4" strokeWidth="1.6" fill="none">
          <polygon points="0,2 16,2 8,11" fill={hoisted ? '#C39F58' : '#8FB3BF'} stroke="#FAFBF4" strokeWidth="1.3" />
          <line x1="8" y1="11" x2="8" y2="19" />
          <line x1="4" y1="19" x2="12" y2="19" />
          {/* Olive / lime garnish */}
          <circle cx="11" cy="4.5" r="2" fill="#1B7A5E" stroke="none" />
        </g>
      </g>

      {/* Deck & hull silhouette */}
      <path d="M 38 168 L 166 168 L 154 188 L 52 188 Z" fill="#09384E" stroke="#C39F58" strokeWidth="1.2" />
      <line x1="48" y1="175" x2="158" y2="175" stroke="#C39F58" strokeWidth="1.3" />

      {/* Crisp caption label inside frame */}
      <text
        x="16"
        y="207"
        fill="#CBE3E6"
        fontSize="9.5"
        fontFamily="monospace"
        letterSpacing="1.4"
      >
        {hoisted ? 'STBD SPREADER · GIN PENNANT HOISTED' : 'STBD SPREADER · PENNANT LOWERED'}
      </text>
    </svg>
  );
}

export default function GinPennantSignal() {
  const [hoisted, setHoisted] = useState(true);

  return (
    <div className="rounded-2xl border border-[#1B576E] bg-[#09384E] p-6 sm:p-7 text-[#EDF1ED] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1B576E] pb-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#C39F58]">
            THE UNWRITTEN SIGNAL
          </p>
          <h2 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#FAFBF4] mt-0.5">
            HOIST THE GIN PENNANT
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setHoisted((prev) => !prev)}
          aria-pressed={hoisted}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-colors border ${
            hoisted
              ? 'bg-[#C39F58] text-[#062535] border-[#C39F58] hover:bg-[#D4B26E]'
              : 'bg-[#062535] text-[#FAFBF4] border-[#367684] hover:border-[#C39F58]'
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          <span>{hoisted ? 'Lower Pennant' : 'Hoist Pennant'}</span>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-5">
          <GinPennantMastSVG hoisted={hoisted} />
        </div>

        <div className="md:col-span-7 space-y-4">
          <div className="rounded-xl border border-[#1B576E] bg-[#062535] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#C39F58]">
                {hoisted ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{hoisted ? 'STATUS: COCKPIT OPEN · 17:30' : 'STATUS: QUIET WATCH / CHORES'}</span>
              </span>
              <span className="tabular-nums text-[#8FB3BF]">VHF CH 68</span>
            </div>

            <p className="text-sm text-[#EDF1ED] leading-relaxed">
              {hoisted
                ? 'Borrowed from Royal Navy officers who flew a green-and-white burgee to invite neighboring ships aboard, a cocktail pennant on the starboard spreader means chores are done and dinghies are welcome.'
                : 'When the pennant is down, the crew is catching up on sleep, running boat maintenance, or prepping for an early weather window. Cruisers always respect a quiet cockpit.'}
            </p>
          </div>

          <div className="rounded-xl border border-[#1B576E] bg-[#0B435D]/70 p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#7BE4C4]">
              <Radio className="h-3.5 w-3.5" />
              <span>SAMPLE MORNING VHF NET BROADCAST</span>
            </div>
            <p className="font-mono text-xs text-[#FAFBF4] leading-relaxed">
              {hoisted
                ? '“Good morning anchorage—this is S/V Sur La Mer. Gin pennant goes up at 17:30 local. Dinghy over slow, bring your own cup and favorite pour, plus a nibble to pass. Zero-proof spritzes chilling too. Over!”'
                : '“Good morning anchorage—S/V Sur La Mer checking in from the north cove. Tackling watermaker filters today, so pennant stays down tonight—see everyone on the beach tomorrow at sunset. Out.”'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
