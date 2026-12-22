import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LEG_2_ANCHORAGES, LEG_2_METADATA } from '@/data/leg-2-anchorages';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Leg 2 Mexican Gold Coast Anchorages & Multi-Leg Registry', () => {
  it('registers Leg 1 and Leg 2 guides in COASTAL_LEG_GUIDES', () => {
    const ids = COASTAL_LEG_GUIDES.map((g) => g.id);
    expect(ids).toContain('leg-1');
    expect(ids).toContain('leg-2');
    expect(COASTAL_LEG_GUIDES.reduce((sum, g) => sum + g.stops.length, 0)).toBeGreaterThanOrEqual(20);
  });

  it('defines 10 sequential Leg 2 stops spanning Mazatlán to 650 NM Zihuatanejo', () => {
    expect(LEG_2_ANCHORAGES).toHaveLength(10);
    expect(LEG_2_ANCHORAGES[9].milepostNM).toBe(LEG_2_METADATA.totalNM);

    for (let i = 1; i < LEG_2_ANCHORAGES.length; i++) {
      expect(LEG_2_ANCHORAGES[i].milepostNM).toBeGreaterThan(
        LEG_2_ANCHORAGES[i - 1].milepostNM
      );
    }
  });

  it('references existing local image files on disk for every Leg 2 anchorage', () => {
    for (const stop of LEG_2_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-2/')).toBe(true);
      const diskPath = path.join(PUBLIC_DIR, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing image file: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);
      expect(stop.imageAlt.length).toBeGreaterThan(15);
      expect(stop.imageCredit.length).toBeGreaterThan(5);
    }
  });

  it('includes authentic experience narratives and 4+ things to do per Leg 2 stop', () => {
    for (const stop of LEG_2_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(100);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(10);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(15);
      expect(stop.skipperTip.length).toBeGreaterThan(15);
    }
  });

  it('enriches Zihuatanejo milestone anchorages with verified local Leg 2 photos', () => {
    const zihua = CANONICAL_PORTS.find((p) => p.slug === 'zihuatanejo');
    expect(zihua).toBeTruthy();

    for (const anch of zihua!.anchorages) {
      expect(anch.imageUrl, `Missing imageUrl on zihuatanejo -> ${anch.name}`).toBeTruthy();
      const diskPath = path.join(PUBLIC_DIR, (anch.imageUrl || '').replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing disk file: ${diskPath}`).toBe(true);
      expect(anch.thingsToDo?.length).toBeGreaterThanOrEqual(3);
    }
  });
});
