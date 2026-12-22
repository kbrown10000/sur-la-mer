import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LEG_8_ANCHORAGES, LEG_8_METADATA, LEG_8_ZONE_FILTERS } from '@/data/leg-8-anchorages';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Leg 8 Transatlantic & Azores Archipelago Anchorages Registry', () => {
  it('registers Legs 1–8 in COASTAL_LEG_GUIDES (at least 80 total stops)', () => {
    const ids = COASTAL_LEG_GUIDES.map((g) => g.id);
    expect(ids).toContain('leg-8');
    expect(COASTAL_LEG_GUIDES.reduce((sum, g) => sum + g.stops.length, 0)).toBeGreaterThanOrEqual(80);
  });

  it('defines 10 sequential Leg 8 stops spanning Flores Island to 1,850 NM Santa Maria', () => {
    expect(LEG_8_ANCHORAGES).toHaveLength(10);
    expect(LEG_8_ANCHORAGES[9].milepostNM).toBe(LEG_8_METADATA.totalNM);

    for (let i = 1; i < LEG_8_ANCHORAGES.length; i++) {
      expect(LEG_8_ANCHORAGES[i].milepostNM).toBeGreaterThan(
        LEG_8_ANCHORAGES[i - 1].milepostNM
      );
    }

    const filterIds = new Set(LEG_8_ZONE_FILTERS.filter((z) => z.id !== 'all').map((z) => z.id));
    for (const stop of LEG_8_ANCHORAGES) {
      expect(filterIds.has(stop.zone), `Unknown zone ${stop.zone} on ${stop.id}`).toBe(true);
    }
  });

  it('references existing local image files on disk for every Leg 8 anchorage', () => {
    for (const stop of LEG_8_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-8/')).toBe(true);
      const diskPath = path.join(PUBLIC_DIR, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing image file: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);
      expect(stop.imageAlt.length).toBeGreaterThan(15);
      expect(stop.imageCredit.length).toBeGreaterThan(5);
    }
  });

  it('includes authentic experience narratives and 4+ things to do per Leg 8 stop', () => {
    for (const stop of LEG_8_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(100);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(10);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(15);
      expect(stop.skipperTip.length).toBeGreaterThan(15);
    }
  });

  it('enriches Horta / Azores milestone anchorages with verified local Leg 8 photos', () => {
    const azores = CANONICAL_PORTS.find((p) => p.slug === 'horta-azores');
    expect(azores).toBeTruthy();

    for (const anch of azores!.anchorages) {
      expect(anch.imageUrl, `Missing imageUrl on horta-azores -> ${anch.name}`).toBeTruthy();
      const diskPath = path.join(PUBLIC_DIR, (anch.imageUrl || '').replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing disk file: ${diskPath}`).toBe(true);
      expect(anch.thingsToDo?.length).toBeGreaterThanOrEqual(3);
    }
  });
});
