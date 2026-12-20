import { describe, it, expect } from 'vitest';
import {
  calculateProvisioningPlan,
  generateWatchSchedule,
  WATER_TANK_CAPACITY_LITERS,
  WATERMAKER_RATE_LPH,
  DEFAULT_WATER_PER_PERSON_DAY,
  TOTAL_DIESEL_CAPACITY_LITERS,
  FUEL_SAFETY_RESERVE_PERCENT,
  USABLE_DIESEL_LITERS,
  DIESEL_BURN_RATE_LPH,
  MOTORING_CRUISE_SPEED_KTS,
  DAILY_CALORIES_PER_PERSON_OFFSHORE,
  DEFAULT_SAFETY_MARGIN_DAYS,
} from '@/lib/provisioning-math';

describe('Black-Box: Provisioning & Passage Resource Formulas', () => {
  it('verifies baseline vessel resource constants match Jeanneau 49 specifications', () => {
    // Water system
    expect(WATER_TANK_CAPACITY_LITERS).toBe(700); // 3 rotomolded tanks
    expect(WATERMAKER_RATE_LPH).toBe(60); // Rainman 60 L/hr
    expect(DEFAULT_WATER_PER_PERSON_DAY).toBe(20); // 20 L/day baseline

    // Fuel system
    expect(TOTAL_DIESEL_CAPACITY_LITERS).toBe(360); // 240L main + 120L deck jerry cans
    expect(FUEL_SAFETY_RESERVE_PERCENT).toBe(0.20); // 20% safety margin
    expect(USABLE_DIESEL_LITERS).toBe(288); // 360 * 0.8
    expect(DIESEL_BURN_RATE_LPH).toBe(3.8); // 3.8 L/hr at 2,200 RPM cruising
    expect(MOTORING_CRUISE_SPEED_KTS).toBe(6.8); // 6.8 kts cruising speed

    // Nutrition & Safety
    expect(DAILY_CALORIES_PER_PERSON_OFFSHORE).toBe(3200); // 3,200 kcal/person/day
    expect(DEFAULT_SAFETY_MARGIN_DAYS).toBe(7); // +7 days safety buffer for ocean crossings
  });

  it('calculates fresh water balances and autonomous tank duration correctly', () => {
    // Scenario: 4 crew on a 10-day passage with default 20L/person/day and 2 hr watermaker run
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 10,
    });

    // 4 crew * 20 L = 80 L/day
    expect(plan.water.dailyCrewConsumptionLiters).toBe(80);
    // (10 passage days + 7 safety days) * 80 L = 1,360 L
    expect(plan.water.totalPassageWaterNeededLiters).toBe(1360);
    expect(plan.water.tankCapacityLiters).toBe(700);

    // Watermaker yield: 60 L/hr * 2 hr = 120 L/day
    expect(plan.water.dailyWatermakerYieldLiters).toBe(120);
    // Net buffer: 120 L yield - 80 L consumption = +40 L/day (surplus)
    expect(plan.water.netDailyBufferLiters).toBe(40);

    // Autonomous tank days if watermaker is disabled: 700 / 80 = 8.75 days
    expect(plan.water.waterAutonomousDays).toBe(8.75);
  });

  it('detects watermaker deficit when crew consumption exceeds daily yield', () => {
    // Scenario: 7 crew, 2 hr watermaker run (yield 120 L)
    // Consumption = 7 * 20 = 140 L/day -> deficit of -20 L/day
    const plan = calculateProvisioningPlan({
      crewCount: 7,
      passageDays: 14,
      watermakerHoursPerDay: 2,
    });

    expect(plan.water.dailyCrewConsumptionLiters).toBe(140);
    expect(plan.water.dailyWatermakerYieldLiters).toBe(120);
    expect(plan.water.netDailyBufferLiters).toBe(-20);
    // Autonomous days from tank alone: 700 / 140 = 5.0 days
    expect(plan.water.waterAutonomousDays).toBe(5);
  });

  it('handles watermaker failure (0 hours run per day)', () => {
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 5,
      watermakerHoursPerDay: 0,
    });

    expect(plan.water.dailyWatermakerYieldLiters).toBe(0);
    expect(plan.water.netDailyBufferLiters).toBe(-80);
    expect(plan.water.waterAutonomousDays).toBe(8.75);
  });

  it('verifies diesel motoring range and 20% safety fuel reserves', () => {
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 10,
      motoringPercentage: 15,
    });

    // 288L usable / 3.8 L/hr = 75.8 hours
    expect(plan.fuel.usableFuelLiters).toBe(288);
    expect(plan.fuel.safetyReserveLiters).toBe(72);
    expect(plan.fuel.maxMotoringHours).toBe(75.8);

    // Range: 75.8 hrs * 6.8 kts = 515.4 NM
    expect(plan.fuel.motoringRangeNM).toBe(515.4);

    // Planned motoring for 10-day passage (240 hrs) at 15% = 36 hours
    expect(plan.fuel.plannedMotoringHours).toBe(36);
    // Planned fuel burn: 36 hrs * 3.8 L/hr = 136.8 L
    expect(plan.fuel.plannedFuelBurnLiters).toBe(136.8);
    // Remaining usable reserve: 288 - 136.8 = 151.2 L
    expect(plan.fuel.remainingReserveLiters).toBe(151.2);
  });

  it('caps planned fuel burn at usable diesel capacity (never burns safety reserve)', () => {
    // 30-day passage with 50% motoring would require 360 hours motoring (1,368 L), far exceeding 288L
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 30,
      motoringPercentage: 50,
    });

    expect(plan.fuel.plannedFuelBurnLiters).toBe(288); // capped at usable
    expect(plan.fuel.remainingReserveLiters).toBe(0);
    expect(plan.fuel.safetyReserveLiters).toBe(72); // untouchable reserve intact
  });

  it('verifies caloric requirements and passage dry goods estimates', () => {
    // Scenario: 4 crew on an 8-day Bermuda-to-Azores passage
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 8,
      safetyMarginDays: 7, // 15 total days
    });

    // Daily: 4 * 3,200 = 12,800 kcal
    expect(plan.nutrition.dailyCaloriesCrewTotal).toBe(12800);
    // Passage only (8 days): 102,400 kcal
    expect(plan.nutrition.passageCaloriesTotal).toBe(102400);
    // With reserve (15 days): 192,000 kcal
    expect(plan.nutrition.withReserveCaloriesTotal).toBe(192000);

    // Dry goods: 15 days * 4 crew * 0.85 kg = 51.0 kg
    expect(plan.nutrition.dryGoodsKgEstimate).toBe(51.0);
    // Protein servings: 15 days * 4 crew * 3 meals = 180 servings
    expect(plan.nutrition.proteinServingsTotal).toBe(180);
  });
});

describe('Black-Box: Watch-Bill Schedule Architecture', () => {
  it('generates 4-Crew Double Watch schedule (4-on / 8-off) for 4 or more crew members', () => {
    for (const crewCount of [4, 5, 6, 8]) {
      const schedule = generateWatchSchedule(crewCount);

      expect(schedule.rotationName).toContain('4-Crew Double Watch');
      expect(schedule.description).toContain('4-hour watches');
      expect(schedule.description).toContain('8 hours of uninterrupted rest');
      expect(schedule.shifts).toHaveLength(3);

      const shiftNames = schedule.shifts.map((s) => s.watchGroup);
      expect(shiftNames.some((n) => n.includes('Watch Team A'))).toBe(true);
      expect(shiftNames.some((n) => n.includes('Watch Team B'))).toBe(true);
      expect(shiftNames.some((n) => n.includes('Watch Team C'))).toBe(true);

      schedule.shifts.forEach((shift) => {
        expect(shift.onDutyHours).toBeTruthy();
        expect(shift.restHours).toBeTruthy();
      });
    }
  });

  it('generates 3-Crew Rolling Cycle schedule (3-on / 6-off) for 3 crew members', () => {
    const schedule = generateWatchSchedule(3);

    expect(schedule.rotationName).toContain('3-Crew Rolling Cycle');
    expect(schedule.description).toContain('3-hour rolling shifts');
    expect(schedule.shifts).toHaveLength(3);

    const shiftNames = schedule.shifts.map((s) => s.watchGroup);
    expect(shiftNames).toEqual([
      'Crew Member 1',
      'Crew Member 2',
      'Crew Member 3',
    ]);

    schedule.shifts.forEach((shift) => {
      expect(shift.onDutyHours).toBeTruthy();
      expect(shift.restHours).toBeTruthy();
    });
  });

  it('generates 2-Crew Traditional Watch schedule for short-handed voyages (1 or 2 crew)', () => {
    for (const crewCount of [1, 2]) {
      const schedule = generateWatchSchedule(crewCount);

      expect(schedule.rotationName).toContain('2-Crew Traditional Watch');
      expect(schedule.shifts).toHaveLength(2);

      const shiftNames = schedule.shifts.map((s) => s.watchGroup);
      expect(shiftNames.some((n) => n.includes('Skipper'))).toBe(true);
      expect(shiftNames.some((n) => n.includes('Co-Skipper'))).toBe(true);
    }
  });

  it('enforces crew count bounds (clamping between 1 and 8 crew)', () => {
    const underPlan = calculateProvisioningPlan({
      crewCount: -5,
      passageDays: 10,
    });
    expect(underPlan.crewCount).toBe(1);

    const overPlan = calculateProvisioningPlan({
      crewCount: 20,
      passageDays: 10,
    });
    expect(overPlan.crewCount).toBe(8);
  });

  it('verifies calculations for a full Transatlantic leg (Bermuda to Horta Azores: 1,850 NM, 14 days, 4 crew)', () => {
    const plan = calculateProvisioningPlan({
      crewCount: 4,
      passageDays: 14,
      safetyMarginDays: 7, // 21 total days
      watermakerHoursPerDay: 2.5, // 150 L/day yield
      motoringPercentage: 10,
      dailyWaterPerPersonLiters: 25, // 100 L/day consumption
      dailyCaloriesPerPerson: 3500, // 14,000 kcal/day crew total
    });

    // Water: 100 L/day consumption, 150 L/day yield -> +50 L/day surplus
    expect(plan.water.dailyCrewConsumptionLiters).toBe(100);
    expect(plan.water.dailyWatermakerYieldLiters).toBe(150);
    expect(plan.water.netDailyBufferLiters).toBe(50);
    expect(plan.water.totalPassageWaterNeededLiters).toBe(2100); // 21 days * 100 L
    expect(plan.water.waterAutonomousDays).toBe(7.0); // 700 / 100

    // Fuel: 14 days = 336 hrs, 10% = 33.6 hrs motoring
    expect(plan.fuel.plannedMotoringHours).toBe(33.6);
    // 33.6 * 3.8 = 127.7 L
    expect(plan.fuel.plannedFuelBurnLiters).toBe(127.7);
    expect(plan.fuel.remainingReserveLiters).toBe(160.3); // 288 - 127.7
    expect(plan.fuel.safetyReserveLiters).toBe(72);

    // Nutrition: 21 days * 4 crew * 3500 kcal = 294,000 kcal
    expect(plan.nutrition.withReserveCaloriesTotal).toBe(294000);
    expect(plan.nutrition.dryGoodsKgEstimate).toBe(71.4); // 21 * 4 * 0.85
    expect(plan.nutrition.proteinServingsTotal).toBe(252); // 21 * 4 * 3

    // Watch schedule: 4 crew
    expect(plan.watchSchedule.rotationName).toContain('4-Crew Double Watch');
  });
});
