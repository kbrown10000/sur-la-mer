import type {
  PersonaProfile,
  SeasonalHighlight,
  VoyagePersonaId,
} from '@/types/persona-pacing';

/**
 * Six crew & guest pacing personas calibrated against FLAGSHIP_VOYAGE_SCENARIO
 * (default departure 2027-10-28, baseline anchor nights:
 *  cabo-san-lucas 18, zihuatanejo 26, costa-rica 22, panama-san-blas 22,
 *  grand-cayman 12, exuma-cays 24, bermuda 10, horta-azores 10,
 *  gibraltar 6, mallorca 10, amalfi-italy 0).
 */
export const PERSONA_PROFILES: PersonaProfile[] = [
  {
    id: 'whale-chaser',
    name: 'Whale Chaser',
    badge: 'Cetacean & Migration Peak',
    tagline:
      'Lingers in Baja into mid-January for Magdalena Bay gray whale mothers & calves, then compresses transit hops to hit Bermuda humpbacks and the Azores Whale Triangle in May.',
    iconKey: 'waves',
    accentHex: '#0E7490',
    departureShiftDays: 14,
    legAnchorAdjustments: {
      'cabo-san-lucas': 48,
      zihuatanejo: -12,
      'costa-rica': -8,
      'panama-san-blas': -10,
      'grand-cayman': -5,
      'exuma-cays': -10,
      bermuda: 4,
      'horta-azores': 12,
      gibraltar: 4,
      mallorca: 0,
    },
  },
  {
    id: 'techno-festival',
    name: 'Festival & Sound',
    badge: 'Jungle & Balearic Electronic',
    tagline:
      'Sprints Baja in November to unlock Costalegre’s dry season, lands in Costa Rica for late-February Envision Festival, and reaches Ibiza & Mallorca for peak midsummer sound.',
    iconKey: 'disc',
    accentHex: '#D84F29',
    departureShiftDays: 21,
    legAnchorAdjustments: {
      'cabo-san-lucas': -8,
      zihuatanejo: 34,
      'costa-rica': 4,
      'panama-san-blas': -8,
      'grand-cayman': -2,
      'exuma-cays': -6,
      bermuda: -2,
      'horta-azores': 4,
      gibraltar: 2,
      mallorca: 12,
    },
  },
  {
    id: 'yoga-wellness',
    name: 'Yoga & Blue Mind',
    badge: 'Slow Retreats & Surf Coves',
    tagline:
      'Trades fast harbor turnarounds for sunrise deck practice, Osa & Nosara jungle retreats during Envision season, and restorative pine-cala anchorages in Mallorca.',
    iconKey: 'sun',
    accentHex: '#1B7A5E',
    departureShiftDays: 18,
    legAnchorAdjustments: {
      'cabo-san-lucas': -8,
      zihuatanejo: 32,
      'costa-rica': 8,
      'panama-san-blas': -6,
      'grand-cayman': -4,
      'exuma-cays': -6,
      bermuda: -2,
      'horta-azores': 4,
      gibraltar: 2,
      mallorca: 10,
    },
  },
  {
    id: 'offshore-salt',
    name: 'Bluewater Salt',
    badge: 'Ocean Windows & Tactical Seamanship',
    tagline:
      'Prioritizes crisp gap-wind transits, Gulf Stream timing, and generous mid-Atlantic staging in Bermuda, Horta, and Gibraltar while keeping every seasonal gate green.',
    iconKey: 'compass',
    accentHex: '#09384E',
    departureShiftDays: 0,
    legAnchorAdjustments: {
      'cabo-san-lucas': -4,
      zihuatanejo: -4,
      'costa-rica': -2,
      'panama-san-blas': -4,
      'grand-cayman': 0,
      'exuma-cays': -2,
      bermuda: 12,
      'horta-azores': 14,
      gibraltar: 4,
      mallorca: 2,
    },
  },
  {
    id: 'island-hopper',
    name: 'Island Hopper',
    badge: 'Coral Atolls & Barefoot Sandbars',
    tagline:
      'Trims mainland port stays to pour extra weeks into Guna Yala’s 365 San Blas cays, the neon-turquoise Exuma banks, and Balearic limestone calas.',
    iconKey: 'palmtree',
    accentHex: '#B08B4B',
    departureShiftDays: 0,
    legAnchorAdjustments: {
      'cabo-san-lucas': -4,
      zihuatanejo: -6,
      'costa-rica': -4,
      'panama-san-blas': 8,
      'grand-cayman': 2,
      'exuma-cays': 10,
      bermuda: -2,
      'horta-azores': 0,
      gibraltar: 0,
      mallorca: 8,
    },
  },
  {
    id: 'remote-nomad',
    name: 'Remote Nomad',
    badge: 'Starlink Harbors & Easy Crew Swaps',
    tagline:
      'Anchors longer at connected provisioning hubs and international airport gateways (Cabo, Cayman, Bermuda, Horta, Mallorca) while pacing remote atolls briskly.',
    iconKey: 'wifi',
    accentHex: '#1D4ED8',
    departureShiftDays: 0,
    legAnchorAdjustments: {
      'cabo-san-lucas': 0,
      zihuatanejo: 2,
      'costa-rica': 0,
      'panama-san-blas': -6,
      'grand-cayman': 4,
      'exuma-cays': -6,
      bermuda: 4,
      'horta-azores': 4,
      gibraltar: 2,
      mallorca: 6,
    },
  },
];

export const PERSONA_PROFILE_MAP: ReadonlyMap<VoyagePersonaId, PersonaProfile> =
  new Map(PERSONA_PROFILES.map((profile) => [profile.id, profile]));

/**
 * 16 curated seasonal wildlife, festival, wellness, bluewater, and island-culture
 * highlights spanning all 12 canonical ports along the Santa Barbara → Amalfi route.
 */
export const SEASONAL_HIGHLIGHTS: SeasonalHighlight[] = [
  {
    id: 'sb-channel-whales-sendoff',
    title: 'Channel Islands Kelp & Autumn Whale Send-Off',
    portSlug: 'santa-barbara',
    regionLabel: 'Santa Barbara Channel, CA',
    category: 'whales',
    personaTags: ['whale-chaser', 'offshore-salt'],
    windowStartMmDd: '10-15',
    windowEndMmDd: '12-10',
    peakStartMmDd: '10-20',
    peakEndMmDd: '11-20',
    shortDescription:
      'Late-season blue and humpback whales feeding in the Santa Cruz trench alongside early southbound gray whale scouts as the fleet casts off.',
    tradeOffNote:
      'Delaying past mid-November pushes into brisk early-winter Pacific fronts and compresses Baja timing.',
  },
  {
    id: 'baja-haha-cabo-fiesta',
    title: 'Baja Ha-Ha Finish & Land’s End Fiesta',
    portSlug: 'cabo-san-lucas',
    regionLabel: 'Cabo San Lucas, Baja Sur',
    category: 'island-culture',
    personaTags: ['offshore-salt', 'island-hopper', 'remote-nomad'],
    windowStartMmDd: '11-01',
    windowEndMmDd: '12-10',
    peakStartMmDd: '11-05',
    peakEndMmDd: '11-25',
    shortDescription:
      '150+ cruising yachts converging on Medano Beach for the iconic Baja downwind rally finish, beach bonfires, and warm Cortez water.',
    tradeOffNote:
      'Passing Cabo in November catches the fleet fiesta but misses the mid-winter Magdalena Bay gray whale nursery.',
  },
  {
    id: 'mag-bay-gray-whale-peak',
    title: 'Magdalena Bay Gray Whale Nursery Peak',
    portSlug: 'cabo-san-lucas',
    regionLabel: 'Magdalena Bay & Cabo, Baja Sur',
    category: 'whales',
    personaTags: ['whale-chaser', 'island-hopper'],
    windowStartMmDd: '12-15',
    windowEndMmDd: '03-31',
    peakStartMmDd: '01-15',
    peakEndMmDd: '03-15',
    shortDescription:
      'Friendly Eastern Pacific gray whale mothers and newborn calves inside calm mangrove estuaries and outer Baja lagoons.',
    tradeOffNote:
      'Lingering in Baja past mid-January requires trimming Mexican Riviera and Caribbean stays to cross the Atlantic before hurricane season.',
  },
  {
    id: 'zihua-humpback-calving-bays',
    title: 'Zihuatanejo & Banderas Humpback Nursery',
    portSlug: 'zihuatanejo',
    regionLabel: 'Mexican Riviera, Guerrero',
    category: 'whales',
    personaTags: ['whale-chaser', 'yoga-wellness'],
    windowStartMmDd: '12-01',
    windowEndMmDd: '03-15',
    peakStartMmDd: '12-15',
    peakEndMmDd: '02-20',
    shortDescription:
      'Breaching humpbacks, hydrophone whale song sessions off Playa La Ropa, and calm 82°F dry-season anchorages.',
    tradeOffNote:
      'A long Mexican Gold Coast linger pushes the Tehuantepec gap crossing closer to late winter.',
  },
  {
    id: 'costalegre-surf-wellness-coves',
    title: 'Costalegre Surf & Barefoot Yoga Coves',
    portSlug: 'zihuatanejo',
    regionLabel: 'Tenacatita to Zihuatanejo, MX',
    category: 'yoga-wellness',
    personaTags: ['yoga-wellness', 'remote-nomad', 'island-hopper'],
    windowStartMmDd: '11-20',
    windowEndMmDd: '03-30',
    peakStartMmDd: '12-10',
    peakEndMmDd: '02-15',
    shortDescription:
      'Warm mangrove river drifts, dawn deck vinyasa, and glassy point-break surf bays from Barra de Navidad to Zihuatanejo.',
    tradeOffNote:
      'Extended slow coastal hops delay arrival in Costa Rica unless timed specifically for February.',
  },
  {
    id: 'costa-rica-envision-festival',
    title: 'Envision Festival & Uvita Jungle Sound',
    portSlug: 'costa-rica',
    regionLabel: 'Uvita & Osa Coast, Costa Rica',
    category: 'techno-festival',
    personaTags: ['techno-festival', 'yoga-wellness'],
    windowStartMmDd: '02-15',
    windowEndMmDd: '03-10',
    peakStartMmDd: '02-20',
    peakEndMmDd: '03-05',
    shortDescription:
      'Costa Rica’s flagship oceanfront electronic music, ecstatic dance, breathwork, and regenerative jungle gathering steps from Marino Ballena.',
    tradeOffNote:
      'Arriving in late February means brisker Caribbean and Bahamas transits to still reach Bermuda and the Azores by May.',
  },
  {
    id: 'osa-marino-ballena-humpbacks',
    title: 'Osa Peninsula & Marino Ballena Calving Grounds',
    portSlug: 'costa-rica',
    regionLabel: 'Bahía Drake & Golfo Dulce, CR',
    category: 'whales',
    personaTags: ['whale-chaser', 'yoga-wellness', 'offshore-salt'],
    windowStartMmDd: '12-15',
    windowEndMmDd: '03-20',
    peakStartMmDd: '01-05',
    peakEndMmDd: '02-28',
    shortDescription:
      'Northern Hemisphere humpback mothers resting beside Corcovado rainforest reefs with resident pilot whale pods off Isla del Caño.',
    tradeOffNote:
      'Requires timing the Gulf of Tehuantepec and Papagayo gap winds in clean 48-hour dry-season windows.',
  },
  {
    id: 'san-blas-guna-coral-drift',
    title: 'Guna Yala Dry-Season Trade & Coral Atolls',
    portSlug: 'panama-san-blas',
    regionLabel: 'Holandes Cays, Caribbean Panama',
    category: 'island-culture',
    personaTags: ['island-hopper', 'yoga-wellness', 'remote-nomad'],
    windowStartMmDd: '01-05',
    windowEndMmDd: '04-20',
    peakStartMmDd: '01-20',
    peakEndMmDd: '03-31',
    shortDescription:
      '365 palm sandbars behind outer barrier reefs, dugout-canoe lobster trades, and gin-clear snorkeling right after lifting through the Panama Canal.',
    tradeOffNote:
      'Off-grid Starlink reliability is good, but grocery and chandlery resupply requires staging back in Shelter Bay.',
  },
  {
    id: 'cayman-wall-freedive-clarity',
    title: 'Grand Cayman Abyssal Wall & Carnival Season',
    portSlug: 'grand-cayman',
    regionLabel: 'George Town, Cayman Islands',
    category: 'island-culture',
    personaTags: ['island-hopper', 'remote-nomad', 'yoga-wellness'],
    windowStartMmDd: '02-01',
    windowEndMmDd: '04-30',
    peakStartMmDd: '02-15',
    peakEndMmDd: '03-31',
    shortDescription:
      '100-foot visibility over sheer 6,000-foot coral drop-offs, steel-drum waterfront festivals, and fast US flights for crew rotations.',
    tradeOffNote:
      'West Wall moorings roll during rare northwesters; keep stays flexible ahead of the Gulf Stream run.',
  },
  {
    id: 'exuma-spring-banks-regatta',
    title: 'Exuma Sound Sandbars & Family Island Regatta',
    portSlug: 'exuma-cays',
    regionLabel: 'Warderick Wells & George Town, BS',
    category: 'island-culture',
    personaTags: ['island-hopper', 'offshore-salt', 'remote-nomad'],
    windowStartMmDd: '03-01',
    windowEndMmDd: '05-15',
    peakStartMmDd: '03-20',
    peakEndMmDd: '04-30',
    shortDescription:
      'Neon-turquoise 14-foot banks, Bahamian sloop racing with hiked-out crews, and calm SE trade windows before departing for Bermuda.',
    tradeOffNote:
      'Lingering past mid-May squeezes the Bermuda–Azores ocean window ahead of Atlantic tropical wave season.',
  },
  {
    id: 'bermuda-humpback-staging-window',
    title: 'Challenger Bank Humpbacks & Atlantic Staging',
    portSlug: 'bermuda',
    regionLabel: 'St. George’s & Argus Bank, BM',
    category: 'bluewater',
    personaTags: ['offshore-salt', 'whale-chaser', 'remote-nomad'],
    windowStartMmDd: '03-25',
    windowEndMmDd: '05-25',
    peakStartMmDd: '04-10',
    peakEndMmDd: '05-15',
    shortDescription:
      'North Atlantic humpback feeding stopovers over Bermuda’s mid-ocean seamounts as the spring transatlantic fleet gathers in St. George’s.',
    tradeOffNote:
      'Departing Bermuda before mid-March risks winter Atlantic gales; departing after late May enters early hurricane caution.',
  },
  {
    id: 'azores-whale-triangle-peak',
    title: 'Azores Whale Triangle: Blue, Fin & Sperm Whales',
    portSlug: 'horta-azores',
    regionLabel: 'Faial–Pico Channel, Azores',
    category: 'whales',
    personaTags: ['whale-chaser', 'offshore-salt', 'remote-nomad'],
    windowStartMmDd: '04-15',
    windowEndMmDd: '06-30',
    peakStartMmDd: '05-10',
    peakEndMmDd: '06-15',
    shortDescription:
      'Peak Mid-Atlantic convergence where resident sperm whales meet northbound blue and fin whales beneath Mount Pico’s volcanic cone.',
    tradeOffNote:
      'Staying through mid-June shifts the Gibraltar leg into early-summer caution while keeping clear of peak Atlantic storms.',
  },
  {
    id: 'gibraltar-strait-orca-pilot-gate',
    title: 'Gibraltar Strait Pilot Whales & <20m Orca Transit',
    portSlug: 'gibraltar',
    regionLabel: 'Strait of Gibraltar & Algarve',
    category: 'bluewater',
    personaTags: ['offshore-salt', 'whale-chaser'],
    windowStartMmDd: '05-01',
    windowEndMmDd: '07-15',
    peakStartMmDd: '05-15',
    peakEndMmDd: '06-25',
    shortDescription:
      'Resident long-finned pilot whale pods and fin whales funneling into the Med, paired with strict <20m Iberian orca shelf routing.',
    tradeOffNote:
      'Easterly Levante gales can hold yachts in Lagos or Gibraltar for 2–4 days waiting for a clean Poniente flood-tide entry.',
  },
  {
    id: 'mallorca-balearic-electronic',
    title: 'Balearic Summer Electronic & Tramuntana Calas',
    portSlug: 'mallorca',
    regionLabel: 'Mallorca & Ibiza, Spain',
    category: 'techno-festival',
    personaTags: ['techno-festival', 'island-hopper', 'remote-nomad'],
    windowStartMmDd: '05-15',
    windowEndMmDd: '08-31',
    peakStartMmDd: '06-20',
    peakEndMmDd: '07-31',
    shortDescription:
      'Nit de Sant Joan midsummer fire festivals, golden-hour Balearic beach clubs, and midnight crossings to Ibiza’s world-famous electronic clubs.',
    tradeOffNote:
      'Peak July anchorages require early-morning arrival or advance Cabrera National Park buoy reservations.',
  },
  {
    id: 'tramuntana-pine-cala-wellness',
    title: 'Serra de Tramuntana Pine-Cala Yoga & Breathwork',
    portSlug: 'mallorca',
    regionLabel: 'Port de Sóller & Menorca, Spain',
    category: 'yoga-wellness',
    personaTags: ['yoga-wellness', 'island-hopper', 'remote-nomad'],
    windowStartMmDd: '05-15',
    windowEndMmDd: '09-15',
    peakStartMmDd: '06-01',
    peakEndMmDd: '07-25',
    shortDescription:
      'Rosemary-scented limestone coves, dawn paddleboard sessions in Cala Macarella, and citrus-valley mountain retreats above Port de Sóller.',
    tradeOffNote:
      'Keep anchors strictly on white sand patches outside protected Posidonia seagrass meadows.',
  },
  {
    id: 'amalfi-ravello-summer-finale',
    title: 'Ravello Cliffside Music & Tyrrhenian Summer Finale',
    portSlug: 'amalfi-italy',
    regionLabel: 'Capri, Positano & Ravello, Italy',
    category: 'island-culture',
    personaTags: [
      'techno-festival',
      'yoga-wellness',
      'island-hopper',
      'remote-nomad',
    ],
    windowStartMmDd: '06-01',
    windowEndMmDd: '09-15',
    peakStartMmDd: '07-01',
    peakEndMmDd: '08-31',
    shortDescription:
      'Open-air concerts suspended over the Amalfi cliffs, sunset aperitivi beneath Capri’s Faraglioni stacks, and 79°F Tyrrhenian swimming.',
    tradeOffNote:
      'Book Positano and Marina Grande Capri summer moorings 3–4 weeks ahead to avoid deep-water ferry-wake anchorages.',
  },
];
