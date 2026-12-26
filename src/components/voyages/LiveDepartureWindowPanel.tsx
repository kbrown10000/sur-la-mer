'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Gauge,
  Radio,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
import { degreesToCompass } from '@/lib/marine-weather';
import { mapVesselIdToQueryParam } from '@/lib/voyage-dossier';
import type { CorridorEdge, NavNode } from '@/types/routing';
import type {
  BuoyObservationWithFreshness,
  CorridorWeatherWindowResponse,
  DepartureWindowVerdict,
} from '@/types/weather-router';
import type { VesselEnvelope } from '@/types/yacht';

export interface LiveDepartureWindowPanelProps {
  edge: CorridorEdge;
  direction: 'forward' | 'reverse';
  vessel: VesselEnvelope;
  fromNode?: NavNode;
  toNode?: NavNode;
  onLoaded?: (analysis: CorridorWeatherWindowResponse | null) => void;
}

const UTC_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function formatUtcDayLabel(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return UTC_DAY_FORMATTER.format(parsed);
}

function formatTransitDuration(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return 'Blocked';
  if (hours < 24) return `${hours.toFixed(1)}h`;
  const days = Math.floor(hours / 24);
  const remHours = Math.round(hours % 24);
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

function formatBuoyAge(ageHours: number): string {
  if (!Number.isFinite(ageHours) || ageHours < 0) return 'Recent';
  const mins = Math.round(ageHours * 60);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  return `${ageHours.toFixed(1)}h ago`;
}

function getVerdictMeta(verdict: DepartureWindowVerdict): {
  label: string;
  badgeClass: string;
  pelagicBadgeClass: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
} {
  switch (verdict) {
    case 'GO':
      return {
        label: 'GO',
        badgeClass: 'bg-[#1B7A5E]/15 text-[#145F49] border-[#1B7A5E]/40',
        pelagicBadgeClass: 'bg-[#1B7A5E] text-[#FAFBF4] border-[#1B7A5E]',
        Icon: CheckCircle2,
      };
    case 'CAUTION':
      return {
        label: 'CAUTION',
        badgeClass: 'bg-[#8C6B2C]/15 text-[#6F5320] border-[#8C6B2C]/40',
        pelagicBadgeClass: 'bg-[#B08B4B] text-[#05202E] border-[#C39F58]',
        Icon: AlertTriangle,
      };
    case 'NO_GO':
      return {
        label: 'NO-GO',
        badgeClass: 'bg-[#D84F29]/15 text-[#A8381A] border-[#D84F29]/40',
        pelagicBadgeClass: 'bg-[#D84F29] text-[#FAFBF4] border-[#D84F29]',
        Icon: ShieldAlert,
      };
  }
}

function getStatusPill(status: CorridorWeatherWindowResponse['status']): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'live':
      return {
        label: 'LIVE 7-DAY FEED',
        className: 'bg-[#1B7A5E]/15 text-[#145F49] border-[#1B7A5E]/40',
      };
    case 'partial':
      return {
        label: 'LIVE WIND · PARTIAL MARINE',
        className: 'bg-[#8C6B2C]/15 text-[#6F5320] border-[#8C6B2C]/40',
      };
    case 'fallback':
      return {
        label: 'CLIMATOLOGY FALLBACK',
        className: 'bg-[#E3F0F0] text-[#09384E] border-[#367684]/40',
      };
  }
}

function BuoyCard({
  roleLabel,
  nodeLabel,
  buoy,
  isInlandCorridor,
}: {
  roleLabel: string;
  nodeLabel: string;
  buoy: BuoyObservationWithFreshness | null;
  isInlandCorridor: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D4D7C5]">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
            {roleLabel} BUOY TELEMETRY
          </p>
          <p className="mt-0.5 font-sans text-xs font-bold text-[#09384E] truncate">
            {nodeLabel}
          </p>
        </div>
        {buoy ? (
          <span className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[#1B7A5E]/40 bg-[#1B7A5E]/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#145F49] tabular-nums">
            <Radio className="h-3 w-3" aria-hidden="true" />
            <span>
              {buoy.stationId} · {formatBuoyAge(buoy.ageHours)}
            </span>
          </span>
        ) : (
          <span className="shrink-0 rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#53717F]">
            {isInlandCorridor
              ? 'Open-Meteo Inland Grid — No Local Buoy'
              : 'Open-Meteo Marine Grid — No Local Buoy'}
          </span>
        )}
      </div>

      {buoy ? (
        <div className="mt-2.5 space-y-2">
          <p className="font-mono text-[10px] text-[#53717F]">
            {buoy.source}
            {buoy.stationName ? ` · ${buoy.stationName}` : ''}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
            <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-1.5">
              <div className="text-[10px] uppercase text-[#53717F]">Wind</div>
              <div className="mt-0.5 font-bold text-[#09384E]">
                {buoy.windSpeedKts !== null
                  ? `${buoy.windSpeedKts} kt${
                      buoy.windDirectionDeg !== null
                        ? ` ${degreesToCompass(buoy.windDirectionDeg) ?? ''}`
                        : ''
                    }`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-1.5">
              <div className="text-[10px] uppercase text-[#53717F]">Seas</div>
              <div className="mt-0.5 font-bold text-[#09384E]">
                {buoy.waveHeightFt !== null
                  ? `${buoy.waveHeightFt} ft${
                      buoy.wavePeriodSec !== null ? ` @ ${buoy.wavePeriodSec}s` : ''
                    }`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-1.5">
              <div className="text-[10px] uppercase text-[#53717F]">Baro</div>
              <div className="mt-0.5 font-bold text-[#09384E]">
                {buoy.pressureHpa !== null ? `${Math.round(buoy.pressureHpa)} hPa` : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2 py-1.5">
              <div className="text-[10px] uppercase text-[#53717F] flex items-center gap-0.5">
                <Thermometer className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                <span>Water</span>
              </div>
              <div className="mt-0.5 font-bold text-[#09384E]">
                {buoy.waterTempF !== null ? `${buoy.waterTempF}°F` : '—'}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-2.5 text-[11px] text-[#53717F] leading-relaxed">
          No fresh NOAA NDBC or Environment Canada station within 6 hours for this port; 7-day
          corridor scoring uses Open-Meteo gridded forecasts.
        </p>
      )}
    </div>
  );
}

export default function LiveDepartureWindowPanel({
  edge,
  direction,
  vessel,
  fromNode,
  toNode,
  onLoaded,
}: LiveDepartureWindowPanelProps) {
  const [data, setData] = useState<CorridorWeatherWindowResponse | null>(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  const vesselParam = mapVesselIdToQueryParam(vessel.id);
  const requestKey = `${edge.id}|${direction}|${vesselParam}`;
  const prevRequestKeyRef = useRef<string>(requestKey);

  const handleRefresh = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  // Clear parent map sample markers when the panel unmounts
  useEffect(() => {
    return () => {
      onLoadedRef.current?.(null);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    if (prevRequestKeyRef.current !== requestKey) {
      prevRequestKeyRef.current = requestKey;
      setData(null);
      setSelectedDayIndex(0);
      onLoadedRef.current?.(null);
    }

    async function loadWeatherWindow() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          edgeId: edge.id,
          direction,
          vessel: vesselParam,
        });
        const res = await fetch(`/api/voyages/weather-window?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Weather window service returned HTTP ${res.status}`);
        }
        const json = (await res.json()) as CorridorWeatherWindowResponse;
        if (!active) return;
        setData(json);
        setSelectedDayIndex(
          Number.isInteger(json.bestWindowIndex) &&
            json.bestWindowIndex >= 0 &&
            json.bestWindowIndex < json.windows.length
            ? json.bestWindowIndex
            : 0
        );
        onLoadedRef.current?.(json);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load live 7-day departure forecast.';
        setError(message);
        onLoadedRef.current?.(null);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadWeatherWindow();

    return () => {
      active = false;
      controller.abort();
    };
  }, [edge.id, direction, vesselParam, requestKey, reloadNonce]);

  const activeData =
    data &&
    data.edgeId === edge.id &&
    data.direction === direction &&
    mapVesselIdToQueryParam(data.vesselId) === vesselParam
      ? data
      : null;

  const bestWindow = activeData?.windows[activeData.bestWindowIndex] ?? null;
  const activeDay =
    activeData?.windows[selectedDayIndex] ??
    bestWindow ??
    activeData?.windows[0] ??
    null;
  const statusPill = activeData ? getStatusPill(activeData.status) : null;
  const originLabel =
    fromNode?.shortName ??
    (direction === 'reverse' ? edge.toNodeId : edge.fromNodeId);
  const destLabel =
    toNode?.shortName ??
    (direction === 'reverse' ? edge.fromNodeId : edge.toNodeId);

  return (
    <div
      data-testid="live-departure-window-panel"
      aria-busy={loading}
      className="mt-5 rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-5 min-w-0"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#D4D7C5]">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            LIVE 7-DAY DEPARTURE WINDOW ADVISOR &bull; POLAR ROUTER &amp; BUOYS
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl sm:text-2xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
              {originLabel} &rarr; {destLabel}
            </h3>
            {statusPill && (
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${statusPill.className}`}
              >
                {statusPill.label}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          aria-label="Refresh live 7-day departure window forecast"
          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] disabled:opacity-50 px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#09384E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{loading ? 'Updating…' : 'Refresh'}</span>
        </button>
      </div>

      {/* Loading / SSR Static Placeholder */}
      {!activeData && !error && (
        <div
          aria-live="polite"
          className="mt-4 rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-4 space-y-3"
        >
          <p className="font-mono text-xs text-[#2D4E5E]">
            Sampling live 7-day Open-Meteo corridor waypoints &amp; NDBC/EC buoy stations…
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Array.from({ length: 4 }, (_, idx) => (
              <div
                key={idx}
                className="h-14 rounded-xl border border-[#D4D7C5] bg-[#E8EBD8]/70 motion-safe:animate-pulse"
              />
            ))}
          </div>
        </div>
      )}

      {/* Error State with Recovery (always shown whenever error is non-null) */}
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[#D84F29]/40 bg-[#D84F29]/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#09384E]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 text-[#D84F29] shrink-0" aria-hidden="true" />
            <span className="leading-relaxed">
              Unable to load live 7-day departure window ({error}). Monthly climatology above remains active.
            </span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] text-white px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2 cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}

      {/* Loaded Live 7-Day Advisor Deck */}
      {activeData && bestWindow && activeDay && (
        <div className="mt-4 space-y-4">
          {/* Horizon Truncation / Fallback Advisory Strip */}
          {activeData.horizonNote && (
            <div className="rounded-xl border border-[#367684]/40 bg-[#E3F0F0] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#09384E]">
              <Clock className="h-4 w-4 text-[#1B576E] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed tabular-nums">{activeData.horizonNote}</p>
            </div>
          )}

          {/* Pelagic Telemetry Summary Strip (Recommended Departure Day) */}
          {(() => {
            const bestMeta = getVerdictMeta(bestWindow.verdict);
            const BestIcon = bestMeta.Icon;
            return (
              <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-4 text-[#FAFBF4]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1B576E]">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58] flex items-center gap-1.5">
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Recommended Departure Window ({activeData.samplePoints.length} Sampled Waypoints)
                    </span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] tabular-nums ${bestMeta.pelagicBadgeClass}`}
                  >
                    <BestIcon className="h-3 w-3" aria-hidden={true} />
                    <span>
                      {bestMeta.label} · Score {bestWindow.score}/100
                    </span>
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase text-[#C39F58]">
                      Best Departure Day
                    </div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-bold tabular-nums">
                      {formatUtcDayLabel(bestWindow.departIso)}
                    </div>
                    <div className="font-mono text-[10px] text-[#CBE3E6] tabular-nums">
                      08:00 UTC · Day {bestWindow.dayIndex + 1} of 7
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase text-[#C39F58]">
                      Best Polar SOG / ETA
                    </div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-bold text-[#CBE3E6] tabular-nums">
                      {bestWindow.avgPolarSogKts.toFixed(1)} kt ·{' '}
                      {formatTransitDuration(bestWindow.estimatedTransitHours)}
                    </div>
                    <div className="font-mono text-[10px] text-[#CBE3E6]/90 tabular-nums">
                      Motoring {bestWindow.motorHoursPct}% · Max heel {bestWindow.maxHeelDeg}°
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase text-[#C39F58] flex items-center gap-1">
                      <Wind className="h-3 w-3" aria-hidden="true" />
                      <span>Peak Wind &amp; Seas</span>
                    </div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-bold tabular-nums">
                      {bestWindow.peakWindKts} kt (G {bestWindow.peakGustKts})
                    </div>
                    <div className="font-mono text-[10px] text-[#CBE3E6]/90 tabular-nums">
                      {bestWindow.peakWaveFt !== null
                        ? `Seas ${bestWindow.peakWaveFt} ft${
                            bestWindow.minSwellPeriodSec !== null
                              ? ` @ ${bestWindow.minSwellPeriodSec}s`
                              : ''
                          }`
                        : activeData.isInlandCorridor
                          ? 'Inland Corridor (Wind Only)'
                          : 'Marine Swell N/A'}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase text-[#C39F58]">
                      Dominant Sail Plan
                    </div>
                    <div className="mt-1 font-sans text-xs font-semibold text-[#FAFBF4] leading-snug">
                      {bestWindow.dominantSailPlan}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 7-Day Ranked Card Strip (HorizontalScrollRail for zero clipping on 1280px & 375px) */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                7-Day Departure Window Matrix (Select Any Day for Breakdown)
              </span>
              <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                {activeData.buoys.coverageNote}
              </span>
            </div>

            <div role="group" aria-label="Select 7-day departure window">
              <HorizontalScrollRail
                label="7-day departure windows"
                activeKey={`day-${activeDay.dayIndex}`}
                itemCount={activeData.windows.length}
                trackClassName="flex items-stretch gap-2.5 overflow-x-auto py-1 no-scrollbar"
                fadeFromClassName="from-[#FAFBF4]"
              >
                {activeData.windows.map((day) => {
                  const isSelected = day.dayIndex === activeDay.dayIndex;
                  const isBest = day.dayIndex === activeData.bestWindowIndex;
                  const meta = getVerdictMeta(day.verdict);
                  const DayIcon = meta.Icon;

                  return (
                    <button
                      key={day.departIso}
                      type="button"
                      data-rail-active={isSelected ? 'true' : undefined}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedDayIndex(day.dayIndex)}
                      className={`min-w-[154px] shrink-0 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
                        isSelected
                          ? 'border-[#09384E] bg-[#F2F4E7] ring-2 ring-[#09384E]/25'
                          : 'border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#F2F4E7]/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-[#09384E] tabular-nums">
                          {formatUtcDayLabel(day.departIso)}
                        </span>
                        {isBest && (
                          <span className="rounded bg-[#09384E] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-[#C39F58]">
                            Best
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${meta.badgeClass}`}
                        >
                          <DayIcon className="h-3 w-3" aria-hidden={true} />
                          <span>{meta.label}</span>
                        </span>
                        <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums">
                          {day.score}
                          <span className="text-[10px] font-normal text-[#53717F]">/100</span>
                        </span>
                      </div>

                      <div className="mt-2.5 space-y-1 font-mono text-[10px] text-[#2D4E5E] tabular-nums">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[#53717F]">Wind/G</span>
                          <span className="font-semibold text-[#09384E]">
                            {day.peakWindKts}/{day.peakGustKts} kt
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[#53717F]">Seas</span>
                          <span className="font-semibold text-[#09384E]">
                            {day.peakWaveFt !== null ? `${day.peakWaveFt} ft` : 'Wind only'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[#53717F]">Polar SOG</span>
                          <span className="font-semibold text-[#1B576E]">
                            {day.avgPolarSogKts.toFixed(1)} kt
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </HorizontalScrollRail>
            </div>
          </div>

          {/* Selected Day Telemetry Breakdown */}
          <div
            aria-live="polite"
            className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/70 p-3.5 text-xs space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D4D7C5]">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#09384E] tabular-nums">
                Selected Departure: {formatUtcDayLabel(activeDay.departIso)} (08:00 UTC)
              </span>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#2D4E5E] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Gauge className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                  <span>
                    Baro:{' '}
                    {activeDay.minPressureHpa !== null
                      ? `${Math.round(activeDay.minPressureHpa)} hPa`
                      : '—'}
                    {activeDay.maxPressureDrop3hHpa <= -1.2
                      ? ` (${activeDay.maxPressureDrop3hHpa} hPa/3h)`
                      : ' (Steady)'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Waves className="h-3 w-3 text-[#1B576E]" aria-hidden="true" />
                  <span>
                    Sail: {activeDay.dominantSailPlan}
                  </span>
                </span>
              </div>
            </div>

            <ul className="space-y-1 text-[#2D4E5E] list-disc pl-4">
              {activeDay.reasons.map((reason) => (
                <li key={reason} className="leading-relaxed">
                  {reason}
                </li>
              ))}
            </ul>
          </div>

          {/* Origin & Destination Live Buoy Sub-Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <BuoyCard
              roleLabel="ORIGIN"
              nodeLabel={originLabel}
              buoy={activeData.buoys.origin}
              isInlandCorridor={activeData.isInlandCorridor}
            />
            <BuoyCard
              roleLabel="DESTINATION"
              nodeLabel={destLabel}
              buoy={activeData.buoys.destination}
              isInlandCorridor={activeData.isInlandCorridor}
            />
          </div>
        </div>
      )}
    </div>
  );
}
