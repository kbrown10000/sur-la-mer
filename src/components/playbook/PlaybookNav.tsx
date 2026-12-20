'use client';

import React from 'react';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';

interface PlaybookNavProps {
  activeId: string;
  onSelect: (id: string) => void;
}

export function PlaybookNav({ activeId, onSelect }: PlaybookNavProps) {
  return (
    <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-3 shadow-xl">
      <div className="flex md:flex-col gap-2 overflow-x-auto no-scrollbar">
        {BLUEWATER_PLAYBOOKS.map((pb) => {
          const isActive = activeId === pb.id;

          return (
            <button
              key={pb.id}
              onClick={() => onSelect(pb.id)}
              className={`text-left p-3.5 rounded-xl border transition-all shrink-0 md:shrink flex items-center justify-between min-w-[220px] md:min-w-0 ${
                isActive
                  ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-lg ring-1 ring-cyan-400/40'
                  : 'bg-[#081726]/60 border-[#1e3a54] text-slate-300 hover:bg-[#0e2a47] hover:border-slate-500'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl select-none" role="img" aria-hidden="true">
                  {pb.icon}
                </span>
                <div>
                  <div className="text-[10px] uppercase font-bold text-cyan-400 tracking-wider">
                    {pb.category}
                  </div>
                  <div className="text-xs lg:text-sm font-bold text-white line-clamp-1">
                    {pb.title}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
