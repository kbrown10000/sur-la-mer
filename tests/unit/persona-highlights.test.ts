import { describe, it, expect } from 'vitest';
import {
  PERSONA_PROFILES,
  PERSONA_PROFILE_MAP,
  SEASONAL_HIGHLIGHTS,
} from '@/data/persona-highlights';
import { VOYAGE_PERSONA_IDS } from '@/types/persona-pacing';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';

const MM_DD_REGEX = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

describe('Persona Pacing Catalog & Seasonal Highlights', () => {
  describe('1. Persona Profiles Integrity', () => {
    it('exports all 6 canonical persona profiles matching VOYAGE_PERSONA_IDS', () => {
      expect(PERSONA_PROFILES).toHaveLength(6);
      const ids = PERSONA_PROFILES.map((p) => p.id);
      expect(ids).toEqual([...VOYAGE_PERSONA_IDS]);
      expect(PERSONA_PROFILE_MAP.size).toBe(6);

      for (const id of VOYAGE_PERSONA_IDS) {
        expect(PERSONA_PROFILE_MAP.get(id)?.id).toBe(id);
      }
    });

    it('has complete non-empty metadata, valid hex accent colors, and valid port adjustment keys', () => {
      const validPorts = new Set<string>(CANONICAL_PORT_SLUGS);

      for (const profile of PERSONA_PROFILES) {
        expect(profile.name.trim().length).toBeGreaterThan(0);
        expect(profile.badge.trim().length).toBeGreaterThan(0);
        expect(profile.tagline.trim().length).toBeGreaterThan(10);
        expect(['waves', 'disc', 'sun', 'compass', 'palmtree', 'wifi']).toContain(
          profile.iconKey
        );
        expect(profile.accentHex).toMatch(HEX_COLOR_REGEX);
        expect(Number.isInteger(profile.departureShiftDays)).toBe(true);

        for (const [slug, delta] of Object.entries(profile.legAnchorAdjustments)) {
          expect(validPorts.has(slug)).toBe(true);
          expect(typeof delta).toBe('number');
          expect(Number.isInteger(delta)).toBe(true);
        }
      }
    });
  });

  describe('2. Seasonal Highlights Catalog Integrity', () => {
    it('contains at least 14 curated highlights (16 expected) across all 12 canonical ports', () => {
      expect(SEASONAL_HIGHLIGHTS.length).toBeGreaterThanOrEqual(14);
      expect(SEASONAL_HIGHLIGHTS).toHaveLength(16);

      const coveredPorts = new Set(SEASONAL_HIGHLIGHTS.map((h) => h.portSlug));
      for (const portSlug of CANONICAL_PORT_SLUGS) {
        expect(coveredPorts.has(portSlug)).toBe(true);
      }
    });

    it('has unique IDs, valid portSlugs, valid MM-DD windows, and non-empty personaTags', () => {
      const seenIds = new Set<string>();
      const validPorts = new Set<string>(CANONICAL_PORT_SLUGS);
      const validPersonas = new Set<string>(VOYAGE_PERSONA_IDS);

      for (const highlight of SEASONAL_HIGHLIGHTS) {
        expect(highlight.id.trim().length).toBeGreaterThan(0);
        expect(seenIds.has(highlight.id)).toBe(false);
        seenIds.add(highlight.id);

        expect(validPorts.has(highlight.portSlug)).toBe(true);
        expect(highlight.title.trim().length).toBeGreaterThan(0);
        expect(highlight.regionLabel.trim().length).toBeGreaterThan(0);
        expect(highlight.shortDescription.trim().length).toBeGreaterThan(15);
        expect(highlight.tradeOffNote.trim().length).toBeGreaterThan(10);

        expect(highlight.windowStartMmDd).toMatch(MM_DD_REGEX);
        expect(highlight.windowEndMmDd).toMatch(MM_DD_REGEX);
        expect(highlight.peakStartMmDd).toMatch(MM_DD_REGEX);
        expect(highlight.peakEndMmDd).toMatch(MM_DD_REGEX);

        expect(highlight.personaTags.length).toBeGreaterThan(0);
        for (const tag of highlight.personaTags) {
          expect(validPersonas.has(tag)).toBe(true);
        }
      }
    });

    it('includes the 4 required anchor highlights with exact ports and date windows', () => {
      const byId = new Map(SEASONAL_HIGHLIGHTS.map((h) => [h.id, h]));

      const magBay = byId.get('mag-bay-gray-whale-peak');
      expect(magBay).toBeDefined();
      expect(magBay?.portSlug).toBe('cabo-san-lucas');
      expect(magBay?.peakStartMmDd).toBe('01-15');
      expect(magBay?.peakEndMmDd).toBe('03-15');
      expect(magBay?.windowStartMmDd).toBe('12-15');
      expect(magBay?.windowEndMmDd).toBe('03-31');

      const envision = byId.get('costa-rica-envision-festival');
      expect(envision).toBeDefined();
      expect(envision?.portSlug).toBe('costa-rica');
      expect(envision?.peakStartMmDd).toBe('02-20');
      expect(envision?.peakEndMmDd).toBe('03-05');
      expect(envision?.windowStartMmDd).toBe('02-15');
      expect(envision?.windowEndMmDd).toBe('03-10');
      expect(envision?.personaTags).toContain('techno-festival');
      expect(envision?.personaTags).toContain('yoga-wellness');

      const azores = byId.get('azores-whale-triangle-peak');
      expect(azores).toBeDefined();
      expect(azores?.portSlug).toBe('horta-azores');
      expect(azores?.peakStartMmDd).toBe('05-10');
      expect(azores?.peakEndMmDd).toBe('06-15');
      expect(azores?.windowStartMmDd).toBe('04-15');
      expect(azores?.windowEndMmDd).toBe('06-30');

      const mallorca = byId.get('mallorca-balearic-electronic');
      expect(mallorca).toBeDefined();
      expect(mallorca?.portSlug).toBe('mallorca');
      expect(mallorca?.peakStartMmDd).toBe('06-20');
      expect(mallorca?.peakEndMmDd).toBe('07-31');
      expect(mallorca?.windowStartMmDd).toBe('05-15');
      expect(mallorca?.windowEndMmDd).toBe('08-31');
    });
  });
});
