'use client';

import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Disc3,
  Palmtree,
  RotateCcw,
  ShieldCheck,
  Sun,
  Waves,
  Wifi,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { PERSONA_PROFILES } from '@/data/persona-highlights';
import type {
  HighlightEvaluation,
  LegPacingDelta,
  PersonaIconKey,
  PersonaPacingPlan,
  VoyagePersonaId,
} from '@/types/persona-pacing';

export interface PersonaPacingStudioProps {
  selectedPersonas: VoyagePersonaId[];
  plan: PersonaPacingPlan;
  isFlagshipActive: boolean;
  isApplied: boolean;
  onTogglePersona: (id: VoyagePersonaId) => void;
  onResetPersonas: () => void;
  onApplyPlan: (plan: PersonaPacingPlan) => void;
  onSwitchToFlagship: () => void;
}

const PERSONA_ICONS: Record<PersonaIconKey, LucideIcon> = {
  waves: Waves,
  disc: Disc3,
  sun: Sun,
  compass: Compass,
  palmtree: Palmtree,
  wifi: Wifi,
};

const UTC_SHORT_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: '2-digit',
  timeZone: 'UTC',
});

function formatUtcShortDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  return UTC_SHORT_DATE.format(dt);
}

function matchesSelectedPersona(
  item: HighlightEvaluation,
  selectedSet: ReadonlySet<VoyagePersonaId>
): boolean {
  if (selectedSet.size === 0) return false;
  return item.highlight.personaTags.some((tag) => selectedSet.has(tag));
}

function renderPaceBadge(delta: LegPacingDelta) {
  if (delta.paceTag === 'go-slow') {
    return (
      <span className="inline-flex items-center rounded-md border border-[#1B7A5E]/35 bg-[#E3F0F0] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#1B7A5E] tabular-nums">
        GO SLOW +{delta.deltaNights}d
      </span>
    );
  }
  if (delta.paceTag === 'go-fast') {
    return (
      <span className="inline-flex items-center rounded-md border border-[#C39F58] bg-[#F2F4E7] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#8C6B2C] tabular-nums">
        GO FAST {delta.deltaNights}d
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-[#D4D7C5] bg-[#FAFBF4] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#53717F] tabular-nums">
      STEADY
    </span>
  );
}

export default function PersonaPacingStudio({
  selectedPersonas,
  plan,
  isFlagshipActive,
  isApplied,
  onTogglePersona,
  onResetPersonas,
  onApplyPlan,
  onSwitchToFlagship,
}: PersonaPacingStudioProps) {
  const selectedSet = useMemo(
    () => new Set<VoyagePersonaId>(selectedPersonas),
    [selectedPersonas]
  );

  const activeProfiles = useMemo(
    () => PERSONA_PROFILES.filter((p) => selectedSet.has(p.id)),
    [selectedSet]
  );

  const { caughtHighlights, missedHighlights } = useMemo(() => {
    const caught: HighlightEvaluation[] = [];
    const missed: HighlightEvaluation[] = [];

    for (const item of plan.highlights) {
      if (item.status === 'missed') {
        missed.push(item);
      } else {
        caught.push(item);
      }
    }

    caught.sort((a, b) => {
      const aMatch = matchesSelectedPersona(a, selectedSet) ? 1 : 0;
      const bMatch = matchesSelectedPersona(b, selectedSet) ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      const aPeak = a.status === 'caught-peak' ? 1 : 0;
      const bPeak = b.status === 'caught-peak' ? 1 : 0;
      if (aPeak !== bPeak) return bPeak - aPeak;
      return a.arrivalDateIso.localeCompare(b.arrivalDateIso);
    });

    missed.sort((a, b) => {
      const aMatch = matchesSelectedPersona(a, selectedSet) ? 1 : 0;
      const bMatch = matchesSelectedPersona(b, selectedSet) ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      return a.arrivalDateIso.localeCompare(b.arrivalDateIso);
    });

    return { caughtHighlights: caught, missedHighlights: missed };
  }, [plan.highlights, selectedSet]);

  const { stormSummary } = plan;
  const isBlocked = stormSummary.blockedLegs.length > 0;
  const isCaution = !isBlocked && stormSummary.cautionLegs.length > 0;

  const isAppliedSelection = isApplied && selectedPersonas.length > 0;

  return (
    <section
      aria-label="Persona Pacing Studio"
      className="bg-[#FAFBF4] border border-[#D4D7C5] rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header + Storm Gate Summary Badge */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-[#D4D7C5]">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            PERSONA PACING STUDIO &middot; GO SLOW / GO FAST
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none text-balance">
            Route Pacing &amp; Experience Trade-Offs
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#2D4E5E] leading-relaxed">
            Blend crew &amp; guest priorities to shift port stays across the 11-leg Flagship passage while auto-guarding Eastern Pacific and Atlantic hurricane windows.
          </p>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-1.5 shrink-0">
          {isBlocked ? (
            <div
              role="alert"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D84F29]/45 bg-[#D84F29]/10 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#D84F29] tabular-nums"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                BLOCKED ({stormSummary.blockedLegs.length}{' '}
                {stormSummary.blockedLegs.length === 1 ? 'LEG' : 'LEGS'})
              </span>
            </div>
          ) : isCaution ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#C39F58] bg-[#F2F4E7] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#8C6B2C] tabular-nums">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                CAUTION ({stormSummary.cautionLegs.length}{' '}
                {stormSummary.cautionLegs.length === 1 ? 'LEG' : 'LEGS'})
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B7A5E]/35 bg-[#E3F0F0] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#1B7A5E] tabular-nums">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>ALL {plan.timeline.legs.length} LEGS CLEAR</span>
            </div>
          )}
          <p className="font-mono text-[11px] text-[#53717F] lg:text-right max-w-md leading-snug tabular-nums">
            Departs {formatUtcShortDate(plan.timeline.startDateIso)} &rarr; Arrives{' '}
            {formatUtcShortDate(plan.timeline.endDateIso)} &middot;{' '}
            {plan.timeline.totalElapsedDays}d elapsed
          </p>
        </div>
      </div>

      {/* Non-Flagship Guard */}
      {!isFlagshipActive ? (
        <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
              FLAGSHIP PASSAGE REQUIRED
            </p>
            <p className="mt-1 text-sm font-semibold text-[#09384E]">
              Persona Pacing runs on the Santa Barbara &rarr; Amalfi (Flagship) passage.
            </p>
            <p className="mt-1 text-xs text-[#2D4E5E] leading-relaxed">
              Switch to the 9,350 NM Flagship expedition to blend Whale Chaser, Festival, Yoga, Bluewater, Island Hopper, and Remote Nomad pacing trade-offs.
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToFlagship}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#09384E] hover:bg-[#1B576E] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
          >
            <span>Switch to Flagship</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <>
          {/* 6-Persona Multi-Select Bar */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] tabular-nums">
                SELECT 1 OR MORE CREW PERSONAS ({selectedPersonas.length} ACTIVE)
              </p>
              {selectedPersonas.length > 0 && (
                <button
                  type="button"
                  onClick={onResetPersonas}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#F2F4E7] hover:bg-[#E3F0F0] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
                >
                  <RotateCcw className="h-3 w-3 text-[#8C6B2C]" aria-hidden="true" />
                  <span>Reset to Flagship</span>
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Crew persona pacing selectors"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
            >
              {PERSONA_PROFILES.map((profile) => {
                const Icon = PERSONA_ICONS[profile.iconKey];
                const isSelected = selectedSet.has(profile.id);

                return (
                  <button
                    key={profile.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onTogglePersona(profile.id)}
                    className={`min-h-[44px] w-full text-left rounded-xl border px-3.5 py-2.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2 ${
                      isSelected
                        ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
                        : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                          isSelected
                            ? 'border-[#C39F58]/50 bg-[#05202E] text-[#C39F58]'
                            : 'border-[#D4D7C5] bg-[#FAFBF4] text-[#1B576E]'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans text-sm font-bold leading-tight truncate">
                            {profile.name}
                          </span>
                          {isSelected && (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-[#C39F58]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p
                          className={`mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] truncate ${
                            isSelected ? 'text-[#CBE3E6]' : 'text-[#53717F]'
                          }`}
                        >
                          {profile.badge}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeProfiles.length > 0 && (
              <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/75 px-3.5 py-2.5 text-xs text-[#2D4E5E] space-y-1">
                {activeProfiles.map((profile) => (
                  <p key={profile.id} className="leading-relaxed">
                    <strong className="text-[#09384E]">{profile.name}:</strong>{' '}
                    {profile.tagline}
                  </p>
                ))}
                <p className="font-mono text-[11px] text-[#53717F] pt-1 border-t border-[#D4D7C5] tabular-nums">
                  {stormSummary.hurricaneClearNote}
                </p>
              </div>
            )}
          </div>

          {/* Go Slow / Go Fast Strip */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C] tabular-nums">
                GO SLOW / GO FAST PORT PACING ({plan.legPacingDeltas.length} LEGS)
              </p>
              <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                Baseline {plan.baselineTimeline.totalElapsedDays}d &rarr; Paced{' '}
                {plan.timeline.totalElapsedDays}d
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
              {plan.legPacingDeltas.map((delta) => (
                <div
                  key={delta.edgeId}
                  className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/65 p-2.5 flex flex-col justify-between gap-1.5 min-w-0"
                >
                  <div className="min-w-0">
                    <div className="font-sans text-xs font-bold text-[#09384E] truncate">
                      {delta.portName}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] font-bold text-[#1B576E] tabular-nums">
                      {delta.adjustedNights === 0
                        ? 'Finale'
                        : `${delta.adjustedNights} nights`}
                    </div>
                  </div>
                  <div className="flex flex-col items-start gap-1">
                    {renderPaceBadge(delta)}
                    <span className="font-mono text-[10px] text-[#53717F] tabular-nums">
                      Arr {formatUtcShortDate(delta.arrivalIso)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Catches vs. Misses Trade-Off Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left Column: What You Catch */}
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/55 p-4 space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#D4D7C5]">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#1B7A5E]">
                    SEASONAL WINDOWS IN RANGE
                  </p>
                  <h3 className="mt-0.5 font-sans text-sm font-bold text-[#09384E]">
                    What You Catch
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-[#1B7A5E] tabular-nums shrink-0">
                  {caughtHighlights.length} / {plan.highlights.length}
                </span>
              </div>

              {caughtHighlights.length === 0 ? (
                <p className="text-xs text-[#53717F] leading-relaxed">
                  No curated seasonal windows overlap this departure cadence. Adjust personas or reset to Flagship.
                </p>
              ) : (
                <ul className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {caughtHighlights.map((item) => {
                    const isPeak = item.status === 'caught-peak';
                    const isMatch = matchesSelectedPersona(item, selectedSet);
                    return (
                      <li
                        key={item.highlight.id}
                        className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-sans text-xs font-bold text-[#09384E] leading-snug">
                              {item.highlight.title}
                            </p>
                            <p className="font-mono text-[10px] text-[#53717F] mt-0.5 tabular-nums">
                              {item.highlight.regionLabel} &middot;{' '}
                              {formatUtcShortDate(item.arrivalDateIso)}&ndash;
                              {formatUtcShortDate(item.departureDateIso)}
                            </p>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                              isPeak
                                ? 'border-[#1B7A5E]/35 bg-[#E3F0F0] text-[#1B7A5E]'
                                : 'border-[#C39F58] bg-[#F2F4E7] text-[#8C6B2C]'
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            <span>{isPeak ? 'PEAK' : 'SHOULDER'}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-[#2D4E5E] leading-relaxed tabular-nums">
                          {item.reason}
                        </p>
                        {isMatch && (
                          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#1B576E]">
                            Priority match for selected pace
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Right Column: What You Trade Off / Miss */}
            <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/55 p-4 space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#D4D7C5]">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
                    EXPERIENCE TRADE-OFF LEDGER
                  </p>
                  <h3 className="mt-0.5 font-sans text-sm font-bold text-[#09384E]">
                    What You Trade Off / Miss
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-[#53717F] tabular-nums shrink-0">
                  {missedHighlights.length} MISSED
                </span>
              </div>

              {missedHighlights.length === 0 ? (
                <p className="text-xs text-[#1B7A5E] leading-relaxed">
                  Zero missed highlights &mdash; every curated seasonal window falls inside your current arrival dates.
                </p>
              ) : (
                <ul className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {missedHighlights.map((item) => {
                    const isMatch = matchesSelectedPersona(item, selectedSet);
                    return (
                      <li
                        key={item.highlight.id}
                        className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-sans text-xs font-bold text-[#09384E] leading-snug">
                              {item.highlight.title}
                            </p>
                            <p className="font-mono text-[10px] text-[#53717F] mt-0.5 tabular-nums">
                              {item.highlight.regionLabel} &middot; Arr{' '}
                              {formatUtcShortDate(item.arrivalDateIso)}
                            </p>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#D4D7C5] bg-[#F2F4E7] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#53717F]">
                            <XCircle className="h-3 w-3" aria-hidden="true" />
                            <span>MISSED</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-[#2D4E5E] leading-relaxed tabular-nums">
                          {item.reason}
                        </p>
                        {isMatch && (
                          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#8C6B2C]">
                            Trade-off against blended persona target
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Apply Action Bar */}
          <div className="pt-4 border-t border-[#D4D7C5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="font-mono text-[11px] text-[#53717F] leading-snug">
              {isAppliedSelection
                ? 'Live map, multi-season timeline, and GPX export are running this persona pace.'
                : 'Previewing live deltas — apply to update the interactive map, departure date, and timeline.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onResetPersonas}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#D4D7C5] bg-[#FAFBF4] hover:bg-[#E3F0F0] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#09384E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] focus-visible:ring-offset-2"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
                <span>Reset to Flagship</span>
              </button>

              <button
                type="button"
                disabled={isAppliedSelection || selectedPersonas.length === 0}
                onClick={() => onApplyPlan(plan)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                  selectedPersonas.length === 0
                    ? 'border border-[#D4D7C5] bg-[#F2F4E7] text-[#53717F] cursor-not-allowed focus-visible:ring-[#1B576E]'
                    : 'bg-[#D84F29] hover:bg-[#BD3F1D] disabled:opacity-60 disabled:cursor-not-allowed text-white cursor-pointer focus-visible:ring-[#D84F29]'
                }`}
              >
                {selectedPersonas.length === 0 ? (
                  <span>Select 1+ Persona to Apply</span>
                ) : isAppliedSelection ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Applied to Live Timeline</span>
                  </>
                ) : (
                  <>
                    <span>Apply This Pacing to Map &amp; Timeline</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
