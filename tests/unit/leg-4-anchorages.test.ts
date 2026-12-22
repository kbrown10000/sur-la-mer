import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LEG_4_ANCHORAGES, LEG_4_METADATA } from '@/data/leg-4-anchorages';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Leg 4 Panama Canal & San Blas Anchorages Registry', () => {
  it('registers Leg 4 in COASTAL_LEG_GUIDES', () => {
    const ids = COASTAL_LEG_GUIDES.map((g) => g.id);
    expect(ids).toContain('leg-1');
    expect(ids).toContain('leg-2');
    expect(ids).toContain('leg-3');
    expect(ids).toContain('leg-4');
    expect(COASTAL_LEG_GUIDES.reduce((sum, g) => sum + g.stops.length, 0)).toBeGreaterThanOrEqual(40);
  });

  it('defines 10 sequential Leg 4 stops spanning Gulf of Chiriquí to 510 NM Cayos Holandeses', () => {
    expect(LEG_4_ANCHORAGES).toHaveLength(10);
    expect(LEG_4_ANCHORAGES[9].milepostNM).toBe(LEG_4_METADATA.totalNM);

    for (let i = 1; i < LEG_4_ANCHORAGES.length; i++) {
      expect(LEG_4_ANCHORAGES[i].milepostNM).toBeGreaterThan(
        LEG_4_ANCHORAGES[i - 1].milepostNM
      );
    }
  });

  it('references existing local image files on disk for every Leg 4 anchorage', () => {
    for (const stop of LEG_4_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-4/')).toBe(true);
      const diskPath = path.join(PUBLIC_DIR, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing image file: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);
      expect(stop.imageAlt.length).toBeGreaterThan(15);
      expect(stop.imageCredit.length).toBeGreaterThan(5);
    }
  });

  it('includes authentic experience narratives and 4+ things to do per Leg 4 stop', () => {
    for (const stop of LEG_4_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(100);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(10);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(15);
      expect(stop.skipperTip.length).toBeGreaterThan(15);
    }
  });

  it('enriches Panama & San Blas milestone anchorages with verified local Leg 4 photos', () => {
    const panama = CANONICAL_PORTS.find((p) => p.slug === 'panama-san-blas');
    expect(panama).toBeTruthy();

    for (const anch of panama!.anchorages) {
      expect(anch.imageUrl, `Missing imageUrl on panama-san-blas -> ${anch.name}`).toBeTruthy();
      const diskPath = path.join(PUBLIC_DIR, (anch.imageUrl || '').replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing disk file: ${diskPath}`).toBe(true);
      expect(anch.thingsToDo?.length).toBeGreaterThanOrEqual(3);
    }
  });
});
