'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CanonicalPort } from '@/types/ports';
import {
  PortApproachPlan,
  LiveMarineWeatherResponse,
  PassagePolarWorkbenchProps as BaseWorkbenchProps,
} from '@/types/pilotage';
import { SAILOR_PASSAGES } from '@/data/sailor-passages';
import {
  evaluatePassageSeason,
  MONTH_SHORT,
  MONTH_FULL,
  computeTrueWindAngle,
} from '@/lib/passage-planner';
import {
  interpolatePolarSpeed,
  getPointOfSailName,
  getOptimalSailConfiguration,
  calculateVesselHeelAngle,
} from '@/lib/polar-math';
import { WindowVerdict } from '@/types/passages';
import SailPolarMiniSVG from './SailPolarMiniSVG';
import {
  Compass,
  Wind,
  Gauge,
  Fuel,
  ShieldAlert,
  SlidersHorizontal,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Waves,
  Anchor,
  Copy,
  Check,
} from 'lucide-react';

export interface PassagePolarWorkbenchProps extends BaseWorkbenchProps {
  approach?: PortApproachPlan;
  legNM?: number;
  liveWeather?: LiveMarineWeatherResponse | null;
  className?: string;
}

const VERDICT_META: Record<
  WindowVerdict,
  { label: string; bg: string; text: string; border: string }
> = {
  optimal: {
    label: 'Optimal Window',
    bg: 'bg-[#1B7A5E]/12',
    text: 'text-[#1B7A5E]',
    border: 'border-[#1B7A5E]/35',
  },
  shoulder: {
    label: 'Shoulder Season',
    bg: 'bg-[#8C6B2C]/15',
    text: 'text-[#8C6B2C]',
    border: 'border-[#8C6B2C]/40',
  },
  caution: {
    label: 'Caution Window',
    bg: 'bg-[#D84F29]/10',
    text: 'text-[#8C6B2C]',
    border: 'border-[#D84F29]/30',
  },
  avoid: {
    label: 'Avoid / Peak Storms',
    bg: 'bg-[#D84F29]/15',
    text: 'text-[#BD3F1D]',
    border: 'border-[#D84F29]/45',
  },
};

export default function PassagePolarWorkbench({
  port,
  approach,
  legNM,
  liveWeather,
  className = '',
}: PassagePolarWorkbenchProps) {
  // Origin port detection & guardrail
  const isOriginPort =
    port.slug === 'santa-barbara' ||
    approach?.id === 'sb-harbor-main' ||
    (typeof legNM === 'number' && legNM === 0);

  // Passage resolution: Santa Barbara maps to sb-to-cabo departure; others map by joinPortSlug
  const passage = useMemo(() => {
    if (port.slug === 'santa-barbara') {
      return SAILOR_PASSAGES[0];
    }
    const matched = SAILOR_PASSAGES.find((p) => p.joinPortSlug === port.slug);
    return matched ?? SAILOR_PASSAGES[0];
  }, [port.slug]);

  // Guaranteed non-zero passage distance to avoid division by zero / NaN
  const effectiveLegNM = useMemo(() => {
    if (typeof legNM === 'number' && legNM > 0) return legNM;
    if (typeof port.legNM === 'number' && port.legNM > 0) return port.legNM;
    return passage.totalNM > 0 ? passage.totalNM : 845;
  }, [legNM, port.legNM, passage.totalNM]);

  // 12-month departure window state
  const [selectedMonth, setSelectedMonth] = useState<number>(
    passage.plannedMonthIndex
  );

  // Interactive wind simulator state
  // Default Planned TWS: use live weather if available, otherwise climatology or 18 kt
  const defaultTws = useMemo(() => {
    if (liveWeather?.current?.windSpeedKts) {
      return Math.round(liveWeather.current.windSpeedKts);
    }
    const clim = passage.monthly[selectedMonth];
    if (clim) {
      return Math.round((clim.windMinKts + clim.windMaxKts) / 2);
    }
    return 18;
  }, [liveWeather, passage, selectedMonth]);

  const [plannedTws, setPlannedTws] = useState<number>(defaultTws);

  // Default Planned TWA: use live weather vs course heading if available, otherwise 120°
  const defaultTwa = useMemo(() => {
    if (liveWeather?.current?.windDirectionDeg) {
      const calc = computeTrueWindAngle(
        passage.courseHeadingDeg,
        liveWeather.current.windDirectionDeg
      );
      return Math.max(38, calc.twa);
    }
    return 120;
  }, [liveWeather, passage.courseHeadingDeg]);

  const [plannedTwa, setPlannedTwa] = useState<number>(defaultTwa);
  const [motorSailingManual, setMotorSailingManual] = useState<boolean>(false);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  // Climatology conditions for the selected departure month
  const climatology = useMemo(() => {
    return evaluatePassageSeason(passage, selectedMonth, 0, 0);
  }, [passage, selectedMonth]);

  // Polar boat speed calculation via bilinear interpolation
  const polarSpeedKts = useMemo(() => {
    if (plannedTwa < 38) return 0;
    return interpolatePolarSpeed(plannedTwa, plannedTws);
  }, [plannedTwa, plannedTws]);

  // Motoring penalty advisory: light air (< 4.5 kts) or in irons (< 38° TWA)
  const isMotoringAdvised = polarSpeedKts < 4.5 || plannedTwa < 38;
  const isMotorSailing = motorSailingManual || isMotoringAdvised;

  // Effective cruising speed over ground
  const cruisingSpeedKts = useMemo(() => {
    if (isMotorSailing) {
      return Number(Math.max(5.5, 6.5 + passage.currentAssistKts).toFixed(1));
    }
    return Number(
      Math.max(1.0, polarSpeedKts + passage.currentAssistKts).toFixed(1)
    );
  }, [isMotorSailing, polarSpeedKts, passage.currentAssistKts]);

  // Passage duration calculation (hours = legNM / speed)
  const passageDurationHours = useMemo(() => {
    return Number((effectiveLegNM / (cruisingSpeedKts || 6.5)).toFixed(1));
  }, [effectiveLegNM, cruisingSpeedKts]);

  const passageDays = Math.floor(passageDurationHours / 24);
  const passageRemainingHours = Math.round(passageDurationHours % 24);

  // Daily run in nautical miles
  const dailyRunNM = Math.round(cruisingSpeedKts * 24);

  // Fuel consumption estimation
  // Yanmar 4JH4-TE Turbocharged Marine Diesel burns ~3.5 L/hr at 2200 RPM cruising speed (6.5 kts)
  // Tank capacity: 360 L (240 L internal + 120 L auxiliary deck jerrycans)
  const fuelMetrics = useMemo(() => {
    const burnRateLph = 3.5;
    const totalCapacityL = 360;

    // Motoring hours: if full motor-sailing, 100% of duration; if sailing, ~12% for harbor/battery/calms
    const estimatedMotoringHours = isMotorSailing
      ? passageDurationHours
      : Math.min(passageDurationHours, Math.max(6, passageDurationHours * 0.12));

    const totalFuelBurnL = Math.round(estimatedMotoringHours * burnRateLph);
    const fuelRemainingL = Math.max(0, totalCapacityL - totalFuelBurnL);
    const reserveMarginPct = Math.round(
      ((totalCapacityL - totalFuelBurnL) / totalCapacityL) * 100
    );
    const maxDieselRangeNM = Math.round((totalCapacityL / burnRateLph) * 6.5);

    return {
      burnRateLph,
      totalCapacityL,
      estimatedMotoringHours: Math.round(estimatedMotoringHours),
      totalFuelBurnL,
      fuelRemainingL,
      reserveMarginPct,
      maxDieselRangeNM,
      isDeficit: totalFuelBurnL > totalCapacityL,
    };
  }, [isMotorSailing, passageDurationHours]);

  // Reef advisory based on TWS
  const reefAdvisory = useMemo(() => {
    if (plannedTws < 16) {
      return {
        stage: 'Full Main + Working Genoa',
        badge: '0–16 kt Light/Moderate',
        color: '#1B7A5E',
        detail: 'Unreefed mainsail with full genoa. Maximum sail plan power.',
      };
    }
    if (plannedTws <= 22) {
      return {
        stage: 'Reef 1 Main + Working Genoa',
        badge: '16–22 kt Fresh Trades',
        color: '#1B576E',
        detail: 'First slab reef in mainsail. Flatten genoa draft to control heel.',
      };
    }
    if (plannedTws <= 28) {
      return {
        stage: 'Reef 2 Main + Furled Headsail',
        badge: '22–28 kt Strong Breeze',
        color: '#8C6B2C',
        detail: 'Second slab reef in mainsail. Furl genoa to 100% working jib.',
      };
    }
    return {
      stage: 'Reef 3 Main / Staysail (Heavy Air Mode)',
      badge: '>28 kt Gale Protocol',
      color: '#D84F29',
      detail: 'Deep 3rd reef or storm trysail with inner staysail. Rig preventers.',
    };
  }, [plannedTws]);

  // Heel angle and crew comfort rating
  const heelAngle = useMemo(() => {
    return calculateVesselHeelAngle(plannedTwa, plannedTws);
  }, [plannedTwa, plannedTws]);

  const comfortRating = useMemo(() => {
    if (plannedTwa < 42 && plannedTws >= 22) {
      return {
        level: 'Severe Pounding / Fatigue Risk',
        score: '1 / 5',
        color: '#D84F29',
        badgeBg: 'bg-[#D84F29]/15 text-[#BD3F1D] border-[#D84F29]/35',
        detail: 'Hard beat to windward into steep head seas. Heavy pitching and spray.',
      };
    }
    if (plannedTwa < 55) {
      return {
        level: 'Brisk Upwind Beat',
        score: '2 / 5',
        color: '#8C6B2C',
        badgeBg: 'bg-[#8C6B2C]/15 text-[#8C6B2C] border-[#8C6B2C]/35',
        detail: 'Close-hauled motion, steady 16°–20° heel. Lee cloths recommended.',
      };
    }
    if (plannedTwa >= 110 && plannedTwa <= 145) {
      return {
        level: 'High Comfort / Velvet Slooping',
        score: '5 / 5',
        color: '#1B7A5E',
        badgeBg: 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/35',
        detail: 'Broad reach trade-wind sweet spot. Flat sailing, minimal heel (<8°), effortless surfing.',
      };
    }
    if (plannedTwa > 145 && plannedTws >= 22) {
      return {
        level: 'Rhythmic Downwind Roll',
        score: '3 / 5',
        color: '#1B576E',
        badgeBg: 'bg-[#1B576E]/15 text-[#1B576E] border-[#1B576E]/35',
        detail: 'Deep downwind run with rolling quartering swell. Boom preventer essential.',
      };
    }
    if (plannedTws < 8) {
      return {
        level: 'Calm Seas / Motor-Sailing',
        score: '3 / 5',
        color: '#1B576E',
        badgeBg: 'bg-[#1B576E]/15 text-[#1B576E] border-[#1B576E]/35',
        detail: 'Quiet sea surface with steady Yanmar diesel propulsion.',
      };
    }
    return {
      level: 'Fast & Balanced Reaching',
      score: '4 / 5',
      color: '#1B7A5E',
      badgeBg: 'bg-[#1B7A5E]/15 text-[#1B7A5E] border-[#1B7A5E]/35',
      detail: 'Beam reaching in active breeze. Dry cockpit, responsive twin wheels.',
    };
  }, [plannedTwa, plannedTws]);

  // Point of sail name
  const pointOfSail = getPointOfSailName(plannedTwa);
  const tacticalSailPlan = getOptimalSailConfiguration(plannedTwa, plannedTws);

  // Copy departure manifest summary to clipboard
  const handleCopySummary = async () => {
    const text = [
      `=== S/V SUR LA MER PASSAGE PLAN ===`,
      `Route: ${passage.fromName} → ${passage.toName} (${effectiveLegNM} NM)`,
      `Planned Departure: ${MONTH_FULL[selectedMonth]} (${climatology.verdict.toUpperCase()})`,
      `True Wind: ${plannedTws} kts @ ${plannedTwa}° TWA (${pointOfSail})`,
      `Jeanneau 49 Polar Speed: ${polarSpeedKts} kts | Cruising SOG: ${cruisingSpeedKts} kts`,
      `Estimated Passage Duration: ${passageDays}d ${passageRemainingHours}h (${passageDurationHours} hrs)`,
      `Reef Advisory: ${reefAdvisory.stage}`,
      `Fuel Consumption: ${fuelMetrics.totalFuelBurnL} L burned / ${fuelMetrics.fuelRemainingL} L remaining (${fuelMetrics.reserveMarginPct}% margin)`,
      `Comfort Rating: ${comfortRating.level} (${comfortRating.score})`,
      `Motor-Sailing: ${isMotorSailing ? 'ACTIVE (Yanmar 4JH4-TE @ 2200 RPM)' : 'STANDBY'}`,
      `===================================`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      // Fallback
    }
  };

  const handleResetToTrades = () => {
    setPlannedTws(18);
    setPlannedTwa(120);
    setMotorSailingManual(false);
  };

  return (
    <section
      className={`rounded-3xl border border-[#D8DECD] bg-[#F2F4E7] p-6 lg:p-8 shadow-sm space-y-6 ${className}`}
      aria-labelledby="passage-workbench-heading"
    >
      {/* Workbench Header & Origin Guardrail Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#D8DECD]">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#8C6B2C]">
              Passage &amp; Polar Departure Workbench
            </span>
            {isOriginPort ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#1B7A5E]/15 text-[#1B7A5E] border border-[#1B7A5E]/30">
                <Sparkles className="w-3 h-3" />
                Expedition Launch &bull; Outbound Shakedown
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#09384E]/10 text-[#09384E] border border-[#09384E]/20">
                Leg {passage.legNumber} &bull; {passage.shortTitle}
              </span>
            )}
          </div>
          <h2
            id="passage-workbench-heading"
            className="font-serif text-2xl lg:text-3xl font-bold text-[#09384E] tracking-tight"
          >
            {isOriginPort
              ? `Santa Barbara Departure Preview → Cabo (${effectiveLegNM} NM)`
              : `${passage.fromName} → ${passage.toName} (${effectiveLegNM} NM)`}
          </h2>
          <p className="text-xs text-[#53717F] mt-1">
            Jeanneau Sun Odyssey 49 performance simulator &middot; Yanmar 4JH4-TE telemetry &middot; 360 L fuel margin
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetToTrades}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D8DECD] bg-[#FAFBF4] text-[#09384E] text-xs font-mono font-semibold hover:bg-[#E5EAD8] transition-colors shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#53717F]" />
            <span>Reset Trades</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#09384E] bg-[#09384E] text-[#FAFBF4] text-xs font-mono font-bold hover:bg-[#1B576E] transition-colors shadow-sm"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#1B7A5E]" />
                <span>Copied Plan</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Manifest</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 12-Month Departure Window Selector Ribbon */}
      <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-bold text-[#09384E] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#8C6B2C]" />
            12-Month Climatological Departure Window
          </span>
          <span className="text-[11px] text-[#53717F] font-mono">
            Target: <strong className="text-[#09384E]">{passage.plannedWindowLabel}</strong>
          </span>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
          {MONTH_SHORT.map((short, idx) => {
            const clim = passage.monthly[idx] ?? passage.monthly[0];
            const meta = VERDICT_META[clim.verdict];
            const isSelected = selectedMonth === idx;
            const isBest = passage.bestMonths.includes(idx);

            return (
              <button
                key={short}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedMonth(idx)}
                className={`relative flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all ${
                  isSelected
                    ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm scale-[1.02]'
                    : `${meta.bg} ${meta.border} ${meta.text} hover:opacity-90`
                }`}
              >
                {isBest && (
                  <span
                    className={`absolute -top-1 -right-1 w-2 h-2 rounded-full ${
                      isSelected ? 'bg-[#1B7A5E]' : 'bg-[#1B7A5E]'
                    }`}
                    title="Optimal Seasonal Month"
                  />
                )}
                <span className="font-mono text-xs font-bold">{short}</span>
                <span
                  className={`text-[9px] font-mono ${
                    isSelected ? 'text-[#FAFBF4]/80' : 'opacity-85'
                  }`}
                >
                  {clim.windMinKts}-{clim.windMaxKts}k
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Month Seasonal Note */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#D8DECD]/60 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                VERDICT_META[climatology.verdict].bg
              } ${VERDICT_META[climatology.verdict].text} border ${
                VERDICT_META[climatology.verdict].border
              }`}
            >
              {VERDICT_META[climatology.verdict].label}
            </span>
            <span className="text-[#09384E] font-medium text-[11px]">
              {climatology.seasonalNote}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#53717F] shrink-0">
            Swell: {climatology.swellFt} &middot; Storm Risk: {climatology.stormRiskPct}%
          </span>
        </div>
      </div>

      {/* Main 2-Column Deck: Left = Interactive Controls & Telemetry, Right = Jeanneau 49 Polar SVG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Simulator Sliders & Deep Telemetry */}
        <div className="lg:col-span-7 space-y-5">
          {/* Interactive Wind & Departure Sliders */}
          <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 space-y-5 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-[#D8DECD]">
              <span className="font-mono text-xs font-bold text-[#09384E] uppercase tracking-wider flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-[#1B576E]" />
                Interactive Wind &amp; Heading Simulator
              </span>
              {liveWeather?.current?.windSpeedKts && (
                <span className="text-[10px] font-mono text-[#1B7A5E] bg-[#1B7A5E]/10 border border-[#1B7A5E]/20 px-2 py-0.5 rounded-full">
                  Live Offshore: {Math.round(liveWeather.current.windSpeedKts)} kts
                </span>
              )}
            </div>

            {/* Slider 1: Planned True Wind Speed (TWS) 5 to 35 kts */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="planned-tws-slider"
                  className="font-mono font-semibold text-[#09384E] flex items-center gap-1.5"
                >
                  <Wind className="w-3.5 h-3.5 text-[#1B576E]" />
                  Planned True Wind Speed (TWS)
                </label>
                <span className="font-mono font-bold text-[#09384E] tabular-nums text-sm bg-[#F2F4E7] px-2 py-0.5 rounded border border-[#D8DECD]">
                  {plannedTws} kts
                </span>
              </div>
              <input
                id="planned-tws-slider"
                type="range"
                min="5"
                max="35"
                step="1"
                value={plannedTws}
                onChange={(e) => setPlannedTws(Number(e.target.value))}
                className="w-full accent-[#09384E] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#53717F]">
                <span>5 kts (Light)</span>
                <span>15 kts (Trades)</span>
                <span>25 kts (Fresh)</span>
                <span>35 kts (Gale)</span>
              </div>
            </div>

            {/* Slider 2: Planned True Wind Angle (TWA) 0° to 180° */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="planned-twa-slider"
                  className="font-mono font-semibold text-[#09384E] flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5 text-[#8C6B2C]" />
                  Planned True Wind Angle (TWA) &middot; {pointOfSail}
                </label>
                <span className="font-mono font-bold text-[#09384E] tabular-nums text-sm bg-[#F2F4E7] px-2 py-0.5 rounded border border-[#D8DECD]">
                  {plannedTwa}&deg;
                </span>
              </div>
              <input
                id="planned-twa-slider"
                type="range"
                min="0"
                max="180"
                step="5"
                value={plannedTwa}
                onChange={(e) => setPlannedTwa(Number(e.target.value))}
                className="w-full accent-[#09384E] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#53717F]">
                <span className="text-[#D84F29] font-bold">0° (Irons)</span>
                <span>45° (Hauled)</span>
                <span>90° (Beam)</span>
                <span>135° (Broad)</span>
                <span>180° (Run)</span>
              </div>
            </div>

            {/* Motoring Mode Toggle */}
            <div className="pt-3 border-t border-[#D8DECD] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Fuel className="w-4 h-4 text-[#8C6B2C]" />
                <div>
                  <span className="font-mono font-bold text-[#09384E]">
                    Motor-Sailing Mode (Yanmar 4JH4-TE @ 2200 RPM)
                  </span>
                  <p className="text-[10px] text-[#53717F]">
                    {isMotoringAdvised
                      ? 'Auto-engaged due to light air (<4.5 kt) or in irons (<38°)'
                      : 'Manual diesel assist override'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-pressed={isMotorSailing}
                onClick={() => setMotorSailingManual((prev) => !prev)}
                className={`px-3 py-1 rounded-xl font-mono text-xs font-bold border transition-colors ${
                  isMotorSailing
                    ? 'bg-[#1B7A5E] text-[#FAFBF4] border-[#1B7A5E]'
                    : 'bg-[#F2F4E7] text-[#53717F] border-[#D8DECD] hover:bg-[#E5EAD8]'
                }`}
              >
                {isMotorSailing ? 'DIESEL ON' : 'SAIL ONLY'}
              </button>
            </div>
          </div>

          {/* Motoring Penalty Advisory Banner (if triggered) */}
          {isMotoringAdvised && (
            <div className="rounded-2xl border border-[#D84F29]/30 bg-[#FAFBF4] p-4 flex items-start gap-3 shadow-sm">
              <ShieldAlert className="w-5 h-5 text-[#D84F29] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-mono font-bold text-[#D84F29] uppercase tracking-wider text-[11px]">
                  Motoring / Motor-Sailing Advisory Active
                </p>
                <p className="text-[#09384E] leading-relaxed">
                  {plannedTwa < 38
                    ? 'In Irons (<38° TWA): Vessel cannot generate aerodynamic lift. Yanmar diesel cruising speed (6.5 kts) applied.'
                    : 'Light Air (<4.5 kts Vb): Polar speed falls below offshore voyage schedule. Yanmar diesel motor-sailing advised at 6.5 kts.'}
                </p>
              </div>
            </div>
          )}

          {/* Telemetry Metric Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Speed Over Ground */}
            <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-[#53717F] uppercase tracking-wider">
                <span>Cruising SOG</span>
                <Gauge className="w-3.5 h-3.5 text-[#1B576E]" />
              </div>
              <p className="font-mono text-xl font-bold text-[#09384E] tabular-nums">
                {cruisingSpeedKts.toFixed(1)}{' '}
                <span className="text-xs font-normal text-[#53717F]">kts</span>
              </p>
              <p className="text-[10px] text-[#53717F] font-mono">
                {isMotorSailing ? 'Diesel @ 6.5 kts' : `Polar Vb: ${polarSpeedKts.toFixed(1)}k`}
              </p>
            </div>

            {/* Passage Duration */}
            <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-[#53717F] uppercase tracking-wider">
                <span>Est. Duration</span>
                <Clock className="w-3.5 h-3.5 text-[#8C6B2C]" />
              </div>
              <p className="font-mono text-xl font-bold text-[#09384E] tabular-nums">
                {passageDays}d {passageRemainingHours}h
              </p>
              <p className="text-[10px] text-[#53717F] font-mono">
                {passageDurationHours} total hrs
              </p>
            </div>

            {/* Daily Run (24h) */}
            <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-[#53717F] uppercase tracking-wider">
                <span>24h Run</span>
                <Waves className="w-3.5 h-3.5 text-[#1B7A5E]" />
              </div>
              <p className="font-mono text-xl font-bold text-[#09384E] tabular-nums">
                {dailyRunNM}{' '}
                <span className="text-xs font-normal text-[#53717F]">NM</span>
              </p>
              <p className="text-[10px] text-[#53717F] font-mono">
                Assist: {passage.currentLabel}
              </p>
            </div>

            {/* Fuel Margin */}
            <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-[#53717F] uppercase tracking-wider">
                <span>Fuel Reserve</span>
                <Fuel className="w-3.5 h-3.5 text-[#8C6B2C]" />
              </div>
              <p
                className={`font-mono text-xl font-bold tabular-nums ${
                  fuelMetrics.isDeficit ? 'text-[#D84F29]' : 'text-[#1B7A5E]'
                }`}
              >
                {fuelMetrics.reserveMarginPct}%
              </p>
              <p className="text-[10px] text-[#53717F] font-mono">
                {fuelMetrics.fuelRemainingL} L / 360 L
              </p>
            </div>
          </div>

          {/* Tactical Advisory & Yanmar Fuel Deck */}
          <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 space-y-4">
            <h3 className="font-serif text-base font-bold text-[#09384E] flex items-center justify-between">
              <span>Tactical Rig &amp; Engine Manifest</span>
              <span className="font-mono text-[11px] font-normal text-[#53717F]">
                Yanmar 4JH4-TE 75HP &bull; Briand 49
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {/* Reef Advisory Panel */}
              <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#09384E] uppercase tracking-wider text-[10px]">
                    Reef Advisory
                  </span>
                  <span
                    className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: `${reefAdvisory.color}18`,
                      color: reefAdvisory.color,
                      border: `1px solid ${reefAdvisory.color}35`,
                    }}
                  >
                    {reefAdvisory.badge}
                  </span>
                </div>
                <p className="font-serif font-bold text-sm text-[#09384E]">
                  {reefAdvisory.stage}
                </p>
                <p className="text-[11px] text-[#53717F] leading-relaxed">
                  {reefAdvisory.detail}
                </p>
                <p className="text-[10px] font-mono text-[#09384E] pt-1 border-t border-[#D8DECD]/80">
                  {tacticalSailPlan}
                </p>
              </div>

              {/* Fuel Telemetry Panel */}
              <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#09384E] uppercase tracking-wider text-[10px]">
                    Yanmar Diesel Burn
                  </span>
                  <span className="font-mono text-[10px] text-[#53717F]">
                    ~3.5 L/hr @ 2200 RPM
                  </span>
                </div>
                <div className="flex items-baseline justify-between font-mono">
                  <span className="text-[#09384E] font-bold text-sm">
                    {fuelMetrics.totalFuelBurnL} L Consumed
                  </span>
                  <span
                    className={
                      fuelMetrics.isDeficit
                        ? 'text-[#D84F29] font-bold'
                        : 'text-[#1B7A5E] font-bold'
                    }
                  >
                    {fuelMetrics.fuelRemainingL} L Remaining
                  </span>
                </div>

                {/* Fuel Progress Bar */}
                <div className="w-full bg-[#D8DECD] h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      fuelMetrics.isDeficit
                        ? 'bg-[#D84F29]'
                        : fuelMetrics.reserveMarginPct < 30
                        ? 'bg-[#8C6B2C]'
                        : 'bg-[#1B7A5E]'
                    }`}
                    style={{
                      width: `${Math.min(100, (fuelMetrics.fuelRemainingL / fuelMetrics.totalCapacityL) * 100)}%`,
                    }}
                  />
                </div>

                <div className="flex justify-between text-[10px] font-mono text-[#53717F]">
                  <span>Tank: 240 L int + 120 L deck</span>
                  <span>Range: {fuelMetrics.maxDieselRangeNM} NM</span>
                </div>
              </div>
            </div>

            {/* Crew Comfort Rating Indicator */}
            <div className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#09384E] uppercase tracking-wider text-[10px]">
                    Crew Comfort &amp; Motion Index
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${comfortRating.badgeBg}`}
                  >
                    {comfortRating.level} ({comfortRating.score})
                  </span>
                </div>
                <p className="text-[11px] text-[#53717F] leading-relaxed">
                  {comfortRating.detail}
                </p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between shrink-0 font-mono text-xs">
                <span className="text-[#53717F] text-[10px]">Heel Angle</span>
                <span className="text-sm font-bold text-[#8C6B2C]">
                  {heelAngle}&deg; Heel
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Embedded SailPolarMiniSVG */}
        <div className="lg:col-span-5 flex flex-col items-center justify-start space-y-4">
          <SailPolarMiniSVG
            polarTwa={plannedTwa}
            twsKts={plannedTws}
            targetSpeedKts={polarSpeedKts}
            heelAngleDeg={heelAngle}
            prevailingWind={`${plannedTws} kts @ ${plannedTwa}° TWA (${pointOfSail})`}
            sailRecommendation={tacticalSailPlan}
            seaState={climatology.swellFt}
            size={300}
            className="w-full shadow-md"
            showLegend={true}
          />

          {/* Quick Departure Summary Card */}
          <div className="w-full rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-4 text-xs space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#D8DECD]">
              <span className="font-mono font-bold text-[#09384E] uppercase tracking-wider text-[10px]">
                Passage Watch Rhythm
              </span>
              <span className="font-mono text-[10px] text-[#1B7A5E] font-bold">
                Jeanneau 49 Cruising
              </span>
            </div>
            <div className="space-y-1.5 pt-1">
              {Array.isArray(passage.watchRhythm) &&
                passage.watchRhythm.map((item, idx) => (
                  <div key={idx} className="text-[11px] leading-relaxed">
                    <strong className="text-[#09384E] font-semibold">
                      {item.phase}:
                    </strong>{' '}
                    <span className="text-[#53717F]">{item.detail}</span>
                  </div>
                ))}
            </div>
            <div className="pt-2 border-t border-[#D8DECD] flex items-center justify-between text-[10px] font-mono text-[#53717F]">
              <span>Course: {passage.courseLabel}</span>
              <span>Join Port: {passage.joinPortSlug}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Stretch Hop Breakdown (if passage has stretches) */}
      {passage.stretches && passage.stretches.length > 0 && (
        <div className="rounded-2xl border border-[#D8DECD] bg-[#FAFBF4] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#09384E]">
                Cruising Hops &amp; Multi-Stretch Itinerary
              </h3>
              <p className="text-xs text-[#53717F]">
                {passage.styleBadge} &middot; Not a nonstop grind
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[#8C6B2C] bg-[#8C6B2C]/10 border border-[#8C6B2C]/20 px-2.5 py-1 rounded-full">
              {passage.stretches.length} Tactical Hops
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {passage.stretches.map((hop, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#D8DECD] bg-[#F2F4E7] p-3.5 space-y-2 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1B576E]">
                      Hop {idx + 1}
                    </span>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#FAFBF4] border border-[#D8DECD] text-[#09384E]">
                      {hop.character}
                    </span>
                  </div>
                  <h4 className="font-serif text-sm font-bold text-[#09384E] line-clamp-1">
                    {hop.label}
                  </h4>
                  <p className="text-[11px] text-[#53717F] leading-relaxed line-clamp-2 mt-1">
                    {hop.note}
                  </p>
                </div>

                <div className="pt-2 border-t border-[#D8DECD]/80 flex items-center justify-between font-mono text-xs text-[#09384E] font-bold">
                  <span>{hop.nm} NM</span>
                  <span className="text-[#8C6B2C] text-[11px] font-normal">
                    {hop.days}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
