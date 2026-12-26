import { BASIN_REGISTRY } from '@/data/network/basins-and-aliases';
import {
  CORRIDOR_PLAYBOOKS,
  CORRIDOR_PLAYBOOK_MAP,
  type CorridorPlaybook,
} from '@/data/network/corridor-playbooks';
import { NAV_NODE_MAP, NAV_NODES } from '@/data/network/nodes';
import { NETWORK_PORT_DOSSIER_MAP } from '@/data/network/port-dossiers';
import {
  buildScenarioFromVariant,
  CURATED_VOYAGE_PRESETS,
  getVariantScenarioById,
  VOYAGE_A2_SCENARIO,
  VOYAGE_VARIANT_SUMMARIES,
  type ExtendedVariantCode,
} from '@/data/network/voyage-presets';
import { CANONICAL_PORTS } from '@/data/ports';
import { resolveDestinationQuery } from '@/lib/alias-resolver';
import type { GeminiToolCall } from '@/lib/gemini-live-audio';
import {
  getMonthClimatologyBrief,
  MONTH_FULL_NAMES,
} from '@/lib/voyage-chart-overlays';
import {
  dispatchVoyageVoiceAction,
  getVoyageVoiceSnapshot,
  isVoyageVoiceControllerRegistered,
  type VoyageVoiceLegSummary,
  type VoyageVoicePanelTarget,
  type VoyageVoiceSnapshot,
} from '@/lib/voyage-voice-bridge';
import {
  describeCurrentPage,
  isAllowedGuidePath,
} from '@/lib/voice-guide-prompt';
import {
  executeVoiceGuideTool,
  type VoiceToolExecutionResult,
} from '@/lib/voice-guide-tools';
import type { VoyageScenario } from '@/types/routing';

const FORBIDDEN_PROTO_KEYS = new Set([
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

const UNICODE_EMOJI_DINGBAT_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D\u20E3]/gu;

export interface VoiceToolRouterLike {
  push: (path: string) => void;
}

export interface ExecuteVoiceToolCallContext {
  currentPath?: string;
  router?: VoiceToolRouterLike;
  navigate?: (path: string) => void;
  appendTranscript?: (
    role: 'user' | 'guide' | 'system',
    text: string,
    mergeWithLast: boolean
  ) => void;
  soundConch?: () => boolean;
  playRadioTrack?: (trackId: string) => void;
  stopRadio?: () => void;
  fetchImpl?: typeof fetch;
}

export type ResolvedPresetMatch =
  | { kind: 'preset'; id: string; preset: VoyageScenario }
  | {
      kind: 'variant';
      id: string;
      variantCode: ExtendedVariantCode;
      scenario: VoyageScenario;
    };

export interface ResolvedRouteStop {
  legIndex: number;
  legNumber: number;
  nodeId: string;
  name: string;
}

export function isForbiddenVoiceKey(key: string): boolean {
  if (typeof key !== 'string') return false;
  return FORBIDDEN_PROTO_KEYS.has(key.trim().toLowerCase());
}

export function sanitizeToolArgs(
  rawArgs: unknown
): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null);
  if (!rawArgs || typeof rawArgs !== 'object' || Array.isArray(rawArgs)) {
    return out;
  }
  for (const [key, value] of Object.entries(rawArgs as Record<string, unknown>)) {
    if (isForbiddenVoiceKey(key)) continue;
    out[key] = value;
  }
  return out;
}

function normalizeQueryText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || isForbiddenVoiceKey(trimmed.toLowerCase())) return '';
  return trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const ROUTE_CODE_QUALIFIERS = new Set([
  'load',
  'open',
  'show',
  'switch',
  'variant',
  'voyage',
  'route',
  'preset',
  'corridor',
  'scenario',
]);

function hasWholePhrase(haystack: string, needle: string): boolean {
  if (!needle || haystack.length < needle.length) return false;
  if (haystack === needle) return true;
  return ` ${haystack} `.includes(` ${needle} `);
}

function hasWholeWordPrefix(label: string, query: string): boolean {
  if (!query || label.length < query.length) return false;
  return label === query || label.startsWith(`${query} `);
}

function hasRouteCodeQualifier(norm: string): boolean {
  return norm.split(' ').some((token) => ROUTE_CODE_QUALIFIERS.has(token));
}

function matchesAliasPhrase(norm: string, phrase: string): boolean {
  if (norm === phrase) return true;
  if (phrase.length <= 2) {
    return hasWholePhrase(norm, phrase) && hasRouteCodeQualifier(norm);
  }
  return hasWholePhrase(norm, phrase);
}

/**
 * Formats any text into concise spoken-friendly copy with zero markdown bullets,
 * asterisks, raw URLs, or emojis/dingbats.
 */
export function toSpokenText(raw: string, maxLen = 280): string {
  if (typeof raw !== 'string') return '';
  const scanLimit = Math.max(4096, maxLen * 8);
  const bounded = raw.length > scanLimit ? raw.slice(0, scanLimit) : raw;
  const cleaned = bounded
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(?:https?|ftp):\/\/\S+/gi, '')
    .replace(/\b(?:javascript|data|vbscript):\S*/gi, '')
    .replace(/www\.\S+/gi, '')
    .replace(/(^|\n)\s*[-*•]+\s+/g, '$1')
    .replace(/[*_`~#>]+/g, '')
    .replace(/[→➔➜]/g, ' to ')
    .replace(UNICODE_EMOJI_DINGBAT_REGEX, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

const MONTH_NAME_MAP: ReadonlyMap<string, number> = new Map([
  ['jan', 1],
  ['january', 1],
  ['feb', 2],
  ['february', 2],
  ['mar', 3],
  ['march', 3],
  ['apr', 4],
  ['april', 4],
  ['may', 5],
  ['jun', 6],
  ['june', 6],
  ['jul', 7],
  ['july', 7],
  ['aug', 8],
  ['august', 8],
  ['sep', 9],
  ['sept', 9],
  ['september', 9],
  ['oct', 10],
  ['october', 10],
  ['nov', 11],
  ['november', 11],
  ['dec', 12],
  ['december', 12],
]);

/**
 * Resolves a calendar month from numeric values (clamping finite numbers into 1..12)
 * or English month names/abbreviations (e.g. "September", "Sep").
 */
export function resolveMonthNumber(rawMonth: unknown): number | null {
  if (typeof rawMonth === 'number') {
    if (!Number.isFinite(rawMonth)) return null;
    return Math.max(1, Math.min(12, Math.round(rawMonth)));
  }
  if (typeof rawMonth === 'string') {
    const trimmed = rawMonth.trim();
    if (!trimmed || isForbiddenVoiceKey(trimmed.toLowerCase())) return null;
    if (/^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed)) return null;
      return Math.max(1, Math.min(12, Math.round(parsed)));
    }
    const norm = normalizeQueryText(trimmed);
    const direct = MONTH_NAME_MAP.get(norm);
    if (direct !== undefined) return direct;
    // Check if any token in a phrase like "mid september" matches a month name
    for (const token of norm.split(' ')) {
      const tokenMatch = MONTH_NAME_MAP.get(token);
      if (tokenMatch !== undefined) return tokenMatch;
    }
  }
  return null;
}

export function clampStopNights(rawNights: unknown): number | null {
  const num =
    typeof rawNights === 'number'
      ? rawNights
      : typeof rawNights === 'string' && /^[+-]?\d+(\.\d+)?$/.test(rawNights.trim())
        ? Number(rawNights.trim())
        : Number.NaN;
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(30, Math.round(num)));
}

export function clampLegNumber(
  rawLeg: unknown,
  totalLegs: number
): number | null {
  if (totalLegs <= 0) return null;
  const num =
    typeof rawLeg === 'number'
      ? rawLeg
      : typeof rawLeg === 'string' && /^[+-]?\d+(\.\d+)?$/.test(rawLeg.trim())
        ? Number(rawLeg.trim())
        : Number.NaN;
  if (!Number.isFinite(num)) return null;
  return Math.max(1, Math.min(totalLegs, Math.round(num)));
}

const PRESET_ALIAS_HINTS: ReadonlyArray<{
  presetId: string;
  phrases: readonly string[];
}> = [
  {
    presetId: 'sb-to-amalfi-2027',
    phrases: [
      'flagship',
      'amalfi',
      'amalfi coast',
      'santa barbara to amalfi',
      'sb to amalfi',
      'italy flagship',
      'blue dot flagship',
    ],
  },
  {
    presetId: 'sb-to-lake-america-seaway',
    phrases: [
      'santa barbara to toronto',
      'santa barbara to lake america',
      'santa barbara to lake ontario',
      'pacific to lake ontario',
      'pacific to toronto',
      'voyage a',
      'voyage a2',
      'a2',
      'lake america',
      'great lakes',
    ],
  },
  {
    presetId: 'fl-to-toronto-seaway',
    phrases: [
      'florida to toronto',
      'miami to toronto',
      'seaway express',
      'gulf stream seaway',
      'voyage b1',
      'b1',
    ],
  },
  {
    presetId: 'fl-to-toronto-erie',
    phrases: [
      'erie canal',
      'hudson erie',
      'hudson and erie',
      'erie oswego',
      'florida to toronto erie',
      'florida to toronto mast down',
      'mast down toronto',
      'voyage b2',
      'b2',
    ],
  },
  {
    presetId: 'gibraltar-to-toronto-trades',
    phrases: [
      'gibraltar to toronto',
      'trade wind return',
      'gibraltar westbound',
      'voyage c',
      'voyage c1',
      'c1',
    ],
  },
  {
    presetId: 'sb-to-south-pacific',
    phrases: [
      'south pacific',
      'santa barbara to hawaii',
      'santa barbara to tahiti',
      'santa barbara to fiji',
      'pacific puddle jump',
      'hawaii marquesas tahiti fiji',
      'puddle jump',
      'tahiti',
      'fiji',
      'marquesas',
      'hawaii',
    ],
  },
  {
    presetId: 'gibraltar-to-greece-croatia',
    phrases: [
      'gibraltar to greece',
      'gibraltar to croatia',
      'gibraltar to greece and croatia',
      'eastern med',
      'eastern mediterranean',
      'greece and croatia',
      'sicily greece croatia',
      'adriatic',
      'corfu',
      'split croatia',
      'greece',
      'croatia',
    ],
  },
  {
    presetId: 'caribbean-island-hop',
    phrases: [
      'caribbean',
      'caribbean island hop',
      'bvi to curacao',
      'bvi to grenada',
      'grenadines',
      'abc islands',
      'leewards windwards',
      'island hop',
    ],
  },
  {
    presetId: 'maine-to-greenland',
    phrases: [
      'maine to greenland',
      'greenland',
      'bar harbor to nuuk',
      'newfoundland and greenland',
      'iceberg alley',
      'high latitude',
      'nuuk',
    ],
  },
];

const VARIANT_ALIAS_HINTS: ReadonlyArray<{
  code: ExtendedVariantCode;
  phrases: readonly string[];
}> = [
  { code: 'A1', phrases: ['a1', 'variant a1', 'gulf staging', 'santa barbara to key west'] },
  { code: 'A3', phrases: ['a3', 'variant a3', 'santa barbara erie canal'] },
  { code: 'A4', phrases: ['a4', 'variant a4', 'great loop', 'americas great loop'] },
  { code: 'C2', phrases: ['c2', 'variant c2', 'azores bermuda south arc'] },
  { code: 'C3', phrases: ['c3', 'variant c3', 'direct northern westbound'] },
  { code: 'B3_CHICAGO', phrases: ['b3', 'b3 chicago', 'variant b3', 'chicago', 'welland to chicago'] },
];

/**
 * Resolves a spoken or slugged preset/variant query across all 9 curated presets
 * and 6 extended corridor variants.
 */
export function resolvePresetQuery(
  rawQuery: unknown
): ResolvedPresetMatch | null {
  if (typeof rawQuery !== 'string') return null;
  const rawTrimmed = rawQuery.trim();
  if (!rawTrimmed || isForbiddenVoiceKey(rawTrimmed.toLowerCase())) return null;

  // 1. Exact ID or slug match on curated presets
  const exactPreset = CURATED_VOYAGE_PRESETS.find(
    (p) =>
      p.id.toLowerCase() === rawTrimmed.toLowerCase() ||
      p.slug.toLowerCase() === rawTrimmed.toLowerCase()
  );
  if (exactPreset) {
    return { kind: 'preset', id: exactPreset.id, preset: exactPreset };
  }

  // 2. Exact variant ID or code match
  const exactVariant = getVariantScenarioById(rawTrimmed);
  if (exactVariant) {
    const codeMatch = VARIANT_ALIAS_HINTS.find((v) =>
      hasWholePhrase(
        normalizeQueryText(exactVariant.id),
        v.code.toLowerCase().replace('_chicago', '')
      )
    );
    if (codeMatch) {
      return {
        kind: 'variant',
        id: exactVariant.id,
        variantCode: codeMatch.code,
        scenario: exactVariant,
      };
    }
  }

  const norm = normalizeQueryText(rawTrimmed);
  if (!norm) return null;

  // 3. Exact phrase match on variant aliases (prioritized if user specifically asks for A1/A3/A4/C2/C3/B3/Great Loop/Chicago)
  for (const hint of VARIANT_ALIAS_HINTS) {
    if (hint.phrases.some((p) => matchesAliasPhrase(norm, p))) {
      const scenario = buildScenarioFromVariant(hint.code);
      return {
        kind: 'variant',
        id: scenario.id,
        variantCode: hint.code,
        scenario,
      };
    }
  }

  // 4. Score all 9 curated presets by explicit aliases + title/shortTitle/endpoint overlap
  const queryTokens = new Set(norm.split(' ').filter((t) => t.length >= 2));
  let bestPreset: VoyageScenario | null = null;
  let bestScore = 0;

  for (const preset of CURATED_VOYAGE_PRESETS) {
    let score = 0;
    const aliasEntry = PRESET_ALIAS_HINTS.find((h) => h.presetId === preset.id);
    if (aliasEntry) {
      for (const phrase of aliasEntry.phrases) {
        if (norm === phrase) {
          score = Math.max(score, 100);
        } else if (matchesAliasPhrase(norm, phrase)) {
          score = Math.max(score, 65 + phrase.length);
        } else if (hasWholePhrase(phrase, norm) && norm.length >= 4) {
          score = Math.max(score, 55);
        }
      }
    }

    const haystack = normalizeQueryText(
      `${preset.id} ${preset.shortTitle ?? ''} ${preset.title} ${preset.regionGroup ?? ''}`
    );
    if (hasWholePhrase(haystack, norm) && norm.length >= 4) {
      score = Math.max(score, 60);
    }

    const haystackTokens = new Set(haystack.split(' ').filter((t) => t.length >= 2));
    let overlap = 0;
    for (const token of queryTokens) {
      if (token === 'to' || token === 'via' || token === 'the' || token === 'and') continue;
      if (haystackTokens.has(token)) {
        overlap += 1;
      }
    }
    if (overlap >= 2) {
      score = Math.max(score, overlap * 22);
    } else if (overlap === 1 && queryTokens.size === 1) {
      score = Math.max(score, 30);
    }

    if (score > bestScore) {
      bestScore = score;
      bestPreset = preset;
    }
  }

  if (bestPreset && bestScore >= 30) {
    return { kind: 'preset', id: bestPreset.id, preset: bestPreset };
  }

  // 5. Fallback: check "origin to dest" pattern via alias resolver
  const toSplit = norm.split(/\s+to\s+/);
  if (toSplit.length === 2) {
    const orig = resolveDestinationQuery(toSplit[0], NAV_NODES, BASIN_REGISTRY);
    const dest = resolveDestinationQuery(toSplit[1], NAV_NODES, BASIN_REGISTRY);
    if (orig && dest) {
      const pairPreset = CURATED_VOYAGE_PRESETS.find(
        (p) => p.originNodeId === orig.nodeId && p.destinationNodeId === dest.nodeId
      );
      if (pairPreset) {
        return { kind: 'preset', id: pairPreset.id, preset: pairPreset };
      }
    }
  }

  // 6. Check VOYAGE_VARIANT_SUMMARIES title match as last resort
  for (const summary of VOYAGE_VARIANT_SUMMARIES) {
    if (hasWholePhrase(normalizeQueryText(summary.title), norm) && norm.length >= 5) {
      const scenario = buildScenarioFromVariant(summary.code);
      return {
        kind: 'variant',
        id: scenario.id,
        variantCode: summary.code,
        scenario,
      };
    }
  }

  return null;
}

const PLAYBOOK_ALIAS_HINTS: ReadonlyArray<{
  id: CorridorPlaybook['id'];
  phrases: readonly string[];
}> = [
  {
    id: 'st-lawrence-seaway',
    phrases: [
      'seaway',
      'st lawrence',
      'saint lawrence',
      'mlo',
      '7 locks',
      'seven locks',
      'montreal to kingston',
      'seaway lock',
      'great lakes',
    ],
  },
  {
    id: 'erie-oswego-mast-down',
    phrases: [
      'erie',
      'oswego',
      'erie oswego',
      'erie canal',
      'hudson',
      'mast down',
      'mast unstep',
      'catskill',
    ],
  },
  {
    id: 'gibraltar-atlantic-layover',
    phrases: [
      'gibraltar',
      'atlantic layover',
      'westbound',
      'canaries',
      'trade wind',
      'winter layover',
    ],
  },
  {
    id: 'pacific-puddle-jump-south-pacific',
    phrases: [
      'pacific',
      'puddle jump',
      'south pacific',
      'tahiti',
      'fiji',
      'marquesas',
      'hawaii',
      'french polynesia',
      'dateline',
    ],
  },
  {
    id: 'eastern-med-meltemi-adriatic',
    phrases: [
      'eastern med',
      'mediterranean',
      'meltemi',
      'adriatic',
      'bora',
      'greece',
      'croatia',
      'messina',
      'corfu',
      'split',
    ],
  },
  {
    id: 'caribbean-hurricane-hole-arc',
    phrases: [
      'caribbean',
      'hurricane hole',
      'bvi',
      'grenadines',
      'grenada',
      'curacao',
      'sailclear',
      'abc islands',
    ],
  },
  {
    id: 'high-latitude-greenland-ice',
    phrases: [
      'greenland',
      'arctic',
      'ice',
      'storisen',
      'iceberg',
      'newfoundland',
      'greenpos',
      'nuuk',
      'qaqortoq',
    ],
  },
];

/**
 * Resolves any of the 7 regional operational playbooks by ID or natural spoken topic.
 */
export function resolvePlaybookQuery(
  rawQuery: unknown
): CorridorPlaybook | null {
  if (typeof rawQuery !== 'string') return null;
  const rawTrimmed = rawQuery.trim();
  if (!rawTrimmed || isForbiddenVoiceKey(rawTrimmed.toLowerCase())) return null;

  const exact = CORRIDOR_PLAYBOOK_MAP.get(rawTrimmed);
  if (exact) return exact;

  const norm = normalizeQueryText(rawTrimmed);
  if (!norm) return null;

  let best: CorridorPlaybook | null = null;
  let bestScore = 0;

  for (const pb of CORRIDOR_PLAYBOOKS) {
    let score = 0;
    const hint = PLAYBOOK_ALIAS_HINTS.find((h) => h.id === pb.id);
    if (hint) {
      for (const phrase of hint.phrases) {
        if (norm === phrase) score = Math.max(score, 100);
        else if (hasWholePhrase(norm, phrase)) score = Math.max(score, 60 + phrase.length);
        else if (hasWholePhrase(phrase, norm) && norm.length >= 4) score = Math.max(score, 50);
      }
    }

    const haystack = normalizeQueryText(`${pb.id} ${pb.shortLabel} ${pb.title}`);
    if (hasWholePhrase(haystack, norm) && norm.length >= 4) {
      score = Math.max(score, 55);
    }

    if (score > bestScore) {
      bestScore = score;
      best = pb;
    }
  }

  return bestScore >= 40 ? best : null;
}

/**
 * Resolves a harbor name/node ID against the destination stops of the active route legs.
 */
export function resolveRouteStopQuery(
  rawQuery: unknown,
  legs: readonly VoyageVoiceLegSummary[]
): ResolvedRouteStop | null {
  if (typeof rawQuery !== 'string' || legs.length === 0) return null;
  const norm = normalizeQueryText(rawQuery);
  if (!norm) return null;

  // 1. Score all active legs so exact/prefix shortName & nodeId beat province substrings
  // (e.g. "Quebec" matches "Québec City" over "Tadoussac, Québec").
  let bestMatch: ResolvedRouteStop | null = null;
  let bestScore = 0;

  for (let idx = 0; idx < legs.length; idx += 1) {
    const leg = legs[idx];
    const node = NAV_NODE_MAP.get(leg.toNodeId);
    const idNorm = normalizeQueryText(leg.toNodeId);
    const shortNorm = normalizeQueryText(node?.shortName ?? leg.toName);
    const legNameNorm = normalizeQueryText(leg.toName);
    const fullNameNorm = normalizeQueryText(node?.name ?? '');

    let score = 0;
    if (idNorm === norm || shortNorm === norm || legNameNorm === norm) {
      score = 100;
    } else if (
      hasWholeWordPrefix(shortNorm, norm) ||
      hasWholeWordPrefix(legNameNorm, norm)
    ) {
      score = 85;
    } else if (hasWholeWordPrefix(idNorm, norm)) {
      score = 80;
    } else if (
      norm.length >= 3 &&
      (hasWholePhrase(shortNorm, norm) || hasWholePhrase(legNameNorm, norm))
    ) {
      score = 70;
    } else if (hasWholeWordPrefix(fullNameNorm, norm)) {
      score = 60;
    } else if (
      norm.length >= 4 &&
      ((shortNorm.length >= 3 && hasWholePhrase(norm, shortNorm)) ||
        (idNorm.length >= 3 && hasWholePhrase(norm, idNorm)))
    ) {
      score = 55;
    } else if (norm.length >= 3 && hasWholePhrase(fullNameNorm, norm)) {
      score = 30;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = {
        legIndex: idx,
        legNumber: leg.legNumber,
        nodeId: leg.toNodeId,
        name: node?.shortName ?? leg.toName,
      };
    }
  }

  if (bestMatch && bestScore >= 30) {
    return bestMatch;
  }

  // 2. Alias resolver fallback (e.g. "Lake America" -> "toronto")
  const resolved = resolveDestinationQuery(rawQuery, NAV_NODES, BASIN_REGISTRY);
  if (resolved) {
    const idx = legs.findIndex((leg) => leg.toNodeId === resolved.nodeId);
    if (idx >= 0) {
      const leg = legs[idx];
      const node = NAV_NODE_MAP.get(leg.toNodeId);
      return {
        legIndex: idx,
        legNumber: leg.legNumber,
        nodeId: leg.toNodeId,
        name: node?.shortName ?? leg.toName,
      };
    }
  }

  return null;
}

export function resolveNetworkPortNodeId(
  rawQuery: unknown,
  legs?: readonly VoyageVoiceLegSummary[]
): string | null {
  if (typeof rawQuery !== 'string') return null;
  const norm = normalizeQueryText(rawQuery);
  if (!norm) return null;

  if (legs && legs.length > 0) {
    const stopMatch = resolveRouteStopQuery(rawQuery, legs);
    if (stopMatch) return stopMatch.nodeId;
    // Also check origin of leg 0
    const firstLeg = legs[0];
    const originNode = NAV_NODE_MAP.get(firstLeg.fromNodeId);
    const originNames = [
      normalizeQueryText(firstLeg.fromNodeId),
      normalizeQueryText(firstLeg.fromName),
      normalizeQueryText(originNode?.shortName ?? ''),
    ];
    if (
      originNames.some(
        (c) =>
          c &&
          (c === norm ||
            (norm.length >= 3 &&
              (hasWholeWordPrefix(c, norm) || hasWholePhrase(c, norm))))
      )
    ) {
      return firstLeg.fromNodeId;
    }
  }

  const resolved = resolveDestinationQuery(rawQuery, NAV_NODES, BASIN_REGISTRY);
  return resolved?.nodeId ?? null;
}

const PANEL_ALIASES: ReadonlyMap<string, VoyageVoicePanelTarget> = new Map([
  ['ports', 'ports'],
  ['port', 'ports'],
  ['dossiers', 'ports'],
  ['marinas', 'ports'],
  ['customizer', 'customizer'],
  ['stops', 'customizer'],
  ['stop_customizer', 'customizer'],
  ['anchorages', 'customizer'],
  ['budget', 'budget'],
  ['kitty', 'budget'],
  ['cruising_kitty', 'budget'],
  ['costs', 'budget'],
  ['watchbill', 'watchbill'],
  ['watch_bill', 'watchbill'],
  ['watch', 'watchbill'],
  ['checklist', 'watchbill'],
  ['readiness', 'watchbill'],
  ['playbooks', 'playbooks'],
  ['playbook', 'playbooks'],
  ['locks', 'playbooks'],
  ['provisioning', 'provisioning'],
  ['tanks', 'provisioning'],
  ['fuel', 'provisioning'],
  ['crew', 'crew'],
  ['signup', 'crew'],
  ['dossier', 'dossier'],
  ['print', 'dossier'],
  ['float_plan', 'dossier'],
  ['printable_dossier', 'dossier'],
]);

function resolvePanelTarget(raw: unknown): VoyageVoicePanelTarget | null {
  if (typeof raw !== 'string') return null;
  const norm = normalizeQueryText(raw).replace(/\s+/g, '_');
  if (!norm) return null;
  return PANEL_ALIASES.get(norm) ?? null;
}

function buildActivePortSpokenBrief(portId: string): Record<string, unknown> | null {
  const node = NAV_NODE_MAP.get(portId);
  const netDossier = NETWORK_PORT_DOSSIER_MAP.get(portId);
  if (netDossier && node) {
    return {
      nodeId: portId,
      name: toSpokenText(node.name),
      tagline: toSpokenText(netDossier.tagline),
      vhfWorking: toSpokenText(netDossier.approachBrief.vhfWorking),
      airport: `${netDossier.airport.iataCode} (${toSpokenText(netDossier.airport.airportName)})`,
      topMarina: netDossier.marinas[0]?.name
        ? toSpokenText(netDossier.marinas[0].name)
        : null,
    };
  }
  const canonical = node?.portSlug
    ? CANONICAL_PORTS.find((p) => p.slug === node.portSlug)
    : CANONICAL_PORTS.find((p) => p.slug === portId);
  if (canonical) {
    return {
      nodeId: portId,
      name: toSpokenText(canonical.name),
      tagline: toSpokenText(canonical.tagline),
      arrivalWindow: canonical.arrivalWindow,
      signatureDrink: toSpokenText(canonical.signatureDrink),
    };
  }
  return null;
}

function buildSpokenContextData(
  snap: VoyageVoiceSnapshot,
  focus: string
): Record<string, unknown> {
  const selectedLeg =
    snap.selectedLegIndex !== null
      ? snap.legs[snap.selectedLegIndex] ?? null
      : snap.legs[0] ?? null;

  const base: Record<string, unknown> = {
    voyageId: snap.voyageId,
    title: toSpokenText(snap.title),
    shortTitle: toSpokenText(snap.shortTitle),
    originName: toSpokenText(snap.originName),
    destinationName: toSpokenText(snap.destinationName),
    startDateIso: snap.startDateIso,
    activeOverlayMonth: snap.activeOverlayMonth,
    activeOverlayMonthName:
      MONTH_FULL_NAMES[Math.max(0, Math.min(11, snap.activeOverlayMonth - 1))],
    vesselName: toSpokenText(snap.vesselName),
    optMode: snap.optMode,
    overallVerdict: snap.overallVerdict,
    totalDistanceNM: snap.totalDistanceNM,
    totalUnderwayDays: snap.totalUnderwayDays,
    totalLayoverDays: snap.totalLayoverDays,
    totalLocks: snap.totalLocks,
    mastUnstepRequired: snap.mastUnstepRequired,
    tollsTotalUsd: snap.tollsTotalUsd,
    legCount: snap.legs.length,
    deepDiveTab: snap.deepDiveTab,
    lockDeadlineSummary: snap.lockDeadlineSummary.map((d) => ({
      corridorName: toSpokenText(d.corridorName),
      daysSlack: d.daysSlack,
      status: d.status,
      closingDateIso: d.closingDateIso,
    })),
    fuelLedgerSummary: snap.fuelLedgerSummary,
  };

  if (focus === 'active_leg' || focus === 'all' || focus === 'summary') {
    base.selectedLeg = selectedLeg
      ? {
          ...selectedLeg,
          fromName: toSpokenText(selectedLeg.fromName),
          toName: toSpokenText(selectedLeg.toName),
        }
      : null;
    base.activePortBrief = buildActivePortSpokenBrief(snap.activePortId);
  }
  if (focus === 'weather' || focus === 'all' || focus === 'summary') {
    base.liveWeatherSummary = snap.liveWeatherSummary ?? null;
  }
  if (focus === 'budget' || focus === 'all' || focus === 'summary') {
    base.budgetSummary = snap.budgetSummary ?? null;
  }
  if (focus === 'readiness' || focus === 'all' || focus === 'summary') {
    base.readinessSummary = snap.readinessSummary ?? null;
  }
  if (snap.liveVesselPosition) {
    base.liveVesselPosition = snap.liveVesselPosition;
  }

  return base;
}

function finalizeResult(
  result: VoiceToolExecutionResult,
  ctx: ExecuteVoiceToolCallContext
): VoiceToolExecutionResult {
  const sanitizedSummary =
    toSpokenText(result.summary ?? '', 180) ||
    (result.ok ? 'Action completed' : 'Action failed');
  const sanitizedResult: VoiceToolExecutionResult = {
    ...result,
    summary: sanitizedSummary,
  };
  if (ctx.appendTranscript && sanitizedResult.summary) {
    ctx.appendTranscript('system', sanitizedResult.summary, false);
  }
  return sanitizedResult;
}

/**
 * Unified, pure-testable executor for all First Mate (/voyages) + site-wide Voice Guide tools.
 * Strictly read-only & reversible client-UI actions ONLY — zero server/DB mutations.
 */
export async function executeVoiceToolCall(
  call: Pick<GeminiToolCall, 'name' | 'args'> & { id?: string },
  ctx: ExecuteVoiceToolCallContext
): Promise<VoiceToolExecutionResult> {
  const safeArgs = sanitizeToolArgs(call.args);
  const navigate = (path: string) => {
    if (ctx.navigate) {
      ctx.navigate(path);
    } else if (ctx.router) {
      ctx.router.push(path);
    }
  };

  switch (call.name) {
    case 'navigate_to_page': {
      const targetPath =
        typeof safeArgs.path === 'string' ? safeArgs.path.trim() : '';
      if (!isAllowedGuidePath(targetPath)) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Blocked invalid route',
            error:
              'Unsupported route path. Use a canonical S/V Sur La Mer route, /voyages, /voyages/dossier, /voyages/ports/<id>, or /ports/<slug>.',
          },
          ctx
        );
      }

      // If already on /voyages (controller registered) and targeting /voyages?scenario=... or ?variant=...,
      // delegate directly to in-place route update instead of pushing a duplicate navigation.
      const [withoutHash] = targetPath.split('#');
      const [pathname, queryPart] = withoutHash.split('?');
      const cleanPathname = pathname || '/';
      if (cleanPathname === '/voyages' && queryPart && isVoyageVoiceControllerRegistered()) {
        const params = new URLSearchParams(queryPart);
        const scenarioParam = params.get('scenario') ?? params.get('variant');
        if (scenarioParam) {
          const match = resolvePresetQuery(scenarioParam);
          if (match) {
            const actionRes =
              match.kind === 'preset'
                ? dispatchVoyageVoiceAction({
                    type: 'load_preset',
                    presetId: match.id,
                  })
                : dispatchVoyageVoiceAction({
                    type: 'load_variant',
                    variantCode: match.variantCode,
                  });
            const label =
              match.kind === 'preset'
                ? toSpokenText(match.preset.shortTitle ?? match.preset.title)
                : toSpokenText(match.scenario.title);
            return finalizeResult(
              {
                ok: actionRes.ok,
                summary: actionRes.ok
                  ? `Loaded ${label} in-place`
                  : actionRes.error ?? 'Could not load voyage preset.',
                error: actionRes.ok ? undefined : actionRes.error,
                data: {
                  delegatedInPlace: true,
                  presetId: match.id,
                  title: label,
                  snapshot: actionRes.snapshot
                    ? buildSpokenContextData(actionRes.snapshot, 'summary')
                    : null,
                },
              },
              ctx
            );
          }
        }
      }

      navigate(targetPath);
      return finalizeResult(
        {
          ok: true,
          summary: `Opened ${cleanPathname}`,
          data: {
            navigatedTo: targetPath,
            pageContext: toSpokenText(describeCurrentPage(targetPath)),
          },
        },
        ctx
      );
    }

    case 'get_active_voyage_context': {
      const snap = getVoyageVoiceSnapshot();
      if (!snap) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Route Studio is not open',
            error:
              'Open /voyages first to inspect live Route Studio telemetry, or ask me to load a voyage preset.',
          },
          ctx
        );
      }
      const rawFocus =
        typeof safeArgs.focus === 'string'
          ? safeArgs.focus.trim().toLowerCase()
          : 'summary';
      const allowedFocus = new Set([
        'summary',
        'active_leg',
        'weather',
        'budget',
        'readiness',
        'all',
      ]);
      const focus = allowedFocus.has(rawFocus) ? rawFocus : 'summary';

      return finalizeResult(
        {
          ok: true,
          summary: `Checked active voyage telemetry (${toSpokenText(snap.shortTitle)})`,
          data: buildSpokenContextData(snap, focus),
        },
        ctx
      );
    }

    case 'load_voyage_preset': {
      const match = resolvePresetQuery(safeArgs.query);
      if (!match) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Voyage preset not recognized',
            error:
              'Could not match that route preset. Try Santa Barbara to Amalfi, Santa Barbara to Toronto, Florida to Toronto, Gibraltar to Toronto, South Pacific, Gibraltar to Greece, Caribbean, or Maine to Greenland.',
          },
          ctx
        );
      }

      const displayTitle =
        match.kind === 'preset'
          ? toSpokenText(match.preset.shortTitle ?? match.preset.title)
          : toSpokenText(match.scenario.title);

      if (!isVoyageVoiceControllerRegistered()) {
        const targetPath =
          match.kind === 'preset'
            ? `/voyages?scenario=${encodeURIComponent(match.id)}`
            : `/voyages?variant=${encodeURIComponent(match.variantCode)}`;
        navigate(targetPath);
        return finalizeResult(
          {
            ok: true,
            summary: `Opening ${displayTitle} in Route Studio`,
            data: {
              navigatedTo: targetPath,
              presetId: match.id,
              title: displayTitle,
            },
          },
          ctx
        );
      }

      const actionRes =
        match.kind === 'preset'
          ? dispatchVoyageVoiceAction({ type: 'load_preset', presetId: match.id })
          : dispatchVoyageVoiceAction({
              type: 'load_variant',
              variantCode: match.variantCode,
            });
      const snap = actionRes.snapshot ?? getVoyageVoiceSnapshot();
      return finalizeResult(
        {
          ok: actionRes.ok,
          summary: actionRes.ok
            ? `Loaded ${displayTitle}`
            : actionRes.error ?? 'Could not load preset.',
          error: actionRes.ok ? undefined : actionRes.error,
          data: {
            presetId: match.id,
            title: displayTitle,
            ...(snap ? buildSpokenContextData(snap, 'summary') : {}),
          },
        },
        ctx
      );
    }

    case 'scrub_climatology_month': {
      const month = resolveMonthNumber(safeArgs.month);
      if (month === null) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Invalid month requested',
            error:
              'Specify a calendar month from 1 to 12 or a month name such as September.',
          },
          ctx
        );
      }

      if (!isVoyageVoiceControllerRegistered()) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Open /voyages first to scrub chart',
            error:
              'Open /voyages first so First Mate can scrub the seasonal wind, current, and hazard overlay.',
          },
          ctx
        );
      }

      const applyAsDeparture = safeArgs.apply_as_departure === true;
      const monthName = MONTH_FULL_NAMES[month - 1];
      const actionRes = dispatchVoyageVoiceAction({
        type: 'scrub_climatology_month',
        month,
        applyAsDeparture,
      });

      const snap = actionRes.snapshot ?? getVoyageVoiceSnapshot();
      const baseVoyageId = (snap?.voyageId ?? '').replace(/-custom$/, '');
      const scenarioForBrief =
        CURATED_VOYAGE_PRESETS.find(
          (p) => p.id === snap?.voyageId || p.id === baseVoyageId
        ) ??
        getVariantScenarioById(snap?.voyageId ?? '') ??
        getVariantScenarioById(baseVoyageId) ??
        VOYAGE_A2_SCENARIO;
      const brief = getMonthClimatologyBrief(
        month,
        scenarioForBrief,
        snap?.startDateIso
      );

      const seawayBadge = brief.summaryBadges.find((b) => b.id === 'seaway');
      const erieBadge = brief.summaryBadges.find((b) => b.id === 'erie-oswego');
      const seaIceBadge = brief.summaryBadges.find((b) => b.id === 'sea-ice');

      return finalizeResult(
        {
          ok: actionRes.ok,
          summary: actionRes.ok
            ? applyAsDeparture
              ? `Moved departure to ${monthName}`
              : `Scrubbed chart to ${monthName}`
            : toSpokenText(actionRes.error ?? 'Could not update chart month.', 180),
          error: actionRes.ok ? undefined : actionRes.error,
          data: {
            month,
            monthName,
            applyAsDeparture,
            startDateIso: snap?.startDateIso ?? null,
            activeOverlayMonth: snap?.activeOverlayMonth ?? month,
            climatologyBrief: {
              monthLabel: brief.monthLabel,
              headline: toSpokenText(brief.ariaValueText),
              seaway: `${brief.seawayOpen ? 'open' : 'closed'} (${toSpokenText(seawayBadge?.detail ?? brief.seawayStatus)})`,
              erieOswego: `${brief.erieOpen ? 'open' : 'closed'} (${toSpokenText(erieBadge?.detail ?? brief.erieStatus)})`,
              hurricanes: `${brief.hurricaneSeverity} (${brief.hurricaneActive ? 'active' : 'clear'})`,
              seaIce: toSpokenText(seaIceBadge?.detail ?? 'clear'),
              activeHazardsCount: brief.activeHazardsCount,
            },
          },
        },
        ctx
      );
    }

    case 'adjust_stop_nights': {
      const nights = clampStopNights(safeArgs.nights);
      if (nights === null) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Invalid nights count',
            error: 'Provide a whole number of nights between 0 and 30.',
          },
          ctx
        );
      }

      if (!isVoyageVoiceControllerRegistered()) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Open /voyages first to adjust stops',
            error:
              'Open /voyages first to adjust anchorage nights along the active route.',
          },
          ctx
        );
      }

      const snapBefore = getVoyageVoiceSnapshot();
      if (!snapBefore || snapBefore.legs.length === 0) {
        return finalizeResult(
          {
            ok: false,
            summary: 'No active voyage legs',
            error: 'Load a voyage on /voyages before adjusting stop nights.',
          },
          ctx
        );
      }

      const stop = resolveRouteStopQuery(safeArgs.stop_query, snapBefore.legs);
      if (!stop) {
        const stopList = snapBefore.legs
          .map((l) => toSpokenText(l.toName))
          .join(', ');
        return finalizeResult(
          {
            ok: false,
            summary: 'Stop not found on active route',
            error: `That harbor is not a destination stop on the active voyage. Active stops: ${stopList}.`,
          },
          ctx
        );
      }

      const mode: 'set' | 'add' =
        typeof safeArgs.mode === 'string' &&
        safeArgs.mode.trim().toLowerCase() === 'add'
          ? 'add'
          : 'set';

      const actionRes = dispatchVoyageVoiceAction({
        type: 'adjust_stop_nights',
        legIndex: stop.legIndex,
        nights,
        mode,
      });

      const snapAfter = actionRes.snapshot ?? getVoyageVoiceSnapshot();
      const updatedLeg = snapAfter?.legs[stop.legIndex] ?? null;
      const worstDeadline =
        snapAfter && snapAfter.lockDeadlineSummary.length > 0
          ? [...snapAfter.lockDeadlineSummary].sort(
              (a, b) => a.daysSlack - b.daysSlack
            )[0]
          : null;

      return finalizeResult(
        {
          ok: actionRes.ok,
          summary: actionRes.ok
            ? mode === 'add'
              ? `Added ${nights} nights in ${stop.name}`
              : `Set ${stop.name} stay to ${nights} nights`
            : toSpokenText(actionRes.error ?? 'Could not adjust stop nights.', 180),
          error: actionRes.ok ? undefined : actionRes.error,
          data: {
            stopName: toSpokenText(stop.name),
            nodeId: stop.nodeId,
            legNumber: stop.legNumber,
            mode,
            requestedNights: nights,
            updatedAnchorNights: updatedLeg?.anchorNightsAtDest ?? nights,
            updatedArriveDateIso: updatedLeg?.arriveDateIso ?? null,
            totalLayoverDays: snapAfter?.totalLayoverDays ?? null,
            worstLockDeadline: worstDeadline
              ? {
                  corridorName: toSpokenText(worstDeadline.corridorName),
                  daysSlack: worstDeadline.daysSlack,
                  status: worstDeadline.status,
                  closingDateIso: worstDeadline.closingDateIso,
                }
              : null,
          },
        },
        ctx
      );
    }

    case 'select_voyage_leg': {
      if (!isVoyageVoiceControllerRegistered()) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Open /voyages first to inspect legs',
            error:
              'Open /voyages first so First Mate can select and inspect an individual voyage leg.',
          },
          ctx
        );
      }

      const snapBefore = getVoyageVoiceSnapshot();
      const totalLegs = snapBefore?.legs.length ?? 0;
      const legNumber = clampLegNumber(safeArgs.leg_number, totalLegs);
      if (legNumber === null) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Invalid leg number',
            error: 'Provide a valid leg number starting at 1.',
          },
          ctx
        );
      }

      const actionRes = dispatchVoyageVoiceAction({
        type: 'select_leg',
        legIndex: legNumber - 1,
      });
      const snapAfter = actionRes.snapshot ?? getVoyageVoiceSnapshot();
      const leg = snapAfter?.legs[legNumber - 1] ?? null;
      const matchingWeather =
        leg && snapAfter?.liveWeatherSummary?.edgeId === leg.edgeId
          ? snapAfter.liveWeatherSummary
          : null;

      const succeeded = actionRes.ok && Boolean(leg);
      return finalizeResult(
        {
          ok: succeeded,
          summary:
            succeeded && leg
              ? `Selected Leg ${leg.legNumber}: ${toSpokenText(leg.fromName)} to ${toSpokenText(leg.toName)}`
              : toSpokenText(actionRes.error ?? 'Could not select voyage leg.', 180),
          error: succeeded
            ? undefined
            : actionRes.error ?? 'Requested voyage leg was not found.',
          data: leg
            ? {
                legNumber: leg.legNumber,
                edgeId: leg.edgeId,
                fromName: toSpokenText(leg.fromName),
                toName: toSpokenText(leg.toName),
                distanceNM: leg.distanceNM,
                underwayDays: leg.underwayDays,
                departDateIso: leg.departDateIso,
                arriveDateIso: leg.arriveDateIso,
                anchorNightsAtDest: leg.anchorNightsAtDest,
                verdict: leg.verdict,
                minBridgeClearanceFt: leg.minBridgeClearanceFt,
                minDepthFt: leg.minDepthFt,
                lockCount: leg.lockCount,
                liveWeatherWindow: matchingWeather,
              }
            : undefined,
        },
        ctx
      );
    }

    case 'read_corridor_playbook': {
      const playbook = resolvePlaybookQuery(safeArgs.playbook_query);
      if (!playbook) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Playbook not recognized',
            error:
              'Unknown corridor playbook. Available playbooks: St. Lawrence Seaway, Erie-Oswego Canal, Gibraltar Westbound, South Pacific Puddle Jump, Eastern Med and Adriatic, Caribbean Hurricane Hole Arc, and High-Latitude Greenland.',
          },
          ctx
        );
      }

      // If on /voyages, also focus the Playbooks tab onto this playbook
      let panelFocused = false;
      if (isVoyageVoiceControllerRegistered()) {
        const focusRes = dispatchVoyageVoiceAction({
          type: 'open_panel',
          panel: 'playbooks',
          playbookId: playbook.id,
        });
        panelFocused = focusRes.ok;
      }

      const vhfChannels = Array.from(
        new Set(
          (playbook.locks ?? [])
            .map((lk) => toSpokenText(lk.vhfChannel, 60))
            .filter(Boolean)
        )
      );

      return finalizeResult(
        {
          ok: true,
          summary: panelFocused
            ? `Opened ${toSpokenText(playbook.shortLabel)} playbook`
            : `Read ${toSpokenText(playbook.shortLabel)} playbook`,
          data: {
            id: playbook.id,
            shortLabel: toSpokenText(playbook.shortLabel),
            title: toSpokenText(playbook.title),
            vesselVerdict: toSpokenText(playbook.vesselVerdictLabel),
            summary: toSpokenText(playbook.summary, 360),
            vhfChannels,
            locks: (playbook.locks ?? []).map((lk) => ({
              order: lk.order,
              name: toSpokenText(lk.name, 80),
              liftFt: lk.liftFt,
              vhfChannel: toSpokenText(lk.vhfChannel, 40),
              note: toSpokenText(lk.note, 140),
            })),
            gearAndClearanceChecklist: playbook.gearAndClearanceChecklist.map(
              (item) => toSpokenText(item, 180)
            ),
            proTips: playbook.proTips
              .slice(0, 3)
              .map((tip) => toSpokenText(tip, 180)),
          },
        },
        ctx
      );
    }

    case 'open_voyage_panel': {
      const panel = resolvePanelTarget(safeArgs.panel);
      if (!panel) {
        return finalizeResult(
          {
            ok: false,
            summary: 'Unknown Route Studio panel',
            error:
              'Supported panels: ports, customizer, budget, watchbill, playbooks, provisioning, crew, or dossier.',
          },
          ctx
        );
      }

      if (!isVoyageVoiceControllerRegistered()) {
        if (panel === 'dossier') {
          navigate('/voyages/dossier');
          return finalizeResult(
            {
              ok: true,
              summary: 'Opened Printable Passage Dossier',
              data: { panel: 'dossier', navigatedTo: '/voyages/dossier' },
            },
            ctx
          );
        }
        return finalizeResult(
          {
            ok: false,
            summary: 'Open /voyages first to switch panels',
            error:
              'Open /voyages first to switch tabs in the Route Deep-Dive Command Deck.',
          },
          ctx
        );
      }

      const snap = getVoyageVoiceSnapshot();
      const portNodeId =
        panel === 'ports' && safeArgs.port_query
          ? resolveNetworkPortNodeId(safeArgs.port_query, snap?.legs) ?? undefined
          : undefined;
      const playbookMatch =
        panel === 'playbooks' && safeArgs.port_query
          ? resolvePlaybookQuery(safeArgs.port_query)
          : null;

      const actionRes = dispatchVoyageVoiceAction({
        type: 'open_panel',
        panel,
        portNodeId,
        playbookId: playbookMatch?.id,
      });

      const panelLabels: Record<VoyageVoicePanelTarget, string> = {
        ports: 'Port & Marina Dossiers',
        customizer: 'Stop Customizer',
        budget: 'Cruising Kitty & Budget',
        watchbill: 'Watch Bill & Checklist',
        playbooks: 'Corridor Playbooks',
        provisioning: 'Provisioning & Tanks',
        crew: 'Crew Leg Sign-Up',
        dossier: 'Printable Passage Dossier',
      };

      const portBrief = portNodeId ? buildActivePortSpokenBrief(portNodeId) : null;

      return finalizeResult(
        {
          ok: actionRes.ok,
          summary: actionRes.ok
            ? portNodeId && panel === 'ports'
              ? `Opened ${NAV_NODE_MAP.get(portNodeId)?.shortName ?? portNodeId} port dossier`
              : `Opened ${panelLabels[panel]}`
            : toSpokenText(actionRes.error ?? 'Could not open voyage panel.', 180),
          error: actionRes.ok ? undefined : actionRes.error,
          data: {
            panel,
            portNodeId: portNodeId ?? null,
            portBrief,
            playbookId: playbookMatch?.id ?? null,
            ...(actionRes.data ?? {}),
          },
        },
        ctx
      );
    }

    default: {
      const legacyResult = await executeVoiceGuideTool(call.name, safeArgs, {
        currentPath: ctx.currentPath ?? '/',
        navigate,
        soundConch: ctx.soundConch ?? (() => false),
        playRadioTrack: ctx.playRadioTrack ?? (() => {}),
        stopRadio: ctx.stopRadio ?? (() => {}),
        fetchImpl: ctx.fetchImpl,
      });
      return finalizeResult(legacyResult, ctx);
    }
  }
}
