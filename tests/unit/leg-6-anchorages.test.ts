import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LEG_6_ANCHORAGES, LEG_6_METADATA, LEG_6_ZONE_FILTERS } from '@/data/leg-6-anchorages';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Leg 6 Florida Keys, Gulf Stream & Exuma Cays Anchorages Registry', () => {
  it('registers Legs 1–6 in COASTAL_LEG_GUIDES (at least 60 total stops)', () => {
    const ids = COASTAL_LEG_GUIDES.map((g) => g.id);
    expect(ids).toContain('leg-6');
    expect(COASTAL_LEG_GUIDES.reduce((sum, g) => sum + g.stops.length, 0)).toBeGreaterThanOrEqual(60);
  });

  it('defines 10 sequential Leg 6 stops spanning Dry Tortugas to 790 NM George Town', () => {
    expect(LEG_6_ANCHORAGES).toHaveLength(10);
    expect(LEG_6_ANCHORAGES[9].milepostNM).toBe(LEG_6_METADATA.totalNM);

    for (let i = 1; i < LEG_6_ANCHORAGES.length; i++) {
      expect(LEG_6_ANCHORAGES[i].milepostNM).toBeGreaterThan(
        LEG_6_ANCHORAGES[i - 1].milepostNM
      );
    }

    const filterIds = new Set(LEG_6_ZONE_FILTERS.filter((z) => z.id !== 'all').map((z) => z.id));
    for (const stop of LEG_6_ANCHORAGES) {
      expect(filterIds.has(stop.zone), `Unknown zone ${stop.zone} on ${stop.id}`).toBe(true);
    }
  });

  it('references existing local image files on disk for every Leg 6 anchorage', () => {
    for (const stop of LEG_6_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-6/')).toBe(true);
      const diskPath = path.join(PUBLIC_DIR, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing image file: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);
      expect(stop.imageAlt.length).toBeGreaterThan(15);
      expect(stop.imageCredit.length).toBeGreaterThan(5);
    }
  });

  it('includes authentic experience narratives and 4+ things to do per Leg 6 stop', () => {
    for (const stop of LEG_6_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(100);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(10);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(15);
      expect(stop.skipperTip.length).toBeGreaterThan(15);
    }
  });

  it('enriches Exuma Cays milestone anchorages with verified local Leg 6 photos', () => {
    const exumas = CANONICAL_PORTS.find((p) => p.slug === 'exuma-cays');
    expect(exumas).toBeTruthy();

    for (const anch of exumas!.anchorages) {
      expect(anch.imageUrl, `Missing imageUrl on exuma-cays -> ${anch.name}`).toBeTruthy();
      const diskPath = path.join(PUBLIC_DIR, (anch.imageUrl || '').replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing disk file: ${diskPath}`).toBe(true);
      expect(anch.thingsToDo?.length).toBeGreaterThanOrEqual(3);
    }
  });
});
