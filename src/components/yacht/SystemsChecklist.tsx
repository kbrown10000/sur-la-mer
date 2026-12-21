'use client';

import React, { useState } from 'react';
import { SYSTEMS_CHECKLIST } from '@/data/yacht-specs';
import {
  Zap,
  Radio,
  LifeBuoy,
  Wrench,
  Compass,
  CheckCircle2,
  Clock,
  Layers,
} from 'lucide-react';

const STATUS_CONFIG = {
  nominal: {
    label: 'Nominal',
    color: 'bg-[#1B7A5E]/10 text-[#1B7A5E] border-[#1B7A5E]/30',
  },
  ready: {
    label: 'Offshore Ready',
    color: 'bg-[#1B576E]/10 text-[#1B576E] border-[#1B576E]/30',
  },
  redundant: {
    label: 'Dual Redundant',
    color: 'bg-[#B08B4B]/15 text-[#8C6B2C] border-[#B08B4B]/40',
  },
};

const SYSTEM_ICONS: Record<string, React.ReactNode> = {
  'sys-sails': <Compass className="w-5 h-5 text-[#1B576E]" />,
  'sys-engine': <Wrench className="w-5 h-5 text-[#8C6B2C]" />,
  'sys-water': <Layers className="w-5 h-5 text-[#1B7A5E]" />,
  'sys-power': <Zap className="w-5 h-5 text-[#8C6B2C]" />,
  'sys-comms': <Radio className="w-5 h-5 text-[#1B576E]" />,
  'sys-safety': <LifeBuoy className="w-5 h-5 text-[#D84F29]" />,
};

export function SystemsChecklist() {
  const [activeFilter, setActiveFilter] = useState<'all' | 'nominal' | 'ready' | 'redundant'>('all');
  const [checkedSpares, setCheckedSpares] = useState<Record<string, boolean>>({});

  const toggleSpare = (spareName: string) => {
    setCheckedSpares((prev) => ({
      ...prev,
      [spareName]: !prev[spareName],
    }));
  };

  const filteredSystems =
    activeFilter === 'all'
      ? SYSTEMS_CHECKLIST
      : SYSTEMS_CHECKLIST.filter((s) => s.status === activeFilter);

  return (
    <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-5 border-b border-[#D4D7C5]">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
            PASSAGE READINESS &amp; SPARES INVENTORY
          </p>
          <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
            BLUEWATER SYSTEMS &amp; REDUNDANCY
          </h2>
          <p className="text-[#2D4E5E] text-sm mt-2 max-w-2xl">
            Every critical system aboard S/V Sur La Mer carries dedicated offshore spares, independent power feeds, and logged preventive service intervals.
          </p>
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'nominal', 'ready', 'redundant'] as const).map((tabId) => {
            const labels: Record<typeof tabId, string> = {
              all: 'All Systems',
              nominal: 'Nominal',
              ready: 'Offshore Ready',
              redundant: 'Dual Redundant',
            };
            return (
              <button
                key={tabId}
                onClick={() => setActiveFilter(tabId)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeFilter === tabId
                    ? 'bg-[#09384E] text-[#F2F4E7]'
                    : 'bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0] border border-[#D4D7C5]'
                }`}
              >
                {labels[tabId]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Capability Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-7">
        <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
            Energy Independence
          </div>
          <div className="font-bold text-[#09384E] text-sm sm:text-base mt-1">
            800W Solar / 600Ah LiFePO4
          </div>
          <div className="text-[11px] text-[#1B7A5E] font-medium mt-0.5">
            Silent anchorages, zero generator
          </div>
        </div>
        <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
            Fresh Water Autonomy
          </div>
          <div className="font-bold text-[#09384E] text-sm sm:text-base mt-1">
            700L + 60 L/hr RO
          </div>
          <div className="text-[11px] text-[#1B576E] font-medium mt-0.5">
            Rainman 12V reverse osmosis
          </div>
        </div>
        <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
            Offshore Comms
          </div>
          <div className="font-bold text-[#09384E] text-sm sm:text-base mt-1">
            Starlink + Iridium GO!
          </div>
          <div className="text-[11px] text-[#1B576E] font-medium mt-0.5">
            50–150 Mbps Wi-Fi worldwide
          </div>
        </div>
        <div className="bg-[#E3F0F0] p-4 rounded-xl border border-[#CBE3E6]">
          <div className="font-mono text-[10px] text-[#53717F] uppercase font-bold">
            Heavy Weather Defense
          </div>
          <div className="font-bold text-[#09384E] text-sm sm:text-base mt-1">
            Jordan Drogue + 8p Raft
          </div>
          <div className="text-[11px] text-[#BD3F1D] font-medium mt-0.5">
            Hydrostatic Viking SOLAS A
          </div>
        </div>
      </div>

      {/* Systems Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredSystems.map((item) => {
          const statusInfo = STATUS_CONFIG[item.status];
          const icon = SYSTEM_ICONS[item.id] || <Wrench className="w-5 h-5 text-[#1B576E]" />;

          return (
            <div
              key={item.id}
              className="bg-[#F2F4E7] border border-[#D4D7C5] hover:border-[#1B576E] rounded-xl p-5 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-[#FAFBF4] rounded-lg border border-[#D4D7C5]">
                      {icon}
                    </div>
                    <div>
                      <h3 className="font-bold text-[#09384E] text-sm">{item.system}</h3>
                      <div className="flex items-center gap-1 text-[11px] text-[#53717F] mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>{item.serviceInterval}</span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border uppercase shrink-0 ${statusInfo.color}`}
                  >
                    {statusInfo.label}
                  </span>
                </div>

                <p className="text-[#2D4E5E] text-xs leading-relaxed mb-4 bg-[#FAFBF4] p-3 rounded-lg border border-[#D4D7C5]">
                  {item.specification}
                </p>
              </div>

              <div className="pt-3 border-t border-[#D4D7C5]">
                <div className="font-mono text-[10px] font-bold text-[#8C6B2C] uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Critical Spares Aboard</span>
                  <span className="text-[#53717F] font-normal normal-case">Click to verify</span>
                </div>
                <div className="space-y-1.5">
                  {item.sparesCarried.map((spare, idx) => {
                    const isChecked = checkedSpares[spare];
                    return (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => toggleSpare(spare)}
                        className={`w-full text-left flex items-start gap-2 p-2 rounded-lg transition-colors text-xs border ${
                          isChecked
                            ? 'bg-[#1B7A5E]/10 text-[#09384E] border-[#1B7A5E]/35 font-medium'
                            : 'bg-[#FAFBF4] hover:bg-[#E3F0F0] text-[#2D4E5E] border-transparent'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                            isChecked ? 'text-[#1B7A5E]' : 'text-[#9CBBC4]'
                          }`}
                        />
                        <span className="line-clamp-1">{spare}</span>
                      </button>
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
