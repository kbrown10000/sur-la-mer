import { describe, it, expect } from 'vitest';
import {
  interpolatePolarSpeed,
  getPointOfSailName,
  getOptimalSailConfiguration,
  estimateDailyPassageRunNM,
  calculateVesselHeelAngle,
  normalizeTwa,
} from '@/lib/polar-math';

describe('polar-math', () => {
  describe('normalizeTwa', () => {
    it('keeps 0..180 intact', () => {
      expect(normalizeTwa(90)).toBe(90);
      expect(normalizeTwa(180)).toBe(180);
    });

    it('mirrors port tack angles symmetrically', () => {
      expect(normalizeTwa(-45)).toBe(45);
      expect(normalizeTwa(315)).toBe(45); // 360 - 45 = 315
      expect(normalizeTwa(270)).toBe(90); // 360 - 90 = 270
    });
  });

  describe('getPointOfSailName', () => {
    it('classifies major points of sail accurately', () => {
      expect(getPointOfSailName(20)).toContain('In Irons');
      expect(getPointOfSailName(45)).toBe('Close-Hauled');
      expect(getPointOfSailName(65)).toBe('Close Reach');
      expect(getPointOfSailName(90)).toBe('Beam Reach');
      expect(getPointOfSailName(120)).toBe('Broad Reach');
      expect(getPointOfSailName(150)).toBe('Deep Broad Reach');
      expect(getPointOfSailName(180)).toBe('Dead Run');
    });
  });

  describe('interpolatePolarSpeed (Jeanneau Sun Odyssey 49)', () => {
    it('matches exact matrix grid points', () => {
      // 45° at 10 kts -> 5.8 kts
      expect(interpolatePolarSpeed(45, 10)).toBeCloseTo(5.8, 1);
      // 45° at 15 kts -> 7.1 kts
      expect(interpolatePolarSpeed(45, 15)).toBeCloseTo(7.1, 1);
      // 90° at 20 kts -> 8.8 kts
      expect(interpolatePolarSpeed(90, 20)).toBeCloseTo(8.8, 1);
      // 120° at 25 kts -> 9.4 kts
      expect(interpolatePolarSpeed(120, 25)).toBeCloseTo(9.4, 1);
      // 180° at 15 kts -> 6.5 kts
      expect(interpolatePolarSpeed(180, 15)).toBeCloseTo(6.5, 1);
    });

    it('returns 0 kts when in irons (< 35°)', () => {
      expect(interpolatePolarSpeed(15, 15)).toBe(0);
      expect(interpolatePolarSpeed(30, 20)).toBe(0);
    });

    it('interpolates smoothly between TWA intervals (e.g. 75° between 60° and 90°)', () => {
      const sp60 = interpolatePolarSpeed(60, 15); // 7.8
      const sp90 = interpolatePolarSpeed(90, 15); // 8.2
      const sp75 = interpolatePolarSpeed(75, 15);
      expect(sp75).toBeGreaterThan(sp60);
      expect(sp75).toBeLessThan(sp90);
      expect(sp75).toBeCloseTo((sp60 + sp90) / 2, 1);
    });

    it('interpolates smoothly between TWS intervals (e.g. 12.5 kts between 10 and 15)', () => {
      const sp10 = interpolatePolarSpeed(120, 10); // 6.7
      const sp15 = interpolatePolarSpeed(120, 15); // 8.1
      const sp12_5 = interpolatePolarSpeed(120, 12.5);
      expect(sp12_5).toBeGreaterThan(sp10);
      expect(sp12_5).toBeLessThan(sp15);
      expect(sp12_5).toBeCloseTo((sp10 + sp15) / 2, 1);
    });

    it('handles port/starboard symmetry identically', () => {
      expect(interpolatePolarSpeed(-90, 15)).toBe(interpolatePolarSpeed(90, 15));
      expect(interpolatePolarSpeed(300, 20)).toBe(interpolatePolarSpeed(60, 20));
    });
  });

  describe('getOptimalSailConfiguration', () => {
    it('suggests Spinnaker on light-to-moderate broad reach', () => {
      const sails = getOptimalSailConfiguration(135, 14);
      expect(sails).toContain('Spinnaker');
    });

    it('suggests Wing-on-Wing on dead run', () => {
      const sails = getOptimalSailConfiguration(175, 16);
      expect(sails).toContain('Wing-on-Wing');
    });

    it('suggests reefing in heavy air (25+ kts)', () => {
      const sails = getOptimalSailConfiguration(45, 29);
      expect(sails).toContain('Reef');
    });

    it('flags in irons conditions', () => {
      const sails = getOptimalSailConfiguration(20, 12);
      expect(sails).toContain('In Irons');
    });
  });

  describe('estimateDailyPassageRunNM', () => {
    it('calculates 24-hr day run accurately with current boost', () => {
      // 7.0 kts boat speed + 2.0 kts Gulf Stream = 9.0 kts SOG -> 216 NM/day
      const run = estimateDailyPassageRunNM(7.0, 2.0);
      expect(run).toBe(216.0);
    });
  });

  describe('calculateVesselHeelAngle', () => {
    it('calculates higher heel upwind in strong wind than downwind', () => {
      const upwindHeel = calculateVesselHeelAngle(45, 20);
      const downwindHeel = calculateVesselHeelAngle(170, 20);
      expect(upwindHeel).toBeGreaterThan(downwindHeel);
    });

    it('returns 0 heel in irons or calm wind', () => {
      expect(calculateVesselHeelAngle(20, 15)).toBe(0);
      expect(calculateVesselHeelAngle(90, 3)).toBe(0);
    });
  });
});
