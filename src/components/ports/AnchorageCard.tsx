'use client';

import React, { useState } from 'react';
import { Anchorage } from '@/types/ports';
import { Anchor, ShieldCheck, Radio, MapPin, Check, Copy, Waves } from 'lucide-react';

interface AnchorageCardProps {
  anchorage: Anchorage;
  index: number;
  portSlug?: string;
}

export default function AnchorageCard({ anchorage, index, portSlug }: AnchorageCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCoords = () => {
    navigator.clipboard?.writeText(anchorage.formattedCoords);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative bg-[#0b2239]/90 border border-[#1e3a54] hover:border-sky-400/60 rounded-2xl p-5 md:p-6 transition-all duration-300 hover:shadow-xl hover:shadow-sky-950/40 flex flex-col justify-between">
      {/* Top Banner: Index, Title & Vibe Badge */}
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-sky-950 border border-sky-800/80 text-sky-400 text-xs font-mono font-bold">
              0{index + 1}
            </span>
            <h3 className="text-lg font-bold text-slate-100 group-hover:text-sky-300 transition-colors">
              {anchorage.name}
            </h3>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 whitespace-nowrap">
            {anchorage.vibeBadge}
          </span>
        </div>

        {/* Coordinates bar with copy button */}
        <div className="flex items-center justify-between text-xs font-mono text-slate-400 bg-slate-950/50 rounded-lg px-3 py-1.5 mb-4 border border-slate-800/70">
          <div className="flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">{anchorage.formattedCoords}</span>
          </div>
          <button
            onClick={handleCopyCoords}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-sky-300 transition-colors ml-2 shrink-0"
            title="Copy GPS coordinates"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        {/* Technical Anchorage Grid Badges */}
        <div className="grid grid-cols-3 gap-2 mb-4 text-xs">
          {/* Depth */}
          <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-2.5 flex flex-col items-center text-center">
            <div className="flex items-center gap-1 text-slate-400 mb-1">
              <Anchor className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[10px] uppercase font-mono tracking-wider">Depth</span>
            </div>
            <span className="text-slate-100 font-bold font-mono text-sm">
              {anchorage.depthFt} ft
            </span>
            <span className="text-[10px] text-slate-400">
              (~{(anchorage.depthFt * 0.3048).toFixed(1)}m)
            </span>
          </div>

          {/* VHF Channel */}
          <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-2.5 flex flex-col items-center text-center">
            <div className="flex items-center gap-1 text-slate-400 mb-1">
              <Radio className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-[10px] uppercase font-mono tracking-wider">VHF</span>
            </div>
            <span className="text-slate-100 font-bold font-mono text-sm truncate max-w-full">
              {anchorage.vhfChannel}
            </span>
            <span className="text-[10px] text-slate-400">Hailing / Port</span>
          </div>

          {/* Holding */}
          <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-2.5 flex flex-col items-center text-center">
            <div className="flex items-center gap-1 text-slate-400 mb-1">
              <Waves className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[10px] uppercase font-mono tracking-wider">Bottom</span>
            </div>
            <span className="text-slate-100 font-bold text-xs truncate max-w-full" title={anchorage.holding}>
              {anchorage.holding.split(' ')[0]}
            </span>
            <span className="text-[10px] text-slate-400">Tackle set</span>
          </div>
        </div>

        {/* Shelter & Holding Descriptions */}
        <div className="space-y-2 mb-4 text-xs">
          <div className="flex items-start gap-2 text-slate-300 bg-sky-950/30 border border-sky-900/40 rounded-xl p-2.5">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-sky-200">Protection: </span>
              <span>{anchorage.shelterQuality}</span>
            </div>
          </div>

          <div className="flex items-start gap-2 text-slate-300 bg-slate-950/40 border border-slate-800/60 rounded-xl p-2.5">
            <Anchor className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-amber-200">Holding Ground: </span>
              <span>{anchorage.holding}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Cruiser Lore & History Quote */}
      <div className="mt-2 pt-3 border-t border-slate-800/80">
        <p className="text-xs text-slate-300 italic leading-relaxed relative pl-4 border-l-2 border-amber-500/70">
          &ldquo;{anchorage.cruiserLore}&rdquo;
        </p>
      </div>
    </div>
  );
}
