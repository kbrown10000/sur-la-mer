'use client';

import React, { useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import type { CanonicalPort } from '@/types/ports';
import type {
  PortPilotageDossier,
  PortApproachPlan,
  ChartSelectedFeature,
  LiveMarineWeatherResponse,
  SailorDossierProps,
} from '@/types/pilotage';
import { getPilotageDossier, PORT_PILOTAGE_DOSSIERS } from '@/data/port-pilotage';
import {
  generateApproachGpx,
  getApproachGpxFilename,
  partitionAnchoragesByRadius,
} from '@/lib/nautical-gpx';
import LiveMarineStrip from './LiveMarineStrip';
import PortNauticalChart from './PortNauticalChart';
import PassagePolarWorkbench from './PassagePolarWorkbench';
import PilotageAndClearance from './PilotageAndClearance';
import {
  Compass,
  Download,
  AlertTriangle,
  Lightbulb,
  Radio,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  Anchor,
  Layers,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

function getVerdictBadge(verdict: string) {
  const lower = (verdict || '').toLowerCase();
  if (lower.includes('straightforward') || lower.includes('recommended')) {
    return {
      label: 'Straightforward Night Entry',
      badge: 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/30',
      dot: 'bg-[#1B7A5E]',
    };
  }
  if (lower.includes('caution')) {
    return {
      label: 'Caution — Unlit Obstructions',
      badge: 'bg-[#B08B4B]/20 text-[#8C6B2C] border-[#B08B4B]/40',
      dot: 'bg-[#B08B4B]',
    };
  }
  return {
    label: 'Daylight Entry Only',
    badge: 'bg-[#D84F29]/15 text-[#D84F29] border-[#D84F29]/30',
    dot: 'bg-[#D84F29]',
  };
}

export default function SailorDossier({ port }: SailorDossierProps) {
  // Retrieve dossier with safe fallback
  const dossier = useMemo<PortPilotageDossier>(() => {
    return getPilotageDossier(port.slug) || PORT_PILOTAGE_DOSSIERS['santa-barbara'];
  }, [port.slug]);

  // Active approach state initialized to primary approach
  const [activeApproachId, setActiveApproachId] = useState<string>(
    dossier.approaches[0]?.id || 'primary'
  );

  // Active approach plan resolution
  const activeApproach = useMemo<PortApproachPlan>(() => {
    const found = dossier.approaches.find((a) => a.id === activeApproachId);
    return found || dossier.approaches[0];
  }, [dossier.approaches, activeApproachId]);

  // Selected chart feature state shared between chartplotter and pilotage dossier
  const [selectedFeature, setSelectedFeature] = useState<ChartSelectedFeature | null>(null);

  // Live marine weather telemetry state updated by LiveMarineStrip
  const [liveWeather, setLiveWeather] = useState<LiveMarineWeatherResponse | null>(null);

  // Approach switcher handler with mandatory guardrail: reset selected feature
  const handleSelectApproach = useCallback((approachId: string) => {
    setActiveApproachId(approachId);
    setSelectedFeature(null); // Guardrail: reset selected chart feature on approach change
  }, []);

  // 1-Click GPX Download handler
  const handleExportGpx = useCallback(() => {
    const localAnchorages = partitionAnchoragesByRadius(
      port.anchorages,
      activeApproach.chartCenter.lat,
      activeApproach.chartCenter.lon,
      30
    ).local;

    const gpxString = generateApproachGpx({
      portName: port.name,
      portSlug: port.slug,
      approach: activeApproach,
      localAnchorages,
    });

    const blob = new Blob([gpxString], {
      type: 'application/gpx+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = getApproachGpxFilename(port.slug, activeApproach.id);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [port.name, port.slug, port.anchorages, activeApproach]);

  const verdictMeta = useMemo(
    () => getVerdictBadge(activeApproach.nightEntryVerdict),
    [activeApproach.nightEntryVerdict]
  );

  const primaryVhf = useMemo(() => {
    const list = dossier.hydrography?.vhfChannels;
    if (!list || list.length === 0) return 'VHF Ch 16';
    const ch16 = list.find((v) => v.channel.includes('16'));
    const working = list.find((v) => !v.channel.includes('16'));
    if (ch16 && working) return `${ch16.channel} / ${working.channel}`;
    return ch16?.channel || list[0]?.channel || 'VHF Ch 16';
  }, [dossier.hydrography?.vhfChannels]);

  // Under-Keel Clearance for Jeanneau 49 (7.0 ft / 2.15 m draft)
  const ukc = useMemo(() => {
    const depth = activeApproach.minApproachDepthFt;
    const clearance = Number((depth - 7.0).toFixed(1));
    return {
      depthFt: depth,
      clearanceFt: clearance,
      isTight: clearance < 4.0,
    };
  }, [activeApproach.minApproachDepthFt]);

  return (
    <div className="space-y-8" id="sailor-chartroom-workbench">
      {/* 1. Command Ribbon & Approach Switcher Bar */}
      <section
        className="rounded-3xl border border-[#D8DECD] bg-[#FAFBF4] p-5 sm:p-6 shadow-sm space-y-4"
        aria-label="Passage Command Ribbon"
      >
        {/* Vessel Baseline & Navigation Ribbon */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E6E8D8]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
                S/V Sur La Mer Offshore Command
              </span>
              <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#09384E]/10 text-[#09384E] border border-[#09384E]/20">
                Briand Sun Odyssey 49 &bull; Draft 7.0&apos; (2.15m) &bull; Air Draft ~64&apos;
              </span>
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#09384E] tracking-tight">
              {port.name}: {activeApproach.label}
            </h3>
            <p className="text-xs text-[#53717F]">
              {activeApproach.subtitle} &middot; Leg {port.legNM === 0 ? 'Origin (0 NM)' : `${port.legNM} NM`}
            </p>
          </div>

          {/* Quick Metrics & 1-Click GPX Download */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Night Entry Verdict Pill */}
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold border ${verdictMeta.badge}`}
              title={activeApproach.nightEntryNotes}
            >
              <span className={`w-2 h-2 rounded-full ${verdictMeta.dot}`} />
              <span>{verdictMeta.label}</span>
            </div>

            {/* Under-Keel Clearance */}
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold border ${
                ukc.isTight
                  ? 'bg-[#D84F29]/15 text-[#D84F29] border-[#D84F29]/30'
                  : 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/30'
              }`}
              title={`Min approach depth: ${ukc.depthFt} ft. S/V Sur La Mer draft: 7.0 ft.`}
            >
              <span>
                {ukc.depthFt}ft Min &bull; {ukc.clearanceFt}ft UKC
              </span>
            </div>

            {/* Primary VHF Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold bg-[#F2F4E7] border border-[#D8DECD] text-[#09384E]">
              <Radio className="w-3.5 h-3.5 text-[#1B576E]" />
              <span>{primaryVhf}</span>
            </div>

            {/* GPX Download Button */}
            <button
              type="button"
              onClick={handleExportGpx}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#09384E] text-[#FAFBF4] font-mono text-xs font-bold hover:bg-[#1B576E] transition-colors shadow-2xs"
              title="Download GPX 1.1 with waypoints, anchorages, and hazards"
            >
              <Download className="w-3.5 h-3.5 text-[#E5CC8F]" />
              <span>Download GPX</span>
            </button>
          </div>
        </div>

        {/* Multi-Approach Switcher Tabs (Rendered when port has > 1 approach plan) */}
        {dossier.approaches.length > 1 && (
          <div className="pt-1">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-mono text-[11px] font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#1B576E]" />
                Select Approach Route ({dossier.approaches.length} Plans Available)
              </span>
              <span className="text-[10px] font-mono text-[#53717F]">
                Switching resets chart inspection focus
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {dossier.approaches.map((app) => {
                const isSelected = app.id === activeApproach.id;
                const appVerdict = getVerdictBadge(app.nightEntryVerdict);

                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => handleSelectApproach(app.id)}
                    className={`flex items-start justify-between p-3 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'border-[#D8DECD] bg-[#F2F4E7] text-[#09384E] hover:border-[#1B576E]/60 hover:bg-[#E7EAD7]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <span className="font-serif text-sm font-bold block">
                        {app.label}
                      </span>
                      <span
                        className={`text-[11px] block ${
                          isSelected ? 'text-[#FAFBF4]/80' : 'text-[#53717F]'
                        }`}
                      >
                        {app.subtitle}
                      </span>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                          isSelected
                            ? 'bg-[#FAFBF4]/15 text-[#FAFBF4] border-[#FAFBF4]/30'
                            : appVerdict.badge
                        }`}
                      >
                        {appVerdict.label.split('—')[0].trim()}
                      </span>
                      <span
                        className={`text-[10px] font-mono ${
                          isSelected ? 'text-[#E5CC8F]' : 'text-[#8C6B2C]'
                        }`}
                      >
                        Min Depth: {app.minApproachDepthFt} ft
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 2. Live Marine Telemetry Strip */}
      <LiveMarineStrip
        port={port}
        approach={activeApproach}
        onWeatherLoaded={setLiveWeather}
      />

      {/* 3. Interactive Chartplotter & GPX Exporter Workbench */}
      <PortNauticalChart
        port={port}
        pilotage={dossier}
        activeApproach={activeApproach}
        onSelectApproach={handleSelectApproach}
        selectedFeature={selectedFeature}
        onSelectFeature={setSelectedFeature}
        onExportGpx={handleExportGpx}
      />

      {/* 4. Passage Departure-Window & Jeanneau 49 Polar Workbench */}
      <PassagePolarWorkbench
        port={port}
        approach={activeApproach}
        legNM={port.legNM}
        liveWeather={liveWeather}
      />

      {/* 5. Pilotage, Clearance & Technical Services Dossier */}
      <PilotageAndClearance
        port={port}
        pilotage={dossier}
        activeApproach={activeApproach}
        selectedFeature={selectedFeature}
        onSelectFeature={setSelectedFeature}
      />

      {/* 6. Skipper's Offshore Pro-Tip Card (Preserved from original) */}
      {port.sailorDossier?.skipperProTip && (
        <div className="rounded-2xl border border-[#C8B484] bg-[#FAFBF4] p-6 shadow-sm">
          <div className="flex items-center gap-2 text-[#8C6B2C] font-mono font-bold text-xs uppercase tracking-wider mb-2">
            <Lightbulb className="w-4 h-4 text-[#8C6B2C]" />
            <span>Skipper&apos;s Offshore Pro-Tip for {port.shortName}</span>
          </div>
          <p className="text-sm text-[#09384E] leading-relaxed italic">
            &ldquo;{port.sailorDossier.skipperProTip}&rdquo;
          </p>
        </div>
      )}

      {/* 7. Watchstander Berth Claim CTA Banner (Preserved and styled) */}
      <div className="rounded-3xl bg-[#09384E] text-[#EDF1ED] p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
        <div className="space-y-1.5 text-center md:text-left">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-[#FAFBF4]/10 text-[#E5CC8F] border border-[#FAFBF4]/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Active Expedition Berth Manifest</span>
          </div>
          <h3 className="font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#FAFBF4]">
            STAND WATCH ON THE {port.shortName.toUpperCase()} PASSAGE
          </h3>
          <p className="text-sm text-[#CBE3E6] max-w-xl">
            Join the crew of S/V Sur La Mer for offshore night watches, sail trimming, and ocean navigation into {port.shortName}.
          </p>
        </div>
        <Link
          href={`/join?port=${port.slug}`}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full font-bold text-[#FAFBF4] bg-[#D84F29] hover:bg-[#BD3F1D] transition-colors text-sm whitespace-nowrap shrink-0 shadow-sm"
        >
          <span>Join S/V Sur La Mer in {port.shortName}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
