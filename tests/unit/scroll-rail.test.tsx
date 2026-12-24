import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import {
  computeRailScrollState,
  computeRailStepTarget,
  computeCenterItemScrollLeft,
} from '@/lib/scroll-rail';
import HorizontalScrollRail from '@/components/shared/HorizontalScrollRail';
import LegAnchoragesShowcase from '@/components/ports/LegAnchoragesShowcase';
import PortDetailPage from '@/app/ports/[slug]/page';

describe('scroll-rail math', () => {
  describe('computeRailScrollState', () => {
    it('reports no overflow and disables both arrows when content fits inside viewport', () => {
      expect(
        computeRailScrollState({ scrollLeft: 0, clientWidth: 800, scrollWidth: 800 })
      ).toEqual({
        hasOverflow: false,
        canScrollLeft: false,
        canScrollRight: false,
        maxScrollLeft: 0,
      });

      expect(
        computeRailScrollState({ scrollLeft: 0, clientWidth: 800, scrollWidth: 620 })
      ).toEqual({
        hasOverflow: false,
        canScrollLeft: false,
        canScrollRight: false,
        maxScrollLeft: 0,
      });
    });

    it('enables only right arrow at the start of an overflowing rail (including sub-pixel jitter)', () => {
      expect(
        computeRailScrollState({ scrollLeft: 0, clientWidth: 600, scrollWidth: 1400 })
      ).toEqual({
        hasOverflow: true,
        canScrollLeft: false,
        canScrollRight: true,
        maxScrollLeft: 800,
      });

      expect(
        computeRailScrollState({ scrollLeft: 1.5, clientWidth: 600, scrollWidth: 1400 })
      ).toEqual({
        hasOverflow: true,
        canScrollLeft: false,
        canScrollRight: true,
        maxScrollLeft: 800,
      });
    });

    it('enables both arrows in the middle of an overflowing rail', () => {
      expect(
        computeRailScrollState({ scrollLeft: 320, clientWidth: 600, scrollWidth: 1400 })
      ).toEqual({
        hasOverflow: true,
        canScrollLeft: true,
        canScrollRight: true,
        maxScrollLeft: 800,
      });
    });

    it('enables only left arrow at the end of an overflowing rail (including sub-pixel jitter)', () => {
      expect(
        computeRailScrollState({ scrollLeft: 800, clientWidth: 600, scrollWidth: 1400 })
      ).toEqual({
        hasOverflow: true,
        canScrollLeft: true,
        canScrollRight: false,
        maxScrollLeft: 800,
      });

      expect(
        computeRailScrollState({ scrollLeft: 798.5, clientWidth: 600, scrollWidth: 1400 })
      ).toEqual({
        hasOverflow: true,
        canScrollLeft: true,
        canScrollRight: false,
        maxScrollLeft: 800,
      });
    });
  });

  describe('computeRailStepTarget', () => {
    it('steps forward by 72% of visible width and clamps at maxScrollLeft', () => {
      // 72% of 1000 = 720
      expect(
        computeRailStepTarget({
          scrollLeft: 0,
          clientWidth: 1000,
          scrollWidth: 2400,
          direction: 'right',
        })
      ).toBe(720);

      // Stepping past maxScrollLeft (1400) clamps to 1400
      expect(
        computeRailStepTarget({
          scrollLeft: 1000,
          clientWidth: 1000,
          scrollWidth: 2400,
          direction: 'right',
        })
      ).toBe(1400);
    });

    it('steps backward by 72% of visible width and clamps at 0', () => {
      expect(
        computeRailStepTarget({
          scrollLeft: 1000,
          clientWidth: 1000,
          scrollWidth: 2400,
          direction: 'left',
        })
      ).toBe(280);

      expect(
        computeRailStepTarget({
          scrollLeft: 300,
          clientWidth: 1000,
          scrollWidth: 2400,
          direction: 'left',
        })
      ).toBe(0);
    });

    it('snaps cleanly to the start or end when remaining scroll distance after a step is tiny (<= 24px)', () => {
      // scrollLeft 660 + 720 = 1380; maxScrollLeft is 1400 (20px remaining -> snap to 1400)
      expect(
        computeRailStepTarget({
          scrollLeft: 660,
          clientWidth: 1000,
          scrollWidth: 2400,
          direction: 'right',
        })
      ).toBe(1400);

      // scrollLeft 740 - 720 = 20 (<= 24px from 0 -> snap to 0)
      expect(
        computeRailStepTarget({
          scrollLeft: 740,
          clientWidth: 1000,
          scrollWidth: 2400,
          direction: 'left',
        })
      ).toBe(0);
    });
  });

  describe('computeCenterItemScrollLeft', () => {
    it('centers an active item horizontally inside the scroll viewport and clamps at edges', () => {
      // Item at x=900..1060 (width 160) inside 600px viewport -> center at 900 - (600 - 160)/2 = 680
      expect(
        computeCenterItemScrollLeft({
          containerClientWidth: 600,
          containerScrollWidth: 1800,
          itemOffsetLeft: 900,
          itemWidth: 160,
        })
      ).toBe(680);

      // First item near left edge clamps to 0
      expect(
        computeCenterItemScrollLeft({
          containerClientWidth: 600,
          containerScrollWidth: 1800,
          itemOffsetLeft: 12,
          itemWidth: 150,
        })
      ).toBe(0);

      // Last item near right edge clamps to maxScrollLeft (1200)
      expect(
        computeCenterItemScrollLeft({
          containerClientWidth: 600,
          containerScrollWidth: 1800,
          itemOffsetLeft: 1620,
          itemWidth: 160,
        })
      ).toBe(1200);
    });
  });
});

describe('HorizontalScrollRail & Port Navigation Arrows', () => {
  it('renders accessible left and right arrow buttons around rail content', () => {
    const html = renderToStaticMarkup(
      <HorizontalScrollRail
        label="coastal stops"
        leftAriaLabel="Scroll stops left"
        rightAriaLabel="Scroll stops right"
      >
        <button type="button" data-rail-active="true">
          Stop 01
        </button>
        <button type="button">Stop 02</button>
      </HorizontalScrollRail>
    );

    expect(html).toContain('aria-label="Scroll stops left"');
    expect(html).toContain('aria-label="Scroll stops right"');
    expect(html).toContain('Stop 01');
    expect(html).toContain('Stop 02');
  });

  it('wires clickable scroll arrows and active-item tracking onto both coastal rails in LegAnchoragesShowcase', () => {
    const html = renderToStaticMarkup(
      <LegAnchoragesShowcase initialLegId="leg-2" initialStopId="mazatlan-isla-de-la-piedra" />
    );

    // Coastal leg selector rail arrows
    expect(html).toContain('aria-label="Scroll coastal legs left"');
    expect(html).toContain('aria-label="Scroll coastal legs right"');

    // Coastal anchorage stop one-liner arrows
    expect(html).toContain('aria-label="Scroll coastal stops left"');
    expect(html).toContain('aria-label="Scroll coastal stops right"');

    // Active stop and active leg marked for horizontal auto-centering
    expect(html).toContain('data-rail-active="true"');
  });

  it('renders previous/next milestone arrows in the sticky port bar with accurate boundary states', async () => {
    const firstHtml = renderToStaticMarkup(
      await PortDetailPage({ params: Promise.resolve({ slug: 'santa-barbara' }) })
    );
    expect(firstHtml).toContain('aria-label="No previous milestone"');
    expect(firstHtml).toContain('aria-label="Next milestone: Cabo San Lucas"');
    expect(firstHtml).toContain('href="/ports/cabo-san-lucas"');

    const middleHtml = renderToStaticMarkup(
      await PortDetailPage({ params: Promise.resolve({ slug: 'zihuatanejo' }) })
    );
    expect(middleHtml).toContain('aria-label="Previous milestone: Cabo San Lucas"');
    expect(middleHtml).toContain('aria-label="Next milestone: Costa Rica"');

    const lastHtml = renderToStaticMarkup(
      await PortDetailPage({ params: Promise.resolve({ slug: 'amalfi-italy' }) })
    );
    expect(lastHtml).toContain('aria-label="Previous milestone: Mallorca"');
    expect(lastHtml).toContain('aria-label="No next milestone"');
  });
});
