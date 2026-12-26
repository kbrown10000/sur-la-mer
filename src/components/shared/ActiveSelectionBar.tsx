'use client';

import React from 'react';
import { RotateCcw } from 'lucide-react';

export interface ActiveSelectionChip {
  label: string;
  value: string;
  tone?: 'default' | 'pelagic' | 'reef' | 'brass' | 'coral';
}

export interface ActiveSelectionBarProps {
  kicker?: string;
  title: string;
  chips: ActiveSelectionChip[];
  onReset?: () => void;
  resetLabel?: string;
  actions?: React.ReactNode;
  sticky?: boolean;
  maxWidthClass?: string;
  className?: string;
}

const CHIP_TONE_CLASSES: Record<
  NonNullable<ActiveSelectionChip['tone']>,
  string
> = {
  default: 'bg-[#F2F4E7] text-[#09384E] border-[#D4D7C5]',
  pelagic: 'bg-[#09384E] text-[#FAFBF4] border-[#09384E]',
  reef: 'bg-[#E3F0F0] text-[#0F5257] border-[#96C5C7]',
  brass: 'bg-[#F7F0DE] text-[#6E521F] border-[#C39F58]/60',
  coral: 'bg-[#FDF0EB] text-[#A93818] border-[#D84F29]/40',
};

/**
 * Presentational chartroom context bar displaying the current active selection,
 * tabular telemetry chips, optional reset control, and contextual actions.
 */
export function ActiveSelectionBar({
  kicker = 'ACTIVE',
  title,
  chips,
  onReset,
  resetLabel = 'Reset Filters',
  actions,
  sticky = false,
  maxWidthClass = 'max-w-[1440px]',
  className,
}: ActiveSelectionBarProps) {
  const liveSummary = [
    kicker,
    title,
    ...chips.map((chip) =>
      chip.label ? `${chip.label}: ${chip.value}` : chip.value
    ),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      className={[
        'border-b border-[#D4D7C5] bg-[#FAFBF4]/95 backdrop-blur-sm',
        sticky ? 'sticky top-[var(--nav-height)] z-30' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className={[
          maxWidthClass,
          'mx-auto flex min-h-[42px] flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:px-6 xl:px-8 py-1.5',
        ].join(' ')}
      >
        <span className="sr-only" role="status" aria-live="polite">
          {liveSummary}
        </span>

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6E521F]">
              {kicker}
            </span>
            <span
              className="h-3 w-px shrink-0 bg-[#D4D7C5]"
              aria-hidden="true"
            />
            <span className="truncate text-xs font-bold text-[#09384E]">
              {title}
            </span>
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {chips.map((chip, idx) => {
                const tone = chip.tone ?? 'default';
                return (
                  <span
                    key={`${chip.label}-${chip.value}-${idx}`}
                    className={[
                      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold leading-tight tabular-nums',
                      CHIP_TONE_CLASSES[tone],
                    ].join(' ')}
                  >
                    {chip.label && (
                      <span className="font-normal">{chip.label}:</span>
                    )}
                    <span>{chip.value}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {(onReset || actions) && (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#09384E] transition-colors hover:border-[#1B576E] hover:bg-[#E3F0F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1"
              >
                <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{resetLabel}</span>
              </button>
            )}
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

export default ActiveSelectionBar;
