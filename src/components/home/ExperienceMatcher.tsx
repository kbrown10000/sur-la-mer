'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Compass, Palmtree, Music, Wifi, ArrowRight } from 'lucide-react';

interface ExperienceCategory {
  id: string;
  title: string;
  badge: string;
  tagline: string;
  iconKey: 'salt' | 'island' | 'fiesta' | 'nomad';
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
    badge: 'Serious Ocean Miles',
    iconKey: 'salt',
    tagline: 'True bluewater watch-standing, downwind trade-wind surfing, and open-ocean milestones.',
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
        highlight: 'The 1,850 NM bluewater badge of honor riding the Azores High westerly train.',
        comfortVibe: '11-day passage • Peter Café Sport • Seawall mural tradition',
      },
      {
        slug: 'gibraltar',
        portName: 'Gibraltar & The Strait',
        legNum: 10,
        timing: 'Early June 2028',
        matchScore: 94,
        highlight: '1,030 NM passage rounding Cape St. Vincent and riding the tidal flood into the Med.',
        comfortVibe: 'Pillars of Hercules • Flood tide boost • Rock harbor',
      },
    ],
  },
  {
    id: 'island_hopping',
    title: 'Tropical Island Hopping',
    badge: 'Warm Water & Sandbars',
    iconKey: 'island',
    tagline: 'Shallow turquoise lagoons, private palm islets, reef snorkeling, and flat anchorages.',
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
        highlight: 'Pine-fringed turquoise caletas, Cabrera Archipelago National Park, and warm summer sails.',
        comfortVibe: 'Cala Macarella • Tapas ashore • Gentle summer breezes',
      },
    ],
  },
  {
    id: 'harbor_party',
    title: 'Harbor Fiestas & Culture',
    badge: 'Festivals, Wine & Food',
    iconKey: 'fiesta',
    tagline: 'Seasonal regattas, local seafood feasts, historic stone harbors, and cliffside dining.',
    recommendedPorts: [
      {
        slug: 'amalfi-italy',
        portName: 'Capri & Amalfi Coast, Italy',
        legNum: 12,
        timing: 'Jul–Aug 2028',
        matchScore: 100,
        highlight: 'The grand finale: sunset Prosecco under Capri Faraglioni and Positano cliffside dinners.',
        comfortVibe: 'World-class dining • Limoncello • Ravello Concerts',
      },
      {
        slug: 'zihuatanejo',
        portName: 'Zihuatanejo, Mexico',
        legNum: 3,
        timing: 'Late Nov–Dec 2027',
        matchScore: 95,
        highlight: 'Playa La Ropa beachfront dining, live guitar nights, and warm tropical harbor evenings.',
        comfortVibe: 'Gentle surf • Palm beach bars • Mexican hospitality',
      },
      {
        slug: 'bermuda',
        portName: 'St. George’s, Bermuda',
        legNum: 8,
        timing: 'Late Apr–May 10, 2028',
        matchScore: 92,
        highlight: 'Bermuda Peppercorn ceremony, historic harbor pubs, Dark ’n Stormies, and pink sand.',
        comfortVibe: 'Town Cut history • Swizzle Inn • Classic yachting clubs',
      },
    ],
  },
  {
    id: 'remote_work',
    title: 'Remote Work & Digital Nomad',
    badge: 'Starlink Gen 3 Onboard',
    iconKey: 'nomad',
    tagline: 'High-speed maritime satellite Wi-Fi, calm bays, direct airports, and a dedicated nav desk.',
    recommendedPorts: [
      {
        slug: 'costa-rica',
        portName: 'Costa Rica (Golfo Dulce)',
        legNum: 4,
        timing: 'Jan 2028',
        matchScore: 96,
        highlight: 'Glass-calm fjord anchoring in Golfito with 100 Mbps Starlink surrounded by rainforest.',
        comfortVibe: 'Calm work days • Monkeys in canopy • Eco-lodge coffee',
      },
      {
        slug: 'grand-cayman',
        portName: 'George Town, Grand Cayman',
        legNum: 6,
        timing: 'Early Mar 2028',
        matchScore: 94,
        highlight: 'Seven Mile Beach cafes, duty-free provisioning, and effortless US direct flights.',
        comfortVibe: 'Direct flights to Miami • Modern infrastructure • Clear reefs',
      },
      {
        slug: 'santa-barbara',
        portName: 'Santa Barbara, California',
        legNum: 1,
        timing: 'Late Oct 2027',
        matchScore: 95,
        highlight: 'Launch pad with full shore power, marina Wi-Fi, and easy Channel Islands shakedown.',
        comfortVibe: 'American Riviera • Local airport (SBA) • Shakedown comfort',
      },
    ],
  },
];

function CategoryIcon({ iconKey, active }: { iconKey: ExperienceCategory['iconKey']; active: boolean }) {
  const cls = `h-5 w-5 ${active ? 'text-[#C39F58]' : 'text-[#1B576E]'}`;
  if (iconKey === 'salt') return <Compass className={cls} />;
  if (iconKey === 'island') return <Palmtree className={cls} />;
  if (iconKey === 'fiesta') return <Music className={cls} />;
  return <Wifi className={cls} />;
}

export default function ExperienceMatcher() {
  const [selectedCatId, setSelectedCatId] = useState<string>('offshore_salt');
  const activeCategory = CATEGORIES.find((c) => c.id === selectedCatId) || CATEGORIES[0];

  return (
    <section className="space-y-6">
      <div className="border-b border-[#C9CDBB] pb-5">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] mb-1.5">
          EXPERIENCE MATCHER &bull; PICK YOUR VIBE
        </p>
        <h2 className="font-serif font-bold text-3xl sm:text-4xl tracking-tight text-[#09384E] leading-tight">
          WHICH LEG FITS YOUR DREAM ADVENTURE?
        </h2>
        <p className="text-sm sm:text-base text-[#2D4E5E] mt-2 max-w-2xl">
          Tap a travel style below to surface your top 3 milestones&mdash;from 1,850-mile transatlantic night watches to boutique harbor rendezvous with waterfront hotels and local festivals.
        </p>
      </div>

      {/* Category Selector Strip — compact 2x2 touch grid on mobile, 4-col on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {CATEGORIES.map((cat) => {
          const isSelected = cat.id === selectedCatId;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCatId(cat.id)}
              aria-pressed={isSelected}
              className={`rounded-xl border p-3 sm:p-4 text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C39F58] focus-visible:ring-offset-2 ${
                isSelected
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-md'
                  : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#09384E] hover:border-[#987B48]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <CategoryIcon iconKey={cat.iconKey} active={isSelected} />
                <span
                  className={`hidden sm:inline font-mono text-[10px] font-bold uppercase tracking-wider ${
                    isSelected ? 'text-[#C39F58]' : 'text-[#53717F]'
                  }`}
                >
                  {cat.badge}
                </span>
              </div>
              <div className="mt-2 sm:mt-3 text-xs sm:text-base font-bold leading-snug">{cat.title}</div>
            </button>
          );
        })}
      </div>

      {/* Active Category Recommended Milestones */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {activeCategory.recommendedPorts.map((port) => (
          <div
            key={port.slug}
            className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-[#987B48] transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="font-bold text-[#8C6B2C]">
                  MILESTONE {String(port.legNum).padStart(2, '0')}
                </span>
                <span className="font-bold text-[#1B7A5E] tabular-nums">
                  {port.matchScore}% FIT
                </span>
              </div>

              <div>
                <h3 className="font-serif font-bold text-xl sm:text-2xl tracking-tight text-[#09384E]">
                  {port.portName}
                </h3>
                <div className="font-mono text-xs text-[#53717F] mt-0.5">{port.timing}</div>
              </div>

              <p className="text-sm text-[#2D4E5E] leading-relaxed">{port.highlight}</p>

              <div className="font-mono text-[11px] text-[#1B576E] pt-1">
                {port.comfortVibe}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5E7D8] flex items-center justify-between gap-3">
              <Link
                href={`/ports/${port.slug}`}
                className="text-xs font-medium text-[#1B576E] hover:text-[#D84F29] underline decoration-[#C39F58] underline-offset-4 inline-flex items-center gap-1 transition-colors"
              >
                <span>Open Dossier</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
              <Link
                href={`/join?port=${port.slug}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-1.5 text-xs font-bold text-[#FAFBF4] hover:bg-[#BD3F1D] shadow-sm transition-colors"
              >
                <span>Reserve Spot</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
