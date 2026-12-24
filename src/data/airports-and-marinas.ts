import { CanonicalPortSlug } from '@/types/ports';
import {
  MilestoneTravelHub,
  OceanBasin,
  SecureMarinaHub,
} from '@/types/hubs';

/**
 * 25 vetted, secure leave-the-boat marinas along S/V Sur La Mer's 9,350 NM voyage
 * (Jeanneau Sun Odyssey 49 · 49.1 ft LOA · 7.0 ft / 2.15 m deep fin keel).
 * Includes 12 primary milestone marinas, 8 direct milestone alternates, and
 * 5 strategic en-route leg-detour resort marinas.
 */
export const SECURE_MARINA_HUBS: SecureMarinaHub[] = [
  // ── PACIFIC COAST (10 marinas: 4 primaries, 2 direct alternates, 4 bonus leg hubs) ──
  {
    id: 'santa-barbara-harbor',
    name: 'Santa Barbara Harbor',
    location: 'Santa Barbara, California',
    country: 'USA',
    basin: 'pacific',
    relatedPortSlugs: ['santa-barbara'],
    isBonusLegHub: false,
    detourType: 'on-route',
    detourLabel: '0 NM · Home Slip',
    maxDraftFt: 15,
    maxLoaFt: 100,
    securityHighlights: [
      '24/7 Harbor Patrol & CCTV docks',
      'Key-fob security gates on all fingers',
      'Full boatyard & rigging support on-site',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: 'Walk Across Cabrillo Blvd',
      propertyName: 'Harbor View Inn & Marina Beach Motel',
      detail:
        'Steps from West Beach and the breakwater walkway; ideal for final provisioning and departure send-off crew.',
    },
    nearestAirportCode: 'SBA',
    airportTransfer: '15 min Uber / taxi from SBA (1h 45m from LAX)',
    nonstopFromCa: true,
    skipperNote:
      'Home port departure staging. Full marine chandleries, sail lofts, and travelift at The Boat Yard inside the harbor.',
    websiteUrl:
      'https://santabarbaraca.gov/things-do/waterfront/waterfront-services',
  },
  {
    id: 'hotel-coral-ensenada',
    name: 'Hotel Coral & Marina',
    location: 'Ensenada, Baja California',
    country: 'Mexico',
    basin: 'pacific',
    relatedPortSlugs: ['santa-barbara', 'cabo-san-lucas'],
    isBonusLegHub: true,
    detourType: 'on-route',
    detourLabel: '0 NM · Leg 1 Baja Track',
    maxDraftFt: 12,
    maxLoaFt: 110,
    securityHighlights: [
      '24/7 gated resort security & dock guards',
      'Protected concrete breakwater basin',
      'On-site Mexican clearance & fuel dock',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'on-site-hotel',
      label: 'On-Site 5-Star Hotel & Spa',
      propertyName: 'Hotel Coral & Marina Resort',
      detail:
        'Full-service resort suites, heated pools, spa, and restaurant directly overlooking the slips for effortless Southern California crew swaps.',
    },
    nearestAirportCode: 'SAN',
    airportTransfer: '90 min private van from SAN or CBX Tijuana border bridge',
    nonstopFromCa: true,
    skipperNote:
      'Cleanest first Baja crew-swap and customs check-in base right on the Leg 1 southbound rhumb line. Easy drive-down option from Santa Barbara or San Diego.',
    websiteUrl: 'https://www.hotelcoral.com/',
  },
  {
    id: 'puerto-los-cabos',
    name: 'Puerto Los Cabos Marina',
    location: 'San José del Cabo, Baja Sur',
    country: 'Mexico',
    basin: 'pacific',
    relatedPortSlugs: ['cabo-san-lucas'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+18 NM E · San José del Cabo',
    maxDraftFt: 20,
    maxLoaFt: 250,
    securityHighlights: [
      '24/7 gated master-planned resort security',
      'Calm, surge-free outer basin slips',
      '150-ton boatyard & full concierge caretakers',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'On-Site Resort & Villas',
      propertyName: 'JW Marriott Los Cabos & Zadún Ritz-Carlton Reserve',
      detail:
        'Luxury beachfront resorts and private marina-district villas inside the same gated Puerto Los Cabos enclave.',
    },
    nearestAirportCode: 'SJD',
    airportTransfer: '25 min private shuttle from SJD',
    nonstopFromCa: true,
    skipperNote:
      'Far quieter and better protected than downtown Cabo for leaving the boat unattended. Request the outer basin (20 ft depth) rather than the shallower inner basin (6 ft) for our 7.0 ft keel.',
    websiteUrl: 'https://puertoloscabos.com/marina',
  },
  {
    id: 'igy-marina-cabo',
    name: 'IGY Marina Cabo San Lucas',
    location: 'Cabo San Lucas, Baja Sur',
    country: 'Mexico',
    basin: 'pacific',
    relatedPortSlugs: ['cabo-san-lucas'],
    isBonusLegHub: false,
    detourType: 'on-route',
    detourLabel: '0 NM · Cabo Boardwalk',
    maxDraftFt: 29,
    maxLoaFt: 375,
    securityHighlights: [
      '24/7 IGY controlled dock gates & patrol',
      'Deep-water concrete floating piers',
      'Full-service marina office & provisioning',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'Boardwalk Resort & Condos',
      propertyName: 'Tesoro Los Cabos & Marina Fiesta Suites',
      detail:
        'Steps directly off the gangway onto the Cabo marina promenade with hotel suites, condos, and waterfront dining.',
    },
    nearestAirportCode: 'SJD',
    airportTransfer: '35 min highway corridor shuttle from SJD',
    nonstopFromCa: true,
    skipperNote:
      'Zero-detour convenience right at the tip of Baja with deep water throughout. Livelier boardwalk energy than Puerto Los Cabos; great for short 3-5 day crew turnarounds.',
    websiteUrl: 'https://www.igymarinas.com/marinas/marina-cabo-san-lucas-mexico/',
  },
  {
    id: 'marina-costabaja-la-paz',
    name: 'Marina CostaBaja / Puerta Cortés',
    location: 'La Paz, Baja California Sur',
    country: 'Mexico',
    basin: 'pacific',
    relatedPortSlugs: ['cabo-san-lucas'],
    isBonusLegHub: true,
    detourType: 'detour',
    detourLabel: '+115 NM N · Sea of Cortez',
    maxDraftFt: 16,
    maxLoaFt: 220,
    securityHighlights: [
      '24/7 gated Puerta Cortés resort security',
      'Double-stone breakwater storm protection',
      'Full boatyard, marine services & boat-watchers',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'On-Site Resort & Condos',
      propertyName: 'Puerta Cortés Residences & Indigo Hotel',
      detail:
        'Waterfront resort rooms, golf-view residences, beach club, and marina village restaurants steps from the slips.',
    },
    nearestAirportCode: 'LAP',
    airportTransfer: '25 min taxi from LAP (nonstop LAX seasonal / quick connections)',
    nonstopFromCa: true,
    skipperNote:
      'Premier long-term leave-the-boat sanctuary if pausing to explore the Sea of Cortez or waiting out a weather window before crossing to mainland Mexico.',
    websiteUrl: 'https://puertacortes.com/',
  },
  {
    id: 'marina-ixtapa',
    name: 'Marina Ixtapa',
    location: 'Ixtapa, Guerrero',
    country: 'Mexico',
    basin: 'pacific',
    relatedPortSlugs: ['zihuatanejo'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+6 NM NW · Ixtapa Canal',
    maxDraftFt: 10,
    maxLoaFt: 200,
    securityHighlights: [
      '24/7 gated canal-side security & dock staff',
      'Protected inland basin away from bay swell',
      'Local boat-watchers & haul-out yard nearby',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'On-Site Condos & Resorts',
      propertyName: 'Marina Ixtapa Condos & Tesoro / Fontán Resorts',
      detail:
        'Waterfront condo towers line the marina promenade with beachfront resorts a 5-minute walk across the boulevard.',
    },
    nearestAirportCode: 'ZIH',
    airportTransfer: '20 min taxi from ZIH (15 min to Zihuatanejo Bay)',
    nonstopFromCa: true,
    skipperNote:
      'Essential secure base near Zihuatanejo (which is an open anchorage only). Call port captain or marina on VHF 16 for current entrance-channel soundings before entering at mid-to-high tide.',
    websiteUrl: 'https://www.marina-ixtapa.com/en',
  },
  {
    id: 'paradise-village-pv',
    name: 'Paradise Village Marina',
    location: 'Nuevo Vallarta, Banderas Bay',
    country: 'Mexico',
    basin: 'pacific',
    relatedPortSlugs: ['cabo-san-lucas', 'zihuatanejo'],
    isBonusLegHub: true,
    detourType: 'detour',
    detourLabel: 'Leg 2 · Banderas Bay',
    maxDraftFt: 12,
    maxLoaFt: 240,
    securityHighlights: [
      '24/7 gated 5-star resort & marina patrol',
      'Protected lagoon basin with floating concrete slips',
      'Full cruiser community & vetted yacht management',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'On-Site 5-Star Resort & 510 Condos',
      propertyName: 'Paradise Village Beach Resort & Marina Condos',
      detail:
        'Slip holders receive access to resort pools, beach club, spa, and 510 adjacent marina-front condominiums and suites.',
    },
    nearestAirportCode: 'PVR',
    airportTransfer: '15 min taxi from PVR (multiple daily nonstops to LAX & SBA connections)',
    nonstopFromCa: true,
    skipperNote:
      'Golden Leg 2 crew-change hub with the easiest California airlift on the Mexican Pacific coast. Great place to fly home for Thanksgiving or holidays before heading south to Zihuatanejo.',
    websiteUrl: 'https://www.paradisevillage.com/',
  },
  {
    id: 'grand-isla-navidad',
    name: 'Grand Isla Navidad Resort & Marina',
    location: 'Barra de Navidad, Colima',
    country: 'Mexico',
    basin: 'pacific',
    relatedPortSlugs: ['zihuatanejo'],
    isBonusLegHub: true,
    detourType: 'detour',
    detourLabel: 'Leg 2 · Barra de Navidad',
    maxDraftFt: 10,
    maxLoaFt: 150,
    securityHighlights: [
      '24/7 gated peninsula resort & marina guards',
      'Calm lagoon basin sheltered from Pacific swell',
      'Direct water-taxi access to Barra village',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'on-site-hotel',
      label: 'On-Site Golf & Spa Hotel',
      propertyName: 'Grand Isla Navidad Resort',
      detail:
        'Full 5-star golf, tennis, lagoon-pool, and beachfront resort sitting directly on the marina bulkhead.',
    },
    nearestAirportCode: 'ZLO',
    airportTransfer: '15 min taxi from Manzanillo Intl (ZLO)',
    nonstopFromCa: true,
    skipperNote:
      'Idyllic resort layover midway down Leg 2. Always hail the marina on VHF 16 for current entrance-bar depth and transit the sandbar at mid-to-high tide in calm swell.',
    websiteUrl: 'https://www.marinapuertodelanavidad.com/',
  },
  {
    id: 'los-suenos-marina',
    name: 'Los Sueños Resort & Marina',
    location: 'Playa Herradura, Puntarenas',
    country: 'Costa Rica',
    basin: 'pacific',
    relatedPortSlugs: ['costa-rica'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+65 NM NW · Playa Herradura',
    maxDraftFt: 14,
    maxLoaFt: 180,
    securityHighlights: [
      '24/7 Safe Harbor gated security & CCTV',
      'Full-time English-speaking dockmasters',
      'On-site customs/immigration desk & concierge',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'On-Site 5-Star Marriott & 500 Condos',
      propertyName: 'Los Sueños Marriott Ocean & Golf Resort + Villas',
      detail:
        'Flagship 5-star Marriott resort, championship golf course, marina village restaurants, and 500 gated condos/villas right beside the slips.',
    },
    nearestAirportCode: 'SJO',
    airportTransfer: '75 min private van from San José Intl (SJO)',
    nonstopFromCa: true,
    skipperNote:
      'Unmatched security and convenience for leaving Sur La Mer unattended in Costa Rica—Bahía Drake has no marina and open Pacific swell.',
    websiteUrl: 'https://safeharbor.com/locations/safe-harbor-los-suenos/',
  },
  {
    id: 'marina-papagayo',
    name: 'Marina Papagayo',
    location: 'Peninsula Papagayo, Guanacaste',
    country: 'Costa Rica',
    basin: 'pacific',
    relatedPortSlugs: ['costa-rica'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+115 NM NW · Guanacaste',
    maxDraftFt: 28,
    maxLoaFt: 250,
    securityHighlights: [
      '24/7 private peninsula security gate & patrol',
      'Deep-water wave-attenuated superyacht slips',
      'In-marina customs clearance & yacht concierge',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'On-Peninsula Luxury Resorts',
      propertyName: 'Four Seasons Resort & Andaz Peninsula Papagayo',
      detail:
        'Private resort shuttles link the marina slips directly to Four Seasons, Andaz, Nekajui Ritz-Carlton Reserve, and luxury hillside villas.',
    },
    nearestAirportCode: 'LIR',
    airportTransfer: '35 min private transfer from Liberia Intl (LIR · LAX nonstop)',
    nonstopFromCa: true,
    skipperNote:
      'Strong alternate if flying guests directly into Liberia (LIR) nonstop from LAX. Watch for Papagayo gap winds January-March when approaching from the south.',
    websiteUrl: 'https://peninsulapapagayo.com/marina/',
  },

  // ── CARIBBEAN & BAHAMAS (5 marinas: 3 primaries, 2 direct alternates) ──
  {
    id: 'shelter-bay-marina',
    name: 'Shelter Bay Marina',
    location: 'Fort Sherman, Colón (Caribbean Canal Exit)',
    country: 'Panama',
    basin: 'caribbean',
    relatedPortSlugs: ['panama-san-blas'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+45 NM W of San Blas · Canal Exit',
    maxDraftFt: 15,
    maxLoaFt: 250,
    securityHighlights: [
      '24/7 guarded Fort Sherman peninsula gate',
      '100-ton travelift & hurricane-safe dry storage',
      'Active liveaboard & yacht-care community',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'on-site-hotel',
      label: 'On-Site Marina Hotel',
      propertyName: 'Shelter Bay Marina Hotel',
      detail:
        'Clean air-conditioned guest rooms, pool, gym, and restaurant right beside the docks inside the guarded rainforest reserve.',
    },
    nearestAirportCode: 'PTY',
    airportTransfer: '65-75 min car transfer from Tocumen Intl (PTY)',
    nonstopFromCa: true,
    skipperNote:
      'The gold standard in Panama for leaving a yacht safely before or after cruising the remote San Blas (Guna Yala) anchorages. Book Canal transit staging and slips early for February.',
    websiteUrl: 'https://www.shelterbaymarina.com/',
  },
  {
    id: 'flamenco-marina-panama',
    name: 'Flamenco Marina · Amador Causeway',
    location: 'Panama City (Pacific Canal Approach)',
    country: 'Panama',
    basin: 'caribbean',
    relatedPortSlugs: ['panama-san-blas'],
    isBonusLegHub: false,
    detourType: 'on-route',
    detourLabel: '0 NM · Pacific Canal Approach',
    maxDraftFt: 15,
    maxLoaFt: 200,
    securityHighlights: [
      '24/7 gated causeway marina security',
      'Direct staging point for Canal transit pilots',
      'Full chandleries, fuel dock & haul-out access',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: 'Causeway & Casco Viejo Hotels',
      propertyName: 'Amador Causeway Suites & Casco Viejo Boutique Hotels',
      detail:
        'Waterfront dining along the causeway and UNESCO Casco Viejo luxury hotels (Sofitel Legend, American Trade) just 10-15 minutes by Uber.',
    },
    nearestAirportCode: 'PTY',
    airportTransfer: '30 min private van from PTY (LAX nonstop)',
    nonstopFromCa: true,
    skipperNote:
      'Zero-detour Pacific-side staging before the Miraflores locks—closest marina to Panama City hotels and Tocumen Intl (PTY) for fast crew arrivals.',
    websiteUrl: 'https://www.flamencomarina.com/',
  },
  {
    id: 'the-barcadere-marina',
    name: 'The Barcadere Marina',
    location: 'North Sound, George Town',
    country: 'Cayman Islands',
    basin: 'caribbean',
    relatedPortSlugs: ['grand-cayman'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+8 NM · North Sound',
    maxDraftFt: 10,
    maxLoaFt: 130,
    securityHighlights: [
      'Gated North Sound basin with nightly security',
      '100-ton travelift & full mechanical yard',
      'Protected from open west-side George Town swell',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: '10 Min to Seven Mile Beach',
      propertyName: 'Seven Mile Beach & Camana Bay Resorts / Condos',
      detail:
        'Short 10-minute taxi to Kimpton Seafire, Ritz-Carlton, and Camana Bay waterfront condos with dining and grocery provisioning.',
    },
    nearestAirportCode: 'GCM',
    airportTransfer: '10 min taxi from Owen Roberts Intl (GCM)',
    nonstopFromCa: false,
    skipperNote:
      'George Town is an exposed roadstead where boats cannot be left unattended. Route +8 NM north around the reef through Main Channel (check 10 ft soundings) into sheltered Barcadere.',
    websiteUrl: 'https://www.barcadere.com/',
  },
  {
    id: 'emerald-bay-marina',
    name: 'Marina at Emerald Bay',
    location: 'Great Exuma',
    country: 'Bahamas',
    basin: 'caribbean',
    relatedPortSlugs: ['exuma-cays'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+35 NM S · Great Exuma',
    maxDraftFt: 14,
    maxLoaFt: 240,
    securityHighlights: [
      '24/7 gated deep-water hurricane-hole basin',
      'Full-time marina staff, power & fuel dock',
      'Zero tidal-bank draft worries on ocean approach',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'On-Site Villa Resort',
      propertyName: 'Grand Isle Resort & Residences (78 Villas)',
      detail:
        'Multi-bedroom oceanfront villas, infinity pool, and beach club integrated directly into the Emerald Bay marina resort complex.',
    },
    nearestAirportCode: 'GGT',
    airportTransfer: '12 min taxi from Exuma Intl (GGT · MIA nonstop 1h)',
    nonstopFromCa: false,
    skipperNote:
      'Best deep-water leave-the-boat base in the Exumas (Staniel Cay is anchorage-only). Pair stays with Grand Isle Resort & Residences right on the complex; easy 12-minute taxi to GGT.',
    websiteUrl: 'https://www.bahamasmarinas.com/marina-at-emerald-bay',
  },
  {
    id: 'hurricane-hole-nassau',
    name: 'Hurricane Hole Superyacht Marina',
    location: 'Paradise Island, Nassau',
    country: 'Bahamas',
    basin: 'caribbean',
    relatedPortSlugs: ['exuma-cays'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+55 NM NW · Paradise Island',
    maxDraftFt: 14.5,
    maxLoaFt: 420,
    securityHighlights: [
      '24/7 gated superyacht security & biometric docks',
      'Floating concrete piers in protected Nassau Harbour',
      'On-site customs/immigration & concierge',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'Attached Marina Residences & Resorts',
      propertyName: 'Sterling Commons Residences, Atlantis & Ocean Club',
      detail:
        'Brand-new luxury waterfront residences, gourmet market, pharmacy, and poolside dining sit directly over the marina slips.',
    },
    nearestAirportCode: 'NAS',
    airportTransfer: '25 min taxi from Nassau Intl (NAS · US Customs Preclearance)',
    nonstopFromCa: false,
    skipperNote:
      'Enter Nassau Harbour from the western channel to avoid the 70 ft Paradise Island bridge clearance for Sur La Mer’s mast. Ideal when guests need US Preclearance flights out of NAS.',
    websiteUrl: 'https://hurricaneholemarina.com/',
  },

  // ── ATLANTIC CROSSING (4 marinas: 2 primaries, 1 direct alternate, 1 bonus hub) ──
  {
    id: 'hamilton-princess-marina',
    name: 'Hamilton Princess & Beach Club Marina',
    location: 'Hamilton Harbour',
    country: 'Bermuda',
    basin: 'atlantic',
    relatedPortSlugs: ['bermuda'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+11 NM W · Hamilton Harbour',
    maxDraftFt: 14,
    maxLoaFt: 300,
    securityHighlights: [
      '24/7 Fairmont hotel security & gated floating piers',
      'Landlocked Hamilton Harbour shelter',
      'Full hotel concierge, laundry & provisioning access',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'on-site-hotel',
      label: 'Attached 5-Star Fairmont Hotel',
      propertyName: 'Hamilton Princess & Beach Club (Fairmont)',
      detail:
        'Step directly from the finger pier into Bermuda’s iconic 5-star Fairmont hotel with harborfront suites, spa, and private beach club.',
    },
    nearestAirportCode: 'BDA',
    airportTransfer: '20-25 min taxi from L.F. Wade Intl (BDA · US Preclearance)',
    nonstopFromCa: false,
    skipperNote:
      'Clear Bermuda customs first at Ordnance Island in St. George’s, then motor 11 NM west inside the reef channel to Hamilton Harbour for five-star leave-the-boat security.',
    websiteUrl: 'https://www.thehamiltonprincess.com/marina/',
  },
  {
    id: 'st-georges-marina-bermuda',
    name: 'St. George’s Marina & Superyacht Dock',
    location: 'St. George’s Harbour',
    country: 'Bermuda',
    basin: 'atlantic',
    relatedPortSlugs: ['bermuda'],
    isBonusLegHub: false,
    detourType: 'on-route',
    detourLabel: '0 NM · St. George’s Harbour',
    maxDraftFt: 18,
    maxLoaFt: 490,
    securityHighlights: [
      '24/7 dockmaster patrol & controlled pier access',
      'Immediate proximity to Bermuda Customs clearance',
      'Full boatyard & haul-out services in harbor',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: 'Uphill Cottage Resort',
      propertyName: 'The St. George’s Club & St. Regis Bermuda',
      detail:
        'Cottage suites perched 5 minutes uphill above the harbor, plus St. Regis beachfront resort a quick 5-minute cab away.',
    },
    nearestAirportCode: 'BDA',
    airportTransfer: '10 min taxi across the Causeway from BDA (US Preclearance)',
    nonstopFromCa: false,
    skipperNote:
      'Zero-detour Atlantic departure staging just inside Town Cut—fastest 10-minute airport hop to BDA and quick jump-off when the Azores weather window opens.',
    websiteUrl:
      'https://www.gotobermuda.com/listings/beaches-water-activities/st-georges-marina-and-superyacht-dock',
  },
  {
    id: 'marina-da-horta',
    name: 'Marina da Horta',
    location: 'Horta, Faial Island (Azores)',
    country: 'Portugal',
    basin: 'atlantic',
    relatedPortSlugs: ['horta-azores'],
    isBonusLegHub: false,
    detourType: 'on-route',
    detourLabel: '0 NM · Faial Inner Basin',
    maxDraftFt: 13,
    maxLoaFt: 130,
    securityHighlights: [
      '24/7 Portos dos Açores harbor control & CCTV',
      'Massive outer breakwater inner-basin shelter',
      '50-ton travelift & world-class ocean riggers',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: '5-10 Min Waterfront Walk',
      propertyName: 'Hotel do Canal & Azoris Faial Garden',
      detail:
        'Harbor-view hotels overlooking Pico Volcano and Peter Café Sport sit a 5-to-10-minute stroll from the marina gate.',
    },
    nearestAirportCode: 'HOR',
    airportTransfer: '12 min taxi from Horta Airport (HOR · connects via LIS / PDL)',
    nonstopFromCa: false,
    skipperNote:
      'Reserve a permanent inner-basin finger slip early for May peak Atlantic arrivals—rafting on the reception wall is not suitable for leaving the yacht unattended.',
    websiteUrl: 'https://www.portosdosacores.pt/en/marinas/marina-da-horta/',
  },
  {
    id: 'marina-ponta-delgada',
    name: 'Marina de Ponta Delgada',
    location: 'São Miguel Island (Azores)',
    country: 'Portugal',
    basin: 'atlantic',
    relatedPortSlugs: ['horta-azores'],
    isBonusLegHub: true,
    detourType: 'detour',
    detourLabel: '+150 NM E · São Miguel (En-Route Med)',
    maxDraftFt: 11.5,
    maxLoaFt: 131,
    securityHighlights: [
      '24/7 gated pontoons & port authority surveillance',
      '35-ton travelift (easily clears 12.6t Sur La Mer)',
      'Full EU marine parts, riggers & winterization',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: 'Overlooks Marina Docks',
      propertyName: 'Octant Ponta Delgada & Grand Hotel Açores Atlântico',
      detail:
        'Contemporary 5-star Octant boutique hotel overlooks the marina boardwalk just a 2-minute walk from the secured dock gates.',
    },
    nearestAirportCode: 'PDL',
    airportTransfer: '10 min taxi from Ponta Delgada Intl (PDL · BOS & LIS nonstops)',
    nonstopFromCa: false,
    skipperNote:
      'Strategic eastern Azores stop along Leg 9 toward Gibraltar—avoids inter-island hops with direct Azores Airlines nonstops to Boston (5h) and Lisbon (2h 15m).',
    websiteUrl:
      'https://portosdosacores.pt/en/marinas/marine-of-ponta-delgada/',
  },

  // ── MEDITERRANEAN (6 marinas: 3 primaries, 3 direct alternates) ──
  {
    id: 'ocean-village-gibraltar',
    name: 'Ocean Village & Marina Bay',
    location: 'Gibraltar Harbor',
    country: 'Gibraltar',
    basin: 'mediterranean',
    relatedPortSlugs: ['gibraltar'],
    isBonusLegHub: false,
    detourType: 'on-route',
    detourLabel: '0 NM · Gibraltar Pier',
    maxDraftFt: 16,
    maxLoaFt: 295,
    securityHighlights: [
      '24/7 manned security, CCTV & keycard gates',
      'Sheltered inner-harbor basin beneath the Rock',
      'Duty-free fuel, chandleries & marine engineers',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'hotel-and-condos',
      label: 'On-Site 5-Star Yacht Hotel & Apartments',
      propertyName: 'Sunborn Gibraltar (5-Star Yacht Hotel) & Marina Apartments',
      detail:
        'Moored 5-star floating Sunborn Yacht Hotel and luxury Ocean Village serviced apartments sit directly inside the same marina basin.',
    },
    nearestAirportCode: 'GIB',
    airportTransfer: '4 min taxi / 15 min walk from GIB (75 min to Málaga AGP)',
    nonstopFromCa: false,
    skipperNote:
      'Easiest fly-in crew swap in Europe—walk across the runway border in 15 minutes from GIB or book widebody US/EU flights into Málaga (AGP).',
    websiteUrl: 'https://oceanvillage.gi/marinas/',
  },
  {
    id: 'queensway-quay-gibraltar',
    name: 'Queensway Quay Marina',
    location: 'Gibraltar South Basin',
    country: 'Gibraltar',
    basin: 'mediterranean',
    relatedPortSlugs: ['gibraltar'],
    isBonusLegHub: false,
    detourType: 'on-route',
    detourLabel: '0 NM · Protected Basin',
    maxDraftFt: 15,
    maxLoaFt: 131,
    securityHighlights: [
      '24/7 CCTV, key-fob gates & residential security',
      'Quieter residential basin than Ocean Village',
      'Attentive marinero dock assistance',
    ],
    haulOutAvailable: false,
    attachedStay: {
      kind: 'on-site-condos',
      label: 'Gated Waterfront Condos',
      propertyName: 'Queensway Quay Waterfront Residences',
      detail:
        'Upscale residential apartments and waterfront dining terraces wrap directly around the tranquil rectangular basin.',
    },
    nearestAirportCode: 'GIB',
    airportTransfer: '8 min taxi from GIB (75 min drive to Málaga AGP)',
    nonstopFromCa: false,
    skipperNote:
      'Quieter, more residential alternative to Ocean Village for leaving the yacht untouched for a week or two while visiting southern Spain or flying home.',
    websiteUrl: 'https://www.queenswayquay.com/',
  },
  {
    id: 'club-de-mar-palma',
    name: 'Club de Mar / Marina Port de Mallorca',
    location: 'Palma de Mallorca',
    country: 'Spain',
    basin: 'mediterranean',
    relatedPortSlugs: ['mallorca'],
    isBonusLegHub: false,
    detourType: 'on-route',
    detourLabel: '0 NM · Palma Promenade',
    maxDraftFt: 16,
    maxLoaFt: 164,
    securityHighlights: [
      '24/7 gated Palma superyacht security & marineros',
      'Full Mediterranean refit & rig-inspection hub',
      'Sheltered inner bay protected from summer swells',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: 'Waterfront Promenade Hotels',
      propertyName: 'Hotel Victoria Gran Meliá & Paseo Marítimo Suites',
      detail:
        'Five-star bayfront hotels and serviced Palma Old Town apartments line the promenade steps outside the security gate.',
    },
    nearestAirportCode: 'PMI',
    airportTransfer: '15 min taxi from Palma Intl (PMI · major EU hub)',
    nonstopFromCa: false,
    skipperNote:
      'Palma is the Mediterranean’s premier yacht-service capital—book June/July berths months ahead and leverage PMI’s dense connections across Europe and North America.',
    websiteUrl: 'https://www.clubdemar-mallorca.com/en/',
  },
  {
    id: 'port-adriano-mallorca',
    name: 'Port Adriano',
    location: 'El Toro, Southwest Mallorca',
    country: 'Spain',
    basin: 'mediterranean',
    relatedPortSlugs: ['mallorca'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+9 NM SW · El Toro',
    maxDraftFt: 19,
    maxLoaFt: 262,
    securityHighlights: [
      '24/7 gated Philippe Starck superyacht enclave',
      'On-site dry dock, travelift & technical yard',
      'Deep, calm breakwater protection',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'on-site-hotel',
      label: 'Attached 5-Star Resort Hotel',
      propertyName: 'Pure Salt Port Adriano (5-Star Adults-Only Hotel)',
      detail:
        'Clifftop 5-star Pure Salt hotel overlooks the marina piers with private beach access, spa, and designer promenade dining below.',
    },
    nearestAirportCode: 'PMI',
    airportTransfer: '30 min taxi from Palma Intl (PMI)',
    nonstopFromCa: false,
    skipperNote:
      'Architectural showcase marina just 9 NM southwest of Palma when you want an attached 5-star resort overlooking the boat and calmer dock surroundings.',
    websiteUrl: 'https://www.portadriano.com/',
  },
  {
    id: 'marina-d-arechi',
    name: 'Marina d’Arechi',
    location: 'Salerno, Amalfi Coast Gateway',
    country: 'Italy',
    basin: 'mediterranean',
    relatedPortSlugs: ['amalfi-italy'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+20 NM E · Salerno',
    maxDraftFt: 23,
    maxLoaFt: 328,
    securityHighlights: [
      '1,000-slip 24/7 gated modern basin & CCTV',
      'Full boatyard, haul-out & winter layup caretakers',
      'Calatrava-designed breakwater protection',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: '10 Min Walk to Hotel',
      propertyName: 'Novotel Salerno Est Arechi & Amalfi Ferry Connections',
      detail:
        'Modern hotel 10 minutes on foot from the marina entrance, plus fast ferries from Salerno port to Positano, Amalfi, and Capri.',
    },
    nearestAirportCode: 'QSR',
    airportTransfer: '19 min taxi from Salerno Costa d’Amalfi (QSR) / 60 min from NAP',
    nonstopFromCa: false,
    skipperNote:
      'Never leave a 49 ft yacht unattended on tiny summer Amalfi quays or exposed Capri moorings. Marina d’Arechi is the cleanest, most secure base for crew turnarounds and post-voyage layup.',
    websiteUrl: 'https://www.marinadarechi.com/en/',
  },
  {
    id: 'marina-di-stabia',
    name: 'Marina di Stabia',
    location: 'Castellammare di Stabia, Bay of Naples',
    country: 'Italy',
    basin: 'mediterranean',
    relatedPortSlugs: ['amalfi-italy'],
    isBonusLegHub: false,
    detourType: 'detour',
    detourLabel: '+16 NM NW · Castellammare',
    maxDraftFt: 19.5,
    maxLoaFt: 295,
    securityHighlights: [
      '24/7 gated superyacht security & marinero team',
      '900-berth protected Bay of Naples basin',
      'Full haul-out yard & technical support',
    ],
    haulOutAvailable: true,
    attachedStay: {
      kind: 'adjacent-walk',
      label: 'Yacht Club & Nearby Hotels',
      propertyName: 'Fuksas Yacht Club Pool & Towers Hotel Stabiae',
      detail:
        'Signature Massimiliano Fuksas yacht club with pool and restaurant right in the marina, plus Sorrento Peninsula resorts minutes away.',
    },
    nearestAirportCode: 'NAP',
    airportTransfer: '25 min car transfer from Naples Intl (NAP)',
    nonstopFromCa: false,
    skipperNote:
      'Fastest Naples airport (NAP) access on the Sorrento Peninsula—just 25 minutes by car and a short hop across the bay to Capri and Pompeii.',
    websiteUrl: 'https://www.marinadistabia.it/',
  },
];

/**
 * 12 canonical milestone travel hubs keyed 1:1 to CANONICAL_PORT_SLUGS,
 * using the exact ocean basin partition of /ports (0..3 pacific, 4..6 caribbean,
 * 7..8 atlantic, 9..11 mediterranean).
 */
export const MILESTONE_TRAVEL_HUBS: Record<CanonicalPortSlug, MilestoneTravelHub> = {
  'santa-barbara': {
    portSlug: 'santa-barbara',
    basin: 'pacific',
    primaryAirport: {
      code: 'SBA',
      name: 'Santa Barbara Municipal Airport',
      transferMode: 'taxi',
      transferDuration: '15 min Uber / taxi',
      transferNote: 'Direct curb-to-breakwater ride straight to Santa Barbara Harbor slips.',
      nonstopFromCa: true,
    },
    backupAirport: {
      code: 'LAX',
      name: 'Los Angeles International Airport',
      transferMode: 'shuttle',
      transferDuration: '1h 45m drive / Airbus',
      transferNote: 'Santa Barbara Airbus or rental car north up US-101.',
      nonstopFromCa: true,
    },
    flightFromCa: 'Local / 45m hop from SFO or LAX',
    flightFromUsEast: '5h 45m nonstop to LAX + 1h 45m (or 1-stop SBA)',
    canLeaveBoatAtMilestone: true,
    leaveBoatVerdict:
      'Yes — Home slip inside guarded Santa Barbara Harbor with 24/7 Harbor Patrol.',
    primaryMarinaId: 'santa-barbara-harbor',
    alternateMarinaIds: ['hotel-coral-ensenada'],
  },
  'cabo-san-lucas': {
    portSlug: 'cabo-san-lucas',
    basin: 'pacific',
    primaryAirport: {
      code: 'SJD',
      name: 'Los Cabos International Airport',
      transferMode: 'shuttle',
      transferDuration: '35 min corridor shuttle',
      transferNote: 'Toll highway shuttle to Cabo boardwalk (25 min to Puerto Los Cabos).',
      nonstopFromCa: true,
    },
    flightFromCa: '2h 15m nonstop LAX / 3h 00m SFO',
    flightFromUsEast: '5h 30m nonstop JFK/EWR (seasonal) or 1-stop',
    canLeaveBoatAtMilestone: true,
    leaveBoatVerdict:
      'Yes — Puerto Los Cabos (+18 NM E) is calmest for unattended stays; IGY Cabo is 0 NM.',
    primaryMarinaId: 'puerto-los-cabos',
    alternateMarinaIds: ['igy-marina-cabo', 'marina-costabaja-la-paz'],
  },
  zihuatanejo: {
    portSlug: 'zihuatanejo',
    basin: 'pacific',
    primaryAirport: {
      code: 'ZIH',
      name: 'Ixtapa-Zihuatanejo International Airport',
      transferMode: 'taxi',
      transferDuration: '15 min taxi',
      transferNote: 'Easy 15-min cab to Zihuatanejo Bay dinghy dock or 20 min to Marina Ixtapa.',
      nonstopFromCa: true,
    },
    flightFromCa: '3h 30m nonstop LAX (seasonal) / 1-stop via MEX',
    flightFromUsEast: '6h 30m 1-stop via MEX, DFW, or IAH',
    canLeaveBoatAtMilestone: false,
    leaveBoatVerdict:
      'No at Zihuatanejo Bay (open anchorage only) — shift +6 NM NW into gated Marina Ixtapa.',
    primaryMarinaId: 'marina-ixtapa',
    alternateMarinaIds: ['paradise-village-pv', 'grand-isla-navidad'],
  },
  'costa-rica': {
    portSlug: 'costa-rica',
    basin: 'pacific',
    primaryAirport: {
      code: 'SJO',
      name: 'Juan Santamaría Intl (San José)',
      transferMode: 'hopper-or-ferry',
      transferDuration: '40 min Sansa hopper to DRK',
      transferNote:
        'Connect on Sansa Air from SJO to Drake Bay (DRK), or 75-min private van from SJO straight to Los Sueños Marina.',
      nonstopFromCa: true,
    },
    backupAirport: {
      code: 'LIR',
      name: 'Guanacaste International Airport (Liberia)',
      transferMode: 'shuttle',
      transferDuration: '35 min transfer to Papagayo',
      transferNote: 'Direct LAX nonstops; ideal if meeting the yacht at Marina Papagayo.',
      nonstopFromCa: true,
    },
    flightFromCa: '5h 30m nonstop LAX to SJO + 40m hopper',
    flightFromUsEast: '5h 00m nonstop JFK/EWR · 3h 00m MIA',
    canLeaveBoatAtMilestone: false,
    leaveBoatVerdict:
      'No — Bahía Drake is a remote open anchorage with no marina; detour +65 NM NW to Los Sueños.',
    primaryMarinaId: 'los-suenos-marina',
    alternateMarinaIds: ['marina-papagayo'],
  },
  'panama-san-blas': {
    portSlug: 'panama-san-blas',
    basin: 'caribbean',
    primaryAirport: {
      code: 'PTY',
      name: 'Tocumen International Airport (Panama City)',
      transferMode: 'shuttle',
      transferDuration: '30 min van to Amador / 70 min to Shelter Bay',
      transferNote:
        '30 min van to Flamenco Marina (Pacific Canal side) or 65-75 min car to Shelter Bay; San Blas requires 4x4 + water taxi.',
      nonstopFromCa: true,
    },
    flightFromCa: '5h 45m nonstop LAX to PTY (Copa)',
    flightFromUsEast: '5h 15m nonstop JFK · 3h 00m MIA',
    canLeaveBoatAtMilestone: false,
    leaveBoatVerdict:
      'No in San Blas islands — leave yacht safely at Shelter Bay (Caribbean Canal exit) or Flamenco (Pacific side).',
    primaryMarinaId: 'shelter-bay-marina',
    alternateMarinaIds: ['flamenco-marina-panama'],
  },
  'grand-cayman': {
    portSlug: 'grand-cayman',
    basin: 'caribbean',
    primaryAirport: {
      code: 'GCM',
      name: 'Owen Roberts International Airport',
      transferMode: 'taxi',
      transferDuration: '10 min taxi',
      transferNote: '10-min taxi to George Town waterfront, Seven Mile Beach, or Barcadere Marina.',
      nonstopFromCa: false,
    },
    flightFromCa: '6h 30m 1-stop LAX via MIA, DFW, or IAH',
    flightFromUsEast: '1h 25m nonstop MIA · 3h 55m nonstop JFK',
    canLeaveBoatAtMilestone: false,
    leaveBoatVerdict:
      'No at George Town (exposed roadstead) — route +8 NM around North Tip into sheltered Barcadere Marina.',
    primaryMarinaId: 'the-barcadere-marina',
    alternateMarinaIds: [],
  },
  'exuma-cays': {
    portSlug: 'exuma-cays',
    basin: 'caribbean',
    primaryAirport: {
      code: 'GGT',
      name: 'Exuma International Airport (George Town)',
      transferMode: 'taxi',
      transferDuration: '12 min taxi to Emerald Bay',
      transferNote:
        '12-min taxi from GGT to Emerald Bay Marina; for Staniel Cay anchorage take a 30-min hopper into TYM.',
      nonstopFromCa: false,
    },
    backupAirport: {
      code: 'NAS',
      name: 'Lynden Pindling Intl (Nassau)',
      transferMode: 'hopper-or-ferry',
      transferDuration: '25 min taxi to Hurricane Hole / 30m hopper TYM',
      transferNote: 'Major international hub with US Customs Preclearance and daily Exuma charters.',
      nonstopFromCa: false,
      usPreclearance: true,
    },
    flightFromCa: '7h 15m 1-stop LAX via MIA or ATL',
    flightFromUsEast: '1h 05m nonstop MIA to GGT · 3h 00m JFK to NAS',
    canLeaveBoatAtMilestone: false,
    leaveBoatVerdict:
      'No at Staniel Cay anchorage — detour +35 NM S to Marina at Emerald Bay or +55 NM NW to Hurricane Hole.',
    primaryMarinaId: 'emerald-bay-marina',
    alternateMarinaIds: ['hurricane-hole-nassau'],
  },
  bermuda: {
    portSlug: 'bermuda',
    basin: 'atlantic',
    primaryAirport: {
      code: 'BDA',
      name: 'L.F. Wade International Airport',
      transferMode: 'taxi',
      transferDuration: '10 min taxi to St. George’s / 25 min Hamilton',
      transferNote:
        'Quick cab across the Causeway to St. George’s or 20-25 min west to Hamilton Princess Marina; US Preclearance on return.',
      nonstopFromCa: false,
      usPreclearance: true,
    },
    flightFromCa: '7h 45m 1-stop LAX/SBA via JFK, BOS, or CLT',
    flightFromUsEast: '2h 05m nonstop JFK / BOS / EWR',
    canLeaveBoatAtMilestone: true,
    leaveBoatVerdict:
      'Yes — Hamilton Princess (+11 NM W) puts a 5-star Fairmont directly on the slips; St. George’s is 0 NM.',
    primaryMarinaId: 'hamilton-princess-marina',
    alternateMarinaIds: ['st-georges-marina-bermuda'],
  },
  'horta-azores': {
    portSlug: 'horta-azores',
    basin: 'atlantic',
    primaryAirport: {
      code: 'HOR',
      name: 'Horta Airport (Faial Island)',
      transferMode: 'taxi',
      transferDuration: '12 min taxi',
      transferNote: '12-min coastal taxi straight to Marina da Horta; connects via Lisbon (LIS) or Ponta Delgada (PDL).',
      nonstopFromCa: false,
    },
    backupAirport: {
      code: 'PDL',
      name: 'João Paulo II Airport (Ponta Delgada, São Miguel)',
      transferMode: 'taxi',
      transferDuration: '10 min taxi to Marina de Ponta Delgada',
      transferNote: 'Direct 5h nonstop from Boston (BOS) and frequent Lisbon flights; 50-min hopper to HOR.',
      nonstopFromCa: false,
    },
    flightFromCa: '10h 30m 1-2 stops via BOS or LIS',
    flightFromUsEast: '5h 00m nonstop BOS to PDL + 50m hopper to HOR',
    canLeaveBoatAtMilestone: true,
    leaveBoatVerdict:
      'Yes — Sheltered inner-basin slips at Marina da Horta (0 NM) or eastern Azores hub at Ponta Delgada (+150 NM E).',
    primaryMarinaId: 'marina-da-horta',
    alternateMarinaIds: ['marina-ponta-delgada'],
  },
  gibraltar: {
    portSlug: 'gibraltar',
    basin: 'mediterranean',
    primaryAirport: {
      code: 'GIB',
      name: 'Gibraltar International Airport',
      transferMode: 'walk',
      transferDuration: '4 min taxi / 15 min walk',
      transferNote: 'Walk or take a 4-minute cab directly from the terminal into Ocean Village & Marina Bay.',
      nonstopFromCa: false,
    },
    backupAirport: {
      code: 'AGP',
      name: 'Málaga-Costa del Sol Airport',
      transferMode: 'shuttle',
      transferDuration: '75 min private transfer',
      transferNote: 'Major international US/EU hub with direct coastal motorway down to the Gibraltar border.',
      nonstopFromCa: false,
    },
    flightFromCa: '12h 00m 1-stop LAX via LHR (to GIB) or MAD/CDG (to AGP)',
    flightFromUsEast: '7h 30m nonstop EWR to AGP (seasonal) / 1-stop LHR to GIB',
    canLeaveBoatAtMilestone: true,
    leaveBoatVerdict:
      'Yes — Ocean Village (0 NM) offers 24/7 security and the on-site 5-star Sunborn Yacht Hotel.',
    primaryMarinaId: 'ocean-village-gibraltar',
    alternateMarinaIds: ['queensway-quay-gibraltar'],
  },
  mallorca: {
    portSlug: 'mallorca',
    basin: 'mediterranean',
    primaryAirport: {
      code: 'PMI',
      name: 'Palma de Mallorca Airport',
      transferMode: 'taxi',
      transferDuration: '15 min taxi',
      transferNote: 'Fast 15-min taxi along the bayfront to Club de Mar / Palma marinas (30 min to Port Adriano).',
      nonstopFromCa: false,
    },
    flightFromCa: '12h 30m 1-stop LAX via MAD, BCN, or LHR',
    flightFromUsEast: '7h 45m nonstop EWR (seasonal) or 1-stop via MAD/BCN',
    canLeaveBoatAtMilestone: true,
    leaveBoatVerdict:
      'Yes — 24/7 gated superyacht berths right in Palma (0 NM) or attached 5-star resort at Port Adriano (+9 NM SW).',
    primaryMarinaId: 'club-de-mar-palma',
    alternateMarinaIds: ['port-adriano-mallorca'],
  },
  'amalfi-italy': {
    portSlug: 'amalfi-italy',
    basin: 'mediterranean',
    primaryAirport: {
      code: 'NAP',
      name: 'Naples International Airport',
      transferMode: 'hopper-or-ferry',
      transferDuration: '45-60 min car + ferry (25 min to Stabia)',
      transferNote:
        '45-60 min car/hydrofoil to Amalfi & Capri, 25 min direct to Marina di Stabia, or 60 min to Marina d’Arechi.',
      nonstopFromCa: false,
    },
    backupAirport: {
      code: 'QSR',
      name: 'Salerno Costa d’Amalfi Airport',
      transferMode: 'taxi',
      transferDuration: '19 min taxi to Marina d’Arechi',
      transferNote:
        'Closest European/Italian flights to Marina d’Arechi; Rome Fiumicino (FCO) also links via 2h high-speed rail.',
      nonstopFromCa: false,
    },
    flightFromCa: '12h 45m 1-stop LAX via FCO, MUC, or CDG',
    flightFromUsEast: '8h 30m nonstop EWR/JFK/PHL to NAP (summer)',
    canLeaveBoatAtMilestone: false,
    leaveBoatVerdict:
      'No at Amalfi or Capri (tiny summer quays & exposed moorings) — berth safely at Marina d’Arechi (+20 NM E) or Marina di Stabia (+16 NM NW).',
    primaryMarinaId: 'marina-d-arechi',
    alternateMarinaIds: ['marina-di-stabia'],
  },
};

const MARINA_BY_ID = new Map<string, SecureMarinaHub>(
  SECURE_MARINA_HUBS.map((marina) => [marina.id, marina])
);

export function getMilestoneTravelHub(slug: CanonicalPortSlug): MilestoneTravelHub {
  return MILESTONE_TRAVEL_HUBS[slug];
}

export function getMarinaById(id: string): SecureMarinaHub | undefined {
  return MARINA_BY_ID.get(id);
}

export function getMarinasForMilestone(slug: CanonicalPortSlug): {
  primary: SecureMarinaHub;
  alternates: SecureMarinaHub[];
} {
  const hub = MILESTONE_TRAVEL_HUBS[slug];
  const primary = MARINA_BY_ID.get(hub.primaryMarinaId);
  if (!primary) {
    throw new Error(
      `Missing primary marina "${hub.primaryMarinaId}" for milestone "${slug}".`
    );
  }
  const alternates = (hub.alternateMarinaIds ?? [])
    .map((id) => MARINA_BY_ID.get(id))
    .filter((m): m is SecureMarinaHub => Boolean(m));

  return { primary, alternates };
}

export function getBonusLegMarinas(
  basin?: OceanBasin | 'all'
): SecureMarinaHub[] {
  return SECURE_MARINA_HUBS.filter(
    (marina) =>
      marina.isBonusLegHub === true &&
      (!basin || basin === 'all' || marina.basin === basin)
  );
}

export function getPortBasin(slug: CanonicalPortSlug): OceanBasin {
  return MILESTONE_TRAVEL_HUBS[slug].basin;
}
