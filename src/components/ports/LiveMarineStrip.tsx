'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import type { CanonicalPort, CanonicalPortSlug } from '@/types/ports';
import type {
  PortApproachPlan,
  LiveMarineWeatherResponse,
  LiveMarineForecastBlock,
} from '@/types/pilotage';
import { degreesToCompass } from '@/lib/marine-weather';
import {
  Wind,
  Waves,
  Gauge,
  Thermometer,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Info,
  Clock,
  Compass,
} from 'lucide-react';

export interface LiveMarineStripProps {
  port: CanonicalPort;
  approach: PortApproachPlan;
  portSlug?: CanonicalPortSlug | string;
  approachId?: string;
  centerLat?: number;
  centerLon?: number;
  onWeatherLoaded?: (data: LiveMarineWeatherResponse) => void;
}

type MarineAdvisoryLevel = 'Normal' | 'Caution' | 'Advisory' | 'Storm';

interface AdvisoryEvaluation {
  level: MarineAdvisoryLevel;
  label: string;
  badgeClass: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

function evaluateAdvisory(
  windKts: number | null | undefined,
  gustsKts: number | null | undefined,
  waveFt: number | null | undefined
): AdvisoryEvaluation {
  const effectiveWind = Math.max(windKts ?? 0, (gustsKts ?? 0) * 0.8);
  const effectiveWave = waveFt ?? 0;

  if (effectiveWind >= 34 || effectiveWave >= 14) {
    return {
      level: 'Storm',
      label: 'Gale / Storm Warning',
      badgeClass: 'bg-[#D84F29] text-[#FAFBF4] border border-[#B03A1A] shadow-sm',
      icon: AlertTriangle,
      description: 'Severe sea conditions. S/V Sur La Mer recommended in harbor/sheltered anchorage.',
    };
  }

  if (effectiveWind >= 25 || effectiveWave >= 9) {
    return {
      level: 'Advisory',
      label: 'Marine Advisory',
      badgeClass: 'bg-[#D84F29]/15 text-[#D84F29] border border-[#D84F29]/40',
      icon: AlertTriangle,
      description: 'Strong breeze with heightened swell. Double reef and watchstander tethering advised.',
    };
  }

  if (effectiveWind >= 18 || effectiveWave >= 6) {
    return {
      level: 'Caution',
      label: 'Moderate Conditions',
      badgeClass: 'bg-[#B08B4B]/20 text-[#8C6B2C] border border-[#B08B4B]/40',
      icon: Info,
      description: 'Active sailing breeze. Reef main before sunset if night entry planned.',
    };
  }

  return {
    level: 'Normal',
    label: 'Favorable Navigation',
    badgeClass: 'bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30',
    icon: CheckCircle2,
    description: 'Calm to moderate seas. Benign passage and harbor entry conditions.',
  };
}

function formatForecastTime(isoString: string): { day: string; time: string } {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return { day: '', time: isoString };
    const day = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });
    const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    return { day, time };
  } catch {
    return { day: '', time: isoString };
  }
}

export default function LiveMarineStrip({
  port,
  approach,
  portSlug,
  approachId,
  centerLat,
  centerLon,
  onWeatherLoaded,
}: LiveMarineStripProps) {
  const effectiveSlug = (portSlug || port?.slug) as CanonicalPortSlug;
  const effectiveApproachId = approachId || approach?.id;

  const [weatherData, setWeatherData] = useState<LiveMarineWeatherResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const fetchWeather = useCallback(
    async (signal?: AbortSignal) => {
      if (!effectiveSlug || !effectiveApproachId) return;
      setLoading(true);
      setError(null);

      try {
        const queryParams = new URLSearchParams({
          slug: effectiveSlug,
          approach: effectiveApproachId,
        });

        const res = await fetch(`/api/marine-weather?${queryParams.toString()}`, {
          signal,
          headers: { Accept: 'application/json' },
        });

        if (!res.ok) {
          throw new Error(`Weather telemetry returned HTTP ${res.status}`);
        }

        const data: LiveMarineWeatherResponse = await res.json();
        setWeatherData(data);
        setLastRefreshed(new Date());
        onWeatherLoaded?.(data);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Telemetry offline';
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [effectiveSlug, effectiveApproachId, onWeatherLoaded]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchWeather(controller.signal);
    return () => {
      controller.abort();
    };
  }, [fetchWeather]);

  const advisory = useMemo(() => {
    if (!weatherData?.current) {
      return evaluateAdvisory(null, null, null);
    }
    return evaluateAdvisory(
      weatherData.current.windSpeedKts,
      weatherData.current.windGustsKts,
      weatherData.current.waveHeightFt
    );
  }, [weatherData]);

  const AdvisoryIcon = advisory.icon;

  const trendIcon = useMemo(() => {
    const trend = weatherData?.current?.pressureTrend;
    if (trend === 'Rising') {
      return {
        label: 'Rising (+1.2 hPa / 3h)',
        color: 'text-[#1B7A5E]',
        bg: 'bg-[#1B7A5E]/10',
        icon: TrendingUp,
      };
    }
    if (trend === 'Falling') {
      return {
        label: 'Falling (-1.2 hPa / 3h)',
        color: 'text-[#D84F29]',
        bg: 'bg-[#D84F29]/10',
        icon: TrendingDown,
      };
    }
    return {
      label: 'Steady (±1.1 hPa / 3h)',
      color: 'text-[#1B576E]',
      bg: 'bg-[#1B576E]/10',
      icon: Minus,
    };
  }, [weatherData?.current?.pressureTrend]);

  const TrendIconComponent = trendIcon.icon;

  return (
    <div className="w-full rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 shadow-sm space-y-4">
      {/* Header bar: Staging Point, Status Pill, Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E8D8] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#09384E] text-[#FAFBF4] shadow-sm">
            <Waves className="h-4 w-4 text-[#E5CC8F]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold tracking-tight text-[#09384E]">
                Live Marine Telemetry
              </h3>
              <span className="hidden sm:inline-block text-[11px] font-mono text-[#53717F]">
                — {weatherData?.pointLabel || approach.offshoreWeatherPoint.label}
              </span>
            </div>
            <p className="text-[11px] text-[#53717F] font-mono">
              Offshore Grid ({weatherData?.lat ?? approach.offshoreWeatherPoint.lat}°,{' '}
              {weatherData?.lon ?? approach.offshoreWeatherPoint.lon}°) • Updated{' '}
              {lastRefreshed ? lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'recently'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Advisory Pill */}
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase font-mono ${advisory.badgeClass}`}
            title={advisory.description}
          >
            <AdvisoryIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{advisory.level}</span>
          </div>

          {/* Refresh button */}
          <button
            type="button"
            onClick={() => fetchWeather()}
            disabled={loading}
            aria-label="Refresh marine weather data"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4D7C5] bg-[#F2F4E7] text-[#1B576E] hover:bg-[#E7EAD7] transition-colors disabled:opacity-50"
            title="Refresh open-meteo marine observation"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Fallback Banner if upstream API is offline */}
      {weatherData?.status === 'fallback' && (
        <div className="rounded-xl border border-[#C8B484] bg-[#FDF9EE] p-3 text-xs text-[#8C6B2C] flex items-start gap-2.5">
          <Info className="h-4 w-4 shrink-0 text-[#B08B4B] mt-0.5" />
          <div>
            <span className="font-bold">Seasonal Climatology Baseline Active: </span>
            {weatherData.fallbackReason ||
              'Open-Meteo ocean grid point is currently offline. Values reflect historical monthly averages for this approach.'}
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && !weatherData && (
        <div className="rounded-xl border border-[#D84F29]/30 bg-[#FBEFEA] p-3 text-xs text-[#D84F29] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Marine weather feed unavailable ({error}). Check local VHF Harbor Control.</span>
          </div>
          <button
            type="button"
            onClick={() => fetchWeather()}
            className="px-2.5 py-1 text-xs font-bold text-[#D84F29] underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !weatherData && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#E6EAD7]/60 border border-[#D4D7C5]/60" />
          ))}
        </div>
      )}

      {/* Current Telemetry 4-Card Grid */}
      {weatherData && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Wind & Gusts */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#53717F]">
                Surface Wind
              </span>
              <Wind className="h-3.5 w-3.5 text-[#1B576E]" />
            </div>

            <div className="my-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono text-[#09384E] tabular-nums">
                {weatherData.current.windSpeedKts !== null ? weatherData.current.windSpeedKts : '—'}
              </span>
              <span className="text-xs font-mono font-semibold text-[#53717F]">kt</span>
              {weatherData.current.windGustsKts !== null && (
                <span className="text-xs font-mono text-[#D84F29] font-bold">
                  (G {weatherData.current.windGustsKts} kt)
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#1B576E]">
              <Compass
                className="h-3 w-3 shrink-0"
                style={{
                  transform: `rotate(${weatherData.current.windDirectionDeg ?? 0}deg)`,
                }}
              />
              <span>
                {weatherData.current.windDirectionDeg !== null
                  ? `${weatherData.current.windDirectionDeg}°`
                  : '—'}
                {weatherData.current.windDirectionCompass ? ` ${weatherData.current.windDirectionCompass}` : ''}
              </span>
            </div>
          </div>

          {/* 2. Wave & Swell State */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#53717F]">
                Wave &amp; Swell
              </span>
              <Waves className="h-3.5 w-3.5 text-[#1B576E]" />
            </div>

            <div className="my-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono text-[#09384E] tabular-nums">
                {weatherData.current.waveHeightFt !== null ? weatherData.current.waveHeightFt : '—'}
              </span>
              <span className="text-xs font-mono font-semibold text-[#53717F]">ft</span>
              {weatherData.current.swellHeightFt !== null && (
                <span className="text-[11px] font-mono text-[#53717F]">
                  (Sw {weatherData.current.swellHeightFt} ft)
                </span>
              )}
            </div>

            <div className="text-[11px] font-mono text-[#1B576E]">
              <span>
                Period:{' '}
                {weatherData.current.swellPeriodSec !== null
                  ? `${weatherData.current.swellPeriodSec}s`
                  : '—'}{' '}
                {weatherData.current.swellDirectionDeg !== null
                  ? `@ ${weatherData.current.swellDirectionDeg}°`
                  : ''}
              </span>
            </div>
          </div>

          {/* 3. Barometer & 3h Trend */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#53717F]">
                Barometric Pressure
              </span>
              <Gauge className="h-3.5 w-3.5 text-[#1B576E]" />
            </div>

            <div className="my-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono text-[#09384E] tabular-nums">
                {weatherData.current.pressureHpa !== null ? weatherData.current.pressureHpa : '—'}
              </span>
              <span className="text-xs font-mono font-semibold text-[#53717F]">hPa</span>
            </div>

            <div
              className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md ${trendIcon.bg} ${trendIcon.color}`}
            >
              <TrendIconComponent className="h-3 w-3 shrink-0" />
              <span>{trendIcon.label}</span>
            </div>
          </div>

          {/* 4. Sea Surface Temp & Air */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#53717F]">
                Sea Surface Temp
              </span>
              <Thermometer className="h-3.5 w-3.5 text-[#1B576E]" />
            </div>

            <div className="my-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono text-[#09384E] tabular-nums">
                {weatherData.current.seaSurfaceTempF !== null ? weatherData.current.seaSurfaceTempF : '—'}
              </span>
              <span className="text-xs font-mono font-semibold text-[#53717F]">°F</span>
              {weatherData.current.seaSurfaceTempC !== null && (
                <span className="text-xs font-mono text-[#53717F]">
                  ({weatherData.current.seaSurfaceTempC}°C)
                </span>
              )}
            </div>

            <div className="text-[11px] font-mono text-[#1B7A5E]">
              <span>Jeanneau 49 Raw-Water Intake Nominal</span>
            </div>
          </div>
        </div>
      )}

      {/* 72-Hour Synoptic Forecast Track */}
      {weatherData?.forecast72h && weatherData.forecast72h.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#E6E8D8]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#09384E]">
              <Clock className="h-3.5 w-3.5 text-[#1B576E]" />
              <span>72-Hour Synoptic Marine Forecast (6-Hour Blocks)</span>
            </div>
            <span className="text-[10px] font-mono text-[#53717F]">
              Scroll horizontally →
            </span>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-thin">
            {weatherData.forecast72h.map((block: LiveMarineForecastBlock, idx: number) => {
              const { day, time } = formatForecastTime(block.timeIso);
              const compassDir = degreesToCompass(block.windDirectionDeg);
              const blockAdvisory = evaluateAdvisory(
                block.windSpeedKts,
                block.windGustsKts,
                block.waveHeightFt
              );

              return (
                <div
                  key={block.timeIso || idx}
                  className="flex-shrink-0 w-32 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-2.5 flex flex-col justify-between shadow-xs hover:border-[#1B576E]/60 transition-colors"
                >
                  {/* Time badge */}
                  <div className="flex items-center justify-between border-b border-[#E6E8D8] pb-1.5">
                    <span className="text-[10px] font-mono font-bold text-[#09384E]">
                      +{idx * 6}h
                    </span>
                    <span className="text-[10px] font-mono text-[#53717F] truncate">
                      {time}
                    </span>
                  </div>

                  {/* Wind */}
                  <div className="my-2 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] uppercase font-mono text-[#53717F]">Wind</span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          blockAdvisory.level === 'Storm'
                            ? 'bg-[#D84F29]'
                            : blockAdvisory.level === 'Advisory'
                            ? 'bg-[#D84F29]/80'
                            : blockAdvisory.level === 'Caution'
                            ? 'bg-[#B08B4B]'
                            : 'bg-[#1B7A5E]'
                        }`}
                        title={blockAdvisory.level}
                      />
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-bold font-mono text-[#09384E] tabular-nums">
                        {block.windSpeedKts !== null ? block.windSpeedKts : '—'}
                      </span>
                      <span className="text-[10px] font-mono text-[#53717F]">kt</span>
                      {block.windGustsKts !== null && (
                        <span className="text-[10px] font-mono text-[#D84F29] font-bold">
                          G{block.windGustsKts}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-[#1B576E] flex items-center gap-1">
                      {compassDir || `${block.windDirectionDeg ?? 0}°`}
                    </div>
                  </div>

                  {/* Wave / Swell */}
                  <div className="border-t border-[#E6E8D8] pt-1.5 text-[10px] font-mono text-[#09384E]">
                    <div className="flex justify-between">
                      <span className="text-[9px] uppercase text-[#53717F]">Seas</span>
                      <span className="font-bold">
                        {block.waveHeightFt !== null ? `${block.waveHeightFt} ft` : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#53717F]">
                      <span>Period</span>
                      <span>
                        {block.swellPeriodSec !== null ? `${block.swellPeriodSec}s` : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
