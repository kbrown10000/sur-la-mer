'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Globe, Map as MapIcon } from 'lucide-react';
import FlatChartCanvas from './FlatChartCanvas';
import type { GlobeCustomFocusTarget } from './SatelliteGlobeMap';
import { hasWebGL2Support } from '@/lib/maplibre-style';

const SatelliteGlobeMap = dynamic(() => import('./SatelliteGlobeMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex items-center gap-2.5 rounded-full border border-[#B08B4B]/60 bg-[#09384E]/90 px-4 py-2 font-mono text-xs text-[#FAFBF4] shadow-lg">
        <Globe className="h-4 w-4 animate-spin text-[#79F0FA]" />
        <span>Initializing 3D Satellite Globe&hellip;</span>
      </div>
    </div>
  ),
});

export interface OceanMapCanvasProps {
  progress: number;
  isPlaying: boolean;
  showWind: boolean;
  showCurrents: boolean;
  showStorms: boolean;
  activePortIndex: number;
  onSelectPort: (idx: number) => void;
  mapMode?: 'globe' | 'flat';
  onMapModeChange?: (mode: 'globe' | 'flat') => void;
  compactHeight?: boolean;
  flyToCoveNonce?: number;
  customFocusTarget?: GlobeCustomFocusTarget | null;
}

export default function OceanMapCanvas({
  progress,
  isPlaying,
  showWind,
  showCurrents,
  showStorms,
  activePortIndex,
  onSelectPort,
  mapMode: controlledMapMode,
  onMapModeChange,
  compactHeight = false,
  flyToCoveNonce = 0,
  customFocusTarget = null,
}: OceanMapCanvasProps) {
  const [internalMode, setInternalMode] = useState<'globe' | 'flat'>('globe');
  const [webglReady, setWebglReady] = useState<boolean | null>(null);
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

  return (
    <div
      className={`relative w-full select-none overflow-hidden ${
        compactHeight ? 'h-[380px] sm:h-[460px]' : 'h-[430px] sm:h-[520px] lg:h-[580px]'
      } ${mapMode === 'flat' ? 'rounded-2xl border border-[#B08B4B] shadow-lg' : ''}`}
    >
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

      {/* Signature Brushed-Brass 3D GLOBE / FLAT CHART Switcher */}
      <div
        className="absolute top-3 right-3 sm:top-4 sm:right-5 z-20 inline-flex items-center rounded-full border-2 border-[#C39F58] bg-gradient-to-b from-[#9E7936] to-[#7B5D25] p-1 shadow-lg"
        role="group"
        aria-label="Map projection mode"
      >
        <button
          type="button"
          onClick={() => setMapMode('globe')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-[15px] tracking-[0.08em] transition-all ${
            mapMode === 'globe'
              ? 'bg-[#E5CC8F] text-[#09384E] shadow-sm'
              : 'text-[#FAFBF4]/90 hover:text-[#FAFBF4]'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>3D GLOBE</span>
        </button>
        <button
          type="button"
          onClick={() => setMapMode('flat')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-[15px] tracking-[0.08em] transition-all ${
            mapMode === 'flat'
              ? 'bg-[#E5CC8F] text-[#09384E] shadow-sm'
              : 'text-[#FAFBF4]/90 hover:text-[#FAFBF4]'
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
          <span>FLAT CHART</span>
        </button>
      </div>
    </div>
  );
}
