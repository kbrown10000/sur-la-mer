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
import { executeVoiceGuideTool } from '@/lib/voice-guide-tools';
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
  isGuideSpeaking: boolean;
  micLevel: number;
  guideLevel: number;
  elapsedSeconds: number;
  lastAction: string | null;
  transcript: VoiceTranscriptEntry[];
  startSession: (initialPrompt?: string) => Promise<void>;
  stopSession: () => void;
  toggleMute: () => void;
  sendTextPrompt: (text: string) => void;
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
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore close errors
      }
      wsRef.current = null;
    }
    if (micRef.current) {
      void micRef.current.stop();
      micRef.current = null;
    }
    if (playerRef.current) {
      void playerRef.current.close();
      playerRef.current = null;
    }
    setMicLevel(0);
    setGuideLevel(0);
    setIsGuideSpeaking(false);
  }, []);

  const stopSession = useCallback(() => {
    intentionalCloseRef.current = true;
    cleanupResources();
    setStatus('idle');
    setIsMuted(false);
    setError(null);
    onStatusAnnouncement?.('Voice Guide disconnected.');
  }, [cleanupResources, onStatusAnnouncement]);

  // Disconnect immediately if the crew member signs out
  useEffect(() => {
    if (!crew && (status === 'live' || status === 'connecting')) {
      stopSession();
    }
  }, [crew, status, stopSession]);

  // Unmount cleanup
  useEffect(() => {
    return () => {
      intentionalCloseRef.current = true;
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
    (text: string) => {
      const trimmed = text.trim();
      const ws = wsRef.current;
      if (!trimmed || !ws || ws.readyState !== WebSocket.OPEN) return;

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
      if (status === 'connecting' || status === 'live') {
        if (initialPrompt && status === 'live') {
          sendTextPrompt(initialPrompt);
        }
        return;
      }

      intentionalCloseRef.current = false;
      setupCompleteRef.current = false;
      pendingInitialPromptRef.current = initialPrompt ?? null;
      setError(null);
      setStatus('connecting');
      setTranscript([]);
      onSessionStarted?.();
      onStatusAnnouncement?.('Connecting to S/V Sur La Mer Voice Guide…');

      try {
        // 1. Create and resume audio player inside user gesture
        const player = new GeminiLiveAudioPlayer((speaking, level) => {
          setIsGuideSpeaking(speaking);
          setGuideLevel(level);
        });
        await player.resume();
        playerRef.current = player;

        // 2. Request microphone permission early so failures surface cleanly
        const mic = new GeminiLiveMicCapture();
        micRef.current = mic;

        // 3. Mint single-use ephemeral token from crew-gated server route
        const tokenRes = await fetch('/api/voice/token', {
          method: 'POST',
          cache: 'no-store',
        });
        const tokenData = (await tokenRes.json().catch(() => null)) as VoiceTokenResponse | null;
        if (!tokenRes.ok || !tokenData?.success || !tokenData.token) {
          throw new Error(
            tokenData?.error || 'Could not authorize a live voice session. Please try again.'
          );
        }

        const model = tokenData.model || VOICE_GUIDE_MODEL;
        const voiceName = tokenData.voiceName || VOICE_GUIDE_VOICE;
        const wsUrl = `${VOICE_GUIDE_WS_BASE}?access_token=${encodeURIComponent(tokenData.token)}`;

        // 4. Open Gemini Live WebSocket
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          const systemInstruction = buildVoiceGuideSystemInstruction({
            crewName: crew.displayName || crew.handle,
            currentPath: pathnameRef.current,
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
          const raw =
            typeof event.data === 'string'
              ? event.data
              : event.data instanceof Blob
                ? await event.data.text()
                : '';
          if (!raw) return;

          const msg = parseGeminiLiveMessage(raw);

          if (msg.setupComplete && !setupCompleteRef.current) {
            setupCompleteRef.current = true;
            try {
              await mic.start((base64Pcm16, rms) => {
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
            } catch (micErr) {
              const message =
                micErr instanceof Error
                  ? micErr.message
                  : 'Microphone permission was denied.';
              setError(message);
              setStatus('error');
              cleanupResources();
              return;
            }

            setStatus('live');
            onStatusAnnouncement?.('Voice Guide is live. Speak anytime.');

            // Kick off a brief warm greeting or the user's selected starter prompt
            const opener =
              pendingInitialPromptRef.current ||
              `Greet ${crew.displayName || crew.handle} briefly (2 short sentences) as the S/V Sur La Mer Voice Guide, mention what page they are currently on, and ask what they would like to explore.`;
            pendingInitialPromptRef.current = null;
            ws.send(
              JSON.stringify({
                clientContent: {
                  turns: [{ role: 'user', parts: [{ text: opener }] }],
                  turnComplete: true,
                },
              })
            );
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
            const functionResponses = await Promise.all(
              msg.toolCalls.map(async (call) => {
                const result = await executeVoiceGuideTool(call.name, call.args, {
                  currentPath: pathnameRef.current,
                  navigate: (path) => router.push(path),
                  soundConch: () => playSunsetConch(),
                  playRadioTrack: (trackId) => onPlayRadioTrack?.(trackId),
                  stopRadio: () => onStopRadio?.(),
                });
                setLastAction(result.summary);
                appendTranscript('system', result.summary, false);
                onStatusAnnouncement?.(result.summary);
                return {
                  id: call.id,
                  name: call.name,
                  response: result.ok
                    ? { ok: true, ...(result.data ?? {}) }
                    : { ok: false, error: result.error ?? 'Tool failed.' },
                };
              })
            );

            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  toolResponse: { functionResponses },
                })
              );
            }
          }
        };

        ws.onerror = () => {
          if (!intentionalCloseRef.current) {
            setError('Connection to the Voice Guide was interrupted.');
            setStatus('error');
            cleanupResources();
          }
        };

        ws.onclose = () => {
          if (!intentionalCloseRef.current && setupCompleteRef.current) {
            cleanupResources();
            setStatus('idle');
            setLastAction(null);
            onStatusAnnouncement?.('Voice Guide session ended.');
          }
        };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to start the Voice Guide right now.';
        setError(message);
        setStatus('error');
        cleanupResources();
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
