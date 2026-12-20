import {
  ProvisioningInputs,
  ProvisioningCalculation,
} from '@/types/yacht';

export const WATER_TANK_CAPACITY_LITERS = 700;
export const WATERMAKER_RATE_LPH = 60; // Rainman 60 L/hr
export const DEFAULT_WATER_PER_PERSON_DAY = 20; // 20 Liters/day baseline

export const TOTAL_DIESEL_CAPACITY_LITERS = 360; // 240L main tank + 120L deck jerry cans
export const FUEL_SAFETY_RESERVE_PERCENT = 0.20; // 20% reserve
export const USABLE_DIESEL_LITERS = TOTAL_DIESEL_CAPACITY_LITERS * (1 - FUEL_SAFETY_RESERVE_PERCENT); // 288L
export const DIESEL_BURN_RATE_LPH = 3.8; // 3.8 L/hr at 2,200 RPM
export const MOTORING_CRUISE_SPEED_KTS = 6.8; // 6.8 kts calm water

export const DAILY_CALORIES_PER_PERSON_OFFSHORE = 3200; // 3,200 kcal/person/day offshore
export const DEFAULT_SAFETY_MARGIN_DAYS = 7; // +7 safety days minimum for ocean passages

/**
 * Calculates complete passage provisioning, watermaker balances, diesel motoring range,
 * caloric requirements, and offshore watch schedules.
 */
export function calculateProvisioningPlan(
  inputs: ProvisioningInputs
): ProvisioningCalculation {
  const crewCount = Math.max(1, Math.min(8, inputs.crewCount));
  const passageDays = Math.max(1, inputs.passageDays);
  const safetyDays = inputs.safetyMarginDays ?? DEFAULT_SAFETY_MARGIN_DAYS;
  const totalDays = passageDays + safetyDays;

  const waterPerPerson = inputs.dailyWaterPerPersonLiters ?? DEFAULT_WATER_PER_PERSON_DAY;
  const watermakerHours = inputs.watermakerHoursPerDay ?? 2;
  const motoringPercent = inputs.motoringPercentage ?? 15; // default 15% motoring assumption
  const caloriesPerPerson = inputs.dailyCaloriesPerPerson ?? DAILY_CALORIES_PER_PERSON_OFFSHORE;

  // 1. Water calculations
  const dailyCrewConsumption = crewCount * waterPerPerson;
  const totalWaterNeeded = dailyCrewConsumption * totalDays;
  const dailyWatermakerYield = WATERMAKER_RATE_LPH * watermakerHours;
  const netDailyBuffer = dailyWatermakerYield - dailyCrewConsumption;
  // If watermaker broke, how many days from tank alone?
  const waterAutonomousDays = Number((WATER_TANK_CAPACITY_LITERS / dailyCrewConsumption).toFixed(2));

  // 2. Fuel calculations
  const maxMotoringHours = Number((USABLE_DIESEL_LITERS / DIESEL_BURN_RATE_LPH).toFixed(1));
  const maxMotoringRangeNM = Number((maxMotoringHours * MOTORING_CRUISE_SPEED_KTS).toFixed(1));

  const totalPassageHours = passageDays * 24;
  const plannedMotoringHours = Number(((totalPassageHours * (motoringPercent / 100))).toFixed(1));
  const plannedFuelBurn = Number(Math.min(USABLE_DIESEL_LITERS, plannedMotoringHours * DIESEL_BURN_RATE_LPH).toFixed(1));
  const remainingReserveLiters = Number((USABLE_DIESEL_LITERS - plannedFuelBurn).toFixed(1));

  // 3. Nutrition calculations
  const dailyCaloriesCrewTotal = crewCount * caloriesPerPerson;
  const passageCaloriesTotal = dailyCaloriesCrewTotal * passageDays;
  const withReserveCaloriesTotal = dailyCaloriesCrewTotal * totalDays;
  // Rule of thumb: ~0.85 kg dry goods per 3,200 kcal
  const dryGoodsKgEstimate = Number((totalDays * crewCount * 0.85).toFixed(1));
  const proteinServingsTotal = totalDays * crewCount * 3; // 3 protein meals/person/day

  // 4. Watch Schedule Selection
  const watchSchedule = generateWatchSchedule(crewCount);

  return {
    crewCount,
    passageDays,
    totalDaysWithReserve: totalDays,
    water: {
      dailyCrewConsumptionLiters: dailyCrewConsumption,
      totalPassageWaterNeededLiters: totalWaterNeeded,
      tankCapacityLiters: WATER_TANK_CAPACITY_LITERS,
      dailyWatermakerYieldLiters: dailyWatermakerYield,
      netDailyBufferLiters: netDailyBuffer,
      waterAutonomousDays,
    },
    fuel: {
      totalCapacityLiters: TOTAL_DIESEL_CAPACITY_LITERS,
      safetyReserveLiters: TOTAL_DIESEL_CAPACITY_LITERS * FUEL_SAFETY_RESERVE_PERCENT,
      usableFuelLiters: USABLE_DIESEL_LITERS,
      burnRateLitersPerHour: DIESEL_BURN_RATE_LPH,
      cruisingSpeedKts: MOTORING_CRUISE_SPEED_KTS,
      maxMotoringHours,
      motoringRangeNM: maxMotoringRangeNM,
      plannedMotoringHours,
      plannedFuelBurnLiters: plannedFuelBurn,
      remainingReserveLiters,
    },
    nutrition: {
      dailyCaloriesCrewTotal,
      passageCaloriesTotal,
      withReserveCaloriesTotal,
      dryGoodsKgEstimate,
      proteinServingsTotal,
    },
    watchSchedule,
  };
}

/**
 * Generates offshore watch schedule based on active crew count
 */
export function generateWatchSchedule(crewCount: number) {
  if (crewCount >= 4) {
    return {
      rotationName: '4-Crew Double Watch (4-on / 8-off)',
      description: 'Pairs of crew rotate 4-hour watches; guarantees 8 hours of uninterrupted rest between shifts.',
      shifts: [
        {
          watchGroup: 'Watch Team A (Skipper + Helm 1)',
          onDutyHours: '00:00–04:00 & 12:00–16:00',
          restHours: '04:00–12:00 & 16:00–24:00',
        },
        {
          watchGroup: 'Watch Team B (Navigator + Helm 2)',
          onDutyHours: '04:00–08:00 & 16:00–20:00',
          restHours: '00:00–04:00 & 08:00–16:00 & 20:00–24:00',
        },
        {
          watchGroup: 'Watch Team C (Trimmer + Standby)',
          onDutyHours: '08:00–12:00 & 20:00–24:00',
          restHours: '00:00–08:00 & 12:00–20:00',
        },
      ],
    };
  }

  if (crewCount === 3) {
    return {
      rotationName: '3-Crew Rolling Cycle (3-on / 6-off)',
      description: 'Single watchkeeper with standby asleep in salon; 3-hour rolling shifts rotate sleep schedules naturally every 3 days.',
      shifts: [
        {
          watchGroup: 'Crew Member 1',
          onDutyHours: '00:00–03:00, 09:00–12:00, 18:00–21:00',
          restHours: '03:00–09:00 & 12:00–18:00 & 21:00–24:00',
        },
        {
          watchGroup: 'Crew Member 2',
          onDutyHours: '03:00–06:00, 12:00–15:00, 21:00–24:00',
          restHours: '00:00–03:00 & 06:00–12:00 & 15:00–21:00',
        },
        {
          watchGroup: 'Crew Member 3',
          onDutyHours: '06:00–09:00, 15:00–18:00',
          restHours: '00:00–06:00 & 09:00–15:00 & 18:00–24:00',
        },
      ],
    };
  }

  // 1 or 2 crew
  return {
    rotationName: '2-Crew Traditional Watch (3-on / 3-off night, 4-on / 4-off day)',
    description: 'Short night watches to maintain alertness; radar/AIS proximity alarms active at all times.',
    shifts: [
      {
        watchGroup: 'Crew 1 (Skipper)',
        onDutyHours: '00:00–03:00, 06:00–09:00, 13:00–17:00, 21:00–24:00',
        restHours: '03:00–06:00, 09:00–13:00, 17:00–21:00',
      },
      {
        watchGroup: 'Crew 2 (Co-Skipper)',
        onDutyHours: '03:00–06:00, 09:00–13:00, 17:00–21:00',
        restHours: '00:00–03:00, 06:00–09:00, 13:00–17:00, 21:00–24:00',
      },
    ],
  };
}
