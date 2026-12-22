import type { Metadata } from 'next';
import PassagesWorkbenchClient from '@/components/passages/PassagesWorkbenchClient';

export const metadata: Metadata = {
  title: 'The Passages | Sailor’s Seasonal Workbench — S/V Sur La Mer',
  description:
    'Interactive sailor’s passage workbench for S/V Sur La Mer: seasonal wind sliders, live point-of-sail trim, best departure dates, Pacific coastal cruising with 3-day stretches vs. Atlantic bluewater crossings, landfall options, and loose anchorage rhythm planner.',
};

export default function PassagesPage() {
  return <PassagesWorkbenchClient />;
}
