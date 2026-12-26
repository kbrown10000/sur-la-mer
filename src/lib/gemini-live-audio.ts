export const GEMINI_INPUT_SAMPLE_RATE = 16000;
export const GEMINI_OUTPUT_SAMPLE_RATE = 24000;

export interface GeminiToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface ParsedGeminiLiveMessage {
  setupComplete: boolean;
  interrupted: boolean;
  turnComplete: boolean;
  inputTranscript?: string;
  outputTranscript?: string;
  audioChunks: string[];
  toolCalls: GeminiToolCall[];
}

export function downsampleFloat32(
  input: Float32Array,
  inputSampleRate: number,
  outputSampleRate: number = GEMINI_INPUT_SAMPLE_RATE
): Float32Array {
  if (input.length === 0 || inputSampleRate <= 0 || outputSampleRate <= 0) {
    return new Float32Array(0);
  }
  if (inputSampleRate === outputSampleRate) {
    return input;
  }

  const ratio = inputSampleRate / outputSampleRate;
  const newLength = Math.max(1, Math.floor(input.length / ratio));
  const result = new Float32Array(newLength);

  for (let i = 0; i < newLength; i += 1) {
    const srcIdx = i * ratio;
    const low = Math.floor(srcIdx);
    const high = Math.min(low + 1, input.length - 1);
    const frac = srcIdx - low;
    result[i] = input[low] * (1 - frac) + input[high] * frac;
  }

  return result;
}

export function float32ToPcm16(input: Float32Array): Int16Array {
  const output = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, input[i]));
    output[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return output;
}

export function computeRms(input: Float32Array): number {
  if (input.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < input.length; i += 1) {
    sum += input[i] * input[i];
  }
  return Math.min(1, Math.sqrt(sum / input.length) * 3.2);
}

export function pcm16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  if (typeof Buffer !== 'undefined' && typeof btoa === 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToPcm16Float32(base64: string): Float32Array {
  if (!base64) return new Float32Array(0);
  let bytes: Uint8Array;
  if (typeof Buffer !== 'undefined' && typeof atob === 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  } else {
    const binary = atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
  }

  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export function parseGeminiLiveMessage(raw: string): ParsedGeminiLiveMessage {
  const parsed: ParsedGeminiLiveMessage = {
    setupComplete: false,
    interrupted: false,
    turnComplete: false,
    audioChunks: [],
    toolCalls: [],
  };

  let msg: Record<string, unknown>;
  try {
    msg = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return parsed;
  }

  if (msg.setupComplete !== undefined) {
    parsed.setupComplete = true;
  }

  const serverContent = msg.serverContent as Record<string, unknown> | undefined;
  if (serverContent && typeof serverContent === 'object') {
    if (serverContent.interrupted === true) {
      parsed.interrupted = true;
    }
    if (serverContent.turnComplete === true) {
      parsed.turnComplete = true;
    }

    const inputTranscription = serverContent.inputTranscription as
      | { text?: unknown }
      | undefined;
    if (typeof inputTranscription?.text === 'string' && inputTranscription.text.trim()) {
      parsed.inputTranscript = inputTranscription.text;
    }

    const outputTranscription = serverContent.outputTranscription as
      | { text?: unknown }
      | undefined;
    if (typeof outputTranscription?.text === 'string' && outputTranscription.text.trim()) {
      parsed.outputTranscript = outputTranscription.text;
    }

    const modelTurn = serverContent.modelTurn as
      | { parts?: Array<{ inlineData?: { mimeType?: unknown; data?: unknown } }> }
      | undefined;
    if (Array.isArray(modelTurn?.parts)) {
      for (const part of modelTurn.parts) {
        const inlineData = part?.inlineData;
        if (
          inlineData &&
          typeof inlineData.mimeType === 'string' &&
          inlineData.mimeType.startsWith('audio/pcm') &&
          typeof inlineData.data === 'string' &&
          inlineData.data.length > 0
        ) {
          parsed.audioChunks.push(inlineData.data);
        }
      }
    }
  }

  const toolCall = msg.toolCall as
    | { functionCalls?: Array<{ id?: unknown; name?: unknown; args?: unknown }> }
    | undefined;
  if (Array.isArray(toolCall?.functionCalls)) {
    for (const fc of toolCall.functionCalls) {
      if (typeof fc?.name === 'string' && fc.name) {
        parsed.toolCalls.push({
          id: typeof fc.id === 'string' ? fc.id : `call-${Date.now()}`,
          name: fc.name,
          args:
            fc.args && typeof fc.args === 'object' && !Array.isArray(fc.args)
              ? (fc.args as Record<string, unknown>)
              : {},
        });
      }
    }
  }

  return parsed;
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

export class GeminiLiveAudioPlayer {
  private ctx: AudioContext | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private onSpeakingChange?: (speaking: boolean, level: number) => void;

  constructor(onSpeakingChange?: (speaking: boolean, level: number) => void) {
    this.onSpeakingChange = onSpeakingChange;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;
    this.ctx = new Ctor();
    return this.ctx;
  }

  async resume(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      await ctx.resume();
    }
  }

  enqueuePcm16Base64(base64: string): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const samples = base64ToPcm16Float32(base64);
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(1, samples.length, GEMINI_OUTPUT_SAMPLE_RATE);
    buffer.copyToChannel(new Float32Array(samples), 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, this.nextStartTime);
    this.nextStartTime = startAt + buffer.duration;

    const rms = computeRms(samples);
    this.activeSources.add(source);
    this.onSpeakingChange?.(true, rms);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.onSpeakingChange?.(false, 0);
      }
    };

    source.start(startAt);
  }

  clear(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources.clear();
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    } else {
      this.nextStartTime = 0;
    }
    this.onSpeakingChange?.(false, 0);
  }

  async close(): Promise<void> {
    this.clear();
    if (this.ctx) {
      try {
        await this.ctx.close();
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
    }
  }
}

export class GeminiLiveMicCapture {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private silenceGain: GainNode | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  async start(
    onAudioChunk: (base64Pcm16: string, rmsLevel: number) => void
  ): Promise<void> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      throw new Error('Microphone access is not available in this browser.');
    }

    const Ctor = getAudioContextConstructor();
    if (!Ctor) {
      throw new Error('Web Audio is not supported in this browser.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.stream = stream;

    const ctx = new Ctor();
    this.ctx = ctx;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const source = ctx.createMediaStreamSource(stream);
    this.source = source;

    const processor = ctx.createScriptProcessor(4096, 1, 1);
    this.processor = processor;

    const silenceGain = ctx.createGain();
    silenceGain.gain.value = 0;
    this.silenceGain = silenceGain;

    processor.onaudioprocess = (event) => {
      if (this.muted) {
        onAudioChunk('', 0);
        return;
      }
      const input = event.inputBuffer.getChannelData(0);
      const rms = computeRms(input);
      const downsampled = downsampleFloat32(input, ctx.sampleRate, GEMINI_INPUT_SAMPLE_RATE);
      const pcm16 = float32ToPcm16(downsampled);
      const base64 = pcm16ToBase64(pcm16);
      onAudioChunk(base64, rms);
    };

    source.connect(processor);
    processor.connect(silenceGain);
    silenceGain.connect(ctx.destination);
  }

  async stop(): Promise<void> {
    if (this.processor) {
      this.processor.onaudioprocess = null;
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.silenceGain) {
      this.silenceGain.disconnect();
      this.silenceGain = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.ctx) {
      try {
        await this.ctx.close();
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
    }
  }
}
