import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  LEG_10_ANCHORAGES,
  LEG_10_GUIDE,
  LEG_10_METADATA,
  LEG_10_ZONE_FILTERS,
} from '@/data/leg-10-anchorages';
import { COASTAL_LEG_GUIDES, COASTAL_LEG_GUIDE_MAP } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

describe('Leg 10 Anchorages Data (Gibraltar → Costa del Sol → Ibiza → Mallorca & Menorca)', () => {
  it('registers Legs 1 through 10 in COASTAL_LEG_GUIDES with 100+ total verified stops', () => {
    expect(COASTAL_LEG_GUIDES.length).toBeGreaterThanOrEqual(10);
    expect(COASTAL_LEG_GUIDE_MAP['leg-10']).toBeDefined();
    expect(COASTAL_LEG_GUIDE_MAP['leg-10'].id).toBe('leg-10');
    expect(COASTAL_LEG_GUIDE_MAP['leg-10'].stops.length).toBe(10);

    const totalStops = COASTAL_LEG_GUIDES.reduce((sum, leg) => sum + leg.stops.length, 0);
    expect(totalStops).toBeGreaterThanOrEqual(100);
  });

  it('contains 10 sequential stops ascending to 440 NM across the Balearics', () => {
    expect(LEG_10_ANCHORAGES.length).toBe(10);
    expect(LEG_10_METADATA.totalNM).toBe(440);
    expect(LEG_10_GUIDE.stops.length).toBe(10);
    expect(LEG_10_ANCHORAGES[0].milepostNM).toBe(42);
    expect(LEG_10_ANCHORAGES[LEG_10_ANCHORAGES.length - 1].milepostNM).toBe(440);

    for (let i = 1; i < LEG_10_ANCHORAGES.length; i++) {
      expect(LEG_10_ANCHORAGES[i].milepostNM).toBeGreaterThanOrEqual(
        LEG_10_ANCHORAGES[i - 1].milepostNM
      );
    }

    const ids = new Set(LEG_10_ANCHORAGES.map((s) => s.id));
    expect(ids.size).toBe(10);
  });

  it('matches every stop zone to a declared LEG_10_ZONE_FILTERS id', () => {
    const validZones = new Set(
      LEG_10_ZONE_FILTERS.filter((z) => z.id !== 'all').map((z) => z.id)
    );
    for (const stop of LEG_10_ANCHORAGES) {
      expect(validZones.has(stop.zone as never)).toBe(true);
    }
  });

  it('has a verified high-resolution local .jpg photo on disk (>10 KB) for every Leg 10 anchorage', () => {
    const publicDir = path.join(process.cwd(), 'public');
    for (const stop of LEG_10_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-10/')).toBe(true);
      expect(stop.imageUrl.endsWith('.jpg')).toBe(true);

      const fullPath = path.join(publicDir, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(fullPath), `Missing image: ${fullPath}`).toBe(true);
      const stats = fs.statSync(fullPath);
      expect(stats.size, `Image too small: ${fullPath}`).toBeGreaterThan(10_000);
    }
  });

  it('includes rich sailor experience narratives, 4+ concrete activities, and local food for every stop', () => {
    for (const stop of LEG_10_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(140);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(30);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(30);
      expect(stop.skipperTip.length).toBeGreaterThan(30);
      expect(stop.imageCredit.length).toBeGreaterThan(10);
    }
  });

  it('enriches all 4 Mallorca & Menorca milestone anchorages in CANONICAL_PORTS with verified Leg 10 photos', () => {
    const mallorca = CANONICAL_PORTS.find((p) => p.slug === 'mallorca');
    expect(mallorca).toBeDefined();
    expect(mallorca!.anchorages.length).toBe(4);

    const publicDir = path.join(process.cwd(), 'public');
    for (const anch of mallorca!.anchorages) {
      expect(anch.imageUrl).toBeDefined();
      expect(anch.imageUrl!.startsWith('/images/leg-10/')).toBe(true);
      const fullPath = path.join(publicDir, anch.imageUrl!.replace(/^\//, ''));
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(anch.experienceSummary && anch.experienceSummary.length).toBeGreaterThan(60);
      expect(anch.thingsToDo && anch.thingsToDo.length).toBeGreaterThanOrEqual(3);
      expect(anch.localFoodDrink && anch.localFoodDrink.length).toBeGreaterThan(20);
      expect(anch.dinghyTip && anch.dinghyTip.length).toBeGreaterThan(20);
    }
  });
});
