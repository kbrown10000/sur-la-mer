import { describe, it, expect } from 'vitest';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { LEG_LIGHT_ANCHORAGES } from '@/data/leg-light-anchorages';
import { evaluatePassageSeason } from '@/lib/passage-planner';
import {
  getLegAnchorageCatalog,
  buildPresetSelection,
  computeCustomRoute,
  buildFloatPlanText,
  BOUNDARY_DEPARTURE_STOP_IDS,
} from '@/lib/route-builder';
import {
  generateCustomPassageGpx,
  getCustomPassageGpxFilename,
  MANDATORY_GPX_DISCLAIMER,
} from '@/lib/nautical-gpx';
import { calculateDistanceNM } from '@/lib/voyage-math';
import type { PlannerAnchorage } from '@/types/planner';
import type { EvaluatedPassageConditions } from '@/types/passages';
import type { CoastalLegGuide } from '@/types/ports';

describe('Expanded 11-Leg Anchorage Catalog & Per-Hop Route Builder', () => {
  it('expands every leg 1..11 to >= 22 stops with 0 NM departure port, valid coords/depths, and zero ID collisions', () => {
    const allFeaturedIds = new Set<string>();
    for (const guide of COASTAL_LEG_GUIDES) {
      for (const stop of guide.stops) {
        allFeaturedIds.add(stop.id);
      }
    }
    expect(allFeaturedIds.size).toBe(110);

    const allLightIds = new Set<string>();
    let totalStopsAcrossLegs = 0;

    for (let leg = 1; leg <= 11; leg += 1) {
      const guideId = `leg-${leg}` as CoastalLegGuide['id'];
      const lightSeeds = LEG_LIGHT_ANCHORAGES[guideId];
      expect(lightSeeds.length).toBeGreaterThanOrEqual(12);

      for (const seed of lightSeeds) {
        expect(allFeaturedIds.has(seed.id)).toBe(false);
        expect(allLightIds.has(seed.id)).toBe(false);
        allLightIds.add(seed.id);
        expect(seed.lat).toBeGreaterThanOrEqual(-90);
        expect(seed.lat).toBeLessThanOrEqual(90);
        expect(seed.lon).toBeGreaterThanOrEqual(-180);
        expect(seed.lon).toBeLessThanOrEqual(180);
        expect(seed.milepostNM).toBeGreaterThanOrEqual(0);
        if (seed.depthFt !== undefined) {
          expect(seed.depthFt).toBeGreaterThanOrEqual(8);
        }
      }

      const catalog = getLegAnchorageCatalog(leg);
      expect(catalog.length).toBeGreaterThanOrEqual(22);
      expect(catalog[0].milepostNM).toBe(0);
      expect(catalog[0].isDeparturePort).toBe(true);
      expect(catalog[0].id).toBe(BOUNDARY_DEPARTURE_STOP_IDS[leg]);

      const legIds = new Set(catalog.map((s) => s.id));
      expect(legIds.size).toBe(catalog.length);

      for (let i = 1; i < catalog.length; i += 1) {
        expect(catalog[i].milepostNM).toBeGreaterThanOrEqual(
          catalog[i - 1].milepostNM
        );
      }

      totalStopsAcrossLegs += catalog.length;
    }

    expect(totalStopsAcrossLegs).toBeGreaterThanOrEqual(250);
  });

  it('prepends St. George’s, Bermuda at 0 NM on Leg 8 and emits >= 1,650 NM with a Multi-Day Watch hop on classic preset', () => {
    const leg8Passage = SAILOR_PASSAGES[7];
    const catalog = getLegAnchorageCatalog(8);

    expect(catalog[0].milepostNM).toBe(0);
    expect(catalog[0].id).toBe('st-georges-harbour-town-cut');
    expect(catalog[0].name).toMatch(/St\.\s*George/i);
    expect(catalog[0].isDeparturePort).toBe(true);

    // Ensure Leg 8 includes offshore routing waypoints
    const leg8Waypoints = catalog.filter((s) => s.kind === 'waypoint');
    expect(leg8Waypoints.length).toBeGreaterThanOrEqual(2);

    const classic = buildPresetSelection(catalog, 'classic');
    const conditions = evaluatePassageSeason(
      leg8Passage,
      leg8Passage.plannedMonthIndex
    );
    const summary = computeCustomRoute(
      leg8Passage,
      catalog,
      classic.selectedStopIds,
      classic.nightsByStop,
      conditions
    );

    expect(summary.totalNM).toBeGreaterThanOrEqual(1650);
    expect(summary.multiDayCount).toBeGreaterThanOrEqual(1);
    expect(
      summary.hops.some((hop) => hop.watchCategory === 'Multi-Day Watch')
    ).toBe(true);
    expect(summary.totalSailHours).toBeGreaterThan(200);
  });

  it('defaults Leg 1 endStopId to Cabo (excluding bonus Isla Espiritu Santo) and uses direct offshore waypoints for Leg 9 express', () => {
    const leg1Catalog = getLegAnchorageCatalog(1);
    const leg1Classic = buildPresetSelection(leg1Catalog, 'classic');
    expect(leg1Classic.startStopId).toBe('santa-barbara-harbor');
    expect(leg1Classic.endStopId).toBe('medano-bay-cabo');
    expect(leg1Classic.selectedStopIds).not.toContain('isla-espiritu-santo');

    const leg9Catalog = getLegAnchorageCatalog(9);
    const leg9Waypoints = leg9Catalog.filter((s) => s.kind === 'waypoint');
    expect(leg9Waypoints.length).toBeGreaterThanOrEqual(2);

    const leg9Express = buildPresetSelection(leg9Catalog, 'express');
    expect(leg9Express.startStopId).toBe('horta-marina-peter-cafe');
    expect(leg9Express.endStopId).toBe('gibraltar-ocean-village-rock');
    expect(leg9Express.selectedStopIds).not.toContain('funchal-madeira-marina');
    expect(leg9Express.selectedStopIds).not.toContain('porto-santo-vila-baleira');
    expect(
      leg9Express.selectedStopIds.some((id) =>
        leg9Waypoints.some((wp) => wp.id === id)
      )
    ).toBe(true);
  });

  it('handles inverted Point A/B, unknown/stale stop IDs, and <2 stops cleanly without throwing or producing NaN/negative NM', () => {
    const leg1Passage = SAILOR_PASSAGES[0];
    const catalog = getLegAnchorageCatalog(1);
    const conditions = evaluatePassageSeason(
      leg1Passage,
      leg1Passage.plannedMonthIndex
    );

    // Inverted start/end in buildPresetSelection normalizes safely
    const invertedPreset = buildPresetSelection(
      catalog,
      'classic',
      'bahia-tortugas',
      'two-harbors-catalina'
    );
    expect(invertedPreset.startStopId).toBe('two-harbors-catalina');
    expect(invertedPreset.endStopId).toBe('bahia-tortugas');
    expect(invertedPreset.selectedStopIds[0]).toBe('two-harbors-catalina');
    expect(
      invertedPreset.selectedStopIds[invertedPreset.selectedStopIds.length - 1]
    ).toBe('bahia-tortugas');

    // Stale/unknown + reversed + duplicate IDs in computeCustomRoute
    const summary = computeCustomRoute(
      leg1Passage,
      catalog,
      [
        'medano-bay-cabo',
        'deleted-custom-pin-999',
        'ensenada-todos-santos',
        'santa-barbara-harbor',
        'ensenada-todos-santos',
      ],
      { 'ensenada-todos-santos': 2, 'medano-bay-cabo': 3 },
      conditions
    );

    expect(summary.stops.map((s) => s.id)).toEqual([
      'santa-barbara-harbor',
      'ensenada-todos-santos',
      'medano-bay-cabo',
    ]);
    expect(summary.totalNM).toBeGreaterThan(700);
    expect(Number.isFinite(summary.totalNM)).toBe(true);
    expect(Number.isFinite(summary.totalSailHours)).toBe(true);
    for (const hop of summary.hops) {
      expect(hop.distanceNM).toBeGreaterThan(0);
      expect(Number.isFinite(hop.sailHours)).toBe(true);
      expect(Number.isNaN(hop.sailHours)).toBe(false);
    }

    // Fewer than 2 valid stops yields a clean zeroed summary
    const emptySummary = computeCustomRoute(
      leg1Passage,
      catalog,
      ['non-existent-id'],
      {},
      conditions
    );
    expect(emptySummary.hops).toEqual([]);
    expect(emptySummary.totalNM).toBe(0);
    expect(emptySummary.totalSailHours).toBe(0);
    expect(emptySummary.avgSogKts).toBe(0);
  });

  it('guards zero-distance identical coordinates, dead-into-wind (TWA < 38°), and zero-wind calms with finite >= 4.6 kts VMG', () => {
    const leg3Passage = SAILOR_PASSAGES[2]; // has negative currentAssistKts (-0.3)
    const baseConditions = evaluatePassageSeason(leg3Passage, 0);

    const stopA: PlannerAnchorage = {
      id: 'test-stop-a',
      legNumber: 3,
      tier: 'custom',
      kind: 'anchorage',
      name: 'Alpha Cove',
      shortName: 'Alpha',
      lat: 15.0,
      lon: -96.0,
      formattedCoords: "15°00.00'N, 096°00.00'W",
      milepostNM: 10,
      zoneLabel: 'Test',
      country: 'Mexico',
    };
    const stopSameCoords: PlannerAnchorage = {
      ...stopA,
      id: 'test-stop-same',
      name: 'Alpha Inner Bight',
      shortName: 'Alpha Inner',
      milepostNM: 11,
    };
    const stopDueNorth: PlannerAnchorage = {
      ...stopA,
      id: 'test-stop-north',
      name: 'North Cape',
      shortName: 'North Cape',
      lat: 16.0, // ~60 NM due North (bearing 000°T)
      lon: -96.0,
      formattedCoords: "16°00.00'N, 096°00.00'W",
      milepostNM: 70,
    };

    const headwindConditions: EvaluatedPassageConditions = {
      ...baseConditions,
      windDirDeg: 0, // blowing FROM 000°T -> dead into wind on 000°T course (TWA = 0°)
      avgWindKts: 16,
    };

    const summary = computeCustomRoute(
      leg3Passage,
      [stopA, stopSameCoords, stopDueNorth],
      ['test-stop-a', 'test-stop-same', 'test-stop-north'],
      {},
      headwindConditions
    );

    expect(summary.hops).toHaveLength(2);
    // Zero-distance hop
    expect(summary.hops[0].distanceNM).toBe(0);
    expect(summary.hops[0].bearingDeg).toBe(0);
    expect(summary.hops[0].sailHours).toBe(0);
    expect(Number.isNaN(summary.hops[0].sailHours)).toBe(false);

    // Dead-into-wind hop (TWA < 38°) even with negative current (-0.3)
    expect(summary.hops[1].twa).toBeLessThan(38);
    expect(summary.hops[1].sogKts).toBeGreaterThanOrEqual(4.6);
    expect(summary.hops[1].isMotorSailFloor).toBe(true);
    expect(Number.isFinite(summary.hops[1].sailHours)).toBe(true);
    expect(summary.hops[1].sailHours).toBeGreaterThan(0);

    // Zero-wind calm also respects 4.6 kts motoring floor
    const calmSummary = computeCustomRoute(
      leg3Passage,
      [stopA, stopDueNorth],
      ['test-stop-a', 'test-stop-north'],
      {},
      { ...baseConditions, windDirDeg: 90, avgWindKts: 0 }
    );
    expect(calmSummary.hops[0].sogKts).toBeGreaterThanOrEqual(4.6);
    expect(calmSummary.hops[0].isMotorSailFloor).toBe(true);
    expect(Number.isFinite(calmSummary.hops[0].sailHours)).toBe(true);
  });

  it('generates schema-ordered, XML-escaped GPX 1.1 and complete Float Plan text with mandatory disclaimer', () => {
    const leg1Passage = SAILOR_PASSAGES[0];
    const customStop: PlannerAnchorage = {
      id: 'custom-pin-1',
      legNumber: 1,
      tier: 'custom',
      kind: 'anchorage',
      name: 'Ben & Jerry\'s "Secret" <script>alert(1)</script> Cove',
      shortName: 'Secret Cove',
      lat: 29.55,
      lon: -115.42,
      formattedCoords: "29°33.00'N, 115°25.20'W",
      milepostNM: 320,
      zoneLabel: 'Crew Custom Pin',
      country: 'Mexico',
      depthFt: 24,
      shelterQuality: 'Good NW shelter & sand',
    };

    const catalog = getLegAnchorageCatalog(1, [customStop]);
    const conditions = evaluatePassageSeason(
      leg1Passage,
      leg1Passage.plannedMonthIndex
    );
    const summary = computeCustomRoute(
      leg1Passage,
      catalog,
      ['santa-barbara-harbor', 'custom-pin-1', 'medano-bay-cabo'],
      { 'custom-pin-1': 1, 'medano-bay-cabo': 2 },
      conditions,
      new Date('2027-10-28T15:00:00Z')
    );

    const gpx = generateCustomPassageGpx({
      passageTitle: `${leg1Passage.fromName} → ${leg1Passage.toName}`,
      legNumber: 1,
      planTitle: 'Kevin & Jeff <Baja> "Test" Plan',
      summary,
      generatedAt: new Date('2027-10-01T00:00:00Z'),
    });

    expect(gpx).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(gpx).toContain('http://www.topografix.com/GPX/1/1');
    expect(gpx).toContain(MANDATORY_GPX_DISCLAIMER);
    expect(gpx).not.toContain('<script>');
    expect(gpx).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(gpx).toContain('Kevin &amp; Jeff &lt;Baja&gt; &quot;Test&quot; Plan');

    // Strict GPX 1.1 element order: <metadata> -> <wpt> -> <rte> -> <extensions>
    const metaIdx = gpx.indexOf('<metadata>');
    const firstWptIdx = gpx.indexOf('<wpt ');
    const lastWptEndIdx = gpx.lastIndexOf('</wpt>');
    const rteIdx = gpx.indexOf('<rte>');
    const rteEndIdx = gpx.indexOf('</rte>');
    const extIdx = gpx.indexOf('<extensions>');

    expect(metaIdx).toBeGreaterThan(0);
    expect(firstWptIdx).toBeGreaterThan(metaIdx);
    expect(rteIdx).toBeGreaterThan(lastWptEndIdx);
    expect(extIdx).toBeGreaterThan(rteEndIdx);

    // Exact wpt and rtept counts matching route order
    const wptMatches = gpx.match(/<wpt /g) || [];
    const rteptMatches = gpx.match(/<rtept /g) || [];
    expect(wptMatches).toHaveLength(3);
    expect(rteptMatches).toHaveLength(3);

    // Filename sanitization
    expect(getCustomPassageGpxFilename(1, "Kevin's Baja Gunkhole!")).toBe(
      'sur-la-mer-leg-01-kevin-s-baja-gunkhole.gpx'
    );
    expect(getCustomPassageGpxFilename(8)).toBe(
      'sur-la-mer-leg-08-custom-route.gpx'
    );

    // Float Plan text
    const floatPlan = buildFloatPlanText(leg1Passage, summary);
    expect(floatPlan).toContain('S/V Sur La Mer');
    expect(floatPlan).toContain(MANDATORY_GPX_DISCLAIMER);
    expect(floatPlan).toContain('°T');
    expect(floatPlan).toMatch(/\d{2}°\d{2}\.\d{2}'[NS]/);
    expect(floatPlan).toContain('Santa Barbara');
    expect(floatPlan).toContain('Cabo');
  });

  it('declares xmlns:surLaMer, strips XML 1.0 illegal control characters, guards invalid Date, and caps filename slugs <= 64 chars', () => {
    const leg1Passage = SAILOR_PASSAGES[0];
    const controlStop: PlannerAnchorage = {
      id: 'custom-ctrl-pin',
      legNumber: 1,
      tier: 'custom',
      kind: 'anchorage',
      name: 'Control\x00\x07\x08\x0B\x0C\x1FCove',
      shortName: 'Control Cove',
      subtitle: 'Notes\x00with\x1Fcontrols',
      lat: 28.5,
      lon: -115.2,
      formattedCoords: "28°30.00'N, 115°12.00'W",
      milepostNM: 360,
      zoneLabel: 'Crew Custom Pin',
      country: 'Mexico',
      depthFt: 24,
      shelterQuality: 'Calm\x08lee',
    };

    const catalog = getLegAnchorageCatalog(1, [controlStop]);
    const conditions = evaluatePassageSeason(
      leg1Passage,
      leg1Passage.plannedMonthIndex
    );
    const summary = computeCustomRoute(
      leg1Passage,
      catalog,
      ['santa-barbara-harbor', 'custom-ctrl-pin', 'medano-bay-cabo'],
      { 'custom-ctrl-pin': 1 },
      conditions
    );

    const gpx = generateCustomPassageGpx({
      passageTitle: 'Santa Barbara → Cabo',
      legNumber: 1,
      planTitle: 'Null\x00Bell\x07BS\x08VT\x0BFF\x0CUnitSep\x1FPlan <script>alert("x&y")</script> ]]>',
      summary,
      generatedAt: new Date('not-a-valid-date'),
    });

    // Namespace declaration bound for <surLaMer:*> extension elements
    expect(gpx).toContain('xmlns:surLaMer="https://surlamer.voyage/ns/gpx/1"');
    expect(gpx).toContain('<surLaMer:legNumber>1</surLaMer:legNumber>');
    expect(gpx).toContain('<surLaMer:planTitle>');
    // Zero XML 1.0 illegal control characters anywhere in emitted document
    expect(gpx).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/);
    // Valid ISO timestamp fallback even when generatedAt is an invalid Date
    expect(gpx).toMatch(/<time>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z<\/time>/);
    // Long title filename capped cleanly well below 255-byte filesystem limit
    const longFilename = getCustomPassageGpxFilename(1, 'a'.repeat(300));
    expect(longFilename.length).toBeLessThanOrEqual(86);
    expect(longFilename).toBe(`sur-la-mer-leg-01-${'a'.repeat(64)}.gpx`);
  });

  it('keeps Leg 5 gunkhole < 950 NM, Leg 9 gunkhole < 1,450 NM (no Madeira-bypass zigzag), Leg 8 waypoints intact, and zero Light↔Featured duplicates < 0.5 NM on Legs 3–5', () => {
    // Leg 5 gunkhole excludes bonus Swan Islands and stays < 950 NM
    const leg5Catalog = getLegAnchorageCatalog(5);
    const leg5Gunkhole = buildPresetSelection(leg5Catalog, 'gunkhole');
    expect(leg5Gunkhole.selectedStopIds).not.toContain('swan-islands-cisne');
    expect(leg5Gunkhole.selectedStopIds).not.toContain('corn-islands');
    const leg5Summary = computeCustomRoute(
      SAILOR_PASSAGES[4],
      leg5Catalog,
      leg5Gunkhole.selectedStopIds,
      leg5Gunkhole.nightsByStop,
      evaluatePassageSeason(SAILOR_PASSAGES[4], SAILOR_PASSAGES[4].plannedMonthIndex)
    );
    expect(leg5Summary.totalNM).toBeLessThan(950);

    // Leg 9 gunkhole routes via Madeira without Madeira-bypass offshore waypoints (< 1,450 NM)
    const leg9Catalog = getLegAnchorageCatalog(9);
    const leg9Gunkhole = buildPresetSelection(leg9Catalog, 'gunkhole');
    expect(leg9Gunkhole.selectedStopIds).toContain('funchal-madeira-marina');
    expect(leg9Gunkhole.selectedStopIds).not.toContain('leg9-wp-direct-rhumb-west');
    expect(leg9Gunkhole.selectedStopIds).not.toContain('leg9-wp-direct-rhumb-east');
    const leg9Summary = computeCustomRoute(
      SAILOR_PASSAGES[8],
      leg9Catalog,
      leg9Gunkhole.selectedStopIds,
      leg9Gunkhole.nightsByStop,
      evaluatePassageSeason(SAILOR_PASSAGES[8], SAILOR_PASSAGES[8].plannedMonthIndex)
    );
    expect(leg9Summary.totalNM).toBeLessThan(1450);

    // Leg 8 gunkhole retains North Atlantic offshore waypoints
    const leg8Catalog = getLegAnchorageCatalog(8);
    const leg8Gunkhole = buildPresetSelection(leg8Catalog, 'gunkhole');
    expect(leg8Gunkhole.selectedStopIds).toContain('leg8-wp-azores-high-west');
    expect(leg8Gunkhole.selectedStopIds).toContain('leg8-wp-mid-atlantic-ridge');

    // Zero Light↔Featured physical duplicates within < 0.5 NM on Legs 3, 4, and 5
    for (const leg of [3, 4, 5]) {
      const cat = getLegAnchorageCatalog(leg);
      const featured = cat.filter((s) => s.tier === 'featured');
      const light = cat.filter((s) => s.tier === 'light');
      expect(light.length).toBeGreaterThanOrEqual(14);
      for (const l of light) {
        for (const f of featured) {
          const dist = calculateDistanceNM(l.lat, l.lon, f.lat, f.lon);
          expect(
            dist,
            `Leg ${leg} light stop ${l.id} (${l.name}) is ${dist.toFixed(2)} NM from featured ${f.id}`
          ).toBeGreaterThanOrEqual(0.5);
        }
      }
    }

    // Micro-distance hop (< 0.05 NM) consistently reports distanceNM: 0, sogKts: 0, sailHours: 0
    const leg1Passage = SAILOR_PASSAGES[0];
    const microA: PlannerAnchorage = {
      id: 'micro-a',
      legNumber: 1,
      tier: 'custom',
      kind: 'anchorage',
      name: 'Micro A',
      shortName: 'Micro A',
      lat: 34.4,
      lon: -119.69,
      formattedCoords: "34°24.00'N, 119°41.40'W",
      milepostNM: 1,
      zoneLabel: 'Test',
      country: 'USA',
    };
    const microB: PlannerAnchorage = {
      ...microA,
      id: 'micro-b',
      name: 'Micro B',
      shortName: 'Micro B',
      lat: 34.4003, // ~0.018 NM north -> rounds to 0.0 NM
      milepostNM: 2,
    };
    const microSummary = computeCustomRoute(
      leg1Passage,
      [microA, microB],
      ['micro-a', 'micro-b'],
      {},
      evaluatePassageSeason(leg1Passage, leg1Passage.plannedMonthIndex)
    );
    expect(microSummary.hops[0].distanceNM).toBe(0);
    expect(microSummary.hops[0].sogKts).toBe(0);
    expect(microSummary.hops[0].sailHours).toBe(0);
  });

  it('includes Miami — Brickell (Liam & Felicity) as a Special Family Destination on Leg 6 with verified photo and default route inclusion', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const leg6Passage = SAILOR_PASSAGES[5];
    const leg6Catalog = getLegAnchorageCatalog(6);

    const miami = leg6Catalog.find((s) => s.id === 'miami-brickell-liam-felicity');
    expect(miami).toBeDefined();
    expect(miami?.isFamilyDestination).toBe(true);
    expect(miami?.milepostNM).toBe(475);
    expect(miami?.imageUrl).toBe('/images/leg-6/miami-brickell-liam-felicity.jpg');

    const imgDiskPath = path.join(
      process.cwd(),
      'public',
      (miami!.imageUrl || '').replace(/^\//, '')
    );
    expect(fs.existsSync(imgDiskPath)).toBe(true);
    expect(fs.statSync(imgDiskPath).size).toBeGreaterThan(10_000);

    const classic = buildPresetSelection(leg6Catalog, 'classic');
    expect(classic.selectedStopIds).toContain('miami-brickell-liam-felicity');
    expect(classic.nightsByStop['miami-brickell-liam-felicity']).toBe(3);

    const summary = computeCustomRoute(
      leg6Passage,
      leg6Catalog,
      classic.selectedStopIds,
      classic.nightsByStop,
      evaluatePassageSeason(leg6Passage, leg6Passage.plannedMonthIndex)
    );
    const gpx = generateCustomPassageGpx({
      passageTitle: leg6Passage.shortTitle,
      legNumber: 6,
      planTitle: 'Leg 6 via Brickell',
      summary,
    });
    expect(gpx).toContain('Miami — Brickell');
    expect(buildFloatPlanText(leg6Passage, summary)).toContain('Liam & Felicity');
  });
});
