import { describe, it, expect } from 'vitest';
import { FLAGSHIP_VOYAGE_SCENARIO } from '@/data/network/flagship-adapter';
import { SEASONAL_HIGHLIGHTS } from '@/data/persona-highlights';
import {
  buildPersonaPacingPlan,
  evaluateHighlightOverlap,
  parsePersonaParam,
} from '@/lib/persona-pacing';
import { VOYAGE_PERSONA_IDS } from '@/types/persona-pacing';

const MAG_BAY_HIGHLIGHT = SEASONAL_HIGHLIGHTS.find(
  (h) => h.id === 'mag-bay-gray-whale-peak'
)!;

describe('Deterministic Persona Pacing & Storm-Gate Engine', () => {
  describe('1. parsePersonaParam', () => {
    it('returns empty array for empty, null, undefined, or whitespace input', () => {
      expect(parsePersonaParam('')).toEqual([]);
      expect(parsePersonaParam(null)).toEqual([]);
      expect(parsePersonaParam(undefined)).toEqual([]);
      expect(parsePersonaParam('   ,  , ')).toEqual([]);
    });

    it('filters bogus IDs, deduplicates, normalizes case/whitespace, and preserves order', () => {
      expect(
        parsePersonaParam('bogus,whale-chaser,whale-chaser,yoga-wellness')
      ).toEqual(['whale-chaser', 'yoga-wellness']);

      expect(
        parsePersonaParam(' TECHNO-FESTIVAL , invalid , Whale-Chaser , techno-festival ')
      ).toEqual(['techno-festival', 'whale-chaser']);
    });
  });

  describe('2. evaluateHighlightOverlap (year-wrapping Dec -> Mar windows)', () => {
    it('detects caught-peak inside a year-wrapping Dec->Mar window across 2027->2028', () => {
      const result = evaluateHighlightOverlap(
        MAG_BAY_HIGHLIGHT,
        '2028-01-10',
        '2028-01-25'
      );
      expect(result.status).toBe('caught-peak');
      expect(result.daysDeltaFromPeak).toBe(0);
    });

    it('detects missed with negative daysDeltaFromPeak when arriving before peak', () => {
      const result = evaluateHighlightOverlap(
        MAG_BAY_HIGHLIGHT,
        '2027-11-04',
        '2027-11-12'
      );
      expect(result.status).toBe('missed');
      expect(result.daysDeltaFromPeak).toBeLessThan(0);
    });

    it('detects caught-shoulder when inside windowStart..windowEnd but outside peak', () => {
      const result = evaluateHighlightOverlap(
        MAG_BAY_HIGHLIGHT,
        '2027-12-20',
        '2028-01-05'
      );
      expect(result.status).toBe('caught-shoulder');
      expect(result.daysDeltaFromPeak).toBeLessThan(0);
    });
  });

  describe('3. buildPersonaPacingPlan — Single & Blended Persona Targets', () => {
    it('whale-chaser catches mag-bay-gray-whale-peak and azores-whale-triangle-peak with zero blocked legs', () => {
      const plan = buildPersonaPacingPlan(['whale-chaser']);

      const magBay = plan.highlights.find(
        (h) => h.highlight.id === 'mag-bay-gray-whale-peak'
      );
      const azores = plan.highlights.find(
        (h) => h.highlight.id === 'azores-whale-triangle-peak'
      );

      expect(magBay?.status).toBe('caught-peak');
      expect(azores?.status).toBe('caught-peak');
      expect(plan.stormSummary.blockedLegs).toHaveLength(0);
    });

    it('techno-festival + yoga-wellness catches costa-rica-envision-festival, misses mag-bay-gray-whale-peak, with zero blocked legs', () => {
      const plan = buildPersonaPacingPlan(['techno-festival', 'yoga-wellness']);

      const envision = plan.highlights.find(
        (h) => h.highlight.id === 'costa-rica-envision-festival'
      );
      const magBay = plan.highlights.find(
        (h) => h.highlight.id === 'mag-bay-gray-whale-peak'
      );

      expect(envision?.status).toBe('caught-peak');
      expect(magBay?.status).toBe('missed');
      expect(plan.stormSummary.blockedLegs).toHaveLength(0);
    });

    it('all 6 single personas and whale-chaser+island-hopper have zero blocked legs and never mutate FLAGSHIP_VOYAGE_SCENARIO', () => {
      const beforeSnapshot = JSON.stringify(FLAGSHIP_VOYAGE_SCENARIO);

      for (const personaId of VOYAGE_PERSONA_IDS) {
        const plan = buildPersonaPacingPlan([personaId]);
        expect(plan.stormSummary.blockedLegs).toHaveLength(0);
      }

      const blendedPlan = buildPersonaPacingPlan([
        'whale-chaser',
        'island-hopper',
      ]);
      expect(blendedPlan.stormSummary.blockedLegs).toHaveLength(0);

      const afterSnapshot = JSON.stringify(FLAGSHIP_VOYAGE_SCENARIO);
      expect(afterSnapshot).toBe(beforeSnapshot);
    });

    it('evaluates terminal amalfi-italy highlight with 45-day summer residency window (not missed for techno-festival)', () => {
      const plan = buildPersonaPacingPlan(['techno-festival']);

      const amalfi = plan.highlights.find(
        (h) => h.highlight.portSlug === 'amalfi-italy'
      );
      expect(amalfi).toBeDefined();
      expect(amalfi?.status).not.toBe('missed');

      // Verify exact 45-day residency span [arrivalDate, arrivalDate + 45d]
      const arriveMs = Date.parse(`${amalfi!.arrivalDateIso}T00:00:00Z`);
      const departMs = Date.parse(`${amalfi!.departureDateIso}T00:00:00Z`);
      expect((departMs - arriveMs) / (24 * 3600_000)).toBe(45);

      // Verify departure port santa-barbara uses [startDate, startDate + 4d]
      const sb = plan.highlights.find(
        (h) => h.highlight.portSlug === 'santa-barbara'
      );
      expect(sb).toBeDefined();
      const sbArriveMs = Date.parse(`${sb!.arrivalDateIso}T00:00:00Z`);
      const sbDepartMs = Date.parse(`${sb!.departureDateIso}T00:00:00Z`);
      expect((sbDepartMs - sbArriveMs) / (24 * 3600_000)).toBe(4);
    });

    it('classifies legPacingDeltas paceTag accurately (go-slow >= 3, go-fast <= -3, else steady)', () => {
      const plan = buildPersonaPacingPlan(['whale-chaser']);

      const cabo = plan.legPacingDeltas.find(
        (d) => d.toNodeId === 'cabo-san-lucas'
      );
      const zihua = plan.legPacingDeltas.find(
        (d) => d.toNodeId === 'zihuatanejo'
      );
      const mallorca = plan.legPacingDeltas.find(
        (d) => d.toNodeId === 'mallorca'
      );

      expect(cabo?.deltaNights).toBeGreaterThanOrEqual(3);
      expect(cabo?.paceTag).toBe('go-slow');
      expect(zihua?.deltaNights).toBeLessThanOrEqual(-3);
      expect(zihua?.paceTag).toBe('go-fast');
      expect(mallorca?.paceTag).toBe('steady');

      for (const delta of plan.legPacingDeltas) {
        if (delta.deltaNights >= 3) {
          expect(delta.paceTag).toBe('go-slow');
        } else if (delta.deltaNights <= -3) {
          expect(delta.paceTag).toBe('go-fast');
        } else {
          expect(delta.paceTag).toBe('steady');
        }
      }
    });

    it('returns unmodified Flagship baseline timeline with all deltaNights === 0 for empty personas', () => {
      const plan = buildPersonaPacingPlan([]);

      expect(plan.selectedPersonas).toEqual([]);
      expect(plan.timeline.startDateIso).toBe(
        plan.baselineTimeline.startDateIso
      );
      expect(plan.timeline.endDateIso).toBe(plan.baselineTimeline.endDateIso);
      expect(plan.timeline.totalElapsedDays).toBe(
        plan.baselineTimeline.totalElapsedDays
      );
      expect(plan.legPacingDeltas.length).toBeGreaterThan(0);

      for (const delta of plan.legPacingDeltas) {
        expect(delta.deltaNights).toBe(0);
        expect(delta.paceTag).toBe('steady');
      }
    });
  });
});
