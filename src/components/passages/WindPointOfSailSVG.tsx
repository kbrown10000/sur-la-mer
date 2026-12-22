'use client';

import React from 'react';
import { EvaluatedPassageConditions } from '@/types/passages';
import { Compass, Navigation, Wind } from 'lucide-react';

interface WindPointOfSailSVGProps {
  courseHeadingDeg: number;
  courseLabel: string;
  conditions: EvaluatedPassageConditions;
  fromName: string;
  toName: string;
}

/**
 * Interactive Hydrographic Wind-Rose & Point-of-Sail Visualizer.
 * Rotates S/V Sur La Mer onto the passage rhumb-line heading, draws true wind
 * streamlines from the selected month's prevailing direction, trims the SVG sails
 * dynamically to match the computed TWA and tack, and displays heel + polar speed.
 */
export default function WindPointOfSailSVG({
  courseHeadingDeg,
  courseLabel,
  conditions,
  fromName,
  toName,
}: WindPointOfSailSVGProps) {
  const cx = 180;
  const cy = 180;
  const outerR = 148;
  const innerR = 112;

  // Convert nautical bearing (0 = North/Up, 90 = East/Right) to SVG radian angle
  const degToSvgPos = (deg: number, radius: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  // Compute boom & headsail trim angles in boat-local frame (bow = UP = 0°, stern = DOWN = 180°).
  // Port is -X (left), Starboard is +X (right).
  // Note: SVG rotate(+deg) is clockwise, which swings a downward (0, +L) boom toward PORT (-X).
  // Therefore swinging a sail out to leeward (+X on Port tack, -X on Starboard tack) uses rotate(-leewardSign * angle).
  const { twa, tack } = conditions;
  const isStarboardTack = tack === 'Starboard' || tack === 'Dead Downwind';
  // Wind from starboard -> sails fill to port (-1); wind from port -> sails fill to starboard (+1)
  const leewardSign = isStarboardTack ? -1 : 1;
  const boomOutDeg = Math.min(78, Math.max(10, (twa - 32) * 0.52));
  const jibOutDeg = Math.min(62, Math.max(14, boomOutDeg * 0.82));
  const isWingOnWing = twa >= 158;
  const isSpinnaker = twa >= 112 && twa < 158 && conditions.avgWindKts <= 20;
  const windBadgePos = degToSvgPos(conditions.windDirDeg, outerR - 16);

  // Build SVG arc showing True Wind Angle between bow heading and wind-from direction
  const buildTwaArcPath = () => {
    const arcR = 72;
    const startDeg = courseHeadingDeg;
    // Signed shortest delta from course to windFromDeg
    let delta = ((conditions.windDirDeg - courseHeadingDeg + 540) % 360) - 180;
    if (delta === -180) delta = 180;
    const endDeg = startDeg + delta;

    const p1 = degToSvgPos(startDeg, arcR);
    const p2 = degToSvgPos(endDeg, arcR);
    const sweepFlag = delta >= 0 ? 1 : 0;
    const largeArc = Math.abs(delta) > 180 ? 1 : 0;

    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${arcR} ${arcR} 0 ${largeArc} ${sweepFlag} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  };

  // Parallel wind streamlines coming FROM windDirDeg toward the opposite compass side
  const windStreamOffsets = [-76, -38, 0, 38, 76];

  const posColor =
    twa < 38
      ? '#D84F29'
      : twa <= 60
      ? '#09384E'
      : twa <= 115
      ? '#1B7A5E'
      : twa <= 155
      ? '#8C6B2C'
      : '#1B576E';

  return (
    <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 flex flex-col justify-between shadow-sm">
      {/* Header Telemetry Bar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7D8]">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-[#8C6B2C] shrink-0" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] truncate">
            Live Wind Rose &amp; Sail Trim
          </span>
        </div>
        <span className="font-mono text-xs font-bold text-[#1B576E] tabular-nums shrink-0">
          COG {courseLabel}
        </span>
      </div>

      {/* Main Hydrographic Compass & Yacht SVG */}
      <div className="relative my-3 flex items-center justify-center">
        <svg
          viewBox="0 0 360 360"
          className="w-full max-w-[330px] h-auto select-none overflow-visible"
          role="img"
          aria-label={`Wind rose showing ${conditions.windDirLabel} wind at ${conditions.avgWindKts} knots on a ${conditions.pointOfSail} from ${fromName} to ${toName}`}
        >
          <defs>
            <marker
              id="windArrowHead"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#1B576E" />
            </marker>
            <marker
              id="courseArrowHead"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#D84F29" />
            </marker>
          </defs>

          {/* Seafoam Bathymetric Compass Basin */}
          <circle
            cx={cx}
            cy={cy}
            r={outerR}
            fill="#E3F0F0"
            stroke="#B08B4B"
            strokeWidth="1.6"
          />
          <circle
            cx={cx}
            cy={cy}
            r={innerR}
            fill="#FAFBF4"
            fillOpacity="0.6"
            stroke="#CBE3E6"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle
            cx={cx}
            cy={cy}
            r={72}
            fill="none"
            stroke="#D4D7C5"
            strokeWidth="0.9"
          />

          {/* 36 Compass Degree Ticks */}
          {Array.from({ length: 36 }).map((_, i) => {
            const deg = i * 10;
            const isMajor = deg % 90 === 0;
            const isMid = deg % 30 === 0;
            const pOuter = degToSvgPos(deg, outerR);
            const pInner = degToSvgPos(
              deg,
              isMajor ? outerR - 12 : isMid ? outerR - 8 : outerR - 4.5
            );
            return (
              <line
                key={deg}
                x1={pOuter.x}
                y1={pOuter.y}
                x2={pInner.x}
                y2={pInner.y}
                stroke={isMajor ? '#09384E' : '#8C6B2C'}
                strokeWidth={isMajor ? 1.8 : 0.9}
                opacity={isMajor ? 0.9 : 0.65}
              />
            );
          })}

          {/* Cardinal Labels */}
          {[
            { label: 'N', deg: 0 },
            { label: 'E', deg: 90 },
            { label: 'S', deg: 180 },
            { label: 'W', deg: 270 },
          ].map((c) => {
            const pos = degToSvgPos(c.deg, outerR + 14);
            return (
              <text
                key={c.label}
                x={pos.x}
                y={pos.y + 4}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fontFamily="monospace"
                fill={c.label === 'N' ? '#D84F29' : '#09384E'}
              >
                {c.label}
              </text>
            );
          })}

          {/* Seasonal True Wind Streamlines (blowing FROM windDirDeg across the chart) */}
          <g
            transform={`rotate(${conditions.windDirDeg} ${cx} ${cy})`}
            opacity="0.72"
          >
            {windStreamOffsets.map((offsetX, idx) => (
              <line
                key={offsetX}
                x1={cx + offsetX}
                y1={cy - 126 + Math.abs(offsetX) * 0.25}
                x2={cx + offsetX}
                y2={cy + 116 - Math.abs(offsetX) * 0.25}
                stroke="#1B576E"
                strokeWidth={idx === 2 ? 2.2 : 1.25}
                strokeDasharray={idx === 2 ? 'none' : '5 5'}
                markerEnd="url(#windArrowHead)"
              />
            ))}
          </g>

          {/* Upright Wind Source Pill Badge positioned on windward compass rim */}
          <g transform={`translate(${windBadgePos.x.toFixed(1)}, ${windBadgePos.y.toFixed(1)})`}>
            <rect
              x="-38"
              y="-11"
              width="76"
              height="22"
              rx="11"
              fill="#09384E"
              stroke="#C39F58"
              strokeWidth="1.2"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="monospace"
              fill="#FAFBF4"
            >
              {conditions.windDirLabel} {conditions.avgWindKts}k
            </text>
          </g>

          {/* True Wind Angle Arc */}
          <path
            d={buildTwaArcPath()}
            fill="none"
            stroke="#B08B4B"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.9"
          />

          {/* Course Heading Rhumb-Line Vector */}
          <g transform={`rotate(${courseHeadingDeg} ${cx} ${cy})`}>
            <line
              x1={cx}
              y1={cy + 48}
              x2={cx}
              y2={cy - 122}
              stroke="#D84F29"
              strokeWidth="2"
              strokeDasharray="4 3"
              markerEnd="url(#courseArrowHead)"
            />

            {/* S/V Sur La Mer Hull Silhouette (Jeanneau Sun Odyssey 49) */}
            <g transform={`translate(${cx}, ${cy})`}>
              {/* Subtle water wake */}
              <path
                d="M -10 38 Q -16 58 -22 72 M 10 38 Q 16 58 22 72"
                fill="none"
                stroke="#367684"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.55"
              />

              {/* Deep Pelagic Navy Hull */}
              <path
                d="M 0 -46 C 14 -28 18 -2 15 36 L 11 42 L -11 42 L -15 36 C -18 -2 -14 -28 0 -46 Z"
                fill="#09384E"
                stroke="#C39F58"
                strokeWidth="1.8"
              />
              {/* Teak Deck & Coachroof */}
              <path
                d="M 0 -36 C 9 -22 11 -2 9 28 L -9 28 C -11 -2 -9 -22 0 -36 Z"
                fill="#FAFBF4"
                fillOpacity="0.9"
              />
              {/* Cockpit Well */}
              <rect
                x="-6.5"
                y="14"
                width="13"
                height="20"
                rx="3"
                fill="#E3F0F0"
                stroke="#1B576E"
                strokeWidth="0.9"
              />

              {/* Mainsail (swings to leeward: rotate(-leewardSign * boomOutDeg)) */}
              <g transform={`translate(0, -10) rotate(${-leewardSign * boomOutDeg})`}>
                {/* Filled cambered mainsail canvas */}
                <path
                  d={`M 0 0 Q ${leewardSign * 12} 18 0 42 Z`}
                  fill="rgba(250, 251, 244, 0.9)"
                  stroke="#D84F29"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {/* Aluminum Boom */}
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="42"
                  stroke="#09384E"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>

              {/* Headsail / Spinnaker / Poled-Out Wing-on-Wing Genoa */}
              {isWingOnWing ? (
                /* Poled-out Genoa on windward side (opposite the mainsail) */
                <g transform={`translate(0, -42) rotate(${leewardSign * 66})`}>
                  <path
                    d={`M 0 0 Q ${-leewardSign * 13} 16 0 36 Z`}
                    fill="rgba(27, 122, 94, 0.24)"
                    stroke="#1B7A5E"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {/* Whisker pole */}
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="34"
                    stroke="#8C6B2C"
                    strokeWidth="1.4"
                    strokeDasharray="2 2"
                  />
                </g>
              ) : isSpinnaker ? (
                /* Ballooning Asymmetrical Cruising Spinnaker billowing to leeward */
                <path
                  d={`M 0 -46 Q ${leewardSign * 36} -28 ${leewardSign * 22} 6 Q ${leewardSign * 14} -16 0 -46 Z`}
                  fill="rgba(27, 122, 94, 0.28)"
                  stroke="#1B7A5E"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : (
                /* Working 130% Genoa trimmed cleanly to leeward */
                <g transform={`translate(0, -42) rotate(${-leewardSign * jibOutDeg})`}>
                  <path
                    d={`M 0 0 Q ${leewardSign * 10} 16 0 35 Z`}
                    fill="rgba(250, 251, 244, 0.85)"
                    stroke="#1B576E"
                    strokeWidth="2.6"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Mast Dot */}
              <circle
                cx="0"
                cy="-10"
                r="3.2"
                fill="#C39F58"
                stroke="#09384E"
                strokeWidth="1.2"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Live Readout Strip */}
      <div className="space-y-2.5 pt-3 border-t border-[#E5E7D8]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: posColor }}
            />
            <span className="font-display text-2xl tracking-[0.04em] text-[#09384E] leading-none">
              {conditions.pointOfSail.toUpperCase()}
            </span>
          </div>
          <span className="font-mono text-xs font-bold text-[#8C6B2C] tabular-nums">
            TWA {conditions.twa}&deg; &middot; {conditions.tack}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-[#E3F0F0]/80 border border-[#CBE3E6] px-2 py-2">
            <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F]">
              J49 Polar
            </div>
            <div className="font-mono text-sm font-bold text-[#09384E] tabular-nums">
              {conditions.polarSpeedKts.toFixed(1)} kts
            </div>
          </div>
          <div className="rounded-lg bg-[#E3F0F0]/80 border border-[#CBE3E6] px-2 py-2">
            <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F]">
              Avg Heel
            </div>
            <div className="font-mono text-sm font-bold text-[#09384E] tabular-nums">
              {conditions.heelAngleDeg.toFixed(0)}&deg;
            </div>
          </div>
          <div className="rounded-lg bg-[#E3F0F0]/80 border border-[#CBE3E6] px-2 py-2">
            <div className="font-mono text-[9px] uppercase tracking-wider text-[#53717F]">
              24h Run
            </div>
            <div className="font-mono text-sm font-bold text-[#1B7A5E] tabular-nums">
              {conditions.dailyRunNM} NM
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-[#F2F4E7] border border-[#D4D7C5] px-3 py-2 flex items-start gap-2 text-xs text-[#2D4E5E]">
          <Wind className="w-3.5 h-3.5 text-[#1B576E] shrink-0 mt-0.5" />
          <span>
            <strong className="text-[#09384E]">Recommended Canvas:</strong>{' '}
            {conditions.sailPlan}
          </span>
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono text-[#53717F]">
          <span className="inline-flex items-center gap-1">
            <Navigation className="w-3 h-3 text-[#D84F29]" />
            <span>Red dashed: Course</span>
          </span>
          <span>Teal arrows: True Wind</span>
        </div>
      </div>
    </div>
  );
}
