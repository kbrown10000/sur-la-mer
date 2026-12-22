import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LEG_3_ANCHORAGES, LEG_3_METADATA } from '@/data/leg-3-anchorages';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Leg 3 Central America Anchorages & Multi-Leg Registry', () => {
  it('registers Leg 3 guide in COASTAL_LEG_GUIDES', () => {
    const ids = COASTAL_LEG_GUIDES.map((g) => g.id);
    expect(ids).toContain('leg-1');
    expect(ids).toContain('leg-2');
    expect(ids).toContain('leg-3');
    expect(COASTAL_LEG_GUIDES.reduce((sum, g) => sum + g.stops.length, 0)).toBeGreaterThanOrEqual(30);
  });

  it('defines 10 sequential Leg 3 stops spanning Acapulco to 1,220 NM Golfo Dulce', () => {
    expect(LEG_3_ANCHORAGES).toHaveLength(10);
    expect(LEG_3_ANCHORAGES[9].milepostNM).toBe(LEG_3_METADATA.totalNM);

    for (let i = 1; i < LEG_3_ANCHORAGES.length; i++) {
      expect(LEG_3_ANCHORAGES[i].milepostNM).toBeGreaterThan(
        LEG_3_ANCHORAGES[i - 1].milepostNM
      );
    }
  });

  it('references existing local image files on disk for every Leg 3 anchorage', () => {
    for (const stop of LEG_3_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-3/')).toBe(true);
      const diskPath = path.join(PUBLIC_DIR, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing image file: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);
      expect(stop.imageAlt.length).toBeGreaterThan(15);
      expect(stop.imageCredit.length).toBeGreaterThan(5);
    }
  });

  it('includes authentic experience narratives and 4+ things to do per Leg 3 stop', () => {
    for (const stop of LEG_3_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(100);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(10);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(15);
      expect(stop.skipperTip.length).toBeGreaterThan(15);
    }
  });

  it('enriches Costa Rica milestone anchorages with verified local Leg 3 photos', () => {
    const costaRica = CANONICAL_PORTS.find((p) => p.slug === 'costa-rica');
    expect(costaRica).toBeTruthy();

    for (const anch of costaRica!.anchorages) {
      expect(anch.imageUrl, `Missing imageUrl on costa-rica -> ${anch.name}`).toBeTruthy();
      const diskPath = path.join(PUBLIC_DIR, (anch.imageUrl || '').replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing disk file: ${diskPath}`).toBe(true);
      expect(anch.thingsToDo?.length).toBeGreaterThanOrEqual(3);
    }
  });
});
