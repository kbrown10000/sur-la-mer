import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import VoyageDossierPrintClient from '@/components/voyages/VoyageDossierPrintClient';
import { BASIN_REGISTRY } from '@/data/network/basins-and-aliases';
import { getRouteGraph } from '@/data/network/corridors';
import { NAV_NODES } from '@/data/network/nodes';
import {
  buildScenarioFromVariant,
  CURATED_VOYAGE_PRESETS,
  getVariantScenarioById,
  VOYAGE_A2_SCENARIO,
  type ExtendedVariantCode,
} from '@/data/network/voyage-presets';
import { resolveDestinationQuery } from '@/lib/alias-resolver';
import { findNavigableRoutes } from '@/lib/corridor-router';
import { buildSocialMetadata } from '@/lib/social-metadata';
import {
  mapVesselIdToQueryParam,
  resolveVesselProfileByKey,
  type DossierVesselProfileKey,
} from '@/lib/voyage-dossier';
import type { RouteOptimizationMode, VoyageScenario } from '@/types/routing';

export const metadata: Metadata = buildSocialMetadata({
  title: 'Printable Passage Dossier | Route Briefing & Float Plan — S/V Sur La Mer',
  ogTitle: 'Printable Passage Dossier — S/V Sur La Mer',
  description:
    'Print-ready cockpit passage dossier with 300-DPI vector route schematic, stop-by-stop schedule, bridge and draft clearances, lock tables, VHF directory, tolls, and border clearances.',
  ogDescription:
    'Offline-ready printable passage dossier and cockpit briefing for S/V Sur La Mer.',
  path: '/voyages/dossier',
  imagePath: '/og/passages.jpg',
  imageAlt: 'Printable Passage Dossier — S/V Sur La Mer',
});

const VALID_VARIANT_CODES: ReadonlySet<string> = new Set([
  'A1',
  'A3',
  'A4',
  'C2',
  'C3',
  'B3_CHICAGO',
]);

function pickFirst(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (Array.isArray(value) && value.length > 0) {
    return value[0]?.trim() || null;
  }
  return null;
}

function parseSafeStartDate(raw: string | null, fallback: string): string {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return fallback;
  const [y, m, d] = raw.split('-').map(Number);
  if (y < 2026 || y > 2032 || m < 1 || m > 12 || d < 1 || d > 31) {
    return fallback;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return fallback;
  }
  return raw;
}

function resolveServerInitialDossierProps(params: {
  scenario?: string | null;
  start?: string | null;
  vessel?: string | null;
  draft?: string | null;
  origin?: string | null;
  dest?: string | null;
  variant?: string | null;
  mode?: string | null;
}): {
  initialScenario: VoyageScenario;
  initialStartDateIso: string;
  initialVesselKey: DossierVesselProfileKey;
  needsRemoteScenarioFetch: boolean;
} {
  const vesselKey: DossierVesselProfileKey = mapVesselIdToQueryParam(params.vessel);
  const vessel = resolveVesselProfileByKey(vesselKey);

  // 1. Explicit variant code
  const variantUpper = params.variant?.toUpperCase() ?? null;
  if (variantUpper && VALID_VARIANT_CODES.has(variantUpper)) {
    const variantScenario = buildScenarioFromVariant(
      variantUpper as ExtendedVariantCode
    );
    return {
      initialScenario: variantScenario,
      initialStartDateIso: parseSafeStartDate(
        params.start ?? null,
        variantScenario.defaultStartDateIso
      ),
      initialVesselKey: vesselKey,
      needsRemoteScenarioFetch: false,
    };
  }

  // 2. Explicit scenario ID or slug (curated preset or variant)
  const scenarioParam = params.scenario ?? null;
  if (scenarioParam) {
    const presetMatch = CURATED_VOYAGE_PRESETS.find(
      (p) => p.id === scenarioParam || p.slug === scenarioParam
    );
    if (presetMatch) {
      return {
        initialScenario: presetMatch,
        initialStartDateIso: parseSafeStartDate(
          params.start ?? null,
          presetMatch.defaultStartDateIso
        ),
        initialVesselKey: vesselKey,
        needsRemoteScenarioFetch: false,
      };
    }

    const variantMatch = getVariantScenarioById(scenarioParam);
    if (variantMatch) {
      return {
        initialScenario: variantMatch,
        initialStartDateIso: parseSafeStartDate(
          params.start ?? null,
          variantMatch.defaultStartDateIso
        ),
        initialVesselKey: vesselKey,
        needsRemoteScenarioFetch: false,
      };
    }
  }

  // 3. Explicit origin + destination query params (pathfinder / curated pair)
  if (params.origin && params.dest) {
    const resOrigin = resolveDestinationQuery(params.origin, NAV_NODES, BASIN_REGISTRY);
    const resDest = resolveDestinationQuery(params.dest, NAV_NODES, BASIN_REGISTRY);
    if (resOrigin && resDest && resOrigin.nodeId !== resDest.nodeId) {
      const pairPreset = CURATED_VOYAGE_PRESETS.find(
        (p) =>
          p.originNodeId === resOrigin.nodeId &&
          p.destinationNodeId === resDest.nodeId
      );
      if (pairPreset) {
        return {
          initialScenario: pairPreset,
          initialStartDateIso: parseSafeStartDate(
            params.start ?? null,
            pairPreset.defaultStartDateIso
          ),
          initialVesselKey: vesselKey,
          needsRemoteScenarioFetch: Boolean(scenarioParam),
        };
      }
      const mode: RouteOptimizationMode =
        params.mode === 'mast-up-only' ||
        params.mode === 'fastest' ||
        params.mode === 'shortest' ||
        params.mode === 'lowest-risk' ||
        params.mode === 'compare-all'
          ? params.mode
          : 'compare-all';
      const startIso = parseSafeStartDate(
        params.start ?? null,
        VOYAGE_A2_SCENARIO.defaultStartDateIso
      );
      const search = findNavigableRoutes(
        {
          originNodeId: resOrigin.nodeId,
          destinationNodeId: resDest.nodeId,
          startDateIso: startIso,
          mode,
          allowMultiSeasonLayovers: true,
          maxCandidates: 1,
        },
        getRouteGraph(),
        vessel
      );
      if (search.candidates.length > 0) {
        return {
          initialScenario: search.candidates[0].scenario,
          initialStartDateIso: startIso,
          initialVesselKey: vesselKey,
          needsRemoteScenarioFetch: Boolean(scenarioParam),
        };
      }
    }
  }

  // 4. Default curated fallback (and trigger remote fetch if an unrecognized saved scenarioParam was supplied)
  return {
    initialScenario: VOYAGE_A2_SCENARIO,
    initialStartDateIso: parseSafeStartDate(
      params.start ?? null,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    ),
    initialVesselKey: vesselKey,
    needsRemoteScenarioFetch: Boolean(scenarioParam),
  };
}

export default async function VoyageDossierPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const scenarioParam = pickFirst(sp.scenario);
  const startParam = pickFirst(sp.start);
  const vesselParam = pickFirst(sp.vessel);
  const draftParam = pickFirst(sp.draft);
  const offlinePackParam = pickFirst(sp.offlinePack);
  const originParam = pickFirst(sp.origin);
  const destParam = pickFirst(sp.dest);
  const variantParam = pickFirst(sp.variant);
  const modeParam = pickFirst(sp.mode);

  const resolved = resolveServerInitialDossierProps({
    scenario: scenarioParam,
    start: startParam,
    vessel: vesselParam,
    draft: draftParam,
    origin: originParam,
    dest: destParam,
    variant: variantParam,
    mode: modeParam,
  });

  const hasExplicitStartParam = Boolean(
    startParam && parseSafeStartDate(startParam, '') !== ''
  );
  const hasExplicitVesselParam = Boolean(vesselParam);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F4E7] text-[#09384E] flex items-center justify-center p-8">
          <div className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] px-6 py-4 font-mono text-xs uppercase tracking-[0.18em] text-[#8C6B2C]">
            Preparing Printable Passage Dossier…
          </div>
        </div>
      }
    >
      <VoyageDossierPrintClient
        initialScenario={resolved.initialScenario}
        initialStartDateIso={resolved.initialStartDateIso}
        initialVesselKey={resolved.initialVesselKey}
        scenarioParam={scenarioParam}
        draftKey={draftParam}
        offlinePackId={offlinePackParam}
        needsRemoteScenarioFetch={resolved.needsRemoteScenarioFetch}
        hasExplicitStartParam={hasExplicitStartParam}
        hasExplicitVesselParam={hasExplicitVesselParam}
      />
    </Suspense>
  );
}
