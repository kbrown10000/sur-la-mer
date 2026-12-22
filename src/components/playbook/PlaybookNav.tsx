'use client';

import React from 'react';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import {
  CloudLightning,
  Ship,
  Waves,
  Globe2,
  Luggage,
  Compass,
} from 'lucide-react';

interface PlaybookNavProps {
  activeId: string;
  onSelect: (id: string) => void;
}

const PLAYBOOK_ICONS: Record<string, React.ReactNode> = {
  'hurricane-avoidance': <CloudLightning className="w-5 h-5" />,
  'panama-canal': <Ship className="w-5 h-5" />,
  'iberian-orca': <Waves className="w-5 h-5" />,
  'customs-schengen': <Globe2 className="w-5 h-5" />,
  'family-guest-guide': <Luggage className="w-5 h-5" />,
};

export function PlaybookNav({ activeId, onSelect }: PlaybookNavProps) {
  return (
    <div
      role="tablist"
      aria-label="Bluewater Playbooks"
      className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-2.5 shadow-sm"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
        {BLUEWATER_PLAYBOOKS.map((pb) => {
          const isActive = activeId === pb.id;
          const icon = PLAYBOOK_ICONS[pb.id] || <Compass className="w-5 h-5" />;

          return (
            <button
              key={pb.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(pb.id)}
              className={`text-left p-3.5 rounded-xl border transition-colors flex items-center gap-3 ${
                isActive
                  ? 'bg-[#09384E] border-[#09384E] text-[#F2F4E7] shadow-sm'
                  : 'bg-[#F2F4E7] border-[#D4D7C5] text-[#09384E] hover:bg-[#E3F0F0] hover:border-[#1B576E]'
              }`}
            >
              <div
                className={`p-2 rounded-lg shrink-0 ${
                  isActive
                    ? 'bg-[#062535] text-[#C39F58]'
                    : 'bg-[#FAFBF4] text-[#1B576E] border border-[#D4D7C5]'
                }`}
              >
                {icon}
              </div>
              <div className="min-w-0">
                <div
                  className={`font-mono text-[10px] uppercase font-bold tracking-wider truncate ${
                    isActive ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
                  }`}
                >
                  {pb.category}
                </div>
                <div
                  className={`text-xs font-bold line-clamp-1 mt-0.5 ${
                    isActive ? 'text-white' : 'text-[#09384E]'
                  }`}
                >
                  {pb.title}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
