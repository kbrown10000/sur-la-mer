import { playSunsetConch } from '@/lib/conch-audio';

export type NauticalSoundId =
  | 'one-short'
  | 'two-short'
  | 'three-short'
  | 'five-short'
  | 'eight-bells'
  | 'foghorn'
  | 'sunset-conch';

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    return new AudioCtx();
  } catch {
    return null;
  }
}

function scheduleHornBlast(
  ctx: AudioContext,
  startOffset: number,
  duration: number,
  baseFreq: number,
  volume = 0.16
): void {
  const now = ctx.currentTime + startOffset;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(volume, now + 0.06);
  master.gain.setValueAtTime(volume, now + Math.max(0.08, duration - 0.08));
  master.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(baseFreq * 3.4, now);
  filter.Q.setValueAtTime(2.4, now);

  filter.connect(master);
  master.connect(ctx.destination);

  const partials: Array<{ mult: number; gain: number; type: OscillatorType }> = [
    { mult: 1, gain: 0.65, type: 'sawtooth' },
    { mult: 1.5, gain: 0.22, type: 'triangle' },
    { mult: 2, gain: 0.18, type: 'sine' },
  ];

  for (const p of partials) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = p.type;
    osc.frequency.setValueAtTime(baseFreq * p.mult, now);
    g.gain.setValueAtTime(p.gain, now);
    osc.connect(g);
    g.connect(filter);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }
}

function scheduleBellStrike(ctx: AudioContext, startOffset: number): void {
  const now = ctx.currentTime + startOffset;
  const partials = [
    { freq: 880, gain: 0.22, decay: 0.9 },
    { freq: 1320, gain: 0.14, decay: 0.7 },
    { freq: 2112, gain: 0.09, decay: 0.45 },
    { freq: 2990, gain: 0.05, decay: 0.3 },
  ];

  for (const p of partials) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(p.freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(p.gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + p.decay + 0.05);
  }
}

/**
 * Synthesizes authentic maritime horn, foghorn, ship's bell, and conch signals
 * via browser Web Audio API. Opt-in on click only—never autoplays.
 */
export function playNauticalSound(signalId: NauticalSoundId): boolean {
  if (signalId === 'sunset-conch') {
    return playSunsetConch();
  }

  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    let totalDurationMs = 1500;

    switch (signalId) {
      case 'one-short':
        scheduleHornBlast(ctx, 0, 0.75, 293.66, 0.15);
        totalDurationMs = 1000;
        break;
      case 'two-short':
        scheduleHornBlast(ctx, 0, 0.45, 293.66, 0.15);
        scheduleHornBlast(ctx, 0.65, 0.45, 293.66, 0.15);
        totalDurationMs = 1350;
        break;
      case 'three-short':
        scheduleHornBlast(ctx, 0, 0.38, 293.66, 0.15);
        scheduleHornBlast(ctx, 0.54, 0.38, 293.66, 0.15);
        scheduleHornBlast(ctx, 1.08, 0.38, 293.66, 0.15);
        totalDurationMs = 1700;
        break;
      case 'five-short':
        for (let i = 0; i < 5; i += 1) {
          scheduleHornBlast(ctx, i * 0.34, 0.22, 329.63, 0.16);
        }
        totalDurationMs = 2100;
        break;
      case 'eight-bells': {
        // Traditional nautical paired strikes: ding-ding (pause) ding-ding ... x4
        const offsets = [0, 0.24, 0.72, 0.96, 1.44, 1.68, 2.16, 2.4];
        for (const offset of offsets) {
          scheduleBellStrike(ctx, offset);
        }
        totalDurationMs = 3600;
        break;
      }
      case 'foghorn':
        scheduleHornBlast(ctx, 0, 2.1, 110, 0.2);
        scheduleHornBlast(ctx, 0.04, 2.0, 146.83, 0.11);
        totalDurationMs = 2400;
        break;
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, totalDurationMs);

    return true;
  } catch {
    return false;
  }
}
