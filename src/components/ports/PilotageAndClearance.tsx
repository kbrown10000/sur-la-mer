'use client';

import React, { useMemo } from 'react';
import type { CanonicalPort } from '@/types/ports';
import type {
  PortPilotageDossier,
  PortApproachPlan,
  ChartSelectedFeature,
  ChartHazard,
  BailoutHarbor,
} from '@/types/pilotage';
import { getPilotageDossier, PORT_PILOTAGE_DOSSIERS } from '@/data/port-pilotage';
import { formatDDM } from '@/lib/nautical-gpx';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Anchor,
  Radio,
  ExternalLink,
  Fuel,
  Wrench,
  Droplets,
  LifeBuoy,
  Clock,
  FileCheck2,
  FileText,
  Compass,
  Waves,
  Eye,
  Info,
  CheckCircle2,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';

export interface PilotageAndClearanceProps {
  port?: CanonicalPort;
  pilotage?: PortPilotageDossier;
  dossier?: PortPilotageDossier;
  activeApproach?: PortApproachPlan;
  selectedApproach?: PortApproachPlan;
  selectedFeature?: ChartSelectedFeature | null;
  onSelectFeature?: (feature: ChartSelectedFeature | null) => void;
  className?: string;
}

function getNightEntryMeta(verdict: string) {
  const lower = (verdict || '').toLowerCase();
  if (lower.includes('straightforward') || lower.includes('recommended')) {
    return {
      status: 'Recommended',
      label: 'Recommended • Straightforward',
      badgeClass: 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/30',
      dotClass: 'bg-[#1B7A5E]',
    };
  }
  if (lower.includes('caution')) {
    return {
      status: 'Caution',
      label: 'Caution • Active Vigilance',
      badgeClass: 'bg-[#B08B4B]/20 text-[#8C6B2C] border-[#B08B4B]/40',
      dotClass: 'bg-[#B08B4B]',
    };
  }
  return {
    status: 'Forbidden',
    label: 'Forbidden • Daylight Only',
    badgeClass: 'bg-[#D84F29]/15 text-[#D84F29] border-[#D84F29]/30',
    dotClass: 'bg-[#D84F29]',
  };
}

export default function PilotageAndClearance({
  port,
  pilotage,
  dossier,
  activeApproach,
  selectedApproach,
  selectedFeature = null,
  onSelectFeature,
  className = '',
}: PilotageAndClearanceProps) {
  // Resolve effective pilotage dossier
  const effectivePilotage = useMemo<PortPilotageDossier>(() => {
    if (pilotage) return pilotage;
    if (dossier) return dossier;
    if (port?.slug) {
      const found = getPilotageDossier(port.slug);
      if (found) return found;
    }
    return PORT_PILOTAGE_DOSSIERS['santa-barbara'];
  }, [pilotage, dossier, port?.slug]);

  // Resolve effective approach plan
  const effectiveApproach = useMemo<PortApproachPlan>(() => {
    if (activeApproach) return activeApproach;
    if (selectedApproach) return selectedApproach;
    return effectivePilotage.approaches[0];
  }, [activeApproach, selectedApproach, effectivePilotage]);

  const nightEntry = useMemo(
    () => getNightEntryMeta(effectiveApproach.nightEntryVerdict),
    [effectiveApproach.nightEntryVerdict]
  );

  // Bottom composition & holding from local anchorage or port data
  const bottomComposition = useMemo(() => {
    if (port?.anchorages && port.anchorages.length > 0) {
      return port.anchorages[0].holding || 'Fine sand, mud, and shell (Good holding)';
    }
    return 'Sand, mud, and shell over clay (Good holding)';
  }, [port?.anchorages]);

  // Under-keel clearance for Jeanneau Sun Odyssey 49 (7.0 ft draft / 2.15 m)
  const ukc = useMemo(() => {
    const depth = effectiveApproach.minApproachDepthFt;
    const clearance = depth - 7.0;
    return {
      depthFt: depth,
      clearanceFt: Number(clearance.toFixed(1)),
      depthM: Number((depth * 0.3048).toFixed(1)),
      clearanceM: Number((clearance * 0.3048).toFixed(1)),
      isTight: clearance < 4.0,
    };
  }, [effectiveApproach.minApproachDepthFt]);

  return (
    <section
      className={`rounded-3xl border border-[#D8DECD] bg-[#F2F4E7] p-6 lg:p-8 shadow-sm space-y-8 ${className}`}
      aria-labelledby="pilotage-clearance-heading"
    >
      {/* 1. Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#D8DECD]">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
              Official Nautical Playbook
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#09384E]/10 text-[#09384E] border border-[#09384E]/20">
              {effectiveApproach.label}
            </span>
          </div>
          <h2
            id="pilotage-clearance-heading"
            className="font-serif text-2xl lg:text-3xl font-bold text-[#09384E] tracking-tight"
          >
            Pilotage, Clearance &amp; Technical Port Services
          </h2>
          <p className="text-xs text-[#53717F] mt-1">
            Hydrography &middot; 4-step sovereign customs workflow &middot; Shipyard &amp; fuel bunkering &middot; VHF protocol
          </p>
        </div>

        {/* Port of Entry Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border border-[#1B7A5E]/30 bg-[#FAFBF4] shadow-2xs">
          <ShieldCheck className="w-4 h-4 text-[#1B7A5E] shrink-0" />
          <div className="text-left font-mono">
            <span className="text-[10px] uppercase tracking-wider text-[#53717F] block">
              Customs Status
            </span>
            <span className="text-xs font-bold text-[#09384E] block">
              {effectivePilotage.clearanceChecklist.portOfEntry.split('—')[0].trim()}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Hydrography & Entry Advisory Banner */}
      <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#D8DECD]">
          <span className="font-mono text-xs font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[#1B576E]" />
            Hydrography &amp; Approach Advisory
          </span>
          {/* Night Entry Verdict Pill */}
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wide border ${nightEntry.badgeClass}`}
          >
            <span className={`w-2 h-2 rounded-full ${nightEntry.dotClass}`} />
            <span>Night Entry: {nightEntry.status}</span>
          </div>
        </div>

        {/* 4 Hydrographic Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Tidal Range */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 space-y-1">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#53717F] block">
              Tidal Range
            </span>
            <p className="font-mono text-base font-bold text-[#09384E]">
              {effectivePilotage.hydrography.tidalRangeFt}
            </p>
            <p className="text-[10px] text-[#53717F] font-mono">
              Mean tide amplitude
            </p>
          </div>

          {/* Under-Keel Clearance & Depth */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#53717F]">
                Min Depth &amp; UKC
              </span>
              {ukc.isTight && (
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-[#D84F29]/15 text-[#D84F29]">
                  Tight
                </span>
              )}
            </div>
            <p className="font-mono text-base font-bold text-[#09384E] tabular-nums">
              {ukc.depthFt} ft{' '}
              <span className="text-xs font-normal text-[#53717F]">
                ({ukc.clearanceFt} ft UKC)
              </span>
            </p>
            <p className="text-[10px] text-[#53717F] font-mono">
              S/V Sur La Mer draft: 7.0 ft (2.15 m)
            </p>
          </div>

          {/* Prevailing Current */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 space-y-1">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#53717F] block">
              Prevailing Current
            </span>
            <p className="font-mono text-xs font-bold text-[#1B576E] line-clamp-2" title={effectivePilotage.hydrography.currentNotes}>
              {effectivePilotage.hydrography.currentNotes}
            </p>
            <p className="text-[10px] text-[#53717F] font-mono">
              Rip &amp; channel drift
            </p>
          </div>

          {/* Bottom Composition & Holding */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 space-y-1">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#53717F] block">
              Bottom &amp; Swell
            </span>
            <p className="font-mono text-xs font-bold text-[#09384E] line-clamp-1" title={bottomComposition}>
              {bottomComposition}
            </p>
            <p className="text-[10px] text-[#8C6B2C] font-mono line-clamp-1" title={effectivePilotage.hydrography.swellExposure}>
              {effectivePilotage.hydrography.swellExposure}
            </p>
          </div>
        </div>

        {/* Night Entry Rationale Callout */}
        <div className="pt-2 border-t border-[#D8DECD]/70 flex items-start gap-2.5 text-xs">
          <Info className="w-4 h-4 text-[#8C6B2C] shrink-0 mt-0.5" />
          <p className="text-[#09384E] leading-relaxed">
            <strong className="font-semibold text-[#09384E]">Night Passage Rationale: </strong>
            {effectiveApproach.nightEntryNotes}
          </p>
        </div>
      </div>

      {/* 3. Approach Navigational Hazards & Bailout Harbors */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#D84F29]" />
              Navigational Hazards ({effectiveApproach.hazards.length}) &amp; Safe Bailouts ({effectiveApproach.bailoutHarbors.length})
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#53717F]">
            Click hazard to inspect on nautical chart
          </span>
        </div>

        {/* Hazards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {effectiveApproach.hazards.map((hazard: ChartHazard) => {
            const isSelected = selectedFeature?.kind === 'hazard' && selectedFeature.id === hazard.id;
            const isCritical = hazard.severity === 'critical';
            const isCaution = hazard.severity === 'caution';

            return (
              <div
                key={hazard.id}
                onClick={() => onSelectFeature?.({ kind: 'hazard', id: hazard.id })}
                className={`rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'border-[#09384E] bg-[#FAFBF4] ring-2 ring-[#09384E] shadow-sm'
                    : 'border-[#D8DECD] bg-[#FAFBF4] hover:border-[#1B576E]/60 shadow-2xs'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${
                        isCritical
                          ? 'bg-[#D84F29]/15 text-[#D84F29] border-[#D84F29]/30'
                          : isCaution
                          ? 'bg-[#B08B4B]/20 text-[#8C6B2C] border-[#B08B4B]/40'
                          : 'bg-[#1B576E]/15 text-[#1B576E] border-[#1B576E]/30'
                      }`}
                    >
                      {hazard.severity}
                    </span>
                    <span className="text-[10px] font-mono text-[#53717F]">
                      {hazard.category}
                    </span>
                  </div>

                  <h4 className="font-serif text-sm font-bold text-[#09384E] leading-snug">
                    {hazard.title}
                  </h4>

                  <p className="text-[11px] font-mono text-[#1B576E]">
                    {formatDDM(hazard.lat, hazard.lon)}
                    {typeof hazard.radiusNm === 'number' && hazard.radiusNm > 0 && ` (${hazard.radiusNm} NM radius)`}
                  </p>

                  <p className="text-xs text-[#2D4E5E] leading-relaxed">
                    {hazard.detail}
                  </p>
                </div>

                <div className="pt-3 mt-3 border-t border-[#D8DECD]/70 space-y-1">
                  <p className="text-[10px] font-mono text-[#8C6B2C]">
                    <strong className="font-bold">Trigger: </strong>
                    {hazard.triggerCondition}
                  </p>
                  <p className="text-[10px] font-mono text-[#1B7A5E]">
                    <strong className="font-bold">Mitigation: </strong>
                    {hazard.mitigation}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bailout Harbors Strip */}
        {effectiveApproach.bailoutHarbors.length > 0 && (
          <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-4 space-y-3">
            <span className="font-mono text-xs font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
              <LifeBuoy className="w-4 h-4 text-[#1B7A5E]" />
              Emergency Safe Refuge &amp; Bailout Harbors
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {effectiveApproach.bailoutHarbors.map((bailout: BailoutHarbor) => {
                const isSelected = selectedFeature?.kind === 'bailout' && selectedFeature.id === bailout.id;
                return (
                  <div
                    key={bailout.id}
                    onClick={() => onSelectFeature?.({ kind: 'bailout', id: bailout.id })}
                    className={`rounded-xl border p-3 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[#1B7A5E] bg-[#F2F4E7] ring-2 ring-[#1B7A5E]'
                        : 'border-[#D8DECD] bg-[#F2F4E7] hover:border-[#1B7A5E]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-xs mb-1">
                      <strong className="font-bold text-[#09384E]">{bailout.name}</strong>
                      <span className="text-[#1B7A5E] font-bold">
                        {bailout.distanceNm} NM @ {bailout.bearingDeg}&deg;T
                      </span>
                    </div>
                    <p className="text-[11px] text-[#53717F] font-mono">
                      Shelter: <strong className="text-[#09384E]">{bailout.shelterFrom}</strong>
                    </p>
                    <p className="text-[11px] text-[#2D4E5E] mt-1 leading-relaxed">
                      {bailout.notes}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 4. Formal 4-Step Port Clearance & Sovereign Customs Checklist */}
      <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#D8DECD]">
          <div>
            <span className="font-mono text-xs font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-[#1B576E]" />
              Sovereign Clearance &amp; Port Entry Protocol
            </span>
            <p className="text-[11px] text-[#53717F] mt-0.5">
              {effectivePilotage.clearanceChecklist.portOfEntry}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono text-[#53717F] bg-[#F2F4E7] border border-[#D8DECD]">
            <Clock className="w-3.5 h-3.5 text-[#8C6B2C]" />
            <span>Hours: {effectivePilotage.clearanceChecklist.officeHours}</span>
          </div>
        </div>

        {/* Step-by-Step Workflow (Sequential Steps) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {effectivePilotage.clearanceChecklist.steps.map((st, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 space-y-2 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#09384E] text-[#FAFBF4] font-mono text-[10px] font-bold">
                    {idx + 1}
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                    Stage {idx + 1}
                  </span>
                </div>
                <h4 className="font-serif text-sm font-bold text-[#09384E] leading-snug">
                  {st.step}
                </h4>
                <p className="text-xs text-[#2D4E5E] leading-relaxed mt-1">
                  {st.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Two Supporting Sub-Panels: Required Documentation & Customs Gotchas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          {/* Required Documents */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-4 space-y-2.5">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#09384E] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#1B7A5E]" />
              Mandatory Vessel &amp; Crew Documentation
            </span>
            <ul className="space-y-1.5 text-xs text-[#2D4E5E]">
              {effectivePilotage.clearanceChecklist.requiredDocs.map((doc, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1B7A5E] shrink-0 mt-0.5" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Customs Gotchas & Fees */}
          <div className="rounded-xl border border-[#C8B484] bg-[#FDF9EE] p-4 space-y-2.5">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C6B2C] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#8C6B2C]" />
              Cruising Gotchas, Fees &amp; TIP Regulations
            </span>
            <div className="space-y-2 text-xs text-[#09384E] leading-relaxed">
              <p>
                <strong className="font-semibold text-[#8C6B2C]">Fees &amp; Timelines: </strong>
                {effectivePilotage.clearanceChecklist.feesAndTiming}
              </p>
              <p className="pt-1 border-t border-[#C8B484]/40">
                <strong className="font-semibold text-[#D84F29]">Customs Caveats: </strong>
                {effectivePilotage.clearanceChecklist.customsGotchas}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Technical Shipyard, Fuel & Chandlery Capabilities */}
      <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#D8DECD]">
          <span className="font-mono text-xs font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
            <Wrench className="w-4 h-4 text-[#8C6B2C]" />
            Technical Shipyard, Fuel &amp; Harbor Services
          </span>
          <span className="text-[10px] font-mono text-[#53717F]">
            Jeanneau Sun Odyssey 49 Specs: LOA 49.1&apos; &bull; Beam 14.7&apos; &bull; Draft 7.0&apos;
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {/* Fuel Dock */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#09384E]">
                Fuel Dock &amp; Bunkering
              </span>
              <Fuel className="w-4 h-4 text-[#8C6B2C]" />
            </div>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              {effectivePilotage.portServices.fuelDock}
            </p>
          </div>

          {/* Haul-out & Travelift */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#09384E]">
                Haulout &amp; Shipyard
              </span>
              <Anchor className="w-4 h-4 text-[#1B576E]" />
            </div>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              {effectivePilotage.portServices.haulOutMaxTons}
            </p>
          </div>

          {/* Water Quality & Shore Power */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#09384E]">
                Potable Water &amp; Shore Power
              </span>
              <Droplets className="w-4 h-4 text-[#1B7A5E]" />
            </div>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              {effectivePilotage.portServices.waterQuality}
            </p>
          </div>

          {/* Certified Marine Repairs */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#09384E]">
                Repair Capabilities
              </span>
              <Wrench className="w-4 h-4 text-[#1B576E]" />
            </div>
            <ul className="space-y-1 text-xs text-[#2D4E5E]">
              {effectivePilotage.portServices.repairCapabilities.map((rep, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-[#1B7A5E] font-bold">&bull;</span>
                  <span>{rep}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Chandlery & Provisioning */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#09384E]">
                Chandlery &amp; Spares
              </span>
              <Compass className="w-4 h-4 text-[#8C6B2C]" />
            </div>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              {effectivePilotage.portServices.chandleryAndProvisioning}
            </p>
          </div>

          {/* Medical & Emergency */}
          <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#09384E]">
                Medical &amp; SAR Emergency
              </span>
              <LifeBuoy className="w-4 h-4 text-[#D84F29]" />
            </div>
            <p className="text-xs text-[#2D4E5E] leading-relaxed">
              {effectivePilotage.portServices.medicalAndEmergency}
            </p>
          </div>
        </div>
      </div>

      {/* 6. VHF Marine Communications Protocol */}
      <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#D8DECD]">
          <span className="font-mono text-xs font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
            <Radio className="w-4 h-4 text-[#1B576E]" />
            VHF Radio Communications Protocol
          </span>
          <span className="text-[10px] font-mono text-[#53717F]">
            Stand continuous watch on VHF 16 within 12 NM
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {effectivePilotage.hydrography.vhfChannels.map((entry, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3 flex items-start gap-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#09384E] text-[#FAFBF4] font-mono text-xs font-bold">
                {entry.channel}
              </div>
              <div className="space-y-0.5">
                <span className="font-mono text-xs font-bold text-[#09384E] block">
                  {entry.service}
                </span>
                {entry.notes && (
                  <p className="text-[11px] text-[#53717F] leading-tight font-mono">
                    {entry.notes}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 7. External Hydrographic Briefing Links */}
      {effectivePilotage.externalBriefingLinks && effectivePilotage.externalBriefingLinks.length > 0 && (
        <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#D8DECD]">
            <span className="font-mono text-xs font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
              <ExternalLink className="w-4 h-4 text-[#8C6B2C]" />
              Verified External Hydrographic &amp; Pilotage Briefings
            </span>
            <span className="text-[10px] font-mono text-[#53717F]">
              NAVAREA {effectivePilotage.navarea.code} &bull; {effectivePilotage.navarea.region}
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            {effectivePilotage.externalBriefingLinks.map((link, idx) => (
              <a
                key={idx}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8DECD] bg-[#F2F4E7] text-xs font-mono font-semibold text-[#09384E] hover:border-[#09384E] hover:bg-[#E7EAD7] transition-colors shadow-2xs group"
              >
                <span>{link.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#53717F] group-hover:text-[#09384E] transition-colors" />
              </a>
            ))}

            {/* NAVAREA warnings portal direct link */}
            {effectivePilotage.navarea.warningsUrl && (
              <a
                href={effectivePilotage.navarea.warningsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D84F29]/30 bg-[#FAFBF4] text-xs font-mono font-bold text-[#D84F29] hover:bg-[#D84F29]/10 transition-colors shadow-2xs group"
              >
                <span>NAVAREA {effectivePilotage.navarea.code} Active Warnings</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#D84F29]" />
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
