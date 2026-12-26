'use client';

import React, { useState } from 'react';
import { Award, Compass, Volume2, Wine } from 'lucide-react';
import CompassRoulette from '@/components/sundowners/CompassRoulette';
import CrewRankQuiz from '@/components/sundowners/CrewRankQuiz';
import HornSoundboard from '@/components/sundowners/HornSoundboard';
import MessageBottleWall from '@/components/sundowners/MessageBottleWall';

type ArcadeTabId = 'roulette' | 'quiz' | 'horns' | 'bottles';

const ARCADE_TABS: readonly {
  id: ArcadeTabId;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  {
    id: 'roulette',
    label: 'Spin the Compass',
    shortDesc: 'Mystery leg + cocktail + Buffett track',
    icon: Compass,
  },
  {
    id: 'quiz',
    label: 'Crew Rank & Pass',
    shortDesc: '60-sec quiz & printable Boarding Pass',
    icon: Award,
  },
  {
    id: 'horns',
    label: 'Horns & 10-Min Drill',
    shortDesc: 'Real Web Audio horns, bells & quiz',
    icon: Volume2,
  },
  {
    id: 'bottles',
    label: 'Message in a Bottle',
    shortDesc: 'Friends & family cockpit toast wall',
    icon: Wine,
  },
] as const;

export default function CockpitArcadeHub() {
  const [activeTab, setActiveTab] = useState<ArcadeTabId>('roulette');

  return (
    <section
      id="cockpit-arcade"
      aria-labelledby="cockpit-arcade-heading"
      className="scroll-mt-24 space-y-8"
    >
      <div className="space-y-2 max-w-3xl">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
          CHARTROOM GAMES &amp; CREW TRADITIONS &bull; INTERACTIVE DECK LOUNGE
        </p>
        <h2
          id="cockpit-arcade-heading"
          className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-[#09384E] leading-none uppercase"
        >
          THE COCKPIT ARCADE
        </h2>
        <p className="text-sm sm:text-base text-[#2D4E5E] leading-relaxed">
          Spin the brass compass to pick your milestone, earn your official S/V Sur La Mer Boarding Pass, blast authentic harbor horns, or toss a Message in a Bottle for the crew.
        </p>
      </div>

      {/* 4-Tab Chartroom Switcher */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        role="tablist"
        aria-label="Cockpit Arcade Activities"
      >
        {ARCADE_TABS.map((tab) => {
          const Icon = tab.icon;
          const selected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              id={`arcade-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="cockpit-arcade-panel"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] ${
                selected
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                  : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:bg-[#E3F0F0]'
              }`}
            >
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                  selected
                    ? 'border-[#C39F58]/60 bg-[#05202E] text-[#C39F58]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#1B576E]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden={true} />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-xs font-bold uppercase tracking-[0.12em]">
                  {tab.label}
                </div>
                <div
                  className={`text-xs mt-0.5 ${
                    selected ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                  }`}
                >
                  {tab.shortDesc}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Arcade Module */}
      <div
        id="cockpit-arcade-panel"
        role="tabpanel"
        aria-labelledby={`arcade-tab-${activeTab}`}
      >
        {activeTab === 'roulette' && <CompassRoulette />}
        {activeTab === 'quiz' && <CrewRankQuiz />}
        {activeTab === 'horns' && <HornSoundboard />}
        {activeTab === 'bottles' && <MessageBottleWall />}
      </div>
    </section>
  );
}
