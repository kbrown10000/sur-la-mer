'use client';

import React, { useState, useId } from 'react';
import { calculateProvisioningPlan } from '@/lib/provisioning-math';
import { ProvisioningInputs } from '@/types/yacht';
import {
  Droplet,
  Fuel,
  Apple,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Users,
  Calendar,
  Info,
} from 'lucide-react';

interface LegPreset {
  name: string;
  crew: number;
  days: number;
  watermakerHours: number;
  motorHoursPerDay: number;
}

const PASSAGE_PRESETS: LegPreset[] = [
  { name: 'Transatlantic: Bermuda → Azores (1,850 NM)', crew: 4, days: 14, watermakerHours: 2, motorHoursPerDay: 3 },
  { name: 'Baja Run: Santa Barbara → Cabo (860 NM)', crew: 4, days: 6, watermakerHours: 2, motorHoursPerDay: 4 },
  { name: 'Costa Rica → Panama Canal (510 NM)', crew: 3, days: 4, watermakerHours: 1.5, motorHoursPerDay: 5 },
  { name: 'Med Crossing: Mallorca → Amalfi (560 NM)', crew: 2, days: 4, watermakerHours: 1, motorHoursPerDay: 4 },
];

export function ProvisioningCalculator() {
  const crewInputId = useId();
  const daysInputId = useId();
  const waterTargetInputId = useId();
  const watermakerInputId = useId();
  const motorInputId = useId();

  const [crewCount, setCrewCount] = useState<number>(4);
  const [passageDays, setPassageDays] = useState<number>(14);
  const [safetyDays] = useState<number>(7);
  const [waterPerPerson, setWaterPerPerson] = useState<number>(20);
  const [watermakerHours, setWatermakerHours] = useState<number>(2);
  const [dailyMotorHours, setDailyMotorHours] = useState<number>(3);

  const totalPassageHours = passageDays * 24;
  const plannedMotoringHoursTotal = dailyMotorHours * passageDays;
  const motoringPercent = Math.min(100, (plannedMotoringHoursTotal / totalPassageHours) * 100);

  const inputs: ProvisioningInputs = {
    crewCount,
    passageDays,
    safetyMarginDays: safetyDays,
    dailyWaterPerPersonLiters: waterPerPerson,
    watermakerHoursPerDay: watermakerHours,
    motoringPercentage: motoringPercent,
    dailyCaloriesPerPerson: 3200,
  };

  const plan = calculateProvisioningPlan(inputs);

  const isFuelOverUsable = plannedMotoringHoursTotal * 3.8 > 288;
  const daysUntilWaterEmpty = 700 / plan.water.dailyCrewConsumptionLiters;
  const willRunOutOfWaterWithoutMaker = daysUntilWaterEmpty < passageDays + safetyDays;

  const applyPreset = (preset: LegPreset) => {
    setCrewCount(preset.crew);
    setPassageDays(preset.days);
    setWatermakerHours(preset.watermakerHours);
    setDailyMotorHours(preset.motorHoursPerDay);
  };

  return (
    <div className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-6 lg:p-8 shadow-sm">
      {/* Header & Leg Presets */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-5 border-b border-[#D4D7C5]">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C] mb-1">
            OFFSHORE LOGISTICAL PLANNING
          </p>
          <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
            PROVISIONING &amp; WATCH-BILL CALCULATOR
          </h2>
          <p className="text-[#2D4E5E] text-sm mt-2">
            Simulate water autonomy, diesel reserves, crew calorie load, and 24-hour watch rotations for any ocean leg.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          <span className="font-mono text-[11px] text-[#53717F] font-bold uppercase">Presets:</span>
          <div className="flex flex-wrap gap-1.5">
            {PASSAGE_PRESETS.map((p, idx) => (
              <button
                key={idx}
                onClick={() => applyPreset(p)}
                className="px-3 py-1.5 rounded-lg bg-[#E3F0F0] hover:bg-[#09384E] hover:text-[#F2F4E7] border border-[#CBE3E6] text-[11px] text-[#09384E] font-bold transition-colors"
              >
                {p.name.split(':')[0]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Sliders Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-7 bg-[#E3F0F0] p-5 rounded-xl border border-[#CBE3E6]">
        <div>
          <label
            htmlFor={crewInputId}
            className="flex items-center justify-between text-xs text-[#2D4E5E] font-semibold mb-1.5"
          >
            <span className="flex items-center gap-1.5 text-[#09384E]">
              <Users className="w-3.5 h-3.5 text-[#1B576E]" /> Crew Size
            </span>
            <span className="font-mono font-bold text-[#09384E] tabular-nums">{crewCount} Sailors</span>
          </label>
          <input
            id={crewInputId}
            type="range"
            min="1"
            max="8"
            value={crewCount}
            onChange={(e) => setCrewCount(Number(e.target.value))}
            className="w-full h-2 bg-[#FAFBF4] rounded-lg appearance-none cursor-pointer accent-[#09384E]"
          />
          <div className="font-mono text-[10px] text-[#53717F] mt-1">1 to 8 berths max</div>
        </div>

        <div>
          <label
            htmlFor={daysInputId}
            className="flex items-center justify-between text-xs text-[#2D4E5E] font-semibold mb-1.5"
          >
            <span className="flex items-center gap-1.5 text-[#09384E]">
              <Calendar className="w-3.5 h-3.5 text-[#1B7A5E]" /> Duration
            </span>
            <span className="font-mono font-bold text-[#09384E] tabular-nums">
              {passageDays}d (+{safetyDays})
            </span>
          </label>
          <input
            id={daysInputId}
            type="range"
            min="1"
            max="30"
            value={passageDays}
            onChange={(e) => setPassageDays(Number(e.target.value))}
            className="w-full h-2 bg-[#FAFBF4] rounded-lg appearance-none cursor-pointer accent-[#1B7A5E]"
          />
          <div className="font-mono text-[10px] text-[#53717F] mt-1">
            {passageDays + safetyDays}d incl. safety reserve
          </div>
        </div>

        <div>
          <label
            htmlFor={waterTargetInputId}
            className="flex items-center justify-between text-xs text-[#2D4E5E] font-semibold mb-1.5"
          >
            <span className="flex items-center gap-1.5 text-[#09384E]">
              <Droplet className="w-3.5 h-3.5 text-[#1B576E]" /> Water / Crew
            </span>
            <span className="font-mono font-bold text-[#09384E] tabular-nums">{waterPerPerson} L/d</span>
          </label>
          <input
            id={waterTargetInputId}
            type="range"
            min="10"
            max="40"
            step="5"
            value={waterPerPerson}
            onChange={(e) => setWaterPerPerson(Number(e.target.value))}
            className="w-full h-2 bg-[#FAFBF4] rounded-lg appearance-none cursor-pointer accent-[#1B576E]"
          />
          <div className="font-mono text-[10px] text-[#53717F] mt-1">Drinking, galley &amp; showers</div>
        </div>

        <div>
          <label
            htmlFor={watermakerInputId}
            className="flex items-center justify-between text-xs text-[#2D4E5E] font-semibold mb-1.5"
          >
            <span className="flex items-center gap-1.5 text-[#09384E]">
              <Droplet className="w-3.5 h-3.5 text-[#1B7A5E]" /> RO Maker Run
            </span>
            <span className="font-mono font-bold text-[#09384E] tabular-nums">
              {watermakerHours} hr/d
            </span>
          </label>
          <input
            id={watermakerInputId}
            type="range"
            min="0"
            max="6"
            step="0.5"
            value={watermakerHours}
            onChange={(e) => setWatermakerHours(Number(e.target.value))}
            className="w-full h-2 bg-[#FAFBF4] rounded-lg appearance-none cursor-pointer accent-[#1B7A5E]"
          />
          <div className="font-mono text-[10px] text-[#53717F] mt-1">
            Yields {watermakerHours * 60} L/day (60 L/hr)
          </div>
        </div>

        <div>
          <label
            htmlFor={motorInputId}
            className="flex items-center justify-between text-xs text-[#2D4E5E] font-semibold mb-1.5"
          >
            <span className="flex items-center gap-1.5 text-[#09384E]">
              <Fuel className="w-3.5 h-3.5 text-[#D84F29]" /> Daily Motoring
            </span>
            <span className="font-mono font-bold text-[#09384E] tabular-nums">
              {dailyMotorHours} hr/d
            </span>
          </label>
          <input
            id={motorInputId}
            type="range"
            min="0"
            max="12"
            step="1"
            value={dailyMotorHours}
            onChange={(e) => setDailyMotorHours(Number(e.target.value))}
            className="w-full h-2 bg-[#FAFBF4] rounded-lg appearance-none cursor-pointer accent-[#D84F29]"
          />
          <div className="font-mono text-[10px] text-[#53717F] mt-1">2,200 RPM · 3.8 L/hr</div>
        </div>
      </div>

      {/* 4 Output Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Fresh Water */}
        <div className="bg-[#F2F4E7] border border-[#D4D7C5] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#1B576E] font-bold flex items-center gap-1.5">
                <Droplet className="w-4 h-4" /> Fresh Water
              </span>
              <span
                className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold border ${
                  plan.water.netDailyBufferLiters >= 0
                    ? 'bg-[#1B7A5E]/10 text-[#1B7A5E] border-[#1B7A5E]/30'
                    : 'bg-[#D84F29]/10 text-[#BD3F1D] border-[#D84F29]/35'
                }`}
              >
                {plan.water.netDailyBufferLiters >= 0 ? '+Surplus' : '-Deficit'}
              </span>
            </div>

            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between text-[#2D4E5E]">
                <span>Crew Daily Use:</span>
                <span className="font-mono font-bold text-[#09384E]">
                  {plan.water.dailyCrewConsumptionLiters} L/d
                </span>
              </div>
              <div className="flex justify-between text-[#2D4E5E]">
                <span>RO Daily Yield:</span>
                <span className="font-mono font-bold text-[#09384E]">
                  {plan.water.dailyWatermakerYieldLiters} L/d
                </span>
              </div>
              <div className="flex justify-between text-[#2D4E5E]">
                <span>Net Daily Buffer:</span>
                <span
                  className={`font-mono font-bold ${
                    plan.water.netDailyBufferLiters >= 0 ? 'text-[#1B7A5E]' : 'text-[#BD3F1D]'
                  }`}
                >
                  {plan.water.netDailyBufferLiters > 0
                    ? `+${plan.water.netDailyBufferLiters}`
                    : plan.water.netDailyBufferLiters}{' '}
                  L/d
                </span>
              </div>
              <div className="flex justify-between text-[#2D4E5E] pt-2 border-t border-[#D4D7C5]">
                <span>Tank Autonomy:</span>
                <span className="font-mono font-bold text-[#8C6B2C]">
                  {plan.water.waterAutonomousDays.toFixed(1)} Days
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#D4D7C5]">
            {willRunOutOfWaterWithoutMaker ? (
              <div className="flex items-start gap-1.5 text-[11px] text-[#8C6B2C] bg-[#B08B4B]/15 p-2.5 rounded-lg border border-[#B08B4B]/40">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#8C6B2C]" />
                <span>
                  Tanks last {plan.water.waterAutonomousDays.toFixed(1)}d; run RO maker for full{' '}
                  {plan.totalDaysWithReserve}d margin.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] text-[#1B7A5E] bg-[#1B7A5E]/10 p-2.5 rounded-lg border border-[#1B7A5E]/30">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>700L tanks cover entire passage autonomously.</span>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Diesel Reserves */}
        <div className="bg-[#F2F4E7] border border-[#D4D7C5] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#8C6B2C] font-bold flex items-center gap-1.5">
                <Fuel className="w-4 h-4" /> Diesel Reserves
              </span>
              <span
                className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold border ${
                  !isFuelOverUsable
                    ? 'bg-[#1B7A5E]/10 text-[#1B7A5E] border-[#1B7A5E]/30'
                    : 'bg-[#D84F29]/10 text-[#BD3F1D] border-[#D84F29]/35'
                }`}
              >
                {isFuelOverUsable ? 'Exceeds Usable' : 'Safe Margin'}
              </span>
            </div>

            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between text-[#2D4E5E]">
                <span>Total Fuel Aboard:</span>
                <span className="font-mono font-bold text-[#09384E]">360 L</span>
              </div>
              <div className="flex justify-between text-[#2D4E5E]">
                <span>20% Reserve Hold:</span>
                <span className="font-mono font-bold text-[#53717F]">72 L</span>
              </div>
              <div className="flex justify-between text-[#2D4E5E]">
                <span>Usable Margin:</span>
                <span className="font-mono font-bold text-[#09384E]">288 L</span>
              </div>
              <div className="flex justify-between text-[#2D4E5E] pt-2 border-t border-[#D4D7C5]">
                <span>Planned Burn:</span>
                <span className="font-mono font-bold text-[#8C6B2C]">
                  {plannedMotoringHoursTotal}h ({Math.round(plannedMotoringHoursTotal * 3.8)} L)
                </span>
              </div>
              <div className="flex justify-between text-[#2D4E5E]">
                <span>Max Motor Range:</span>
                <span className="font-mono font-bold text-[#1B7A5E]">
                  {plan.fuel.motoringRangeNM} NM
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#D4D7C5]">
            {isFuelOverUsable ? (
              <div className="flex items-start gap-1.5 text-[11px] text-[#BD3F1D] bg-[#D84F29]/10 p-2.5 rounded-lg border border-[#D84F29]/35">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Burn ({Math.round(plannedMotoringHoursTotal * 3.8)} L) exceeds 288 L usable! Reduce motoring hours.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] text-[#1B576E] bg-[#E3F0F0] p-2.5 rounded-lg border border-[#CBE3E6]">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  Remaining usable reserve:{' '}
                  {Math.max(0, 288 - Math.round(plannedMotoringHoursTotal * 3.8))} L.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Galley Nutrition */}
        <div className="bg-[#F2F4E7] border border-[#D4D7C5] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#1B7A5E] font-bold flex items-center gap-1.5">
                <Apple className="w-4 h-4" /> Galley Load
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded font-bold bg-[#1B7A5E]/10 text-[#1B7A5E] border border-[#1B7A5E]/30">
                3,200 kcal/d
              </span>
            </div>

            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between text-[#2D4E5E]">
                <span>Crew Daily Burn:</span>
                <span className="font-mono font-bold text-[#09384E]">
                  {plan.nutrition.dailyCaloriesCrewTotal.toLocaleString()} kcal
                </span>
              </div>
              <div className="flex justify-between text-[#2D4E5E]">
                <span>Passage Total:</span>
                <span className="font-mono font-bold text-[#09384E]">
                  {plan.nutrition.passageCaloriesTotal.toLocaleString()} kcal
                </span>
              </div>
              <div className="flex justify-between text-[#2D4E5E]">
                <span>With +7d Reserve:</span>
                <span className="font-mono font-bold text-[#1B576E]">
                  {plan.nutrition.withReserveCaloriesTotal.toLocaleString()} kcal
                </span>
              </div>
              <div className="flex justify-between text-[#2D4E5E] pt-2 border-t border-[#D4D7C5]">
                <span>Dry Goods Weight:</span>
                <span className="font-mono font-bold text-[#09384E]">
                  ~{plan.nutrition.dryGoodsKgEstimate} kg
                </span>
              </div>
              <div className="flex justify-between text-[#2D4E5E]">
                <span>Protein Meals:</span>
                <span className="font-mono font-bold text-[#8C6B2C]">
                  {plan.nutrition.proteinServingsTotal} servings
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#D4D7C5] text-[11px] text-[#2D4E5E] bg-[#FAFBF4] p-2.5 rounded-lg border border-[#D4D7C5]">
            Provisioned with vacuum-sealed proteins, Italian pasta, fresh catch mahi/tuna, and offshore storm rations.
          </div>
        </div>

        {/* Card 4: Watch Bill */}
        <div className="bg-[#09384E] text-[#F2F4E7] border border-[#1B576E] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#C39F58] font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Watch Bill
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded font-bold bg-[#062535] text-[#CBE3E6] border border-[#367684]">
                {plan.watchSchedule.rotationName.split(' ')[0]}
              </span>
            </div>

            <div className="font-bold text-white text-xs mb-1">
              {plan.watchSchedule.rotationName}
            </div>
            <p className="text-[#CBE3E6] text-[11px] mb-3 leading-relaxed">
              {plan.watchSchedule.description}
            </p>

            <div className="space-y-1.5">
              {plan.watchSchedule.shifts.slice(0, 3).map((shift, idx) => (
                <div
                  key={idx}
                  className="bg-[#062535] p-2.5 rounded-lg border border-[#1B576E] text-[10px]"
                >
                  <div className="font-bold text-white">{shift.watchGroup}</div>
                  <div className="text-[#C39F58] font-mono mt-0.5">On: {shift.onDutyHours}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1B576E] font-mono text-[10px] text-[#CBE3E6] text-center">
            Doppler Radar &amp; AIS CPA alarms active 24/7 at the helm.
          </div>
        </div>
      </div>
    </div>
  );
}
