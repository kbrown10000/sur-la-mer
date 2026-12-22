import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  LEG_11_ANCHORAGES,
  LEG_11_GUIDE,
  LEG_11_METADATA,
  LEG_11_ZONE_FILTERS,
} from '@/data/leg-11-anchorages';
import { COASTAL_LEG_GUIDES, COASTAL_LEG_GUIDE_MAP } from '@/data/coastal-legs';
import { CANONICAL_PORTS } from '@/data/ports';

describe('Leg 11 Grand Finale Anchorages Data (Mallorca → Sardinia → Ponza → Capri & Amalfi)', () => {
  it('completes all 11 legs in COASTAL_LEG_GUIDES with 110 total photo-verified anchorages', () => {
    expect(COASTAL_LEG_GUIDES.length).toBe(11);
    expect(COASTAL_LEG_GUIDE_MAP['leg-11']).toBeDefined();
    expect(COASTAL_LEG_GUIDE_MAP['leg-11'].id).toBe('leg-11');
    expect(COASTAL_LEG_GUIDE_MAP['leg-11'].stops.length).toBe(10);

    const totalStops = COASTAL_LEG_GUIDES.reduce((sum, leg) => sum + leg.stops.length, 0);
    expect(totalStops).toBe(110);
  });

  it('contains 10 sequential stops ascending to 560 NM at Cetara/Salerno on the Amalfi Coast', () => {
    expect(LEG_11_ANCHORAGES.length).toBe(10);
    expect(LEG_11_METADATA.totalNM).toBe(560);
    expect(LEG_11_GUIDE.stops.length).toBe(10);
    expect(LEG_11_ANCHORAGES[0].milepostNM).toBe(195);
    expect(LEG_11_ANCHORAGES[LEG_11_ANCHORAGES.length - 1].milepostNM).toBe(560);

    for (let i = 1; i < LEG_11_ANCHORAGES.length; i++) {
      expect(LEG_11_ANCHORAGES[i].milepostNM).toBeGreaterThanOrEqual(
        LEG_11_ANCHORAGES[i - 1].milepostNM
      );
    }

    const ids = new Set(LEG_11_ANCHORAGES.map((s) => s.id));
    expect(ids.size).toBe(10);
  });

  it('matches every stop zone to a declared LEG_11_ZONE_FILTERS id', () => {
    const validZones = new Set(
      LEG_11_ZONE_FILTERS.filter((z) => z.id !== 'all').map((z) => z.id)
    );
    for (const stop of LEG_11_ANCHORAGES) {
      expect(validZones.has(stop.zone as never)).toBe(true);
    }
  });

  it('has a verified high-resolution local .jpg photo on disk (>10 KB) for every Leg 11 anchorage', () => {
    const publicDir = path.join(process.cwd(), 'public');
    for (const stop of LEG_11_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-11/')).toBe(true);
      expect(stop.imageUrl.endsWith('.jpg')).toBe(true);

      const fullPath = path.join(publicDir, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(fullPath), `Missing image: ${fullPath}`).toBe(true);
      const stats = fs.statSync(fullPath);
      expect(stats.size, `Image too small: ${fullPath}`).toBeGreaterThan(10_000);
    }
  });

  it('includes rich sailor experience narratives, 4+ concrete activities, and local food for every stop', () => {
    for (const stop of LEG_11_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(140);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(30);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(30);
      expect(stop.skipperTip.length).toBeGreaterThan(30);
      expect(stop.imageCredit.length).toBeGreaterThan(10);
    }
  });

  it('enriches all 4 Amalfi Coast grand finale anchorages in CANONICAL_PORTS with verified Leg 11 photos and east longitude', () => {
    const amalfi = CANONICAL_PORTS.find((p) => p.slug === 'amalfi-italy');
    expect(amalfi).toBeDefined();
    expect(amalfi!.anchorages.length).toBe(4);

    const publicDir = path.join(process.cwd(), 'public');
    for (const anch of amalfi!.anchorages) {
      expect(anch.imageUrl).toBeDefined();
      expect(anch.imageUrl!.startsWith('/images/leg-11/')).toBe(true);
      expect(anch.formattedCoords.endsWith('°E')).toBe(true);
      const fullPath = path.join(publicDir, anch.imageUrl!.replace(/^\//, ''));
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(anch.experienceSummary && anch.experienceSummary.length).toBeGreaterThan(60);
      expect(anch.thingsToDo && anch.thingsToDo.length).toBeGreaterThanOrEqual(3);
      expect(anch.localFoodDrink && anch.localFoodDrink.length).toBeGreaterThan(20);
      expect(anch.dinghyTip && anch.dinghyTip.length).toBeGreaterThan(20);
    }
  });
});
