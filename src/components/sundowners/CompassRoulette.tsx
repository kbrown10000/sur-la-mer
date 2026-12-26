'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  Compass,
  Play,
  RotateCw,
  Wine,
} from 'lucide-react';
import { CANONICAL_PORTS } from '@/data/ports';
import { spinCompassPort, type CompassSpinResult } from '@/lib/cockpit-arcade';
import { dispatchCockpitCompanionEvent } from '@/components/shared/CockpitCompanionDock';

export default function CompassRoulette() {
  const [result, setResult] = useState<CompassSpinResult>(() =>
    spinCompassPort(undefined, 0.52)
  );
  const [wheelRotation, setWheelRotation] = useState(180);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinCount, setSpinCount] = useState(0);

  function handleSpin() {
    if (isSpinning) return;
    const next = spinCompassPort(result.portSlug);
    setIsSpinning(true);
    setSpinCount((c) => c + 1);
    // Spin at least 2 full rotations clockwise and land cleanly on the chosen milestone bearing.
    setWheelRotation((prev) => {
      const baseFullTurns = Math.floor(prev / 360) * 360 + 720;
      return baseFullTurns + next.bearingDegrees;
    });

    window.setTimeout(() => {
      setResult(next);
      setIsSpinning(false);
    }, 650);
  }

  return (
    <div id="compass-roulette" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      {/* Left 5 Cols: Animated Brushed-Brass Compass Rose */}
      <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-[#1B576E] bg-[#09384E] p-6 sm:p-8 text-[#FAFBF4] space-y-5">
        <div className="text-center space-y-1">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#C39F58]">
            12-MILESTONE MYSTERY ROULETTE
          </p>
          <p className="text-xs text-[#CBE3E6]">
            Can&apos;t pick a harbor to fly into? Let the brass compass decide.
          </p>
        </div>

        <div className="relative flex items-center justify-center">
          {/* Fixed top Signal-Buoy Coral lubber pointer */}
          <div
            aria-hidden="true"
            className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 h-0 w-0 border-x-[9px] border-x-transparent border-t-[16px] border-t-[#D84F29]"
          />

          <svg
            viewBox="0 0 260 260"
            className="h-56 w-56 sm:h-64 sm:w-64"
            role="img"
            aria-label={`Brass compass rose pointing toward ${result.portName}`}
          >
            {/* Outer Brass Bezel */}
            <circle cx="130" cy="130" r="122" fill="#05202E" stroke="#C39F58" strokeWidth="3" />
            <circle
              cx="130"
              cy="130"
              r="112"
              fill="none"
              stroke="#1B576E"
              strokeWidth="1.2"
              strokeDasharray="3 4"
            />

            {/* 12 Port Markers around the static dial */}
            {CANONICAL_PORTS.map((port, idx) => {
              const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
              const cx = 130 + Math.cos(angleRad) * 98;
              const cy = 130 + Math.sin(angleRad) * 98;
              const active = idx === result.portIndex && !isSpinning;
              return (
                <g key={port.slug}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={active ? 6.5 : 4}
                    fill={active ? '#D84F29' : '#C39F58'}
                    opacity={active ? 1 : 0.72}
                  />
                </g>
              );
            })}

            {/* Rotating Brass Needle Assembly */}
            <g
              style={{
                transform: `rotate(${wheelRotation}deg)`,
                transformOrigin: '130px 130px',
                transformBox: 'view-box',
              }}
              className="motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out"
            >
              {/* Cardinal compass rays */}
              <polygon points="130,34 141,130 130,145 119,130" fill="#D84F29" />
              <polygon points="130,226 141,130 130,115 119,130" fill="#FAFBF4" opacity="0.88" />
              <polygon points="220,130 130,140 116,130 130,120" fill="#C39F58" opacity="0.85" />
              <polygon points="40,130 130,140 144,130 130,120" fill="#C39F58" opacity="0.5" />
              <circle cx="130" cy="130" r="13" fill="#09384E" stroke="#C39F58" strokeWidth="3" />
              <circle cx="130" cy="130" r="4.5" fill="#FAFBF4" />
            </g>
          </svg>
        </div>

        <button
          type="button"
          onClick={handleSpin}
          disabled={isSpinning}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white shadow-sm transition-colors hover:bg-[#BD3F1D] disabled:opacity-60"
        >
          <RotateCw
            className={`h-4 w-4 ${isSpinning ? 'motion-safe:animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isSpinning ? 'Plotting Bearing…' : 'Spin the Brass Compass'}</span>
        </button>

        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A5CED4] tabular-nums">
          BEARING {String(result.bearingDegrees).padStart(3, '0')}&deg; &bull; SPINS: {spinCount}
        </p>
      </div>

      {/* Right 7 Cols: Winning Milestone Dossier Card */}
      <div
        className="lg:col-span-7 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 sm:p-7 text-[#09384E] space-y-5"
        aria-live="polite"
      >
        <div className="space-y-1.5 border-b border-[#D4D7C5] pb-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            YOUR COMPASS DESTINATION &bull; {result.region.toUpperCase()}
          </p>
          <h3 className="font-display text-4xl sm:text-5xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
            {result.portName}
          </h3>
          <p className="font-mono text-xs tabular-nums text-[#53717F]">{result.coordsFormatted}</p>
        </div>

        <p className="text-base text-[#2D4E5E] leading-relaxed">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
            COACH SALTY&apos;S PITCH:{' '}
          </span>
          {result.coachPitch}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              17:30 SUNDOWNER POUR
            </p>
            <p className="text-sm font-bold text-[#09384E] flex items-center gap-1.5">
              <Wine className="h-4 w-4 shrink-0 text-[#1B576E]" aria-hidden="true" />
              <span>{result.signatureDrink}</span>
            </p>
            <p className="text-xs text-[#53717F]">Zero-proof: {result.zeroProofAlt}</p>
          </div>

          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              MATCHED BUFFETT TRACK
            </p>
            <p className="text-sm font-bold text-[#09384E]">{result.buffettTrackTitle}</p>
            <p className="text-xs text-[#53717F]">Galley bite: {result.galleyNibble}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() =>
              dispatchCockpitCompanionEvent({
                tab: 'radio',
                trackId: result.buffettTrackId,
                autoPlay: true,
              })
            }
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D]"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Play {result.buffettTrackTitle}</span>
          </button>

          <Link
            href={`/ports/${result.portSlug}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors hover:bg-[#E3F0F0]"
          >
            <Compass className="h-4 w-4 text-[#1B576E]" aria-hidden="true" />
            <span>Port Dossier</span>
          </Link>

          <Link
            href={`/join?port=${result.portSlug}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#09384E] bg-[#09384E] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors hover:bg-[#1B576E]"
          >
            <Anchor className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
            <span>Claim This Berth</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
