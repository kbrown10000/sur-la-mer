import type { VoyageScenario } from '@/types/routing';

export interface LockChamberStep {
  order: number;
  name: string;
  authority: string;
  liftFt: number;
  cumulativeLiftFt: number;
  chamberSize: string;
  vhfChannel: string;
  note: string;
}

export interface CorridorPlaybook {
  id:
    | 'st-lawrence-seaway'
    | 'erie-oswego-mast-down'
    | 'gibraltar-atlantic-layover'
    | 'pacific-puddle-jump-south-pacific'
    | 'eastern-med-meltemi-adriatic'
    | 'caribbean-hurricane-hole-arc'
    | 'high-latitude-greenland-ice';
  shortLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  vesselVerdictLabel: string;
  summary: string;
  stats: Array<{ label: string; value: string }>;
  locks?: LockChamberStep[];
  phases: Array<{
    step: string;
    title: string;
    window: string;
    detail: string;
  }>;
  gearAndClearanceChecklist: string[];
  proTips: string[];
}

export const CORRIDOR_PLAYBOOKS: readonly CorridorPlaybook[] = [
  {
    id: 'st-lawrence-seaway',
    shortLabel: 'St. Lawrence Seaway (7 Locks)',
    kicker: 'SOLE MAST-UP DEEP-DRAFT ROUTE TO TORONTO',
    title: 'St. Lawrence Seaway (MLO) 7-Lock & River Transit Playbook',
    subtitle:
      'Complete 2026 SLSMC/GLS pleasure-craft choreography from Tadoussac tidal gates to Kingston & Lake Ontario (no Welland Canal required for Toronto)',
    vesselVerdictLabel: 'PASS — 26\'6" Depth · 116.5 ft Clearance',
    summary:
      'The Montreal–Lake Ontario (MLO) section of the St. Lawrence Seaway is the ONLY mast-up, deep-draft corridor carrying S/V Sur La Mer (7\'1" draft, 67\'0" operational air draft) from the Atlantic into Lake Ontario (NOAA: Lake America). Plan tidal gates below Québec City, refuel against sustained 2–4+ kt opposing outflow, and align your arrival with the 2026 SLSMC pleasure-craft schedule.',
    stats: [
      { label: 'MLO Ship Locks', value: '7 Locks' },
      { label: 'Total Vertical Lift', value: '224 ft' },
      { label: 'Controlling Depth', value: '26.5 ft' },
      { label: 'Fixed Bridge Max', value: '116.5 ft' },
      { label: '2026 Net Toll (CA+US)', value: '$150 USD' },
    ],
    locks: [
      {
        order: 1,
        name: 'St-Lambert Lock',
        authority: 'SLSMC (CA)',
        liftFt: 15,
        cumulativeLiftFt: 15,
        chamberSize: '766 × 80 ft',
        vhfChannel: 'VHF 14',
        note: 'Daily 09:00 upbound pleasure-craft entry directly opposite Old Montreal; stage at Marina de Longueuil.',
      },
      {
        order: 2,
        name: 'Côte Ste-Catherine Lock',
        authority: 'SLSMC (CA)',
        liftFt: 30,
        cumulativeLiftFt: 45,
        chamberSize: '766 × 80 ft',
        vhfChannel: 'VHF 14',
        note: 'Immediate canal reach above St-Lambert; watch commercial ship surge along Laprairie Basin wall.',
      },
      {
        order: 3,
        name: 'Lower Beauharnois Lock',
        authority: 'SLSMC (CA)',
        liftFt: 41,
        cumulativeLiftFt: 86,
        chamberSize: '766 × 80 ft',
        vhfChannel: 'VHF 14',
        note: 'First half of twin flight past Beauharnois power dam; deploy oversized fenders and 75-ft bow/stern lines.',
      },
      {
        order: 4,
        name: 'Upper Beauharnois Lock',
        authority: 'SLSMC (CA)',
        liftFt: 41,
        cumulativeLiftFt: 127,
        chamberSize: '766 × 80 ft',
        vhfChannel: 'VHF 14',
        note: 'Opens into Lake St. Francis; Valleyfield offers an ideal overnight rest & diesel stop before U.S. locks.',
      },
      {
        order: 5,
        name: 'Bertrand H. Snell Lock',
        authority: 'GLS (US)',
        liftFt: 45,
        cumulativeLiftFt: 172,
        chamberSize: '766 × 80 ft',
        vhfChannel: 'VHF 14',
        note: 'U.S. Massena, NY waters — in-transit CBP rule applies; do NOT step onto U.S. soil without clearing.',
      },
      {
        order: 6,
        name: 'Dwight D. Eisenhower Lock',
        authority: 'GLS (US)',
        liftFt: 38,
        cumulativeLiftFt: 210,
        chamberSize: '766 × 80 ft',
        vhfChannel: 'VHF 14',
        note: 'Highest turbulent inflow inside Wiley-Dondero Canal; keep crew gloved and slack surging steadily.',
      },
      {
        order: 7,
        name: 'Iroquois Lock',
        authority: 'SLSMC (CA)',
        liftFt: 14,
        cumulativeLiftFt: 224,
        chamberSize: '766 × 80 ft',
        vhfChannel: 'VHF 14',
        note: 'Final gentle regulating lock into Thousand Islands & Lake Ontario — crisp sail ahead to Kingston & Toronto!',
      },
    ],
    phases: [
      {
        step: '01',
        title: 'Estuary Tidal Gate (Tadoussac → Québec City)',
        window: 'Mid-June onward',
        detail:
          'Peak ebb currents near Tadoussac hit -6.3 to -8.0 kts (impassable under motor). Time departure on the flood stream and carry full tanks before entering the river.',
      },
      {
        step: '02',
        title: 'Opposing-Current Diesel Marathon (Québec → Montreal)',
        window: 'Daylight stages',
        detail:
          'Sustained -2.8 kt outflow reduces effective calm diesel range from 515 NM to ~303 NM. Plan mandatory fuel stops at Tadoussac, Québec City, Trois-Rivières, and Montreal.',
      },
      {
        step: '03',
        title: '2026 SLSMC Pleasure-Craft Lock Calendar',
        window: 'May 8–Oct 18',
        detail:
          'Pre-Open: May 8–10 · CLOSED GAP: May 11–14 · Official Daily Season: May 15–Sep 7 · Late Directional Season: Sep 8–Oct 18 · Winter Closed: ~Oct 19–early May.',
      },
      {
        step: '04',
        title: 'Thousand Islands Exit & Toronto Approach',
        window: '2–3 days post-Iroquois',
        detail:
          'Stop at Kingston for freshwater cleanup, then run 145 NM west to Toronto Harbour (remember ~0.15–0.20 ft freshwater sinkage and backup berths at John Quay / RCYC / Port Credit).',
      },
    ],
    gearAndClearanceChecklist: [
      'Minimum 3 capable people aboard (1 skipper + 2 line-handlers); 4 strongly recommended inside Beauharnois/Snell/Eisenhower.',
      'Two 75-ft (23 m) non-floating mooring lines (5/8"–3/4"), heavy gloves, and 6+ oversized cylindrical/ball fenders + fender board.',
      'Online SLSMC e-pass / toll payment registered ahead (approx. CA$20–30 per lock; US GLS fee ~$30 per U.S. lock ≈ $150 USD total).',
      'CBSA Telephone Reporting Centre (1-888-226-7277) upon first Canadian landfall (Halifax or Kingston); observe U.S. CBP in-transit status inside Snell/Eisenhower.',
    ],
    proTips: [
      'Never wrap lock lines around cleats when rising fast — take a single slip turn and hold tension so you can surge smoothly as turbulent fill water lifts the boat.',
      'Stage at Marina de Longueuil the evening before St-Lambert Lock to skip punching the 4–5 kt St. Mary\'s Current from Old Port twice.',
    ],
  },
  {
    id: 'erie-oswego-mast-down',
    shortLabel: 'Erie–Oswego (30 Locks / Mast-Down)',
    kicker: 'CONDITIONAL 1,152 NM SHORTER SHORTCUT',
    title: 'Hudson & Eastern Erie–Oswego Canal (Mast-Down) Playbook',
    subtitle:
      'Step-by-step unstepping, Waterford Flight lift, 21 ft fixed-bridge budget, and Oswego restepping for S/V Sur La Mer (1,468 NM Miami → Toronto)',
    vesselVerdictLabel: 'CONDITIONAL — MAST UNSTEP (14\'6" Folded)',
    summary:
      'Choosing the Erie–Oswego route cuts 1,152 NM off Santa Barbara → Toronto (5,930 NM vs 7,082 NM) and saves 1,152 NM from Miami → Toronto (1,468 NM vs 2,620 NM) — with FREE 2026 NYS Canal lockage. The trade-off: unstepping S/V Sur La Mer\'s 64\'6" in-mast furling spar at Catskill/Albany (~10.5 ft overhang warning vs flatbed trucking to Oswego).',
    stats: [
      { label: 'Total Canal Locks', value: '30 Locks' },
      { label: 'Fixed Bridge Limit', value: '21.0 ft' },
      { label: 'Folded Air Draft', value: '14.5 ft' },
      { label: 'Spar Overhang Est.', value: '~10.5 ft' },
      { label: '2026 NYS Lock Fee', value: '$0.00 FREE' },
    ],
    locks: [
      {
        order: 1,
        name: 'Troy Federal Lock (USACE)',
        authority: 'USACE',
        liftFt: 14,
        cumulativeLiftFt: 14,
        chamberSize: '492 × 44 ft',
        vhfChannel: 'VHF 13',
        note: 'Marks the head of tide on the Hudson River; free waiting wall immediately north at Waterford.',
      },
      {
        order: 2,
        name: 'Waterford Flight (Locks E2–E6)',
        authority: 'NYS Canal Corp',
        liftFt: 169,
        cumulativeLiftFt: 183,
        chamberSize: '310 × 45 ft',
        vhfChannel: 'VHF 13',
        note: 'Iconic 5-lock staircase lifting boats 169 ft in 1.5 miles — steepest lock cluster in North America.',
      },
      {
        order: 3,
        name: 'Mohawk Valley Locks (E7–E22)',
        authority: 'NYS Canal Corp',
        liftFt: 186,
        cumulativeLiftFt: 369,
        chamberSize: '310 × 45 ft',
        vhfChannel: 'VHF 13',
        note: 'Scenic valley pools; strictly obey 21 ft fixed-bridge budget and stay dead-center in dredged channels.',
      },
      {
        order: 4,
        name: 'Oneida Lake Transit (E22 → E23)',
        authority: 'NYS Canal Corp',
        liftFt: 0,
        cumulativeLiftFt: 369,
        chamberSize: 'Open Lake (20 NM)',
        vhfChannel: 'VHF 16',
        note: 'Wait for <15 kt wind — shallow lake builds steep, punishing chop rapidly during W/NW squalls.',
      },
      {
        order: 5,
        name: 'Oswego Canal Descent (O1–O8)',
        authority: 'NYS Canal Corp',
        liftFt: -119,
        cumulativeLiftFt: 250,
        chamberSize: '310 × 45 ft',
        vhfChannel: 'VHF 13',
        note: '8 locks descending cleanly down to Oswego Harbor & Lake Ontario (NOAA: Lake America).',
      },
    ],
    phases: [
      {
        step: '01',
        title: 'Offshore Miami → NYC → Tidal Hudson',
        window: 'Early May',
        detail:
          'Skip the blocked Atlantic ICW completely; run offshore to Ambrose Channel, then ride the flood tide north to Hop-O-Nose Marine (Catskill) or Albany.',
      },
      {
        step: '02',
        title: 'Unstep 64\'6" In-Mast Furling Spar',
        window: '3–5 Yard Days',
        detail:
          'Book heavy crane 2+ weeks prior. Decide between deck-cradle carry (~10.5 ft stern/bow overhang requiring careful tight-turn clearance inside lock walls) or dedicated flatbed mast trucking directly to Oswego Marina.',
      },
      {
        step: '03',
        title: '30 Free Locks Across NY State',
        window: 'May 15–Oct 14',
        detail:
          'Budget 5–7 leisurely daylight transit days at 6 kts (no-wake canal speed zones). Verify high-water closures during spring snowmelt.',
      },
      {
        step: '04',
        title: 'Restep at Oswego & Sail 120 NM to Toronto',
        window: 'Late May–Early Oct',
        detail:
          'Re-rig cleanly at Oswego Marina just below Lock O-8, tension shrouds/furler, check CBSA clearance procedures, and cross Lake Ontario to Toronto.',
      },
    ],
    gearAndClearanceChecklist: [
      'Pre-built wooden bow/mid/stern A-frame deck crutches OR confirmed flatbed carrier quote Catskill → Oswego.',
      'Confirm radar arch / bimini / VHF stub heights fold to ≤14.5 ft (leaving comfortable 6.5 ft margin beneath 21 ft fixed bridges).',
      'Four 40–50 ft dock lines + two long fender boards (old rough lock walls shred lightweight fenders without boards).',
      'Fresh spare Racor fuel filters & raw-water impeller — corridor is 100% engine propulsion across ~298 NM.',
    ],
    proTips: [
      'With an in-mast furling spar (heavier than a slab-reef mast), flatbed trucking from Catskill to Oswego avoids bow overhang strikes inside locks and eliminates constant deck-cradle ducking.',
      'Free overnight municipal walls at Waterford, Amsterdam, Sylvan Beach, and Phoenix make Erie–Oswego one of North America\'s friendliest cruising bargains.',
    ],
  },
  {
    id: 'gibraltar-atlantic-layover',
    shortLabel: 'Gibraltar → Trades & Layover',
    kicker: 'SOLVING THE ATLANTIC-TO-GREAT-LAKES PARADOX',
    title: 'Westbound Gibraltar → Trade-Wind Arc & Caribbean Winter Layover',
    subtitle:
      'Why crossing in winter trades and pausing in St. Martin / Antigua / Nassau / Miami beats fighting North Atlantic gales and spring sea ice',
    vesselVerdictLabel: 'PASS — Multi-Season (6,600 NM · 2 Calendar Years)',
    summary:
      'Sailing westbound from Gibraltar to Toronto exposes a brutal seasonal clash: the friendly Atlantic crossing happens in Nov–Jan (NE trade winds), when the St. Lawrence Seaway is frozen solid. Explicitly modeling a Caribbean winter layover (120–160 days) transforms a punishing gale-force beat (Variant C3, 3,976 NM) into a joyful two-season downwind voyage.',
    stats: [
      { label: 'Total Distance (SXM)', value: '6,600 NM' },
      { label: 'Alternate (MIA/NAS)', value: '7,345 NM' },
      { label: 'Trade-Wind Arc', value: '2,750 NM' },
      { label: 'Winter Layover', value: '120–160 d' },
      { label: 'SLSMC Arrival', value: 'Late Jun' },
    ],
    phases: [
      {
        step: '01',
        title: 'Gibraltar Westbound Exit & Orca Protocol',
        window: 'Late Oct–Mid Nov',
        detail:
          'Exit westbound against the permanent Mediterranean inflow by riding the Spanish coastal westgoing tide in a moderate easterly Levante. Hold strictly inside the GTOA <20 m contour past Barbate and Cape Trafalgar before turning SW to Las Palmas.',
      },
      {
        step: '02',
        title: 'Canaries → St. Lucia NE Trade-Wind Run',
        window: 'Mid Nov–Mid Dec',
        detail:
          'Dip near 18–20°N to lock into steady 15–22 kt ENE trades for 18–22 downwind days. Zero hurricane risk post-Nov 15; watch for night squalls and sheet chafe.',
      },
      {
        step: '03',
        title: 'Caribbean Winter Layover Hub Selection',
        window: 'Dec–Late May',
        detail:
          'St. Martin (default): SXM flights, duty-free parts, direct 865 NM Bermuda launch (6,600 NM total). Antigua: Nelson\'s Dockyard & Jolly Harbour yards. Nassau / Miami: longer 7,345 NM loop with effortless U.S. staging.',
      },
      {
        step: '04',
        title: 'Northbound Spring Launch → Halifax → Seaway',
        window: 'May 15–Jul 4',
        detail:
          'Depart St. Martin May 15–Jun 1 → Bermuda → Halifax (mid-June, post-sea-ice) → Cabot Strait → St. Lawrence Seaway (Official season daily locks) → Toronto Harbour arrival early July.',
      },
    ],
    gearAndClearanceChecklist: [
      'Complete fresh bottom paint, rudder-bearing inspection, and standing-rig tune in Las Palmas before the 2,750 NM crossing.',
      'Duplicate preventer lines, chafing gear on boom/blocks, and full hydrogenerator/solar output audit for downwind sailing.',
      'File SailClear advance notice for St. Lucia, Antigua, St. Martin, and Bermuda; retain signed clearance Zarpe at every port.',
      'Confirm Schengen exit stamp departing Las Palmas (non-Schengen Gibraltar pauses the 90/180 clock; Canaries restarts it).',
    ],
    proTips: [
      'Do NOT winter in Bermuda — it is exposed to violent winter North Atlantic gales and marked non-layover in the voyage graph.',
      'Compare Variant C2 (Azores–Bermuda, 5,190 NM) and C3 (Direct Northern, 3,976 NM) in the Comparator below if you ever consider a single-season spring push.',
    ],
  },
  {
    id: 'pacific-puddle-jump-south-pacific',
    shortLabel: 'South Pacific & Dateline',
    kicker: 'CENTRAL & SOUTH PACIFIC · ±180° ANTIMERIDIAN',
    title: 'Pacific Puddle Jump, ITCZ, Tuamotu Passes & Fiji Cyclone Playbook',
    subtitle:
      '7,060 NM westbound trade-wind orchestration from Santa Barbara through Hawaii, the Marquesas, Tahiti, and across the International Date Line to Fiji',
    vesselVerdictLabel: 'PASS — Mast-Up Bluewater · May–Oct Window',
    summary:
      'Crossing the Pacific combines steady NE and SE trade winds with four critical tactical gates: skirting the Pacific High to Oahu, timing the narrowest ITCZ crossing into the Marquesas, hitting slack water inside Tuamotu coral atoll passes, and arriving at Port Denarau / Vuda Marina in Fiji ahead of the November 1 tropical cyclone cutoff.',
    stats: [
      { label: 'Full Arc Mileage', value: '7,060 NM' },
      { label: 'Prime Window', value: 'Apr 20 – Oct 31' },
      { label: 'Antimeridian Node', value: '+177.38°E (Fiji)' },
      { label: 'Cyclone Cutoff', value: 'Nov 1 – Apr 30' },
      { label: 'Diesel Reserve', value: '360 L (w/ cans)' },
    ],
    phases: [
      {
        step: '01',
        title: 'California → Hawaii Transpac Trade-Wind Run (2,220 NM)',
        window: 'Late Apr–May',
        detail:
          'Exit Santa Barbara on brisk NW coastal winds, dip south of the Pacific High (~27°–29°N) to catch steady ENE trades, and carry spare spinnaker halyards plus chafe guards for 14–16 downwind days to Honolulu.',
      },
      {
        step: '02',
        title: 'Hawaii → Marquesas Across the ITCZ (2,140 NM)',
        window: 'May–Jun',
        detail:
          'Make easting early out of Oahu before squaring off toward the narrowest ITCZ doldrum band (~146°–149°W). Reserve 150–200 NM of diesel strictly for light equatorial squall gaps before catching SE trades into Taiohae Bay.',
      },
      {
        step: '03',
        title: 'Tuamotu Atoll Passes & Society Islands (780 NM)',
        window: 'Jun–Jul',
        detail:
          'Cross-check SHOM charts against high-res satellite imagery before approaching Fakarava or Rangiroa. Enter atoll passes strictly at daylight slack water — never into a 6-kt wind-against-ebb standing wave.',
      },
      {
        step: '04',
        title: 'Tahiti → Tonga → Fiji Across ±180° Dateline (1,920 NM)',
        window: 'Jul–Oct',
        detail:
          'Break the final 1,920 NM into manageable hops via Bora Bora, Niue, and Vava\'u (Tonga). Submit Fiji FRCS Form C2-C 48 hours prior and reach Port Denarau or Vuda cyclone pits well ahead of Nov 1.',
      },
    ],
    gearAndClearanceChecklist: [
      'Complete full standing-rig tune, autopilot linear-drive spare check, and watermaker membrane service in Santa Barbara or Honolulu.',
      'French Polynesia: pre-file arrival notice and arrange Long-Stay Visa (VLS-TS) or repatriation bond deposit for non-EU crew prior to Nuku Hiva.',
      'Fiji: submit FRCS Form C2-C Advance Notice 48h prior and sanitize fresh produce/honey/wood before Biosecurity Authority of Fiji (BAF) boarding.',
      'Carry high-resolution offline satellite imagery (Ovital/SASPlanet/MBTiles) for Tuamotu, Tonga, and Fiji coral passes.',
    ],
    proTips: [
      'Alternative Puddle Jump trunk: compare Cabo San Lucas → Nuku Hiva (2,660 NM direct) in the interactive route finder if departing straight from Baja.',
      'Book Vuda Marina cyclone-pit dry storage months in advance if leaving S/V Sur La Mer in Fiji between November and April.',
    ],
  },
  {
    id: 'eastern-med-meltemi-adriatic',
    shortLabel: 'Eastern Med & Adriatic',
    kicker: 'MESSINA STRAIT · AEGEAN MELTEMI · ADRIATIC BORA',
    title: 'Eastern Mediterranean, Greek e-TEPAI, Meltemi & Adriatic Bora Playbook',
    subtitle:
      '1,820 NM sunlit island-hopping field manual from Gibraltar through Sicily, Ionian Greece, the Cyclades, and Croatia\'s Dalmatian archipelago',
    vesselVerdictLabel: 'PASS — Mast-Up · May–Oct Prime Season',
    summary:
      'Sailing east beyond the Amalfi Coast unlocks Sicily, Greece, and Croatia—all inside the Schengen Area yet governed by distinct maritime wind regimes and national yacht taxes. Master the Strait of Messina tidal gate, time summer Cyclades passages around the fierce northerly Meltemi, respect katabatic Adriatic Bora warnings, and keep Greek e-TEPAI and Croatian eNautika receipts logged.',
    stats: [
      { label: 'Gibraltar → Split', value: '1,820 NM' },
      { label: 'Messina Tidal Gate', value: 'Up to 4.5 kts' },
      { label: 'Greece e-TEPAI', value: '€120 / mo (15m)' },
      { label: 'Croatia eNautika', value: '~€215 vignette' },
      { label: 'Prime Window', value: 'May – Jun · Sep – Oct' },
    ],
    phases: [
      {
        step: '01',
        title: 'Strait of Messina Tidal Gate & Sicily (240 NM)',
        window: 'May–Jun',
        detail:
          'Check into Messina VTS on VHF 10 and enter precisely on the south-going tidal stream (up to 4.5 kts). Stage at Syracuse (Ortigia) before crossing 275 NM across the open Ionian Sea to Corfu.',
      },
      {
        step: '02',
        title: 'Ionian Calm vs. Aegean Meltemi Strategy',
        window: 'Jun–Sep',
        detail:
          'In July–August the Cyclades experience sustained 25–35 kt northerly Meltemi blows while Corfu and the Ionian enjoy gentle 12–18 kt afternoon Maestral sea breezes. Round Cape Maleas at dawn lulls or transit the Corinth Canal (VHF 11).',
      },
      {
        step: '03',
        title: 'Adriatic Crossing & Dalmatian Bora Shelter (305 NM)',
        window: 'May–Oct',
        detail:
          'Clear into Croatia at Cavtat, Dubrovnik, or Split under Q-flag and register eNautika vignette online. Whenever high pressure builds over Central Europe, shelter behind western island faces against violent NE katabatic Bora gusts.',
      },
      {
        step: '04',
        title: 'Schengen 90/180 Clock & Winter Hub Positioning',
        window: 'Oct–Nov',
        detail:
          'Remember that Italy, Greece, and Croatia ALL count inside the rolling 90/180-day Schengen limit (Croatia joined Jan 2023). Pause the clock in non-Schengen Gibraltar or Montenegro if needed; top winter yards sit at Gouvia, Split/Kaštela, and Lavrion.',
      },
    ],
    gearAndClearanceChecklist: [
      'Pay mandatory Greece AADE e-TEPAI monthly cruising tax online (~€8/m LOA = €120/mo for 15m yacht) before crossing into Greek waters.',
      'Purchase Croatia MMPI eNautika navigation safety vignette and nautical sojourn tax online upon entering Croatian territorial waters.',
      'Rig heavy stern-to med-mooring setup: 80+ m calibrated bow chain, stern lines with chafe sleeves, passerelle, and 8 oversized fenders.',
      'Confirm AEDIK Corinth Canal open status on VHF 11 if routing Syracuse → Athens via the Gulf of Corinth (€290 one-way toll).',
    ],
    proTips: [
      'From Syracuse, compare Corfu → Split (Adriatic) versus Syracuse → Athens (Corinth Canal) directly in the Route Modeler for 1-click Aegean access.',
      'May–June and September–October deliver warm swimming water, lighter marina congestion, and far milder Meltemi winds than peak August.',
    ],
  },
  {
    id: 'caribbean-hurricane-hole-arc',
    shortLabel: 'Caribbean & Hurricane Holes',
    kicker: 'BVI · WINDWARDS · BELOW-BELT GRENADA & CURAÇAO',
    title: 'Caribbean Island-Hop & Below-Belt Hurricane-Hole Positioning Playbook',
    subtitle:
      '940 NM winter trade-wind arc from Tortola down the Lesser Antilles into insured below-12.5°N sanctuaries at Grenada and Curaçao',
    vesselVerdictLabel: 'PASS — Mast-Up · Dec–May Trade Winds',
    summary:
      'Linking the BVI, St. Martin, Antigua, St. Lucia, the Grenadines, Grenada, and Curaçao delivers effortless line-of-sight Caribbean sailing in winter while positioning S/V Sur La Mer south of 12.5°N ahead of June–November insurance hurricane cutoffs—and closes the Grand Caribbean Loop onward to Panama or Grand Cayman.',
    stats: [
      { label: 'BVI → Curaçao Arc', value: '940 NM' },
      { label: 'Prime Trade Season', value: 'Dec 1 – May 31' },
      { label: 'Insurance Cutoff', value: 'Below 12.5°N (Jun–Nov)' },
      { label: 'Grenada → Curaçao', value: '430 NM Downwind' },
      { label: 'Loop Extensions', value: 'Panama · Cayman · Nassau' },
    ],
    phases: [
      {
        step: '01',
        title: 'Leeward Warm-Up: BVI → St. Martin → Antigua (185 NM)',
        window: 'Jan–Feb',
        detail:
          'Cruise flat Sir Francis Drake Channel waters in Tortola, pick a settled easting window across the Anegada Passage to St. Martin, then reach south to English & Falmouth Harbour in Antigua.',
      },
      {
        step: '02',
        title: 'Windward Channel & Grenadines Jewel Box (325 NM)',
        window: 'Feb–Apr',
        detail:
          'Reef early before leaving island lees into 25-kt Windward acceleration channels between St. Lucia, St. Vincent, and Bequia. Linger in Admiralty Bay and Tobago Cays before giving Kick \'em Jenny volcano a wide western berth.',
      },
      {
        step: '03',
        title: 'Below-Belt Hurricane Positioning: Grenada & Curaçao (430 NM)',
        window: 'May–Jun',
        detail:
          'Most bluewater policies require positioning south of 12.5°N by June 15–July 1. Haul out in Grenada (Clarkes Court 242-ton lift) or surf 430 NM downwind on 20-kt trades into Curaçao\'s Spanish Water Lagoon and Dutch refit yards.',
      },
      {
        step: '04',
        title: 'Grand Caribbean Loop Options (Panama / Cayman / Bahamas)',
        window: 'Nov–May',
        detail:
          'From Curaçao, run 650 NM downwind (50+ NM off Colombia\'s Cabo de la Vela gap winds) to Panama & San Blas, or reach 860 NM northwest to Grand Cayman to rejoin the flagship track.',
      },
    ],
    gearAndClearanceChecklist: [
      'Pre-register vessel and crew profiles on SailClear (BVI, St. Martin, St. Lucia, SVG, Grenada) and eSeaClear (Antigua) to slash clearance time.',
      'Complete Curaçao online ED-cards and hail Fort Nassau Port Control on VHF 12 prior to entering Willemstad or Spanish Water.',
      'Verify active Kick \'em Jenny submarine volcano exclusion zone notice (5 NM north of Grenada) prior to transiting from Carriacou.',
      'Obtain BVI National Parks Trust mooring permit and Tobago Cays Marine Park pass before anchoring in protected reef zones.',
    ],
    proTips: [
      'Never attempt Grenada → Curaçao in reverse against 22-kt trades and 1.2-kt opposing current; sail north from Curaçao to the BVI/Puerto Rico instead.',
      'Reserve Grenada and Curaçao hurricane-season haul-out cradles by February — prime summer slots fill rapidly.',
    ],
  },
  {
    id: 'high-latitude-greenland-ice',
    shortLabel: 'Maine → Greenland Ice',
    kicker: 'HIGH-LATITUDE SUBARCTIC · 44°N TO 64°N',
    title: 'Downeast Maine, Newfoundland & West Greenland Ice-Routing Playbook',
    subtitle:
      '1,880 NM subarctic summer expedition navigating Cape Sable tides, Grand Banks fog, Iceberg Alley, and South Greenland Storisen pack ice',
    vesselVerdictLabel: 'PASS (Jul–Aug Only) — Ice-Gated Corridor',
    summary:
      'Pushing north from Bar Harbor past Halifax and St. John\'s across the Labrador Sea to Qaqortoq and Nuuk is a true high-latitude expedition with a razor-sharp 10-week summer operating window. Respect sea-ice melt timelines, monitor daily DMI Sentinel-1 radar ice imagery via Starlink, file mandatory Arctic Command GREENPOS reports, and exit south before September gales.',
    stats: [
      { label: 'Maine → Nuuk', value: '1,880 NM' },
      { label: 'Ice-Clear Window', value: 'Jun 28 – Sep 5' },
      { label: 'Labrador Crossing', value: '845 NM Offshore' },
      { label: 'Greenland Tide', value: '10–15 ft Swing' },
      { label: 'Reporting System', value: 'GREENPOS Mandatory' },
    ],
    phases: [
      {
        step: '01',
        title: 'Downeast Maine → Halifax → St. John\'s Staging (750 NM)',
        window: 'Late Jun–Early Jul',
        detail:
          'Cross the mouth of the Bay of Fundy in settled SW flow, clear Canadian CBSA in Halifax, and run the Scotian Shelf to St. John\'s once Canadian Ice Service confirms Grand Banks pack ice has retreated.',
      },
      {
        step: '02',
        title: 'Labrador Sea Crossing & Cape Farewell Ice Strategy (845 NM)',
        window: 'Jul 5–25',
        detail:
          'Download daily Danish Meteorological Institute (DMI) satellite ice charts before casting off St. John\'s. Stay well west of Cape Farewell\'s Storisen pack-ice tongue, maintain 24/7 radar + bow visual growler watch, and carry extra diesel for cabin heat.',
      },
      {
        step: '03',
        title: 'Qaqortoq Entry & West Greenland Fjord Leads (285 NM)',
        window: 'Mid Jul–Aug',
        detail:
          'Clear into Greenland Police at Qaqortoq and activate daily GREENPOS position reports. Ride the +0.6 kt northbound West Greenland Coastal Current past Arsuk and Paamiut to Nuuk under 20+ hours of arctic daylight.',
      },
      {
        step: '04',
        title: 'Pre-Equinox Southbound Exit Window',
        window: 'Late Aug–Sep 5',
        detail:
          'Do not linger past early September: autumn Icelandic lows deepen rapidly, daylight shrinks fast, and freezing spray returns across Davis Strait and the Labrador Sea.',
      },
    ],
    gearAndClearanceChecklist: [
      'Submit mandatory pre-arrival vessel, crew, SAR insurance, and itinerary filing to Joint Arctic Command (Arktisk Kommando) and Greenland Police.',
      'Configure daily GREENPOS reporting (via Starlink email / InReach / Aasiaat Radio) throughout Greenland territorial waters.',
      'Inspect Webasto/Espar diesel cabin heater, carry 480 L diesel (including 240 L jerry cans), thermal immersion suits, and long floating ice-pole.',
      'Load official Danish Geodata Agency (GST) ENC charts — never rely solely on third-party vector overlays inside uncharted Greenland skerries.',
    ],
    proTips: [
      'Even in July, Storisen pack ice can temporarily block Julianehaab Bight for 48–72 hours under SW winds — maintain flexible fjord bailouts at Paamiut or Arsuk.',
      'Notice how Greenland is an autonomous Danish realm OUTSIDE the Schengen Area — sailing from Europe or Canada to Greenland does not burn Schengen days.',
    ],
  },
];

export const CORRIDOR_PLAYBOOK_MAP: ReadonlyMap<string, CorridorPlaybook> =
  new Map(CORRIDOR_PLAYBOOKS.map((p) => [p.id, p]));

export function pickDefaultCorridorPlaybookId(
  scenario: VoyageScenario
): CorridorPlaybook['id'] {
  const edgeIds = new Set(scenario.corridorRefs.map((r) => r.edgeId));
  if (
    edgeIds.has('catskill-to-oswego-erie-oswego') ||
    edgeIds.has('oswego-to-toronto')
  ) {
    return 'erie-oswego-mast-down';
  }
  if (
    edgeIds.has('canaries-to-st-lucia-trades') ||
    edgeIds.has('gibraltar-to-canaries') ||
    edgeIds.has('gibraltar-to-azores-westbound')
  ) {
    return 'gibraltar-atlantic-layover';
  }
  if (
    edgeIds.has('sb-to-hawaii') ||
    edgeIds.has('hawaii-to-marquesas') ||
    edgeIds.has('cabo-to-marquesas') ||
    edgeIds.has('marquesas-to-tahiti') ||
    edgeIds.has('tahiti-to-fiji')
  ) {
    return 'pacific-puddle-jump-south-pacific';
  }
  if (
    edgeIds.has('amalfi-to-sicily') ||
    edgeIds.has('mallorca-to-sicily') ||
    edgeIds.has('syracuse-to-corfu') ||
    edgeIds.has('corfu-to-split') ||
    edgeIds.has('corfu-to-athens') ||
    edgeIds.has('syracuse-to-athens')
  ) {
    return 'eastern-med-meltemi-adriatic';
  }
  if (
    edgeIds.has('st-johns-to-qaqortoq') ||
    edgeIds.has('qaqortoq-to-nuuk') ||
    edgeIds.has('halifax-to-st-johns') ||
    edgeIds.has('cabot-to-st-johns') ||
    edgeIds.has('maine-to-halifax')
  ) {
    return 'high-latitude-greenland-ice';
  }
  if (
    edgeIds.has('st-martin-to-bvi') ||
    edgeIds.has('bvi-to-nassau') ||
    edgeIds.has('st-lucia-to-grenadines') ||
    edgeIds.has('grenadines-to-grenada') ||
    edgeIds.has('grenada-to-curacao') ||
    edgeIds.has('curacao-to-panama') ||
    edgeIds.has('curacao-to-grand-cayman')
  ) {
    return 'caribbean-hurricane-hole-arc';
  }
  return 'st-lawrence-seaway';
}
