import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CrewProfile } from '@/types/crew';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flushMicrotasks(ticks = 6): Promise<void> {
  for (let i = 0; i < ticks; i++) {
    await Promise.resolve();
  }
}

interface HookHarness {
  active: boolean;
  states: unknown[];
  refs: Array<{ current: unknown }>;
  callbacks: Array<{ fn: unknown; deps?: readonly unknown[] }>;
  effects: Array<{
    fn: () => void | (() => void);
    deps?: readonly unknown[];
    cleanup?: () => void;
    ran: boolean;
  }>;
  stateIdx: number;
  refIdx: number;
  cbIdx: number;
  effectIdx: number;
}

const harness: HookHarness = {
  active: false,
  states: [],
  refs: [],
  callbacks: [],
  effects: [],
  stateIdx: 0,
  refIdx: 0,
  cbIdx: 0,
  effectIdx: 0,
};

function depsChanged(
  prev: readonly unknown[] | undefined,
  next: readonly unknown[] | undefined
): boolean {
  if (!prev || !next || prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i++) {
    if (!Object.is(prev[i], next[i])) return true;
  }
  return false;
}

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useState<T>(initial: T | (() => T)) {
      if (!harness.active) return actual.useState(initial);
      const idx = harness.stateIdx++;
      if (idx >= harness.states.length) {
        harness.states.push(
          typeof initial === 'function' ? (initial as () => T)() : initial
        );
      }
      const setState = (next: T | ((prev: T) => T)) => {
        harness.states[idx] =
          typeof next === 'function'
            ? (next as (prev: T) => T)(harness.states[idx] as T)
            : next;
      };
      return [harness.states[idx] as T, setState] as const;
    },
    useRef<T>(initial: T) {
      if (!harness.active) return actual.useRef(initial);
      const idx = harness.refIdx++;
      if (idx >= harness.refs.length) {
        harness.refs.push({ current: initial });
      }
      return harness.refs[idx] as { current: T };
    },
    useCallback<T extends (...args: never[]) => unknown>(
      fn: T,
      deps: readonly unknown[]
    ) {
      if (!harness.active) return actual.useCallback(fn, deps);
      const idx = harness.cbIdx++;
      const prev = harness.callbacks[idx];
      if (!prev || depsChanged(prev.deps, deps)) {
        harness.callbacks[idx] = { fn, deps };
      }
      return harness.callbacks[idx].fn as T;
    },
    useEffect(fn: () => void | (() => void), deps?: readonly unknown[]) {
      if (!harness.active) return actual.useEffect(fn, deps);
      const idx = harness.effectIdx++;
      const prev = harness.effects[idx];
      if (!prev) {
        harness.effects.push({ fn, deps, ran: false });
      } else if (depsChanged(prev.deps, deps)) {
        prev.fn = fn;
        prev.deps = deps;
        prev.ran = false;
      }
    },
  };
});

const routerPushSpy = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPushSpy }),
  usePathname: () => '/voyages',
}));

vi.mock('@/lib/conch-audio', () => ({
  playSunsetConch: () => true,
}));

interface MockPlayerInstance {
  resume: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  clear: ReturnType<typeof vi.fn>;
  enqueuePcm16Base64: ReturnType<typeof vi.fn>;
  onSpeakingChange?: (speaking: boolean, level: number) => void;
}

interface MockMicInstance {
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  setMuted: ReturnType<typeof vi.fn>;
  onChunk?: (base64Pcm16: string, rms: number) => void;
}

const mockPlayers: MockPlayerInstance[] = [];
const mockMics: MockMicInstance[] = [];
let nextPlayerResumeDeferred: Deferred<void> | null = null;
let nextMicStartDeferred: Deferred<void> | null = null;
let nextMicStartError: Error | null = null;

vi.mock('@/lib/gemini-live-audio', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/gemini-live-audio')>();
  class MockGeminiLiveAudioPlayer {
    resume: ReturnType<typeof vi.fn>;
    close = vi.fn(async () => {});
    clear = vi.fn();
    enqueuePcm16Base64 = vi.fn();
    onSpeakingChange?: (speaking: boolean, level: number) => void;

    constructor(onSpeakingChange?: (speaking: boolean, level: number) => void) {
      this.onSpeakingChange = onSpeakingChange;
      const deferred = nextPlayerResumeDeferred;
      nextPlayerResumeDeferred = null;
      this.resume = vi.fn(() => (deferred ? deferred.promise : Promise.resolve()));
      mockPlayers.push(this);
    }
  }

  class MockGeminiLiveMicCapture {
    start: ReturnType<typeof vi.fn>;
    stop = vi.fn(async () => {});
    setMuted = vi.fn();
    onChunk?: (base64Pcm16: string, rms: number) => void;

    constructor() {
      const deferred = nextMicStartDeferred;
      nextMicStartDeferred = null;
      const err = nextMicStartError;
      nextMicStartError = null;
      this.start = vi.fn(async (onChunk: (base64Pcm16: string, rms: number) => void) => {
        this.onChunk = onChunk;
        if (deferred) {
          await deferred.promise;
          return;
        }
        if (err) {
          throw err;
        }
      });
      mockMics.push(this);
    }
  }

  return {
    ...actual,
    GeminiLiveAudioPlayer: MockGeminiLiveAudioPlayer,
    GeminiLiveMicCapture: MockGeminiLiveMicCapture,
  };
});

const executeVoiceToolCallMock = vi.fn();
vi.mock('@/lib/voyage-voice-actions', () => ({
  executeVoiceToolCall: (...args: unknown[]) => executeVoiceToolCallMock(...args),
}));

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  url: string;
  sent: string[] = [];
  closedCount = 0;

  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string | Blob }) => void | Promise<void>) | null = null;
  onerror: ((event?: unknown) => void) | null = null;
  onclose: ((event: { code: number; reason?: string }) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    mockSockets.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.closedCount += 1;
    this.readyState = MockWebSocket.CLOSED;
  }

  emitOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  async emitMessage(payload: Record<string, unknown>) {
    await this.onmessage?.({ data: JSON.stringify(payload) });
  }

  emitError() {
    this.onerror?.({});
  }

  emitClose(code: number, reason = '') {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code, reason });
  }
}

const mockSockets: MockWebSocket[] = [];

import {
  useVoiceGuideSession,
  type UseVoiceGuideSessionOptions,
} from '@/components/shared/useVoiceGuideSession';

const CREW_USER: CrewProfile = {
  id: 'crew-1',
  handle: 'skipper',
  displayName: 'Captain Kevin',
  isSkipper: true,
  avatarColor: '#09384E',
  createdAt: '2026-01-01T00:00:00Z',
};

function resetHarness() {
  harness.active = false;
  harness.states = [];
  harness.refs = [];
  harness.callbacks = [];
  harness.effects = [];
  harness.stateIdx = 0;
  harness.refIdx = 0;
  harness.cbIdx = 0;
  harness.effectIdx = 0;
}

function flushEffects() {
  for (const eff of harness.effects) {
    if (!eff.ran) {
      eff.cleanup?.();
      const cleanup = eff.fn();
      eff.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
      eff.ran = true;
    }
  }
}

function unmountHook() {
  for (const eff of harness.effects) {
    eff.cleanup?.();
    eff.cleanup = undefined;
  }
}

function renderHook(options: UseVoiceGuideSessionOptions) {
  harness.active = true;
  harness.stateIdx = 0;
  harness.refIdx = 0;
  harness.cbIdx = 0;
  harness.effectIdx = 0;
  const result = useVoiceGuideSession(options);
  harness.active = false;
  return result;
}

function makeOkTokenResponse(token = 'ephemeral-tok-1'): Response {
  return {
    ok: true,
    json: async () => ({
      success: true,
      token,
      model: 'models/gemini-2.5-flash-native-audio-preview-12-2025',
      voiceName: 'Aoede',
    }),
  } as unknown as Response;
}

describe('useVoiceGuideSession — Async Lifecycle Cancellation, Double-Click & Pre-Setup Close Hardening', () => {
  const originalFetch = global.fetch;
  const originalWebSocket = global.WebSocket;
  const originalWindow = (globalThis as Record<string, unknown>).window;

  beforeEach(() => {
    resetHarness();
    mockPlayers.length = 0;
    mockMics.length = 0;
    mockSockets.length = 0;
    nextPlayerResumeDeferred = null;
    nextMicStartDeferred = null;
    nextMicStartError = null;
    routerPushSpy.mockReset();
    executeVoiceToolCallMock.mockReset();

    (globalThis as Record<string, unknown>).WebSocket = MockWebSocket;
    (globalThis as Record<string, unknown>).window = {
      setInterval: () => 1,
      clearInterval: () => {},
    };
  });

  afterEach(() => {
    unmountHook();
    resetHarness();
    global.fetch = originalFetch;
    (globalThis as Record<string, unknown>).WebSocket = originalWebSocket;
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    vi.restoreAllMocks();
  });

  it('1. blocks synchronous double-click before React commits (single token fetch & single WebSocket)', async () => {
    const tokenDeferred = createDeferred<Response>();
    const fetchSpy = vi.fn(() => tokenDeferred.promise);
    global.fetch = fetchSpy as unknown as typeof fetch;

    const hook = renderHook({ crew: CREW_USER });
    flushEffects();

    // Two synchronous clicks in the same render frame
    const p1 = hook.startSession();
    const p2 = hook.startSession();
    await flushMicrotasks();

    expect(fetchSpy).toHaveBeenCalledTimes(1);

    tokenDeferred.resolve(makeOkTokenResponse());
    await Promise.all([p1, p2]);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(mockSockets.length).toBe(1);
  });

  it('2. cancels cleanly during await player.resume() without opening token/WS and remains restartable', async () => {
    const resumeDeferred = createDeferred<void>();
    nextPlayerResumeDeferred = resumeDeferred;
    const fetchSpy = vi.fn(async () => makeOkTokenResponse('tok-2'));
    global.fetch = fetchSpy as unknown as typeof fetch;

    let hook = renderHook({ crew: CREW_USER });
    flushEffects();

    const startPromise = hook.startSession();
    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('connecting');

    // Cancel while player.resume() is still pending
    hook.stopSession();
    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('idle');

    // Resolve stale player.resume()
    resumeDeferred.resolve();
    await startPromise;

    expect(fetchSpy).toHaveBeenCalledTimes(0);
    expect(mockSockets.length).toBe(0);
    expect(mockPlayers[0].close).toHaveBeenCalled();

    // Verify no deadlock: subsequent startSession() succeeds
    await hook.startSession();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(mockSockets.length).toBe(1);
  });

  it('3. aborts fetch on stopSession() and crew logout (!crew) during await fetch(/api/voice/token)', async () => {
    // (a) stopSession() aborts fetch and ignores AbortError
    const fetch1Deferred = createDeferred<Response>();
    let capturedSignal1: AbortSignal | undefined;
    global.fetch = vi.fn((_url: string, init?: RequestInit) => {
      capturedSignal1 = init?.signal as AbortSignal | undefined;
      return fetch1Deferred.promise;
    }) as unknown as typeof fetch;

    let hook = renderHook({ crew: CREW_USER });
    flushEffects();

    const p1 = hook.startSession();
    await flushMicrotasks();
    expect(capturedSignal1).toBeDefined();
    expect(capturedSignal1!.aborted).toBe(false);

    hook.stopSession();
    expect(capturedSignal1!.aborted).toBe(true);

    const abortErr = new Error('The user aborted a request.');
    abortErr.name = 'AbortError';
    fetch1Deferred.reject(abortErr);
    await p1;

    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('idle');
    expect(hook.error).toBeNull();
    expect(mockSockets.length).toBe(0);

    // (b) Crew sign-out (!crew) while fetch is pending cancels & drops late resolution
    const fetch2Deferred = createDeferred<Response>();
    let capturedSignal2: AbortSignal | undefined;
    global.fetch = vi.fn((_url: string, init?: RequestInit) => {
      capturedSignal2 = init?.signal as AbortSignal | undefined;
      return fetch2Deferred.promise;
    }) as unknown as typeof fetch;

    const p2 = hook.startSession();
    await flushMicrotasks();
    expect(capturedSignal2!.aborted).toBe(false);

    hook = renderHook({ crew: null });
    flushEffects();
    expect(capturedSignal2!.aborted).toBe(true);

    // Even if a non-aborting fetch resolves with a valid token, no WebSocket is opened
    fetch2Deferred.resolve(makeOkTokenResponse('late-tok'));
    await p2;

    hook = renderHook({ crew: null });
    expect(mockSockets.length).toBe(0);
    expect(hook.status).toBe('idle');
  });

  it('4. isolates session generations so Gen 1 late rejection never clobbers restarted Gen 2', async () => {
    const fetch1Deferred = createDeferred<Response>();
    let callCount = 0;
    global.fetch = vi.fn(() => {
      callCount += 1;
      if (callCount === 1) return fetch1Deferred.promise;
      return Promise.resolve(makeOkTokenResponse('gen2-tok'));
    }) as unknown as typeof fetch;

    let hook = renderHook({ crew: CREW_USER });
    flushEffects();

    const p1 = hook.startSession();
    await flushMicrotasks();

    // Cancel Gen 1 and immediately start Gen 2
    hook.stopSession();
    hook = renderHook({ crew: CREW_USER });
    const p2 = hook.startSession();
    await p2;

    expect(mockSockets.length).toBe(1);
    const gen2Socket = mockSockets[0];
    gen2Socket.emitOpen();
    await gen2Socket.emitMessage({ setupComplete: {} });

    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('live');

    // Now Gen 1's stale fetch rejects — Gen 2 must remain 100% live and healthy
    fetch1Deferred.reject(new Error('Stale Gen 1 failure'));
    await p1;

    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('live');
    expect(hook.error).toBeNull();
    expect(gen2Socket.readyState).toBe(MockWebSocket.OPEN);
    expect(gen2Socket.closedCount).toBe(0);
  });

  it('5. releases leaked mic streams if cancelled or unmounted while awaiting mic.start()', async () => {
    // (a) stopSession() during pending mic.start() -> resolves later -> mic.stop() called, never live
    const mic1Deferred = createDeferred<void>();
    nextMicStartDeferred = mic1Deferred;
    global.fetch = vi.fn(async () => makeOkTokenResponse()) as unknown as typeof fetch;

    let hook = renderHook({ crew: CREW_USER });
    flushEffects();
    await hook.startSession();

    const ws1 = mockSockets[0];
    ws1.emitOpen();
    const msgPromise1 = ws1.emitMessage({ setupComplete: {} });
    await flushMicrotasks();

    hook.stopSession();
    mic1Deferred.resolve();
    await msgPromise1;

    hook = renderHook({ crew: CREW_USER });
    expect(mockMics[0].stop).toHaveBeenCalled();
    expect(hook.status).toBe('idle');
    // Only the initial setup message was sent (no clientContent opener)
    expect(ws1.sent.some((s) => s.includes('clientContent'))).toBe(false);

    // (b) unmount during pending mic.start() -> rejects with NotAllowedError -> mic.stop() called, no live/notice
    const mic2Deferred = createDeferred<void>();
    nextMicStartDeferred = mic2Deferred;

    await hook.startSession();
    const ws2 = mockSockets[1];
    ws2.emitOpen();
    const msgPromise2 = ws2.emitMessage({ setupComplete: {} });
    await flushMicrotasks();

    unmountHook();
    mic2Deferred.reject(new Error('NotAllowedError'));
    await msgPromise2;

    expect(mockMics[1].stop).toHaveBeenCalled();
    // Status remained connecting/unmounted, never transitioned to live, micNotice stayed null
    expect(ws2.sent.some((s) => s.includes('clientContent'))).toBe(false);
  });

  it('6. enforces Decision D6 + Advisory 2 runtime degradation when mic.start() fails on active session', async () => {
    nextMicStartError = new Error('Permission denied');
    global.fetch = vi.fn(async () => makeOkTokenResponse()) as unknown as typeof fetch;

    let hook = renderHook({ crew: CREW_USER });
    flushEffects();
    await hook.startSession();

    const ws = mockSockets[0];
    ws.emitOpen();
    await ws.emitMessage({ setupComplete: {} });

    hook = renderHook({ crew: CREW_USER });
    expect(mockMics[0].stop).toHaveBeenCalledTimes(1);
    expect(hook.status).toBe('live');
    expect(hook.error).toBeNull();
    expect(hook.micAvailable).toBe(false);
    expect(hook.isMuted).toBe(true);
    expect(hook.micNotice).toContain('Permission denied');

    // toggleMute is a no-op when micRef is cleared
    hook.toggleMute();
    hook = renderHook({ crew: CREW_USER });
    expect(hook.isMuted).toBe(true);

    // Live text prompt succeeds and transmits clientContent
    const sent = hook.sendTextPrompt('Scrub to September');
    expect(sent).toBe(true);
    expect(ws.sent.some((s) => s.includes('Scrub to September'))).toBe(true);
  });

  it('7. recovers from pre-setupComplete ws.onclose (1007 / 1008 without ws.onerror) and allows immediate retry', async () => {
    global.fetch = vi.fn(async () => makeOkTokenResponse()) as unknown as typeof fetch;

    let hook = renderHook({ crew: CREW_USER });
    flushEffects();
    await hook.startSession();

    const ws1 = mockSockets[0];
    ws1.emitOpen();
    // Upstream closes before setupComplete with 1007 and sensitive reason text
    ws1.emitClose(1007, 'secret_internal_token=abc');

    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('error');
    expect(hook.error).toBe('Voice Guide connection closed before setup completed (code 1007).');
    expect(hook.error).not.toContain('secret_internal_token');
    expect(mockPlayers[0].close).toHaveBeenCalled();
    expect(mockMics[0].stop).toHaveBeenCalled();

    // Retry immediately works cleanly (sessionActiveRef cleared)
    await hook.startSession();
    const ws2 = mockSockets[1];
    ws2.emitOpen();
    await ws2.emitMessage({ setupComplete: {} });

    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('live');
    expect(hook.error).toBeNull();
  });

  it('8. distinguishes post-setupComplete normal (1000) vs abnormal (1006) ws.onclose and preserves ws.onerror copy', async () => {
    global.fetch = vi.fn(async () => makeOkTokenResponse()) as unknown as typeof fetch;

    let hook = renderHook({ crew: CREW_USER });
    flushEffects();

    // (a) Normal 1000 close after live -> idle, restartable
    await hook.startSession();
    mockSockets[0].emitOpen();
    await mockSockets[0].emitMessage({ setupComplete: {} });
    mockSockets[0].emitClose(1000);

    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('idle');
    expect(hook.error).toBeNull();

    // (b) Abnormal 1006 close after live -> error with numeric code, restartable
    await hook.startSession();
    mockSockets[1].emitOpen();
    await mockSockets[1].emitMessage({ setupComplete: {} });
    mockSockets[1].emitClose(1006, 'upstream_stack_trace');

    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('error');
    expect(hook.error).toBe('Voice Guide connection ended unexpectedly (code 1006).');
    expect(hook.error).not.toContain('upstream_stack_trace');

    // (c) ws.onerror followed by ws.onclose(1006) -> keeps ws.onerror message, restartable
    await hook.startSession();
    mockSockets[2].emitOpen();
    await mockSockets[2].emitMessage({ setupComplete: {} });
    mockSockets[2].emitError();
    mockSockets[2].emitClose(1006);

    hook = renderHook({ crew: CREW_USER });
    expect(hook.status).toBe('error');
    expect(hook.error).toBe('Connection to the Voice Guide was interrupted.');

    // Restartable after error
    await hook.startSession();
    expect(mockSockets.length).toBe(4);
  });

  it('9. halts remaining batched tool calls and drops toolResponse if stopSession() runs mid-tool execution', async () => {
    const tool1Deferred = createDeferred<{ ok: boolean; summary: string; data: Record<string, unknown> }>();
    executeVoiceToolCallMock.mockImplementationOnce(() => tool1Deferred.promise);
    executeVoiceToolCallMock.mockImplementationOnce(async () => ({
      ok: true,
      summary: 'Second tool should never run',
      data: {},
    }));
    global.fetch = vi.fn(async () => makeOkTokenResponse()) as unknown as typeof fetch;

    let hook = renderHook({ crew: CREW_USER });
    flushEffects();
    await hook.startSession();

    const ws = mockSockets[0];
    ws.emitOpen();
    await ws.emitMessage({ setupComplete: {} });

    const sentCountBefore = ws.sent.length;
    const toolLoopPromise = ws.emitMessage({
      toolCall: {
        functionCalls: [
          { id: 'c1', name: 'load_voyage_preset', args: { query: 'Gibraltar to Greece' } },
          { id: 'c2', name: 'scrub_climatology_month', args: { month: 9 } },
        ],
      },
    });
    await flushMicrotasks();
    expect(executeVoiceToolCallMock).toHaveBeenCalledTimes(1);

    // User clicks End Call while tool #1 is still awaiting
    hook.stopSession();
    tool1Deferred.resolve({ ok: true, summary: 'Loaded Gibraltar to Greece', data: {} });
    await toolLoopPromise;

    hook = renderHook({ crew: CREW_USER });
    expect(executeVoiceToolCallMock).toHaveBeenCalledTimes(1);
    expect(hook.lastAction).toBeNull();
    expect(ws.sent.length).toBe(sentCountBefore);
  });
});
