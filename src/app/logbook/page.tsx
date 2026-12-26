import type { Metadata } from 'next';
import DepartureCountdownBanner from '@/components/logbook/DepartureCountdownBanner';
import SkipperTrackerPanel from '@/components/logbook/SkipperTrackerPanel';
import ExpeditionCalendarMatrix from '@/components/logbook/ExpeditionCalendarMatrix';
import CaptainsLogbookFeed from '@/components/logbook/CaptainsLogbookFeed';
import { SEEDED_LOGBOOK_DISPATCHES } from '@/data/expedition-calendar';
import { buildSocialMetadata } from '@/lib/social-metadata';

export const metadata: Metadata = buildSocialMetadata({
  title: "Ship's Log & Expedition Calendar | S/V Sur La Mer",
  ogTitle: "Ship's Log & 2027–2028 Calendar",
  description:
    'Month-by-month 2027–2028 Expedition Calendar & Weather Window Matrix plus live Santa Barbara cast-off countdown and Captain’s Logbook dispatches for S/V Sur La Mer.',
  ogDescription:
    'Live Santa Barbara departure countdown, 2027–2028 weather calendar & Captain’s Logbook dispatches.',
  path: '/logbook',
  imagePath: '/og/logbook.jpg',
  imageAlt: "Ship's Log & 2027–2028 Expedition Calendar — S/V Sur La Mer",
});

export default function LogbookPage() {
  return (
    <div className="min-h-screen bg-[#F2F4E7]">
      <DepartureCountdownBanner />
      <SkipperTrackerPanel />
      <ExpeditionCalendarMatrix />
      <CaptainsLogbookFeed initialDispatches={SEEDED_LOGBOOK_DISPATCHES} />
    </div>
  );
}
