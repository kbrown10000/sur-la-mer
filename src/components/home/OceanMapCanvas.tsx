'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Check,
  Globe,
  Map as MapIcon,
  Wind,
  Waves,
  ShieldAlert,
  Crosshair,
  Compass,
  Mountain,
  SlidersHorizontal,
  Radio,
  Satellite,
} from 'lucide-react';
import FlatChartCanvas from './FlatChartCanvas';
import type { GlobeCustomFocusTarget } from './SatelliteGlobeMap';
import { PASSAGE_LEGS } from './passage-data';
import { hasWebGL2Support } from '@/lib/maplibre-style';
import type { LiveTrackerSnapshot } from '@/types/tracker';

const SatelliteGlobeMap = dynamic(() => import('./SatelliteGlobeMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex items-center gap-2.5 rounded-full border border-[#B08B4B]/60 bg-[#09384E]/90 px-4 py-2 font-mono text-xs text-[#FAFBF4] shadow-lg">
        <Globe className="h-4 w-4 animate-spin text-[#C39F58]" />
        <span>Initializing 3D Satellite Globe&hellip;</span>
      </div>
    </div>
  ),
});

export interface OceanMapCanvasProps {
  progress: number;
  isPlaying: boolean;
  speedMultiplier?: number;
  showWind: boolean;
  showCurrents: boolean;
  showStorms: boolean;
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
  mapMode?: 'globe' | 'flat';
  onMapModeChange?: (mode: 'globe' | 'flat') => void;
  onCycleSpeed?: () => void;
  onToggleWind?: () => void;
  onToggleCurrents?: () => void;
  onToggleStorms?: () => void;
  onInspectCove?: () => void;
  compactHeight?: boolean;
  flyToCoveNonce?: number;
  customFocusTarget?: GlobeCustomFocusTarget | null;
}

export default function OceanMapCanvas({
  progress,
  isPlaying,
  speedMultiplier,
  showWind,
  showCurrents,
  showStorms,
  activePortIndex,
  onSelectPort,
  mapMode: controlledMapMode,
  onMapModeChange,
  onCycleSpeed,
  onToggleWind,
  onToggleCurrents,
  onToggleStorms,
  onInspectCove,
  compactHeight = false,
  flyToCoveNonce = 0,
  customFocusTarget = null,
}: OceanMapCanvasProps) {
  const [internalMode, setInternalMode] = useState<'globe' | 'flat'>('globe');
  const [webglReady, setWebglReady] = useState<boolean | null>(null);
  const [layersOpen, setLayersOpen] = useState<boolean>(false);
  const [isHarborView, setIsHarborView] = useState<boolean>(false);
  const [terrainEnabled, setTerrainEnabled] = useState<boolean>(true);
  const [orbitResetNonce, setOrbitResetNonce] = useState<number>(0);
  const [trackerViewMode, setTrackerViewMode] = useState<'simulated' | 'live'>(
    'simulated'
  );
  const [trackerSnapshot, setTrackerSnapshot] =
    useState<LiveTrackerSnapshot | null>(null);

  const mapMode = controlledMapMode ?? internalMode;
  const activeLeg = PASSAGE_LEGS[activePortIndex] || PASSAGE_LEGS[0];

  useEffect(() => {
    setWebglReady(hasWebGL2Support());
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadTracker = async () => {
      try {
        const res = await fetch('/api/tracker/live', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as LiveTrackerSnapshot;
        if (!cancelled && data.success) {
          setTrackerSnapshot(data);
        }
      } catch {
        // Keep simulated default gracefully
      }
    };
    void loadTracker();
    const onUpdated = () => {
      void loadTracker();
    };
    window.addEventListener('slm:tracker-updated', onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener('slm:tracker-updated', onUpdated);
    };
  }, []);

  const setMapMode = (mode: 'globe' | 'flat') => {
    setInternalMode(mode);
    onMapModeChange?.(mode);
    if (mode === 'flat') {
      setIsHarborView(false);
    }
  };

  const handleWebGLError = useCallback(() => {
    setWebglReady(false);
  }, []);

  const handleHarborViewChange = useCallback((inHarbor: boolean) => {
    setIsHarborView(inHarbor);
  }, []);

  const handleBackToOrbit = () => {
    setOrbitResetNonce((n) => n + 1);
  };

  const renderSatelliteGlobe = mapMode === 'globe' && webglReady !== false;
  const hasLayerControls = Boolean(
    onToggleWind || onToggleCurrents || onToggleStorms || onCycleSpeed
  );

  return (
    <div className="flex w-full flex-col gap-2.5 select-none">
      {/* Unobstructed Interactive Globe / Flat Chart Stage */}
      <div
        className={`relative w-full overflow-hidden ${
          compactHeight
            ? 'h-[320px] sm:h-[400px]'
            : 'h-[320px] sm:h-[400px] lg:h-[clamp(380px,calc(100dvh-235px),510px)]'
        } ${mapMode === 'flat' ? 'rounded-2xl border border-[#B08B4B] shadow-lg' : ''}`}
      >
        {/* Subtle Atmospheric Radial Wash Behind 3D Globe */}
        <div
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(14,70,95,0.45) 0%, rgba(9,56,78,0.1) 60%, transparent 75%)',
          }}
          aria-hidden="true"
        />

        {renderSatelliteGlobe ? (
          <SatelliteGlobeMap
            progress={progress}
            isPlaying={isPlaying}
            showWind={showWind}
            showCurrents={showCurrents}
            showStorms={showStorms}
            activePortIndex={activePortIndex}
            onSelectPort={onSelectPort}
            flyToCoveNonce={flyToCoveNonce}
            orbitResetNonce={orbitResetNonce}
            terrainEnabled={terrainEnabled}
            onHarborViewChange={handleHarborViewChange}
            customFocusTarget={customFocusTarget}
            onWebGLError={handleWebGLError}
            liveTrackerMode={trackerViewMode === 'live'}
            liveTrackerSnapshot={trackerSnapshot}
          />
        ) : (
          <FlatChartCanvas
            mode={mapMode === 'globe' ? 'globe-fallback' : 'flat'}
            progress={progress}
            showWind={showWind}
            showCurrents={showCurrents}
            showStorms={showStorms}
            activePortIndex={activePortIndex}
            onSelectPort={onSelectPort}
            liveTrackerMode={trackerViewMode === 'live'}
            liveTrackerSnapshot={trackerSnapshot}
          />
        )}

        {/* Signature Matte Brushed-Brass 3D GLOBE / FLAT CHART Switcher */}
        <div
          className="absolute top-3 right-3 sm:top-4 sm:right-5 z-20 inline-flex items-center rounded-full border border-[#C39F58]/80 bg-[#FAFBF4]/95 p-1 shadow-md backdrop-blur-sm"
          role="group"
          aria-label="Map projection mode"
        >
          <button
            type="button"
            onClick={() => setMapMode('globe')}
            aria-pressed={mapMode === 'globe'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 font-display text-[13px] sm:text-[15px] tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
              mapMode === 'globe'
                ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                : 'text-[#09384E]/80 hover:text-[#09384E]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>3D GLOBE</span>
          </button>
          <button
            type="button"
            onClick={() => setMapMode('flat')}
            aria-pressed={mapMode === 'flat'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 font-display text-[13px] sm:text-[15px] tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
              mapMode === 'flat'
                ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                : 'text-[#09384E]/80 hover:text-[#09384E]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>FLAT CHART</span>
          </button>
        </div>
      </div>

      {/* Single Unified Chartroom Control Dock — In Normal Flow Below Canvas (Zero Overlap at Any Width) */}
      {(hasLayerControls || onInspectCove || renderSatelliteGlobe) && (
        <div
          data-testid="map-unified-dock"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1B576E]/35 bg-[#09384E]/95 px-2.5 py-2 shadow-sm"
        >
          {/* Left Group: Weather Layers & Playback Speed */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {hasLayerControls && (
              <button
                type="button"
                onClick={() => setLayersOpen((prev) => !prev)}
                aria-expanded={layersOpen}
                className="sm:hidden inline-flex items-center gap-1.5 rounded-full border border-[#C39F58]/70 bg-[#062535] px-3 py-1.5 font-mono text-[11px] font-bold text-[#FAFBF4]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#C39F58]" />
                <span>{layersOpen ? 'Hide Layers' : 'Layers'}</span>
              </button>
            )}

            <div
              className={`${
                layersOpen ? 'flex' : 'hidden sm:flex'
              } flex-wrap items-center gap-1.5`}
            >
              {onToggleWind && (
                <button
                  type="button"
                  onClick={onToggleWind}
                  aria-pressed={showWind}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    showWind
                      ? 'border-[#E5CC8F] bg-[#C39F58] text-[#09384E] font-bold shadow-sm'
                      : 'border-[#367684]/70 bg-[#05202E]/75 text-[#CBE3E6] font-semibold hover:border-[#C39F58] hover:text-[#FAFBF4]'
                  }`}
                >
                  {showWind && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  <Wind className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Wind</span>
                </button>
              )}

              {onToggleCurrents && (
                <button
                  type="button"
                  onClick={onToggleCurrents}
                  aria-pressed={showCurrents}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    showCurrents
                      ? 'border-[#E5CC8F] bg-[#C39F58] text-[#09384E] font-bold shadow-sm'
                      : 'border-[#367684]/70 bg-[#05202E]/75 text-[#CBE3E6] font-semibold hover:border-[#C39F58] hover:text-[#FAFBF4]'
                  }`}
                >
                  {showCurrents && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  <Waves className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Currents</span>
                </button>
              )}

              {onToggleStorms && (
                <button
                  type="button"
                  onClick={onToggleStorms}
                  aria-pressed={showStorms}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                    showStorms
                      ? 'border-[#E5CC8F] bg-[#C39F58] text-[#09384E] font-bold shadow-sm'
                      : 'border-[#367684]/70 bg-[#05202E]/75 text-[#CBE3E6] font-semibold hover:border-[#C39F58] hover:text-[#FAFBF4]'
                  }`}
                >
                  {showStorms && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Storms</span>
                </button>
              )}

              {onCycleSpeed && typeof speedMultiplier === 'number' && (
                <button
                  type="button"
                  onClick={onCycleSpeed}
                  className="rounded-full border border-[#C39F58]/55 bg-[#062535]/85 px-2.5 py-1 font-mono text-[11px] font-bold text-[#C39F58] hover:bg-[#0E465F] transition-colors tabular-nums"
                  title="Playback speed"
                >
                  {speedMultiplier}&times;
                </button>
              )}
            </div>

            {/* Simulated Route | Live Tracker Mode Switcher (Reef Emerald / Pelagic + Brass — zero coral) */}
            <div
              role="group"
              aria-label="Track display mode"
              className="inline-flex items-center rounded-full border border-[#367684]/80 bg-[#05202E]/90 p-0.5"
            >
              <button
                type="button"
                aria-pressed={trackerViewMode === 'simulated'}
                onClick={() => setTrackerViewMode('simulated')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                  trackerViewMode === 'simulated'
                    ? 'bg-[#1B576E] text-[#FAFBF4] font-bold shadow-sm'
                    : 'text-[#CBE3E6] font-semibold hover:text-[#FAFBF4]'
                }`}
              >
                <Radio className="h-3 w-3 text-[#C39F58] shrink-0" aria-hidden="true" />
                <span>Simulated Route</span>
              </button>
              <button
                type="button"
                aria-pressed={trackerViewMode === 'live'}
                onClick={() => setTrackerViewMode('live')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] ${
                  trackerViewMode === 'live'
                    ? 'bg-[#1B7A5E] text-[#FAFBF4] font-bold shadow-sm'
                    : 'text-[#CBE3E6] font-semibold hover:text-[#FAFBF4]'
                }`}
              >
                <Satellite className="h-3 w-3 text-[#C39F58] shrink-0" aria-hidden="true" />
                <span>Live Tracker</span>
              </button>
            </div>
          </div>

          {/* Right Group: Single Unified Space-to-Harbor Dive / Orbit + 3D Terrain */}
          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            {renderSatelliteGlobe ? (
              <>
                {!isHarborView ? (
                  <button
                    type="button"
                    onClick={onInspectCove}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E5CC8F]/80 bg-[#062535] px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#FAFBF4] hover:border-[#C39F58] hover:bg-[#1B576E] transition-colors whitespace-nowrap"
                    title={`Fly from space directly into ${activeLeg.short}`}
                  >
                    <Crosshair className="h-3.5 w-3.5 text-[#C39F58] shrink-0" />
                    <span>Dive Into {activeLeg.short}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBackToOrbit}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E5CC8F] bg-[#062535] px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#E5CC8F] hover:bg-[#1B576E] transition-colors whitespace-nowrap"
                    title="Return to full 3D orbital Earth view"
                  >
                    <Compass className="h-3.5 w-3.5 text-[#C39F58] shrink-0" />
                    <span>Back to Orbit</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTerrainEnabled((v) => !v)}
                  className={`hidden md:inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors whitespace-nowrap ${
                    terrainEnabled
                      ? 'border-[#E5CC8F] bg-[#C39F58] text-[#09384E] font-bold shadow-sm'
                      : 'border-[#367684]/70 bg-[#05202E]/75 text-[#CBE3E6] font-semibold hover:border-[#C39F58] hover:text-[#FAFBF4]'
                  }`}
                  title="Toggle 3D coastal mountain & cliff terrain when zoomed into harbors"
                  aria-pressed={terrainEnabled}
                >
                  {terrainEnabled && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  <Mountain className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>3D Terrain</span>
                </button>
              </>
            ) : (
              onInspectCove && (
                <button
                  type="button"
                  onClick={onInspectCove}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5CC8F]/80 bg-[#062535] px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#FAFBF4] hover:border-[#C39F58] hover:bg-[#1B576E] transition-colors whitespace-nowrap"
                  title="Switch to 3D globe and zoom into active harbor"
                >
                  <Crosshair className="h-3.5 w-3.5 text-[#C39F58] shrink-0" />
                  <span>3D Cove</span>
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Compact Live Tracker Telemetry Strip when Live Tracker mode is toggled ON */}
      {trackerViewMode === 'live' && (
        <div
          data-testid="home-live-tracker-strip"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1B7A5E]/60 bg-[#05202E] px-3.5 py-2 font-mono text-[11px] text-[#FAFBF4] tabular-nums"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#C39F58]/60 bg-[#1B7A5E]/30 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#E5CC8F]">
              <Satellite className="h-2.5 w-2.5" aria-hidden="true" />
              <span>{trackerSnapshot?.freshnessLabel ?? 'PRE-DEPARTURE'}</span>
            </span>
            <span className="font-semibold text-[#FAFBF4] truncate">
              {trackerSnapshot?.locationLabel ?? 'Santa Barbara Harbor • Marina 1'}
            </span>
            <span className="text-[#C39F58]">
              {trackerSnapshot?.formattedCoords ?? '34°24.4′N, 119°41.3′W'}
            </span>
            {trackerSnapshot?.latestPosition?.sogKts !== null &&
              trackerSnapshot?.latestPosition?.sogKts !== undefined && (
                <span className="text-[#CBE3E6]">
                  &bull; {trackerSnapshot.latestPosition.sogKts.toFixed(1)} kts
                </span>
              )}
            {trackerSnapshot?.projection && (
              <span className="text-[#CBE3E6]">
                &bull; XTE {trackerSnapshot.projection.xteNM.toFixed(1)} NM
              </span>
            )}
          </div>
          <Link
            href="/logbook"
            className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#E5CC8F] hover:text-[#FAFBF4] underline underline-offset-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] rounded"
          >
            Ship&apos;s Log &rarr;
          </Link>
        </div>
      )}
    </div>
  );
}
