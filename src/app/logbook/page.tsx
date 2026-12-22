import type { Metadata } from 'next';
import DepartureCountdownBanner from '@/components/logbook/DepartureCountdownBanner';
import ExpeditionCalendarMatrix from '@/components/logbook/ExpeditionCalendarMatrix';
import CaptainsLogbookFeed from '@/components/logbook/CaptainsLogbookFeed';
import { SEEDED_LOGBOOK_DISPATCHES } from '@/data/expedition-calendar';

export const metadata: Metadata = {
  title: "Ship's Log & Expedition Calendar | S/V Sur La Mer",
  description:
    'Month-by-month 2027–2028 Expedition Calendar & Weather Window Matrix plus live Santa Barbara cast-off countdown and Captain’s Logbook dispatches for S/V Sur La Mer.',
};

export default function LogbookPage() {
  return (
    <main className="min-h-screen bg-[#F2F4E7]">
      <DepartureCountdownBanner />
      <ExpeditionCalendarMatrix />
      <CaptainsLogbookFeed initialDispatches={SEEDED_LOGBOOK_DISPATCHES} />
    </main>
  );
}
