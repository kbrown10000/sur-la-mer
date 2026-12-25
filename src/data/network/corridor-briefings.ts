import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';

export interface CorridorTacticalBriefing {
  edgeId: string;
  tacticalSummary: string;
  reverseTacticalSummary?: string;
  watchoutHazards: string[];
  bailoutHarbors: string[];
  vhfChannels: string;
  fuelStrategy: string;
}

const BRIEFING_ENTRIES: readonly CorridorTacticalBriefing[] = [
  // ── Gulf & Florida (5) ───────────────────────────────────────────────────────
  {
    edgeId: 'panama-to-key-west',
    tacticalSummary:
      'Exit Shelter Bay on the dry-season NE trades across the western Caribbean, threading the Yucatán Channel east of Cozumel to stay in the 1.5–2.5 kt northward Yucatán Current toward Key West.',
    reverseTacticalSummary:
      'Stay close to western Cuba / Banco Chinchorro to dodge the strongest north-setting Yucatán Current; expect a brisk beat against ENE trades.',
    watchoutHazards: [
      'Steep wind-against-current chop in the Yucatán Channel during winter cold fronts ("nortes").',
      'Heavy container ship lanes approaching both Cristóbal and Key West Main Ship Channel.',
      'Reef edges along Misteriosa Bank, Serranilla, and Chinchorro.',
    ],
    bailoutHarbors: ['San Andrés Island', 'George Town (Grand Cayman)', 'Cozumel / Isla Mujeres'],
    vhfChannels: 'VHF 16 · 12 (Cristóbal Pilots) · 13 (Key West Ship Channel)',
    fuelStrategy:
      'Top off diesel 100% plus 120 L deck jerry cans at Shelter Bay; Cayman is midway refuge (~580 NM) if motoring through light doldrums.',
  },
  {
    edgeId: 'key-west-to-miami',
    tacticalSummary:
      'Step outside the reef line into the Florida Current / Gulf Stream axis (~15–20 NM off the Keys) for a free 1.5–3 kt northbound boost into Government Cut.',
    reverseTacticalSummary:
      'Stay tight inside Hawk Channel (8–11 ft controlling depth — watch carefully on 7\'1" keel) or tuck inside the reef line to escape the 2–3 kt north-flowing Florida Current.',
    watchoutHazards: [
      'Unlit lobster/crab pot floats across Hawk Channel and the reef edge.',
      'Do NOT veer inside Biscayne Bay north of Miami: Julia Tuttle fixed bridge (56 ft) blocks a 67\'0" op. mast.',
      'Sharp breaking seas inside the Stream whenever a winter norther blows south.',
    ],
    bailoutHarbors: ['Marathon (Boot Key Harbor)', 'Rodriguez Key / Key Largo', 'No Name Harbor (Key Biscayne)'],
    vhfChannels: 'VHF 16 · 68 · 13 (Miami Pilots / Government Cut)',
    fuelStrategy: 'Short 142 NM coastal jump; depart Key West topped off and top off again at Miami Beach Marina.',
  },
  {
    edgeId: 'key-west-to-tampa',
    tacticalSummary:
      'Set a rhumb-line passage north-northwest across the wide Gulf of Mexico (NOAA: Gulf of America) shelf well clear of the Everglades shoals, lining up cleanly on the Egmont Key shipping range.',
    reverseTacticalSummary:
      'Wait for a post-frontal NW–N breeze to ride swiftly south toward Key West\'s Northwest Channel.',
    watchoutHazards: [
      'Extensive unlit stone-crab trap arrays out to 20 NM off Southwest Florida.',
      'Rapid thunderstorm squall lines in late spring / early summer.',
      'Gentle shelving banks make night landfalls south of Egmont Key tricky without GPS/radar.',
    ],
    bailoutHarbors: ['Naples (Gordon Pass — check depth)', 'Ft. Myers Beach / Sanibel', 'Sarasota (Big Pass alternate)'],
    vhfChannels: 'VHF 16 · 12 (Tampa Pilots) · 68',
    fuelStrategy: 'Easy 220 NM range inside S/V Sur La Mer\'s 515 NM calm-water diesel envelope; fuel at Stock Island and St. Pete.',
  },
  {
    edgeId: 'tampa-to-mobile',
    tacticalSummary:
      'Stand well off Florida\'s Big Bend grass flats on a sweeping offshore arc across the northeast Gulf toward Mobile Pass, timing landfall before afternoon sea-breeze storms.',
    reverseTacticalSummary:
      'Ride northwesterly winter cold-front backs south across the Gulf; stay outside 10 fathoms past Apalachicola.',
    watchoutHazards: [
      'Active Gulf military test warning areas off Eglin AFB / Panama City — verify Notices to Mariners.',
      'Oil/gas supply vessel lanes and unlit platforms approaching Alabama waters.',
      'Winter northers can blow 2+ ft of water out of shallow Mobile Bay approaches.',
    ],
    bailoutHarbors: ['Carrabelle / Apalachicola', 'Panama City (St. Andrew Bay)', 'Pensacola Pass (deep water)'],
    vhfChannels: 'VHF 16 · 14 (Mobile Pilots) · 68',
    fuelStrategy: '355 NM offshore leg leaves safe reserve, though Pensacola Pass makes a clean deep-water fuel bailout.',
  },
  {
    edgeId: 'panama-to-mobile',
    tacticalSummary:
      'Long diagonal Gulf trunk straight from Colón through the Yucatán Channel and across the central Gulf of Mexico (NOAA: Gulf of America) directly to Mobile Pass for Great Loop mast unstepping.',
    reverseTacticalSummary:
      'Pick a clean northerly post-frontal window south from Mobile, curving west of Cuba inside calm lee waters before crossing the western Caribbean.',
    watchoutHazards: [
      'Sustained 1,343 NM endurance passage — double-check Racor filters and deck jerry cans.',
      'Dense offshore oil platforms & flare rigs across the northern Gulf south of Mobile/Mississippi Delta.',
      'Hurricane season (Jun–Nov) is strictly avoid across the entire western Caribbean and Gulf.',
    ],
    bailoutHarbors: ['Grand Cayman', 'Cozumel / Isla Mujeres', 'Pensacola Pass'],
    vhfChannels: 'VHF 16 · 14 (Mobile Bar Pilots)',
    fuelStrategy: 'Exceeds calm motoring range (515 NM); sail NE trades with full deck jerry cans and treat Cozumel/Cancún as midway fuel stop.',
  },

  // ── U.S. East Coast & St. Lawrence Seaway (11) ───────────────────────────────
  {
    edgeId: 'miami-to-halifax-offshore',
    tacticalSummary:
      'Prime May 5–20 departure window: slide directly into the Gulf Stream axis (+2.5–3.8 kt boost) off Florida, angle east outside Cape Hatteras, and exit the Stream south of Georges Bank to avoid Nova Scotia cold-front fog traps.',
    reverseTacticalSummary:
      'Never buck the core Gulf Stream southbound. Pass west of Georges Bank toward Newport/Norfolk or cross well east of the Stream axis south of Bermuda.',
    watchoutHazards: [
      'Steep, destructive Gulf Stream north-wall waves whenever any N–NE wind blows >15 kts against the current.',
      'Diamond Shoals (Cape Hatteras) and Nantucket Shoals demand 30–50 NM offshore buffer.',
      'Sudden dense May–June fog banks rolling in over cold 8–12°C Scotian Shelf water.',
    ],
    bailoutHarbors: ['Charleston, SC', 'Beaufort / Morehead City, NC', 'Norfolk, VA', 'Newport, RI', 'Shelburne, NS'],
    vhfChannels: 'VHF 16 · 12 (Halifax Traffic) · 13 (Ship Channels)',
    fuelStrategy:
      '1,360 NM non-stop requires full 360 L diesel (including 120 L jerry cans) plus strict wind-routing; Charleston/Beaufort/Newport provide easy bailout fuel.',
  },
  {
    edgeId: 'halifax-to-cabot-strait',
    tacticalSummary:
      'Follow the dramatic eastern Nova Scotia coast 20–30 NM off to stay in clean wind outside headlands and lobster pot strings, rounding Cape Breton into Cabot Strait on a settled SW high-pressure window.',
    reverseTacticalSummary:
      'Expect helpful SE Nova Scotia Coastal Current set; watch for fog deepening inside Chebucto Head.',
    watchoutHazards: [
      'Dense coastal advection fog — maintain continuous radar/AIS watch and foghorn discipline.',
      'Thousands of pot buoys lining the 10–25 fathom coastal shelf off Eastern Shore & Scatarie Island.',
      'Late-May residual pack ice / growlers straying south out of the Gulf.',
    ],
    bailoutHarbors: ['Sheet Harbour', 'Canso (Strait of Canso)', 'Louisbourg Harbour', 'North Sydney, NS'],
    vhfChannels: 'VHF 16 · 12 (Halifax / Sydney VTS)',
    fuelStrategy: '270 NM jump easily fits inside calm fuel range; top off at Halifax RNSYS before departing.',
  },
  {
    edgeId: 'cabot-to-tadoussac',
    tacticalSummary:
      'Arc northwest past the Magdalen Islands and round Cap Gaspé into the widening St. Lawrence Estuary. Stay vigilant for outward Gaspé Current (1–2.5 kts against you on the south shore) — tack north toward Anticosti or ride slack nearshore eddies.',
    reverseTacticalSummary:
      'Enjoy a strong downhill Gaspé Current push along the south shore toward Cabot Strait; watch short steep wind-against-tide seas off Cap-des-Rosiers.',
    watchoutHazards: [
      'Seasonal Gulf sea ice & berg fragments early May (ice-clear window opens mid-June).',
      'Right whale, blue whale, and beluga seasonal 10-kt slow-down & protection zones.',
      'Cold 4–8°C water breeds abrupt zero-visibility fog banks and hypothermia risk.',
    ],
    bailoutHarbors: ['Gaspé Harbour (bombproof bay)', 'Rimouski / Marina de Matane', 'Sept-Îles (north shore)'],
    vhfChannels: 'VHF 16 · 14 (Les Escoumins VTS) · 68',
    fuelStrategy: '430 NM with opposing Gaspé Current cuts motoring range — top off fuel at Gaspé or Matane if motoring extensively in light June air.',
  },
  {
    edgeId: 'tadoussac-to-quebec-city',
    tacticalSummary:
      'STRICT TIDAL GATE: depart Tadoussac on the early flood stream to neutralize the relentless 6–9 kt ebb rips off Île Rouge, Île aux Coudres, and Cap Maillard. Expect dramatic salt-to-freshwater mixing near 47°13\'N.',
    reverseTacticalSummary:
      'Ride the outgoing ebb downhill for blistering 11–13 kt SOG bursts—watch standing waves if any E–NE wind opposes the river discharge.',
    watchoutHazards: [
      'Peak ebb currents (-6.3 to -8.0 kts) make this 110 NM stretch physically impassable under Yanmar power alone.',
      'Whirlpools & rip lines near the North Traverse and mouth of the Saguenay River.',
      'Zero-visibility fog plus commercial bulkers sharing narrow dredged channels.',
    ],
    bailoutHarbors: ['Baie-Saint-Paul / Cap-à-l\'Aigle (deep tidal wall)', 'Berthier-sur-Mer', 'Saint-Laurent-de-l\'Île-d\'Orléans'],
    vhfChannels: 'VHF 16 · 14 (Les Escoumins) · 12 (Québec VTS)',
    fuelStrategy: 'Mandatory full diesel top-up at Tadoussac AND Québec City; never depart either end with <75% tanks.',
  },
  {
    edgeId: 'quebec-city-to-montreal',
    tacticalSummary:
      'Sustained upriver push against 2–4+ kts of permanent freshwater river outflow (increasing to 4–5 kts in St. Mary\'s Current approaching Montreal). Hop daytime stages between Québec, Trois-Rivières, and Sorel.',
    reverseTacticalSummary:
      'Fast downstream carpet ride (+2 to +4 kts) — plan daylight arrival to clear Pont Laviolette and enter Québec Bassins Louise on lock tide.',
    watchoutHazards: [
      'Effective diesel range plunges from 515 NM down to ~303 NM against sustained -2.8 kt river outflow.',
      'Narrow ship channel through Lac Saint-Pierre with massive laker/ocean-freighter wakes.',
      'Submerged floating logs after heavy spring runoff.',
    ],
    bailoutHarbors: ['Portneuf Marina', 'Trois-Rivières (essential midpoint fuel)', 'Sorel-Tracy', 'Marina de Longueuil'],
    vhfChannels: 'VHF 16 · 12 (Québec / Montreal VTS) · 68',
    fuelStrategy: 'Plan a mandatory midpoint diesel stop at Trois-Rivières or Sorel before tackling St. Mary\'s Current.',
  },
  {
    edgeId: 'montreal-to-kingston-seaway',
    tacticalSummary:
      'Sole mast-up deep-draft passage into Lake Ontario: 7 MLO ship locks (5 Canadian SLSMC, 2 US GLS — Snell & Eisenhower) lifting ~224 ft total across 165 NM. Follow daily 09:00 upbound pleasure-craft schedule and keep 3+ nimble line-handlers ready.',
    reverseTacticalSummary:
      'Downbound transit through Iroquois, Eisenhower, Snell, Beauharnois, Côte Ste-Catherine, and St-Lambert on published directional hours; easier handling on descending water.',
    watchoutHazards: [
      'SLSMC 2026 pleasure-craft gap: closed May 11–14 between Pre-Open (May 8–10) and Official (May 15–Sep 7); Late Season Sep 8–Oct 18.',
      'Massive turbulent upward lock fill eddies — use 75-ft lines and board-fendered oversized bumpers.',
      'In-transit U.S. CBP clearance applies through Snell/Eisenhower locks (Massena, NY) — do not touch U.S. soil without clearing.',
    ],
    bailoutHarbors: ['Valleyfield (Beauharnois pause)', 'Cornwall / Crysler Park Marina', 'Brockville', 'Gananoque (Thousand Islands)'],
    vhfChannels: 'VHF 14 (Seaway Beauharnois / Eisenhower) · 10 / 16',
    fuelStrategy: 'Refuel at Valleyfield, Cornwall, or Brockville as needed; freshwater lakes let you conserve diesel once clear of Iroquois.',
  },
  {
    edgeId: 'kingston-to-toronto',
    tacticalSummary:
      'Pure freshwater sailing along the north shore of Lake Ontario (NOAA: Lake America) passing Prince Edward County and Cobourg — watch late-afternoon SW thermal sea breezes before ducking into Toronto\'s Eastern Gap.',
    reverseTacticalSummary:
      'Prevailing SW–W winds deliver fast downwind runs eastward toward the Thousand Islands and Kingston.',
    watchoutHazards: [
      'Steep short-period freshwater chop forms quickly in 20+ kt W–SW winds.',
      'Main Duck Island & Point Petre shoals off Prince Edward County require wide berth at night.',
      'Budget ~0.15–0.20 ft freshwater sinkage on a 7\'1" keel entering shallow harbor slips.',
    ],
    bailoutHarbors: ['Picton / Prinyer\'s Cove', 'Trenton / Belleville (Bay of Quinte)', 'Cobourg Marina', 'Port Hope / Whitby'],
    vhfChannels: 'VHF 16 · 14 (Toronto Harbour) · 68',
    fuelStrategy: '145 NM easily fits on one tank; Cobourg & Whitby offer mid-lake deep-water diesel and storm refuge.',
  },
  {
    edgeId: 'miami-to-nyc-offshore',
    tacticalSummary:
      'The fast mast-down shortcut corridor bypasses the blocked ICW entirely: ride the Gulf Stream elevator north from Government Cut past Hatteras, exiting west across the Delaware/NJ shelf into Ambrose Channel.',
    reverseTacticalSummary:
      'Angle east out of New York Harbor across the shelf to dodge the worst of the northbound Gulf Stream core.',
    watchoutHazards: [
      'Zero shelter across Hatteras Bight during surprise spring nor\'easters.',
      'Heavy Ambrose shipping lanes & wind-farm construction zones off NJ / Long Island.',
      'Steep opposing breaking waves along the Gulf Stream western wall.',
    ],
    bailoutHarbors: ['Charleston, SC', 'Beaufort / Morehead City, NC', 'Norfolk, VA', 'Cape May, NJ', 'Sandy Hook, NJ'],
    vhfChannels: 'VHF 16 · 11/12/14 (NY VTS) · 68',
    fuelStrategy: '1,050 NM offshore run requires full diesel + jerry cans; Cape May and Norfolk are effortless deep-water fuel stops.',
  },
  {
    edgeId: 'nyc-to-catskill-hudson',
    tacticalSummary:
      'Spectacular river transit past the Palisades, West Point, and Catskill Mountains. Catch the morning flood stream past Manhattan to carry 1.5–2.5 kts north for hours.',
    reverseTacticalSummary:
      'Ride the 6-hour ebb south past Tappan Zee and George Washington Bridge into Liberty Landing.',
    watchoutHazards: [
      'Commercial tugs pushing wide petroleum barges around tight bends at West Point.',
      'Semi-submerged logs & river debris following spring Catskill thaws.',
      'No fixed-bridge issue on the Hudson (Tappan Zee / Bear Mtn / Rip Van Winkle all clear 67 ft), until north of Waterford.',
    ],
    bailoutHarbors: ['Haverstraw Marina', 'Newburgh / Poughkeepsie', 'Rondout Creek (Kingston, NY)', 'Catskill Creek'],
    vhfChannels: 'VHF 16 · 13 (Bridge/Barge Working) · 68',
    fuelStrategy: '135 NM easy single-tank run; Haverstraw & Rondout offer mid-river fuel docks.',
  },
  {
    edgeId: 'catskill-to-oswego-erie-oswego',
    tacticalSummary:
      'CONDITIONAL MAST-DOWN: Unstep 64\'6" spar at Catskill (~10.5 ft overhang warning or truck to Oswego), climb Waterford Flight (E2–E6, 169 ft lift), motor Mohawk Valley pools across Oneida Lake, and descend Oswego Locks O1–O8 to Lake Ontario.',
    reverseTacticalSummary:
      'Climb Oswego Locks O8–O1 into Oneida Lake, transit Mohawk eastbound, descend Waterford Flight, and restep mast at Catskill.',
    watchoutHazards: [
      '21 ft fixed bridge ceilings north of Waterford HARD-BLOCK mast-up transit.',
      '14 ft controlling depth drops toward 11–12 ft in silted side corners — stay strictly centered between canal buoys.',
      'Open-water Oneida Lake builds nasty steep 4–6 ft chop in 20 kt W wind within 30 minutes.',
    ],
    bailoutHarbors: ['Waterford Town Wall', 'Amsterdam / Little Falls', 'Sylvan Beach (Oneida Lake)', 'Brewerton / Phoenix'],
    vhfChannels: 'VHF 13 (NYS Canal Locks E2–E23 & O1–O8) · 16',
    fuelStrategy: '100% motoring corridor (163 NM @ ~6 kts); fuel docks at Waterford, St. Johnsville, Sylvan Beach & Oswego.',
  },
  {
    edgeId: 'oswego-to-toronto',
    tacticalSummary:
      'After restepping the 64\'6" spar at Oswego Marina, enjoy a crisp 120 NM diagonal reach across central Lake Ontario (NOAA: Lake America) directly into Toronto\'s Eastern Gap.',
    reverseTacticalSummary:
      'Fast W–SW broad reach across the lake to Oswego Harbor; drop sails inside the outer breakwater gap.',
    watchoutHazards: [
      'Open 120 NM freshwater fetch with zero mid-lake islands if an unforecast front crosses.',
      'Check CBSA reporting requirements (1-888-226-7277) upon landing in Canada (Toronto Harbour).',
      'Watch overnight commercial lake freighter shipping lane running E–W mid-lake.',
    ],
    bailoutHarbors: ['Fair Haven (Little Sodus Bay)', 'Sodus Point', 'Rochester (Genesee River)', 'Port Hope / Cobourg'],
    vhfChannels: 'VHF 16 · 14 (Toronto Harbour) · 68',
    fuelStrategy: '120 NM easily cleared with ample diesel margin; top off before departing Oswego.',
  },

  // ── Audited / Blocked & Stretch Inland Corridors (8) ─────────────────────────
  {
    edgeId: 'miami-to-norfolk-icw',
    tacticalSummary:
      'BLOCKED REFERENCE ONLY for S/V Sur La Mer: 56–65 ft fixed bridges (Julia Tuttle 56 ft) and 5.5–6.5 ft shoals prohibit mast-up 7\'1" keel transit. Included solely for vessel-comparison visualization.',
    watchoutHazards: [
      'Multiple fixed bridges <67\'0" operational air draft (starting at 56 ft in Biscayne Bay).',
      'Recurring 5.5–6.5 ft silted shoals (Shallotte, Lockwoods Folly, Matanzas) cause certain grounding for 7\'1" fin keel.',
      'Zero safe mast-up alternative inside — run offshore Atlantic via Gulf Stream instead.',
    ],
    bailoutHarbors: ['Lake Worth Inlet (escape offshore)', 'St. Augustine Inlet', 'Beaufort Inlet, NC'],
    vhfChannels: 'VHF 09 / 13 (ICW Bridges) · 16',
    fuelStrategy: 'Not navigable mast-up by S/V Sur La Mer; shoal-draft 32\' comparison profile clears with caution.',
  },
  {
    edgeId: 'norfolk-to-nyc-coastal',
    tacticalSummary:
      'Coastal Mid-Atlantic Bight jump running past Ocean City, Cape May, and the Jersey Shore into Sandy Hook / Ambrose Channel.',
    reverseTacticalSummary:
      'Stay close to the beach in westerly winds to avoid steep Gulf Stream edge chop.',
    watchoutHazards: [
      'Shallow breaking sandbars at most Jersey inlets during onshore swell.',
      'Heavy tanker lanes crossing Delaware Bay and Ambrose approaches.',
      'Expanding offshore wind-turbine lease blocks east of NJ/DE.',
    ],
    bailoutHarbors: ['Ocean City, MD (caution bar)', 'Cape May, NJ (deep all-weather)', 'Manasquan / Sandy Hook, NJ'],
    vhfChannels: 'VHF 16 · 13 / 11 (NY VTS)',
    fuelStrategy: '260 NM comfortable single-tank range with Cape May perfectly centered for fuel & rest.',
  },
  {
    edgeId: 'okeechobee-waterway',
    tacticalSummary:
      'BLOCKED REFERENCE ONLY: Port Mayaca / Moore Haven / Indiantown fixed bridges cap clearance at 49 ft AND USACE Notice 2026-020 closes lock navigation Mar 1 – Jun 30, 2027.',
    watchoutHazards: [
      '49 ft fixed vertical bridge hard-blocks S/V Sur La Mer (67\'0" op. air draft) and shoal-draft comparison vessels.',
      'USACE Notice 2026-020 scheduled lock closure: 2027-03-01 through 2027-06-30.',
      'Shallow 8–10 ft project depth fluctuates lower in dry spring lake levels.',
    ],
    bailoutHarbors: ['Stuart / St. Lucie Inlet (east)', 'Ft. Myers / Sanibel (west)'],
    vhfChannels: 'VHF 13 (USACE Okeechobee Locks) · 16',
    fuelStrategy: 'Not navigable mast-up; route offshore around Key West instead.',
  },
  {
    edgeId: 'catskill-to-montreal-champlain-chambly',
    tacticalSummary:
      'BLOCKED REFERENCE ONLY: Even with mast unstepped, the Canadian Chambly Canal controls at 6.5 ft depth — physically grounding S/V Sur La Mer\'s 7\'1" fin keel.',
    watchoutHazards: [
      '6.5 ft controlling depth < 7\'1" keel draft (+ freshwater sinkage!).',
      '17 ft fixed bridge clearance on Champlain/Chambly route.',
      'Strict Parks Canada 2026 seasonal closures mid-May to mid-October.',
    ],
    bailoutHarbors: ['Burlington, VT (Lake Champlain)', 'Rouses Point, NY'],
    vhfChannels: 'VHF 13 (Champlain Locks) · 68',
    fuelStrategy: 'Hard-blocked by draft; use Erie–Oswego (14 ft) mast-down or offshore St. Lawrence Seaway mast-up.',
  },
  {
    edgeId: 'kingston-to-chicago-trent-severn',
    tacticalSummary:
      'BLOCKED REFERENCE ONLY: Trent-Severn Waterway controls at 6.0 ft depth (plus 22 ft fixed bridges & 44 locks incl. lift locks), grounding S/V Sur La Mer\'s 7\'1" keel.',
    watchoutHazards: [
      '6.0 ft controlling depth across rock-cut channels severely blocks 7\'1" deep fin keel.',
      '22 ft fixed bridges require unstepping the spar.',
      'Only viable for shoal-draft boats (<5\'6") with mast down.',
    ],
    bailoutHarbors: ['Trenton / Bay of Quinte', 'Peterborough', 'Port Severn (Georgian Bay)'],
    vhfChannels: 'VHF 68 (Parks Canada Locks) · 16',
    fuelStrategy: 'Hard-blocked by draft; use Welland Canal (26\'6" depth, 116.5 ft clearance) for deep-draft Chicago runs.',
  },
  {
    edgeId: 'mobile-to-chicago-great-loop',
    tacticalSummary:
      'CONDITIONAL MAST-DOWN (NOT RECOMMENDED): 1,550 NM upriver motoring via Tenn-Tom, Ohio, Mississippi, and Illinois Rivers against 1–3+ kt currents and ~150 locks beneath the 19\'1" Lemont RR bridge.',
    reverseTacticalSummary:
      'Downstream river ride (faster SOG) past St. Louis and Memphis, still demanding mast unstep & vigilant commercial barge watch.',
    watchoutHazards: [
      '19\'1" fixed Lemont RR bridge (Milepost 300) requires unstepping with tight deck-clearance margin.',
      '150+ locks & multi-hour commercial barge tow queues (unpredictable 2–6 day delays).',
      'Submerged wing dams, shifting siltbars, and floating tree trunks throughout the river corridor.',
    ],
    bailoutHarbors: ['Demopolis, AL', 'Florence / Pickwick, TN', 'Paducah, KY (Ohio River)', 'Alton / Grafton, IL', 'Peoria, IL'],
    vhfChannels: 'VHF 13 / 16 (USACE River Locks & Commercial Tows)',
    fuelStrategy: '100% motoring marathon (~230+ engine hours); plan fuel stops every 150–200 NM along river marinas.',
  },
  {
    edgeId: 'toronto-to-welland',
    tacticalSummary:
      'Quick 26 NM fresh-water hop southeast across western Lake Ontario straight to the Port Weller breakwaters — line up early for scheduled Welland upbound pleasure-craft days.',
    reverseTacticalSummary:
      'Short 26 NM sprint back northwest toward Toronto Harbour\'s Eastern Gap skyline.',
    watchoutHazards: [
      'Steep wind-driven chop off Port Weller piers during strong NE–NW blows.',
      'Large lakers queuing outside the canal entrance.',
      'Confirm scheduled Welland directional day (Mon/Wed/Fri/Sun upbound) before casting off.',
    ],
    bailoutHarbors: ['Port Credit', 'Port Dalhousie (2.5 NM W of Port Weller)'],
    vhfChannels: 'VHF 14 (Seaway Welland) · 16 · 68',
    fuelStrategy: 'Minimal fuel burn; top off at Toronto or Port Dalhousie prior to lock day.',
  },
  {
    edgeId: 'welland-to-chicago',
    tacticalSummary:
      '100% MAST-UP Upper Great Lakes expedition: climb 8 Welland ship locks (326 ft lift), cross shallow Lake Erie, motor up the Detroit/St. Clair Rivers, navigate NOAA deep-water lanes past Mackinac (Beaver Island Passage / west of Manitou Islands), and sweep south down Lake Michigan to Chicago.',
    reverseTacticalSummary:
      'Late-summer downwind sprint down Lake Michigan/Huron/Erie toward Port Colborne and downbound Welland lock days.',
    watchoutHazards: [
      'Lake Erie develops violent short-period breaking waves within 2 hours of a cold front.',
      'Detroit/St. Clair River carries 2–4 kt opposing currents past downtown Detroit and Sarnia.',
      'Strict island/reef clearances around Beaver, Bois Blanc, Fox, Manitou, and Cove Islands near Straits of Mackinac.',
    ],
    bailoutHarbors: ['Erie, PA', 'Put-in-Bay / Sandusky, OH', 'Port Huron / Sarnia', 'Mackinac Island', 'Charlevoix / Muskegon, MI'],
    vhfChannels: 'VHF 14 (Welland) · 12 (Detroit/St. Clair VTS) · 16 · 68',
    fuelStrategy: 'Abundant deep-water fuel docks every 60–120 NM along Lakes Erie, Huron, and Michigan.',
  },

  // ── Westbound Atlantic & Trade-Wind Corridors (11) ───────────────────────────
  {
    edgeId: 'gibraltar-to-canaries',
    tacticalSummary:
      'Time departure from Gibraltar on the westgoing coastal tidal stream along Spain (Tarifa → Cape Trafalgar) in a moderate easterly Levante, then curve past Moroccan coastal trades south-southwest toward Las Palmas.',
    reverseTacticalSummary:
      'Motor-sail closehauled north-northeast toward Cádiz/Barbate, timing incoming flood tide into Tarifa.',
    watchoutHazards: [
      '30+ kt Levante wind funneling through Tarifa creates vicious breaking seas against incoming Atlantic current.',
      'Observe GTOA <20 m shallow-contour Iberian orca protocol from Barbate past Cape Trafalgar.',
      'Unlit Moroccan fishing boats and dense TSS lanes outside the Strait.',
    ],
    bailoutHarbors: ['Barbate / Cádiz', 'Rabat / Mohammedia (fair weather)', 'Arrecife, Lanzarote (first Canary refuge)'],
    vhfChannels: 'VHF 10 / 16 (Tarifa Traffic) · 12 (Las Palmas Port Control)',
    fuelStrategy: '700 NM passage relies primarily on trade winds; top off duty-free diesel in Gibraltar before departure.',
  },
  {
    edgeId: 'canaries-to-st-lucia-trades',
    tacticalSummary:
      'The classic 2,750 NM downwind NE Trade-Wind sleigh ride (Nov–Jan launch). Dip south toward 18–20°N (Cape Verde latitude) to stay solidly inside 15–22 kt trades and avoid late-autumn Azores High calms.',
    reverseTacticalSummary:
      'Not recommended direct eastbound against trades — return east via Bermuda and the Azores High westerlies.',
    watchoutHazards: [
      'Multi-week gear chafe on spinnaker sheets, halyards, preventer lines, and rudder bearings.',
      'Squall lines approaching the Caribbean bringing abrupt 30+ kt gusts after nightfall.',
      'Mid-ocean Sargasso weed mats clogging hydrogenerators or speed logs.',
    ],
    bailoutHarbors: ['Mindelo, Cape Verde (only early-leg bailout)', 'Bridgetown, Barbados (southern Leeward landfall)', 'Martinique (Le Marin)'],
    vhfChannels: 'VHF 16 · 72 (IGY Rodney Bay) · Starlink / Iridium GRIB daily',
    fuelStrategy: '2,750 NM non-stop exceeds diesel range — sail conservatively, run engine strictly for battery charging & calm patches.',
  },
  {
    edgeId: 'st-lucia-to-antigua',
    tacticalSummary:
      'Classic Caribbean inter-island reach across Martinique, Dominica, and Guadeloupe channels — expect lively 18–24 kt ENE trades and brisk wind shadows in the lee of volcanic peaks.',
    reverseTacticalSummary:
      'Same sparkling close reach southward; watch steep seas accelerating through island passes.',
    watchoutHazards: [
      'Vicious acceleration zones (30+ kts) between Dominica, Martinique, and Guadeloupe.',
      'Fish Aggregating Devices (FADs) and unlit fishing pirogues in island channels.',
      'Rapid transitions from 0 kt lee calm to 28 kt gusts beneath 4,000 ft volcanic ridges.',
    ],
    bailoutHarbors: ['Le Marin, Martinique (huge marine hub)', 'Portsmouth / Prince Rupert Bay, Dominica', 'Deshaies / Pointe-à-Pitre, Guadeloupe'],
    vhfChannels: 'VHF 16 · 68 (Falmouth / Jolly Harbour)',
    fuelStrategy: '185 NM easy range with full diesel and major fuel docks on every island.',
  },
  {
    edgeId: 'antigua-to-st-martin',
    tacticalSummary:
      'Clean 90 NM broad-to-beam trade-wind day-sail passing Nevis and St. Kitts leeward coasts toward Simpson Bay or Marigot Bay.',
    reverseTacticalSummary:
      'Lively close-hauled beat southeast against ENE trades and slight westward current.',
    watchoutHazards: [
      'St. Barts / Fourchue rocky islets flanking eastern approach to St. Martin.',
      'Tight scheduled opening times on Simpson Bay Bridge if entering the lagoon.',
      'Inter-island high-speed ferries around Gustavia and Marigot.',
    ],
    bailoutHarbors: ['Charlestown, Nevis', 'Oranjestad, St. Eustatius (open roadstead)', 'Gustavia, St. Barts'],
    vhfChannels: 'VHF 16 · 12 (Simpson Bay Bridge) · 68 / 74',
    fuelStrategy: 'Short 90 NM hop; refuel duty-free once anchored in St. Martin.',
  },
  {
    edgeId: 'st-martin-to-bermuda',
    tacticalSummary:
      'May 15–Jun 1 launch: break north-northwest out of the trades across the Horse Latitudes into the western perimeter of the Azores High toward Town Cut, St. George\'s (865 NM).',
    reverseTacticalSummary:
      'Famous November "Caribbean 1500" southbound run — cross the calm ridge quickly before hooking into trade winds around 22–24°N.',
    watchoutHazards: [
      'Sargasso weed and glassy calm pockets between 24°N and 30°N drain diesel rapidly.',
      'Early-season tropical wave formation begins late May south of 25°N.',
      'Protective coral boiler reefs wrap completely around Bermuda — approach strictly via marked North East / Town Cut ranges.',
    ],
    bailoutHarbors: ['British Virgin Islands (Tortola — early)', 'None mid-ocean between 20°N and 32°N'],
    vhfChannels: 'VHF 16 (Bermuda Radio 30 NM out) · 70 (DSC)',
    fuelStrategy: '865 NM with potential 200+ NM of motoring calm — leave St. Martin with 100% tanks plus full 120 L jerry cans.',
  },
  {
    edgeId: 'st-martin-to-nassau',
    tacticalSummary:
      'Downwind WNW trade-wind sprint outside Puerto Rico and Hispaniola via the Turks & Caicos / Caicos Passage into New Providence.',
    reverseTacticalSummary:
      'Grueling upwind "Thorny Path" beat against trades and westward Antilles Current — use calm high-pressure windows or island-hop.',
    watchoutHazards: [
      'Extensive unlit coral reefs flanking Turks & Caicos, Mayaguana, and Eleuthera.',
      'Strong westward set across the Mona and Windward Passages.',
      'Rapid depth drops from 6,000 ft ocean straight onto 12 ft sandbanks.',
    ],
    bailoutHarbors: ['Culebra / St. Thomas (USVI)', 'Puerto Plata (Ocean World), DR', 'Providenciales, TCI', 'Georgetown, Exumas'],
    vhfChannels: 'VHF 16 · 09 (Nassau Harbour Control)',
    fuelStrategy: '840 NM favorable downwind trades with ample fuel stops at St. Thomas, TCI, and Exumas.',
  },
  {
    edgeId: 'nassau-to-miami',
    tacticalSummary:
      'Time departure to cross the Great Bahama Bank and the 2.5–3.5 kt northbound Gulf Stream with a clean ESE–SE breeze (NO northers!), aiming south of Government Cut to let the current carry you squarely onto the buoys.',
    reverseTacticalSummary:
      'Start south of Miami Beach and crab southward across the Stream toward Bimini / Northwest Providence Channel.',
    watchoutHazards: [
      'Violent, steep 10–14 ft breaking seas when ANY N–NE wind opposes the Gulf Stream.',
      'Shallow 9–12 ft Bahama Bank coral heads near Bimini and Mackie Shoal (careful on 7\'1" keel).',
      'Heavy nighttime cruise-ship & container traffic flowing straight down the Stream axis.',
    ],
    bailoutHarbors: ['Chub Cay (Berry Islands)', 'Bimini (Alice Town)', 'Key Largo / Key Biscayne'],
    vhfChannels: 'VHF 16 · 13 (Miami Pilots) · 68',
    fuelStrategy: 'Easy 160 NM hop; leave Nassau topped off to handle light bank winds.',
  },
  {
    edgeId: 'gibraltar-to-azores-westbound',
    tacticalSummary:
      'Variant C2/C3 launch: depart on the Tarifa westgoing tide, clear the GTOA <20 m orca zone past Cape Trafalgar, then claw WNW around the Azores High toward Horta (Faial) during late-spring settled windows.',
    reverseTacticalSummary:
      'Classic eastbound downwind sleigh ride riding Azores High westerlies straight to Cape St. Vincent and Tarifa.',
    watchoutHazards: [
      'Sustained headwinds and steep North Atlantic swells if departing too early in spring.',
      'GTOA Iberian orca interaction corridor between Barbate and Cape St. Vincent.',
      'Tarifa 30+ kt Levante funneling and heavy Gibraltar TSS crossings.',
    ],
    bailoutHarbors: ['Funchal, Madeira (southern bailout)', 'Porto Santo', 'Ponta Delgada, São Miguel'],
    vhfChannels: 'VHF 10 / 16 (Tarifa Traffic) · 09 / 16 (Horta Marina)',
    fuelStrategy: '1,030 NM mostly upwind westbound — Madeira makes an ideal midway diesel & weather-hole bailout.',
  },
  {
    edgeId: 'azores-to-bermuda-westbound',
    tacticalSummary:
      'Variant C2 mid-latitude arc: dip south toward ~28.5°N along the southern rim of the Azores High to pick up light-to-moderate easterly flow before swinging northwest into St. George\'s, Bermuda.',
    reverseTacticalSummary:
      'Flagship Leg 8 eastbound: hug 36–39°N northern rim of Azores High for effortless transom westerlies.',
    watchoutHazards: [
      'Huge sprawling 2,150 NM ocean leg with ZERO intermediate islands or harbors.',
      'High probability of prolonged calm belts inside the Azores High requiring smart fuel discipline.',
      'Late-May / early-June transition into tropical disturbance season south of 30°N.',
    ],
    bailoutHarbors: ['None mid-ocean — rely on Starlink/Iridium routing & spare diesel'],
    vhfChannels: 'VHF 16 (Bermuda Radio 30 NM out) · Satcom GRIB daily',
    fuelStrategy: '2,150 NM exceeds motoring range by 4x — ration Yanmar strictly for battery charging and clearing windless holes.',
  },
  {
    edgeId: 'azores-to-halifax-direct',
    tacticalSummary:
      'Variant C3 shortest mileage (3,976 NM total), hardest seamanship: sustained close-hauled beat across the northern North Atlantic against prevailing westerlies, cold opposing Labrador Current eddies, and Grand Banks fog.',
    reverseTacticalSummary:
      'Brisk summer downwind push east-southeast riding North Atlantic depressions toward Faial.',
    watchoutHazards: [
      'Spring icebergs & growlers drifting south from Newfoundland across the Grand Banks through June.',
      'Persistent zero-visibility Grand Banks fog & heavy trans-Atlantic shipping lanes.',
      'Cold gale-force extratropical lows passing north of 42°N even in May–June.',
    ],
    bailoutHarbors: ['St. John\'s, Newfoundland (northern ice-season bailout)', 'Sydney, NS', 'Halifax, NS'],
    vhfChannels: 'VHF 16 · 12 (Halifax Traffic) · Continuous AIS/Radar',
    fuelStrategy: '1,686 NM cold upwind slog — carry maximum diesel, storm jib ready, and spare Racor filters.',
  },
  {
    edgeId: 'bermuda-to-halifax',
    tacticalSummary:
      'Classic 750 NM summer northbound hop: cross the Gulf Stream ~100–200 NM north of Bermuda with clean SW–S breeze (never N!), keeping watch for cold-core eddies and Scotian Shelf fog banks as water temperatures plummet 10°C in hours.',
    reverseTacticalSummary:
      'Late-October rally classic southbound out of Halifax/Newport before November winter gales slam the Stream.',
    watchoutHazards: [
      'Sharp Gulf Stream north-wall steep seas during any northerly wind shift.',
      'Abrupt temperature drop off Sable Island / Emerald Bank produces sudden dense fog.',
      'Heavy lobster-trap strings across approaches to Chebucto Head.',
    ],
    bailoutHarbors: ['Shelburne, NS (excellent southern NS refuge)', 'Lunenburg, NS', 'Halifax Harbour'],
    vhfChannels: 'VHF 16 · 12 (Halifax Traffic) · 68 (RNSYS)',
    fuelStrategy: '750 NM summer SW passage fits cleanly with full 360 L tanks + spare jerry cans.',
  },
];

export const CORRIDOR_TACTICAL_BRIEFINGS: ReadonlyMap<
  string,
  CorridorTacticalBriefing
> = new Map(BRIEFING_ENTRIES.map((b) => [b.edgeId, b]));

export function getCorridorTacticalBriefing(
  edgeId: string,
  direction: 'forward' | 'reverse' = 'forward'
): CorridorTacticalBriefing {
  const exact = CORRIDOR_TACTICAL_BRIEFINGS.get(edgeId);
  if (exact) {
    if (direction === 'reverse' && exact.reverseTacticalSummary) {
      return {
        ...exact,
        tacticalSummary: exact.reverseTacticalSummary,
      };
    }
    return exact;
  }

  // Concise dynamic fallback synthesis for the 11 flagship Santa Barbara -> Amalfi edges
  const edge = CORRIDOR_EDGE_MAP.get(edgeId);
  const fromNode = edge ? NAV_NODE_MAP.get(edge.fromNodeId) : undefined;
  const toNode = edge ? NAV_NODE_MAP.get(edge.toNodeId) : undefined;
  const label = edge?.name ?? edgeId;
  const optimalNote =
    edge?.monthly.find((m) => m.verdict === 'optimal')?.seasonalNote ??
    'Follow seasonal wind windows and daily GRIB weather routing.';

  return {
    edgeId,
    tacticalSummary:
      direction === 'reverse'
        ? `Reverse flagship corridor (${toNode?.shortName ?? ''} → ${fromNode?.shortName ?? ''}): monitor opposing prevailing wind and currents along ${label} and plan offshore tacks around headland acceleration zones.`
        : `Flagship expedition leg (${label}): ${optimalNote}`,
    watchoutHazards: [
      'Cross-check active NAVAREA warnings, local Notices to Mariners, and AIS shipping lanes.',
      'Monitor daily ECMWF/GFS GRIBs via Starlink Gen 3 before leaving deep-water shelter.',
    ],
    bailoutHarbors: [
      fromNode?.shortName ?? 'Departure Port',
      toNode?.shortName ?? 'Destination Port',
    ],
    vhfChannels: 'VHF 16 (Distress/Calling) · Local Port Control & Marinas on VHF 68–72',
    fuelStrategy:
      edge && edge.distanceNM > 500
        ? `Long-range leg (${edge.distanceNM} NM) exceeds calm diesel range (515 NM) — prioritize sail propulsion with 360 L fuel (120 L deck jerry cans) reserved for calms and harbor approaches.`
        : `Standard coastal/offshore leg (${edge?.distanceNM ?? 0} NM) fits safely inside S/V Sur La Mer's 515 NM calm-water diesel envelope.`,
  };
}
