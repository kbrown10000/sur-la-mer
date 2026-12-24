export interface PlaybookSection {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  icon: string;
  summary: string;
  stepsOrRules: Array<{
    title: string;
    description: string;
    badge?: string;
  }>;
  faqs?: Array<{
    question: string;
    answer: string;
  }>;
  proTips: string[];
}

export const BLUEWATER_PLAYBOOKS: PlaybookSection[] = [
  {
    id: 'hurricane-avoidance',
    title: 'Dual-Hurricane Avoidance & Seasonal Routing',
    subtitle: 'Threading the safe meteorological valley between Pacific and Atlantic storm peaks',
    category: 'Meteorology & Passage Planning',
    icon: '🌀',
    summary:
      'The entire passage schedule is engineered around historical tropical cyclone climatology. By departing California in late October, the vessel leaves the Eastern Pacific after hurricane season subsides off Baja. By transiting Panama in February, the boat crosses the Caribbean and Bahamas months before the June 1 Atlantic season opens.',
    stepsOrRules: [
      {
        title: 'Eastern Pacific Window (Late Oct – Dec)',
        description:
          'Depart Santa Barbara in late October. Pacific tropical storms dying off Cabo San Lucas by late October leave clear NW following winds for the Baja downwind run. Pass Mexico and Central America before May.',
        badge: 'Pacific Valley',
      },
      {
        title: 'Tehuantepec & Papagayo Winter Gap Winds (Dec – Jan)',
        description:
          'Winter cold fronts over the Gulf of Mexico drive intense high pressure southward, blowing 35–45 kt gale-force gap winds through the Isthmus of Tehuantepec and Lake Nicaragua. Tactics: Monitor GRIBs closely and transit right after a blow subsides, hugging the 1-mile coastline in 10 fathoms of depth where seas cannot build.',
        badge: 'Gap Tactics',
      },
      {
        title: 'Panama Dry Season Crossing (February)',
        description:
          'Transit the Canal during the Caribbean dry season (Jan–April). NE trades blow consistently at 15–22 kts with minimal rainfall and flat water on Gatun Lake.',
        badge: 'Dry Season',
      },
      {
        title: 'Caribbean & Bahamas Slingshot (March – April)',
        description:
          'Traverse the Western Caribbean and Bahamas well before hurricane season opens on June 1. Ride the northward Caribbean Current and the 2.5-kt Gulf Stream elevator along Florida into the Bahamas.',
        badge: 'Gulf Stream',
      },
      {
        title: 'Azores High Spring Springboard (May)',
        description:
          'Depart Bermuda in early May. Route along the northern perimeter of the Azores High (36°–39°N) to capture prevailing W/SW westerlies on the transom. This avoids dropping south into the calm high-pressure center while staying clear of 42°N late spring low-pressure gales.',
        badge: 'Azores Ridge',
      },
    ],
    faqs: [
      {
        question: 'What is our maximum theoretical hurricane risk on this route?',
        answer:
          'By strictly adhering to this seasonal calendar, maximum calculated storm exposure is less than 5% (compared to 85%+ peak danger if this passage were attempted in July–September).',
      },
      {
        question: 'What onboard weather forecasting tools are used?',
        answer:
          'Daily GRIB downloads (ECMWF & GFS models) via Starlink Gen 3 and backup Iridium GO!, combined with weather routing via PredictWind and marine single-sideband broadcasts.',
      },
    ],
    proTips: [
      'Never attempt the Baja run before late October; late-season tropical storms spinning off the Mexican mainland can track north into Cabo with short warning.',
      'In the Azores crossing, do not let the vessel drift south of 35°N into the calm "horse latitudes" of the Azores High where fuel-burn skyrockets.',
    ],
  },
  {
    id: 'panama-canal',
    title: 'Panama Canal Transit Playbook',
    subtitle: 'Step-by-step lock choreography, line handling & logistics for a 49-ft yacht',
    category: 'Canal Operations',
    icon: '🚢',
    summary:
      'Transiting the Panama Canal aboard a private sailing yacht is one of the ultimate rites of passage in bluewater cruising. Rising 85 feet into Gatun Lake and locking down into the Caribbean requires strict line-handling gear, certified advisors, and careful scheduling.',
    stepsOrRules: [
      {
        title: 'Advance Booking & Admeasurement (6 Weeks Prior)',
        description:
          'Appoint a certified Panama Canal yacht transit agent. Submit ship papers, vessel measurements, and schedule admeasurement inspection at Balboa Yacht Club / Flamenco Marina.',
        badge: '6 Wks Out',
      },
      {
        title: 'Line Handlers & Safety Gear Requirements',
        description:
          'The Canal Authority requires 4 qualified line-handlers aboard plus the skipper, plus an official Panama Canal Advisor. Yacht must carry four 125-ft (38m) 3/4" polypropylene mooring lines and 6 heavy-duty automobile tires wrapped in burlap or heavy plastic wrap.',
        badge: 'Mandatory Gear',
      },
      {
        title: 'Day 1: Pacific Locks into Gatun Lake',
        description:
          'Board advisor at Balboa anchorage in late afternoon. Lock through Miraflores and Pedro Miguel Locks (rafted center-chamber between tugs or catamarans). Exit into freshwater Gatun Lake and drop anchor at the designated lake mooring for the night.',
        badge: 'Day 1: Ascent',
      },
      {
        title: 'Day 2: Gatun Lake Crossing & Caribbean Descent',
        description:
          'Motor 28 NM across jungle Gatun Lake past Panamax container ships. Lock down through the three flight chambers of Gatun Locks into the Caribbean Sea. Disembark advisor at Shelter Bay Marina.',
        badge: 'Day 2: Descent',
      },
      {
        title: 'Realistic Financial Breakdown (ACP Form 4352 — May 2026)',
        description:
          'ACP Form 4352 (Rev. May 26, 2026) <65 ft tier: $3,975 upfront (includes $1,060 refundable security buffer returned less $25 processing fee = $2,940 net toll). Certified transit agent: ~$450. Line handlers & wrapped tire fenders rental: ~$400. Expected net budget: ~$3,790 ($4,825 upfront cash). Maintain 5 kt abort minimum / 8 kt standard speed ($550 delay tariff if slower).',
        badge: 'Net ~$3,790 ($4,825 Upfront)',
      },
    ],
    faqs: [
      {
        question: 'Can visiting friends and family ride along during the canal transit?',
        answer:
          'Yes! Having friends serve as enthusiastic line-handlers is an unforgettable highlight. Line-handlers must be physically agile, capable of following instructions, and able to catch monkey-fist messenger lines thrown from lock walls.',
      },
      {
        question: 'What is the biggest risk during lockage?',
        answer:
          'Prop-wash turbulence from commercial vessels ahead of you and wall scrape. Rafting with wide catamarans or center-chamber locking with properly deployed tire fenders mitigates this completely.',
      },
    ],
    proTips: [
      'Wrap all automobile tire fenders thoroughly in heavy contractors trash bags or burlap; bare tires leave indelible black scuffs on yacht gelcoat.',
      'Stock plenty of ice, cold sodas, and hearty lunches for the Panamanian canal advisor and line-handlers; hospitality ensures a smooth, stress-free lock schedule.',
    ],
  },
  {
    id: 'iberian-orca',
    title: 'Iberian Orca Advisory & Gibraltar Strait Tactics',
    subtitle: 'GT Orca Atlántica shallow-water protocol and tidal gate navigation',
    category: 'Marine Wildlife & Pilotage',
    icon: '🐋',
    summary:
      'Since 2020, a specific sub-population of Iberian orcas (the Gladis pod) has exhibited rudder-interaction behaviors with sailing yachts along the Atlantic coasts of Portugal and Spain. Comprehensive scientific tracking by the Grupo de Trabajo Orca Atlántica (GTOA) has identified proven avoidance protocols and navigation tactics.',
    stepsOrRules: [
      {
        title: 'The 20-Meter Depth Contour Rule',
        description:
          'Scientific tracking confirms orca interactions occur almost exclusively in deep waters along tuna migration routes. Keep S/V Sur La Mer inside the 20-meter (65-foot) depth contour along the Portuguese and Spanish coast whenever feasible. Interactions in shallow coastal waters (<20m) are statistically near zero.',
        badge: 'Primary Protocol',
      },
      {
        title: 'Action Protocol Upon Interaction',
        description:
          'If orcas approach or touch the rudder: (1) Disengage autopilot immediately; (2) Leave the helm loose and free to swing without resistance; (3) Drop or furl all sails to stop the vessel; (4) Silence the depth sounder/sonar; (5) Keep crew low in cockpit; (6) Document behavior with video; (7) Contact Tarifa Traffic on VHF 10 or 16.',
        badge: 'Emergency Response',
      },
      {
        title: 'Timing the Strait of Gibraltar Tidal Gate',
        description:
          'Surface water in the Strait flows eastward into the Mediterranean at 1.5–2.5 kts due to Med evaporation. However, tidal currents oscillate strongly. Enter the Strait at Tarifa with the incoming flood tide (adding 2.5–3.5 kts over ground). Do not fight the ebb tide in light wind.',
        badge: 'Tidal Boost',
      },
      {
        title: 'Traffic Separation Scheme (TSS) Discipline',
        description:
          'The Strait of Gibraltar is one of the busiest shipping choke-points on Earth. Cross the shipping lanes strictly at right angles (90 degrees to traffic flow) as required by COLREGS Rule 10, maintaining active radar and AIS watch at all times.',
        badge: 'COLREGS Rule 10',
      },
    ],
    faqs: [
      {
        question: 'Do orcas harm people aboard?',
        answer:
          'Zero human injuries have ever been recorded in hundreds of Iberian orca interactions. Their interest is focused exclusively on the movement and vibration of the yacht’s spade rudder.',
      },
      {
        question: 'What is a "Levante"?',
        answer:
          'A strong easterly funnel wind blowing through the Strait of Gibraltar. When a 30-kt Levante opposes the incoming Atlantic current, treacherous steep standing waves form. Wait in Gibraltar or La Línea for a gentle westerly Poniente.',
      },
    ],
    proTips: [
      'Check the GT Orca Atlántica mobile app or telegram broadcast every morning before casting off from Portuguese or Spanish harbors for real-time interaction maps.',
      'Keep a spare emergency tiller readily accessible under the aft lazarette hatch, with its pin lubricated and tested.',
    ],
  },
  {
    id: 'customs-schengen',
    title: 'Customs, Zarpe & Schengen 90/180 Clock Tracker',
    subtitle: 'Cruising permits, port clearance and European visa timing for US citizens',
    category: 'Maritime Regulations',
    icon: '🛂',
    summary:
      'Cruising 9,350 NM across 7 sovereign territories requires disciplined adherence to customs clearance, domestic cruising permits (Zarpes), and the strict European Schengen Area 90-day tourist visa rules.',
    stepsOrRules: [
      {
        title: 'Mexico: TIP & FMM Clearance',
        description:
          'Clear into Mexico at Ensenada or Cabo San Lucas API. Obtain 10-year Temporary Import Permit (TIP) for the vessel and Forma Migratoria Múltiple (FMM) tourist cards for all crew. Keep stamped international Zarpe aboard.',
        badge: 'Mexico Entry',
      },
      {
        title: 'Costa Rica: Port Captain & Zarpe',
        description:
          'Clear into Golfito. Obtain sanitary inspection, immigration stamps, and international zarpe before proceeding to Panama.',
        badge: 'Costa Rica Entry',
      },
      {
        title: 'Bahamas Click2Clear & Cruising Permit',
        description:
          'Pre-register online at Click2Clear Bahamas. Pay $300 cruising permit fee (covers vessel entry, fishing permit, and departure taxes for up to 3 crew). Fly Q-flag until clearing at Bimini or Nassau.',
        badge: 'Bahamas Entry',
      },
      {
        title: 'Bermuda: SailClear & Radio Clearance',
        description:
          'Submit voyage details on SailClear 48 hours prior. Call Bermuda Radio on VHF 16 at 30 NM range. Tie up at Customs Dock at Ordnance Island in St. George’s.',
        badge: 'Bermuda Entry',
      },
      {
        title: 'The Critical Schengen 90/180 Clock Alert',
        description:
          'Landing in Horta, Azores (Portugal) marks the first entry into the Schengen Area for US passport holders, instantly activating the strict 90-days-in-any-180-day clock. Arriving May 15 in the Azores allows 90 consecutive days across Portugal, Spain (Gibraltar is non-Schengen!), Mallorca, and Italy through mid-August without visa violations!',
        badge: 'Schengen 90 Days',
      },
    ],
    faqs: [
      {
        question: 'Does time spent in Gibraltar count against the Schengen 90-day clock?',
        answer:
          'No! Gibraltar is a British Overseas Territory outside the Schengen Area. Time spent berthed in Gibraltar or anchored in its waters does not count against your 90-day Schengen allowance, providing a valuable buffer.',
      },
      {
        question: 'What happens if we overstay the 90-day Schengen limit?',
        answer:
          'Overstaying can result in fines (€500–€2,000) and multi-year entry bans. Our itinerary is carefully calibrated to conclude in Italy within 85 days of Azores landfall.',
      },
    ],
    proTips: [
      'Always carry 10 photocopies of vessel documentation, crew passports, clearance zarpe, and marine liability insurance in a waterproof zip folio.',
      'Fly the yellow quarantine flag ("Q" flag) under the starboard spreader from the moment you enter territorial waters (12 NM offshore) until customs inspection is completed.',
    ],
  },
  {
    id: 'family-guest-guide',
    title: 'Family & Guest First-Timer Guide',
    subtitle: 'Demystifying life aboard a 49-foot yacht for visiting partners, friends & children',
    category: 'Guest Life & Onboarding',
    icon: '🌴',
    summary:
      'Joining S/V Sur La Mer on a coastal leg or meeting the yacht in port should be the most effortless, comfortable, and unforgettable vacation of your life. This guide demystifies packing, seasickness prevention, onboard etiquette, and shore accommodation.',
    stepsOrRules: [
      {
        title: 'Soft-Sided Duffel Bags ONLY (Zero Hard Suitcases)',
        description:
          'Sailboat lockers have curved wooden contours. Hard rolling suitcases cannot be folded and consume cabin space. Bring soft-sided collapsible duffels (Patagonia Black Hole or similar) that fold flat and slide under berths.',
        badge: 'Golden Rule',
      },
      {
        title: 'The "Mal de Mer" Seasickness Strategy',
        description:
          'Preventing seasickness is simple with advance planning: (1) Apply a Transderm Scōp (scopolamine) patch behind the ear 4 hours before departure; (2) Chew meclizine (Bonine) with ginger chews; (3) Stay on deck facing the horizon in fresh air; (4) Take the helm! Steering the boat engages inner-ear balance and eliminates queasiness.',
        badge: 'Prevention First',
      },
      {
        title: 'Lifejacket & Tether Safety Culture',
        description:
          'Safety is our top priority. The yacht provides top-tier Spinlock Deckvest inflatable lifejackets with built-in safety harnesses. Rule: PFDs are worn whenever on deck at night, in winds exceeding 20 knots, or when running offshore.',
        badge: 'Safety Culture',
      },
      {
        title: 'Starlink Onboard: Stay Connected',
        description:
          'Thanks to onboard Starlink Gen 3 maritime satellite internet, guests enjoy 50–150 Mbps Wi-Fi for remote work, family FaceTime, weather updates, and music streaming, even hundreds of miles offshore.',
        badge: 'High-Speed Wi-Fi',
      },
      {
        title: 'Two Ways to Join: Cabin Bunk vs. Harbor Villa',
        description:
          'Don’t want to sleep aboard? No problem! Meet the boat in world-class ports (Cabo, Panama, Grand Cayman, Bermuda, Mallorca, Capri), stay in our hand-picked harborfront hotels steps from our slips, and join us for daytime island-hopping, snorkeling, and sunset dinners aboard.',
        badge: 'Flexible Joining',
      },
    ],
    faqs: [
      {
        question: 'Are children welcome aboard?',
        answer:
          'Absolutely! Coastal legs and port meetups in San Blas, Grand Cayman, Exumas, and Mallorca are paradise for kids, featuring friendly pigs, sea turtles, nurse sharks, and calm, crystal-clear swimming coves.',
      },
      {
        question: 'What clothes should I pack?',
        answer:
          'Polarized sunglasses with floating strap, quick-dry swimsuits, UPF 50 sun hoodies, non-marking boat shoes or bare feet, light rain/windbreaker jacket, and reef-safe sunscreen (mineral zinc only).',
      },
    ],
    proTips: [
      'Bring polarized sunglasses with amber or green mirror lenses; they allow your eyes to penetrate tropical water and spot coral heads, rays, and dolphins from the deck.',
      'Never pump anything into the marine toilet head that has not passed through your body first (zero toilet paper or wipes; use the dedicated hygiene bins).',
    ],
  },
];
