'use client';

import { useState } from 'react';
import Link from 'next/link';
import OceanMapCanvas from './OceanMapCanvas';
import type { GlobeCustomFocusTarget } from './SatelliteGlobeMap';
import { PASSAGE_LEGS, CANONICAL_SLUGS_MAP } from './passage-data';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Wind,
  Waves,
  ShieldAlert,
  ArrowUpRight,
  Crosshair,
} from 'lucide-react';

interface HeroSectionProps {
  progress: number;
  isPlaying: boolean;
  speedMultiplier: number;
  showWind: boolean;
  showCurrents: boolean;
  showStorms: boolean;
  activePortIndex: number;
  mapMode: 'globe' | 'flat';
  onMapModeChange: (mode: 'globe' | 'flat') => void;
  onSelectPort: (idx: number) => void;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onToggleWind: () => void;
  onToggleCurrents: () => void;
  onToggleStorms: () => void;
  customFocusTarget?: GlobeCustomFocusTarget | null;
}

const FEATURED_STAMPS = [
  { portIndex: 1, title: 'Cabo San Lucas', sub: 'BAJA SUR', accent: '#EDF1ED' },
  { portIndex: 4, title: 'San Blas Islands', sub: 'GUNA YALA', accent: '#EDF1ED' },
  { portIndex: 8, title: 'Horta Azores', sub: 'ATLANTIC', accent: '#EDF1ED' },
  { portIndex: 11, title: 'Amalfi Coast', sub: 'ITALY', accent: '#E56540' },
];

function formatCoord(lat: number, lon: number) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  const absLat = Math.abs(lat);
  const absLon = Math.abs(lon);
  const latDeg = Math.floor(absLat);
  const latMin = Math.round((absLat - latDeg) * 60);
  const lonDeg = Math.floor(absLon);
  const lonMin = Math.round((absLon - lonDeg) * 60);
  return {
    latStr: `${latDeg}°${String(latMin).padStart(2, '0')}'${latDir}`,
    lonStr: `${lonDeg}°${String(lonMin).padStart(2, '0')}'${lonDir}`,
  };
}

function HarborPostmarkStamp({
  title,
  sub,
  accent,
  active,
  onClick,
}: {
  title: string;
  sub: string;
  accent: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex h-[78px] w-[78px] sm:h-[86px] sm:w-[86px] shrink-0 flex-col items-center justify-center rounded-full border-2 text-center transition-all hover:scale-105 ${
        active
          ? 'border-[#E56540] bg-[#062535] shadow-lg ring-2 ring-[#E56540]/40'
          : 'border-[#A5CED4]/75 bg-[#09384E]/80 hover:border-[#C39F58]'
      }`}
      title={`Fly globe to ${title}`}
    >
      <span
        className="pointer-events-none absolute inset-1.5 rounded-full border border-dashed"
        style={{ borderColor: active ? '#E56540' : 'rgba(203, 227, 230, 0.5)' }}
      />
      <span
        className="font-display text-[13px] sm:text-[14px] leading-tight tracking-[0.06em] px-2"
        style={{ color: active ? '#E56540' : accent }}
      >
        {title}
      </span>
      <span className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-[#A5CED4]">
        {sub}
      </span>
    </button>
  );
}

export default function HeroSection({
  progress,
  isPlaying,
  speedMultiplier,
  showWind,
  showCurrents,
  showStorms,
  activePortIndex,
  mapMode,
  onMapModeChange,
  onSelectPort,
  onTogglePlay,
  onCycleSpeed,
  onToggleWind,
  onToggleCurrents,
  onToggleStorms,
  customFocusTarget = null,
}: HeroSectionProps) {
  const [flyToCoveNonce, setFlyToCoveNonce] = useState(0);
  const activeLeg = PASSAGE_LEGS[activePortIndex] || PASSAGE_LEGS[0];
  const activeSlug = CANONICAL_SLUGS_MAP[activePortIndex] || 'santa-barbara';
  const canonicalPort = CANONICAL_PORTS[activePortIndex] || CANONICAL_PORTS[0];
  const coords = formatCoord(activeLeg.lat, activeLeg.lon);
  const topEvent = canonicalPort.seasonalEvents[0];

  const handleInspectCove = () => {
    if (mapMode !== 'globe') {
      onMapModeChange('globe');
    }
    setFlyToCoveNonce((n) => n + 1);
  };

  return (
    <section className="relative overflow-hidden chart-grid-bg border-b border-[#09384E]">
      {/* Subtle Etched Compass Rose Watermark in Bottom-Left Sailcloth Margin */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 260"
        className="pointer-events-none absolute -bottom-12 -left-12 h-[260px] w-[260px] text-[#09384E]/[0.07]"
        fill="none"
      >
        <circle cx="130" cy="130" r="118" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="130" cy="130" r="96" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx="130" cy="130" r="64" stroke="currentColor" strokeWidth="0.8" />
        <line x1="130" y1="6" x2="130" y2="254" stroke="currentColor" strokeWidth="1" />
        <line x1="6" y1="130" x2="254" y2="130" stroke="currentColor" strokeWidth="1" />
        <line x1="42" y1="42" x2="218" y2="218" stroke="currentColor" strokeWidth="0.8" />
        <line x1="218" y1="42" x2="42" y2="218" stroke="currentColor" strokeWidth="0.8" />
      </svg>

      {/* Main Split Viewport: Left Sailcloth Chartroom + Right Monumental 3D Globe */}
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-12 items-center gap-4 lg:gap-0 px-4 sm:px-6 lg:pl-10 lg:pr-0 pt-6 pb-4 lg:py-0">
        {/* LEFT MARGIN: Headline + Metadata + Interactive Milestone Coordinate Selector Card */}
        <div className="relative z-10 lg:col-span-5 space-y-5 lg:py-8">
          <div className="space-y-2">
            <h1 className="font-display text-[56px] sm:text-[72px] xl:text-[84px] leading-[0.94] tracking-[0.02em] text-[#09384E]">
              MOVE THE BLUE DOT &mdash;
              <br />
              9,350 NM TO ITALY
            </h1>
            <p className="text-[15px] sm:text-[17px] font-medium text-[#1B4254] tracking-tight">
              Oct 2027 &ndash; Aug 2028 &bull; Jeanneau Sun Odyssey 49 &bull; 12 Major Milestones
            </p>
            <p className="text-[13px] sm:text-[14px] leading-relaxed text-[#2D4E5E] max-w-[46ch]">
              Jeff Burton &amp; Kevin Brown chose to trade a stationary Google Maps dot stuck at home coding with agents for 9,350 miles across Planet Earth.
            </p>
          </div>

          {/* Interactive Milestone Port-Selector Card (Comp Anchor) */}
          <div className="max-w-[390px] rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 shadow-[0_14px_34px_rgba(9,56,78,0.12)] space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7D8] pb-2.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#2D4E5E]">
                Interactive Milestone Selector
              </span>
              <span className="font-mono text-[11px] font-bold text-[#B08B4B] tabular-nums">
                {String(activePortIndex + 1).padStart(2, '0')} / 12
              </span>
            </div>

            {/* Live Tabular Coordinates Readout */}
            <div className="flex items-baseline justify-between gap-3">
              <div className="font-display text-[36px] sm:text-[42px] leading-none tracking-[0.04em] text-[#09384E] tabular-nums">
                {coords.latStr}
                <span className="mx-2 text-[#B08B4B]">&middot;</span>
                {coords.lonStr}
              </div>
            </div>

            {/* Milestone Stepper + Dropdown */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectPort(Math.max(0, activePortIndex - 1))}
                disabled={activePortIndex === 0}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E8EBD8] disabled:opacity-40 transition-colors"
                aria-label="Previous milestone"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <select
                aria-label="Select voyage milestone"
                value={activePortIndex}
                onChange={(e) => onSelectPort(Number(e.target.value))}
                className="h-9 flex-1 min-w-0 rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] px-2.5 text-xs font-semibold text-[#09384E] focus:border-[#09384E] focus:outline-none"
              >
                {PASSAGE_LEGS.map((leg, idx) => (
                  <option key={leg.id} value={idx}>
                    {String(idx + 1).padStart(2, '0')}. {leg.short} ({leg.monthLabel})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onSelectPort(Math.min(PASSAGE_LEGS.length - 1, activePortIndex + 1))}
                disabled={activePortIndex === PASSAGE_LEGS.length - 1}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E8EBD8] disabled:opacity-40 transition-colors"
                aria-label="Next milestone"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Live Event & Harbor Highlight for Selected Milestone */}
            <div className="flex items-center justify-between gap-2 text-xs text-[#2D4E5E]">
              <span className="truncate font-medium">
                {topEvent ? `${topEvent.name} (${topEvent.dateRange})` : activeLeg.tagline}
              </span>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleInspectCove}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#8C6B2C] hover:text-[#D84F29] transition-colors"
                  title={`Fly 3D satellite camera straight into ${activeLeg.short}`}
                >
                  <Crosshair className="h-3 w-3" />
                  <span>3D Cove</span>
                </button>
                <Link
                  href={`/ports/${activeSlug}`}
                  className="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-[#1B576E] hover:text-[#D84F29]"
                >
                  <span>Dossier</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Signal-Buoy Coral Primary CTA */}
            <Link
              href={`/join?port=${activeSlug}`}
              className="flex w-full items-center justify-center rounded-lg bg-[#D84F29] px-5 py-3 text-[15px] font-bold tracking-tight text-[#FAFBF4] shadow-sm transition-all hover:bg-[#BD3F1D] active:scale-[0.99]"
            >
              Reserve Your Spot
            </Link>
          </div>

          {/* Compact Map Playback & Layer Toggles */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#09384E] bg-[#09384E] px-3.5 py-1.5 text-xs font-bold text-[#FAFBF4] hover:bg-[#0E465F] transition-colors"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause Voyage' : 'Sail the Route'}</span>
            </button>
            <button
              type="button"
              onClick={onCycleSpeed}
              className="rounded-full border border-[#C8CBB8] bg-[#FAFBF4] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#09384E] hover:bg-[#E8EBD8] transition-colors tabular-nums"
              title="Playback speed"
            >
              {speedMultiplier}&times;
            </button>
            <button
              type="button"
              onClick={onToggleWind}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                showWind
                  ? 'border-[#1B576E] bg-[#1B576E] text-[#FAFBF4]'
                  : 'border-[#C8CBB8] bg-[#FAFBF4] text-[#53717F]'
              }`}
            >
              <Wind className="h-3 w-3" />
              <span>Wind</span>
            </button>
            <button
              type="button"
              onClick={onToggleCurrents}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                showCurrents
                  ? 'border-[#1B576E] bg-[#1B576E] text-[#FAFBF4]'
                  : 'border-[#C8CBB8] bg-[#FAFBF4] text-[#53717F]'
              }`}
            >
              <Waves className="h-3 w-3" />
              <span>Currents</span>
            </button>
            <button
              type="button"
              onClick={onToggleStorms}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                showStorms
                  ? 'border-[#D84F29] bg-[#D84F29] text-[#FAFBF4]'
                  : 'border-[#C8CBB8] bg-[#FAFBF4] text-[#53717F]'
              }`}
            >
              <ShieldAlert className="h-3 w-3" />
              <span>Storms</span>
            </button>
          </div>
        </div>

        {/* RIGHT TWO-THIRDS: Monumental Interactive 3D Globe / Flat Bathymetric Chart */}
        <div className="relative lg:col-span-7">
          <OceanMapCanvas
            progress={progress}
            isPlaying={isPlaying}
            showWind={showWind}
            showCurrents={showCurrents}
            showStorms={showStorms}
            activePortIndex={activePortIndex}
            onSelectPort={onSelectPort}
            mapMode={mapMode}
            onMapModeChange={onMapModeChange}
            flyToCoveNonce={flyToCoveNonce}
            customFocusTarget={customFocusTarget}
          />
        </div>
      </div>

      {/* BOTTOM DEEP PELAGIC-NAVY TELEMETRY & CLICKABLE HARBOR POSTMARK STAMPS BAR */}
      <div className="relative z-20 border-t-2 border-[#B08B4B] bg-[#09384E] text-[#FAFBF4]">
        <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 py-3.5">
          {/* Condensed Tabular Telemetry Readout */}
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1 font-display text-[26px] sm:text-[32px] tracking-[0.06em] tabular-nums">
            <span>
              {activeLeg.windDir} {activeLeg.windMin}&ndash;{activeLeg.windMax} KTS
            </span>
            <span className="text-[#C39F58]">&bull;</span>
            <span>{activeLeg.boatSpeed.toFixed(1)} KT AVG</span>
            <span className="text-[#C39F58]">&bull;</span>
            <span className="text-[#7BE4C4]">{activeLeg.hurricaneRisk}% HURRICANE RISK</span>
          </div>

          {/* Clickable Engraved Harbor Postmark Stamps */}
          <div className="flex items-center gap-3 sm:gap-4 overflow-x-auto no-scrollbar py-1">
            {FEATURED_STAMPS.map((stamp) => (
              <HarborPostmarkStamp
                key={stamp.title}
                title={stamp.title}
                sub={stamp.sub}
                accent={stamp.accent}
                active={activePortIndex === stamp.portIndex}
                onClick={() => onSelectPort(stamp.portIndex)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
