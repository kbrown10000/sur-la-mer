import {
  getCorridorTacticalBriefing,
  type CorridorTacticalBriefing,
} from '@/data/network/corridor-briefings';
import {
  CORRIDOR_PLAYBOOKS,
  CORRIDOR_PLAYBOOK_MAP,
  pickDefaultCorridorPlaybookId,
  type CorridorPlaybook,
} from '@/data/network/corridor-playbooks';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { computeVoyageTimeline } from '@/lib/layover-engine';
import {
  generateMultiLegFloatPlanText,
  generateMultiLegVoyageGpx,
  getVoyageGpxFilename,
} from '@/lib/nautical-gpx';
import {
  createIndexedDbOfflineStore,
  getUtf8ByteSize,
  isForbiddenOfflineKey,
  sanitizeOfflineValue,
  type OfflineStoreAdapter,
} from '@/lib/offline-storage';
import {
  computeVoyageRegulatoryLedger,
  type VoyageRegulatoryLedger,
} from '@/lib/regulatory-ledger';
import {
  buildVoyageDossierData,
  resolveVesselProfileByKey,
  type DossierVesselProfileKey,
  type VoyageDossierData,
} from '@/lib/voyage-dossier';
import {
  sanitizeGalleyCheckedIds,
  sanitizeGalleyPlanConfig,
} from '@/lib/galley-planner';
import type { VoyageBudgetOptions } from '@/types/budget';
import {
  SHOPPING_AISLE_CATEGORIES,
  type GalleyPlanConfig,
} from '@/types/galley';
import type { MaintenanceReadinessAlert } from '@/types/maintenance';
import type { PlannerAnchorage } from '@/types/planner';
import type {
  ChecklistItemStatus,
  CustomReadinessItem,
  WatchBillConfig,
} from '@/types/readiness';
import type {
  NamingDisplayMode,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export const OFFLINE_PACK_SCHEMA_VERSION = 1;
export const OFFLINE_PACKS_CHANGED_EVENT = 'slm:offline-packs-changed';

export interface OfflinePackCorridorBriefingEntry {
  edgeId: string;
  direction: 'forward' | 'reverse';
  briefing: CorridorTacticalBriefing;
}

export interface VoyageOfflineFieldPack {
  schemaVersion: 1;
  packId: string;
  voyageId: string;
  scenarioSlug: string;
  title: string;
  routeSummary: string;
  vesselKey: DossierVesselProfileKey;
  startDateIso: string;
  namingMode: NamingDisplayMode;
  savedAtIso: string;
  sizeBytes: number;
  scenario: VoyageScenario;
  customAnchorages: PlannerAnchorage[];
  budgetOptions?: Partial<VoyageBudgetOptions>;
  watchBillConfig?: Partial<WatchBillConfig>;
  checklistStatus?: Record<string, ChecklistItemStatus>;
  customChecklistItems?: CustomReadinessItem[];
  maintenanceAlerts?: MaintenanceReadinessAlert[];
  galleyConfig?: Partial<GalleyPlanConfig>;
  galleyCheckedIds?: string[];
  dossier: VoyageDossierData;
  corridorBriefings: OfflinePackCorridorBriefingEntry[];
  playbooks: CorridorPlaybook[];
  gpxXml: string;
  gpxFilename: string;
  floatPlanText: string;
  dossierUrl: string;
}

export interface BuildVoyageOfflineFieldPackParams {
  scenario: VoyageScenario;
  startDateIso?: string;
  vesselKey?: DossierVesselProfileKey;
  vessel?: VesselEnvelope;
  namingMode?: NamingDisplayMode;
  timeline?: VoyageTimelineResult;
  ledger?: VoyageRegulatoryLedger;
  customAnchorages?: readonly PlannerAnchorage[];
  budgetOptions?: Partial<VoyageBudgetOptions>;
  watchBillConfig?: Partial<WatchBillConfig>;
  checklistStatus?: Record<string, ChecklistItemStatus>;
  customChecklistItems?: CustomReadinessItem[];
  maintenanceAlerts?: MaintenanceReadinessAlert[];
  galleyConfig?: Partial<GalleyPlanConfig>;
  galleyCheckedIds?: string[];
  savedAtIso?: string;
}

const defaultFieldPackStore: OfflineStoreAdapter<VoyageOfflineFieldPack> =
  createIndexedDbOfflineStore<VoyageOfflineFieldPack>('field_packs');

function notifyPacksChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OFFLINE_PACKS_CHANGED_EVENT));
  }
}

export function normalizeBaseVoyageId(scenarioId: string): string {
  return (scenarioId || 'voyage').trim().replace(/-custom$/, '') || 'voyage';
}

export function buildOfflinePackId(
  voyageId: string,
  vesselKey: DossierVesselProfileKey
): string {
  const safeVoyage = normalizeBaseVoyageId(voyageId)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return `pack:${safeVoyage || 'voyage'}:${vesselKey}`;
}

export function selectRelevantPlaybooksForScenario(
  scenario: VoyageScenario
): CorridorPlaybook[] {
  const selectedIds = new Set<CorridorPlaybook['id']>();
  const defaultId = pickDefaultCorridorPlaybookId(scenario);

  const edgeIds = new Set(scenario.corridorRefs.map((r) => r.edgeId));
  const basins = new Set<string>();
  const addNodeBasin = (nodeId: string) => {
    const node = NAV_NODE_MAP.get(nodeId);
    if (node) {
      basins.add(node.basin);
      basins.add(node.basinId);
    }
  };
  addNodeBasin(scenario.originNodeId);
  addNodeBasin(scenario.destinationNodeId);
  for (const ref of scenario.corridorRefs) {
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    if (!edge) continue;
    addNodeBasin(edge.fromNodeId);
    addNodeBasin(edge.toNodeId);
  }

  if (
    basins.has('st_lawrence_seaway') ||
    basins.has('st_lawrence_estuary') ||
    basins.has('great_lakes')
  ) {
    selectedIds.add('st-lawrence-seaway');
  }
  if (
    edgeIds.has('catskill-to-oswego-erie-oswego') ||
    edgeIds.has('oswego-to-toronto') ||
    basins.has('inland_canal_us')
  ) {
    selectedIds.add('erie-oswego-mast-down');
  }
  if (
    edgeIds.has('canaries-to-st-lucia-trades') ||
    edgeIds.has('gibraltar-to-canaries') ||
    edgeIds.has('gibraltar-to-azores-westbound')
  ) {
    selectedIds.add('gibraltar-atlantic-layover');
  }
  if (basins.has('central_pacific') || basins.has('south_pacific')) {
    selectedIds.add('pacific-puddle-jump-south-pacific');
  }
  if (
    basins.has('mediterranean') ||
    basins.has('eastern_mediterranean') ||
    basins.has('adriatic')
  ) {
    selectedIds.add('eastern-med-meltemi-adriatic');
  }
  if (basins.has('caribbean')) {
    selectedIds.add('caribbean-hurricane-hole-arc');
  }
  if (basins.has('subarctic_atlantic')) {
    selectedIds.add('high-latitude-greenland-ice');
  }

  if (selectedIds.size === 0) {
    selectedIds.add(defaultId);
  }

  const ordered: CorridorPlaybook[] = [];
  if (selectedIds.has(defaultId)) {
    const defaultPlaybook = CORRIDOR_PLAYBOOK_MAP.get(defaultId);
    if (defaultPlaybook) {
      ordered.push(defaultPlaybook);
    }
  }
  for (const playbook of CORRIDOR_PLAYBOOKS) {
    if (selectedIds.has(playbook.id) && !ordered.some((p) => p.id === playbook.id)) {
      ordered.push(playbook);
    }
  }
  return ordered;
}

/**
 * Pure builder assembling a self-contained Voyage Offline Field Pack with all
 * port dossiers, corridor tactical briefings, operational playbooks, lock tables,
 * watch bill, readiness checklist, budget/kitty, 300-DPI vector schematic data,
 * Multi-Leg GPX 1.1 XML, and plain-text Float Plan.
 */
export function buildVoyageOfflineFieldPack(
  params: BuildVoyageOfflineFieldPackParams
): VoyageOfflineFieldPack {
  const vesselKey: DossierVesselProfileKey = params.vesselKey ?? 'sur-la-mer';
  const vessel = params.vessel ?? resolveVesselProfileByKey(vesselKey);
  const startDateIso = (
    params.startDateIso ||
    params.scenario.defaultStartDateIso ||
    '2027-10-15'
  ).slice(0, 10);
  const namingMode: NamingDisplayMode = params.namingMode ?? 'dual';
  const savedAtIso = params.savedAtIso ?? new Date().toISOString();
  const customAnchorages = Array.isArray(params.customAnchorages)
    ? [...params.customAnchorages]
    : [];

  const syncedScenario: VoyageScenario = {
    ...params.scenario,
    defaultStartDateIso: startDateIso,
  };

  const timeline =
    params.timeline ??
    computeVoyageTimeline(
      syncedScenario,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      vessel,
      startDateIso
    );

  const ledger =
    params.ledger ??
    computeVoyageRegulatoryLedger(
      syncedScenario,
      NAV_NODE_MAP,
      CORRIDOR_EDGE_MAP,
      vessel
    );

  const dossier = buildVoyageDossierData(
    syncedScenario,
    timeline,
    vessel,
    customAnchorages,
    ledger,
    {
      budgetOptions: params.budgetOptions,
      watchBillConfig: params.watchBillConfig,
      checklistStatus: params.checklistStatus,
      customChecklistItems: params.customChecklistItems,
      maintenanceAlerts: params.maintenanceAlerts,
      galleyConfig: params.galleyConfig,
      galleyCheckedIds: params.galleyCheckedIds,
    }
  );

  const seenBriefingKeys = new Set<string>();
  const corridorBriefings: OfflinePackCorridorBriefingEntry[] = [];
  for (const ref of syncedScenario.corridorRefs) {
    const dir = ref.direction === 'reverse' ? 'reverse' : 'forward';
    const key = `${ref.edgeId}:${dir}`;
    if (seenBriefingKeys.has(key)) continue;
    seenBriefingKeys.add(key);
    corridorBriefings.push({
      edgeId: ref.edgeId,
      direction: dir,
      briefing: getCorridorTacticalBriefing(ref.edgeId, dir),
    });
  }

  const playbooks = selectRelevantPlaybooksForScenario(syncedScenario);
  const gpxXml = generateMultiLegVoyageGpx(
    syncedScenario,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP,
    vessel,
    new Date(savedAtIso),
    customAnchorages
  );
  const gpxFilename = getVoyageGpxFilename(syncedScenario);
  const floatPlanText = generateMultiLegFloatPlanText(
    syncedScenario,
    CORRIDOR_EDGE_MAP,
    NAV_NODE_MAP,
    vessel,
    timeline,
    ledger,
    customAnchorages,
    dossier.budgetAndKitty
  );

  const voyageId = normalizeBaseVoyageId(syncedScenario.id);
  const packId = buildOfflinePackId(voyageId, vesselKey);
  const originName =
    NAV_NODE_MAP.get(syncedScenario.originNodeId)?.shortName ??
    syncedScenario.originNodeId;
  const destName =
    NAV_NODE_MAP.get(syncedScenario.destinationNodeId)?.shortName ??
    syncedScenario.destinationNodeId;
  const routeSummary = `${originName} → ${destName} · ${Math.round(
    timeline.totalDistanceNM
  ).toLocaleString('en-US')} NM · ${syncedScenario.corridorRefs.length} legs`;

  const dossierUrl = `/voyages/dossier?offlinePack=${encodeURIComponent(packId)}`;

  const draftPack: VoyageOfflineFieldPack = {
    schemaVersion: OFFLINE_PACK_SCHEMA_VERSION,
    packId,
    voyageId,
    scenarioSlug: syncedScenario.slug,
    title: syncedScenario.title,
    routeSummary,
    vesselKey,
    startDateIso,
    namingMode,
    savedAtIso,
    sizeBytes: 0,
    scenario: syncedScenario,
    customAnchorages,
    ...(params.budgetOptions ? { budgetOptions: params.budgetOptions } : {}),
    ...(params.watchBillConfig ? { watchBillConfig: params.watchBillConfig } : {}),
    ...(params.checklistStatus ? { checklistStatus: params.checklistStatus } : {}),
    ...(params.customChecklistItems
      ? { customChecklistItems: params.customChecklistItems }
      : {}),
    ...(dossier.watchBillAndReadiness.maintenanceAlerts.length > 0
      ? { maintenanceAlerts: dossier.watchBillAndReadiness.maintenanceAlerts }
      : {}),
    ...(params.galleyConfig
      ? {
          galleyConfig: sanitizeGalleyPlanConfig(params.galleyConfig, {
            crewCount: dossier.galleySheet.config.crewCount,
            passageDays: dossier.galleySheet.config.passageDays,
            safetyReserveDays: dossier.galleySheet.config.safetyReserveDays,
            maxLegIndex: Math.max(0, timeline.legs.length - 1),
          }),
        }
      : {}),
    ...(dossier.galleySheet.checkedIds.length > 0
      ? { galleyCheckedIds: [...dossier.galleySheet.checkedIds] }
      : {}),
    dossier,
    corridorBriefings,
    playbooks,
    gpxXml,
    gpxFilename,
    floatPlanText,
    dossierUrl,
  };

  const sizeBytes = getUtf8ByteSize(draftPack);
  return {
    ...draftPack,
    sizeBytes,
  };
}

export async function saveOfflineFieldPack(
  pack: VoyageOfflineFieldPack,
  store: OfflineStoreAdapter<VoyageOfflineFieldPack> = defaultFieldPackStore
): Promise<VoyageOfflineFieldPack> {
  const clean = sanitizeOfflineValue(pack);
  const measured: VoyageOfflineFieldPack = {
    ...clean,
    sizeBytes: clean.sizeBytes > 0 ? clean.sizeBytes : getUtf8ByteSize(clean),
  };
  await store.put(measured.packId, measured);
  notifyPacksChanged();
  return measured;
}

export async function getOfflineFieldPack(
  packId: string,
  store: OfflineStoreAdapter<VoyageOfflineFieldPack> = defaultFieldPackStore
): Promise<VoyageOfflineFieldPack | null> {
  if (!packId || typeof packId !== 'string') return null;
  const found = await store.get(packId.trim());
  if (!found || found.schemaVersion !== OFFLINE_PACK_SCHEMA_VERSION) {
    return null;
  }
  return found;
}

export async function findOfflineFieldPackByVoyageId(
  voyageId: string,
  vesselKey?: DossierVesselProfileKey,
  store: OfflineStoreAdapter<VoyageOfflineFieldPack> = defaultFieldPackStore
): Promise<VoyageOfflineFieldPack | null> {
  const normalized = normalizeBaseVoyageId(voyageId);
  if (vesselKey) {
    const direct = await getOfflineFieldPack(
      buildOfflinePackId(normalized, vesselKey),
      store
    );
    if (direct) return direct;
  }
  const all = await listOfflineFieldPacks(store);
  return (
    all.find(
      (p) =>
        p.voyageId === normalized ||
        p.scenario.id === voyageId ||
        p.scenarioSlug === voyageId
    ) ?? null
  );
}

export async function listOfflineFieldPacks(
  store: OfflineStoreAdapter<VoyageOfflineFieldPack> = defaultFieldPackStore
): Promise<VoyageOfflineFieldPack[]> {
  const all = await store.getAll();
  return all
    .filter(
      (item): item is VoyageOfflineFieldPack =>
        Boolean(item) &&
        item.schemaVersion === OFFLINE_PACK_SCHEMA_VERSION &&
        typeof item.packId === 'string' &&
        item.packId.length > 0
    )
    .sort((a, b) => (b.savedAtIso || '').localeCompare(a.savedAtIso || ''));
}

export async function deleteOfflineFieldPack(
  packId: string,
  store: OfflineStoreAdapter<VoyageOfflineFieldPack> = defaultFieldPackStore
): Promise<void> {
  if (!packId) return;
  await store.delete(packId);
  notifyPacksChanged();
}

export async function clearAllOfflineFieldPacks(
  store: OfflineStoreAdapter<VoyageOfflineFieldPack> = defaultFieldPackStore
): Promise<void> {
  await store.clear();
  notifyPacksChanged();
}

export function serializeOfflinePackJson(pack: VoyageOfflineFieldPack): string {
  return JSON.stringify(pack, null, 2);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isSafeOfflineDossierUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/voyages/dossier') || trimmed.startsWith('//')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed, 'https://local.invalid');
    if (parsed.origin !== 'https://local.invalid') return false;
    return (
      parsed.pathname === '/voyages/dossier' ||
      parsed.pathname.startsWith('/voyages/dossier/')
    );
  } catch {
    return false;
  }
}

export function parseOfflinePackJson(raw: string): VoyageOfflineFieldPack | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    let hasForbidden = false;
    const parsed: unknown = JSON.parse(raw, (key, value) => {
      if (key !== '' && isForbiddenOfflineKey(key)) {
        hasForbidden = true;
        return undefined;
      }
      return value;
    });
    if (hasForbidden || !isPlainRecord(parsed)) return null;
    const candidate = parsed as Partial<VoyageOfflineFieldPack>;
    const trimmedPackId =
      typeof candidate.packId === 'string' ? candidate.packId.trim() : '';
    const trimmedVoyageId =
      typeof candidate.voyageId === 'string' ? candidate.voyageId.trim() : '';

    if (
      candidate.schemaVersion !== OFFLINE_PACK_SCHEMA_VERSION ||
      !trimmedPackId ||
      isForbiddenOfflineKey(trimmedPackId) ||
      !trimmedVoyageId ||
      isForbiddenOfflineKey(trimmedVoyageId) ||
      typeof candidate.gpxXml !== 'string' ||
      !isPlainRecord(candidate.scenario) ||
      !isPlainRecord(candidate.dossier) ||
      !Array.isArray(candidate.corridorBriefings) ||
      !Array.isArray(candidate.playbooks) ||
      !Array.isArray(candidate.customAnchorages) ||
      !isSafeOfflineDossierUrl(candidate.dossierUrl)
    ) {
      return null;
    }
    if (
      candidate.galleyConfig !== undefined &&
      !isPlainRecord(candidate.galleyConfig)
    ) {
      return null;
    }
    if (
      candidate.galleyCheckedIds !== undefined &&
      !Array.isArray(candidate.galleyCheckedIds)
    ) {
      return null;
    }
    const candidateDossier = candidate.dossier as Partial<VoyageDossierData>;
    if (candidateDossier.galleySheet !== undefined) {
      if (
        !isPlainRecord(candidateDossier.galleySheet) ||
        !isPlainRecord(candidateDossier.galleySheet.config) ||
        !Array.isArray(candidateDossier.galleySheet.dayPlans) ||
        !Array.isArray(candidateDossier.galleySheet.stowageZones) ||
        !Array.isArray(candidateDossier.galleySheet.allShoppingItems) ||
        !isPlainRecord(candidateDossier.galleySheet.shoppingByCategory)
      ) {
        return null;
      }
      const candidateShoppingByCategory = candidateDossier.galleySheet
        .shoppingByCategory as Record<string, unknown>;
      const allRequiredAislesValid = SHOPPING_AISLE_CATEGORIES.every((cat) =>
        Array.isArray(candidateShoppingByCategory[cat])
      );
      const allBucketsAreArrays = Object.values(
        candidateShoppingByCategory
      ).every((bucket) => Array.isArray(bucket));
      if (!allRequiredAislesValid || !allBucketsAreArrays) {
        return null;
      }
    }

    const sanitizedPack = sanitizeOfflineValue({
      ...(candidate as VoyageOfflineFieldPack),
      packId: trimmedPackId,
      voyageId: trimmedVoyageId,
      dossierUrl: candidate.dossierUrl.trim(),
    });
    const maxLegIndex = Array.isArray(sanitizedPack.scenario?.corridorRefs)
      ? Math.max(0, sanitizedPack.scenario.corridorRefs.length - 1)
      : 0;
    if (sanitizedPack.dossier?.galleySheet) {
      sanitizedPack.dossier.galleySheet.config = sanitizeGalleyPlanConfig(
        sanitizedPack.dossier.galleySheet.config,
        { maxLegIndex }
      );
      sanitizedPack.dossier.galleySheet.checkedIds = sanitizeGalleyCheckedIds(
        sanitizedPack.dossier.galleySheet.checkedIds
      );
    }
    if (sanitizedPack.galleyConfig) {
      const sheetConfig = sanitizedPack.dossier?.galleySheet?.config;
      sanitizedPack.galleyConfig = sanitizeGalleyPlanConfig(
        sanitizedPack.galleyConfig,
        {
          crewCount: sheetConfig?.crewCount,
          passageDays: sheetConfig?.passageDays,
          safetyReserveDays: sheetConfig?.safetyReserveDays,
          maxLegIndex,
        }
      );
    }
    if (sanitizedPack.galleyCheckedIds) {
      sanitizedPack.galleyCheckedIds = sanitizeGalleyCheckedIds(
        sanitizedPack.galleyCheckedIds
      );
    }
    return sanitizedPack;
  } catch {
    return null;
  }
}

export function formatPackSizeKb(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return '0 KB';
  if (sizeBytes < 1024) return '1 KB';
  const kb = sizeBytes / 1024;
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(2)} MB`;
  }
  return `${Math.round(kb).toLocaleString('en-US')} KB`;
}
