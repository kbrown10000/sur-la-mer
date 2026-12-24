import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import { CANONICAL_PORTS } from '@/data/ports';
import { OceanBasin, hasOnSiteStay } from '@/types/hubs';
import {
  MILESTONE_TRAVEL_HUBS,
  SECURE_MARINA_HUBS,
  getBonusLegMarinas,
  getMarinaById,
  getMarinasForMilestone,
  getMilestoneTravelHub,
  getPortBasin,
} from '@/data/airports-and-marinas';
import AirportsAndMarinasGuide, {
  filterBonusMarinas,
  filterMilestoneHubs,
  normalizeText,
} from '@/components/ports/AirportsAndMarinasGuide';

const IATA_REGEX = /^[A-Z]{3}$/;
const HTTPS_URL_REGEX = /^https:\/\/.+/;
const EMOJI_AND_DINGBAT_REGEX =
  /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}]/u;

const EXPECTED_BASINS: OceanBasin[] = [
  'pacific',
  'caribbean',
  'atlantic',
  'mediterranean',
];

function expectedBasinForPortId(portId: number): OceanBasin {
  if (portId <= 3) return 'pacific';
  if (portId <= 6) return 'caribbean';
  if (portId <= 8) return 'atlantic';
  return 'mediterranean';
}

function extractRenderedCardIds(html: string, prefix: 'milestone-hub-card-' | 'bonus-marina-card-'): string[] {
  const regex = new RegExp(`data-testid="${prefix}([^"]+)"`, 'g');
  return Array.from(html.matchAll(regex), (match) => match[1]);
}

describe('Airports & Secure Leave-the-Boat Marinas Dataset', () => {
  it('provides exact 1:1 milestone coverage across all 12 canonical ports', () => {
    const hubSlugs = Object.keys(MILESTONE_TRAVEL_HUBS);
    expect(hubSlugs).toHaveLength(CANONICAL_PORT_SLUGS.length);
    expect(hubSlugs).toEqual([...CANONICAL_PORT_SLUGS]);

    for (const port of CANONICAL_PORTS) {
      const hub = getMilestoneTravelHub(port.slug);
      expect(hub).toBeDefined();
      expect(hub.portSlug).toBe(port.slug);
      expect(hub.basin).toBe(expectedBasinForPortId(port.id));
      expect(getPortBasin(port.slug)).toBe(expectedBasinForPortId(port.id));
      expect(hub.flightFromCa.trim().length).toBeGreaterThan(0);
      expect(hub.flightFromUsEast.trim().length).toBeGreaterThan(0);
      expect(hub.leaveBoatVerdict.trim().length).toBeGreaterThan(0);
    }
  });

  it('contains all 25 unique vetted marinas with complete referential integrity and zero orphans', () => {
    expect(SECURE_MARINA_HUBS).toHaveLength(25);

    const uniqueIds = new Set(SECURE_MARINA_HUBS.map((m) => m.id));
    expect(uniqueIds.size).toBe(SECURE_MARINA_HUBS.length);

    const referencedIds = new Set<string>();

    for (const slug of CANONICAL_PORT_SLUGS) {
      const hub = getMilestoneTravelHub(slug);
      const primary = getMarinaById(hub.primaryMarinaId);
      expect(primary).toBeDefined();
      referencedIds.add(hub.primaryMarinaId);

      const resolved = getMarinasForMilestone(slug);
      expect(resolved.primary.id).toBe(hub.primaryMarinaId);

      for (const altId of hub.alternateMarinaIds ?? []) {
        const alt = getMarinaById(altId);
        expect(alt).toBeDefined();
        referencedIds.add(altId);
      }

      expect(resolved.alternates).toHaveLength(hub.alternateMarinaIds?.length ?? 0);
    }

    for (const marina of SECURE_MARINA_HUBS) {
      expect(referencedIds.has(marina.id)).toBe(true);
      expect(marina.relatedPortSlugs.length).toBeGreaterThan(0);
      for (const relatedSlug of marina.relatedPortSlugs) {
        expect(CANONICAL_PORT_SLUGS).toContain(relatedSlug);
      }
    }
  });

  it('returns undefined from getMarinaById for Object.prototype keys and unknown IDs', () => {
    for (const key of ['toString', 'constructor', 'valueOf', 'hasOwnProperty', '__proto__', '']) {
      expect(getMarinaById(key)).toBeUndefined();
    }
  });

  it('exposes the exact 5 bonus en-route leg-detour marinas with basin filtering', () => {
    const allBonus = getBonusLegMarinas();
    expect(allBonus).toHaveLength(5);
    expect(allBonus.map((m) => m.id)).toEqual([
      'hotel-coral-ensenada',
      'marina-costabaja-la-paz',
      'paradise-village-pv',
      'grand-isla-navidad',
      'marina-ponta-delgada',
    ]);

    expect(getBonusLegMarinas('all')).toHaveLength(5);
    expect(getBonusLegMarinas('pacific')).toHaveLength(4);
    expect(getBonusLegMarinas('atlantic')).toHaveLength(1);
    expect(getBonusLegMarinas('caribbean')).toHaveLength(0);
    expect(getBonusLegMarinas('mediterranean')).toHaveLength(0);
  });

  it('guarantees S/V Sur La Mer vessel clearance (7.0 ft draft / 49.1 ft LOA) and security notes on every marina', () => {
    for (const marina of SECURE_MARINA_HUBS) {
      expect(marina.maxDraftFt).toBeGreaterThanOrEqual(8);
      expect(marina.maxLoaFt).toBeGreaterThanOrEqual(50);
      expect(marina.securityHighlights.length).toBeGreaterThanOrEqual(2);
      expect(marina.skipperNote.trim().length).toBeGreaterThan(10);
    }
  });

  it('validates all IATA airport codes, US Preclearance flags, attached stays, and HTTPS marina URLs', () => {
    for (const slug of CANONICAL_PORT_SLUGS) {
      const hub = getMilestoneTravelHub(slug);
      expect(hub.primaryAirport.code).toMatch(IATA_REGEX);
      expect(hub.primaryAirport.name.trim().length).toBeGreaterThan(0);
      expect(hub.primaryAirport.transferDuration.trim().length).toBeGreaterThan(0);
      expect(hub.primaryAirport.transferNote.trim().length).toBeGreaterThan(0);

      if (hub.backupAirport) {
        expect(hub.backupAirport.code).toMatch(IATA_REGEX);
        expect(hub.backupAirport.name.trim().length).toBeGreaterThan(0);
        expect(hub.backupAirport.transferDuration.trim().length).toBeGreaterThan(0);
      }
    }

    expect(getMilestoneTravelHub('bermuda').primaryAirport.usPreclearance).toBe(true);
    expect(getMilestoneTravelHub('exuma-cays').backupAirport?.usPreclearance).toBe(true);

    for (const marina of SECURE_MARINA_HUBS) {
      expect(marina.nearestAirportCode).toMatch(IATA_REGEX);
      expect(marina.airportTransfer.trim().length).toBeGreaterThan(0);
      expect(marina.websiteUrl).toMatch(HTTPS_URL_REGEX);
      expect(marina.attachedStay.label.trim().length).toBeGreaterThan(0);
      expect(marina.attachedStay.propertyName.trim().length).toBeGreaterThan(0);
      expect(marina.attachedStay.detail.trim().length).toBeGreaterThan(0);
    }
  });

  it('provides on-route, detour, and on-site attached stay coverage in all 4 ocean basins', () => {
    for (const basin of EXPECTED_BASINS) {
      const basinMarinas = SECURE_MARINA_HUBS.filter((m) => m.basin === basin);
      expect(basinMarinas.length).toBeGreaterThan(0);
      expect(basinMarinas.some((m) => m.detourType === 'on-route')).toBe(true);
      expect(basinMarinas.some((m) => m.detourType === 'detour')).toBe(true);
      expect(
        basinMarinas.some((m) => hasOnSiteStay(m.attachedStay.kind))
      ).toBe(true);
    }
  });

  it('has honest 6 safe vs 6 detour-required milestone berth verdicts', () => {
    const safeSlugs = CANONICAL_PORT_SLUGS.filter(
      (slug) => getMilestoneTravelHub(slug).canLeaveBoatAtMilestone
    );
    const detourSlugs = CANONICAL_PORT_SLUGS.filter(
      (slug) => !getMilestoneTravelHub(slug).canLeaveBoatAtMilestone
    );

    expect(safeSlugs).toEqual([
      'santa-barbara',
      'cabo-san-lucas',
      'bermuda',
      'horta-azores',
      'gibraltar',
      'mallorca',
    ]);
    expect(detourSlugs).toEqual([
      'zihuatanejo',
      'costa-rica',
      'panama-san-blas',
      'grand-cayman',
      'exuma-cays',
      'amalfi-italy',
    ]);
  });

  it('evaluates multi-toggle marina filters jointly on the same marina without false positives', () => {
    const attachedAndOnRouteMilestones = filterMilestoneHubs({
      selectedBasin: 'all',
      onlyAttachedStay: true,
      onlyOnRoute: true,
    });
    const attachedAndOnRouteBonus = filterBonusMarinas({
      selectedBasin: 'all',
      onlyAttachedStay: true,
      onlyOnRoute: true,
    });

    expect(attachedAndOnRouteMilestones.map((r) => r.port.slug)).toEqual([
      'cabo-san-lucas',
      'gibraltar',
    ]);
    expect(attachedAndOnRouteMilestones[0].alternateMatchesSearchOrToggle).toBe(true);
    expect(attachedAndOnRouteMilestones[1].alternateMatchesSearchOrToggle).toBe(false);
    expect(attachedAndOnRouteBonus.map((m) => m.id)).toEqual(['hotel-coral-ensenada']);

    // Atlantic basin has no single marina that is both 0 NM on-route and on-site stay
    expect(
      filterMilestoneHubs({
        selectedBasin: 'atlantic',
        onlyAttachedStay: true,
        onlyOnRoute: true,
      })
    ).toEqual([]);

    // All 3 toggles combined: only Cabo San Lucas (IGY Marina Cabo) + Ensenada bonus hub
    const allThreeMilestones = filterMilestoneHubs({
      selectedBasin: 'all',
      onlyAttachedStay: true,
      onlyNonstopCa: true,
      onlyOnRoute: true,
    });
    const allThreeBonus = filterBonusMarinas({
      selectedBasin: 'all',
      onlyAttachedStay: true,
      onlyNonstopCa: true,
      onlyOnRoute: true,
    });

    expect(allThreeMilestones.map((r) => r.port.slug)).toEqual(['cabo-san-lucas']);
    expect(allThreeMilestones[0].alternateMatchesSearchOrToggle).toBe(true);
    expect(allThreeBonus.map((m) => m.id)).toEqual(['hotel-coral-ensenada']);

    // Excluded adjacent-walk alternate must not leak through when onlyAttachedStay is active
    const onlyAttachedStGeorge = filterMilestoneHubs({
      selectedBasin: 'all',
      searchQuery: "St. George's",
      onlyAttachedStay: true,
    });
    expect(onlyAttachedStGeorge).toHaveLength(0);

    // Searching milestone name with onlyOnRoute active still surfaces the milestone and auto-expands its on-route alternate
    const bermudaOnRoute = filterMilestoneHubs({
      selectedBasin: 'all',
      searchQuery: 'Bermuda',
      onlyOnRoute: true,
    });
    expect(bermudaOnRoute.map((r) => r.port.slug)).toEqual(['bermuda']);
    expect(bermudaOnRoute[0].alternateMatchesSearchOrToggle).toBe(true);
  });

  it('prevents excluded detour or non-attached marinas from leaking through active marina toggles while preserving hopper/rail and milestone-name queries', () => {
    for (const detourQuery of [
      'Puerto Los Cabos',
      'Shelter Bay',
      'Hamilton Princess',
      'Fairmont',
      'Port Adriano',
    ]) {
      expect(
        filterMilestoneHubs({
          selectedBasin: 'all',
          searchQuery: detourQuery,
          onlyOnRoute: true,
        }),
        `detour query "${detourQuery}" must not leak under onlyOnRoute`
      ).toEqual([]);
    }

    expect(
      filterMilestoneHubs({
        selectedBasin: 'all',
        searchQuery: 'Puerto Los Cabos',
        onlyOnRoute: true,
        onlyAttachedStay: true,
      })
    ).toEqual([]);

    for (const nonAttachedQuery of ['Flamenco Marina', "St. George's", 'Club de Mar']) {
      expect(
        filterMilestoneHubs({
          selectedBasin: 'all',
          searchQuery: nonAttachedQuery,
          onlyAttachedStay: true,
        }),
        `adjacent-walk query "${nonAttachedQuery}" must not leak under onlyAttachedStay`
      ).toEqual([]);
    }

    // Hopper/rail note queries continue to resolve their milestones
    expect(
      filterMilestoneHubs({ selectedBasin: 'all', searchQuery: 'DRK' }).map((r) => r.port.slug)
    ).toEqual(['costa-rica']);
    expect(
      filterMilestoneHubs({ selectedBasin: 'all', searchQuery: 'TYM' }).map((r) => r.port.slug)
    ).toEqual(['exuma-cays']);
    expect(
      filterMilestoneHubs({ selectedBasin: 'all', searchQuery: 'FCO' }).map((r) => r.port.slug)
    ).toEqual(['amalfi-italy']);

    // Milestone-name + active toggle queries continue to match and auto-expand qualifying alternates
    const bermudaOnRoute = filterMilestoneHubs({
      selectedBasin: 'all',
      searchQuery: 'Bermuda',
      onlyOnRoute: true,
    });
    expect(bermudaOnRoute.map((r) => r.port.slug)).toEqual(['bermuda']);
    expect(bermudaOnRoute[0].alternateMatchesSearchOrToggle).toBe(true);

    const caboOnRoute = filterMilestoneHubs({
      selectedBasin: 'all',
      searchQuery: 'Cabo',
      onlyOnRoute: true,
    });
    expect(caboOnRoute.map((r) => r.port.slug)).toEqual(['cabo-san-lucas']);
    expect(caboOnRoute[0].alternateMatchesSearchOrToggle).toBe(true);

    const stGeorgeOnRoute = filterMilestoneHubs({
      selectedBasin: 'all',
      searchQuery: "St. George's",
      onlyOnRoute: true,
    });
    expect(stGeorgeOnRoute.map((r) => r.port.slug)).toEqual(['bermuda']);
    expect(stGeorgeOnRoute[0].alternateMatchesSearchOrToggle).toBe(true);

    const bermudaAttached = filterMilestoneHubs({
      selectedBasin: 'all',
      searchQuery: 'Bermuda',
      onlyAttachedStay: true,
    });
    expect(bermudaAttached.map((r) => r.port.slug)).toEqual(['bermuda']);
    expect(bermudaAttached[0].alternateMatchesSearchOrToggle).toBe(false);
  });

  it('folds ASCII hyphens, en-dashes, and em-dashes to spaces in normalizeText and search queries', () => {
    const samples = [
      'Ritz-Carlton',
      'Málaga-Costa del Sol',
      'Ixtapa-Zihuatanejo',
      '5-star',
      'on-site',
      'haul-out',
      '20\u201325 min',
      'Yes \u2014 Ocean Village',
      'St. George\u2019s   Harbour',
    ];
    for (const sample of samples) {
      const once = normalizeText(sample);
      expect(normalizeText(once), `idempotency for "${sample}"`).toBe(once);
    }

    expect(normalizeText('Ritz Carlton')).toBe(normalizeText('Ritz-Carlton'));
    expect(normalizeText('20\u201325 min')).toBe(normalizeText('20-25 min'));
    expect(normalizeText('Yes - Ocean Village')).toBe(normalizeText('Yes \u2014 Ocean Village'));

    const pairs: Array<[string, string, string[]?]> = [
      ['Ritz Carlton', 'Ritz-Carlton', ['cabo-san-lucas', 'costa-rica', 'grand-cayman']],
      ['Malaga Costa del Sol', 'Málaga-Costa del Sol', ['gibraltar']],
      ['Ixtapa Zihuatanejo', 'Ixtapa-Zihuatanejo', ['zihuatanejo']],
      ['5 star', '5-star'],
      ['on site', 'on-site'],
      ['haul out', 'haul-out'],
      ['20\u201325 min', '20-25 min', ['bermuda']],
      ['Yes - Ocean Village', 'Yes \u2014 Ocean Village', ['gibraltar']],
    ];

    for (const [spaced, dashed, expectedSlugs] of pairs) {
      const spacedMilestones = filterMilestoneHubs({
        selectedBasin: 'all',
        searchQuery: spaced,
      }).map((r) => r.port.slug);
      const dashedMilestones = filterMilestoneHubs({
        selectedBasin: 'all',
        searchQuery: dashed,
      }).map((r) => r.port.slug);

      expect(spacedMilestones.length, `"${spaced}" should match milestones`).toBeGreaterThan(0);
      expect(spacedMilestones, `"${spaced}" vs "${dashed}" milestones`).toEqual(dashedMilestones);
      if (expectedSlugs) {
        expect(spacedMilestones, `"${spaced}" expected milestones`).toEqual(expectedSlugs);
      }

      const spacedBonus = filterBonusMarinas({
        selectedBasin: 'all',
        searchQuery: spaced,
      }).map((m) => m.id);
      const dashedBonus = filterBonusMarinas({
        selectedBasin: 'all',
        searchQuery: dashed,
      }).map((m) => m.id);
      expect(spacedBonus, `"${spaced}" vs "${dashed}" bonus marinas`).toEqual(dashedBonus);
    }
  });

  it('matches ASCII apostrophes, omitted periods, and diacritic-less queries via real AirportsAndMarinasGuide SSR', () => {
    expect(normalizeText('St. George’s   Harbour')).toBe("st george's harbour");
    expect(normalizeText("Marina d'Arechi")).toBe(normalizeText('Marina d’Arechi'));

    for (const amalfiQuery of ["d'Arechi", "Marina d'Arechi", "Costa d'Amalfi"]) {
      const html = renderToStaticMarkup(
        React.createElement(AirportsAndMarinasGuide, {
          selectedBasin: 'all',
          searchQuery: amalfiQuery,
        })
      );
      expect(extractRenderedCardIds(html, 'milestone-hub-card-'), amalfiQuery).toEqual([
        'amalfi-italy',
      ]);
      expect(html).not.toContain('NO AIRPORTS OR MARINAS MATCH YOUR FILTERS');
    }

    for (const bermudaQuery of ["St. George's", 'St George', "St George's"]) {
      const html = renderToStaticMarkup(
        React.createElement(AirportsAndMarinasGuide, {
          selectedBasin: 'all',
          searchQuery: bermudaQuery,
        })
      );
      expect(extractRenderedCardIds(html, 'milestone-hub-card-'), bermudaQuery).toEqual([
        'bermuda',
      ]);
      expect(html, `${bermudaQuery} should auto-expand St. George's Marina`).toContain(
        'aria-expanded="true"'
      );
      expect(html, `${bermudaQuery} should render alternate sub-card`).toContain(
        'ALTERNATE SECURE MARINA'
      );
    }

    const losSuenosHtml = renderToStaticMarkup(
      React.createElement(AirportsAndMarinasGuide, {
        selectedBasin: 'all',
        searchQuery: 'Los Suenos',
      })
    );
    expect(extractRenderedCardIds(losSuenosHtml, 'milestone-hub-card-')).toEqual(['costa-rica']);

    const zadunHtml = renderToStaticMarkup(
      React.createElement(AirportsAndMarinasGuide, {
        selectedBasin: 'all',
        searchQuery: 'Zadun',
      })
    );
    expect(extractRenderedCardIds(zadunHtml, 'milestone-hub-card-')).toEqual(['cabo-san-lucas']);

    const saoMiguelHtml = renderToStaticMarkup(
      React.createElement(AirportsAndMarinasGuide, {
        selectedBasin: 'all',
        searchQuery: 'Sao Miguel',
      })
    );
    expect(extractRenderedCardIds(saoMiguelHtml, 'milestone-hub-card-')).toEqual(['horta-azores']);
    expect(extractRenderedCardIds(saoMiguelHtml, 'bonus-marina-card-')).toEqual([
      'marina-ponta-delgada',
    ]);
  });

  it('contains zero Unicode emojis, dingbats (including U+2605 star), border-l-4, or banned dark/neon hexes across new/updated hub files', () => {
    const projectRoot = process.cwd();
    const targetFiles = [
      'src/types/hubs.ts',
      'src/data/airports-and-marinas.ts',
      'src/components/ports/AirportsAndMarinasGuide.tsx',
      'src/app/ports/page.tsx',
      'src/components/ports/FamilyVisitorGuide.tsx',
    ];

    for (const relPath of targetFiles) {
      const source = fs.readFileSync(path.join(projectRoot, relPath), 'utf8');
      expect(EMOJI_AND_DINGBAT_REGEX.test(source), `${relPath} has emoji/dingbat`).toBe(false);
      expect(source.includes('border-l-4'), `${relPath} has border-l-4`).toBe(false);
      expect(/#79F0FA|#7BE4C4|#081726|#0b2239/i.test(source), `${relPath} has banned hex`).toBe(
        false
      );
      expect(/<main\b/.test(source), `${relPath} has <main`).toBe(false);
    }
  });
});
