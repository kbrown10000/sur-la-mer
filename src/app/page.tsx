'use client';

import { useState, useEffect, useCallback } from 'react';
import HeroSection from '@/components/home/HeroSection';
import BlueDotManifesto from '@/components/home/BlueDotManifesto';
import TelemetryHUD from '@/components/home/TelemetryHUD';
import PassageGraphSVG from '@/components/home/PassageGraphSVG';
import ExperienceMatcher from '@/components/home/ExperienceMatcher';
import DualPitchSection from '@/components/home/DualPitchSection';
import LiveRosterStrip from '@/components/home/LiveRosterStrip';
import LegAnchoragesShowcase, {
  type CoastalGlobeFocusPayload,
} from '@/components/ports/LegAnchoragesShowcase';
import type { GlobeCustomFocusTarget } from '@/components/home/SatelliteGlobeMap';
import { CANONICAL_PORTS } from '@/data/ports';
import { PASSAGE_LEGS } from '@/components/home/passage-data';

const SPEED_OPTIONS = [1, 2, 3.5];

export default function HomePage() {
  const [progress, setProgress] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedIndex, setSpeedIndex] = useState<number>(0);
  const [showWind, setShowWind] = useState<boolean>(true);
  const [showCurrents, setShowCurrents] = useState<boolean>(true);
  const [showStorms, setShowStorms] = useState<boolean>(true);
  const [mapMode, setMapMode] = useState<'globe' | 'flat'>('globe');
  const [customFocusTarget, setCustomFocusTarget] =
    useState<GlobeCustomFocusTarget | null>(null);

  const speedMultiplier = SPEED_OPTIONS[speedIndex];
  const activePortIndex = Math.min(
    PASSAGE_LEGS.length - 1,
    Math.max(0, Math.round(progress / 100))
  );

  // Smooth requestAnimationFrame voyage playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let animId: number;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      setProgress((prev) => {
        const next = prev + dt * 55 * speedMultiplier;
        if (next >= 1100) {
          setIsPlaying(false);
          return 1100;
        }
        return next;
      });

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, speedMultiplier]);

  const handleSelectPort = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(PASSAGE_LEGS.length - 1, idx));
    setIsPlaying(false);
    setProgress(clamped * 100);
  }, []);

  const handleProgressChange = useCallback((val: number) => {
    setIsPlaying(false);
    setProgress(Math.max(0, Math.min(1100, val)));
  }, []);

  const handleTogglePlay = useCallback(() => {
    setProgress((prev) => (prev >= 1098 ? 0 : prev));
    setIsPlaying((prev) => !prev);
  }, []);

  const handleCycleSpeed = useCallback(() => {
    setSpeedIndex((prev) => (prev + 1) % SPEED_OPTIONS.length);
  }, []);

  const handleSailFromManifesto = useCallback(() => {
    setMapMode('globe');
    setProgress((prev) => (prev >= 1098 ? 0 : prev));
    setIsPlaying(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleFlyHeroGlobeToCoastalStop = useCallback(
    ({ lon, lat, stop, leg }: CoastalGlobeFocusPayload) => {
      setIsPlaying(false);
      setMapMode('globe');

      const resolvedSlug = stop.portSlug || leg.defaultJoinPort;
      const portIdx = Math.max(
        0,
        CANONICAL_PORTS.findIndex((p) => p.slug === resolvedSlug)
      );

      setCustomFocusTarget((prev) => ({
        lon,
        lat,
        nonce: (prev?.nonce ?? 0) + 1,
        anchorage: {
          id: `coastal-${leg.id}-${stop.id}`,
          name: stop.name,
          portSlug: resolvedSlug,
          portShortName: `Leg ${leg.legNumber} · ${stop.shortName}`,
          portIndex: portIdx,
          anchorageIndex: 0,
          depthFt: stop.depthFt,
          vhfChannel: stop.vhfChannel,
          vibeBadge: stop.vibeBadge,
          formattedCoords: stop.formattedCoords,
          shelterQuality: stop.shelterQuality,
          holding: stop.holding,
          cruiserLore: stop.subtitle,
          isActivePort: true,
          source: 'coastal-leg',
          legId: leg.id,
          legNumber: leg.legNumber,
          stopId: stop.id,
          milepostLabel: stop.milepostLabel,
          imageUrl: stop.imageUrl,
        },
      }));

      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  return (
    <div className="min-h-screen bg-[#F2F4E7] text-[#09384E]">
      {/* 1. MONUMENTAL 3D GLOBE HERO + TELEMETRY & HARBOR STAMPS BAR */}
      <HeroSection
        progress={progress}
        isPlaying={isPlaying}
        speedMultiplier={speedMultiplier}
        showWind={showWind}
        showCurrents={showCurrents}
        showStorms={showStorms}
        activePortIndex={activePortIndex}
        mapMode={mapMode}
        onMapModeChange={setMapMode}
        onSelectPort={handleSelectPort}
        onTogglePlay={handleTogglePlay}
        onCycleSpeed={handleCycleSpeed}
        onToggleWind={() => setShowWind((v) => !v)}
        onToggleCurrents={() => setShowCurrents((v) => !v)}
        onToggleStorms={() => setShowStorms((v) => !v)}
        customFocusTarget={customFocusTarget}
      />

      {/* 1.5. MOVE THE BLUE DOT AROUND THE BLUE DOT — MANIFESTO */}
      <BlueDotManifesto onSailRoute={handleSailFromManifesto} />

      {/* 2. 12 MAJOR MILESTONES TIMELINE & SEASONAL METEOROLOGY BAND */}
      <section className="bg-[#E3F0F0]/60 border-b border-[#CBE3E6]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-12 sm:py-16 space-y-8">
          <TelemetryHUD
            progress={progress}
            activePortIndex={activePortIndex}
            onSelectPort={handleSelectPort}
            onProgressChange={handleProgressChange}
          />

          <PassageGraphSVG
            activePortIndex={activePortIndex}
            onSelectPort={handleSelectPort}
          />
        </div>
      </section>

      {/* 3. LEG 1 PHOTO-EDITORIAL ANCHORAGES & ASHORE EXPERIENCES */}
      <section className="bg-[#F2F4E7] border-b border-[#D4D7C5]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <LegAnchoragesShowcase
            onFlyHeroGlobeToStop={handleFlyHeroGlobeToCoastalStop}
          />
        </div>
      </section>

      {/* 4. SAILING STYLE MATCHER BAND */}
      <section className="chart-grid-bg border-b border-[#D4D7C5]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <ExperienceMatcher />
        </div>
      </section>

      {/* 4. OFFSHORE SALT VS. HARBOR RENDEZVOUS BAND */}
      <section className="bg-[#E3F0F0]/55 border-b border-[#CBE3E6]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <DualPitchSection />
        </div>
      </section>

      {/* 5. LIVE SHIP'S MANIFEST & BERTH AVAILABILITY */}
      <section className="bg-[#F2F4E7]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <LiveRosterStrip />
        </div>
      </section>
    </div>
  );
}
