import { describe, it, expect } from 'vitest';
import {
  calculateProvisioningPlan,
  generateWatchSchedule,
  WATER_TANK_CAPACITY_LITERS,
  TOTAL_DIESEL_CAPACITY_LITERS,
  USABLE_DIESEL_LITERS,
  DIESEL_BURN_RATE_LPH,
  MOTORING_CRUISE_SPEED_KTS,
} from '@/lib/provisioning-math';

describe('provisioning-math', () => {
  describe('calculateProvisioningPlan', () => {
    it('accurately calculates fresh water balances for 4 crew over 12 days', () => {
      const plan = calculateProvisioningPlan({
        crewCount: 4,
        passageDays: 12,
        dailyWaterPerPersonLiters: 20,
        watermakerHoursPerDay: 2,
      });

      // Daily consumption = 4 * 20 = 80 L/day
      expect(plan.water.dailyCrewConsumptionLiters).toBe(80);
      // Yield = 60 L/hr * 2 hr = 120 L/day
      expect(plan.water.dailyWatermakerYieldLiters).toBe(120);
      // Net daily buffer = 120 - 80 = +40 L/day
      expect(plan.water.netDailyBufferLiters).toBe(40);
      // Tank autonomy without watermaker = 700 / 80 = 8.75 -> 8.8 days
      expect(plan.water.waterAutonomousDays).toBeCloseTo(8.75, 1);
      // Total passage days with default 7 safety margin days = 19
      expect(plan.totalDaysWithReserve).toBe(19);
    });

    it('accurately calculates diesel fuel range and reserves for Jeanneau 49', () => {
      const plan = calculateProvisioningPlan({
        crewCount: 4,
        passageDays: 5,
        motoringPercentage: 20,
      });

      // Total diesel = 360 L, Usable = 288 L (80%), Reserve = 72 L (20%)
      expect(plan.fuel.totalCapacityLiters).toBe(360);
      expect(plan.fuel.safetyReserveLiters).toBe(72);
      expect(plan.fuel.usableFuelLiters).toBe(288);

      // Max motoring hours = 288 / 3.8 = 75.79 hrs
      expect(plan.fuel.maxMotoringHours).toBeCloseTo(288 / 3.8, 1);

      // Total motoring range = (288 / 3.8) * 6.8 ≈ 515.4 NM
      const expectedRange = (288 / 3.8) * 6.8;
      expect(plan.fuel.motoringRangeNM).toBeCloseTo(expectedRange, 1);
    });

    it('calculates caloric requirements with offshore 3,200 kcal/day allowance', () => {
      const plan = calculateProvisioningPlan({
        crewCount: 4,
        passageDays: 10,
        safetyMarginDays: 7,
      });

      // Total days = 17
      expect(plan.totalDaysWithReserve).toBe(17);
      // Daily crew total = 4 * 3200 = 12,800 kcal
      expect(plan.nutrition.dailyCaloriesCrewTotal).toBe(12800);
      // Total with safety reserve = 17 * 12,800 = 217,600 kcal
      expect(plan.nutrition.withReserveCaloriesTotal).toBe(17 * 12800);
      // Protein meals = 17 * 4 * 3 = 204 meals
      expect(plan.nutrition.proteinServingsTotal).toBe(204);
    });
  });

  describe('generateWatchSchedule', () => {
    it('assigns 4-on / 8-off double watch for 4 or more crew', () => {
      const sched = generateWatchSchedule(4);
      expect(sched.rotationName).toContain('4-Crew Double Watch');
      expect(sched.shifts.length).toBe(3);
    });

    it('assigns 3-on / 6-off rolling cycle for 3 crew', () => {
      const sched = generateWatchSchedule(3);
      expect(sched.rotationName).toContain('3-Crew Rolling Cycle');
      expect(sched.shifts.length).toBe(3);
    });

    it('assigns 2-crew traditional watch for 2 crew', () => {
      const sched = generateWatchSchedule(2);
      expect(sched.rotationName).toContain('2-Crew Traditional Watch');
      expect(sched.shifts.length).toBe(2);
    });
  });
});
