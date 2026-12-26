'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Fuel,
  MapPin,
  Plane,
  Radio,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import NetworkPortAnchoragesSection from '@/components/voyages/NetworkPortAnchoragesSection';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { getNetworkPortDossier } from '@/data/network/port-dossiers';
import { CANONICAL_PORTS } from '@/data/ports';
import { formatDDM } from '@/lib/nautical-gpx';
import type { VoyageScenario } from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export interface PortFocusRequest {
  id: string;
  seq: number;
}

export interface RoutePortDossiersPanelProps {
  scenario: VoyageScenario;
  vessel: VesselEnvelope;
  /** Persisted port choice across Deep-Dive tab switches (cleared on route change) */
  initialNodeId?: string | null;
  /** Monotonic voice/programmatic focus request; advancing seq re-focuses even the same id */
  requestedNode?: PortFocusRequest | null;
  onActiveNodeChange?: (nodeId: string) => void;
  /** Invoked strictly on explicit manual pill click */
  onManualNodeSelect?: (nodeId: string) => void;
}

export default function RoutePortDossiersPanel({
  scenario,
  vessel,
  initialNodeId,
  requestedNode,
  onActiveNodeChange,
  onManualNodeSelect,
}: RoutePortDossiersPanelProps) {
  // Ordered unique stop IDs along the active voyage
  const routeNodeIds = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    const push = (id: string) => {
      if (!seen.has(id) && NAV_NODE_MAP.has(id)) {
        seen.add(id);
        ordered.push(id);
      }
    };
    push(scenario.originNodeId);
    for (const ref of scenario.corridorRefs) {
      const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
      if (!edge) continue;
      if (ref.direction === 'reverse') {
        push(edge.toNodeId);
        push(edge.fromNodeId);
      } else {
        push(edge.fromNodeId);
        push(edge.toNodeId);
      }
    }
    push(scenario.destinationNodeId);
    return ordered;
  }, [scenario]);

  const routeIdentityKey = useMemo(
    () =>
      `${scenario.id.replace(/-custom$/, '')}:${scenario.originNodeId}->${scenario.destinationNodeId}:${scenario.corridorRefs.map((r) => `${r.edgeId}:${r.direction}`).join(',')}`,
    [scenario]
  );

  // Default to explicit voice request, else persisted choice across tab switches, else route destination
  const [selectedNodeId, setSelectedNodeId] = useState<string>(() => {
    if (requestedNode && NAV_NODE_MAP.has(requestedNode.id)) {
      return requestedNode.id;
    }
    if (initialNodeId && NAV_NODE_MAP.has(initialNodeId)) {
      return initialNodeId;
    }
    return scenario.destinationNodeId;
  });

  const lastAppliedSeqRef = useRef<number | null>(
    requestedNode && NAV_NODE_MAP.has(requestedNode.id)
      ? requestedNode.seq
      : null
  );
  const prevRouteKeyRef = useRef<string>(routeIdentityKey);

  // Deterministically apply every new voice/programmatic focus request
  useEffect(() => {
    if (
      requestedNode &&
      NAV_NODE_MAP.has(requestedNode.id) &&
      requestedNode.seq !== lastAppliedSeqRef.current
    ) {
      lastAppliedSeqRef.current = requestedNode.seq;
      setSelectedNodeId(requestedNode.id);
    }
  }, [requestedNode]);

  // Reset to new route destination ONLY when the route itself changes
  // (never when requestedNode clears to null after a manual click)
  useEffect(() => {
    if (prevRouteKeyRef.current !== routeIdentityKey) {
      prevRouteKeyRef.current = routeIdentityKey;
      if (requestedNode && NAV_NODE_MAP.has(requestedNode.id)) {
        return;
      }
      setSelectedNodeId(
        routeNodeIds[routeNodeIds.length - 1] ?? scenario.destinationNodeId
      );
    }
  }, [routeIdentityKey, routeNodeIds, scenario.destinationNodeId, requestedNode]);

  useEffect(() => {
    onActiveNodeChange?.(selectedNodeId);
  }, [selectedNodeId, onActiveNodeChange]);

  const activeNode = NAV_NODE_MAP.get(selectedNodeId);
  const networkDossier = getNetworkPortDossier(selectedNodeId);
  const flagshipPort = activeNode?.portSlug
    ? CANONICAL_PORTS.find((p) => p.slug === activeNode.portSlug)
    : undefined;

  if (!activeNode) return null;

  return (
    <div className="space-y-5">
      {/* Stop selector pills */}
      <div
        role="group"
        aria-label="Select port dossier along route"
        className="flex flex-wrap items-center gap-1.5"
      >
        {routeNodeIds.map((id, idx) => {
          const n = NAV_NODE_MAP.get(id)!;
          const isSelected = id === selectedNodeId;
          const isLayover = scenario.layovers.some((l) => l.nodeId === id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSelectedNodeId(id);
                onManualNodeSelect?.(id);
                onActiveNodeChange?.(id);
              }}
              aria-pressed={isSelected}
              className={`rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                isSelected
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                  : isLayover
                    ? 'border-[#B08B4B] bg-[#F2F4E7] text-[#8C6B2C] hover:bg-[#E3F0F0]'
                    : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#2D4E5E] hover:bg-[#E3F0F0]'
              }`}
            >
              <span className="tabular-nums">{String(idx + 1).padStart(2, '0')}</span>{' '}
              {n.shortName}
              {isLayover ? ' · Layover' : ''}
            </button>
          );
        })}
      </div>

      {/* Selected Port Detail View */}
      {networkDossier ? (
        (() => {
          const isAnchorageFirst =
            networkDossier.primaryBerthingMode === 'anchorage-first';
          const isCanalLock =
            networkDossier.primaryBerthingMode === 'canal-lock';

          const marinasSection = (
            <div className="space-y-2.5">
              <h4 className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                {isAnchorageFirst
                  ? `Nearby Quays, Moorings & Service Harbors (${networkDossier.marinas.length})`
                  : isCanalLock
                    ? `Canal Lock Staging & Deep-Draft Marinas (${networkDossier.marinas.length})`
                    : `Vetted Deep-Draft Marinas (${networkDossier.marinas.length})`}
              </h4>
              <div
                className={
                  isAnchorageFirst
                    ? 'grid grid-cols-1 md:grid-cols-2 gap-3'
                    : 'space-y-2.5'
                }
              >
                {networkDossier.marinas.map((m) => (
                  <div
                    key={m.name}
                    className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-[#09384E]">{m.name}</span>
                      <span className="font-mono text-[10px] font-bold text-[#1B576E] tabular-nums shrink-0">
                        {m.maxDraftFt} ft / {m.maxLoaFt} ft LOA
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] text-[#53717F] tabular-nums">
                      <span>{m.vhfChannel}</span>
                      <span className="inline-flex items-center gap-1">
                        <Fuel className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                        {m.fuelDock ? 'Diesel' : 'No Fuel'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Wrench className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                        {m.haulOutOrCrane}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#2D4E5E] leading-relaxed">
                      {m.skipperTip}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );

          const anchoragesSection = (
            <div className="space-y-3">
              <div className="space-y-0.5">
                <h4 className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                  Curated Anchorages ({networkDossier.anchorages.length})
                  {isAnchorageFirst ? ' · Primary Berthing Mode' : ''}
                </h4>
                {isAnchorageFirst && (
                  <p className="text-xs text-[#2D4E5E]">
                    Anchorage-first expedition hub &mdash; S/V Sur La Mer stages primarily on the hook or moorings here, with local quays and service harbors below.
                  </p>
                )}
              </div>

              <NetworkPortAnchoragesSection
                key={networkDossier.nodeId}
                anchorages={networkDossier.anchorages}
                layout={isAnchorageFirst ? 'grid' : 'stack'}
                compactFitBadge={!isAnchorageFirst}
              />
            </div>
          );

          const provisioningCard = (
            <div className="rounded-xl border border-[#D4D7C5] bg-[#E3F0F0]/70 p-3.5 text-xs space-y-1">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#1B576E] flex items-center gap-1.5">
                <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                <span>Provisioning &amp; Layover</span>
              </div>
              <p className="text-[11px] text-[#2D4E5E]">
                <strong className="text-[#09384E]">Groceries:</strong>{' '}
                {networkDossier.provisioningAndShoreside.groceries}
              </p>
              <p className="text-[11px] text-[#2D4E5E]">
                <strong className="text-[#09384E]">Chandlery:</strong>{' '}
                {networkDossier.provisioningAndShoreside.chandlery}
              </p>
              <p className="text-[11px] text-[#2D4E5E]">
                <strong className="text-[#09384E]">Layover Fit:</strong>{' '}
                {networkDossier.provisioningAndShoreside.layoverSuitability}
              </p>
            </div>
          );

          return (
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/65 p-5 space-y-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-[#D4D7C5]">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                    {networkDossier.regionLabel} &bull;{' '}
                    {isAnchorageFirst
                      ? 'ANCHORAGE-FIRST HUB'
                      : isCanalLock
                        ? 'CANAL LOCK STAGING'
                        : 'DEEP-DRAFT HUB'}{' '}
                    &bull;{' '}
                    <span className="tabular-nums">
                      {formatDDM(activeNode.lat, activeNode.lon)}
                    </span>
                  </p>
                  <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
                    {activeNode.name}
                  </h3>
                  <p className="mt-1.5 text-sm font-semibold text-[#1B576E]">
                    {networkDossier.tagline}
                  </p>
                  <p className="mt-1.5 text-xs text-[#2D4E5E] leading-relaxed max-w-3xl">
                    {networkDossier.overview}
                  </p>
                </div>
                <Link
                  href={`/voyages/ports/${encodeURIComponent(activeNode.id)}`}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
                >
                  <span>Full Port Dossier</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Approach quick strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                  <div className="font-mono text-[10px] uppercase font-bold text-[#8C6B2C] flex items-center gap-1">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    <span>Chart &amp; Depth</span>
                  </div>
                  <p className="mt-1 font-semibold text-[#09384E]">
                    {networkDossier.approachBrief.chartRef}
                  </p>
                  <p className="font-mono text-[10px] text-[#53717F] mt-0.5 tabular-nums">
                    Approach min: {activeNode.minApproachDepthFt ?? 'Deep'} ft vs {vessel.draftFt.toFixed(1)} ft draft
                  </p>
                </div>
                <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                  <div className="font-mono text-[10px] uppercase font-bold text-[#1B576E] flex items-center gap-1">
                    <Radio className="h-3 w-3" aria-hidden="true" />
                    <span>VHF Working</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] font-semibold text-[#09384E] tabular-nums">
                    {networkDossier.approachBrief.vhfWorking}
                  </p>
                </div>
                <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] p-3">
                  <div className="font-mono text-[10px] uppercase font-bold text-[#145F49] flex items-center gap-1">
                    <Plane className="h-3 w-3" aria-hidden="true" />
                    <span>Crew Airport ({networkDossier.airport.iataCode})</span>
                  </div>
                  <p className="mt-1 font-semibold text-[#09384E]">
                    {networkDossier.airport.airportName}
                  </p>
                  <p className="font-mono text-[10px] text-[#53717F] mt-0.5">
                    {networkDossier.airport.transferMinutes}
                  </p>
                </div>
              </div>

              {/* Berthing Mode Layout: Anchorage-First renders Curated Anchorages ABOVE marinas */}
              {isAnchorageFirst ? (
                <div className="space-y-5">
                  {anchoragesSection}
                  {marinasSection}
                  {provisioningCard}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 space-y-4">
                    {marinasSection}
                    {provisioningCard}
                  </div>
                  <div className="lg:col-span-7">{anchoragesSection}</div>
                </div>
              )}
            </div>
          );
        })()
      ) : (
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/65 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              FLAGSHIP MILESTONE PORT &bull; {formatDDM(activeNode.lat, activeNode.lon)}
            </p>
            <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              {activeNode.name}
            </h3>
            <p className="mt-1.5 text-xs text-[#2D4E5E] leading-relaxed">
              {flagshipPort?.tagline ??
                activeNode.berthingNotes ??
                'Full pilotage, marinas, photo-verified anchorages, fly-in airports, and shoreside dining guide live in the flagship milestone dossier.'}
            </p>
          </div>
          <Link
            href={`/ports/${encodeURIComponent(activeNode.portSlug ?? activeNode.id)}`}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
          >
            <span>Open Flagship Dossier</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
