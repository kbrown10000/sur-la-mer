'use client';

import { useState } from 'react';
import Link from 'next/link';
import HeroSection from '@/components/home/HeroSection';
import OceanMapCanvas from '@/components/home/OceanMapCanvas';
import TelemetryHUD from '@/components/home/TelemetryHUD';
import PassageGraphSVG from '@/components/home/PassageGraphSVG';
import ExperienceMatcher from '@/components/home/ExperienceMatcher';
import DualPitchSection from '@/components/home/DualPitchSection';
import LiveRosterStrip from '@/components/home/LiveRosterStrip';

export default function HomePage() {
  const [progress, setProgress] = useState<number>(0);
  const [activePortIndex, setActivePortIndex] = useState<number>(0);

  const handleProgressChange = (newProgress: number) => {
    setProgress(newProgress);
    const leg = Math.min(11, Math.floor(newProgress / 100));
    setActivePortIndex(leg);
  };

  const handleSelectPort = (idx: number) => {
    setActivePortIndex(idx);
    setProgress(idx * 100);
  };

  return (
    <div className="space-y-12 pb-20">
      {/* 1. Epic Hero Section */}
      <HeroSection />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-14">
        {/* 2. Interactive Passage Command Center */}
        <div className="space-y-6">
          <div className="text-center sm:text-left space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#38bdf8]/10 px-3 py-1 text-xs font-mono font-medium text-[#38bdf8] border border-[#38bdf8]/20">
              🛰️ Live Passage Command Center
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Interactive Ocean Chart &amp; Voyage Telemetry
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
              Scrub through the 10-month voyage or click any of the 12 ports to observe the simulated wind streams, current ribbons, vessel heading, and telemetry HUD.
            </p>
          </div>

          {/* Interactive Mercator Canvas */}
          <OceanMapCanvas
            progress={progress}
            onProgressChange={handleProgressChange}
            activePortIndex={activePortIndex}
            onSelectPort={handleSelectPort}
          />

          {/* Synchronized Telemetry HUD */}
          <TelemetryHUD
            progress={progress}
            activePortIndex={activePortIndex}
          />

          {/* Multi-Layer Seasonal Passage Graph */}
          <PassageGraphSVG
            activePortIndex={activePortIndex}
            onSelectPort={handleSelectPort}
          />
        </div>

        {/* 3. Experience Matcher Quiz / Filter */}
        <ExperienceMatcher />

        {/* 4. Dual Pitch: Offshore Salt Crew vs Visiting Family */}
        <DualPitchSection />

        {/* 5. Live Roster & Cabin Availability Strip */}
        <LiveRosterStrip />

        {/* 6. Grand Call to Action Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-[#1e3a54] bg-gradient-to-r from-[#0b2239] via-[#0e2a47] to-[#081726] p-8 sm:p-12 text-center shadow-2xl">
          <div className="absolute top-0 right-1/4 w-72 h-72 bg-[#38bdf8]/10 blur-3xl pointer-events-none rounded-full" />
          <div className="relative z-10 max-w-3xl mx-auto space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-mono font-bold text-emerald-400 border border-emerald-500/30">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Late October 2027 – August 2028
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Cast Off With Us. 9,350 Nautical Miles Awaits.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
              Don’t let the voyage of a lifetime sail without you. Reserve your cabin for an offshore passage or claim your berth for a boutique port rendezvous today.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
              <Link
                href="/join"
                className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-[#0284c7] via-[#0ea5e9] to-[#38bdf8] px-8 py-3.5 text-sm font-extrabold text-[#081726] shadow-xl shadow-[#38bdf8]/20 hover:scale-105 active:scale-95 transition"
              >
                Claim a Berth / RSVP Now →
              </Link>
              <Link
                href="/ports"
                className="w-full sm:w-auto rounded-xl border border-[#1e3a54] bg-[#0b2239] px-6 py-3.5 text-sm font-bold text-slate-200 hover:text-white hover:border-[#38bdf8] transition"
              >
                Explore All 12 Ports
              </Link>
            </div>
            <div className="text-xs font-mono text-slate-500 pt-2">
              S/V Sur La Mer • Jeanneau Sun Odyssey 49 • Move the Blue Dot
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
