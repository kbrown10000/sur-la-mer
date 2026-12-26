import { BASIN_REGISTRY } from '@/data/network/basins-and-aliases';
import { NAV_NODES } from '@/data/network/nodes';
import type {
  BasinRecord,
  GeographicAlias,
  NamingDisplayMode,
  NavNode,
} from '@/types/routing';

const BLOCKED_PROTOTYPE_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  'tolocalestring',
]);

const GENERIC_GEOGRAPHIC_STOP_WORDS = new Set([
  'lake',
  'sea',
  'port',
  'canal',
  'harbor',
  'harbour',
  'bay',
  'river',
  'ocean',
  'strait',
  'new',
  'key',
  'east',
  'west',
  'north',
  'south',
  'can',
  'bar',
  'est',
  'mexico',
  'america',
  'united',
  'states',
  'canada',
  'atlantic',
  'pacific',
  'gulf',
  'island',
  'islands',
  'cape',
  'city',
  'coast',
  'cays',
  'marina',
  'lock',
  'locks',
  'sound',
  'channel',
  'passage',
  'upper',
  'lower',
  'great',
  'lakes',
  'the',
  'and',
  'old',
  'system',
]);

function hasWholePhrase(haystack: string, needle: string): boolean {
  if (needle.length === 0 || haystack.length < needle.length) {
    return false;
  }
  if (haystack === needle) {
    return true;
  }
  return ` ${haystack} `.includes(` ${needle} `);
}

function hasWholeWordPrefix(label: string, query: string): boolean {
  return label === query || label.startsWith(`${query} `);
}

/** Primary representative destination node for basin-level queries */
const BASIN_PRIMARY_NODE_ID: ReadonlyMap<string, string> = new Map([
  ['lake-ontario', 'toronto'],
  ['gulf-of-mexico', 'key-west'],
  ['st-lawrence-seaway', 'montreal'],
  ['erie-oswego-canal', 'catskill-albany'],
  ['us-east-coast', 'miami'],
  ['north-atlantic', 'halifax'],
  ['east-pacific', 'santa-barbara'],
  ['panama-canal', 'panama-san-blas'],
  ['caribbean', 'st-martin'],
  ['upper-great-lakes', 'chicago-monroe'],
  ['mediterranean', 'amalfi-italy'],
  ['central-pacific', 'honolulu-hawaii'],
  ['south-pacific', 'tahiti-papeete'],
  ['eastern-mediterranean', 'athens-cyclades'],
  ['adriatic', 'split-croatia'],
  ['subarctic-atlantic', 'nuuk-greenland'],
]);

export interface DestinationResolutionResult {
  query: string;
  matchedBy:
    | 'node-id'
    | 'node-name'
    | 'node-alias'
    | 'basin-id'
    | 'basin-name'
    | 'basin-alias'
    | 'fuzzy';
  nodeId: string;
  node: NavNode;
  basinId: string;
  basin?: BasinRecord;
  candidateNodeIds: string[];
  matchedLabel: string;
  jurisdiction?: GeographicAlias['jurisdiction'];
  authorityNote?: string;
  dualDisplayName: string;
}

function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

function buildBasinAuthorityNote(
  basin: BasinRecord | undefined,
  matchedAlias?: GeographicAlias
): string | undefined {
  if (!basin) {
    return matchedAlias?.authorityNote;
  }
  const usFed = basin.aliases.find((a) => a.jurisdiction === 'us-federal');
  const intlOrChs = basin.aliases.find(
    (a) => a.jurisdiction === 'canadian-chs' || a.jurisdiction === 'international'
  );

  if (
    usFed &&
    usFed.label.toLowerCase() !== basin.canonicalName.toLowerCase()
  ) {
    const parts: string[] = [];
    if (usFed.authorityNote) {
      parts.push(`US Federal (${usFed.label}): ${usFed.authorityNote}`);
    }
    if (intlOrChs?.authorityNote) {
      parts.push(`International/CHS (${basin.canonicalName}): ${intlOrChs.authorityNote}`);
    }
    if (parts.length > 0) {
      return parts.join(' | ');
    }
  }
  return matchedAlias?.authorityNote ?? intlOrChs?.authorityNote;
}

/**
 * Formats a BasinRecord or NavNode name according to the user's naming jurisdiction preference:
 * - 'dual': '<Canonical> (NOAA: <US Federal>)' when a distinct us-federal alias exists
 * - 'international': canonical international/CHS name
 * - 'us-federal': US federal alias when present, else canonical name
 */
export function formatJurisdictionalName(
  entity:
    | Pick<BasinRecord, 'canonicalName' | 'aliases'>
    | Pick<NavNode, 'name' | 'aliases'>,
  mode: NamingDisplayMode = 'dual'
): string {
  const canonical =
    'canonicalName' in entity ? entity.canonicalName : entity.name;
  const aliases = entity.aliases ?? [];
  const usFederal = aliases.find((a) => a.jurisdiction === 'us-federal');

  if (mode === 'international') {
    return canonical;
  }

  if (mode === 'us-federal') {
    return usFederal ? usFederal.label : canonical;
  }

  // 'dual'
  if (
    usFederal &&
    normalizeText(usFederal.label) !== normalizeText(canonical)
  ) {
    return `${canonical} (NOAA: ${usFederal.label})`;
  }

  return canonical;
}

function resolveBasinToResult(
  rawQuery: string,
  basin: BasinRecord,
  nodes: readonly NavNode[],
  matchedBy: DestinationResolutionResult['matchedBy'],
  matchedLabel: string,
  matchedAlias?: GeographicAlias
): DestinationResolutionResult | null {
  const basinNodes = nodes.filter((n) => n.basinId === basin.id);
  const preferredId = BASIN_PRIMARY_NODE_ID.get(basin.id);
  const primaryNode =
    (preferredId ? basinNodes.find((n) => n.id === preferredId) : undefined) ??
    (preferredId ? nodes.find((n) => n.id === preferredId) : undefined) ??
    basinNodes[0];

  if (!primaryNode) {
    return null;
  }

  const candidateNodeIds = [
    primaryNode.id,
    ...basinNodes.filter((n) => n.id !== primaryNode.id).map((n) => n.id),
  ];

  return {
    query: rawQuery,
    matchedBy,
    nodeId: primaryNode.id,
    node: primaryNode,
    basinId: basin.id,
    basin,
    candidateNodeIds,
    matchedLabel,
    jurisdiction: matchedAlias?.jurisdiction,
    authorityNote: buildBasinAuthorityNote(basin, matchedAlias),
    dualDisplayName: formatJurisdictionalName(basin, 'dual'),
  };
}

function resolveNodeToResult(
  rawQuery: string,
  node: NavNode,
  basins: readonly BasinRecord[],
  matchedBy: DestinationResolutionResult['matchedBy'],
  matchedLabel: string,
  matchedAlias?: GeographicAlias
): DestinationResolutionResult {
  const basin = basins.find((b) => b.id === node.basinId);
  const authorityNote =
    matchedAlias?.authorityNote ?? buildBasinAuthorityNote(basin, undefined);

  return {
    query: rawQuery,
    matchedBy,
    nodeId: node.id,
    node,
    basinId: node.basinId,
    basin,
    candidateNodeIds: [node.id],
    matchedLabel,
    jurisdiction: matchedAlias?.jurisdiction,
    authorityNote,
    dualDisplayName: basin
      ? formatJurisdictionalName(basin, 'dual')
      : formatJurisdictionalName(node, 'dual'),
  };
}

/**
 * Resolves a free-text destination or basin query (including dual-jurisdiction names
 * such as "Lake America", "Lake Ontario", "Gulf of America", "Gulf of Mexico",
 * typos like "Gibralter", and regional names like "Florida") into canonical node & basin IDs.
 * Safely rejects empty/whitespace queries and prototype-pollution keys.
 */
export function resolveDestinationQuery(
  query: string,
  nodes: readonly NavNode[] = NAV_NODES,
  basins: readonly BasinRecord[] = BASIN_REGISTRY
): DestinationResolutionResult | null {
  if (typeof query !== 'string') {
    return null;
  }
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const rawLower = trimmed.toLowerCase();
  const norm = normalizeText(trimmed);
  if (
    norm.length === 0 ||
    BLOCKED_PROTOTYPE_KEYS.has(rawLower) ||
    BLOCKED_PROTOTYPE_KEYS.has(norm)
  ) {
    return null;
  }

  // 1. Exact basin ID / canonical name / alias match (prioritized for dual-jurisdiction basins like "Lake America" & "Gulf of America")
  for (const basin of basins) {
    if (normalizeText(basin.id) === norm) {
      return resolveBasinToResult(trimmed, basin, nodes, 'basin-id', basin.canonicalName);
    }
    if (normalizeText(basin.canonicalName) === norm) {
      return resolveBasinToResult(trimmed, basin, nodes, 'basin-name', basin.canonicalName);
    }
    for (const alias of basin.aliases) {
      if (normalizeText(alias.label) === norm) {
        return resolveBasinToResult(
          trimmed,
          basin,
          nodes,
          'basin-alias',
          alias.label,
          alias
        );
      }
    }
  }

  // 2. Exact node ID / name / shortName / alias match
  for (const node of nodes) {
    if (normalizeText(node.id) === norm) {
      return resolveNodeToResult(trimmed, node, basins, 'node-id', node.name);
    }
    if (
      normalizeText(node.name) === norm ||
      normalizeText(node.shortName) === norm
    ) {
      return resolveNodeToResult(trimmed, node, basins, 'node-name', node.name);
    }
    for (const alias of node.aliases ?? []) {
      if (normalizeText(alias.label) === norm) {
        return resolveNodeToResult(
          trimmed,
          node,
          basins,
          'node-alias',
          alias.label,
          alias
        );
      }
    }
  }

  // Reject excessively long free-text strings and bare generic geographic stop-words
  // before Step 3 & Step 4 (exact entity matches in Step 1 & Step 2 above already ran).
  if (norm.length > 120 || GENERIC_GEOGRAPHIC_STOP_WORDS.has(norm)) {
    return null;
  }

  // 3. Whole-word prefix & token-boundary phrase matching (prioritizing node prefixes before basin containment)
  if (norm.length >= 3) {
    const collectNodeCandidates = (
      node: NavNode
    ): Array<{ label: string; alias?: GeographicAlias }> => [
      { label: node.shortName },
      { label: node.name },
      ...(node.aliases ?? []).map((a) => ({ label: a.label, alias: a })),
    ];

    const collectBasinCandidates = (
      basin: BasinRecord
    ): Array<{ label: string; alias?: GeographicAlias }> => [
      { label: basin.canonicalName },
      ...basin.aliases.map((a) => ({ label: a.label, alias: a })),
    ];

    // 3a. Node whole-word prefix match (e.g. "Quebec" -> "quebec city", "Oswego" -> "oswego ny")
    for (const node of nodes) {
      for (const c of collectNodeCandidates(node)) {
        const cn = normalizeText(c.label);
        if (cn.length >= 3 && hasWholeWordPrefix(cn, norm)) {
          return resolveNodeToResult(
            trimmed,
            node,
            basins,
            'fuzzy',
            c.label,
            c.alias
          );
        }
      }
    }

    // 3b. Basin whole-word prefix match (e.g. "St Lawrence" -> "st lawrence seaway")
    for (const basin of basins) {
      for (const c of collectBasinCandidates(basin)) {
        const cn = normalizeText(c.label);
        if (cn.length >= 4 && hasWholeWordPrefix(cn, norm)) {
          return resolveBasinToResult(
            trimmed,
            basin,
            nodes,
            'fuzzy',
            c.label,
            c.alias
          );
        }
      }
    }

    // 3c. Whole-phrase containment inside a node label (never mid-word substrings)
    for (const node of nodes) {
      for (const c of collectNodeCandidates(node)) {
        const cn = normalizeText(c.label);
        if (cn.length >= 3 && hasWholePhrase(cn, norm)) {
          return resolveNodeToResult(
            trimmed,
            node,
            basins,
            'fuzzy',
            c.label,
            c.alias
          );
        }
      }
    }

    // 3d. Whole-phrase containment inside a basin label
    for (const basin of basins) {
      for (const c of collectBasinCandidates(basin)) {
        const cn = normalizeText(c.label);
        if (cn.length >= 4 && hasWholePhrase(cn, norm)) {
          return resolveBasinToResult(
            trimmed,
            basin,
            nodes,
            'fuzzy',
            c.label,
            c.alias
          );
        }
      }
    }

    // 3e. Multi-word user query containing a full entity name/alias on whole-word boundaries
    // (e.g. "sail to toronto", "santa barbara ca", "miami fl", "sail into lake america")
    if (norm.includes(' ')) {
      let bestMatch: { len: number; result: DestinationResolutionResult } | null =
        null;

      for (const node of nodes) {
        for (const c of collectNodeCandidates(node)) {
          const cn = normalizeText(c.label);
          if (
            cn.length >= 3 &&
            !GENERIC_GEOGRAPHIC_STOP_WORDS.has(cn) &&
            hasWholePhrase(norm, cn) &&
            (!bestMatch || cn.length > bestMatch.len)
          ) {
            bestMatch = {
              len: cn.length,
              result: resolveNodeToResult(
                trimmed,
                node,
                basins,
                'fuzzy',
                c.label,
                c.alias
              ),
            };
          }
        }
      }

      for (const basin of basins) {
        for (const c of collectBasinCandidates(basin)) {
          const cn = normalizeText(c.label);
          if (
            cn.length >= 4 &&
            !GENERIC_GEOGRAPHIC_STOP_WORDS.has(cn) &&
            hasWholePhrase(norm, cn) &&
            (!bestMatch || cn.length > bestMatch.len)
          ) {
            const res = resolveBasinToResult(
              trimmed,
              basin,
              nodes,
              'fuzzy',
              c.label,
              c.alias
            );
            if (res) {
              bestMatch = { len: cn.length, result: res };
            }
          }
        }
      }

      if (bestMatch) {
        return bestMatch.result;
      }
    }
  }

  // 4. Bounded Levenshtein fuzzy match (catches misspellings like "Gibralter", "Torronto", "Lake Amarica")
  if (norm.length >= 4) {
    let bestResult: DestinationResolutionResult | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    const consider = (
      targetNorm: string,
      build: () => DestinationResolutionResult | null
    ) => {
      const maxLen = Math.max(norm.length, targetNorm.length);
      if (Math.abs(norm.length - targetNorm.length) > 2) return;
      const dist = levenshteinDistance(norm, targetNorm);
      const ratio = dist / maxLen;
      if (dist <= 2 && ratio <= 0.3 && dist < bestScore) {
        const res = build();
        if (res) {
          bestScore = dist;
          bestResult = res;
        }
      }
    };

    for (const basin of basins) {
      consider(normalizeText(basin.canonicalName), () =>
        resolveBasinToResult(trimmed, basin, nodes, 'fuzzy', basin.canonicalName)
      );
      for (const alias of basin.aliases) {
        consider(normalizeText(alias.label), () =>
          resolveBasinToResult(trimmed, basin, nodes, 'fuzzy', alias.label, alias)
        );
      }
    }

    for (const node of nodes) {
      consider(normalizeText(node.shortName), () =>
        resolveNodeToResult(trimmed, node, basins, 'fuzzy', node.shortName)
      );
      consider(normalizeText(node.name), () =>
        resolveNodeToResult(trimmed, node, basins, 'fuzzy', node.name)
      );
      for (const alias of node.aliases ?? []) {
        consider(normalizeText(alias.label), () =>
          resolveNodeToResult(trimmed, node, basins, 'fuzzy', alias.label, alias)
        );
      }
    }

    if (bestResult) {
      return bestResult;
    }
  }

  return null;
}
