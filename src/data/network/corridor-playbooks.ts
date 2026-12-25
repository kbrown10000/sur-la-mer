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
  id: 'st-lawrence-seaway' | 'erie-oswego-mast-down' | 'gibraltar-atlantic-layover';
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
  return 'st-lawrence-seaway';
}
