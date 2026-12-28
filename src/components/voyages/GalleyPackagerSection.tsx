'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Check,
  CheckSquare,
  Flame,
  Leaf,
  MapPin,
  Moon,
  Package,
  Printer,
  RotateCcw,
  ShoppingBasket,
  Square,
  Sun,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import ChartSelect from '@/components/shared/ChartSelect';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import {
  buildGalleyPackagerResult,
  hasOwnForbiddenGalleyProtoKey,
  isCustomGalleyDraft,
  sanitizeGalleyCheckedIds,
  sanitizeGalleyPlanConfig,
} from '@/lib/galley-planner';
import {
  DEFAULT_GALLEY_SAFETY_RESERVE_DAYS,
  DIETARY_TAG_META,
  DIETARY_TAGS,
  SHOPPING_AISLE_CATEGORIES,
  SHOPPING_AISLE_META,
  type DietaryTag,
  type GalleyDayMealPlan,
  type GalleyDraftSnapshot,
  type MealFreshnessPhase,
  type So49LockerId,
} from '@/types/galley';
import type { VoyageScenario, VoyageTimelineResult } from '@/types/routing';

export interface GalleyPackagerSectionProps {
  scenario: VoyageScenario;
  timeline: VoyageTimelineResult;
  crewCount: number;
  onGalleyDraftChange?: (snapshot: GalleyDraftSnapshot) => void;
  onOpenDossier?: () => void;
}

type GalleySubTab = 'meals' | 'shopping' | 'stowage';

const GALLEY_STORAGE_PREFIX = 'sur-la-mer:galley:';

interface PersistedGalleyState {
  dietaryTags: DietaryTag[];
  targetLegIndex: number | null;
  checkedIds: string[];
}

function normalizeBaseVoyageId(scenarioId: string): string {
  return (scenarioId || 'voyage').trim().replace(/-custom$/, '') || 'voyage';
}

function readPersistedGalleyState(
  baseVoyageId: string,
  maxLegIndex: number
): PersistedGalleyState {
  if (typeof window === 'undefined') {
    return { dietaryTags: [], targetLegIndex: null, checkedIds: [] };
  }
  try {
    const raw = window.localStorage.getItem(
      `${GALLEY_STORAGE_PREFIX}${baseVoyageId}`
    );
    if (!raw) {
      return { dietaryTags: [], targetLegIndex: null, checkedIds: [] };
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      hasOwnForbiddenGalleyProtoKey(parsed)
    ) {
      return { dietaryTags: [], targetLegIndex: null, checkedIds: [] };
    }
    const record = parsed as Record<string, unknown>;
    const sanitizedConfig = sanitizeGalleyPlanConfig(record, { maxLegIndex });
    const checkedIds = sanitizeGalleyCheckedIds(record.checkedIds);
    return {
      dietaryTags: sanitizedConfig.dietaryTags,
      targetLegIndex: sanitizedConfig.targetLegIndex ?? null,
      checkedIds,
    };
  } catch {
    return { dietaryTags: [], targetLegIndex: null, checkedIds: [] };
  }
}

function writePersistedGalleyState(
  baseVoyageId: string,
  state: PersistedGalleyState
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${GALLEY_STORAGE_PREFIX}${baseVoyageId}`,
      JSON.stringify({
        dietaryTags: state.dietaryTags,
        targetLegIndex: state.targetLegIndex,
        checkedIds: state.checkedIds,
      })
    );
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

const LOCKER_SHORT_LABELS: Readonly<Record<So49LockerId, string>> = {
  'fridge-freezer': 'Fridge / Freezer',
  'galley-dry-locker': 'Galley Locker',
  'port-settee': 'Port Settee',
  'starboard-settee': 'Stbd Settee',
  bilge: 'Center Bilge',
  lazarette: 'Lazarette',
};

const PHASE_GROUPS: ReadonlyArray<{
  phase: MealFreshnessPhase;
  heading: string;
  subtitle: string;
  badgeClass: string;
}> = [
  {
    phase: 'fresh-days',
    heading: 'Fresh Days (Days 1–4)',
    subtitle: 'Consume leafy greens, fresh fruit & 140L fridge proteins first',
    badgeClass: 'border-[#1B7A5E]/40 bg-[#1B7A5E]/10 text-[#145F49]',
  },
  {
    phase: 'transition',
    heading: 'Transition Days (Days 5–7)',
    subtitle: 'Cabbage slaws, root veg, apples/citrus & first 100L freezer pulls',
    badgeClass: 'border-[#B08B4B]/50 bg-[#F2F4E7] text-[#6E521F]',
  },
  {
    phase: 'offshore-one-pot',
    heading: 'Offshore One-Pot Underway (Day 8+)',
    subtitle: 'Gimbaled Eno stove single-pot meals & centerline bilge pantry rotation',
    badgeClass: 'border-[#1B576E]/35 bg-[#E3F0F0] text-[#09384E]',
  },
];

export default function GalleyPackagerSection({
  scenario,
  timeline,
  crewCount,
  onGalleyDraftChange,
  onOpenDossier,
}: GalleyPackagerSectionProps) {
  const baseVoyageId = useMemo(
    () => normalizeBaseVoyageId(scenario.id),
    [scenario.id]
  );
  const maxLegIndex = Math.max(0, timeline.legs.length - 1);

  const [activeSubTab, setActiveSubTab] = useState<GalleySubTab>('meals');
  const [dietaryTags, setDietaryTags] = useState<DietaryTag[]>([]);
  const [targetLegIndex, setTargetLegIndex] = useState<number | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [hydratedVoyageId, setHydratedVoyageId] = useState<string | null>(null);

  const onGalleyDraftChangeRef = useRef(onGalleyDraftChange);
  onGalleyDraftChangeRef.current = onGalleyDraftChange;
  const maxLegIndexRef = useRef(maxLegIndex);
  maxLegIndexRef.current = maxLegIndex;
  const subTabRefs = useRef<
    Partial<Record<GalleySubTab, HTMLButtonElement | null>>
  >({});

  // Hydrate persisted dietary tags, leg scope, and checked items only when base voyage changes
  useEffect(() => {
    const loaded = readPersistedGalleyState(
      baseVoyageId,
      maxLegIndexRef.current
    );
    setDietaryTags(loaded.dietaryTags);
    setTargetLegIndex(loaded.targetLegIndex);
    setCheckedIds(loaded.checkedIds);
    setHydratedVoyageId(baseVoyageId);
  }, [baseVoyageId]);

  // Clamp targetLegIndex if the active timeline shrinks without overwriting in-memory state from localStorage
  useEffect(() => {
    setTargetLegIndex((prev) =>
      prev !== null && prev > maxLegIndex ? null : prev
    );
  }, [maxLegIndex]);

  // Persist updates back to localStorage cleanly after hydration
  useEffect(() => {
    if (hydratedVoyageId !== baseVoyageId) return;
    writePersistedGalleyState(baseVoyageId, {
      dietaryTags,
      targetLegIndex,
      checkedIds,
    });
  }, [baseVoyageId, hydratedVoyageId, dietaryTags, targetLegIndex, checkedIds]);

  const galleyResult = useMemo(
    () =>
      buildGalleyPackagerResult({
        scenario,
        timeline,
        config: {
          crewCount,
          safetyReserveDays: DEFAULT_GALLEY_SAFETY_RESERVE_DAYS,
          dietaryTags,
          targetLegIndex,
        },
        nodeMap: NAV_NODE_MAP,
      }),
    [scenario, timeline, crewCount, dietaryTags, targetLegIndex]
  );

  const checkedSet = useMemo(() => new Set(checkedIds), [checkedIds]);

  const { stowedCount, stowedWeightKg, totalShoppingCount } = useMemo(() => {
    let count = 0;
    let weight = 0;
    for (const item of galleyResult.allShoppingItems) {
      if (checkedSet.has(item.id)) {
        count += 1;
        weight += item.estimatedWeightKg;
      }
    }
    return {
      stowedCount: count,
      stowedWeightKg: Math.round(weight * 10) / 10,
      totalShoppingCount: galleyResult.allShoppingItems.length,
    };
  }, [galleyResult.allShoppingItems, checkedSet]);

  // Emit lifted draft snapshot to VoyageModelerClient for Dossier & Offline Pack parity
  useEffect(() => {
    if (hydratedVoyageId !== baseVoyageId) return;
    onGalleyDraftChangeRef.current?.({
      voyageId: baseVoyageId,
      galleyConfig: galleyResult.config,
      galleyCheckedIds: checkedIds,
      hasCustomGalley: isCustomGalleyDraft(galleyResult.config, checkedIds),
    });
  }, [baseVoyageId, hydratedVoyageId, galleyResult.config, checkedIds]);

  const handleToggleDietaryTag = (tag: DietaryTag) => {
    setDietaryTags((prev) => {
      const next = prev.includes(tag)
        ? prev.filter((t) => t !== tag)
        : [...prev, tag];
      return DIETARY_TAGS.filter((t) => next.includes(t));
    });
  };

  const handleToggleShoppingItem = (itemId: string) => {
    setCheckedIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    );
  };

  const handleResetCheckedItems = () => {
    setCheckedIds([]);
  };

  const daysByPhase = useMemo(() => {
    const grouped: Record<MealFreshnessPhase, GalleyDayMealPlan[]> = {
      'fresh-days': [],
      transition: [],
      'offshore-one-pot': [],
    };
    for (const day of galleyResult.dayPlans) {
      grouped[day.phase].push(day);
    }
    return grouped;
  }, [galleyResult.dayPlans]);

  const stowedPct =
    totalShoppingCount > 0
      ? Math.round((stowedCount / totalShoppingCount) * 100)
      : 0;

  return (
    <section
      aria-label="Passage Galley Packager, Shopping List and SO 49 Locker Stowage Map"
      className="rounded-2xl border border-[#D4D7C5] bg-[#FAFBF4] p-4 sm:p-6 space-y-5"
    >
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#D4D7C5]">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            PASSAGE GALLEY PACKAGER &bull; ENO 2-BURNER &amp; 240L COLD CHAIN
          </p>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] uppercase leading-none text-[#09384E]">
            GALLEY MEAL PLAN, SHOPPING LIST &amp; SO 49 STOWAGE
          </h3>
          <p className="mt-1.5 text-xs text-[#2D4E5E] leading-relaxed">
            Tailored for S/V Sur La Mer&rsquo;s gimbaled 2-burner propane stove/oven, 140L front fridge, and 100L top-loading freezer across{' '}
            <strong className="text-[#09384E]">{galleyResult.scopeLabel}</strong>.
          </p>
        </div>

        {onOpenDossier && (
          <button
            type="button"
            onClick={onOpenDossier}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#D84F29] hover:bg-[#BD3F1D] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-2"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print Galley Sheet</span>
          </button>
        )}
      </div>

      {/* Pelagic Telemetry Band */}
      <div className="rounded-xl border border-[#1B576E] bg-[#09384E] text-[#FAFBF4] p-3.5 sm:p-4 grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
        <div className="rounded-lg border border-[#1B576E]/70 bg-[#05202E]/70 px-3 py-2.5">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
            Provisioned Horizon
          </p>
          <p className="mt-1 text-lg font-bold text-[#FAFBF4]">
            {galleyResult.totalProvisionedDays} Days
          </p>
          <p className="text-[10px] text-[#CBE3E6]">
            {galleyResult.config.passageDays}d sea + {galleyResult.config.safetyReserveDays}d reserve
          </p>
        </div>

        <div className="rounded-lg border border-[#1B576E]/70 bg-[#05202E]/70 px-3 py-2.5">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
            Galley Payload
          </p>
          <p className="mt-1 text-lg font-bold text-[#FAFBF4]">
            {galleyResult.totalEstimatedWeightKg.toFixed(1)} kg
          </p>
          <p className="text-[10px] text-[#CBE3E6]">
            {galleyResult.config.crewCount} crew across 6 lockers
          </p>
        </div>

        <div className="rounded-lg border border-[#1B576E]/70 bg-[#05202E]/70 px-3 py-2.5">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
            LPG Propane Stock
          </p>
          <p className="mt-1 text-lg font-bold text-[#FAFBF4]">
            {galleyResult.propaneCylindersNeeded} &times; 10 lb
          </p>
          <p className="text-[10px] text-[#CBE3E6]">
            1 active + {Math.max(1, galleyResult.propaneCylindersNeeded - 1)} lazarette spares
          </p>
        </div>

        <div className="rounded-lg border border-[#1B576E]/70 bg-[#05202E]/70 px-3 py-2.5">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#C39F58]">
            Stowed Checklist
          </p>
          <p className="mt-1 text-lg font-bold text-[#FAFBF4]">
            {stowedCount} / {totalShoppingCount}
          </p>
          <p className="text-[10px] text-[#CBE3E6]">
            {stowedWeightKg.toFixed(1)} kg stowed ({stowedPct}%)
          </p>
        </div>
      </div>

      {/* Scope Selector & Dietary Multi-Select Controls */}
      <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5 min-w-0">
            <label
              htmlFor="galley-scope-select"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1.5"
            >
              Provisioning Leg Scope
            </label>
            <ChartSelect
              id="galley-scope-select"
              selectSize="sm"
              active={galleyResult.config.targetLegIndex !== null}
              value={
                galleyResult.config.targetLegIndex === null
                  ? 'critical'
                  : String(galleyResult.config.targetLegIndex)
              }
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'critical') {
                  setTargetLegIndex(null);
                } else {
                  const parsed = Number.parseInt(val, 10);
                  setTargetLegIndex(
                    Number.isFinite(parsed) && parsed >= 0 ? parsed : null
                  );
                }
              }}
              className="min-h-[44px] sm:min-h-[40px]"
            >
              <option value="critical">
                Critical Autonomy Leg (+7d reserve) — Default
              </option>
              {timeline.legs.map((leg) => {
                const fromName =
                  NAV_NODE_MAP.get(leg.fromNodeId)?.shortName ?? leg.fromNodeId;
                const toName =
                  NAV_NODE_MAP.get(leg.toNodeId)?.shortName ?? leg.toNodeId;
                const seaDays = Math.max(1, Math.ceil(leg.underwayDays));
                return (
                  <option
                    key={`galley-leg-opt-${leg.legIndex}`}
                    value={String(leg.legIndex)}
                  >
                    Leg {leg.legIndex + 1}: {fromName} → {toName} ({seaDays}d sea + 7d reserve)
                  </option>
                );
              })}
            </ChartSelect>
          </div>

          <div className="lg:col-span-7 min-w-0">
            <span
              id="galley-dietary-label"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F] mb-1.5"
            >
              Crew Dietary Requirements ({dietaryTags.length} active)
            </span>
            <div
              role="group"
              aria-labelledby="galley-dietary-label"
              className="flex flex-wrap gap-1.5"
            >
              {DIETARY_TAGS.map((tag) => {
                const isSelected = dietaryTags.includes(tag);
                const meta = DIETARY_TAG_META[tag];
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleDietaryTag(tag)}
                    className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                      isSelected
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                        : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
                    }`}
                  >
                    {isSelected && (
                      <Check
                        className="h-3 w-3 text-[#C39F58] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Dietary Substitutions Banner */}
        {galleyResult.dietarySubstitutionsApplied.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#1B576E]/35 bg-[#FAFBF4] px-3.5 py-2.5 text-xs text-[#09384E]"
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E]">
              ACTIVE DIETARY SUBSTITUTIONS APPLIED ACROSS MENU &amp; SHOPPING LIST
            </p>
            <ul className="mt-1 space-y-1 text-[11px] text-[#2D4E5E] list-disc pl-4">
              {galleyResult.dietarySubstitutionsApplied.map((note, idx) => (
                <li key={`diet-sub-${idx}`}>{note}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Locker Overload Alert (Coral-500 strictly reserved for urgent alerts) */}
        {galleyResult.overloadedLockerIds.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#D84F29]/55 bg-[#FAFBF4] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#09384E]"
          >
            <AlertTriangle
              className="h-4 w-4 text-[#D84F29] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#BD3F1D]">
                LOCKER LOAD LIMIT EXCEEDED ({galleyResult.overloadedLockerIds.length}{' '}
                {galleyResult.overloadedLockerIds.length === 1 ? 'ZONE' : 'ZONES'})
              </p>
              <p className="mt-0.5 text-[11px] text-[#2D4E5E] leading-relaxed">
                Recommended SO 49 stowage capacity exceeded in{' '}
                <strong className="text-[#09384E]">
                  {galleyResult.overloadedLockerIds
                    .map((id) => LOCKER_SHORT_LABELS[id])
                    .join(', ')}
                </strong>
                . Shift excess dry goods to the centerline bilge floorboards or split provisioning at an intermediate resupply hub.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 3-Tab Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Passage Galley Packager views"
        className="flex flex-wrap items-center gap-2 border-b border-[#D4D7C5] pb-3"
      >
        {(
          [
            {
              id: 'meals',
              label: `Meal Plan (${galleyResult.displayedMenuDays}d)`,
              Icon: UtensilsCrossed,
            },
            {
              id: 'shopping',
              label: `Hub Shopping List (${stowedCount}/${totalShoppingCount})`,
              Icon: ShoppingBasket,
            },
            {
              id: 'stowage',
              label: `SO 49 Stowage Map (6 Lockers)`,
              Icon: Package,
            },
          ] as const
        ).map(({ id, label, Icon }, tabIdx, allTabs) => {
          const isActive = activeSubTab === id;
          return (
            <button
              key={id}
              ref={(el) => {
                subTabRefs.current[id] = el;
              }}
              id={`galley-subtab-${id}`}
              type="button"
              role="tab"
              tabIndex={isActive ? 0 : -1}
              aria-selected={isActive}
              aria-controls={`galley-subpanel-${id}`}
              onClick={() => setActiveSubTab(id)}
              onKeyDown={(e) => {
                let nextIndex: number | null = null;
                if (e.key === 'ArrowRight') {
                  nextIndex = (tabIdx + 1) % allTabs.length;
                } else if (e.key === 'ArrowLeft') {
                  nextIndex = (tabIdx - 1 + allTabs.length) % allTabs.length;
                } else if (e.key === 'Home') {
                  nextIndex = 0;
                } else if (e.key === 'End') {
                  nextIndex = allTabs.length - 1;
                }
                if (nextIndex !== null) {
                  e.preventDefault();
                  const nextTabId = allTabs[nextIndex].id;
                  setActiveSubTab(nextTabId);
                  subTabRefs.current[nextTabId]?.focus();
                }
              }}
              className={`inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] ${
                isActive
                  ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4] shadow-sm'
                  : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#2D4E5E] hover:bg-[#E3F0F0] hover:border-[#1B576E] hover:text-[#09384E]'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  isActive ? 'text-[#C39F58]' : 'text-[#1B576E]'
                }`}
                aria-hidden="true"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: DAY-BY-DAY MEAL PLAN */}
      {activeSubTab === 'meals' && (
        <div
          id="galley-subpanel-meals"
          role="tabpanel"
          aria-labelledby="galley-subtab-meals"
          className="space-y-6"
        >
          {PHASE_GROUPS.map((group) => {
            const phaseDays = daysByPhase[group.phase];
            if (phaseDays.length === 0) return null;
            return (
              <div key={group.phase} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-sans text-sm font-bold text-[#09384E] flex items-center gap-2">
                      {group.phase === 'fresh-days' ? (
                        <Leaf
                          className="h-4 w-4 text-[#1B7A5E] shrink-0"
                          aria-hidden="true"
                        />
                      ) : group.phase === 'transition' ? (
                        <Flame
                          className="h-4 w-4 text-[#8C6B2C] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Anchor
                          className="h-4 w-4 text-[#1B576E] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{group.heading}</span>
                    </h4>
                    <p className="text-[11px] text-[#53717F] mt-0.5">
                      {group.subtitle}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] tabular-nums ${group.badgeClass}`}
                  >
                    {phaseDays.length}{' '}
                    {phaseDays.length === 1 ? 'Day' : 'Days'}
                  </span>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                  {phaseDays.map((day) => (
                    <div
                      key={`galley-day-${day.dayNumber}`}
                      className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/65 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#D4D7C5]">
                        <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] tabular-nums">
                          DAY {String(day.dayNumber).padStart(2, '0')}
                        </span>
                        {day.breakfast.dietaryAdaptation && (
                          <span className="inline-flex items-center rounded-full bg-[#09384E] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-[#FAFBF4]">
                            {day.breakfast.dietaryAdaptation}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2.5 text-xs">
                        {(
                          [
                            {
                              label: 'Breakfast',
                              meal: day.breakfast,
                              Icon: Sun,
                              iconClass: 'text-[#8C6B2C]',
                            },
                            {
                              label: 'Lunch',
                              meal: day.lunch,
                              Icon: Utensils,
                              iconClass: 'text-[#1B7A5E]',
                            },
                            {
                              label: 'Dinner',
                              meal: day.dinner,
                              Icon: Flame,
                              iconClass: 'text-[#1B576E]',
                            },
                            {
                              label: 'Night Watch',
                              meal: day.nightWatchSnack,
                              Icon: Moon,
                              iconClass: 'text-[#09384E]',
                            },
                          ] as const
                        ).map(({ label, meal, Icon, iconClass }) => (
                          <div
                            key={meal.id}
                            className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#53717F] flex items-center gap-1.5">
                                <Icon
                                  className={`h-3.5 w-3.5 shrink-0 ${iconClass}`}
                                  aria-hidden="true"
                                />
                                <span>{label}</span>
                              </span>
                              <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                                {meal.cookMinutes === 0
                                  ? 'Zero-cook'
                                  : `${meal.cookMinutes} min · ${meal.prepStyle.replace('-', ' ')}`}
                              </span>
                            </div>
                            <p className="mt-1 font-sans font-bold text-[#09384E]">
                              {meal.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#2D4E5E] leading-snug">
                              {meal.description}
                            </p>
                          </div>
                        ))}
                      </div>

                      <p className="text-[11px] text-[#53717F] leading-snug pt-1 border-t border-[#D4D7C5]/80">
                        <strong className="text-[#09384E]">Galley Note:</strong>{' '}
                        {day.galleyNote}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {galleyResult.reserveRotationCycleDays > 0 && (
            <div className="rounded-xl border border-[#1B576E]/35 bg-[#E3F0F0]/70 p-4 text-xs text-[#09384E]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E] tabular-nums">
                RESERVE ROTATION CYCLE (+{galleyResult.reserveRotationCycleDays}{' '}
                ADDITIONAL DAYS · DAYS {galleyResult.displayedMenuDays + 1}–
                {galleyResult.totalProvisionedDays})
              </p>
              <p className="mt-1 text-[#2D4E5E] leading-relaxed">
                Repeat the 6-day Offshore One-Pot menu cycle from centerline bilge pantry stocks and bottom-layer 100L freezer packs. All shopping list quantities, weights, and propane cylinders above already include the full{' '}
                <strong className="text-[#09384E] tabular-nums">
                  {galleyResult.totalProvisionedDays}-day
                </strong>{' '}
                provisioned horizon.
              </p>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: HUB SHOPPING LIST */}
      {activeSubTab === 'shopping' && (
        <div
          id="galley-subpanel-shopping"
          role="tabpanel"
          aria-labelledby="galley-subtab-shopping"
          className="space-y-5"
        >
          {/* Departure & Resupply Hub Grocery Guidance */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <MapPin
                className="h-4 w-4 text-[#8C6B2C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
                  PRIMARY DEPARTURE PROVISIONING HUB &bull;{' '}
                  {galleyResult.departureHubName}
                </p>
                <p className="mt-1 text-xs text-[#09384E] leading-relaxed">
                  {galleyResult.departureGroceryNote}
                </p>
              </div>
            </div>

            {galleyResult.resupplyHubs.length > 0 && (
              <div className="pt-2.5 border-t border-[#D4D7C5] space-y-1.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
                  Downrange Resupply Hubs ({galleyResult.resupplyHubs.length})
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {galleyResult.resupplyHubs.slice(0, 4).map((hub) => (
                    <div
                      key={`resupply-hub-${hub.nodeId}`}
                      className="rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-[11px]"
                    >
                      <p className="font-sans font-bold text-[#09384E]">
                        {hub.name}
                      </p>
                      <p className="mt-0.5 text-[#2D4E5E] leading-snug">
                        {hub.groceryNote}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Progress Counter & Reset Toolbar */}
          <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-bold text-[#09384E] tabular-nums">
                <span>
                  {stowedCount} / {totalShoppingCount} stowed &middot;{' '}
                  {stowedWeightKg.toFixed(1)} /{' '}
                  {galleyResult.totalEstimatedWeightKg.toFixed(1)} kg
                </span>
                <span className="text-[#1B7A5E]">{stowedPct}%</span>
              </div>
              <div
                aria-hidden="true"
                className="h-2 w-full rounded-full bg-[#E8EBD8] overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-[#1B7A5E] transition-[width]"
                  style={{ width: `${Math.min(100, stowedPct)}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetCheckedItems}
              disabled={stowedCount === 0}
              className="inline-flex min-h-[44px] sm:min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] hover:border-[#1B576E] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
              <span>Reset Checked Items</span>
            </button>
          </div>

          {/* Aisle-Grouped Checkable Shopping List */}
          <div className="space-y-4">
            {SHOPPING_AISLE_CATEGORIES.map((category) => {
              const aisleItems = galleyResult.shoppingByCategory[category];
              if (aisleItems.length === 0) return null;
              const aisleMeta = SHOPPING_AISLE_META[category];
              const aisleWeight = aisleItems.reduce(
                (sum, item) => sum + item.estimatedWeightKg,
                0
              );
              return (
                <div
                  key={category}
                  className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] overflow-hidden"
                >
                  <div className="bg-[#F2F4E7] px-4 py-2.5 border-b border-[#D4D7C5] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E]">
                        {aisleMeta.label}
                      </h4>
                      <p className="text-[11px] text-[#53717F]">
                        {aisleMeta.shortNote}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#6E521F] tabular-nums shrink-0">
                      {aisleWeight.toFixed(1)} kg
                    </span>
                  </div>

                  <ul className="divide-y divide-[#D4D7C5]/70">
                    {aisleItems.map((item) => {
                      const isChecked = checkedSet.has(item.id);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            onClick={() => handleToggleShoppingItem(item.id)}
                            className={`w-full min-h-[44px] px-4 py-2.5 text-left flex items-start gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1B576E] ${
                              isChecked
                                ? 'bg-[#E3F0F0]/55 text-[#53717F]'
                                : 'bg-[#FAFBF4] hover:bg-[#F2F4E7]/80 text-[#09384E]'
                            }`}
                          >
                            {isChecked ? (
                              <CheckSquare
                                className="h-4 w-4 text-[#1B7A5E] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className="h-4 w-4 text-[#53717F] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <span
                                  className={`font-sans text-xs font-bold ${
                                    isChecked
                                      ? 'line-through text-[#53717F]'
                                      : 'text-[#09384E]'
                                  }`}
                                >
                                  {item.name}
                                </span>
                                <span className="font-mono text-xs font-bold text-[#09384E] tabular-nums shrink-0">
                                  {item.quantity} {item.unit} &middot;{' '}
                                  {item.estimatedWeightKg.toFixed(1)} kg
                                </span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                                <span className="inline-flex items-center rounded-md border border-[#D4D7C5] bg-[#F2F4E7] px-2 py-0.5 text-[#1B576E]">
                                  Stow: {LOCKER_SHORT_LABELS[item.lockerId]}
                                </span>
                                {item.dietaryNotes && (
                                  <span className="inline-flex items-center rounded-md border border-[#1B7A5E]/35 bg-[#1B7A5E]/10 px-2 py-0.5 text-[#145F49]">
                                    {item.dietaryNotes}
                                  </span>
                                )}
                                {item.isReserveItem && (
                                  <span className="inline-flex items-center rounded-md border border-[#B08B4B]/45 bg-[#F2F4E7] px-2 py-0.5 text-[#6E521F]">
                                    Deep Reserve
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: SO 49 LOCKER STOWAGE MAP */}
      {activeSubTab === 'stowage' && (
        <div
          id="galley-subpanel-stowage"
          role="tabpanel"
          aria-labelledby="galley-subtab-stowage"
          className="space-y-4"
        >
          <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] px-4 py-3 text-xs text-[#2D4E5E] leading-relaxed">
            <strong className="text-[#09384E]">
              Jeanneau Sun Odyssey 49 Trim Discipline:
            </strong>{' '}
            Concentrate dense tinned goods and UHT cartons on the centerline bilge sole over the keel, counterbalance the full-length starboard sea galley with bulk grains under the port U-settee, and strip all cardboard boxes on the dock before boarding.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {galleyResult.stowageZones.map((zone) => {
              const fillPct =
                zone.maxRecommendedKg > 0
                  ? Math.min(
                      100,
                      Math.round(
                        (zone.estimatedLoadKg / zone.maxRecommendedKg) * 100
                      )
                    )
                  : 0;
              const barColor = zone.isOverloaded
                ? 'bg-[#D84F29]'
                : fillPct >= 80
                  ? 'bg-[#B08B4B]'
                  : 'bg-[#1B7A5E]';
              return (
                <div
                  key={zone.id}
                  data-testid={`so49-locker-${zone.id}`}
                  className={`rounded-xl border bg-[#FAFBF4] p-4 space-y-3 ${
                    zone.isOverloaded
                      ? 'border-[#D84F29]'
                      : 'border-[#D4D7C5]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C]">
                        {zone.accessibilityLabel}
                      </p>
                      <h4 className="mt-1 font-sans text-sm font-bold text-[#09384E]">
                        {zone.label}
                      </h4>
                      <p className="text-[11px] text-[#53717F]">
                        {zone.vesselLocation}
                      </p>
                    </div>
                    {zone.isOverloaded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D84F29] px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-white shrink-0">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>Over Limit</span>
                      </span>
                    )}
                  </div>

                  {/* Weight Distribution Load Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                      <span className="text-[#53717F]">Assigned Load</span>
                      <span
                        className={`font-bold ${
                          zone.isOverloaded
                            ? 'text-[#BD3F1D]'
                            : 'text-[#09384E]'
                        }`}
                      >
                        {zone.estimatedLoadKg.toFixed(1)} /{' '}
                        {zone.maxRecommendedKg} kg
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="h-2 w-full rounded-full bg-[#E8EBD8] overflow-hidden"
                    >
                      <div
                        className={`h-full rounded-full transition-[width] ${barColor}`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </div>

                  <p className="text-[11px] text-[#2D4E5E] leading-relaxed">
                    {zone.weightRule}
                  </p>

                  {/* Stowed Item Chips */}
                  <div className="pt-2 border-t border-[#D4D7C5] flex flex-wrap gap-1.5">
                    {zone.items.map((item) => {
                      const isDone = checkedSet.has(item.id);
                      return (
                        <span
                          key={`zone-${zone.id}-${item.id}`}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] tabular-nums ${
                            isDone
                              ? 'border-[#1B7A5E]/40 bg-[#E3F0F0]/75 text-[#145F49]'
                              : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E]'
                          }`}
                        >
                          {isDone && (
                            <Check
                              className="h-3 w-3 text-[#1B7A5E] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="font-medium truncate max-w-[200px]">
                            {item.name.split('(')[0].trim()}
                          </span>
                          <span className="font-mono text-[10px] text-[#53717F]">
                            {item.estimatedWeightKg.toFixed(1)} kg
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
