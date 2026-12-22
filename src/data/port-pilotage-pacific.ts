import { PortPilotageDossier } from '@/types/pilotage';
import { CanonicalPortSlug } from '@/types/ports';

export type PacificPortSlug =
  | 'santa-barbara'
  | 'cabo-san-lucas'
  | 'zihuatanejo'
  | 'costa-rica'
  | 'panama-san-blas'
  | 'grand-cayman';

export const PACIFIC_PILOTAGE_DOSSIERS: Record<PacificPortSlug, PortPilotageDossier> = {
  'santa-barbara': {
    slug: 'santa-barbara',
    navarea: {
      code: 'NAVAREA XII',
      region: 'Eastern Pacific Ocean (US West Coast)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'sb-harbor-main',
        label: 'Santa Barbara Harbor & Breakwater',
        subtitle: 'Entry around Stearns Wharf into dredged harbor channel',
        chartCenter: {
          lat: 34.405,
          lon: -119.688,
          zoom: 14,
        },
        offshoreWeatherPoint: {
          lat: 34.365,
          lon: -119.695,
          label: '2.5 NM South of SB Harbor Entrance',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Sandspit shoals into entrance channel unpredictably after winter storms. Harbor dredging pipeline is frequently active. Unlit moored craft in outer roadstead east of Stearns Wharf require high vigilance.',
        minApproachDepthFt: 14,
        approachWaypoints: [
          {
            id: 'sb-wpt-1',
            code: 'SB-CH-1',
            name: 'Channel Fairway Arrival',
            lat: 34.375,
            lon: -119.685,
            role: 'landfall',
            minDepthFt: 180,
            notes: 'Clear of Santa Barbara Channel commercial shipping TSS; turn northward toward Stearns Wharf',
          },
          {
            id: 'sb-wpt-2',
            code: 'SB-RD-2',
            name: 'Stearns Wharf Seaward Turn',
            lat: 34.398,
            lon: -119.68,
            role: 'turning',
            minDepthFt: 35,
            notes: 'Leave Stearns Wharf 300 yards to starboard; line up on green breakwater light',
          },
          {
            id: 'sb-wpt-3',
            code: 'SB-ENT-3',
            name: 'Breakwater Head Channel Gate',
            lat: 34.405,
            lon: -119.688,
            role: 'entrance',
            minDepthFt: 16,
            notes: 'Favor harbor breakwater wall to starboard; stay clear of shoaling sandspit to port',
          },
          {
            id: 'sb-wpt-4',
            code: 'SB-IN-4',
            name: 'Marina Guest Dock & Harbormaster',
            lat: 34.408,
            lon: -119.692,
            role: 'marina',
            minDepthFt: 12,
            notes: 'Enter Marina Basin 1; Harbor Patrol office and guest end-tie berths straight ahead',
          },
        ],
        hazards: [
          {
            id: 'sb-sandspit-shoal',
            title: 'Breakwater Sandspit Channel Encroachment',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 34.406,
            lon: -119.689,
            radiusNm: 0.15,
            triggerCondition: 'Winter swells & continuous longshore sand drift',
            detail:
              'Littoral sand drift builds a submerged spit off the breakwater tip, narrowing the marked 15-ft channel and creating shoals as shallow as 7–8 ft MLLW.',
            mitigation:
              'Contact Harbor Patrol on VHF 12 for latest bathymetric sounding; hug the concrete breakwater wall within 50–70 ft at mid-to-rising tide.',
          },
          {
            id: 'sb-kelp-beds',
            title: 'Dense Giant Kelp Canopies & Crab Traps',
            category: 'fishing-gear',
            severity: 'caution',
            lat: 34.395,
            lon: -119.675,
            radiusNm: 0.6,
            triggerCondition: 'Summer through late autumn Macrocystis bloom',
            detail:
              'Extensive kelp mats float off the 30–50 ft depth contour. Commercial crab and lobster trap buoys with floating poly lines sit concealed within kelp fringes.',
            mitigation:
              'Post a forward lookout; maintain clear open water corridor; shift engine to neutral immediately if kelp wraps prop or engine temp climbs.',
          },
          {
            id: 'sb-channel-shipping',
            title: 'Santa Barbara Channel TSS Cargo Traffic',
            category: 'shipping-traffic',
            severity: 'caution',
            lat: 34.35,
            lon: -119.7,
            radiusNm: 2.0,
            triggerCondition: '24/7 continuous commercial containership transits',
            detail:
              'Large deep-draft vessels transit the Channel Islands Traffic Separation Scheme at 18–22 kts, 4 NM offshore from harbor approaches.',
            mitigation:
              'Cross traffic lanes at right angles; maintain continuous AIS watch and monitor VHF 16/13.',
          },
          {
            id: 'sb-roadstead-moorings',
            title: 'Stearns Wharf Unlit Roadstead Moored Craft',
            category: 'swell-surge',
            severity: 'advisory',
            lat: 34.402,
            lon: -119.682,
            radiusNm: 0.4,
            triggerCondition: 'Night approach or southerly groundswell',
            detail:
              'Dozens of private vessels are moored in the open roadstead east of the pier; many are unlit or yaw wildly when south swell rolls past the point.',
            mitigation:
              'Never cut through the roadstead mooring field at night; remain in the marked dredged channel approach corridor.',
          },
        ],
        navaids: [
          {
            id: 'sb-light-1',
            name: 'Santa Barbara Harbor Light',
            type: 'lighthouse',
            characteristic: 'Fl G 4s',
            rangeNm: 7,
            lat: 34.4063,
            lon: -119.6888,
            notes: 'Green light on white cylindrical structure at eastern extremity of breakwater',
          },
          {
            id: 'sb-light-2',
            name: 'Stearns Wharf Light',
            type: 'beacon',
            characteristic: 'Fl R 6s',
            rangeNm: 5,
            lat: 34.4105,
            lon: -119.6845,
            notes: 'Red light on seaward southeast corner of historic wooden wharf',
          },
          {
            id: 'sb-buoy-sb',
            name: 'Santa Barbara Lighted Whistle Buoy SB',
            type: 'buoy',
            characteristic: 'Mo (A) W',
            rangeNm: 4,
            lat: 34.397,
            lon: -119.682,
            notes: 'Red and white stripes, marks harbor approach channel centerline from offshore',
          },
        ],
        bailoutHarbors: [
          {
            id: 'sb-bailout-ventura',
            name: 'Ventura Harbor',
            lat: 34.25,
            lon: -119.268,
            distanceNm: 22.5,
            bearingDeg: 118,
            shelterFrom: 'All winds; totally enclosed harbor behind deep-water breakwaters',
            notes: '24-hour fuel dock, commercial boatyard with 150-ton lift, full marina guest berthing.',
          },
          {
            id: 'sb-bailout-pelican-bay',
            name: 'Pelican Bay (Santa Cruz Island)',
            lat: 34.032,
            lon: -119.702,
            distanceNm: 22.1,
            bearingDeg: 182,
            shelterFrom: 'Northwest, west, and southwest swell and winds',
            notes: 'Deep-water sheltered island cove in 30–45 ft sand/mud under high cliffs. Park permit required to hike.',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '4.5 ft mean range, 7.2 ft extreme spring range',
      currentNotes:
        'Santa Barbara Channel oceanic current sets east-southeast at 0.5–1.2 kts. Very slight cross-current (<0.5 kts) across breakwater entrance.',
      swellExposure:
        'Protected from dominant NW winter groundswell by Point Conception and Channel Islands; exposed to direct South and SW tropical/hurricane swells.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Distress & Calling (USCG / Harbor Patrol)' },
        { channel: 'VHF 12', service: 'Santa Barbara Harbor Patrol Working Channel' },
        { channel: 'VHF 71', service: 'Santa Barbara Marine Fuel Dock Operations' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'United States Domestic Departure / CBP Port Code 2707',
      officeHours: 'Harbor Patrol: 24/7 on water; Administrative Office: 08:00–17:00 daily',
      requiredDocs: [
        'USCG Certificate of Documentation or State Vessel Registration',
        'Valid Passports for all voyage crew members',
        'FCC Ship Station Radio License with MMSI verification',
        'Proof of Marine Liability Insurance ($500,000 minimum)',
        'California Boater Card for skippers operating motorized vessels',
      ],
      steps: [
        {
          step: '1. Harbor Patrol Arrival Notification',
          detail: 'Hail Santa Barbara Harbor Patrol on VHF 12 upon rounding the breakwater to request guest slip or end-tie allocation.',
        },
        {
          step: '2. Docking & Vessel Registration',
          detail: 'Tie up at the Harbor Patrol guest dock on Marina 1 perimeter; present vessel registration and insurance at the office window.',
        },
        {
          step: '3. Pre-Departure Safety Inspection & Manifest',
          detail: 'File a voluntary offshore float plan and crew manifest with Harbor Patrol prior to setting course for Cabo San Lucas.',
        },
      ],
      feesAndTiming: 'Guest slip fee $1.75/ft/day (includes potable water, pump-out, and 30A power). 14-day maximum stay.',
      customsGotchas:
        'Domestic port of departure. When returning from Mexico, clearing through CBP ROAM mobile app or reporting to a designated CBP port of entry (San Diego / San Pedro) is mandatory before re-entering Santa Barbara.',
    },
    portServices: {
      fuelDock:
        'Waterfront fuel dock on breakwater pier; high-flow ValvTect marine diesel and ethanol-free 89 gasoline; controlling depth 14 ft MLLW.',
      waterQuality: 'Municipal city water on all docks; tested potable, excellent quality for tank topping.',
      haulOutMaxTons: '100-ton Marine Travelift at Harbor Marine Works; handles up to 21 ft beam and 10 ft draft.',
      repairCapabilities: [
        'Certified Yanmar, Perkins, and Cummins marine diesel mechanics',
        'Full yacht rigging shop with wire swaging up to 12mm and Dyneema splicing',
        'Marine electrical (Victron / Mastervolt / NMEA2000 specialists)',
        'Fiberglass, gelcoat, and composite hull repairs',
      ],
      chandleryAndProvisioning:
        'Harbor Marine Supply located directly on harbor apron; West Marine 1.5 miles inland. Trader Joe’s and Ralph’s 10-minute taxi for provisions.',
      medicalAndEmergency:
        'Santa Barbara Cottage Hospital (Level II Trauma Center) 2.5 miles inland. In emergency, call 911 or hail US Coast Guard on VHF 16.',
    },
    externalBriefingLinks: [
      { label: 'Santa Barbara Waterfront Department', url: 'https://santabarbaraca.gov/harbor', kind: 'customs' },
      { label: 'NGA NAVAREA XII Navigation Warnings', url: 'https://msi.nga.mil/NavWarnings', kind: 'warnings' },
      { label: 'Windy — Santa Barbara Channel Marine Weather', url: 'https://www.windy.com/?34.40,-119.69,11', kind: 'weather' },
      { label: 'NOAA Nautical Chart 18725 (Santa Barbara)', url: 'https://www.charts.noaa.gov/OnLineViewer/18725.shtml', kind: 'charts' },
    ],
  },

  'cabo-san-lucas': {
    slug: 'cabo-san-lucas',
    navarea: {
      code: 'NAVAREA XII',
      region: 'Eastern Pacific Ocean (Mexican Pacific Coast)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'cabo-bay-main',
        label: "Land's End & Cabo Harbor",
        subtitle: 'Rounding Cabo Falso into Bahía San Lucas and inner marina channel',
        chartCenter: {
          lat: 22.882,
          lon: -109.908,
          zoom: 14,
        },
        offshoreWeatherPoint: {
          lat: 22.83,
          lon: -109.915,
          label: '3.2 NM South of Cabo Falso',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Dense unlit panga water taxi traffic and high-speed sportfishing yachts run through bay until late evening. Reflected swell off El Arco cliffs causes heavy rolling. Inner marina channel entry is narrow and requires strict VHF monitoring.',
        minApproachDepthFt: 18,
        approachWaypoints: [
          {
            id: 'csl-wpt-1',
            code: 'CSL-OFF-1',
            name: 'Cabo Falso Landfall Waypoint',
            lat: 22.835,
            lon: -109.92,
            role: 'landfall',
            minDepthFt: 300,
            notes: 'Open ocean waypoint clearing Pacific swell around Cabo Falso lighthouse; stay 1.5 NM off rocky shore',
          },
          {
            id: 'csl-wpt-2',
            code: 'CSL-ARCH-2',
            name: 'El Arco & Land’s End Rounding',
            lat: 22.872,
            lon: -109.885,
            role: 'turning',
            minDepthFt: 120,
            notes: 'Give Land’s End and Pelican Rock 0.4 NM clearance to avoid violent backwash surge',
          },
          {
            id: 'csl-wpt-3',
            code: 'CSL-BAY-3',
            name: 'Bahía San Lucas Outer Gate',
            lat: 22.885,
            lon: -109.902,
            role: 'entrance',
            minDepthFt: 45,
            notes: 'Enter sheltered bay waters; turn 260°T toward the illuminated marina entrance jetties',
          },
          {
            id: 'csl-wpt-4',
            code: 'CSL-JET-4',
            name: 'Marina Entrance Channel Jetties',
            lat: 22.884,
            lon: -109.911,
            role: 'entrance',
            minDepthFt: 18,
            notes: 'Transit between green (starboard) and red (port) jetty lights; keep speed under 5 kts',
          },
          {
            id: 'csl-wpt-5',
            code: 'CSL-DOCK-5',
            name: 'IGY Marina Cabo San Lucas Berth',
            lat: 22.886,
            lon: -109.914,
            role: 'marina',
            minDepthFt: 16,
            notes: 'Clearance dock and dockmaster office to port; high-flow fuel dock to starboard',
          },
        ],
        hazards: [
          {
            id: 'csl-panga-traffic',
            title: 'High-Speed Sportfishing & Panga Swarms',
            category: 'shipping-traffic',
            severity: 'critical',
            lat: 22.883,
            lon: -109.905,
            radiusNm: 0.8,
            triggerCondition: 'Daily 06:00–08:00 departure and 15:00–17:30 return rush',
            detail:
              'Over 200 high-speed charter sportfishers, unlit pangas, and jet-skis cross the inner bay at 20–30 kts with erratic wake patterns.',
            mitigation:
              'Post dedicated lookouts port and starboard; run all navigation lights early; maintain 5–6 knots steerage in channel.',
          },
          {
            id: 'csl-lands-end-swell',
            title: 'Land’s End Reflected Surge & Backwash',
            category: 'swell-surge',
            severity: 'caution',
            lat: 22.875,
            lon: -109.89,
            radiusNm: 0.5,
            triggerCondition: 'Heavy SW or S Pacific groundswell meeting sheer cliffs',
            detail:
              'Pacific groundswell reflects off El Arco cliffs creating steep, pyramid waves up to 10 ft with zero regular period.',
            mitigation:
              'Pass at least 0.5 NM south of Los Frailes / Land’s End pinnacle before turning into bay.',
          },
          {
            id: 'csl-inner-bar',
            title: 'Inner Entrance Jetty Shoal',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 22.884,
            lon: -109.91,
            radiusNm: 0.1,
            triggerCondition: 'Post-tropical storm sand deposition',
            detail:
              'Sand accumulates off east jetty elbow, encroaching into the narrow marked fairway.',
            mitigation:
              'Favor center-to-starboard side of inbound channel; verify sounder reads >15 ft.',
          },
          {
            id: 'csl-medano-anchorage',
            title: 'Medano Bay Dragging Danger & Jet Ski Zone',
            category: 'current-tide',
            severity: 'advisory',
            lat: 22.89,
            lon: -109.898,
            radiusNm: 0.6,
            triggerCondition: 'Steep sand shelf with poor holding in southeast blow',
            detail:
              'Steep seabed drops from 20 ft to 120 ft quickly; anchors drag easily when afternoon chop builds.',
            mitigation:
              'Use 6:1 scope with heavy all-chain rode; set anchor alarm; consider marina slip in bad weather.',
          },
        ],
        navaids: [
          {
            id: 'csl-light-falso',
            name: 'Faro de Cabo Falso Light',
            type: 'lighthouse',
            characteristic: 'Fl W 5s',
            rangeNm: 22,
            lat: 22.8465,
            lon: -109.9525,
            notes: 'Historic octagonal white concrete tower on high cliff; prime landfall mark for southern Baja tip',
          },
          {
            id: 'csl-light-arco',
            name: 'Punta Cabeza de Ballena / Land’s End Light',
            type: 'beacon',
            characteristic: 'Fl(2) W 10s',
            rangeNm: 14,
            lat: 22.876,
            lon: -109.887,
            notes: 'Marks outermost rock pinnacle of Baja California peninsula',
          },
          {
            id: 'csl-light-east-jetty',
            name: 'Cabo Marina East Jetty Light',
            type: 'buoy',
            characteristic: 'Fl G 3s',
            rangeNm: 5,
            lat: 22.8838,
            lon: -109.9095,
            notes: 'Green light on starboard entrance breakwater head',
          },
          {
            id: 'csl-light-west-jetty',
            name: 'Cabo Marina West Jetty Light',
            type: 'buoy',
            characteristic: 'Fl R 3s',
            rangeNm: 5,
            lat: 22.8841,
            lon: -109.9105,
            notes: 'Red light on port entrance breakwater head',
          },
        ],
        bailoutHarbors: [
          {
            id: 'csl-bailout-chileno',
            name: 'Bahía Chileno',
            lat: 22.95,
            lon: -109.815,
            distanceNm: 8.2,
            bearingDeg: 62,
            shelterFrom: 'West, northwest, and north winds; protected cove',
            notes: 'Anchorage in 25–35 ft sand with clear water; luxury resort ashore; no fuel.',
          },
          {
            id: 'csl-bailout-san-jose',
            name: 'Puerto Los Cabos (San José del Cabo)',
            lat: 23.06,
            lon: -109.67,
            distanceNm: 18.5,
            bearingDeg: 54,
            shelterFrom: 'All winds inside modern enclosed marina basin',
            notes: 'Full service marina with fuel dock, marine travelift (150 ton), and customs/immigration office.',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '4.8 ft spring range, 3.2 ft mean range',
      currentNotes:
        'Strong tidal rips (1.5–2.5 kts) wrap around Land’s End where Pacific Ocean meets Sea of Cortez. Counter-clockwise eddy inside bay.',
      swellExposure:
        'Completely exposed to South and SE swells; sheltered from NW winter winds inside bay.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Capitanía de Puerto / Distress & Calling' },
        { channel: 'VHF 22A', service: 'Mexican Navy Station (Armada de México)' },
        { channel: 'VHF 88A', service: 'IGY Marina Cabo San Lucas Dockmaster' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Mexican Port of Entry (Capitanía de Puerto de Cabo San Lucas)',
      officeHours: 'Capitanía: 08:30–14:30 Mon–Fri; Migración (INM): 08:00–20:00 daily',
      requiredDocs: [
        'Original Boat Documentation or Certificate of Registry',
        'Temporary Import Permit (TIP) from Banjercito',
        'Passports for all crew members valid 6+ months',
        'FMM Tourist Cards (pre-paid online or at INM terminal)',
        'Crew List Manifest (4 copies with passport numbers)',
        'Clearance Zarpe from last foreign port of call',
        'International Marine Liability Insurance naming Mexico coverage',
      ],
      steps: [
        {
          step: '1. Port Captaincy Notification',
          detail: 'Hail Cabo Port Captain on VHF 16 upon entering bay; state international arrival and request clearance instructions.',
        },
        {
          step: '2. Quarantine Inspection (Sanidad)',
          detail: 'Fly yellow Q-flag; await agricultural inspection officer at marina clearance slip before crew disembarks.',
        },
        {
          step: '3. Immigration (INM)',
          detail: 'Present crew passports and online FMM payment receipts at the terminal CIS building for entry stamping.',
        },
        {
          step: '4. Port Captain Clearance & National Zarpe',
          detail: 'Pay port entrance fees, obtain inward clearance stamp, and file domestic cruising permits (Zarpe de Cabotaje).',
        },
      ],
      feesAndTiming: 'Total check-in fees approx $95–$140 USD depending on vessel gross tonnage. Allow 3–5 hours for all agencies.',
      customsGotchas:
        'Drone laws strictly enforced in Mexico; drones must be declared upon arrival. Never bring firearms or ammunition aboard under any circumstances. Keep original paper TIP on boat at all times.',
    },
    portServices: {
      fuelDock:
        'IGY Marina fuel dock operates 07:00–18:00 daily; ultra-low sulfur marine diesel and premium gasoline; high-flow nozzles available. 18 ft depth at low water.',
      waterQuality: 'Desalinated RO water available on all IGY slips; verified potable and safe for yacht tanks.',
      haulOutMaxTons: 'No haul-out yard in inner harbor; nearest travelift (150-ton) is at Puerto Los Cabos (18 NM northeast).',
      repairCapabilities: [
        'Certified Caterpillar, Cummins, and Yanmar diesel technicians',
        'Electronics & B&G / Raymarine / Simrad specialists in marina plaza',
        'Professional diver hull cleaning and prop fouling services on VHF 88A',
        'Emergency stainless steel fabrication and welding',
      ],
      chandleryAndProvisioning:
        'Marine Hardware Cabo in marina promenade; Walmart, Costco, and Chedraui Selecto 10 minutes by taxi for major offshore provisioning.',
      medicalAndEmergency:
        'H+ Hospital Los Cabos (Full emergency & trauma) 12 min drive. Capitanía SAR / Armada de México: VHF 16.',
    },
    externalBriefingLinks: [
      { label: 'IGY Marina Cabo San Lucas Official', url: 'https://www.igymarinas.com/marinas/marina-cabo-san-lucas', kind: 'customs' },
      { label: 'Noonsite Cabo San Lucas Pilotage', url: 'https://www.noonsite.com/place/mexico/baja-california/cabo-san-lucas/', kind: 'customs' },
      { label: 'Windy — Cabo San Lucas Marine Forecast', url: 'https://www.windy.com/?22.88,-109.91,11', kind: 'weather' },
      { label: 'NGA NAVAREA XII Navigation Warnings', url: 'https://msi.nga.mil/NavWarnings', kind: 'warnings' },
    ],
  },

  'zihuatanejo': {
    slug: 'zihuatanejo',
    navarea: {
      code: 'NAVAREA XII',
      region: 'Eastern Pacific Ocean (Mexican Gold Coast)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'zihua-bay',
        label: 'Bahía de Zihuatanejo & Las Gatas',
        subtitle: 'Approach around Punta Garrobo into protected amphitheater bay',
        chartCenter: {
          lat: 17.632,
          lon: -101.55,
          zoom: 14,
        },
        offshoreWeatherPoint: {
          lat: 17.58,
          lon: -101.56,
          label: '3.4 NM South of Punta Garrobo',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Entrance is wide and deep (>60 ft), but unlit local fishing skiffs (pangas) anchor across the bay. Las Gatas pre-Columbian reef barrier breaks heavily at low water. Municipal pier is dimly lit.',
        minApproachDepthFt: 25,
        approachWaypoints: [
          {
            id: 'zih-wpt-1',
            code: 'ZIH-OFF-1',
            name: 'Offshore Fairway Waypoint',
            lat: 17.585,
            lon: -101.57,
            role: 'landfall',
            minDepthFt: 180,
            notes: 'Pacific deep-water arrival 3 NM SW of Punta Garrobo lighthouse',
          },
          {
            id: 'zih-wpt-2',
            code: 'ZIH-GAR-2',
            name: 'Punta Garrobo Light Rounding',
            lat: 17.615,
            lon: -101.558,
            role: 'turning',
            minDepthFt: 85,
            notes: 'Round Punta Garrobo keeping 0.4 NM off rocky bluffs; steer 045°T into center of bay',
          },
          {
            id: 'zih-wpt-3',
            code: 'ZIH-ENT-3',
            name: 'Bahía Entrance Gate',
            lat: 17.63,
            lon: -101.55,
            role: 'entrance',
            minDepthFt: 55,
            notes: 'Pass between Playa Las Gatas reef to starboard and Punta San Esteban to port',
          },
          {
            id: 'zih-wpt-4',
            code: 'ZIH-ANC-4',
            name: 'Playa La Ropa Anchorage Berth',
            lat: 17.635,
            lon: -101.542,
            role: 'anchorage',
            minDepthFt: 28,
            notes: 'Drop hook in 25–30 ft clean sand; excellent holding; dinghy beach access to restaurants',
          },
          {
            id: 'zih-wpt-5',
            code: 'ZIH-PIER-5',
            name: 'Municipal Pier & Port Captaincy',
            lat: 17.641,
            lon: -101.553,
            role: 'marina',
            minDepthFt: 14,
            notes: 'Dinghy landing at inner pier steps for Port Captain & Immigration clearance',
          },
        ],
        hazards: [
          {
            id: 'zih-las-gatas-reef',
            title: 'Las Gatas Submerged Artificial Reef',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 17.625,
            lon: -101.542,
            radiusNm: 0.3,
            triggerCondition: 'Low tide and southerly swell',
            detail:
              'Pre-Columbian stone breakwater barrier reef lies just below the surface extending 400m off Las Gatas beach. Unlit and breaks violently in swell.',
            mitigation:
              'Do not approach Las Gatas beach under keel; stay west of 101°32.8\'W until north of 17°37.8\'N.',
          },
          {
            id: 'zih-solitaria-rock',
            title: 'Roca Negra / Piedra Solitaria Pinnacle',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 17.608,
            lon: -101.556,
            radiusNm: 0.2,
            triggerCondition: 'Poor visibility or night passage',
            detail:
              'Isolated jagged rock pinnacle rises steeply from 90 ft depth 0.8 NM south of Punta Garrobo; breaks heavily in oceanic swell.',
            mitigation:
              'Give Punta Garrobo and offshore rocks at least 0.5 NM clearance when arriving from south.',
          },
          {
            id: 'zih-panga-anchors',
            title: 'Unlit Artisanal Panga Fleets & Gillnets',
            category: 'fishing-gear',
            severity: 'caution',
            lat: 17.633,
            lon: -101.548,
            radiusNm: 0.5,
            triggerCondition: 'Nightfall to dawn',
            detail:
              'Local fishermen anchor unlit wooden skiffs across bay center and set surface gillnets marked only with small plastic bottles.',
            mitigation:
              'Enter bay at idle speed (<5 kts); assign dedicated forward watch with high-power searchlight.',
          },
          {
            id: 'zih-swell-surge',
            title: 'Playa La Ropa Swell Surge & Beam Roll',
            category: 'swell-surge',
            severity: 'advisory',
            lat: 17.636,
            lon: -101.54,
            radiusNm: 0.4,
            triggerCondition: 'Long-period South Pacific groundswell',
            detail:
              'Swell wraps around Punta Garrobo creating an uncomfortable 2–4 ft beam roll for monohulls at anchor.',
            mitigation:
              'Deploy a bridle or stern anchor to hold bow into swell, or anchor deeper toward northern downtown corner.',
          },
        ],
        navaids: [
          {
            id: 'zih-light-garrobo',
            name: 'Punta Garrobo Lighthouse',
            type: 'lighthouse',
            characteristic: 'Fl W 6s',
            rangeNm: 18,
            lat: 17.618,
            lon: -101.554,
            notes: 'White concrete tower on cliff 110m above sea level; prominent approach seamark',
          },
          {
            id: 'zih-light-esteban',
            name: 'Punta San Esteban Light',
            type: 'beacon',
            characteristic: 'Fl G 4s',
            rangeNm: 7,
            lat: 17.632,
            lon: -101.56,
            notes: 'Marks western entry point of inner bay',
          },
          {
            id: 'zih-light-pier',
            name: 'Zihuatanejo Muelle Fiscal Light',
            type: 'beacon',
            characteristic: 'Fl R 3s',
            rangeNm: 4,
            lat: 17.6415,
            lon: -101.5535,
            notes: 'Red light on head of municipal commercial and passenger pier',
          },
        ],
        bailoutHarbors: [
          {
            id: 'zih-bailout-ixtapa',
            name: 'Marina Ixtapa',
            lat: 17.668,
            lon: -101.605,
            distanceNm: 5.4,
            bearingDeg: 315,
            shelterFrom: 'All winds; enclosed man-made canal marina',
            notes: 'Modern marina with slips, fuel dock, power and water; entrance channel can break in high SW swell.',
          },
          {
            id: 'zih-bailout-papanoa',
            name: 'Puerto Vicente Guerrero (Papanoa)',
            lat: 17.28,
            lon: -101.05,
            distanceNm: 36.0,
            bearingDeg: 128,
            shelterFrom: 'North, northwest and west winds behind breakwater',
            notes: 'Protected commercial breakwater harbor with calm water and fuel availability.',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '3.2 ft mean range',
      currentNotes:
        'Minimal current within bay (<0.3 kts). Oceanic Costa Rica Coastal Current flows WNW at 0.5–1.0 kt outside Punta Garrobo.',
      swellExposure:
        'Well protected from NW winter swells; open to south and SW summer swells.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Capitanía de Puerto / Calling & Distress' } as const,
        { channel: 'VHF 22A', service: 'Mexican Navy Station (Sector Naval Zihuatanejo)' },
        { channel: 'VHF 68', service: 'Cruiser Net (08:30 Mon–Sat)' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Mexican Port of Entry (Capitanía de Puerto de Zihuatanejo)',
      officeHours: '08:30–15:00 Mon–Fri',
      requiredDocs: [
        'Crew Passports & FMM Tourist Cards',
        'Ship Documentation & Mexican TIP (Temporary Import Permit)',
        'Domestic Zarpe from prior Mexican port (or Foreign Zarpe)',
        'Crew List Manifest (4 copies)',
        'Mexican Marine Liability Insurance Policy',
      ],
      steps: [
        {
          step: '1. Port Authority Hail',
          detail: 'Call Capitanía de Puerto on VHF 16 upon dropping anchor in Bahía de Zihuatanejo.',
        },
        {
          step: '2. Dinghy to Municipal Pier',
          detail: 'Land dinghy at downtown municipal pier steps; pay small pier landing fee ($20 MXN).',
        },
        {
          step: '3. Capitanía Office Clearance',
          detail: 'Walk 2 blocks to Capitanía building; submit Zarpe and crew manifest for domestic clearance stamp.',
        },
        {
          step: '4. Immigration (INM) Inspection',
          detail: 'Visit INM office on downtown waterfront if arriving directly from an international port.',
        },
      ],
      feesAndTiming: 'Check-in fee approx $400–$600 MXN (~$25–$35 USD). Processing time typically 1–2 hours.',
      customsGotchas:
        'Dinghy theft can occur at municipal pier; use a stainless chain and padlock. Never leave dinghy unattended on open beach overnight.',
    },
    portServices: {
      fuelDock:
        'No yacht fuel dock in Zihuatanejo bay. Diesel must be ferried via jerry jugs from Pemex station (0.5 mi) or take boat 5 NM around to Marina Ixtapa fuel dock.',
      waterQuality:
        'Town water is not recommended for direct drinking without filtration. Purified 20-liter garrafones delivered to pier steps by local panga operators.',
      haulOutMaxTons:
        'No haulout facilities in Zihuatanejo bay. Nearest travelift (40 tons) is at Marina Ixtapa or Acapulco (120 NM south).',
      repairCapabilities: [
        'Experienced local outboard and diesel mechanics on call via VHF 68',
        'Local stainless steel welding and custom bracket fabrication',
        'Skilled fiberglass repair specialists',
      ],
      chandleryAndProvisioning:
        'Mercado Central in town center offers exceptional fresh fruits, vegetables, and seafood; Soriana and Sam’s Club 10 min by taxi.',
      medicalAndEmergency:
        'Hospital General de Zihuatanejo 5 min drive. Red Cross (Cruz Roja) ambulance: dial 911 or hail Port Captain on VHF 16.',
    },
    externalBriefingLinks: [
      { label: 'Secretaría de Marina (SEMAR) Port Captaincy', url: 'https://www.gob.mx/semar', kind: 'customs' },
      { label: 'Noonsite Zihuatanejo Pilotage Guide', url: 'https://www.noonsite.com/place/mexico/pacific-coast/zihuatanejo/', kind: 'customs' },
      { label: 'Windy — Zihuatanejo Bay Forecast', url: 'https://www.windy.com/?17.64,-101.55,11', kind: 'weather' },
      { label: 'NGA NAVAREA XII Navigation Warnings', url: 'https://msi.nga.mil/NavWarnings', kind: 'warnings' },
    ],
  },

  'costa-rica': {
    slug: 'costa-rica',
    navarea: {
      code: 'NAVAREA XII',
      region: 'Eastern Pacific Ocean (Central America)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'golfo-dulce-golfito',
        label: 'Golfo Dulce & Golfito Entry',
        subtitle: 'Inbound channel through Golfo Dulce fjord into landlocked Golfito harbor',
        chartCenter: {
          lat: 8.63,
          lon: -83.17,
          zoom: 13,
        },
        offshoreWeatherPoint: {
          lat: 8.35,
          lon: -83.35,
          label: '4 NM South of Cabo Matapalo',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Golfo Dulce is deep (>300 ft) and clear, but Golfito inner entrance channel has a tight dogleg between sand flats. Unlit timber and tree trunks wash out of rivers after tropical downpours.',
        minApproachDepthFt: 22,
        approachWaypoints: [
          {
            id: 'cr-wpt-1',
            code: 'GD-MAT-1',
            name: 'Cabo Matapalo Oceanic Landfall',
            lat: 8.36,
            lon: -83.27,
            role: 'landfall',
            minDepthFt: 180,
            notes: 'Clear of Cabo Matapalo point; stay 2 NM off to avoid violent surf and rip currents',
          },
          {
            id: 'cr-wpt-2',
            code: 'GD-MID-2',
            name: 'Golfo Dulce Central Channel',
            lat: 8.52,
            lon: -83.25,
            role: 'turning',
            minDepthFt: 220,
            notes: 'Deep water fjord run up Golfo Dulce; bioluminescence and dolphin pods frequent',
          },
          {
            id: 'cr-wpt-3',
            code: 'GOL-OUT-3',
            name: 'Golfito Outer Channel Fairway',
            lat: 8.625,
            lon: -83.185,
            role: 'turning',
            minDepthFt: 48,
            notes: 'Turn east toward Golfito inner passage; line up on entrance range marks',
          },
          {
            id: 'cr-wpt-4',
            code: 'GOL-ENT-4',
            name: 'Golfito Dogleg Channel Gate',
            lat: 8.632,
            lon: -83.17,
            role: 'entrance',
            minDepthFt: 24,
            notes: 'Pass between mangroves and sandspit into protected inner harbor',
          },
          {
            id: 'cr-wpt-5',
            code: 'GOL-MAR-5',
            name: 'Banana Bay Marina / Fish Hook Berth',
            lat: 8.64,
            lon: -83.165,
            role: 'marina',
            minDepthFt: 18,
            notes: 'Marina slips and government customs dock located along eastern shore',
          },
        ],
        hazards: [
          {
            id: 'cr-flotsam-trees',
            title: 'Rainforest River Logs & Deadhead Timber',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 8.62,
            lon: -83.2,
            radiusNm: 1.5,
            triggerCondition: 'Heavy afternoon tropical downpours flushing mountain rivers',
            detail:
              'Massive whole tree trunks with submerged root balls wash out of Rio Coto Colorado and Rio Esquinas into the Golfito entrance channel.',
            mitigation:
              'Post a bow lookout with polarized sunglasses in daylight; avoid night transit into the inner channel after thunderstorm activity.',
          },
          {
            id: 'cr-matapalo-rip',
            title: 'Cabo Matapalo Swell Refraction & Overfalls',
            category: 'swell-surge',
            severity: 'caution',
            lat: 8.37,
            lon: -83.29,
            radiusNm: 1.0,
            triggerCondition: 'Outgoing ebb tide meeting South Pacific groundswell',
            detail:
              'Powerful standing waves and swirling eddy currents form off Cabo Matapalo point over shallow rock ledges.',
            mitigation:
              'Give Cabo Matapalo at least 2.5 NM clearance when entering Golfo Dulce.',
          },
          {
            id: 'cr-golfito-sandspit',
            title: 'Golfito Inner Sandbar Encroachment',
            category: 'current-tide',
            severity: 'caution',
            lat: 8.63,
            lon: -83.175,
            radiusNm: 0.3,
            triggerCondition: 'Low spring tide',
            detail:
              'Western entrance spit dries at low water; tidal current sets strongly across the narrow 100-meter channel.',
            mitigation:
              'Stay strictly on channel centerline; maintain minimum 4 kts steerage against 2-kt ebb current.',
          },
          {
            id: 'cr-squall-chubascos',
            title: 'Golfo Dulce Gap Squalls (Chubascos)',
            category: 'wind-acceleration',
            severity: 'advisory',
            lat: 8.55,
            lon: -83.22,
            radiusNm: 3.0,
            triggerCondition: 'Late afternoon humid convective storm buildup',
            detail:
              'Sudden ferocious downburst winds can exceed 40–50 kts within 5 minutes, blowing violently out of mountain valleys.',
            mitigation:
              'Stow awnings early; ensure anchor has ample scope in mud; keep engine on standby during squalls.',
          },
        ],
        navaids: [
          {
            id: 'cr-light-matapalo',
            name: 'Cabo Matapalo Light',
            type: 'lighthouse',
            characteristic: 'Fl W 10s',
            rangeNm: 16,
            lat: 8.382,
            lon: -83.287,
            notes: 'White tower on southern tip of Osa Peninsula marking western entry to Golfo Dulce',
          },
          {
            id: 'cr-light-volcancito',
            name: 'Punta Volcancito Light',
            type: 'beacon',
            characteristic: 'Fl(2) G 6s',
            rangeNm: 6,
            lat: 8.628,
            lon: -83.178,
            notes: 'Green beacon on north point of Golfito entrance channel',
          },
          {
            id: 'cr-light-range-front',
            name: 'Golfito Range Front Beacon',
            type: 'beacon',
            characteristic: 'Q W',
            rangeNm: 5,
            lat: 8.638,
            lon: -83.16,
            notes: 'Quick-flashing white light marking harbor inbound center track',
          },
        ],
        bailoutHarbors: [
          {
            id: 'cr-bailout-jimenez',
            name: 'Puerto Jiménez Anchorage',
            lat: 8.535,
            lon: -83.305,
            distanceNm: 10.2,
            bearingDeg: 235,
            shelterFrom: 'West, northwest, and north winds across Golfo Dulce',
            notes: 'Anchorage in 20–30 ft mud off pier; small town with eco-tourism amenities and fuel via cans.',
          },
          {
            id: 'cr-bailout-zancudo',
            name: 'Playa Zancudo Anchorage',
            lat: 8.515,
            lon: -83.15,
            distanceNm: 7.5,
            bearingDeg: 170,
            shelterFrom: 'Easterly and northeasterly breezes; calm water',
            notes: 'Sheltered anchorage in outer Golfo Dulce inside mouth of Rio Coto.',
          },
        ],
      },
      {
        id: 'bahia-drake',
        label: 'Bahía Drake & Corcovado',
        subtitle: 'Wilderness anchorage off Corcovado National Park on Osa Peninsula',
        chartCenter: {
          lat: 8.69,
          lon: -83.67,
          zoom: 13,
        },
        offshoreWeatherPoint: {
          lat: 8.71,
          lon: -83.74,
          label: '4.5 NM NW of Punta Agujitas',
        },
        nightEntryVerdict: 'Daylight Only',
        nightEntryNotes:
          'Open roadstead anchorage with submerged rock pinnacles (Roca Viuda) off Punta Agujitas. No lighted marks. Heavy Pacific surf breaks on beach. Arrive with good overhead light.',
        minApproachDepthFt: 25,
        approachWaypoints: [
          {
            id: 'drk-wpt-1',
            code: 'DRK-OFF-1',
            name: 'Bahía Drake Seaward Approach',
            lat: 8.73,
            lon: -83.75,
            role: 'landfall',
            minDepthFt: 180,
            notes: 'Offshore approach clearing Isla del Caño shipping channel',
          },
          {
            id: 'drk-wpt-2',
            code: 'DRK-ISL-2',
            name: 'Punta Agujitas Outer Safe Line',
            lat: 8.715,
            lon: -83.7,
            role: 'turning',
            minDepthFt: 65,
            notes: 'Stay 1 NM off Punta Agujitas to clear Roca Viuda reef',
          },
          {
            id: 'drk-wpt-3',
            code: 'DRK-MID-3',
            name: 'Bahía Drake Roadstead Gate',
            lat: 8.698,
            lon: -83.675,
            role: 'entrance',
            minDepthFt: 40,
            notes: 'Steer into middle of bay away from surf line',
          },
          {
            id: 'drk-wpt-4',
            code: 'DRK-ANC-4',
            name: 'Corcovado Wilderness Anchorage',
            lat: 8.69,
            lon: -83.668,
            role: 'anchorage',
            minDepthFt: 26,
            notes: 'Drop anchor in 25–30 ft sand; scarlet macaws overhead; river mouth to east',
          },
        ],
        hazards: [
          {
            id: 'drk-roca-viuda',
            title: 'Roca Viuda Submerged Pinnacles',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 8.705,
            lon: -83.692,
            radiusNm: 0.4,
            triggerCondition: 'High tide or breaking swell at low tide',
            detail:
              'Isolated jagged rock awash 0.5 NM NW of Punta Agujitas; breaks heavily in groundswell but invisible at high water.',
            mitigation:
              'Give Punta Agujitas a minimum 1.0 NM wide berth until deep inside the bay.',
          },
          {
            id: 'drk-surf-beach',
            title: 'Rio Agujitas Heavy Beach Shorebreak',
            category: 'swell-surge',
            severity: 'caution',
            lat: 8.692,
            lon: -83.665,
            radiusNm: 0.3,
            triggerCondition: 'Mid-to-high tide with Pacific groundswell',
            detail:
              'Dinghy landings on main beach easily pitchpole boats in 4–6 ft dumping shorebreak.',
            mitigation:
              'Time dinghy entry into calm river mouth on rising tide; use dinghy wheels or stern anchor.',
          },
          {
            id: 'drk-cano-current',
            title: 'Isla del Caño Deep-Water Eddies',
            category: 'current-tide',
            severity: 'advisory',
            lat: 8.72,
            lon: -83.82,
            radiusNm: 1.5,
            triggerCondition: 'Spring ebb tide meeting oceanic drift',
            detail:
              'Swirling current rips up to 2 kts between Isla del Caño marine reserve and mainland.',
            mitigation:
              'Hand-steer when crossing channel; watch for dive tour boats and humpback whale pods.',
          },
        ],
        navaids: [
          {
            id: 'drk-light-cano',
            name: 'Isla del Caño Lighthouse',
            type: 'lighthouse',
            characteristic: 'Fl(2) W 12s',
            rangeNm: 15,
            lat: 8.718,
            lon: -83.885,
            notes: 'White tower on summit of Isla del Caño nature reserve',
          },
          {
            id: 'drk-beacon-agujitas',
            name: 'Punta Agujitas Daymark',
            type: 'beacon',
            characteristic: 'Unlit White Daymark',
            rangeNm: 3,
            lat: 8.7,
            lon: -83.685,
            notes: 'Unlit concrete pyramid on prominent headland; visible daylight only',
          },
        ],
        bailoutHarbors: [
          {
            id: 'drk-bailout-golfito',
            name: 'Golfito Inner Harbor',
            lat: 8.635,
            lon: -83.165,
            distanceNm: 42.0,
            bearingDeg: 115,
            shelterFrom: 'All winds and swells; 100% hurricane hole',
            notes: 'Protected fjord harbor with full marina services and government customs.',
          },
          {
            id: 'drk-bailout-quepos',
            name: 'Marina Pez Vela (Quepos)',
            lat: 9.425,
            lon: -84.168,
            distanceNm: 53.0,
            bearingDeg: 325,
            shelterFrom: 'All weather inside world-class mega-breakwater basin',
            notes: 'Premier Costa Rican marina with 200-ton travelift, customs, and luxury docks.',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '9.5 ft spring range, 7.5 ft mean range (large Pacific tidal flux)',
      currentNotes:
        'Significant tidal currents in Golfito entrance (up to 2.2 kts on spring ebb). Golfo Dulce interior has gentle 0.3 kt circulation.',
      swellExposure:
        'Golfito inner harbor is completely landlocked (zero swell); Bahía Drake is open roadstead subject to NW/SW swell wrap.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Guardacostas de Costa Rica / Calling & Distress' },
        { channel: 'VHF 69', service: 'Banana Bay Marina & Local Golfito Cruisers' },
        { channel: 'VHF 74', service: 'Fish Hook Marina & Fuel Dock' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Port of Entry (Golfito Customs & Immigration Terminal)',
      officeHours: '08:00–16:00 Mon–Fri; overtime fees apply weekends & holidays',
      requiredDocs: [
        'Original Vessel Documentation / Title',
        'Crew Passports (valid 6 months)',
        'Zarpe from previous foreign port',
        'Crew manifest (6 copies)',
        'International liability insurance policy',
      ],
      steps: [
        {
          step: '1. Guardacostas (Coast Guard) Notice',
          detail: 'Hail Guardacostas Golfito on VHF 16 upon entering Golfo Dulce; proceed to anchorage off government dock.',
        },
        {
          step: '2. Quarantine & Agriculture (SENASA)',
          detail: 'Inspector boards vessel to check ship provisions, meat/dairy, and pets; yellow flag must be flown.',
        },
        {
          step: '3. Migración (Immigration)',
          detail: 'Skipper brings all crew passports to Migración office near airstrip; 90-day tourist visas issued.',
        },
        {
          step: '4. Aduana (Customs) & Cruising Permit',
          detail: 'Complete temporary import documentation (Certificado de Navegación) at Customs building; valid up to 90 days.',
        },
      ],
      feesAndTiming: 'Total government clearance fees approx $80–$120 USD. Allow 4–6 hours; local agent speeds process.',
      customsGotchas:
        'Costa Rica requires a National Zarpe before moving between domestic ports (e.g. Golfito to Quepos). Fresh fruits and vegetables from prior port may be confiscated.',
    },
    portServices: {
      fuelDock:
        'Fish Hook Marina & Banana Bay Marina have dedicated deep-water fuel docks; clean filtered marine diesel and unleaded gasoline. 16 ft depth at low water.',
      waterQuality: 'City water in Golfito is pure mountain spring water, gravity-fed and safe to drink directly from hoses.',
      haulOutMaxTons: 'No travelift in Golfito. Local slipway can take small vessels up to 20 tons. Major yard is Marina Pez Vela in Quepos (200 tons, 53 NM).',
      repairCapabilities: [
        'Competent marine diesel mechanics (Yanmar / Perkins / Cummins)',
        'Outboard engine rebuilders and propeller repair',
        'Basic hull repairs and stainless welding',
      ],
      chandleryAndProvisioning:
        'Mini-supers in Golfito town; Golfito Free Trade Depot (Depósito Libre Comercial) offers duty-free electronics, liquor, and provisions.',
      medicalAndEmergency:
        'Hospital Manuel Mora Valverde in Golfito (public hospital with 24-hr emergency). Coast Guard SAR: VHF 16.',
    },
    externalBriefingLinks: [
      { label: 'Guardacostas de Costa Rica', url: 'https://www.seguridadpublica.go.cr', kind: 'customs' },
      { label: 'Noonsite Costa Rica Overview', url: 'https://www.noonsite.com/place/costa-rica/', kind: 'customs' },
      { label: 'Windy — Golfo Dulce Marine Forecast', url: 'https://www.windy.com/?8.63,-83.17,11', kind: 'weather' },
      { label: 'NGA NAVAREA XII Navigation Warnings', url: 'https://msi.nga.mil/NavWarnings', kind: 'warnings' },
    ],
  },

  'panama-san-blas': {
    slug: 'panama-san-blas',
    navarea: {
      code: 'NAVAREA IV',
      region: 'Western North Atlantic & Caribbean',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'shelter-bay-colon',
        label: 'Shelter Bay & Colón Breakwater',
        subtitle: 'Cristóbal breakwater entrance into Panama Canal staging basin and Shelter Bay Marina',
        chartCenter: {
          lat: 9.36,
          lon: -79.92,
          zoom: 13,
        },
        offshoreWeatherPoint: {
          lat: 9.42,
          lon: -79.94,
          label: '3.8 NM North of Cristóbal Breakwater',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Enormous containership traffic, bulk carriers, and bunker barges anchor across Bahía Limón. Breakwater entrance gap is well-lit, but commercial ships maneuver with limited visibility. Panama Canal Signal Station monitors all movements.',
        minApproachDepthFt: 35,
        approachWaypoints: [
          {
            id: 'col-wpt-1',
            code: 'COL-OFF-1',
            name: 'Bahía Limón North Sea Buoy',
            lat: 9.43,
            lon: -79.945,
            role: 'landfall',
            minDepthFt: 65,
            notes: 'Clearing open Caribbean sea; hail Cristóbal Signal Station on VHF 12',
          },
          {
            id: 'col-wpt-2',
            code: 'COL-BRK-2',
            name: 'Cristóbal Breakwater Entrance Gate',
            lat: 9.385,
            lon: -79.925,
            role: 'entrance',
            minDepthFt: 48,
            notes: 'Between West Breakwater Fl G 4s and East Breakwater Fl R 4s lights',
          },
          {
            id: 'col-wpt-3',
            code: 'COL-ANC-3',
            name: 'Flats Commercial Anchorage Turn',
            lat: 9.365,
            lon: -79.93,
            role: 'turning',
            minDepthFt: 36,
            notes: 'Turn west into Shelter Bay access fairway, staying south of anchorage F',
          },
          {
            id: 'col-wpt-4',
            code: 'COL-SHL-4',
            name: 'Shelter Bay Marina Channel Marks',
            lat: 9.362,
            lon: -79.95,
            role: 'entrance',
            minDepthFt: 18,
            notes: 'Follow private red/green markers through former US military canal basin',
          },
          {
            id: 'col-wpt-5',
            code: 'COL-MRN-5',
            name: 'Shelter Bay Marina Berthing & Fuel',
            lat: 9.368,
            lon: -79.952,
            role: 'marina',
            minDepthFt: 14,
            notes: 'Docking at transit slip; Canal admeasurer and clearance agents based on-site',
          },
        ],
        hazards: [
          {
            id: 'pan-commercial-traffic',
            title: 'Panama Canal Commercial Ship Congestion',
            category: 'shipping-traffic',
            severity: 'critical',
            lat: 9.375,
            lon: -79.93,
            radiusNm: 2.0,
            triggerCondition: 'Continuous 24/7 canal transit operations',
            detail:
              'Post-Panamax containerships, car carriers, and tugs transit Bahía Limón at high speed with massive suction and displacement wakes.',
            mitigation:
              'Maintain active listening watch on VHF 12 (Cristóbal Signal); never cross the bow of a moving commercial ship; stay in small-craft fairway.',
          },
          {
            id: 'pan-breakwater-submerged',
            title: 'Colón East Breakwater Submerged Section',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 9.38,
            lon: -79.915,
            radiusNm: 0.5,
            triggerCondition: 'Night navigation or heavy Caribbean swell',
            detail:
              'The old East Breakwater has sunken, awash rubble sections extending east toward Toro Point. Severe hull destruction risk.',
            mitigation:
              'Only pass through the designated lighted main ship gate at 09°23.1\'N, 079°55.5\'W.',
          },
          {
            id: 'pan-trade-swell',
            title: 'Bahía Limón Caribbean Trade Swell Surge',
            category: 'swell-surge',
            severity: 'caution',
            lat: 9.37,
            lon: -79.92,
            radiusNm: 1.0,
            triggerCondition: 'Strong winter trade winds (Dec–Apr NE 20–30 kts)',
            detail:
              'Heavy Caribbean trade swells penetrate between the breakwaters creating steep 6–8 ft breaking waves in the entrance gap.',
            mitigation:
              'Enter under power with sails down before the gap; maintain good steerage speed; do not attempt in gale conditions.',
          },
          {
            id: 'pan-flats-anchors',
            title: 'The Flats Small-Craft Anchorage Dragging',
            category: 'current-tide',
            severity: 'advisory',
            lat: 9.355,
            lon: -79.93,
            radiusNm: 0.8,
            triggerCondition: 'Soft silt seabed in squally trade winds',
            detail:
              'Boats waiting for canal transit anchor in "The Flats"; holding is thin silt over coral, with frequent dragging.',
            mitigation:
              'Set dual anchors or secure a slip/mooring inside Shelter Bay Marina.',
          },
        ],
        navaids: [
          {
            id: 'pan-light-west',
            name: 'Colón West Breakwater Light',
            type: 'lighthouse',
            characteristic: 'Fl G 5s',
            rangeNm: 12,
            lat: 9.388,
            lon: -79.927,
            notes: 'Green light on head of west detached breakwater; marks starboard entrance',
          },
          {
            id: 'pan-light-east',
            name: 'Colón East Breakwater Light',
            type: 'lighthouse',
            characteristic: 'Fl R 5s',
            rangeNm: 12,
            lat: 9.383,
            lon: -79.922,
            notes: 'Red light on head of east breakwater; marks port entrance',
          },
          {
            id: 'pan-light-toro',
            name: 'Toro Point Lighthouse',
            type: 'lighthouse',
            characteristic: 'Fl W 30s',
            rangeNm: 16,
            lat: 9.372,
            lon: -79.988,
            notes: 'Prominent white metal skeletal tower on western entrance headland',
          },
        ],
        bailoutHarbors: [
          {
            id: 'pan-bailout-portobelo',
            name: 'Portobelo Bay Anchorage',
            lat: 9.555,
            lon: -79.66,
            distanceNm: 19.5,
            bearingDeg: 62,
            shelterFrom: 'All winds and Caribbean trade swell inside historical bay',
            notes: 'Historic pirate haven with calm water in 25–40 ft mud; customs office and dinghy docks.',
          },
          {
            id: 'pan-bailout-chagres',
            name: 'Rio Chagres River Mouth',
            lat: 9.315,
            lon: -80.005,
            distanceNm: 6.5,
            bearingDeg: 240,
            shelterFrom: 'Protected rainforest river behind Fort San Lorenzo sandspit',
            notes: 'Spectacular wilderness river anchorage in 20 ft freshwater; 7.0 ft draft accessible at high tide.',
          },
        ],
      },
      {
        id: 'san-blas-porvenir',
        label: 'San Blas — El Porvenir & Western Cays',
        subtitle: 'Coral reef entrance pass into indigenous Guna Yala archipelago',
        chartCenter: {
          lat: 9.555,
          lon: -78.95,
          zoom: 13,
        },
        offshoreWeatherPoint: {
          lat: 9.61,
          lon: -78.96,
          label: '3.5 NM North of Porvenir Reef',
        },
        nightEntryVerdict: 'Daylight Only',
        nightEntryNotes:
          'Extensive coral barrier reef system with unlit coral heads and shifting passes. Eyeball navigation with high overhead sun (10:00–14:00) is mandatory. Never attempt at night or with low sun glare.',
        minApproachDepthFt: 18,
        approachWaypoints: [
          {
            id: 'guna-wpt-1',
            code: 'GUNA-OFF-1',
            name: 'Canal de San Blas Seaward Entry',
            lat: 9.62,
            lon: -78.955,
            role: 'landfall',
            minDepthFt: 90,
            notes: 'Deep water offshore approach clearing outer barrier reef line',
          },
          {
            id: 'guna-wpt-2',
            code: 'GUNA-PASS-2',
            name: 'Porvenir Ship Channel Pass',
            lat: 9.575,
            lon: -78.95,
            role: 'entrance',
            minDepthFt: 38,
            notes: 'Deep blue water pass between barrier coral shoals; steer 175°T',
          },
          {
            id: 'guna-wpt-3',
            code: 'GUNA-POR-3',
            name: 'El Porvenir Island Turn',
            lat: 9.557,
            lon: -78.948,
            role: 'turning',
            minDepthFt: 25,
            notes: 'Turn southeast toward official anchorage; Guna Yala government island to starboard',
          },
          {
            id: 'guna-wpt-4',
            code: 'GUNA-ANC-4',
            name: 'Porvenir & Wichubhuala Anchorage',
            lat: 9.55,
            lon: -78.94,
            role: 'anchorage',
            minDepthFt: 20,
            notes: 'Drop anchor in 20–25 ft white sand between islands; dinghy ashore to customs',
          },
        ],
        hazards: [
          {
            id: 'guna-coral-bommies',
            title: 'Uncharted Live Coral Heads & Barrier Shoals',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 9.565,
            lon: -78.945,
            radiusNm: 1.0,
            triggerCondition: 'Low sun angle, cloudy skies, or dirty water after rain',
            detail:
              'Steep coral pillars rise vertically from 40 ft depths to 2 ft below the surface. Digital charts (even Navionics) are offset by up to 200 meters in San Blas.',
            mitigation:
              'Navigate exclusively by visual eyeball observation from the spreaders or high bow; Polaroid sunglasses mandatory; sunny skies required.',
          },
          {
            id: 'guna-reef-breakers',
            title: 'Outer Barrier Reef Heavy Breakers',
            category: 'swell-surge',
            severity: 'critical',
            lat: 9.585,
            lon: -78.94,
            radiusNm: 1.2,
            triggerCondition: 'Winter trade winds NE 18–25 kts',
            detail:
              'Caribbean trade swells break continuously on the outer reef barrier with violent turbulence and sea foam.',
            mitigation:
              'Identify the deep blue pass visually before committing; do not confuse breaking reef with open water.',
          },
          {
            id: 'guna-dugout-canoes',
            title: 'Unlit Guna Ulus (Dugout Sailing Canoes)',
            category: 'shipping-traffic',
            severity: 'caution',
            lat: 9.552,
            lon: -78.945,
            radiusNm: 0.6,
            triggerCondition: 'Dawn, dusk, and night transit between islands',
            detail:
              'Indigenous Guna families travel between outer cays in low-freeboard wooden canoes, completely unlit and invisible on radar.',
            mitigation:
              'Strict 5-knot speed limit in anchorage waterways; scan with hand searchlight if moving at night.',
          },
        ],
        navaids: [
          {
            id: 'guna-light-porvenir',
            name: 'El Porvenir Airstrip Light',
            type: 'beacon',
            characteristic: 'Fl W 5s',
            rangeNm: 7,
            lat: 9.556,
            lon: -78.949,
            notes: 'White skeletal tower on western tip of Porvenir Island airstrip',
          },
          {
            id: 'guna-beacon-chichime',
            name: 'Cayo Chichime Entrance Daymark',
            type: 'beacon',
            characteristic: 'Unlit White Post',
            rangeNm: 2,
            lat: 9.588,
            lon: -78.922,
            notes: 'Daymark identifying outer Chichime reef pass',
          },
        ],
        bailoutHarbors: [
          {
            id: 'guna-bailout-linton',
            name: 'Isla Grande / Puerto Lindo',
            lat: 9.605,
            lon: -79.585,
            distanceNm: 38.0,
            bearingDeg: 275,
            shelterFrom: 'All trade winds behind mangrove keys',
            notes: 'Protected mainland bay with marina dock, fuel, and road access to Panama City.',
          },
          {
            id: 'guna-bailout-chichime',
            name: 'Cayo Chichime Lagoon',
            lat: 9.585,
            lon: -78.92,
            distanceNm: 3.2,
            bearingDeg: 55,
            shelterFrom: 'Trade wind protection inside circular palm reef',
            notes: 'Iconic outer sand cay with calm water in 15–20 ft sand; Guna families sell fresh lobster.',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '1.2 ft mean range (micro-tidal Caribbean)',
      currentNotes:
        'Predominant westward Caribbean Current flows 0.8–1.5 kts offshore. Inside Bahía Limón, Canal displacement current flows north on lock discharges.',
      swellExposure:
        'Shelter Bay is 100% flat inside breakwaters; San Blas outer anchorages subject to surge in strong trade blows.',
      vhfChannels: [
        { channel: 'VHF 12', service: 'Cristóbal Signal Station (Panama Canal Operations)' },
        { channel: 'VHF 16', service: 'International Distress & Colón Port Captain' },
        { channel: 'VHF 74', service: 'Shelter Bay Marina Dockmaster' },
        { channel: 'VHF 72', service: 'San Blas Cruisers Net (07:30 daily)' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Port of Entry (Shelter Bay Marina Terminal or El Porvenir Guna Yala)',
      officeHours: 'Shelter Bay: 08:30–16:30 Mon–Fri; Porvenir: 08:00–16:00 daily',
      requiredDocs: [
        'Passports for all crew (valid 6 months)',
        'Original Boat Title / Registration',
        'Zarpe from last port',
        'Crew list (6 copies)',
        'Panama Canal Transit Number (if transiting)',
      ],
      steps: [
        {
          step: '1. Panama Immigration & Customs',
          detail: 'Clear into Panama at Shelter Bay Marina customs office. Pay cruising permit ($185 USD) and immigration visas ($100/person).',
        },
        {
          step: '2. Guna Yala Cruising Permit',
          detail: 'When entering San Blas, stop at El Porvenir to pay the indigenous Congreso General Guna fee ($20/person + $20/vessel/month).',
        },
        {
          step: '3. Canal Admeasurement (if transiting)',
          detail: 'Panama Canal Authority (ACP) measurer visits boat in Shelter Bay to calculate LOA and assign transit schedule.',
        },
      ],
      feesAndTiming: 'Total Panama clearance approx $350–$450 USD. Canal transit for 49-ft yacht is approx $2,400–$2,800 USD including returnable buffer deposit.',
      customsGotchas:
        'Guna Yala is an autonomous indigenous territory: scuba diving is illegal (snorkeling only); flying recreational camera drones is banned by the Guna Congress without prior written permit.',
    },
    portServices: {
      fuelDock:
        'Shelter Bay Marina fuel dock has high-volume Caribbean diesel and unleaded gas; filtered and tested. 15 ft depth at dock.',
      waterQuality: 'Shelter Bay produces RO water and treats municipal water; safe for tank storage. San Blas has no dock water (watermakers required).',
      haulOutMaxTons: '100-ton travelift at Shelter Bay Marina; wide slip accommodating monohulls and multihulls up to 28 ft beam.',
      repairCapabilities: [
        'Full yard with certified diesel mechanics, fiberglass specialists, and sailmakers',
        'Canal transit gear rental (4 x 125 ft line packages + tire fenders)',
        'Air-conditioned yacht chandlery and marine hardware store',
      ],
      chandleryAndProvisioning:
        'Shelter Bay on-site store has basic items; daily marina shuttle bus runs to Rey and PriceSmart supermarkets in Colón.',
      medicalAndEmergency:
        'Hospital Manuel Amador Guerrero in Colón (15 min taxi from marina). Canal Emergency: VHF 12.',
    },
    externalBriefingLinks: [
      { label: 'Shelter Bay Marina Official', url: 'https://www.shelterbaymarina.com', kind: 'customs' },
      { label: 'Panama Canal Small Craft Transit Guide', url: 'https://www.pancanal.com', kind: 'customs' },
      { label: 'Noonsite Panama Clearance Guide', url: 'https://www.noonsite.com/place/panama/', kind: 'customs' },
      { label: 'Windy — Colón & San Blas Weather', url: 'https://www.windy.com/?9.36,-79.92,11', kind: 'weather' },
    ],
  },

  'grand-cayman': {
    slug: 'grand-cayman',
    navarea: {
      code: 'NAVAREA IV',
      region: 'Western North Atlantic & Caribbean',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'george-town-main',
        label: 'George Town & Hog Sty Bay',
        subtitle: 'Open roadstead over coral shelf on the sheltered western coast of Grand Cayman',
        chartCenter: {
          lat: 19.298,
          lon: -81.385,
          zoom: 14,
        },
        offshoreWeatherPoint: {
          lat: 19.27,
          lon: -81.42,
          label: '3.5 NM SW of George Town Harbour',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Open roadstead over coral shelf with public mooring balls. Giant cruise ships maneuver in Hog Sty Bay by 06:30. Anchoring prohibited on coral reefs. Severe hazard during "Northwester" frontal blows.',
        minApproachDepthFt: 25,
        approachWaypoints: [
          {
            id: 'gcm-wpt-1',
            code: 'GCM-OFF-1',
            name: 'Grand Cayman Southwest Fairway',
            lat: 19.26,
            lon: -81.43,
            role: 'landfall',
            minDepthFt: 600,
            notes: 'Clearing Cayman Trench deep water; call Port Security on VHF 16',
          },
          {
            id: 'gcm-wpt-2',
            code: 'GCM-SWS-2',
            name: 'Southwest Point Outer Clearing Line',
            lat: 19.285,
            lon: -81.395,
            role: 'turning',
            minDepthFt: 120,
            notes: 'Stay 0.8 NM offshore to clear shallow fringing reef off Sand Cay',
          },
          {
            id: 'gcm-wpt-3',
            code: 'GCM-HOG-3',
            name: 'Hog Sty Bay Harbour Gate',
            lat: 19.296,
            lon: -81.388,
            role: 'entrance',
            minDepthFt: 45,
            notes: 'Enter George Town commercial anchorage; watch for cruise tenders',
          },
          {
            id: 'gcm-wpt-4',
            code: 'GCM-MOOR-4',
            name: 'George Town Public Yacht Moorings',
            lat: 19.302,
            lon: -81.385,
            role: 'anchorage',
            minDepthFt: 32,
            notes: 'Pick up heavy white public mooring ball over sand patch; verify pennant underwater',
          },
          {
            id: 'gcm-wpt-5',
            code: 'GCM-PIER-5',
            name: 'South Dock Clearance Tender Steps',
            lat: 19.297,
            lon: -81.384,
            role: 'marina',
            minDepthFt: 15,
            notes: 'Dinghy landing steps at government dock for Customs and Immigration check-in',
          },
        ],
        hazards: [
          {
            id: 'gcm-northwester-blow',
            title: 'Lethal Winter "Northwester" Frontal Winds',
            category: 'wind-acceleration',
            severity: 'critical',
            lat: 19.3,
            lon: -81.39,
            radiusNm: 1.5,
            triggerCondition: 'Winter cold front (Dec–Mar) shifting wind from ENE to NW/W at 25–40 kts',
            detail:
              'George Town roadstead is completely exposed to the west and northwest. Huge 10–14 ft breaking seas sweep directly into Hog Sty Bay, smashing anchored boats onto ironshore cliffs.',
            mitigation:
              'Track marine forecasts vigilantly; if a Northwester is predicted, immediately vacate George Town and seek shelter inside North Sound (via Main Channel) or sea-room south of the island.',
          },
          {
            id: 'gcm-cruise-tender-traffic',
            title: 'Mega Cruise Ships & High-Speed Tenders',
            category: 'shipping-traffic',
            severity: 'caution',
            lat: 19.298,
            lon: -81.386,
            radiusNm: 0.8,
            triggerCondition: 'Daily cruise vessel arrivals 06:30–17:00',
            detail:
              'Up to four 3,000+ passenger cruise liners anchor in the bay with 100-passenger tenders shuttling every 3 minutes across yacht mooring field.',
            mitigation:
              'Monitor VHF 16 / Port Security; give cruise ship sterns 500 yds; display all-round white anchor light and radar reflector.',
          },
          {
            id: 'gcm-coral-protection',
            title: 'Strict Marine Park Coral Anchoring Ban',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 19.305,
            lon: -81.388,
            radiusNm: 1.0,
            triggerCondition: 'Any attempt to drop bottom anchor on coral',
            detail:
              'Dropping anchor on live coral carries catastrophic fines ($500,000 KYD) and vessel impoundment by Department of Environment (DoE).',
            mitigation:
              'Strictly use designated Cayman Islands DoE public yacht mooring balls or anchor only in charted pure sand patches.',
          },
          {
            id: 'gcm-north-sound-bar',
            title: 'North Sound Main Channel Keel Depth Limit',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 19.375,
            lon: -81.3,
            radiusNm: 0.5,
            triggerCondition: 'Attempting to enter North Sound at low tide with 7.0 ft draft',
            detail:
              'The dredged cut through the barrier reef into North Sound has a controlling depth of only 7.5–8.0 ft at high water.',
            mitigation:
              'Jeanneau 49 (7.0 ft draft) must strictly transit at high spring tide with zero chop, or remain on western moorings.',
          },
        ],
        navaids: [
          {
            id: 'gcm-light-harbour',
            name: 'George Town Harbour Light',
            type: 'lighthouse',
            characteristic: 'Fl(2) W 15s',
            rangeNm: 14,
            lat: 19.2965,
            lon: -81.3835,
            notes: 'White skeletal tower on port authority compound overlooking Hog Sty Bay',
          },
          {
            id: 'gcm-light-southwest',
            name: 'South West Point Light',
            type: 'beacon',
            characteristic: 'Fl W 10s',
            rangeNm: 12,
            lat: 19.265,
            lon: -81.4,
            notes: 'Marks southern turning corner of Grand Cayman',
          },
          {
            id: 'gcm-light-rum-point',
            name: 'Rum Point Channel Light',
            type: 'beacon',
            characteristic: 'Fl G 4s',
            rangeNm: 6,
            lat: 19.37,
            lon: -81.272,
            notes: 'Green beacon marking barrier reef entrance to North Sound',
          },
        ],
        bailoutHarbors: [
          {
            id: 'gcm-bailout-north-sound',
            name: 'North Sound / Barcadere Marina',
            lat: 19.33,
            lon: -81.34,
            distanceNm: 8.5,
            bearingDeg: 45,
            shelterFrom: 'All west and northwest winds; complete shelter',
            notes: 'Protected enclosed sound with luxury Barcadere Marina, 100-ton travelift, and hurricane moorings (draft limit applies).',
          },
          {
            id: 'gcm-bailout-south-sound',
            name: 'South Sound Roadstead',
            lat: 19.275,
            lon: -81.37,
            distanceNm: 3.2,
            bearingDeg: 145,
            shelterFrom: 'North and northwest winds during Northwester blow',
            notes: 'Temporary lee on south shore of island while waiting out cold fronts.',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '1.1 ft mean range (negligible Caribbean micro-tide)',
      currentNotes:
        'Northwest Caribbean Current sets past Grand Cayman at 0.8–1.6 kts. Inshore eddy in Hog Sty Bay sets gently north.',
      swellExposure:
        'Very calm in prevailing E/NE trade winds; totally exposed to lethal W/NW winter storms.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Cayman Port Security / Calling & Distress' },
        { channel: 'VHF 14', service: 'George Town Port Operations & Cruise Tenders' },
        { channel: 'VHF 09', service: 'The Barcadere Marina Working' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Port of Entry (George Town Harbour Port Authority)',
      officeHours: '08:00–17:00 Mon–Fri; 08:00–12:30 Sat; overtime fees on Sundays',
      requiredDocs: [
        'Passports for all crew',
        'Vessel Documentation / Title',
        'Clearance Zarpe from previous foreign port',
        'Customs declaration form',
        'Proof of liability insurance ($500,000+)',
      ],
      steps: [
        {
          step: '1. Port Authority Hail',
          detail: 'Call "Cayman Port Security" on VHF 16 when 2 hours out. They log arrival and assign a mooring buoy or anchor point.',
        },
        {
          step: '2. Quarantine Flag',
          detail: 'Hoist yellow Q-flag immediately upon picking up mooring. No one may go ashore except skipper.',
        },
        {
          step: '3. Dinghy to South Dock',
          detail: 'Skipper lands dinghy at South Dock steps and proceeds to Customs and Border Control (CBC) office at port gate.',
        },
        {
          step: '4. Customs & Immigration Clearance',
          detail: 'CBC processes passports, issues 30-day visitor entry stamps, and inspects vessel paperwork.',
        },
      ],
      feesAndTiming: 'Cruising fee is $50 KYD (~$60 USD) for vessels under 50 ft. Clearance is typically efficient (<45 minutes).',
      customsGotchas:
        'Spearfishing and lobster taking by visitors is strictly illegal in Cayman waters. Severe penalties (vessel forfeiture) for carrying undeclared firearms or spearguns.',
    },
    portServices: {
      fuelDock:
        'Barcadere Marina (North Sound) or Harbour fuel truck delivery by appointment at George Town South Dock. Ultra-low sulfur marine diesel.',
      waterQuality: 'Consolidated Water Co. produces top-tier RO drinking water across the island; pristine quality.',
      haulOutMaxTons: '100-ton Marine Travelift at The Barcadere Marina (North Sound); capable of handling deep draft vessels up to 9 ft at high tide.',
      repairCapabilities: [
        'Cayman Marine / Barcadere full mechanical engineering shop (Cat / Yanmar / Volvo)',
        'Certified marine electricians and electronics technicians',
        'Commercial diver services for hull maintenance and underwater inspections',
      ],
      chandleryAndProvisioning:
        'Kirk Marine on West Bay Road (huge full-service chandlery); Foster’s Camana Bay and Kirk Market offer world-class provisioning comparable to US/Europe.',
      medicalAndEmergency:
        'Cayman Islands Hospital (George Town) has a modern 24-hr Emergency Room and multi-place Hyperbaric Decompression Chamber for dive emergencies. Police/Coast Guard: 911 or VHF 16.',
    },
    externalBriefingLinks: [
      { label: 'Cayman Islands Port Authority', url: 'https://www.caymanport.com', kind: 'customs' },
      { label: 'Cayman Islands Dept of Environment', url: 'https://doe.ky', kind: 'warnings' },
      { label: 'Noonsite Grand Cayman Overview', url: 'https://www.noonsite.com/place/cayman-islands/', kind: 'customs' },
      { label: 'Windy — Grand Cayman Forecast', url: 'https://www.windy.com/?19.30,-81.38,11', kind: 'weather' },
    ],
  },
};

export const PACIFIC_PORT_PILOTAGE: Pick<
  Record<CanonicalPortSlug, PortPilotageDossier>,
  'santa-barbara' | 'cabo-san-lucas' | 'zihuatanejo' | 'costa-rica' | 'panama-san-blas' | 'grand-cayman'
> = PACIFIC_PILOTAGE_DOSSIERS;
