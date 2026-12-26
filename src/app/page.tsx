'use client';

import { useState, useEffect, useCallback } from 'react';
import { ChevronDown, Wind } from 'lucide-react';
import HeroSection from '@/components/home/HeroSection';
import BlueDotManifesto from '@/components/home/BlueDotManifesto';
import TelemetryHUD from '@/components/home/TelemetryHUD';
import PassageGraphSVG from '@/components/home/PassageGraphSVG';
import ExperienceMatcher from '@/components/home/ExperienceMatcher';
import DualPitchSection from '@/components/home/DualPitchSection';
import AlternateRoutesShowcase from '@/components/home/AlternateRoutesShowcase';
import LiveRosterStrip from '@/components/home/LiveRosterStrip';
import HomePortFamily from '@/components/home/HomePortFamily';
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
  const [mobileChartOpen, setMobileChartOpen] = useState<boolean>(false);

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

      setProgress((prev) => Math.min(1100, prev + dt * 55 * speedMultiplier));

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, speedMultiplier]);

  useEffect(() => {
    if (isPlaying && progress >= 1100) {
      setIsPlaying(false);
    }
  }, [isPlaying, progress]);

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
    setProgress(0);
    setIsPlaying(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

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
      />

      {/* 2. MOVE THE BLUE DOT AROUND THE BLUE DOT — MANIFESTO */}
      <BlueDotManifesto onSailRoute={handleSailFromManifesto} />

      {/* Home Port: The Family */}
      <HomePortFamily />

      {/* 3. FIND YOUR LANE: OFFSHORE SALT VS. HARBOR RENDEZVOUS + EXPERIENCE MATCHER */}
      <section className="bg-[#E3F0F0]/55 border-b border-[#CBE3E6]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10 sm:space-y-12">
          <DualPitchSection />
          <ExperienceMatcher />
        </div>
      </section>

      {/* 3b. EXPEDITION BALLOT & ALTERNATE ROUTES DISCOVERY */}
      <AlternateRoutesShowcase />

      {/* 4. 12 MAJOR MILESTONES TIMELINE & SEASONAL METEOROLOGY BAND */}
      <section className="chart-grid-bg border-b border-[#D4D7C5]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
          <TelemetryHUD
            progress={progress}
            activePortIndex={activePortIndex}
            onSelectPort={handleSelectPort}
            onProgressChange={handleProgressChange}
          />

          {/* Expandable chart toggle on mobile so wide SVG never overwhelms small viewports; always open on md+ */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setMobileChartOpen((prev) => !prev)}
              aria-expanded={mobileChartOpen}
              className="flex md:hidden w-full min-h-[48px] items-center justify-between rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] px-4 py-3 text-left shadow-sm"
            >
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#09384E]">
                <Wind className="h-4 w-4 text-[#1B576E]" />
                <span>Seasonal Wind, Speed &amp; Hurricane Valley Chart</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[#8C6B2C] transition-transform ${
                  mobileChartOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={mobileChartOpen ? 'block' : 'hidden md:block'}>
              <PassageGraphSVG
                activePortIndex={activePortIndex}
                onSelectPort={handleSelectPort}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. LIVE SHIP'S MANIFEST & BERTH AVAILABILITY */}
      <section className="bg-[#F2F4E7]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <LiveRosterStrip />
        </div>
      </section>
    </div>
  );
}
