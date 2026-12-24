export interface RailMetrics {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
  epsilon?: number;
}

export interface RailScrollState {
  hasOverflow: boolean;
  canScrollLeft: boolean;
  canScrollRight: boolean;
  maxScrollLeft: number;
}

export interface RailStepOptions extends RailMetrics {
  direction: 'left' | 'right';
  stepRatio?: number;
  edgeSnapPx?: number;
}

export interface CenterItemOptions {
  containerClientWidth: number;
  containerScrollWidth: number;
  itemOffsetLeft: number;
  itemWidth: number;
}

/**
 * Computes whether a horizontal rail overflows and whether left/right scroll
 * controls should be enabled, accounting for sub-pixel browser rounding.
 */
export function computeRailScrollState({
  scrollLeft,
  clientWidth,
  scrollWidth,
  epsilon = 2,
}: RailMetrics): RailScrollState {
  const safeClient = Math.max(0, clientWidth);
  const safeScrollWidth = Math.max(0, scrollWidth);
  const maxScrollLeft = Math.max(0, safeScrollWidth - safeClient);
  const hasOverflow = maxScrollLeft > epsilon;

  if (!hasOverflow) {
    return {
      hasOverflow: false,
      canScrollLeft: false,
      canScrollRight: false,
      maxScrollLeft: 0,
    };
  }

  return {
    hasOverflow: true,
    canScrollLeft: scrollLeft > epsilon,
    canScrollRight: scrollLeft < maxScrollLeft - epsilon,
    maxScrollLeft,
  };
}

/**
 * Computes the next horizontal scrollLeft target when stepping a rail left or
 * right by a fraction of its visible width, snapping cleanly to edges when the
 * remaining distance is small.
 */
export function computeRailStepTarget({
  scrollLeft,
  clientWidth,
  scrollWidth,
  direction,
  stepRatio = 0.72,
  edgeSnapPx = 24,
}: RailStepOptions): number {
  const safeClient = Math.max(0, clientWidth);
  const maxScrollLeft = Math.max(0, scrollWidth - safeClient);
  if (maxScrollLeft <= 0 || safeClient <= 0) return 0;

  const step = Math.max(1, Math.round(safeClient * stepRatio));
  const raw = direction === 'right' ? scrollLeft + step : scrollLeft - step;
  const clamped = Math.min(maxScrollLeft, Math.max(0, raw));

  if (direction === 'right' && maxScrollLeft - clamped <= edgeSnapPx) {
    return maxScrollLeft;
  }
  if (direction === 'left' && clamped <= edgeSnapPx) {
    return 0;
  }

  return Math.round(clamped);
}

/**
 * Computes a purely horizontal scrollLeft value that centers an active item
 * inside the rail viewport without causing vertical page scroll.
 */
export function computeCenterItemScrollLeft({
  containerClientWidth,
  containerScrollWidth,
  itemOffsetLeft,
  itemWidth,
}: CenterItemOptions): number {
  const safeClient = Math.max(0, containerClientWidth);
  const maxScrollLeft = Math.max(0, containerScrollWidth - safeClient);
  if (maxScrollLeft <= 0) return 0;

  const ideal = itemOffsetLeft - (safeClient - itemWidth) / 2;
  return Math.round(Math.min(maxScrollLeft, Math.max(0, ideal)));
}
