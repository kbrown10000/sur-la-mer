'use client';

import React from 'react';
import Link from 'next/link';
import { CanonicalPort } from '@/types/ports';
import SailPolarMiniSVG from './SailPolarMiniSVG';
import {
  AlertTriangle,
  Compass,
  FileCheck2,
  Fuel,
  Lightbulb,
  Radio,
  Wind,
  ArrowRight,
  ShieldAlert,
  Gauge,
} from 'lucide-react';

interface SailorDossierProps {
  port: CanonicalPort;
}

export default function SailorDossier({ port }: SailorDossierProps) {
  const { sailorDossier, slug, shortName, legNM, passageDays, prevailingWind, seaState } = port;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#1B576E]">
              <Compass className="w-4 h-4" />
              <span>Passage Navigation &amp; Marine Weather</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                <span className="text-[10px] text-[#53717F] uppercase font-mono block mb-1">Leg Distance</span>
                <span className="text-xl font-bold font-mono text-[#09384E] tabular-nums">{legNM} NM</span>
                <span className="text-[11px] text-[#53717F] block mt-0.5">
                  {legNM === 0 ? 'Expedition Origin' : `~${passageDays} days underway`}
                </span>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3">
                <span className="text-[10px] text-[#53717F] uppercase font-mono block mb-1">Prevailing Wind</span>
                <span className="text-base font-bold font-mono text-[#1B576E] truncate block" title={prevailingWind}>
                  {prevailingWind.split(' ')[0]} {prevailingWind.split(' ')[1]}
                </span>
                <span className="text-[11px] text-[#53717F] block mt-0.5 truncate" title={prevailingWind}>
                  {prevailingWind}
                </span>
              </div>

              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 col-span-2 sm:col-span-1">
                <span className="text-[10px] text-[#53717F] uppercase font-mono block mb-1">Sea State</span>
                <span className="text-sm font-bold text-[#09384E] line-clamp-1" title={seaState}>
                  {seaState}
                </span>
                <span className="text-[11px] text-[#1B7A5E] font-medium block mt-0.5">
                  {port.currentAssist}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#CBE3E6] bg-[#E3F0F0]/70 p-4">
              <div className="flex items-center gap-2 text-[#09384E] font-bold text-sm mb-1">
                <Wind className="w-4 h-4 text-[#1B576E]" />
                <span>Recommended Jeanneau 49 Sail Trim</span>
              </div>
              <p className="text-sm text-[#2D4E5E] leading-relaxed font-mono">
                {sailorDossier.sailRecommendation}
              </p>
            </div>
          </div>

          {/* Skipper Pro Tip */}
          <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-6 shadow-sm">
            <div className="flex items-center gap-2 text-[#8C6B2C] font-mono font-bold text-xs uppercase tracking-wider mb-2">
              <Lightbulb className="w-4 h-4" />
              <span>Skipper&apos;s Offshore Pro-Tip</span>
            </div>
            <p className="text-sm text-[#09384E] leading-relaxed italic">
              &ldquo;{sailorDossier.skipperProTip}&rdquo;
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <SailPolarMiniSVG
            polarTwa={sailorDossier.polarTwa}
            prevailingWind={prevailingWind}
            sailRecommendation={sailorDossier.sailRecommendation}
            seaState={seaState}
            size={260}
            className="w-full"
          />
        </div>
      </div>

      {/* Approach Hazards */}
      <div className="rounded-2xl border border-[#E5B8A8] bg-[#FAFBF4] p-6 shadow-sm">
        <div className="flex items-center gap-2 text-[#BD3F1D] font-bold text-base mb-4">
          <AlertTriangle className="w-5 h-5" />
          <span>Navigational &amp; Approach Hazards</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {sailorDossier.hazards.map((hazard, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#E5D2C9] bg-[#F2F4E7] p-4 flex items-start gap-3"
            >
              <ShieldAlert className="w-4 h-4 text-[#D84F29] shrink-0 mt-0.5" />
              <p className="text-xs text-[#2D4E5E] leading-relaxed">{hazard}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Customs & Fuel/Water */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-[#09384E] font-bold text-base mb-3">
              <FileCheck2 className="w-5 h-5 text-[#1B576E]" />
              <span>Customs, Immigration &amp; Zarpe</span>
            </div>
            <p className="text-sm text-[#2D4E5E] leading-relaxed mb-4">
              {sailorDossier.customsClearance}
            </p>
          </div>
          <div className="pt-3 border-t border-[#E5E7D8] flex items-center gap-2 text-xs font-mono text-[#53717F]">
            <Radio className="w-3.5 h-3.5 text-[#1B576E]" />
            <span>International Port Entry Protocol Active</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-[#09384E] font-bold text-base mb-3">
              <Fuel className="w-5 h-5 text-[#1B7A5E]" />
              <span>Fuel, Water &amp; Chandlery Services</span>
            </div>
            <p className="text-sm text-[#2D4E5E] leading-relaxed mb-4">
              {sailorDossier.fuelWaterChandlery}
            </p>
          </div>
          <div className="pt-3 border-t border-[#E5E7D8] flex items-center gap-2 text-xs font-mono text-[#53717F]">
            <Gauge className="w-3.5 h-3.5 text-[#1B7A5E]" />
            <span>360L Diesel &amp; 700L Fresh Water Bunkering</span>
          </div>
        </div>
      </div>

      {/* Berth Claim Banner */}
      <div className="rounded-2xl bg-[#09384E] text-[#EDF1ED] p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1.5 text-center md:text-left">
          <h3 className="font-display text-3xl tracking-[0.04em] text-[#FAFBF4]">
            STAND WATCH ON THE {shortName.toUpperCase()} PASSAGE
          </h3>
          <p className="text-sm text-[#CBE3E6] max-w-xl">
            Join the crew of S/V Sur La Mer for offshore night watches, sail trimming, and ocean navigation into {shortName}.
          </p>
        </div>
        <Link
          href={`/join?port=${slug}`}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors text-sm whitespace-nowrap shrink-0"
        >
          <span>Join S/V Sur La Mer in {shortName}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
