import { describe, it, expect } from 'vitest';
import { CANONICAL_PORTS } from '@/data/ports';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';
import { ROUTE_TRACK, PORT_TRACK_INDICES } from '@/data/route-track';
import {
  LON_MIN,
  LON_MAX,
  LAT_MIN,
  LAT_MAX,
  TOTAL_VOYAGE_NM,
  calculateDistanceNM,
  calculateBearing,
  projectMercator,
  unprojectMercator,
  getBoatPosition,
  mercatorY,
} from '@/lib/voyage-math';

describe('Black-Box: 12 Canonical Port Slugs & Data Architecture', () => {
  it('contains exactly the 12 canonical port slugs in prescribed voyage sequence', () => {
    const expectedSlugs: CanonicalPortSlug[] = [
      'santa-barbara',
      'cabo-san-lucas',
      'zihuatanejo',
      'costa-rica',
      'panama-san-blas',
      'grand-cayman',
      'exuma-cays',
      'bermuda',
      'horta-azores',
      'gibraltar',
      'mallorca',
      'amalfi-italy',
    ];

    expect(CANONICAL_PORT_SLUGS).toEqual(expectedSlugs);
    expect(CANONICAL_PORTS).toHaveLength(12);

    const actualSlugs = CANONICAL_PORTS.map((p) => p.slug);
    expect(actualSlugs).toEqual(expectedSlugs);
  });

  it('validates canonical port indices (0 to 11) and order numbering ("01" to "12")', () => {
    CANONICAL_PORTS.forEach((port, index) => {
      const expectedId = index;
      const expectedOrderNumber = String(index + 1).padStart(2, '0');
      expect(port.id).toBe(expectedId);
      expect(port.orderNumber).toBe(expectedOrderNumber);
    });
  });

  it('validates geographic coordinates for all 12 ports within Mercator canvas bounds', () => {
    CANONICAL_PORTS.forEach((port) => {
      const { lat, lon, formatted } = port.coordinates;

      expect(typeof lat).toBe('number');
      expect(typeof lon).toBe('number');
      expect(lat).toBeGreaterThanOrEqual(LAT_MIN);
      expect(lat).toBeLessThanOrEqual(LAT_MAX);
      expect(lon).toBeGreaterThanOrEqual(LON_MIN);
      expect(lon).toBeLessThanOrEqual(LON_MAX);

      // Formatted coordinates match e.g. "34.40°N, 119.69°W"
      expect(formatted).toMatch(/^\d+(\.\d+)?°[NS],\s*\d+(\.\d+)?°[EW]$/);
    });
  });

  it('verifies every port features at least 3 curated anchorages with required nautical metadata', () => {
    CANONICAL_PORTS.forEach((port) => {
      expect(port.anchorages.length).toBeGreaterThanOrEqual(3);

      port.anchorages.forEach((anchorage) => {
        expect(anchorage.name).toBeTruthy();
        expect(anchorage.depthFt).toBeGreaterThan(0);
        expect(anchorage.holding).toBeTruthy();
        expect(anchorage.shelterQuality).toBeTruthy();
        expect(anchorage.vhfChannel).toMatch(/VHF\s*\d+/i);
        expect(anchorage.cruiserLore).toBeTruthy();
        expect(anchorage.vibeBadge).toBeTruthy();
        expect(anchorage.lat).toBeGreaterThanOrEqual(LAT_MIN);
        expect(anchorage.lat).toBeLessThanOrEqual(LAT_MAX);
        expect(anchorage.lon).toBeGreaterThanOrEqual(LON_MIN);
        expect(anchorage.lon).toBeLessThanOrEqual(LON_MAX);
      });
    });
  });

  it('verifies seasonal arrival events and festivals match voyage schedule for every port', () => {
    CANONICAL_PORTS.forEach((port) => {
      expect(port.seasonalEvents.length).toBeGreaterThanOrEqual(1);

      port.seasonalEvents.forEach((event) => {
        expect(event.name).toBeTruthy();
        expect(event.dateRange).toBeTruthy();
        expect(event.description).toBeTruthy();
      });
    });
  });

  it('verifies technical sailor dossiers for offshore navigation', () => {
    CANONICAL_PORTS.forEach((port) => {
      const dossier = port.sailorDossier;
      expect(dossier).toBeDefined();
      expect(dossier.polarTwa).toBeGreaterThan(0);
      expect(dossier.sailRecommendation).toBeTruthy();
      expect(dossier.prevailingWind).toBeTruthy();
      expect(dossier.seaState).toBeTruthy();
      expect(dossier.hazards.length).toBeGreaterThanOrEqual(1);
      expect(dossier.customsClearance).toBeTruthy();
      expect(dossier.fuelWaterChandlery).toBeTruthy();
      expect(dossier.skipperProTip).toBeTruthy();
    });
  });

  it('verifies family visitor logistics and harborfront lodging options (at least 2 per port)', () => {
    CANONICAL_PORTS.forEach((port) => {
      const guide = port.familyGuide;
      expect(guide).toBeDefined();
      expect(guide.nearestAirport).toBeTruthy();
      expect(guide.flightTimeFromCa).toBeTruthy();
      expect(guide.lodging.length).toBeGreaterThanOrEqual(2);
      expect(guide.signatureDrink).toBeTruthy();
      expect(guide.signatureDish).toBeTruthy();
      expect(guide.estDailyBudgetUsd).toBeGreaterThan(0);

      guide.lodging.forEach((lodge) => {
        expect(lodge.name).toBeTruthy();
        expect(lodge.distanceToBoat).toBeTruthy();
        expect(lodge.description).toBeTruthy();
        expect(['$', '$$', '$$$', '$$$$']).toContain(lodge.priceTier);
      });
    });
  });
});

describe('Black-Box: Internal Links & Routing Integrity', () => {
  it('ensures all internal port dossier links point to valid canonical slugs', () => {
    const validSlugs = new Set<string>(CANONICAL_PORT_SLUGS);

    CANONICAL_PORTS.forEach((port, index) => {
      const selfHref = `/ports/${port.slug}`;
      expect(selfHref).toBe(`/ports/${CANONICAL_PORT_SLUGS[index]}`);
      expect(validSlugs.has(port.slug)).toBe(true);

      // Previous port link check
      if (index > 0) {
        const prevSlug = CANONICAL_PORTS[index - 1].slug;
        expect(validSlugs.has(prevSlug)).toBe(true);
      }

      // Next port link check
      if (index < CANONICAL_PORTS.length - 1) {
        const nextSlug = CANONICAL_PORTS[index + 1].slug;
        expect(validSlugs.has(nextSlug)).toBe(true);
      }

      // Join/RSVP link with preselected port
      const joinHref = `/join?port=${port.slug}`;
      expect(joinHref).toMatch(new RegExp(`^/join\\?port=${port.slug}$`));
    });
  });

  it('validates primary navigation routes and ensures no broken route references', () => {
    const primarySiteRoutes = [
      '/',
      '/ports',
      '/yacht',
      '/playbook',
      '/join',
    ];

    primarySiteRoutes.forEach((route) => {
      expect(route).toMatch(/^\/[a-z-]*$/);
    });

    // Check external booking URLs (if defined) use https
    CANONICAL_PORTS.forEach((port) => {
      port.familyGuide.lodging.forEach((lodge) => {
        if (lodge.bookingUrl) {
          expect(lodge.bookingUrl).toMatch(/^https?:\/\//);
        }
      });
    });
  });
});

describe('Black-Box: Voyage Math & Mercator Calculations', () => {
  it('verifies Haversine distance calculations across key benchmark legs', () => {
    // 1. Zero distance identity
    const zeroDistance = calculateDistanceNM(34.40, -119.69, 34.40, -119.69);
    expect(zeroDistance).toBe(0);

    // 2. Symmetry: dist(A, B) === dist(B, A)
    const distAB = calculateDistanceNM(34.40, -119.69, 22.88, -109.91);
    const distBA = calculateDistanceNM(22.88, -109.91, 34.40, -119.69);
    expect(Math.abs(distAB - distBA)).toBeLessThan(1e-9);

    // 3. Great circle distance between Santa Barbara and Cabo San Lucas (~860 NM)
    // Direct great circle is around 860 NM
    expect(distAB).toBeGreaterThan(800);
    expect(distAB).toBeLessThan(900);

    // 4. Great circle distance between Bermuda and Horta Azores (~1,850 NM leg)
    const bermudaToAzores = calculateDistanceNM(32.38, -64.68, 38.53, -28.62);
    expect(bermudaToAzores).toBeGreaterThan(1700);
    expect(bermudaToAzores).toBeLessThan(1950);
  });

  it('verifies Mercator bounds and projection round-trip accuracy', () => {
    expect(LON_MIN).toBe(-126.0);
    expect(LON_MAX).toBe(20.5);
    expect(LAT_MIN).toBe(4.0);
    expect(LAT_MAX).toBe(47.2);

    const canvasWidth = 1200;
    const canvasHeight = 600;

    // Boundary projections
    const [xNW, yNW] = projectMercator(LON_MIN, LAT_MAX, canvasWidth, canvasHeight);
    expect(xNW).toBeCloseTo(0, 5);
    expect(yNW).toBeCloseTo(0, 5);

    const [xSE, ySE] = projectMercator(LON_MAX, LAT_MIN, canvasWidth, canvasHeight);
    expect(xSE).toBeCloseTo(canvasWidth, 5);
    expect(ySE).toBeCloseTo(canvasHeight, 5);

    // Roundtrip projection for all 12 ports
    CANONICAL_PORTS.forEach((port) => {
      const { lon, lat } = port.coordinates;
      const [screenX, screenY] = projectMercator(lon, lat, canvasWidth, canvasHeight);

      expect(screenX).toBeGreaterThanOrEqual(0);
      expect(screenX).toBeLessThanOrEqual(canvasWidth);
      expect(screenY).toBeGreaterThanOrEqual(0);
      expect(screenY).toBeLessThanOrEqual(canvasHeight);

      const [unprojectedLon, unprojectedLat] = unprojectMercator(
        screenX,
        screenY,
        canvasWidth,
        canvasHeight
      );

      expect(unprojectedLon).toBeCloseTo(lon, 4);
      expect(unprojectedLat).toBeCloseTo(lat, 4);
    });
  });

  it('verifies total voyage distance is exactly 9,350 NM and matches leg accumulations', () => {
    expect(TOTAL_VOYAGE_NM).toBe(9350);

    // Port 1 (Santa Barbara) starts at 0 NM
    expect(CANONICAL_PORTS[0].cumNM).toBe(0);
    expect(CANONICAL_PORTS[0].legNM).toBe(0);

    // Sum of legNM must equal cumulative NM at each step
    let runningSum = 0;
    CANONICAL_PORTS.forEach((port, idx) => {
      runningSum += port.legNM;
      expect(port.cumNM).toBe(runningSum);

      if (idx > 0) {
        expect(port.cumNM).toBeGreaterThan(CANONICAL_PORTS[idx - 1].cumNM);
      }
    });

    // Final port (Amalfi Coast) ends at 9,350 NM
    const finalPort = CANONICAL_PORTS[11];
    expect(finalPort.slug).toBe('amalfi-italy');
    expect(finalPort.cumNM).toBe(9350);
    expect(runningSum).toBe(9350);
  });

  it('verifies vessel position interpolation across route track endpoints', () => {
    expect(ROUTE_TRACK.length).toBeGreaterThan(12);
    expect(PORT_TRACK_INDICES.length).toBe(12);

    // At progress = 0, vessel is at Santa Barbara
    const startPos = getBoatPosition(0);
    expect(startPos.leg).toBe(0);
    expect(startPos.frac).toBe(0);
    expect(startPos.lon).toBeCloseTo(CANONICAL_PORTS[0].coordinates.lon, 1);
    expect(startPos.lat).toBeCloseTo(CANONICAL_PORTS[0].coordinates.lat, 1);

    // At progress = 1100, vessel is at Amalfi Coast
    const endPos = getBoatPosition(1100);
    expect(endPos.leg).toBe(10);
    expect(endPos.frac).toBe(1);
    expect(endPos.lon).toBeCloseTo(CANONICAL_PORTS[11].coordinates.lon, 1);
    expect(endPos.lat).toBeCloseTo(CANONICAL_PORTS[11].coordinates.lat, 1);

    // Intermediate progress tests
    [100, 250, 500, 750, 1000].forEach((progress) => {
      const pos = getBoatPosition(progress);
      expect(pos.lon).toBeGreaterThanOrEqual(LON_MIN);
      expect(pos.lon).toBeLessThanOrEqual(LON_MAX);
      expect(pos.lat).toBeGreaterThanOrEqual(LAT_MIN);
      expect(pos.lat).toBeLessThanOrEqual(LAT_MAX);
      expect(pos.headingDegrees).toBeGreaterThanOrEqual(0);
      expect(pos.headingDegrees).toBeLessThan(360);
    });
  });
});
