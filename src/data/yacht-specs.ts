import {
  YachtSpecifications,
  VesselEnvelope,
  PolarMatrixRow,
  DeckCompartment,
  SystemChecklistItem,
} from '@/types/yacht';

const METERS_TO_FEET = 3.28084;
const DEFAULT_FUEL_RESERVE_FRACTION = 0.2;

export const JEANNEAU_49_SPECS: YachtSpecifications = {
  model: 'Jeanneau Sun Odyssey 49',
  designer: 'Philippe Briand',
  builder: 'Jeanneau Yachts (Les Herbiers, France)',
  yearModel: 'Deep Keel Performance Cruiser',
  loaMeters: 14.98,
  loaFeet: "49' 1\"",
  loaFt: 49.08,
  hullLengthMeters: 14.73,
  hullLengthFeet: "48' 3\"",
  beamMeters: 4.49,
  beamFeet: "14' 8\"",
  beamFt: 14.67,
  draftMeters: 2.15,
  draftFeet: "7' 1\" (Deep Fin Keel)",
  draftFt: 7.08,
  airDraftMeters: 19.66,
  airDraftFeet: "64' 6\"",
  airDraftFt: 64.5,
  mastheadMarginFt: 2.5,
  mastType: 'in-mast-furling',
  mastUnsteppable: true,
  unsteppedAirDraftFt: 14.5,
  unsteppedDeckOverhangFt: 10.5,
  cruisingMotorSpeedKts: 6.8,
  maxSustainedMotorSpeedKts: 7.8,
  fuelBurnLph: 3.8,
  freshwaterWatermakerAllowed: false,
  displacementKg: 12600,
  displacementLbs: 27778,
  ballastKg: 3750,
  ballastLbs: 8267,
  keelType: 'Cast iron deep fin keel with bulb',
  sailAreaTotalSqM: 112,
  sailAreaTotalSqFt: 1205,
  mainSailSqM: 48,
  genoaSqM: 64,
  asymSpinnakerSqM: 145,
  engineModel: 'Yanmar 4JH4-TE Turbocharged Marine Diesel',
  engineHorsepower: 75,
  fuelCapacityInternalLiters: 240,
  fuelCapacityAuxJerryLiters: 120,
  fuelCapacityTotalLiters: 360,
  freshWaterCapacityLiters: 700,
  watermakerRateLitersPerHour: 60,
  solarCapacityWatts: 800,
  batteryCapacityAmpHours: 600,
  batteryChemistry: 'LiFePO4 (Lithium Iron Phosphate)',
  inverterWatts: 2000,
  alternatorAmps: 120,
  primaryAnchorKg: 33,
  primaryAnchorModel: 'Rocna 33 (73 lbs) Galvanized',
  chainLengthMeters: 80,
  chainSizeMm: 10,
  windlassWatts: 1500,
  secondaryAnchorModel: 'Fortress FX-37 Aluminum Storm Anchor with 20m chain + 60m nylon',
  accommodations: {
    cabins: 3,
    heads: 2,
    berths: 8,
    description: '3-Cabin Owner Version with full-beam forward master suite and twin double aft guest cabins.',
  },
};

export function getVesselEnvelope(
  specs: YachtSpecifications = JEANNEAU_49_SPECS,
  overrides?: Partial<Pick<VesselEnvelope, 'id' | 'name' | 'fuelUsableLiters'>>
): VesselEnvelope {
  const loaFt = specs.loaFt ?? Number((specs.loaMeters * METERS_TO_FEET).toFixed(2));
  const beamFt = specs.beamFt ?? Number((specs.beamMeters * METERS_TO_FEET).toFixed(2));
  const draftFt = specs.draftFt ?? Number((specs.draftMeters * METERS_TO_FEET).toFixed(2));
  const airDraftMeters =
    specs.airDraftMeters ??
    (specs.airDraftFt !== undefined
      ? Number((specs.airDraftFt / METERS_TO_FEET).toFixed(2))
      : 19.66);
  const airDraftFt =
    specs.airDraftFt ?? Number((airDraftMeters * METERS_TO_FEET).toFixed(2));
  const mastheadMarginFt = specs.mastheadMarginFt ?? 2.5;
  const operationalAirDraftFt = Number((airDraftFt + mastheadMarginFt).toFixed(2));
  const fuelCapacityTotalLiters = specs.fuelCapacityTotalLiters;
  const fuelUsableLiters =
    overrides?.fuelUsableLiters !== undefined &&
    Number.isFinite(overrides.fuelUsableLiters)
      ? Math.min(Math.max(0, overrides.fuelUsableLiters), fuelCapacityTotalLiters)
      : Number(
          (fuelCapacityTotalLiters * (1 - DEFAULT_FUEL_RESERVE_FRACTION)).toFixed(1)
        );

  const isDefaultJ49 = specs === JEANNEAU_49_SPECS;
  const id =
    overrides?.id ??
    (isDefaultJ49
      ? 'jeanneau-so-49'
      : specs.model
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'custom-vessel');
  const name =
    overrides?.name ??
    (isDefaultJ49 ? 'S/V Sur La Mer (Jeanneau Sun Odyssey 49)' : specs.model);

  return {
    id,
    name,
    loaMeters: specs.loaMeters,
    loaFt,
    beamMeters: specs.beamMeters,
    beamFt,
    draftMeters: specs.draftMeters,
    draftFt,
    airDraftMeters,
    airDraftFt,
    mastheadMarginFt,
    operationalAirDraftFt,
    mastType: specs.mastType ?? 'in-mast-furling',
    mastUnsteppable: specs.mastUnsteppable ?? false,
    unsteppedAirDraftFt: specs.unsteppedAirDraftFt,
    unsteppedDeckOverhangFt: specs.unsteppedDeckOverhangFt,
    cruisingMotorSpeedKts: specs.cruisingMotorSpeedKts ?? 6.8,
    maxSustainedMotorSpeedKts: specs.maxSustainedMotorSpeedKts ?? 7.8,
    fuelCapacityTotalLiters,
    fuelUsableLiters,
    fuelBurnLph: specs.fuelBurnLph ?? 3.8,
    freshWaterCapacityLiters: specs.freshWaterCapacityLiters,
    watermakerRateLph: specs.watermakerRateLitersPerHour,
    freshwaterWatermakerAllowed: specs.freshwaterWatermakerAllowed ?? false,
  };
}

export const SUR_LA_MER_ENVELOPE: VesselEnvelope = getVesselEnvelope(JEANNEAU_49_SPECS);

export const JEANNEAU_49_POLARS: PolarMatrixRow[] = [
  {
    twa: 45,
    pointOfSail: 'Close-Hauled',
    tws10: 5.8,
    tws15: 7.1,
    tws20: 7.6,
    tws25: 7.3,
    optimalSails: 'Full Main + Tight Genoa / 1st Reef at 20+ kts',
  },
  {
    twa: 60,
    pointOfSail: 'Close Reach',
    tws10: 6.5,
    tws15: 7.8,
    tws20: 8.3,
    tws25: 8.0,
    optimalSails: 'Full Main + Cracked Genoa',
  },
  {
    twa: 90,
    pointOfSail: 'Beam Reach',
    tws10: 6.9,
    tws15: 8.2,
    tws20: 8.8,
    tws25: 8.6,
    optimalSails: 'Full Main + Code 0 or 110% Genoa',
  },
  {
    twa: 120,
    pointOfSail: 'Broad Reach',
    tws10: 6.7,
    tws15: 8.1,
    tws20: 8.9,
    tws25: 9.4,
    optimalSails: 'Asymmetrical Spinnaker or Poled Genoa',
  },
  {
    twa: 150,
    pointOfSail: 'Deep Broad Reach',
    tws10: 5.9,
    tws15: 7.4,
    tws20: 8.4,
    tws25: 9.0,
    optimalSails: 'Asym Spinnaker with Tacker or Wing-on-Wing',
  },
  {
    twa: 180,
    pointOfSail: 'Dead Run',
    tws10: 5.0,
    tws15: 6.5,
    tws20: 7.6,
    tws25: 8.3,
    optimalSails: 'Poled-Out Genoa + Prevented Main',
  },
];

export const DECK_COMPARTMENTS: DeckCompartment[] = [
  {
    id: 'owner-suite',
    name: "Forward Owner's Stateroom",
    category: 'accommodation',
    berthCount: 2,
    dimensions: "Full-beam stateroom with 6'5\" headroom & island queen berth",
    comfortUnderway: 'Best at anchor or in light running seas; forward pitching in heavy head seas.',
    comfortAtAnchor: 'Pinnacle luxury: private reading desk, vanity, and quiet forward isolation.',
    ventilation: 'Two massive overhead deck hatches with bug screens + 2 opening hull ports.',
    description: "The captain's private suite featuring an island queen bed, generous hanging lockers, private settee, and dedicated en-suite head with separate stall shower.",
    features: ['Walk-around queen island berth', 'Private en-suite head with stall shower', 'Dedicated bureau and dressing desk', 'Deep under-berth storage drawers'],
  },
  {
    id: 'port-aft-cabin',
    name: 'Port Aft Guest Cabin',
    category: 'accommodation',
    berthCount: 2,
    dimensions: "6'7\" length x 5'2\" width double berth with 6'3\" standing headroom",
    comfortUnderway: 'Outstanding sea-berth near the boat’s center of motion with lee cloth option.',
    comfortAtAnchor: 'Spacious double bed with hanging locker and opening cockpit port.',
    ventilation: 'Opening port to cockpit footwell + overhead deck hatch.',
    description: 'Generous private double stateroom located near the boat’s pivot point, offering quiet rest on offshore night watches.',
    features: ['Double berth with high-density marine mattress', 'Hanging cedar-lined locker', 'Private access to aft guest head', 'Direct ventilation to cockpit'],
  },
  {
    id: 'starboard-aft-cabin',
    name: 'Starboard Aft Guest Cabin',
    category: 'accommodation',
    berthCount: 2,
    dimensions: "6'7\" length x 5'2\" width double berth with 6'3\" standing headroom",
    comfortUnderway: 'Ideal passage watch berth: minimal pitching, immediate access to companionway.',
    comfortAtAnchor: 'Comfortable double guest stateroom with private locker and shelving.',
    ventilation: 'Cockpit-facing opening port + deck hatch for cross-breeze.',
    description: 'Mirror stateroom to port, providing guests or off-watch crew a stable, secure bunk with easy access to the salon and cockpit companionway.',
    features: ['Double berth with storage underneath', 'Dedicated hanging locker', 'Access to house lithium battery inspection', '12V & USB fast-charge outlets at bedside'],
  },
  {
    id: 'saloon-dinette',
    name: 'Main Saloon & Convertible Dinette',
    category: 'social',
    berthCount: 2,
    dimensions: "Port U-shaped seating for 8 with folding teak dining table & centerline bench",
    comfortUnderway: 'Deep U-settee and centerline bench brace crew securely on either tack with lee cloths fitted.',
    comfortAtAnchor: 'The social hub of the yacht: breezy, illuminated by panoramic coachroof windows and deck hatches.',
    ventilation: 'Four opening hatches and twin panoramic coachroof windows.',
    description: 'Expansive port-side U-shaped teak salon dining area opposite the full-length starboard galley—seats eight crew members for communal meals, weather briefings, and converts to a double sea-berth.',
    features: ['Convertible double sea-berth conversion', 'Centerline bench seat facing the starboard galley', 'Hand-stitched cream leather upholstery', 'Recessed dimmable LED red/white night lighting'],
  },
  {
    id: 'galley',
    name: 'Starboard Longitudinal Sea Galley',
    category: 'operational',
    berthCount: 0,
    dimensions: "Full-length linear galley running along the entire starboard side of the saloon",
    comfortUnderway: 'Narrow walkway between the starboard counter and centerline bench keeps the cook braced on either tack.',
    comfortAtAnchor: 'Chef-grade full-length Corian prep counter spanning the whole starboard saloon with abundant cold storage.',
    ventilation: 'Dedicated overhead opening hatches and hull port directly above the counter.',
    description: 'Full-length longitudinal offshore galley running the entire starboard side of the saloon, outfitted with twin deep stainless sinks, 2-burner gimbaled propane stove and oven, top-loading freezer, front-opening stainless refrigerator, and deep pantry storage.',
    features: ['Full-length starboard Corian counter with stainless grab rails', 'Eno 2-burner gimbaled stove & oven with solenoid shutoff', '140L 12V front-loading stainless fridge + 100L top-loading freezer', 'Twin deep stainless sinks + saltwater foot pump'],
  },
  {
    id: 'nav-station',
    name: 'Navigation Command Station',
    category: 'operational',
    berthCount: 0,
    dimensions: 'Full-size admiralty chart table with cushioned navigator seat',
    comfortUnderway: 'Secure forward-facing navigation command center beside companionway.',
    comfortAtAnchor: 'Quiet onboard remote-work office desk with Starlink high-speed internet.',
    ventilation: 'Overhead hatch and salon cross-ventilation.',
    description: 'The tactical heart of S/V Sur La Mer: chart plotter repeater, AIS transceiver, Icom SSB/VHF, Starlink terminal, Victron battery monitor, and tank level sensors.',
    features: ['Full-size paper chart table with internal chart drawers', 'Starlink Gen 3 Wi-Fi router (50–150 Mbps offshore)', 'Raymarine Axiom Pro display & AIS Class B transceiver', 'Victron Cerbo GX touch screen electrical monitor'],
  },
  {
    id: 'cockpit-transom',
    name: 'Dual-Wheel Cockpit & Teak Transom',
    category: 'helm',
    berthCount: 0,
    dimensions: "Twin helm pedestals with 7' bench seats & folding teak cockpit table",
    comfortUnderway: 'Deep protected cockpit with high coamings, dodger, and bimini shade.',
    comfortAtAnchor: 'Expansive open-air lounge and drop-down teak swim platform.',
    ventilation: 'Open Atlantic sea breeze under solar arch.',
    description: 'Twin carbon wheels providing clear sightlines forward, large cockpit table with folding leaves, drop-down swim ladder, and heavy-duty stainless arch carrying 800W solar and dinghy davits.',
    features: ['Twin helm stations with Raymarine multi-function displays', 'Custom stainless arch with dinghy davits & 800W solar', 'Deep swim ladder with hot/cold freshwater transom shower', 'Cockpit cushions and Sunbrella offshore dodger/bimini'],
  },
];

export const SYSTEMS_CHECKLIST: SystemChecklistItem[] = [
  {
    id: 'sys-sails',
    system: 'Sails & Standing Rigging',
    status: 'nominal',
    specification: 'Dyform 1x19 stainless wire, Harken genoa furler, Doyle cruising asymmetrical in snuffer sleeve.',
    serviceInterval: 'Inspected every 1,500 NM at port stops.',
    sparesCarried: ['Dacron sail repair tape', 'Sailmaker needles & waxed whipping twine', 'Spare halyards (12mm Dyneema)', 'Heavy-duty snatch blocks'],
  },
  {
    id: 'sys-engine',
    system: 'Propulsion & Yanmar Diesel',
    status: 'ready',
    specification: 'Yanmar 4JH4-TE 75 HP Turbocharged diesel, shaft drive with 3-blade Flexofold folding propeller.',
    serviceInterval: 'Oil & filter change every 150 hours; impeller every 300 hours.',
    sparesCarried: ['3x primary & secondary fuel filters (Racor 500)', '2x raw water pump impellers', 'Spare alternator & starter belts', '10L 15W-40 marine diesel oil'],
  },
  {
    id: 'sys-water',
    system: 'Freshwater & Desalination',
    status: 'redundant',
    specification: '700L rotomolded tanks + Rainman 60 L/hr 12V high-efficiency reverse osmosis watermaker.',
    serviceInterval: 'Pre-filter flush every 50 hours; pickling biocides for marina stays.',
    sparesCarried: ['4x 5-micron pre-filters', 'Carbon taste filters', 'RO membrane pickling kit', 'Spare Shurflo 12V fresh water pressure pump'],
  },
  {
    id: 'sys-power',
    system: 'Energy & Electrical Grid',
    status: 'nominal',
    specification: '800W solar arch array, 600Ah LiFePO4 house bank, Balmar 120A high-output alternator, Victron 2kW inverter.',
    serviceInterval: 'Cell balance verification monthly via Bluetooth BMS.',
    sparesCarried: ['Spare Victron SmartSolar MPPT controller', 'Balmar external smart regulator', 'Assorted mega & ANL fuses', 'Digital multimeter & crimpers'],
  },
  {
    id: 'sys-comms',
    system: 'Navigation & Satellite Communications',
    status: 'redundant',
    specification: 'Starlink Gen 3 maritime dish, Iridium GO! satellite distress, Raymarine Quantum 2 Doppler radar, AIS Class B.',
    serviceInterval: 'Software & marine cartography updates at major ports.',
    sparesCarried: ['Iridium GO! prepaid SIM & external antenna', 'Handheld waterproof VHF with GPS', 'Paper admiralty chart folio for Atlantic & Med', 'Hand-bearing compass'],
  },
  {
    id: 'sys-safety',
    system: 'Offshore Safety & Life Support',
    status: 'ready',
    specification: 'Viking 8-person offshore liferaft (hydrostatic release), McMurdo SmartFind G8 EPIRB, dual jacklines, Jonbuoy MOB.',
    serviceInterval: 'Certified servicing annual; monthly inspection of PFD hydrostatic inflators.',
    sparesCarried: ['Spinlock Deckvest 6D PFDs with integrated tethers', 'SOLAS offshore parachute & smoke flare pack', 'Cat A offshore trauma medical kit', 'Drogue & parachute sea anchor'],
  },
];
