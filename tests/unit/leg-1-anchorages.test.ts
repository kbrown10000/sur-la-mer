import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LEG_1_ANCHORAGES, LEG_1_METADATA } from '@/data/leg-1-anchorages';
import { CANONICAL_PORTS } from '@/data/ports';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Leg 1 Coastal Anchorages Data & Media Integrity', () => {
  it('defines 10 sequential Leg 1 stops spanning 0 NM to 860 NM plus Sea of Cortez bonus', () => {
    expect(LEG_1_ANCHORAGES).toHaveLength(10);
    expect(LEG_1_ANCHORAGES[0].milepostNM).toBe(0);
    expect(LEG_1_ANCHORAGES[8].milepostNM).toBe(LEG_1_METADATA.totalNM);
    expect(LEG_1_ANCHORAGES[9].isBonusSideTrip).toBe(true);

    for (let i = 1; i < LEG_1_ANCHORAGES.length; i++) {
      expect(LEG_1_ANCHORAGES[i].milepostNM).toBeGreaterThan(
        LEG_1_ANCHORAGES[i - 1].milepostNM
      );
    }
  });

  it('references existing local image files on disk for every Leg 1 anchorage', () => {
    for (const stop of LEG_1_ANCHORAGES) {
      expect(stop.imageUrl.startsWith('/images/leg-1/')).toBe(true);
      const diskPath = path.join(PUBLIC_DIR, stop.imageUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing image file: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(10_000);
      expect(stop.imageAlt.length).toBeGreaterThan(15);
      expect(stop.imageCredit.length).toBeGreaterThan(5);
    }
  });

  it('includes authentic experience narratives and at least 4 things to do per stop', () => {
    for (const stop of LEG_1_ANCHORAGES) {
      expect(stop.experienceStory.length).toBeGreaterThan(100);
      expect(stop.thingsToDo.length).toBeGreaterThanOrEqual(4);
      expect(stop.localFoodDrink.length).toBeGreaterThan(10);
      expect(stop.dinghyAndLanding.length).toBeGreaterThan(15);
      expect(stop.skipperTip.length).toBeGreaterThan(15);
    }
  });

  it('enriches Santa Barbara and Cabo San Lucas milestone anchorages with existing local photos', () => {
    const leg1Ports = CANONICAL_PORTS.filter(
      (p) => p.slug === 'santa-barbara' || p.slug === 'cabo-san-lucas'
    );
    expect(leg1Ports).toHaveLength(2);

    for (const port of leg1Ports) {
      for (const anch of port.anchorages) {
        expect(anch.imageUrl, `Missing imageUrl on ${port.slug} -> ${anch.name}`).toBeTruthy();
        const diskPath = path.join(PUBLIC_DIR, (anch.imageUrl || '').replace(/^\//, ''));
        expect(fs.existsSync(diskPath), `Missing disk file: ${diskPath}`).toBe(true);
        expect(anch.thingsToDo?.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
