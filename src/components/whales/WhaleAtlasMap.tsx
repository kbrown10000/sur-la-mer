'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
  WhaleSpeciesId,
  WhaleTheaterId,
} from '@/types/whales';
import WhaleFlatChartCanvas from './WhaleFlatChartCanvas';
import { hasWebGL2Support } from '@/lib/maplibre-style';
import { Globe, Map } from 'lucide-react';

// Dynamic import with SSR disabled to prevent window is not defined during static build
const DynamicWhaleMapLibreCanvas = dynamic(
  () => import('./WhaleMapLibreCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full min-h-[420px] bg-[#062535] flex items-center justify-center font-mono text-xs text-[#FAFBF4]">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1B7A5E] animate-pulse" />
          <span>Mounting Satellite Bathymetry &amp; 3D Terrain&hellip;</span>
        </div>
      </div>
    ),
  }
);

export interface WhaleAtlasMapProps {
  selectedSpecies: WhaleSpeciesId | 'all';
  selectedTheaterId: WhaleTheaterId | null;
  selectedZoneId: string | null;
  mapMode: 'satellite' | 'chart';
  onSelectZone: (zoneId: string) => void;
  onClearZone?: () => void;
  onSelectTheater?: (theaterId: WhaleTheaterId) => void;
  onChangeMapMode: (mode: 'satellite' | 'chart') => void;
}

/**
 * Responsive Dual-Mode Whale Atlas Map Container.
 * Seamlessly switches between MapLibre GL JS satellite + 3D terrain and
 * the sunlit hydrographic flat chart canvas fallback.
 * Follows DESIGN.md with pill-shaped mode switcher and zero raw Unicode emojis.
 */
export default function WhaleAtlasMap({
  selectedSpecies,
  selectedTheaterId,
  selectedZoneId,
  mapMode,
  onSelectZone,
  onClearZone,
  onSelectTheater,
  onChangeMapMode,
}: WhaleAtlasMapProps) {
  const [hasWebGL, setHasWebGL] = useState<boolean>(true);

  // Check WebGL2 support safely on client mount
  useEffect(() => {
    const supported = hasWebGL2Support();
    setHasWebGL(supported);
    if (!supported && mapMode === 'satellite') {
      onChangeMapMode('chart');
    }
  }, [mapMode, onChangeMapMode]);

  const handleWebGLError = () => {
    setHasWebGL(false);
    onChangeMapMode('chart');
  };

  const isSatelliteActive = mapMode === 'satellite' && hasWebGL;

  return (
    <div
      id="whale-atlas-map"
      className="relative w-full rounded-2xl border border-[#D4D7C5] overflow-hidden bg-[#FAFBF4] shadow-sm flex flex-col"
    >
      {/* Top Map Control Bar */}
      <div className="px-4 py-2.5 bg-[#FAFBF4] border-b border-[#D4D7C5] flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-2 font-mono text-xs text-[#09384E]">
          <span className="w-2 h-2 rounded-full bg-[#1B576E]" aria-hidden="true" />
          <span className="font-bold uppercase tracking-wider">
            {isSatelliteActive
              ? 'Satellite Orbital Bathymetry & 3D Terrain'
              : 'Sunlit Hydrographic Flat Chart'}
          </span>
        </div>

        {/* Mode Switcher Pill */}
        <div
          role="group"
          aria-label="Whale atlas display mode"
          className="inline-flex items-center p-1 rounded-full bg-[#E3F0F0] border border-[#D4D7C5]"
        >
          <button
            type="button"
            aria-pressed={isSatelliteActive}
            onClick={() => onChangeMapMode('satellite')}
            disabled={!hasWebGL}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
              isSatelliteActive
                ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                : hasWebGL
                ? 'text-[#2D4E5E] hover:text-[#09384E]'
                : 'text-[#D4D7C5] cursor-not-allowed opacity-50'
            }`}
            title={!hasWebGL ? 'WebGL2 not available on this device' : 'Satellite + 3D Terrain'}
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Satellite</span>
          </button>

          <button
            type="button"
            aria-pressed={!isSatelliteActive}
            onClick={() => onChangeMapMode('chart')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 ${
              !isSatelliteActive
                ? 'bg-[#09384E] text-[#FAFBF4] shadow-sm'
                : 'text-[#2D4E5E] hover:text-[#09384E]'
            }`}
            title="Sunlit Hydrographic Flat Chart"
          >
            <Map className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Flat Chart</span>
          </button>
        </div>
      </div>

      {/* Map Canvas Area */}
      <div className="relative w-full h-[420px] sm:h-[460px] lg:h-[clamp(420px,calc(100dvh-210px),560px)]">
        {isSatelliteActive ? (
          <DynamicWhaleMapLibreCanvas
            selectedSpecies={selectedSpecies}
            selectedTheaterId={selectedTheaterId}
            selectedZoneId={selectedZoneId}
            onSelectZone={onSelectZone}
            onClearZone={onClearZone}
            onWebGLError={handleWebGLError}
          />
        ) : (
          <WhaleFlatChartCanvas
            selectedSpecies={selectedSpecies}
            selectedTheaterId={selectedTheaterId}
            selectedZoneId={selectedZoneId}
            onSelectZone={onSelectZone}
            onSelectTheater={onSelectTheater}
          />
        )}
      </div>
    </div>
  );
}