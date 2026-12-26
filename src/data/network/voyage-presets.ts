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
  shortTitle: 'Pacific → Lake Ontario (Seaway)',
  regionGroup: 'americas-lakes',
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
  shortTitle: 'Gulf Stream & Seaway Express',
  regionGroup: 'americas-lakes',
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
  shortTitle: 'Hudson & Erie Canal Shortcut',
  regionGroup: 'americas-lakes',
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
  shortTitle: 'Trade-Wind Return: Gibraltar to Toronto',
  regionGroup: 'atlantic-caribbean',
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

export const VOYAGE_PACIFIC_SCENARIO: VoyageScenario = {
  id: 'sb-to-south-pacific',
  slug: 'sb-to-south-pacific',
  title: 'Santa Barbara → Hawaii → Marquesas → Tahiti → Fiji (South Pacific)',
  shortTitle: 'Santa Barbara → South Pacific & Fiji',
  regionGroup: 'pacific',
  tagline:
    '7,060 NM mast-up bluewater Pacific crossing: Transpac NE trades to Honolulu, across the ITCZ to Nuku Hiva, Tuamotu atoll passes to Tahiti, and across the ±180° dateline to Port Denarau, Fiji before cyclone season.',
  isFlagship: false,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'santa-barbara',
  destinationNodeId: 'denarau-fiji',
  defaultStartDateIso: '2028-04-20',
  corridorRefs: [
    { edgeId: 'sb-to-hawaii', direction: 'forward', anchorNightsAtDest: 12 },
    { edgeId: 'hawaii-to-marquesas', direction: 'forward', anchorNightsAtDest: 10 },
    { edgeId: 'marquesas-to-tahiti', direction: 'forward', anchorNightsAtDest: 12 },
    { edgeId: 'tahiti-to-fiji', direction: 'forward', anchorNightsAtDest: 0 },
  ],
  layovers: [],
  bounds: {
    lonMin: 173.0,
    lonMax: 245.0,
    latMin: -23.0,
    latMax: 38.0,
  },
};

export const VOYAGE_EASTERN_MED_SCENARIO: VoyageScenario = {
  id: 'gibraltar-to-greece-croatia',
  slug: 'gibraltar-to-greece-croatia',
  title: 'Gibraltar → Mallorca → Amalfi → Sicily → Corfu → Split (Eastern Med & Adriatic)',
  shortTitle: 'Gibraltar → Sicily, Greece & Croatia',
  regionGroup: 'mediterranean',
  tagline:
    '1,820 NM mast-up sunlit Mediterranean & Adriatic grand tour: Balearics, Tyrrhenian cliffs, Strait of Messina tidal gate, Syracuse, Ionian Greece (Corfu), and the Dalmatian islands to Split (Athens/Cyclades 1-click reachable).',
  isFlagship: false,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'gibraltar',
  destinationNodeId: 'split-croatia',
  defaultStartDateIso: '2028-05-15',
  corridorRefs: [
    { edgeId: 'gibraltar-to-mallorca', direction: 'forward', anchorNightsAtDest: 4 },
    { edgeId: 'mallorca-to-amalfi', direction: 'forward', anchorNightsAtDest: 4 },
    { edgeId: 'amalfi-to-sicily', direction: 'forward', anchorNightsAtDest: 3 },
    { edgeId: 'syracuse-to-corfu', direction: 'forward', anchorNightsAtDest: 4 },
    { edgeId: 'corfu-to-split', direction: 'forward', anchorNightsAtDest: 0 },
  ],
  layovers: [],
  bounds: {
    lonMin: -6.5,
    lonMax: 25.0,
    latMin: 35.0,
    latMax: 44.8,
  },
};

export const VOYAGE_CARIBBEAN_ARC_SCENARIO: VoyageScenario = {
  id: 'caribbean-island-hop',
  slug: 'caribbean-island-hop',
  title: 'BVI → St. Martin → Antigua → St. Lucia → Grenadines → Grenada → Curaçao (ABCs)',
  shortTitle: 'BVI → Grenadines & Curaçao Arc',
  regionGroup: 'caribbean',
  tagline:
    '940 NM mast-up winter trade-wind island-hopping arc down the Leewards and Windwards into the below-hurricane-belt refuges of Grenada and Curaçao.',
  isFlagship: false,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'tortola-bvi',
  destinationNodeId: 'curacao-abc',
  defaultStartDateIso: '2028-01-15',
  corridorRefs: [
    { edgeId: 'st-martin-to-bvi', direction: 'reverse', anchorNightsAtDest: 3 },
    { edgeId: 'antigua-to-st-martin', direction: 'reverse', anchorNightsAtDest: 4 },
    { edgeId: 'st-lucia-to-antigua', direction: 'reverse', anchorNightsAtDest: 3 },
    { edgeId: 'st-lucia-to-grenadines', direction: 'forward', anchorNightsAtDest: 4 },
    { edgeId: 'grenadines-to-grenada', direction: 'forward', anchorNightsAtDest: 3 },
    { edgeId: 'grenada-to-curacao', direction: 'forward', anchorNightsAtDest: 0 },
  ],
  layovers: [],
  bounds: {
    lonMin: -70.5,
    lonMax: -59.8,
    latMin: 11.0,
    latMax: 19.6,
  },
};

export const VOYAGE_GREENLAND_SCENARIO: VoyageScenario = {
  id: 'maine-to-greenland',
  slug: 'maine-to-greenland',
  title: "Bar Harbor, Maine → Halifax → St. John's → Qaqortoq → Nuuk (Greenland)",
  shortTitle: 'Maine → Newfoundland & Greenland',
  regionGroup: 'north-atlantic',
  tagline:
    '1,880 NM high-latitude summer expedition: Downeast Maine granite coves, Nova Scotia, Newfoundland\'s Iceberg Alley, Labrador Sea crossing, and Greenland\'s West Coast fjords to Nuuk.',
  isFlagship: false,
  isCuratedPreset: true,
  vesselProfileId: 'jeanneau-so-49',
  originNodeId: 'bar-harbor-maine',
  destinationNodeId: 'nuuk-greenland',
  defaultStartDateIso: '2028-06-28',
  corridorRefs: [
    { edgeId: 'maine-to-halifax', direction: 'forward', anchorNightsAtDest: 3 },
    { edgeId: 'halifax-to-st-johns', direction: 'forward', anchorNightsAtDest: 3 },
    { edgeId: 'st-johns-to-qaqortoq', direction: 'forward', anchorNightsAtDest: 4 },
    { edgeId: 'qaqortoq-to-nuuk', direction: 'forward', anchorNightsAtDest: 0 },
  ],
  layovers: [],
  bounds: {
    lonMin: -70.0,
    lonMax: -44.0,
    latMin: 42.5,
    latMax: 65.5,
  },
};

/**
 * 9 canonical curated voyage presets powering /voyages and global cruising-ground discovery.
 */
export const CURATED_VOYAGE_PRESETS: VoyageScenario[] = [
  FLAGSHIP_VOYAGE_SCENARIO,
  VOYAGE_A2_SCENARIO,
  VOYAGE_B1_SCENARIO,
  VOYAGE_B2_SCENARIO,
  VOYAGE_C1_SCENARIO,
  VOYAGE_PACIFIC_SCENARIO,
  VOYAGE_EASTERN_MED_SCENARIO,
  VOYAGE_CARIBBEAN_ARC_SCENARIO,
  VOYAGE_GREENLAND_SCENARIO,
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
 * modeled directly by the 70-edge graph alongside the 9 curated presets.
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

export type ExtendedVariantCode = VoyageVariantSummary['code'] | 'B3_CHICAGO';

export interface UpperLakesVariantSummary {
  code: 'B3_CHICAGO';
  parentFamily: 'B';
  title: string;
  corridorIds: string[];
  distanceNM: number;
  expectedVerdict: 'PASS';
  notes: string;
}

export const UPPER_LAKES_VARIANT_SUMMARY: UpperLakesVariantSummary = {
  code: 'B3_CHICAGO',
  parentFamily: 'B',
  title: 'Florida (Miami) → Chicago via St. Lawrence Seaway & Welland Canal (Mast-Up)',
  corridorIds: [
    'miami-to-halifax-offshore',
    'halifax-to-cabot-strait',
    'cabot-to-tadoussac',
    'tadoussac-to-quebec-city',
    'quebec-city-to-montreal',
    'montreal-to-kingston-seaway',
    'kingston-to-toronto',
    'toronto-to-welland',
    'welland-to-chicago',
  ],
  distanceNM: 3406,
  expectedVerdict: 'PASS',
  notes:
    '100% mast-up deep-draft Upper Great Lakes extension past Toronto: 7 MLO locks + 8 Welland Canal locks (326 ft Niagara lift) + Lake Erie, Huron, Mackinac & Lake Michigan to Monroe/DuSable Harbor.',
};

const VARIANT_SCENARIO_ID_BY_CODE: Record<ExtendedVariantCode, string> = {
  A1: 'variant-a1-sb-to-key-west',
  A3: 'variant-a3-sb-to-toronto-erie',
  A4: 'variant-a4-sb-to-toronto-great-loop',
  C2: 'variant-c2-gibraltar-azores-bermuda',
  C3: 'variant-c3-gibraltar-direct-northern',
  B3_CHICAGO: 'variant-b3-miami-to-chicago-welland',
};

const VARIANT_ALIAS_TO_CODE: Readonly<Record<string, ExtendedVariantCode>> = {
  'variant-a1': 'A1',
  'variant-a3': 'A3',
  'variant-a4': 'A4',
  'variant-c2': 'C2',
  'variant-c3': 'C3',
  'variant-b3': 'B3_CHICAGO',
  'variant-b3-chicago': 'B3_CHICAGO',
  'variant-b3_chicago': 'B3_CHICAGO',
};

export function getVariantScenarioId(code: ExtendedVariantCode): string {
  return VARIANT_SCENARIO_ID_BY_CODE[code];
}

/**
 * Builds a complete, endpoint-contiguous VoyageScenario for any reference variant
 * (A1/A3/A4, C2/C3, or B3_CHICAGO) while keeping CURATED_VOYAGE_PRESETS locked at 5.
 * Accepts either an ExtendedVariantCode string or a variant summary object.
 */
export function buildScenarioFromVariant(
  codeOrSummary: ExtendedVariantCode | VoyageVariantSummary | UpperLakesVariantSummary
): VoyageScenario {
  const code: ExtendedVariantCode =
    typeof codeOrSummary === 'string' ? codeOrSummary : codeOrSummary.code;

  switch (code) {
    case 'A1':
      return {
        id: 'variant-a1-sb-to-key-west',
        slug: 'variant-a1-sb-to-key-west',
        title:
          'Variant A1: Santa Barbara → Gulf of Mexico / Gulf of America (Key West)',
        tagline:
          '4,320 NM mast-up single-season Gulf staging route via Panama Canal — terminates cleanly at Key West prior to hurricane season.',
        isFlagship: false,
        isCuratedPreset: false,
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: 'santa-barbara',
        destinationNodeId: 'key-west',
        defaultStartDateIso: '2027-10-28',
        corridorRefs: [
          { edgeId: 'sb-to-cabo', direction: 'forward', anchorNightsAtDest: 12 },
          { edgeId: 'cabo-to-zihua', direction: 'forward', anchorNightsAtDest: 14 },
          { edgeId: 'zihua-to-costa-rica', direction: 'forward', anchorNightsAtDest: 12 },
          { edgeId: 'costa-rica-to-panama', direction: 'forward', anchorNightsAtDest: 14 },
          { edgeId: 'panama-to-key-west', direction: 'forward', anchorNightsAtDest: 0 },
        ],
        layovers: [],
        bounds: { lonMin: -122.0, lonMax: -76.0, latMin: 6.0, latMax: 37.0 },
      };

    case 'A3':
      return {
        id: 'variant-a3-sb-to-toronto-erie',
        slug: 'variant-a3-sb-to-toronto-erie',
        title:
          'Variant A3: Santa Barbara → Toronto via Hudson & Erie–Oswego (Mast-Down)',
        tagline:
          '5,930 NM (1,152 NM shorter than A2): Panama → Miami spring staging → offshore to NYC → unstep 64\'6" spar at Catskill → 30 free NYS locks → Toronto.',
        isFlagship: false,
        isCuratedPreset: false,
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: 'santa-barbara',
        destinationNodeId: 'toronto',
        defaultStartDateIso: '2027-10-28',
        corridorRefs: [
          { edgeId: 'sb-to-cabo', direction: 'forward', anchorNightsAtDest: 16 },
          { edgeId: 'cabo-to-zihua', direction: 'forward', anchorNightsAtDest: 20 },
          { edgeId: 'zihua-to-costa-rica', direction: 'forward', anchorNightsAtDest: 16 },
          { edgeId: 'costa-rica-to-panama', direction: 'forward', anchorNightsAtDest: 18 },
          { edgeId: 'panama-to-key-west', direction: 'forward', anchorNightsAtDest: 10 },
          { edgeId: 'key-west-to-miami', direction: 'forward', anchorNightsAtDest: 0 },
          { edgeId: 'miami-to-nyc-offshore', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'nyc-to-catskill-hudson', direction: 'forward', anchorNightsAtDest: 3 },
          { edgeId: 'catskill-to-oswego-erie-oswego', direction: 'forward', anchorNightsAtDest: 3 },
          { edgeId: 'oswego-to-toronto', direction: 'forward', anchorNightsAtDest: 0 },
        ],
        layovers: [
          {
            nodeId: 'miami',
            reason: 'spring-staging',
            minStayDays: 45,
            targetResumeMonthIndex: 4, // May
            targetResumeDay: 12,
            recommendedHarbors: [
              'Miami Beach Marina',
              'Ft. Lauderdale / Port Everglades',
              'Key West',
            ],
            note: 'Wait for May calm Atlantic & NYS Canal opening (May 15) before departing north to NYC and Catskill.',
          },
        ],
        bounds: { lonMin: -122.0, lonMax: -71.0, latMin: 6.0, latMax: 46.0 },
      };

    case 'A4':
      return {
        id: 'variant-a4-sb-to-toronto-great-loop',
        slug: 'variant-a4-sb-to-toronto-great-loop',
        title:
          'Variant A4: Santa Barbara → Toronto via Great Loop Rivers (Not Recommended)',
        tagline:
          '6,919 NM inland marathon: Panama → Mobile (unstep mast) → 1,550 NM upriver past 19\'1" Lemont RR bridge → Chicago → reverse Lake Michigan/Huron/Erie & Welland to Toronto.',
        isFlagship: false,
        isCuratedPreset: false,
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: 'santa-barbara',
        destinationNodeId: 'toronto',
        defaultStartDateIso: '2027-10-28',
        corridorRefs: [
          { edgeId: 'sb-to-cabo', direction: 'forward', anchorNightsAtDest: 12 },
          { edgeId: 'cabo-to-zihua', direction: 'forward', anchorNightsAtDest: 16 },
          { edgeId: 'zihua-to-costa-rica', direction: 'forward', anchorNightsAtDest: 14 },
          { edgeId: 'costa-rica-to-panama', direction: 'forward', anchorNightsAtDest: 14 },
          { edgeId: 'panama-to-mobile', direction: 'forward', anchorNightsAtDest: 4 },
          { edgeId: 'mobile-to-chicago-great-loop', direction: 'forward', anchorNightsAtDest: 3 },
          { edgeId: 'welland-to-chicago', direction: 'reverse', anchorNightsAtDest: 1 },
          { edgeId: 'toronto-to-welland', direction: 'reverse', anchorNightsAtDest: 0 },
        ],
        layovers: [],
        bounds: { lonMin: -122.0, lonMax: -76.0, latMin: 6.0, latMax: 48.0 },
      };

    case 'C2':
      return {
        id: 'variant-c2-gibraltar-azores-bermuda',
        slug: 'variant-c2-gibraltar-azores-bermuda',
        title:
          'Variant C2: Gibraltar → Toronto via Azores–Bermuda Mid-Latitude Arc',
        tagline:
          '5,190 NM single-season spring westbound arc dipping to ~28.5°N around the Azores High before Bermuda, Halifax, and the St. Lawrence Seaway.',
        isFlagship: false,
        isCuratedPreset: false,
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: 'gibraltar',
        destinationNodeId: 'toronto',
        defaultStartDateIso: '2028-04-20',
        corridorRefs: [
          { edgeId: 'gibraltar-to-azores-westbound', direction: 'forward', anchorNightsAtDest: 4 },
          { edgeId: 'azores-to-bermuda-westbound', direction: 'forward', anchorNightsAtDest: 4 },
          { edgeId: 'bermuda-to-halifax', direction: 'forward', anchorNightsAtDest: 4 },
          { edgeId: 'halifax-to-cabot-strait', direction: 'forward', anchorNightsAtDest: 1 },
          { edgeId: 'cabot-to-tadoussac', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'tadoussac-to-quebec-city', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'quebec-city-to-montreal', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'montreal-to-kingston-seaway', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'kingston-to-toronto', direction: 'forward', anchorNightsAtDest: 0 },
        ],
        layovers: [],
        bounds: { lonMin: -82.0, lonMax: -3.0, latMin: 26.0, latMax: 52.0 },
      };

    case 'C3':
      return {
        id: 'variant-c3-gibraltar-direct-northern',
        slug: 'variant-c3-gibraltar-direct-northern',
        title:
          'Variant C3: Gibraltar → Toronto Direct Northern Westbound (Hardest Beat)',
        tagline:
          '3,976 NM shortest mileage, hardest seamanship: upwind against North Atlantic westerlies, Grand Banks fog, and spring icebergs via Azores → Halifax → Seaway.',
        isFlagship: false,
        isCuratedPreset: false,
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: 'gibraltar',
        destinationNodeId: 'toronto',
        defaultStartDateIso: '2028-05-10',
        corridorRefs: [
          { edgeId: 'gibraltar-to-azores-westbound', direction: 'forward', anchorNightsAtDest: 3 },
          { edgeId: 'azores-to-halifax-direct', direction: 'forward', anchorNightsAtDest: 4 },
          { edgeId: 'halifax-to-cabot-strait', direction: 'forward', anchorNightsAtDest: 1 },
          { edgeId: 'cabot-to-tadoussac', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'tadoussac-to-quebec-city', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'quebec-city-to-montreal', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'montreal-to-kingston-seaway', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'kingston-to-toronto', direction: 'forward', anchorNightsAtDest: 0 },
        ],
        layovers: [],
        bounds: { lonMin: -82.0, lonMax: -3.0, latMin: 34.0, latMax: 52.0 },
      };

    case 'B3_CHICAGO':
      return {
        id: 'variant-b3-miami-to-chicago-welland',
        slug: 'variant-b3-miami-to-chicago-welland',
        title:
          'Florida (Miami) → Chicago via St. Lawrence Seaway & Welland Canal (Mast-Up)',
        tagline:
          '3,406 NM 100% mast-up deep-draft Upper Great Lakes expedition: Gulf Stream → Halifax → 7 MLO locks → Toronto → 8 Welland locks → Lake Michigan.',
        isFlagship: false,
        isCuratedPreset: false,
        vesselProfileId: 'jeanneau-so-49',
        originNodeId: 'miami',
        destinationNodeId: 'chicago-monroe',
        defaultStartDateIso: '2028-05-18',
        corridorRefs: [
          { edgeId: 'miami-to-halifax-offshore', direction: 'forward', anchorNightsAtDest: 12 },
          { edgeId: 'halifax-to-cabot-strait', direction: 'forward', anchorNightsAtDest: 1 },
          { edgeId: 'cabot-to-tadoussac', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'tadoussac-to-quebec-city', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'quebec-city-to-montreal', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'montreal-to-kingston-seaway', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'kingston-to-toronto', direction: 'forward', anchorNightsAtDest: 2 },
          { edgeId: 'toronto-to-welland', direction: 'forward', anchorNightsAtDest: 1 },
          { edgeId: 'welland-to-chicago', direction: 'forward', anchorNightsAtDest: 0 },
        ],
        layovers: [],
        bounds: { lonMin: -90.0, lonMax: -57.0, latMin: 24.0, latMax: 52.0 },
      };
  }
}

export type VoyageCLayoverHubId =
  | 'st-martin'
  | 'antigua'
  | 'nassau-bahamas'
  | 'miami';

const LAYOVER_HUB_HARBORS: Record<VoyageCLayoverHubId, string[]> = {
  'st-martin': [
    'St. Martin (Marigot / Simpson Bay)',
    'Antigua (English Harbour / Falmouth)',
    'Nassau, Bahamas',
    'Miami / Ft. Lauderdale',
  ],
  antigua: [
    'Falmouth Harbour Marina',
    'Nelson\'s Dockyard (English Harbour)',
    'Jolly Harbour Marina (Dry Storage)',
  ],
  'nassau-bahamas': [
    'Nassau Yacht Haven',
    'Bay Street Marina / Atlantis',
    'Exuma Cays (spring cruising)',
  ],
  miami: [
    'Miami Beach Marina (Government Cut)',
    'Bahia Mar / Port Everglades',
    'Dinner Key Marina (Coconut Grove)',
  ],
};

/**
 * Dynamically reconfigures Voyage C (Gibraltar -> Toronto) around any of the
 * 4 recommended winter layover hubs while keeping exact corridor distances contiguous.
 */
export function buildGibraltarVariantWithLayoverHub(
  hubId: VoyageCLayoverHubId,
  resumeMonthIndex: number = 4,
  resumeDay: number = 25
): VoyageScenario {
  if (hubId === 'st-martin') {
    return buildScenarioWithAdjustedLayover(
      VOYAGE_C1_SCENARIO,
      resumeMonthIndex,
      resumeDay
    );
  }

  const safeMonth = Math.max(0, Math.min(11, Math.round(resumeMonthIndex)));
  const safeDay = Math.max(1, Math.min(28, Math.round(resumeDay)));

  if (hubId === 'antigua') {
    return {
      ...VOYAGE_C1_SCENARIO,
      id: 'gibraltar-to-toronto-layover-antigua',
      slug: 'gibraltar-to-toronto-layover-antigua',
      title:
        'Gibraltar → Toronto via Trade-Wind Arc & Antigua Winter Layover',
      tagline:
        '6,600 NM mast-up multi-season voyage wintering in English/Falmouth Harbour, Antigua before hopping via St. Martin & Bermuda to Halifax and the Seaway.',
      isCuratedPreset: false,
      layovers: [
        {
          nodeId: 'antigua',
          reason: 'winter-ice-closure',
          minStayDays: 120,
          targetResumeMonthIndex: safeMonth,
          targetResumeDay: safeDay,
          recommendedHarbors: LAYOVER_HUB_HARBORS.antigua,
          note: 'Winter layover in Antigua (Nelson\'s Dockyard / Jolly Harbour) — top Leeward rigging & sail loft hub before resuming north past St. Martin to Bermuda.',
        },
      ],
    };
  }

  // Nassau (7,345 NM) and Miami (7,345 NM) share the longer Gulf Stream western arc
  const miamiOrNassauRefs = [
    { edgeId: 'gibraltar-to-canaries', direction: 'forward' as const, anchorNightsAtDest: 6 },
    { edgeId: 'canaries-to-st-lucia-trades', direction: 'forward' as const, anchorNightsAtDest: 4 },
    { edgeId: 'st-lucia-to-antigua', direction: 'forward' as const, anchorNightsAtDest: 4 },
    { edgeId: 'antigua-to-st-martin', direction: 'forward' as const, anchorNightsAtDest: 4 },
    { edgeId: 'st-martin-to-nassau', direction: 'forward' as const, anchorNightsAtDest: 3 },
    { edgeId: 'nassau-to-miami', direction: 'forward' as const, anchorNightsAtDest: 0 },
    { edgeId: 'miami-to-halifax-offshore', direction: 'forward' as const, anchorNightsAtDest: 6 },
    { edgeId: 'halifax-to-cabot-strait', direction: 'forward' as const, anchorNightsAtDest: 1 },
    { edgeId: 'cabot-to-tadoussac', direction: 'forward' as const, anchorNightsAtDest: 2 },
    { edgeId: 'tadoussac-to-quebec-city', direction: 'forward' as const, anchorNightsAtDest: 2 },
    { edgeId: 'quebec-city-to-montreal', direction: 'forward' as const, anchorNightsAtDest: 2 },
    { edgeId: 'montreal-to-kingston-seaway', direction: 'forward' as const, anchorNightsAtDest: 2 },
    { edgeId: 'kingston-to-toronto', direction: 'forward' as const, anchorNightsAtDest: 0 },
  ];

  if (hubId === 'nassau-bahamas') {
    return {
      ...VOYAGE_C1_SCENARIO,
      id: 'gibraltar-to-toronto-layover-nassau',
      slug: 'gibraltar-to-toronto-layover-nassau',
      title:
        'Gibraltar → Toronto via Trade-Wind Arc & Nassau Winter Layover',
      tagline:
        '7,345 NM mast-up voyage pairing NE trades with a Bahamas winter pause, then Gulf Stream launch from Miami to Halifax and the St. Lawrence Seaway.',
      isCuratedPreset: false,
      corridorRefs: miamiOrNassauRefs,
      layovers: [
        {
          nodeId: 'nassau-bahamas',
          reason: 'winter-ice-closure',
          minStayDays: 110,
          targetResumeMonthIndex: safeMonth,
          targetResumeDay: safeDay,
          recommendedHarbors: LAYOVER_HUB_HARBORS['nassau-bahamas'],
          note: 'Winter layover in Nassau with US preclearance flights & short 160 NM spring hop across the Gulf Stream to Miami.',
        },
      ],
      bounds: { lonMin: -83.0, lonMax: -3.0, latMin: 12.0, latMax: 52.0 },
    };
  }

  return {
    ...VOYAGE_C1_SCENARIO,
    id: 'gibraltar-to-toronto-layover-miami',
    slug: 'gibraltar-to-toronto-layover-miami',
    title:
      'Gibraltar → Toronto via Trade-Wind Arc & South Florida Winter Layover',
    tagline:
      '7,345 NM mast-up voyage wintering in Miami / Ft. Lauderdale (easy U.S. refit & crew swaps) before riding the May Gulf Stream north to Halifax and Toronto.',
    isCuratedPreset: false,
    corridorRefs: miamiOrNassauRefs,
    layovers: [
      {
        nodeId: 'miami',
        reason: 'winter-ice-closure',
        minStayDays: 110,
        targetResumeMonthIndex: safeMonth,
        targetResumeDay: safeDay,
        recommendedHarbors: LAYOVER_HUB_HARBORS.miami,
        note: 'Winter refit & staging hub in Miami / Port Everglades with unrestricted deep-water launch into the Gulf Stream.',
      },
    ],
    bounds: { lonMin: -83.0, lonMax: -3.0, latMin: 12.0, latMax: 52.0 },
  };
}

/**
 * Adjusts the resume month/day on any scenario that includes a layover block.
 */
export function buildScenarioWithAdjustedLayover(
  scenario: VoyageScenario,
  resumeMonthIndex: number,
  resumeDay: number
): VoyageScenario {
  if (!scenario.layovers || scenario.layovers.length === 0) {
    return scenario;
  }
  const safeMonth = Math.max(0, Math.min(11, Math.round(resumeMonthIndex)));
  const safeDay = Math.max(1, Math.min(28, Math.round(resumeDay)));
  return {
    ...scenario,
    layovers: scenario.layovers.map((lv, idx) =>
      idx === 0
        ? {
            ...lv,
            targetResumeMonthIndex: safeMonth,
            targetResumeDay: safeDay,
          }
        : lv
    ),
  };
}

export const ALL_VARIANT_SCENARIOS: readonly VoyageScenario[] =
  VOYAGE_VARIANT_SUMMARIES.map((variant) => buildScenarioFromVariant(variant.code));

export const ALL_EXTENDED_VARIANT_SCENARIOS: readonly VoyageScenario[] = [
  ...ALL_VARIANT_SCENARIOS,
  buildScenarioFromVariant('B3_CHICAGO'),
];

const EXTRA_LAYOVER_VARIANTS: readonly VoyageScenario[] = [
  buildGibraltarVariantWithLayoverHub('antigua'),
  buildGibraltarVariantWithLayoverHub('nassau-bahamas'),
  buildGibraltarVariantWithLayoverHub('miami'),
];

const VARIANT_SCENARIO_BY_ID: ReadonlyMap<string, VoyageScenario> = new Map(
  [...ALL_EXTENDED_VARIANT_SCENARIOS, ...EXTRA_LAYOVER_VARIANTS].flatMap(
    (scenario) => [
      [scenario.id, scenario],
      [scenario.slug, scenario],
    ]
  )
);

export function getVariantScenarioById(id: string): VoyageScenario | undefined {
  if (typeof id !== 'string' || id.length === 0) {
    return undefined;
  }
  const exact = VARIANT_SCENARIO_BY_ID.get(id);
  if (exact) {
    return exact;
  }
  const aliasCode = VARIANT_ALIAS_TO_CODE[id.toLowerCase()];
  if (aliasCode) {
    return VARIANT_SCENARIO_BY_ID.get(getVariantScenarioId(aliasCode));
  }
  return undefined;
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
  return PRESET_BY_ID.get(voyageId) ?? getVariantScenarioById(voyageId);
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

