'use client';

import { useSyncExternalStore } from 'react';
import type { CorridorPlaybook } from '@/data/network/corridor-playbooks';
import type { ExtendedVariantCode } from '@/data/network/voyage-presets';
import type {
  FeasibilityVerdict,
  RouteOptimizationMode,
} from '@/types/routing';

export type VoyageDeepDiveTabKey =
  | 'ports'
  | 'customizer'
  | 'budget'
  | 'watchbill'
  | 'playbooks'
  | 'provisioning'
  | 'crew';

export type VoyageVoicePanelTarget = VoyageDeepDiveTabKey | 'dossier';

export interface VoyageVoiceLegSummary {
  legNumber: number;
  edgeId: string;
  fromNodeId: string;
  toNodeId: string;
  fromName: string;
  toName: string;
  distanceNM: number;
  underwayDays: number;
  departDateIso: string;
  arriveDateIso: string;
  anchorNightsAtDest: number;
  verdict: FeasibilityVerdict;
  minBridgeClearanceFt: number | null;
  minDepthFt: number | null;
  lockCount: number;
}

export interface VoyageVoiceSnapshot {
  voyageId: string;
  title: string;
  shortTitle: string;
  originName: string;
  destinationName: string;
  startDateIso: string;
  activeOverlayMonth: number; // 1..12
  vesselName: string;
  optMode: RouteOptimizationMode;
  overallVerdict: FeasibilityVerdict;
  totalDistanceNM: number;
  totalUnderwayDays: number;
  totalLayoverDays: number;
  totalLocks: number;
  mastUnstepRequired: boolean;
  tollsTotalUsd: number;
  selectedLegIndex: number | null;
  deepDiveTab: VoyageDeepDiveTabKey;
  activePortId: string;
  activePlaybookId: string;
  legs: VoyageVoiceLegSummary[];
  lockDeadlineSummary: Array<{
    corridorName: string;
    daysSlack: number;
    status: string;
    closingDateIso: string;
  }>;
  fuelLedgerSummary: {
    totalDieselGal: number;
    criticalStopsCount: number;
    lowestReservePct: number;
  };
  // Phases 1, 3, 4 & (Phase 6 optional) cross-initiative context hooks:
  liveWeatherSummary?: {
    edgeId: string;
    bestDayIso: string;
    verdict: string;
    peakWindKts: number;
    peakWaveFt: number | null;
  } | null;
  budgetSummary?: {
    netTotalUsd: number;
    upfrontUsd: number;
    perCrewUsd: number;
    perCrewPerDayUsd: number;
    crewCount: number;
  } | null;
  readinessSummary?: {
    completionPct: number;
    completedCount: number;
    totalCount: number;
    watchSystem: string;
  } | null;
  liveVesselPosition?: {
    locationLabel: string;
    formattedCoords: string;
    sogKts: number | null;
    nextPortName: string | null;
    etaIso: string | null;
    freshnessLabel: string;
  } | null;
}

export type VoyageVoiceAction =
  | { type: 'load_preset'; presetId: string }
  | { type: 'load_variant'; variantCode: ExtendedVariantCode }
  | {
      type: 'scrub_climatology_month';
      month: number;
      applyAsDeparture?: boolean;
    }
  | {
      type: 'adjust_stop_nights';
      legIndex: number;
      nights: number;
      mode: 'set' | 'add';
    }
  | { type: 'select_leg'; legIndex: number }
  | {
      type: 'open_panel';
      panel: VoyageVoicePanelTarget;
      portNodeId?: string;
      playbookId?: CorridorPlaybook['id'];
    };

export interface VoyageVoiceActionResult {
  ok: boolean;
  summary?: string;
  error?: string;
  snapshot?: VoyageVoiceSnapshot | null;
  data?: Record<string, unknown>;
}

export interface VoyageVoiceController {
  getSnapshot: () => VoyageVoiceSnapshot;
  dispatch: (action: VoyageVoiceAction) => VoyageVoiceActionResult;
}

let activeController: VoyageVoiceController | null = null;
let cachedSnapshot: VoyageVoiceSnapshot | null = null;
const listeners = new Set<() => void>();

function emitChange(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Isolate subscriber errors so bridge notifications never break
    }
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Registers the active /voyages VoyageModelerClient ref-backed controller.
 * Returns a safe unregister cleanup that ignores stale unmounts.
 */
export function registerVoyageVoiceController(
  controller: VoyageVoiceController
): () => void {
  activeController = controller;
  cachedSnapshot = controller.getSnapshot();
  emitChange();

  return () => {
    if (activeController === controller) {
      activeController = null;
      cachedSnapshot = null;
      emitChange();
    }
  };
}

/**
 * Refreshes the cached referentially stable snapshot and notifies subscribers.
 */
export function notifyVoyageVoiceSnapshotChange(): void {
  if (!activeController) {
    if (cachedSnapshot !== null) {
      cachedSnapshot = null;
      emitChange();
    }
    return;
  }
  cachedSnapshot = activeController.getSnapshot();
  emitChange();
}

/**
 * Returns the latest referentially stable VoyageVoiceSnapshot (or null off /voyages).
 */
export function getVoyageVoiceSnapshot(): VoyageVoiceSnapshot | null {
  return cachedSnapshot;
}

/**
 * Returns true when the /voyages Route Studio controller is mounted and registered.
 */
export function isVoyageVoiceControllerRegistered(): boolean {
  return activeController !== null;
}

/**
 * Dispatches a reversible client-UI action to the mounted /voyages controller.
 */
export function dispatchVoyageVoiceAction(
  action: VoyageVoiceAction
): VoyageVoiceActionResult {
  if (!activeController) {
    return {
      ok: false,
      error:
        'Open /voyages first so First Mate can control the interactive Route Studio.',
    };
  }
  const result = activeController.dispatch(action);
  cachedSnapshot = activeController.getSnapshot();
  emitChange();
  return {
    ...result,
    snapshot: result.snapshot ?? cachedSnapshot,
  };
}

/**
 * SSR-safe React 19 hook subscribing to live /voyages state without hydration risk.
 */
export function useVoyageVoiceSnapshot(): VoyageVoiceSnapshot | null {
  return useSyncExternalStore(subscribe, getVoyageVoiceSnapshot, () => null);
}
