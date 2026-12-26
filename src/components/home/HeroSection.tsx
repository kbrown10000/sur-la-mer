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
  ArrowUpRight,
} from 'lucide-react';
import ChartSelect from '@/components/shared/ChartSelect';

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
  { portIndex: 11, title: 'Amalfi Coast', sub: 'ITALY', accent: '#EDF1ED' },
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
      aria-pressed={active}
      className={`group relative flex h-[64px] w-[64px] xl:h-[72px] xl:w-[72px] shrink-0 snap-center flex-col items-center justify-center rounded-full border-2 text-center transition-[transform,border-color,background-color] hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5CC8F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09384E] ${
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
        className="font-display text-[11px] xl:text-[13px] leading-tight tracking-[0.05em] px-1.5"
        style={{ color: active ? '#E56540' : accent }}
      >
        {title}
      </span>
      <span className="mt-0.5 font-mono text-[7.5px] xl:text-[8px] uppercase tracking-[0.12em] text-[#A5CED4]">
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
        className="pointer-events-none absolute -bottom-12 -left-12 h-[260px] w-[260px] text-[#09384E]/[0.06]"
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

      {/* Main Split Viewport: Left Calm Editorial + Right Monumental 3D Globe */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12 items-center gap-5 lg:gap-4 px-4 sm:px-6 lg:px-8 pt-4 pb-3 lg:py-2.5">
        {/* LEFT COLUMN: Human Hook + Focused Milestone Selector Card */}
        <div className="relative z-10 lg:col-span-5 space-y-3.5 lg:py-2">
          <div className="space-y-2">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              OCT 2027 &ndash; AUG 2028 &bull; 12 MILESTONES &bull; 110 ANCHORAGES
            </p>
            <h1 className="font-serif font-bold text-[32px] sm:text-[42px] xl:text-[48px] leading-[1.02] tracking-[-0.01em] text-[#09384E]">
              MOVE THE BLUE DOT
              <br />
              9,350 NM TO ITALY
            </h1>
            <p className="text-[14px] sm:text-[15px] leading-relaxed text-[#2D4E5E] max-w-[44ch]">
              Jeff Burton &amp; Kevin Brown are trading a stationary Google Maps dot pinned to home for 10 months across two oceans aboard <em>S/V Sur La Mer</em>. Sail a watch or fly in for harbor weeks.
            </p>
          </div>

          {/* Focused Milestone Selector Card */}
          <div className="max-w-[400px] rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5 sm:p-4 shadow-[0_14px_34px_rgba(9,56,78,0.1)] space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7D8] pb-2">
              <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[#53717F]">
                Active Milestone
              </span>
              <span className="font-mono text-[11px] font-bold text-[#8C6B2C] tabular-nums">
                {String(activePortIndex + 1).padStart(2, '0')} / 12 &bull; {activeLeg.monthLabel}
              </span>
            </div>

            {/* Live Tabular Coordinates Readout */}
            <div className="font-display text-[26px] sm:text-[32px] leading-none tracking-[0.04em] text-[#09384E] tabular-nums">
              {coords.latStr}
              <span className="mx-1.5 sm:mx-2 text-[#B08B4B]">&middot;</span>
              {coords.lonStr}
            </div>

            {/* Milestone Stepper + Dropdown */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectPort(Math.max(0, activePortIndex - 1))}
                disabled={activePortIndex === 0}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E8EBD8] disabled:opacity-40 transition-colors"
                aria-label="Previous milestone"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <ChartSelect
                aria-label="Select voyage milestone"
                value={activePortIndex}
                onChange={(e) => onSelectPort(Number(e.target.value))}
                selectSize="sm"
                wrapperClassName="flex-1 min-w-0"
                className="h-10 rounded-lg"
              >
                {PASSAGE_LEGS.map((leg, idx) => (
                  <option key={leg.id} value={idx}>
                    {String(idx + 1).padStart(2, '0')}. {leg.short} ({leg.monthLabel})
                  </option>
                ))}
              </ChartSelect>

              <button
                type="button"
                onClick={() => onSelectPort(Math.min(PASSAGE_LEGS.length - 1, activePortIndex + 1))}
                disabled={activePortIndex === PASSAGE_LEGS.length - 1}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E8EBD8] disabled:opacity-40 transition-colors"
                aria-label="Next milestone"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Concise Harbor Highlight + Dossier Link */}
            <div className="flex items-center justify-between gap-2 text-xs text-[#2D4E5E]">
              <span className="font-medium line-clamp-2 leading-snug">
                {topEvent ? `${topEvent.name} (${topEvent.dateRange})` : activeLeg.tagline}
              </span>
              <Link
                href={`/ports/${activeSlug}`}
                className="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-[#1B576E] hover:text-[#D84F29] shrink-0"
              >
                <span>Dossier</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Clean Dual Actions: Primary Coral Join + Secondary Sail Playback */}
            <div className="flex flex-col sm:flex-row gap-2 pt-0.5">
              <Link
                href={`/join?port=${activeSlug}`}
                className="flex flex-1 min-h-[44px] items-center justify-center rounded-full bg-[#D84F29] px-5 py-2.5 text-sm font-bold tracking-tight text-[#FAFBF4] shadow-sm transition-[background-color,transform] hover:bg-[#BD3F1D] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 whitespace-nowrap text-center"
              >
                Reserve Your Spot
              </Link>
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#09384E] bg-[#09384E] px-4 py-2.5 text-xs font-bold text-[#FAFBF4] hover:bg-[#0E465F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 shrink-0 whitespace-nowrap"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5 shrink-0" /> : <Play className="h-3.5 w-3.5 shrink-0" />}
                <span>{isPlaying ? 'Pause' : 'Sail Route'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT 7 COLUMNS: Monumental Interactive 3D Globe with On-Canvas Layer HUD */}
        <div className="relative lg:col-span-7">
          <OceanMapCanvas
            progress={progress}
            isPlaying={isPlaying}
            speedMultiplier={speedMultiplier}
            showWind={showWind}
            showCurrents={showCurrents}
            showStorms={showStorms}
            activePortIndex={activePortIndex}
            onSelectPort={onSelectPort}
            mapMode={mapMode}
            onMapModeChange={onMapModeChange}
            onCycleSpeed={onCycleSpeed}
            onToggleWind={onToggleWind}
            onToggleCurrents={onToggleCurrents}
            onToggleStorms={onToggleStorms}
            onInspectCove={handleInspectCove}
            flyToCoveNonce={flyToCoveNonce}
            customFocusTarget={customFocusTarget}
          />
        </div>
      </div>

      {/* BOTTOM DEEP PELAGIC-NAVY TELEMETRY & CLICKABLE HARBOR POSTMARK STAMPS BAR */}
      <div className="relative z-20 border-t-2 border-[#B08B4B] bg-[#09384E] text-[#FAFBF4]">
        <div className="mx-auto flex max-w-7xl flex-col lg:flex-row items-center justify-between gap-2.5 px-4 sm:px-6 lg:px-8 py-2">
          {/* Condensed Tabular Telemetry Readout */}
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-3.5 gap-y-1 font-display text-[20px] sm:text-[26px] tracking-[0.06em] tabular-nums">
            <span>
              {activeLeg.windDir} {activeLeg.windMin}&ndash;{activeLeg.windMax} KTS
            </span>
            <span className="text-[#C39F58]">&bull;</span>
            <span>{activeLeg.boatSpeed.toFixed(1)} KT AVG</span>
            <span className="text-[#C39F58]">&bull;</span>
            <span className="text-[#E5CC8F]">{activeLeg.hurricaneRisk}% HURRICANE RISK</span>
          </div>

          {/* Clickable Engraved Harbor Postmark Stamps */}
          <div className="flex max-w-full items-center gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory py-0.5 px-1">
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
