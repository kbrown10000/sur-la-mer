import {
  CORRIDOR_PLAYBOOKS,
  type CorridorPlaybook,
} from '@/data/network/corridor-playbooks';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { SYSTEMS_CHECKLIST } from '@/data/yacht-specs';
import { sanitizeMaintenanceReadinessAlerts } from '@/lib/maintenance-math';
import type { VoyageRegulatoryLedger } from '@/lib/regulatory-ledger';
import { isFreshwaterOrInland } from '@/lib/transit-constraints';
import { isForbiddenReadinessProtoKey } from '@/lib/watch-bill';
import type { MaintenanceReadinessAlert } from '@/types/maintenance';
import type {
  ChecklistItemStatus,
  CountdownBucket,
  CustomReadinessItem,
  ReadinessChecklistItem,
  ReadinessProgressSummary,
} from '@/types/readiness';
import type {
  BorderClearanceRule,
  VoyageScenario,
  VoyageTimelineResult,
} from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

export const COUNTDOWN_BUCKETS: readonly CountdownBucket[] = [
  'T-14d',
  'T-48h',
  'T-12h',
  'T-0h',
];

export const COUNTDOWN_BUCKET_META: Readonly<
  Record<
    CountdownBucket,
    { label: string; horizon: string; description: string }
  >
> = {
  'T-14d': {
    label: 'T-14d · Two Weeks Out',
    horizon: '14 Days Prior',
    description:
      'Permits, transit agents, rigging/engine spares audit, and heavy passage gear.',
  },
  'T-48h': {
    label: 'T-48h · Pre-Arrival & Comms',
    horizon: '48 Hours Prior',
    description:
      'Mandatory customs portals (FRCS 48h, SailClear, GREENPOS), ditch bag, and satellite/EPIRB tests.',
  },
  'T-12h': {
    label: 'T-12h · Weather & Final Fuel',
    horizon: '12 Hours Prior',
    description:
      'Final GRIB routing check, safety/liferaft check, fuel top-off, and shore float plan.',
  },
  'T-0h': {
    label: 'T-0h · Dock Lines & Briefing',
    horizon: 'Cast-Off',
    description:
      'Through-hulls, deck hatches dogged, watch-bill & MOB crew briefing prior to slipping lines.',
  },
};

export const MAX_CHECKLIST_STATUS_KEYS = 150;
export const MAX_CUSTOM_READINESS_ITEMS = 25;

const VALID_BUCKETS = new Set<CountdownBucket>(COUNTDOWN_BUCKETS);

const UNICODE_EMOJI_STRIP_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D]/gu;

export function cleanReadinessCopy(raw: string, maxLen: number): string {
  return raw
    .replace(UNICODE_EMOJI_STRIP_REGEX, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanCopy(raw: string, maxLen: number): string {
  return cleanReadinessCopy(raw, maxLen);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function resolveApplicablePlaybooks(
  scenario: VoyageScenario
): CorridorPlaybook[] {
  const edgeIds = new Set(scenario.corridorRefs.map((r) => r.edgeId));
  const matchedIds = new Set<CorridorPlaybook['id']>();

  if (
    edgeIds.has('montreal-to-kingston-seaway') ||
    edgeIds.has('quebec-city-to-montreal') ||
    edgeIds.has('tadoussac-to-quebec-city') ||
    edgeIds.has('kingston-to-toronto')
  ) {
    matchedIds.add('st-lawrence-seaway');
  }
  if (
    edgeIds.has('catskill-to-oswego-erie-oswego') ||
    edgeIds.has('oswego-to-toronto')
  ) {
    matchedIds.add('erie-oswego-mast-down');
  }
  if (
    edgeIds.has('canaries-to-st-lucia-trades') ||
    edgeIds.has('gibraltar-to-canaries') ||
    edgeIds.has('gibraltar-to-azores-westbound') ||
    edgeIds.has('horta-to-gibraltar')
  ) {
    matchedIds.add('gibraltar-atlantic-layover');
  }
  if (
    edgeIds.has('sb-to-hawaii') ||
    edgeIds.has('hawaii-to-marquesas') ||
    edgeIds.has('cabo-to-marquesas') ||
    edgeIds.has('marquesas-to-tahiti') ||
    edgeIds.has('tahiti-to-fiji')
  ) {
    matchedIds.add('pacific-puddle-jump-south-pacific');
  }
  if (
    edgeIds.has('amalfi-to-sicily') ||
    edgeIds.has('mallorca-to-sicily') ||
    edgeIds.has('syracuse-to-corfu') ||
    edgeIds.has('corfu-to-split') ||
    edgeIds.has('corfu-to-athens') ||
    edgeIds.has('syracuse-to-athens')
  ) {
    matchedIds.add('eastern-med-meltemi-adriatic');
  }
  if (
    edgeIds.has('st-martin-to-bvi') ||
    edgeIds.has('bvi-to-nassau') ||
    edgeIds.has('st-lucia-to-grenadines') ||
    edgeIds.has('grenadines-to-grenada') ||
    edgeIds.has('grenada-to-curacao') ||
    edgeIds.has('curacao-to-panama') ||
    edgeIds.has('curacao-to-grand-cayman')
  ) {
    matchedIds.add('caribbean-hurricane-hole-arc');
  }
  if (
    edgeIds.has('st-johns-to-qaqortoq') ||
    edgeIds.has('qaqortoq-to-nuuk') ||
    edgeIds.has('halifax-to-st-johns') ||
    edgeIds.has('cabot-to-st-johns') ||
    edgeIds.has('maine-to-halifax')
  ) {
    matchedIds.add('high-latitude-greenland-ice');
  }

  return CORRIDOR_PLAYBOOKS.filter((pb) => matchedIds.has(pb.id));
}

function resolveClearanceBucket(rule: BorderClearanceRule): CountdownBucket {
  const id = rule.id.toLowerCase();
  if (
    id.includes('panama-acp') ||
    id.includes('galapagos') ||
    id.includes('french-polynesia') ||
    id.includes('greenland') ||
    id.includes('mexico') ||
    id.includes('schengen-entry-gr') ||
    id.includes('schengen-entry-hr')
  ) {
    return 'T-14d';
  }
  if (
    id.includes('fiji') ||
    id.includes('sailclear') ||
    id.includes('esearclear') ||
    id.includes('click2clear') ||
    id.includes('tonga') ||
    id.includes('spcr') ||
    id.includes('curacao') ||
    id.includes('cbsa') ||
    id.includes('cbp-roam')
  ) {
    return 'T-48h';
  }
  return 'T-48h';
}

function resolveClearanceSourceLabel(rule: BorderClearanceRule): string {
  const id = rule.id.toLowerCase();
  if (id === 'fiji-frcs-biosecurity') return 'Fiji FRCS 48h & BAF';
  if (id === 'greenland-arctic-command') return 'Arctic Command / GREENPOS';
  if (id === 'panama-acp-96h-zarpe') return 'Panama ACP 96h';
  if (id.includes('sailclear')) return 'SailClear Portal';
  if (id === 'bahamas-click2clear') return 'Bahamas Click2Clear';
  if (id === 'cbsa-trs-entry') return 'Canada CBSA TRC';
  if (id === 'cbp-roam-entry') return 'U.S. CBP ROAM';
  if (id === 'french-polynesia-douanes') return 'French Polynesia Douanes';
  return cleanCopy(rule.jurisdiction, 40) || 'Border Clearance';
}

function resolvePlaybookBucket(text: string, idx: number): CountdownBucket {
  const lower = text.toLowerCase();
  if (
    lower.includes('48h') ||
    lower.includes('48-hour') ||
    lower.includes('48 hour') ||
    lower.includes('greenpos') ||
    lower.includes('sailclear') ||
    lower.includes('frcs') ||
    lower.includes('pre-arrival') ||
    lower.includes('ice chart')
  ) {
    return 'T-48h';
  }
  if (
    lower.includes('before departing') ||
    lower.includes('before casting off') ||
    lower.includes('vhf') ||
    lower.includes('weather') ||
    lower.includes('tidal gate')
  ) {
    return 'T-12h';
  }
  return idx <= 1 ? 'T-14d' : 'T-48h';
}

function buildPlaybookShortTitle(rawLine: string): string {
  const clean = cleanCopy(rawLine, 260);
  const firstClause = clean.split(/[:;—]/)[0]?.trim() || clean;
  if (firstClause.length <= 82) {
    return firstClause;
  }
  return `${firstClause.slice(0, 79).trimEnd()}…`;
}

/**
 * Deterministically compiles the Pre-Departure Safety, Customs & Corridor
 * Countdown Checklist for any modeled voyage scenario, producing stable IDs
 * ('clr:*', 'sys:*', 'pb:*:*', 'core:*', 'custom:*') so saved checkmarks
 * survive departure-date or anchor-night adjustments.
 */
export function buildPreDepartureChecklist(
  scenario: VoyageScenario,
  timeline: VoyageTimelineResult,
  ledger: VoyageRegulatoryLedger,
  vessel: VesselEnvelope,
  customItems?: readonly CustomReadinessItem[],
  maintenanceAlerts?: readonly MaintenanceReadinessAlert[]
): ReadinessChecklistItem[] {
  const items: ReadinessChecklistItem[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (item: ReadinessChecklistItem) => {
    if (seenIds.has(item.id) || isForbiddenReadinessProtoKey(item.id)) return;
    seenIds.add(item.id);
    items.push({
      ...item,
      title: cleanCopy(item.title, 120),
      detail: cleanCopy(item.detail, 300),
      sourceLabel: cleanCopy(item.sourceLabel, 60),
    });
  };

  // 1. Auto-derived regional customs & regulatory clearances (clr:<rule.id>)
  for (const clearance of ledger.clearances) {
    const rule = clearance.rule;
    const itemId = `clr:${rule.id}`;
    const portalSuffix = rule.phoneOrPortal ? ` Portal: ${rule.phoneOrPortal}.` : '';
    const warningSuffix = rule.restrictionsWarning
      ? ` Note: ${rule.restrictionsWarning}`
      : '';
    pushUnique({
      id: itemId,
      bucket: resolveClearanceBucket(rule),
      category: 'customs',
      title: `${rule.jurisdiction} — Entry & Clearance Filing`,
      detail: `${rule.procedure}${portalSuffix}${warningSuffix}`,
      sourceLabel: resolveClearanceSourceLabel(rule),
      required: true,
    });
  }

  // 2. Vessel systems & spares readiness (sys:<sys.id>)
  const hasInlandFreshwaterLeg = scenario.corridorRefs.some((ref) => {
    const edge = CORRIDOR_EDGE_MAP.get(ref.edgeId);
    return Boolean(edge && isFreshwaterOrInland(edge.waterType));
  });

  const systemBucketMap: Record<string, CountdownBucket> = {
    'sys-sails': 'T-14d',
    'sys-engine': 'T-14d',
    'sys-water': 'T-14d',
    'sys-power': 'T-48h',
    'sys-comms': 'T-48h',
    'sys-safety': 'T-12h',
  };

  for (const sys of SYSTEMS_CHECKLIST) {
    const sparesList = sys.sparesCarried.slice(0, 3).join(', ');
    let detail = `${sys.specification} Spares: ${sparesList}.`;
    if (sys.id === 'sys-water') {
      if (vessel.watermakerRateLph <= 0) {
        detail = `Inspect ${vessel.freshWaterCapacityLiters}L fresh water tanks, deck fills, pressure pump, and filter cartridges (no RO watermaker fitted on ${vessel.name}).`;
      } else if (hasInlandFreshwaterLeg) {
        detail = `Flush & pickle ${vessel.watermakerRateLph} L/h RO watermaker before freshwater river/canal legs; sanitize ${vessel.freshWaterCapacityLiters}L tanks. Spares: ${sparesList}.`;
      }
    }
    pushUnique({
      id: `sys:${sys.id}`,
      bucket: systemBucketMap[sys.id] ?? 'T-14d',
      category:
        sys.id === 'sys-comms'
          ? 'comms'
          : sys.id === 'sys-safety'
            ? 'safety'
            : 'systems',
      title: `${sys.system} Inspection & Spares`,
      detail,
      sourceLabel: 'Systems Checklist',
      required: true,
    });
  }

  // 3. Corridor playbook gear & clearance directives (pb:<playbook.id>:<idx>)
  const applicablePlaybooks = resolveApplicablePlaybooks(scenario);
  for (const playbook of applicablePlaybooks) {
    playbook.gearAndClearanceChecklist.forEach((line, idx) => {
      pushUnique({
        id: `pb:${playbook.id}:${idx}`,
        bucket: resolvePlaybookBucket(line, idx),
        category: 'corridor',
        title: buildPlaybookShortTitle(line),
        detail: cleanCopy(line, 300),
        sourceLabel: `${playbook.shortLabel} Playbook`,
        required: true,
      });
    });
  }

  // 4. Universal & scenario-triggered core cockpit readiness items (core:<slug>)
  pushUnique({
    id: 'core:spares-impellers',
    bucket: 'T-14d',
    category: 'systems',
    title: 'Engine Impellers, Racor Filters & Rigging Spares Audit',
    detail:
      'Confirm spare raw-water impellers, primary/secondary Racor fuel filters, alternator belt, rigging pins, and sail repair kit are inventoried and accessible.',
    sourceLabel: 'Core Offshore Standard',
    required: true,
  });

  if (timeline.mastUnstepRequired) {
    pushUnique({
      id: 'core:mast-unstep-rigging',
      bucket: 'T-14d',
      category: 'corridor',
      title: 'Book Mast Crane, Cradle Supports & Unstep Rigging Plan',
      detail: `Reserve crane slot for ${vessel.name} (${vessel.operationalAirDraftFt.toFixed(1)} ft air draft -> ${vessel.unsteppedAirDraftFt?.toFixed(1) ?? '14.5'} ft folded); verify deck cradle padding or flatbed spar trucking.`,
      sourceLabel: 'Clearance Audit',
      required: true,
    });
  }

  pushUnique({
    id: 'core:ditch-bag',
    bucket: 'T-48h',
    category: 'safety',
    title: 'Pack & Verify Offshore Ditch Bag + Liferaft Hydrostatic',
    detail:
      'Verify ditch bag holds registered 406 MHz EPIRB, waterproof handheld VHF, SOLAS flares, fresh water rations, Cat-A trauma kit, passport copies, and crew medical summary.',
    sourceLabel: 'Core Offshore Standard',
    required: true,
  });

  pushUnique({
    id: 'core:comms-epirb-inreach',
    bucket: 'T-48h',
    category: 'comms',
    title: 'Test VHF 16/DSC Ch 70, AIS Class B, EPIRB & Satellite Comms',
    detail:
      'Verify NOAA SARSAT EPIRB registration matches active crew roster and shore contacts; test Starlink / Iridium GO! / Garmin inReach two-way messaging and AIS transmit.',
    sourceLabel: 'Comms & Distress',
    required: true,
  });

  const hasLongOffshoreLeg = timeline.legs.some(
    (leg) => leg.distanceNM >= 600 || leg.underwayDays >= 4
  );
  if (hasLongOffshoreLeg) {
    pushUnique({
      id: 'core:fuel-jerry-audit',
      bucket: 'T-12h',
      category: 'systems',
      title: 'Top Off Diesel Tanks, Jerry Cans & Fuel Polishing Check',
      detail: `Verify ${vessel.fuelCapacityTotalLiters}L diesel tanks topped off (${vessel.fuelUsableLiters}L usable at 80%), deck jerry cans lashed securely, and Racor bowls clear of water.`,
      sourceLabel: 'Fuel Reserve Audit',
      required: true,
    });
  }

  pushUnique({
    id: 'core:weather-grib-float-plan',
    bucket: 'T-12h',
    category: 'comms',
    title: 'Final 7-Day GRIB Weather Window & Shore Float Plan',
    detail:
      'Download latest ECMWF/GFS GRIBs, confirm departure weather window and bailout harbors, and send final Passage Dossier + crew manifest to shore emergency contact.',
    sourceLabel: 'Passage Routing',
    required: true,
  });

  pushUnique({
    id: 'core:seacocks-hatches-stowage',
    bucket: 'T-0h',
    category: 'safety',
    title: 'Pre-Departure Sea-Stowage, Hatches & Through-Hull Walkaround',
    detail:
      'Dog all foredeck hatches and hull ports, close unused seacocks, lash dinghy and deck gear, lock primary anchor on bow roller, rig jacklines, and shut off propane solenoid.',
    sourceLabel: 'Cockpit Cast-Off',
    required: true,
  });

  pushUnique({
    id: 'core:watch-briefing-mob',
    bucket: 'T-0h',
    category: 'safety',
    title: 'Crew Safety, PFD/Tether Rules, MOB & Watch Bill Briefing',
    detail:
      'Brief every crew member on night clip-in rules, chartplotter MOB button, liferaft/EPIRB locations, VHF 16 Mayday card, and the posted Offshore Watch Bill handover routine.',
    sourceLabel: 'Watch & Crew Safety',
    required: true,
  });

  // 5. Auto-surfaced Ship Maintenance Log & Spares Ledger alerts (maint:task:* / maint:spare:*)
  if (maintenanceAlerts && maintenanceAlerts.length > 0) {
    const safeAlerts = sanitizeMaintenanceReadinessAlerts(maintenanceAlerts);
    for (const alert of safeAlerts) {
      if (alert.kind === 'overdue-task' && alert.taskKey) {
        pushUnique({
          id: `maint:task:${alert.taskKey}`,
          bucket: alert.criticalForOffshore ? 'T-48h' : 'T-14d',
          category: 'systems',
          title: alert.title,
          detail: alert.detail,
          sourceLabel: 'Ship Maintenance Log',
          required: true,
        });
      } else if (alert.kind === 'low-spare' && alert.spareKey) {
        pushUnique({
          id: `maint:spare:${alert.spareKey}`,
          bucket: 'T-14d',
          category: 'systems',
          title: alert.title,
          detail: alert.detail,
          sourceLabel: 'Spares Ledger',
          required: true,
        });
      }
    }
  }

  // 6. Append custom crew checklist items (custom:<id>)
  const safeCustom = sanitizeCustomReadinessItems(customItems ?? []);
  for (const custom of safeCustom) {
    pushUnique({
      id: custom.id,
      bucket: custom.bucket,
      category: 'custom',
      title: custom.title,
      detail: custom.detail || 'Crew-added pre-departure checklist item.',
      sourceLabel: custom.createdByHandle
        ? `Crew (@${custom.createdByHandle})`
        : 'Custom Crew Item',
      required: false,
    });
  }

  // Sort stably by bucket order while preserving insertion order within each bucket
  const bucketRank = new Map<CountdownBucket, number>(
    COUNTDOWN_BUCKETS.map((b, i) => [b, i])
  );
  return items.sort(
    (a, b) => (bucketRank.get(a.bucket) ?? 0) - (bucketRank.get(b.bucket) ?? 0)
  );
}

/**
 * Sanitizes a checklist status dictionary, blocking all 13 Object.prototype
 * keys case-insensitively and bounding entry counts and string lengths.
 */
export function sanitizeChecklistStatusMap(
  raw: unknown
): Record<string, ChecklistItemStatus> {
  const out: Record<string, ChecklistItemStatus> = {};
  if (!isPlainRecord(raw)) {
    return out;
  }

  let count = 0;
  for (const key of Object.keys(raw)) {
    if (count >= MAX_CHECKLIST_STATUS_KEYS) break;
    const trimmedKey = key.trim();
    if (
      !trimmedKey ||
      trimmedKey.length > 100 ||
      isForbiddenReadinessProtoKey(trimmedKey)
    ) {
      continue;
    }
    const entry = raw[key];
    if (!isPlainRecord(entry)) continue;
    if (typeof entry.checked !== 'boolean') continue;

    const status: ChecklistItemStatus = {
      checked: entry.checked,
    };

    if (
      Object.hasOwn(entry, 'checkedByHandle') &&
      typeof entry.checkedByHandle === 'string'
    ) {
      const handle = cleanCopy(entry.checkedByHandle, 60);
      if (handle) status.checkedByHandle = handle;
    }

    if (
      Object.hasOwn(entry, 'checkedAt') &&
      typeof entry.checkedAt === 'string'
    ) {
      const ts = cleanCopy(entry.checkedAt, 40);
      if (ts) status.checkedAt = ts;
    }

    if (Object.hasOwn(entry, 'note')) {
      if (typeof entry.note === 'string') {
        const note = cleanCopy(entry.note, 200);
        if (note) status.note = note;
      } else if (entry.note === null) {
        status.note = null;
      }
    }

    out[trimmedKey] = status;
    count += 1;
  }

  return out;
}

/**
 * Sanitizes custom crew readiness items, blocking all 13 Object.prototype keys
 * case-insensitively and capping at MAX_CUSTOM_READINESS_ITEMS (25).
 */
export function sanitizeCustomReadinessItems(
  raw: unknown
): CustomReadinessItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const out: CustomReadinessItem[] = [];
  const seen = new Set<string>();

  for (const entry of raw) {
    if (out.length >= MAX_CUSTOM_READINESS_ITEMS) break;
    if (!isPlainRecord(entry)) continue;

    // Guard against prototype keys directly on custom item records
    let hasForbidden = false;
    for (const k of Object.keys(entry)) {
      if (isForbiddenReadinessProtoKey(k)) {
        hasForbidden = true;
        break;
      }
    }
    if (hasForbidden) continue;

    const rawId = Object.hasOwn(entry, 'id') ? entry.id : undefined;
    const rawBucket = Object.hasOwn(entry, 'bucket') ? entry.bucket : undefined;
    const rawTitle = Object.hasOwn(entry, 'title') ? entry.title : undefined;
    const rawDetail = Object.hasOwn(entry, 'detail') ? entry.detail : undefined;
    const rawHandle = Object.hasOwn(entry, 'createdByHandle')
      ? entry.createdByHandle
      : undefined;
    const rawCreatedAt = Object.hasOwn(entry, 'createdAt')
      ? entry.createdAt
      : undefined;

    if (typeof rawId !== 'string' || typeof rawTitle !== 'string') continue;
    const normalizedId = cleanCopy(rawId, 100);
    if (
      !normalizedId ||
      isForbiddenReadinessProtoKey(normalizedId) ||
      seen.has(normalizedId)
    ) {
      continue;
    }
    const id = normalizedId.startsWith('custom:')
      ? normalizedId
      : `custom:${normalizedId}`.slice(0, 100);
    if (seen.has(id)) continue;

    const bucket: CountdownBucket =
      typeof rawBucket === 'string' &&
      VALID_BUCKETS.has(rawBucket as CountdownBucket)
        ? (rawBucket as CountdownBucket)
        : 'T-48h';

    const title = cleanCopy(rawTitle, 120);
    if (!title) continue;

    const detail =
      typeof rawDetail === 'string' ? cleanCopy(rawDetail, 300) : '';

    const item: CustomReadinessItem = {
      id,
      bucket,
      title,
      detail,
    };

    if (typeof rawHandle === 'string') {
      const handle = cleanCopy(rawHandle, 60);
      if (handle) item.createdByHandle = handle;
    }

    if (typeof rawCreatedAt === 'string') {
      const ts = cleanCopy(rawCreatedAt, 40);
      if (ts) item.createdAt = ts;
    }

    seen.add(id);
    out.push(item);
  }

  return out;
}

/**
 * Summarizes overall and per-bucket checklist completion metrics.
 */
export function summarizeReadinessProgress(
  items: readonly ReadinessChecklistItem[],
  statusMap: Record<string, ChecklistItemStatus>
): ReadinessProgressSummary {
  const byBucket: ReadinessProgressSummary['byBucket'] = {
    'T-14d': { total: 0, completed: 0, pct: 0 },
    'T-48h': { total: 0, completed: 0, pct: 0 },
    'T-12h': { total: 0, completed: 0, pct: 0 },
    'T-0h': { total: 0, completed: 0, pct: 0 },
  };

  let completed = 0;
  let requiredTotal = 0;
  let requiredCompleted = 0;

  for (const item of items) {
    const isDone = Boolean(
      Object.prototype.hasOwnProperty.call(statusMap, item.id) &&
        statusMap[item.id]?.checked
    );
    byBucket[item.bucket].total += 1;
    if (isDone) {
      completed += 1;
      byBucket[item.bucket].completed += 1;
    }
    if (item.required) {
      requiredTotal += 1;
      if (isDone) requiredCompleted += 1;
    }
  }

  for (const bucket of COUNTDOWN_BUCKETS) {
    const b = byBucket[bucket];
    b.pct = b.total > 0 ? Math.round((b.completed / b.total) * 100) : 100;
  }

  const total = items.length;
  const completionPct =
    total > 0 ? Math.round((completed / total) * 100) : 100;

  return {
    total,
    completed,
    requiredTotal,
    requiredCompleted,
    completionPct,
    byBucket,
  };
}
