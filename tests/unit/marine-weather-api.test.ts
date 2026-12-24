import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  metersToFeet,
  celsiusToFahrenheit,
  kmhToKnots,
  msToKnots,
  computeBarometerTrend,
  degreesToCompass,
  getPortWeatherTarget,
  getNodeWeatherTarget,
  normalizeOpenMeteoResponses,
  createFallbackMarineWeather,
  fetchLiveMarineWeather,
  PORT_APPROACH_TARGETS,
} from '@/lib/marine-weather';
import {
  INLAND_BUOY_STATION_ALLOWLIST,
  ALLOWED_BUOY_HOSTS,
  getAllowlistedBuoyStations,
  isAllowlistedBuoyStation,
  buildNdbcStationUrl,
  parseNdbcRealtimeText,
  fetchInlandBuoyObservation,
} from '@/lib/buoy-adapter';
import { GET } from '@/app/api/marine-weather/route';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';

describe('Live Marine Weather Helper & Route Proxy (Milestone M4)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('Nautical Math & Unit Conversions', () => {
    it('converts meters to feet with 1 decimal precision, handling null/undefined', () => {
      expect(metersToFeet(1.5)).toBe(4.9);
      expect(metersToFeet(0)).toBe(0);
      expect(metersToFeet(2.45)).toBe(8.0);
      expect(metersToFeet(null)).toBeNull();
      expect(metersToFeet(undefined)).toBeNull();
      expect(metersToFeet(NaN)).toBeNull();
    });

    it('converts Celsius to Fahrenheit with 1 decimal precision, handling null/undefined', () => {
      expect(celsiusToFahrenheit(26)).toBe(78.8);
      expect(celsiusToFahrenheit(0)).toBe(32);
      expect(celsiusToFahrenheit(21.4)).toBe(70.5);
      expect(celsiusToFahrenheit(null)).toBeNull();
      expect(celsiusToFahrenheit(undefined)).toBeNull();
      expect(celsiusToFahrenheit(NaN)).toBeNull();
    });

    it('converts wind/wave degrees into 16-point nautical compass headings', () => {
      expect(degreesToCompass(0)).toBe('N');
      expect(degreesToCompass(360)).toBe('N');
      expect(degreesToCompass(45)).toBe('NE');
      expect(degreesToCompass(90)).toBe('E');
      expect(degreesToCompass(135)).toBe('SE');
      expect(degreesToCompass(180)).toBe('S');
      expect(degreesToCompass(225)).toBe('SW');
      expect(degreesToCompass(270)).toBe('W');
      expect(degreesToCompass(315)).toBe('NW');
      expect(degreesToCompass(null)).toBeNull();
      expect(degreesToCompass(undefined)).toBeNull();
    });

    it('rejects ±Infinity and overflow values cleanly across all numeric unit converters', () => {
      expect(metersToFeet(Infinity)).toBeNull();
      expect(metersToFeet(-Infinity)).toBeNull();
      expect(metersToFeet(1e308)).toBeNull();
      expect(celsiusToFahrenheit(Infinity)).toBeNull();
      expect(celsiusToFahrenheit(-Infinity)).toBeNull();
      expect(celsiusToFahrenheit(1e308)).toBeNull();
      expect(kmhToKnots(Infinity)).toBeNull();
      expect(kmhToKnots(-Infinity)).toBeNull();
      expect(msToKnots(Infinity)).toBeNull();
      expect(msToKnots(-Infinity)).toBeNull();
      expect(degreesToCompass(Infinity)).toBeNull();
      expect(degreesToCompass(-Infinity)).toBeNull();
      expect(computeBarometerTrend([Infinity, -Infinity, 1012.0])).toBe('Steady');
    });

    it('computes 3-hour barometric pressure trend according to WMO maritime thresholds (±1.2 hPa)', () => {
      // Delta >= +1.2 hPa -> Rising
      expect(computeBarometerTrend([1012.0, 1012.5, 1013.2, 1014.0])).toBe('Rising');
      expect(computeBarometerTrend([1010.0, 1011.2])).toBe('Rising');

      // Delta <= -1.2 hPa -> Falling
      expect(computeBarometerTrend([1015.0, 1014.0, 1013.2, 1012.5])).toBe('Falling');
      expect(computeBarometerTrend([1020.0, 1018.8])).toBe('Falling');

      // -1.2 < Delta < 1.2 -> Steady
      expect(computeBarometerTrend([1013.0, 1013.2, 1013.1, 1013.3])).toBe('Steady');
      expect(computeBarometerTrend([1013.0, 1014.1])).toBe('Steady');

      // Edge cases: empty or single value
      expect(computeBarometerTrend([])).toBe('Steady');
      expect(computeBarometerTrend([1013.25])).toBe('Steady');
      expect(computeBarometerTrend([null, undefined])).toBe('Steady');
    });
  });

  describe('Port & Approach Coordinates Lookup', () => {
    it('covers all 12 canonical ports with valid primary approaches and offshore weather points', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        const target = getPortWeatherTarget(slug);
        expect(target).not.toBeNull();
        expect(target?.approachId).toBeTruthy();
        expect(target?.pointLabel).toBeTruthy();
        expect(target?.lat).toBeGreaterThanOrEqual(-90);
        expect(target?.lat).toBeLessThanOrEqual(90);
        expect(target?.lon).toBeGreaterThanOrEqual(-180);
        expect(target?.lon).toBeLessThanOrEqual(180);
      }
    });

    it('supports multi-harbor approaches for the 5 regional ports with both canonical and shorthand IDs', () => {
      // Costa Rica: Golfito and Drake
      const golfitoCanonical = getPortWeatherTarget('costa-rica', 'golfo-dulce-golfito');
      const golfitoAlias = getPortWeatherTarget('costa-rica', 'golfito-golfo-dulce');
      const drake = getPortWeatherTarget('costa-rica', 'bahia-drake');
      expect(golfitoCanonical?.approachId).toBe('golfo-dulce-golfito');
      expect(golfitoAlias?.approachId).toBe('golfito-golfo-dulce');
      expect(drake?.approachId).toBe('bahia-drake');
      expect(golfitoCanonical?.lat).not.toEqual(drake?.lat);

      // Panama / San Blas: Shelter Bay and San Blas
      const shelterCanonical = getPortWeatherTarget('panama-san-blas', 'shelter-bay-colon');
      const shelterAlias = getPortWeatherTarget('panama-san-blas', 'shelter-bay-canal');
      const sanBlasCanonical = getPortWeatherTarget('panama-san-blas', 'san-blas-porvenir');
      const sanBlasAlias = getPortWeatherTarget('panama-san-blas', 'san-blas-holandeses');
      expect(shelterCanonical?.approachId).toBe('shelter-bay-colon');
      expect(shelterAlias?.approachId).toBe('shelter-bay-canal');
      expect(sanBlasCanonical?.approachId).toBe('san-blas-porvenir');
      expect(sanBlasAlias?.approachId).toBe('san-blas-holandeses');

      // Exuma Cays: Highbourne and Warderick
      const highbourneCanonical = getPortWeatherTarget('exuma-cays', 'highbourne-cut-inbound');
      const highbourneAlias = getPortWeatherTarget('exuma-cays', 'highbourne-cut');
      const warderickCanonical = getPortWeatherTarget('exuma-cays', 'warderick-staniel-corridor');
      const warderickAlias = getPortWeatherTarget('exuma-cays', 'warderick-staniel');
      expect(highbourneCanonical?.approachId).toBe('highbourne-cut-inbound');
      expect(highbourneAlias?.approachId).toBe('highbourne-cut');
      expect(warderickCanonical?.approachId).toBe('warderick-staniel-corridor');
      expect(warderickAlias?.approachId).toBe('warderick-staniel');

      // Mallorca: Palma Bay and Port de Sóller
      const palmaCanonical = getPortWeatherTarget('mallorca', 'palma-bay-darsena');
      const palmaAlias = getPortWeatherTarget('mallorca', 'palma-bay');
      const sollerCanonical = getPortWeatherTarget('mallorca', 'port-de-soller-calm');
      const sollerAlias = getPortWeatherTarget('mallorca', 'port-de-soller');
      expect(palmaCanonical?.approachId).toBe('palma-bay-darsena');
      expect(palmaAlias?.approachId).toBe('palma-bay');
      expect(sollerCanonical?.approachId).toBe('port-de-soller-calm');
      expect(sollerAlias?.approachId).toBe('port-de-soller');

      // Amalfi: Salerno-Amalfi and Capri-Positano
      const salernoCanonical = getPortWeatherTarget('amalfi-italy', 'salerno-marina-d-arechi');
      const salernoAlias = getPortWeatherTarget('amalfi-italy', 'salerno-amalfi');
      const capriCanonical = getPortWeatherTarget('amalfi-italy', 'capri-marina-grande');
      const capriAlias = getPortWeatherTarget('amalfi-italy', 'capri-positano');
      expect(salernoCanonical?.approachId).toBe('salerno-marina-d-arechi');
      expect(salernoAlias?.approachId).toBe('salerno-amalfi');
      expect(capriCanonical?.approachId).toBe('capri-marina-grande');
      expect(capriAlias?.approachId).toBe('capri-positano');
    });

    it('rejects unknown port slugs and mismatched approach IDs', () => {
      expect(getPortWeatherTarget('atlantis' as CanonicalPortSlug)).toBeNull();
      expect(getPortWeatherTarget('cabo-san-lucas', 'non-existent-approach')).toBeNull();
      expect(getPortWeatherTarget('santa-barbara', 'golfito-golfo-dulce')).toBeNull();
    });
  });

  describe('Response Normalization & Synoptic Downsampling', () => {
    const mockHourlyTimes = Array.from({ length: 72 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 11, 22, i, 0, 0));
      return d.toISOString().slice(0, 16);
    });

    const mockMarineJson = {
      current: {
        wave_height: 1.8,
        wave_direction: 210,
        wave_period: 9.0,
        swell_wave_height: 1.4,
        swell_wave_direction: 205,
        swell_wave_period: 10.2,
        sea_surface_temperature: 22.5,
      },
      hourly: {
        time: mockHourlyTimes,
        wave_height: mockHourlyTimes.map((_, i) => 1.5 + (i % 5) * 0.1),
        wave_direction: mockHourlyTimes.map(() => 210),
        wave_period: mockHourlyTimes.map(() => 8.5),
        swell_wave_height: mockHourlyTimes.map((_, i) => 1.2 + (i % 3) * 0.1),
        swell_wave_direction: mockHourlyTimes.map(() => 205),
        swell_wave_period: mockHourlyTimes.map(() => 9.5),
      },
    };

    const mockForecastJson = {
      current: {
        wind_speed_10m: 16.2,
        wind_direction_10m: 320,
        wind_gusts_10m: 22.8,
        pressure_msl: 1016.4,
      },
      hourly: {
        time: mockHourlyTimes,
        wind_speed_10m: mockHourlyTimes.map((_, i) => 14 + (i % 6)),
        wind_direction_10m: mockHourlyTimes.map(() => 320),
        wind_gusts_10m: mockHourlyTimes.map((_, i) => 18 + (i % 6)),
        pressure_msl: mockHourlyTimes.map((_, i) => 1014.0 + (i * 0.5)),
      },
    };

    it('normalizes full Open-Meteo marine and forecast payloads into live telemetry', () => {
      const result = normalizeOpenMeteoResponses({
        slug: 'cabo-san-lucas',
        approachId: 'cabo-harbor',
        pointLabel: 'Cabo San Lucas Offshore (3 NM S)',
        lat: 22.84,
        lon: -109.89,
        marineJson: mockMarineJson,
        forecastJson: mockForecastJson,
      });

      expect(result.status).toBe('live');
      expect(result.portSlug).toBe('cabo-san-lucas');
      expect(result.approachId).toBe('cabo-harbor');
      expect(result.pointLabel).toBe('Cabo San Lucas Offshore (3 NM S)');
      expect(result.lat).toBe(22.84);
      expect(result.lon).toBe(-109.89);

      // Current conditions check
      expect(result.current.windSpeedKts).toBe(16.2);
      expect(result.current.windGustsKts).toBe(22.8);
      expect(result.current.windDirectionDeg).toBe(320);
      expect(result.current.windDirectionCompass).toBe('NW');
      expect(result.current.waveHeightFt).toBe(5.9); // 1.8m * 3.28084 = 5.905
      expect(result.current.swellHeightFt).toBe(4.6); // 1.4m * 3.28084 = 4.593
      expect(result.current.swellPeriodSec).toBe(10.2);
      expect(result.current.swellDirectionDeg).toBe(205);
      expect(result.current.seaSurfaceTempC).toBe(22.5);
      expect(result.current.seaSurfaceTempF).toBe(72.5); // 22.5 * 1.8 + 32 = 72.5
      expect(result.current.pressureHpa).toBe(1016.4);
      expect(result.current.pressureTrend).toBe('Rising');

      // 72h synoptic downsampling: exactly 12 blocks spaced 6h apart
      expect(result.forecast72h).toHaveLength(12);
      expect(result.forecast72h[0].timeIso).toBe(mockHourlyTimes[0]);
      expect(result.forecast72h[1].timeIso).toBe(mockHourlyTimes[6]);
      expect(result.forecast72h[11].timeIso).toBe(mockHourlyTimes[66]);
      expect(result.forecast72h[0].windSpeedKts).toBeDefined();
      expect(result.forecast72h[0].waveHeightFt).toBeDefined();
    });

    it('resiliently handles coastal/harbor null wave grids with marineJson: null', () => {
      const result = normalizeOpenMeteoResponses({
        slug: 'panama-san-blas',
        approachId: 'shelter-bay-canal',
        pointLabel: 'Colón Seaward',
        lat: 9.42,
        lon: -79.95,
        marineJson: null, // Open-Meteo coastal gap / marine failure
        forecastJson: mockForecastJson,
      });

      expect(result.status).toBe('live');
      expect(result.current.windSpeedKts).toBe(16.2);
      expect(result.current.pressureHpa).toBe(1016.4);
      expect(result.current.waveHeightFt).toBeNull();
      expect(result.current.swellHeightFt).toBeNull();
      expect(result.current.seaSurfaceTempF).toBeNull();

      // Forecast blocks still exist with wind data, but null wave data
      expect(result.forecast72h).toHaveLength(12);
      expect(result.forecast72h[0].windSpeedKts).toBe(14);
      expect(result.forecast72h[0].waveHeightFt).toBeNull();
    });

    it('generates clean fallback response when all upstream data fails', () => {
      const fallback = createFallbackMarineWeather({
        slug: 'gibraltar',
        approachId: 'gibraltar-bay',
        pointLabel: 'Strait of Gibraltar',
        lat: 36.10,
        lon: -5.35,
        reason: 'Upstream Open-Meteo connection timed out',
      });

      expect(fallback.status).toBe('fallback');
      expect(fallback.fallbackReason).toBe('Upstream Open-Meteo connection timed out');
      expect(fallback.portSlug).toBe('gibraltar');
      expect(fallback.current.windSpeedKts).toBeNull();
      expect(fallback.current.waveHeightFt).toBeNull();
      expect(fallback.forecast72h).toEqual([]);
    });
  });

  describe('GET /api/marine-weather Route Handler', () => {
    const makeRequest = (query: string): NextRequest => {
      return new NextRequest(`http://localhost:3000/api/marine-weather?${query}`, {
        method: 'GET',
      });
    };

    it('returns 400 Bad Request if slug is missing or empty', async () => {
      const res = await GET(makeRequest(''));
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toMatch(/slug/i);
    });

    it('returns 400 Bad Request if slug is not a canonical port slug', async () => {
      const res = await GET(makeRequest('slug=atlantis-ruins'));
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toMatch(/slug/i);
    });

    it('returns 400 Bad Request if approach ID is invalid for that port', async () => {
      const res = await GET(makeRequest('slug=cabo-san-lucas&approach=invalid-harbor'));
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toMatch(/approach/i);
    });

    it('defaults to primary approach when approach param is omitted', async () => {
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('marine-api')) {
          return new Response(JSON.stringify({
            current: { wave_height: 1.2, sea_surface_temperature: 20 },
            hourly: { time: ['2026-12-22T00:00'], wave_height: [1.2] },
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(JSON.stringify({
          current: { wind_speed_10m: 12, wind_direction_10m: 280, pressure_msl: 1015 },
          hourly: { time: ['2026-12-22T00:00'], wind_speed_10m: [12], pressure_msl: [1015] },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      });

      const res = await GET(makeRequest('slug=santa-barbara'));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.status).toBe('live');
      expect(json.portSlug).toBe('santa-barbara');
      expect(json.approachId).toBe('sb-harbor-main');
    });

    it('returns 200 OK with live telemetry and Cache-Control header when upstream succeeds', async () => {
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('marine-api')) {
          return new Response(JSON.stringify({
            current: {
              wave_height: 1.6,
              wave_direction: 215,
              wave_period: 8.0,
              swell_wave_height: 1.3,
              swell_wave_direction: 210,
              swell_wave_period: 9.0,
              sea_surface_temperature: 24.0,
            },
            hourly: {
              time: Array.from({ length: 72 }, (_, i) => `2026-12-22T${String(i % 24).padStart(2, '0')}:00`),
              wave_height: Array(72).fill(1.6),
              wave_direction: Array(72).fill(215),
              wave_period: Array(72).fill(8.0),
              swell_wave_height: Array(72).fill(1.3),
              swell_wave_direction: Array(72).fill(210),
              swell_wave_period: Array(72).fill(9.0),
            },
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }

        return new Response(JSON.stringify({
          current: {
            wind_speed_10m: 15.0,
            wind_direction_10m: 300,
            wind_gusts_10m: 21.0,
            pressure_msl: 1016.0,
          },
          hourly: {
            time: Array.from({ length: 72 }, (_, i) => `2026-12-22T${String(i % 24).padStart(2, '0')}:00`),
            wind_speed_10m: Array(72).fill(15.0),
            wind_direction_10m: Array(72).fill(300),
            wind_gusts_10m: Array(72).fill(21.0),
            pressure_msl: Array(72).fill(1016.0),
          },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      });

      const res = await GET(makeRequest('slug=cabo-san-lucas&approach=cabo-harbor'));
      expect(res.status).toBe(200);

      // Cache-Control validation
      const cacheControl = res.headers.get('Cache-Control');
      expect(cacheControl).toContain('s-maxage=900');
      expect(cacheControl).toContain('stale-while-revalidate=1800');

      const json = await res.json();
      expect(json.status).toBe('live');
      expect(json.portSlug).toBe('cabo-san-lucas');
      expect(json.current.windSpeedKts).toBe(15.0);
      expect(json.current.waveHeightFt).toBe(5.2);
    });

    it('returns 200 OK with fallback telemetry when upstream queries fail or timeout', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network timeout after 5000ms'));

      const res = await GET(makeRequest('slug=horta-azores'));
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.status).toBe('fallback');
      expect(json.fallbackReason).toMatch(/timeout|network|unavailable/i);
      expect(json.portSlug).toBe('horta-azores');
      expect(json.current.windSpeedKts).toBeNull();
    });

    it('returns 200 OK with wind data when marine API fails (HTTP 400 inland grid) but forecast API succeeds', async () => {
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('marine-api')) {
          // Open-Meteo returns 400 for land/coastal coordinates outside marine bathymetry model
          return new Response(JSON.stringify({ error: true, reason: 'Coordinates are not in ocean' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        return new Response(JSON.stringify({
          current: {
            wind_speed_10m: 18.5,
            wind_direction_10m: 90,
            wind_gusts_10m: 24.0,
            pressure_msl: 1012.0,
          },
          hourly: {
            time: Array.from({ length: 72 }, (_, i) => `2026-12-22T${String(i % 24).padStart(2, '0')}:00`),
            wind_speed_10m: Array(72).fill(18.5),
            wind_direction_10m: Array(72).fill(90),
            wind_gusts_10m: Array(72).fill(24.0),
            pressure_msl: Array(72).fill(1012.0),
          },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      });

      const res = await GET(makeRequest('slug=costa-rica&approach=golfito-golfo-dulce'));
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.status).toBe('live');
      expect(json.current.windSpeedKts).toBe(18.5);
      expect(json.current.windDirectionCompass).toBe('E');
      expect(json.current.waveHeightFt).toBeNull();
    });
  });

  describe('Multi-Destination ?nodeId= Inland & Coastal Weather Support (Phase 3 / Task 3.3)', () => {
    const makeRequest = (query: string): NextRequest => {
      return new NextRequest(`http://localhost:3000/api/marine-weather?${query}`, {
        method: 'GET',
      });
    };

    const sampleNdbcText = [
      '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP  DEWP  VIS PTDY  TIDE',
      '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC  degC  nmi  hPa    ft',
      '2026 07 15 14 00 240  6.2  8.1   0.9     4   3.2 235 1015.2  21.5  19.8  16.0   MM   MM    MM',
    ].join('\n');

    it('resolves registered NavNodes via getNodeWeatherTarget and rejects SSRF / prototype keys', () => {
      const toronto = getNodeWeatherTarget('toronto');
      expect(toronto).not.toBeNull();
      expect(toronto?.nodeId).toBe('toronto');
      expect(toronto?.isInland).toBe(true);
      expect(toronto?.lat).toBeCloseTo(43.6363, 3);

      const halifax = getNodeWeatherTarget('halifax');
      expect(halifax).not.toBeNull();
      expect(halifax?.isInland).toBe(false);

      expect(getNodeWeatherTarget('http://169.254.169.254')).toBeNull();
      expect(getNodeWeatherTarget('../../etc/passwd')).toBeNull();
      expect(getNodeWeatherTarget('__proto__')).toBeNull();
      expect(getNodeWeatherTarget('constructor')).toBeNull();
      expect(getNodeWeatherTarget('unknown-port')).toBeNull();
      expect(getNodeWeatherTarget('')).toBeNull();
    });

    it('returns HTTP 200 inland-wind-only for ?nodeId=toronto when buoy is unavailable and skips /v1/marine', async () => {
      const calledUrls: string[] = [];
      global.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
        const href = String(url);
        calledUrls.push(href);
        if (href.includes('ndbc.noaa.gov')) {
          return new Response('Not Found', { status: 404 });
        }
        return new Response(
          JSON.stringify({
            current: {
              wind_speed_10m: 11.4,
              wind_direction_10m: 230,
              wind_gusts_10m: 15.8,
              pressure_msl: 1014.6,
            },
            hourly: {
              time: Array.from({ length: 72 }, (_, i) => `2026-07-15T${String(i % 24).padStart(2, '0')}:00`),
              wind_speed_10m: Array(72).fill(11.4),
              wind_direction_10m: Array(72).fill(230),
              wind_gusts_10m: Array(72).fill(15.8),
              pressure_msl: Array(72).fill(1014.6),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      });

      const res = await GET(makeRequest('nodeId=toronto'));
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toContain('s-maxage=900');

      const json = await res.json();
      expect(json.status).toBe('live');
      expect(json.nodeId).toBe('toronto');
      expect(json.portSlug).toBe('toronto');
      expect(json.marineMode).toBe('inland-wind-only');
      expect(json.current.windSpeedKts).toBe(11.4);
      expect(json.current.waveHeightFt).toBeNull();

      // Open-Meteo /v1/marine MUST NOT be called for inland nodes
      expect(calledUrls.some((u) => u.includes('marine-api.open-meteo.com'))).toBe(false);
      expect(calledUrls.some((u) => u.includes('api.open-meteo.com/v1/forecast'))).toBe(true);
    });

    it('enriches ?nodeId=toronto to inland-buoy when allowlisted NDBC station returns valid observations', async () => {
      const calledUrls: string[] = [];
      global.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
        const href = String(url);
        calledUrls.push(href);
        if (href.includes('ndbc.noaa.gov/data/realtime2/45159.txt')) {
          return new Response(sampleNdbcText, {
            status: 200,
            headers: { 'Content-Type': 'text/plain' },
          });
        }
        return new Response(
          JSON.stringify({
            current: {
              wind_speed_10m: 12.0,
              wind_direction_10m: 240,
              wind_gusts_10m: 16.0,
              pressure_msl: 1015.2,
            },
            hourly: {
              time: ['2026-07-15T14:00'],
              wind_speed_10m: [12.0],
              wind_direction_10m: [240],
              wind_gusts_10m: [16.0],
              pressure_msl: [1015.2],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      });

      const res = await GET(makeRequest('nodeId=toronto'));
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.status).toBe('live');
      expect(json.nodeId).toBe('toronto');
      expect(json.marineMode).toBe('inland-buoy');
      expect(json.buoyStationId).toBe('45159');
      expect(json.current.waveHeightFt).toBe(3.0); // 0.9m * 3.28084 = 2.95 -> 3.0
      expect(json.current.seaSurfaceTempC).toBe(19.8);
      expect(calledUrls.some((u) => u.includes('marine-api.open-meteo.com'))).toBe(false);
    });

    it('serves inland ?nodeId=montreal (inland-wind-only) and coastal ?nodeId=halifax (ocean-marine)', async () => {
      const calledUrls: string[] = [];
      global.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
        const href = String(url);
        calledUrls.push(href);
        if (href.includes('marine-api')) {
          return new Response(
            JSON.stringify({
              current: { wave_height: 1.4, sea_surface_temperature: 13.5 },
              hourly: { time: ['2026-07-15T14:00'], wave_height: [1.4] },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            current: { wind_speed_10m: 14.2, wind_direction_10m: 210, pressure_msl: 1013.0 },
            hourly: {
              time: ['2026-07-15T14:00'],
              wind_speed_10m: [14.2],
              wind_direction_10m: [210],
              pressure_msl: [1013.0],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      });

      const mtlRes = await GET(makeRequest('nodeId=montreal'));
      expect(mtlRes.status).toBe(200);
      const mtlJson = await mtlRes.json();
      expect(mtlJson.nodeId).toBe('montreal');
      expect(mtlJson.marineMode).toBe('inland-wind-only');
      expect(calledUrls.some((u) => u.includes('marine-api.open-meteo.com'))).toBe(false);

      calledUrls.length = 0;
      const hfxRes = await GET(makeRequest('nodeId=halifax'));
      expect(hfxRes.status).toBe(200);
      const hfxJson = await hfxRes.json();
      expect(hfxJson.nodeId).toBe('halifax');
      expect(hfxJson.marineMode).toBe('ocean-marine');
      expect(hfxJson.current.waveHeightFt).toBe(4.6);
      expect(calledUrls.some((u) => u.includes('marine-api.open-meteo.com'))).toBe(true);
    });

    it('rejects SSRF, path traversal, prototype-pollution, and unknown nodeId values with HTTP 400', async () => {
      const fetchSpy = vi.fn();
      global.fetch = fetchSpy;

      const badNodeIds = [
        'http://169.254.169.254',
        '../../etc/passwd',
        '__proto__',
        'constructor',
        'unknown-port',
      ];

      for (const badId of badNodeIds) {
        const res = await GET(makeRequest(`nodeId=${encodeURIComponent(badId)}`));
        expect(res.status).toBe(400);
      }

      // Zero outbound network calls on invalid nodeIds
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  describe('Hardened Great Lakes Buoy Adapter (buoy-adapter.ts)', () => {
    it('enforces immutable station and upstream host allowlists and rejects prototype/arbitrary inputs', () => {
      expect(INLAND_BUOY_STATION_ALLOWLIST.toronto).toEqual(['45159', '45012']);
      expect(ALLOWED_BUOY_HOSTS.has('www.ndbc.noaa.gov')).toBe(true);
      expect(ALLOWED_BUOY_HOSTS.has('ndbc.noaa.gov')).toBe(true);
      expect(ALLOWED_BUOY_HOSTS.has('api.weather.gc.ca')).toBe(true);

      expect(getAllowlistedBuoyStations('toronto')).toEqual(['45159', '45012']);
      expect(getAllowlistedBuoyStations('__proto__')).toEqual([]);
      expect(getAllowlistedBuoyStations('constructor')).toEqual([]);
      expect(getAllowlistedBuoyStations('atlantis')).toEqual([]);

      expect(isAllowlistedBuoyStation('toronto', '45159')).toBe(true);
      expect(isAllowlistedBuoyStation('toronto', '45012')).toBe(true);
      expect(isAllowlistedBuoyStation('toronto', '99999')).toBe(false);
      expect(isAllowlistedBuoyStation('toronto', '../etc')).toBe(false);

      expect(buildNdbcStationUrl('45159')).toBe(
        'https://www.ndbc.noaa.gov/data/realtime2/45159.txt'
      );
      expect(buildNdbcStationUrl('45012')).toBe(
        'https://www.ndbc.noaa.gov/data/realtime2/45012.txt'
      );
      expect(buildNdbcStationUrl('http://evil.com')).toBeNull();
      expect(buildNdbcStationUrl('../../etc/passwd')).toBeNull();
      expect(buildNdbcStationUrl('valueOf')).toBeNull();
      expect(buildNdbcStationUrl('toString')).toBeNull();
      expect(buildNdbcStationUrl('99999')).toBeNull();
      expect(buildNdbcStationUrl('evil1234')).toBeNull();
      expect(buildNdbcStationUrl('TORONTO')).toBeNull();
      expect(buildNdbcStationUrl('Toronto')).toBeNull();
    });

    it('parses valid NDBC realtime text and falls back silently to null on timeouts or invalid stations', async () => {
      const sample = [
        '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP  DEWP  VIS PTDY  TIDE',
        '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC  degC  nmi  hPa    ft',
        '2026 07 15 14 00 240  6.2  8.1   0.9     4   3.2 235 1015.2  21.5  19.8  16.0   MM   MM    MM',
      ].join('\n');

      const parsed = parseNdbcRealtimeText(sample, '45159');
      expect(parsed).not.toBeNull();
      expect(parsed?.stationId).toBe('45159');
      expect(parsed?.waveHeightFt).toBe(3.0);
      expect(parsed?.windSpeedKts).toBe(12.1);
      expect(parsed?.windGustKts).toBe(15.7);
      expect(parsed?.pressureHpa).toBe(1015.2);
      expect(parsed?.waterTempC).toBe(19.8);
      expect(parsed?.waterTempF).toBe(67.6);

      // Malformed / HTML payload -> null
      expect(parseNdbcRealtimeText('<html>Error</html>', '45159')).toBeNull();

      // Unlisted node or station makes zero network calls
      const spy = vi.fn().mockRejectedValue(new Error('Timeout'));
      global.fetch = spy;
      expect(await fetchInlandBuoyObservation('__proto__')).toBeNull();
      expect(await fetchInlandBuoyObservation('atlantis')).toBeNull();
      expect(await fetchInlandBuoyObservation('toronto', '99999')).toBeNull();
      expect(spy).not.toHaveBeenCalled();

      // Timeout/error on allowlisted node silently falls back to null without throwing
      expect(await fetchInlandBuoyObservation('toronto')).toBeNull();
      expect(spy).toHaveBeenCalled();
    });

    it('hardens parseNdbcRealtimeText against WDIR=99/PRES=999 clobbering, first-row MM, 2-line feeds, overflow, negatives, and invalid dates', () => {
      // (a) Preserves valid WDIR=99 (099° ESE) and PRES=999 (999 hPa)
      const valid99And999 = [
        '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP',
        '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC',
        '2026 10 15 14 00  99  8.0 10.5   1.2     5   4.1 100    999  12.0  13.5',
      ].join('\n');
      const parsed99 = parseNdbcRealtimeText(valid99And999, '45159');
      expect(parsed99).not.toBeNull();
      expect(parsed99?.windDirectionDeg).toBe(99);
      expect(parsed99?.pressureHpa).toBe(999);

      // (b) Falls back to row 2 when row 1 is all MM
      const firstRowAllMm = [
        '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP',
        '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC',
        '2026 07 15 14 10  MM   MM   MM    MM    MM    MM  MM     MM    MM    MM',
        '2026 07 15 14 00 240  6.2  8.1   0.9     4   3.2 235 1015.2  21.5  19.8',
      ].join('\n');
      const parsedRow2 = parseNdbcRealtimeText(firstRowAllMm, '45159');
      expect(parsedRow2).not.toBeNull();
      expect(parsedRow2?.observedAt).toBe('2026-07-15T14:00:00.000Z');
      expect(parsedRow2?.windSpeedKts).toBe(12.1);
      expect(parsedRow2?.waveHeightFt).toBe(3.0);

      // (c) Accepts valid 2-line feed (header + 1 data row, no #yr units line)
      const twoLineFeed = [
        '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP',
        '2026 07 15 14 00 240  6.2  8.1   0.9     4   3.2 235 1015.2  21.5  19.8',
      ].join('\n');
      const parsedTwoLine = parseNdbcRealtimeText(twoLineFeed, '45012');
      expect(parsedTwoLine).not.toBeNull();
      expect(parsedTwoLine?.stationId).toBe('45012');
      expect(parsedTwoLine?.pressureHpa).toBe(1015.2);

      // (d) Rejects 1e307 / 2e307 overflow (zero Infinity leaks)
      const overflowFeed = [
        '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP',
        '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC',
        '2026 07 15 14 00 240 1e307 1e307 1e307 2e307 2e307 235 2e307 21.5 1e307',
      ].join('\n');
      expect(parseNdbcRealtimeText(overflowFeed, '45159')).toBeNull();

      // (e) Rejects physically impossible negative values & rolled-over invalid dates
      const negativeAndBadDate = [
        '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP',
        '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC',
        '2026 99 99 99 99 -90 -10.0 -20.0 -5.0 -4.0 -3.2 235 -500.0 21.5 -500.0',
      ].join('\n');
      expect(parseNdbcRealtimeText(negativeAndBadDate, '45159')).toBeNull();

      const negativeWithGoodDate = [
        '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP',
        '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC',
        '2026 07 15 14 00 -90 -10.0 -20.0 -5.0 -4.0 -3.2 235 -500.0 21.5 -500.0',
      ].join('\n');
      expect(parseNdbcRealtimeText(negativeWithGoodDate, '45159')).toBeNull();

      const feb31Date = [
        '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP',
        '2026 02 31 12 00 240  6.2  8.1   0.9     4   3.2 235 1015.2  21.5  19.8',
      ].join('\n');
      expect(parseNdbcRealtimeText(feb31Date, '45159')).toBeNull();
    });

    it('enforces inland weather contract and invalid approach rejection in fetchLiveMarineWeather', async () => {
      const calledUrls: string[] = [];
      global.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
        const href = String(url);
        calledUrls.push(href);
        if (href.includes('ndbc.noaa.gov/data/realtime2/45159.txt')) {
          return new Response(
            [
              '#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP',
              '#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC',
              '2026 07 15 14 00 240  6.2  8.1   0.9     4   3.2 235 1015.2  21.5  19.8',
            ].join('\n'),
            { status: 200, headers: { 'Content-Type': 'text/plain' } }
          );
        }
        return new Response(
          JSON.stringify({
            current: {
              wind_speed_10m: 11.4,
              wind_direction_10m: 230,
              wind_gusts_10m: 15.8,
              pressure_msl: 1014.6,
            },
            hourly: {
              time: ['2026-07-15T14:00'],
              wind_speed_10m: [11.4],
              wind_direction_10m: [230],
              wind_gusts_10m: [15.8],
              pressure_msl: [1014.6],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      });

      const torontoWeather = await fetchLiveMarineWeather('toronto');
      expect(torontoWeather.status).toBe('live');
      expect(torontoWeather.nodeId).toBe('toronto');
      expect(torontoWeather.marineMode).toBe('inland-buoy');
      expect(torontoWeather.buoyStationId).toBe('45159');
      expect(calledUrls.some((u) => u.includes('marine-api.open-meteo.com'))).toBe(false);
      expect(calledUrls.some((u) => u.includes('api.open-meteo.com/v1/forecast'))).toBe(true);

      // Invalid approach on canonical port MUST return fallback and NOT silently fall back to node target
      calledUrls.length = 0;
      const invalidApproach = await fetchLiveMarineWeather('santa-barbara', 'invalid-harbor');
      expect(invalidApproach.status).toBe('fallback');
      expect(invalidApproach.fallbackReason).toMatch(/invalid/i);
      expect(calledUrls).toHaveLength(0);
    });
  });
});
