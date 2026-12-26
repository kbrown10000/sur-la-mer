'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Loader2,
  Lock,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { CrewProfile } from '@/types/crew';
import type { OpenAuthModalOptions } from '@/components/crew/CrewProvider';
import { VOICE_GUIDE_QUICK_TOPICS } from '@/lib/voice-guide-prompt';
import type { UseVoiceGuideSessionResult } from '@/components/shared/useVoiceGuideSession';

interface VoiceGuidePanelProps {
  crew: CrewProfile | null;
  isCrewLoading: boolean;
  openAuthModal: (opts?: OpenAuthModalOptions) => void;
  session: UseVoiceGuideSessionResult;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function VoiceGuidePanel({
  crew,
  isCrewLoading,
  openAuthModal,
  session,
}: VoiceGuidePanelProps) {
  const [typedFollowUp, setTypedFollowUp] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [session.transcript]);

  function handleTypedSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = typedFollowUp.trim();
    if (!trimmed) return;
    setTypedFollowUp('');
    if (session.status === 'live') {
      session.sendTextPrompt(trimmed);
    } else {
      void session.startSession(trimmed);
    }
  }

  if (isCrewLoading) {
    return (
      <div
        className="rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-5 text-center space-y-2"
        aria-busy="true"
      >
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#1B576E]" aria-hidden="true" />
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#53717F]">
          Checking crew session…
        </p>
      </div>
    );
  }

  // Strict Login Gate
  if (!crew) {
    return (
      <div className="space-y-3">
        <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-4 text-[#FAFBF4] space-y-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C39F58]/50 bg-[#05202E] text-[#C39F58]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
                CREW ACCESS REQUIRED
              </p>
              <h3 className="text-sm font-bold text-[#FAFBF4] leading-snug">
                Sign in to talk with the S/V Sur La Mer Voice Guide
              </h3>
              <p className="text-xs text-[#CBE3E6] leading-relaxed">
                Ask anything out loud—check live marine weather, look up who’s signed up, calculate passage provisioning, sound the sunset conch, or steer straight to any port dossier.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              openAuthModal({
                mode: 'login',
                reason: 'Sign in with your crew account to start a live Voice Guide tour.',
              })
            }
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4]"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span>Sign In to Start Voice Guide</span>
          </button>
        </div>

        <p className="text-[11px] text-[#53717F] leading-relaxed px-1">
          Need a crew account? Click above and switch to <strong className="text-[#09384E]">Join Crew</strong> with your voyage invite code.
        </p>
      </div>
    );
  }

  const activeLevel = session.isGuideSpeaking ? session.guideLevel : session.micLevel;
  const barMultipliers = [0.45, 0.78, 1, 0.85, 0.55];

  return (
    <div className="space-y-3.5">
      {/* Live Pelagic Instrument Console */}
      <div className="rounded-xl border border-[#1B576E] bg-[#09384E] p-4 text-[#FAFBF4] space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C39F58]">
              {session.status === 'live'
                ? 'LIVE BRIDGE CO-PILOT'
                : session.status === 'connecting'
                  ? 'ESTABLISHING LINK…'
                  : `READY FOR @${crew.handle.toUpperCase()}`}
            </p>
            <h3 className="text-base font-bold text-[#FAFBF4] leading-snug mt-0.5">
              Interactive Voyage Concierge
            </h3>
          </div>

          {session.status === 'live' && (
            <div className="flex items-center gap-1.5 rounded-lg border border-[#1B576E] bg-[#05202E] px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums text-[#C39F58]">
              <span className="h-2 w-2 rounded-full bg-[#D84F29]" aria-hidden="true" />
              <span>{formatDuration(session.elapsedSeconds)}</span>
            </div>
          )}
        </div>

        {/* Status & Live Audio Level Strip */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#1B576E] bg-[#05202E] px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            {session.status === 'live' ? (
              session.isGuideSpeaking ? (
                <Volume2 className="h-4 w-4 shrink-0 text-[#C39F58]" aria-hidden="true" />
              ) : session.isMuted ? (
                <MicOff className="h-4 w-4 shrink-0 text-[#D84F29]" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4 shrink-0 text-[#1B7A5E]" aria-hidden="true" />
              )
            ) : (
              <Compass className="h-4 w-4 shrink-0 text-[#C39F58]" aria-hidden="true" />
            )}
            <span className="text-xs text-[#E3F0F0] truncate">
              {session.status === 'connecting'
                ? 'Connecting microphone & voice channel…'
                : session.status === 'live'
                  ? session.isGuideSpeaking
                    ? 'Guide is speaking — interrupt anytime'
                    : session.isMuted
                      ? 'Microphone muted'
                      : 'Listening — ask for weather, roster, routes, or conch'
                  : 'Ask about weather, crew roster, ports, provisioning, or music.'}
            </span>
          </div>

          {/* 5-bar waveform meter */}
          <div className="flex h-5 items-end gap-1 shrink-0" aria-hidden="true">
            {barMultipliers.map((mult, idx) => {
              const heightPct =
                session.status === 'live'
                  ? Math.max(20, Math.min(100, Math.round(activeLevel * 100 * mult + 18)))
                  : 22;
              return (
                <span
                  key={idx}
                  className={`w-1 rounded-full transition-all duration-100 ${
                    session.status === 'live'
                      ? session.isGuideSpeaking
                        ? 'bg-[#C39F58]'
                        : session.isMuted
                          ? 'bg-[#53717F]'
                          : 'bg-[#1B7A5E]'
                      : 'bg-[#1B576E]'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              );
            })}
          </div>
        </div>

        {/* Most recent live tool action */}
        {session.lastAction && session.status === 'live' && (
          <div className="flex items-center gap-1.5 rounded-lg border border-[#C39F58]/40 bg-[#05202E] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#C39F58]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{session.lastAction}</span>
          </div>
        )}

        {/* Primary Controls */}
        <div className="flex items-center gap-2">
          {session.status === 'live' || session.status === 'connecting' ? (
            <>
              <button
                type="button"
                onClick={session.toggleMute}
                disabled={session.status !== 'live'}
                aria-pressed={session.isMuted}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[#1B576E] bg-[#062535] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAFBF4] transition-colors hover:bg-[#1B576E] disabled:opacity-50"
              >
                {session.isMuted ? (
                  <>
                    <MicOff className="h-3.5 w-3.5 text-[#D84F29]" aria-hidden="true" />
                    <span>Unmute</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 text-[#C39F58]" aria-hidden="true" />
                    <span>Mute</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={session.stopSession}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#D84F29] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D]"
              >
                <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>End Call</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void session.startSession()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#D84F29] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#BD3F1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFBF4]"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              <span>Start Voice Tour</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Error Banner */}
      {session.error && (
        <div
          role="alert"
          className="rounded-xl border border-[#D84F29]/40 bg-[#FAFBF4] px-3.5 py-2.5 text-xs text-[#09384E] space-y-1.5"
        >
          <p className="font-semibold text-[#D84F29]">{session.error}</p>
          <button
            type="button"
            onClick={() => void session.startSession()}
            className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#1B576E] underline underline-offset-2 hover:text-[#D84F29]"
          >
            Try again
          </button>
        </div>
      )}

      {/* Live Transcript */}
      {session.transcript.length > 0 && (
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
            LIVE TRANSCRIPT &amp; ACTIONS
          </p>
          <div className="max-h-44 overflow-y-auto overscroll-contain rounded-xl border border-[#D4D7C5] bg-[#F2F4E7] p-3 space-y-2">
            {session.transcript.map((entry) => (
              <div
                key={entry.id}
                className={
                  entry.role === 'system'
                    ? 'flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#1B576E]'
                    : entry.role === 'user'
                      ? 'rounded-lg bg-[#E3F0F0] px-2.5 py-1.5 text-xs text-[#09384E]'
                      : 'rounded-lg border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-1.5 text-xs text-[#2D4E5E]'
                }
              >
                {entry.role === 'system' ? (
                  <>
                    <Sparkles className="h-3 w-3 shrink-0 text-[#8C6B2C]" aria-hidden="true" />
                    <span>{entry.text}</span>
                  </>
                ) : (
                  <>
                    <span className="mr-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#8C6B2C]">
                      {entry.role === 'user' ? 'YOU:' : 'GUIDE:'}
                    </span>
                    <span>{entry.text}</span>
                  </>
                )}
              </div>
            ))}
            <div ref={transcriptEndRef} />
          </div>
        </div>
      )}

      {/* Optional Typed Follow-up (works even when live or starts a session) */}
      <form onSubmit={handleTypedSubmit} className="flex items-center gap-2">
        <label htmlFor="voice-guide-text-prompt" className="sr-only">
          Type a question for the Voice Guide
        </label>
        <input
          id="voice-guide-text-prompt"
          type="text"
          autoComplete="off"
          value={typedFollowUp}
          onChange={(e) => setTypedFollowUp(e.target.value)}
          disabled={session.status === 'connecting'}
          placeholder={
            session.status === 'live'
              ? 'Or type a command (e.g., “Weather in Cabo”)…'
              : 'Type or tap a topic below to start…'
          }
          className="min-w-0 flex-1 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-3 py-2 text-xs text-[#09384E] placeholder:text-[#53717F] focus-visible:border-[#1B576E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B576E]/30 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={session.status === 'connecting' || !typedFollowUp.trim()}
          aria-label="Send message to Voice Guide"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#09384E] text-[#FAFBF4] transition-colors hover:bg-[#1B576E] disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </form>

      {/* Quick Starter Actions */}
      <div className="space-y-1.5">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C6B2C]">
          LIVE ACTIONS &amp; TOURS
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {VOICE_GUIDE_QUICK_TOPICS.map((topic) => (
            <button
              key={topic.label}
              type="button"
              disabled={session.status === 'connecting'}
              onClick={() => {
                if (session.status === 'live') {
                  session.sendTextPrompt(topic.prompt);
                } else {
                  void session.startSession(topic.prompt);
                }
              }}
              className="flex flex-col items-start justify-between gap-1 rounded-xl border border-[#D4D7C5] bg-[#FAFBF4] px-2.5 py-2 text-left text-[11px] font-semibold leading-snug text-[#09384E] transition-colors hover:bg-[#E3F0F0] disabled:opacity-50"
            >
              <span>{topic.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
