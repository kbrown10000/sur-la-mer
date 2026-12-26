'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
import {
  CORRIDOR_PLAYBOOKS,
  CORRIDOR_PLAYBOOK_MAP,
  pickDefaultCorridorPlaybookId,
  type CorridorPlaybook,
} from '@/data/network/corridor-playbooks';
import type { VoyageScenario } from '@/types/routing';

export interface PlaybookFocusRequest {
  id: CorridorPlaybook['id'];
  seq: number;
}

export interface CorridorPlaybookPanelProps {
  scenario: VoyageScenario;
  playbooks?: readonly CorridorPlaybook[];
  /** Persisted playbook choice across Deep-Dive tab switches (cleared on route change) */
  initialPlaybookId?: CorridorPlaybook['id'] | null;
  /** Monotonic voice/programmatic focus request; advancing seq re-focuses even the same id */
  requestedPlaybook?: PlaybookFocusRequest | null;
  onActivePlaybookChange?: (id: CorridorPlaybook['id']) => void;
  /** Invoked strictly on explicit manual button click */
  onManualPlaybookSelect?: (id: CorridorPlaybook['id']) => void;
}

export default function CorridorPlaybookPanel({
  scenario,
  playbooks,
  initialPlaybookId,
  requestedPlaybook,
  onActivePlaybookChange,
  onManualPlaybookSelect,
}: CorridorPlaybookPanelProps) {
  const playbookList =
    playbooks && playbooks.length > 0 ? playbooks : CORRIDOR_PLAYBOOKS;
  const suggestedId = pickDefaultCorridorPlaybookId(scenario);
  const routeIdentityKey = useMemo(
    () =>
      `${scenario.id.replace(/-custom$/, '')}:${scenario.originNodeId}->${scenario.destinationNodeId}:${scenario.corridorRefs.map((r) => `${r.edgeId}:${r.direction}`).join(',')}`,
    [scenario]
  );

  const [activeId, setActiveId] = useState<CorridorPlaybook['id']>(
    () => requestedPlaybook?.id ?? initialPlaybookId ?? suggestedId
  );

  const lastAppliedSeqRef = useRef<number | null>(
    requestedPlaybook ? requestedPlaybook.seq : null
  );
  const prevRouteKeyRef = useRef<string>(routeIdentityKey);

  // Deterministically apply every new voice/programmatic focus request
  useEffect(() => {
    if (
      requestedPlaybook &&
      requestedPlaybook.seq !== lastAppliedSeqRef.current
    ) {
      lastAppliedSeqRef.current = requestedPlaybook.seq;
      setActiveId(requestedPlaybook.id);
    }
  }, [requestedPlaybook]);

  // Reset to active-route default ONLY when the route itself changes
  // (never when requestedPlaybook clears to null after a manual click)
  useEffect(() => {
    if (prevRouteKeyRef.current !== routeIdentityKey) {
      prevRouteKeyRef.current = routeIdentityKey;
      if (!requestedPlaybook) {
        setActiveId(suggestedId);
      }
    }
  }, [routeIdentityKey, suggestedId, requestedPlaybook]);

  const playbook =
    playbookList.find((pb) => pb.id === activeId) ??
    playbookList[0] ??
    CORRIDOR_PLAYBOOK_MAP.get(activeId) ??
    CORRIDOR_PLAYBOOKS[0];

  useEffect(() => {
    onActivePlaybookChange?.(playbook.id);
  }, [playbook.id, onActivePlaybookChange]);

  const maxAbsLift = Math.max(
    1,
    ...(playbook.locks?.map((l) => Math.abs(l.cumulativeLiftFt)) ?? [1])
  );

  const useScalableRail = playbookList.length > 3;

  const renderPlaybookButton = (pb: CorridorPlaybook) => {
    const isSelected = pb.id === playbook.id;
    const isRecommended = pb.id === suggestedId;
    return (
      <button
        key={pb.id}
        type="button"
        aria-pressed={isSelected}
        data-rail-active={isSelected ? 'true' : undefined}
        onClick={() => {
          setActiveId(pb.id);
          onManualPlaybookSelect?.(pb.id);
          onActivePlaybookChange?.(pb.id);
        }}
        className={`text-left min-h-[44px] rounded-xl border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E] cursor-pointer ${
          useScalableRail ? 'shrink-0 w-[240px] sm:w-[260px]' : 'w-full'
        } ${
          isSelected
            ? 'border-[#09384E] bg-[#09384E] text-[#FAFBF4]'
            : 'border-[#D4D7C5] bg-[#F2F4E7] text-[#09384E] hover:bg-[#E3F0F0]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono text-[10px] font-bold uppercase tracking-[0.12em] ${
              isSelected ? 'text-[#C39F58]' : 'text-[#8C6B2C]'
            }`}
          >
            {isRecommended ? 'Active Route Match' : 'Field Manual'}
          </span>
          <Lock
            className={`h-3.5 w-3.5 shrink-0 ${
              isSelected ? 'text-[#C39F58]' : 'text-[#1B576E]'
            }`}
            aria-hidden="true"
          />
        </div>
        <div className="mt-1 font-bold text-sm leading-snug">
          {pb.shortLabel}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Playbook Switcher (automatically scales via HorizontalScrollRail when > 3 field manuals exist) */}
      {useScalableRail ? (
        <div role="group" aria-label="Corridor Operational Playbooks">
          <HorizontalScrollRail
            label="Corridor Operational Playbooks"
            leftAriaLabel="Scroll playbooks left"
            rightAriaLabel="Scroll playbooks right"
            activeKey={playbook.id}
            itemCount={playbookList.length}
            fadeFromClassName="from-[#FAFBF4]"
            trackClassName="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar py-0.5"
          >
            {playbookList.map(renderPlaybookButton)}
          </HorizontalScrollRail>
        </div>
      ) : (
        <div
          role="group"
          aria-label="Corridor Operational Playbooks"
          className="grid grid-cols-1 md:grid-cols-3 gap-2.5"
        >
          {playbookList.map(renderPlaybookButton)}
        </div>
      )}

      {/* Playbook Header & Stats */}
      <div className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7]/65 p-5 space-y-4">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8C6B2C]">
            {playbook.kicker}
          </p>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl tracking-[0.04em] text-[#09384E] uppercase leading-none">
            {playbook.title}
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-[#1B576E]">
            {playbook.subtitle}
          </p>
          <p className="mt-2 text-xs text-[#2D4E5E] leading-relaxed max-w-4xl">
            {playbook.summary}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-3 border-t border-[#D4D7C5]">
          {playbook.stats.map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-3"
            >
              <div className="font-mono text-[10px] uppercase font-bold text-[#53717F]">
                {s.label}
              </div>
              <div className="mt-1 font-mono text-sm font-bold text-[#09384E] tabular-nums">
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {/* Lock Chamber Elevation Profile Table (Seaway & Erie-Oswego) */}
        {playbook.locks && playbook.locks.length > 0 && (
          <div className="pt-3 border-t border-[#D4D7C5]">
            <h4 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#09384E] flex items-center gap-1.5 mb-2.5">
              <Compass className="h-3.5 w-3.5 text-[#8C6B2C]" aria-hidden="true" />
              <span>Lock Chamber Elevation Profile</span>
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#D4D7C5] font-mono text-[10px] uppercase tracking-[0.12em] text-[#53717F]">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Lock / Flight</th>
                    <th className="py-2 pr-3">Authority</th>
                    <th className="py-2 pr-3 text-right">Lift (ft)</th>
                    <th className="py-2 pr-3 w-36">Elevation</th>
                    <th className="py-2 pr-3">VHF</th>
                    <th className="py-2">Handling Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D4D7C5]/70">
                  {playbook.locks.map((lk) => {
                    const pct = Math.max(
                      4,
                      Math.round((Math.abs(lk.cumulativeLiftFt) / maxAbsLift) * 100)
                    );
                    return (
                      <tr key={lk.name}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#8C6B2C] tabular-nums">
                          {lk.order}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-[#09384E] whitespace-nowrap">
                          {lk.name}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-[#2D4E5E] whitespace-nowrap">
                          {lk.authority}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono font-bold text-[#09384E] tabular-nums whitespace-nowrap">
                          {lk.liftFt > 0 ? `+${lk.liftFt}` : lk.liftFt} ft
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="h-2.5 w-full rounded-full bg-[#E3F0F0] overflow-hidden border border-[#D4D7C5]">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full bg-[#1B576E]"
                            />
                          </div>
                          <div className="font-mono text-[9px] text-[#53717F] mt-0.5 tabular-nums">
                            Cumul. {lk.cumulativeLiftFt} ft
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-[#1B576E] whitespace-nowrap tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Radio className="h-3 w-3" aria-hidden="true" />
                            {lk.vhfChannel}
                          </span>
                        </td>
                        <td className="py-2.5 text-[11px] text-[#2D4E5E] leading-snug min-w-[200px]">
                          {lk.note}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Operational Phases */}
        <div className="pt-3 border-t border-[#D4D7C5] grid grid-cols-1 md:grid-cols-2 gap-3">
          {playbook.phases.map((phase) => (
            <div
              key={phase.step}
              className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] tabular-nums">
                  Phase {phase.step}
                </span>
                <span className="font-mono text-[10px] font-bold text-[#1B576E] tabular-nums">
                  {phase.window}
                </span>
              </div>
              <h4 className="mt-1 font-bold text-sm text-[#09384E]">
                {phase.title}
              </h4>
              <p className="mt-1 text-xs text-[#2D4E5E] leading-relaxed">
                {phase.detail}
              </p>
            </div>
          ))}
        </div>

        {/* Checklist & Pro Tips */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-[#D4D7C5]">
          <div className="rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] p-4">
            <h4 className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B7A5E] flex items-center gap-1.5 mb-2">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mandatory Gear &amp; Clearance Checklist</span>
            </h4>
            <ul className="space-y-1.5 text-xs text-[#2D4E5E]">
              {playbook.gearAndClearanceChecklist.map((item) => (
                <li key={item} className="flex items-start gap-2 leading-relaxed">
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-[#1B7A5E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#C39F58]/70 bg-[#FAFBF4] p-4">
            <h4 className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C6B2C] flex items-center gap-1.5 mb-2">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Skipper Pro Tips</span>
            </h4>
            <ul className="space-y-2 text-xs text-[#2D4E5E] list-disc pl-4">
              {playbook.proTips.map((tip) => (
                <li key={tip} className="leading-relaxed">
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
