import { describe, it, expect } from 'vitest';
import { PASSAGE_LEGS, CANONICAL_SLUGS_MAP } from '@/components/home/passage-data';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import { getBoatPosition } from '@/lib/voyage-math';
import { ROUTE_TRACK, PORT_TRACK_INDICES } from '@/data/route-track';

describe('Milestone 2: Passage Command Center Data & Math Integrity', () => {
  it('contains exactly 12 passage legs matching canonical port slugs', () => {
    expect(PASSAGE_LEGS.length).toBe(12);
    expect(CANONICAL_SLUGS_MAP.length).toBe(12);
    expect(CANONICAL_SLUGS_MAP).toEqual(CANONICAL_PORT_SLUGS);
  });

  it('verifies cumulative distance progression across all 12 passage legs', () => {
    expect(PASSAGE_LEGS[0].cumNM).toBe(0);
    expect(PASSAGE_LEGS[11].cumNM).toBe(9350);

    for (let i = 1; i < PASSAGE_LEGS.length; i++) {
      expect(PASSAGE_LEGS[i].cumNM).toBeGreaterThan(PASSAGE_LEGS[i - 1].cumNM);
    }
  });

  it('verifies wind speeds and boat speeds are within valid nautical ranges', () => {
    PASSAGE_LEGS.forEach((leg) => {
      expect(leg.windMin).toBeGreaterThanOrEqual(5);
      expect(leg.windMax).toBeLessThanOrEqual(40);
      expect(leg.windMax).toBeGreaterThanOrEqual(leg.windMin);
      expect(leg.boatSpeed).toBeGreaterThanOrEqual(6.0);
      expect(leg.boatSpeed).toBeLessThanOrEqual(10.5);
      expect(leg.funIndex).toBeGreaterThanOrEqual(85);
      expect(leg.funIndex).toBeLessThanOrEqual(100);
      expect(leg.hurricaneRisk).toBeLessThanOrEqual(10); // Demonstrates off-season safety
    });
  });

  it('interpolates vessel positions across 0 to 1100 progress', () => {
    // Start at Santa Barbara
    const startPos = getBoatPosition(0, ROUTE_TRACK, PORT_TRACK_INDICES);
    expect(startPos.lon).toBeCloseTo(-119.69, 1);
    expect(startPos.lat).toBeCloseTo(34.40, 1);
    expect(startPos.leg).toBe(0);

    // Mid-voyage (Panama / Caribbean)
    const midPos = getBoatPosition(400, ROUTE_TRACK, PORT_TRACK_INDICES);
    expect(midPos.leg).toBe(4);

    // End at Italy
    const endPos = getBoatPosition(1100, ROUTE_TRACK, PORT_TRACK_INDICES);
    expect(endPos.lon).toBeCloseTo(14.60, 1);
    expect(endPos.lat).toBeCloseTo(40.63, 1);
    expect(endPos.leg).toBe(10);
  });
});
