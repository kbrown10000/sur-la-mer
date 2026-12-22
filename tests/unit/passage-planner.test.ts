import { describe, it, expect } from 'vitest';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import {
  computeTrueWindAngle,
  degreesToCompass,
  evaluatePassageSeason,
  calculateVoyageRhythm,
} from '@/lib/passage-planner';

describe('Sailor Passages Dataset & Interactive Math Integrity', () => {
  it('defines all 11 sequential passages totaling 9,350 NM', () => {
    expect(SAILOR_PASSAGES.length).toBe(11);
    const totalNM = SAILOR_PASSAGES.reduce((acc, p) => acc + p.totalNM, 0);
    expect(totalNM).toBe(9350);

    SAILOR_PASSAGES.forEach((p, idx) => {
      expect(p.legNumber).toBe(idx + 1);
      expect(p.monthly.length).toBe(12);
      expect(p.stretches.length).toBeGreaterThanOrEqual(2);
      expect(p.risks.length).toBeGreaterThanOrEqual(2);
      expect(p.joys.length).toBeGreaterThanOrEqual(3);
      expect(p.landfallOptions.length).toBe(3);
      expect(CANONICAL_PORT_SLUGS).toContain(p.joinPortSlug);

      p.landfallOptions.forEach((opt) => {
        expect(CANONICAL_PORT_SLUGS).toContain(opt.joinPortSlug);
      });
    });
  });

  it('frames Pacific legs honestly as coastal cruising with 2-3 day stretches', () => {
    const pacificLegs = SAILOR_PASSAGES.filter((p) => p.sector === 'pacific-coastal');
    expect(pacificLegs.length).toBe(4);
    pacificLegs.forEach((p) => {
      expect(p.style).toBe('coastal-with-3day-hops');
    });
  });

  it('computes accurate True Wind Angles and tacks across compass headings', () => {
    // Heading SE (144°), wind from NW (315°) -> nearly dead downwind (~171°)
    const baja = computeTrueWindAngle(144, 315);
    expect(baja.twa).toBe(171);
    expect(baja.tack).toBe('Dead Downwind');

    // Heading N (0°), wind from E (90°) -> 90° beam reach on starboard tack
    const beamStbd = computeTrueWindAngle(0, 90);
    expect(beamStbd.twa).toBe(90);
    expect(beamStbd.tack).toBe('Starboard');

    // Heading E (90°), wind from N (0°) -> 90° beam reach on port tack
    const beamPort = computeTrueWindAngle(90, 0);
    expect(beamPort.twa).toBe(90);
    expect(beamPort.tack).toBe('Port');

    // Head to wind
    const irons = computeTrueWindAngle(45, 45);
    expect(irons.twa).toBe(0);
    expect(irons.tack).toBe('Head-to-Wind');

    expect(degreesToCompass(0)).toBe('N');
    expect(degreesToCompass(315)).toBe('NW');
    expect(degreesToCompass(225)).toBe('SW');
  });

  it('evaluates seasonal climatology accurately for optimal vs off-season months', () => {
    const atlantic = SAILOR_PASSAGES.find((p) => p.id === 'bermuda-to-horta')!;

    // May (index 4) should be optimal with low storm risk
    const mayCond = evaluatePassageSeason(atlantic, 4);
    expect(mayCond.verdict).toBe('optimal');
    expect(mayCond.isOptimalMonth).toBe(true);
    expect(mayCond.stormRiskPct).toBeLessThanOrEqual(5);
    expect(mayCond.polarSpeedKts).toBeGreaterThan(6.5);
    expect(mayCond.estimatedDays).toBeGreaterThan(8);
    expect(mayCond.estimatedDays).toBeLessThan(15);

    // September (index 8) should warn/avoid due to Atlantic hurricane season
    const sepCond = evaluatePassageSeason(atlantic, 8);
    expect(sepCond.verdict).toBe('avoid');
    expect(sepCond.stormRiskPct).toBeGreaterThanOrEqual(40);

    // Interactive wind shift recalculates TWA cleanly
    const shifted = evaluatePassageSeason(atlantic, 4, 45, 4);
    expect(shifted.windDirDeg).toBe((mayCond.windDirDeg + 45) % 360);
    expect(shifted.avgWindKts).toBeGreaterThan(mayCond.avgWindKts);
  });

  it('calculates loose anchorage rhythm and detects hurricane-window drift', () => {
    const defaultAlloc: Record<string, number> = {};
    SAILOR_PASSAGES.forEach((p) => {
      defaultAlloc[p.id] = p.defaultAnchorDays;
    });

    const balanced = calculateVoyageRhythm(SAILOR_PASSAGES, defaultAlloc, {
      startDate: new Date(Date.UTC(2027, 9, 28)),
      avgSpeedKts: 6.8,
      pacificCoastalMode: 'three-day-pushes',
    });

    expect(balanced.totalNM).toBe(9350);
    expect(balanced.legs.length).toBe(11);
    expect(balanced.pctAtAnchor + balanced.pctAtSea).toBe(100);
    expect(balanced.pctAtAnchor).toBeGreaterThan(60);

    // Excessive lingering in early legs should push Bermuda->Azores into hurricane season warning
    const lingerHeavy: Record<string, number> = {};
    SAILOR_PASSAGES.forEach((p) => {
      lingerHeavy[p.id] = p.maxAnchorDays;
    });
    const slowTrip = calculateVoyageRhythm(SAILOR_PASSAGES, lingerHeavy, {
      startDate: new Date(Date.UTC(2027, 9, 28)),
      avgSpeedKts: 6.0,
      pacificCoastalMode: 'coastal-hops',
    });

    expect(slowTrip.totalAnchorDays).toBeGreaterThan(balanced.totalAnchorDays);
    expect(slowTrip.guardrails.some((g) => g.severity === 'warn')).toBe(true);
  });
});
