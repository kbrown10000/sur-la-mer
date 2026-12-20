export interface YachtSpecifications {
  model: string;
  designer: string;
  builder: string;
  yearModel: string;
  loaMeters: number;
  loaFeet: string;
  hullLengthMeters: number;
  hullLengthFeet: string;
  beamMeters: number;
  beamFeet: string;
  draftMeters: number;
  draftFeet: string;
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
