'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  computeCenterItemScrollLeft,
  computeRailScrollState,
  computeRailStepTarget,
  type RailScrollState,
} from '@/lib/scroll-rail';

export interface HorizontalScrollRailProps {
  children: React.ReactNode;
  label: string;
  leftAriaLabel?: string;
  rightAriaLabel?: string;
  activeKey?: string;
  itemCount?: number;
  trackClassName?: string;
  fadeFromClassName?: string;
}

const INITIAL_SCROLL_STATE: RailScrollState = {
  hasOverflow: true,
  canScrollLeft: false,
  canScrollRight: true,
  maxScrollLeft: 0,
};

/**
 * Single-row horizontal scroll rail with flanking left/right arrow controls,
 * edge overflow fades, and automatic horizontal centering of the active item
 * (`[data-rail-active="true"]`) without triggering vertical page scrolling.
 */
export default function HorizontalScrollRail({
  children,
  label,
  leftAriaLabel,
  rightAriaLabel,
  activeKey,
  itemCount,
  trackClassName = 'flex items-center gap-2 overflow-x-auto no-scrollbar',
  fadeFromClassName = 'from-[#FAFBF4]',
}: HorizontalScrollRailProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const hasCenteredOnceRef = useRef(false);
  const [scrollState, setScrollState] = useState<RailScrollState>(INITIAL_SCROLL_STATE);

  const syncScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const next = computeRailScrollState({
      scrollLeft: el.scrollLeft,
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
    });
    setScrollState((prev) =>
      prev.hasOverflow === next.hasOverflow &&
      prev.canScrollLeft === next.canScrollLeft &&
      prev.canScrollRight === next.canScrollRight &&
      prev.maxScrollLeft === next.maxScrollLeft
        ? prev
        : next
    );
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    syncScrollState();
    const rafId = window.requestAnimationFrame(syncScrollState);

    el.addEventListener('scroll', syncScrollState, { passive: true });
    window.addEventListener('resize', syncScrollState, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => syncScrollState());
      resizeObserver.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', syncScrollState);
      window.removeEventListener('resize', syncScrollState);
      resizeObserver?.disconnect();
    };
  }, [syncScrollState, itemCount]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !activeKey) return;

    const activeEl = el.querySelector<HTMLElement>('[data-rail-active="true"]');
    if (!activeEl) {
      syncScrollState();
      return;
    }

    const containerRect = el.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    const itemOffsetLeft = itemRect.left - containerRect.left + el.scrollLeft;

    const targetLeft = computeCenterItemScrollLeft({
      containerClientWidth: el.clientWidth,
      containerScrollWidth: el.scrollWidth,
      itemOffsetLeft,
      itemWidth: itemRect.width,
    });

    const behavior: ScrollBehavior = hasCenteredOnceRef.current ? 'smooth' : 'auto';
    hasCenteredOnceRef.current = true;

    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ left: targetLeft, behavior });
    } else {
      el.scrollLeft = targetLeft;
    }

    const rafId = window.requestAnimationFrame(syncScrollState);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeKey, itemCount, syncScrollState]);

  const handleStep = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;

    const targetLeft = computeRailStepTarget({
      scrollLeft: el.scrollLeft,
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      direction,
    });

    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
    } else {
      el.scrollLeft = targetLeft;
    }
  };

  const resolvedLeftLabel = leftAriaLabel || `Scroll ${label} left`;
  const resolvedRightLabel = rightAriaLabel || `Scroll ${label} right`;

  const arrowButtonClasses =
    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C9CDBB] bg-[#F2F4E7] text-[#09384E] shadow-sm transition-colors hover:border-[#09384E] hover:bg-[#09384E] hover:text-[#FAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D84F29] focus-visible:ring-offset-1 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:border-[#C9CDBB] disabled:hover:bg-[#F2F4E7] disabled:hover:text-[#09384E]';

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => handleStep('left')}
        disabled={!scrollState.canScrollLeft}
        aria-label={resolvedLeftLabel}
        title={resolvedLeftLabel}
        className={arrowButtonClasses}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div ref={scrollerRef} className={trackClassName}>
          {children}
        </div>

        {scrollState.canScrollLeft && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r ${fadeFromClassName} to-transparent`}
          />
        )}
        {scrollState.canScrollRight && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l ${fadeFromClassName} to-transparent`}
          />
        )}
      </div>

      <button
        type="button"
        onClick={() => handleStep('right')}
        disabled={!scrollState.canScrollRight}
        aria-label={resolvedRightLabel}
        title={resolvedRightLabel}
        className={arrowButtonClasses}
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
