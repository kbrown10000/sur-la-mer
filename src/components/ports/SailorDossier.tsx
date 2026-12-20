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
  Waves,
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
    <div className="space-y-8">
      {/* Top Banner: Leg Stats Summary & Polar Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Passage Performance & Conditions */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-4 text-sky-400 font-mono text-xs uppercase tracking-widest">
              <Compass className="w-4 h-4 text-sky-400" />
              <span>Passage Navigation & Marine Weather</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
              <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-3">
                <span className="text-[11px] text-slate-400 uppercase font-mono block mb-1">Leg Distance</span>
                <span className="text-xl font-bold font-mono text-slate-100">{legNM} NM</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {legNM === 0 ? 'Expedition Origin' : `~${passageDays} days underway`}
                </span>
              </div>

              <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-3">
                <span className="text-[11px] text-slate-400 uppercase font-mono block mb-1">Prevailing Wind</span>
                <span className="text-base font-bold font-mono text-sky-300 truncate block" title={prevailingWind}>
                  {prevailingWind.split(' ')[0]} {prevailingWind.split(' ')[1]}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5 truncate" title={prevailingWind}>
                  {prevailingWind}
                </span>
              </div>

              <div className="bg-[#081726] border border-[#1e3a54]/80 rounded-xl p-3 col-span-2 sm:col-span-1">
                <span className="text-[11px] text-slate-400 uppercase font-mono block mb-1">Sea State</span>
                <span className="text-sm font-bold text-slate-200 line-clamp-1" title={seaState}>
                  {seaState}
                </span>
                <span className="text-[10px] text-emerald-400 block mt-0.5">
                  {port.currentAssist}
                </span>
              </div>
            </div>

            {/* Sail Recommendation */}
            <div className="bg-sky-950/40 border border-sky-800/50 rounded-xl p-4">
              <div className="flex items-center gap-2 text-sky-300 font-semibold text-sm mb-1.5">
                <Wind className="w-4 h-4 text-sky-400" />
                <span>Recommended Jeanneau 49 Sail Trim</span>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed font-mono">
                {sailorDossier.sailRecommendation}
              </p>
            </div>
          </div>

          {/* Skipper Pro Tip */}
          <div className="bg-gradient-to-br from-amber-950/40 to-slate-900 border border-amber-500/50 rounded-2xl p-6 shadow-lg relative overflow-hidden">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-sm uppercase tracking-wider mb-2">
              <Lightbulb className="w-5 h-5 text-amber-400 shrink-0" />
              <span>Skipper&apos;s Offshore Pro-Tip</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed italic pl-1">
              &ldquo;{sailorDossier.skipperProTip}&rdquo;
            </p>
          </div>
        </div>

        {/* Right Column: Mini Polar Diagram */}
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

      {/* Critical Approach Hazards */}
      <div className="bg-[#0b2239] border border-amber-900/50 rounded-2xl p-6">
        <div className="flex items-center gap-2 text-amber-400 font-bold text-base mb-4">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <span>Navigational & Approach Hazards</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {sailorDossier.hazards.map((hazard, idx) => (
            <div
              key={idx}
              className="bg-[#081726] border border-amber-950/80 rounded-xl p-4 flex items-start gap-3"
            >
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-200 leading-relaxed">{hazard}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Logistics: Customs, Zarpe, Fuel & Chandlery */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Customs, Immigration & Zarpe */}
        <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sky-300 font-bold text-base mb-3">
              <FileCheck2 className="w-5 h-5 text-sky-400" />
              <span>Customs, Immigration & Zarpe</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">
              {sailorDossier.customsClearance}
            </p>
          </div>
          <div className="pt-3 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-400">
            <Radio className="w-3.5 h-3.5 text-sky-400" />
            <span>International Port Entry Protocol Active</span>
          </div>
        </div>

        {/* Fuel, Fresh Water & Chandlery */}
        <div className="bg-[#0b2239] border border-[#1e3a54] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-base mb-3">
              <Fuel className="w-5 h-5 text-emerald-400" />
              <span>Fuel, Water & Chandlery Services</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">
              {sailorDossier.fuelWaterChandlery}
            </p>
          </div>
          <div className="pt-3 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-400">
            <Gauge className="w-3.5 h-3.5 text-emerald-400" />
            <span>360L Fuel & 700L Fresh Water Bunkering</span>
          </div>
        </div>
      </div>

      {/* Direct Seamless Berth Claim CTA Banner */}
      <div className="bg-gradient-to-r from-sky-950 via-[#0b2239] to-emerald-950 border border-sky-500/40 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 text-xs font-semibold border border-sky-400/30">
            <span>Passage Crew Opportunity</span>
          </div>
          <h3 className="text-xl md:text-2xl font-bold text-slate-100">
            Ready to stand watch on the {shortName} passage?
          </h3>
          <p className="text-sm text-slate-300 max-w-xl">
            Join the crew of S/V Sur La Mer for offshore night watches, sail trimming, and ocean navigation into {shortName}.
          </p>
        </div>
        <Link
          href={`/join?port=${slug}`}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-slate-950 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 transition-all duration-200 shadow-lg shadow-amber-500/20 text-sm whitespace-nowrap shrink-0 group"
        >
          <span>Join S/V Sur La Mer in {shortName}</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
