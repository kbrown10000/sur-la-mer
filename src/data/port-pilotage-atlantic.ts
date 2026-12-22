import { PortPilotageDossier } from '@/types/pilotage';
import { CanonicalPortSlug } from '@/types/ports';

export type AtlanticPortSlug =
  | 'exuma-cays'
  | 'bermuda'
  | 'horta-azores'
  | 'gibraltar'
  | 'mallorca'
  | 'amalfi-italy';

export const ATLANTIC_PILOTAGE_DOSSIERS: Record<AtlanticPortSlug, PortPilotageDossier> = {
  'exuma-cays': {
    slug: 'exuma-cays',
    navarea: {
      code: 'NAVAREA IV',
      region: 'Western North Atlantic & Caribbean (Bahamas)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'highbourne-cut-inbound',
        label: 'Highbourne Cut (Sound to Bank)',
        subtitle: 'Deep-water cut from Exuma Sound onto the shallow Great Bahama Bank',
        chartCenter: {
          lat: 24.715,
          lon: -76.815,
          zoom: 13,
        },
        offshoreWeatherPoint: {
          lat: 24.72,
          lon: -76.78,
          label: '3 NM East of Highbourne Cut (Exuma Sound)',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Violent tidal rips up to 4–5 kts run through the narrow cut. When easterly wind opposes ebbing tide, dangerous standing waves (rages) form across the bar. Visual pilotage with overhead sun is essential on the shallow bank side.',
        minApproachDepthFt: 11,
        approachWaypoints: [
          {
            id: 'ex-hbc-1',
            code: 'EX-HBC-1',
            name: 'Exuma Sound Seaward Arrival',
            lat: 24.718,
            lon: -76.775,
            role: 'landfall',
            minDepthFt: 120,
            notes: 'Deep Atlantic water in Exuma Sound; stand off 2 NM east of Highbourne Cay reef line',
          },
          {
            id: 'ex-hbc-2',
            code: 'EX-HBC-2',
            name: 'Highbourne Cut Mid-Channel Inbound',
            lat: 24.712,
            lon: -76.81,
            role: 'turning',
            minDepthFt: 28,
            notes: 'Align course 260°T mid-channel between Highbourne Cay and Allen Cays; check current set',
          },
          {
            id: 'ex-hbc-3',
            code: 'EX-HBC-3',
            name: 'Highbourne Cut Throat',
            lat: 24.708,
            lon: -76.825,
            role: 'entrance',
            minDepthFt: 14,
            notes: 'Pass through narrow rock cut at high-water slack; steer decisively against cross-swirl',
          },
          {
            id: 'ex-hbc-4',
            code: 'EX-HBC-4',
            name: 'Bank Side Channel Turn',
            lat: 24.706,
            lon: -76.832,
            role: 'turning',
            minDepthFt: 12,
            notes: 'Transition onto Great Bahama Bank; avoid submerged coral heads flanking south channel',
          },
          {
            id: 'ex-hbc-5',
            code: 'EX-HBC-5',
            name: 'Highbourne Cay Marina & Anchorage',
            lat: 24.71,
            lon: -76.838,
            role: 'marina',
            minDepthFt: 11,
            notes: 'Sheltered sand basin west of Highbourne Cay; hail dockmaster on VHF 16/68 for slip',
          },
        ],
        hazards: [
          {
            id: 'ex-hbc-rage',
            title: 'Highbourne Cut Tidal Rage & Standing Waves',
            category: 'current-tide',
            severity: 'critical',
            lat: 24.71,
            lon: -76.818,
            radiusNm: 0.4,
            triggerCondition: 'Ebb tide opposing strong E/NE trade winds over 15 kts',
            detail:
              'Massive volume of water pouring off the Bank into deep Exuma Sound creates steep, breaking standing waves capable of swamping tenders or pitching 50-ft vessels.',
            mitigation:
              'Time cut transit strictly for high-water slack tide (+/- 30 mins). Never attempt during an active easterly rage.',
          },
          {
            id: 'ex-hbc-bommies',
            title: 'Great Bahama Bank Coral Heads (Bommies)',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 24.705,
            lon: -76.845,
            radiusNm: 1.2,
            triggerCondition: 'Low overhead sun angle, glint, or overcast cloud cover',
            detail:
              'Isolated hard limestone coral heads rise abruptly to 4–5 ft from an 11-ft sandy seabed along the bank fairway.',
            mitigation:
              'Post a forward bow lookout wearing polarized sunglasses with the sun above 30 degrees; never navigate at night.',
          },
          {
            id: 'ex-hbc-shallow-bar',
            title: 'Ship Channel Shoal Barrier',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 24.735,
            lon: -76.82,
            radiusNm: 0.8,
            triggerCondition: 'Deviating north of Highbourne Cut entrance track',
            detail:
              'Shallow shifting sand ridge linking Highbourne Cay with Allen Cays with depths drying at low spring tides.',
            mitigation:
              'Remain strictly within the charted 260°T transit line; do not cut north toward Allen Cays until clear on the Bank.',
          },
          {
            id: 'ex-hbc-unlit-skiffs',
            title: 'Unlit High-Speed Flats Skiffs & Tenders',
            category: 'fishing-gear',
            severity: 'advisory',
            lat: 24.715,
            lon: -76.83,
            radiusNm: 0.5,
            triggerCondition: 'Dusk, dawn, and weekend sportfishing traffic',
            detail:
              'Fast bonefish skiffs and center consoles transit bank shallows at 35+ kts, often cutting close around cay tips.',
            mitigation:
              'Maintain active lookout and monitor VHF 16; reduce speed to under 6 kts within 500 yards of cay channels.',
          },
        ],
        navaids: [
          {
            id: 'ex-hbc-light-1',
            name: 'Highbourne Cay Light',
            type: 'lighthouse',
            characteristic: 'Fl W 4s',
            rangeNm: 8,
            lat: 24.72,
            lon: -76.812,
            notes: 'White framework tower on hilltop north of the cut; visible seaward across Exuma Sound',
          },
          {
            id: 'ex-hbc-beacon-2',
            name: 'Allen Cays South Spit Beacon',
            type: 'beacon',
            characteristic: 'Q W',
            rangeNm: 4,
            lat: 24.748,
            lon: -76.835,
            notes: 'Unlit daybeacon marking southern reef spit of Allen Cays nature reserve',
          },
        ],
        bailoutHarbors: [
          {
            id: 'ex-hbc-bail-shroud',
            name: 'Shroud Cay North Anchorage',
            lat: 24.55,
            lon: -76.78,
            distanceNm: 10.2,
            bearingDeg: 168,
            shelterFrom: 'E, SE, NE winds; pristine mangrove creek shelter',
            notes: 'Excellent holding in sand in the lee of Shroud Cay; accessible from the Sound or Bank',
          },
          {
            id: 'ex-hbc-bail-nassau',
            name: 'Nassau Harbour / Hurricane Hole Marina',
            lat: 25.08,
            lon: -77.32,
            distanceNm: 36.5,
            bearingDeg: 305,
            shelterFrom: 'All weather conditions in deep dredged commercial harbour',
            notes: 'Major all-weather bailout across the Tongue of the Ocean with haul-out shipyards',
          },
        ],
      },
      {
        id: 'warderick-staniel-corridor',
        label: 'Warderick Wells & Staniel Cay Corridor',
        subtitle: 'Park moorings in emerald creek and Staniel Cay central cuts',
        chartCenter: {
          lat: 24.32,
          lon: -76.54,
          zoom: 12,
        },
        offshoreWeatherPoint: {
          lat: 24.4,
          lon: -76.5,
          label: '3 NM East of Warderick Wells (Exuma Sound)',
        },
        nightEntryVerdict: 'Daylight Only',
        nightEntryNotes:
          'Entering Exuma Land & Sea Park cuts or Staniel Cay at night is strictly prohibited for visiting yachts. Winding channels through shifting sand bars and unlit coral heads require high sun and polarized vision.',
        minApproachDepthFt: 10,
        approachWaypoints: [
          {
            id: 'ex-wsc-1',
            code: 'EX-WSC-1',
            name: 'Warderick North Cut Seaward Arrival',
            lat: 24.405,
            lon: -76.535,
            role: 'landfall',
            minDepthFt: 140,
            notes: 'Seaward approach off Warderick Wells north passage in deep Exuma Sound water',
          },
          {
            id: 'ex-wsc-2',
            code: 'EX-WSC-2',
            name: 'Warderick Wells North Pass Throat',
            lat: 24.395,
            lon: -76.605,
            role: 'entrance',
            minDepthFt: 18,
            notes: 'Enter between Hall Pond Cay and north tip of Warderick Wells; stay in dark blue water',
          },
          {
            id: 'ex-wsc-3',
            code: 'EX-WSC-3',
            name: 'Warderick Horseshoe Channel Bend',
            lat: 24.385,
            lon: -76.625,
            role: 'turning',
            minDepthFt: 12,
            notes: 'Follow winding natural deep creek channel between blinding white sandbanks',
          },
          {
            id: 'ex-wsc-4',
            code: 'EX-WSC-4',
            name: 'Park Headquarters Mooring Field',
            lat: 24.38,
            lon: -76.63,
            role: 'anchorage',
            minDepthFt: 10,
            notes: 'Secure to assigned Bahamas National Trust mooring buoy; hail wardens on VHF 09',
          },
          {
            id: 'ex-wsc-5',
            code: 'EX-WSC-5',
            name: 'Staniel Cay / Thunderball Roadstead',
            lat: 24.175,
            lon: -76.445,
            role: 'marina',
            minDepthFt: 10,
            notes: 'Anchor in sand west of Staniel Cay Yacht Club or pick up SCYC guest moorings',
          },
        ],
        hazards: [
          {
            id: 'ex-wsc-cut-currents',
            title: 'Warderick Wells Cut Ripping Current & Eddies',
            category: 'current-tide',
            severity: 'critical',
            lat: 24.398,
            lon: -76.595,
            radiusNm: 0.5,
            triggerCondition: 'Mid-tide spring ebb or flood',
            detail:
              'Current rushes up to 4.5 kts through the narrow rock cut, creating severe lateral push toward the fringing limestone reefs.',
            mitigation:
              'Enter only within 45 minutes of high slack water. Have engine running and anchor ready on the roller.',
          },
          {
            id: 'ex-wsc-grotto-shoals',
            title: 'Thunderball Grotto Submerged Coral Pinnacles',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 24.178,
            lon: -76.448,
            radiusNm: 0.3,
            triggerCondition: 'Approaching too close to the western limestone undercut',
            detail:
              'Shallow coral bommies rise to 3 ft around Thunderball island perimeter, hazardous to dinghies and keels.',
            mitigation:
              'Keep large vessels anchored in the 12-ft sand flats 300 yards west; tender in by dinghy at slack tide.',
          },
          {
            id: 'ex-wsc-bank-sandbars',
            title: 'Pipeline Sandbar & Low Tide Shallows',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 24.34,
            lon: -76.58,
            radiusNm: 1.0,
            triggerCondition: 'Falling tide below mid-water on the Bank route',
            detail:
              'Extensive sandbars between Warderick Wells and Compass Cay shoal to 5.5–6.0 ft at low water, grounding a 7-ft keel.',
            mitigation:
              'Plan transit along the inside Bank corridor only on the top half of rising tide, or use Exuma Sound deep route.',
          },
          {
            id: 'ex-wsc-pig-beach-traffic',
            title: 'Big Major Spot Skiff & Swimmer Congestion',
            category: 'swell-surge',
            severity: 'advisory',
            lat: 24.185,
            lon: -76.458,
            radiusNm: 0.4,
            triggerCondition: 'Midday day-charter rush from Nassau and Staniel',
            detail:
              'Dozens of high-speed tourist boats converge on Pig Beach, creating heavy wake chop and swimmer hazards.',
            mitigation:
              'Anchor well clear of the beach buoy line; maintain 3 kts no-wake speed throughout Big Major anchorage.',
          },
        ],
        navaids: [
          {
            id: 'ex-wsc-light-1',
            name: 'Harvey Cays Light',
            type: 'lighthouse',
            characteristic: 'Fl W 3s',
            rangeNm: 9,
            lat: 24.24,
            lon: -76.51,
            notes: 'White framework tower on outer cay; key navigational landmark for central Exuma Sound passes',
          },
          {
            id: 'ex-wsc-beacon-2',
            name: 'Emerald Rock Park Marker',
            type: 'beacon',
            characteristic: 'Q G',
            rangeNm: 3,
            lat: 24.382,
            lon: -76.62,
            notes: 'Green beacon marking northern entrance to Warderick Wells mooring creek channel',
          },
        ],
        bailoutHarbors: [
          {
            id: 'ex-wsc-bail-black-point',
            name: 'Black Point Anchorage (Great Guana Cay)',
            lat: 24.1,
            lon: -76.4,
            distanceNm: 12.5,
            bearingDeg: 155,
            shelterFrom: 'E, SE, NE prevailing trade winds in wide sandy bay',
            notes: 'Spacious all-weather anchorage with friendly settlement, bakery, and dinghy dock',
          },
          {
            id: 'ex-wsc-bail-cambridge',
            name: 'Cambridge Cay Mooring Field',
            lat: 24.31,
            lon: -76.53,
            distanceNm: 5.8,
            bearingDeg: 145,
            shelterFrom: 'N, NE, E swell inside sheltered park cut',
            notes: 'Secondary Park mooring field with deep water and direct tender access to Rachel’s Bubble Bath',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '2.5–3.5 ft (semidiurnal)',
      currentNotes:
        'Fierce tidal rips in all Exuma cuts (3.5–5.0 kts at springs). Current floods west onto the Bank and ebbs east into Exuma Sound. When easterly wind opposes ebbing tide, a severe "rage" creates breaking standing waves.',
      swellExposure:
        'Exuma Sound coast is fully exposed to raw Atlantic swells; Great Bahama Bank inside is completely flat water with shallow chop.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Calling & Emergency' },
        { channel: 'VHF 09', service: 'Exuma Cays Land & Sea Park Headquarters (Warderick Wells)' },
        { channel: 'VHF 16', service: 'Staniel Cay Yacht Club Dockmaster' },
        { channel: 'VHF 68', service: 'Cruisers Working & Highbourne Cay Marina' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Secondary clearance available; primary clearance via Click2Clear at Bimini, Nassau, or Chub Cay',
      officeHours: '09:00–17:00 Mon–Fri (Airport customs on Staniel Cay for pre-arranged arrivals)',
      requiredDocs: [
        'Passports for all crew',
        'Bahamas Click2Clear Cruising Permit & Inward Declaration',
        'Vessel Registration / Documentation',
        'Maritime Declaration of Health',
        'Firearms Declaration (must declare all weapons and exact ammunition count)',
      ],
      steps: [
        {
          step: '1. Online Click2Clear Submission',
          detail:
            'Submit vessel manifest, crew passports, and pay cruising permit fee ($300 USD for vessels over 35 ft) via Bahamas Click2Clear portal before departure.',
        },
        {
          step: '2. Quarantine Flag & Landfall',
          detail:
            'Fly yellow Q-flag on the starboard spreader upon entering Bahamas waters. Only the skipper may go ashore to Customs.',
        },
        {
          step: '3. Stamp Passports & Receive Cruising Permit',
          detail:
            'Present physical stamped Click2Clear printout, vessel documentation, and passports to Bahamas Customs & Immigration officers.',
        },
        {
          step: '4. Park Fishing Regulation Briefing',
          detail:
            'Ensure zero-take compliance inside Exuma Land & Sea Park boundaries (no fishing, no conch, no shelling, no spear).',
        },
      ],
      feesAndTiming:
        'Cruising permit $300 USD (covers up to 3 crew and fishing permit for 90 days). Click2Clear processing is instantaneous online; customs stamp takes ~30 mins.',
      customsGotchas:
        'Spearguns with triggers are strictly prohibited in the Bahamas (Hawaiian slings / pole spears only). Severe penalties for undeclared firearms or taking marine life inside the Park.',
    },
    portServices: {
      fuelDock:
        'Highbourne Cay Marina (high-speed diesel dock) and Staniel Cay Yacht Club (diesel and unleaded fuel).',
      waterQuality:
        'RO dock water at Highbourne Cay and Staniel Cay ($0.50–$0.70/gallon); good quality, but use Sur La Mer watermaker on the Banks for pure tank water.',
      haulOutMaxTons:
        'No haul-out facilities in the Exuma Cays; nearest haul-out is Bradford Marine (Freeport) or Bay Street Marina travelift (Nassau, up to 150 tons).',
      repairCapabilities: [
        'Staniel Cay Marine Services (basic mechanical troubleshooting and outboard repairs)',
        'Highbourne Cay engineering staff for emergency diesel electrical assistance',
        'Emergency diver services for running gear fouling clearance',
      ],
      chandleryAndProvisioning:
        'Burke’s Convenience Store and Isles General Store on Staniel Cay (dry goods, canned provisions, local rum); Highbourne Cay marina boutique store.',
      medicalAndEmergency:
        'Government Clinic on Staniel Cay (resident nurse practitioner); BASRA (Bahamas Air-Sea Rescue Association) via VHF 16 or phone. Severe trauma requires emergency medevac flight to Nassau or Miami.',
    },
    externalBriefingLinks: [
      { label: 'Bahamas Click2Clear Portal', url: 'https://www.customs.gov.bs', kind: 'customs' },
      { label: 'Exuma Cays Land & Sea Park (BNT)', url: 'https://bnt.bs/exuma-cays-land-and-sea-park/', kind: 'warnings' },
      { label: 'Explorer Charts Bahamas Nav Updates', url: 'https://www.explorercharts.com', kind: 'charts' },
      { label: 'Windy — Exuma Sound Weather', url: 'https://www.windy.com/?24.50,-76.60,10', kind: 'weather' },
    ],
  },

  bermuda: {
    slug: 'bermuda',
    navarea: {
      code: 'NAVAREA IV',
      region: 'Western North Atlantic (Bermuda)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'st-georges-town-cut',
        label: "St. George's Town Cut & Harbour Entrance",
        subtitle: "Historic passage through the narrow fortified cut into St. George's landlocked harbour",
        chartCenter: {
          lat: 32.378,
          lon: -64.668,
          zoom: 14,
        },
        offshoreWeatherPoint: {
          lat: 32.38,
          lon: -64.62,
          label: "3 NM East of St. David's Head (Bermuda Approach)",
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Town Cut is only 100 ft wide with vertical rock revetments on both sides. Bermuda Radio controls all one-way traffic on VHF 16/27. Deep-draft yachts must navigate with high vigilance. Outer barrier reefs (Kitchen Shoals, Mills Breaker) are deadly if approaching off channel.',
        minApproachDepthFt: 22,
        approachWaypoints: [
          {
            id: 'bda-wpt-1',
            code: 'BDA-WPT-1',
            name: "St. George's Approach Sea Buoy",
            lat: 32.375,
            lon: -64.62,
            role: 'landfall',
            minDepthFt: 180,
            notes: "Sea buoy fairway arrival 2 NM east of St. David's Light; hail Bermuda Radio on VHF 16/27 for traffic clearance",
          },
          {
            id: 'bda-wpt-2',
            code: 'BDA-WPT-2',
            name: 'Five Fathom Hole Transit',
            lat: 32.382,
            lon: -64.652,
            role: 'turning',
            minDepthFt: 40,
            notes: "Pass south of Five Fathom Hole; line up on Town Cut leading lights bearing 274°T",
          },
          {
            id: 'bda-wpt-3',
            code: 'BDA-WPT-3',
            name: 'Town Cut Channel Throat',
            lat: 32.381,
            lon: -64.667,
            role: 'entrance',
            minDepthFt: 25,
            notes: 'Enter narrow 100-ft rock cut; maintain steerage at 5 kts; strictly one-way vessel movement governed by Bermuda Radio',
          },
          {
            id: 'bda-wpt-4',
            code: 'BDA-WPT-4',
            name: "St. George's Customs Wharf (Ordnance Island)",
            lat: 32.378,
            lon: -64.675,
            role: 'anchorage',
            minDepthFt: 22,
            notes: "Secure alongside Customs Wharf at Ordnance Island on starboard hand for initial health and immigration clearance",
          },
        ],
        hazards: [
          {
            id: 'bda-town-cut-surge',
            title: 'Town Cut Narrow Throat & Cross Surge',
            category: 'swell-surge',
            severity: 'critical',
            lat: 32.381,
            lon: -64.666,
            radiusNm: 0.15,
            triggerCondition: 'Heavy easterly Atlantic groundswells reflecting off limestone revetments',
            detail:
              'The 100-foot cut throat produces sharp rebound standing waves and hydraulic yawing, demanding decisive steerage.',
            mitigation:
              'Confirm current state with Bermuda Radio; enter under engine power at 5–6 kts with helm centered on leading range.',
          },
          {
            id: 'bda-kitchen-shoals',
            title: 'Kitchen Shoals & Mills Breaker Outer Reefs',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 32.42,
            lon: -64.615,
            radiusNm: 1.5,
            triggerCondition: 'Any approach deviating north or northwest of marked fairway channel',
            detail:
              'Treacherous shallow boiler reefs and jagged limestone heads lie submerged 2 to 4 miles offshore Bermuda northeast coast.',
            mitigation:
              'Never cut corners when arriving from the east; round the Sea Buoy strictly before turning west toward Town Cut.',
          },
          {
            id: 'bda-bermuda-traffic',
            title: 'High-Speed Fast Ferry & Pilot Boat Movements',
            category: 'shipping-traffic',
            severity: 'caution',
            lat: 32.379,
            lon: -64.672,
            radiusNm: 0.4,
            triggerCondition: 'Commuter rush hours and cruise ship arrival schedules',
            detail:
              'Catamaran ferries transit Town Cut at 15–20 kts when cleared by Bermuda Radio, creating strong wakes in harbor basin.',
            mitigation:
              'Monitor VHF 27 continuously; yield right of way to commercial passenger craft in the cut channel.',
          },
          {
            id: 'bda-chub-heads',
            title: 'Chub Heads & North Rock Barrier Reef System',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 32.35,
            lon: -64.64,
            radiusNm: 2.0,
            triggerCondition: 'Southern approach track creeping too close to barrier line',
            detail:
              'Continuous fringe reef with breaking breakers and depths under 4 ft encircling south and west Bermuda approaches.',
            mitigation:
              'Maintain an offshore clearance of at least 3 NM south of St. David’s Head until aligned with the eastern sea buoy.',
          },
        ],
        navaids: [
          {
            id: 'bda-light-st-david',
            name: "St. David's Lighthouse",
            type: 'lighthouse',
            characteristic: 'Fl (2) W 20s',
            rangeNm: 20,
            lat: 32.364,
            lon: -64.668,
            notes: 'Historic octagonal stone tower painted white with red central band; primary landfall light for Bermuda',
          },
          {
            id: 'bda-light-town-cut',
            name: 'Town Cut Leading Lights (Front/Rear)',
            type: 'beacon',
            characteristic: 'F R & F G',
            rangeNm: 6,
            lat: 32.381,
            lon: -64.67,
            notes: 'Synchronized directional leading lights aligning 274°T through the center of Town Cut',
          },
          {
            id: 'bda-buoy-sea-buoy',
            name: "St. George's Approach Sea Buoy",
            type: 'buoy',
            characteristic: 'Mo (A) W',
            rangeNm: 7,
            lat: 32.38,
            lon: -64.625,
            notes: 'Red and white pillar buoy with Morse Code A white flash marking the offshore fairway entrance',
          },
        ],
        bailoutHarbors: [
          {
            id: 'bda-bail-five-fathom',
            name: 'Five Fathom Hole Outer Anchorage',
            lat: 32.385,
            lon: -64.645,
            distanceNm: 1.8,
            bearingDeg: 75,
            shelterFrom: 'SW and W winds while waiting for Town Cut opening or daylight clearance',
            notes: 'Holding ground in 30–40 ft sand/coral gravel; exposed to easterly and northerly swells',
          },
          {
            id: 'bda-bail-hamilton',
            name: 'Hamilton Harbour via North Rock Channel',
            lat: 32.292,
            lon: -64.785,
            distanceNm: 12.0,
            bearingDeg: 235,
            shelterFrom: 'All weather conditions in totally protected capital city deep-water harbor',
            notes: 'Deep-draft commercial channel leading to Royal Bermuda Yacht Club; pilotage recommended for first-timers',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '3.0–4.5 ft (semidiurnal)',
      currentNotes:
        'Tidal streams in Town Cut run 2–3 kts at springs (flooding west, ebbing east). Offshore, clockwise and counter-clockwise Gulf Stream warm-core rings can set unexpected 1.5–2.5 kt drifts on the southwest and western approaches.',
      swellExposure:
        "St. George's Harbour is landlocked and completely protected; Town Cut outer approach takes raw Atlantic swell.",
      vhfChannels: [
        { channel: 'VHF 16', service: 'Bermuda Radio (ZBM) Calling & Emergency' },
        { channel: 'VHF 27', service: 'Bermuda Radio Working & Harbour Traffic Control' },
        { channel: 'VHF 68', service: "St. George's Dinghy & Sports Club" },
        { channel: 'VHF 74', service: 'Bermuda Yacht Services' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: "Official Port of Entry (St. George's Harbour Customs & Immigration Wharf)",
      officeHours: '24/7 continuous operations via Bermuda Radio and Customs Dock at Ordnance Island',
      requiredDocs: [
        'Passports for all crew',
        'Vessel Registration / Documentation',
        'Bermuda Inbound Yacht Pre-Arrival Form (SailClear / Bermuda Radio submission)',
        'Proof of vessel third-party liability insurance',
        'Duty-free fuel declaration form',
      ],
      steps: [
        {
          step: '1. Bermuda Radio Contact (30 NM Out)',
          detail:
            'Call "Bermuda Radio" on VHF 16 or 27 when 30 NM out to provide ETA, crew count, last port of call, and safety equipment status.',
        },
        {
          step: '2. Town Cut Traffic Clearance',
          detail:
            'Re-contact Bermuda Radio at Sea Buoy for clearance to enter Town Cut. They monitor radar/AIS and ensure no outbound commercial traffic or ferries are inside the cut.',
        },
        {
          step: '3. Tie up at Customs Dock (Ordnance Island)',
          detail:
            'Proceed directly through Town Cut to the Customs Wharf at Ordnance Island on the starboard hand side.',
        },
        {
          step: '4. Complete Customs & Health Formalities',
          detail:
            'Skipper brings ship papers and passports ashore to the Department of Customs & Immigration office. Receive 90-day visitor stay permit.',
        },
      ],
      feesAndTiming:
        'Passenger tax is $35 BMD per person; cruising fee is minimal. Clearance is very efficient (~20–30 mins).',
      customsGotchas:
        'Strict zero-tolerance policy on undeclared firearms, ammunition, spearguns, and narcotics. All flares and pyrotechnics must be reported upon entry.',
    },
    portServices: {
      fuelDock:
        "St. George's Marina / Dowling's Marine Service at Penno's Wharf. High-capacity duty-free diesel dock with clean, water-separated fuel.",
      waterQuality:
        "City water and rainwater catchments; Dowling's provides high-purity drinking water at the fuel dock.",
      haulOutMaxTons:
        'Spar Yard Marine Solutions (Royal Naval Dockyard) 50-ton Marine Travelift; capable of lifting 49-ft monohulls.',
      repairCapabilities: [
        'Bermuda Yacht Services (rigging, mechanical, Volvo/Yanmar certified specialists)',
        'Marine electronics calibration and Iridium/Starlink support',
        'Ocean sail loft repairs and canvas restitching for transatlantic preparation',
      ],
      chandleryAndProvisioning:
        "Somers Supermarket in St. George's (excellent UK/US imported provisions); Godet & Young hardware and marine supply on King's Square.",
      medicalAndEmergency:
        "King Edward VII Memorial Hospital (Hamilton, 25-minute ambulance from St. George's); Bermuda Radio coordinates all maritime search and rescue.",
    },
    externalBriefingLinks: [
      { label: 'Bermuda Maritime Operations Centre', url: 'https://www.marops.bm', kind: 'warnings' },
      { label: 'Government of Bermuda Yacht Clearance', url: 'https://www.gov.bm/visiting-bermuda-private-yacht', kind: 'customs' },
      { label: 'Noonsite Bermuda Briefing', url: 'https://www.noonsite.com/place/bermuda/', kind: 'customs' },
      { label: 'Windy — Bermuda Approach Forecast', url: 'https://www.windy.com/?32.35,-64.70,10', kind: 'weather' },
    ],
  },

  'horta-azores': {
    slug: 'horta-azores',
    navarea: {
      code: 'NAVAREA II',
      region: 'Eastern North Atlantic (Azores, Portugal)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'horta-faial-breakwater',
        label: 'Canal do Faial & Horta Marina Breakwater',
        subtitle: "Landfall approach between Faial and Pico into the world's most storied transatlantic yacht haven",
        chartCenter: {
          lat: 38.53,
          lon: -28.618,
          zoom: 14,
        },
        offshoreWeatherPoint: {
          lat: 38.52,
          lon: -28.58,
          label: '3 NM South of Canal do Faial Entrance',
        },
        nightEntryVerdict: 'Straightforward',
        nightEntryNotes:
          'The massive concrete breakwater head is well lit with Fl G 3s. Entry into Baía da Horta is deep (>30 ft) and clear of shoals. Watch for high-speed passenger catamarans crossing between Horta and Madalena (Pico) at 20 kts. In heavy southerly or SE gales, surge sweeps into the outer harbor basin.',
        minApproachDepthFt: 20,
        approachWaypoints: [
          {
            id: 'hor-wpt-1',
            code: 'HOR-WPT-1',
            name: 'Canal do Faial Southern Arrival',
            lat: 38.515,
            lon: -28.58,
            role: 'landfall',
            minDepthFt: 300,
            notes: 'Canal do Faial southern entrance; clear view of Pico’s 7,713 ft volcanic summit to starboard',
          },
          {
            id: 'hor-wpt-2',
            code: 'HOR-WPT-2',
            name: 'Baía da Horta Seaward Turn',
            lat: 38.528,
            lon: -28.61,
            role: 'turning',
            minDepthFt: 60,
            notes: 'Pass east of Ponta da Guia; round into Baía da Horta; hail Marina da Horta on VHF 10/11',
          },
          {
            id: 'hor-wpt-3',
            code: 'HOR-WPT-3',
            name: 'Breakwater Head Channel Gate',
            lat: 38.531,
            lon: -28.622,
            role: 'entrance',
            minDepthFt: 25,
            notes: 'Pass north of green breakwater light (Fl G 3s); reduce to 3 kts; check reception quay',
          },
          {
            id: 'hor-wpt-4',
            code: 'HOR-WPT-4',
            name: 'Marina da Horta Reception Pontoon',
            lat: 38.533,
            lon: -28.626,
            role: 'marina',
            minDepthFt: 18,
            notes: 'Marina da Horta guest reception pontoon below the painted mural seawalls',
          },
        ],
        hazards: [
          {
            id: 'hor-ferry-rush',
            title: 'Horta-Pico High-Speed Passenger Ferry Crossings',
            category: 'shipping-traffic',
            severity: 'caution',
            lat: 38.532,
            lon: -28.605,
            radiusNm: 0.8,
            triggerCondition: 'Daytime hourly commuter shuttle runs between Horta and Madalena',
            detail:
              'Large fast catamarans operate at 20–24 kts across the Canal do Faial, throwing sharp wakes.',
            mitigation:
              'Maintain active lookout, give way to commercial ferries, and avoid crossing the ferry track close ahead.',
          },
          {
            id: 'hor-se-swell-surge',
            title: 'Southeasterly Gale Surge in Outer Harbour',
            category: 'swell-surge',
            severity: 'critical',
            lat: 38.53,
            lon: -28.62,
            radiusNm: 0.4,
            triggerCondition: 'Passing low-pressure systems generating strong SE to S winds',
            detail:
              'Heavy ocean surge refracts around the breakwater into the outer marina basin, stressing dock lines.',
            mitigation:
              'Deploy heavy nylon snubbers and chafe guards on all dock lines; move to inner pontoon or anchor in Porto Pim if SE storm threatens.',
          },
          {
            id: 'hor-pico-katabatic',
            title: 'Mount Pico Katabatic Squalls & Downbursts',
            category: 'wind-acceleration',
            severity: 'caution',
            lat: 38.525,
            lon: -28.56,
            radiusNm: 2.5,
            triggerCondition: 'Thermal cooling or frontal passage over Pico’s 2,351 m volcanic cone',
            detail:
              'Violent localized katabatic gusts accelerate down Pico’s western slopes into the Canal do Faial without warning.',
            mitigation:
              'Douse sails before entering the canal; keep engine running and prevent premature deck work in gust funnel.',
          },
          {
            id: 'hor-whales-dolphin',
            title: 'Azores Whale Triangle Migratory Pods',
            category: 'wildlife-orca',
            severity: 'advisory',
            lat: 38.505,
            lon: -28.59,
            radiusNm: 3.0,
            triggerCondition: 'Late spring and summer feeding migrations in the channel deep trench',
            detail:
              'Sperm whales, blue whales, and large dolphin pods congregate in the deep submarine trenches around Faial.',
            mitigation:
              'Keep continuous bow lookout; maintain 100-meter standoff from surfaced cetaceans; do not alter course aggressively.',
          },
        ],
        navaids: [
          {
            id: 'hor-light-breakwater',
            name: 'Horta Breakwater Head Light',
            type: 'lighthouse',
            characteristic: 'Fl G 3s',
            rangeNm: 7,
            lat: 38.531,
            lon: -28.621,
            notes: 'Green light on white cylindrical tower at the northern extremity of the main breakwater',
          },
          {
            id: 'hor-light-ponta-guia',
            name: 'Ponta da Guia Lighthouse',
            type: 'lighthouse',
            characteristic: 'Fl W 4s',
            rangeNm: 12,
            lat: 38.519,
            lon: -28.623,
            notes: 'Red cylindrical tower on the southern headland summit overlooking Baía da Horta and Porto Pim',
          },
          {
            id: 'hor-light-espalamaca',
            name: 'Ponta da Espalamaca Light',
            type: 'lighthouse',
            characteristic: 'Fl R 4s',
            rangeNm: 9,
            lat: 38.545,
            lon: -28.612,
            notes: 'Red column atop the northern headland of Baía da Horta marking the northern channel entrance',
          },
        ],
        bailoutHarbors: [
          {
            id: 'hor-bail-porto-pim',
            name: 'Porto Pim Historic Whaling Bay',
            lat: 38.524,
            lon: -28.628,
            distanceNm: 1.2,
            bearingDeg: 215,
            shelterFrom: 'N and NE winds; sheltered black-sand cove behind Monte da Guia',
            notes: 'Excellent holding in 15–20 ft sand; protected refuge when Horta Marina is congested or experiencing SE surge',
          },
          {
            id: 'hor-bail-pelas',
            name: 'Lajes do Pico Anchorage (Pico Island)',
            lat: 38.395,
            lon: -28.25,
            distanceNm: 21.0,
            bearingDeg: 125,
            shelterFrom: 'N quadrant winds behind southern Pico breakwater',
            notes: 'Historic whaling harbor on Pico south shore with fuel and basic supplies',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '3.5–5.0 ft (semidiurnal)',
      currentNotes:
        'Canal do Faial tidal streams run 1.0–2.0 kts (setting north on flood, south on ebb). Strong wind-against-tide chop develops in the channel when southwest winds oppose south-setting currents.',
      swellExposure:
        'Baía da Horta is well sheltered from NW, N, and E winds; exposed to heavy S and SE swell.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Horta Harbour Radio / Calling & Distress' },
        { channel: 'VHF 10', service: 'Marina da Horta Port Operations & Berth Assignment' },
        { channel: 'VHF 11', service: 'Faial Port Authority Pilot & Working' },
        { channel: 'VHF 68', service: 'Atlantic Cruisers Net / Peter Café Sport' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Port of Entry (Marina da Horta Reception Quay & SEF Border Control)',
      officeHours: '08:00–20:00 daily during peak transatlantic rally season (May–July)',
      requiredDocs: [
        'Passports for all crew (Schengen 90/180-day clock begins here for US citizens)',
        'Vessel Registration / Certificate of Documentation',
        'Clearance Zarpe from previous port (Bermuda / Caribbean)',
        'Proof of third-party yacht insurance (covering European waters)',
        'Crew list and declaration of stores',
      ],
      steps: [
        {
          step: '1. Hail Marina da Horta',
          detail:
            'Call "Marina da Horta" on VHF 10/11 when rounding the southern breakwater. Port staff will instruct whether to moor at the reception pontoon or anchor in the outer bay.',
        },
        {
          step: '2. Berth at Reception Pontoon',
          detail:
            'Secure along the outer reception quay beneath the harbormaster office with yellow Q-flag hoisted.',
        },
        {
          step: '3. Maritime Police & SEF Immigration',
          detail:
            'Proceed to the Capitania do Porto and SEF (Immigration) office on the waterfront. Clear passports into the Schengen Area and pay harbor dues.',
        },
        {
          step: '4. Traditional Seawall Painting',
          detail:
            "Register your painting berth with the marina office to paint Sur La Mer's emblem on the stone jetty before departing.",
        },
      ],
      feesAndTiming:
        'Marina berthing is heavily subsidized and very reasonable (~€25–€35/night for 49 ft). Formalities take ~45 minutes.',
      customsGotchas:
        'First port of entry into the European Union. US citizens start their 90-day Schengen zone visa waiver clock immediately upon stamping in.',
    },
    portServices: {
      fuelDock:
        'High-speed duty-free diesel dock at the head of the commercial pier; bunkering by fuel truck also available for larger quantities.',
      waterQuality:
        'Pristine mountain spring municipal water on all marina pontoons; safe and delicious to drink.',
      haulOutMaxTons:
        'Faial Shipyard 250-ton slipway and 50-ton Marine Travelift; full commercial yard capable of major haul-out repairs.',
      repairCapabilities: [
        'Mid-Atlantic Yacht Services (renowned rigging, diesel mechanics, electronics, Starlink)',
        'Full sail repair loft and sailmaker on the marina esplanade',
        'Expert fiberglass, welding, and stainless steel fabrication',
      ],
      chandleryAndProvisioning:
        "Peter's Café Sport Shop, Mid-Atlantic Yacht Services chandlery, and Continente Modelo supermarket (superb Portuguese wines, cheeses, and fresh provisions).",
      medicalAndEmergency:
        'Hospital da Horta (modern regional hospital with 24-hr emergency department located 5 minutes from marina); MRCC Delgada on VHF 16.',
    },
    externalBriefingLinks: [
      { label: 'Portos dos Açores — Marina da Horta', url: 'https://www.portosdosacores.pt', kind: 'customs' },
      { label: 'Mid-Atlantic Yacht Services', url: 'https://www.midatlanticyachts.com', kind: 'charts' },
      { label: 'Noonsite Horta Pilotage Briefing', url: 'https://www.noonsite.com/place/azores/faial/horta/', kind: 'customs' },
      { label: 'Windy — Canal do Faial Live Forecast', url: 'https://www.windy.com/?38.53,-28.62,10', kind: 'weather' },
    ],
  },

  gibraltar: {
    slug: 'gibraltar',
    navarea: {
      code: 'NAVAREA III',
      region: 'Mediterranean & Strait of Gibraltar (UK / Spain)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'gibraltar-bay-queensway',
        label: 'Strait of Gibraltar & Bay to Queensway Quay',
        subtitle: "Passage through the world's busiest strait and western entry into Gibraltar Bay marinas",
        chartCenter: {
          lat: 36.135,
          lon: -5.365,
          zoom: 13,
        },
        offshoreWeatherPoint: {
          lat: 36.1,
          lon: -5.35,
          label: '3 NM South of Europa Point (Strait of Gibraltar)',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Dense commercial shipping traffic (300+ ships/day) in Strait TSS and Bay of Gibraltar anchorages. Bunkering tankers constantly maneuvering. Strong eastward Atlantic inflow current (2–3 kts) and violent Levanter gap winds off the Rock. Unlit high-speed RHIBs operate in northern bay waters.',
        minApproachDepthFt: 18,
        approachWaypoints: [
          {
            id: 'gib-wpt-1',
            code: 'GIB-WPT-1',
            name: 'Strait of Gibraltar Inbound Fairway',
            lat: 36.09,
            lon: -5.355,
            role: 'landfall',
            minDepthFt: 350,
            notes: 'Strait of Gibraltar Atlantic inbound track; south of Europa Point; clear of deep TSS commercial traffic',
          },
          {
            id: 'gib-wpt-2',
            code: 'GIB-WPT-2',
            name: 'Bay of Gibraltar Seaward Turn',
            lat: 36.115,
            lon: -5.375,
            role: 'turning',
            minDepthFt: 90,
            notes: 'Turn northward into Bay of Gibraltar / Bahía de Algeciras; keep clear of western tanker anchorage zones',
          },
          {
            id: 'gib-wpt-3',
            code: 'GIB-WPT-3',
            name: 'South Entrance Harbour Gate',
            lat: 36.135,
            lon: -5.366,
            role: 'entrance',
            minDepthFt: 25,
            notes: 'South Entrance gate into Gibraltar Port waters; pass between South Mole and Detached Mole; call Gibraltar VTS on VHF 12',
          },
          {
            id: 'gib-wpt-4',
            code: 'GIB-WPT-4',
            name: 'Queensway Quay / Ocean Village Entry',
            lat: 36.138,
            lon: -5.358,
            role: 'marina',
            minDepthFt: 18,
            notes: 'Pass through the outer marina gate into Queensway Quay Marina basin; line ashore at reception dock',
          },
        ],
        hazards: [
          {
            id: 'gib-commercial-tss',
            title: 'Strait of Gibraltar TSS & Bunkering Fleet Congestion',
            category: 'shipping-traffic',
            severity: 'critical',
            lat: 36.105,
            lon: -5.37,
            radiusNm: 2.0,
            triggerCondition: '24/7 continuous transit of deep-draft container ships and tankers',
            detail:
              'Over 300 large commercial ships transit the strait daily. Multiple bunkering anchorages crowd the western bay.',
            mitigation:
              'Maintain active radar and AIS watch; monitor VHF 12/16; avoid cutting across tanker bow lines within 1 NM.',
          },
          {
            id: 'gib-levanter-wind',
            title: 'Levanter Gap Wind Jet & Rock Rotor Turbulence',
            category: 'wind-acceleration',
            severity: 'critical',
            lat: 36.128,
            lon: -5.35,
            radiusNm: 1.5,
            triggerCondition: 'High pressure over Europe funneling easterly wind through the Strait',
            detail:
              'Strong Levanter winds form a dense cloud banner over the Rock, whipping up sudden 30–40 kt downburst rotors into the bay.',
            mitigation:
              'Reef early before entering the bay; prepare extra mooring springs and fenders at the berth.',
          },
          {
            id: 'gib-strait-orca',
            title: 'Iberian Orca Interaction Zone (Strait / Barbate Approach)',
            category: 'wildlife-orca',
            severity: 'critical',
            lat: 36.05,
            lon: -5.45,
            radiusNm: 5.0,
            triggerCondition: 'Spring and summer Atlantic bluefin tuna migration along shallow coastal shelves',
            detail:
              'Sub-population of Iberian killer whales has interacted with sailing yacht rudders in the Gulf of Cádiz and Strait approaches.',
            mitigation:
              'Follow official GT Orca Atlántica protocol: stay in shallow waters (<20m) where possible; if approached, disengage autopilot, stop the vessel, and do not reverse.',
          },
          {
            id: 'gib-east-current',
            title: 'Strait Atlantic Inflow Jet & Eddies',
            category: 'current-tide',
            severity: 'caution',
            lat: 36.1,
            lon: -5.34,
            radiusNm: 1.8,
            triggerCondition: 'Strong flood tide combined with prevailing Atlantic surface inflow',
            detail:
              'Current sets eastward into the Mediterranean at 2–3 kts, creating turbulent tide rips (overfalls) off Europa Point.',
            mitigation:
              'Give Europa Point a wide berth (at least 1.5 NM); anticipate rapid change in speed over ground.',
          },
        ],
        navaids: [
          {
            id: 'gib-light-europa',
            name: 'Europa Point Lighthouse',
            type: 'lighthouse',
            characteristic: 'Oc (3) WR 10s',
            rangeNm: 18,
            lat: 36.109,
            lon: -5.344,
            notes: 'Historic red-banded stone lighthouse at the southern tip of Gibraltar marking the gateway between Atlantic and Med',
          },
          {
            id: 'gib-light-south-mole',
            name: "South Mole 'A' Head Light",
            type: 'lighthouse',
            characteristic: 'Fl R 2s',
            rangeNm: 5,
            lat: 36.133,
            lon: -5.366,
            notes: 'Red light on white column marking the starboard hand entrance into Gibraltar commercial harbour',
          },
          {
            id: 'gib-light-detached-mole',
            name: 'Detached Mole South End Light',
            type: 'beacon',
            characteristic: 'Q G',
            rangeNm: 4,
            lat: 36.136,
            lon: -5.367,
            notes: 'Quick-flashing green light on white tower marking port hand of South Entrance',
          },
        ],
        bailoutHarbors: [
          {
            id: 'gib-bail-la-linea',
            name: 'Alcaidesa Marina (La Línea, Spain)',
            lat: 36.155,
            lon: -5.358,
            distanceNm: 1.6,
            bearingDeg: 0,
            shelterFrom: 'All winds; excellent modern marina directly north of Gibraltar airport runway',
            notes: 'Deep-water slips, 75-ton Travelift, and quiet berthing; easy pedestrian access across border',
          },
          {
            id: 'gib-bail-sotogrande',
            name: 'Puerto de Sotogrande',
            lat: 36.288,
            lon: -5.272,
            distanceNm: 12.4,
            bearingDeg: 35,
            shelterFrom: 'Protected marina basin outside the Strait proper along Spanish Mediterranean coast',
            notes: 'Upscale residential marina with full chandlery and maintenance services',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '3.0–4.2 ft (semidiurnal)',
      currentNotes:
        'Constant eastward surface Atlantic inflow into the Mediterranean sets 1.5–3.0 kts through the Strait. Strong tidal eddies form around Europa Point and Carnero Point. Levanter gap winds blow violently through the Strait.',
      swellExposure:
        'Bay of Gibraltar is sheltered from easterly swells; southwesterly Poniente swells roll into the southern bay.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Gibraltar Port Authority / Calling & Distress' },
        { channel: 'VHF 12', service: 'Gibraltar Port Control & Vessel Traffic Service (VTS)' },
        { channel: 'VHF 71', service: 'Queensway Quay Marina Dockmaster' },
        { channel: 'VHF 11', service: 'Ocean Village & Marina Bay' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Port of Entry (Gibraltar Port Authority Customs Wharf)',
      officeHours: '24/7 continuous operations at the North Mole customs boarding pontoon',
      requiredDocs: [
        'Passports for all crew',
        'Certificate of British or Foreign Vessel Registry',
        'Clearance Zarpe from previous port (Horta / Madeira / Portugal)',
        'Proof of third-party yacht insurance (€5,000,000+ liability for European waters)',
        'Duty-free stores manifest',
      ],
      steps: [
        {
          step: '1. Contact Gibraltar VTS (VHF 12)',
          detail:
            'Hail "Gibraltar Port Control" on VHF 12 when 2 NM south of Europa Point or upon entering the Bay of Gibraltar. State intended marina and draft.',
        },
        {
          step: '2. Enter Port Waters & Customs Berth',
          detail:
            'Navigate inside South Entrance and tie up alongside the North Mole Customs Berth (or proceed directly to Queensway Quay if instructed by marina staff).',
        },
        {
          step: '3. HM Customs Clearance',
          detail:
            'Present passport documents, ship papers, and last Zarpe to HM Customs officers. Non-EU/UK sailors receive stamp.',
        },
        {
          step: '4. Non-Schengen Status Management',
          detail:
            'Gibraltar is outside the Schengen Area — stopping here pauses the Schengen 90-day clock for US citizens, providing valuable passage flexibility.',
        },
      ],
      feesAndTiming:
        'No arrival or light dues for yachts under 50 ft. Clearance is typically under 30 minutes.',
      customsGotchas:
        'Strict tobacco and alcohol duty allowances when crossing the land border into Spain. Beware of interacting with Gibraltar ape colonies on the upper Rock.',
    },
    portServices: {
      fuelDock:
        'Cepsa Bunkering Station at the western breakwater or duty-free fuel pontoon at Ocean Village / Queensway Quay. Among the lowest fuel prices in the Mediterranean.',
      waterQuality: 'High-purity desalted tap water supplied at all marina berths.',
      haulOutMaxTons:
        'Alcaidesa Marina (La Línea, just across the border) 75-ton Travelift; or Gibdock commercial drydock.',
      repairCapabilities: [
        'Sheppard’s Marine Marina Bay (historic full-service chandlery and rigging)',
        'Gibraltar Marine Engineering (Volvo Penta / Yanmar authorized specialists)',
        'Electronics technicians and Raymarine/B&G authorized installers',
      ],
      chandleryAndProvisioning:
        'Sheppard’s Chandlery, Morrisons Superstore (massive UK supermarket with vast British, continental, and international provisions).',
      medicalAndEmergency:
        'St. Bernard’s Hospital (modern UK-standard hospital with 24-hr emergency dept in Europort); Gibraltar Port VTS on VHF 12.',
    },
    externalBriefingLinks: [
      { label: 'Gibraltar Port Authority Official Site', url: 'https://www.gibraltarport.com', kind: 'customs' },
      { label: 'Gibraltar VTS Information & Notices', url: 'https://www.gibraltarport.com/operations/vts', kind: 'warnings' },
      { label: 'Noonsite Gibraltar Country Profile', url: 'https://www.noonsite.com/place/gibraltar/', kind: 'customs' },
      { label: 'Windy — Strait of Gibraltar Weather', url: 'https://www.windy.com/?36.14,-5.35,10', kind: 'weather' },
    ],
  },

  mallorca: {
    slug: 'mallorca',
    navarea: {
      code: 'NAVAREA III',
      region: 'Western Mediterranean (Balearic Islands, Spain)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'palma-bay-darsena',
        label: 'Palma de Mallorca Bay & Dársena',
        subtitle: 'Deep-water passage across Bahía de Palma to Club de Mar and Marina Port de Mallorca',
        chartCenter: {
          lat: 39.56,
          lon: 2.635,
          zoom: 13,
        },
        offshoreWeatherPoint: {
          lat: 39.48,
          lon: 2.65,
          label: '5 NM South of Palma Bay Entrance',
        },
        nightEntryVerdict: 'Straightforward',
        nightEntryNotes:
          'Palma is a massive international yachting hub with illuminated lighthouses, wide lighted breakwaters, and clear deep water (>30 ft). Heavy mega-yacht and passenger ferry traffic day and night requires sharp watchkeeping.',
        minApproachDepthFt: 22,
        approachWaypoints: [
          {
            id: 'mal-plm-1',
            code: 'MAL-PLM-1',
            name: 'Bahía de Palma Fairway Arrival',
            lat: 39.49,
            lon: 2.635,
            role: 'landfall',
            minDepthFt: 150,
            notes: 'Bahía de Palma fairway approach 5 NM south of Dique del Oeste; clear of shipping lanes',
          },
          {
            id: 'mal-plm-2',
            code: 'MAL-PLM-2',
            name: 'Dique del Oeste Mole Turn',
            lat: 39.542,
            lon: 2.628,
            role: 'turning',
            minDepthFt: 65,
            notes: 'Pass east of Dique del Oeste lighthouse; round into inner commercial harbor fairway',
          },
          {
            id: 'mal-plm-3',
            code: 'MAL-PLM-3',
            name: 'Dársena Inner Entrance Gate',
            lat: 39.555,
            lon: 2.632,
            role: 'entrance',
            minDepthFt: 30,
            notes: 'Pass between inner commercial mole and Club de Mar outer pontoon; hail marina on VHF 09',
          },
          {
            id: 'mal-plm-4',
            code: 'MAL-PLM-4',
            name: 'Marina Port de Mallorca / Cathedral Berths',
            lat: 39.563,
            lon: 2.637,
            role: 'marina',
            minDepthFt: 22,
            notes: 'Marina Port de Mallorca / Pantalan del Mediterraneo berths beneath Palma Cathedral',
          },
        ],
        hazards: [
          {
            id: 'mal-plm-ferry-traffic',
            title: 'High-Speed Baleària / Transmed Ferry Transits',
            category: 'shipping-traffic',
            severity: 'caution',
            lat: 39.548,
            lon: 2.63,
            radiusNm: 0.8,
            triggerCondition: 'Continuous commercial passenger ship movements day and night',
            detail:
              'Massive car ferries maneuver rapidly near Dique del Oeste with limited stopping capability.',
            mitigation:
              'Yield right of way; monitor VHF 16/11; never linger in the central commercial turning basin.',
          },
          {
            id: 'mal-plm-embat-wind',
            title: 'Thermal Embat Sea Breeze Gusts',
            category: 'wind-acceleration',
            severity: 'advisory',
            lat: 39.53,
            lon: 2.64,
            radiusNm: 2.0,
            triggerCondition: 'Sunny summer afternoons between 13:00 and 18:00',
            detail:
              'Thermal sea breeze accelerates up to 18–25 kts across Bahía de Palma, creating steep inshore chop.',
            mitigation:
              'Time berthing maneuvers for morning calm or late evening when the thermal breeze drops.',
          },
          {
            id: 'mal-plm-dique-revetment',
            title: 'Dique del Oeste Submerged Dolos Revetment',
            category: 'reef-shoal',
            severity: 'critical',
            lat: 39.545,
            lon: 2.624,
            radiusNm: 0.2,
            triggerCondition: 'Cutting too tight around the breakwater tip',
            detail:
              'Underwater concrete tetrapods extend 50 meters seaward of the visible breakwater masonry.',
            mitigation:
              'Maintain at least 150 meters clearance from the green breakwater light when turning inward.',
          },
          {
            id: 'mal-plm-charter-fleet',
            title: 'Dense Weekend Charter Flotilla Congestion',
            category: 'shipping-traffic',
            severity: 'advisory',
            lat: 39.56,
            lon: 2.638,
            radiusNm: 0.6,
            triggerCondition: 'Friday afternoon return and Saturday morning departure rushes',
            detail:
              'Hundreds of bareboat charter sailing yachts maneuver in close quarters around fuel docks and piers.',
            mitigation:
              'Post fenders on both sides; keep engine in gear with helmsman ready for evasive action.',
          },
        ],
        navaids: [
          {
            id: 'mal-plm-light-porto-pi',
            name: 'Porto Pí Historic Lighthouse',
            type: 'lighthouse',
            characteristic: 'Fl (2) W 15s',
            rangeNm: 18,
            lat: 39.55,
            lon: 2.625,
            notes: 'One of the oldest active lighthouses in the world, guiding sailors into Bahía de Palma since the 14th century',
          },
          {
            id: 'mal-plm-light-dique',
            name: 'Dique del Oeste Mole Head Light',
            type: 'lighthouse',
            characteristic: 'Fl G 5s',
            rangeNm: 8,
            lat: 39.544,
            lon: 2.627,
            notes: 'Green light on white tower at the outer extremity of the western outer breakwater',
          },
          {
            id: 'mal-plm-light-cathedral',
            name: 'Palma Outer Breakwater Light',
            type: 'beacon',
            characteristic: 'Fl R 3s',
            rangeNm: 6,
            lat: 39.558,
            lon: 2.635,
            notes: 'Red beacon marking port hand entrance into the recreational yacht basin',
          },
        ],
        bailoutHarbors: [
          {
            id: 'mal-plm-bail-portal-nous',
            name: 'Puerto Portals',
            lat: 39.53,
            lon: 2.585,
            distanceNm: 3.2,
            bearingDeg: 235,
            shelterFrom: 'All winds; premium deep-draft marina with 24-hr dock assistance',
            notes: 'Full repair facilities, fuel dock, and luxury waterfront dining just west of Palma',
          },
          {
            id: 'mal-plm-bail-andratx',
            name: "Port d'Andratx",
            lat: 39.54,
            lon: 2.38,
            distanceNm: 12.8,
            bearingDeg: 260,
            shelterFrom: 'All quadrants inside deep natural horseshoe fjord',
            notes: 'Club de Vela marina and extensive protected anchorage at the southwest tip of Mallorca',
          },
        ],
      },
      {
        id: 'port-de-soller-calm',
        label: 'Port de Sóller (Tramuntana NW Refuge)',
        subtitle: 'Dramatic natural horseshoe fjord beneath the sheer Serra de Tramuntana peaks',
        chartCenter: {
          lat: 39.798,
          lon: 2.695,
          zoom: 14,
        },
        offshoreWeatherPoint: {
          lat: 39.82,
          lon: 2.66,
          label: '3 NM NW of Cap Gros Lighthouse (Port de Sóller)',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Narrow entrance between sheer cliffs of Cap Gros and Sa Creu. Highly hazardous in NW/N Tramuntana gales due to breaking seas across the entrance. Once inside the natural bowl, shelter is exceptional.',
        minApproachDepthFt: 16,
        approachWaypoints: [
          {
            id: 'mal-sol-1',
            code: 'MAL-SOL-1',
            name: 'Tramuntana Coast Offshore Arrival',
            lat: 39.815,
            lon: 2.67,
            role: 'landfall',
            minDepthFt: 180,
            notes: 'Tramuntana coastal approach 2 NM NW of Cap Gros; align 135°T toward harbor mouth',
          },
          {
            id: 'mal-sol-2',
            code: 'MAL-SOL-2',
            name: 'Cap Gros Seaward Approach',
            lat: 39.802,
            lon: 2.688,
            role: 'turning',
            minDepthFt: 45,
            notes: 'Pass northeast of Cap Gros lighthouse; avoid western cliff rock wash',
          },
          {
            id: 'mal-sol-3',
            code: 'MAL-SOL-3',
            name: 'Boca de Sóller Channel Gate',
            lat: 39.799,
            lon: 2.693,
            role: 'entrance',
            minDepthFt: 25,
            notes: 'Pass between Cap Gros and Far de Sa Creu breakwater lights into the circular bay',
          },
          {
            id: 'mal-sol-4',
            code: 'MAL-SOL-4',
            name: 'Port de Sóller Public Wharf & Basin',
            lat: 39.796,
            lon: 2.698,
            role: 'anchorage',
            minDepthFt: 16,
            notes: 'Enclosed circular harbour basin; Ports IB public pontoon or mooring buoys',
          },
        ],
        hazards: [
          {
            id: 'mal-sol-tramuntana-breakers',
            title: 'Tramuntana Gale Entrance Breakers & Reflex Wave',
            category: 'swell-surge',
            severity: 'critical',
            lat: 39.8,
            lon: 2.69,
            radiusNm: 0.4,
            triggerCondition: 'Strong NW to N Tramuntana winds over 20 kts',
            detail:
              'Heavy swell steepens and breaks directly across the 250-meter entrance mouth, creating lethal broaching risk.',
            mitigation:
              'Never attempt entry in an active NW gale. Stand off offshore or route around to Palma Bay.',
          },
          {
            id: 'mal-sol-cliff-gusts',
            title: 'Serra de Tramuntana Mountain Katabatic Gusts',
            category: 'wind-acceleration',
            severity: 'caution',
            lat: 39.792,
            lon: 2.705,
            radiusNm: 1.0,
            triggerCondition: 'High atmospheric instability or summer thunderstorm over Puig Major (1,445m)',
            detail:
              'Violent downbursts drop off the 4,000-ft mountain walls straight into the anchored fleet.',
            mitigation:
              'Lay out at least 5:1 scope with heavy all-chain rode and snubbers; double check anchor set in sand.',
          },
          {
            id: 'mal-sol-moorings-crowd',
            title: 'Crowded Summer Mooring Field & Swimmers',
            category: 'swell-surge',
            severity: 'advisory',
            lat: 39.795,
            lon: 2.697,
            radiusNm: 0.3,
            triggerCondition: 'Peak tourist season July–August',
            detail:
              'Dense mooring field packed with local day boats, swim zones marked with yellow buoys, and paddleboards.',
            mitigation:
              'Keep speed strictly under 3 kts; navigate strictly down designated marked boat lanes.',
          },
          {
            id: 'mal-sol-calobra-reefs',
            title: 'Sa Calobra Inshore Submerged Rocks',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 39.85,
            lon: 2.795,
            radiusNm: 0.8,
            triggerCondition: 'Exploring coastal cliffs northeast of Sóller',
            detail:
              'Jagged detached rocks and submerged ledges fringe the dramatic Torrent de Pareis fjord entrance.',
            mitigation:
              'Maintain 300 yards offshore distance when cruising along the Tramuntana cliff base.',
          },
        ],
        navaids: [
          {
            id: 'mal-sol-light-cap-gros',
            name: 'Cap Gros Lighthouse',
            type: 'lighthouse',
            characteristic: 'Fl (3) W 15s',
            rangeNm: 19,
            lat: 39.798,
            lon: 2.683,
            notes: 'White masonry tower and dwelling perched on dramatic sheer cliffs west of the harbor entrance',
          },
          {
            id: 'mal-sol-light-sa-creu',
            name: 'Far de Sa Creu Light',
            type: 'lighthouse',
            characteristic: 'Fl (2+1) W 15s',
            rangeNm: 13,
            lat: 39.801,
            lon: 2.697,
            notes: 'Black and white striped tower on eastern headland marking the entrance channel gate',
          },
        ],
        bailoutHarbors: [
          {
            id: 'mal-sol-bail-sa-calobra',
            name: 'Sa Calobra / Torrent de Pareis Roadstead',
            lat: 39.852,
            lon: 2.8,
            distanceNm: 5.5,
            bearingDeg: 45,
            shelterFrom: 'SE, S, SW offshore winds during summer weather',
            notes: 'Dramatic mountain canyon roadstead anchorage in 30 ft sand; exposed to NW swell',
          },
          {
            id: 'mal-sol-bail-pollensa',
            name: 'Port de Pollença (via Cap de Formentor)',
            lat: 39.905,
            lon: 3.08,
            distanceNm: 28.0,
            bearingDeg: 62,
            shelterFrom: 'All winds in deep sheltered bay behind Formentor peninsula',
            notes: 'Large enclosed bay on northeast Mallorca with full marina services and anchorages',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '0.8–1.5 ft (microtidal)',
      currentNotes:
        'Tides are negligible in the Balearics. Meteotsunamis (Rissaga) can cause sudden 2–4 ft sea-level oscillations in narrow bays like Ciutadella and Sóller during high-pressure squalls.',
      swellExposure:
        'Palma Bay is exposed only to rare strong southerlies; Port de Sóller is completely sheltered except from NW Tramuntana gales.',
      vhfChannels: [
        { channel: 'VHF 16', service: 'Palma Port Control / Calling & Distress' },
        { channel: 'VHF 09', service: 'Marina Port de Mallorca / Club de Mar Working' },
        { channel: 'VHF 12', service: 'Port de Sóller Ports IB Dockmaster' },
        { channel: 'VHF 74', service: 'Salvamento Marítimo Palma' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Port of Entry (Port of Palma de Mallorca / Ports de Balears)',
      officeHours: '08:00–18:00 Mon–Fri; 24/7 National Police at commercial passenger terminal',
      requiredDocs: [
        'Passports for all crew (Schengen Area border checks)',
        'Vessel Registration / Documentation',
        'European Liability Insurance Certificate (Spanish Royal Decree 607/1999 compliant)',
        'Proof of EU VAT paid status or Temporary Admission T-1 document',
        'Balearic Sea Anchor Permit (mandatory for Posidonia oceanica conservation zones)',
      ],
      steps: [
        {
          step: '1. Pre-Book Berth & Posidonia Permit',
          detail:
            'Reserve marina slip in advance during summer peak. Ensure Posidonia seagrass anchoring permit is confirmed via CBBA Balears portal.',
        },
        {
          step: '2. Contact Marina Reception (VHF 09)',
          detail:
            'Hail Marina Port de Mallorca or Club de Mar when entering Bahía de Palma for pilotage assistance and slip assignment.',
        },
        {
          step: '3. National Police & Guardia Civil Clearance',
          detail:
            'If arriving directly from non-Schengen territory (Gibraltar), present passports to Policia Nacional at Muelle de Poniente.',
        },
        {
          step: '4. Pay T0 / G5 Light & Port Taxes',
          detail:
            'Complete regional Ports de Balears registration and pay applicable navigational safety dues.',
        },
      ],
      feesAndTiming:
        'Spanish G5 / T0 cruising tax (~€10–€20); high-season marina berths are premium. Formalities take ~30–45 minutes.',
      customsGotchas:
        'Zero-tolerance enforcement on anchoring in Posidonia seagrass meadows — fines exceed €30,000. Anchor ONLY in verified sand patches.',
    },
    portServices: {
      fuelDock:
        'Club de Mar and Marina Port de Mallorca fuel docks (Palma); Port de Sóller commercial quay fuel pump.',
      waterQuality: 'Desalinated municipal tap water at all marina berths; high quality and thoroughly treated.',
      haulOutMaxTons:
        'STP Shipyard Palma (one of the largest refit facilities in the world with travelifts up to 1,000 tons); Port de Sóller 30-ton crane.',
      repairCapabilities: [
        'STP Palma (hundreds of certified specialist contractors: rigging, composite, mechanical, electronics)',
        'North Sails and Quantum Sails Palma major loft service',
        'Yanmar, Volvo, Caterpillar authorized premier service centers',
      ],
      chandleryAndProvisioning:
        'Pinmar Marine Chandlery (mega-store on Camino de Son San Juan), Mercadona and Santa Catalina market (world-class gourmet Mediterranean provisioning).',
      medicalAndEmergency:
        'Hospital Universitari Son Espases (Palma’s premier level-1 trauma center); Salvamento Marítimo Palma on VHF 16 / 74.',
    },
    externalBriefingLinks: [
      { label: 'Ports de Balears Authority', url: 'https://www.portsdebalears.com', kind: 'customs' },
      { label: 'Posidonia Seagrass Protection & Booking', url: 'https://www.balearsreserva.com', kind: 'warnings' },
      { label: 'STP Shipyard Palma', url: 'https://www.stp-palma.com', kind: 'charts' },
      { label: 'Windy — Bahía de Palma Forecast', url: 'https://www.windy.com/?39.55,2.63,10', kind: 'weather' },
    ],
  },

  'amalfi-italy': {
    slug: 'amalfi-italy',
    navarea: {
      code: 'NAVAREA III',
      region: 'Tyrrhenian Sea & Central Mediterranean (Campania, Italy)',
      warningsUrl: 'https://msi.nga.mil/NavWarnings',
    },
    approaches: [
      {
        id: 'salerno-marina-d-arechi',
        label: "Salerno & Marina d'Arechi",
        subtitle: 'Primary 49-ft berthing, fuel dock, and technical service hub for the Amalfi coast',
        chartCenter: {
          lat: 40.645,
          lon: 14.81,
          zoom: 13,
        },
        offshoreWeatherPoint: {
          lat: 40.62,
          lon: 14.72,
          label: '4 NM SW of Salerno Commercial Harbor (Golfo di Salerno)',
        },
        nightEntryVerdict: 'Straightforward',
        nightEntryNotes:
          "Marina d'Arechi is a modern mega-yacht facility with 24/7 illuminated outer breakwater entrance, wide fairway (100 m), and 25 ft approach depth. Commercial ship traffic utilizes Salerno commercial port 3 NM to the northwest.",
        minApproachDepthFt: 22,
        approachWaypoints: [
          {
            id: 'ama-sal-1',
            code: 'AMA-SAL-1',
            name: 'Golfo di Salerno Fairway Arrival',
            lat: 40.615,
            lon: 14.75,
            role: 'landfall',
            minDepthFt: 120,
            notes: 'Golfo di Salerno open water approach; 3 NM SW of Marina d’Arechi outer mole',
          },
          {
            id: 'ama-sal-2',
            code: 'AMA-SAL-2',
            name: "Marina d'Arechi Outer Wave-Breaker Turn",
            lat: 40.635,
            lon: 14.8,
            role: 'turning',
            minDepthFt: 45,
            notes: 'Turn northeast toward illuminated outer detached wave-breaker; hail Port Control on VHF 68',
          },
          {
            id: 'ama-sal-3',
            code: 'AMA-SAL-3',
            name: 'Arechi Main Entrance Gate',
            lat: 40.643,
            lon: 14.814,
            role: 'entrance',
            minDepthFt: 26,
            notes: 'Pass through Marina d’Arechi main entrance gate between green light and inner detached mole',
          },
          {
            id: 'ama-sal-4',
            code: 'AMA-SAL-4',
            name: "Marina d'Arechi Guest Reception Berths",
            lat: 40.647,
            lon: 14.818,
            role: 'marina',
            minDepthFt: 22,
            notes: "Marina d'Arechi guest pontoon; full bunkering and shipyard services for S/V Sur La Mer",
          },
        ],
        hazards: [
          {
            id: 'ama-sal-ferry-routes',
            title: 'Metrò del Mare Fast Hydrofoil High-Speed Routes',
            category: 'shipping-traffic',
            severity: 'caution',
            lat: 40.638,
            lon: 14.765,
            radiusNm: 1.2,
            triggerCondition: 'Summer schedule connecting Salerno with Amalfi, Positano, and Capri',
            detail:
              'Hydrofoils and tourist catamarans operate at 28–32 kts across the gulf with sudden course changes.',
            mitigation:
              'Maintain constant watch on radar and visual; avoid crossing close ahead of approaching high-speed craft.',
          },
          {
            id: 'ama-sal-river-debris',
            title: 'Fiume Picentino Estuary Shoals & Storm Debris',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 40.638,
            lon: 14.83,
            radiusNm: 0.5,
            triggerCondition: 'Heavy rain in the Monti Picentini hills washing debris into the gulf',
            detail:
              'River runoff deposits submerged logs and silt shoals southeast of the marina breakwater.',
            mitigation:
              'Stay within the marked dredged channel corridor; avoid approaching the shoreline southeast of Arechi.',
          },
          {
            id: 'ama-sal-commercial-cargo',
            title: 'Salerno Commercial Port Container Ship Maneuvering',
            category: 'shipping-traffic',
            severity: 'caution',
            lat: 40.665,
            lon: 14.745,
            radiusNm: 1.0,
            triggerCondition: 'Cargo ship and ro-ro ferry dockings at Molo Manfredi',
            detail:
              'Large freighters turn in the outer roadstead under tug assist 3 NM northwest of Marina d’Arechi.',
            mitigation:
              'Monitor VHF 12 (Salerno Pilots); pass well clear of the commercial port breakwater entrance.',
          },
          {
            id: 'ama-sal-summer-squall',
            title: 'Apennine Mountain Thermal Afternoon Squalls',
            category: 'wind-acceleration',
            severity: 'advisory',
            lat: 40.65,
            lon: 14.8,
            radiusNm: 2.0,
            triggerCondition: 'Intense summer heat followed by thunderstorm buildup over inland peaks',
            detail:
              'Gust fronts rush down the mountain valleys into the Gulf of Salerno with sudden 25–35 kt shifts.',
            mitigation:
              'Secure boat firmly with double bow and stern lines; check barometric pressure and radar before departing.',
          },
        ],
        navaids: [
          {
            id: 'ama-sal-light-arechi-outer',
            name: "Marina d'Arechi Outer Wave-Breaker Light",
            type: 'lighthouse',
            characteristic: 'Fl G 3s',
            rangeNm: 7,
            lat: 40.642,
            lon: 14.812,
            notes: 'Green light on white tower at the southern end of the massive curved outer breakwater',
          },
          {
            id: 'ama-sal-light-salerno-mole',
            name: 'Salerno Molo di Ponente Light',
            type: 'lighthouse',
            characteristic: 'Fl (2) R 6s',
            rangeNm: 9,
            lat: 40.667,
            lon: 14.743,
            notes: 'Red light on red masonry tower marking the commercial port entrance 3 NM northwest',
          },
          {
            id: 'ama-sal-beacon-arechi-inner',
            name: "Marina d'Arechi Inner Mole Beacon",
            type: 'beacon',
            characteristic: 'Q R',
            rangeNm: 4,
            lat: 40.645,
            lon: 14.816,
            notes: 'Red quick-flashing light marking port hand of the inner marina basin entrance',
          },
        ],
        bailoutHarbors: [
          {
            id: 'ama-sal-bail-amalfi',
            name: 'Amalfi Harbor / Porto di Amalfi',
            lat: 40.632,
            lon: 14.602,
            distanceNm: 9.8,
            bearingDeg: 265,
            shelterFrom: 'N, NW, W winds under towering cliffs',
            notes: 'Coppola marina pontoon inside the small breakwater; very limited berths during peak summer',
          },
          {
            id: 'ama-sal-bail-agropoli',
            name: 'Porto di Agropoli (Cilento)',
            lat: 40.355,
            lon: 14.99,
            distanceNm: 18.5,
            bearingDeg: 155,
            shelterFrom: 'All winds; excellent safe harbor at southern mouth of gulf',
            notes: 'Spacious marina basin with full shipyard services and good anchorage in outer bight',
          },
        ],
      },
      {
        id: 'capri-marina-grande',
        label: 'Capri Marina Grande & Positano Roads',
        subtitle: 'Iconic island landfall, Bocca Piccola passage, and cliffside roadstead anchoring',
        chartCenter: {
          lat: 40.555,
          lon: 14.24,
          zoom: 14,
        },
        offshoreWeatherPoint: {
          lat: 40.54,
          lon: 14.28,
          label: '3 NM South of Capri Bocca Piccola',
        },
        nightEntryVerdict: 'Caution — Unlit Traffic/Reefs',
        nightEntryNotes:
          'Swarms of hydrofoils, water taxis, and ferries operate into Marina Grande from dawn to midnight. Extremely tight slip capacity for a 49-ft yacht without advance booking. Roadstead anchorages (Positano, Marina Piccola) are open to southern swell.',
        minApproachDepthFt: 15,
        approachWaypoints: [
          {
            id: 'ama-cpr-1',
            code: 'AMA-CPR-1',
            name: 'Bocca Piccola Strait Landfall',
            lat: 40.54,
            lon: 14.275,
            role: 'landfall',
            minDepthFt: 220,
            notes: 'Bocca Piccola strait between Punta Campanella and Capri eastern headland',
          },
          {
            id: 'ama-cpr-2',
            code: 'AMA-CPR-2',
            name: 'Punta del Tiberio Seaward Turn',
            lat: 40.56,
            lon: 14.25,
            role: 'turning',
            minDepthFt: 80,
            notes: 'Round Punta del Tiberio cliff; align on Marina Grande north breakwater light',
          },
          {
            id: 'ama-cpr-3',
            code: 'AMA-CPR-3',
            name: 'Capri Marina Grande Channel Gate',
            lat: 40.558,
            lon: 14.241,
            role: 'entrance',
            minDepthFt: 22,
            notes: 'Pass outer breakwater green light (Fl G 3s); strictly give way to departing commercial hydrofoils',
          },
          {
            id: 'ama-cpr-4',
            code: 'AMA-CPR-4',
            name: 'Porto Turistico di Capri Guest Dock',
            lat: 40.556,
            lon: 14.242,
            role: 'marina',
            minDepthFt: 15,
            notes: 'Porto Turistico di Capri pontoon or anchor in outer bight east of harbor',
          },
        ],
        hazards: [
          {
            id: 'ama-cpr-hydrofoils',
            title: 'Caremar / SNAV Fast Hydrofoil High-Frequency Swarms',
            category: 'shipping-traffic',
            severity: 'critical',
            lat: 40.558,
            lon: 14.244,
            radiusNm: 0.6,
            triggerCondition: 'Non-stop daylight arrivals from Naples, Sorrento, and Castellammare',
            detail:
              'Fast commercial hydrofoils maneuver at high speed right into the narrow Marina Grande breakwater gap.',
            mitigation:
              'Wait outside harbor mouth until hydrofoil departs; call Marina di Capri on VHF 71 before entering.',
          },
          {
            id: 'ama-cpr-faraglioni-swell',
            title: 'Faraglioni Rocks & Marina Piccola Southern Swell Surge',
            category: 'swell-surge',
            severity: 'critical',
            lat: 40.542,
            lon: 14.252,
            radiusNm: 0.5,
            triggerCondition: 'Southerly Libeccio or Scirocco wind swell',
            detail:
              'Heavy swell reflects violently off the vertical Faraglioni limestone pinnacles and Marina Piccola cliffs.',
            mitigation:
              'Vacate southern anchorages immediately if wind veers south; relocate to northern Capri or Salerno.',
          },
          {
            id: 'ama-cpr-positano-holding',
            title: 'Positano Roadstead Steep Drop-Off & Poor Holding',
            category: 'reef-shoal',
            severity: 'caution',
            lat: 40.626,
            lon: 14.485,
            radiusNm: 0.4,
            triggerCondition: 'Attempting to anchor close to Positano beach in steep volcanic slope',
            detail:
              'Seabed drops precipitously from 15 ft to 120 ft within 100 meters, causing anchors to drag down-slope.',
            mitigation:
              'Pick up a certified private mooring buoy managed by Positano Lucibello or anchor well offshore in 50 ft.',
          },
          {
            id: 'ama-cpr-tourist-ribs',
            title: 'High-Speed Tourist RIBs & Blue Grotto Shuttles',
            category: 'shipping-traffic',
            severity: 'advisory',
            lat: 40.562,
            lon: 14.205,
            radiusNm: 0.8,
            triggerCondition: 'Calm sunny days with hundreds of tourists visiting Grotta Azzurra',
            detail:
              'Dozens of small motorboats and skiffs crowd around the cave entrance on Capri northwest coast.',
            mitigation:
              'Maintain wide 200-meter standoff; avoid bringing deep-draft sailing yachts close to the cave wash rocks.',
          },
        ],
        navaids: [
          {
            id: 'ama-cpr-light-tiberio',
            name: 'Punta del Tiberio Light',
            type: 'lighthouse',
            characteristic: 'Fl W 5s',
            rangeNm: 14,
            lat: 40.56,
            lon: 14.259,
            notes: 'White light on precipitous cliff headland marking eastern approach into Capri roads',
          },
          {
            id: 'ama-cpr-light-breakwater',
            name: 'Capri Marina Grande Breakwater Light',
            type: 'lighthouse',
            characteristic: 'Fl G 3s',
            rangeNm: 6,
            lat: 40.558,
            lon: 14.24,
            notes: 'Green light on white tower at the outer tip of Marina Grande main protective mole',
          },
          {
            id: 'ama-cpr-light-carena',
            name: 'Punta Carena Lighthouse (Capri SW tip)',
            type: 'lighthouse',
            characteristic: 'Fl (2) W 10s',
            rangeNm: 25,
            lat: 40.536,
            lon: 14.198,
            notes: 'Magnificent historic octagonal red brick tower at the southwestern tip of Capri; major Mediterranean landfall beacon',
          },
        ],
        bailoutHarbors: [
          {
            id: 'ama-cpr-bail-marina-piccola',
            name: 'Marina Piccola Bight (Capri South)',
            lat: 40.545,
            lon: 14.238,
            distanceNm: 2.2,
            bearingDeg: 195,
            shelterFrom: 'N, NW, NE winds in deep lee of Capri limestone massif',
            notes: 'Stunning emerald anchorage under the cliffs; private moorings available during summer season',
          },
          {
            id: 'ama-cpr-bail-sorrento',
            name: 'Marina Piccola di Sorrento',
            lat: 40.63,
            lon: 14.375,
            distanceNm: 8.5,
            bearingDeg: 60,
            shelterFrom: 'All winds behind mainland stone breakwater',
            notes: 'Protected harbor on the Sorrentine peninsula with fuel dock, marina pontoons, and direct ferry links',
          },
        ],
      },
    ],
    hydrography: {
      tidalRangeFt: '0.8–1.6 ft (microtidal)',
      currentNotes:
        'Currents in the Golfo di Salerno are weak (<0.5 kts). In the Bocca Piccola between Capri and Sorrento, tidal eddies can reach 1.0–1.5 kts. Heavy wake chop from fast hydrofoils and mega-yachts during daytime.',
      swellExposure:
        "Salerno Marina d’Arechi is completely protected behind massive outer breakwaters; Capri and Amalfi anchorages are exposed to southern swells.",
      vhfChannels: [
        { channel: 'VHF 16', service: 'Guardia Costiera (Salerno / Capri) Calling & Distress' },
        { channel: 'VHF 68', service: "Marina d'Arechi Port Operations & Working" },
        { channel: 'VHF 71', service: 'Marina di Capri Dockmaster' },
        { channel: 'VHF 12', service: 'Salerno Commercial Port Pilots' },
      ],
    },
    clearanceChecklist: {
      portOfEntry: 'Official Port of Entry (Porto di Salerno / Guardia Costiera Capitanderia)',
      officeHours: '08:00–18:00 Mon–Fri; 24/7 Guardia Costiera emergency desk',
      requiredDocs: [
        'Passports for all crew',
        'Vessel Documentation / Registration Certificate',
        'Third-Party Yacht Insurance (Italian legal minimum €6,070,000 liability)',
        'Costituto declaration form for non-EU flagged vessels',
        'Schengen entry/exit stamps',
      ],
      steps: [
        {
          step: '1. Hail Marina d’Arechi (VHF 68)',
          detail:
            'Call Marina d’Arechi when 1 NM off the south wave-breaker. Dedicated tender guides Sur La Mer directly to slip.',
        },
        {
          step: '2. Check-In & Berth Handover',
          detail:
            'Present ship registration, insurance certificate, and passports to Marina d’Arechi front desk.',
        },
        {
          step: '3. Guardia Costiera / Customs Formalities',
          detail:
            'If arriving from outside the EU or if non-EU crew require Schengen processing, report to Capiteneria di Porto di Salerno.',
        },
        {
          step: '4. Protected Marine Area Briefing',
          detail:
            'Observe strict anchoring speed and distance restrictions inside the Punta Campanella Marine Protected Area.',
        },
      ],
      feesAndTiming:
        'Italian maritime safety fee is nominal; Marina d’Arechi has all-inclusive modern pricing. Clearance takes ~30 minutes.',
      customsGotchas:
        'Strict enforcement of speed limits (under 3 kts inside 300 meters of beaches). Anchoring strictly prohibited within the Punta Campanella marine reserve.',
    },
    portServices: {
      fuelDock:
        "Marina d'Arechi full-service bunkering station on western dock; duty-free fuel available for qualifying commercial/itinerant vessels.",
      waterQuality: 'High-purity Apennine mountain spring municipal water on all marina pedestals.',
      haulOutMaxTons:
        "Marina d'Arechi Shipyard 220-ton Marine Travelift; capable of hauling large sailing yachts and catamarans.",
      repairCapabilities: [
        "Cantiere Navale d'Arechi (certified Yanmar, Volvo Penta, MAN, MTU diesel specialists)",
        'Composite hull repairs, teak decking, and stainless steel workshop',
        'Master rigging inspection and electronic diagnostic technicians',
      ],
      chandleryAndProvisioning:
        "Marina d'Arechi nautical store, Centro Commerciale Maximall (huge supermarket 5 mins away by marina shuttle), Salerno ancient market (fresh Campania mozzarella di bufala, San Marzano tomatoes, and seafood).",
      medicalAndEmergency:
        'Ospedale San Giovanni di Dio e Ruggi d’Aragona (Salerno major trauma center 5 mins from marina); Guardia Costiera via VHF 16 or 1530.',
    },
    externalBriefingLinks: [
      { label: "Marina d'Arechi Salerno Port Village", url: 'https://www.marinadarechi.com', kind: 'customs' },
      { label: 'Guardia Costiera Official Portal', url: 'https://www.guardiacostiera.gov.it', kind: 'warnings' },
      { label: 'Area Marina Protetta Punta Campanella', url: 'https://www.puntacampanella.org', kind: 'charts' },
      { label: 'Windy — Golfo di Salerno Marine Forecast', url: 'https://www.windy.com/?40.63,14.78,10', kind: 'weather' },
    ],
  },
};

export const ATLANTIC_PORT_PILOTAGE: Pick<
  Record<CanonicalPortSlug, PortPilotageDossier>,
  AtlanticPortSlug
> = ATLANTIC_PILOTAGE_DOSSIERS;
