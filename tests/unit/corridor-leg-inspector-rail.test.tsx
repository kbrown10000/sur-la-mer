import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import CorridorLegInspector from '@/components/voyages/CorridorLegInspector';
import { CORRIDOR_EDGE_MAP } from '@/data/network/corridors';
import { NAV_NODE_MAP } from '@/data/network/nodes';
import { VOYAGE_A2_SCENARIO } from '@/data/network/voyage-presets';
import { SUR_LA_MER_ENVELOPE } from '@/data/yacht-specs';
import { computeVoyageTimeline } from '@/lib/layover-engine';

describe('CorridorLegInspector HorizontalScrollRail integration', () => {
  it('renders flanking scroll controls inside role=group wrapper and marks active leg pill with data-rail-active', () => {
    const timeline = computeVoyageTimeline(
      VOYAGE_A2_SCENARIO,
      CORRIDOR_EDGE_MAP,
      NAV_NODE_MAP,
      SUR_LA_MER_ENVELOPE,
      VOYAGE_A2_SCENARIO.defaultStartDateIso
    );

    const html = renderToStaticMarkup(
      <CorridorLegInspector
        scenario={VOYAGE_A2_SCENARIO}
        timeline={timeline}
        vessel={SUR_LA_MER_ENVELOPE}
        selectedLegIndex={2}
        onSelectLeg={() => {}}
      />
    );

    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Select route leg to inspect"');
    expect(html).toContain('aria-label="Scroll route legs left"');
    expect(html).toContain('aria-label="Scroll route legs right"');
    expect(html).toContain('data-rail-active="true"');
    expect(html).toContain('aria-pressed="true"');
  });
});
