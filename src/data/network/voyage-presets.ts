import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import {
  FLAGSHIP_VOYAGE_ID,
  FLAGSHIP_VOYAGE_SCENARIO,
} from '@/data/network/flagship-adapter';
import type {
  CorridorRef,
  GeoBounds,
  LayoverBlock,
  VoyageScenario,
} from '@/types/routing';

export const VOYAGE_A2_SCENARIO: VoyageScenario = {
  id: 'sb-to-lake-america-seaway',
  slug: 'sb-to-lake-america-seaway',
  title: 'Santa Barbara → Toronto (Lake Ontario / NOAA: Lake America via Seaway)',
  tagline:
    '7,082 NM mast-up single-season route: Pacific trunk → Panama Canal → Gulf/Florida spring staging → Gulf Stream → Halifax → St. Lawrence Seaway (7 MLO locks) → Toronto.',
  isFlagship: false,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'santa-barbara',
  destinationNodeId: 'toronto',
  defaultStartDateIso: '2027-10-28',
  corridorRefs: [
    { edgeId: 'sb-to-cabo', direction: 'forward', anchorNightsAtDest: 18 },
    { edgeId: 'cabo-to-zihua', direction: 'forward', anchorNightsAtDest: 26 },
    { edgeId: 'zihua-to-costa-rica', direction: 'forward', anchorNightsAtDest: 22 },
    { edgeId: 'costa-rica-to-panama', direction: 'forward', anchorNightsAtDest: 22 },
    { edgeId: 'panama-to-key-west', direction: 'forward', anchorNightsAtDest: 16 },
    { edgeId: 'key-west-to-miami', direction: 'forward', anchorNightsAtDest: 0 },
    { edgeId: 'miami-to-halifax-offshore', direction: 'forward', anchorNightsAtDest: 21 },
    { edgeId: 'halifax-to-cabot-strait', direction: 'forward', anchorNightsAtDest: 1 },
    { edgeId: 'cabot-to-tadoussac', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'tadoussac-to-quebec-city', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'quebec-city-to-montreal', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'montreal-to-kingston-seaway', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'kingston-to-toronto', direction: 'forward', anchorNightsAtDest: 0 },
  ],
  layovers: [
    {
      nodeId: 'miami',
      reason: 'spring-staging',
      minStayDays: 65,
      targetResumeMonthIndex: 4, // May
      targetResumeDay: 18,
      recommendedHarbors: [
        'Miami / Coconut Grove',
        'Ft. Lauderdale / Port Everglades',
        'Key West',
        'Bimini / Exuma Cays',
      ],
      note: '65–75 day spring Caribbean / South Florida staging block (Mar–mid-May) so S/V Sur La Mer rides the Gulf Stream north pre-hurricane season and reaches Halifax/Cabot Strait post-sea-ice.',
    },
  ],
  bounds: {
    lonMin: -122.0,
    lonMax: -56.0,
    latMin: 6.0,
    latMax: 52.0,
  },
};

export const VOYAGE_B1_SCENARIO: VoyageScenario = {
  id: 'fl-to-toronto-seaway',
  slug: 'fl-to-toronto-seaway',
  title: 'Florida (Miami) → Toronto via St. Lawrence Seaway (Mast-Up)',
  tagline:
    '2,620 NM sole mast-up, deep-draft route from Florida into Lake Ontario / Lake America: Gulf Stream to Halifax, Gulf of St. Lawrence, and 7 MLO Seaway locks (no Welland Canal).',
  isFlagship: false,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'miami',
  destinationNodeId: 'toronto',
  defaultStartDateIso: '2028-05-18',
  corridorRefs: [
    { edgeId: 'miami-to-halifax-offshore', direction: 'forward', anchorNightsAtDest: 22 },
    { edgeId: 'halifax-to-cabot-strait', direction: 'forward', anchorNightsAtDest: 1 },
    { edgeId: 'cabot-to-tadoussac', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'tadoussac-to-quebec-city', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'quebec-city-to-montreal', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'montreal-to-kingston-seaway', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'kingston-to-toronto', direction: 'forward', anchorNightsAtDest: 0 },
  ],
  layovers: [],
  bounds: {
    lonMin: -83.0,
    lonMax: -57.0,
    latMin: 24.0,
    latMax: 51.5,
  },
};

export const VOYAGE_B2_SCENARIO: VoyageScenario = {
  id: 'fl-to-toronto-erie',
  slug: 'fl-to-toronto-erie',
  title: 'Florida (Miami) → Toronto via Hudson & Erie–Oswego Canals (Mast-Down)',
  tagline:
    '1,468 NM conditional mast-down shortcut: Offshore Atlantic to NYC (skipping blocked ICW), Hudson River to Catskill (unstep 64\'6" spar), 30 free NYS locks to Oswego, and Lake Ontario.',
  isFlagship: false,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'miami',
  destinationNodeId: 'toronto',
  defaultStartDateIso: '2028-05-12',
  corridorRefs: [
    { edgeId: 'miami-to-nyc-offshore', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'nyc-to-catskill-hudson', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'catskill-to-oswego-erie-oswego', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'oswego-to-toronto', direction: 'forward', anchorNightsAtDest: 0 },
  ],
  layovers: [],
  bounds: {
    lonMin: -82.5,
    lonMax: -71.0,
    latMin: 24.5,
    latMax: 45.0,
  },
};

export const VOYAGE_C1_SCENARIO: VoyageScenario = {
  id: 'gibraltar-to-toronto-trades',
  slug: 'gibraltar-to-toronto-trades',
  title: 'Gibraltar → Toronto via Trade-Wind Southern Arc & Caribbean Winter Layover',
  tagline:
    '6,600 NM mast-up multi-season voyage spanning two calendar years: Canaries NE Trades → St. Lucia → St. Martin winter layover (resuming late May) → Bermuda → Halifax → St. Lawrence Seaway → Toronto.',
  isFlagship: false,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'gibraltar',
  destinationNodeId: 'toronto',
  defaultStartDateIso: '2027-11-12',
  corridorRefs: [
    { edgeId: 'gibraltar-to-canaries', direction: 'forward', anchorNightsAtDest: 6 },
    { edgeId: 'canaries-to-st-lucia-trades', direction: 'forward', anchorNightsAtDest: 4 },
    { edgeId: 'st-lucia-to-antigua', direction: 'forward', anchorNightsAtDest: 4 },
    { edgeId: 'antigua-to-st-martin', direction: 'forward', anchorNightsAtDest: 0 },
    { edgeId: 'st-martin-to-bermuda', direction: 'forward', anchorNightsAtDest: 4 },
    { edgeId: 'bermuda-to-halifax', direction: 'forward', anchorNightsAtDest: 8 },
    { edgeId: 'halifax-to-cabot-strait', direction: 'forward', anchorNightsAtDest: 1 },
    { edgeId: 'cabot-to-tadoussac', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'tadoussac-to-quebec-city', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'quebec-city-to-montreal', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'montreal-to-kingston-seaway', direction: 'forward', anchorNightsAtDest: 2 },
    { edgeId: 'kingston-to-toronto', direction: 'forward', anchorNightsAtDest: 0 },
  ],
  layovers: [
    {
      nodeId: 'st-martin',
      reason: 'winter-ice-closure',
      minStayDays: 120,
      targetResumeMonthIndex: 4, // May
      targetResumeDay: 25,
      recommendedHarbors: [
        'St. Martin (Marigot / Simpson Bay)',
        'Antigua (English Harbour / Falmouth)',
        'Nassau, Bahamas',
        'Miami / Ft. Lauderdale',
      ],
      note: 'Winter layover in the Eastern Caribbean (Dec–late May) resolves the Gibraltar-to-Toronto seasonal paradox: cross downwind in NE trades, wait out St. Lawrence sea ice & SLSMC closure, and resume May 15–Jun 1 for an ice-clear June Halifax and prime Seaway transit.',
    },
  ],
  bounds: {
    lonMin: -82.0,
    lonMax: -3.0,
    latMin: 12.0,
    latMax: 52.0,
  },
};

/**
 * Exactly 5 canonical curated voyage presets powering /voyages and legacy API validation.
 */
export const CURATED_VOYAGE_PRESETS: VoyageScenario[] = [
  FLAGSHIP_VOYAGE_SCENARIO,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
];

export interface VoyageVariantSummary {
  code: 'A1' | 'A3' | 'A4' | 'C2' | 'C3';
  parentFamily: 'A' | 'C';
  title: string;
  corridorIds: string[];
  distanceNM: number;
  expectedVerdict: 'PASS' | 'CAUTION' | 'CONDITIONAL_MAST_DOWN';
  notes: string;
}

/**
 * Read-only reference metadata for secondary corridor variants (A1/A3/A4, C2/C3)
 * modeled directly by the 46-edge graph while keeping CURATED_VOYAGE_PRESETS at exactly 5 presets.
 */
export const VOYAGE_VARIANT_SUMMARIES: readonly VoyageVariantSummary[] = [
  {
    code: 'A1',
    parentFamily: 'A',
    title: 'Santa Barbara → Gulf of Mexico / Gulf of America Staging (Key West / Tampa / Mobile)',
    corridorIds: [
      'sb-to-cabo',
      'cabo-to-zihua',
      'zihua-to-costa-rica',
      'costa-rica-to-panama',
      'panama-to-key-west',
    ],
    distanceNM: 4320,
    expectedVerdict: 'PASS',
    notes: '4,320 NM to Key West (4,540 NM to Tampa Bay; 4,583 NM direct to Mobile, AL) — clean mast-up single-season Gulf termination.',
  },
  {
    code: 'A3',
    parentFamily: 'A',
    title: 'Santa Barbara → Toronto via Hudson & Erie–Oswego Canals (Mast-Down)',
    corridorIds: [
      'sb-to-cabo',
      'cabo-to-zihua',
      'zihua-to-costa-rica',
      'costa-rica-to-panama',
      'panama-to-key-west',
      'key-west-to-miami',
      'miami-to-nyc-offshore',
      'nyc-to-catskill-hudson',
      'catskill-to-oswego-erie-oswego',
      'oswego-to-toronto',
    ],
    distanceNM: 5930,
    expectedVerdict: 'CONDITIONAL_MAST_DOWN',
    notes: '1,152 NM shorter than A2, but requires unstepping the 64\'6" in-mast furling spar on the Hudson (~10.5 ft overhang warning).',
  },
  {
    code: 'A4',
    parentFamily: 'A',
    title: 'Santa Barbara → Toronto via America\'s Great Loop Inland Rivers (Not Recommended)',
    corridorIds: [
      'sb-to-cabo',
      'cabo-to-zihua',
      'zihua-to-costa-rica',
      'costa-rica-to-panama',
      'panama-to-mobile',
      'mobile-to-chicago-great-loop',
      'welland-to-chicago',
      'toronto-to-welland',
    ],
    distanceNM: 6919,
    expectedVerdict: 'CONDITIONAL_MAST_DOWN',
    notes: 'Unstep at Mobile, 1,550 NM upriver motoring past 19\'1" Lemont RR bridge, then Lake Huron/Erie/Welland descent (Trent-Severn is draft-blocked at 6.0 ft).',
  },
  {
    code: 'C2',
    parentFamily: 'C',
    title: 'Gibraltar → Toronto via Azores–Bermuda South-Arc (Mid-Latitude)',
    corridorIds: [
      'gibraltar-to-azores-westbound',
      'azores-to-bermuda-westbound',
      'bermuda-to-halifax',
      'halifax-to-cabot-strait',
      'cabot-to-tadoussac',
      'tadoussac-to-quebec-city',
      'quebec-city-to-montreal',
      'montreal-to-kingston-seaway',
      'kingston-to-toronto',
    ],
    distanceNM: 5190,
    expectedVerdict: 'PASS',
    notes: 'Tight late-spring May–Jun single-season window dipping to ~28.5°N around the Azores High before Halifax and Seaway.',
  },
  {
    code: 'C3',
    parentFamily: 'C',
    title: 'Gibraltar → Toronto via Direct Northern Westbound (Azores → Halifax)',
    corridorIds: [
      'gibraltar-to-azores-westbound',
      'azores-to-halifax-direct',
      'halifax-to-cabot-strait',
      'cabot-to-tadoussac',
      'tadoussac-to-quebec-city',
      'quebec-city-to-montreal',
      'montreal-to-kingston-seaway',
      'kingston-to-toronto',
    ],
    distanceNM: 3976,
    expectedVerdict: 'CAUTION',
    notes: 'Shortest mileage (3,976 NM), hardest seamanship: sustained upwind beat against North Atlantic westerlies, opposing drift, Grand Banks fog, and spring icebergs.',
  },
];

const PRESET_BY_ID: ReadonlyMap<string, VoyageScenario> = new Map(
  CURATED_VOYAGE_PRESETS.map((preset) => [preset.id, preset])
);

export function getVariantScenarioId(code: VoyageVariantSummary['code']): string {
  return `variant-${code.toLowerCase()}`;
}

function computeVariantBounds(corridorIds: string[]): GeoBounds {
  let lonMin = 180;
  let lonMax = -180;
  let latMin = 90;
  let latMax = -90;
  let count = 0;

  for (const edgeId of corridorIds) {
    const edge = CORRIDOR_EDGE_MAP.get(edgeId);
    if (!edge) continue;
    for (const [lon, lat] of edge.waypoints) {
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
      lonMin = Math.min(lonMin, lon);
      lonMax = Math.max(lonMax, lon);
      latMin = Math.min(latMin, lat);
      latMax = Math.max(latMax, lat);
      count += 1;
    }
  }

  if (count === 0) {
    return { lonMin: -125, lonMax: 20, latMin: 5, latMax: 55 };
  }

  return {
    lonMin: Math.max(-179, Number((lonMin - 3).toFixed(2))),
    lonMax: Math.min(179, Number((lonMax + 3).toFixed(2))),
    latMin: Math.max(-75, Number((latMin - 3).toFixed(2))),
    latMax: Math.min(75, Number((latMax + 3).toFixed(2))),
  };
}

export function buildScenarioFromVariant(
  variant: VoyageVariantSummary
): VoyageScenario {
  const originNodeId =
    variant.parentFamily === 'A' ? 'santa-barbara' : 'gibraltar';
  let cursor = originNodeId;

  const corridorRefs: CorridorRef[] = variant.corridorIds.map((edgeId) => {
    const edge = CORRIDOR_EDGE_MAP.get(edgeId);
    if (!edge) {
      throw new Error(
        `Missing corridor edge '${edgeId}' for variant ${variant.code}`
      );
    }

    let direction: 'forward' | 'reverse';
    if (edge.fromNodeId === cursor) {
      direction = 'forward';
      cursor = edge.toNodeId;
    } else if (edge.toNodeId === cursor) {
      if (!edge.reversible) {
        throw new Error(
          `Corridor edge '${edgeId}' cannot be traversed in reverse for variant ${variant.code}`
        );
      }
      direction = 'reverse';
      cursor = edge.fromNodeId;
    } else {
      throw new Error(
        `Disconnected corridor '${edgeId}' at cursor '${cursor}' for variant ${variant.code}`
      );
    }

    return {
      edgeId,
      direction,
      anchorNightsAtDest: 0,
    };
  });

  const id = getVariantScenarioId(variant.code);
  const defaultStartDateIso =
    variant.code === 'C2'
      ? '2028-05-15'
      : variant.code === 'C3'
        ? '2028-06-10'
        : '2027-10-28';

  const layovers: LayoverBlock[] =
    variant.code === 'A3'
      ? [
          {
            nodeId: 'miami',
            reason: 'spring-staging',
            minStayDays: 65,
            targetResumeMonthIndex: 4, // May
            targetResumeDay: 12,
            recommendedHarbors: [
              'Miami / Coconut Grove',
              'Ft. Lauderdale / Port Everglades',
              'Key West',
              'Bimini / Exuma Cays',
            ],
            note: 'Spring Caribbean / South Florida staging block so S/V Sur La Mer rides north in May and enters the Hudson River after the May 15 NYS Canal opening.',
          },
        ]
      : [];

  return {
    id,
    slug: id,
    title: variant.title,
    tagline: variant.notes,
    isFlagship: false,
    isCuratedPreset: false,
    vesselProfileId: 'jeanneau-so-49',
    originNodeId,
    destinationNodeId: cursor,
    defaultStartDateIso,
    corridorRefs,
    layovers,
    bounds: computeVariantBounds(variant.corridorIds),
  };
}

export const ALL_VARIANT_SCENARIOS: readonly VoyageScenario[] =
  VOYAGE_VARIANT_SUMMARIES.map((variant) => buildScenarioFromVariant(variant));

const VARIANT_SCENARIO_BY_ID: ReadonlyMap<string, VoyageScenario> = new Map(
  ALL_VARIANT_SCENARIOS.map((scenario) => [scenario.id, scenario])
);

export function getVariantScenarioById(id: string): VoyageScenario | undefined {
  if (typeof id !== 'string' || id.length === 0) {
    return undefined;
  }
  return VARIANT_SCENARIO_BY_ID.get(id);
}

export function getVoyageById(voyageId: string): VoyageScenario | undefined {
  if (typeof voyageId !== 'string' || voyageId.length === 0) {
    return undefined;
  }
  return PRESET_BY_ID.get(voyageId);
}

export function resolveKnownVoyageById(
  voyageId: string
): VoyageScenario | undefined {
  if (typeof voyageId !== 'string' || voyageId.length === 0) {
    return undefined;
  }
  return PRESET_BY_ID.get(voyageId) ?? VARIANT_SCENARIO_BY_ID.get(voyageId);
}

/**
 * Returns the canonical leg count for a known curated voyage preset or variant scenario,
 * defaulting to 11 for the flagship 'sb-to-amalfi-2027' expedition or unknown legacy IDs.
 */
export function getVoyageLegCount(voyageId: string = FLAGSHIP_VOYAGE_ID): number {
  const known = resolveKnownVoyageById(voyageId);
  if (known) {
    return known.corridorRefs.length;
  }
  return FLAGSHIP_VOYAGE_SCENARIO.corridorRefs.length;
}
