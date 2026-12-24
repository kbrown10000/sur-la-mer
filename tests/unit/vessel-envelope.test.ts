import { describe, it, expect } from 'vitest';
import {
  JEANNEAU_49_POLARS,
  JEANNEAU_49_SPECS,
  SUR_LA_MER_ENVELOPE,
  getVesselEnvelope,
} from '@/data/yacht-specs';
import { interpolatePolarSpeed } from '@/lib/polar-math';
import { calculateProvisioningPlan } from '@/lib/provisioning-math';
import type { PolarMatrixRow, YachtSpecifications } from '@/types/yacht';

describe('VesselEnvelope & Parameterized Polar / Provisioning Math', () => {
  describe('SUR_LA_MER_ENVELOPE & getVesselEnvelope', () => {
    it('exports exact Jeanneau Sun Odyssey 49 physical and rig envelope measurements', () => {
      expect(SUR_LA_MER_ENVELOPE.id).toBe('jeanneau-so-49');
      expect(SUR_LA_MER_ENVELOPE.loaFt).toBeCloseTo(49.08, 1);
      expect(SUR_LA_MER_ENVELOPE.beamFt).toBeCloseTo(14.67, 1);
      expect(SUR_LA_MER_ENVELOPE.draftFt).toBeCloseTo(7.08, 1);
      expect(SUR_LA_MER_ENVELOPE.airDraftMeters).toBe(19.66);
      expect(SUR_LA_MER_ENVELOPE.airDraftFt).toBe(64.5);
      expect(SUR_LA_MER_ENVELOPE.mastheadMarginFt).toBe(2.5);
      expect(SUR_LA_MER_ENVELOPE.operationalAirDraftFt).toBe(67.0);
      expect(SUR_LA_MER_ENVELOPE.mastType).toBe('in-mast-furling');
      expect(SUR_LA_MER_ENVELOPE.mastUnsteppable).toBe(true);
      expect(SUR_LA_MER_ENVELOPE.unsteppedAirDraftFt).toBe(14.5);
      expect(SUR_LA_MER_ENVELOPE.unsteppedDeckOverhangFt).toBe(10.5);
      expect(SUR_LA_MER_ENVELOPE.cruisingMotorSpeedKts).toBe(6.8);
      expect(SUR_LA_MER_ENVELOPE.maxSustainedMotorSpeedKts).toBe(7.8);
      expect(SUR_LA_MER_ENVELOPE.fuelCapacityTotalLiters).toBe(360);
      expect(SUR_LA_MER_ENVELOPE.fuelUsableLiters).toBe(288);
      expect(SUR_LA_MER_ENVELOPE.fuelBurnLph).toBe(3.8);
      expect(SUR_LA_MER_ENVELOPE.freshWaterCapacityLiters).toBe(700);
      expect(SUR_LA_MER_ENVELOPE.watermakerRateLph).toBe(60);
      expect(SUR_LA_MER_ENVELOPE.freshwaterWatermakerAllowed).toBe(false);
    });

    it('derives a VesselEnvelope cleanly from default and custom YachtSpecifications', () => {
      expect(getVesselEnvelope()).toEqual(SUR_LA_MER_ENVELOPE);

      const shoalCruiserSpecs: YachtSpecifications = {
        ...JEANNEAU_49_SPECS,
        model: 'Shoal Draft 36',
        loaMeters: 11.0,
        loaFt: undefined,
        beamMeters: 3.6,
        beamFt: undefined,
        draftMeters: 1.37,
        draftFt: 4.5,
        airDraftMeters: 12.8,
        airDraftFt: 42.0,
        mastheadMarginFt: 2.0,
        mastType: 'hinged-tabernacle',
        mastUnsteppable: true,
        unsteppedAirDraftFt: 11.0,
        unsteppedDeckOverhangFt: 3.0,
        cruisingMotorSpeedKts: 5.8,
        maxSustainedMotorSpeedKts: 6.6,
        fuelCapacityTotalLiters: 200,
        fuelBurnLph: 2.5,
        freshWaterCapacityLiters: 350,
        watermakerRateLitersPerHour: 30,
        freshwaterWatermakerAllowed: true,
      };

      const env = getVesselEnvelope(shoalCruiserSpecs);
      expect(env.id).toBe('shoal-draft-36');
      expect(env.loaFt).toBeCloseTo(36.09, 1);
      expect(env.draftFt).toBe(4.5);
      expect(env.operationalAirDraftFt).toBe(44.0);
      expect(env.fuelUsableLiters).toBe(160);
      expect(env.freshwaterWatermakerAllowed).toBe(true);
    });

    it('derives airDraftMeters from airDraftFt when omitted and clamps overrides.fuelUsableLiters to [0, total]', () => {
      const customFtOnly: YachtSpecifications = {
        ...JEANNEAU_49_SPECS,
        model: 'Custom Ft Cruiser',
        airDraftMeters: undefined,
        airDraftFt: 50.0,
      };
      const env = getVesselEnvelope(customFtOnly);
      expect(env.airDraftFt).toBe(50.0);
      expect(env.airDraftMeters).toBe(15.24);

      const overMax = getVesselEnvelope(JEANNEAU_49_SPECS, { fuelUsableLiters: 500 });
      expect(overMax.fuelUsableLiters).toBe(360);

      const underZero = getVesselEnvelope(JEANNEAU_49_SPECS, { fuelUsableLiters: -25 });
      expect(underZero.fuelUsableLiters).toBe(0);
    });
  });

  describe('Parameterized interpolatePolarSpeed', () => {
    const customSlowPolars: PolarMatrixRow[] = [
      { twa: 50, pointOfSail: 'Close-Hauled', tws10: 4.0, tws15: 5.0, tws20: 5.5, tws25: 5.2, optimalSails: 'Working' },
      { twa: 90, pointOfSail: 'Beam Reach', tws10: 5.0, tws15: 6.0, tws20: 6.5, tws25: 6.3, optimalSails: 'Full' },
      { twa: 150, pointOfSail: 'Broad Reach', tws10: 4.4, tws15: 5.4, tws20: 6.0, tws25: 6.2, optimalSails: 'Spinnaker' },
    ];

    it('matches baseline Jeanneau 49 polar speeds when polars argument is omitted', () => {
      expect(interpolatePolarSpeed(90, 15)).toBe(8.2);
      expect(interpolatePolarSpeed(90, 15, JEANNEAU_49_POLARS)).toBe(8.2);
      expect(interpolatePolarSpeed(40, 15)).toBe(3.55);
      expect(interpolatePolarSpeed(90, 5)).toBe(3.45);
    });

    it('threads custom polars through bilinear lookup AND both recursive branches (sub-min-TWA and sub-10kt TWS)', () => {
      // Exact custom grid point
      expect(interpolatePolarSpeed(90, 15, customSlowPolars)).toBe(6.0);
      // Sub-10 kt TWS recursive branch (50% of 10-kt speed = 2.5, NOT J49's 3.45!)
      expect(interpolatePolarSpeed(90, 5, customSlowPolars)).toBe(2.5);
      // Sub-min-TWA ramp recursive branch (42.5° is halfway between 35° and 50° -> 50% of 5.0 = 2.5)
      expect(interpolatePolarSpeed(42.5, 15, customSlowPolars)).toBe(2.5);
      // Above max TWA (180° clamps to highest custom row 150°)
      expect(interpolatePolarSpeed(180, 15, customSlowPolars)).toBe(5.4);
      // Unsorted input polars still interpolate cleanly
      expect(interpolatePolarSpeed(90, 15, [...customSlowPolars].reverse())).toBe(6.0);
    });

    it('returns 0 safely when given an empty polar matrix or non-finite inputs, and ramps smoothly for 35 < minPolarTwa < 36', () => {
      expect(interpolatePolarSpeed(90, 15, [])).toBe(0);
      expect(interpolatePolarSpeed(Number.NaN, 15)).toBe(0);
      expect(interpolatePolarSpeed(90, Number.NaN)).toBe(0);
      expect(interpolatePolarSpeed(90, Number.POSITIVE_INFINITY)).toBe(0);

      const tightMinTwaPolars: PolarMatrixRow[] = [
        { twa: 35.5, pointOfSail: 'Close-Hauled', tws10: 4.0, tws15: 5.0, tws20: 5.5, tws25: 5.2, optimalSails: 'Working' },
        { twa: 90, pointOfSail: 'Beam Reach', tws10: 6.0, tws15: 7.0, tws20: 7.5, tws25: 7.2, optimalSails: 'Full' },
      ];
      // 35.25 is exact midpoint between 35.0 and 35.5 -> 50% of 5.0 kts = 2.5 kts
      expect(interpolatePolarSpeed(35.25, 15, tightMinTwaPolars)).toBe(2.5);
    });
  });

  describe('Parameterized calculateProvisioningPlan', () => {
    it('returns exact baseline results when vessel argument is omitted', () => {
      const plan = calculateProvisioningPlan({ crewCount: 4, passageDays: 10 });
      expect(plan.water.tankCapacityLiters).toBe(700);
      expect(plan.water.dailyWatermakerYieldLiters).toBe(120);
      expect(plan.water.waterAutonomousDays).toBe(8.75);
      expect(plan.fuel.totalCapacityLiters).toBe(360);
      expect(plan.fuel.usableFuelLiters).toBe(288);
      expect(plan.fuel.safetyReserveLiters).toBe(72);
      expect(plan.fuel.burnRateLitersPerHour).toBe(3.8);
      expect(plan.fuel.cruisingSpeedKts).toBe(6.8);
      expect(plan.fuel.maxMotoringHours).toBe(75.8);
      expect(plan.fuel.motoringRangeNM).toBe(515.4);
    });

    it('reflects custom vessel specs and derives usable/reserve consistently for partial VesselEnvelope', () => {
      // Partial fuelCapacityTotalLiters without fuelUsableLiters must derive 80% usable / 20% reserve
      const partialPlan = calculateProvisioningPlan(
        { crewCount: 4, passageDays: 10 },
        {
          draftFt: 4.5,
          airDraftFt: 42,
          fuelCapacityTotalLiters: 200,
          fuelBurnLph: 2.5,
          cruisingMotorSpeedKts: 5.5,
          freshWaterCapacityLiters: 400,
          watermakerRateLph: 30,
        }
      );
      expect(partialPlan.fuel.totalCapacityLiters).toBe(200);
      expect(partialPlan.fuel.usableFuelLiters).toBe(160);
      expect(partialPlan.fuel.safetyReserveLiters).toBe(40);
      expect(partialPlan.fuel.usableFuelLiters).toBeLessThanOrEqual(
        partialPlan.fuel.totalCapacityLiters
      );
      expect(partialPlan.fuel.maxMotoringHours).toBe(64);
      expect(partialPlan.fuel.motoringRangeNM).toBe(352);
      expect(partialPlan.water.tankCapacityLiters).toBe(400);
      expect(partialPlan.water.dailyWatermakerYieldLiters).toBe(60);
      expect(partialPlan.water.waterAutonomousDays).toBe(5);

      // Explicit fuelUsableLiters derives safetyReserveLiters = total - usable
      const explicitUsable = calculateProvisioningPlan(
        { crewCount: 2, passageDays: 5 },
        {
          fuelCapacityTotalLiters: 500,
          fuelUsableLiters: 425,
          fuelBurnLph: 0, // zero burn rate guard
        }
      );
      expect(explicitUsable.fuel.usableFuelLiters).toBe(425);
      expect(explicitUsable.fuel.safetyReserveLiters).toBe(75);
      expect(explicitUsable.fuel.maxMotoringHours).toBe(0);
      expect(explicitUsable.fuel.motoringRangeNM).toBe(0);
    });
  });
});
