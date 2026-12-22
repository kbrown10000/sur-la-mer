import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import {
  CURRENT_VESSEL_TELEMETRY,
  EXPEDITION_CALENDAR_MONTHS,
  READINESS_MILESTONES,
  SEEDED_LOGBOOK_DISPATCHES,
  VOYAGE_DEPARTURE_ISO,
} from '@/data/expedition-calendar';
import {
  computeDepartureCountdown,
  filterExpeditionMonths,
  LogbookSubmissionSchema,
} from '@/lib/logbook-schema';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import { GET, POST } from '@/app/api/logbook/route';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Expedition Calendar & Ship Logbook Data Integrity', () => {
  it('covers all 11 voyage months from Oct 2027 to Aug 2028 totaling 9,350 NM', () => {
    expect(EXPEDITION_CALENDAR_MONTHS).toHaveLength(11);
    expect(EXPEDITION_CALENDAR_MONTHS[0].id).toBe('2027-10');
    expect(EXPEDITION_CALENDAR_MONTHS[10].id).toBe('2028-08');
    expect(EXPEDITION_CALENDAR_MONTHS[10].cumulativeNM).toBe(9350);

    let prevCumulative = 0;
    let sumPlanned = 0;
    EXPEDITION_CALENDAR_MONTHS.forEach((month, idx) => {
      expect(month.monthIndex).toBe(idx + 1);
      expect(month.cumulativeNM).toBeGreaterThan(prevCumulative);
      expect(CANONICAL_PORT_SLUGS).toContain(month.primaryPortSlug);
      if (month.secondaryPortSlug) {
        expect(CANONICAL_PORT_SLUGS).toContain(month.secondaryPortSlug);
      }
      expect(month.weeklyTrack.length).toBeGreaterThanOrEqual(3);
      expect(month.festivalHighlight.name.length).toBeGreaterThan(5);
      expect(month.hurricaneRiskPct).toBeGreaterThanOrEqual(0);
      expect(month.hurricaneRiskPct).toBeLessThanOrEqual(100);
      prevCumulative = month.cumulativeNM;
      sumPlanned += month.plannedNM;
    });

    expect(sumPlanned).toBe(9350);
  });

  it('references photo-verified local assets that exist on disk (>10 KB)', () => {
    const calendarImages = EXPEDITION_CALENDAR_MONTHS.map((m) => m.imageUrl);
    const dispatchImages = SEEDED_LOGBOOK_DISPATCHES.map((d) => d.imageUrl).filter(
      (url): url is string => Boolean(url)
    );

    for (const imgUrl of [...calendarImages, ...dispatchImages]) {
      const relative = imgUrl.replace(/^\//, '');
      const absPath = path.join(PUBLIC_DIR, relative);
      expect(fs.existsSync(absPath), `Missing image asset on disk: ${imgUrl}`).toBe(true);
      const stats = fs.statSync(absPath);
      expect(stats.size, `Image asset too small: ${imgUrl}`).toBeGreaterThan(10_000);
    }
  });

  it('defines 5 readiness milestones and valid vessel telemetry', () => {
    expect(READINESS_MILESTONES).toHaveLength(5);
    expect(CURRENT_VESSEL_TELEMETRY.totalVoyageNM).toBe(9350);
    expect(Date.parse(VOYAGE_DEPARTURE_ISO)).not.toBeNaN();
  });
});

describe('Countdown, Calendar Filter & Logbook Schema', () => {
  it('computes accurate pre-departure and underway countdowns', () => {
    const targetMs = Date.parse(VOYAGE_DEPARTURE_ISO);
    const pre = computeDepartureCountdown(
      targetMs - (2 * 86400 + 3 * 3600 + 15 * 60 + 42) * 1000,
      VOYAGE_DEPARTURE_ISO
    );
    expect(pre.isUnderway).toBe(false);
    expect(pre.days).toBe(2);
    expect(pre.hours).toBe(3);
    expect(pre.minutes).toBe(15);
    expect(pre.seconds).toBe(42);

    const underway = computeDepartureCountdown(
      targetMs + (5 * 86400 + 4 * 3600) * 1000,
      VOYAGE_DEPARTURE_ISO
    );
    expect(underway.isUnderway).toBe(true);
    expect(underway.days).toBe(5);
    expect(underway.hours).toBe(4);
    expect(underway.totalHoursRemaining).toBe(0);
  });

  it('filters expedition months by ocean basin and guest sweet spot', () => {
    const pacific = filterExpeditionMonths(EXPEDITION_CALENDAR_MONTHS, 'pacific', 'all');
    expect(pacific).toHaveLength(4);

    const zeroHurricane = filterExpeditionMonths(
      EXPEDITION_CALENDAR_MONTHS,
      'all',
      'zero-hurricane'
    );
    expect(zeroHurricane.every((m) => m.hurricaneRiskPct === 0)).toBe(true);
    expect(zeroHurricane.length).toBeGreaterThanOrEqual(9);

    const medPrime = filterExpeditionMonths(
      EXPEDITION_CALENDAR_MONTHS,
      'mediterranean',
      'family-prime'
    );
    expect(medPrime).toHaveLength(2);
  });

  it('validates valid and invalid captain dispatch payloads', () => {
    const valid = LogbookSubmissionSchema.safeParse({
      title: 'Channel Islands Shakedown Complete',
      author: 'Kevin Brown',
      category: 'passage-log',
      locationLabel: 'Pelican Bay, Santa Cruz Island',
      formattedCoords: '34°01.9′N, 119°42.2′W',
      cumulativeNM: 24,
      windTelemetry: 'WNW 16 kts',
      seaState: '3 ft swell',
      barometerHpa: 1018,
      summary: 'Strong downwind sail across the Santa Barbara Channel with new asymmetric spinnaker.',
      body: 'Departed Marina 1 at 09:00 and averaged 7.8 knots across the channel before dropping the anchor in 28 feet of sand.',
      portSlug: 'santa-barbara',
    });
    expect(valid.success).toBe(true);

    const invalid = LogbookSubmissionSchema.safeParse({
      title: 'Hi',
      author: 'K',
      category: 'passage-log',
      locationLabel: 'SB',
      formattedCoords: '34',
      cumulativeNM: -10,
      windTelemetry: 'W',
      seaState: '1',
      barometerHpa: 500,
      summary: 'Short',
      body: 'Too short',
    });
    expect(invalid.success).toBe(false);
  });
});

describe('/api/logbook Route Handlers', () => {
  it('returns seeded dispatches on GET', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const payload = await res.json();
    expect(payload.success).toBe(true);
    expect(payload.dispatches.length).toBeGreaterThanOrEqual(6);
  });

  it('rejects malformed POST payloads with 400 and publishes valid dispatches with 201', async () => {
    const badReq = new NextRequest('http://localhost:3000/api/logbook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.51' },
      body: JSON.stringify({ title: 'Bad' }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);

    const honeypotReq = new NextRequest('http://localhost:3000/api/logbook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.52' },
      body: JSON.stringify({ title: 'Spam bot', website: 'https://spam.example' }),
    });
    const honeypotRes = await POST(honeypotReq);
    expect(honeypotRes.status).toBe(200);

    const goodReq = new NextRequest('http://localhost:3000/api/logbook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '10.0.0.53' },
      body: JSON.stringify({
        title: 'Starlink Gen 3 Dish Mounted & Tested at Slip C-14',
        author: 'Jeff Burton',
        category: 'refit-prep',
        source: 'Starlink Maritime',
        locationLabel: 'Santa Barbara Harbor • Slip C-14',
        formattedCoords: '34°24.4′N, 119°41.3′W',
        cumulativeNM: 0,
        windTelemetry: 'NW 12 kts',
        seaState: '1 ft harbor flat',
        barometerHpa: 1019,
        portSlug: 'santa-barbara',
        summary: 'Completed stern arch mounting and verified 180 Mbps offshore data link.',
        body: 'Pulled dedicated 12V DC-DC power through the pushpit conduit and ran a clean PredictWind GRIB download test without firing the AC inverter.',
      }),
    });
    const goodRes = await POST(goodReq);
    expect(goodRes.status).toBe(201);
    const created = await goodRes.json();
    expect(created.success).toBe(true);
    expect(created.dispatch.logNumber).toMatch(/^LOG #\d{3}$/);

    const afterGet = await GET();
    const afterPayload = await afterGet.json();
    expect(
      afterPayload.dispatches.some(
        (d: { title: string }) =>
          d.title === 'Starlink Gen 3 Dish Mounted & Tested at Slip C-14'
      )
    ).toBe(true);
  });
});
