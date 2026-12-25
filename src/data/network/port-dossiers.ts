import { NAV_NODE_MAP } from '@/data/network/nodes';

export interface NetworkMarinaEntry {
  name: string;
  maxDraftFt: number;
  maxLoaFt: number;
  vhfChannel: string;
  fuelDock: boolean;
  haulOutOrCrane: string;
  winterStorage: string;
  skipperTip: string;
}

export interface NetworkAnchorageSpot {
  name: string;
  lat: number;
  lon: number;
  depthFt: number;
  holding: string;
  shelter: string;
  note: string;
}

export interface NetworkAirportHub {
  iataCode: string;
  airportName: string;
  transferMinutes: string;
  crewSwapNote: string;
}

export interface NetworkPortDossier {
  nodeId: string;
  regionLabel: string;
  tagline: string;
  overview: string;
  approachBrief: {
    chartRef: string;
    vhfWorking: string;
    tidalOrWaterNote: string;
    approachHazards: string[];
  };
  marinas: NetworkMarinaEntry[];
  anchorages: NetworkAnchorageSpot[];
  airport: NetworkAirportHub;
  provisioningAndShoreside: {
    groceries: string;
    chandlery: string;
    sundownerSpot: string;
    layoverSuitability: string;
  };
}

export const NETWORK_PORT_DOSSIERS: readonly NetworkPortDossier[] = [
  // ── GREAT LAKES & ST. LAWRENCE SEAWAY (9) ──────────────────────────────────
  {
    nodeId: 'toronto',
    regionLabel: 'Lake Ontario (NOAA: Lake America) · Ontario',
    tagline: 'Deep-draft skyline destination at the western reach of the St. Lawrence Seaway',
    overview:
      'Toronto Harbour sits behind the protective arc of the Toronto Islands, offering a true urban bluewater arrival with both downtown piers and quiet island yacht clubs. After transiting the 7 MLO Seaway locks (no Welland Canal required), confirm transient slip length and pedestal service early—a 49\'1" deep-fin-keel sloop needs deep-draft piers rather than small-boat finger slips.',
    approachBrief: {
      chartRef: 'CHS #2085 (Toronto Harbour) · NOAA Coast Pilot 6',
      vhfWorking: 'VHF 16 / 14 (Toronto Harbour Traffic) · 68 (Marinas)',
      tidalOrWaterNote:
        'Freshwater (zero tide). Budget ~0.15–0.20 ft freshwater sinkage on a 7\'1" keel plus seasonal late-summer Lake Ontario level variation.',
      approachHazards: [
        'Heavy commuter ferry traffic across the Inner Harbour and Gibraltar Point shoal outside the Eastern Gap.',
        'Eastern Gap (12–27 ft) vs Western Gap (restricted airport exclusion zone—monitor Billy Bishop Island Airport lights).',
        'Harbourfront Quay West north-wall transient slips max ~50 ft LOA with documented shore-power flood-damage repairs; verify before arrival.',
      ],
    },
    marinas: [
      {
        name: 'John Quay / Queens Quay Pier (Deep-Draft Transient)',
        maxDraftFt: 18,
        maxLoaFt: 120,
        vhfChannel: 'VHF 68',
        fuelDock: false,
        haulOutOrCrane: 'No yard on pier; coordinate with Outer Harbour',
        winterStorage: 'Transient summer docking only',
        skipperTip:
          'Top downtown backup for 45–120 ft yachts when Quay West is tight or pedestals are offline; concrete side-tie wall with generous depth.',
      },
      {
        name: 'Royal Canadian Yacht Club (RCYC — Toronto Island)',
        maxDraftFt: 12,
        maxLoaFt: 75,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Full crane & mast-stepping service (member/reciprocal)',
        winterStorage: 'Heated & outdoor dry storage by prior arrangement',
        skipperTip:
          'Request reciprocal club letter in advance; tranquil island moorage with private launch ferry to downtown.',
      },
      {
        name: 'Port Credit Harbour Marina (Mississauga Backup)',
        maxDraftFt: 13,
        maxLoaFt: 100,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: '50-ton travelift & rigging loft',
        winterStorage: 'Extensive cradle winterizing & mast storage',
        skipperTip:
          'Best deep-draft haul-out and long-term slip alternative ~12 NM SW of downtown, with GO Train access straight into Union Station.',
      },
    ],
    anchorages: [
      {
        name: 'Hanlan\'s Point / Island Lagoon Perimeter',
        lat: 43.6215,
        lon: -79.394,
        depthFt: 14,
        holding: 'Mud / weed',
        shelter: 'Fair (NW–NE fetch inside harbour)',
        note: 'Verify no-anchoring zones around Billy Bishop Airport flight path and ferry lanes.',
      },
      {
        name: 'HTO Park West / Slip #222 Staging Wall',
        lat: 43.6378,
        lon: -79.3892,
        depthFt: 14,
        holding: 'Concrete seawall (tie-up)',
        shelter: 'Good except sustained SW chop',
        note: 'Check city permit and shore-power amp rating; prime downtown walk-off location.',
      },
    ],
    airport: {
      iataCode: 'YYZ',
      airportName: 'Toronto Pearson International (alt: YTZ Billy Bishop)',
      transferMinutes: '25–35 min via UP Express train from Union Station (10 min to YTZ)',
      crewSwapNote:
        'Easiest major-city crew swap on the Great Lakes; YTZ sits directly across the Western Gap for regional US/Canada flights.',
    },
    provisioningAndShoreside: {
      groceries: 'St. Lawrence Market & Loblaws Queens Quay within walking distance of John Quay.',
      chandlery: 'Marine Outfitters / The Boat Warehouse & West Marine GTA branches; riggers at Outer Harbour.',
      sundownerSpot: 'Amsterdam Brewhouse pier deck or RCYC Island veranda overlooking the CN Tower.',
      layoverSuitability:
        'Strong summer staging port (May–Oct); haul out before late-October gales and haul/winterize indoors.',
    },
  },
  {
    nodeId: 'kingston',
    regionLabel: 'Eastern Lake Ontario · Thousand Islands, ON',
    tagline: 'Freshwater celebration port at the exit of the 7 MLO Seaway locks',
    overview:
      'Kingston greets westbound Seaway cruisers where the St. Lawrence River widens into eastern Lake Ontario and the granite archipelagos of the Thousand Islands. It is the natural victory stop to scrub diesel soot, top off provisions, inspect standing rigging, and pick a clean weather window for the 145 NM run to Toronto.',
    approachBrief: {
      chartRef: 'CHS #1439 / #2017 (Kingston Harbour)',
      vhfWorking: 'VHF 16 / 68 (Confederation Basin & Portsmouth)',
      tidalOrWaterNote:
        'Freshwater (zero tide). Allow ~0.15 ft sinkage and watch SW Lake Ontario wind setup that can lower shallow approaches slightly.',
      approachHazards: [
        'Low limestone shoals flanking Wolfe Island channel and Deadman Bay.',
        'Strong afternoon SW thermal chop funneling down the eastern end of the lake.',
        'Heavy weekend recreational traffic weaving through the Thousand Islands narrows.',
      ],
    },
    marinas: [
      {
        name: 'Confederation Basin Marina',
        maxDraftFt: 12,
        maxLoaFt: 120,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'None on site (use Collins Bay / Portsmouth)',
        winterStorage: 'Seasonal municipal slips only',
        skipperTip:
          'Steps from historic downtown Kingston and the public market; reserve outer T-head walls for 49 ft LOA and 7\'1" draft.',
      },
      {
        name: 'Portsmouth Olympic Harbour',
        maxDraftFt: 13,
        maxLoaFt: 85,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Heavy travelift & mast crane nearby at Collins Bay',
        winterStorage: 'Winter dry-storage options',
        skipperTip:
          'Former 1976 Olympic sailing venue with wide deep approaches and fewer ferry wakes than downtown.',
      },
    ],
    anchorages: [
      {
        name: 'Cedar Island Cove',
        lat: 44.2248,
        lon: -76.4535,
        depthFt: 16,
        holding: 'Mud / clay',
        shelter: 'Good from N–W; open S–SE',
        note: 'Parks Canada mooring balls and swing room beneath historic Fort Henry.',
      },
      {
        name: 'Big Sandy Bay (Wolfe Island)',
        lat: 44.1422,
        lon: -76.4321,
        depthFt: 14,
        holding: 'Sand',
        shelter: 'Protected N–E; exposed SW',
        note: 'Long sandy crescent ideal on settled high-pressure evenings before crossing west.',
      },
    ],
    airport: {
      iataCode: 'YOW',
      airportName: 'Ottawa Macdonald–Cartier (alt: SYR Syracuse, NY)',
      transferMinutes: '1h 55m drive from Ottawa or 1h 45m from Syracuse / VIA Rail direct',
      crewSwapNote: 'Direct VIA Rail service connects Kingston to both Toronto (2h 30m) and Montreal (2h 45m).',
    },
    provisioningAndShoreside: {
      groceries: 'Springer Market Square & Farm Boy / Food Basics downtown.',
      chandlery: 'Marine Outfitters Kingston (extensive Seaway & Lake Ontario stock).',
      sundownerSpot: 'Pilot House patio or cockpit hook under Fort Henry ramparts.',
      layoverSuitability:
        'Excellent multi-day refit & crew-change stop; haul out at Collins Bay Marina if wintering in eastern Ontario.',
    },
  },
  {
    nodeId: 'montreal',
    regionLabel: 'St. Lawrence Seaway Entry · Quebec',
    tagline: 'Gateway to the St. Lawrence Seaway and the 09:00 daily St-Lambert lockage',
    overview:
      'Montreal marks the decisive shift from river navigation to Seaway lockage. Yachts fight the brisk St. Mary\'s Current (4–5 kts) along the north shore or duck safely into Marina de Longueuil on the south bank before queuing for the daily pleasure-craft lockage up through St-Lambert Lock (MLO Lock 1).',
    approachBrief: {
      chartRef: 'CHS #1310 (Port de Montréal) · #1409 (St. Lambert)',
      vhfWorking: 'VHF 10 (Seaway Beauharnois / MLO Control) · 16 / 68',
      tidalOrWaterNote:
        'Non-tidal freshwater. St. Mary\'s Current runs 4–5+ kts downstream past Jacques Cartier Bridge—carry sustained diesel reserve and hug charted eddy lines.',
      approachHazards: [
        'Strong cross-set and standing waves in St. Mary\'s Current when opposing wind blows upriver.',
        'Strict Seaway commercial right-of-way; check in at designated pleasure-craft waiting wharves only.',
        'Confirm minimum 3 crew, 75-ft lines, and oversized fenders before entering St-Lambert chamber.',
      ],
    },
    marinas: [
      {
        name: 'Port d\'escale (Old Port of Montreal)',
        maxDraftFt: 16,
        maxLoaFt: 140,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'No yard in Old Port',
        winterStorage: 'Summer transient only',
        skipperTip:
          'Deep concrete floating docks in the heart of Old Montreal; note strong current on the approach into the basin entrance.',
      },
      {
        name: 'Marina de Longueuil (South Shore Seaway Staging)',
        maxDraftFt: 10,
        maxLoaFt: 60,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Travelift & emergency divers',
        winterStorage: 'Limited winter cradle space',
        skipperTip:
          'Easiest overnight launchpad right beside the St-Lambert Lock approach channel—verify deep-water outer dock assignment for 7\'1" keel.',
      },
    ],
    anchorages: [
      {
        name: 'Île Sainte-Hélène / South Shore Eddy Wait',
        lat: 45.4988,
        lon: -73.5245,
        depthFt: 18,
        holding: 'Silt / stone (use caution)',
        shelter: 'Current-swept staging only',
        note: 'Do not anchor in commercial turning basins; reserve a dock slip in Old Port or Longueuil before Seaway lockage.',
      },
      {
        name: 'Varennes / Îles de Boucherville Staging Lee',
        lat: 45.605,
        lon: -73.478,
        depthFt: 15,
        holding: 'Mud / clay',
        shelter: 'Fair lee from W–NW',
        note: 'Convenient morning jump-off ~8 NM downstream if arriving late against river current.',
      },
    ],
    airport: {
      iataCode: 'YUL',
      airportName: 'Montréal–Pierre Elliott Trudeau International',
      transferMinutes: '25–35 min taxi / 747 express bus to Old Port',
      crewSwapNote:
        'Major transatlantic and North American hub—ideal spot to rotate agile line-handlers aboard specifically for the 7 Seaway locks.',
    },
    provisioningAndShoreside: {
      groceries: 'Atwater Market / Jean-Talon Market and IGA Old Montreal.',
      chandlery: 'Marine dealers & diesel suppliers along the South Shore; rigging hardware in Lachine.',
      sundownerSpot: 'Terrasses along Rue de la Commune overlooking Jacques Cartier Bridge.',
      layoverSuitability:
        'Ideal mid-season crew-swap and Seaway prep base (May–Oct); haul out elsewhere before November ice.',
    },
  },
  {
    nodeId: 'quebec-city',
    regionLabel: 'St. Lawrence River · Quebec',
    tagline: 'Locked stone-walled basin beneath Old Québec and essential upriver fuel hub',
    overview:
      'Sailing beneath the Château Frontenac into Marina du Port de Québec (Bassins Louise) is one of North America\'s dramatic arrivals. Because sustained 2–4+ kt opposing river current upriver to Montreal slices a Jeanneau 49\'s effective motoring range down toward ~303 NM, Québec City is a mandatory diesel top-up and tidal-gate reset.',
    approachBrief: {
      chartRef: 'CHS #1316 (Port de Québec)',
      vhfWorking: 'VHF 12 (Québec Vessel Traffic) · 68 (Louise Basin Lock)',
      tidalOrWaterNote:
        'Large freshwater-dominated tides (13–19 ft spring range!). Time entry across the Louise Basin sill with the harbor lock schedule.',
      approachHazards: [
        'Fast reversing tidal streams up to 4–5 kts off Pointe-Lévy and the mouth of the Saint-Charles River.',
        'Cross-channel Québec–Lévis ferries and cruise ship berths along the deep cliff wall.',
        'Debris lines (logs, pallets) after heavy summer spring-runoff rains.',
      ],
    },
    marinas: [
      {
        name: 'Marina du Port de Québec (Bassins Louise)',
        maxDraftFt: 16,
        maxLoaFt: 100,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Mobile crane access on request',
        winterStorage: 'No in-water wintering',
        skipperTip:
          'Call ahead for lock-in times and outer basin deep-draft finger; protected zero-surge basin right beneath the Lower Town.',
      },
      {
        name: 'Yacht Club de Québec (Sillery — West of City)',
        maxDraftFt: 12,
        maxLoaFt: 60,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Crane / mast stepping (call ahead)',
        winterStorage: 'Club yard storage',
        skipperTip:
          'Good upriver staging backup near Pont de Québec with tidal sill timing considerations.',
      },
    ],
    anchorages: [
      {
        name: 'Anse au Foulon / Outer Waiting Approach',
        lat: 46.7975,
        lon: -71.229,
        depthFt: 24,
        holding: 'Mud / rock',
        shelter: 'Exposed to tidal surge & ferries',
        note: 'Short-term daylight staging only while awaiting Louise Basin lockage; avoid overnight anchoring in current.',
      },
      {
        name: 'Saint-Laurent-de-l\'Île-d\'Orléans Staging',
        lat: 46.858,
        lon: -71.007,
        depthFt: 18,
        holding: 'Sand / mud',
        shelter: 'Fair lee from N–NW',
        note: 'Tidal rest stop east of the city when waiting for the flood stream upriver.',
      },
    ],
    airport: {
      iataCode: 'YQB',
      airportName: 'Québec City Jean Lesage International',
      transferMinutes: '25 min taxi to Bassins Louise',
      crewSwapNote: 'Simple urban crew turnover with direct connections to Toronto, Montreal, and Newark.',
    },
    provisioningAndShoreside: {
      groceries: 'Grand Marché de Québec & Rue Saint-Jean specialty shops.',
      chandlery: 'Marine parts near Lévis & Beauport; top off jerry cans completely before departing upriver.',
      sundownerSpot: 'Basin-edge cafés near Old Port Market or Terrasse Dufferin.',
      layoverSuitability: 'Prime 2–4 night weather/fuel stop; seasonal ice-locked Nov–Apr.',
    },
  },
  {
    nodeId: 'tadoussac',
    regionLabel: 'St. Lawrence Estuary & Saguenay Fjord, QC',
    tagline: 'Beluga estuary crossroads and critical tidal-gate diesel staging harbor',
    overview:
      'Sitting where the dramatic Saguenay Fjord cuts into the St. Lawrence Estuary, Tadoussac marks the transition to cold salt-to-fresh mixing waters, abundant marine mammals, and ferocious 6–9 kt ebb tides downstream from Île aux Coudres. Every deep-draft sloop pauses here to fill tanks and catch the flood tide toward Québec City.',
    approachBrief: {
      chartRef: 'CHS #1203 (Saguenay Fjord) · #1236',
      vhfWorking: 'VHF 14 (Escoumins VTS) · 68 (Marina de Tadoussac)',
      tidalOrWaterNote:
        'Big estuary tides (14–17 ft springs) producing 6–8+ kt ebb rips over the Saguenay sill—never punch ebb in heavy NE wind.',
      approachHazards: [
        'Dense advection fog forming rapidly over cold 4–8°C upwelling water.',
        'Severe wind-against-tide overfalls across the Saguenay bar and near Île Rouge.',
        'Mandatory slow speed & whale-watching distances inside Saguenay–St. Lawrence Marine Park (belugas, blues, fin whales).',
      ],
    },
    marinas: [
      {
        name: 'Marina de Tadoussac',
        maxDraftFt: 11,
        maxLoaFt: 70,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Ramp & emergency hoist only',
        winterStorage: 'No winter liveaboard/storage',
        skipperTip:
          'Reserve ahead in July–Aug peak whale season and ask for outer deep fingers at low water (7\'1" keel).',
      },
      {
        name: 'Marina de L\'Anse-de-Roche (Saguenay Backup)',
        maxDraftFt: 12,
        maxLoaFt: 65,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Limited local yard',
        winterStorage: 'Summer transient',
        skipperTip:
          'Stunning sheltered backup ~9 NM up the fjord when Tadoussac slips fill or swell rolls into the bay.',
      },
    ],
    anchorages: [
      {
        name: 'Baie Sainte-Catherine (West Bank Staging)',
        lat: 48.1225,
        lon: -69.732,
        depthFt: 28,
        holding: 'Sand / mud',
        shelter: 'Fair lee from W–NW; open E',
        note: 'Deep holding outside the ferry crossing lanes; ideal for waiting out a short tide flip.',
      },
      {
        name: 'Baie de Tadoussac (Eastern Edge)',
        lat: 48.141,
        lon: -69.708,
        depthFt: 25,
        holding: 'Sand',
        shelter: 'Good except S–SW gale',
        note: 'Watch strong swirling eddy currents and ferry horns during poor visibility.',
      },
    ],
    airport: {
      iataCode: 'YQB',
      airportName: 'Québec City Jean Lesage (via Route 138)',
      transferMinutes: '3h drive including free Tadoussac–Baie-Sainte-Catherine ferry',
      crewSwapNote: 'Most crews swap at Québec City or Halifax instead; use Tadoussac strictly for weather/fuel staging.',
    },
    provisioningAndShoreside: {
      groceries: 'Small village dépanneur & bakery only; do big provisioning in Halifax or Québec City.',
      chandlery: 'Minimal marine hardware; carry spare Racor diesel filters before leaving Nova Scotia.',
      sundownerSpot: 'Hôtel Tadoussac lawn overlooking the red-roof bay & beluga feeding rip.',
      layoverSuitability: 'Short tidal-gate stop (1–3 nights); pack foul-weather layers and wool hats even in July.',
    },
  },
  {
    nodeId: 'cabot-strait',
    regionLabel: 'Gulf of St. Lawrence Entrance · NS / NL',
    tagline: 'Open-water hydrographic waypoint linking Nova Scotia to the Gulf of St. Lawrence',
    overview:
      'Cabot Strait between Cape Breton Island and Newfoundland is the 60 NM funnel governing passage into the Gulf of St. Lawrence. Though modeled as a passing waypoint with no fuel dock, nearby Cape Breton harbors (Sydney, Louisbourg, and the Bras d\'Or Lakes) offer bombproof refuge if spring ice, dense fog, or NW gales block the strait.',
    approachBrief: {
      chartRef: 'CHS #4022 (Cabot Strait) · #4266 (Sydney)',
      vhfWorking: 'VHF 12 / 14 (Sydney/Port aux Basques VTS) · 16',
      tidalOrWaterNote:
        'Modest 3–5 ft tides, dominated by the outward Gaspé/Gulf discharge (0.5–1.5 kts SE along Cape Breton coast).',
      approachHazards: [
        'Residual drifting pack ice and growlers around St. Paul Island well into mid-May.',
        'Persistent summer advection fog and high-speed Newfoundland ferries crossing the strait.',
        'Funneled NW gales generating steep, short Gulf seas over the submarine banks.',
      ],
    },
    marinas: [
      {
        name: 'Northern Yacht Club (North Sydney, NS — Refuge)',
        maxDraftFt: 12,
        maxLoaFt: 65,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Nearby commercial haul-out in Sydney',
        winterStorage: 'Local dry-land options',
        skipperTip:
          'Nearest full-service deep-water harbor (~40 NM SW of the strait waypoint) for diesel, weather waiting, or repairs.',
      },
      {
        name: 'Baddeck Marine (Bras d\'Or Lakes Refuge)',
        maxDraftFt: 11,
        maxLoaFt: 65,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Travelift & sail repair',
        winterStorage: 'Seasonal boatyard storage',
        skipperTip:
          'Scenic hurricane-hole detour via Great Bras d\'Or Channel if waiting days for Gulf ice/gales to clear.',
      },
    ],
    anchorages: [
      {
        name: 'Aspy Bay / Dingwall Approach (Weather Lee)',
        lat: 46.905,
        lon: -60.452,
        depthFt: 24,
        holding: 'Sand',
        shelter: 'Good from W–NW; open E',
        note: 'Fair-weather staging lee beneath Cape Breton Highlands before committing across the strait.',
      },
      {
        name: 'Louisbourg Harbour (Historic Cape Breton Refuge)',
        lat: 45.915,
        lon: -59.975,
        depthFt: 22,
        holding: 'Mud / sand',
        shelter: 'Excellent all-round shelter',
        note: 'Dependable deep-water bailout south of the strait with dramatic fortress views.',
      },
    ],
    airport: {
      iataCode: 'YQY',
      airportName: 'JA Douglas McCurdy Sydney Airport',
      transferMinutes: '20–30 min from Sydney / North Sydney refuge harbors',
      crewSwapNote: 'Regional Air Canada links via Halifax/Toronto if emergency crew swap is needed.',
    },
    provisioningAndShoreside: {
      groceries: 'Full supermarkets in Sydney & North Sydney; zero services at the offshore waypoint itself.',
      chandlery: 'Commercial fishing supply & engine mechanics in Sydney.',
      sundownerSpot: 'Cockpit anchor watch in Louisbourg Harbour or Bras d\'Or anchorage.',
      layoverSuitability: 'Transit waypoint only—never stage offshore overnight without a refuge plan.',
    },
  },
  {
    nodeId: 'halifax',
    regionLabel: 'North Atlantic · Nova Scotia, Canada',
    tagline: 'Deep ice-free Atlantic bastion and primary CBSA entry before the Gulf of St. Lawrence',
    overview:
      'Halifax anchors the transition between Gulf Stream bluewater sailing and sub-arctic Canadian waters. It is the prime spring regroup port after either the 1,360 NM run from Miami or the Bermuda leg from St. Martin—complete with CBSA customs clearance, yacht-grade rigging yards, and deep hurricane-proof shelter in the Northwest Arm.',
    approachBrief: {
      chartRef: 'CHS #4202 / #4203 (Halifax Harbour)',
      vhfWorking: 'VHF 12 (Halifax Traffic) · 16 · 68 (RNSYS)',
      tidalOrWaterNote:
        'Semi-diurnal 5–7 ft tide; mild harbor currents (~0.5–1 kt) and deep obstacle-free approach day or night.',
      approachHazards: [
        'Dense May–June Nova Scotia sea fog—run AIS/radar continuously past Chebucto Head.',
        'Large container ships, naval vessels, and harbor ferries inside the Main Channel.',
        'Keep well clear of Sambro ledges and lobster pot buoys hugging the rocky headlands.',
      ],
    },
    marinas: [
      {
        name: 'Royal Nova Scotia Yacht Squadron (RNSYS)',
        maxDraftFt: 16,
        maxLoaFt: 100,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Heavy travelift, crane & full rigging shop',
        winterStorage: 'Dry-stored yard cradles',
        skipperTip:
          'Top bluewater yachting base in Atlantic Canada; protected deep slips in the Northwest Arm with top-notch mechanics.',
      },
      {
        name: 'Bishop\'s Landing / Waterfront Marina',
        maxDraftFt: 15,
        maxLoaFt: 110,
        vhfChannel: 'VHF 68',
        fuelDock: false,
        haulOutOrCrane: 'None on site (use RNSYS / Dartmouth)',
        winterStorage: 'Summer transient only',
        skipperTip:
          'Walk straight off your passerelle onto the Halifax boardwalk for provisioning, restaurants, and crew swaps.',
      },
      {
        name: 'Dartmouth Yacht Club / Wright\'s Cove',
        maxDraftFt: 13,
        maxLoaFt: 65,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: '50-ton travelift & wintering',
        winterStorage: 'Good protected winter yard',
        skipperTip:
          'Smart practical haul-out backup inside Bedford Basin if an unexpected gear repair arises.',
      },
    ],
    anchorages: [
      {
        name: 'Northwest Arm (Off RNSYS)',
        lat: 44.6245,
        lon: -63.591,
        depthFt: 24,
        holding: 'Mud / clay',
        shelter: 'Excellent all-weather except S gale',
        note: 'Mooring balls & anchored swing room right beside the squadron dinghy dock.',
      },
      {
        name: 'McNabs Island — Garrison Cove',
        lat: 44.6142,
        lon: -63.5325,
        depthFt: 18,
        holding: 'Sand / mud',
        shelter: 'Good from E–SE; calm overnight',
        note: 'Quiet wooded park anchorage just minutes inside the outer harbor entrance.',
      },
    ],
    airport: {
      iataCode: 'YHZ',
      airportName: 'Halifax Stanfield International Airport',
      transferMinutes: '30–35 min taxi / airport express shuttle',
      crewSwapNote:
        'Nonstop flights to Toronto, Boston, New York, London, and Frankfurt—premier Atlantic Canada crew exchange hub.',
    },
    provisioningAndShoreside: {
      groceries: 'Sobeys Queen Street, Seaport Farmers\' Market & Pete\'s Frootique.',
      chandlery: 'The Binnacle (world-class offshore chandlery), Stright-MacKay & marine diesel services.',
      sundownerSpot: 'RNSYS deck on the Northwest Arm or waterfront oyster bars downtown.',
      layoverSuitability:
        'Best Canadian repair/provisioning pause before Cabot Strait; clear CBSA via 1-888-226-7277 upon arrival.',
    },
  },
  {
    nodeId: 'welland-canal',
    regionLabel: 'Upper Great Lakes Gateway · Ontario',
    tagline: '8 massive ship locks lifting deep-draft vessels 326 ft around Niagara Falls',
    overview:
      'Port Weller opens the Welland Canal—required ONLY when continuing past Lake Ontario into Lake Erie, Huron, Michigan, or Chicago (Atlantic → Toronto boats never need Welland!). Transit follows SLSMC scheduled directional days alongside towering lakers, rising 326 ft through 8 concrete ship chambers.',
    approachBrief: {
      chartRef: 'CHS #2042 (Welland Canal) · SLSMC Pleasure Craft Guide',
      vhfWorking: 'VHF 14 (Seaway Welland) · 16 (Safety)',
      tidalOrWaterNote:
        'Freshwater canal (zero tide). 26\'6" controlling draft, 116.5 ft overhead clearance—100% mast-up deep-draft passage.',
      approachHazards: [
        'Strict directional days: Upbound Mon/Wed/Fri/Sun (09:00), Downbound Tue/Thu/Sat (07:00); Late season Oct 3–25 weekends only.',
        'Massive turbulent fill water when locking behind/beside commercial freighters—use 3+ agile line-handlers and oversized fenders.',
        'Must maintain steady canal transit speed without loitering between locks.',
      ],
    },
    marinas: [
      {
        name: 'St. Catharines Marina / Dalhousie Yacht Club (Port Dalhousie)',
        maxDraftFt: 11,
        maxLoaFt: 65,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Travelift & yard support',
        winterStorage: 'Dry-stored yard cradles',
        skipperTip:
          'Staging harbor ~2.5 NM west of Port Weller to wait for your scheduled upbound lock day and check weather.',
      },
      {
        name: 'Port Colborne Marina (Lake Erie South Exit)',
        maxDraftFt: 11,
        maxLoaFt: 70,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Hoist & emergency divers',
        winterStorage: 'Protected canal-exit slips',
        skipperTip:
          'Natural overnight recovery stop right outside Lock 8 before pushing west across shallow Lake Erie.',
      },
    ],
    anchorages: [
      {
        name: 'Gravelly Bay (Port Colborne Breakwater)',
        lat: 42.8745,
        lon: -79.254,
        depthFt: 16,
        holding: 'Sand / rock',
        shelter: 'Fair lee from N–W; exposed SW',
        note: 'Verify Lake Erie depth before anchoring outside the shipping wall.',
      },
      {
        name: 'Port Weller Small-Boat Wait Wall',
        lat: 43.2265,
        lon: -79.217,
        depthFt: 14,
        holding: 'Tie-up wharf',
        shelter: 'Fair except N gale',
        note: 'Strictly designated waiting dock immediately inside Port Weller breakwaters.',
      },
    ],
    airport: {
      iataCode: 'YYZ',
      airportName: 'Toronto Pearson (alt: BUF Buffalo Niagara)',
      transferMinutes: '65–80 min drive from YYZ · 40 min from BUF',
      crewSwapNote: 'Easy highway access to recruit extra line-handlers for the 8-lock Niagara lift day.',
    },
    provisioningAndShoreside: {
      groceries: 'St. Catharines & Port Colborne grocery stores within short rideshare.',
      chandlery: 'Bring heavy dock lines (75 ft minimum) and extra tire/ball fenders prior to arrival.',
      sundownerSpot: 'Post-lock patio along West Street in Port Colborne beside Lock 8.',
      layoverSuitability: 'Transit staging gate (1–2 nights before/after canal day).',
    },
  },
  {
    nodeId: 'chicago-monroe',
    regionLabel: 'Upper Great Lakes · Southern Lake Michigan, IL',
    tagline: 'Skyline deep-draft Lake Michigan hub—and northern mast-step gate of the Great Loop',
    overview:
      'Monroe and DuSable Harbors place a 49-ft sailboat literally beneath the Chicago Loop skyline, reachable 100% mast-up via the St. Lawrence Seaway, Welland Canal, and deep-water Great Lakes lanes. Heading south down the Illinois/Mississippi Great Loop requires unstepping the mast for the 19\'1" Lemont RR bridge.',
    approachBrief: {
      chartRef: 'NOAA #14928 (Chicago Harbor) · Coast Pilot 6',
      vhfWorking: 'VHF 16 / 09 (Chicago River Locks) · 68 / 69 (Harbors)',
      tidalOrWaterNote:
        'Freshwater (zero tide; allow ~0.18 ft sinkage). Watch sudden meteorological "seiche" surges and steep Lake Michigan SW/NE chop.',
      approachHazards: [
        'Dense summer architectural tour boats, dinner cruises, and river lock queues at Chicago Harbor Lock.',
        'Rapid squall-line wind shifts over warm summer Lake Michigan.',
        '19\'1" fixed Lemont RR bridge downstream on the Chicago Sanitary & Ship Canal blocks mast-up departures south.',
      ],
    },
    marinas: [
      {
        name: 'DuSable Harbor (Chicago Park District)',
        maxDraftFt: 14,
        maxLoaFt: 100,
        vhfChannel: 'VHF 69',
        fuelDock: true,
        haulOutOrCrane: 'No yard in basin (use Crowley\'s / Skyway)',
        winterStorage: 'Seasonal slips May–Oct',
        skipperTip:
          'Closest modern concrete-slip marina to Millennium Park and deep enough for 7\'1" fin-keel transient stays.',
      },
      {
        name: 'Monroe Harbor (Mooring Field)',
        maxDraftFt: 16,
        maxLoaFt: 80,
        vhfChannel: 'VHF 68',
        fuelDock: false,
        haulOutOrCrane: 'Tender service to Chicago Yacht Club',
        winterStorage: 'Summer moorings only',
        skipperTip:
          'Iconic sheltered inner breakwater mooring field with generous deep-water swing room and CYC reciprocal launch.',
      },
      {
        name: 'Crowley\'s Yacht Yard (Calumet River — Mast Crane)',
        maxDraftFt: 12,
        maxLoaFt: 90,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Heavy travelift & mast unstep/trucking',
        winterStorage: 'Full heated indoor winter storage',
        skipperTip:
          'Go-to heavy boatyard south of downtown for Great Loop mast unstepping or full Great Lakes wintering.',
      },
    ],
    anchorages: [
      {
        name: 'Outer Monroe / Playpen (Fair Weather Day Hook)',
        lat: 41.898,
        lon: -87.608,
        depthFt: 18,
        holding: 'Sand / mud',
        shelter: 'Poor in E–NE swell',
        note: 'Classic skyline day anchorage in settled summer high pressure; move inside breakwaters overnight.',
      },
      {
        name: 'Burnham Harbor Inner Basin',
        lat: 41.8602,
        lon: -87.608,
        depthFt: 14,
        holding: 'Slip moorage',
        shelter: 'Excellent all-weather',
        note: 'Calm deep slips right beside Soldier Field and Adler Planetarium.',
      },
    ],
    airport: {
      iataCode: 'ORD',
      airportName: 'Chicago O\'Hare International (alt: MDW Midway)',
      transferMinutes: '35–50 min via CTA Blue/Orange Line or taxi',
      crewSwapNote: 'Global hub connecting nonstop to California, Florida, Canada, and Europe.',
    },
    provisioningAndShoreside: {
      groceries: 'Mariano\'s Lakeshore East & Whole Foods Streeterville within walking distance.',
      chandlery: 'West Marine Chicago & Crowley\'s Yacht Yard ship store.',
      sundownerSpot: 'Chicago Yacht Club deck or Riverwalk along Michigan Ave.',
      layoverSuitability:
        'Premier summer destination & indoor-heated winter storage hub (haul out before Nov 1 freezes).',
    },
  },

  // ── U.S. GULF, FLORIDA & EAST COAST / NY CANALS (8) ────────────────────────
  {
    nodeId: 'key-west',
    regionLabel: 'Straits of Florida · Gulf of Mexico (NOAA: Gulf of America)',
    tagline: 'First U.S. customs landfall northbound from Panama and spring Florida staging port',
    overview:
      'Key West sits squarely at the hinge between the Gulf of Mexico (NOAA: Gulf of America) and the Straits of Florida. Deep-water Northwest and Main Ship Channels welcome 7\'1" fin-keel yachts effortlessly after the 1,080 NM run from Panama—providing CBP ROAM clearance, diesel, rigging shops, and easy launch into Miami or Tampa Bay.',
    approachBrief: {
      chartRef: 'NOAA #11441 / #11447 (Key West Harbor)',
      vhfWorking: 'VHF 16 / 68 / 13 (Ship Channel)',
      tidalOrWaterNote:
        'Modest 1.5–2.5 ft tides with brisk 1–2 kt cross-sets through Northwest Channel passes.',
      approachHazards: [
        'Shallow coral reef edge along Sand Key & Eastern Dry Rocks—enter strictly on charted deep range markers.',
        'Large cruise ships turning in the Main Ship Channel.',
        'Thick crab-trap buoy fields across Hawk Channel in winter/spring.',
      ],
    },
    marinas: [
      {
        name: 'Stock Island Marina Village',
        maxDraftFt: 15,
        maxLoaFt: 150,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Full yard access next door',
        winterStorage: 'Transient & seasonal slips',
        skipperTip:
          'Quiet, surge-free deep concrete slips out of the Duval Street swell with courtesy shuttle downtown.',
      },
      {
        name: 'Key West Bight Marina (Historic Seaport)',
        maxDraftFt: 12,
        maxLoaFt: 120,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'None in bight',
        winterStorage: 'Short-term transient popular in spring',
        skipperTip:
          'Unbeatable lively Old Town atmosphere; verify slip depth and reserve well ahead during winter/spring high season.',
      },
    ],
    anchorages: [
      {
        name: 'Man of War Harbor (Mooring Field / Anchorage)',
        lat: 24.568,
        lon: -81.805,
        depthFt: 14,
        holding: 'Sand / grassy bottom (moorings preferred)',
        shelter: 'Fair in N–W fronts; rolling swell',
        note: 'Dinghy-in access to Historic Seaport; watch seagrass exclusion boundaries.',
      },
      {
        name: 'Fleming Key / Garrison Bight Outer',
        lat: 24.569,
        lon: -81.786,
        depthFt: 10,
        holding: 'Marl / sand',
        shelter: 'Good from E–SE',
        note: 'Verify tide for 7\'1" fin keel before moving close to Garrison Bight shoals.',
      },
    ],
    airport: {
      iataCode: 'EYW',
      airportName: 'Key West International Airport',
      transferMinutes: '12–15 min rideshare to Stock Island or Bight',
      crewSwapNote: 'Direct regional flights to Miami, Atlanta, Chicago, and NYC.',
    },
    provisioningAndShoreside: {
      groceries: 'Fausto\'s Food Palace, Publix & Winn-Dixie on Roosevelt Blvd.',
      chandlery: 'West Marine Key West & Signal Hill / Stock Island marine diesel mechanics.',
      sundownerSpot: 'Sunset Sail & Schooner Wharf Bar along Key West Bight.',
      layoverSuitability: 'Prime Feb–Apr spring staging port; clear out before June 1 hurricane season.',
    },
  },
  {
    nodeId: 'miami',
    regionLabel: 'Southeast Florida · Gulf Stream Launch Hub',
    tagline: 'Unrestricted deep-draft offshore hub for Halifax, NYC, and spring layover staging',
    overview:
      'Miami and Fort Lauderdale form the premier East Coast staging hub for S/V Sur La Mer. Government Cut and Port Everglades deliver deep-draft ocean entry straight into the 2.5–4 kt Gulf Stream elevator—essential because fixed 56–65 ft ICW bridges (starting at Julia Tuttle) hard-block our 67\'0" operational mast.',
    approachBrief: {
      chartRef: 'NOAA #11466 / #11468 (Miami Harbor & Government Cut)',
      vhfWorking: 'VHF 16 / 13 (Miami Pilots) · 68 (Marinas)',
      tidalOrWaterNote:
        '2–3 ft tides; strong 2–3 kt ebb rips at Government Cut & Port Everglades opposing fresh easterly trades.',
      approachHazards: [
        'Julia Tuttle Causeway (56 ft) and downstream ICW bridges block mast-up passage north inside Biscayne Bay.',
        'Cruise-ship and tanker traffic in Government Cut and dense weekend high-speed boat wakes.',
        'Keep offshore east of the reef line when launching north toward Cape Hatteras.',
      ],
    },
    marinas: [
      {
        name: 'Miami Beach Marina (Government Cut)',
        maxDraftFt: 16,
        maxLoaFt: 250,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'No haul-out on site (use Miami River / Fort Lauderdale)',
        winterStorage: 'Transient & spring staging slips',
        skipperTip:
          'Steps from unrestricted deep-water ocean inlet—zero bridges between your slip and the Gulf Stream.',
      },
      {
        name: 'Bahia Mar / Lauderdale Marine Center (Port Everglades)',
        maxDraftFt: 18,
        maxLoaFt: 250,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Full superyacht haul-out, rigging & sail lofts',
        winterStorage: 'Extensive hurricane-rated yard storage',
        skipperTip:
          'Top refit & spring staging hub 25 NM north of Miami; deep Port Everglades inlet skips every fixed bridge.',
      },
      {
        name: 'Dinner Key Marina (Coconut Grove)',
        maxDraftFt: 10,
        maxLoaFt: 100,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Local mobile riggers & canvas',
        winterStorage: 'Seasonal slips & mooring field',
        skipperTip:
          'Classic sailing-community vibe; verify outer basin slip depth (7\'1" draft) before approaching low tide.',
      },
    ],
    anchorages: [
      {
        name: 'No Name Harbor / Bill Baggs (Key Biscayne)',
        lat: 25.6762,
        lon: -80.1618,
        depthFt: 10,
        holding: 'Sand / mud',
        shelter: 'Excellent in all directions except hard W front',
        note: 'Quiet park basin inside Cape Florida; check channel entrance depth at dead low.',
      },
      {
        name: 'Marine Stadium Basin (Virginia Key)',
        lat: 25.7412,
        lon: -80.171,
        depthFt: 14,
        holding: 'Mud / sand',
        shelter: 'Protected calm basin',
        note: 'Classic pre-departure staging anchorage with skyline views before a Gulf Stream window.',
      },
    ],
    airport: {
      iataCode: 'MIA',
      airportName: 'Miami International (alt: FLL Fort Lauderdale)',
      transferMinutes: '20–30 min rideshare to Miami Beach / Coconut Grove',
      crewSwapNote: 'Global hub for seamless Santa Barbara, Toronto, and Caribbean crew rotations.',
    },
    provisioningAndShoreside: {
      groceries: 'Publix South Beach, Whole Foods Downtown & Trader Joe\'s.',
      chandlery: 'West Marine Fort Lauderdale flagship, Sailorman & dozens of offshore riggers.',
      sundownerSpot: 'Monty\'s Raw Bar (Coconut Grove) or South Pointe jetty at dusk.',
      layoverSuitability:
        'Premier March–mid-May staging hub (65–75 days) before Gulf Stream departure; never leave unattended Jul–Oct without hurricane plan.',
    },
  },
  {
    nodeId: 'tampa-bay',
    regionLabel: 'Gulf of Mexico (NOAA: Gulf of America) · Florida',
    tagline: 'Deep-draft Egmont Channel gateway for Gulf staging and refit support',
    overview:
      'Tampa Bay & St. Petersburg offer an expansive, protected Gulf basin with deep Egmont Channel entry and extensive marine services—an ideal Gulf terminus for Voyage A1 or a calm spring staging port before rounding Key West offshore.',
    approachBrief: {
      chartRef: 'NOAA #11412 / #11415 (Tampa Bay)',
      vhfWorking: 'VHF 16 / 12 (Tampa Pilots) · 68',
      tidalOrWaterNote: '2–3 ft tides; deep-draft shipping channel (43 ft) runs straight past Egmont Key into St. Petersburg.',
      approachHazards: [
        'Sunshine Skyway Bridge (180 ft vertical clearance) clears all yachts, but strong cross-tides run past piers.',
        'Shallow sandy grass flats rapidly shoal to 3–5 ft outside marked channels.',
        'Okeechobee Waterway eastbound is blocked for S/V Sur La Mer (49 ft bridge + 2027 closure).',
      ],
    },
    marinas: [
      {
        name: 'St. Petersburg Municipal Marina',
        maxDraftFt: 12,
        maxLoaFt: 150,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Local yards within 15 min across bay',
        winterStorage: 'Transient & annual slips',
        skipperTip: 'Walk straight into downtown St. Pete museums, dining, and provisioning; confirm outer basin depth.',
      },
      {
        name: 'Harborage Marina at Bayboro',
        maxDraftFt: 14,
        maxLoaFt: 120,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Full yard & travelift next door at Salt Creek',
        winterStorage: 'Excellent hurricane-hole protection',
        skipperTip: 'Snug concrete basin ideal for refit work and leaving the boat safely during spring crew trips.',
      },
    ],
    anchorages: [
      {
        name: 'Egmont Key (Lee Side Staging)',
        lat: 27.589,
        lon: -82.758,
        depthFt: 14,
        holding: 'White sand',
        shelter: 'Fair lee from E; open to Gulf W swell',
        note: 'Turquoise staging beach directly beside the main deep-water ship channel.',
      },
      {
        name: 'Vinoy Basin (Downtown St. Pete)',
        lat: 27.7755,
        lon: -82.628,
        depthFt: 12,
        holding: 'Mud / sand',
        shelter: 'Good except sustained E wind',
        note: 'Scenic urban hook minutes from Municipal Marina dinghy dock.',
      },
    ],
    airport: {
      iataCode: 'TPA',
      airportName: 'Tampa International Airport',
      transferMinutes: '30 min rideshare across Howard Frankland Bridge',
      crewSwapNote: 'Nonstop US & Canadian flights make mid-voyage crew rotations effortless.',
    },
    provisioningAndShoreside: {
      groceries: 'Publix Downtown St. Pete & Trader Joe\'s on 4th St.',
      chandlery: 'West Marine St. Pete, Embree Marine & mast/rigging specialists along Salt Creek.',
      sundownerSpot: 'St. Pete Pier Tiki or Fresco\'s overlooking the Municipal Marina masts.',
      layoverSuitability: 'Strong Nov–May Gulf winter/spring base; haul out before peak hurricane season.',
    },
  },
  {
    nodeId: 'mobile-al',
    regionLabel: 'Northern Gulf Coast · Alabama',
    tagline: 'Heavy-crane mast-unstepping hub for Great Loop inland river transits',
    overview:
      'Mobile Bay sits 1,343 NM north-northwest of Panama—the primary heavy-crane staging port where sailboats considering the inland Great Loop rivers (Variant A4, 1,550 NM upriver past the 19\'1" Lemont RR bridge) unstep spars and transition from bluewater to river navigation.',
    approachBrief: {
      chartRef: 'NOAA #11376 (Mobile Bay)',
      vhfWorking: 'VHF 16 / 14 (Mobile Bar Pilots) · 68',
      tidalOrWaterNote: '1.5–2 ft tides; strong winter northers blow water out of Mobile Bay, reducing shoal depths.',
      approachHazards: [
        'Shallow flats outside the 45 ft main Mobile Ship Channel—watch spoil islands closely.',
        'Barge tows pushing 600–900 ft strings across the ship channel toward Dog River & Tenn-Tom Waterway.',
        'GIWW fixed bridges (50 ft) block mast-up lateral passage east/west.',
      ],
    },
    marinas: [
      {
        name: 'Turner Marine / Dog River Marina',
        maxDraftFt: 11,
        maxLoaFt: 100,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Heavy travelift & mast unstepping / trucking',
        winterStorage: 'Full protected freshwater yard',
        skipperTip: 'Iconic Looper mast-unstepping yard; book crane dates early if considering the river run to Chicago.',
      },
      {
        name: 'Mobile Landing / Cooper Riverside Staging',
        maxDraftFt: 14,
        maxLoaFt: 120,
        vhfChannel: 'VHF 16',
        fuelDock: false,
        haulOutOrCrane: 'Use Dog River',
        winterStorage: 'Short-term transit only',
        skipperTip: 'Downtown riverfront staging pause before departing up the Mobile–Tombigbee river system.',
      },
    ],
    anchorages: [
      {
        name: 'Sand Island / Fort Morgan Inside Lee',
        lat: 30.236,
        lon: -88.019,
        depthFt: 12,
        holding: 'Sand',
        shelter: 'Fair in S/E breeze; exposed W–N',
        note: 'Good staging stop inside Mobile Pass after overnight Gulf crossings.',
      },
      {
        name: 'Weeks Bay Entrance (Eastern Shore)',
        lat: 30.382,
        lon: -87.848,
        depthFt: 9,
        holding: 'Soft mud',
        shelter: 'Good except W chop',
        note: 'Confirm draft and wind-driven low water before closing the eastern bay shore.',
      },
    ],
    airport: {
      iataCode: 'MOB',
      airportName: 'Mobile Regional Airport (alt: PNS Pensacola)',
      transferMinutes: '25–35 min to Dog River Marina',
      crewSwapNote: 'Regional connections via Atlanta, Dallas, and Houston.',
    },
    provisioningAndShoreside: {
      groceries: 'Rouses Markets & Publix within rideshare range of Dog River.',
      chandlery: 'Turner Marine full ship store & diesel mechanics specializing in river prep.',
      sundownerSpot: 'Sunset decks along Dog River before heading north into the pines.',
      layoverSuitability: 'Functional mast-step & refit hub; avoid leaving unattended peak Aug–Sep Gulf storms.',
    },
  },
  {
    nodeId: 'norfolk-va',
    regionLabel: 'Chesapeake Bay Entrance · Virginia',
    tagline: 'Historic Mile 0 of the Atlantic ICW and deep-water offshore bailout harbor',
    overview:
      'Hampton Roads and Norfolk form the natural Chesapeake Bay refuge for boats running offshore between Florida and New York—and serve as the northern anchor of the charted (but mast-blocked for S/V Sur La Mer) Atlantic ICW reference line.',
    approachBrief: {
      chartRef: 'NOAA #12222 / #12245 (Hampton Roads)',
      vhfWorking: 'VHF 16 / 13 (Naval/Pilot Traffic) · 68',
      tidalOrWaterNote: '2.5–3.5 ft tides with 1.5–2.5 kt currents inside Thimble Shoal Channel.',
      approachHazards: [
        'Active U.S. Navy carrier & submarine exclusion zones—monitor Security Calls on VHF 16/13.',
        'Monitor Chesapeake Bay Bridge-Tunnel traffic lanes carefully in fog or darkness.',
        'Fixed 56–65 ft bridges and 5.5–6.5 ft shoals immediately south block mast-up ICW entry.',
      ],
    },
    marinas: [
      {
        name: 'Waterside Marina (Downtown Norfolk)',
        maxDraftFt: 14,
        maxLoaFt: 120,
        vhfChannel: 'VHF 68',
        fuelDock: false,
        haulOutOrCrane: 'Use Portsmouth / Hampton yards',
        winterStorage: 'Year-round slips',
        skipperTip: 'Protected deep concrete docks downtown; great emergency shelter if Cape Hatteras kicks up a gale.',
      },
      {
        name: 'Ocean Marine Yacht Center (Portsmouth)',
        maxDraftFt: 16,
        maxLoaFt: 200,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Full mega-yacht haul-out, rigging & fabrication',
        winterStorage: 'Protected Elizabeth River yard',
        skipperTip: 'Reliable offshore storm bailout with top diesel mechanics and rigging specialists.',
      },
    ],
    anchorages: [
      {
        name: 'Hospital Point / Portsmouth Edge',
        lat: 36.847,
        lon: -76.302,
        depthFt: 14,
        holding: 'Mud',
        shelter: 'Good except sustained N fetch',
        note: 'Classic overnight staging beside the ferry dock and Elizabeth River channel.',
      },
      {
        name: 'Little Creek Outer Cove',
        lat: 36.924,
        lon: -76.178,
        depthFt: 12,
        holding: 'Sand / mud',
        shelter: 'Fair lee from S–SW',
        note: 'Stay well outside active amphibious base lanes.',
      },
    ],
    airport: {
      iataCode: 'ORF',
      airportName: 'Norfolk International Airport',
      transferMinutes: '20 min rideshare to Waterside Marina',
      crewSwapNote: 'Direct hubs to ATL, CLT, ORD, NYC, and Florida.',
    },
    provisioningAndShoreside: {
      groceries: 'Harris Teeter Downtown & Fresh Market in Ghent.',
      chandlery: 'West Marine Norfolk & extensive commercial shipyard suppliers.',
      sundownerSpot: 'Ghent waterfront pubs or cockpit hook overlooking Elizabeth River.',
      layoverSuitability: 'Reliable coastal refuge between Hatteras and New York.',
    },
  },
  {
    nodeId: 'new-york-harbor',
    regionLabel: 'New York Bight · Hudson River Entrance',
    tagline: 'Unforgettable Statue of Liberty arrival and launchpad for the Hudson–Erie route',
    overview:
      'Approaching Ambrose Channel beneath the Verrazzano-Narrows Bridge (228 ft clearance) drops a deep-draft yacht directly beside Ellis Island and Manhattan. For the mast-down shortcut to Toronto (1,468 NM from Miami), New York Harbor is where you trade offshore swell for the tidal Hudson River north to Catskill.',
    approachBrief: {
      chartRef: 'NOAA #12327 / #12334 (New York Harbor)',
      vhfWorking: 'VHF 11 / 12 / 14 (NY Vessel Traffic) · 68',
      tidalOrWaterNote: '4.5–5.5 ft tides; Hudson current reverses 2–3 kts—ride the flood north past Manhattan toward the Tappan Zee.',
      approachHazards: [
        'Relentless Staten Island ferries, fast commuter catamarans, tugs, and cruise liners creating steep confused wake.',
        'Strict security zones around Liberty/Ellis Islands and Cruise Ship terminals.',
        'East River Hell Gate is unnecessary for the Hudson route—stay west in the wide deep Hudson.',
      ],
    },
    marinas: [
      {
        name: 'Liberty Landing Marina (Jersey City, NJ)',
        maxDraftFt: 14,
        maxLoaFt: 180,
        vhfChannel: 'VHF 72',
        fuelDock: true,
        haulOutOrCrane: 'Travelift & yard support',
        winterStorage: 'Full protected winter yard',
        skipperTip: 'Premier harbor staging for Hudson departures with unbeatable Statue of Liberty & Manhattan views and high-speed ferry to Wall Street.',
      },
      {
        name: 'Chelsea Piers / Surfside / Great Kills Backup',
        maxDraftFt: 12,
        maxLoaFt: 120,
        vhfChannel: 'VHF 68',
        fuelDock: false,
        haulOutOrCrane: 'None in Manhattan piers',
        winterStorage: 'Transient summer only',
        skipperTip: 'Use Liberty Landing for calmer night sleep and diesel top-up; avoid bumpy Manhattan pier wakes on a 49-footer.',
      },
    ],
    anchorages: [
      {
        name: 'Liberty State Park Anchorage (South of Ellis Island)',
        lat: 40.6955,
        lon: -74.0415,
        depthFt: 14,
        holding: 'Mud / clay',
        shelter: 'Exposed to ferry wake; good holding',
        note: 'Strictly respect marked anchorage polygon and keep anchor light blindingly bright.',
      },
      {
        name: 'Sandy Hook — Horseshoe Cove (Pre-Entry Wait)',
        lat: 40.443,
        lon: -73.998,
        depthFt: 12,
        holding: 'Sand / mud',
        shelter: 'Good from E–SE–S',
        note: 'Calm free overnight wait just inside Ambrose before catching morning flood tide into the harbor.',
      },
    ],
    airport: {
      iataCode: 'EWR',
      airportName: 'Newark Liberty International (alt: JFK / LGA)',
      transferMinutes: '18–25 min taxi to Liberty Landing Marina',
      crewSwapNote: 'Fastest global airport connection on the U.S. East Coast.',
    },
    provisioningAndShoreside: {
      groceries: 'ShopRite & Whole Foods Jersey City right beside PATH train.',
      chandlery: 'Marine chandleries at Great Kills & Port Washington; full diesel dock at Liberty Landing.',
      sundownerSpot: 'Liberty House lawn looking across at Lower Manhattan at golden hour.',
      layoverSuitability: 'Dramatic 2–4 night city stop & Hudson timing gate (May–Oct).',
    },
  },
  {
    nodeId: 'catskill-albany',
    regionLabel: 'Upper Hudson River · New York Canals Gate',
    tagline: 'Heavy-crane mast-unstepping hub before Waterford\'s 21 ft Erie–Oswego bridges',
    overview:
      'Catskill Creek and Albany/Waterford are the critical inflection point on the 1,468 NM Florida → Toronto mast-down route (Voyage B2). Here a heavy crane unsteps S/V Sur La Mer\'s 64\'6" in-mast furling spar onto deck cradles (~10.5 ft overhang advisory—or flatbed-trucks it directly to Oswego Marina) before entering the 30 free locks of the Erie & Oswego Canals.',
    approachBrief: {
      chartRef: 'NOAA #12348 (Hudson River — Catskill to Troy)',
      vhfWorking: 'VHF 16 / 13 (Troy Federal Lock & Canal Bridges) · 68',
      tidalOrWaterNote:
        'Tidal river extends all the way to Troy Federal Lock (3–4 ft range). Carry clean freshwater-cooled engine prep prior to entering canal pools.',
      approachHazards: [
        'Low floating tree trunks and submerged logs after heavy Catskill/Adirondack rainfall.',
        '21 ft fixed bridge ceilings begin immediately north of Waterford Flight—zero unstepped-mast errors permitted.',
        'Confirm ~10.5 ft deck overhang or arrange specialized flatbed spar transport (Catskill → Oswego) before unstepping.',
      ],
    },
    marinas: [
      {
        name: 'Hop-O-Nose Marine (Catskill Creek)',
        maxDraftFt: 10,
        maxLoaFt: 70,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Heavy mast-stepping crane & rigging crew',
        winterStorage: 'Full protected freshwater yard',
        skipperTip: 'Premier Hudson River mast-unstepping yard; experienced crews handle tall in-mast furling spars and cradle fabrication.',
      },
      {
        name: 'Castleton Boat Club / Albany Yacht Club',
        maxDraftFt: 9.5,
        maxLoaFt: 60,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Mast crane (confirm boom height for 64\'6" spar)',
        winterStorage: 'Club yard options',
        skipperTip: 'Solid staging stop immediately south of Troy Federal Lock; check exact river depth against 7\'1" keel.',
      },
    ],
    anchorages: [
      {
        name: 'Catskill Outer Creek Lee / Coxsackie Backup',
        lat: 42.212,
        lon: -73.848,
        depthFt: 14,
        holding: 'Mud / silt',
        shelter: 'Fair lee from W–NW; barge wake',
        note: 'Short staging anchorage outside the deep-draft barge channel; stay well lit at night.',
      },
      {
        name: 'Waterford Town Wall (Free Canal Staging)',
        lat: 42.7875,
        lon: -73.679,
        depthFt: 12,
        holding: 'Concrete seawall',
        shelter: 'Excellent calm freshwater',
        note: 'Historic free staging wall just above Troy Lock with power/water before entering Lock E-2.',
      },
    ],
    airport: {
      iataCode: 'ALB',
      airportName: 'Albany International Airport',
      transferMinutes: '25–45 min drive to Albany / Catskill yards',
      crewSwapNote: 'Bring shore friends for lock-wall line handling through the dramatic Waterford Flight.',
    },
    provisioningAndShoreside: {
      groceries: 'Price Chopper & Hannaford in Catskill / Waterford.',
      chandlery: 'Hop-O-Nose chandlery & Albany marine mechanics; pick up extra heavy flat-board fender protection.',
      sundownerSpot: 'Waterford Welcome Center dock or Catskill Main Street brick pubs.',
      layoverSuitability: 'Purpose-built 3–5 day mast-unstepping & canal-prep yard stop (May 15–Oct 14).',
    },
  },
  {
    nodeId: 'oswego-ny',
    regionLabel: 'Lake Ontario (NOAA: Lake America) · New York',
    tagline: 'Oswego Canal exit & restepping crane hub for the 120 NM Lake Ontario sprint',
    overview:
      'Descending Lock O-8 brings boats back into open Lake Ontario (NOAA: Lake America) at Oswego, New York. Here Oswego Marina\'s heavy crane reunites S/V Sur La Mer with her 64\'6" spar—either carried on deck cradles or delivered by flatbed truck from Catskill—setting up a crisp 120 NM freshwater sail straight to Toronto.',
    approachBrief: {
      chartRef: 'NOAA #14813 (Oswego Harbor) · Coast Pilot 6',
      vhfWorking: 'VHF 16 / 13 (Lock O-8) · 68 (Oswego Marina)',
      tidalOrWaterNote:
        'Freshwater (zero tide). Budget ~0.15–0.20 ft sinkage; outer harbor breakwaters protect against heavy NW Lake Ontario fetch.',
      approachHazards: [
        'Sharp NW wave steepening inside the outer breakwater gap during late-season fronts.',
        'Lock O-8 outlet current when river discharge runs high in May.',
        'Inspect turnbuckles, spreader pins, and in-mast furler tension thoroughly after crane restepping.',
      ],
    },
    marinas: [
      {
        name: 'Oswego Marina (Directly Below Lock O-8)',
        maxDraftFt: 12,
        maxLoaFt: 85,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Heavy travelift & mast-restepping crane',
        winterStorage: 'Full protected indoor/outdoor storage',
        skipperTip: 'Book crane slot 1–2 weeks prior to arrival; seamless rendezvous point if trucking the mast across New York.',
      },
      {
        name: 'Wright\'s Landing Marina (City Basin)',
        maxDraftFt: 10,
        maxLoaFt: 65,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Coordinate crane at Oswego Marina',
        winterStorage: 'Seasonal slips',
        skipperTip: 'Convenient sheltered backup slip near historic Fort Ontario and restaurants.',
      },
    ],
    anchorages: [
      {
        name: 'Oswego Outer Breakwater Lee (Calm Only)',
        lat: 43.468,
        lon: -76.519,
        depthFt: 16,
        holding: 'Sand / rock',
        shelter: 'Poor in N–NW winds',
        note: 'Take a slip at Oswego Marina for safe restepping and overnight rest.',
      },
      {
        name: 'Fair Haven / Little Sodus Bay (15 NM West Backup)',
        lat: 43.336,
        lon: -76.706,
        depthFt: 12,
        holding: 'Mud / sand',
        shelter: 'Excellent all-weather landlocked bay',
        note: 'Quiet park-lined backup stop on the southern Lake Ontario shore if weather holds you off Toronto.',
      },
    ],
    airport: {
      iataCode: 'SYR',
      airportName: 'Syracuse Hancock International Airport',
      transferMinutes: '45 min straight down I-481 / NY-481',
      crewSwapNote: 'Simple crew swap after canal transit before hoisting sails for Toronto.',
    },
    provisioningAndShoreside: {
      groceries: 'Price Chopper & Oswego Farmers\' Market within 10 min rideshare.',
      chandlery: 'Oswego Marina supply shop; verify rig pins/cotter rings before restepping.',
      sundownerSpot: 'West Pierhead Lighthouse sunset walk overlooking Lake Ontario.',
      layoverSuitability: '2–4 day mast-restepping & weather-window hub (May–Oct).',
    },
  },

  // ── WESTBOUND ATLANTIC & CARIBBEAN LAYOVER HUBS (5) ────────────────────────
  {
    nodeId: 'las-palmas-canaries',
    regionLabel: 'Macaronesia · Canary Islands, Spain',
    tagline: 'Europe\'s legendary NE Trade-Wind launch hub for westbound transatlantic crossings',
    overview:
      '700 NM southwest of Gibraltar, Muelle Deportivo de Las Palmas is where the world\'s cruising fleet provisions, tunes rigs, and waits for the late-November trade winds before setting sail on the 2,750 NM sleigh ride to St. Lucia. Expect unmatched marine services, chandleries, and cosmopolitan offshore camaraderie.',
    approachBrief: {
      chartRef: 'BA #1856 / #1869 (Las Palmas de Gran Canaria)',
      vhfWorking: 'VHF 16 / 12 (Las Palmas Port Control) · 09 (Muelle Deportivo)',
      tidalOrWaterNote: 'Semi-diurnal 6–9 ft tides inside deep concrete breakwater; zero bar hazards.',
      approachHazards: [
        'Heavy commercial container ships and high-speed inter-island ferries across the outer harbor.',
        'Acceleration-zone wind gusts (25–35 kts) wrapping off Gran Canaria\'s volcanic eastern cliffs.',
        'Busy November ARC rally window—reserve slips well in advance or stage in nearby Lanzarote/Tenerife.',
      ],
    },
    marinas: [
      {
        name: 'Muelle Deportivo de Las Palmas',
        maxDraftFt: 16,
        maxLoaFt: 150,
        vhfChannel: 'VHF 09',
        fuelDock: true,
        haulOutOrCrane: 'Full travelift, riggers, sail lofts & stainless welders',
        winterStorage: 'Year-round slips (Schengen counts here)',
        skipperTip: 'The premier transatlantic launchpad on Earth—get standing rigging tuned, spares stocked, and hydrogenerator checked before casting off.',
      },
      {
        name: 'Puerto de Mogán / Pasito Blanco (South Coast Staging)',
        maxDraftFt: 13,
        maxLoaFt: 110,
        vhfChannel: 'VHF 09',
        fuelDock: true,
        haulOutOrCrane: 'Travelift at Pasito Blanco',
        winterStorage: 'Good quiet alternative',
        skipperTip: 'Sunny calmer leeward backup when northern trade swell hammers Gran Canaria.',
      },
    ],
    anchorages: [
      {
        name: 'Bahía de Las Palmas (Outside Muelle Deportivo)',
        lat: 28.126,
        lon: -15.415,
        depthFt: 28,
        holding: 'Sand / dark mud',
        shelter: 'Fair lee from W–NW; rolling swell',
        note: 'Classic overflow staging anchorage outside the marina wall during peak November ARC weeks.',
      },
      {
        name: 'Puerto de Maspalomas / Pasito Lee',
        lat: 27.742,
        lon: -15.612,
        depthFt: 24,
        holding: 'Sand',
        shelter: 'Good calm lee off southern dunes',
        note: 'First peaceful night hook once leaving Las Palmas bound southwest toward Cape Verde trades.',
      },
    ],
    airport: {
      iataCode: 'LPA',
      airportName: 'Gran Canaria Airport',
      transferMinutes: '25 min taxi straight down GC-1',
      crewSwapNote: 'Direct European hubs daily; prime spot to fly in dedicated offshore crossing crew.',
    },
    provisioningAndShoreside: {
      groceries: 'HiperDino, Carrefour & Mercado del Puerto (great vacuum-packed Spanish meats & cheeses).',
      chandlery: 'Rolnautic, Marine Parts Las Palmas & top-tier offshore sail/rigging lofts.',
      sundownerSpot: 'Sailor\'s Bar boardwalk or tapas alleys in historic Vegueta.',
      layoverSuitability: 'World-class provisioning & prep stop (remember Spain is inside Schengen 90/180 clock).',
    },
  },
  {
    nodeId: 'st-lucia',
    regionLabel: 'Windward Islands · Eastern Caribbean',
    tagline: 'Joyful trade-wind landfall after the 2,750 NM Atlantic crossing',
    overview:
      'IGY Rodney Bay Marina greets westbound crews with rum punches, SailClear customs, full haul-out yards, and fresh tropical provisioning. After 18–22 days surfing NE trades from the Canaries, Rodney Bay is where salt is rinsed off, gear is inspected, and the northward hop through Antigua to winter layover begins.',
    approachBrief: {
      chartRef: 'BA #499 / Imray A241 (Rodney Bay, St. Lucia)',
      vhfWorking: 'VHF 16 / 72 (Rodney Bay Marina)',
      tidalOrWaterNote: 'Micro-tidal (1–1.5 ft). Wide dredged lagoon entrance marked cleanly by red/green lights.',
      approachHazards: [
        'Stiff NE squalls accelerating over Pigeon Island headland on the lagoon approach.',
        'Keep strict clearance inside dredged channel markers (sandbar flanks edge quickly).',
        'Observe unlit coastal fish traps and inter-island ferries between Martinique and St. Lucia.',
      ],
    },
    marinas: [
      {
        name: 'IGY Rodney Bay Marina',
        maxDraftFt: 14,
        maxLoaFt: 285,
        vhfChannel: 'VHF 72',
        fuelDock: true,
        haulOutOrCrane: '75-ton travelift, mast work & full chandlery',
        winterStorage: 'Year-round hurricane tie-down options',
        skipperTip: 'On-site customs office makes arrival effortless; great repair stop right after a 2,750 NM passage.',
      },
      {
        name: 'Marigot Bay Resort & Marina (Scenic South Backup)',
        maxDraftFt: 14,
        maxLoaFt: 250,
        vhfChannel: 'VHF 16 / 09',
        fuelDock: true,
        haulOutOrCrane: 'Use Rodney Bay',
        winterStorage: 'Hurricane hole protection',
        skipperTip: 'Dramatic palm-rimmed inner lagoon ~9 NM south of Rodney Bay for quiet recovery nights.',
      },
    ],
    anchorages: [
      {
        name: 'Rodney Bay Outer Anchorage (Off Reduit Beach)',
        lat: 14.075,
        lon: -60.962,
        depthFt: 18,
        holding: 'White sand',
        shelter: 'Good from E–NE; occasional W swell',
        note: 'Classic turquoise Atlantic-crossing finish-line anchorage with easy dinghy access into marina.',
      },
      {
        name: 'Pitons Bay (Soufrière Moorings)',
        lat: 13.841,
        lon: -61.069,
        depthFt: 25,
        holding: 'Park mooring ball (no anchoring)',
        shelter: 'Steep cliffs; watch downburst gusts',
        note: 'Iconic volcanic twin-peak moorage via Marine Management Area rangers.',
      },
    ],
    airport: {
      iataCode: 'UVF',
      airportName: 'Hewanorra International (alt: SLU George F.L. Charles)',
      transferMinutes: '1h 15m from UVF · 15 min from SLU',
      crewSwapNote: 'Direct flights to Miami, New York, Toronto, and London Gatwick.',
    },
    provisioningAndShoreside: {
      groceries: 'Massy Stores right outside marina gate & Castries produce market.',
      chandlery: 'Island Water World branch & specialized riggers/sailmakers on-yard.',
      sundownerSpot: 'Boardwalk bars at Rodney Bay Marina or Pigeon Island headland.',
      layoverSuitability: 'Great post-crossing rest & repair hub; north to Antigua/St. Martin positions you best for May Bermuda launch.',
    },
  },
  {
    nodeId: 'antigua',
    regionLabel: 'Leeward Islands · Eastern Caribbean',
    tagline: 'Georgian naval bastion, premier winter layover, and superyacht rigging capital',
    overview:
      'English Harbour, Falmouth Harbour, and Jolly Harbour form the classic heart of Eastern Caribbean winter yachting. With deep sheltered basins, world-class spar and sail craftsmen, and lively cruising culture from December through April, Antigua excels as a multi-month winter layover hub before heading north to Bermuda and Halifax in May.',
    approachBrief: {
      chartRef: 'Imray A231 / BA #2065 (Antigua — English & Falmouth Harbours)',
      vhfWorking: 'VHF 16 / 68 (Nelson\'s Dockyard & Falmouth)',
      tidalOrWaterNote: 'Micro-tidal (1–1.5 ft). Deep reef-free entrances into both English and Falmouth Harbours.',
      approachHazards: [
        'Keep strict clearance off Horse Shoe Reef & Curtain Bluff shoals outside Falmouth.',
        'Busy charter regatta traffic during Antigua Sailing Week (late April) and Classic Yacht Regatta.',
        'Watch dense superyacht stern-to moorings in Falmouth Harbour.',
      ],
    },
    marinas: [
      {
        name: 'Falmouth Harbour Marina',
        maxDraftFt: 20,
        maxLoaFt: 330,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Local crane/yards in Jolly Harbour & Slipway',
        winterStorage: 'Premier winter cruising berth',
        skipperTip: 'Deep protected Mediterranean-style stern-to berths steps from the best sail lofts and riggers in the Caribbean.',
      },
      {
        name: 'Nelson\'s Dockyard Marina (English Harbour)',
        maxDraftFt: 16,
        maxLoaFt: 180,
        vhfChannel: 'VHF 68',
        fuelDock: false,
        haulOutOrCrane: 'Antigua Slipway nearby',
        winterStorage: 'UNESCO historic winter harbor',
        skipperTip: 'Unforgettable stone-walled anchorage surrounded by restored 18th-century naval dockyard buildings.',
      },
      {
        name: 'Jolly Harbour Marina (West Coast)',
        maxDraftFt: 12,
        maxLoaFt: 150,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: '75-ton travelift & hurricane dry-storage cradles',
        winterStorage: 'Top long-term dry storage in Leewards',
        skipperTip: 'Best practical long-term layover & haul-out base with full grocery store right off the dock.',
      },
    ],
    anchorages: [
      {
        name: 'Freeman\'s Bay (English Harbour)',
        lat: 17.004,
        lon: -61.763,
        depthFt: 16,
        holding: 'Mud / sand',
        shelter: 'Excellent all-round trade-wind shelter',
        note: 'Classic winter base right inside the entrance fortifications; quick dinghy ride to Dockyard customs.',
      },
      {
        name: 'Deep Bay (Northwest Coast)',
        lat: 17.131,
        lon: -61.889,
        depthFt: 14,
        holding: 'Sand',
        shelter: 'Good from E–SE; gentle lee',
        note: 'Peaceful sandy cove near shipwreck snorkel when heading north toward St. Martin.',
      },
    ],
    airport: {
      iataCode: 'ANU',
      airportName: 'V.C. Bird International Airport',
      transferMinutes: '30 min taxi to English / Falmouth Harbours',
      crewSwapNote: 'Direct flights to Miami, New York, Toronto, and London.',
    },
    provisioningAndShoreside: {
      groceries: 'Epicurean Fine Foods & Covent Garden market in Jolly Harbour / Falmouth.',
      chandlery: 'Budget Marine Antigua, Island Water World & Seagull/North Sails lofts.',
      sundownerSpot: 'Shirley Heights Sunday Lookout or Copper and Lumber Store courtyard.',
      layoverSuitability: 'Top-tier Dec–May winter layover hub (alternative to St. Martin on Voyage C).',
    },
  },
  {
    nodeId: 'st-martin',
    regionLabel: 'Leeward Islands · Dual-Nation (MF / SX)',
    tagline: 'Primary Voyage C winter layover hub—duty-free parts, SXM flights & direct Bermuda launch',
    overview:
      'St. Martin / Sint Maarten is the recommended default winter layover hub for Gibraltar → Toronto (6,600 NM). Its unique dual French/Dutch lagoon combines duty-free chandleries, world-class provisioning, international flights via SXM, and a direct 865 NM northbound jump-off to Bermuda in late May—resolving the Atlantic-to-Great-Lakes seasonal paradox cleanly.',
    approachBrief: {
      chartRef: 'Imray A23 / BA #2038 (St. Martin / Simpson Bay)',
      vhfWorking: 'VHF 16 / 12 (Simpson Bay Bridge Control) · 68',
      tidalOrWaterNote:
        'Micro-tidal (1 ft). Simpson Bay Bridge opens on scheduled daylight windows (width 55 ft, 13–14 ft dredged channel).',
      approachHazards: [
        'Strict bridge-opening times & holding depth at Simpson Bay Lagoon entrance (verify dredged shoals).',
        'Busy charter-catamaran, superyacht, and dinghy wakes in Simpson Bay & Marigot Bay.',
        'Keep strict clearance off Proselyte Reef & Anguilla Channel ferries departing north.',
      ],
    },
    marinas: [
      {
        name: 'Isle de Sol / Yacht Club at Isle de Sol (Lagoon)',
        maxDraftFt: 16,
        maxLoaFt: 300,
        vhfChannel: 'VHF 74',
        fuelDock: true,
        haulOutOrCrane: 'FKG Rigging & Bobby\'s Marina heavy haul-out nearby',
        winterStorage: 'Premier sheltered lagoon winter slips',
        skipperTip: 'Protected zero-surge lagoon moorage with effortless access to duty-free marine workshops.',
      },
      {
        name: 'Marina Fort Louis (Marigot — French Side)',
        maxDraftFt: 11.5,
        maxLoaFt: 260,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Coordinate FKG / Time Out yard',
        winterStorage: 'Year-round slips outside bridge',
        skipperTip: 'Skip the bridge schedule altogether and step ashore directly into French bakeries and customs.',
      },
    ],
    anchorages: [
      {
        name: 'Marigot Bay (French Side Outer)',
        lat: 18.0715,
        lon: -63.095,
        depthFt: 16,
        holding: 'Sand / mud',
        shelter: 'Good from E–NE; watch winter N swell',
        note: 'Classic winter cruiser anchorage; check cleared wrecks on chart before setting hook.',
      },
      {
        name: 'Simpson Bay Lagoon (Inner)',
        lat: 18.046,
        lon: -63.092,
        depthFt: 13,
        holding: 'Mud / sand',
        shelter: 'Bombproof flat-water winter basin',
        note: 'Requires transiting Simpson Bay Bridge; unbeatable calm for extended boat-leave.',
      },
    ],
    airport: {
      iataCode: 'SXM',
      airportName: 'Princess Juliana International Airport',
      transferMinutes: '10–15 min taxi to Simpson Bay · 20 min to Marigot',
      crewSwapNote: 'Direct flights to Miami, New York, Toronto, Montreal, Paris & Amsterdam—best crew hub in the Leewards.',
    },
    provisioningAndShoreside: {
      groceries: 'Super U (French side) & Carrefour Market (Dutch side) — best food/wine provisioning in the Caribbean.',
      chandlery: 'Budget Marine flagship (largest in Eastern Caribbean), Island Water World & FKG Rigging.',
      sundownerSpot: 'Sunset Beach Bar / Maho approaches or Lagoonies terrace in Cole Bay.',
      layoverSuitability:
        'Primary Voyage C Dec–May winter layover (120–160d), resuming May 15–Jun 1 for Bermuda → Halifax → Seaway.',
    },
  },
  {
    nodeId: 'nassau-bahamas',
    regionLabel: 'New Providence · Bahamas',
    tagline: 'Protected winter hub & 160 NM springboard into the Miami Gulf Stream',
    overview:
      'Nassau anchors the alternate Voyage C layover route (7,345 NM via St. Martin → Nassau → Miami → Halifax → Seaway) and offers easy US crew rotations, full marine fuel/parts, and a straight 160 NM hop across the Great Bahama Bank and Gulf Stream into South Florida.',
    approachBrief: {
      chartRef: 'Explorer Chartbook Near Bahamas · BA #1452 (Nassau)',
      vhfWorking: 'VHF 16 / 09 (Nassau Harbour Control) · 68',
      tidalOrWaterNote:
        '2.5–3.5 ft tides; brisk 1.5–2.5 kt currents inside Nassau Harbour channel.',
      approachHazards: [
        'Low Paradise Island Bridges (70 ft eastern span)—confirm operational masthead 67\'0" + tide before running under; use western harbour entrance cleanly.',
        'Massive cruise-ship traffic turning inside Prince George Wharf.',
        'NW cold-front swell rolls through the outer Nassau bar—wait for settled easterlies.',
      ],
    },
    marinas: [
      {
        name: 'Nassau Yacht Haven',
        maxDraftFt: 12,
        maxLoaFt: 150,
        vhfChannel: 'VHF 68',
        fuelDock: true,
        haulOutOrCrane: 'Local mobile mechanics & sail repair',
        winterStorage: 'Good protected winter slips',
        skipperTip: 'Well-established cruising hub right across from Paradise Island with easy customs clearance.',
      },
      {
        name: 'Bay Street Marina / Atlantis Marina',
        maxDraftFt: 14,
        maxLoaFt: 240,
        vhfChannel: 'VHF 68 / 16',
        fuelDock: true,
        haulOutOrCrane: 'Use Harbour Central / local yard',
        winterStorage: 'Year-round concrete slips',
        skipperTip: 'Bombproof surge-free deep slips for extended crew departures.',
      },
    ],
    anchorages: [
      {
        name: 'East Bay / Off Athol Island (Fair Weather)',
        lat: 25.078,
        lon: -77.278,
        depthFt: 12,
        holding: 'White sand',
        shelter: 'Fair lee from S–E; watch N cold fronts',
        note: 'Clear Bahamian turquoise hook outside busy cruise lanes.',
      },
      {
        name: 'Nassau Harbour East (West of Bridge)',
        lat: 25.079,
        lon: -77.318,
        depthFt: 11,
        holding: 'Sand / rock (check carefully)',
        shelter: 'Fair in easterlies',
        note: 'Heavy current and charter wakes—prefer a marina slip for multi-week layover.',
      },
    ],
    airport: {
      iataCode: 'NAS',
      airportName: 'Lynden Pindling International Airport',
      transferMinutes: '25–30 min taxi to downtown marinas',
      crewSwapNote: 'Nonstop flights to Miami (50m), Toronto, NYC, and London; US Preclearance on return.',
    },
    provisioningAndShoreside: {
      groceries: 'Super Value & Fresh Market Harbour Bay right beside Yacht Haven.',
      chandlery: 'Light Marine & Harbour Central marine supplies; major parts flown from Fort Lauderdale.',
      sundownerSpot: 'Montagu Beach or Poop Deck overlooking the harbour channel.',
      layoverSuitability: 'Strong Dec–Apr staging & winter base before the 160 NM hop to Miami.',
    },
  },
];

export const NETWORK_PORT_DOSSIER_MAP: ReadonlyMap<string, NetworkPortDossier> =
  new Map(NETWORK_PORT_DOSSIERS.map((d) => [d.nodeId, d]));

export const NETWORK_DOSSIER_NODE_IDS: readonly string[] =
  NETWORK_PORT_DOSSIERS.map((d) => d.nodeId);

export function getNetworkPortDossier(
  nodeId: string
): NetworkPortDossier | undefined {
  if (typeof nodeId !== 'string' || nodeId.length === 0) {
    return undefined;
  }
  return NETWORK_PORT_DOSSIER_MAP.get(nodeId);
}

export function isNetworkDossierNodeId(nodeId: string): boolean {
  return (
    NETWORK_PORT_DOSSIER_MAP.has(nodeId) && NAV_NODE_MAP.has(nodeId)
  );
}
