'use client';

import React, { useState } from 'react';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  CheckCircle2,
  XCircle,
  Shield,
  Pill,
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
  {
    id: 'hard-suitcases',
    name: 'Hard-Sided Rolling Suitcases',
    category: 'forbidden',
    description:
      'BANNED — Stiff luggage cannot stow into yacht lockers and scuffs varnished teak. Soft collapsible duffels only.',
    prohibited: true,
  },
  {
    id: 'aerosol-spray',
    name: 'Aerosol Spray Sunscreen',
    category: 'forbidden',
    description:
      'BANNED — Drift leaves a dangerously slick film across wet teak decks and gelcoat. Bring lotion mineral zinc.',
    prohibited: true,
  },
  {
    id: 'black-shoes',
    name: 'Black-Soled Street Shoes',
    category: 'forbidden',
    description:
      'BANNED — Black rubber marks white gelcoat. Bring white non-marking boat shoes or go barefoot on deck.',
    prohibited: true,
  },
  {
    id: 'high-wattage',
    name: 'Hair Dryers / Curling Irons',
    category: 'forbidden',
    description:
      'BANNED — 1800W heating coils trip yacht inverters and drain lithium banks. Embrace salt-air waves!',
    prohibited: true,
  },
  {
    id: 'soft-duffel',
    name: 'Collapsible Soft Duffel (e.g. Patagonia 60L)',
    category: 'clothing',
    description: 'Folds completely flat to stow effortlessly under cabin berths.',
  },
  {
    id: 'polarized-shades',
    name: 'Polarized Sunglasses + Retainer Strap',
    category: 'clothing',
    description: 'Cuts ocean glare so you spot coral heads, reefs, and bow-riding dolphins.',
  },
  {
    id: 'sun-hoodies',
    name: '2–3× UPF 50+ Sun Hoodies',
    category: 'clothing',
    description: 'Breathable long-sleeve protection for bright trade-wind helm watches.',
  },
  {
    id: 'foul-weather',
    name: 'Breathable Waterproof Shell / Foulies',
    category: 'clothing',
    description: 'Lightweight waterproof jacket for ocean spray, cool night watches, and squalls.',
  },
  {
    id: 'boat-shoes',
    name: 'Non-Marking Deck Shoes / Sandals',
    category: 'clothing',
    description: 'Siped rubber soles (Sperry, Xtratuf, Astral) for rock-solid wet deck grip.',
  },
  {
    id: 'scop-patch',
    name: 'Transderm Scōp (Scopolamine) Patches',
    category: 'medical',
    description: 'Apply 4 hours before casting off lines for 72-hour motion-sickness immunity.',
  },
  {
    id: 'meclizine-chews',
    name: 'Chewable Meclizine (Bonine) & Ginger',
    category: 'medical',
    description: 'Non-drowsy relief for active watchstanders during the first 24 hours at sea.',
  },
  {
    id: 'mineral-zinc',
    name: 'Reef-Safe Mineral Zinc Sunscreen (SPF 30–50)',
    category: 'medical',
    description: 'Coral-safe for San Blas & Exumas reefs without staining decks.',
  },
  {
    id: 'red-headlamp',
    name: 'Waterproof Headlamp with Red LED Mode',
    category: 'safety',
    description: 'Protects night vision on dark cockpit watches; white light is off-limits at night.',
  },
  {
    id: 'dry-phone-pouch',
    name: 'Floating Waterproof Phone Lanyard',
    category: 'tech',
    description: 'Snap bowsprit dolphin photos and dinghy runs without losing your phone.',
  },
  {
    id: 'starlink-device',
    name: 'Smartphone / Laptop / Kindle',
    category: 'tech',
    description: '50–150 Mbps Starlink Maritime Wi-Fi active from anchorage to mid-ocean.',
  },
];

export function PackingChecklist() {
  const playbook = BLUEWATER_PLAYBOOKS.find((p) => p.id === 'family-guest-guide')!;
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<
    'all' | 'clothing' | 'medical' | 'safety' | 'tech' | 'forbidden'
  >('all');

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const resetAll = () => setCheckedIds({});

  const packableItems = PACKING_ITEMS.filter((item) => !item.prohibited);
  const packedCount = packableItems.filter((item) => checkedIds[item.id]).length;
  const progressPercent = Math.round((packedCount / packableItems.length) * 100);

  const displayedItems =
    activeTab === 'all'
      ? PACKING_ITEMS
      : PACKING_ITEMS.filter((item) => item.category === activeTab);

  return (
    <div className="space-y-8">
      {/* Header & Progress */}
      <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
          GUEST ONBOARDING &amp; DUFFEL MANIFEST
        </p>
        <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
          FAMILY &amp; CREW PACKING MASTER GUIDE
        </h2>
        <p className="text-[#2D4E5E] text-sm lg:text-base mt-2.5 leading-relaxed max-w-4xl">
          {playbook.summary}
        </p>

        <div className="mt-6 bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
            <div className="text-xs font-bold text-[#09384E] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1B7A5E]" />
              <span>
                Duffel Readiness: {packedCount} of {packableItems.length} Essentials Packed
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-bold text-[#1B576E] tabular-nums">
                {progressPercent}% Ready
              </span>
              <button
                onClick={resetAll}
                className="text-xs text-[#53717F] hover:text-[#09384E] flex items-center gap-1 font-semibold"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
          </div>

          <div className="w-full bg-[#FAFBF4] h-2.5 rounded-full overflow-hidden border border-[#CBE3E6]">
            <div
              className="bg-[#1B7A5E] h-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: 'All Items' },
            { id: 'clothing', label: 'Apparel & Duffel' },
            { id: 'medical', label: 'Seasickness & Sun' },
            { id: 'safety', label: 'Night Watch & Safety' },
            { id: 'tech', label: 'Tech & Starlink' },
            { id: 'forbidden', label: 'Leave at Home (Banned)' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors border ${
              activeTab === tab.id
                ? tab.id === 'forbidden'
                  ? 'bg-[#D84F29] text-white border-[#D84F29]'
                  : 'bg-[#09384E] text-[#F2F4E7] border-[#09384E]'
                : 'bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0] border-[#D4D7C5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Items Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {displayedItems.map((item) => {
          const isChecked = checkedIds[item.id];
          const isForbidden = item.prohibited;

          return (
            <button
              type="button"
              key={item.id}
              onClick={() => !isForbidden && toggleItem(item.id)}
              className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between ${
                isForbidden
                  ? 'bg-[#D84F29]/8 border-[#D84F29]/35 cursor-default'
                  : isChecked
                  ? 'bg-[#1B7A5E]/10 border-[#1B7A5E]/40'
                  : 'bg-[#FAFBF4] border-[#D4D7C5] hover:border-[#1B576E] cursor-pointer'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <h4
                    className={`text-sm font-bold ${
                      isForbidden
                        ? 'text-[#BD3F1D]'
                        : isChecked
                        ? 'text-[#1B7A5E]'
                        : 'text-[#09384E]'
                    }`}
                  >
                    {item.name}
                  </h4>
                  {isForbidden ? (
                    <XCircle className="w-5 h-5 text-[#D84F29] shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        isChecked ? 'text-[#1B7A5E]' : 'text-[#9CBBC4]'
                      }`}
                    />
                  )}
                </div>
                <p className="text-xs text-[#2D4E5E] leading-relaxed">{item.description}</p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-[#D4D7C5] flex items-center justify-between font-mono text-[10px]">
                <span
                  className={`uppercase font-bold ${
                    isForbidden ? 'text-[#BD3F1D]' : 'text-[#8C6B2C]'
                  }`}
                >
                  {isForbidden ? 'STRICTLY PROHIBITED' : item.category}
                </span>
                <span className="text-[#53717F]">
                  {isForbidden ? 'Leave ashore' : isChecked ? 'Packed' : 'Click to pack'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Safety & Seasickness Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
          <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-3 flex items-center gap-2">
            <Pill className="w-5 h-5 text-[#8C6B2C]" />
            <span>The 4-Step Zero-Seasickness Rule</span>
          </h3>
          <ol className="space-y-2.5 text-xs text-[#2D4E5E] list-decimal list-inside leading-relaxed">
            <li>
              <strong className="text-[#09384E]">Pre-medicate early:</strong> Apply a Scopolamine patch 4 hours before casting off (or Bonine 1 hour prior).
            </li>
            <li>
              <strong className="text-[#09384E]">Stay topside in fresh air:</strong> Keep eyes on the open horizon from the cockpit rather than going below.
            </li>
            <li>
              <strong className="text-[#09384E]">Take the helm:</strong> Steering syncs your eyes and inner-ear balance within minutes.
            </li>
            <li>
              <strong className="text-[#09384E]">Hydrate with electrolytes:</strong> Sip cold water with Nuun tabs alongside plain crackers and ginger chews.
            </li>
          </ol>
        </div>

        <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 shadow-sm">
          <h3 className="font-display text-2xl tracking-[0.04em] text-[#09384E] uppercase mb-3 flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#1B7A5E]" />
            <span>Offshore Harness &amp; Jackline Rules</span>
          </h3>
          <ul className="space-y-2.5 text-xs text-[#2D4E5E] leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1B7A5E] shrink-0 mt-0.5" />
              <span>
                Spinlock Deckvest 6D hydrostatic inflatable PFDs with integrated safety tethers provided for every person aboard.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1B7A5E] shrink-0 mt-0.5" />
              <span>
                Clip tethers into deck jacklines whenever leaving the cockpit after sunset or in winds above 20 knots.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1B7A5E] shrink-0 mt-0.5" />
              <span>
                One hand for yourself, one hand for the ship at all times while moving forward on deck.
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
