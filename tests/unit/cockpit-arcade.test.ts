import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';
import {
  BOTTLE_CATEGORIES,
  CREW_RANK_PROFILES,
  CREW_RANK_QUESTIONS,
  HORN_SIGNALS,
  PORT_BUFFETT_TRACK_MAP,
  PORT_ROULETTE_PITCHES,
  PORT_TIMEZONE_MAP,
  SEEDED_BOTTLES,
  TEN_MINUTE_DECK_CHALLENGES,
  type CrewRankId,
} from '@/data/cockpit-arcade';
import {
  computeCircularMinutesFromSundowner,
  computeYardarmStatus,
  createClientBottle,
  evaluateCrewRankQuiz,
  evaluateDeckSurvivalScore,
  formatBoardingPassText,
  formatSundownerDelta,
  spinCompassPort,
} from '@/lib/cockpit-arcade';
import { GET as getBottles, POST as postBottle } from '@/app/api/bottles/route';

describe('Cockpit Arcade & Live Yardarm Clock Suite', () => {
  describe('1. Live 5 O’Clock Somewhere Yardarm Clock', () => {
    it('covers all 12 canonical ports with valid IANA time zones, Buffett tracks, and roulette pitches', () => {
      for (const slug of CANONICAL_PORT_SLUGS) {
        expect(PORT_TIMEZONE_MAP[slug]?.timeZone).toBeTruthy();
        expect(PORT_BUFFETT_TRACK_MAP[slug]).toBeTruthy();
        expect(PORT_ROULETTE_PITCHES[slug]?.length).toBeGreaterThan(20);
      }
    });

    it('computes circular minute deltas accurately around 17:30 and midnight wrap-around', () => {
      expect(computeCircularMinutesFromSundowner(17 * 60 + 30)).toBe(0);
      expect(computeCircularMinutesFromSundowner(16 * 60 + 30)).toBe(-60);
      expect(computeCircularMinutesFromSundowner(18 * 60 + 30)).toBe(60);
      expect(Math.abs(computeCircularMinutesFromSundowner(5 * 60 + 30))).toBe(720);
      expect(formatSundownerDelta(0)).toBe('RIGHT AT 17:30 SUNDOWNERS');
      expect(formatSundownerDelta(-45)).toBe('45m until 17:30');
      expect(formatSundownerDelta(90)).toBe('1h 30m past 17:30');
    });

    it('selects the closest 17:30 harbor across all 12 milestones for a fixed UTC instant', () => {
      // 17:30 UTC in November -> Azores (-1) is 16:30, Gibraltar (+1) is 18:30, Bermuda (-4) is 13:30
      const snapshot = computeYardarmStatus(new Date('2026-11-15T17:30:00Z'));
      expect(snapshot.allPorts).toHaveLength(12);
      expect(snapshot.winner.isGoldenWindow).toBe(true);
      expect(snapshot.isGoldenHourSomewhere).toBe(true);
      expect(snapshot.winner.signatureDrink.length).toBeGreaterThan(2);
    });
  });

  describe('2. Spin the Brass Compass Roulette', () => {
    it('picks a valid canonical port, avoids immediate repeat, and produces clean bearing + track data', () => {
      const first = spinCompassPort(undefined, 0.25);
      expect(CANONICAL_PORT_SLUGS).toContain(first.portSlug);
      expect(first.bearingDegrees % 30).toBe(0);
      expect(first.buffettTrackTitle.length).toBeGreaterThan(3);

      const second = spinCompassPort(first.portSlug, 0.25);
      expect(second.portSlug).not.toBe(first.portSlug);
    });
  });

  describe('3. 60-Second Crew Rank Quiz & Boarding Pass', () => {
    it('scores quiz answers into one of the 6 official ranks and formats a shareable boarding pass', () => {
      expect(CREW_RANK_QUESTIONS).toHaveLength(5);
      expect(Object.keys(CREW_RANK_PROFILES)).toHaveLength(6);

      const answers: Record<string, CrewRankId> = {
        'q-suitcase': 'ice-locker-admiral',
        'q-0200': 'ice-locker-admiral',
        'q-anchor': 'ice-locker-admiral',
        'q-job': 'bowline-baron',
        'q-galley': 'blender-commander',
      };
      const rank = evaluateCrewRankQuiz(answers);
      expect(rank.id).toBe('ice-locker-admiral');

      const passText = formatBoardingPassText('Captain Kevin', rank);
      expect(passText).toContain('Captain Kevin');
      expect(passText).toContain(rank.title);
      expect(passText).toContain(rank.callsign);
    });
  });

  describe('4. Ship’s Horn Soundboard & 10-Minute Deck Survival Drill', () => {
    it('defines 7 maritime sound signals and 5 survival challenge rounds with exactly 1 correct answer each', () => {
      expect(HORN_SIGNALS).toHaveLength(7);
      expect(TEN_MINUTE_DECK_CHALLENGES).toHaveLength(5);

      for (const round of TEN_MINUTE_DECK_CHALLENGES) {
        const correctCount = round.options.filter((o) => o.isCorrect).length;
        expect(correctCount).toBe(1);
      }

      expect(evaluateDeckSurvivalScore(5, 5).rank).toBe('Certified Bluewater Bosun');
      expect(evaluateDeckSurvivalScore(1, 5).rank).toBe('Cheerful Dockside Landlubber');
    });
  });

  describe('5. Message in a Bottle Wall & /api/bottles Route', () => {
    it('validates bottle submissions cleanly and serves GET/POST /api/bottles', async () => {
      expect(SEEDED_BOTTLES.length).toBeGreaterThanOrEqual(5);
      expect(BOTTLE_CATEGORIES).toHaveLength(4);

      const bad = createClientBottle({
        author: 'A',
        homePort: 'SB',
        category: 'Cockpit Toast',
        message: 'hi',
      });
      expect(bad.ok).toBe(false);

      const good = createClientBottle({
        author: 'Captain Test',
        homePort: 'Santa Barbara',
        category: 'Song Request',
        message: 'Queue up Son Of A Son Of A Sailor at sunset!',
      });
      expect(good.ok).toBe(true);

      const getRes = await getBottles();
      expect(getRes.status).toBe(200);
      const getJson = await getRes.json();
      expect(getJson.success).toBe(true);
      expect(getJson.bottles.length).toBeGreaterThanOrEqual(5);

      const postReq = new NextRequest('http://localhost:3000/api/bottles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '203.0.113.42',
        },
        body: JSON.stringify({
          author: 'First Mate Maya',
          homePort: 'Miami, FL',
          category: 'Save Me a Bunk',
          message: 'Holding you to that Horta gin and tonic!',
        }),
      });

      const postRes = await postBottle(postReq);
      expect(postRes.status).toBe(201);
      const postJson = await postRes.json();
      expect(postJson.success).toBe(true);
      expect(postJson.bottle.author).toBe('First Mate Maya');
    });
  });
});
