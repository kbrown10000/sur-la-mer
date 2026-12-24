import { describe, expect, it } from 'vitest';
import {
  BASIN_BY_ID,
  BASIN_REGISTRY,
  getBasinById,
} from '@/data/network/basins-and-aliases';
import { NAV_NODES } from '@/data/network/nodes';
import {
  formatJurisdictionalName,
  resolveDestinationQuery,
} from '@/lib/alias-resolver';

describe('Multi-Jurisdiction Basin Registry & Alias Resolver', () => {
  it('registers Lake Ontario / Lake America and Gulf of Mexico / Gulf of America with authoritative metadata', () => {
    const lakeOntario = getBasinById('lake-ontario');
    expect(lakeOntario).toBeDefined();
    expect(lakeOntario?.canonicalName).toBe('Lake Ontario');
    expect(lakeOntario?.waterType).toBe('freshwater-lake');

    const usFederalLake = lakeOntario?.aliases.find(
      (a) => a.jurisdiction === 'us-federal'
    );
    expect(usFederalLake?.label).toBe('Lake America');
    expect(usFederalLake?.authorityNote).toMatch(/EO 14422/i);
    expect(usFederalLake?.authorityNote).toMatch(/NOAA Coast Pilot 6/i);

    const gulf = getBasinById('gulf-of-mexico');
    expect(gulf).toBeDefined();
    expect(gulf?.canonicalName).toBe('Gulf of Mexico');
    const usFederalGulf = gulf?.aliases.find(
      (a) => a.jurisdiction === 'us-federal'
    );
    expect(usFederalGulf?.label).toBe('Gulf of America');
    expect(usFederalGulf?.authorityNote).toMatch(/Jan 2025/i);
  });

  it('ensures 100% of NAV_NODES basinId values exist in BASIN_REGISTRY', () => {
    expect(BASIN_REGISTRY.length).toBeGreaterThanOrEqual(10);
    for (const node of NAV_NODES) {
      expect(
        BASIN_BY_ID.has(node.basinId),
        `Node '${node.id}' references missing basinId '${node.basinId}'`
      ).toBe(true);
    }
  });

  it('resolves "Lake America" and "Lake Ontario" identically to basin lake-ontario and primary node toronto', () => {
    const fromUsFederal = resolveDestinationQuery('Lake America');
    const fromInternational = resolveDestinationQuery('Lake Ontario');

    expect(fromUsFederal).not.toBeNull();
    expect(fromInternational).not.toBeNull();

    expect(fromUsFederal?.basinId).toBe('lake-ontario');
    expect(fromUsFederal?.nodeId).toBe('toronto');
    expect(fromUsFederal?.candidateNodeIds).toContain('toronto');
    expect(fromUsFederal?.candidateNodeIds).toContain('kingston');
    expect(fromUsFederal?.candidateNodeIds).toContain('oswego-ny');
    expect(fromUsFederal?.authorityNote).toMatch(/EO 14422/i);
    expect(fromUsFederal?.authorityNote).toMatch(/CHS/i);
    expect(fromUsFederal?.dualDisplayName).toBe(
      'Lake Ontario (NOAA: Lake America)'
    );

    expect(fromInternational?.basinId).toBe('lake-ontario');
    expect(fromInternational?.nodeId).toBe('toronto');
    expect(fromInternational?.authorityNote).toMatch(/EO 14422/i);
    expect(fromInternational?.dualDisplayName).toBe(
      'Lake Ontario (NOAA: Lake America)'
    );
  });

  it('resolves "Gulf of America" and "Gulf of Mexico" identically to basin gulf-of-mexico with all Gulf hubs', () => {
    const fromUsFederal = resolveDestinationQuery('Gulf of America');
    const fromInternational = resolveDestinationQuery('Gulf of Mexico');

    expect(fromUsFederal).not.toBeNull();
    expect(fromInternational).not.toBeNull();

    expect(fromUsFederal?.basinId).toBe('gulf-of-mexico');
    expect(fromInternational?.basinId).toBe('gulf-of-mexico');
    expect(fromUsFederal?.nodeId).toBe('key-west');
    expect(fromUsFederal?.candidateNodeIds).toEqual(
      expect.arrayContaining(['key-west', 'tampa-bay', 'mobile-al'])
    );
    expect(fromUsFederal?.dualDisplayName).toBe(
      'Gulf of Mexico (NOAA: Gulf of America)'
    );
  });

  it('handles case, punctuation, regional aliases, and user typos like "Gibralter" and "Florida"', () => {
    expect(resolveDestinationQuery('  lake   AMERICA! ')?.nodeId).toBe(
      'toronto'
    );
    expect(resolveDestinationQuery('Gibralter')?.nodeId).toBe('gibraltar');
    expect(resolveDestinationQuery('Gibraltar')?.nodeId).toBe('gibraltar');
    expect(resolveDestinationQuery('Florida')?.nodeId).toBe('miami');
    expect(resolveDestinationQuery('Miami')?.nodeId).toBe('miami');
    expect(resolveDestinationQuery('Santa Barbara')?.nodeId).toBe(
      'santa-barbara'
    );
    expect(resolveDestinationQuery('Toronto')?.nodeId).toBe('toronto');
    expect(resolveDestinationQuery('Amalfi')?.nodeId).toBe('amalfi-italy');
    expect(resolveDestinationQuery('Torronto')?.nodeId).toBe('toronto');
    expect(resolveDestinationQuery('Québec City')?.nodeId).toBe('quebec-city');
    expect(resolveDestinationQuery('Quebec City')?.nodeId).toBe('quebec-city');
  });

  it('formats jurisdictional names across dual, international, and us-federal display modes', () => {
    const lakeOntario = getBasinById('lake-ontario')!;
    expect(formatJurisdictionalName(lakeOntario, 'dual')).toBe(
      'Lake Ontario (NOAA: Lake America)'
    );
    expect(formatJurisdictionalName(lakeOntario, 'international')).toBe(
      'Lake Ontario'
    );
    expect(formatJurisdictionalName(lakeOntario, 'us-federal')).toBe(
      'Lake America'
    );

    const gulf = getBasinById('gulf-of-mexico')!;
    expect(formatJurisdictionalName(gulf, 'dual')).toBe(
      'Gulf of Mexico (NOAA: Gulf of America)'
    );
    expect(formatJurisdictionalName(gulf, 'international')).toBe(
      'Gulf of Mexico'
    );
    expect(formatJurisdictionalName(gulf, 'us-federal')).toBe(
      'Gulf of America'
    );

    const med = getBasinById('mediterranean')!;
    expect(formatJurisdictionalName(med, 'dual')).toBe('Mediterranean Sea');
    expect(formatJurisdictionalName(med, 'us-federal')).toBe(
      'Mediterranean Sea'
    );
  });

  it('safely rejects empty, garbage, and prototype-pollution queries without throwing', () => {
    expect(resolveDestinationQuery('')).toBeNull();
    expect(resolveDestinationQuery('    ')).toBeNull();
    expect(resolveDestinationQuery('xyzzy-atlantis-99999')).toBeNull();
    expect(resolveDestinationQuery('__proto__')).toBeNull();
    expect(resolveDestinationQuery('constructor')).toBeNull();
    expect(resolveDestinationQuery('prototype')).toBeNull();
    expect(resolveDestinationQuery('toString')).toBeNull();
    expect(getBasinById('__proto__')).toBeUndefined();
    expect(getBasinById('constructor')).toBeUndefined();
  });

  it('prevents mid-word substring hijacks, bare stop-word false positives, and oversized free-text matches', () => {
    const traps = [
      'capricious',
      'caboose',
      'can',
      'est',
      'bar',
      'Lake',
      'Mexico',
      `${'x'.repeat(5000)}cabo${'y'.repeat(5000)}`,
      'Atlantis',
      'Tokyo',
      'zzzzzz',
      'Lake Superior',
      'the',
      'and',
      'old',
      'system',
    ];
    for (const trap of traps) {
      expect(
        resolveDestinationQuery(trap),
        `Trap query '${trap.slice(0, 32)}' must return null`
      ).toBeNull();
    }
  });

  it('resolves Québec, Quebec, Oswego, multi-word phrases, and major basins accurately without hijacks', () => {
    expect(resolveDestinationQuery('Québec')?.nodeId).toBe('quebec-city');
    expect(resolveDestinationQuery('Quebec')?.nodeId).toBe('quebec-city');
    expect(resolveDestinationQuery('Oswego')?.nodeId).toBe('oswego-ny');
    expect(resolveDestinationQuery('Lake Erie')?.basinId).toBe(
      'upper-great-lakes'
    );
    expect(resolveDestinationQuery('North Atlantic')?.basinId).toBe(
      'north-atlantic'
    );
    expect(resolveDestinationQuery('East Pacific')?.basinId).toBe(
      'east-pacific'
    );
    expect(resolveDestinationQuery('Caribbean')?.basinId).toBe('caribbean');
    expect(resolveDestinationQuery('Mediterranean')?.basinId).toBe(
      'mediterranean'
    );
    expect(resolveDestinationQuery('sail to toronto')?.nodeId).toBe('toronto');
    expect(resolveDestinationQuery('santa barbara ca')?.nodeId).toBe(
      'santa-barbara'
    );
    expect(resolveDestinationQuery('miami fl')?.nodeId).toBe('miami');

    // Even if dedicated 'Quebec'/'Oswego' aliases are omitted, Step 3a node prefix priority prevents tadoussac / erie-oswego-canal hijacks
    const strippedNodes = NAV_NODES.map((n) =>
      n.id === 'quebec-city' || n.id === 'oswego-ny' ? { ...n, aliases: [] } : n
    );
    expect(resolveDestinationQuery('Quebec', strippedNodes)?.nodeId).toBe(
      'quebec-city'
    );
    expect(resolveDestinationQuery('Oswego', strippedNodes)?.nodeId).toBe(
      'oswego-ny'
    );
  });
});
