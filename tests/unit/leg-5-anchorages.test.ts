import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LEG_5_ANCHORAGES, LEG_5_METADATA } from '@/data/leg-5-anchorages';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Leg 5 Western Caribbean & Grand Cayman Anchorages Registry', () => {
  it('registers Legs 1–5 in COASTAL_LEG_GUIDES (50 total stops)', () => {
    const ids = COASTAL_LEG_GUIDES.map((g) => g.id);
    expect(ids).toEqual(['leg-1', 'leg-2', 'leg-3', 'leg-4', 'leg-5']);
    expect(COASTAL_LEG_GUIDES.reduce((sum, g) => sum + g.stops.length, 0)).toBe(50);
  });

  it('defines 10 sequential Leg 5 stops spanning Isla Perro to 610 NM George Town', () => {
    expect(LEG_5_ANCHORAGES).toHaveLength(10);
    expect(LEG_5_ANCHORAGES[9].milepostNM).toBe(LEG_5_METADATA.totalNM);

    for (let i = 1; i < LEG_5_ANCHORAGES.length; i++) {
      expect(LEG_5_ANCHORAGES[i].milepostNM).toBeGreaterThan(
        LEG_5_ANCHORAGES[i - 1].milepostNM
      );
    }
  });

  it('references existing local image files on disk for every Leg 5 anchorage', () => {
    for (const stop of LEG_5_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-5/')).toBe(true);
      const diskPath = path.join(PUBLIC_DIR, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing image file: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);
      expect(stop.imageAlt.length).toBeGreaterThan(15);
      expect(stop.imageCredit.length).toBeGreaterThan(5);
    }
  });

  it('includes authentic experience narratives and 4+ things to do per Leg 5 stop', () => {
    for (const stop of LEG_5_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(100);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(10);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(15);
      expect(stop.skipperTip.length).toBeGreaterThan(15);
    }
  });

  it('enriches Grand Cayman milestone anchorages with verified local Leg 5 photos', () => {
    const cayman = CANONICAL_PORTS.find((p) => p.slug === 'grand-cayman');
    expect(cayman).toBeTruthy();

    for (const anch of cayman!.anchorages) {
      expect(anch.imageUrl, `Missing imageUrl on grand-cayman -> ${anch.name}`).toBeTruthy();
      const diskPath = path.join(PUBLIC_DIR, (anch.imageUrl || '').replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing disk file: ${diskPath}`).toBe(true);
      expect(anch.thingsToDo?.length).toBeGreaterThanOrEqual(3);
    }
  });
});
