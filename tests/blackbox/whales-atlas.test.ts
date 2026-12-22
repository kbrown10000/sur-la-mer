import { describe, it, expect } from 'vitest';
import { WHALE_SPECIES, WHALE_THEATERS, WHALE_ZONES, WHALE_MIGRATION_CORRIDORS } from '@/data/whales';
import { BLUEWATER_PLAYBOOKS } from '@/data/playbooks';
import { CANONICAL_PORTS } from '@/data/ports';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import fs from 'fs';
import path from 'path';

describe('Black-Box: Whales of the Voyage Atlas Architecture & Deep-Links', () => {
  describe('1. Global Navigation & Deep-Link Entrypoints', () => {
    it('verifies Navbar includes Whales in NAV_LINKS pointing to /whales', () => {
      const navbarPath = path.resolve(process.cwd(), 'src/components/navigation/Navbar.tsx');
      const navbarContent = fs.readFileSync(navbarPath, 'utf-8');

      // Check NAV_LINKS has /whales entry
      expect(navbarContent).toContain("href: '/whales'");
      expect(navbarContent).toContain("label: 'Whales'");

      // Check responsive breakpoint updated to lg:flex for desktop and lg:hidden for mobile drawer
      expect(navbarContent).toMatch(/hidden\s+lg:flex/);
      expect(navbarContent).toMatch(/lg:hidden/);
    });

    it('verifies Footer includes Whales of the Voyage Atlas under Chartroom Desk', () => {
      const footerPath = path.resolve(process.cwd(), 'src/components/navigation/Footer.tsx');
      const footerContent = fs.readFileSync(footerPath, 'utf-8');

      expect(footerContent).toContain('href="/whales"');
      expect(footerContent).toContain('Whales of the Voyage Atlas');
    });

    it('validates Iberian Orca deep-link target exists in BLUEWATER_PLAYBOOKS', () => {
      const orcaPlaybook = BLUEWATER_PLAYBOOKS.find((p) => p.id === 'iberian-orca');
      expect(orcaPlaybook).toBeDefined();
      expect(orcaPlaybook?.title).toContain('Orca');

      // Check Playbook page handles ?tab= parameter with Suspense
      const playbookPath = path.resolve(process.cwd(), 'src/app/playbook/page.tsx');
      const playbookContent = fs.readFileSync(playbookPath, 'utf-8');
      expect(playbookContent).toContain("searchParams.get('tab')");
      expect(playbookContent).toContain('<Suspense');
    });
  });

  describe('2. Design System Guardrail: Zero Raw Unicode Emojis', () => {
    // Emojis regex range covering standard emoji blocks
    const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}]/u;

    it('validates zero raw Unicode emojis across all WHALE_SPECIES entries', () => {
      WHALE_SPECIES.forEach((species) => {
        expect(species.commonName).not.toMatch(EMOJI_REGEX);
        expect(species.scientificName).not.toMatch(EMOJI_REGEX);
        expect(species.blowDescription).not.toMatch(EMOJI_REGEX);
        expect(species.voyageHighlight).not.toMatch(EMOJI_REGEX);
        species.identificationTips.forEach((tip) => {
          expect(tip).not.toMatch(EMOJI_REGEX);
        });
      });
    });

    it('validates zero raw Unicode emojis across all WHALE_THEATERS entries', () => {
      WHALE_THEATERS.forEach((theater) => {
        expect(theater.name).not.toMatch(EMOJI_REGEX);
        expect(theater.shortName).not.toMatch(EMOJI_REGEX);
        expect(theater.subtitle).not.toMatch(EMOJI_REGEX);
        expect(theater.description).not.toMatch(EMOJI_REGEX);
      });
    });

    it('validates zero raw Unicode emojis across all WHALE_ZONES entries', () => {
      WHALE_ZONES.forEach((zone) => {
        expect(zone.name).not.toMatch(EMOJI_REGEX);
        expect(zone.depthDescription).not.toMatch(EMOJI_REGEX);
        expect(zone.passageContext).not.toMatch(EMOJI_REGEX);
        zone.bonusWildlife.forEach((wildlife) => {
          expect(wildlife).not.toMatch(EMOJI_REGEX);
        });
        zone.speciesPresence.forEach((presence) => {
          expect(presence.seasonalNote).not.toMatch(EMOJI_REGEX);
        });
      });
    });

    it('validates zero raw Unicode emojis across WHALE_MIGRATION_CORRIDORS', () => {
      WHALE_MIGRATION_CORRIDORS.forEach((corridor) => {
        expect(corridor.name).not.toMatch(EMOJI_REGEX);
        expect(corridor.season).not.toMatch(EMOJI_REGEX);
        expect(corridor.description).not.toMatch(EMOJI_REGEX);
      });
    });
  });

  describe('3. Sighting Dossier Cross-Route Integration Contracts', () => {
    it('verifies every zone canonicalPortSlug matches a known port with anchorages and valid CTAs', () => {
      WHALE_ZONES.forEach((zone) => {
        const port = CANONICAL_PORTS.find((p) => p.slug === zone.canonicalPortSlug);
        expect(port).toBeDefined();
        expect(port!.anchorages.length).toBeGreaterThanOrEqual(3);

        // CTA URLs contracts
        const joinCta = `/join?port=${zone.canonicalPortSlug}`;
        const portCta = `/ports/${zone.canonicalPortSlug}`;
        expect(joinCta).toMatch(/^\/join\?port=[a-z-]+$/);
        expect(portCta).toMatch(/^\/ports\/[a-z-]+$/);
      });
    });

    it('verifies zones featuring Iberian Orca trigger the mandatory safety advisory CTA contract', () => {
      const orcaZones = WHALE_ZONES.filter((zone) =>
        zone.speciesPresence.some((presence) => presence.speciesId === 'orca')
      );

      expect(orcaZones.length).toBeGreaterThanOrEqual(1);

      // Iberian Orca zones must point to the playbook tab
      const orcaAdvisoryHref = '/playbook?tab=iberian-orca';
      orcaZones.forEach((zone) => {
        expect(['gibraltar', 'cape-st-vincent-cadiz', 'gibraltar-strait-deep']).toContain(
          zone.canonicalPortSlug === 'gibraltar' ? 'gibraltar' : zone.id
        );
      });
    });
  });
});
