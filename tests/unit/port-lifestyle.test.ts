import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { CANONICAL_PORTS } from '@/data/ports';
import { PORT_LIFESTYLE_GUIDES, getPortLifestyleGuide } from '@/data/port-lifestyle';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function assertValidHttpsUrl(url: string | undefined, label: string) {
  expect(url, `${label} should define a URL`).toBeDefined();
  expect(url, `${label} should start with https://`).toMatch(/^https:\/\/.+/);
}

function assertLocalImageExists(imageUrl: string | undefined, label: string) {
  expect(imageUrl, `${label} should define an imageUrl`).toBeDefined();
  expect(imageUrl, `${label} should be a local /images/ path`).toMatch(/^\/images\/.+/);
  const fullPath = path.join(PUBLIC_DIR, imageUrl!.replace(/^\//, ''));
  expect(fs.existsSync(fullPath), `${label}: file missing on disk at ${fullPath}`).toBe(true);
  const stat = fs.statSync(fullPath);
  expect(stat.size, `${label}: image file is suspiciously tiny (${stat.size}B)`).toBeGreaterThan(10000);
}

describe('Port Lifestyle & Family Guide Enrichment (All 12 Milestones)', () => {
  it('provides a complete lifestyle guide for every canonical port', () => {
    expect(Object.keys(PORT_LIFESTYLE_GUIDES).length).toBe(12);
    CANONICAL_PORTS.forEach((port) => {
      const guide = getPortLifestyleGuide(port.slug);
      expect(guide).toBeDefined();
      expect(guide.slug).toBe(port.slug);
      expect(guide.heroHeadline.length).toBeGreaterThan(10);
      expect(guide.vibeTagline.length).toBeGreaterThan(20);
      expect(guide.eveningEnergy.length).toBeGreaterThan(10);
    });
  });

  it('has 5+ verified local gallery photographs for every milestone', () => {
    CANONICAL_PORTS.forEach((port) => {
      const guide = getPortLifestyleGuide(port.slug);
      expect(guide.gallery.length, `${port.slug} gallery count`).toBeGreaterThanOrEqual(5);
      guide.gallery.forEach((photo, idx) => {
        expect(photo.caption.length).toBeGreaterThan(10);
        expect(photo.locationTag.length).toBeGreaterThan(2);
        assertLocalImageExists(photo.imageUrl, `${port.slug} gallery[${idx}]`);
      });
    });
  });

  it('has 4+ curated restaurants per milestone (6 for Cabo) with valid URLs and verified photos', () => {
    CANONICAL_PORTS.forEach((port) => {
      const guide = getPortLifestyleGuide(port.slug);
      const minRestaurants = port.slug === 'cabo-san-lucas' ? 6 : 4;
      expect(guide.restaurants.length, `${port.slug} restaurants count`).toBeGreaterThanOrEqual(minRestaurants);

      guide.restaurants.forEach((r) => {
        expect(r.name.length).toBeGreaterThan(2);
        expect(r.neighborhood.length).toBeGreaterThan(2);
        expect(r.cuisine.length).toBeGreaterThan(2);
        expect(r.mustOrder.length).toBeGreaterThan(5);
        expect(r.reservationTip.length).toBeGreaterThan(5);
        expect(['$', '$$', '$$$', '$$$$']).toContain(r.priceTier);
        assertValidHttpsUrl(r.url, `${port.slug} restaurant ${r.name}`);
        assertLocalImageExists(r.imageUrl, `${port.slug} restaurant ${r.name}`);
      });
    });
  });

  it('enriches every canonical seasonal event, lodging option, and adventure with links and verified photos', () => {
    CANONICAL_PORTS.forEach((port) => {
      const guide = getPortLifestyleGuide(port.slug);

      // Canonical seasonal events
      port.seasonalEvents.forEach((event) => {
        const enrichment = guide.eventEnrichments[event.name];
        expect(enrichment, `${port.slug} missing eventEnrichment for "${event.name}"`).toBeDefined();
        assertValidHttpsUrl(enrichment.url, `${port.slug} event ${event.name}`);
        expect(enrichment.location.length).toBeGreaterThan(2);
        expect(enrichment.insiderTip.length).toBeGreaterThan(10);
        assertLocalImageExists(enrichment.imageUrl, `${port.slug} event ${event.name}`);
      });

      // Extra events
      expect(guide.extraEvents.length, `${port.slug} extraEvents`).toBeGreaterThanOrEqual(1);
      guide.extraEvents.forEach((event) => {
        assertValidHttpsUrl(event.url, `${port.slug} extraEvent ${event.name}`);
        assertLocalImageExists(event.imageUrl, `${port.slug} extraEvent ${event.name}`);
      });

      // Lodging
      port.familyGuide.lodging.forEach((lodge) => {
        const enrichment = guide.lodgingEnrichments[lodge.name];
        expect(enrichment, `${port.slug} missing lodgingEnrichment for "${lodge.name}"`).toBeDefined();
        assertValidHttpsUrl(enrichment.bookingUrl, `${port.slug} lodging ${lodge.name}`);
        expect(enrichment.vibeTag.length).toBeGreaterThan(2);
        expect(enrichment.highlight.length).toBeGreaterThan(10);
        assertLocalImageExists(enrichment.imageUrl, `${port.slug} lodging ${lodge.name}`);
      });

      // Adventures
      port.familyGuide.adventures.forEach((adv) => {
        const enrichment = guide.adventureEnrichments[adv.title];
        expect(enrichment, `${port.slug} missing adventureEnrichment for "${adv.title}"`).toBeDefined();
        assertValidHttpsUrl(enrichment.url, `${port.slug} adventure ${adv.title}`);
        expect(enrichment.bestTime.length).toBeGreaterThan(3);
        expect(enrichment.proTip.length).toBeGreaterThan(10);
        assertLocalImageExists(enrichment.imageUrl, `${port.slug} adventure ${adv.title}`);
      });
    });
  });

  it('includes 5+ insider tips and a 3-day game plan for every milestone', () => {
    CANONICAL_PORTS.forEach((port) => {
      const guide = getPortLifestyleGuide(port.slug);
      expect(guide.insiderTips.length, `${port.slug} insiderTips`).toBeGreaterThanOrEqual(5);
      guide.insiderTips.forEach((tip) => {
        expect(tip.title.length).toBeGreaterThan(4);
        expect(tip.tip.length).toBeGreaterThan(15);
      });
      expect(guide.idealThreeDayFlow.length, `${port.slug} 3-day plan`).toBe(3);
      guide.idealThreeDayFlow.forEach((day) => {
        expect(day.dayLabel.length).toBeGreaterThan(2);
        expect(day.title.length).toBeGreaterThan(4);
        expect(day.plan.length).toBeGreaterThan(20);
      });
    });
  });
});
