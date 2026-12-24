import { describe, it, expect } from 'vitest';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import {
  evaluateCorridorFeasibility,
  rollupVerdict,
} from '@/lib/transit-constraints';
import type { CorridorEdge } from '@/types/routing';
import type { VesselEnvelope } from '@/types/yacht';

function makeEdge(overrides: Partial<CorridorEdge>): CorridorEdge {
  return {
    id: 'test-edge',
    name: 'Test Corridor',
    fromNodeId: 'node-a',
    toNodeId: 'node-b',
    reversible: true,
    sector: 'st-lawrence-great-lakes',
    style: 'canal-lock-transit',
    waterType: 'inland-canal',
    waypoints: [
      [-73.5, 45.5],
      [-76.5, 44.2],
    ],
    distanceNM: 165,
    constraints: {
      seasonalGates: [],
      hazardTags: [],
    },
    monthly: [],
    fees: [],
    ...overrides,
  };
}

const SLSMC_2026_GATE = {
  gateType: 'pleasure-craft-locks' as const,
  label: 'SLSMC MLO Pleasure Craft Lock Season',
  windows: [
    { startMmDd: '10-19', endMmDd: '05-07', severity: 'BLOCKED' as const, note: 'Closed to pleasure craft for winter' },
    { startMmDd: '05-08', endMmDd: '05-10', severity: 'CAUTION' as const, note: 'Pre-opening limited weekend lockage' },
    { startMmDd: '05-11', endMmDd: '05-14', severity: 'BLOCKED' as const, note: 'Closed gap between pre-open and official season' },
    { startMmDd: '09-08', endMmDd: '10-18', severity: 'CAUTION' as const, note: 'Late-season directional day limits' },
  ],
  authority: 'SLSMC Pleasure Craft Guide',
  lastVerifiedYear: 2026,
};

describe('TransitConstraints Feasibility Evaluator', () => {
  describe('Verdict rollup precedence & INFO non-downgrade', () => {
    it('follows BLOCKED > CONDITIONAL_MAST_DOWN > CAUTION > PASS and never downgrades PASS on INFO', () => {
      expect(rollupVerdict([])).toBe('PASS');
      expect(rollupVerdict([{ severity: 'INFO' }, { severity: 'INFO' }])).toBe('PASS');
      expect(rollupVerdict([{ severity: 'INFO' }, { severity: 'CAUTION' }])).toBe('CAUTION');
      expect(
        rollupVerdict([{ severity: 'CAUTION' }, { severity: 'CONDITIONAL_MAST_DOWN' }])
      ).toBe('CONDITIONAL_MAST_DOWN');
      expect(
        rollupVerdict([
          { severity: 'INFO' },
          { severity: 'CAUTION' },
          { severity: 'CONDITIONAL_MAST_DOWN' },
          { severity: 'BLOCKED' },
        ])
      ).toBe('BLOCKED');
    });

    it('keeps Panama Canal as PASS while surfacing INFO speed surcharge & inland watermaker advisories', () => {
      const panama = makeEdge({
        id: 'panama-canal',
        name: 'Panama Canal (Original Locks)',
        sector: 'caribbean',
        waterType: 'inland-canal',
        distanceNM: 44,
        constraints: {
          minControllingDepthFt: 39.5,
          maxFixedAirDraftFt: 190,
          maxLoaFt: 125,
          minRequiredMotorSpeedKts: 5.0,
          standardSpeedKts: 8.0,
          lockCount: 3,
          lockTransitHoursEst: 12,
          seasonalGates: [],
          hazardTags: ['commercial-shipping'],
        },
      });

      const res = evaluateCorridorFeasibility(
        panama,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-02-15T00:00:00Z'),
        new Date('2028-02-16T00:00:00Z')
      );

      expect(res.verdict).toBe('PASS');
      expect(res.hasPhysicalBlock).toBe(false);
      expect(res.hasTemporalBlock).toBe(false);
      expect(res.findings.map((f) => f.code)).toContain('STANDARD_SPEED_SURCHARGE');
      expect(res.findings.map((f) => f.code)).toContain('WATERMAKER_INLAND_DISABLED');
      expect(res.findings.every((f) => f.severity === 'INFO')).toBe(true);
    });
  });

  describe('Keel draft, freshwater sinkage margin & disambiguated shoaling', () => {
    it('blocks Chambly (6.5 ft), Trent-Severn (6.0 ft), and Rideau (5.0 ft) as physical DRAFT_BLOCKED', () => {
      for (const [name, depth] of [
        ['Chambly Canal', 6.5],
        ['Trent-Severn Waterway', 6.0],
        ['Rideau Canal', 5.0],
      ] as const) {
        const edge = makeEdge({
          id: name.toLowerCase().replace(/\s+/g, '-'),
          name,
          waterType: 'inland-canal',
          constraints: {
            minControllingDepthFt: depth,
            limitingStructureName: `${name} (${depth} ft)`,
            seasonalGates: [],
            hazardTags: [],
          },
        });
        const res = evaluateCorridorFeasibility(
          edge,
          SUR_LA_MER_ENVELOPE,
          new Date('2028-07-01T00:00:00Z'),
          new Date('2028-07-02T00:00:00Z')
        );
        expect(res.verdict).toBe('BLOCKED');
        expect(res.hasPhysicalBlock).toBe(true);
        expect(res.findings.some((f) => f.code === 'DRAFT_BLOCKED' && f.isPhysicalBlock)).toBe(true);
      }
    });

    it('applies 0.75 ft freshwater/inland sinkage margin vs 0.5 ft coastal margin', () => {
      // 7.08 + 0.75 = 7.83 ft inland vs 7.08 + 0.50 = 7.58 ft coastal -> 7.7 ft depth blocks inland, passes coastal!
      const inlandEdge = makeEdge({
        id: 'freshwater-channel',
        waterType: 'freshwater-lake',
        style: 'freshwater-lake',
        constraints: { minControllingDepthFt: 7.7, seasonalGates: [], hazardTags: [] },
      });
      const coastalEdge = makeEdge({
        id: 'saltwater-channel',
        waterType: 'coastal',
        style: 'coastal-with-3day-hops',
        constraints: { minControllingDepthFt: 7.7, seasonalGates: [], hazardTags: [] },
      });

      const inlandRes = evaluateCorridorFeasibility(
        inlandEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-01T00:00:00Z')
      );
      const coastalRes = evaluateCorridorFeasibility(
        coastalEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-01T00:00:00Z')
      );

      expect(inlandRes.verdict).toBe('BLOCKED');
      expect(inlandRes.findings.some((f) => f.code === 'DRAFT_BLOCKED')).toBe(true);
      expect(coastalRes.verdict).toBe('PASS');
    });

    it('disambiguates DRAFT_SHOAL_BLOCKED (< draftFt) from DRAFT_SHOAL_CAUTION (<= draftFt + 1.0)', () => {
      const shoalBlockedEdge = makeEdge({
        id: 'icw-shoal-blocked',
        waterType: 'coastal',
        style: 'icw-coastal',
        constraints: { shoalingAdvisoryFt: 6.0, seasonalGates: [], hazardTags: ['shoaling'] },
      });
      const shoalCautionEdge = makeEdge({
        id: 'coastal-shoal-caution',
        waterType: 'coastal',
        style: 'coastal-with-3day-hops',
        constraints: { shoalingAdvisoryFt: 7.6, seasonalGates: [], hazardTags: ['shoaling'] },
      });

      const blockedRes = evaluateCorridorFeasibility(
        shoalBlockedEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-05-15T00:00:00Z'),
        new Date('2028-05-16T00:00:00Z')
      );
      const cautionRes = evaluateCorridorFeasibility(
        shoalCautionEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-05-15T00:00:00Z'),
        new Date('2028-05-16T00:00:00Z')
      );

      expect(blockedRes.verdict).toBe('BLOCKED');
      expect(blockedRes.hasPhysicalBlock).toBe(true);
      expect(blockedRes.findings.some((f) => f.code === 'DRAFT_SHOAL_BLOCKED')).toBe(true);

      expect(cautionRes.verdict).toBe('CAUTION');
      expect(cautionRes.hasPhysicalBlock).toBe(false);
      expect(cautionRes.findings.some((f) => f.code === 'DRAFT_SHOAL_CAUTION')).toBe(true);
    });
  });

  describe('Air draft, mast unstepping, Western Erie high-water & explicit unsteppedAirDraftFt guard', () => {
    it('hard-blocks Atlantic ICW (56 ft Julia Tuttle + 6.0 ft shoals) and Okeechobee (49 ft)', () => {
      const icw = makeEdge({
        id: 'miami-to-norfolk-icw',
        name: 'Atlantic ICW',
        waterType: 'coastal',
        style: 'icw-coastal',
        constraints: {
          minControllingDepthFt: 7.0,
          shoalingAdvisoryFt: 6.0,
          maxFixedAirDraftFt: 56,
          limitingStructureName: 'Julia Tuttle Causeway (56 ft)',
          mastUnstepPermitted: false,
          seasonalGates: [],
          hazardTags: ['shoaling'],
        },
      });
      const okeechobee = makeEdge({
        id: 'okeechobee-waterway',
        name: 'Okeechobee Waterway',
        waterType: 'inland-canal',
        constraints: {
          minControllingDepthFt: 6.0,
          maxFixedAirDraftFt: 49,
          limitingStructureName: 'Port Mayaca RR Lift Bridge (49 ft)',
          mastUnstepPermitted: false,
          seasonalGates: [],
          hazardTags: [],
        },
      });

      const icwRes = evaluateCorridorFeasibility(
        icw,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-05-15T00:00:00Z'),
        new Date('2028-05-25T00:00:00Z')
      );
      const okeeRes = evaluateCorridorFeasibility(
        okeechobee,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-05-15T00:00:00Z'),
        new Date('2028-05-17T00:00:00Z')
      );

      expect(icwRes.verdict).toBe('BLOCKED');
      expect(icwRes.hasPhysicalBlock).toBe(true);
      expect(icwRes.findings.map((f) => f.code)).toContain('AIR_DRAFT_BLOCKED');
      expect(icwRes.findings.map((f) => f.code)).toContain('DRAFT_SHOAL_BLOCKED');

      expect(okeeRes.verdict).toBe('BLOCKED');
      expect(okeeRes.hasPhysicalBlock).toBe(true);
      expect(okeeRes.findings.map((f) => f.code)).toContain('AIR_DRAFT_BLOCKED');
    });

    it('marks Eastern Erie/Oswego (21 ft bridges, 14 ft depth) as CONDITIONAL_MAST_DOWN with overhang warning', () => {
      const erieOswego = makeEdge({
        id: 'catskill-to-oswego-erie-oswego',
        name: 'Eastern Erie & Oswego Canals',
        waterType: 'inland-canal',
        constraints: {
          minControllingDepthFt: 14,
          maxFixedAirDraftFt: 21,
          limitingStructureName: 'Eastern Erie / Oswego Fixed Bridges (21 ft)',
          mastUnstepPermitted: true,
          unstepHubNodeIds: ['catskill-albany'],
          restepHubNodeIds: ['oswego-ny'],
          lockCount: 30,
          seasonalGates: [],
          hazardTags: ['lock-overhang-risk'],
        },
      });

      const res = evaluateCorridorFeasibility(
        erieOswego,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-06-01T00:00:00Z'),
        new Date('2028-06-05T00:00:00Z')
      );

      expect(res.verdict).toBe('CONDITIONAL_MAST_DOWN');
      expect(res.hasPhysicalBlock).toBe(false);
      expect(res.mastUnstepRequired).toBe(true);
      expect(res.findings.map((f) => f.code)).toContain('AIR_DRAFT_MAST_UNSTEP_REQUIRED');
      expect(res.findings.map((f) => f.code)).toContain('MAST_FURLING_OVERHANG_WARNING');
      expect(res.findings.map((f) => f.code)).toContain('WATERMAKER_INLAND_DISABLED');
    });

    it('passes Western Erie (15.5 ft nominal, 15.0 ft high-water) as CONDITIONAL_MAST_DOWN + AIR_DRAFT_HIGH_WATER_CAUTION', () => {
      const westernErie = makeEdge({
        id: 'western-erie',
        name: 'Western Erie Canal',
        waterType: 'inland-canal',
        constraints: {
          minControllingDepthFt: 12,
          maxFixedAirDraftFt: 15.5,
          highWaterAirDraftFt: 15.0,
          limitingStructureName: 'Western Erie Low Bridges (15.5 ft / 15.0 ft high water)',
          mastUnstepPermitted: true,
          seasonalGates: [],
          hazardTags: ['lock-overhang-risk'],
        },
      });

      const res = evaluateCorridorFeasibility(
        westernErie,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-06-15T00:00:00Z'),
        new Date('2028-06-18T00:00:00Z')
      );

      expect(res.verdict).toBe('CONDITIONAL_MAST_DOWN');
      expect(res.hasPhysicalBlock).toBe(false);
      expect(res.mastUnstepRequired).toBe(true);
      expect(res.findings.map((f) => f.code)).toContain('AIR_DRAFT_MAST_UNSTEP_REQUIRED');
      expect(res.findings.map((f) => f.code)).toContain('AIR_DRAFT_HIGH_WATER_CAUTION');
      expect(res.findings.map((f) => f.code)).toContain('MAST_FURLING_OVERHANG_WARNING');
    });

    it('fails closed to AIR_DRAFT_BLOCKED when mastUnsteppable is true but unsteppedAirDraftFt is undefined', () => {
      const vesselMissingUnstepped: VesselEnvelope = {
        ...SUR_LA_MER_ENVELOPE,
        mastUnsteppable: true,
        unsteppedAirDraftFt: undefined,
      };
      const erie = makeEdge({
        id: 'erie-unstep-missing',
        waterType: 'inland-canal',
        constraints: {
          minControllingDepthFt: 14,
          maxFixedAirDraftFt: 21,
          mastUnstepPermitted: true,
          seasonalGates: [],
          hazardTags: [],
        },
      });

      const res = evaluateCorridorFeasibility(
        erie,
        vesselMissingUnstepped,
        new Date('2028-06-15T00:00:00Z'),
        new Date('2028-06-17T00:00:00Z')
      );

      expect(res.verdict).toBe('BLOCKED');
      expect(res.hasPhysicalBlock).toBe(true);
      expect(res.findings.some((f) => f.code === 'AIR_DRAFT_BLOCKED')).toBe(true);
    });
  });

  describe('4-Gate Seasonal Calendar (wrap-safe, SLSMC May 11–14 gap, leap year 2028-02-29, ISO closures)', () => {
    const seawayEdge = makeEdge({
      id: 'montreal-to-kingston-seaway',
      name: 'St. Lawrence Seaway (MLO 7 Locks)',
      waterType: 'inland-canal',
      constraints: {
        minControllingDepthFt: 26.5,
        maxFixedAirDraftFt: 116.5,
        lockCount: 7,
        seasonalGates: [SLSMC_2026_GATE],
        hazardTags: ['commercial-shipping', 'strong-river-current'],
      },
    });

    it('blocks SLSMC on April 15, May 12 (May 11–14 closed gap), and October 25; passes June 20; cautions Pre-Open/Late Season', () => {
      for (const closedIso of ['2028-04-15', '2028-05-12', '2028-10-25']) {
        const d = new Date(`${closedIso}T00:00:00Z`);
        const res = evaluateCorridorFeasibility(seawayEdge, SUR_LA_MER_ENVELOPE, d, d);
        expect(res.verdict).toBe('BLOCKED');
        expect(res.hasPhysicalBlock).toBe(false);
        expect(res.hasTemporalBlock).toBe(true);
        expect(res.findings.some((f) => f.code === 'LOCK_SEASON_CLOSED')).toBe(true);
      }

      // Pre-Open May 9 -> CAUTION
      const preOpen = evaluateCorridorFeasibility(
        seawayEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-05-09T00:00:00Z'),
        new Date('2028-05-09T00:00:00Z')
      );
      expect(preOpen.verdict).toBe('CAUTION');
      expect(preOpen.hasTemporalBlock).toBe(false);

      // Official summer window June 20 -> PASS (WATERMAKER_INLAND_DISABLED is INFO only)
      const summer = evaluateCorridorFeasibility(
        seawayEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-06-20T00:00:00Z'),
        new Date('2028-06-22T00:00:00Z')
      );
      expect(summer.verdict).toBe('PASS');
      expect(summer.findings.some((f) => f.code === 'WATERMAKER_INLAND_DISABLED' && f.severity === 'INFO')).toBe(true);

      // Late season Sep 20 -> CAUTION
      const lateSeason = evaluateCorridorFeasibility(
        seawayEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-09-20T00:00:00Z'),
        new Date('2028-09-21T00:00:00Z')
      );
      expect(lateSeason.verdict).toBe('CAUTION');
    });

    it('evaluates year-wrapping Dec 31 -> Jan 1 and leap day 2028-02-29 safely', () => {
      const iceEdge = makeEdge({
        id: 'cabot-to-tadoussac',
        name: 'Cabot Strait to Tadoussac',
        waterType: 'tidal-estuary',
        style: 'tidal-estuary',
        constraints: {
          seasonalGates: [
            {
              gateType: 'sea-ice-icebergs',
              label: 'Gulf of St. Lawrence Sea Ice',
              windows: [
                { startMmDd: '12-01', endMmDd: '05-15', severity: 'BLOCKED', note: 'Sea ice & unlit winter spars' },
                { startMmDd: '05-16', endMmDd: '06-15', severity: 'CAUTION', note: 'Residual Anticosti ice & fog' },
              ],
              authority: 'CCG Ice Navigation',
              lastVerifiedYear: 2026,
            },
          ],
          hazardTags: ['sea-ice', 'icebergs-fog'],
        },
      });

      const yearWrap = evaluateCorridorFeasibility(
        iceEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2027-12-29T00:00:00Z'),
        new Date('2028-01-03T00:00:00Z')
      );
      expect(yearWrap.verdict).toBe('BLOCKED');
      expect(yearWrap.hasTemporalBlock).toBe(true);
      expect(yearWrap.findings.some((f) => f.code === 'SEA_ICE_CLOSED')).toBe(true);

      // Leap year 2028-02-29 inside 02-25..03-02 window
      const leapEdge = makeEdge({
        id: 'leap-test',
        waterType: 'ocean',
        style: 'ocean-crossing',
        constraints: {
          seasonalGates: [
            {
              gateType: 'scheduled-closure',
              label: 'Late February Maintenance Window',
              windows: [
                { startMmDd: '02-28', endMmDd: '03-01', severity: 'BLOCKED', note: 'Leap-day boundary closure' },
              ],
              authority: 'Test Authority',
              lastVerifiedYear: 2026,
            },
          ],
          hazardTags: [],
        },
      });
      const leapDay = evaluateCorridorFeasibility(
        leapEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-02-29T00:00:00Z'),
        new Date('2028-02-29T00:00:00Z')
      );
      expect(leapDay.verdict).toBe('BLOCKED');
      expect(leapDay.findings.some((f) => f.code === 'SCHEDULED_CLOSURE')).toBe(true);
    });

    it('enforces exact specificClosureIso (e.g., USACE Notice 2026-020) and skips seasonal gates when skipSeasonalGates is true', () => {
      const scheduledEdge = makeEdge({
        id: 'usace-closure-edge',
        waterType: 'inland-canal',
        constraints: {
          minControllingDepthFt: 14,
          maxFixedAirDraftFt: 100,
          seasonalGates: [
            {
              gateType: 'scheduled-closure',
              label: 'USACE Notice 2026-020 Lock Maintenance',
              windows: [],
              specificClosureIso: {
                start: '2027-03-01',
                end: '2027-06-30',
                severity: 'BLOCKED',
                note: 'Ortona & W.P. Franklin Lock maintenance closure',
              },
              authority: 'USACE Jacksonville',
              lastVerifiedYear: 2026,
            },
          ],
          hazardTags: [],
        },
      });

      const duringClosure = evaluateCorridorFeasibility(
        scheduledEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2027-04-10T00:00:00Z'),
        new Date('2027-04-12T00:00:00Z')
      );
      expect(duringClosure.verdict).toBe('BLOCKED');
      expect(duringClosure.hasTemporalBlock).toBe(true);
      expect(duringClosure.findings.some((f) => f.code === 'SCHEDULED_CLOSURE')).toBe(true);

      const skipped = evaluateCorridorFeasibility(
        scheduledEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2027-04-10T00:00:00Z'),
        new Date('2027-04-12T00:00:00Z'),
        { skipSeasonalGates: true }
      );
      expect(skipped.verdict).toBe('PASS');
      expect(skipped.hasTemporalBlock).toBe(false);
    });

    it('enforces LOA, beam, and minimum motor speed physical hard blocks', () => {
      const tightLock = makeEdge({
        id: 'tight-lock',
        waterType: 'inland-canal',
        constraints: {
          maxLoaFt: 45,
          maxBeamFt: 12,
          minRequiredMotorSpeedKts: 8.0,
          seasonalGates: [],
          hazardTags: [],
        },
      });
      const res = evaluateCorridorFeasibility(
        tightLock,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-01T00:00:00Z')
      );
      expect(res.verdict).toBe('BLOCKED');
      expect(res.hasPhysicalBlock).toBe(true);
      expect(res.findings.map((f) => f.code)).toContain('BEAM_OR_LOA_BLOCKED');
      expect(res.findings.map((f) => f.code)).toContain('MIN_SPEED_BLOCKED');
    });
  });

  describe('Iteration 2 hardening & contract regressions', () => {
    it('classifies waterType: tidal-estuary as motor-dominated regardless of style and never fabricates a 1.5 kt SOG floor', () => {
      const estuaryPeakEbb = makeEdge({
        id: 'tadoussac-peak-ebb-coastal-style',
        name: 'Tadoussac Peak Ebb Estuary',
        waterType: 'tidal-estuary',
        style: 'coastal-with-3day-hops',
        distanceNM: 110,
        waypoints: [
          [-71.2, 46.0],
          [-73.5, 46.0],
        ],
        currentVector: { uKts: 7.5, vKts: 0, label: 'Tadoussac Peak Ebb' },
        constraints: {
          tidalGateRequired: true,
          seasonalGates: [],
          hazardTags: ['strong-river-current'],
        },
      });

      const res = evaluateCorridorFeasibility(
        estuaryPeakEbb,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-02T00:00:00Z')
      );

      expect(res.verdict).toBe('BLOCKED');
      expect(res.hasPhysicalBlock).toBe(false);
      expect(res.hasTemporalBlock).toBe(false);
      expect(res.effectiveFuelRangeNM).toBe(0);
      expect(res.estimatedTransitHours).toBe(0);
      expect(res.findings.map((f) => f.code)).toContain('CURRENT_EXCEEDS_HULL_SPEED');
      expect(res.findings.filter((f) => f.code === 'TIDAL_GATE_REQUIRED')).toHaveLength(1);

      // Even with skipSeasonalGates: true, hasTemporalBlock must remain false
      const skipped = evaluateCorridorFeasibility(
        estuaryPeakEbb,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-02T00:00:00Z'),
        { skipSeasonalGates: true }
      );
      expect(skipped.hasTemporalBlock).toBe(false);
      expect(skipped.verdict).toBe('BLOCKED');
      expect(skipped.estimatedTransitHours).toBe(0);

      // Non-motor-dominated coastal edge with excessive opposing current must also block with 0 NM / 0 hrs
      const coastalExtremeEbb = makeEdge({
        id: 'coastal-extreme-ebb',
        name: 'Extreme Tidal Race',
        waterType: 'coastal',
        style: 'coastal-with-3day-hops',
        distanceNM: 60,
        waypoints: [
          [-71.0, 46.0],
          [-72.0, 46.0],
        ],
        currentVector: { uKts: 7.5, vKts: 0, label: 'Extreme Ebb' },
        constraints: { seasonalGates: [], hazardTags: [] },
      });
      const coastalRes = evaluateCorridorFeasibility(
        coastalExtremeEbb,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-02T00:00:00Z')
      );
      expect(coastalRes.verdict).toBe('BLOCKED');
      expect(coastalRes.hasTemporalBlock).toBe(false);
      expect(coastalRes.effectiveFuelRangeNM).toBe(0);
      expect(coastalRes.estimatedTransitHours).toBe(0);
      expect(coastalRes.findings.map((f) => f.code)).toContain('CURRENT_EXCEEDS_HULL_SPEED');
    });

    it('keeps refuelable 760 NM Welland Canal as PASS with INFO FUEL_RANGE_EXCEEDED while unrefuelable 415 NM river evaluates as CAUTION', () => {
      const wellandRefuelable = makeEdge({
        id: 'welland-to-chicago',
        name: 'Welland Canal & Upper Great Lakes',
        waterType: 'inland-canal',
        style: 'canal-lock-transit',
        distanceNM: 760,
        intermediateFuelStops: ['Port Colborne', 'Detroit', 'Mackinac Island'],
        constraints: {
          minControllingDepthFt: 26.5,
          maxFixedAirDraftFt: 116.5,
          lockCount: 8,
          lockTransitHoursEst: 12,
          seasonalGates: [],
          hazardTags: [],
        },
      });
      const wellandRes = evaluateCorridorFeasibility(
        wellandRefuelable,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-10T00:00:00Z'),
        new Date('2028-07-15T00:00:00Z')
      );
      expect(wellandRes.verdict).toBe('PASS');
      const wellandFuelFinding = wellandRes.findings.find(
        (f) => f.code === 'FUEL_RANGE_EXCEEDED'
      );
      expect(wellandFuelFinding).toBeDefined();
      expect(wellandFuelFinding?.severity).toBe('INFO');

      const unrefuelableRiver = makeEdge({
        id: 'st-lawrence-unrefuelable',
        name: 'St. Lawrence Unrefuelable Reach',
        waterType: 'inland-river',
        style: 'inland-river',
        distanceNM: 415,
        waypoints: [
          [-71.2, 46.0],
          [-76.5, 46.0],
        ],
        currentVector: { uKts: 2.8, vKts: 0, label: 'St. Lawrence Outflow' },
        constraints: {
          minControllingDepthFt: 27,
          maxFixedAirDraftFt: 116.5,
          seasonalGates: [],
          hazardTags: ['strong-river-current'],
        },
      });
      const riverRes = evaluateCorridorFeasibility(
        unrefuelableRiver,
        SUR_LA_MER_ENVELOPE,
        new Date('2028-07-10T00:00:00Z'),
        new Date('2028-07-15T00:00:00Z')
      );
      expect(riverRes.verdict).toBe('CAUTION');
      const riverFuelFinding = riverRes.findings.find(
        (f) => f.code === 'FUEL_RANGE_EXCEEDED'
      );
      expect(riverFuelFinding).toBeDefined();
      expect(riverFuelFinding?.severity).toBe('CAUTION');
    });

    it('handles IEEE-754 shoaling boundary (draftFt 7.06 vs shoalingAdvisoryFt 8.06) cleanly', () => {
      const vessel706: VesselEnvelope = {
        ...SUR_LA_MER_ENVELOPE,
        draftFt: 7.06,
      };
      const edge = makeEdge({
        id: 'ieee-shoal-boundary',
        waterType: 'coastal',
        style: 'coastal-with-3day-hops',
        constraints: {
          shoalingAdvisoryFt: 8.06,
          seasonalGates: [],
          hazardTags: ['shoaling'],
        },
      });
      const res = evaluateCorridorFeasibility(
        edge,
        vessel706,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-02T00:00:00Z')
      );
      expect(res.verdict).toBe('CAUTION');
      expect(res.findings.some((f) => f.code === 'DRAFT_SHOAL_CAUTION')).toBe(true);
    });

    it('emits AIR_DRAFT_HIGH_WATER_CAUTION symmetrically on mast-up pass path for low-profile vessels', () => {
      const lowProfileVessel: VesselEnvelope = {
        ...SUR_LA_MER_ENVELOPE,
        name: 'Low-Profile Cruiser',
        airDraftFt: 13.0,
        mastheadMarginFt: 1.5,
        operationalAirDraftFt: 14.5,
      };
      const westernErie = makeEdge({
        id: 'western-erie-mast-up',
        name: 'Western Erie Canal',
        waterType: 'inland-canal',
        constraints: {
          minControllingDepthFt: 12,
          maxFixedAirDraftFt: 15.5,
          highWaterAirDraftFt: 15.0,
          limitingStructureName: 'Western Erie Low Bridges (15.5 ft / 15.0 ft high water)',
          mastUnstepPermitted: true,
          seasonalGates: [],
          hazardTags: [],
        },
      });
      // requiredClearanceFt = 13.0 + 1.5 + 0.5 = 15.0 <= 15.5 (clears mast-up) AND >= 15.0 (high-water limit)
      const res = evaluateCorridorFeasibility(
        westernErie,
        lowProfileVessel,
        new Date('2028-07-01T00:00:00Z'),
        new Date('2028-07-02T00:00:00Z')
      );
      expect(res.verdict).toBe('CAUTION');
      expect(res.mastUnstepRequired).toBe(false);
      expect(res.findings.some((f) => f.code === 'AIR_DRAFT_HIGH_WATER_CAUTION')).toBe(true);
    });

    it('normalizes full-ISO specificClosureIso timestamps on opening day and handles inverted [endDate, startDate] ranges', () => {
      const fullIsoClosureEdge = makeEdge({
        id: 'full-iso-closure',
        waterType: 'inland-canal',
        constraints: {
          seasonalGates: [
            {
              gateType: 'scheduled-closure',
              label: 'USACE Full ISO Lock Maintenance',
              windows: [],
              specificClosureIso: {
                start: '2027-01-04T00:00:00Z',
                end: '2027-04-30T23:59:59Z',
                severity: 'BLOCKED',
                note: 'Lock dewatering closure',
              },
              authority: 'USACE',
              lastVerifiedYear: 2026,
            },
          ],
          hazardTags: [],
        },
      });

      const openingDay = evaluateCorridorFeasibility(
        fullIsoClosureEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2027-01-04T12:00:00Z'),
        new Date('2027-01-04T18:00:00Z')
      );
      expect(openingDay.verdict).toBe('BLOCKED');
      expect(openingDay.hasTemporalBlock).toBe(true);
      expect(openingDay.findings.some((f) => f.code === 'SCHEDULED_CLOSURE')).toBe(true);

      // Inverted [endDate, startDate] spanning into the closure window
      const invertedRange = evaluateCorridorFeasibility(
        fullIsoClosureEdge,
        SUR_LA_MER_ENVELOPE,
        new Date('2027-01-06T00:00:00Z'),
        new Date('2027-01-02T00:00:00Z')
      );
      expect(invertedRange.verdict).toBe('BLOCKED');
      expect(invertedRange.hasTemporalBlock).toBe(true);
      expect(invertedRange.findings.some((f) => f.code === 'SCHEDULED_CLOSURE')).toBe(true);
    });
  });
});
