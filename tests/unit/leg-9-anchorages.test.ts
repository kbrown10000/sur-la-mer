import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  LEG_9_ANCHORAGES,
  LEG_9_GUIDE,
  LEG_9_METADATA,
  LEG_9_ZONE_FILTERS,
} from '@/data/leg-9-anchorages';
import { COASTAL_LEG_GUIDES, COASTAL_LEG_GUIDE_MAP } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

describe('Leg 9 Anchorages Data (Azores → Madeira → Algarve → Cádiz → Gibraltar)', () => {
  it('registers Legs 1 through 9 in COASTAL_LEG_GUIDES with 90+ total verified stops', () => {
    expect(COASTAL_LEG_GUIDES.length).toBeGreaterThanOrEqual(9);
    expect(COASTAL_LEG_GUIDE_MAP['leg-9']).toBeDefined();
    expect(COASTAL_LEG_GUIDE_MAP['leg-9'].id).toBe('leg-9');
    expect(COASTAL_LEG_GUIDE_MAP['leg-9'].stops.length).toBe(10);

    const totalStops = COASTAL_LEG_GUIDES.reduce((sum, leg) => sum + leg.stops.length, 0);
    expect(totalStops).toBeGreaterThanOrEqual(90);
  });

  it('contains 10 sequential stops ascending to 1,030 NM at Gibraltar', () => {
    expect(LEG_9_ANCHORAGES.length).toBe(10);
    expect(LEG_9_METADATA.totalNM).toBe(1030);
    expect(LEG_9_GUIDE.stops.length).toBe(10);
    expect(LEG_9_ANCHORAGES[0].milepostNM).toBe(525);
    expect(LEG_9_ANCHORAGES[LEG_9_ANCHORAGES.length - 1].milepostNM).toBe(1030);

    for (let i = 1; i < LEG_9_ANCHORAGES.length; i++) {
      expect(LEG_9_ANCHORAGES[i].milepostNM).toBeGreaterThanOrEqual(
        LEG_9_ANCHORAGES[i - 1].milepostNM
      );
    }

    const ids = new Set(LEG_9_ANCHORAGES.map((s) => s.id));
    expect(ids.size).toBe(10);
  });

  it('matches every stop zone to a declared LEG_9_ZONE_FILTERS id', () => {
    const validZones = new Set(
      LEG_9_ZONE_FILTERS.filter((z) => z.id !== 'all').map((z) => z.id)
    );
    for (const stop of LEG_9_ANCHORAGES) {
      expect(validZones.has(stop.zone as never)).toBe(true);
    }
  });

  it('has a verified high-resolution local .jpg photo on disk (>10 KB) for every Leg 9 anchorage', () => {
    const publicDir = path.join(process.cwd(), 'public');
    for (const stop of LEG_9_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-9/')).toBe(true);
      expect(stop.imageUrl.endsWith('.jpg')).toBe(true);

      const fullPath = path.join(publicDir, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(fullPath), `Missing image: ${fullPath}`).toBe(true);
      const stats = fs.statSync(fullPath);
      expect(stats.size, `Image too small: ${fullPath}`).toBeGreaterThan(10_000);
    }
  });

  it('includes rich sailor experience narratives, 4+ concrete activities, and local food for every stop', () => {
    for (const stop of LEG_9_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(140);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(30);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(30);
      expect(stop.skipperTip.length).toBeGreaterThan(30);
      expect(stop.imageCredit.length).toBeGreaterThan(10);
    }
  });

  it('enriches all 4 Gibraltar milestone anchorages in CANONICAL_PORTS with verified Leg 9 photos', () => {
    const gib = CANONICAL_PORTS.find((p) => p.slug === 'gibraltar');
    expect(gib).toBeDefined();
    expect(gib!.anchorages.length).toBe(4);

    const publicDir = path.join(process.cwd(), 'public');
    for (const anch of gib!.anchorages) {
      expect(anch.imageUrl).toBeDefined();
      expect(anch.imageUrl!.startsWith('/images/leg-9/')).toBe(true);
      const fullPath = path.join(publicDir, anch.imageUrl!.replace(/^\//, ''));
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(anch.experienceSummary && anch.experienceSummary.length).toBeGreaterThan(60);
      expect(anch.thingsToDo && anch.thingsToDo.length).toBeGreaterThanOrEqual(3);
      expect(anch.localFoodDrink && anch.localFoodDrink.length).toBeGreaterThan(20);
      expect(anch.dinghyTip && anch.dinghyTip.length).toBeGreaterThan(20);
    }
  });
});
