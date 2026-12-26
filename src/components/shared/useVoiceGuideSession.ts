'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { CrewProfile } from '@/types/crew';
import type { VoiceTokenResponse } from '@/app/api/voice/token/route';
import {
  GEMINI_INPUT_SAMPLE_RATE,
  GeminiLiveAudioPlayer,
  GeminiLiveMicCapture,
  parseGeminiLiveMessage,
} from '@/lib/gemini-live-audio';
import {
  VOICE_GUIDE_MODEL,
  VOICE_GUIDE_TOOLS,
  VOICE_GUIDE_VOICE,
  VOICE_GUIDE_WS_BASE,
  buildVoiceGuideSystemInstruction,
} from '@/lib/voice-guide-prompt';
import { executeVoiceToolCall } from '@/lib/voyage-voice-actions';
import { getVoyageVoiceSnapshot } from '@/lib/voyage-voice-bridge';
import { playSunsetConch } from '@/lib/conch-audio';

export type VoiceSessionStatus = 'idle' | 'connecting' | 'live' | 'error';

export interface VoiceTranscriptEntry {
  id: string;
  role: 'user' | 'guide' | 'system';
  text: string;
}

export interface UseVoiceGuideSessionOptions {
  crew: CrewProfile | null;
  onSessionStarted?: () => void;
  onPlayRadioTrack?: (trackId: string) => void;
  onStopRadio?: () => void;
  onStatusAnnouncement?: (msg: string) => void;
}

export interface UseVoiceGuideSessionResult {
  status: VoiceSessionStatus;
  error: string | null;
  isMuted: boolean;
  micAvailable: boolean;
  micNotice: string | null;
  isGuideSpeaking: boolean;
  micLevel: number;
  guideLevel: number;
  elapsedSeconds: number;
  lastAction: string | null;
  transcript: VoiceTranscriptEntry[];
  startSession: (initialPrompt?: string) => Promise<void>;
  stopSession: () => void;
  toggleMute: () => void;
  sendTextPrompt: (text: string) => boolean;
}

export function useVoiceGuideSession({
  crew,
  onSessionStarted,
  onPlayRadioTrack,
  onStopRadio,
  onStatusAnnouncement,
}: UseVoiceGuideSessionOptions): UseVoiceGuideSessionResult {
  const router = useRouter();
  const pathname = usePathname() || '/';

  const [status, setStatus] = useState<VoiceSessionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [isGuideSpeaking, setIsGuideSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [guideLevel, setGuideLevel] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastAction, setLastAction] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<VoiceTranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const micRef = useRef<GeminiLiveMicCapture | null>(null);
  const playerRef = useRef<GeminiLiveAudioPlayer | null>(null);
  const setupCompleteRef = useRef(false);
  const pendingInitialPromptRef = useRef<string | null>(null);
  const intentionalCloseRef = useRef(false);
  const sessionGenRef = useRef(0);
  const sessionActiveRef = useRef(false);
  const tokenAbortRef = useRef<AbortController | null>(null);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const appendTranscript = useCallback(
    (role: VoiceTranscriptEntry['role'], chunk: string, mergeWithLast: boolean) => {
      const cleaned = chunk.trim();
      if (!cleaned) return;
      setTranscript((prev) => {
        if (mergeWithLast && prev.length > 0 && prev[prev.length - 1].role === role) {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          const needsSpace =
            last.text.length > 0 &&
            !/[\s-]$/.test(last.text) &&
            !/^[,.;:!?']/.test(cleaned);
          updated[updated.length - 1] = {
            ...last,
            text: `${last.text}${needsSpace ? ' ' : ''}${cleaned}`,
          };
          return updated.slice(-24);
        }
        return [
          ...prev.slice(-23),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            role,
            text: cleaned,
          },
        ];
      });
    },
    []
  );

  const cleanupResources = useCallback(() => {
    setupCompleteRef.current = false;
    if (tokenAbortRef.current) {
      tokenAbortRef.current.abort();
      tokenAbortRef.current = null;
    }
    if (wsRef.current) {
      const existingWs = wsRef.current;
      wsRef.current = null;
      try {
        existingWs.close();
      } catch {
        // Ignore close errors
      }
    }
    if (micRef.current) {
      const existingMic = micRef.current;
      micRef.current = null;
      void existingMic.stop();
    }
    if (playerRef.current) {
      const existingPlayer = playerRef.current;
      playerRef.current = null;
      void existingPlayer.close();
    }
    setMicLevel(0);
    setGuideLevel(0);
    setIsGuideSpeaking(false);
  }, []);

  const stopSession = useCallback(() => {
    sessionGenRef.current += 1;
    intentionalCloseRef.current = true;
    sessionActiveRef.current = false;
    pendingInitialPromptRef.current = null;
    cleanupResources();
    setStatus('idle');
    setIsMuted(false);
    setMicAvailable(true);
    setMicNotice(null);
    setError(null);
    setLastAction(null);
    onStatusAnnouncement?.('Voice Guide disconnected.');
  }, [cleanupResources, onStatusAnnouncement]);

  // Disconnect immediately if the crew member signs out
  useEffect(() => {
    if (
      !crew &&
      (sessionActiveRef.current || status === 'live' || status === 'connecting')
    ) {
      stopSession();
    }
  }, [crew, status, stopSession]);

  // Unmount cleanup
  useEffect(() => {
    return () => {
      sessionGenRef.current += 1;
      intentionalCloseRef.current = true;
      sessionActiveRef.current = false;
      pendingInitialPromptRef.current = null;
      cleanupResources();
    };
  }, [cleanupResources]);

  // Session duration timer
  useEffect(() => {
    if (status !== 'live') {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const sendTextPrompt = useCallback(
    (text: string): boolean => {
      const trimmed = text.trim();
      const ws = wsRef.current;
      if (
        !trimmed ||
        !ws ||
        ws.readyState !== WebSocket.OPEN ||
        !setupCompleteRef.current ||
        intentionalCloseRef.current
      ) {
        return false;
      }

      appendTranscript('user', trimmed, false);
      ws.send(
        JSON.stringify({
          clientContent: {
            turns: [
              {
                role: 'user',
                parts: [{ text: trimmed }],
              },
            ],
            turnComplete: true,
          },
        })
      );
      return true;
    },
    [appendTranscript]
  );

  const startSession = useCallback(
    async (initialPrompt?: string) => {
      if (!crew) {
        setError('Sign in with your crew account to start the Voice Guide.');
        setStatus('error');
        return;
      }
      if (
        sessionActiveRef.current ||
        status === 'connecting' ||
        status === 'live'
      ) {
        if (initialPrompt && status === 'live' && setupCompleteRef.current) {
          sendTextPrompt(initialPrompt);
        }
        return;
      }

      const sessionGen = ++sessionGenRef.current;
      sessionActiveRef.current = true;
      intentionalCloseRef.current = false;
      setupCompleteRef.current = false;
      pendingInitialPromptRef.current = initialPrompt ?? null;
      setError(null);
      setMicAvailable(true);
      setMicNotice(null);
      setIsMuted(false);
      setLastAction(null);
      setStatus('connecting');
      setTranscript([]);
      onSessionStarted?.();
      onStatusAnnouncement?.('Connecting to S/V Sur La Mer Voice Guide…');

      try {
        // 1. Create and resume audio player inside user gesture
        const player = new GeminiLiveAudioPlayer((speaking, level) => {
          if (
            sessionGenRef.current !== sessionGen ||
            intentionalCloseRef.current
          ) {
            return;
          }
          setIsGuideSpeaking(speaking);
          setGuideLevel(level);
        });
        playerRef.current = player;
        try {
          await player.resume();
        } catch {
          // Allow live text/listen-only session even if AudioContext resume is restricted
        }
        if (
          sessionGenRef.current !== sessionGen ||
          intentionalCloseRef.current
        ) {
          void player.close();
          return;
        }

        // 2. Mint single-use ephemeral token from crew-gated server route
        const abortController = new AbortController();
        tokenAbortRef.current = abortController;
        const tokenRes = await fetch('/api/voice/token', {
          method: 'POST',
          cache: 'no-store',
          signal: abortController.signal,
        });
        if (tokenAbortRef.current === abortController) {
          tokenAbortRef.current = null;
        }
        if (
          sessionGenRef.current !== sessionGen ||
          intentionalCloseRef.current
        ) {
          void player.close();
          return;
        }

        const tokenData = (await tokenRes.json().catch(() => null)) as VoiceTokenResponse | null;
        if (
          sessionGenRef.current !== sessionGen ||
          intentionalCloseRef.current
        ) {
          void player.close();
          return;
        }

        if (!tokenRes.ok || !tokenData?.success || !tokenData.token) {
          throw new Error(
            tokenData?.error || 'Could not authorize a live voice session. Please try again.'
          );
        }

        const model = tokenData.model || VOICE_GUIDE_MODEL;
        const voiceName = tokenData.voiceName || VOICE_GUIDE_VOICE;
        const wsUrl = `${VOICE_GUIDE_WS_BASE}?access_token=${encodeURIComponent(tokenData.token)}`;

        // 3. Prepare microphone capture instance (started after setupComplete)
        const mic = new GeminiLiveMicCapture();
        micRef.current = mic;

        // 4. Open Gemini Live WebSocket
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (
            sessionGenRef.current !== sessionGen ||
            wsRef.current !== ws ||
            intentionalCloseRef.current ||
            ws.readyState !== WebSocket.OPEN
          ) {
            return;
          }
          const systemInstruction = buildVoiceGuideSystemInstruction({
            crewName: crew.displayName || crew.handle,
            currentPath: pathnameRef.current,
            voyageSnapshot: getVoyageVoiceSnapshot(),
          });
          ws.send(
            JSON.stringify({
              setup: {
                model,
                generationConfig: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName },
                    },
                  },
                },
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                systemInstruction: {
                  parts: [{ text: systemInstruction }],
                },
                tools: VOICE_GUIDE_TOOLS,
              },
            })
          );
        };

        ws.onmessage = async (event) => {
          if (
            sessionGenRef.current !== sessionGen ||
            wsRef.current !== ws ||
            intentionalCloseRef.current
          ) {
            return;
          }

          const raw =
            typeof event.data === 'string'
              ? event.data
              : event.data instanceof Blob
                ? await event.data.text()
                : '';
          if (
            !raw ||
            sessionGenRef.current !== sessionGen ||
            wsRef.current !== ws ||
            intentionalCloseRef.current
          ) {
            return;
          }

          const msg = parseGeminiLiveMessage(raw);

          if (msg.setupComplete && !setupCompleteRef.current) {
            setupCompleteRef.current = true;
            let micStarted = false;
            try {
              await mic.start((base64Pcm16, rms) => {
                if (
                  sessionGenRef.current !== sessionGen ||
                  wsRef.current !== ws ||
                  intentionalCloseRef.current
                ) {
                  return;
                }
                setMicLevel(rms);
                if (
                  base64Pcm16 &&
                  ws.readyState === WebSocket.OPEN &&
                  setupCompleteRef.current
                ) {
                  ws.send(
                    JSON.stringify({
                      realtimeInput: {
                        mediaChunks: [
                          {
                            mimeType: `audio/pcm;rate=${GEMINI_INPUT_SAMPLE_RATE}`,
                            data: base64Pcm16,
                          },
                        ],
                      },
                    })
                  );
                }
              });
              if (
                sessionGenRef.current !== sessionGen ||
                wsRef.current !== ws ||
                intentionalCloseRef.current
              ) {
                void mic.stop();
                return;
              }
              micStarted = true;
              setMicAvailable(true);
              setMicNotice(null);
            } catch (micErr) {
              // Non-fatal degradation (Decision D6 + Advisory 2):
              // release any partial stream/context before entering live text & listen-only mode
              void mic.stop();
              if (
                sessionGenRef.current !== sessionGen ||
                wsRef.current !== ws ||
                intentionalCloseRef.current
              )
                return;
              micRef.current = null;
              setMicAvailable(false);
              setIsMuted(true);
              const detail =
                micErr instanceof Error && micErr.message
                  ? micErr.message
                  : 'Microphone permission was denied or no mic was found.';
              const notice = `Live text & listen-only mode active (${detail}). Type commands below or tap a quick action.`;
              setMicNotice(notice);
              appendTranscript(
                'system',
                'Microphone unavailable — live text & listen-only mode active.',
                false
              );
              onStatusAnnouncement?.(notice);
            }

            if (
              sessionGenRef.current !== sessionGen ||
              wsRef.current !== ws ||
              intentionalCloseRef.current
            ) {
              return;
            }

            setStatus('live');
            if (micStarted) {
              onStatusAnnouncement?.('Voice Guide is live. Speak anytime.');
            }

            // Kick off a brief warm greeting or the user's selected starter prompt
            const liveSnap = getVoyageVoiceSnapshot();
            const opener =
              pendingInitialPromptRef.current ||
              (liveSnap
                ? `Greet ${crew.displayName || crew.handle} briefly (2 short sentences) as the S/V Sur La Mer First Mate linked to ${liveSnap.shortTitle} on Route Studio, and offer to load routes, scrub months, check kitty/deadlines, or read playbooks.`
                : `Greet ${crew.displayName || crew.handle} briefly (2 short sentences) as the S/V Sur La Mer Voice Guide, mention what page they are currently on, and ask what they would like to explore.`);
            pendingInitialPromptRef.current = null;
            if (
              sessionGenRef.current === sessionGen &&
              wsRef.current === ws &&
              !intentionalCloseRef.current &&
              ws.readyState === WebSocket.OPEN
            ) {
              ws.send(
                JSON.stringify({
                  clientContent: {
                    turns: [{ role: 'user', parts: [{ text: opener }] }],
                    turnComplete: true,
                  },
                })
              );
            }
          }

          if (msg.interrupted) {
            player.clear();
          }

          for (const chunk of msg.audioChunks) {
            player.enqueuePcm16Base64(chunk);
          }

          if (msg.inputTranscript) {
            appendTranscript('user', msg.inputTranscript, true);
          }
          if (msg.outputTranscript) {
            appendTranscript('guide', msg.outputTranscript, true);
          }

          if (msg.toolCalls.length > 0 && ws.readyState === WebSocket.OPEN) {
            const functionResponses: Array<{
              id: string;
              name: string;
              response: Record<string, unknown>;
            }> = [];

            // Execute sequentially so batched calls like [load_voyage_preset, scrub_climatology_month]
            // observe synchronous controller updates in order with zero race conditions.
            for (const call of msg.toolCalls) {
              if (
                sessionGenRef.current !== sessionGen ||
                wsRef.current !== ws ||
                intentionalCloseRef.current
              ) {
                return;
              }
              const result = await executeVoiceToolCall(call, {
                currentPath: pathnameRef.current,
                router,
                appendTranscript,
                soundConch: () => playSunsetConch(),
                playRadioTrack: (trackId) => onPlayRadioTrack?.(trackId),
                stopRadio: () => onStopRadio?.(),
              });
              if (
                sessionGenRef.current !== sessionGen ||
                wsRef.current !== ws ||
                intentionalCloseRef.current
              ) {
                return;
              }
              setLastAction(result.summary);
              onStatusAnnouncement?.(result.summary);
              functionResponses.push({
                id: call.id,
                name: call.name,
                response: result.ok
                  ? { ok: true, ...(result.data ?? {}) }
                  : { ok: false, error: result.error ?? 'Tool failed.' },
              });
            }

            if (
              sessionGenRef.current === sessionGen &&
              wsRef.current === ws &&
              !intentionalCloseRef.current &&
              ws.readyState === WebSocket.OPEN
            ) {
              ws.send(
                JSON.stringify({
                  toolResponse: { functionResponses },
                })
              );
            }
          }
        };

        ws.onerror = () => {
          if (
            sessionGenRef.current !== sessionGen ||
            wsRef.current !== ws ||
            intentionalCloseRef.current
          ) {
            return;
          }
          sessionGenRef.current += 1;
          sessionActiveRef.current = false;
          const message = 'Connection to the Voice Guide was interrupted.';
          setError(message);
          setStatus('error');
          setLastAction(null);
          cleanupResources();
          onStatusAnnouncement?.(message);
        };

        ws.onclose = (event) => {
          if (
            sessionGenRef.current !== sessionGen ||
            wsRef.current !== ws ||
            intentionalCloseRef.current
          ) {
            return;
          }
          const wasSetupComplete = setupCompleteRef.current;
          sessionGenRef.current += 1;
          sessionActiveRef.current = false;
          cleanupResources();
          setLastAction(null);

          const code = typeof event?.code === 'number' ? event.code : 0;
          if (!wasSetupComplete) {
            const codeNote = code >= 1000 && code <= 4999 ? ` (code ${code})` : '';
            const message = `Voice Guide connection closed before setup completed${codeNote}.`;
            setError(message);
            setStatus('error');
            onStatusAnnouncement?.(message);
            return;
          }

          const isAbnormalClose = code >= 1002 && code !== 1005;
          if (isAbnormalClose) {
            const message = `Voice Guide connection ended unexpectedly (code ${code}).`;
            setError(message);
            setStatus('error');
            onStatusAnnouncement?.(message);
            return;
          }

          setStatus('idle');
          setIsMuted(false);
          setMicAvailable(true);
          setMicNotice(null);
          onStatusAnnouncement?.('Voice Guide session ended.');
        };
      } catch (err) {
        if (
          sessionGenRef.current !== sessionGen ||
          intentionalCloseRef.current
        ) {
          return;
        }
        sessionGenRef.current += 1;
        sessionActiveRef.current = false;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to start the Voice Guide right now.';
        setError(message);
        setStatus('error');
        setLastAction(null);
        cleanupResources();
        onStatusAnnouncement?.(message);
      }
    },
    [
      appendTranscript,
      cleanupResources,
      crew,
      onPlayRadioTrack,
      onSessionStarted,
      onStatusAnnouncement,
      onStopRadio,
      router,
      sendTextPrompt,
      status,
    ]
  );

  const toggleMute = useCallback(() => {
    if (!micRef.current) return;
    setIsMuted((prev) => {
      const next = !prev;
      micRef.current?.setMuted(next);
      onStatusAnnouncement?.(next ? 'Microphone muted.' : 'Microphone unmuted.');
      return next;
    });
  }, [onStatusAnnouncement]);

  return {
    status,
    error,
    isMuted,
    micAvailable,
    micNotice,
    isGuideSpeaking,
    micLevel,
    guideLevel,
    elapsedSeconds,
    lastAction,
    transcript,
    startSession,
    stopSession,
    toggleMute,
    sendTextPrompt,
  };
}
