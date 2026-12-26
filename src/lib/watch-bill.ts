import { normalizeLon180 } from '@/lib/geo-antimeridian';
import { isFreshwaterOrInland } from '@/lib/transit-constraints';
import type {
  WatchBillConfig,
  WatchBillDay,
  WatchBillSchedule,
  WatchSlot,
  WatchSystemId,
} from '@/types/readiness';
import type { CorridorEdge, TimelineLegSegment } from '@/types/routing';

export const FORBIDDEN_READINESS_PROTO_KEYS = new Set<string>([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'tolocalestring',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

export function isForbiddenReadinessProtoKey(key: string): boolean {
  return FORBIDDEN_READINESS_PROTO_KEYS.has(key.toLowerCase());
}

const UNICODE_EMOJI_STRIP_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D]/gu;

function cleanText(raw: string, maxLen: number): string {
  return raw
    .replace(UNICODE_EMOJI_STRIP_REGEX, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const VALID_WATCH_SYSTEMS: ReadonlySet<WatchSystemId> = new Set([
  'three-on-six-off',
  'swedish-watch',
  'two-person-watch',
  'four-on-eight-off',
]);

export const DEFAULT_WATCHSTANDERS: readonly string[] = [
  'Jeff Burton',
  'Kevin Brown',
  'Watchstander 3',
  'Watchstander 4',
];

export const DEFAULT_WATCH_BILL_CONFIG: WatchBillConfig = {
  legNumber: 0,
  system: 'three-on-six-off',
  watchstanders: [...DEFAULT_WATCHSTANDERS],
  doggedWatches: true,
  skipperFloat: false,
  timezoneOffsetHours: 0,
  includeMaybeCrew: false,
};

export const WATCH_SYSTEM_META: Readonly<
  Record<
    WatchSystemId,
    { label: string; shortLabel: string; summary: string }
  >
> = {
  'three-on-six-off': {
    label: '3-On / 6-Off (8 × 3h Blocks)',
    shortLabel: '3-On / 6-Off',
    summary:
      'Eight crisp 3-hour watches around the clock. Ideal for 3 watchstanders (3h on, 6h rest) and naturally rotates daily for 3, 5, 6, or 7 crew.',
  },
  'swedish-watch': {
    label: 'Swedish Watch (4/4/5/6/5h)',
    shortLabel: 'Swedish Watch',
    summary:
      'Five unequal blocks (4h/4h overnight, 5h/6h/5h daylight) engineered so 2, 3, 4, or 6 crew rotate automatically into new watch hours every day.',
  },
  'two-person-watch': {
    label: '2-Person Watch (3/3 Night · 4/4 Day)',
    shortLabel: '2-Person Watch',
    summary:
      'Seven daily blocks: 3-hour night turns (21:00–09:00) paired with 4-hour daylight watches (09:00–21:00) using continuous multi-day indexing to prevent midnight double-watches.',
  },
  'four-on-eight-off': {
    label: '4-On / 8-Off (Traditional / Dogged)',
    shortLabel: '4-On / 8-Off',
    summary:
      'Classic bluewater 4-hour watches; enabling Dogged Watches splits 16:00–20:00 into two 2-hour dog watches so the rotation advances daily.',
  },
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  const clamped = Math.max(min, Math.min(max, Math.round(value)));
  return clamped === 0 ? 0 : clamped;
}

/**
 * Deterministic predicate identifying multi-day offshore or long-coastal passages
 * across the 70-corridor graph (matches 56 qualifying ocean/long-coastal corridors
 * while cleanly excluding all 13 pure inland canals, rivers, and freshwater lakes).
 */
export function isMultiDayOffshoreLeg(
  leg: Pick<TimelineLegSegment, 'underwayHours' | 'distanceNM'>,
  edge: Pick<CorridorEdge, 'id' | 'waterType'>
): boolean {
  return (
    (!isFreshwaterOrInland(edge.waterType) ||
      edge.id === 'costa-rica-to-panama') &&
    (edge.waterType === 'ocean' ||
      leg.underwayHours >= 24 ||
      leg.distanceNM >= 120)
  );
}

/**
 * Computes ship's solar/nautical timezone offset (integer hours clamped [-12, 14])
 * from the shortest-path antimeridian-safe midpoint longitude between departure and
 * arrival ports. Eliminates JavaScript -0 on Prime Meridian crossings.
 */
export function deriveLegTimezoneOffsetHours(
  fromLon: number,
  toLon: number
): number {
  if (!Number.isFinite(fromLon) || !Number.isFinite(toLon)) {
    return 0;
  }
  const dLon = ((((toLon - fromLon + 540) % 360) + 360) % 360) - 180;
  const safeMidLon = normalizeLon180(fromLon + dLon / 2);
  const raw = Math.max(-12, Math.min(14, Math.round(safeMidLon / 15)));
  return raw === 0 ? 0 : raw;
}

export function formatTimezoneOffsetLabel(offsetHours: number): string {
  const safe = clampInt(offsetHours, -12, 14, 0);
  if (safe === 0) return 'UTC+0';
  return safe > 0 ? `UTC+${safe}` : `UTC${safe}`;
}

/**
 * Strictly sanitizes partial or untrusted WatchBillConfig payloads,
 * blocking all 13 Object.prototype keys case-insensitively.
 */
function sanitizeWatchstanderList(entries: unknown): string[] {
  if (!Array.isArray(entries)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const entry of entries) {
    if (typeof entry !== 'string') continue;
    const clean = cleanText(entry, 60);
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (isForbiddenReadinessProtoKey(lower) || seen.has(lower)) continue;
    seen.add(lower);
    cleaned.push(clean);
    if (cleaned.length >= 8) break;
  }
  return cleaned;
}

export function sanitizeWatchBillConfig(
  raw?: unknown,
  fallback?: Partial<WatchBillConfig>
): WatchBillConfig {
  const fallbackWatchstanders = sanitizeWatchstanderList(
    fallback?.watchstanders
  );

  const base: WatchBillConfig = {
    legNumber: clampInt(
      fallback?.legNumber,
      0,
      30,
      DEFAULT_WATCH_BILL_CONFIG.legNumber
    ),
    system:
      fallback?.system && VALID_WATCH_SYSTEMS.has(fallback.system)
        ? fallback.system
        : DEFAULT_WATCH_BILL_CONFIG.system,
    watchstanders:
      fallbackWatchstanders.length >= 2
        ? fallbackWatchstanders
        : [...DEFAULT_WATCHSTANDERS],
    doggedWatches:
      typeof fallback?.doggedWatches === 'boolean'
        ? fallback.doggedWatches
        : DEFAULT_WATCH_BILL_CONFIG.doggedWatches,
    skipperFloat:
      typeof fallback?.skipperFloat === 'boolean'
        ? fallback.skipperFloat
        : DEFAULT_WATCH_BILL_CONFIG.skipperFloat,
    timezoneOffsetHours: clampInt(
      fallback?.timezoneOffsetHours,
      -12,
      14,
      DEFAULT_WATCH_BILL_CONFIG.timezoneOffsetHours
    ),
    includeMaybeCrew:
      typeof fallback?.includeMaybeCrew === 'boolean'
        ? fallback.includeMaybeCrew
        : DEFAULT_WATCH_BILL_CONFIG.includeMaybeCrew,
    ...(typeof fallback?.selectedWatchLegNumber === 'number' &&
    Number.isFinite(fallback.selectedWatchLegNumber)
      ? {
          selectedWatchLegNumber: clampInt(
            fallback.selectedWatchLegNumber,
            0,
            30,
            0
          ),
        }
      : {}),
  };

  if (base.watchstanders.length < 2) {
    base.watchstanders = [...DEFAULT_WATCHSTANDERS];
  }

  if (!isPlainRecord(raw)) {
    return base;
  }

  const readOwn = (key: string): unknown => {
    if (isForbiddenReadinessProtoKey(key) || !Object.hasOwn(raw, key)) {
      return undefined;
    }
    return raw[key];
  };

  const rawSystem = readOwn('system');
  const system: WatchSystemId =
    typeof rawSystem === 'string' &&
    VALID_WATCH_SYSTEMS.has(rawSystem as WatchSystemId)
      ? (rawSystem as WatchSystemId)
      : base.system;

  const rawNames = readOwn('watchstanders');
  let watchstanders = [...base.watchstanders];
  if (Array.isArray(rawNames)) {
    const cleaned = sanitizeWatchstanderList(rawNames);
    if (cleaned.length >= 2) {
      watchstanders = cleaned;
    } else if (cleaned.length === 1) {
      const filler =
        DEFAULT_WATCHSTANDERS.find(
          (name) => name.toLowerCase() !== cleaned[0].toLowerCase()
        ) ?? 'Watchstander 2';
      watchstanders = [cleaned[0], filler];
    }
  }

  const rawDogged = readOwn('doggedWatches');
  const rawSkipperFloat = readOwn('skipperFloat');
  const rawIncludeMaybe = readOwn('includeMaybeCrew');
  const rawSelectedLeg = readOwn('selectedWatchLegNumber');

  const sanitized: WatchBillConfig = {
    legNumber: clampInt(readOwn('legNumber'), 0, 30, base.legNumber),
    system,
    watchstanders,
    doggedWatches:
      typeof rawDogged === 'boolean' ? rawDogged : base.doggedWatches,
    skipperFloat:
      typeof rawSkipperFloat === 'boolean'
        ? rawSkipperFloat
        : base.skipperFloat,
    timezoneOffsetHours: clampInt(
      readOwn('timezoneOffsetHours'),
      -12,
      14,
      base.timezoneOffsetHours
    ),
    includeMaybeCrew:
      typeof rawIncludeMaybe === 'boolean'
        ? rawIncludeMaybe
        : base.includeMaybeCrew,
  };

  if (typeof rawSelectedLeg === 'number' && Number.isFinite(rawSelectedLeg)) {
    sanitized.selectedWatchLegNumber = clampInt(rawSelectedLeg, 0, 30, 0);
  } else if (base.selectedWatchLegNumber !== undefined) {
    sanitized.selectedWatchLegNumber = base.selectedWatchLegNumber;
  }

  return sanitized;
}

export function isDefaultWatchBillConfig(
  config?: Partial<WatchBillConfig> | null,
  baseline: WatchBillConfig = DEFAULT_WATCH_BILL_CONFIG
): boolean {
  if (!config) return true;
  const clean = sanitizeWatchBillConfig(config, baseline);
  if (
    clean.system !== baseline.system ||
    clean.doggedWatches !== baseline.doggedWatches ||
    clean.skipperFloat !== baseline.skipperFloat ||
    clean.timezoneOffsetHours !== baseline.timezoneOffsetHours ||
    clean.includeMaybeCrew !== baseline.includeMaybeCrew ||
    clean.watchstanders.length !== baseline.watchstanders.length
  ) {
    return false;
  }
  return clean.watchstanders.every(
    (name, idx) => name === baseline.watchstanders[idx]
  );
}

interface BlockTemplate {
  startHourUtc: number;
  endHourUtc: number;
  isDogWatch: boolean;
}

const THREE_ON_SIX_OFF_BLOCKS: readonly BlockTemplate[] = [
  { startHourUtc: 0, endHourUtc: 3, isDogWatch: false },
  { startHourUtc: 3, endHourUtc: 6, isDogWatch: false },
  { startHourUtc: 6, endHourUtc: 9, isDogWatch: false },
  { startHourUtc: 9, endHourUtc: 12, isDogWatch: false },
  { startHourUtc: 12, endHourUtc: 15, isDogWatch: false },
  { startHourUtc: 15, endHourUtc: 18, isDogWatch: false },
  { startHourUtc: 18, endHourUtc: 21, isDogWatch: false },
  { startHourUtc: 21, endHourUtc: 24, isDogWatch: false },
];

const SWEDISH_WATCH_BLOCKS: readonly BlockTemplate[] = [
  { startHourUtc: 0, endHourUtc: 4, isDogWatch: false },
  { startHourUtc: 4, endHourUtc: 8, isDogWatch: false },
  { startHourUtc: 8, endHourUtc: 13, isDogWatch: false },
  { startHourUtc: 13, endHourUtc: 19, isDogWatch: false },
  { startHourUtc: 19, endHourUtc: 24, isDogWatch: false },
];

// 7 blocks/day: 3/3 night (00-03, 03-06, 06-09, 21-24) + 4/4 day (09-13, 13-17, 17-21)
const TWO_PERSON_WATCH_BLOCKS: readonly BlockTemplate[] = [
  { startHourUtc: 0, endHourUtc: 3, isDogWatch: false },
  { startHourUtc: 3, endHourUtc: 6, isDogWatch: false },
  { startHourUtc: 6, endHourUtc: 9, isDogWatch: false },
  { startHourUtc: 9, endHourUtc: 13, isDogWatch: false },
  { startHourUtc: 13, endHourUtc: 17, isDogWatch: false },
  { startHourUtc: 17, endHourUtc: 21, isDogWatch: false },
  { startHourUtc: 21, endHourUtc: 24, isDogWatch: false },
];

const FOUR_ON_EIGHT_OFF_UNDOGGED_BLOCKS: readonly BlockTemplate[] = [
  { startHourUtc: 0, endHourUtc: 4, isDogWatch: false },
  { startHourUtc: 4, endHourUtc: 8, isDogWatch: false },
  { startHourUtc: 8, endHourUtc: 12, isDogWatch: false },
  { startHourUtc: 12, endHourUtc: 16, isDogWatch: false },
  { startHourUtc: 16, endHourUtc: 20, isDogWatch: false },
  { startHourUtc: 20, endHourUtc: 24, isDogWatch: false },
];

const FOUR_ON_EIGHT_OFF_DOGGED_BLOCKS: readonly BlockTemplate[] = [
  { startHourUtc: 0, endHourUtc: 4, isDogWatch: false },
  { startHourUtc: 4, endHourUtc: 8, isDogWatch: false },
  { startHourUtc: 8, endHourUtc: 12, isDogWatch: false },
  { startHourUtc: 12, endHourUtc: 16, isDogWatch: false },
  { startHourUtc: 16, endHourUtc: 18, isDogWatch: true },
  { startHourUtc: 18, endHourUtc: 20, isDogWatch: true },
  { startHourUtc: 20, endHourUtc: 24, isDogWatch: false },
];

function formatHourClock(hour24: number): string {
  const normalized = ((hour24 % 24) + 24) % 24;
  return `${String(normalized).padStart(2, '0')}:00`;
}

function formatUtcWindow(startHourUtc: number, endHourUtc: number): string {
  const endLabel = endHourUtc === 24 ? '00:00' : formatHourClock(endHourUtc);
  return `${formatHourClock(startHourUtc)}–${endLabel} UTC`;
}

function formatLocalWindow(
  startHourUtc: number,
  endHourUtc: number,
  tzOffsetHours: number
): { label: string; isNightWatch: boolean } {
  const localStart = (((startHourUtc + tzOffsetHours) % 24) + 24) % 24;
  const localEnd = (((endHourUtc + tzOffsetHours) % 24) + 24) % 24;
  const duration = endHourUtc - startHourUtc;
  // Midpoint local hour for accurate darkness classification (20:00–06:00 local)
  const localMid = (((localStart + duration / 2) % 24) + 24) % 24;
  const isNightWatch = localMid >= 20 || localMid < 6;
  return {
    label: `${formatHourClock(localStart)}–${formatHourClock(localEnd)} LT`,
    isNightWatch,
  };
}

export interface GenerateWatchBillOptions {
  daysCount?: number;
}

/**
 * Pure offshore watch rotation schedule generator supporting 3-on/6-off,
 * Swedish Watch, 2-Person Watch (3/3 night + 4/4 day with continuous global
 * slot indexing and odd-N stride-2 / solo-3-crew safety), and 4-on/8-off
 * (traditional or dogged) with skipper-float and non-coprime advisories.
 */
export function generateOffshoreWatchBill(
  rawConfig?: Partial<WatchBillConfig> | null,
  options?: GenerateWatchBillOptions
): WatchBillSchedule {
  const config = sanitizeWatchBillConfig(rawConfig);
  const daysCount = clampInt(options?.daysCount, 1, 14, 3);
  const advisories: string[] = [];

  let floatingSkipper: string | null = null;
  let activeWatchstanders: string[] = [...config.watchstanders];

  if (config.skipperFloat) {
    if (config.watchstanders.length >= 4) {
      floatingSkipper = config.watchstanders[0];
      activeWatchstanders = config.watchstanders.slice(1);
    } else {
      advisories.push(
        'Skipper-float requires at least 4 crew aboard; auto-disabled so every watchstander stays in the active helm rotation.'
      );
    }
  }

  const N = activeWatchstanders.length;
  const blocks: readonly BlockTemplate[] =
    config.system === 'three-on-six-off'
      ? THREE_ON_SIX_OFF_BLOCKS
      : config.system === 'swedish-watch'
        ? SWEDISH_WATCH_BLOCKS
        : config.system === 'two-person-watch'
          ? TWO_PERSON_WATCH_BLOCKS
          : config.doggedWatches
            ? FOUR_ON_EIGHT_OFF_DOGGED_BLOCKS
            : FOUR_ON_EIGHT_OFF_UNDOGGED_BLOCKS;

  const blocksPerDay = blocks.length;
  let rotatesDaily = true;

  if (config.system === 'three-on-six-off') {
    if (N === 2) {
      rotatesDaily = false;
      advisories.push(
        '3-on/6-off requires 3+ active watchstanders for a true 6-hour rest window; with 2 watchstanders this runs 3-on/3-off. Switch to 2-Person Watch or Swedish Watch for better sleep cycles.'
      );
    } else if (blocksPerDay % N === 0) {
      rotatesDaily = false;
      advisories.push(
        `Non-rotating watch alignment: ${N} active watchstanders evenly divide 8 daily 3-hour watches (8 mod ${N} = 0), so each crew stands identical clock hours every day. Switch to Swedish Watch, Dogged 4-on/8-off, or enable Skipper-Float to rotate daily.`
      );
    }
  } else if (config.system === 'swedish-watch') {
    if (blocksPerDay % N === 0) {
      rotatesDaily = false;
      advisories.push(
        `Non-rotating watch alignment: 5 active watchstanders evenly divide the 5 daily Swedish Watch blocks (5 mod 5 = 0). Enable Skipper-Float or switch to 3-on/6-off or Dogged 4-on/8-off for daily watch rotation.`
      );
    }
  } else if (config.system === 'four-on-eight-off') {
    if (N === 2) {
      advisories.push(
        '4-on/8-off with 2 watchstanders creates 4-on/4-off turns; consider 2-Person Watch for shorter 3-hour night watches.'
      );
    }
    rotatesDaily = blocksPerDay % N !== 0;
    if (!rotatesDaily) {
      advisories.push(
        config.doggedWatches
          ? `Non-rotating watch alignment: ${N} active watchstanders evenly divide the 7 dogged daily blocks (7 mod ${N} = 0). Switch to Swedish Watch or 3-on/6-off for daily rotation.`
          : `Non-rotating watch alignment: ${N} active watchstanders evenly divide 6 undogged 4-hour blocks (6 mod ${N} = 0). Enable Dogged Watches (16:00–18:00 / 18:00–20:00) so watch hours advance daily.`
      );
    }
  } else if (config.system === 'two-person-watch') {
    if (N === 2) {
      rotatesDaily = true;
    } else if (N === 3) {
      // Advisory 1 (N = 3): solo watchstander rotation with on-call standby buddy so no one stands back-to-back watches
      rotatesDaily = blocksPerDay % 3 !== 0;
      advisories.push(
        'With 3 active watchstanders on 2-Person Watch, shifts run as solo 3h night / 4h day watches with a designated standby buddy (paired 2-person teams require 4+ watchstanders to prevent back-to-back watch fatigue).'
      );
    } else if (N % 2 === 0) {
      const teamCount = N / 2;
      rotatesDaily = blocksPerDay % teamCount !== 0;
      if (!rotatesDaily) {
        advisories.push(
          `Paired 2-person watch teams (${teamCount} teams) repeat the same daily slots on a 7-block cycle; consider enabling Skipper-Float or switching watch systems.`
        );
      }
    } else {
      // Advisory 1 (odd N >= 5): stride-2 rotating pairs [(2*idx)%N, (2*idx+1)%N] -> zero back-to-back consecutive watches
      rotatesDaily = (2 * blocksPerDay) % N !== 0;
      advisories.push(
        `Odd watchstander count (${N} active crew) uses stride-2 rotating 2-person pairs so no watchstander ever stands consecutive watches across slot or midnight boundaries.`
      );
      if (!rotatesDaily) {
        advisories.push(
          `With ${N} active watchstanders on 7 daily blocks (2 × 7 mod ${N} = 0), pairings advance on the same daily clock times; enable Skipper-Float for an even 6-crew 3-team daily rotation.`
        );
      }
    }
  }

  const days: WatchBillDay[] = [];

  for (let dayIndex = 0; dayIndex < daysCount; dayIndex += 1) {
    const slots: WatchSlot[] = [];
    const hoursByWatchstander: Record<string, number> = {};
    for (const member of activeWatchstanders) {
      hoursByWatchstander[member] = 0;
    }

    for (let slotIndex = 0; slotIndex < blocksPerDay; slotIndex += 1) {
      const block = blocks[slotIndex];
      const globalIdx = dayIndex * blocksPerDay + slotIndex;
      const durationHours = block.endHourUtc - block.startHourUtc;

      let onWatch: string[];
      let standbyBuddy: string;

      if (config.system === 'two-person-watch') {
        if (N === 2) {
          onWatch = [activeWatchstanders[globalIdx % 2]];
          standbyBuddy = activeWatchstanders[(globalIdx + 1) % 2];
        } else if (N === 3) {
          onWatch = [activeWatchstanders[globalIdx % 3]];
          standbyBuddy = activeWatchstanders[(globalIdx + 1) % 3];
        } else if (N % 2 === 0) {
          const teamCount = N / 2;
          const teamIdx = globalIdx % teamCount;
          const nextTeamIdx = (globalIdx + 1) % teamCount;
          onWatch = [
            activeWatchstanders[teamIdx * 2],
            activeWatchstanders[teamIdx * 2 + 1],
          ];
          standbyBuddy = activeWatchstanders[nextTeamIdx * 2];
        } else {
          // Odd N >= 5: stride-2 rotating pairs
          const firstIdx = (2 * globalIdx) % N;
          const secondIdx = (2 * globalIdx + 1) % N;
          const nextFirstIdx = (2 * (globalIdx + 1)) % N;
          onWatch = [
            activeWatchstanders[firstIdx],
            activeWatchstanders[secondIdx],
          ];
          standbyBuddy = activeWatchstanders[nextFirstIdx];
        }
      } else {
        onWatch = [activeWatchstanders[globalIdx % N]];
        standbyBuddy = activeWatchstanders[(globalIdx + 1) % N];
      }

      for (const member of onWatch) {
        hoursByWatchstander[member] =
          (hoursByWatchstander[member] ?? 0) + durationHours;
      }

      const localInfo = formatLocalWindow(
        block.startHourUtc,
        block.endHourUtc,
        config.timezoneOffsetHours
      );

      slots.push({
        slotIndex,
        startHourUtc: block.startHourUtc,
        endHourUtc: block.endHourUtc,
        utcWindowLabel: formatUtcWindow(block.startHourUtc, block.endHourUtc),
        localWindowLabel: localInfo.label,
        onWatch,
        standbyBuddy,
        isNightWatch: localInfo.isNightWatch,
        isDogWatch: block.isDogWatch,
      });
    }

    days.push({
      dayNumber: dayIndex + 1,
      dayLabel: `Day ${dayIndex + 1}`,
      slots,
      hoursByWatchstander,
    });
  }

  const meta = WATCH_SYSTEM_META[config.system];

  return {
    config: {
      ...config,
      skipperFloat: floatingSkipper !== null,
    },
    systemLabel: meta.label,
    systemSummary: meta.summary,
    activeWatchstanders,
    floatingSkipper,
    days,
    rotatesDaily,
    advisories,
    timezoneLabel: formatTimezoneOffsetLabel(config.timezoneOffsetHours),
    totalHoursPerDay: 24,
  };
}
