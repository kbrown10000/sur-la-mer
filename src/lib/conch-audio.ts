/**
 * Synthesizes a warm, gentle nautical conch shell / sunset brass salute using
 * the browser Web Audio API. Always opt-in on direct user click—never autoplays.
 */
export function playSunsetConch(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    return false;
  }

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const duration = 1.65;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.18, now + 0.24);
    masterGain.gain.setValueAtTime(0.17, now + 1.05);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    // Warm low-pass filter to emulate resonant shell acoustics rather than a harsh buzz.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.linearRampToValueAtTime(920, now + 0.4);
    filter.frequency.linearRampToValueAtTime(520, now + duration);
    filter.Q.setValueAtTime(3.2, now);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Fundamental (~220 Hz A3) + warm brassy partials with subtle upward scoop like a real conch.
    const partials: Array<{ freq: number; gain: number; type: OscillatorType }> = [
      { freq: 220, gain: 0.72, type: 'sawtooth' },
      { freq: 440, gain: 0.26, type: 'triangle' },
      { freq: 659.25, gain: 0.1, type: 'sine' },
    ];

    for (const partial of partials) {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = partial.type;
      osc.frequency.setValueAtTime(partial.freq * 0.94, now);
      osc.frequency.exponentialRampToValueAtTime(partial.freq, now + 0.18);
      osc.frequency.setValueAtTime(partial.freq, now + 1.15);
      osc.frequency.exponentialRampToValueAtTime(partial.freq * 0.97, now + duration);

      oscGain.gain.setValueAtTime(partial.gain, now);
      osc.connect(oscGain);
      oscGain.connect(filter);

      osc.start(now);
      osc.stop(now + duration + 0.05);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, Math.ceil((duration + 0.25) * 1000));

    return true;
  } catch {
    return false;
  }
}
