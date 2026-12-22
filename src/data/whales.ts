import {
  WhaleSpecies,
  WhaleTheater,
  WhaleZone,
  WhaleMigrationCorridor,
} from '@/types/whales';

export const WHALE_SPECIES: WhaleSpecies[] = [
  {
    id: 'humpback',
    commonName: 'Humpback Whale',
    scientificName: 'Megaptera novaeangliae',
    family: 'Balaenopteridae',
    lengthRange: '45–52 ft',
    weightRange: '30–40 tons',
    blowDescription: '10–13 ft bushy V-shaped blow; raised black-and-white scalloped flukes',
    blowHeightFt: '10–13 ft',
    diveProfile: '4–15 min dives down to 500 ft; flukes raised high before sounding',
    voyageHighlight:
      'Headliner across both oceans: Mexico/Costa Rica calving (Dec–Jan) & Bermuda spring migration (May)',
    identificationTips: [
      'Long white pectoral fins up to one-third of total body length',
      'Pronounced knobby tubercles along the snout and lower jaw',
      'Serrated scalloped trailing edge on fluke with unique black-and-white pigmentation',
      'Dramatic acrobatic breaching, lobtailing, and pectoral slapping',
    ],
    color: '#0E7490', // Coastal Teal
    strokeColor: '#155E75',
    imageUrl: '/images/whales/humpback-whale.jpg',
    imageAlt: 'Humpback whale launching into a full airborne breach above deep ocean swell with spray trailing from its long pectoral fin',
    imageCredit: 'NOAA National Marine Sanctuaries · Public Domain',
    imagePosition: 'center 45%',
  },
  {
    id: 'gray',
    commonName: 'Gray Whale',
    scientificName: 'Eschrichtius robustus',
    family: 'Eschrichtiidae',
    lengthRange: '40–49 ft',
    weightRange: '30–35 tons',
    blowDescription: '10–12 ft heart-shaped twin spout; mottled slate back',
    blowHeightFt: '10–12 ft',
    diveProfile: '3–5 min shallow bottom-grubbing dives; raises knuckles before submerging',
    voyageHighlight:
      'Santa Barbara Channel autumn southbound kickoff (Late Oct) & Baja lagoon approaches (Nov shoulder)',
    identificationTips: [
      'Mottled slate-gray body encrusted with barnacles and whale lice (cyamids)',
      'No dorsal fin; prominent dorsal hump followed by 6–12 knuckles along lower ridge',
      'Heart-shaped twin blowhole spout when viewed directly from astern or ahead',
      'Coastal benthic bottom feeder, frequently rolling on its side to filter amphipods',
    ],
    color: '#B08B4B', // Burnished Brass
    strokeColor: '#8C6B2C',
    imageUrl: '/images/whales/gray-whale.jpg',
    imageAlt: 'Barnacle-encrusted Eastern Pacific gray whale tail fluke rising above sunlit Magdalena Bay waters',
    imageCredit: 'Carlos Valenzuela · Wikimedia Commons (CC BY-SA 4.0)',
    imagePosition: 'center 48%',
  },
  {
    id: 'blue',
    commonName: 'Blue Whale',
    scientificName: 'Balaenoptera musculus',
    family: 'Balaenopteridae',
    lengthRange: '80–100 ft',
    weightRange: '100–150 tons',
    blowDescription: '30 ft towering vertical column; tiny rear dorsal fin',
    blowHeightFt: '30 ft',
    diveProfile: '8–30 min deep foraging dives to 1,000+ ft; massive mottled flank rolls',
    voyageHighlight:
      'Santa Barbara Channel late-season lingerers (Oct shoulder) & Azores spring northbound peak (Late May)',
    identificationTips: [
      'Colossal size—the largest animal known ever to have inhabited planet Earth',
      'Mottled slate-blue coloration that appears fluorescent turquoise through clear ocean water',
      'Enormous raised splashguard fronting a towering, thunderous 30-foot vertical spout',
      'Disproportionately tiny falcate dorsal fin placed very far back toward the tail stock',
    ],
    color: '#1D4ED8', // Pelagic Azure
    strokeColor: '#1E40AF',
    imageUrl: '/images/whales/blue-whale.jpg',
    imageAlt: 'Aerial view of a massive blue whale surfacing in deep ocean water with misty blow and turquoise rostrum',
    imageCredit: 'NOAA Photo Library · Public Domain',
    imagePosition: 'center 48%',
  },
  {
    id: 'sperm',
    commonName: 'Sperm Whale',
    scientificName: 'Physeter macrocephalus',
    family: 'Physeteridae',
    lengthRange: '36–59 ft',
    weightRange: '35–45 tons',
    blowDescription: '10–15 ft bushy spout angled 45° forward-left',
    blowHeightFt: '10–15 ft',
    diveProfile:
      '45–90 min abyssal dives to 3,000+ ft for giant squid; flukes thrown vertically before sounding',
    voyageHighlight:
      'Year-round resident canyon giants in Horta/Pico, Azores (Late May–Jun peak) & deep Med canyons',
    identificationTips: [
      'Massive blunt square head housing the spermaceti organ (up to one-third body length)',
      'Single S-shaped blowhole located at the far left-front corner—unmistakable 45° forward-left spout',
      'Distinctive corrugated, wrinkled prune-like skin texture along flanks and back',
      'Broad triangular flukes raised straight and vertical into the sky before deep sounding',
    ],
    color: '#4338CA', // Deep Indigo Slate
    strokeColor: '#3730A3',
    imageUrl: '/images/whales/sperm-whale.jpg',
    imageAlt: 'Broad triangular sperm whale tail fluke lifted vertically above turquoise ocean water with seawater cascading off the trailing edge',
    imageCredit: 'Bernard Spragg · Wikimedia Commons (Public Domain)',
    imagePosition: 'center 46%',
  },
  {
    id: 'fin',
    commonName: 'Fin Whale',
    scientificName: 'Balaenoptera physalus',
    family: 'Balaenopteridae',
    lengthRange: '65–80 ft',
    weightRange: '45–70 tons',
    blowDescription: '20 ft tall narrow vertical spout; prominent falcate dorsal',
    blowHeightFt: '20 ft',
    diveProfile: '5–15 min swift dives to 700 ft; rarely shows flukes when diving',
    voyageHighlight:
      'Second-largest whale on Earth: Azores (May–Jun), Gibraltar Strait (Jun), & Balearic/Tyrrhenian Med (Jun–Aug)',
    identificationTips: [
      'Extremely streamlined greyhound-of-the-sea hydrodynamic body profile capable of 23 knots',
      'Asymmetrical lower jaw coloration: right side is bright creamy white, left side is dark slate',
      'Tall, sharply swept falcate dorsal fin set two-thirds back, breaking surface right after blow',
      'Narrow pencil-straight 20-foot vertical spout visible miles across a calm sea horizon',
    ],
    color: '#1B7A5E', // Reef Emerald
    strokeColor: '#135944',
    imageUrl: '/images/whales/fin-whale.jpg',
    imageAlt: 'Streamlined fin whale surfacing in deep cobalt blue water showing its creamy white right lower jaw and tall vertical spout',
    imageCredit: 'Aqqa Rosing-Asvid / Visit Greenland · Wikimedia Commons (CC BY 2.0)',
    imagePosition: 'center 52%',
  },
  {
    id: 'pilot',
    commonName: 'Pilot Whale',
    scientificName: 'Globicephala spp.',
    family: 'Delphinidae',
    lengthRange: '12–20 ft',
    weightRange: '1–3 tons',
    blowDescription: 'Low subtle puff; bulbous melon & swept-back dorsal fin',
    blowHeightFt: '3–5 ft',
    diveProfile:
      '8–15 min canyon dives to 1,500 ft for deep-sea squid; rest in motionless logging pods on surface',
    voyageHighlight:
      'Resident social pods in the Strait of Gibraltar (Mid Jun peak), plus Costa Rica, Exuma Sound, & Azores',
    identificationTips: [
      'Pronounced bulbous, melon forehead that noticeably overhangs the short rostrum',
      'Very broad-based, thick sickle-shaped dorsal fin set far forward of body midpoint',
      'Glossy pitch-black to dark charcoal body with light grey anchor-shaped throat anchor patch',
      'Tightly bonded matrilineal pods resting motionless at the surface in "logging" formation',
    ],
    color: '#B45309', // Warm Amber Ochre
    strokeColor: '#92400E',
    imageUrl: '/images/whales/pilot-whale.jpg',
    imageAlt: 'Pilot whale gliding just beneath glassy Atlantic surface water showing its rounded melon forehead and thick swept dorsal fin',
    imageCredit: 'Cayambe · Wikimedia Commons (CC BY-SA 3.0)',
    imagePosition: 'center 52%',
  },
  {
    id: 'orca',
    commonName: 'Iberian Orca',
    scientificName: 'Orcinus orca (Gladis subpopulation)',
    family: 'Delphinidae',
    lengthRange: '20–26 ft',
    weightRange: '3–6 tons',
    blowDescription: 'Sharp quick puff; 6 ft tall black dorsal fin & white eyepatch',
    blowHeightFt: '6–8 ft',
    diveProfile:
      '3–10 min pursuit dives following migrating bluefin tuna schools along shelf break',
    voyageHighlight:
      'Cape St. Vincent to Strait of Gibraltar (Mid Jun) — active seasonal overlap; directly links to /playbook <20m protocol',
    identificationTips: [
      'Striking contrast black-and-white coloration with oval white eyepatch and grey saddle patch',
      'Towering triangular dorsal fin (up to 6 ft on adult males, swept back on females)',
      'Acrobatic surface athleticism, bow-riding curiosity, and vessel rudder investigation behavior',
      'Critically endangered localized subpopulation (<40 individuals) hunting Atlantic bluefin tuna',
    ],
    color: '#1E293B', // Charcoal Pelagic
    strokeColor: '#0F172A',
    imageUrl: '/images/whales/orca-whale.jpg',
    imageAlt: 'Two wild orcas breaching in tandem from open ocean swell showing distinct black-and-white patterning, white eyepatches, and tall dorsal fins',
    imageCredit: 'Robert Pittman · NOAA (Public Domain)',
    imagePosition: 'center 38%',
  },
];

export const WHALE_THEATERS: WhaleTheater[] = [
  {
    id: 'california-baja',
    name: 'California & Baja Corridor',
    shortName: 'California & Baja',
    subtitle: 'Santa Barbara Channel & Pacific Baja Lagoon Approaches',
    description:
      'Upwelling currents along the California Current nourish nutrient-rich submarine trenches from Point Conception down the arid Baja Peninsula.',
    center: [-115.5, 28.5],
    zoom: 5.5,
    pitch: 48,
    bearing: -15,
    bounds: [
      [-122.5, 22.0],
      [-108.0, 35.5],
    ],
  },
  {
    id: 'mexico-costa-rica',
    name: 'Mexican Riviera & Costa Rica',
    shortName: 'Mexico & Costa Rica',
    subtitle: 'Tropical Winter Calving Bays & Marino Ballena',
    description:
      'Warm tropical bays and lush jungle shelf breaks provide sheltered nurseries for migrating humpbacks from both hemispheres.',
    center: [-93.0, 13.0],
    zoom: 5.0,
    pitch: 50,
    bearing: -10,
    bounds: [
      [-107.0, 7.0],
      [-78.0, 21.0],
    ],
  },
  {
    id: 'bermuda-banks',
    name: 'Caribbean Trenches & Bermuda Banks',
    shortName: 'Caribbean & Bermuda',
    subtitle: 'Cayman Deep Abyss, Exuma Sound & Bermuda Seamounts',
    description:
      'Mile-deep abyssal trenches and isolated mid-ocean seamounts channel transatlantic cetaceans across the Caribbean and Sargasso Sea.',
    center: [-73.0, 26.5],
    zoom: 4.8,
    pitch: 45,
    bearing: 5,
    bounds: [
      [-83.5, 17.5],
      [-63.0, 34.0],
    ],
  },
  {
    id: 'azores-trench',
    name: 'Azores Mid-Atlantic Trench',
    shortName: 'The Whale Triangle',
    subtitle: 'The Whale Triangle — Faial, Pico & São Jorge Deep Canyons',
    description:
      'Volcanic pinnacles rising from 3,000-meter abyssal depths create the premier oceanic cetacean crossroads of the North Atlantic.',
    center: [-28.55, 38.55],
    zoom: 8.0,
    pitch: 52,
    bearing: -20,
    bounds: [
      [-29.6, 38.0],
      [-27.5, 39.1],
    ],
  },
  {
    id: 'gibraltar-med',
    name: 'Strait of Gibraltar & Western Mediterranean',
    shortName: 'Gibraltar & Med',
    subtitle: 'Iberian Orca Corridor, Strait Funnel & Tyrrhenian Canyons',
    description:
      'The dynamic marine gate linking the Atlantic Ocean to the Mediterranean basin, home to resident pilot whales, migrating fin whales, and the Iberian orca.',
    center: [4.0, 38.5],
    zoom: 5.0,
    pitch: 48,
    bearing: 10,
    bounds: [
      [-10.5, 35.0],
      [16.5, 42.0],
    ],
  },
];

export const WHALE_ZONES: WhaleZone[] = [
  {
    id: 'santa-barbara-channel',
    name: 'Santa Barbara Channel & Channel Islands Trench',
    theaterId: 'california-baja',
    canonicalPortSlug: 'santa-barbara',
    portSlug: 'santa-barbara',
    orderNumber: '01',
    coordinates: {
      lat: 34.25,
      lon: -119.85,
      formatted: '34.25°N, 119.85°W',
    },
    polygon: [
      [-120.45, 34.42],
      [-119.25, 34.20],
      [-119.22, 34.02],
      [-119.65, 33.95],
      [-120.40, 34.05],
      [-120.45, 34.42],
    ],
    speciesPresence: [
      {
        speciesId: 'gray',
        tier: 'strong',
        seasonalNote:
          'Autumn southbound migration scouts begin navigating the island pass in late October.',
      },
      {
        speciesId: 'humpback',
        tier: 'strong',
        seasonalNote:
          'Late feeding aggregations gorging on anchovy and krill schools in deep channel trenches.',
      },
      {
        speciesId: 'blue',
        tier: 'shoulder',
        seasonalNote:
          'End of summer feeding residency; lingerers sounding in deep submarine basins before heading offshore.',
      },
    ],
    bonusWildlife: [
      'California sea lions',
      'Bald eagles over Santa Cruz Island',
      'Mega-pods of common dolphins',
    ],
    depthDescription:
      'Submarine trough dropping to 1,800 ft (550 m) between mainland California and the Northern Channel Islands.',
    passageContext:
      'Leg 1 shakedown departure run from Santa Barbara Harbor heading across the channel toward Santa Cruz Island.',
  },
  {
    id: 'magdalena-bay-outer-baja',
    name: 'Magdalena Bay & Outer Baja Coast',
    theaterId: 'california-baja',
    canonicalPortSlug: 'cabo-san-lucas',
    portSlug: 'cabo-san-lucas',
    orderNumber: '02',
    coordinates: {
      lat: 24.60,
      lon: -112.30,
      formatted: '24.60°N, 112.30°W',
    },
    polygon: [
      [-112.80, 25.10],
      [-111.90, 24.50],
      [-112.15, 24.10],
      [-112.95, 24.70],
      [-112.80, 25.10],
    ],
    speciesPresence: [
      {
        speciesId: 'gray',
        tier: 'shoulder',
        seasonalNote:
          'Early vanguard scouts arrive in November ahead of the primary January–March lagoon calving spectacle.',
      },
      {
        speciesId: 'humpback',
        tier: 'shoulder',
        seasonalNote:
          'Southbound coastal migrants rounding Punta Eugenia and navigating outer Baja shelf waters.',
      },
    ],
    bonusWildlife: [
      'La Paz and Espíritu Santo whale sharks',
      'California sea lion colonies',
      'Pelagic red tuna crabs',
    ],
    depthDescription:
      'Continental shelf dropping from 180 ft (55 m) near barrier islands to 1,200 ft (365 m) offshore.',
    passageContext:
      'Cruising south down the Pacific Baja coast on the 860 NM downwind sleigh ride toward Cabo.',
  },
  {
    id: 'gorda-banks-cabo',
    name: 'Gorda Banks & Cabo San Lucas Shelf',
    theaterId: 'california-baja',
    canonicalPortSlug: 'cabo-san-lucas',
    portSlug: 'cabo-san-lucas',
    orderNumber: '02',
    coordinates: {
      lat: 22.95,
      lon: -109.60,
      formatted: '22.95°N, 109.60°W',
    },
    polygon: [
      [-110.15, 22.75],
      [-109.35, 22.85],
      [-109.45, 23.25],
      [-109.95, 23.15],
      [-110.15, 22.75],
    ],
    speciesPresence: [
      {
        speciesId: 'humpback',
        tier: 'strong',
        seasonalNote:
          'Early winter arrivals staging and breaching over submerged seamount banks where Pacific meets Cortez.',
      },
      {
        speciesId: 'gray',
        tier: 'shoulder',
        seasonalNote:
          'Early scouts rounding the tip of the Baja Peninsula into the Sea of Cortez entrance.',
      },
    ],
    bonusWildlife: [
      'Jumping mobula rays',
      'Striped marlin',
      'Pelagic silky sharks',
    ],
    depthDescription:
      'Steep underwater seamounts rising from 3,000 ft depths to within 110 ft (34 m) of the surface.',
    passageContext:
      'Arrival milestone off Land’s End arches and staging anchorage in Medano Bay.',
  },
  {
    id: 'banderas-zihuatanejo-corridor',
    name: 'Bahía de Banderas to Zihuatanejo Coast',
    theaterId: 'mexico-costa-rica',
    canonicalPortSlug: 'zihuatanejo',
    portSlug: 'zihuatanejo',
    orderNumber: '03',
    coordinates: {
      lat: 18.10,
      lon: -102.30,
      formatted: '18.10°N, 102.30°W',
    },
    polygon: [
      [-103.80, 18.80],
      [-101.40, 17.50],
      [-101.65, 17.15],
      [-104.10, 18.40],
      [-103.80, 18.80],
    ],
    speciesPresence: [
      {
        speciesId: 'humpback',
        tier: 'peak',
        seasonalNote:
          'Prime winter nursery season with mothers and newborn calves resting in calm 83°F waters.',
      },
    ],
    bonusWildlife: [
      'Olive ridley sea turtles',
      'Pantropical spotted dolphins',
      'Giant oceanic manta rays',
    ],
    depthDescription:
      'Narrow coastal shelf plunging rapidly into the Middle America Trench beyond 10,000 ft (3,000 m).',
    passageContext:
      'Gentle downwind coastal passage in tropical trade winds along the Costa Alegre to Zihuatanejo.',
  },
  {
    id: 'osa-marino-ballena',
    name: 'Osa Peninsula, Bahía Drake & Marino Ballena',
    theaterId: 'mexico-costa-rica',
    canonicalPortSlug: 'costa-rica',
    portSlug: 'costa-rica',
    orderNumber: '04',
    coordinates: {
      lat: 8.65,
      lon: -83.95,
      formatted: '8.65°N, 83.95°W',
    },
    polygon: [
      [-84.25, 8.85],
      [-83.45, 8.25],
      [-83.75, 8.05],
      [-84.45, 8.65],
      [-84.25, 8.85],
    ],
    speciesPresence: [
      {
        speciesId: 'humpback',
        tier: 'peak',
        seasonalNote:
          'Peak Northern Hemisphere calving activity; songs resonant through hull while at anchor.',
      },
      {
        speciesId: 'pilot',
        tier: 'strong',
        seasonalNote:
          'Resident deep-water pods patrolling the bathymetric drop-offs around Isla del Caño.',
      },
    ],
    bonusWildlife: [
      'Scarlet macaws wheeling over Drake Bay',
      'Acrobatic spinner dolphins',
      'Glowing night bioluminescence',
      'White-tip reef sharks at Caño Island',
    ],
    depthDescription:
      'Volcanic shelf dropping from 120 ft around Caño Island to 2,500 ft abyssal drop-offs.',
    passageContext:
      'Anchored off untouched Corcovado rainforest in Drake Bay and exploring Golfo Dulce.',
  },
  {
    id: 'gulf-of-panama-pearls',
    name: 'Gulf of Panama & Pearl Islands Shelf',
    theaterId: 'mexico-costa-rica',
    canonicalPortSlug: 'panama-san-blas',
    portSlug: 'panama-san-blas',
    orderNumber: '05',
    coordinates: {
      lat: 8.15,
      lon: -79.35,
      formatted: '8.15°N, 79.35°W',
    },
    polygon: [
      [-80.10, 8.50],
      [-78.70, 8.50],
      [-78.85, 7.80],
      [-80.00, 7.80],
      [-80.10, 8.50],
    ],
    speciesPresence: [
      {
        speciesId: 'pilot',
        tier: 'strong',
        seasonalNote:
          'Short-finned pilot pods actively foraging along the outer 100-fathom contour.',
      },
      {
        speciesId: 'humpback',
        tier: 'shoulder',
        seasonalNote:
          'End of northern migration window before southern stocks arrive later in the year.',
      },
    ],
    bonusWildlife: [
      'San Blas spotted eagle rays',
      'Cushion sea stars in shallow anchorages',
      'Magnificent frigatebirds',
    ],
    depthDescription:
      'Expansive continental shelf of 150–300 ft dropping abruptly into the Colombia Basin.',
    passageContext:
      'Staging in Pacific Panama waters prior to the Panama Canal transit into the Caribbean.',
  },
  {
    id: 'cayman-trench-wall',
    name: 'Cayman Trench Wall',
    theaterId: 'bermuda-banks',
    canonicalPortSlug: 'grand-cayman',
    portSlug: 'grand-cayman',
    orderNumber: '06',
    coordinates: {
      lat: 19.35,
      lon: -81.25,
      formatted: '19.35°N, 81.25°W',
    },
    polygon: [
      [-81.65, 19.55],
      [-80.85, 19.55],
      [-80.85, 19.10],
      [-81.65, 19.10],
      [-81.65, 19.55],
    ],
    speciesPresence: [
      {
        speciesId: 'pilot',
        tier: 'shoulder',
        seasonalNote:
          'Deep-water pods transiting along the abyssal fracture zone.',
      },
      {
        speciesId: 'sperm',
        tier: 'shoulder',
        seasonalNote:
          'Abyssal hunters sounding along vertical wall canyons for deep-water squid.',
      },
    ],
    bonusWildlife: [
      'Stingray City southern stingrays',
      'Caribbean reef sharks',
      'Hawksbill sea turtles',
    ],
    depthDescription:
      'Spectacular vertical drop-off plummeting from 40 ft coral reefs past 20,000 ft (6,000 m).',
    passageContext:
      'First deep Caribbean landfall after clearing the Panama Canal and crossing the Western Caribbean.',
  },
  {
    id: 'exuma-sound-dropoff',
    name: 'Exuma Sound Drop-Off',
    theaterId: 'bermuda-banks',
    canonicalPortSlug: 'exuma-cays',
    portSlug: 'exuma-cays',
    orderNumber: '07',
    coordinates: {
      lat: 24.15,
      lon: -76.20,
      formatted: '24.15°N, 76.20°W',
    },
    polygon: [
      [-76.55, 24.65],
      [-75.85, 24.45],
      [-76.05, 23.65],
      [-76.65, 23.85],
      [-76.55, 24.65],
    ],
    speciesPresence: [
      {
        speciesId: 'pilot',
        tier: 'shoulder',
        seasonalNote:
          'Transient pods hunting squid in the protected deep-water sound.',
      },
      {
        speciesId: 'sperm',
        tier: 'shoulder',
        seasonalNote:
          'Occasional deep soundings along the eastern wall of the Great Bahama Bank.',
      },
      {
        speciesId: 'humpback',
        tier: 'shoulder',
        seasonalNote:
          'Northbound travelers moving up the Antillean chain toward open North Atlantic waters.',
      },
    ],
    bonusWildlife: [
      'Exuma nurse sharks at Compass Cay',
      'Swimming pigs of Big Major Cay',
      'Bahamian rock iguanas',
    ],
    depthDescription:
      'Abyssal oceanic trench reaching depths of 5,000 to 6,000 ft (1,800 m) enclosed by shallow banks.',
    passageContext:
      'Sailing along the turquoise rim of Exuma Cays staging for the transatlantic springboard.',
  },
  {
    id: 'bermuda-seamount-banks',
    name: 'Challenger & Argus Seamount Banks, Bermuda',
    theaterId: 'bermuda-banks',
    canonicalPortSlug: 'bermuda',
    portSlug: 'bermuda',
    orderNumber: '08',
    coordinates: {
      lat: 32.15,
      lon: -64.95,
      formatted: '32.15°N, 64.95°W',
    },
    polygon: [
      [-65.35, 32.45],
      [-64.55, 32.45],
      [-64.65, 31.85],
      [-65.35, 31.85],
      [-65.35, 32.45],
    ],
    speciesPresence: [
      {
        speciesId: 'humpback',
        tier: 'peak',
        seasonalNote:
          'Spectacular spring feeding stopover as thousands of North Atlantic humpbacks head to Greenland and Iceland.',
      },
    ],
    bonusWildlife: [
      'Bermuda longtails (white-tailed tropicbirds)',
      'Sargasso Sea flying fish',
      'Pelagic mahi-mahi',
    ],
    depthDescription:
      'Mid-ocean seamounts rising from 14,000 ft abyss up to 150 ft below the surface.',
    passageContext:
      'Mid-Atlantic transatlantic haven at St. George’s Harbor before the 1,800 NM ocean leg to the Azores.',
  },
  {
    id: 'azores-whale-triangle',
    name: 'Faial–Pico–São Jorge Channel (The Whale Triangle)',
    theaterId: 'azores-trench',
    canonicalPortSlug: 'horta-azores',
    portSlug: 'horta-azores',
    orderNumber: '09',
    coordinates: {
      lat: 38.55,
      lon: -28.55,
      formatted: '38.55°N, 28.55°W',
    },
    polygon: [
      [-28.95, 38.75],
      [-28.15, 38.75],
      [-28.15, 38.35],
      [-28.95, 38.35],
      [-28.95, 38.75],
    ],
    speciesPresence: [
      {
        speciesId: 'sperm',
        tier: 'peak',
        seasonalNote:
          'World capital of resident sperm whales; family groups and calves resting between volcanic islands.',
      },
      {
        speciesId: 'blue',
        tier: 'peak',
        seasonalNote:
          'Spring transatlantic passage peak with colossal giants moving north along the Mid-Atlantic Ridge.',
      },
      {
        speciesId: 'fin',
        tier: 'peak',
        seasonalNote:
          'Abundant spring sightings of second-largest whales blowing towering spouts in the channels.',
      },
      {
        speciesId: 'pilot',
        tier: 'strong',
        seasonalNote:
          'Resident social groups patrolling canyon drop-offs right outside Horta marina.',
      },
    ],
    bonusWildlife: [
      'Cory’s shearwaters nesting on volcanic sea cliffs',
      'Atlantic spotted and Risso’s dolphins',
      'Loggerhead sea turtles',
    ],
    depthDescription:
      'Precipitous volcanic seafloor dropping beyond 6,500 ft (2,000 m) within 2 miles of shore.',
    passageContext:
      'Historic transatlantic mariner crossroads at Peter Café Sport and Faial–Pico channel.',
  },
  {
    id: 'cape-st-vincent-cadiz',
    name: 'Cape St. Vincent to Gulf of Cádiz Shelf (Iberian Orca Corridor)',
    theaterId: 'gibraltar-med',
    canonicalPortSlug: 'gibraltar',
    portSlug: 'gibraltar',
    orderNumber: '10',
    coordinates: {
      lat: 36.60,
      lon: -7.80,
      formatted: '36.60°N, 7.80°W',
    },
    polygon: [
      [-8.80, 36.90],
      [-6.40, 36.50],
      [-6.40, 35.80],
      [-8.80, 36.10],
      [-8.80, 36.90],
    ],
    speciesPresence: [
      {
        speciesId: 'orca',
        tier: 'peak',
        seasonalNote:
          'Critical feeding season where the Iberian subpopulation tracks migrating bluefin tuna schools.',
      },
    ],
    bonusWildlife: [
      'Atlantic bluefin tuna runs',
      'Northern gannets plunging into bait balls',
      'Ocean sunfish (Mola mola)',
    ],
    depthDescription:
      'Continental shelf sloping from 60 ft (20 m) nearshore to 600 ft at the shelf drop-off.',
    passageContext:
      'Crucial seamanship corridor requiring <20m shallow-water routing protocol detailed in Bluewater Playbook.',
  },
  {
    id: 'gibraltar-strait-deep',
    name: 'Strait of Gibraltar Deep Channel',
    theaterId: 'gibraltar-med',
    canonicalPortSlug: 'gibraltar',
    portSlug: 'gibraltar',
    orderNumber: '10',
    coordinates: {
      lat: 35.95,
      lon: -5.50,
      formatted: '35.95°N, 5.50°W',
    },
    polygon: [
      [-5.90, 36.15],
      [-5.20, 36.20],
      [-5.20, 35.80],
      [-5.90, 35.80],
      [-5.90, 36.15],
    ],
    speciesPresence: [
      {
        speciesId: 'pilot',
        tier: 'peak',
        seasonalNote:
          'Resident population of several hundred long-finned pilot whales inhabiting the narrows.',
      },
      {
        speciesId: 'fin',
        tier: 'peak',
        seasonalNote:
          'Regular passage through the 8-mile strait entering the Mediterranean feeding grounds.',
      },
      {
        speciesId: 'orca',
        tier: 'peak',
        seasonalNote:
          'Tuna hunting pods active around Tarifa canyon and Barbate fisheries.',
      },
      {
        speciesId: 'sperm',
        tier: 'strong',
        seasonalNote:
          'Deep canyon visitors diving for squid in the trench under heavy Atlantic inflow current.',
      },
    ],
    bonusWildlife: [
      'Barbary macaques on the Rock of Gibraltar',
      'Striped and short-beaked common dolphin superpods',
      'Cory’s and Balearic shearwaters',
    ],
    depthDescription:
      'Submarine sill plunging to 2,900 ft (900 m) with fierce 3-knot surface currents.',
    passageContext:
      'Pivotal maritime threshold entering the Mediterranean Sea beneath the Pillars of Hercules.',
  },
  {
    id: 'balearic-submarine-canyons',
    name: 'Balearic Submarine Canyons (Mallorca & Menorca)',
    theaterId: 'gibraltar-med',
    canonicalPortSlug: 'mallorca',
    portSlug: 'mallorca',
    orderNumber: '11',
    coordinates: {
      lat: 39.70,
      lon: 2.50,
      formatted: '39.70°N, 2.50°E',
    },
    polygon: [
      [1.80, 40.20],
      [3.60, 40.30],
      [3.80, 39.50],
      [2.10, 39.30],
      [1.80, 40.20],
    ],
    speciesPresence: [
      {
        speciesId: 'fin',
        tier: 'strong',
        seasonalNote:
          'Feeding on krill swarms concentrated along the Balearic front and canyon upwellings.',
      },
      {
        speciesId: 'sperm',
        tier: 'strong',
        seasonalNote:
          'Deep diving in Mallorca trench; clicks frequently heard on hydrophone.',
      },
    ],
    bonusWildlife: [
      'Mediterranean loggerhead sea turtles',
      'Posidonia oceanica seagrass coves',
      'Eleonora’s falcons hunting over sea cliffs',
    ],
    depthDescription:
      'Steep submarine escarpments dropping to 4,500 ft (1,400 m) in the Balearic Sea.',
    passageContext:
      'Summer island-hopping through turquoise anchorages of Cabrera, Palma, and Menorca.',
  },
  {
    id: 'tyrrhenian-amalfi-basin',
    name: 'Tyrrhenian & Sardinia–Capri Basin',
    theaterId: 'gibraltar-med',
    canonicalPortSlug: 'amalfi-italy',
    portSlug: 'amalfi-italy',
    orderNumber: '12',
    coordinates: {
      lat: 40.40,
      lon: 13.80,
      formatted: '40.40°N, 13.80°E',
    },
    polygon: [
      [12.80, 41.00],
      [14.60, 40.80],
      [14.70, 40.20],
      [12.90, 40.20],
      [12.80, 41.00],
    ],
    speciesPresence: [
      {
        speciesId: 'fin',
        tier: 'strong',
        seasonalNote:
          'Summer Pelagos marine sanctuary visitors foraging in deep volcanic basins.',
      },
      {
        speciesId: 'sperm',
        tier: 'shoulder',
        seasonalNote:
          'Transient canyon wanderers sounding in deep waters off Ischia and Capri.',
      },
    ],
    bonusWildlife: [
      'Glowing night bioluminescence',
      'Mediterranean mobula rays',
      'Cliffside alpine swifts around Faraglioni rocks',
    ],
    depthDescription:
      'Volcanic abyssal basin plunging past 10,000 ft (3,000 m) between Sardinia, Ponza, and Capri.',
    passageContext:
      'Grand finale passage from Strait of Bonifacio past Faraglioni rocks into Amalfi Harbor.',
  },
];

export const WHALE_MIGRATION_CORRIDORS: WhaleMigrationCorridor[] = [
  {
    id: 'eastern-pacific-highway',
    name: 'Eastern Pacific Gray & Humpback Highway',
    species: ['gray', 'humpback'],
    coordinates: [
      [-120.2, 34.3],
      [-117.5, 32.5],
      [-115.0, 29.5],
      [-112.5, 25.5],
      [-110.0, 23.0],
      [-105.5, 20.5],
      [-101.5, 17.5],
      [-84.0, 8.5],
    ],
    season: 'Late Oct – Feb',
    description:
      'Continuous coastal migratory route connecting feeding grounds in Alaska and California with calving lagoons in Baja, the Mexican Riviera, and Costa Rica.',
  },
  {
    id: 'western-atlantic-highway',
    name: 'Western Atlantic Humpback Highway',
    species: ['humpback'],
    coordinates: [
      [-69.5, 20.5],
      [-72.0, 24.5],
      [-67.5, 29.5],
      [-64.8, 32.3],
      [-58.0, 37.0],
      [-50.0, 42.0],
    ],
    season: 'Apr – Jun',
    description:
      'Northward spring highway from Caribbean calving banks (Silver Bank and Dominican Republic) past Bermuda to Arctic feeding grounds.',
  },
  {
    id: 'mid-atlantic-highway',
    name: 'Mid-Atlantic Abyssal Crossroads',
    species: ['blue', 'fin', 'sperm'],
    coordinates: [
      [-45.0, 35.0],
      [-35.0, 37.0],
      [-28.5, 38.6],
      [-20.0, 40.0],
      [-12.0, 41.5],
    ],
    season: 'May – Jul',
    description:
      'Transatlantic corridor following the Mid-Atlantic Ridge and abyssal fracture zones directly through the Azores Whale Triangle.',
  },
  {
    id: 'gibraltar-med-corridor',
    name: 'Gibraltar Strait – Western Mediterranean Exchange',
    species: ['orca', 'pilot', 'fin'],
    coordinates: [
      [-9.5, 36.8],
      [-7.5, 36.2],
      [-5.6, 35.95],
      [-3.0, 36.5],
      [2.5, 39.8],
      [9.0, 41.2],
      [14.2, 40.5],
    ],
    season: 'Jun – Aug',
    description:
      'Marine transition route through the Pillars of Hercules funneling nutrient-rich Atlantic inflows toward the Balearic and Tyrrhenian basins.',
  },
];
