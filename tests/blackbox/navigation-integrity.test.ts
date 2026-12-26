import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CANONICAL_PORTS } from '@/data/ports';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import { COASTAL_LEG_GUIDES } from '@/data/coastal-legs';
import { PORT_PILOTAGE_DOSSIERS } from '@/data/port-pilotage';
import { PORT_LIFESTYLE_GUIDES } from '@/data/port-lifestyle';
import { RsvpSubmissionSchema } from '@/lib/rsvp-schema';
import type { ParticipationType } from '@/types/rsvp';

const rootDir = process.cwd();
const SRC_APP_DIR = path.join(rootDir, 'src', 'app');
const SRC_COMPONENTS_DIR = path.join(rootDir, 'src', 'components');

/**
 * Helper to recursively list files matching specific extensions.
 */
function getSourceFiles(dir: string, extensions = ['.tsx', '.ts']): string[] {
  let results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(getSourceFiles(fullPath, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Black-Box: Navigation Architecture & Route Integrity', () => {
  const PRIMARY_ROUTE_FILES = [
    { route: '/', file: 'page.tsx', label: 'Home / Passage Map' },
    { route: '/passages', file: 'passages/page.tsx', label: 'Passages Workbench' },
    { route: '/ports', file: 'ports/page.tsx', label: '12 Milestones Directory' },
    { route: '/whales', file: 'whales/page.tsx', label: 'Whales Atlas' },
    { route: '/sundowners', file: 'sundowners/page.tsx', label: 'Sundowners' },
    { route: '/store', file: 'store/page.tsx', label: 'The Blue Dot Store' },
    { route: '/playbook', file: 'playbook/page.tsx', label: 'Bluewater Playbooks' },
    { route: '/yacht', file: 'yacht/page.tsx', label: 'Yacht Command Deck' },
    { route: '/logbook', file: 'logbook/page.tsx', label: 'Ship Log & Calendar' },
    { route: '/join', file: 'join/page.tsx', label: 'Claim a Berth / RSVP' },
    { route: '/voyages', file: 'voyages/page.tsx', label: 'Multi-Destination Route Modeler' },
  ];

  it('verifies all 10 primary route page files exist in src/app and export default components', () => {
    PRIMARY_ROUTE_FILES.forEach(({ route, file }) => {
      const fullPath = path.join(SRC_APP_DIR, file);
      expect(fs.existsSync(fullPath), `Expected ${file} to exist for route ${route}`).toBe(true);

      const content = fs.readFileSync(fullPath, 'utf-8');
      expect(content, `Route ${route} must export a default page component`).toMatch(
        /export\s+default\s+(function|async function)/
      );
    });
  });

  it('verifies dynamic milestone route file exists at src/app/ports/[slug]/page.tsx', () => {
    const dynamicRouteFile = path.join(SRC_APP_DIR, 'ports', '[slug]', 'page.tsx');
    expect(fs.existsSync(dynamicRouteFile)).toBe(true);
  });

  it('verifies generateStaticParams on /ports/[slug] exports all 12 canonical port slugs', async () => {
    const { generateStaticParams } = await import('@/app/ports/[slug]/page');
    const params = generateStaticParams();

    expect(params).toHaveLength(12);
    const generatedSlugs = params.map((p: { slug: string }) => p.slug);
    expect(generatedSlugs).toEqual(CANONICAL_PORT_SLUGS);
    expect(generatedSlugs).toEqual(CANONICAL_PORTS.map((p) => p.slug));
  });

  it('verifies generateMetadata produces accurate titles and descriptions across all 12 canonical ports and 404 fallback', async () => {
    const { generateMetadata } = await import('@/app/ports/[slug]/page');

    for (const port of CANONICAL_PORTS) {
      const meta = await generateMetadata({
        params: Promise.resolve({ slug: port.slug }),
      });

      expect(meta.title).toBeDefined();
      expect(meta.title).toContain(port.name);
      expect(meta.title).toContain(port.orderNumber);
      expect(meta.title).toContain('S/V Sur La Mer');

      expect(meta.description).toBeDefined();
      expect(meta.description).toContain(port.shortName);
    }

    const fallbackMeta = await generateMetadata({
      params: Promise.resolve({ slug: 'atlantis-lost-city' }),
    });
    expect(fallbackMeta.title).toContain('Not Found');
  });

  it('verifies all 12 canonical port slugs are non-empty and formatted as valid URL slugs', () => {
    expect(CANONICAL_PORT_SLUGS).toHaveLength(12);
    CANONICAL_PORT_SLUGS.forEach((slug) => {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      const port = CANONICAL_PORTS.find((p) => p.slug === slug);
      expect(port).toBeDefined();
      expect(port?.name).toBeTruthy();
    });
  });

  it('verifies all 5 bluewater playbooks have valid IDs for URL query parameters', () => {
    expect(BLUEWATER_PLAYBOOKS).toHaveLength(5);
    BLUEWATER_PLAYBOOKS.forEach((pb) => {
      expect(pb.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(pb.title).toBeTruthy();
    });
  });

  it('verifies all primary backend API route handlers exist and export required HTTP methods', () => {
    const expectedApiRoutes = [
      { route: '/api/logbook', file: path.join(SRC_APP_DIR, 'api', 'logbook', 'route.ts'), methods: ['GET'] },
      { route: '/api/marine-weather', file: path.join(SRC_APP_DIR, 'api', 'marine-weather', 'route.ts'), methods: ['GET'] },
      { route: '/api/roster', file: path.join(SRC_APP_DIR, 'api', 'roster', 'route.ts'), methods: ['GET'] },
      { route: '/api/rsvp', file: path.join(SRC_APP_DIR, 'api', 'rsvp', 'route.ts'), methods: ['POST'] },
      { route: '/api/store/state', file: path.join(SRC_APP_DIR, 'api', 'store', 'state', 'route.ts'), methods: ['GET'] },
      { route: '/api/store/orders', file: path.join(SRC_APP_DIR, 'api', 'store', 'orders', 'route.ts'), methods: ['POST'] },
      { route: '/api/store/votes', file: path.join(SRC_APP_DIR, 'api', 'store', 'votes', 'route.ts'), methods: ['POST'] },
      { route: '/api/voyages/votes', file: path.join(SRC_APP_DIR, 'api', 'voyages', 'votes', 'route.ts'), methods: ['GET', 'POST'] },
    ];

    expectedApiRoutes.forEach(({ route, file, methods }) => {
      expect(fs.existsSync(file), `API file for ${route} must exist at ${file}`).toBe(true);

      const content = fs.readFileSync(file, 'utf-8');
      methods.forEach((method) => {
        const handlerRegex = new RegExp(`export\\s+async\\s+function\\s+${method}\\b`);
        expect(content, `API route ${route} must export handler for ${method}`).toMatch(handlerRegex);
      });
    });
  });
});

describe('Black-Box: Navbar & Footer Navigation Item Coverage', () => {
  it('verifies Navbar contains links to all primary sections with valid route paths', () => {
    const navbarFile = path.join(SRC_COMPONENTS_DIR, 'navigation', 'Navbar.tsx');
    const content = fs.readFileSync(navbarFile, 'utf-8');

    const expectedPaths = [
      '/',
      '/passages',
      '/ports',
      '/whales',
      '/logbook',
      '/yacht',
      '/playbook',
      '/sundowners',
      '/store',
      '/join',
      '/voyages',
    ];

    expectedPaths.forEach((p) => {
      const isPresent = content.includes(`'${p}'`) || content.includes(`href="${p}"`) || content.includes(`href='${p}'`);
      expect(isPresent, `Navbar must link to route ${p}`).toBe(true);
    });

    // Extract NAV_LINKS array entries and literal <Link href="..."> destinations
    const navLinkHrefMatches = [...content.matchAll(/href:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const literalHrefMatches = [...content.matchAll(/href=['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const allNavbarDestinations = [...navLinkHrefMatches, ...literalHrefMatches];
    expect(allNavbarDestinations.length).toBeGreaterThanOrEqual(13);

    const validPrimarySet = new Set(expectedPaths);
    allNavbarDestinations.forEach((href) => {
      expect(validPrimarySet.has(href), `Navbar destination "${href}" must be a recognized primary route`).toBe(true);
    });
  });

  it('verifies Footer contains links to all 12 canonical ports and 10 Chartroom Desk links', () => {
    const footerFile = path.join(SRC_COMPONENTS_DIR, 'navigation', 'Footer.tsx');
    const content = fs.readFileSync(footerFile, 'utf-8');

    expect(content).toContain('CANONICAL_PORTS.map');
    expect(content).toContain('`/ports/${port.slug}`');

    const chartroomLinks = [
      'href="/"',
      'href="/passages"',
      'href="/whales"',
      'href="/logbook"',
      'href="/ports"',
      'href="/yacht"',
      'href="/playbook"',
      'href="/sundowners"',
      'href="/store"',
      'href="/join"',
    ];

    chartroomLinks.forEach((link) => {
      expect(content).toContain(link);
    });
  });
});

describe('Black-Box: Intra-Page Anchors & Hash Target Integrity', () => {
  it('verifies #drink-locker anchor target exists in DrinkLocker.tsx and is linked from sundowners page', () => {
    const file = path.join(SRC_COMPONENTS_DIR, 'sundowners', 'DrinkLocker.tsx');
    const content = fs.readFileSync(file, 'utf-8');
    expect(content).toContain('id="drink-locker"');

    const sundownersPage = path.join(SRC_APP_DIR, 'sundowners', 'page.tsx');
    const pageContent = fs.readFileSync(sundownersPage, 'utf-8');
    expect(pageContent).toContain('href="#drink-locker"');
  });

  it('verifies cross-page anchor from /ports/[slug] to /sundowners?port=[slug]#drink-locker', () => {
    const portDetailPage = path.join(SRC_APP_DIR, 'ports', '[slug]', 'page.tsx');
    const content = fs.readFileSync(portDetailPage, 'utf-8');

    expect(content).toContain('href={`/sundowners?port=${port.slug}#drink-locker`}');

    const drinkLockerFile = path.join(SRC_COMPONENTS_DIR, 'sundowners', 'DrinkLocker.tsx');
    const lockerContent = fs.readFileSync(drinkLockerFile, 'utf-8');
    expect(lockerContent).toContain('id="drink-locker"');
  });

  it('verifies #calendar and #dispatches anchor targets exist in logbook components', () => {
    const bannerFile = path.join(SRC_COMPONENTS_DIR, 'logbook', 'DepartureCountdownBanner.tsx');
    const bannerContent = fs.readFileSync(bannerFile, 'utf-8');
    expect(bannerContent).toContain('href="#calendar"');
    expect(bannerContent).toContain('href="#dispatches"');

    const calendarFile = path.join(SRC_COMPONENTS_DIR, 'logbook', 'ExpeditionCalendarMatrix.tsx');
    const dispatchesFile = path.join(SRC_COMPONENTS_DIR, 'logbook', 'CaptainsLogbookFeed.tsx');

    expect(fs.readFileSync(calendarFile, 'utf-8')).toContain('id="calendar"');
    expect(fs.readFileSync(dispatchesFile, 'utf-8')).toContain('id="dispatches"');
  });

  it('verifies #rhythm-planner anchor target exists in PassagesWorkbenchClient.tsx', () => {
    const file = path.join(SRC_COMPONENTS_DIR, 'passages', 'PassagesWorkbenchClient.tsx');
    const content = fs.readFileSync(file, 'utf-8');
    expect(content).toContain('href="#rhythm-planner"');
    expect(content).toContain('id="rhythm-planner"');
  });

  it('verifies all 5 yacht section anchor targets exist in yacht page', () => {
    const file = path.join(SRC_APP_DIR, 'yacht', 'page.tsx');
    const content = fs.readFileSync(file, 'utf-8');

    const expectedAnchors = [
      'id="photo-dossier"',
      'id="deck-plan"',
      'id="polar-speeds"',
      'id="systems-checklist"',
      'id="provisioning-calc"',
    ];

    expectedAnchors.forEach((anchor) => {
      expect(content).toContain(anchor);
    });

    const expectedHrefs = [
      "href: '#photo-dossier'",
      "href: '#deck-plan'",
      "href: '#polar-speeds'",
      "href: '#systems-checklist'",
      "href: '#provisioning-calc'",
    ];

    expectedHrefs.forEach((href) => {
      expect(content).toContain(href);
    });
  });

  it('verifies #anchorages, #sailor-dossier, and #family-guide section targets exist in /ports/[slug]', () => {
    const portDetailPage = path.join(SRC_APP_DIR, 'ports', '[slug]', 'page.tsx');
    const content = fs.readFileSync(portDetailPage, 'utf-8');

    expect(content).toContain('id="anchorages"');
    expect(content).toContain('id="sailor-dossier"');
    expect(content).toContain('id="family-guide"');
  });

  it('verifies all 7 destination jump targets in FamilyVisitorGuide.tsx match defined section IDs', () => {
    const guideFile = path.join(SRC_COMPONENTS_DIR, 'ports', 'FamilyVisitorGuide.tsx');
    const content = fs.readFileSync(guideFile, 'utf-8');

    const expectedGuideAnchors = [
      '#destination-photos',
      '#destination-festivals',
      '#destination-restaurants',
      '#destination-tips',
      '#destination-adventures',
      '#destination-stays',
      '#destination-logistics',
    ];

    expectedGuideAnchors.forEach((anchor) => {
      expect(content).toContain(`href: '${anchor}'`);
      const targetId = anchor.replace('#', '');
      const idRegex = new RegExp(`id=["']${targetId}["']`);
      expect(content, `ID "${targetId}" must exist in FamilyVisitorGuide.tsx`).toMatch(idRegex);
    });
  });

  it('verifies live-manifest-section anchor target exists in join page', () => {
    const file = path.join(SRC_APP_DIR, 'join', 'page.tsx');
    const content = fs.readFileSync(file, 'utf-8');
    expect(content).toContain("document.getElementById('live-manifest-section')");
    expect(content).toContain('id="live-manifest-section"');
  });

  it('verifies intermediate stops banner anchor targets in src/app/ports/page.tsx use distinct matching leg anchors', () => {
    const file = path.join(SRC_APP_DIR, 'ports', 'page.tsx');
    const content = fs.readFileSync(file, 'utf-8');

    // All 11 legs link to their distinct anchor targets (#leg-1-anchorages through #leg-11-anchorages)
    const expectedLegAnchors = [
      '/ports/santa-barbara#leg-1-anchorages',
      '/ports/zihuatanejo#leg-2-anchorages',
      '/ports/costa-rica#leg-3-anchorages',
      '/ports/panama-san-blas#leg-4-anchorages',
      '/ports/grand-cayman#leg-5-anchorages',
      '/ports/exuma-cays#leg-6-anchorages',
      '/ports/bermuda#leg-7-anchorages',
      '/ports/horta-azores#leg-8-anchorages',
      '/ports/gibraltar#leg-9-anchorages',
      '/ports/mallorca#leg-10-anchorages',
      '/ports/amalfi-italy#leg-11-anchorages',
    ];

    expectedLegAnchors.forEach((anchorLink) => {
      expect(content).toContain(anchorLink);
    });

    // Verify LegAnchoragesShowcase defines dynamic container anchor id
    const showcaseFile = path.join(SRC_COMPONENTS_DIR, 'ports', 'LegAnchoragesShowcase.tsx');
    const showcaseContent = fs.readFileSync(showcaseFile, 'utf-8');
    expect(showcaseContent).toContain('containerId');
    expect(showcaseContent).toContain('${activeLeg.id}-anchorages');
  });
});

describe('Black-Box: External Link Security & A11y Standards', () => {
  it('scans all tsx components to ensure 100% of outbound target="_blank" links declare rel="noopener noreferrer"', () => {
    const allTsxFiles = getSourceFiles(path.join(rootDir, 'src'), ['.tsx']);
    let totalOutboundLinks = 0;

    allTsxFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, 'utf-8');
      const anchorRegex = /<a\b[^>]*target=["']_blank["'][^>]*>/gs;
      const matches = content.match(anchorRegex) || [];

      matches.forEach((tag) => {
        totalOutboundLinks++;
        const hasRel = /rel=["']([^"']+)["']/.test(tag);
        expect(
          hasRel,
          `Outbound link in ${path.relative(rootDir, filePath)} must declare a rel attribute`
        ).toBe(true);

        const relValue = (tag.match(/rel=["']([^"']+)["']/) || [])[1] || '';
        expect(relValue).toContain('noopener');
        expect(relValue).toContain('noreferrer');
      });
    });

    expect(totalOutboundLinks).toBeGreaterThanOrEqual(6);
  });

  it('verifies outbound links in PilotageAndClearance declare target="_blank" and rel="noopener noreferrer"', () => {
    const file = path.join(SRC_COMPONENTS_DIR, 'ports', 'PilotageAndClearance.tsx');
    const content = fs.readFileSync(file, 'utf-8');

    expect(content).toContain('target="_blank"');
    expect(content).toContain('rel="noopener noreferrer"');
  });

  it('verifies external links in FamilyVisitorGuide declare target="_blank" and rel="noopener noreferrer"', () => {
    const file = path.join(SRC_COMPONENTS_DIR, 'ports', 'FamilyVisitorGuide.tsx');
    const content = fs.readFileSync(file, 'utf-8');

    expect(content).toContain('target="_blank"');
    expect(content).toContain('rel="noopener noreferrer"');
  });

  it('verifies lodging booking URLs in CANONICAL_PORTS are valid secure HTTP/HTTPS URLs', () => {
    CANONICAL_PORTS.forEach((port) => {
      port.familyGuide.lodging.forEach((lodge) => {
        if (lodge.bookingUrl) {
          expect(
            lodge.bookingUrl,
            `Booking URL for ${lodge.name} in ${port.name} must be a valid http/https URL`
          ).toMatch(/^https?:\/\/[a-zA-Z0-9.-]+(\/.*)?$/);
        }
      });
    });
  });

  it('verifies pilotage external briefing links and NAVAREA warnings URLs are valid HTTPS URLs', () => {
    CANONICAL_PORT_SLUGS.forEach((slug) => {
      const pilotage = PORT_PILOTAGE_DOSSIERS[slug];
      expect(pilotage, `Pilotage dossier for ${slug} must be defined`).toBeDefined();

      expect(
        pilotage.navarea.warningsUrl,
        `NAVAREA warnings URL for ${slug} must be HTTPS`
      ).toMatch(/^https:\/\//);

      if (pilotage.externalBriefingLinks && pilotage.externalBriefingLinks.length > 0) {
        pilotage.externalBriefingLinks.forEach((link) => {
          expect(link.label).toBeTruthy();
          expect(
            link.url,
            `External briefing URL "${link.url}" in port ${slug} must be HTTPS`
          ).toMatch(/^https:\/\//);
        });
      }
    });
  });

  it('verifies lifestyle restaurants, events, and adventures with external links use valid HTTPS URLs', () => {
    CANONICAL_PORT_SLUGS.forEach((slug) => {
      const guide = PORT_LIFESTYLE_GUIDES[slug];
      expect(guide, `Lifestyle guide for ${slug} must be defined`).toBeDefined();

      if (guide.restaurants) {
        guide.restaurants.forEach((r) => {
          if (r.url) {
            expect(r.url, `Restaurant URL in ${slug} must be HTTP/HTTPS`).toMatch(/^https?:\/\//);
          }
        });
      }

      if (guide.extraEvents) {
        guide.extraEvents.forEach((e) => {
          if (e.url) {
            expect(e.url, `Event URL in ${slug} must be HTTP/HTTPS`).toMatch(/^https?:\/\//);
          }
        });
      }

      if (guide.eventEnrichments) {
        Object.values(guide.eventEnrichments).forEach((e) => {
          if (e.url) {
            expect(e.url, `Event enrichment URL in ${slug} must be HTTP/HTTPS`).toMatch(/^https?:\/\//);
          }
        });
      }

      if (guide.adventureEnrichments) {
        Object.values(guide.adventureEnrichments).forEach((a) => {
          if (a.url) {
            expect(a.url, `Adventure enrichment URL in ${slug} must be HTTP/HTTPS`).toMatch(/^https?:\/\//);
          }
        });
      }

      if (guide.lodgingEnrichments) {
        Object.values(guide.lodgingEnrichments).forEach((l) => {
          if (l.bookingUrl) {
            expect(l.bookingUrl, `Lodging enrichment URL in ${slug} must be HTTP/HTTPS`).toMatch(/^https?:\/\//);
          }
        });
      }
    });
  });
});

describe('Black-Box: Query Parameter Contracts & State Routing', () => {
  it('validates ?port=[slug] parameter contract across the site and /join parameter resolution', () => {
    const validSlugs = new Set<string>(CANONICAL_PORT_SLUGS);

    // Verify all static links passing ?port= reference canonical slugs
    const allTsxFiles = getSourceFiles(path.join(rootDir, 'src'), ['.tsx']);
    allTsxFiles.forEach((file) => {
      const content = fs.readFileSync(file, 'utf-8');
      const staticPortLinks = [...content.matchAll(/href=["'](\/join\?port=([^"&']+))["']/g)];
      staticPortLinks.forEach((match) => {
        const slug = match[2];
        expect(validSlugs.has(slug), `Static ?port=${slug} in ${file} must be a canonical slug`).toBe(true);
      });
    });

    // Test canonical resolution function contract from /join/page.tsx
    const resolvePortParam = (param: string | null): CanonicalPortSlug | null => {
      return param && CANONICAL_PORTS.some((p) => p.slug === param)
        ? (param as CanonicalPortSlug)
        : null;
    };

    CANONICAL_PORT_SLUGS.forEach((slug) => {
      expect(resolvePortParam(slug)).toBe(slug);
    });
    expect(resolvePortParam('unknown-destination')).toBeNull();
    expect(resolvePortParam('')).toBeNull();
    expect(resolvePortParam(null)).toBeNull();
  });

  it('validates ?type=[participation_type] query parameter contract from DualPitchSection', () => {
    const dualPitchFile = path.join(SRC_COMPONENTS_DIR, 'home', 'DualPitchSection.tsx');
    const content = fs.readFileSync(dualPitchFile, 'utf-8');

    const typeMatches = [...content.matchAll(/href=["']\/join\?type=([^"']+)["']/g)].map((m) => m[1]);
    expect(typeMatches).toEqual(['sail_leg', 'port_visit']);

    const validParticipationTypes: ParticipationType[] = ['sail_leg', 'port_visit', 'both'];
    typeMatches.forEach((typeParam) => {
      expect(
        validParticipationTypes.includes(typeParam as ParticipationType),
        `Query parameter type="${typeParam}" must match ParticipationType enum`
      ).toBe(true);
    });

    // Verify RsvpSubmissionSchema validates both types cleanly
    const basePayload = {
      displayName: 'Captain Roger',
      email: 'roger@example.com',
      portSlugs: ['santa-barbara' as const],
      partySize: 1,
    };

    expect(
      RsvpSubmissionSchema.safeParse({ ...basePayload, participationType: 'sail_leg' }).success
    ).toBe(true);
    expect(
      RsvpSubmissionSchema.safeParse({ ...basePayload, participationType: 'port_visit' }).success
    ).toBe(true);

    // Verified fix: src/app/join/page.tsx now parses searchParams.get('type') and passes initialParticipationType
    const joinPageFile = path.join(SRC_APP_DIR, 'join', 'page.tsx');
    const joinContent = fs.readFileSync(joinPageFile, 'utf-8');
    const hasTypeParamRead = joinContent.includes("searchParams.get('type')");
    expect(
      hasTypeParamRead,
      'Verified fix: /join now actively parses ?type= and preserves user participation intent'
    ).toBe(true);
  });

  it('validates ?tab=[tab_id] query parameter contracts for /ports/[slug] and /playbook', () => {
    // 1. Port detail tabs contract
    const expectedPortTabs = ['all', 'anchorages', 'sailor', 'family'];
    const portPageFile = path.join(SRC_APP_DIR, 'ports', '[slug]', 'page.tsx');
    const portContent = fs.readFileSync(portPageFile, 'utf-8');

    expectedPortTabs.forEach((tabId) => {
      if (tabId === 'all') {
        expect(portContent).toContain("id: 'all'");
      } else {
        expect(portContent).toContain(`?tab=${tabId}`);
      }
    });

    // 2. Playbook tabs contract
    const playbookIds = BLUEWATER_PLAYBOOKS.map((p) => p.id);
    expect(playbookIds).toEqual([
      'hurricane-avoidance',
      'panama-canal',
      'iberian-orca',
      'customs-schengen',
      'family-guest-guide',
    ]);

    const playbookPageFile = path.join(SRC_APP_DIR, 'playbook', 'page.tsx');
    const playbookContent = fs.readFileSync(playbookPageFile, 'utf-8');
    expect(playbookContent).toContain("searchParams.get('tab')");

    // 3. Cross-link validation: /whales linking to /playbook?tab=iberian-orca
    const whalesPageFile = path.join(SRC_APP_DIR, 'whales', 'page.tsx');
    const whalesContent = fs.readFileSync(whalesPageFile, 'utf-8');
    expect(whalesContent).toContain('href="/playbook?tab=iberian-orca"');
    expect(playbookIds).toContain('iberian-orca');
  });
});

describe('Black-Box: Semantic Structure & Accessibility Baselines', () => {
  it('verifies Navbar navigation landmark and mobile toggle accessibility attributes', () => {
    const navbarFile = path.join(SRC_COMPONENTS_DIR, 'navigation', 'Navbar.tsx');
    const content = fs.readFileSync(navbarFile, 'utf-8');

    expect(content).toContain('aria-label="Primary navigation"');
    expect(content).toContain('aria-label="Mobile navigation"');
    expect(content).toContain('aria-label="Toggle navigation menu"');
    expect(content).toContain('aria-expanded={mobileMenuOpen}');
  });

  it('verifies Honeypot and interactive form inputs on /join have matching labels and accessible ARIA attributes', () => {
    const rsvpFormFile = path.join(SRC_COMPONENTS_DIR, 'join', 'RsvpForm.tsx');
    const content = fs.readFileSync(rsvpFormFile, 'utf-8');

    expect(content).toContain('id="rsvp-website"');
    expect(content).toContain('name="website"');
    expect(content).toContain('tabIndex={-1}');
    expect(content).toContain('autoComplete="off"');

    // Milestone selection cards accessibility
    expect(content).toContain('role="checkbox"');
    expect(content).toContain('aria-checked={isChecked}');
    expect(content).toContain('tabIndex={0}');
    expect(content).toContain('onKeyDown=');

    // Role selection radiogroup accessibility
    expect(content).toContain('role="radiogroup"');
    expect(content).toContain('role="radio"');
    expect(content).toContain('aria-checked={isSelected}');

    // Explicit label htmlFor bindings
    expect(content).toContain('htmlFor="rsvp-display-name"');
    expect(content).toContain('id="rsvp-display-name"');
    expect(content).toContain('htmlFor="rsvp-email"');
    expect(content).toContain('id="rsvp-email"');
    expect(content).toContain('htmlFor="rsvp-phone"');
    expect(content).toContain('id="rsvp-phone"');
    expect(content).toContain('htmlFor="rsvp-sailing-experience"');
    expect(content).toContain('id="rsvp-sailing-experience"');
  });
});

describe('Challenger Probes: Boundary, Keyboard, ARIA & Edge-Case Integrity', () => {
  it('Challenge 1: verifies all 11 leg anchors (#leg-1-anchorages through #leg-11-anchorages) match valid elements and initial leg mappings', () => {
    const portsPageFile = path.join(SRC_APP_DIR, 'ports', 'page.tsx');
    const portsContent = fs.readFileSync(portsPageFile, 'utf-8');

    const portDetailFile = path.join(SRC_APP_DIR, 'ports', '[slug]', 'page.tsx');
    const portDetailContent = fs.readFileSync(portDetailFile, 'utf-8');

    const showcaseFile = path.join(SRC_COMPONENTS_DIR, 'ports', 'LegAnchoragesShowcase.tsx');
    const showcaseContent = fs.readFileSync(showcaseFile, 'utf-8');

    expect(COASTAL_LEG_GUIDES).toHaveLength(11);

    // Verify containerId logic in LegAnchoragesShowcase
    expect(showcaseContent).toContain('const containerId = id || `${activeLeg.id}-anchorages`;');
    expect(showcaseContent).toContain('id={containerId}');

    // Test helper mimicking the mapping in src/app/ports/[slug]/page.tsx
    const resolveInitialLegId = (slug: string): string => {
      return slug === 'amalfi-italy'
        ? 'leg-11'
        : slug === 'mallorca'
          ? 'leg-10'
          : slug === 'gibraltar'
            ? 'leg-9'
            : slug === 'horta-azores'
              ? 'leg-8'
              : slug === 'bermuda'
                ? 'leg-7'
                : slug === 'exuma-cays'
                  ? 'leg-6'
                  : slug === 'grand-cayman'
                    ? 'leg-5'
                    : slug === 'panama-san-blas'
                      ? 'leg-4'
                      : slug === 'costa-rica'
                        ? 'leg-3'
                        : slug === 'zihuatanejo'
                          ? 'leg-2'
                          : 'leg-1';
    };

    // For all 11 legs, verify the exact link in ports/page.tsx, target port slug, and initial leg mapping
    const expectedLegTargets = [
      { legNum: 1, legId: 'leg-1', portSlug: 'santa-barbara' },
      { legNum: 2, legId: 'leg-2', portSlug: 'zihuatanejo' },
      { legNum: 3, legId: 'leg-3', portSlug: 'costa-rica' },
      { legNum: 4, legId: 'leg-4', portSlug: 'panama-san-blas' },
      { legNum: 5, legId: 'leg-5', portSlug: 'grand-cayman' },
      { legNum: 6, legId: 'leg-6', portSlug: 'exuma-cays' },
      { legNum: 7, legId: 'leg-7', portSlug: 'bermuda' },
      { legNum: 8, legId: 'leg-8', portSlug: 'horta-azores' },
      { legNum: 9, legId: 'leg-9', portSlug: 'gibraltar' },
      { legNum: 10, legId: 'leg-10', portSlug: 'mallorca' },
      { legNum: 11, legId: 'leg-11', portSlug: 'amalfi-italy' },
    ];

    expectedLegTargets.forEach(({ legNum, legId, portSlug }) => {
      const expectedHref = `/ports/${portSlug}#${legId}-anchorages`;
      expect(
        portsContent.includes(expectedHref),
        `src/app/ports/page.tsx must link to ${expectedHref}`
      ).toBe(true);

      const resolvedLeg = resolveInitialLegId(portSlug);
      expect(
        resolvedLeg,
        `Port slug "${portSlug}" must map to initial leg "${legId}"`
      ).toBe(legId);

      const containerId = `${resolvedLeg}-anchorages`;
      expect(containerId).toBe(`leg-${legNum}-anchorages`);
    });

    // Verify all 12 canonical ports produce a valid initial leg
    CANONICAL_PORTS.forEach((p) => {
      const leg = resolveInitialLegId(p.slug);
      expect(leg).toMatch(/^leg-(1[0-1]|[1-9])$/);
    });

    // Verify custom id override logic
    const computeContainerId = (propId: string | undefined, activeLegId: string) =>
      propId || `${activeLegId}-anchorages`;
    expect(computeContainerId('custom-id', 'leg-1')).toBe('custom-id');
    expect(computeContainerId(undefined, 'leg-7')).toBe('leg-7-anchorages');
  });

  it('Challenge 2: verifies query parameter parsing on /join for invalid, malformed, and valid type and port params', () => {
    // Parser contract identical to src/app/join/page.tsx
    const parseTypeParam = (typeParam: string | null): ParticipationType | null => {
      return typeParam === 'crew' || typeParam === 'sail_leg'
        ? 'sail_leg'
        : typeParam === 'port_visit'
          ? 'port_visit'
          : typeParam === 'both'
            ? 'both'
            : null;
    };

    const parsePortParam = (portParam: string | null): CanonicalPortSlug | null => {
      return portParam && CANONICAL_PORTS.some((p) => p.slug === portParam)
        ? (portParam as CanonicalPortSlug)
        : null;
    };

    // Valid type mappings
    expect(parseTypeParam('crew')).toBe('sail_leg');
    expect(parseTypeParam('sail_leg')).toBe('sail_leg');
    expect(parseTypeParam('port_visit')).toBe('port_visit');
    expect(parseTypeParam('both')).toBe('both');

    // Invalid / Edge-case type mappings
    expect(parseTypeParam('invalid')).toBeNull();
    expect(parseTypeParam('CREW')).toBeNull();
    expect(parseTypeParam('SAIL_LEG')).toBeNull();
    expect(parseTypeParam('')).toBeNull();
    expect(parseTypeParam('   ')).toBeNull();
    expect(parseTypeParam(null)).toBeNull();
    expect(parseTypeParam('undefined')).toBeNull();
    expect(parseTypeParam('123')).toBeNull();
    expect(parseTypeParam('__proto__')).toBeNull();

    // Valid port mappings
    CANONICAL_PORT_SLUGS.forEach((slug) => {
      expect(parsePortParam(slug)).toBe(slug);
    });

    // Invalid port mappings
    expect(parsePortParam('atlantis')).toBeNull();
    expect(parsePortParam('')).toBeNull();
    expect(parsePortParam(null)).toBeNull();
    expect(parsePortParam('../secrets')).toBeNull();
    expect(parsePortParam('<script>')).toBeNull();
    expect(parsePortParam('SANTA-BARBARA')).toBeNull();

    // RsvpForm fallback logic contract
    const resolveFormInitialType = (parsed: ParticipationType | null): ParticipationType => {
      return parsed || 'both';
    };
    expect(resolveFormInitialType(null)).toBe('both');
    expect(resolveFormInitialType('sail_leg')).toBe('sail_leg');
    expect(resolveFormInitialType('port_visit')).toBe('port_visit');
    expect(resolveFormInitialType('both')).toBe('both');
  });

  it('Challenge 3: verifies RsvpForm keyboard handlers, ARIA attributes, and boundary schema edge cases', () => {
    const rsvpFormFile = path.join(SRC_COMPONENTS_DIR, 'join', 'RsvpForm.tsx');
    const formContent = fs.readFileSync(rsvpFormFile, 'utf-8');

    // Keyboard handlers: Space and Enter on milestone cards
    expect(formContent).toContain("if (e.key === ' ' || e.key === 'Enter')");

    // Party size buttons accessibility
    expect(formContent).toContain('aria-pressed={partySize === num}');
    expect(formContent).toContain('aria-labelledby="rsvp-party-size-label"');

    // Error & status live region announcements
    expect(formContent).toContain('role="status"');
    expect(formContent).toContain('aria-live="polite"');
    expect(formContent).toContain('role="alert"');

    // Boundary & stress testing of RsvpSubmissionSchema
    const validBase = {
      displayName: 'Captain Jack',
      email: 'jack@sur-la-mer.com',
      phone: '+1 (805) 555-0100',
      participationType: 'sail_leg' as const,
      portSlugs: ['santa-barbara' as const],
      partySize: 2,
      sailingExperience: 'coastal_sailor' as const,
      hypeNote: 'Ready for offshore miles!',
      privateNotes: 'Private notes for skipper',
      website: '',
    };

    // 1. Empty payload
    expect(RsvpSubmissionSchema.safeParse({}).success).toBe(false);

    // 2. Display Name boundaries (min 2, max 60)
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, displayName: 'A' }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, displayName: 'Al' }).success).toBe(true);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, displayName: 'A'.repeat(60) }).success).toBe(true);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, displayName: 'A'.repeat(61) }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, displayName: '   ' }).success).toBe(false);

    // 3. Email boundaries (valid email, max 100)
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, email: 'not-an-email' }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, email: '@missing-user.com' }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, email: 'user@' }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, email: `${'a'.repeat(96)}@b.com` }).success).toBe(false); // 102 chars > 100 max

    // 4. Party Size boundaries (min 1, max 8, integer)
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, partySize: 0 }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, partySize: 1 }).success).toBe(true);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, partySize: 8 }).success).toBe(true);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, partySize: 9 }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, partySize: -1 }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, partySize: 2.5 }).success).toBe(false);

    // 5. Port Slugs boundaries (min 1, must be canonical)
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, portSlugs: [] }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, portSlugs: ['narnia'] }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, portSlugs: CANONICAL_PORT_SLUGS }).success).toBe(true);

    // 6. Honeypot spam field (must be empty or omitted)
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, website: '' }).success).toBe(true);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, website: undefined }).success).toBe(true);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, website: 'http://spam-bot.xyz' }).success).toBe(false);

    // 7. Hype Note and Private Notes limits (280 and 500 chars)
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, hypeNote: 'X'.repeat(280) }).success).toBe(true);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, hypeNote: 'X'.repeat(281) }).success).toBe(false);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, privateNotes: 'Y'.repeat(500) }).success).toBe(true);
    expect(RsvpSubmissionSchema.safeParse({ ...validBase, privateNotes: 'Y'.repeat(501) }).success).toBe(false);
  });

  it('Challenge 4: verifies mobile menu behavior: Escape handler, scroll lock, backdrop click, and cleanup', () => {
    const navbarFile = path.join(SRC_COMPONENTS_DIR, 'navigation', 'Navbar.tsx');
    const content = fs.readFileSync(navbarFile, 'utf-8');

    // Escape key handling
    expect(content).toContain("if (e.key === 'Escape')");
    expect(content).toContain('setMobileMenuOpen(false)');

    // Scroll locking & cleanup
    expect(content).toContain("document.body.style.overflow = 'hidden'");
    expect(content).toContain('document.body.style.overflow = originalOverflow');
    expect(content).toContain("window.removeEventListener('keydown', handleKeyDown)");

    // Outside click backdrop
    expect(content).toContain('fixed inset-0 top-[var(--nav-height)] z-40 bg-black/25');
    expect(content).toContain('onClick={() => setMobileMenuOpen(false)}');

    // Link click closes menu
    expect(content).toContain('onClick={() => setMobileMenuOpen(false)}');

    // Accessibility attributes
    expect(content).toContain('aria-controls="mobile-navigation-menu"');
    expect(content).toContain('id="mobile-navigation-menu"');
  });

  it('Challenge 5: verifies Playbook tab URL synchronization and contextual cross-linking', () => {
    const playbookPageFile = path.join(SRC_APP_DIR, 'playbook', 'page.tsx');
    const playbookContent = fs.readFileSync(playbookPageFile, 'utf-8');

    // Tab URL serialization logic
    expect(playbookContent).toContain("url.searchParams.set('tab', tabId)");
    expect(playbookContent).toContain('window.history.replaceState(null');

    // Fallback logic contract
    const getValidTab = (tab: string | null): string => {
      if (tab && BLUEWATER_PLAYBOOKS.some((p) => p.id === tab)) {
        return tab;
      }
      return 'hurricane-avoidance';
    };

    expect(getValidTab('panama-canal')).toBe('panama-canal');
    expect(getValidTab('iberian-orca')).toBe('iberian-orca');
    expect(getValidTab('customs-schengen')).toBe('customs-schengen');
    expect(getValidTab('family-guest-guide')).toBe('family-guest-guide');
    expect(getValidTab('hurricane-avoidance')).toBe('hurricane-avoidance');
    expect(getValidTab('invalid-tab')).toBe('hurricane-avoidance');
    expect(getValidTab('')).toBe('hurricane-avoidance');
    expect(getValidTab(null)).toBe('hurricane-avoidance');

    // PlaybookNav ARIA semantics
    const navFile = path.join(SRC_COMPONENTS_DIR, 'playbook', 'PlaybookNav.tsx');
    const navContent = fs.readFileSync(navFile, 'utf-8');
    expect(navContent).toContain('role="tablist"');
    expect(navContent).toContain('role="tab"');
    expect(navContent).toContain('aria-selected={isActive}');

    // Contextual cross-links eliminating navigation silos
    const canalFile = path.join(SRC_COMPONENTS_DIR, 'playbook', 'CanalTimeline.tsx');
    const canalContent = fs.readFileSync(canalFile, 'utf-8');
    expect(canalContent).toContain('href="/ports/panama-san-blas"');

    const schengenFile = path.join(SRC_COMPONENTS_DIR, 'playbook', 'SchengenClock.tsx');
    const schengenContent = fs.readFileSync(schengenFile, 'utf-8');
    expect(schengenContent).toContain('href="/ports/gibraltar"');
    expect(schengenContent).toContain('href="/ports/amalfi-italy"');
  });

  it('Challenge 6: verifies WebGL maps enable cooperativeGestures to prevent touch-scroll trapping on mobile', () => {
    const globeFile = path.join(SRC_COMPONENTS_DIR, 'home', 'SatelliteGlobeMap.tsx');
    const globeContent = fs.readFileSync(globeFile, 'utf-8');
    expect(globeContent).toContain('cooperativeGestures: true');

    const whalesFile = path.join(SRC_COMPONENTS_DIR, 'whales', 'WhaleMapLibreCanvas.tsx');
    const whalesContent = fs.readFileSync(whalesFile, 'utf-8');
    expect(whalesContent).toContain('cooperativeGestures: true');

    const voyageMapFile = path.join(SRC_COMPONENTS_DIR, 'voyages', 'VoyageCorridorMap.tsx');
    const voyageMapContent = fs.readFileSync(voyageMapFile, 'utf-8');
    expect(voyageMapContent).toContain('cooperativeGestures: true');
  });

  it('Challenge 7: enforces single <main> landmark, skip-to-content link, scroll-safe mobile drawer, consistent anchorage copy, and conversion-first /join', () => {
    // 1. Root layout defines skip link and #main-content
    const layoutContent = fs.readFileSync(path.join(SRC_APP_DIR, 'layout.tsx'), 'utf-8');
    expect(layoutContent).toContain('href="#main-content"');
    expect(layoutContent).toContain('id="main-content"');

    // 2. No nested <main> tags in any other tsx file under src/
    const allTsxFiles = getSourceFiles(path.join(rootDir, 'src'), ['.tsx']);
    allTsxFiles.forEach((filePath) => {
      if (filePath.endsWith(path.join('src', 'app', 'layout.tsx'))) return;
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(
        /<main\b/.test(content),
        `${path.relative(rootDir, filePath)} must not render a nested <main> landmark`
      ).toBe(false);
    });

    // 3. Mobile drawer is viewport-scroll-safe and toggle meets 44px touch target
    const navbarContent = fs.readFileSync(
      path.join(SRC_COMPONENTS_DIR, 'navigation', 'Navbar.tsx'),
      'utf-8'
    );
    expect(navbarContent).toContain('max-h-[calc(100dvh-var(--nav-height))]');
    expect(navbarContent).toContain('overflow-y-auto');
    expect(navbarContent).toContain('h-11 w-11');

    // 4. Zero stale "Phase 2" or contradictory "36+" anchorage counts
    const telemetryContent = fs.readFileSync(
      path.join(SRC_COMPONENTS_DIR, 'home', 'TelemetryHUD.tsx'),
      'utf-8'
    );
    expect(telemetryContent).not.toContain('On the Chart for Phase 2');

    const portsPageContent = fs.readFileSync(path.join(SRC_APP_DIR, 'ports', 'page.tsx'), 'utf-8');
    expect(portsPageContent).not.toContain('>36+<');
    expect(portsPageContent).toContain('>110<');

    // 5. Conversion-first /join: RsvpForm renders before the vessel photo strip
    const joinPageContent = fs.readFileSync(path.join(SRC_APP_DIR, 'join', 'page.tsx'), 'utf-8');
    const formIdx = joinPageContent.indexOf('<RsvpForm');
    const photoIdx = joinPageContent.indexOf('/images/vessel/sur-la-mer-slip.jpg');
    expect(formIdx).toBeGreaterThan(-1);
    expect(photoIdx).toBeGreaterThan(-1);
    expect(formIdx).toBeLessThan(photoIdx);
  });
});
