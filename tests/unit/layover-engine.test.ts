import { describe, it, expect } from 'vitest';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  computeVoyageTimeline,
  proposeLayoverBlocks,
  resolveLayoverResumeDate,
} from '@/lib/layover-engine';
import type {
  CorridorEdge,
  CorridorRef,
  LayoverBlock,
  NavNode,
  VoyageScenario,
} from '@/types/routing';

function makeNode(
  id: string,
  name: string,
  lat: number,
  lon: number,
  isWinterLayoverHub = false
): NavNode {
  return {
    id,
    name,
    shortName: name,
    kind: 'port',
    country: 'Test',
    customsZone: 'US',
    basinId: 'north-atlantic',
    basin: 'north_atlantic',
    waterType: 'ocean',
    lat,
    lon,
    isWinterLayoverHub,
    weatherTarget: { lat, lon, label: name, isInland: false },
  };
}

function makeSimpleEdge(
  id: string,
  fromNodeId: string,
  toNodeId: string,
  distanceNM: number,
  overrides?: Partial<CorridorEdge>
): CorridorEdge {
  return {
    id,
    name: id,
    fromNodeId,
    toNodeId,
    reversible: true,
    sector: 'north-atlantic-westbound',
    style: 'ocean-crossing',
    waterType: 'ocean',
    waypoints: [
      [-60, 20],
      [-64, 32],
    ],
    distanceNM,
    constraints: {
      seasonalGates: [],
      hazardTags: [],
    },
    monthly: [],
    fees: [],
    ...overrides,
  };
}

const SEA_ICE_GATE = {
  gateType: 'sea-ice-icebergs' as const,
  label: 'Gulf of St. Lawrence Sea Ice',
  windows: [
    { startMmDd: '12-01', endMmDd: '05-15', severity: 'BLOCKED' as const, note: 'Winter sea ice' },
    { startMmDd: '05-16', endMmDd: '06-15', severity: 'CAUTION' as const, note: 'Residual spring ice & fog' },
  ],
  authority: 'CCG',
  lastVerifiedYear: 2026,
};

const SLSMC_LOCK_GATE = {
  gateType: 'pleasure-craft-locks' as const,
  label: 'SLSMC Pleasure Craft Locks',
  windows: [
    { startMmDd: '10-19', endMmDd: '05-07', severity: 'BLOCKED' as const, note: 'Closed winter' },
    { startMmDd: '05-08', endMmDd: '05-10', severity: 'CAUTION' as const, note: 'Pre-open' },
    { startMmDd: '05-11', endMmDd: '05-14', severity: 'BLOCKED' as const, note: 'Pre-official closed gap' },
    { startMmDd: '09-08', endMmDd: '10-18', severity: 'CAUTION' as const, note: 'Late season directional days' },
  ],
  authority: 'SLSMC',
  lastVerifiedYear: 2026,
};

const ATLANTIC_HURRICANE_GATE = {
  gateType: 'tropical-cyclone' as const,
  label: 'Atlantic Tropical Cyclone Belt',
  windows: [
    { startMmDd: '06-01', endMmDd: '07-31', severity: 'CAUTION' as const, note: 'Early hurricane season' },
    { startMmDd: '08-01', endMmDd: '10-31', severity: 'BLOCKED' as const, note: 'Peak hurricane season' },
    { startMmDd: '11-01', endMmDd: '11-30', severity: 'CAUTION' as const, note: 'Late hurricane shoulder' },
  ],
  authority: 'NHC',
  lastVerifiedYear: 2026,
};

describe('Multi-Season Layover Engine', () => {
  describe('resolveLayoverResumeDate (max(targetResumeDate, arrive + minStayDays))', () => {
    it('advances across year boundary for winter arrival resuming in May', () => {
      const arrive = new Date('2027-12-10T00:00:00Z');
      const layover: LayoverBlock = {
        nodeId: 'st-martin',
        reason: 'winter-ice-closure',
        minStayDays: 90,
        targetResumeMonthIndex: 4, // May
        targetResumeDay: 15,
        recommendedHarbors: ['St. Martin'],
        note: 'Winter layover',
      };
      const resume = resolveLayoverResumeDate(arrive, layover);
      expect(resume.toISOString().slice(0, 10)).toBe('2028-05-15');
    });

    it('prevents naive year-wrap when arriving just before target date with minStayDays pushing past target', () => {
      const arrive = new Date('2028-05-10T00:00:00Z');
      const layover: LayoverBlock = {
        nodeId: 'miami',
        reason: 'spring-staging',
        minStayDays: 30,
        targetResumeMonthIndex: 4, // May
        targetResumeDay: 15,
        recommendedHarbors: ['Miami'],
        note: 'Spring refit',
      };
      // targetResumeDate = 2028-05-15; minDepartDate = 2028-06-09 -> max = 2028-06-09 (NOT 2029-05-15!)
      const resume = resolveLayoverResumeDate(arrive, layover);
      expect(resume.toISOString().slice(0, 10)).toBe('2028-06-09');
    });

    it('supports Voyage A2 60–75 day spring staging block bypassing 14-night cap', () => {
      const arrive = new Date('2028-03-01T00:00:00Z');
      const layover: LayoverBlock = {
        nodeId: 'miami',
        reason: 'spring-staging',
        minStayDays: 65,
        targetResumeMonthIndex: 4, // May
        targetResumeDay: 15,
        recommendedHarbors: ['Key West', 'Miami'],
        note: 'Spring staging before Gulf Stream northbound push',
      };
      const resume = resolveLayoverResumeDate(arrive, layover);
      expect(resume.toISOString().slice(0, 10)).toBe('2028-05-15');
      const stayDays = (resume.getTime() - arrive.getTime()) / (24 * 3600_000);
      expect(stayDays).toBe(75);
    });

    it('advances same-month-day target to next year only when minDepartDate lands within 24h before anniversary', () => {
      // Same-day non-midnight arrival with 0d / 30d minStay must NOT jump a full year
      expect(
        resolveLayoverResumeDate(new Date('2028-05-15T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'spring-staging',
          minStayDays: 0,
          targetResumeMonthIndex: 4,
          targetResumeDay: 15,
          recommendedHarbors: ['Hub'],
          note: 'Zero-day same-day arrival',
        }).toISOString()
      ).toBe('2028-05-15T18:00:00.000Z');

      expect(
        resolveLayoverResumeDate(new Date('2028-05-15T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'spring-staging',
          minStayDays: 30,
          targetResumeMonthIndex: 4,
          targetResumeDay: 15,
          recommendedHarbors: ['Hub'],
          note: '30-day same-day arrival',
        }).toISOString()
      ).toBe('2028-06-14T18:00:00.000Z');

      expect(
        resolveLayoverResumeDate(new Date('2027-12-31T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'winter-ice-closure',
          minStayDays: 30,
          targetResumeMonthIndex: 11,
          targetResumeDay: 31,
          recommendedHarbors: ['Hub'],
          note: '30-day year-end arrival',
        }).toISOString()
      ).toBe('2028-01-30T18:00:00.000Z');

      // Non-leap-year anniversary (364d minStay from 18:00Z -> 2028-01-09T18:00Z -> snaps to 2028-01-10T00:00Z)
      expect(
        resolveLayoverResumeDate(new Date('2027-01-10T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'winter-ice-closure',
          minStayDays: 364,
          targetResumeMonthIndex: 0,
          targetResumeDay: 10,
          recommendedHarbors: ['Hub'],
          note: 'Non-leap anniversary',
        }).toISOString()
      ).toBe('2028-01-10T00:00:00.000Z');

      // Leap-year anniversary crossing 2028-02-29 (365d minStay from 18:00Z -> 2029-01-09T18:00Z -> snaps to 2029-01-10T00:00Z)
      expect(
        resolveLayoverResumeDate(new Date('2028-01-10T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'winter-ice-closure',
          minStayDays: 365,
          targetResumeMonthIndex: 0,
          targetResumeDay: 10,
          recommendedHarbors: ['Hub'],
          note: 'Leap-year anniversary',
        }).toISOString()
      ).toBe('2029-01-10T00:00:00.000Z');
    });

    it('advances targetYear across waitDays = 366 leap-day, non-leap +1d, and 2-calendar-year boundaries while preserving multi-year stays', () => {
      // 2027-02-28T18:00:00Z -> 2028-02-29T00:00:00.000Z
      expect(
        resolveLayoverResumeDate(new Date('2027-02-28T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'winter-ice-closure',
          minStayDays: 365,
          targetResumeMonthIndex: 1,
          targetResumeDay: 29,
          recommendedHarbors: ['Hub'],
          note: 'Leap-day target',
        }).toISOString()
      ).toBe('2028-02-29T00:00:00.000Z');

      // 2028-02-29T18:00:00Z -> 2029-03-01T00:00:00.000Z
      expect(
        resolveLayoverResumeDate(new Date('2028-02-29T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'winter-ice-closure',
          minStayDays: 365,
          targetResumeMonthIndex: 2,
          targetResumeDay: 1,
          recommendedHarbors: ['Hub'],
          note: 'Leap-day arrival',
        }).toISOString()
      ).toBe('2029-03-01T00:00:00.000Z');

      // 2028-05-14T18:00:00Z -> 2029-05-15T00:00:00.000Z
      expect(
        resolveLayoverResumeDate(new Date('2028-05-14T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'winter-ice-closure',
          minStayDays: 365,
          targetResumeMonthIndex: 4,
          targetResumeDay: 15,
          recommendedHarbors: ['Hub'],
          note: 'SLSMC 366-day deferral',
        }).toISOString()
      ).toBe('2029-05-15T00:00:00.000Z');

      // 2028-12-31T18:00:00Z -> 2030-01-01T00:00:00.000Z (crosses 2 calendar years)
      expect(
        resolveLayoverResumeDate(new Date('2028-12-31T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'winter-ice-closure',
          minStayDays: 365,
          targetResumeMonthIndex: 0,
          targetResumeDay: 1,
          recommendedHarbors: ['Hub'],
          note: 'Two-calendar-year crossing',
        }).toISOString()
      ).toBe('2030-01-01T00:00:00.000Z');

      // Multi-year manual stay (+400d) remains governed by minDepartDate
      expect(
        resolveLayoverResumeDate(new Date('2028-05-14T18:00:00Z'), {
          nodeId: 'hub',
          reason: 'winter-ice-closure',
          minStayDays: 400,
          targetResumeMonthIndex: 4,
          targetResumeDay: 15,
          recommendedHarbors: ['Hub'],
          note: 'Multi-year stay',
        }).toISOString()
      ).toBe('2029-06-18T18:00:00.000Z');
    });
  });

  describe('computeVoyageTimeline & proposeLayoverBlocks across multi-year Voyage C1', () => {
    const nodes = new Map<string, NavNode>([
      ['gibraltar', makeNode('gibraltar', 'Gibraltar', 36.14, -5.35, false)],
      ['las-palmas', makeNode('las-palmas', 'Las Palmas', 28.14, -15.42, false)],
      ['st-lucia', makeNode('st-lucia', 'St. Lucia', 14.07, -60.95, false)],
      ['st-martin', makeNode('st-martin', 'St. Martin', 18.07, -63.08, true)],
      ['bermuda', makeNode('bermuda', 'Bermuda', 32.38, -64.68, false)],
      ['halifax', makeNode('halifax', 'Halifax', 44.65, -63.57, false)],
      ['tadoussac', makeNode('tadoussac', 'Tadoussac', 48.14, -69.72, false)],
      ['montreal', makeNode('montreal', 'Montreal', 45.5, -73.55, false)],
      ['toronto', makeNode('toronto', 'Toronto', 43.64, -79.39, false)],
    ]);

    const edges = new Map<string, CorridorEdge>([
      ['gib-canaries', makeSimpleEdge('gib-canaries', 'gibraltar', 'las-palmas', 700)],
      ['canaries-st-lucia', makeSimpleEdge('canaries-st-lucia', 'las-palmas', 'st-lucia', 2750, {
        constraints: { seasonalGates: [ATLANTIC_HURRICANE_GATE], hazardTags: ['hurricane-belt'] },
      })],
      ['st-lucia-sxm', makeSimpleEdge('st-lucia-sxm', 'st-lucia', 'st-martin', 275)],
      ['sxm-bermuda', makeSimpleEdge('sxm-bermuda', 'st-martin', 'bermuda', 865, {
        constraints: { seasonalGates: [ATLANTIC_HURRICANE_GATE], hazardTags: ['hurricane-belt'] },
      })],
      ['bermuda-halifax', makeSimpleEdge('bermuda-halifax', 'bermuda', 'halifax', 750)],
      ['halifax-tadoussac', makeSimpleEdge('halifax-tadoussac', 'halifax', 'tadoussac', 700, {
        waterType: 'coastal',
        style: 'coastal-with-3day-hops',
        constraints: { seasonalGates: [SEA_ICE_GATE], hazardTags: ['sea-ice', 'icebergs-fog'] },
      })],
      ['tadoussac-montreal', makeSimpleEdge('tadoussac-montreal', 'tadoussac', 'montreal', 250, {
        waterType: 'tidal-estuary',
        style: 'tidal-estuary',
        constraints: { tidalGateRequired: true, seasonalGates: [], hazardTags: ['strong-river-current'] },
      })],
      ['montreal-toronto', makeSimpleEdge('montreal-toronto', 'montreal', 'toronto', 310, {
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        constraints: {
          minControllingDepthFt: 26.5,
          maxFixedAirDraftFt: 116.5,
          lockCount: 7,
          lockTransitHoursEst: 24,
          seasonalGates: [SLSMC_LOCK_GATE],
          hazardTags: ['commercial-shipping'],
        },
      })],
    ]);

    const corridorRefs: CorridorRef[] = [
      { edgeId: 'gib-canaries', direction: 'forward', anchorNightsAtDest: 12 },
      { edgeId: 'canaries-st-lucia', direction: 'forward', anchorNightsAtDest: 7 },
      { edgeId: 'st-lucia-sxm', direction: 'forward', anchorNightsAtDest: 4 },
      { edgeId: 'sxm-bermuda', direction: 'forward', anchorNightsAtDest: 3 },
      { edgeId: 'bermuda-halifax', direction: 'forward', anchorNightsAtDest: 15 },
      { edgeId: 'halifax-tadoussac', direction: 'forward', anchorNightsAtDest: 2 },
      { edgeId: 'tadoussac-montreal', direction: 'forward', anchorNightsAtDest: 1 },
      { edgeId: 'montreal-toronto', direction: 'forward', anchorNightsAtDest: 0 },
    ];

    it('runs Voyage C1 cleanly across 2027–2028 with a St. Martin winter layover resuming May 20', () => {
      const scenario: VoyageScenario = {
        id: 'gibraltar-to-toronto-trades',
        slug: 'gibraltar-to-toronto-trades',
        title: 'Gibraltar to Toronto Trade-Wind Arc',
        tagline: 'Multi-season trade-wind crossing + Seaway',
        vesselProfileId: SUR_LA_MER_ENVELOPE.id,
        originNodeId: 'gibraltar',
        destinationNodeId: 'toronto',
        defaultStartDateIso: '2027-11-15',
        corridorRefs,
        layovers: [
          {
            nodeId: 'st-martin',
            reason: 'winter-ice-closure',
            minStayDays: 120,
            targetResumeMonthIndex: 4, // May
            targetResumeDay: 20,
            recommendedHarbors: ['St. Martin', 'Antigua'],
            note: 'Winter in Caribbean before spring run to Halifax & Seaway',
          },
        ],
        bounds: { lonMin: -82, lonMax: -4, latMin: 12, latMax: 50 },
      };

      const timeline = computeVoyageTimeline(
        scenario,
        edges,
        nodes,
        SUR_LA_MER_ENVELOPE,
        '2027-11-15'
      );

      expect(timeline.spansCalendarYears).toEqual([2027, 2028]);
      expect(timeline.layovers).toHaveLength(1);
      expect(timeline.layovers[0].nodeId).toBe('st-martin');
      expect(timeline.layovers[0].resumeDateIso.slice(0, 10)).toBe('2028-05-20');
      expect(timeline.layovers[0].stayDays).toBeGreaterThan(120);
      expect(timeline.totalLocks).toBe(7);
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('synthesizes an upstream winter layover at st-martin (never bermuda) when layovers are omitted', () => {
      const zeroNightRefs: CorridorRef[] = corridorRefs.map((r) => ({
        ...r,
        anchorNightsAtDest: 0,
      }));

      const proposed = proposeLayoverBlocks(
        zeroNightRefs,
        edges,
        nodes,
        SUR_LA_MER_ENVELOPE,
        '2027-11-15'
      );

      expect(proposed).toHaveLength(1);
      expect(proposed[0].nodeId).toBe('st-martin');
      expect(proposed[0].nodeId).not.toBe('bermuda');

      const scenario: VoyageScenario = {
        id: 'auto-c1',
        slug: 'auto-c1',
        title: 'Auto C1',
        tagline: '',
        vesselProfileId: SUR_LA_MER_ENVELOPE.id,
        originNodeId: 'gibraltar',
        destinationNodeId: 'toronto',
        defaultStartDateIso: '2027-11-15',
        corridorRefs: zeroNightRefs,
        layovers: proposed,
        bounds: { lonMin: -82, lonMax: -4, latMin: 12, latMax: 50 },
      };

      const resolvedTimeline = computeVoyageTimeline(
        scenario,
        edges,
        nodes,
        SUR_LA_MER_ENVELOPE,
        '2027-11-15'
      );

      expect(resolvedTimeline.hasTemporalBlock).toBe(false);
      expect(resolvedTimeline.overallVerdict).not.toBe('BLOCKED');
      expect(resolvedTimeline.spansCalendarYears).toEqual([2027, 2028]);
    });

    it('prevents fractional-day overshoot on non-midnight hub arrival (T18:00:00Z) with a tight 1-day open seasonal gate', () => {
      const tightNodes = new Map<string, NavNode>([
        ['a', makeNode('a', 'Origin A', 25, -80, false)],
        ['hub', makeNode('hub', 'Winter Hub', 27, -79, true)],
        ['dest', makeNode('dest', 'Destination', 28, -78, false)],
      ]);
      const tightEdges = new Map<string, CorridorEdge>([
        // 122.4 NM @ 6.8 kts = exactly 18.0 hrs -> arrives hub at 2028-01-10T18:00:00Z
        ['a-to-hub', makeSimpleEdge('a-to-hub', 'a', 'hub', 122.4)],
        // 68.0 NM @ 6.8 kts = exactly 10.0 hrs -> open ONLY on 05-15 (closed 05-16..05-14)
        [
          'hub-to-dest',
          makeSimpleEdge('hub-to-dest', 'hub', 'dest', 68.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'pleasure-craft-locks',
                  label: 'One-Day Open Window',
                  windows: [
                    {
                      startMmDd: '05-16',
                      endMmDd: '05-14',
                      severity: 'BLOCKED',
                      note: 'Closed all year except May 15',
                    },
                  ],
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
      ]);
      const refs: CorridorRef[] = [
        { edgeId: 'a-to-hub', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'hub-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
      ];

      const proposed = proposeLayoverBlocks(
        refs,
        tightEdges,
        tightNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-01-10T00:00:00Z'
      );

      expect(proposed).toHaveLength(1);
      expect(proposed[0].nodeId).toBe('hub');
      expect(proposed[0].targetResumeMonthIndex).toBe(4);
      expect(proposed[0].targetResumeDay).toBe(15);

      const hubArrival = new Date('2028-01-10T18:00:00Z');
      expect(resolveLayoverResumeDate(hubArrival, proposed[0]).toISOString()).toBe(
        '2028-05-15T00:00:00.000Z'
      );

      const timeline = computeVoyageTimeline(
        {
          id: 'tight-window-check',
          slug: 'tight-window-check',
          title: 'Tight Window Check',
          tagline: '',
          vesselProfileId: SUR_LA_MER_ENVELOPE.id,
          originNodeId: 'a',
          destinationNodeId: 'dest',
          defaultStartDateIso: '2028-01-10T00:00:00Z',
          corridorRefs: refs,
          layovers: proposed,
          bounds: { lonMin: -82, lonMax: -76, latMin: 24, latMax: 30 },
        },
        tightEdges,
        tightNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-01-10T00:00:00Z'
      );

      expect(timeline.layovers[0].arriveDateIso).toBe('2028-01-10T18:00:00.000Z');
      expect(timeline.layovers[0].resumeDateIso).toBe('2028-05-15T00:00:00.000Z');
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('synthesizes and resolves a non-leap-year same-month-day anniversary on non-midnight arrival (2027-01-10T18:00Z -> 2028-01-10T00:00Z)', () => {
      const testNodes = new Map<string, NavNode>([
        ['a', makeNode('a', 'Origin A', 25, -80, false)],
        ['hub', makeNode('hub', 'Winter Hub', 27, -79, true)],
        ['dest', makeNode('dest', 'Destination', 28, -78, false)],
      ]);
      const testEdges = new Map<string, CorridorEdge>([
        // 122.4 NM @ 6.8 kts = 18.0 hrs -> arrives hub at 2027-01-10T18:00:00Z
        ['a-to-hub', makeSimpleEdge('a-to-hub', 'a', 'hub', 122.4)],
        // 408.0 NM @ 6.8 kts = 60.0 hrs (2.5 days), open 01-10..01-12 (closed 01-13..01-09)
        [
          'hub-to-dest',
          makeSimpleEdge('hub-to-dest', 'hub', 'dest', 408.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'pleasure-craft-locks',
                  label: 'Jan 10-12 Open Window',
                  windows: [
                    {
                      startMmDd: '01-13',
                      endMmDd: '01-09',
                      severity: 'BLOCKED',
                      note: 'Closed all year except Jan 10-12',
                    },
                  ],
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
      ]);
      const refs: CorridorRef[] = [
        { edgeId: 'a-to-hub', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'hub-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
      ];

      const proposed = proposeLayoverBlocks(
        refs,
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2027-01-10T00:00:00Z'
      );

      expect(proposed).toHaveLength(1);
      expect(proposed[0].nodeId).toBe('hub');
      expect(proposed[0].minStayDays).toBe(364);
      expect(proposed[0].targetResumeMonthIndex).toBe(0);
      expect(proposed[0].targetResumeDay).toBe(10);

      const timeline = computeVoyageTimeline(
        {
          id: 'non-leap-anniversary-check',
          slug: 'non-leap-anniversary-check',
          title: 'Non-Leap Anniversary Check',
          tagline: '',
          vesselProfileId: SUR_LA_MER_ENVELOPE.id,
          originNodeId: 'a',
          destinationNodeId: 'dest',
          defaultStartDateIso: '2027-01-10T00:00:00Z',
          corridorRefs: refs,
          layovers: proposed,
          bounds: { lonMin: -82, lonMax: -76, latMin: 24, latMax: 30 },
        },
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2027-01-10T00:00:00Z'
      );

      expect(timeline.layovers[0].arriveDateIso).toBe('2027-01-10T18:00:00.000Z');
      expect(timeline.layovers[0].resumeDateIso).toBe('2028-01-10T00:00:00.000Z');
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('reaches leap-year waitDays = 366 across 2028-02-29 for both Jan 10 and Dec 31 anniversaries', () => {
      const testNodes = new Map<string, NavNode>([
        ['a', makeNode('a', 'Origin A', 25, -80, false)],
        ['hub', makeNode('hub', 'Winter Hub', 27, -79, true)],
        ['dest', makeNode('dest', 'Destination', 28, -78, false)],
      ]);

      const cases = [
        {
          startIso: '2028-01-10T00:00:00Z',
          expectedArriveIso: '2028-01-10T18:00:00.000Z',
          expectedResumeIso: '2029-01-10T00:00:00.000Z',
          closedStartMmDd: '01-11',
          closedEndMmDd: '01-09',
        },
        {
          startIso: '2027-12-31T00:00:00Z',
          expectedArriveIso: '2027-12-31T18:00:00.000Z',
          expectedResumeIso: '2028-12-31T00:00:00.000Z',
          closedStartMmDd: '01-01',
          closedEndMmDd: '12-30',
        },
      ];

      for (const tc of cases) {
        const testEdges = new Map<string, CorridorEdge>([
          // 122.4 NM @ 6.8 kts = 18.0 hrs
          ['a-to-hub', makeSimpleEdge('a-to-hub', 'a', 'hub', 122.4)],
          // 68.0 NM @ 6.8 kts = 10.0 hrs -> open ONLY on the arrival calendar day
          [
            'hub-to-dest',
            makeSimpleEdge('hub-to-dest', 'hub', 'dest', 68.0, {
              constraints: {
                seasonalGates: [
                  {
                    gateType: 'pleasure-craft-locks',
                    label: 'Leap Anniversary Single-Day Window',
                    windows: [
                      {
                        startMmDd: tc.closedStartMmDd,
                        endMmDd: tc.closedEndMmDd,
                        severity: 'BLOCKED',
                        note: 'Closed except single anniversary day',
                      },
                    ],
                    authority: 'Test Gate',
                    lastVerifiedYear: 2026,
                  },
                ],
                hazardTags: [],
              },
            }),
          ],
        ]);
        const refs: CorridorRef[] = [
          { edgeId: 'a-to-hub', direction: 'forward', anchorNightsAtDest: 0 },
          { edgeId: 'hub-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
        ];

        const proposed = proposeLayoverBlocks(
          refs,
          testEdges,
          testNodes,
          SUR_LA_MER_ENVELOPE,
          tc.startIso
        );

        expect(proposed).toHaveLength(1);
        expect(proposed[0].nodeId).toBe('hub');
        expect(proposed[0].minStayDays).toBe(365);

        const timeline = computeVoyageTimeline(
          {
            id: `leap-anniversary-${tc.startIso}`,
            slug: 'leap-anniversary',
            title: 'Leap Anniversary Check',
            tagline: '',
            vesselProfileId: SUR_LA_MER_ENVELOPE.id,
            originNodeId: 'a',
            destinationNodeId: 'dest',
            defaultStartDateIso: tc.startIso,
            corridorRefs: refs,
            layovers: proposed,
            bounds: { lonMin: -82, lonMax: -76, latMin: 24, latMax: 30 },
          },
          testEdges,
          testNodes,
          SUR_LA_MER_ENVELOPE,
          tc.startIso
        );

        expect(timeline.layovers[0].arriveDateIso).toBe(tc.expectedArriveIso);
        expect(timeline.layovers[0].resumeDateIso).toBe(tc.expectedResumeIso);
        expect(timeline.hasTemporalBlock).toBe(false);
        expect(timeline.overallVerdict).toBe('PASS');
      }
    });

    it('aligns downstream corridorRefs slice via legIndex when an earlier corridorRef is missing from edgeMap', () => {
      const testNodes = new Map<string, NavNode>([
        ['a', makeNode('a', 'Origin A', 25, -80, false)],
        ['hub', makeNode('hub', 'Winter Hub', 27, -79, true)],
        ['dest', makeNode('dest', 'Destination', 28, -78, false)],
      ]);
      const testEdges = new Map<string, CorridorEdge>([
        // 122.4 NM @ 6.8 kts = 18.0 hrs -> arrives hub at 2028-01-10T18:00:00Z
        ['a-to-hub', makeSimpleEdge('a-to-hub', 'a', 'hub', 122.4)],
        // 68.0 NM @ 6.8 kts = 10.0 hrs -> open ONLY on 05-15 (closed 05-16..05-14)
        [
          'hub-to-dest',
          makeSimpleEdge('hub-to-dest', 'hub', 'dest', 68.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'pleasure-craft-locks',
                  label: 'One-Day Open Window',
                  windows: [
                    {
                      startMmDd: '05-16',
                      endMmDd: '05-14',
                      severity: 'BLOCKED',
                      note: 'Closed all year except May 15',
                    },
                  ],
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
      ]);

      // Pre-hub missing ref shifts timeline.legs indices (k=0) relative to corridorRefs indices (legIndex=1)
      const refsWithGhost: CorridorRef[] = [
        { edgeId: 'ghost-missing-edge', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'a-to-hub', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'hub-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
      ];

      const proposed = proposeLayoverBlocks(
        refsWithGhost,
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-01-10T00:00:00Z'
      );

      expect(proposed).toHaveLength(1);
      expect(proposed[0].nodeId).toBe('hub');
      expect(proposed[0].targetResumeMonthIndex).toBe(4);
      expect(proposed[0].targetResumeDay).toBe(15);

      const timeline = computeVoyageTimeline(
        {
          id: 'missing-pre-hub-edge-check',
          slug: 'missing-pre-hub-edge-check',
          title: 'Missing Pre-Hub Edge Check',
          tagline: '',
          vesselProfileId: SUR_LA_MER_ENVELOPE.id,
          originNodeId: 'a',
          destinationNodeId: 'dest',
          defaultStartDateIso: '2028-01-10T00:00:00Z',
          corridorRefs: refsWithGhost,
          layovers: proposed,
          bounds: { lonMin: -82, lonMax: -76, latMin: 24, latMax: 30 },
        },
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-01-10T00:00:00Z'
      );

      expect(timeline.layovers).toHaveLength(1);
      expect(timeline.layovers[0].resumeDateIso).toBe('2028-05-15T00:00:00.000Z');
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('resolves pure seasonal leap-day gate at waitDays = 366 (2027-02-28T18:00:00Z -> 2028-02-29T00:00:00.000Z)', () => {
      const testNodes = new Map<string, NavNode>([
        ['a', makeNode('a', 'Origin A', 25, -80, false)],
        ['hub', makeNode('hub', 'Winter Hub', 27, -79, true)],
        ['dest', makeNode('dest', 'Destination', 28, -78, false)],
      ]);
      const testEdges = new Map<string, CorridorEdge>([
        // 122.4 NM @ 6.8 kts = 18.0 hrs -> arrives hub at 2027-02-28T18:00:00Z
        ['a-to-hub', makeSimpleEdge('a-to-hub', 'a', 'hub', 122.4)],
        // 68.0 NM @ 6.8 kts = 10.0 hrs -> open ONLY on Feb 29 (03-01..02-28 BLOCKED)
        [
          'hub-to-dest',
          makeSimpleEdge('hub-to-dest', 'hub', 'dest', 68.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'pleasure-craft-locks',
                  label: 'Pure Seasonal Leap-Day Gate',
                  windows: [
                    {
                      startMmDd: '03-01',
                      endMmDd: '02-28',
                      severity: 'BLOCKED',
                      note: 'Closed all non-leap days',
                    },
                  ],
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
      ]);
      const refs: CorridorRef[] = [
        { edgeId: 'a-to-hub', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'hub-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
      ];

      const proposed = proposeLayoverBlocks(
        refs,
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2027-02-28T00:00:00Z'
      );

      expect(proposed).toHaveLength(1);
      expect(proposed[0].nodeId).toBe('hub');
      expect(proposed[0].minStayDays).toBe(365);
      expect(proposed[0].targetResumeMonthIndex).toBe(1);
      expect(proposed[0].targetResumeDay).toBe(29);

      const timeline = computeVoyageTimeline(
        {
          id: 'pure-leap-day-gate-366',
          slug: 'pure-leap-day-gate-366',
          title: 'Pure Leap Day Gate 366',
          tagline: '',
          vesselProfileId: SUR_LA_MER_ENVELOPE.id,
          originNodeId: 'a',
          destinationNodeId: 'dest',
          defaultStartDateIso: '2027-02-28T00:00:00Z',
          corridorRefs: refs,
          layovers: proposed,
          bounds: { lonMin: -82, lonMax: -76, latMin: 24, latMax: 30 },
        },
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2027-02-28T00:00:00Z'
      );

      expect(timeline.layovers[0].arriveDateIso).toBe('2027-02-28T18:00:00.000Z');
      expect(timeline.layovers[0].resumeDateIso).toBe('2028-02-29T00:00:00.000Z');
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('resolves leap-day arrival + specificClosureIso at waitDays = 366 (2028-02-29T18:00:00Z -> 2029-03-01T00:00:00.000Z)', () => {
      const testNodes = new Map<string, NavNode>([
        ['a', makeNode('a', 'Origin A', 25, -80, false)],
        ['hub', makeNode('hub', 'Winter Hub', 27, -79, true)],
        ['dest', makeNode('dest', 'Destination', 28, -78, false)],
      ]);
      const testEdges = new Map<string, CorridorEdge>([
        // 122.4 NM @ 6.8 kts = 18.0 hrs -> arrives hub at 2028-02-29T18:00:00Z
        ['a-to-hub', makeSimpleEdge('a-to-hub', 'a', 'hub', 122.4)],
        // 68.0 NM @ 6.8 kts = 10.0 hrs -> seasonal open 03-01..03-10, but 2028-03-01..2028-03-10 blocked by specificClosureIso
        [
          'hub-to-dest',
          makeSimpleEdge('hub-to-dest', 'hub', 'dest', 68.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'scheduled-closure',
                  label: 'Leap-Day Arrival + Specific Rehab Closure',
                  windows: [
                    {
                      startMmDd: '03-11',
                      endMmDd: '02-28',
                      severity: 'BLOCKED',
                      note: 'Closed outside March 1-10 window',
                    },
                  ],
                  specificClosureIso: {
                    start: '2028-03-01',
                    end: '2028-03-10',
                    severity: 'BLOCKED',
                    note: '2028 scheduled maintenance closure',
                  },
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
      ]);
      const refs: CorridorRef[] = [
        { edgeId: 'a-to-hub', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'hub-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
      ];

      const proposed = proposeLayoverBlocks(
        refs,
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-02-29T00:00:00Z'
      );

      expect(proposed).toHaveLength(1);
      expect(proposed[0].nodeId).toBe('hub');
      expect(proposed[0].minStayDays).toBe(365);
      expect(proposed[0].targetResumeMonthIndex).toBe(2);
      expect(proposed[0].targetResumeDay).toBe(1);

      const timeline = computeVoyageTimeline(
        {
          id: 'leap-day-arrival-366',
          slug: 'leap-day-arrival-366',
          title: 'Leap Day Arrival 366',
          tagline: '',
          vesselProfileId: SUR_LA_MER_ENVELOPE.id,
          originNodeId: 'a',
          destinationNodeId: 'dest',
          defaultStartDateIso: '2028-02-29T00:00:00Z',
          corridorRefs: refs,
          layovers: proposed,
          bounds: { lonMin: -82, lonMax: -76, latMin: 24, latMax: 30 },
        },
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-02-29T00:00:00Z'
      );

      expect(timeline.layovers[0].arriveDateIso).toBe('2028-02-29T18:00:00.000Z');
      expect(timeline.layovers[0].resumeDateIso).toBe('2029-03-01T00:00:00.000Z');
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('resolves SLSMC 05-11..05-14 gap + 2028 summer specificClosureIso at waitDays = 366 (2028-05-14T18:00:00Z -> 2029-05-15T00:00:00.000Z)', () => {
      const testNodes = new Map<string, NavNode>([
        ['a', makeNode('a', 'Origin A', 45.0, -73.0, false)],
        ['hub', makeNode('hub', 'Montreal Hub', 45.5, -73.55, true)],
        ['dest', makeNode('dest', 'Toronto', 43.64, -79.39, false)],
      ]);
      const testEdges = new Map<string, CorridorEdge>([
        // 122.4 NM @ 6.8 kts = 18.0 hrs -> arrives hub at 2028-05-14T18:00:00Z
        ['a-to-hub', makeSimpleEdge('a-to-hub', 'a', 'hub', 122.4)],
        // 68.0 NM @ 6.8 kts = 10.0 hrs -> SLSMC gate + 2028 summer specificClosureIso
        [
          'hub-to-dest',
          makeSimpleEdge('hub-to-dest', 'hub', 'dest', 68.0, {
            waterType: 'inland-canal',
            style: 'canal-lock-transit',
            constraints: {
              seasonalGates: [
                {
                  ...SLSMC_LOCK_GATE,
                  specificClosureIso: {
                    start: '2028-05-15',
                    end: '2028-09-07',
                    severity: 'BLOCKED',
                    note: '2028 summer lock rehabilitation closure',
                  },
                },
              ],
              hazardTags: [],
            },
          }),
        ],
      ]);
      const refs: CorridorRef[] = [
        { edgeId: 'a-to-hub', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'hub-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
      ];

      const proposed = proposeLayoverBlocks(
        refs,
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-05-14T00:00:00Z'
      );

      expect(proposed).toHaveLength(1);
      expect(proposed[0].nodeId).toBe('hub');
      expect(proposed[0].minStayDays).toBe(365);
      expect(proposed[0].targetResumeMonthIndex).toBe(4);
      expect(proposed[0].targetResumeDay).toBe(15);

      const timeline = computeVoyageTimeline(
        {
          id: 'slsmc-summer-rehab-366',
          slug: 'slsmc-summer-rehab-366',
          title: 'SLSMC Summer Rehab 366',
          tagline: '',
          vesselProfileId: SUR_LA_MER_ENVELOPE.id,
          originNodeId: 'a',
          destinationNodeId: 'dest',
          defaultStartDateIso: '2028-05-14T00:00:00Z',
          corridorRefs: refs,
          layovers: proposed,
          bounds: { lonMin: -80, lonMax: -72, latMin: 43, latMax: 46 },
        },
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-05-14T00:00:00Z'
      );

      expect(timeline.layovers[0].arriveDateIso).toBe('2028-05-14T18:00:00.000Z');
      expect(timeline.layovers[0].resumeDateIso).toBe('2029-05-15T00:00:00.000Z');
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('resolves 2-calendar-year crossing at waitDays = 366 (2028-12-31T18:00:00Z -> 2030-01-01T00:00:00.000Z)', () => {
      const testNodes = new Map<string, NavNode>([
        ['a', makeNode('a', 'Origin A', 25, -80, false)],
        ['hub', makeNode('hub', 'Winter Hub', 27, -79, true)],
        ['dest', makeNode('dest', 'Destination', 28, -78, false)],
      ]);
      const testEdges = new Map<string, CorridorEdge>([
        // 122.4 NM @ 6.8 kts = 18.0 hrs -> arrives hub at 2028-12-31T18:00:00Z
        ['a-to-hub', makeSimpleEdge('a-to-hub', 'a', 'hub', 122.4)],
        // 68.0 NM @ 6.8 kts = 10.0 hrs -> open ONLY on Jan 1, with 2029-01-01 closed via specificClosureIso
        [
          'hub-to-dest',
          makeSimpleEdge('hub-to-dest', 'hub', 'dest', 68.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'scheduled-closure',
                  label: 'New Year Single-Day Window + 2029 Closure',
                  windows: [
                    {
                      startMmDd: '01-02',
                      endMmDd: '12-31',
                      severity: 'BLOCKED',
                      note: 'Open only on Jan 1',
                    },
                  ],
                  specificClosureIso: {
                    start: '2029-01-01',
                    end: '2029-01-01',
                    severity: 'BLOCKED',
                    note: '2029 Jan 1 one-off closure',
                  },
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
      ]);
      const refs: CorridorRef[] = [
        { edgeId: 'a-to-hub', direction: 'forward', anchorNightsAtDest: 0 },
        { edgeId: 'hub-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
      ];

      const proposed = proposeLayoverBlocks(
        refs,
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-12-31T00:00:00Z'
      );

      expect(proposed).toHaveLength(1);
      expect(proposed[0].nodeId).toBe('hub');
      expect(proposed[0].minStayDays).toBe(365);
      expect(proposed[0].targetResumeMonthIndex).toBe(0);
      expect(proposed[0].targetResumeDay).toBe(1);

      const timeline = computeVoyageTimeline(
        {
          id: 'two-calendar-year-crossing-366',
          slug: 'two-calendar-year-crossing-366',
          title: 'Two Calendar Year Crossing 366',
          tagline: '',
          vesselProfileId: SUR_LA_MER_ENVELOPE.id,
          originNodeId: 'a',
          destinationNodeId: 'dest',
          defaultStartDateIso: '2028-12-31T00:00:00Z',
          corridorRefs: refs,
          layovers: proposed,
          bounds: { lonMin: -82, lonMax: -76, latMin: 24, latMax: 30 },
        },
        testEdges,
        testNodes,
        SUR_LA_MER_ENVELOPE,
        '2028-12-31T00:00:00Z'
      );

      expect(timeline.layovers[0].arriveDateIso).toBe('2028-12-31T18:00:00.000Z');
      expect(timeline.layovers[0].resumeDateIso).toBe('2030-01-01T00:00:00.000Z');
      expect(timeline.spansCalendarYears).toEqual([2028, 2029, 2030]);
      expect(timeline.hasTemporalBlock).toBe(false);
      expect(timeline.overallVerdict).toBe('PASS');
    });

    it('resolves origin-node hub layover with leading and trailing missing corridorRefs (forward and reverse first edge)', () => {
      const testNodes = new Map<string, NavNode>([
        ['origin-hub', makeNode('origin-hub', 'Origin Winter Hub', 25, -80, true)],
        ['mid', makeNode('mid', 'Mid Waypoint', 35, -75, false)],
        ['dest', makeNode('dest', 'Destination', 43, -79, false)],
      ]);
      const testEdges = new Map<string, CorridorEdge>([
        // Leg 1: open May 1–31 (68 NM @ 6.8 kts = 10 hrs)
        [
          'origin-to-mid',
          makeSimpleEdge('origin-to-mid', 'origin-hub', 'mid', 68.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'sea-ice-icebergs',
                  label: 'May Window Only',
                  windows: [
                    {
                      startMmDd: '06-01',
                      endMmDd: '04-30',
                      severity: 'BLOCKED',
                      note: 'Open only in May',
                    },
                  ],
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
        // Reversed-storage equivalent (from mid -> origin-hub, traversed in reverse)
        [
          'mid-to-origin-rev',
          makeSimpleEdge('mid-to-origin-rev', 'mid', 'origin-hub', 68.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'sea-ice-icebergs',
                  label: 'May Window Only (Reverse)',
                  windows: [
                    {
                      startMmDd: '06-01',
                      endMmDd: '04-30',
                      severity: 'BLOCKED',
                      note: 'Open only in May',
                    },
                  ],
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
        // Leg 2: open May–October (68 NM @ 6.8 kts = 10 hrs)
        [
          'mid-to-dest',
          makeSimpleEdge('mid-to-dest', 'mid', 'dest', 68.0, {
            constraints: {
              seasonalGates: [
                {
                  gateType: 'pleasure-craft-locks',
                  label: 'Summer Lock Season',
                  windows: [
                    {
                      startMmDd: '11-01',
                      endMmDd: '04-30',
                      severity: 'BLOCKED',
                      note: 'Closed Nov-Apr',
                    },
                  ],
                  authority: 'Test Gate',
                  lastVerifiedYear: 2026,
                },
              ],
              hazardTags: [],
            },
          }),
        ],
      ]);

      const refVariants: CorridorRef[][] = [
        [
          { edgeId: 'ghost-leading-edge', direction: 'forward', anchorNightsAtDest: 0 },
          { edgeId: 'origin-to-mid', direction: 'forward', anchorNightsAtDest: 0 },
          { edgeId: 'mid-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
          { edgeId: 'ghost-trailing-edge', direction: 'forward', anchorNightsAtDest: 0 },
        ],
        [
          { edgeId: 'ghost-leading-edge', direction: 'forward', anchorNightsAtDest: 0 },
          { edgeId: 'mid-to-origin-rev', direction: 'reverse', anchorNightsAtDest: 0 },
          { edgeId: 'mid-to-dest', direction: 'forward', anchorNightsAtDest: 0 },
          { edgeId: 'ghost-trailing-edge', direction: 'forward', anchorNightsAtDest: 0 },
        ],
      ];

      for (const refs of refVariants) {
        const proposed = proposeLayoverBlocks(
          refs,
          testEdges,
          testNodes,
          SUR_LA_MER_ENVELOPE,
          '2028-01-10T00:00:00Z'
        );

        expect(proposed).toHaveLength(1);
        expect(proposed[0].nodeId).toBe('origin-hub');
        expect(proposed[0].targetResumeMonthIndex).toBe(4);
        expect(proposed[0].targetResumeDay).toBe(1);

        const timeline = computeVoyageTimeline(
          {
            id: 'leading-missing-origin-hub-check',
            slug: 'leading-missing-origin-hub-check',
            title: 'Leading Missing Origin Hub Check',
            tagline: '',
            vesselProfileId: SUR_LA_MER_ENVELOPE.id,
            originNodeId: 'origin-hub',
            destinationNodeId: 'dest',
            defaultStartDateIso: '2028-01-10T00:00:00Z',
            corridorRefs: refs,
            layovers: proposed,
            bounds: { lonMin: -82, lonMax: -74, latMin: 24, latMax: 45 },
          },
          testEdges,
          testNodes,
          SUR_LA_MER_ENVELOPE,
          '2028-01-10T00:00:00Z'
        );

        expect(timeline.layovers).toHaveLength(1);
        expect(timeline.layovers[0].nodeId).toBe('origin-hub');
        expect(timeline.layovers[0].resumeDateIso).toBe('2028-05-01T00:00:00.000Z');
        expect(timeline.hasTemporalBlock).toBe(false);
        expect(timeline.overallVerdict).toBe('PASS');
      }
    });
  });
});
