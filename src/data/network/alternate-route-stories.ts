import { BASIN_BY_ID } from '@/data/network/basins-and-aliases';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { formatJurisdictionalName } from '@/lib/alias-resolver';
import type {
  AlternateRouteStory,
  NamingDisplayMode,
  VoyageScenario,
} from '@/types/routing';

export const ALTERNATE_ROUTE_STORIES: Record<string, AlternateRouteStory> = {
  'sb-to-amalfi-2027': {
    voyageId: 'sb-to-amalfi-2027',
    shortTitle: 'Flagship: Two Oceans to Amalfi',
    badgeLabel: 'Flagship Expedition',
    pitchHeadline: '9,350 NM from Santa Barbara to Capri & Positano',
    whyChoose:
      'The complete bluewater dream: Baja downwind sleigh rides, Panama Canal lock transit, Exumas sandbars, the 1,850 NM Azores crossing, and a cliffside Amalfi finale.',
    bestForTags: ['Bucket-List Miles', 'Warm Islands', 'Med Finale'],
    signatureStops: ['Cabo', 'San Blas', 'Exumas', 'Azores', 'Amalfi'],
    commitmentLabel: '10 mos • 11 legs • Mast-Up',
    seasonSummary: 'Oct 2027 – Aug 2028',
    heroImage: '/images/leg-11/positano-amalfi.jpg',
    heroImageAlt: 'Positano cliffside harbor on the Amalfi Coast at twilight',
  },
  'sb-to-lake-america-seaway': {
    voyageId: 'sb-to-lake-america-seaway',
    shortTitle: 'Pacific to Lake Ontario (Lake America)',
    badgeLabel: 'Mast-Up North American Arc',
    pitchHeadline: 'Santa Barbara → Panama → Gulf Stream → Seaway → Toronto',
    whyChoose:
      'Thread the Pacific, Panama Canal, and a warm Florida spring staging block before riding the Gulf Stream north past Halifax and up all 7 St. Lawrence Seaway locks with the mast standing.',
    bestForTags: ['No Atlantic Crossing', 'Mast-Up', 'Great Lakes'],
    signatureStops: ['Cabo', 'Panama', 'Key West', 'Halifax', 'Toronto'],
    commitmentLabel: '9 mos • 13 legs • 7 locks',
    seasonSummary: 'Oct 2027 – Jul 2028 (Spring FL staging)',
    heroImage: '/images/leg-4/panama-canal.jpg',
    heroImageAlt: 'Vessel transiting the Panama Canal locks between oceans',
  },
  'fl-to-toronto-seaway': {
    voyageId: 'fl-to-toronto-seaway',
    shortTitle: 'Gulf Stream & Seaway Express',
    badgeLabel: 'Shorter Offshore Season',
    pitchHeadline: 'Miami → Halifax → St. Lawrence River → Toronto',
    whyChoose:
      'Skip the Pacific and keep a tight 2,620 NM summer adventure. Catch +2–3.5 kt Gulf Stream lift north, whale-watch off Tadoussac, explore Quebec City, and enter Lake Ontario mast-up.',
    bestForTags: ['2-Month Window', 'Whales & French Canada', 'Mast-Up'],
    signatureStops: ['Miami', 'Halifax', 'Tadoussac', 'Quebec City', 'Toronto'],
    commitmentLabel: '~6–8 wks • 7 legs • 7 locks',
    seasonSummary: 'May – Jul 2028 (Single summer)',
    heroImage: '/images/leg-6/miami-brickell-liam-felicity.jpg',
    heroImageAlt: 'Miami waterfront skyline staging harbor along Biscayne Bay',
  },
  'fl-to-toronto-erie': {
    voyageId: 'fl-to-toronto-erie',
    shortTitle: 'Hudson & Erie Canal Shortcut',
    badgeLabel: 'Inland Canal Adventure',
    pitchHeadline: 'Miami → NYC → Hudson → 30 NYS Locks → Toronto',
    whyChoose:
      'Cut 1,152 NM off the Seaway route by running offshore past New York Harbor, unstepping the spar on the Hudson, and cruising 30 historic fee-free Erie & Oswego Canal locks into Lake Ontario.',
    bestForTags: ['Shortest Miles', 'Historic Canals', 'Mast-Down'],
    signatureStops: ['Miami', 'New York', 'Catskill', 'Oswego', 'Toronto'],
    commitmentLabel: '~3–4 wks • 4 legs • 30 locks',
    seasonSummary: 'May – Jun 2028 (Mast unstep required)',
    heroImage: '/images/leg-6/key-west-harbor.jpg',
    heroImageAlt: 'Key West harbor waterfront at golden hour before heading north',
  },
  'gibraltar-to-toronto-trades': {
    voyageId: 'gibraltar-to-toronto-trades',
    shortTitle: 'Trade-Wind Return: Gibraltar to Toronto',
    badgeLabel: '2-Season Downwind Arc',
    pitchHeadline: 'Gibraltar → Canaries → Caribbean Winter → Halifax → Toronto',
    whyChoose:
      'Solve the Atlantic-to-Lakes seasonal paradox in style: surf the NE Trade Winds downwind to St. Lucia, winter in St. Martin or Antigua, then ride north through Bermuda and the Seaway in June.',
    bestForTags: ['Downwind Crossing', 'Caribbean Winter', 'Mast-Up'],
    signatureStops: ['Gibraltar', 'Canaries', 'St. Martin', 'Bermuda', 'Toronto'],
    commitmentLabel: '2 seasons • 12 legs • Winter layover',
    seasonSummary: 'Nov 2027 – Jul 2028',
    heroImage: '/images/leg-9/gibraltar-rock.jpg',
    heroImageAlt: 'Aerial view of the Rock of Gibraltar at the Mediterranean entrance',
  },
  'sb-to-south-pacific': {
    voyageId: 'sb-to-south-pacific',
    shortTitle: 'South Pacific Trade-Wind Odyssey',
    badgeLabel: 'Bluewater Pacific Arc',
    pitchHeadline: 'Santa Barbara → Hawaii → Marquesas → Tahiti → Fiji',
    whyChoose:
      'Ride the classic Pacific trade winds across 7,060 NM of volcanic spires and turquoise atoll passes: Transpac to Honolulu, south across the ITCZ to Nuku Hiva, Society Islands lagoons, and across the 180° dateline to Fiji before cyclone season.',
    bestForTags: ['True Bluewater', 'Atoll Lagoons', 'Mast-Up'],
    signatureStops: ['Santa Barbara', 'Honolulu', 'Nuku Hiva', 'Tahiti', 'Fiji'],
    commitmentLabel: '~4–5 mos • 4 ocean legs • Mast-Up',
    seasonSummary: 'Apr – Sep 2028 (Pre-cyclone)',
    heroImage: '/images/vessel/turquoise-cove-bluff.jpg',
    heroImageAlt: 'S/V Sur La Mer anchored inside a sunlit turquoise island cove viewed from an overlooking bluff',
  },
  'gibraltar-to-greece-croatia': {
    voyageId: 'gibraltar-to-greece-croatia',
    shortTitle: 'Eastern Med & Adriatic Grand Tour',
    badgeLabel: 'Sunlit Med & Islands',
    pitchHeadline: 'Gibraltar → Mallorca → Amalfi → Sicily → Corfu → Split',
    whyChoose:
      'Link five of Europe’s most iconic cruising grounds in one manageable 1,820 NM summer season: Balearic calas, Positano cliffs, the Strait of Messina tidal gate, Ionian Greece tavernas, and Dalmatian walled harbors to Split.',
    bestForTags: ['Easy Flights', 'Island Hopping', 'Summer Med'],
    signatureStops: ['Mallorca', 'Amalfi', 'Syracuse', 'Corfu', 'Split'],
    commitmentLabel: '~6–8 wks • 5 legs • Mast-Up',
    seasonSummary: 'May – Jul 2028 (Pre-Meltemi peak)',
    heroImage: '/images/lifestyle/amalfi-italy/capri-faraglioni.jpg',
    heroImageAlt: 'Sunlit Mediterranean limestone sea stacks rising above deep blue coastal water',
  },
  'caribbean-island-hop': {
    voyageId: 'caribbean-island-hop',
    shortTitle: 'Caribbean Leewards to ABCs Arc',
    badgeLabel: 'Winter Trade-Wind Reach',
    pitchHeadline: 'BVI → St. Martin → Antigua → St. Lucia → Grenadines → Curaçao',
    whyChoose:
      'Escape winter with 940 NM of warm beam-reaching down the Lesser Antilles: Tortola anchorages, Nelson’s Dockyard, Pitons sunsets, Tobago Cays reefs, and a fast downwind sleigh ride into hurricane-safe Grenada and Curaçao.',
    bestForTags: ['Short Hops', 'Warm Winter', 'Fly-In Friendly'],
    signatureStops: ['Tortola', 'Antigua', 'St. Lucia', 'Grenadines', 'Curaçao'],
    commitmentLabel: '~4–6 wks • 6 legs • Mast-Up',
    seasonSummary: 'Jan – Mar 2028 (Prime winter trades)',
    heroImage: '/images/lifestyle/exuma-cays/exuma-sandbar.jpg',
    heroImageAlt: 'Crystal-clear Caribbean sandbar and turquoise reef flats in warm winter trade winds',
  },
  'maine-to-greenland': {
    voyageId: 'maine-to-greenland',
    shortTitle: 'High-Latitude: Maine to Greenland',
    badgeLabel: 'Subarctic Expedition',
    pitchHeadline: "Bar Harbor → Halifax → St. John's → Qaqortoq → Nuuk",
    whyChoose:
      'Trade palm trees for granite fjords, humpback whales, and midnight twilight: cruise Downeast Maine and Nova Scotia, stage in Newfoundland’s Iceberg Alley, and cross the Labrador Sea into Greenland’s dramatic West Coast fjords.',
    bestForTags: ['High Latitude', 'Fjords & Whales', 'Midnight Sun'],
    signatureStops: ['Bar Harbor', 'Halifax', "St. John's", 'Qaqortoq', 'Nuuk'],
    commitmentLabel: '~5–7 wks • 4 legs • Summer Window',
    seasonSummary: 'Jun – Aug 2028 (Ice-clear window)',
    heroImage: '/images/whales/humpback-whale.jpg',
    heroImageAlt: 'Humpback whale breaching in cool North Atlantic expedition waters',
  },
};

const NODE_HERO_IMAGES: Record<string, { src: string; alt: string }> = {
  'amalfi-italy': {
    src: '/images/leg-11/positano-amalfi.jpg',
    alt: 'Positano cliffs on the Amalfi Coast',
  },
  mallorca: {
    src: '/images/leg-10/palma-mallorca-bay.jpg',
    alt: 'Palma de Mallorca bay anchorage',
  },
  gibraltar: {
    src: '/images/leg-9/gibraltar-rock.jpg',
    alt: 'Rock of Gibraltar and Strait approach',
  },
  'horta-azores': {
    src: '/images/leg-8/horta-marina-faial.jpg',
    alt: 'Horta Marina in the Azores',
  },
  bermuda: {
    src: '/images/leg-7/st-georges-harbour.jpg',
    alt: "St. George's Harbour in Bermuda",
  },
  'exuma-cays': {
    src: '/images/leg-6/george-town-exuma.jpg',
    alt: 'Turquoise anchorage in the Exuma Cays',
  },
  'grand-cayman': {
    src: '/images/leg-5/george-town-seven-mile.jpg',
    alt: 'Seven Mile Beach off Grand Cayman',
  },
  'panama-san-blas': {
    src: '/images/leg-4/panama-canal.jpg',
    alt: 'Panama Canal lock transit',
  },
  'costa-rica': {
    src: '/images/leg-3/golfo-dulce-golfito.jpg',
    alt: 'Golfo Dulce fjord anchorage in Costa Rica',
  },
  zihuatanejo: {
    src: '/images/leg-2/zihuatanejo-las-gatas.jpg',
    alt: 'Las Gatas anchorage in Zihuatanejo',
  },
  'cabo-san-lucas': {
    src: '/images/leg-1/cabo-el-arco.jpg',
    alt: 'El Arco rock formation in Cabo San Lucas',
  },
  'santa-barbara': {
    src: '/images/leg-1/santa-barbara-harbor.jpg',
    alt: 'Santa Barbara Harbor departure slips',
  },
  'key-west': {
    src: '/images/leg-6/key-west-harbor.jpg',
    alt: 'Key West harbor staging port',
  },
  miami: {
    src: '/images/leg-6/miami-brickell-liam-felicity.jpg',
    alt: 'Miami Biscayne Bay staging harbor',
  },
  toronto: {
    src: '/images/vessel/spinnaker-sleigh-ride.jpg',
    alt: 'S/V Sur La Mer underway under asymmetrical spinnaker',
  },
};

const VARIANT_STORY_OVERRIDES: Record<string, Partial<AlternateRouteStory>> = {
  'variant-a1': {
    shortTitle: 'Pacific to Gulf Staging (A1)',
    badgeLabel: 'Single-Season Variant',
    pitchHeadline: 'Santa Barbara → Panama → Gulf of Mexico / America',
    whyChoose:
      'Complete the warm-water Pacific and Panama Canal run in one clean dry season, then stage in Key West, Tampa Bay, or Mobile well ahead of hurricane season.',
    bestForTags: ['Warm Water', 'Single Season', 'Mast-Up'],
    signatureStops: ['Cabo', 'Zihua', 'Panama', 'Key West'],
    commitmentLabel: '~5–6 mos • 5 legs • 0 canal closures',
    seasonSummary: 'Oct 2027 – Apr 2028',
    heroImage: '/images/leg-6/key-west-harbor.jpg',
    heroImageAlt: 'Key West harbor waterfront in Florida',
  },
  'variant-a3': {
    shortTitle: 'Pacific to Toronto via Erie (A3)',
    badgeLabel: 'Mast-Down Shortcut',
    pitchHeadline: 'Santa Barbara → Panama → Hudson & Erie–Oswego → Toronto',
    whyChoose:
      'Trim 1,152 NM off the Seaway route by turning up the Hudson after a Florida spring pause and cruising 30 free NYS locks—trading rig unstepping for shorter mileage.',
    bestForTags: ['Shorter Than A2', 'Historic Locks', 'Mast-Down'],
    signatureStops: ['Cabo', 'Panama', 'Miami', 'Catskill', 'Toronto'],
    commitmentLabel: '~7–8 mos • 10 legs • 30 NYS locks',
    seasonSummary: 'Oct 2027 – Jun 2028 (FL staging + unstep)',
    heroImage: '/images/leg-4/panama-canal.jpg',
    heroImageAlt: 'Panama Canal locks linking Pacific and Atlantic',
  },
  'variant-a4': {
    shortTitle: 'Great Loop Inland Approach (A4)',
    badgeLabel: 'Reference Comparison',
    pitchHeadline: 'Santa Barbara → Mobile → Inland Rivers → Welland → Toronto',
    whyChoose:
      'Shows the full America’s Great Loop river alternative side-by-side: 1,550 NM upriver motoring past the 19\'1" Lemont RR bridge, Lake Michigan, Huron, Erie, and Welland.',
    bestForTags: ['Great Loop', 'Inland Rivers', 'Mast-Down'],
    signatureStops: ['Panama', 'Mobile', 'Chicago', 'Welland', 'Toronto'],
    commitmentLabel: 'Multi-month • 8 corridors • Mast-Down',
    seasonSummary: 'Oct 2027 – Late Summer 2028',
    heroImage: '/images/vessel/sur-la-mer-anchored-cove.jpg',
    heroImageAlt: 'S/V Sur La Mer anchored in calm waters',
  },
  'variant-c2': {
    shortTitle: 'Azores–Bermuda South-Arc (C2)',
    badgeLabel: 'Mid-Latitude Variant',
    pitchHeadline: 'Gibraltar → Azores → Bermuda South-Arc → Toronto',
    whyChoose:
      'Skip the winter Caribbean layover with a tight late-spring crossing dipping south of the Azores High (~28.5°N) via Horta and Bermuda before a summer Seaway run.',
    bestForTags: ['Single Season', 'Azores + Bermuda', 'Mast-Up'],
    signatureStops: ['Gibraltar', 'Horta', 'Bermuda', 'Halifax', 'Toronto'],
    commitmentLabel: '~2–3 mos • 9 legs • 7 locks',
    seasonSummary: 'May – Jul 2028 (Tight window)',
    heroImage: '/images/leg-8/horta-marina-faial.jpg',
    heroImageAlt: 'Horta Marina harbor in Faial, Azores',
  },
  'variant-b3': {
    shortTitle: 'Upper Lakes to Chicago (B3)',
    badgeLabel: 'Great Lakes Extension',
    pitchHeadline: 'Miami → St. Lawrence Seaway → Welland Canal → Chicago',
    whyChoose:
      'Push 100% mast-up deep past Toronto through 7 St. Lawrence locks and 8 Welland Canal locks (326 ft lift) into Lakes Erie, Huron, and Michigan to Monroe Harbor.',
    bestForTags: ['Mast-Up', 'Welland Locks', 'Upper Lakes'],
    signatureStops: ['Miami', 'Halifax', 'Toronto', 'Welland', 'Chicago'],
    commitmentLabel: '~2–3 mos • 9 legs • 15 locks',
    seasonSummary: 'May – Jul 2028',
    heroImage: '/images/vessel/spinnaker-sleigh-ride.jpg',
    heroImageAlt: 'S/V Sur La Mer sailing downwind under spinnaker',
  },
  'variant-c3': {
    shortTitle: 'Direct North Atlantic Beat (C3)',
    badgeLabel: 'Heavy-Weather Variant',
    pitchHeadline: 'Gibraltar → Azores → Halifax Direct → Toronto',
    whyChoose:
      'The shortest transatlantic mileage from Gibraltar to Toronto—built strictly for comparison so crew can weigh upwind westerlies, Grand Banks fog, and iceberg gates.',
    bestForTags: ['Shortest Miles', 'Offshore Beat', 'Caution'],
    signatureStops: ['Gibraltar', 'Horta', 'Halifax', 'Montreal', 'Toronto'],
    commitmentLabel: '~5–7 wks • 8 legs • 7 locks',
    seasonSummary: 'Jun – Jul 2028 (Narrow window)',
    heroImage: '/images/leg-8/flores-azores.jpg',
    heroImageAlt: 'Volcanic coastline of the Azores in the North Atlantic',
  },
};

function formatLakeOntarioShort(namingMode: NamingDisplayMode): string {
  const lakeBasin = BASIN_BY_ID.get('lake-ontario');
  if (!lakeBasin) return 'Lake Ontario (NOAA: Lake America)';
  return formatJurisdictionalName(lakeBasin, namingMode);
}

export function getAlternateRouteStory(
  scenario: VoyageScenario,
  namingMode: NamingDisplayMode = 'dual'
): AlternateRouteStory {
  const curated = ALTERNATE_ROUTE_STORIES[scenario.id];
  if (curated) {
    if (scenario.id === 'sb-to-lake-america-seaway') {
      const lakeLabel = formatLakeOntarioShort(namingMode);
      return {
        ...curated,
        shortTitle: `Pacific to ${lakeLabel}`,
      };
    }
    return curated;
  }

  const variantPrefix = scenario.id.match(/^(variant-[a-z]\d+)/)?.[1];
  const variantOverride =
    VARIANT_STORY_OVERRIDES[scenario.id] ??
    (variantPrefix ? VARIANT_STORY_OVERRIDES[variantPrefix] : undefined);
  if (variantOverride) {
    return {
      voyageId: scenario.id,
      shortTitle: variantOverride.shortTitle ?? scenario.title,
      badgeLabel: variantOverride.badgeLabel ?? 'Corridor Variant',
      pitchHeadline: variantOverride.pitchHeadline ?? scenario.title,
      whyChoose: variantOverride.whyChoose ?? scenario.tagline,
      bestForTags: variantOverride.bestForTags ?? ['Corridor Variant', 'Modeled'],
      signatureStops: variantOverride.signatureStops ?? [],
      commitmentLabel:
        variantOverride.commitmentLabel ?? `${scenario.corridorRefs.length} legs`,
      seasonSummary: variantOverride.seasonSummary ?? `Departs ${scenario.defaultStartDateIso}`,
      heroImage: variantOverride.heroImage ?? '/images/vessel/spinnaker-sleigh-ride.jpg',
      heroImageAlt: variantOverride.heroImageAlt ?? scenario.title,
    };
  }

  const destNode = NAV_NODE_MAP.get(scenario.destinationNodeId);
  const originNode = NAV_NODE_MAP.get(scenario.originNodeId);
  const hero =
    NODE_HERO_IMAGES[scenario.destinationNodeId] ??
    NODE_HERO_IMAGES[scenario.originNodeId] ?? {
      src: '/images/vessel/spinnaker-sleigh-ride.jpg',
      alt: 'S/V Sur La Mer sailing downwind under spinnaker',
    };

  const stopNames = Array.from(
    new Set(
      [
        originNode?.shortName,
        ...scenario.layovers.map((l) => NAV_NODE_MAP.get(l.nodeId)?.shortName),
        destNode?.shortName,
      ].filter((s): s is string => Boolean(s))
    )
  ).slice(0, 5);

  return {
    voyageId: scenario.id,
    shortTitle: scenario.shortTitle ?? scenario.title,
    badgeLabel: 'Crew-Pitched Route',
    pitchHeadline: `${originNode?.shortName ?? scenario.originNodeId} → ${destNode?.shortName ?? scenario.destinationNodeId}`,
    whyChoose:
      scenario.tagline ||
      'Custom alternate expedition modeled on the live multi-basin maritime graph.',
    bestForTags: [
      'Crew Proposal',
      scenario.layovers.length > 0 ? 'Multi-Season' : 'Direct Arc',
    ],
    signatureStops: stopNames,
    commitmentLabel: `${scenario.corridorRefs.length} legs${scenario.layovers.length > 0 ? ' • Layover' : ''}`,
    seasonSummary: `Departs ${scenario.defaultStartDateIso}`,
    heroImage: hero.src,
    heroImageAlt: hero.alt,
  };
}
