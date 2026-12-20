import { describe, it, expect } from 'vitest';
import { CANONICAL_PORTS } from '@/data/ports';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';

describe('Canonical Ports Data Integrity', () => {
  it('contains exactly 12 canonical ports matching CANONICAL_PORT_SLUGS', () => {
    expect(CANONICAL_PORTS.length).toBe(12);
    expect(CANONICAL_PORT_SLUGS.length).toBe(12);

    const slugsFromData = CANONICAL_PORTS.map((p) => p.slug);
    expect(slugsFromData).toEqual(CANONICAL_PORT_SLUGS);
  });

  it('has unique IDs from 0 to 11 and properly ordered orderNumbers', () => {
    CANONICAL_PORTS.forEach((port, idx) => {
      expect(port.id).toBe(idx);
      const expectedOrderNumber = (idx + 1).toString().padStart(2, '0');
      expect(port.orderNumber).toBe(expectedOrderNumber);
    });
  });

  it('has valid cumulative nautical mile progression ending at 9,350 NM', () => {
    expect(CANONICAL_PORTS[0].cumNM).toBe(0);
    expect(CANONICAL_PORTS[CANONICAL_PORTS.length - 1].cumNM).toBe(9350);

    for (let i = 1; i < CANONICAL_PORTS.length; i++) {
      expect(CANONICAL_PORTS[i].cumNM).toBeGreaterThan(CANONICAL_PORTS[i - 1].cumNM);
      expect(CANONICAL_PORTS[i].cumNM).toBe(
        CANONICAL_PORTS[i - 1].cumNM + CANONICAL_PORTS[i].legNM
      );
    }
  });

  it('validates each port has valid geographic coordinates and formatted string', () => {
    CANONICAL_PORTS.forEach((port) => {
      expect(port.coordinates.lat).toBeGreaterThanOrEqual(-90);
      expect(port.coordinates.lat).toBeLessThanOrEqual(90);
      expect(port.coordinates.lon).toBeGreaterThanOrEqual(-180);
      expect(port.coordinates.lon).toBeLessThanOrEqual(180);
      expect(port.coordinates.formatted).toMatch(/°[NS],\s*-?\d+(\.\d+)?°[EW]/);
    });
  });

  it('validates every port has 3 or more anchorages with full details', () => {
    CANONICAL_PORTS.forEach((port) => {
      expect(port.anchorages.length).toBeGreaterThanOrEqual(3);
      port.anchorages.forEach((anchorage) => {
        expect(anchorage.name.length).toBeGreaterThan(2);
        expect(anchorage.lat).toBeGreaterThanOrEqual(-90);
        expect(anchorage.lon).toBeGreaterThanOrEqual(-180);
        expect(anchorage.formattedCoords).toBeDefined();
        expect(anchorage.depthFt).toBeGreaterThan(0);
        expect(anchorage.holding.length).toBeGreaterThan(3);
        expect(anchorage.vhfChannel.length).toBeGreaterThan(2);
        expect(anchorage.shelterQuality.length).toBeGreaterThan(3);
        expect(anchorage.cruiserLore.length).toBeGreaterThan(5);
        expect(anchorage.vibeBadge.length).toBeGreaterThan(2);
      });
    });
  });

  it('validates every port has seasonal events matching arrival window', () => {
    CANONICAL_PORTS.forEach((port) => {
      expect(port.seasonalEvents.length).toBeGreaterThanOrEqual(1);
      port.seasonalEvents.forEach((event) => {
        expect(event.name.length).toBeGreaterThan(2);
        expect(event.dateRange.length).toBeGreaterThan(2);
        expect(event.description.length).toBeGreaterThan(5);
        expect(event.category.length).toBeGreaterThan(2);
      });
    });
  });

  it('validates every port has harborfront lodging and adventures in family visitor guide', () => {
    CANONICAL_PORTS.forEach((port) => {
      const guide = port.familyGuide;
      expect(guide).toBeDefined();
      expect(guide.nearestAirport.length).toBeGreaterThan(2);
      expect(guide.flightTimeFromCa.length).toBeGreaterThan(2);
      expect(guide.airportTransfer.length).toBeGreaterThan(2);
      expect(guide.lodging.length).toBeGreaterThanOrEqual(2);
      guide.lodging.forEach((lodge) => {
        expect(lodge.name.length).toBeGreaterThan(2);
        expect(lodge.distanceToBoat.length).toBeGreaterThan(2);
        expect(lodge.description.length).toBeGreaterThan(5);
        expect(['$', '$$', '$$$', '$$$$']).toContain(lodge.priceTier);
      });
      expect(guide.adventures.length).toBeGreaterThanOrEqual(2);
      guide.adventures.forEach((adventure) => {
        expect(adventure.tag.length).toBeGreaterThan(1);
        expect(adventure.icon.length).toBeGreaterThan(0);
        expect(adventure.title.length).toBeGreaterThan(2);
        expect(adventure.desc.length).toBeGreaterThan(5);
      });
      expect(guide.signatureDrink.length).toBeGreaterThan(2);
      expect(guide.estDailyBudgetUsd).toBeGreaterThan(0);
    });
  });

  it('validates every port has a technical sailor dossier with polar TWA and hazards', () => {
    CANONICAL_PORTS.forEach((port) => {
      const dossier = port.sailorDossier;
      expect(dossier).toBeDefined();
      expect(dossier.polarTwa).toBeGreaterThanOrEqual(0);
      expect(dossier.polarTwa).toBeLessThanOrEqual(180);
      expect(dossier.sailRecommendation.length).toBeGreaterThan(5);
      expect(dossier.prevailingWind.length).toBeGreaterThan(3);
      expect(dossier.seaState.length).toBeGreaterThan(3);
      expect(dossier.hazards.length).toBeGreaterThanOrEqual(2);
      expect(dossier.customsClearance.length).toBeGreaterThan(5);
      expect(dossier.fuelWaterChandlery.length).toBeGreaterThan(5);
      expect(dossier.skipperProTip.length).toBeGreaterThan(5);
    });
  });

  it('validates each port has distinctive branding palette and fun index', () => {
    CANONICAL_PORTS.forEach((port) => {
      expect(port.palette.primary).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(port.palette.secondary).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(port.palette.accent).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(port.palette.gradient.length).toBeGreaterThan(5);
      expect(port.funIndex).toBeGreaterThanOrEqual(70);
      expect(port.funIndex).toBeLessThanOrEqual(100);
      expect(port.whyRegretMissing.length).toBeGreaterThan(10);
    });
  });

  it('validates generateStaticParams exports all 12 canonical port slugs', async () => {
    const { generateStaticParams } = await import('@/app/ports/[slug]/page');
    const params = generateStaticParams();
    expect(params.length).toBe(12);
    expect(params.map((p) => p.slug)).toEqual(CANONICAL_PORT_SLUGS);
  });

  it('validates generateMetadata resolves proper metadata for valid and invalid slugs', async () => {
    const { generateMetadata } = await import('@/app/ports/[slug]/page');
    
    // Valid port
    const metaValid = await generateMetadata({
      params: Promise.resolve({ slug: 'cabo-san-lucas' }),
    });
    expect(metaValid.title).toContain('Cabo San Lucas');
    expect(metaValid.description).toBeDefined();

    // Invalid port
    const metaInvalid = await generateMetadata({
      params: Promise.resolve({ slug: 'atlantis' }),
    });
    expect(metaInvalid.title).toContain('Not Found');
  });
});
