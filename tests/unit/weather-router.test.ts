import { describe, expect, it } from 'vitest';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { resolveVesselProfileByKey } from '@/lib/voyage-dossier';
import {
  createClimatologyFallbackWindow,
  evaluateDepartureWindows,
  isPureInlandWeatherCorridor,
  sampleCorridorWeatherPoints,
} from '@/lib/weather-router';
import type { SamplePoint7DayForecast } from '@/types/weather-router';

const EMOJI_OR_DINGBAT_REGEX =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

function buildHourlyTimestamps(hours: number, startIso = '2026-07-01T00:00:00Z'): string[] {
  const startMs = Date.parse(startIso);
  return Array.from({ length: hours }, (_, h) =>
    new Date(startMs + h * 3_600_000).toISOString().slice(0, 16)
  );
}

function makeConstantForecasts(
  pointCount: number,
  options: {
    hours?: number;
    windKts?: number;
    gustKts?: number;
    windDirDeg?: number;
    pressureHpa?: number;
    waveFt?: number | null;
    wavePeriodSec?: number | null;
    swellFt?: number | null;
    swellPeriodSec?: number | null;
    marineHours?: number;
    mutateHour?: (
      h: number,
      pointIndex: number
    ) => Partial<{
      windKts: number | null;
      gustKts: number | null;
      windDirDeg: number | null;
      pressureHpa: number | null;
      waveFt: number | null;
      wavePeriodSec: number | null;
      swellFt: number | null;
      swellPeriodSec: number | null;
    }>;
  } = {}
): SamplePoint7DayForecast[] {
  const hours = options.hours ?? 240;
  const marineHours = options.marineHours ?? 192;
  const timestamps = buildHourlyTimestamps(hours);

  return Array.from({ length: pointCount }, (_, pointIndex) => {
    const windSpeedKts: Array<number | null> = [];
    const windGustKts: Array<number | null> = [];
    const windDirectionDeg: Array<number | null> = [];
    const pressureHpa: Array<number | null> = [];
    const waveHeightFt: Array<number | null> = [];
    const wavePeriodSec: Array<number | null> = [];
    const swellHeightFt: Array<number | null> = [];
    const swellPeriodSec: Array<number | null> = [];
    const swellDirectionDeg: Array<number | null> = [];

    for (let h = 0; h < hours; h++) {
      const overrides = options.mutateHour?.(h, pointIndex) ?? {};
      windSpeedKts.push(
        'windKts' in overrides ? (overrides.windKts ?? null) : (options.windKts ?? 14)
      );
      windGustKts.push(
        'gustKts' in overrides ? (overrides.gustKts ?? null) : (options.gustKts ?? 17)
      );
      windDirectionDeg.push(
        'windDirDeg' in overrides
          ? (overrides.windDirDeg ?? null)
          : (options.windDirDeg ?? 90)
      );
      pressureHpa.push(
        'pressureHpa' in overrides
          ? (overrides.pressureHpa ?? null)
          : (options.pressureHpa ?? 1016)
      );

      if (h < marineHours) {
        const defaultWave =
          options.waveFt === undefined ? 3.5 : options.waveFt;
        const defaultPeriod =
          options.wavePeriodSec === undefined ? 9 : options.wavePeriodSec;
        const defaultSwell =
          options.swellFt === undefined ? defaultWave : options.swellFt;
        const defaultSwellPeriod =
          options.swellPeriodSec === undefined
            ? defaultPeriod
            : options.swellPeriodSec;

        waveHeightFt.push(
          'waveFt' in overrides ? (overrides.waveFt ?? null) : defaultWave
        );
        wavePeriodSec.push(
          'wavePeriodSec' in overrides
            ? (overrides.wavePeriodSec ?? null)
            : defaultPeriod
        );
        swellHeightFt.push(
          'swellFt' in overrides ? (overrides.swellFt ?? null) : defaultSwell
        );
        swellPeriodSec.push(
          'swellPeriodSec' in overrides
            ? (overrides.swellPeriodSec ?? null)
            : defaultSwellPeriod
        );
        swellDirectionDeg.push(270);
      } else {
        // Strictly null beyond Marine 192h horizon (never coerced to 0)
        waveHeightFt.push(null);
        wavePeriodSec.push(null);
        swellHeightFt.push(null);
        swellPeriodSec.push(null);
        swellDirectionDeg.push(null);
      }
    }

    const hasWave = options.waveFt !== null;

    return {
      pointIndex,
      hourlyTimeUtc: timestamps,
      windSpeedKts,
      windDirectionDeg,
      windGustKts,
      pressureHpa,
      waveHeightFt: hasWave ? waveHeightFt : null,
      wavePeriodSec: hasWave ? wavePeriodSec : null,
      swellHeightFt: hasWave ? swellHeightFt : null,
      swellPeriodSec: hasWave ? swellPeriodSec : null,
      swellDirectionDeg: hasWave ? swellDirectionDeg : null,
    };
  });
}

describe('Weather Router Pure Engine (src/lib/weather-router.ts)', () => {
  describe('sampleCorridorWeatherPoints & marine/inland classification', () => {
    it('samples tahiti-to-fiji cleanly across the ±180° antimeridian staying strictly in the Pacific', () => {
      const edge = CORRIDOR_EDGE_MAP.get('tahiti-to-fiji')!;
      expect(edge).toBeDefined();

      const forwardPts = sampleCorridorWeatherPoints(edge, 'forward', 5);
      expect(forwardPts).toHaveLength(5);
      expect(forwardPts[0].cumulativeNM).toBe(0);
      expect(forwardPts[4].cumulativeNM).toBe(edge.distanceNM);

      for (const pt of forwardPts) {
        expect(pt.lon).toBeGreaterThanOrEqual(-180);
        expect(pt.lon).toBeLessThanOrEqual(180);
        // Must never cut through Greenwich (lon ~ 0); all points remain in South Pacific (|lon| > 140)
        expect(Math.abs(pt.lon)).toBeGreaterThan(140);
        expect(pt.lat).toBeLessThan(-10);
        expect(pt.lat).toBeGreaterThan(-25);
        expect(pt.isInland).toBe(false);
      }

      const reversePts = sampleCorridorWeatherPoints(edge, 'reverse', 5);
      expect(reversePts).toHaveLength(5);
      expect(reversePts[0].lon).toBeCloseTo(forwardPts[4].lon, 2);
      expect(reversePts[4].lon).toBeCloseTo(forwardPts[0].lon, 2);
      for (const pt of reversePts) {
        expect(Math.abs(pt.lon)).toBeGreaterThan(140);
      }
    });

    it('keeps costa-rica-to-panama marine (isInland = false) while marking pure inland corridors inland', () => {
      const panamaEdge = CORRIDOR_EDGE_MAP.get('costa-rica-to-panama')!;
      const seawayEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
      const wellandEdge = CORRIDOR_EDGE_MAP.get('welland-to-chicago')!;

      expect(isPureInlandWeatherCorridor(panamaEdge)).toBe(false);
      expect(isPureInlandWeatherCorridor(seawayEdge)).toBe(true);
      expect(isPureInlandWeatherCorridor(wellandEdge)).toBe(true);

      const panamaPts = sampleCorridorWeatherPoints(panamaEdge, 'forward', 5);
      expect(panamaPts.every((p) => p.isInland === false)).toBe(true);

      const seawayPts = sampleCorridorWeatherPoints(seawayEdge, 'forward', 5);
      expect(seawayPts.every((p) => p.isInland === true)).toBe(true);
    });
  });

  describe('GO / CAUTION / NO_GO departure scoring thresholds', () => {
    const shortCoastalEdge = CORRIDOR_EDGE_MAP.get('gibraltar-to-mallorca')!;

    it('scores favorable beam-reaching breeze with benign seas as GO (>= 70)', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      // Course is ~065°T -> beam reach wind from ~155°T
      const forecasts = makeConstantForecasts(pts.length, {
        windKts: 15,
        gustKts: 18,
        windDirDeg: (pts[0].bearingDeg + 90) % 360,
        waveFt: 3.2,
        wavePeriodSec: 8,
      });

      const analysis = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.windows).toHaveLength(7);
      expect(analysis.windows[0].verdict).toBe('GO');
      expect(analysis.windows[0].score).toBeGreaterThanOrEqual(70);
      expect(analysis.windows[0].peakWaveFt).toBe(3.2);
      expect(analysis.windows[0].horizonTruncated).toBe(false);
      for (const w of analysis.windows) {
        for (const r of w.reasons) {
          expect(r).not.toMatch(EMOJI_OR_DINGBAT_REGEX);
        }
      }
    });

    it('triggers CAUTION for fresh gusts (25-33.9 kt), elevated waves (8-11.9 ft), upwind beat, or moderate barometer drop', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      const gusty = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 19,
          gustKts: 27,
          windDirDeg: beamDir,
          waveFt: 5.0,
        }),
      });
      expect(gusty.windows[0].verdict).toBe('CAUTION');
      expect(gusty.windows[0].score).toBeGreaterThanOrEqual(40);
      expect(gusty.windows[0].score).toBeLessThanOrEqual(69);

      const waveCaution = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 16,
          gustKts: 20,
          windDirDeg: beamDir,
          waveFt: 9.5,
          wavePeriodSec: 10,
        }),
      });
      expect(waveCaution.windows[0].verdict).toBe('CAUTION');

      const upwindBeat = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 19,
          gustKts: 21,
          windDirDeg: (pts[0].bearingDeg + 35) % 360,
          waveFt: 4.5,
        }),
      });
      expect(upwindBeat.windows[0].verdict).toBe('CAUTION');

      const baroDrop = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 14,
          gustKts: 17,
          windDirDeg: beamDir,
          waveFt: 3.5,
          mutateHour: (h) => ({
            pressureHpa: h >= 12 ? 1012.5 : 1015.5, // -3.0 hPa / 3h
          }),
        }),
      });
      expect(baroDrop.windows[0].verdict).toBe('CAUTION');
      expect(baroDrop.windows[0].maxPressureDrop3hHpa).toBeLessThanOrEqual(-2.0);
    });

    it('triggers NO_GO for gale gusts >= 34 kt, sustained >= 28 kt, waves >= 12 ft, steep chop, or rapid barometer drop <= -4 hPa/3h', () => {
      const pts = sampleCorridorWeatherPoints(shortCoastalEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      const galeGust = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 24,
          gustKts: 35,
          windDirDeg: beamDir,
          waveFt: 6,
        }),
      });
      expect(galeGust.windows[0].verdict).toBe('NO_GO');
      expect(galeGust.windows[0].score).toBeLessThanOrEqual(39);

      const bigSeas = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 18,
          gustKts: 22,
          windDirDeg: beamDir,
          waveFt: 12.0,
          wavePeriodSec: 11,
        }),
      });
      expect(bigSeas.windows[0].verdict).toBe('NO_GO');

      const steepChop = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 18,
          gustKts: 22,
          windDirDeg: beamDir,
          waveFt: 8.5,
          wavePeriodSec: 5.5,
        }),
      });
      expect(steepChop.windows[0].verdict).toBe('NO_GO');

      const baroBomb = evaluateDepartureWindows({
        edge: shortCoastalEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: makeConstantForecasts(pts.length, {
          windKts: 15,
          gustKts: 18,
          windDirDeg: beamDir,
          waveFt: 4.0,
          mutateHour: (h) => ({
            pressureHpa: h >= 12 ? 1009.5 : 1014.0, // -4.5 hPa / 3h
          }),
        }),
      });
      expect(baroBomb.windows[0].verdict).toBe('NO_GO');
      expect(baroBomb.windows[0].maxPressureDrop3hHpa).toBeLessThanOrEqual(-4.0);
    });
  });

  describe('Long crossings, Day-6 in-horizon scoring & null Marine tail', () => {
    it('flags horizonTruncated & horizonNote on sb-to-hawaii and never coerces Day-6 null wave tail (192..239h) to 0 ft', () => {
      const hawaiiEdge = CORRIDOR_EDGE_MAP.get('sb-to-hawaii')!;
      const pts = sampleCorridorWeatherPoints(hawaiiEdge, 'forward', 5);
      const beamDir = (pts[0].bearingDeg + 90) % 360;

      // Marine available only through hour 150 so Day-6 departure (hour 152..239) has strictly null wave cells
      const forecasts = makeConstantForecasts(pts.length, {
        hours: 240,
        marineHours: 150,
        windKts: 15,
        gustKts: 19,
        windDirDeg: beamDir,
        waveFt: 5.0,
        wavePeriodSec: 10,
      });

      const analysis = evaluateDepartureWindows({
        edge: hawaiiEdge,
        direction: 'forward',
        vessel: SUR_LA_MER_ENVELOPE,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.horizonNote).toMatch(/Live 7-Day Departure Window/i);
      expect(analysis.windows[0].horizonTruncated).toBe(true);
      expect(analysis.windows[0].liveCoverageNM).toBeGreaterThan(500);
      expect(analysis.windows[0].liveCoverageNM).toBeLessThan(hawaiiEdge.distanceNM);

      // Day 6 starts at hour 152 (past marineHours=150) -> peakWaveFt MUST remain null (never 0)
      const day6 = analysis.windows[6];
      expect(day6.horizonTruncated).toBe(true);
      expect(day6.peakWaveFt).toBeNull();
      // Truncated Day 6 must NOT outscore Day 0 when conditions are otherwise identical
      expect(day6.score).toBeLessThanOrEqual(analysis.windows[0].score);
    });

    it('keeps inland corridors wind-only (peakWaveFt: null) and produces deterministic climatology fallback', () => {
      const seawayEdge = CORRIDOR_EDGE_MAP.get('montreal-to-kingston-seaway')!;
      const shoalVessel = resolveVesselProfileByKey('shoal-cruiser');
      const pts = sampleCorridorWeatherPoints(seawayEdge, 'forward', 5);
      const forecasts = makeConstantForecasts(pts.length, {
        windKts: 12,
        gustKts: 16,
        waveFt: null,
      });

      const analysis = evaluateDepartureWindows({
        edge: seawayEdge,
        direction: 'forward',
        vessel: shoalVessel,
        samplePoints: pts,
        sampleForecasts: forecasts,
      });

      expect(analysis.isInlandCorridor).toBe(true);
      expect(analysis.windows.every((w) => w.peakWaveFt === null)).toBe(true);

      const fallback = createClimatologyFallbackWindow(
        seawayEdge,
        'forward',
        shoalVessel,
        'Upstream timeout',
        new Date('2026-07-15T12:00:00Z')
      );
      expect(fallback.status).toBe('fallback');
      expect(fallback.windows).toHaveLength(7);
      expect(fallback.fallbackReason).toBe('Upstream timeout');
      expect(fallback.isInlandCorridor).toBe(true);
      expect(fallback.windows.every((w) => w.peakWaveFt === null)).toBe(true);
    });
  });
});
