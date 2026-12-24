export type MastRigType =
  | 'in-mast-furling'
  | 'slab-reef'
  | 'hinged-tabernacle'
  | 'unstayed';

export interface VesselEnvelope {
  id: string;
  name: string;
  loaMeters: number;
  loaFt: number;
  beamMeters: number;
  beamFt: number;
  draftMeters: number;
  draftFt: number;
  /** Bare mast height above DWL (e.g., 19.66 m / 64.5 ft for Sur La Mer) */
  airDraftMeters: number;
  airDraftFt: number;
  /** Masthead VHF/Windex/radar allowance added to bare air draft (default 2.5 ft) */
  mastheadMarginFt: number;
  /** Operational air draft = airDraftFt + mastheadMarginFt (e.g., ~67.0 ft) */
  operationalAirDraftFt: number;
  mastType: MastRigType;
  mastUnsteppable: boolean;
  /** Height with mast down / bimini & arch folded (required when mastUnsteppable === true; e.g., 14.5 ft) */
  unsteppedAirDraftFt?: number;
  /** Approx. spar overhang past bow/stern if deck-carried (~9.4–11.5 ft for deck-stepped J49; modeled as 10.5 ft) */
  unsteppedDeckOverhangFt?: number;
  /** Sustained calm-water motoring speed (kts) for canal minimum checks (e.g., 6.8 kts) */
  cruisingMotorSpeedKts: number;
  /** Maximum sustained motoring speed (kts) for ACP 8-kt standard check (e.g., 7.8 kts) */
  maxSustainedMotorSpeedKts: number;
  fuelCapacityTotalLiters: number;
  fuelUsableLiters: number;
  fuelBurnLph: number;
  freshWaterCapacityLiters: number;
  watermakerRateLph: number;
  freshwaterWatermakerAllowed: boolean;
}

export interface YachtSpecifications {
  model: string;
  designer: string;
  builder: string;
  yearModel: string;
  loaMeters: number;
  loaFeet: string;
  loaFt?: number;
  hullLengthMeters: number;
  hullLengthFeet: string;
  beamMeters: number;
  beamFeet: string;
  beamFt?: number;
  draftMeters: number;
  draftFeet: string;
  draftFt?: number;
  airDraftMeters?: number;
  airDraftFeet?: string;
  airDraftFt?: number;
  mastheadMarginFt?: number;
  mastType?: MastRigType;
  mastUnsteppable?: boolean;
  unsteppedAirDraftFt?: number;
  unsteppedDeckOverhangFt?: number;
  cruisingMotorSpeedKts?: number;
  maxSustainedMotorSpeedKts?: number;
  fuelBurnLph?: number;
  freshwaterWatermakerAllowed?: boolean;
  displacementKg: number;
  displacementLbs: number;
  ballastKg: number;
  ballastLbs: number;
  keelType: string;
  sailAreaTotalSqM: number;
  sailAreaTotalSqFt: number;
  mainSailSqM: number;
  genoaSqM: number;
  asymSpinnakerSqM: number;
  engineModel: string;
  engineHorsepower: number;
  fuelCapacityInternalLiters: number;
  fuelCapacityAuxJerryLiters: number;
  fuelCapacityTotalLiters: number;
  freshWaterCapacityLiters: number;
  watermakerRateLitersPerHour: number;
  solarCapacityWatts: number;
  batteryCapacityAmpHours: number;
  batteryChemistry: string;
  inverterWatts: number;
  alternatorAmps: number;
  primaryAnchorKg: number;
  primaryAnchorModel: string;
  chainLengthMeters: number;
  chainSizeMm: number;
  windlassWatts: number;
  secondaryAnchorModel: string;
  accommodations: {
    cabins: number;
    heads: number;
    berths: number;
    description: string;
  };
}

export interface PolarMatrixRow {
  twa: number; // 45, 60, 90, 120, 150, 180
  pointOfSail: string;
  tws10: number;
  tws15: number;
  tws20: number;
  tws25: number;
  optimalSails: string;
}

export interface DeckCompartment {
  id: string;
  name: string;
  category: 'accommodation' | 'social' | 'operational' | 'helm';
  berthCount: number;
  dimensions: string;
  comfortUnderway: string;
  comfortAtAnchor: string;
  ventilation: string;
  description: string;
  features: string[];
}

export interface SystemChecklistItem {
  id: string;
  system: string;
  status: 'nominal' | 'ready' | 'redundant';
  specification: string;
  serviceInterval: string;
  sparesCarried: string[];
}

export interface ProvisioningInputs {
  crewCount: number;
  passageDays: number;
  safetyMarginDays?: number;
  dailyWaterPerPersonLiters?: number;
  watermakerHoursPerDay?: number;
  motoringPercentage?: number;
  dailyCaloriesPerPerson?: number;
}

export interface ProvisioningCalculation {
  crewCount: number;
  passageDays: number;
  totalDaysWithReserve: number;
  water: {
    dailyCrewConsumptionLiters: number;
    totalPassageWaterNeededLiters: number;
    tankCapacityLiters: number;
    dailyWatermakerYieldLiters: number;
    netDailyBufferLiters: number;
    waterAutonomousDays: number;
  };
  fuel: {
    totalCapacityLiters: number;
    safetyReserveLiters: number;
    usableFuelLiters: number;
    burnRateLitersPerHour: number;
    cruisingSpeedKts: number;
    maxMotoringHours: number;
    motoringRangeNM: number;
    plannedMotoringHours: number;
    plannedFuelBurnLiters: number;
    remainingReserveLiters: number;
  };
  nutrition: {
    dailyCaloriesCrewTotal: number;
    passageCaloriesTotal: number;
    withReserveCaloriesTotal: number;
    dryGoodsKgEstimate: number;
    proteinServingsTotal: number;
  };
  watchSchedule: {
    rotationName: string;
    description: string;
    shifts: Array<{
      watchGroup: string;
      onDutyHours: string;
      restHours: string;
    }>;
  };
}
