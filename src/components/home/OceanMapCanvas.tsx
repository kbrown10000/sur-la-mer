'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Globe,
  Map as MapIcon,
  Wind,
  Waves,
  ShieldAlert,
  Crosshair,
  SlidersHorizontal,
} from 'lucide-react';
import FlatChartCanvas from './FlatChartCanvas';
import type { GlobeCustomFocusTarget } from './SatelliteGlobeMap';
import { hasWebGL2Support } from '@/lib/maplibre-style';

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
  const mapMode = controlledMapMode ?? internalMode;

  useEffect(() => {
    setWebglReady(hasWebGL2Support());
  }, []);

  const setMapMode = (mode: 'globe' | 'flat') => {
    setInternalMode(mode);
    onMapModeChange?.(mode);
  };

  const handleWebGLError = useCallback(() => {
    setWebglReady(false);
  }, []);

  const renderSatelliteGlobe = mapMode === 'globe' && webglReady !== false;
  const hasOverlayControls = Boolean(
    onToggleWind || onToggleCurrents || onToggleStorms || onCycleSpeed || onInspectCove
  );

  return (
    <div
      className={`relative w-full select-none overflow-hidden ${
        compactHeight
          ? 'h-[340px] sm:h-[440px]'
          : 'h-[350px] sm:h-[480px] lg:h-[580px]'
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
          customFocusTarget={customFocusTarget}
          onWebGLError={handleWebGLError}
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
          className={`inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 font-display text-[13px] sm:text-[15px] tracking-[0.08em] transition-all ${
            mapMode === 'globe'
              ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
              : 'text-[#09384E]/80 hover:text-[#09384E]'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>3D GLOBE</span>
        </button>
        <button
          type="button"
          onClick={() => setMapMode('flat')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 font-display text-[13px] sm:text-[15px] tracking-[0.08em] transition-all ${
            mapMode === 'flat'
              ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
              : 'text-[#09384E]/80 hover:text-[#09384E]'
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
          <span>FLAT CHART</span>
        </button>
      </div>

      {/* On-Map Chartroom Layer & Speed HUD Dock */}
      {hasOverlayControls && (
        <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-20 flex flex-col items-start gap-1.5 max-w-[calc(100%-150px)] sm:max-w-none">
          {/* Mobile toggle button so map stays uncluttered on phones */}
          <button
            type="button"
            onClick={() => setLayersOpen((prev) => !prev)}
            aria-expanded={layersOpen}
            className="sm:hidden inline-flex items-center gap-1.5 rounded-full border border-[#C39F58]/75 bg-[#09384E]/90 px-3 py-1.5 font-mono text-[11px] font-bold text-[#FAFBF4] shadow-md backdrop-blur-sm"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#C39F58]" />
            <span>{layersOpen ? 'Hide Layers' : 'Layers'}</span>
          </button>

          <div
            className={`${
              layersOpen ? 'flex' : 'hidden sm:flex'
            } flex-nowrap items-center gap-1.5 rounded-full border border-[#1B576E]/80 bg-[#09384E]/90 px-2.5 py-1.5 shadow-lg backdrop-blur-md overflow-x-auto no-scrollbar`}
          >
            {onToggleWind && (
              <button
                type="button"
                onClick={onToggleWind}
                aria-pressed={showWind}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  showWind
                    ? 'bg-[#1B576E] text-[#FAFBF4] border border-[#C39F58]/50'
                    : 'bg-[#062535]/70 text-[#A5CED4] border border-transparent hover:text-[#FAFBF4]'
                }`}
              >
                <Wind className="h-3 w-3" />
                <span>Wind</span>
              </button>
            )}

            {onToggleCurrents && (
              <button
                type="button"
                onClick={onToggleCurrents}
                aria-pressed={showCurrents}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  showCurrents
                    ? 'bg-[#1B576E] text-[#FAFBF4] border border-[#C39F58]/50'
                    : 'bg-[#062535]/70 text-[#A5CED4] border border-transparent hover:text-[#FAFBF4]'
                }`}
              >
                <Waves className="h-3 w-3" />
                <span>Currents</span>
              </button>
            )}

            {onToggleStorms && (
              <button
                type="button"
                onClick={onToggleStorms}
                aria-pressed={showStorms}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  showStorms
                    ? 'bg-[#C39F58] text-[#09384E] border border-[#C39F58]'
                    : 'bg-[#062535]/70 text-[#A5CED4] border border-transparent hover:text-[#FAFBF4]'
                }`}
              >
                <ShieldAlert className="h-3 w-3" />
                <span>Storms</span>
              </button>
            )}

            {onCycleSpeed && typeof speedMultiplier === 'number' && (
              <button
                type="button"
                onClick={onCycleSpeed}
                className="rounded-full border border-[#C39F58]/60 bg-[#062535]/80 px-2.5 py-1 font-mono text-[11px] font-bold text-[#C39F58] hover:bg-[#0E465F] transition-colors tabular-nums"
                title="Playback speed"
              >
                {speedMultiplier}&times;
              </button>
            )}

            {onInspectCove && (
              <button
                type="button"
                onClick={onInspectCove}
                className="inline-flex items-center gap-1 rounded-full border border-[#C39F58]/60 bg-[#062535]/80 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FAFBF4] hover:border-[#C39F58] transition-colors"
                title="Zoom 3D satellite camera into active harbor"
              >
                <Crosshair className="h-3 w-3 text-[#C39F58]" />
                <span>3D Cove</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
