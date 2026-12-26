'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Waves,
  Disc3,
  Sun,
  Compass,
  Palmtree,
  Wifi,
  ArrowRight,
} from 'lucide-react';
import type { VoyagePersonaId } from '@/types/persona-pacing';

interface RecommendedPort {
  slug: string;
  portName: string;
  legNum: number;
  timing: string;
  matchScore: number;
  highlight: string;
  comfortVibe: string;
}

interface ExperienceCategory {
  id: VoyagePersonaId;
  title: string;
  badge: string;
  tagline: string;
  iconKey: 'waves' | 'disc' | 'sun' | 'compass' | 'palmtree' | 'wifi';
  recommendedPorts: RecommendedPort[];
}

interface RankedPortMilestone extends RecommendedPort {
  combinedScore: number;
  displayScore: number;
  matchedPersonas: string[];
}

const CATEGORIES: ExperienceCategory[] = [
  {
    id: 'whale-chaser',
    title: 'Whale Chaser',
    badge: 'Gray, Humpback & Sperm Whales',
    iconKey: 'waves',
    tagline:
      'Time Baja lagoons for gray whale mothers & calves, Channel Islands blue whales, and the Azores sperm-whale triangle.',
    recommendedPorts: [
      {
        slug: 'santa-barbara',
        portName: 'Santa Barbara, California',
        legNum: 1,
        timing: 'Late Oct 2027',
        matchScore: 95,
        highlight:
          'Santa Barbara Channel upwelling corridor—late-season blue and humpback whale feeding along Santa Cruz Island.',
        comfortVibe: 'Channel Islands transit • Hydrophone listening • Calm departure staging',
      },
      {
        slug: 'cabo-san-lucas',
        portName: 'Cabo San Lucas (Baja Run)',
        legNum: 2,
        timing: 'Nov 2027–Jan 2028',
        matchScore: 100,
        highlight:
          'Linger south into Baja’s peak migration for breaching humpbacks off Land’s End and Magdalena Bay gray whale lagoons.',
        comfortVibe: 'Magdalena Bay side-trip • Humpback breaches • Sea of Cortez access',
      },
      {
        slug: 'horta-azores',
        portName: 'Horta, Azores (Transatlantic)',
        legNum: 9,
        timing: 'May 12–Jun 1, 2028',
        matchScore: 99,
        highlight:
          'Mid-Atlantic volcanic drop-offs in the Azores Whale Triangle—resident sperm whales plus spring fin and blue transits.',
        comfortVibe: 'Pico & Faial channel • Deep-water canyon • Peter Café Sport',
      },
    ],
  },
  {
    id: 'techno-festival',
    title: 'Techno & Festivals',
    badge: 'Envision, Balearics & Fiestas',
    iconKey: 'disc',
    tagline:
      'Catch jungle electronic gatherings in Costa Rica, Balearic sunrise sessions in Mallorca, and Mediterranean cliffside nights.',
    recommendedPorts: [
      {
        slug: 'costa-rica',
        portName: 'Costa Rica (Golfo Dulce)',
        legNum: 4,
        timing: 'Jan–Feb 2028',
        matchScore: 99,
        highlight:
          'Anchor in calm southern Costa Rica within reach of Uvita’s Envision Festival—jungle stages, surf, and sound systems.',
        comfortVibe: 'Envision Festival window • Osa rainforest • Late-night beach sets',
      },
      {
        slug: 'mallorca',
        portName: 'Mallorca & Menorca',
        legNum: 11,
        timing: 'Late June 2028',
        matchScore: 97,
        highlight:
          'Balearic summer kickoff—Palma beach clubs, sunset cala sessions, and a fast hop to Ibiza’s peak electronic calendar.',
        comfortVibe: 'Balearic sound • Palma nightlife • Pine-fringed recovery coves',
      },
      {
        slug: 'amalfi-italy',
        portName: 'Capri & Amalfi Coast, Italy',
        legNum: 12,
        timing: 'Jul–Aug 2028',
        matchScore: 96,
        highlight:
          'Grand finale harbor fiestas—sunset Prosecco beneath the Capri Faraglioni, Ravello concerts, and Positano late nights.',
        comfortVibe: 'Cliffside dining • Summer festas • Mediterranean finale',
      },
    ],
  },
  {
    id: 'yoga-wellness',
    title: 'Yoga & Wellness',
    badge: 'Surf, Retreats & Slow Bays',
    iconKey: 'sun',
    tagline:
      'Trade rushed turnarounds for sunrise foredeck vinyasa, warm-water surf breaks, and restorative jungle & cala anchorages.',
    recommendedPorts: [
      {
        slug: 'costa-rica',
        portName: 'Costa Rica (Golfo Dulce)',
        legNum: 4,
        timing: 'Jan–Feb 2028',
        matchScore: 99,
        highlight:
          'Glass-calm tropical fjord mornings with howler monkeys in the canopy, Osa eco-retreats, and world-class point breaks.',
        comfortVibe: 'Sunrise deck yoga • Pavones surf • Rainforest wellness',
      },
      {
        slug: 'cabo-san-lucas',
        portName: 'Cabo San Lucas (Baja Run)',
        legNum: 2,
        timing: 'Nov 2027–Jan 2028',
        matchScore: 96,
        highlight:
          'Desert-meets-ocean reset with Todos Santos surf camps, warm Sea of Cortez swims, and clear starlit desert nights.',
        comfortVibe: 'Todos Santos surf • Warm coves • Slow Baja rhythm',
      },
      {
        slug: 'mallorca',
        portName: 'Mallorca & Menorca',
        legNum: 11,
        timing: 'Late June 2028',
        matchScore: 95,
        highlight:
          'Limestone calas scented with Aleppo pine, Tramuntana coastal hikes, and long meditative Mediterranean anchor days.',
        comfortVibe: 'Cala Macarella swims • Coastal trails • Mediterranean diet',
      },
    ],
  },
  {
    id: 'offshore-salt',
    title: 'Offshore Bluewater Salt',
    badge: 'Serious Ocean Miles',
    iconKey: 'compass',
    tagline:
      'True bluewater watch-standing, downwind trade-wind surfing, and open-ocean milestones.',
    recommendedPorts: [
      {
        slug: 'cabo-san-lucas',
        portName: 'Cabo San Lucas (Baja Run)',
        legNum: 2,
        timing: 'Early Nov 2027',
        matchScore: 99,
        highlight:
          '860 NM downwind sleigh ride rolling with 15–24 kt NW trades and following seas.',
        comfortVibe: 'Wing-on-wing sailing • Great fishing • Land’s End arrival',
      },
      {
        slug: 'horta-azores',
        portName: 'Horta, Azores (Transatlantic)',
        legNum: 9,
        timing: 'May 12–Jun 1, 2028',
        matchScore: 100,
        highlight:
          'The 1,850 NM bluewater badge of honor riding the Azores High westerly train.',
        comfortVibe: '11-day passage • Peter Café Sport • Seawall mural tradition',
      },
      {
        slug: 'gibraltar',
        portName: 'Gibraltar & The Strait',
        legNum: 10,
        timing: 'Early June 2028',
        matchScore: 94,
        highlight:
          '1,030 NM passage rounding Cape St. Vincent and riding the tidal flood into the Med.',
        comfortVibe: 'Pillars of Hercules • Flood tide boost • Rock harbor',
      },
    ],
  },
  {
    id: 'island-hopper',
    title: 'Tropical Island Hopper',
    badge: 'Warm Water & Sandbars',
    iconKey: 'palmtree',
    tagline:
      'Shallow turquoise lagoons, private palm islets, reef snorkeling, and flat anchorages.',
    recommendedPorts: [
      {
        slug: 'exuma-cays',
        portName: 'Exuma Cays, Bahamas',
        legNum: 7,
        timing: 'Late Mar–Apr 2028',
        matchScore: 100,
        highlight:
          'Flat neon water on the Great Bahama Bank, Staniel Cay swimming pigs, and nurse sharks.',
        comfortVibe: 'No heavy swell • Thunderball Grotto • Private sandbars',
      },
      {
        slug: 'panama-san-blas',
        portName: 'San Blas Islands (Guna Yala)',
        legNum: 5,
        timing: 'Feb 2028',
        matchScore: 98,
        highlight:
          '365 untouched coral islands, lobster bought from dugout canoes, and calm outer reefs.',
        comfortVibe: 'Barrier reef protection • Coconut palms • Crystal snorkeling',
      },
      {
        slug: 'mallorca',
        portName: 'Mallorca & Menorca',
        legNum: 11,
        timing: 'Late June 2028',
        matchScore: 96,
        highlight:
          'Pine-fringed turquoise caletas, Cabrera Archipelago National Park, and warm summer sails.',
        comfortVibe: 'Cala Macarella • Tapas ashore • Gentle summer breezes',
      },
    ],
  },
  {
    id: 'remote-nomad',
    title: 'Remote Work & Digital Nomad',
    badge: 'Starlink Gen 3 Onboard',
    iconKey: 'wifi',
    tagline:
      'High-speed maritime satellite Wi-Fi, calm bays, direct airports, and a dedicated nav desk.',
    recommendedPorts: [
      {
        slug: 'costa-rica',
        portName: 'Costa Rica (Golfo Dulce)',
        legNum: 4,
        timing: 'Jan 2028',
        matchScore: 96,
        highlight:
          'Glass-calm fjord anchoring in Golfito with 100 Mbps Starlink surrounded by rainforest.',
        comfortVibe: 'Calm work days • Monkeys in canopy • Eco-lodge coffee',
      },
      {
        slug: 'grand-cayman',
        portName: 'George Town, Grand Cayman',
        legNum: 6,
        timing: 'Early Mar 2028',
        matchScore: 94,
        highlight:
          'Seven Mile Beach cafes, duty-free provisioning, and effortless US direct flights.',
        comfortVibe: 'Direct flights to Miami • Modern infrastructure • Clear reefs',
      },
      {
        slug: 'santa-barbara',
        portName: 'Santa Barbara, California',
        legNum: 1,
        timing: 'Late Oct 2027',
        matchScore: 95,
        highlight:
          'Launch pad with full shore power, marina Wi-Fi, and easy Channel Islands shakedown.',
        comfortVibe: 'American Riviera • Local airport (SBA) • Shakedown comfort',
      },
    ],
  },
];

function CategoryIcon({
  iconKey,
  active,
}: {
  iconKey: ExperienceCategory['iconKey'];
  active: boolean;
}) {
  const cls = `h-5 w-5 shrink-0 ${active ? 'text-[#C39F58]' : 'text-[#1B576E]'}`;
  switch (iconKey) {
    case 'waves':
      return <Waves className={cls} aria-hidden="true" />;
    case 'disc':
      return <Disc3 className={cls} aria-hidden="true" />;
    case 'sun':
      return <Sun className={cls} aria-hidden="true" />;
    case 'compass':
      return <Compass className={cls} aria-hidden="true" />;
    case 'palmtree':
      return <Palmtree className={cls} aria-hidden="true" />;
    case 'wifi':
      return <Wifi className={cls} aria-hidden="true" />;
  }
}

export default function ExperienceMatcher() {
  const [selectedIds, setSelectedIds] = useState<VoyagePersonaId[]>([
    'whale-chaser',
  ]);

  const togglePersona = (id: VoyagePersonaId) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const rankedPorts = useMemo<RankedPortMilestone[]>(() => {
    const selectedCategories = CATEGORIES.filter((cat) =>
      selectedIds.includes(cat.id)
    );
    const bySlug = new Map<
      string,
      {
        bestPort: RecommendedPort;
        bestScore: number;
        combinedScore: number;
        matchedPersonas: string[];
      }
    >();

    for (const cat of selectedCategories) {
      for (const port of cat.recommendedPorts) {
        const existing = bySlug.get(port.slug);
        if (!existing) {
          bySlug.set(port.slug, {
            bestPort: port,
            bestScore: port.matchScore,
            combinedScore: port.matchScore,
            matchedPersonas: [cat.title],
          });
        } else {
          existing.combinedScore += port.matchScore;
          existing.matchedPersonas.push(cat.title);
          if (port.matchScore > existing.bestScore) {
            existing.bestPort = port;
            existing.bestScore = port.matchScore;
          }
        }
      }
    }

    return Array.from(bySlug.values())
      .sort((a, b) => {
        if (b.combinedScore !== a.combinedScore) {
          return b.combinedScore - a.combinedScore;
        }
        if (b.matchedPersonas.length !== a.matchedPersonas.length) {
          return b.matchedPersonas.length - a.matchedPersonas.length;
        }
        return a.bestPort.legNum - b.bestPort.legNum;
      })
      .slice(0, 3)
      .map((entry) => {
        const overlapBoost =
          entry.matchedPersonas.length > 1
            ? Math.min(100, entry.bestScore + (entry.matchedPersonas.length - 1) * 2)
            : entry.bestScore;

        return {
          ...entry.bestPort,
          combinedScore: entry.combinedScore,
          displayScore: overlapBoost,
          matchedPersonas: entry.matchedPersonas,
        };
      });
  }, [selectedIds]);

  const whaleChaserSelected = selectedIds.includes('whale-chaser');
  const modelerHref = `/voyages?persona=${selectedIds.join(',')}`;

  return (
    <section className="space-y-6">
      <div className="border-b border-[#C9CDBB] pb-5">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] mb-1.5">
          EXPERIENCE MATCHER &bull; PICK ONE OR MORE VIBES
        </p>
        <h2 className="font-serif font-bold text-3xl sm:text-4xl tracking-tight text-[#09384E] leading-tight text-balance">
          WHICH LEG FITS YOUR DREAM ADVENTURE?
        </h2>
        <p className="text-sm sm:text-base text-[#2D4E5E] mt-2 max-w-2xl">
          Combine one or more travel styles below to rank your top 3 port
          milestones&mdash;from Baja gray whale lagoons and Costa Rica jungle
          festivals to Starlink-equipped anchorages and transatlantic watches.
        </p>
      </div>

      {/* 6-Persona Multi-Select Grid */}
      <div
        role="group"
        aria-label="Voyage experience personas"
        className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3"
      >
        {CATEGORIES.map((cat) => {
          const isSelected = selectedIds.includes(cat.id);
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => togglePersona(cat.id)}
              aria-pressed={isSelected}
              className={`min-h-[44px] rounded-xl border p-3 sm:p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-2 ${
                isSelected
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                  : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:border-[#987B48] hover:bg-[#E3F0F0]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <CategoryIcon iconKey={cat.iconKey} active={isSelected} />
                <span
                  className={`hidden sm:inline truncate font-mono text-[10px] font-bold uppercase tracking-wider ${
                    isSelected ? 'text-[#C39F58]' : 'text-[#53717F]'
                  }`}
                >
                  {cat.badge}
                </span>
              </div>
              <div className="mt-2 sm:mt-3 text-xs sm:text-base font-bold leading-snug">
                {cat.title}
              </div>
              <div
                className={`mt-1 text-[11px] leading-snug sm:hidden ${
                  isSelected ? 'text-[#C39F58]' : 'text-[#53717F]'
                }`}
              >
                {cat.badge}
              </div>
            </button>
          );
        })}
      </div>

      {/* Ranked Port Milestone Cards */}
      <div
        aria-live="polite"
        className="grid grid-cols-1 md:grid-cols-3 gap-5"
      >
        {rankedPorts.map((port) => (
          <div
            key={port.slug}
            className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 flex flex-col justify-between gap-4 hover:border-[#987B48] transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <span className="font-bold text-[#8C6B2C] tabular-nums">
                  MILESTONE {String(port.legNum).padStart(2, '0')}
                </span>
                <span className="font-bold text-[#1B7A5E] tabular-nums">
                  {port.displayScore}% FIT
                </span>
              </div>

              <div>
                <h3 className="font-serif font-bold text-xl sm:text-2xl tracking-tight text-[#09384E]">
                  {port.portName}
                </h3>
                <div className="font-mono text-xs text-[#53717F] mt-0.5 tabular-nums">
                  {port.timing}
                </div>
              </div>

              <p className="text-sm text-[#2D4E5E] leading-relaxed">
                {port.highlight}
              </p>

              <div className="font-mono text-[11px] text-[#1B576E] pt-1">
                {port.comfortVibe}
              </div>

              {selectedIds.length > 1 && (
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#8C6B2C]">
                  MATCHED: {port.matchedPersonas.join(' + ')}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#E5E7D8] flex items-center justify-between gap-3">
              <Link
                href={`/ports/${port.slug}`}
                className="text-xs font-medium text-[#1B576E] hover:text-[#D84F29] underline decoration-[#C39F58] underline-offset-4 inline-flex items-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 rounded"
              >
                <span>Open Dossier</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
              <Link
                href={`/join?port=${port.slug}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-2 text-xs font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
              >
                <span>Reserve Spot</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Section-Level Pacing & Atlas Action Bar */}
      <div className="rounded-2xl border border-[#D4D7C5] bg-[#E3F0F0] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] tabular-nums">
            {selectedIds.length}{' '}
            {selectedIds.length === 1 ? 'PERSONA' : 'PERSONAS'} ACTIVE
          </p>
          <p className="text-sm text-[#09384E]">
            Carry your selected vibes into the route modeler to test Go Slow /
            Go Fast anchor stays against seasonal storm gates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {whaleChaserSelected && (
            <Link
              href="/whales"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full border border-[#D4D7C5] bg-[#FAFBF4] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] hover:bg-[#F2F4E7] hover:border-[#1B576E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
            >
              <Waves className="h-3.5 w-3.5 text-[#1B576E]" aria-hidden="true" />
              <span>Explore Whales of the Voyage Atlas</span>
            </Link>
          )}
          <Link
            href={modelerHref}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] hover:bg-[#BD3F1D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
          >
            <span>Simulate Go Slow / Go Fast Pace in Voyage Modeler</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

