'use client';

import { useState } from 'react';
import Link from 'next/link';

interface ExperienceCategory {
  id: string;
  title: string;
  icon: string;
  badge: string;
  tagline: string;
  recommendedPorts: {
    slug: string;
    portName: string;
    legNum: number;
    timing: string;
    matchScore: number;
    highlight: string;
    comfortVibe: string;
  }[];
}

const CATEGORIES: ExperienceCategory[] = [
  {
    id: 'offshore_salt',
    title: 'Offshore Bluewater Salt',
    icon: '🌊',
    badge: 'Serious Ocean Miles',
    tagline: 'True bluewater watch-standing, downwind trade surfing, and open ocean milestones.',
    recommendedPorts: [
      {
        slug: 'cabo-san-lucas',
        portName: 'Cabo San Lucas (Baja Run)',
        legNum: 2,
        timing: 'Early Nov 2027',
        matchScore: 99,
        highlight: '860 NM downwind sleigh ride rolling with 15–24 kt NW trades and following seas.',
        comfortVibe: 'Wing-on-wing sailing • Great fishing • Land’s End arrival',
      },
      {
        slug: 'horta-azores',
        portName: 'Horta, Azores (Transatlantic)',
        legNum: 9,
        timing: 'May 12–Jun 1, 2028',
        matchScore: 100,
        highlight: 'The 1,850 NM blue water badge of honor riding the Azores High westerly train.',
        comfortVibe: '11-day passage • Peter Café Sport • Seawall mural tradition',
      },
      {
        slug: 'gibraltar',
        portName: 'Gibraltar & The Strait',
        legNum: 10,
        timing: 'Early June 2028',
        matchScore: 94,
        highlight: '1,030 NM passage rounding Cape St. Vincent and navigating the tidal flood into the Med.',
        comfortVibe: 'Pillars of Hercules • Flood tide boost • Barbary rock monkeys',
      },
    ],
  },
  {
    id: 'island_hopping',
    title: 'Tropical Island Hopping',
    icon: '🏝️',
    badge: 'Warm Water & Sandbars',
    tagline: 'Shallow turquoise lagoons, private palm islets, snorkeling, and zero heavy seas.',
    recommendedPorts: [
      {
        slug: 'exuma-cays',
        portName: 'Exuma Cays, Bahamas',
        legNum: 7,
        timing: 'Late Mar–Apr 2028',
        matchScore: 100,
        highlight: 'Flat neon water on the Great Bahama Bank, Staniel Cay swimming pigs, and nurse sharks.',
        comfortVibe: 'No heavy swell • Thunderball Grotto • Private sandbars',
      },
      {
        slug: 'panama-san-blas',
        portName: 'San Blas Islands (Guna Yala)',
        legNum: 5,
        timing: 'Feb 2028',
        matchScore: 98,
        highlight: '365 untouched coral islands, lobster bought from dugout canoes, and calm outer reefs.',
        comfortVibe: 'Barrier reef protection • Coconut palms • Crystal snorkeling',
      },
      {
        slug: 'mallorca',
        portName: 'Mallorca & Menorca',
        legNum: 11,
        timing: 'Late June 2028',
        matchScore: 96,
        highlight: 'Pine-fringed turquoise caletas, Cabrera Archipelago national park, and Mediterranean warmth.',
        comfortVibe: 'Cala Macarella • Tapas ashore • Gentle summer breezes',
      },
    ],
  },
  {
    id: 'harbor_party',
    title: 'Harbor Fiestas & Culture',
    icon: '🎉',
    badge: 'Nightlife, Wine & Food',
    tagline: 'World-renowned music festivals, local seafood feasts, historic fortresses, and cliffside dining.',
    recommendedPorts: [
      {
        slug: 'amalfi-italy',
        portName: 'Capri & Amalfi Coast, Italy',
        legNum: 12,
        timing: 'Jul–Aug 2028',
        matchScore: 100,
        highlight: 'The grand finale! Sunset Prosecco under Capri Faraglioni and Positano cliffside dinners.',
        comfortVibe: 'World’s best dining • Limoncello • Ravello Concerts',
      },
      {
        slug: 'zihuatanejo',
        portName: 'Zihuatanejo, Mexico',
        legNum: 3,
        timing: 'Late Nov–Dec 2027',
        matchScore: 95,
        highlight: 'Playa La Ropa beachfront dining, Zihua Guitar Festival vibe, and warm tropical evenings.',
        comfortVibe: 'Gentle surf • Palm tree beach bars • Mexican hospitality',
      },
      {
        slug: 'bermuda',
        portName: 'St. George’s, Bermuda',
        legNum: 8,
        timing: 'Late Apr–May 10, 2028',
        matchScore: 92,
        highlight: 'Bermuda Peppercorn ceremony, British colonial harbor pubs, Dark ’n Stormies, and pink sand.',
        comfortVibe: 'Town Cut history • Swizzle Inn • World-class yachting clubs',
      },
    ],
  },
  {
    id: 'remote_work',
    title: 'Remote Work & Digital Nomad',
    icon: '💻',
    badge: 'Starlink Gen 3 Onboard',
    tagline: 'High-speed satellite internet, flat working anchorages, convenient airports, and spacious nav station.',
    recommendedPorts: [
      {
        slug: 'costa-rica',
        portName: 'Costa Rica (Golfo Dulce)',
        legNum: 4,
        timing: 'Jan 2028',
        matchScore: 96,
        highlight: 'Glass-calm fjord anchoring in Golfito with 100 Mbps Starlink connection surrounded by rainforest.',
        comfortVibe: 'Calm work days • Monkeys in canopy • Eco-lodge coffee',
      },
      {
        slug: 'grand-cayman',
        portName: 'George Town, Grand Cayman',
        legNum: 6,
        timing: 'Early Mar 2028',
        matchScore: 94,
        highlight: 'Seven Mile Beach fiber internet cafes, duty-free provisions, and modern US-friendly infrastructure.',
        comfortVibe: 'Direct flights to Miami • Modern hospitals • Coworking spots',
      },
      {
        slug: 'santa-barbara',
        portName: 'Santa Barbara, California',
        legNum: 1,
        timing: 'Late Oct 2027',
        matchScore: 95,
        highlight: 'Launch pad with full cell service, marina Wi-Fi, and convenient coffee shops along State Street.',
        comfortVibe: 'American Riviera • Local airport (SBA) • Shakedown comfort',
      },
    ],
  },
];

export default function ExperienceMatcher() {
  const [selectedCatId, setSelectedCatId] = useState<string>('offshore_salt');

  const activeCategory =
    CATEGORIES.find((c) => c.id === selectedCatId) || CATEGORIES[0];

  return (
    <section className="rounded-2xl border border-[#182b3d] bg-[#081726] p-5 sm:p-8 shadow-2xl space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#38bdf8]/10 px-3 py-1 text-xs font-mono font-medium text-[#38bdf8] border border-[#38bdf8]/20">
            🧭 Match Your Sailing Style
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-2">
            Which Leg Fits Your Dream Adventure?
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Whether you want 1,000 miles of blue water night watches or a boutique rendezvous in turquoise anchorages, select your vibe to discover your perfect passage.
          </p>
        </div>

        <Link
          href="/join"
          className="rounded-lg bg-[#38bdf8] px-4 py-2 text-xs font-bold text-[#081726] hover:bg-[#38bdf8]/90 transition shrink-0"
        >
          Claim Berth / RSVP →
        </Link>
      </div>

      {/* Persona Category Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {CATEGORIES.map((cat) => {
          const isSelected = cat.id === selectedCatId;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCatId(cat.id)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-[#38bdf8] bg-[#0e2a47] shadow-lg shadow-[#38bdf8]/15 ring-1 ring-[#38bdf8]'
                  : 'border-[#182b3d] bg-[#0b2239] hover:border-slate-600 hover:bg-[#0b2239]/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl">{cat.icon}</span>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                    isSelected
                      ? 'bg-[#38bdf8] text-[#081726] font-bold'
                      : 'bg-[#182b3d] text-slate-400'
                  }`}
                >
                  {cat.badge}
                </span>
              </div>
              <div className="mt-2 text-xs sm:text-sm font-bold text-white">
                {cat.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Category Detail & Recommended Ports */}
      <div className="space-y-4 pt-2">
        <div className="rounded-xl border border-[#1e3a54] bg-[#0b2239]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#38bdf8] font-semibold">
              Selected Vibe: {activeCategory.title}
            </div>
            <div className="text-sm text-slate-200 mt-0.5">
              {activeCategory.tagline}
            </div>
          </div>
          <div className="text-xs font-mono text-slate-400 shrink-0">
            Starlink Maritime 50–150 Mbps Onboard
          </div>
        </div>

        {/* 3 Port Cards for this category */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {activeCategory.recommendedPorts.map((port) => (
            <div
              key={port.slug}
              className="rounded-xl border border-[#182b3d] bg-gradient-to-b from-[#0b2239] to-[#081726] p-4 flex flex-col justify-between gap-4 transition hover:border-[#38bdf8]/50 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded bg-[#38bdf8]/15 px-2 py-0.5 text-[10px] font-mono font-bold text-[#38bdf8]">
                    LEG {String(port.legNum).padStart(2, '0')}
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-400 border border-emerald-500/30">
                    {port.matchScore}% MATCH
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-white group-hover:text-[#38bdf8] transition-colors">
                    {port.portName}
                  </h3>
                  <div className="text-xs font-mono text-slate-400 mt-0.5">
                    {port.timing}
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {port.highlight}
                </p>

                <div className="text-[11px] font-mono text-amber-300/90 pt-1">
                  ✨ {port.comfortVibe}
                </div>
              </div>

              <div className="pt-3 border-t border-[#182b3d] flex items-center justify-between gap-2">
                <Link
                  href={`/ports/${port.slug}`}
                  className="text-xs text-slate-400 hover:text-white transition"
                >
                  View Dossier →
                </Link>
                <Link
                  href={`/join?port=${port.slug}`}
                  className="rounded-lg bg-[#38bdf8] px-3 py-1.5 text-xs font-bold text-[#081726] hover:bg-[#38bdf8]/90 transition"
                >
                  Claim Berth →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
