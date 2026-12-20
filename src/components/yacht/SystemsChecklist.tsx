'use client';

import React, { useState } from 'react';
import { SYSTEMS_CHECKLIST, JEANNEAU_49_SPECS } from '@/data/yacht-specs';
import {
  ShieldCheck,
  Zap,
  Radio,
  LifeBuoy,
  Wrench,
  Compass,
  CheckCircle2,
  Clock,
  Layers,
  Sparkles,
} from 'lucide-react';

const STATUS_CONFIG = {
  nominal: { label: 'Nominal Condition', color: 'bg-emerald-950 text-emerald-400 border-emerald-800' },
  ready: { label: 'Offshore Ready', color: 'bg-sky-950 text-sky-400 border-sky-800' },
  redundant: { label: 'Dual Redundant', color: 'bg-amber-950 text-amber-400 border-amber-800' },
};

const SYSTEM_ICONS: Record<string, React.ReactNode> = {
  'sys-sails': <Compass className="w-5 h-5 text-cyan-400" />,
  'sys-engine': <Wrench className="w-5 h-5 text-amber-400" />,
  'sys-water': <Layers className="w-5 h-5 text-sky-400" />,
  'sys-power': <Zap className="w-5 h-5 text-yellow-400" />,
  'sys-comms': <Radio className="w-5 h-5 text-indigo-400" />,
  'sys-safety': <LifeBuoy className="w-5 h-5 text-rose-400" />,
};

export function SystemsChecklist() {
  const [activeFilter, setActiveFilter] = useState<'all' | 'nominal' | 'ready' | 'redundant'>('all');
  const [checkedSpares, setCheckedSpares] = useState<Record<string, boolean>>({});

  const toggleSpare = (spareName: string) => {
    setCheckedSpares(prev => ({
      ...prev,
      [spareName]: !prev[spareName]
    }));
  };

  const filteredSystems = activeFilter === 'all'
    ? SYSTEMS_CHECKLIST
    : SYSTEMS_CHECKLIST.filter(s => s.status === activeFilter);

  return (
    <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-2xl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-[#1e3a54]">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>Passage Readiness & Spares Inventory</span>
          </div>
          <h2 className="text-2xl font-bold text-white">Bluewater Systems & Redundancy Checklist</h2>
          <p className="text-slate-400 text-sm mt-1">
            Every critical onboard system on S/V Sur La Mer is backed by spares, redundant power circuits, and preventive service routines.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: 'All Systems' },
            { id: 'nominal', label: 'Nominal' },
            { id: 'ready', label: 'Offshore Ready' },
            { id: 'redundant', label: 'Dual Redundant' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeFilter === tab.id
                  ? 'bg-cyan-500 text-[#081726] font-semibold'
                  : 'bg-[#0e2a47] text-slate-300 hover:bg-[#18395e] border border-[#1e3a54]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* High-Level Vessel Capability Summary Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        <div className="bg-[#081726] p-3.5 rounded-xl border border-[#182b3d]">
          <div className="text-[10px] text-slate-400 uppercase font-semibold">Energy Independence</div>
          <div className="text-lg font-bold text-white mt-1">800W Solar / 600Ah LiFePO4</div>
          <div className="text-[10px] text-emerald-400 mt-0.5">Zero generator needed</div>
        </div>
        <div className="bg-[#081726] p-3.5 rounded-xl border border-[#182b3d]">
          <div className="text-[10px] text-slate-400 uppercase font-semibold">Fresh Water Generation</div>
          <div className="text-lg font-bold text-white mt-1">700L + 60 L/hr RO</div>
          <div className="text-[10px] text-sky-400 mt-0.5">Rainman 12V reverse osmosis</div>
        </div>
        <div className="bg-[#081726] p-3.5 rounded-xl border border-[#182b3d]">
          <div className="text-[10px] text-slate-400 uppercase font-semibold">Offshore Communications</div>
          <div className="text-lg font-bold text-white mt-1">Starlink + Iridium GO!</div>
          <div className="text-[10px] text-indigo-400 mt-0.5">50-150 Mbps Wi-Fi worldwide</div>
        </div>
        <div className="bg-[#081726] p-3.5 rounded-xl border border-[#182b3d]">
          <div className="text-[10px] text-slate-400 uppercase font-semibold">Heavy Weather Defense</div>
          <div className="text-lg font-bold text-white mt-1">Jordan Drogue + 8p Raft</div>
          <div className="text-[10px] text-rose-400 mt-0.5">Hydrostatic Viking SOLAS A</div>
        </div>
      </div>

      {/* Systems Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredSystems.map((item) => {
          const statusInfo = STATUS_CONFIG[item.status];
          const icon = SYSTEM_ICONS[item.id] || <Wrench className="w-5 h-5 text-cyan-400" />;

          return (
            <div
              key={item.id}
              className="bg-[#081726] border border-[#182b3d] hover:border-cyan-500/40 rounded-xl p-5 flex flex-col justify-between transition-all duration-300 hover:shadow-lg"
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-[#0e2a47] rounded-lg border border-[#1e3a54]">
                      {icon}
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-sm">{item.system}</h3>
                      <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span>{item.serviceInterval}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border uppercase shrink-0 ${statusInfo.color}`}>
                    {item.status}
                  </span>
                </div>

                {/* Specification */}
                <p className="text-slate-300 text-xs leading-relaxed mb-4 bg-[#0b2239]/60 p-3 rounded-lg border border-[#182b3d]">
                  {item.specification}
                </p>
              </div>

              {/* Spares Carried */}
              <div className="pt-3 border-t border-[#182b3d]">
                <div className="text-[11px] font-semibold text-cyan-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Critical Spares Carried Aboard:</span>
                  <span className="text-[10px] text-slate-500 font-normal">Click to verify</span>
                </div>
                <div className="space-y-1.5">
                  {item.sparesCarried.map((spare, idx) => {
                    const isChecked = checkedSpares[spare];
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleSpare(spare)}
                        className={`flex items-start gap-2 p-1.5 rounded cursor-pointer transition-colors text-xs ${
                          isChecked
                            ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-800/50'
                            : 'hover:bg-[#0e2a47] text-slate-300'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                            isChecked ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        />
                        <span className="line-clamp-1">{spare}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
