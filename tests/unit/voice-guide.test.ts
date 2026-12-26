import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as signupPOST } from '@/app/api/crew/signup/route';
import { POST as voiceTokenPOST } from '@/app/api/voice/token/route';
import { CREW_COOKIE_NAME } from '@/lib/crew-auth';
import { resetFallbackPlannerStore } from '@/lib/planner-store';
import {
  buildVoiceGuideSystemInstruction,
  describeCurrentPage,
  isAllowedGuidePath,
  SITE_GUIDE_ROUTES,
} from '@/lib/voice-guide-prompt';
import {
  base64ToPcm16Float32,
  downsampleFloat32,
  float32ToPcm16,
  parseGeminiLiveMessage,
  pcm16ToBase64,
} from '@/lib/gemini-live-audio';
import {
  executeVoiceGuideTool,
  resolveBuffettTrack,
  resolvePortSlug,
} from '@/lib/voice-guide-tools';
import { CANONICAL_PORTS } from '@/data/ports';

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(new RegExp(`${CREW_COOKIE_NAME}=([^;]+)`));
  return match ? `${CREW_COOKIE_NAME}=${match[1]}` : '';
}

function makeReq(url: string, opts?: { method?: string; cookie?: string; body?: unknown }): NextRequest {
  const headers: Record<string, string> = {
    'x-forwarded-for': '10.20.30.40',
  };
  if (opts?.cookie) {
    headers.cookie = opts.cookie;
  }
  if (opts?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  return new NextRequest(url, {
    method: opts?.method || 'POST',
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe('S/V Sur La Mer Voice Guide', () => {
  const origEnv = {
    GEMINI_LIVE_API_KEY: process.env.GEMINI_LIVE_API_KEY,
    GEMINI_API_KEY_LIVE: process.env.GEMINI_API_KEY_LIVE,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  };

  beforeEach(() => {
    resetFallbackPlannerStore();
    globalThis.__surLaMerVoiceTokenRateLimits?.clear();
    globalThis.__surLaMerRateLimits?.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (origEnv.GEMINI_LIVE_API_KEY === undefined) delete process.env.GEMINI_LIVE_API_KEY;
    else process.env.GEMINI_LIVE_API_KEY = origEnv.GEMINI_LIVE_API_KEY;
    if (origEnv.GEMINI_API_KEY_LIVE === undefined) delete process.env.GEMINI_API_KEY_LIVE;
    else process.env.GEMINI_API_KEY_LIVE = origEnv.GEMINI_API_KEY_LIVE;
    if (origEnv.GEMINI_API_KEY === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = origEnv.GEMINI_API_KEY;
  });

  describe('POST /api/voice/token (crew login gate & ephemeral token minting)', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await voiceTokenPOST(makeReq('http://localhost:3000/api/voice/token'));
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.token).toBeUndefined();
    });

    it('returns 503 when no Gemini Live API key is configured', async () => {
      delete process.env.GEMINI_LIVE_API_KEY;
      delete process.env.GEMINI_API_KEY_LIVE;
      delete process.env.GEMINI_API_KEY;

      const signupRes = await signupPOST(
        makeReq('http://localhost:3000/api/crew/signup', {
          body: {
            handle: 'elena',
            displayName: 'Elena Vance',
            password: 'bluewater-password-1',
            inviteCode: 'bluedot27',
          },
        })
      );
      expect(signupRes.status).toBe(201);
      const cookie = extractSessionCookie(signupRes);

      const res = await voiceTokenPOST(
        makeReq('http://localhost:3000/api/voice/token', { cookie })
      );
      expect(res.status).toBe(503);
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('GEMINI_LIVE_API_KEY');
    });

    it('mints a single-use ephemeral token for signed-in crew without leaking the master key', async () => {
      process.env.GEMINI_LIVE_API_KEY = 'test-master-secret-do-not-leak';

      const signupRes = await signupPOST(
        makeReq('http://localhost:3000/api/crew/signup', {
          body: {
            handle: 'marco',
            displayName: 'Marco Polo',
            password: 'bluewater-password-2',
            inviteCode: 'bluedot27',
          },
        })
      );
      expect(signupRes.status).toBe(201);
      const cookie = extractSessionCookie(signupRes);

      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ name: 'auth_tokens/ephemeral-token-123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      const res = await voiceTokenPOST(
        makeReq('http://localhost:3000/api/voice/token', { cookie })
      );
      expect(res.status).toBe(200);
      const rawText = await res.text();
      expect(rawText).not.toContain('test-master-secret-do-not-leak');

      const data = JSON.parse(rawText);
      expect(data.success).toBe(true);
      expect(data.token).toBe('auth_tokens/ephemeral-token-123');
      expect(data.model).toContain('gemini');
      expect(data.crew).toEqual({ handle: 'marco', displayName: 'Marco Polo' });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('Site Knowledge & Route Guardrails', () => {
    it('validates canonical routes and port slugs while rejecting unsafe paths', () => {
      for (const route of SITE_GUIDE_ROUTES) {
        expect(isAllowedGuidePath(route.path)).toBe(true);
      }
      expect(isAllowedGuidePath('/ports/amalfi-italy')).toBe(true);
      expect(isAllowedGuidePath('/ports/santa-barbara?tab=anchorages')).toBe(true);

      expect(isAllowedGuidePath('https://evil.example.com')).toBe(false);
      expect(isAllowedGuidePath('//evil.example.com')).toBe(false);
      expect(isAllowedGuidePath('/ports/../etc/passwd')).toBe(false);
      expect(isAllowedGuidePath('/ports/nonexistent-harbor')).toBe(false);
      expect(isAllowedGuidePath('/api/crew/me')).toBe(false);
    });

    it('grounds the system instruction in all 12 canonical ports, vessel specs, and current page', () => {
      const instruction = buildVoiceGuideSystemInstruction({
        crewName: 'Kevin Brown',
        currentPath: '/ports/amalfi-italy',
      });

      expect(instruction).toContain('Kevin Brown');
      expect(instruction).toContain('Jeanneau Sun Odyssey 49');
      expect(instruction).toContain('navigate_to_page');
      expect(instruction).toContain('Amalfi');
      for (const port of CANONICAL_PORTS) {
        expect(instruction).toContain(`/ports/${port.slug}`);
      }
      expect(describeCurrentPage('/yacht')).toContain('Jeanneau Sun Odyssey 49');
    });
  });

  describe('Gemini Live Audio & Protocol Utilities', () => {
    it('downsamples, encodes to PCM16 base64, and decodes back to Float32 within tolerance', () => {
      const input = new Float32Array([0, 0.25, 0.5, 0.75, 1, -0.5, -1, 0]);
      const downsampled = downsampleFloat32(input, 32000, 16000);
      expect(downsampled.length).toBe(4);

      const pcm16 = float32ToPcm16(input);
      const b64 = pcm16ToBase64(pcm16);
      const decoded = base64ToPcm16Float32(b64);
      expect(decoded.length).toBe(input.length);
      for (let i = 0; i < input.length; i += 1) {
        expect(Math.abs(decoded[i] - input[i])).toBeLessThan(0.001);
      }
    });

    it('parses setupComplete, audio chunks, transcripts, barge-in interruption, and tool calls', () => {
      expect(parseGeminiLiveMessage(JSON.stringify({ setupComplete: {} })).setupComplete).toBe(true);

      const complex = parseGeminiLiveMessage(
        JSON.stringify({
          serverContent: {
            interrupted: true,
            turnComplete: true,
            inputTranscription: { text: 'Show me the yacht' },
            outputTranscription: { text: 'Opening the Jeanneau 49 page now.' },
            modelTurn: {
              parts: [
                {
                  inlineData: {
                    mimeType: 'audio/pcm;rate=24000',
                    data: 'AAAA',
                  },
                },
              ],
            },
          },
          toolCall: {
            functionCalls: [
              {
                id: 'fc-1',
                name: 'navigate_to_page',
                args: { path: '/yacht', reason: 'Inspect cabins' },
              },
            ],
          },
        })
      );

      expect(complex.interrupted).toBe(true);
      expect(complex.turnComplete).toBe(true);
      expect(complex.inputTranscript).toBe('Show me the yacht');
      expect(complex.outputTranscript).toBe('Opening the Jeanneau 49 page now.');
      expect(complex.audioChunks).toEqual(['AAAA']);
      expect(complex.toolCalls).toEqual([
        { id: 'fc-1', name: 'navigate_to_page', args: { path: '/yacht', reason: 'Inspect cabins' } },
      ]);
    });
  });

  describe('Voice Guide Live Tool Executors', () => {
    it('resolves fuzzy port names and Buffett tracks accurately', () => {
      expect(resolvePortSlug('Amalfi')).toBe('amalfi-italy');
      expect(resolvePortSlug('Cabo')).toBe('cabo-san-lucas');
      expect(resolvePortSlug('azores')).toBe('horta-azores');
      expect(resolvePortSlug('not-a-real-place')).toBeNull();

      expect(resolveBuffettTrack('margaritaville').id).toBe('margaritaville');
      expect(resolveBuffettTrack('pirate').title.toLowerCase()).toContain('pirate');
    });

    it('executes port details, provisioning math, RSVP deep link, current page, and cockpit audio tools', async () => {
      const navigated: string[] = [];
      const playedTracks: string[] = [];
      let stoppedRadio = false;
      let soundedConch = false;

      const ctx = {
        currentPath: '/yacht',
        navigate: (p: string) => navigated.push(p),
        soundConch: () => {
          soundedConch = true;
          return true;
        },
        playRadioTrack: (id: string) => playedTracks.push(id),
        stopRadio: () => {
          stoppedRadio = true;
        },
      };

      const portRes = await executeVoiceGuideTool(
        'get_port_details',
        { port_slug: 'Amalfi' },
        ctx
      );
      expect(portRes.ok).toBe(true);
      expect(portRes.data?.slug).toBe('amalfi-italy');
      expect(Array.isArray(portRes.data?.anchorages)).toBe(true);

      const provRes = await executeVoiceGuideTool(
        'calculate_provisioning',
        { crew_count: 6, passage_days: 14 },
        ctx
      );
      expect(provRes.ok).toBe(true);
      expect(provRes.data?.crewCount).toBe(6);
      expect(provRes.data?.totalDaysWithReserve).toBe(21);

      const joinRes = await executeVoiceGuideTool(
        'open_join_rsvp',
        { port_slug: 'Exuma' },
        ctx
      );
      expect(joinRes.ok).toBe(true);
      expect(navigated).toContain('/join?port=exuma-cays');

      const pageRes = await executeVoiceGuideTool('get_current_page_context', {}, ctx);
      expect(pageRes.ok).toBe(true);
      expect(pageRes.data?.currentPath).toBe('/yacht');

      const conchRes = await executeVoiceGuideTool(
        'control_cockpit_audio',
        { action: 'sound_conch' },
        ctx
      );
      expect(conchRes.ok).toBe(true);
      expect(soundedConch).toBe(true);

      const playRes = await executeVoiceGuideTool(
        'control_cockpit_audio',
        { action: 'play_radio', track_query: 'Margaritaville' },
        ctx
      );
      expect(playRes.ok).toBe(true);
      expect(playedTracks).toContain('margaritaville');

      const stopRes = await executeVoiceGuideTool(
        'control_cockpit_audio',
        { action: 'stop_radio' },
        ctx
      );
      expect(stopRes.ok).toBe(true);
      expect(stoppedRadio).toBe(true);
    });

    it('fetches live marine weather and filtered voyage roster via injected fetch', async () => {
      const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/marine-weather')) {
          return new Response(
            JSON.stringify({ windSpeedKts: 14, waveHeightFt: 3.2, status: 'live' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/api/roster')) {
          return new Response(
            JSON.stringify({
              entries: [
                { displayName: 'Kevin Brown', preferredPorts: ['amalfi-italy'], participationType: 'sail_leg' },
                { displayName: 'Sharla', preferredPorts: ['cabo-san-lucas'], participationType: 'port_visit' },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response('{}', { status: 404 });
      }) as unknown as typeof fetch;

      const ctx = {
        currentPath: '/',
        navigate: () => {},
        soundConch: () => true,
        playRadioTrack: () => {},
        stopRadio: () => {},
        fetchImpl: mockFetch,
      };

      const weatherRes = await executeVoiceGuideTool(
        'get_live_marine_weather',
        { port_slug: 'Cabo' },
        ctx
      );
      expect(weatherRes.ok).toBe(true);
      expect(weatherRes.data?.windSpeedKts).toBe(14);

      const rosterRes = await executeVoiceGuideTool(
        'get_voyage_roster',
        { port_slug: 'Amalfi' },
        ctx
      );
      expect(rosterRes.ok).toBe(true);
      expect(rosterRes.data?.totalRosterCount).toBe(2);
      expect(rosterRes.data?.matchedCount).toBe(1);
    });
  });
});
