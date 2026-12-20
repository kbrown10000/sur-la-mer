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
  Sparkles,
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
  const [safetyDays, setSafetyDays] = useState<number>(7);
  const [waterPerPerson, setWaterPerPerson] = useState<number>(20);
  const [watermakerHours, setWatermakerHours] = useState<number>(2);
  const [dailyMotorHours, setDailyMotorHours] = useState<number>(3);

  // Convert daily motor hours into motoring percentage for the calculator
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

  // Warnings
  const isFuelOverUsable = plannedMotoringHoursTotal * 3.8 > 288;
  const isWaterDeficit = plan.water.netDailyBufferLiters < 0;
  const daysUntilWaterEmpty = (700 / plan.water.dailyCrewConsumptionLiters);
  const willRunOutOfWaterWithoutMaker = daysUntilWaterEmpty < (passageDays + safetyDays);

  const applyPreset = (preset: LegPreset) => {
    setCrewCount(preset.crew);
    setPassageDays(preset.days);
    setWatermakerHours(preset.watermakerHours);
    setDailyMotorHours(preset.motorHoursPerDay);
  };

  return (
    <div className="bg-[#0b2239] border border-[#182b3d] rounded-2xl p-6 lg:p-8 shadow-2xl">
      {/* Title & Presets */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-[#1e3a54]">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>Offshore Logistical Planning</span>
          </div>
          <h2 className="text-2xl font-bold text-white">Passage Provisioning & Watch-Bill Calculator</h2>
          <p className="text-slate-400 text-sm mt-1">
            Calculate water autonomy, diesel motoring margins, offshore caloric requirements, and watch schedules.
          </p>
        </div>

        {/* Preset Selector */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">Quick Presets:</span>
          <div className="flex flex-wrap gap-1.5">
            {PASSAGE_PRESETS.map((p, idx) => (
              <button
                key={idx}
                onClick={() => applyPreset(p)}
                className="px-2.5 py-1 rounded bg-[#0e2a47] hover:bg-[#18395e] border border-[#1e3a54] text-[11px] text-cyan-300 font-medium transition-all"
              >
                {p.name.split(':')[0]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inputs Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8 bg-[#081726] p-5 rounded-xl border border-[#182b3d]">
        {/* Crew Size */}
        <div>
          <label htmlFor={crewInputId} className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1.5">
            <span className="flex items-center gap-1.5 text-cyan-400">
              <Users className="w-3.5 h-3.5" /> Crew Size
            </span>
            <span className="font-bold text-white">{crewCount} Sailors</span>
          </label>
          <input
            id={crewInputId}
            type="range"
            min="1"
            max="8"
            value={crewCount}
            onChange={(e) => setCrewCount(Number(e.target.value))}
            className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
          <div className="text-[10px] text-slate-400 mt-1">1 to 8 persons max</div>
        </div>

        {/* Days at Sea */}
        <div>
          <label htmlFor={daysInputId} className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1.5">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <Calendar className="w-3.5 h-3.5" /> Passage Duration
            </span>
            <span className="font-bold text-white">{passageDays} Days (+{safetyDays})</span>
          </label>
          <input
            id={daysInputId}
            type="range"
            min="1"
            max="30"
            value={passageDays}
            onChange={(e) => setPassageDays(Number(e.target.value))}
            className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-emerald-400"
          />
          <div className="text-[10px] text-slate-400 mt-1">Total {passageDays + safetyDays} days with +7 safety reserve</div>
        </div>

        {/* Daily Water Target */}
        <div>
          <label htmlFor={waterTargetInputId} className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1.5">
            <span className="flex items-center gap-1.5 text-sky-400">
              <Droplet className="w-3.5 h-3.5" /> Water / Person
            </span>
            <span className="font-bold text-white">{waterPerPerson} L/day</span>
          </label>
          <input
            id={waterTargetInputId}
            type="range"
            min="10"
            max="40"
            step="5"
            value={waterPerPerson}
            onChange={(e) => setWaterPerPerson(Number(e.target.value))}
            className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-sky-400"
          />
          <div className="text-[10px] text-slate-400 mt-1">Drinking, cooking & navy showers</div>
        </div>

        {/* Watermaker Hours */}
        <div>
          <label htmlFor={watermakerInputId} className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1.5">
            <span className="flex items-center gap-1.5 text-blue-400">
              <Droplet className="w-3.5 h-3.5" /> Watermaker Run
            </span>
            <span className="font-bold text-white">{watermakerHours} hrs/day</span>
          </label>
          <input
            id={watermakerInputId}
            type="range"
            min="0"
            max="6"
            step="0.5"
            value={watermakerHours}
            onChange={(e) => setWatermakerHours(Number(e.target.value))}
            className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-blue-400"
          />
          <div className="text-[10px] text-slate-400 mt-1">Yields {watermakerHours * 60} L/day (60 L/hr)</div>
        </div>

        {/* Motoring Hours */}
        <div>
          <label htmlFor={motorInputId} className="flex items-center justify-between text-xs text-slate-300 font-medium mb-1.5">
            <span className="flex items-center gap-1.5 text-amber-400">
              <Fuel className="w-3.5 h-3.5" /> Daily Motoring
            </span>
            <span className="font-bold text-white">{dailyMotorHours} hrs/day</span>
          </label>
          <input
            id={motorInputId}
            type="range"
            min="0"
            max="12"
            step="1"
            value={dailyMotorHours}
            onChange={(e) => setDailyMotorHours(Number(e.target.value))}
            className="w-full h-2 bg-[#0b2239] rounded-lg appearance-none cursor-pointer accent-amber-400"
          />
          <div className="text-[10px] text-slate-400 mt-1">At 2,200 RPM (3.8 L/hr Yanmar)</div>
        </div>
      </div>

      {/* Reactive Calculations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Card 1: Fresh Water Balance */}
        <div className="bg-[#081726] border border-[#1e3a54] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs uppercase tracking-wider text-sky-400 font-semibold flex items-center gap-1.5">
                <Droplet className="w-4 h-4" /> Fresh Water
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                plan.water.netDailyBufferLiters >= 0
                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                  : 'bg-rose-950 text-rose-400 border border-rose-800'
              }`}>
                {plan.water.netDailyBufferLiters >= 0 ? '+Surplus' : '-Deficit'}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Crew Daily Consumption:</span>
                <span className="font-bold text-white">{plan.water.dailyCrewConsumptionLiters} L / day</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Watermaker Daily Yield:</span>
                <span className="font-bold text-white">{plan.water.dailyWatermakerYieldLiters} L / day</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Net Daily Buffer:</span>
                <span className={`font-bold ${plan.water.netDailyBufferLiters >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {plan.water.netDailyBufferLiters > 0 ? `+${plan.water.netDailyBufferLiters}` : plan.water.netDailyBufferLiters} L / day
                </span>
              </div>
              <div className="flex justify-between text-slate-300 pt-2 border-t border-[#182b3d]">
                <span>Tank Autonomy (No maker):</span>
                <span className="font-bold text-amber-400">{plan.water.waterAutonomousDays.toFixed(1)} Days</span>
              </div>
            </div>
          </div>

          {/* Water Warning */}
          <div className="mt-4 pt-3 border-t border-[#182b3d]">
            {willRunOutOfWaterWithoutMaker ? (
              <div className="flex items-start gap-1.5 text-[11px] text-amber-300 bg-amber-950/40 p-2 rounded border border-amber-800/60">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>
                  Tank lasts {plan.water.waterAutonomousDays.toFixed(1)} days; watermaker required for full {plan.totalDaysWithReserve}-day voyage.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 bg-emerald-950/40 p-2 rounded border border-emerald-800/60">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>700L tanks cover entire passage autonomously.</span>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Diesel Fuel & Range */}
        <div className="bg-[#081726] border border-[#1e3a54] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1.5">
                <Fuel className="w-4 h-4" /> Diesel Reserves
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                !isFuelOverUsable
                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                  : 'bg-rose-950 text-rose-400 border border-rose-800'
              }`}>
                {isFuelOverUsable ? 'Exceeds Usable' : 'Safe Margin'}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Total Fuel Aboard:</span>
                <span className="font-bold text-white">360 L (240L + 120L)</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>20% Safety Unburnable:</span>
                <span className="font-bold text-slate-400">72 L reserve</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Usable Fuel Margin:</span>
                <span className="font-bold text-white">288 Liters</span>
              </div>
              <div className="flex justify-between text-slate-300 pt-2 border-t border-[#182b3d]">
                <span>Planned Motoring:</span>
                <span className="font-bold text-amber-400">
                  {plannedMotoringHoursTotal} hrs ({Math.round(plannedMotoringHoursTotal * 3.8)} L)
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Max Motoring Range:</span>
                <span className="font-bold text-emerald-400">{plan.fuel.motoringRangeNM} NM</span>
              </div>
            </div>
          </div>

          {/* Fuel Warning */}
          <div className="mt-4 pt-3 border-t border-[#182b3d]">
            {isFuelOverUsable ? (
              <div className="flex items-start gap-1.5 text-[11px] text-rose-300 bg-rose-950/40 p-2 rounded border border-rose-800/60">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>
                  Planned burn ({Math.round(plannedMotoringHoursTotal * 3.8)} L) exceeds usable 288 L! Reduce daily motoring or sail more.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-300 bg-[#0e2a47] p-2 rounded border border-[#1e3a54]">
                <Info className="w-4 h-4 shrink-0 text-cyan-400" />
                <span>
                  Remaining usable reserve: {Math.max(0, 288 - Math.round(plannedMotoringHoursTotal * 3.8))} L.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Calorie & Provisions Supply */}
        <div className="bg-[#081726] border border-[#1e3a54] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs uppercase tracking-wider text-emerald-400 font-semibold flex items-center gap-1.5">
                <Apple className="w-4 h-4" /> Caloric Nutrition
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">
                3,200 kcal/day
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Daily Crew Energy Burn:</span>
                <span className="font-bold text-white">{plan.nutrition.dailyCaloriesCrewTotal.toLocaleString()} kcal</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Passage Total Calories:</span>
                <span className="font-bold text-white">{plan.nutrition.passageCaloriesTotal.toLocaleString()} kcal</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>With +7 Day Reserve:</span>
                <span className="font-bold text-cyan-400">{plan.nutrition.withReserveCaloriesTotal.toLocaleString()} kcal</span>
              </div>
              <div className="flex justify-between text-slate-300 pt-2 border-t border-[#182b3d]">
                <span>Dry Provisions Weight:</span>
                <span className="font-bold text-white">~{plan.nutrition.dryGoodsKgEstimate} kg (~{(plan.nutrition.dryGoodsKgEstimate * 2.2).toFixed(0)} lbs)</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Protein Servings:</span>
                <span className="font-bold text-amber-400">{plan.nutrition.proteinServingsTotal} meals</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#182b3d] text-[11px] text-slate-400 bg-[#0e2a47] p-2 rounded border border-[#1e3a54]">
            Includes staples: rice, pasta, oats, tinned meats/fish, vacuumed freeze-dried & emergency MRE rations.
          </div>
        </div>

        {/* Card 4: Recommended Watch Schedule */}
        <div className="bg-[#081726] border border-[#1e3a54] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs uppercase tracking-wider text-cyan-400 font-semibold flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Watch Bill
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-cyan-950 text-cyan-400 border border-cyan-800">
                {plan.watchSchedule.rotationName.split(' ')[0]}
              </span>
            </div>

            <div className="font-semibold text-white text-xs mb-1">
              {plan.watchSchedule.rotationName}
            </div>
            <p className="text-slate-400 text-[11px] mb-3 leading-relaxed">
              {plan.watchSchedule.description}
            </p>

            <div className="space-y-1.5">
              {plan.watchSchedule.shifts.slice(0, 3).map((shift, idx) => (
                <div key={idx} className="bg-[#0b2239] p-2 rounded border border-[#1e3a54] text-[10px]">
                  <div className="font-bold text-slate-200">{shift.watchGroup}</div>
                  <div className="text-cyan-400 font-mono mt-0.5">On: {shift.onDutyHours}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#182b3d] text-[10px] text-slate-400 text-center">
            Radar & AIS watch alarms active 24/7 on B&G/Raymarine cockpit displays.
          </div>
        </div>
      </div>
    </div>
  );
}
