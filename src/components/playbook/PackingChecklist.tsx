'use client';

import React, { useState } from 'react';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  Luggage,
  CheckCircle2,
  XCircle,
  Sparkles,
  Wifi,
  Shield,
  Pill,
  Sun,
  Shirt,
  RotateCcw,
} from 'lucide-react';

interface ChecklistItem {
  id: string;
  name: string;
  category: 'clothing' | 'medical' | 'safety' | 'tech' | 'forbidden';
  description: string;
  prohibited?: boolean;
}

const PACKING_ITEMS: ChecklistItem[] = [
  // Forbidden / Do Not Bring
  {
    id: 'hard-suitcases',
    name: 'Hard-Sided Rolling Suitcases',
    category: 'forbidden',
    description: 'BANNED! Stiff luggage cannot bend into yacht lockers and destroys varnished teak cabins. Soft collapsible duffels only.',
    prohibited: true,
  },
  {
    id: 'aerosol-spray',
    name: 'Aerosol Spray Sunscreen',
    category: 'forbidden',
    description: 'BANNED! Spray drifts in the wind and leaves a dangerous, slippery grease film over teak decks and gelcoat. Use lotion zinc.',
    prohibited: true,
  },
  {
    id: 'black-shoes',
    name: 'Black-Soled Street Shoes',
    category: 'forbidden',
    description: 'BANNED! Black rubber leaves indelible scuff marks on white deck gelcoat. White non-marking boat shoes or bare feet only.',
    prohibited: true,
  },
  {
    id: 'high-wattage',
    name: 'Hair Dryers / Curling Irons',
    category: 'forbidden',
    description: 'BANNED! 1800W heating coils quickly trip yacht inverters and deplete lithium banks. Embrace the natural sea salt hair!',
    prohibited: true,
  },

  // Clothing & Gear
  {
    id: 'soft-duffel',
    name: 'Collapsible Soft Duffel (e.g. Patagonia Black Hole 60L)',
    category: 'clothing',
    description: 'Folds completely flat to slide under cabin mattress or into bilge storage.',
  },
  {
    id: 'polarized-shades',
    name: 'Polarized Sunglasses with Floating Retainer Strap',
    category: 'clothing',
    description: 'Essential for seeing through surface water glare to spot coral reefs and dolphins.',
  },
  {
    id: 'sun-hoodies',
    name: '2-3x UPF 50+ Sun Protection Hoodies',
    category: 'clothing',
    description: 'Long-sleeve lightweight technical fabric; saves your neck and ears on 8-hour helm watches.',
  },
  {
    id: 'foul-weather',
    name: 'Lightweight Breathable Waterproof Shell / Windbreaker',
    category: 'clothing',
    description: 'Gore-Tex or similar jacket for ocean spray, night watch chill, and tropical squalls.',
  },
  {
    id: 'boat-shoes',
    name: 'Grippy Non-Marking Deck Shoes / Sandals',
    category: 'clothing',
    description: 'Sperry, Xtratuf, or Astral with siped rubber outsoles for wet teak traction.',
  },

  // Medical & Seasickness
  {
    id: 'scop-patch',
    name: 'Transderm Scōp (Scopolamine) Patches',
    category: 'medical',
    description: 'Apply behind ear 4 hours prior to departure; 72-hour continuous motion sickness immunity.',
  },
  {
    id: 'meclizine-chews',
    name: 'Chewable Meclizine (Bonine) & Real Ginger Candies',
    category: 'medical',
    description: 'Non-drowsy over-the-counter seasickness chewables for active watchstanders.',
  },
  {
    id: 'mineral-zinc',
    name: 'Reef-Safe Mineral Zinc Sunscreen (SPF 30-50)',
    category: 'medical',
    description: 'Eco-safe for Caribbean coral reefs, does not stain boat gelcoat.',
  },

  // Safety & Electronics
  {
    id: 'red-headlamp',
    name: 'Waterproof Headlamp with Red Night-Vision LED',
    category: 'safety',
    description: 'Preserves night vision on cockpit watch; white light is strictly forbidden on night helm.',
  },
  {
    id: 'dry-phone-pouch',
    name: 'Floating Waterproof Phone Lanyard Pouch',
    category: 'tech',
    description: 'For snapping bow dolphin photos without fear of ocean drops.',
  },
  {
    id: 'starlink-device',
    name: 'Personal Smartphone / Laptop / Kindle',
    category: 'tech',
    description: 'Full 50-150 Mbps Wi-Fi onboard via Starlink Gen 3 maritime dish.',
  },
];

export function PackingChecklist() {
  const playbook = BLUEWATER_PLAYBOOKS.find(p => p.id === 'family-guest-guide')!;
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'all' | 'clothing' | 'medical' | 'safety' | 'tech' | 'forbidden'>('all');

  const toggleItem = (id: string) => {
    setCheckedIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const resetAll = () => {
    setCheckedIds({});
  };

  const packableItems = PACKING_ITEMS.filter(item => !item.prohibited);
  const packedCount = packableItems.filter(item => checkedIds[item.id]).length;
  const progressPercent = Math.round((packedCount / packableItems.length) * 100);

  const displayedItems = activeTab === 'all'
    ? PACKING_ITEMS
    : PACKING_ITEMS.filter(item => item.category === activeTab);

  return (
    <div className="space-y-8">
      {/* Hero Overview */}
      <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-xl">
        <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-2">
          <Luggage className="w-4 h-4 text-cyan-400" />
          <span>Guest Onboarding & Passage Packing</span>
        </div>
        <h2 className="text-2xl lg:text-3xl font-extrabold text-white">
          Family & Visiting Crew Packing Master Guide
        </h2>
        <p className="text-slate-300 text-sm lg:text-base mt-2 leading-relaxed max-w-4xl">
          {playbook.summary}
        </p>

        {/* Progress Tracker */}
        <div className="mt-6 pt-6 border-t border-[#1e3a54] bg-[#081726] p-4 rounded-xl border border-[#182b3d]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Duffel Packing Readiness: {packedCount} of {packableItems.length} Essentials Packed</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-cyan-400">{progressPercent}% Ready</span>
              <button
                onClick={resetAll}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 hover:underline ml-2"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
          </div>

          <div className="w-full bg-[#0b2239] h-2.5 rounded-full overflow-hidden border border-[#1e3a54]">
            <div
              className="bg-gradient-to-r from-cyan-400 to-emerald-400 h-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'All Items' },
          { id: 'clothing', label: 'Apparel & Duffel' },
          { id: 'medical', label: 'Seasickness & Sun' },
          { id: 'safety', label: 'Night Watch & Safety' },
          { id: 'tech', label: 'Electronics & Starlink' },
          { id: 'forbidden', label: 'DO NOT BRING (Banned)' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === tab.id
                ? tab.id === 'forbidden'
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                  : 'bg-cyan-500 text-[#081726] shadow-md shadow-cyan-500/20'
                : 'bg-[#0b2239] text-slate-300 hover:bg-[#18395e] border border-[#1e3a54]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Checklist Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {displayedItems.map((item) => {
          const isChecked = checkedIds[item.id];
          const isForbidden = item.prohibited;

          return (
            <div
              key={item.id}
              onClick={() => toggleItem(item.id)}
              className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                isForbidden
                  ? 'bg-rose-950/20 border-rose-800/60 hover:bg-rose-950/30'
                  : isChecked
                  ? 'bg-emerald-950/30 border-emerald-700/60 text-white'
                  : 'bg-[#0b2239] border-[#182b3d] hover:border-cyan-500/40 text-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <h4 className={`text-sm font-bold ${isForbidden ? 'text-rose-400' : isChecked ? 'text-emerald-300' : 'text-white'}`}>
                    {item.name}
                  </h4>
                  {isForbidden ? (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        isChecked ? 'text-emerald-400 fill-emerald-400/20' : 'text-slate-500'
                      }`}
                    />
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>
              </div>

              <div className="mt-3 pt-2 border-t border-[#182b3d] flex items-center justify-between text-[10px]">
                <span className={`uppercase font-bold ${isForbidden ? 'text-rose-400' : 'text-cyan-400'}`}>
                  {isForbidden ? 'STRICTLY PROHIBITED' : item.category}
                </span>
                <span className="text-slate-400">
                  {isForbidden ? 'Leave at home' : isChecked ? 'Packed in duffel' : 'Click to check'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Safety & Seasickness Protocol Callouts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
            <Pill className="w-5 h-5 text-amber-400" />
            <span>The 4-Step "Zero Seasickness" Rule</span>
          </h3>
          <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
            <li><strong className="text-white">Pre-medicate early:</strong> Put on the Scopolamine patch 4 hours before casting off lines (or take Bonine 1 hr before).</li>
            <li><strong className="text-white">Stay outside in fresh air:</strong> Do not go down into cabins during rough seas. Sit in the cockpit facing the horizon.</li>
            <li><strong className="text-white">Take the helm:</strong> Steering the yacht immediately synchronizes your eyes and inner-ear vestibular balance.</li>
            <li><strong className="text-white">Hydrate with electrolytes:</strong> Drink cold water with Nuun or Liquid IV tabs; eat plain saltine crackers and ginger chews.</li>
          </ol>
        </div>

        <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
            <Shield className="w-5 h-5 text-emerald-400" />
            <span>Offshore Harness & Jackline Rules</span>
          </h3>
          <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>We provide Spinlock Deckvest 6D Type V hydrostatic inflatable lifejackets with integrated safety tethers for all crew.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Tethers must be clipped into deck jacklines whenever stepping out of the cockpit at night or in winds exceeding 20 knots.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>One hand for yourself, one hand for the ship at all times while moving on deck.</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
