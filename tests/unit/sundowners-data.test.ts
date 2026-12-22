import { describe, it, expect } from 'vitest';
import { CANONICAL_PORTS } from '@/data/ports';
import {
  SUNDOWNER_TIMELINE,
  COCKPIT_ETIQUETTE_RULES,
  READINESS_CHECKLIST,
  OFFSHORE_CLASSIC_DRINKS,
  PORT_SUNDOWNER_PAIRINGS,
  THREE_CRUISER_QUESTIONS,
  evaluateReadinessRank,
  formatGuestBoatCardText,
  resolveValidPortSlug,
} from '@/data/sundowners';

describe('Sundowners Cruising Culture Dataset', () => {
  it('defines 6 evening timeline chapters running from 08:30 VHF Net to 21:00 Cruiser Midnight', () => {
    expect(SUNDOWNER_TIMELINE).toHaveLength(6);
    expect(SUNDOWNER_TIMELINE[0].time).toBe('08:30');
    expect(SUNDOWNER_TIMELINE[SUNDOWNER_TIMELINE.length - 1].time).toBe('21:00');
    for (const step of SUNDOWNER_TIMELINE) {
      expect(step.title.length).toBeGreaterThan(3);
      expect(step.whatsHappening.length).toBeGreaterThan(20);
      expect(step.guestTip.length).toBeGreaterThan(15);
      expect(step.aboardNote.length).toBeGreaterThan(15);
    }
  });

  it('defines 6 cockpit etiquette rules, 5 readiness checks, 4 offshore classics, and 4 cruiser questions', () => {
    expect(COCKPIT_ETIQUETTE_RULES).toHaveLength(6);
    expect(READINESS_CHECKLIST).toHaveLength(5);
    expect(OFFSHORE_CLASSIC_DRINKS).toHaveLength(4);
    expect(THREE_CRUISER_QUESTIONS.length).toBeGreaterThanOrEqual(3);

    for (const drink of OFFSHORE_CLASSIC_DRINKS) {
      expect(drink.name.length).toBeGreaterThan(2);
      expect(drink.zeroProofTwist.length).toBeGreaterThan(5);
    }
  });

  it('has 100% slug parity with CANONICAL_PORTS including zero-proof alternatives and galley nibbles', () => {
    expect(Object.keys(PORT_SUNDOWNER_PAIRINGS)).toHaveLength(CANONICAL_PORTS.length);

    for (const port of CANONICAL_PORTS) {
      const pairing = PORT_SUNDOWNER_PAIRINGS[port.slug];
      expect(pairing, `Missing pairing for ${port.slug}`).toBeDefined();
      expect(pairing.zeroProofAlt.trim().length).toBeGreaterThan(5);
      expect(pairing.galleyNibble.trim().length).toBeGreaterThan(5);
      expect(pairing.cockpitVibe.trim().length).toBeGreaterThan(10);
      expect(['Pacific & Mexico', 'Caribbean & Atlantic', 'Mediterranean']).toContain(pairing.regionGroup);
    }
  });

  it('evaluates pre-dinghy readiness ranks accurately and clamps out-of-range inputs', () => {
    expect(evaluateReadinessRank(0, 5)).toMatchObject({
      rank: 'Shore Lubber',
      percent: 0,
      checked: 0,
      total: 5,
    });
    expect(evaluateReadinessRank(2, 5)).toMatchObject({
      rank: 'Dinghy Rookie',
      percent: 40,
    });
    expect(evaluateReadinessRank(4, 5)).toMatchObject({
      rank: 'Cockpit Regular',
      percent: 80,
    });
    expect(evaluateReadinessRank(5, 5)).toMatchObject({
      rank: 'Certified Sundowner Pro',
      percent: 100,
    });

    // Edge cases: negative, overflow, zero total
    expect(evaluateReadinessRank(-3, 5)).toMatchObject({ checked: 0, percent: 0, rank: 'Shore Lubber' });
    expect(evaluateReadinessRank(99, 5)).toMatchObject({ checked: 5, percent: 100, rank: 'Certified Sundowner Pro' });
    expect(evaluateReadinessRank(1, 0)).toMatchObject({ checked: 0, total: 0, percent: 0, rank: 'Shore Lubber' });
  });

  it('formats a guest boat card cleanly with custom inputs and graceful defaults for blanks', () => {
    const filled = formatGuestBoatCardText({
      guestName: 'Capt. Maya',
      homePort: 'San Diego, CA',
      milestoneSlug: 'exuma-cays',
      favoritePour: 'Goombay Smash (extra lime)',
      nibble: 'Mango Ceviche',
    });

    expect(filled).toContain('Capt. Maya');
    expect(filled).toContain('San Diego, CA');
    expect(filled).toContain('Exuma Cays');
    expect(filled).toContain('Goombay Smash (extra lime)');
    expect(filled).toContain('Mango Ceviche');
    expect(filled).toContain('S/V Sur La Mer');

    const fallback = formatGuestBoatCardText({
      guestName: '   ',
      homePort: '',
      milestoneSlug: 'amalfi-italy',
      favoritePour: '',
      nibble: '  ',
    });

    expect(fallback).toContain('Visiting Crew');
    expect(fallback).toContain('Home Port TBD');
    expect(fallback).toContain('Amalfi Coast');
    expect(fallback).toContain('Sundowner of the Day');
  });

  it('resolves valid canonical port slugs and returns null for invalid or missing params', () => {
    expect(resolveValidPortSlug('bermuda')).toBe('bermuda');
    expect(resolveValidPortSlug('horta-azores')).toBe('horta-azores');
    expect(resolveValidPortSlug('not-a-real-port')).toBeNull();
    expect(resolveValidPortSlug('')).toBeNull();
    expect(resolveValidPortSlug(null)).toBeNull();
    expect(resolveValidPortSlug(undefined)).toBeNull();
  });
});
