import { describe, expect, it } from 'vitest';
import {
  BUFFETT_ALBUM_LINKS,
  BUFFETT_VOYAGE_TRACKS,
  COACH_MODES,
  SAILOR_COACH_CARDS,
  SAILOR_COACH_QUICK_PROMPTS,
} from '@/data/cockpit-companion';
import {
  answerSailorQuestion,
  buildYoutubeEmbedUrl,
  buildYoutubeWatchUrl,
  getCoachCardsByMode,
  getNextWrappedIndex,
  getTrackById,
  isValidYoutubeId,
} from '@/lib/sailor-coach';
import { CANONICAL_PORT_SLUGS } from '@/types/ports';

describe('Coach Salty & Jimmy Buffett Cockpit Companion', () => {
  describe('Jimmy Buffett Voyage Setlist Integrity', () => {
    it('defines 9 Jimmy Buffett tracks with valid 11-character YouTube IDs and canonical port slugs', () => {
      expect(BUFFETT_VOYAGE_TRACKS).toHaveLength(9);

      const seenIds = new Set<string>();
      const seenNumbers = new Set<number>();

      for (const track of BUFFETT_VOYAGE_TRACKS) {
        expect(seenIds.has(track.id)).toBe(false);
        seenIds.add(track.id);

        expect(seenNumbers.has(track.trackNumber)).toBe(false);
        seenNumbers.add(track.trackNumber);

        expect(track.artist).toBe('Jimmy Buffett');
        expect(isValidYoutubeId(track.youtubeId)).toBe(true);
        expect(CANONICAL_PORT_SLUGS).toContain(track.portSlug);
        expect(track.duration).toMatch(/^\d+:\d{2}$/);
        expect(track.coachLinerNote.length).toBeGreaterThan(20);
        expect(track.spotifySearchUrl).toMatch(/^https:\/\/open\.spotify\.com\//);
        expect(track.appleMusicSearchUrl).toMatch(/^https:\/\/music\.apple\.com\//);
      }
    });

    it('builds privacy-enhanced youtube-nocookie embed URLs and rejects invalid IDs', () => {
      const embed = buildYoutubeEmbedUrl('mrF4nF8VUb4', true);
      expect(embed).toBe(
        'https://www.youtube-nocookie.com/embed/mrF4nF8VUb4?rel=0&modestbranding=1&autoplay=1'
      );

      const watch = buildYoutubeWatchUrl('74Y4OFIx0J0');
      expect(watch).toBe('https://www.youtube.com/watch?v=74Y4OFIx0J0');

      expect(() => buildYoutubeEmbedUrl('bad-id')).toThrow();
      expect(() => buildYoutubeEmbedUrl('"><script>alert(1)</script>')).toThrow();
      expect(() => buildYoutubeWatchUrl('../etc/passwd')).toThrow();
    });

    it('resolves tracks by id and falls back gracefully to track 1', () => {
      expect(getTrackById('margaritaville').title).toBe('Margaritaville');
      expect(getTrackById('nonexistent-track').id).toBe(BUFFETT_VOYAGE_TRACKS[0].id);
      expect(BUFFETT_ALBUM_LINKS.appleMusic).toContain('music.apple.com');
    });
  });

  describe('Coach Salty McGuffin Modes & Cards', () => {
    it('provides at least 4 cards for every coaching mode', () => {
      expect(COACH_MODES).toHaveLength(4);
      for (const mode of COACH_MODES) {
        const cards = getCoachCardsByMode(mode.id);
        expect(cards.length).toBeGreaterThanOrEqual(4);
      }
      expect(SAILOR_COACH_CARDS.length).toBeGreaterThanOrEqual(16);
      expect(SAILOR_COACH_QUICK_PROMPTS.length).toBeGreaterThanOrEqual(4);
    });

    it('wraps card and track indices safely across positive, negative, and invalid inputs', () => {
      expect(getNextWrappedIndex(0, 4, 1)).toBe(1);
      expect(getNextWrappedIndex(3, 4, 1)).toBe(0);
      expect(getNextWrappedIndex(0, 4, -1)).toBe(3);
      expect(getNextWrappedIndex(0, 0, 1)).toBe(0);
      expect(getNextWrappedIndex(Number.NaN, 4, 1)).toBe(1);
    });
  });

  describe('Ask Coach Salty Q&A Router', () => {
    it('routes Jimmy Buffett, seasickness, marine head, packing, conch, and skipper questions accurately', () => {
      expect(answerSailorQuestion('Play some Jimmy Buffett music!').matchedTopicId).toBe(
        'buffett-music'
      );
      expect(answerSailorQuestion('Will I get seasick?').matchedTopicId).toBe('seasickness');
      expect(answerSailorQuestion('How does the bathroom / head work?').matchedTopicId).toBe(
        'head-bathroom'
      );
      expect(answerSailorQuestion('What should I pack in my suitcase?').matchedTopicId).toBe(
        'packing'
      );
      expect(answerSailorQuestion('Tell me about blowing the sunset conch!').matchedTopicId).toBe(
        'conch'
      );
      expect(answerSailorQuestion('Who are Jeff and Kevin?').matchedTopicId).toBe('skippers');
      expect(answerSailorQuestion('Are there whales or dolphins?').matchedTopicId).toBe(
        'whales-sharks'
      );
      expect(answerSailorQuestion('Is there Wi-Fi or Starlink?').matchedTopicId).toBe('wifi-work');
    });

    it('handles empty, unknown, and adversarial queries without throwing', () => {
      const empty = answerSailorQuestion('   ');
      expect(empty.matchedTopicId).toBe('fallback-empty');
      expect(empty.suggestedHref).toMatch(/^\//);

      const general = answerSailorQuestion('xyzzy 12345 <script>alert(1)</script>');
      expect(general.matchedTopicId).toBe('fallback-general');
      expect(general.headline.length).toBeGreaterThan(10);
      expect(general.suggestedHref).toMatch(/^\//);
    });
  });
});
