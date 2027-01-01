import { encodePcm16Wav, isSpeechWav, MAX_AUDIO, MAX_SECONDS, mixAndResample, PCM_RATE } from '../../core/voice/audio';
import { type Clip, EarError, type OpenMic, type OpenMicHooks } from '../../core/voice/ear';
import { HearError } from '../../core/voice/errors';
import type { CaptureHandle } from '../../core/voice/voiceController';

export interface MediaRecorderLike {
  readonly state: string;
  readonly mimeType: string;
  ondataavailable: ((event: { readonly data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: ((event: unknown) => void) | null;
  start(timeslice?: number): void;
  stop(): void;
}

export interface AudioBufferLike {
  readonly numberOfChannels: number;
  readonly length: number;
  readonly sampleRate: number;
  getChannelData(channel: number): Float32Array;
}

export interface DecodeAudioContextLike {
  decodeAudioData(data: ArrayBuffer): Promise<AudioBufferLike>;
  close(): Promise<void>;
}

export interface AudioConversionDeps {
  readonly createContext?: () => DecodeAudioContextLike;
}

const MAX_RAW_BLOB = 32 * 1024 * 1024;

/** Decodes encoded audio (webm/ogg/mp4) to 16 kHz mono 16-bit WAV entirely in memory. Never writes files. */
export async function toSpeechWav(input: Uint8Array, deps: AudioConversionDeps = {}): Promise<Uint8Array> {
  if (isSpeechWav(input)) return input;
  if (input.byteLength === 0 || input.byteLength > MAX_RAW_BLOB) throw new HearError('bad-audio');
  const createContext = deps.createContext ?? defaultAudioContext;
  if (!createContext) throw new HearError('bad-audio', 'AudioContext unavailable for decoding');
  const ctx = createContext();
  try {
    const copy = input.slice();
    const decoded = await ctx.decodeAudioData(copy.buffer);
    const seconds = decoded.length / Math.max(1, decoded.sampleRate);
    if (seconds > MAX_SECONDS + 0.05) throw new HearError('too-long');
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
    const mono = mixAndResample(channels, decoded.sampleRate, PCM_RATE);
    const wav = encodePcm16Wav(mono, PCM_RATE);
    if (wav.byteLength > MAX_AUDIO) throw new HearError('too-long');
    return wav;
  } catch (error) {
    if (error instanceof HearError) throw error;
    throw new HearError('bad-audio');
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

function defaultAudioContext(): DecodeAudioContextLike {
  const Ctor = (window as { AudioContext?: new () => DecodeAudioContextLike }).AudioContext;
  if (!Ctor) throw new HearError('bad-audio');
  return new Ctor();
}

export function canRecordWithMediaRecorder(): boolean {
  const nav = (window as { navigator?: { mediaDevices?: { getUserMedia?: unknown } } }).navigator;
  const Ctor = (window as { MediaRecorder?: unknown }).MediaRecorder;
  return typeof nav?.mediaDevices?.getUserMedia === 'function' && typeof Ctor === 'function';
}

export type GetUserMediaFn = (constraints: MediaStreamConstraints) => Promise<MediaStream>;
export type CreateMediaRecorderFn = (stream: MediaStream, options?: { mimeType?: string }) => MediaRecorderLike;

export interface MediaRecorderBaseOptions {
  readonly getUserMedia?: GetUserMediaFn;
  readonly createRecorder?: CreateMediaRecorderFn;
  readonly mimeType?: string;
  readonly conversion?: AudioConversionDeps;
  readonly onOpen?: (() => void) | undefined;
}

export interface OpenMediaCaptureOptions extends MediaRecorderBaseOptions {
  readonly maxSeconds?: number | undefined;
  readonly signal?: AbortSignal | undefined;
  readonly onAutoStop?: (() => void) | undefined;
}

function resolveGetUserMedia(custom?: GetUserMediaFn): GetUserMediaFn {
  if (custom) return custom;
  return async (constraints) => {
    const nav = window.navigator;
    if (!nav?.mediaDevices?.getUserMedia) throw new Error('Microphone is not available on this platform');
    return nav.mediaDevices.getUserMedia(constraints);
  };
}

function resolveCreateRecorder(custom?: CreateMediaRecorderFn, preferredMime?: string): CreateMediaRecorderFn {
  if (custom) return (stream) => custom(stream, preferredMime ? { mimeType: preferredMime } : undefined);
  return (stream) => {
    const Ctor = (window as { MediaRecorder?: { new (s: MediaStream, o?: MediaRecorderOptions): MediaRecorder; isTypeSupported?: (type: string) => boolean } }).MediaRecorder;
    if (!Ctor) throw new Error('MediaRecorder is not supported');
    const pick = preferredMime && (Ctor.isTypeSupported ? Ctor.isTypeSupported(preferredMime) : true) ? preferredMime : pickMimeType(Ctor);
    return (pick ? new Ctor(stream, { mimeType: pick }) : new Ctor(stream)) as unknown as MediaRecorderLike;
  };
}

function micOpenTrouble(error: unknown): 'denied' | 'no-mic' | 'failed' {
  const name = (error as { name?: unknown } | null)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'NotReadableError' || name === 'OverconstrainedError') return 'no-mic';
  return 'failed';
}

function pickMimeType(Ctor: { isTypeSupported?: (type: string) => boolean }): string | undefined {
  for (const type of ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']) {
    if (!Ctor.isTypeSupported || Ctor.isTypeSupported(type)) return type;
  }
  return undefined;
}

export function blobToBytes(blob: Blob): Promise<Uint8Array> {
  const withMethod = blob as { arrayBuffer?: () => Promise<ArrayBuffer> };
  if (typeof withMethod.arrayBuffer === 'function') {
    return withMethod.arrayBuffer().then((buf) => new Uint8Array(buf));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new HearError('bad-audio'));
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(new Uint8Array(reader.result));
      else reject(new HearError('bad-audio'));
    };
    reader.readAsArrayBuffer(blob);
  });
}

async function flushRecorder(recorder: MediaRecorderLike, chunks: Blob[]): Promise<Uint8Array> {
  if (recorder.state !== 'inactive') {
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(finish, 5_000);
      recorder.onstop = finish;
      try {
        recorder.stop();
      } catch {
        finish();
      }
    });
  }
  recorder.ondataavailable = null;
  recorder.onstop = null;
  recorder.onerror = null;
  const parts = await Promise.all(chunks.map((chunk) => blobToBytes(chunk)));
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const merged = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    merged.set(part, at);
    at += part.byteLength;
  }
  return merged;
}

const AUDIO_CONSTRAINTS: MediaStreamConstraints = {
  audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
};

/**
 * Single-shot MediaRecorder capture for `VoiceRecordingController`.
 * `stop()` stops every mic track synchronously before encoding/converting; `cancel()` discards audio.
 */
export async function openMediaCapture(options: OpenMediaCaptureOptions = {}): Promise<CaptureHandle> {
  if (options.signal?.aborted) throw new HearError('cancelled');
  const stream = await resolveGetUserMedia(options.getUserMedia)(AUDIO_CONSTRAINTS);
  let recorder: MediaRecorderLike;
  try {
    recorder = resolveCreateRecorder(options.createRecorder, options.mimeType)(stream);
  } catch (error) {
    for (const track of stream.getTracks()) track.stop();
    throw error;
  }
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  try {
    recorder.start(1_000);
  } catch (error) {
    for (const track of stream.getTracks()) track.stop();
    throw error;
  }

  let cancelled = false;
  let stopPromise: Promise<Uint8Array> | undefined;
  const stopTracks = (): void => {
    for (const track of stream.getTracks()) {
      track.onended = null;
      track.stop();
    }
  };
  const timer = window.setTimeout(() => {
    options.onAutoStop?.();
    void handle.stop().catch(() => undefined);
  }, (options.maxSeconds ?? MAX_SECONDS) * 1_000);
  if (options.signal) {
    options.signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true });
  }

  const handle: CaptureHandle = {
    stop: () => {
      if (stopPromise) return stopPromise;
      if (cancelled) return Promise.reject(new HearError('cancelled'));
      window.clearTimeout(timer);
      stopTracks();
      stopPromise = flushRecorder(recorder, chunks).then(async (bytes) => {
        if (cancelled) throw new HearError('cancelled');
        return toSpeechWav(bytes, options.conversion);
      });
      return stopPromise;
    },
    cancel: async () => {
      if (cancelled) return;
      cancelled = true;
      window.clearTimeout(timer);
      stopTracks();
      recorder.ondataavailable = null;
      if (recorder.state !== 'inactive') {
        recorder.onstop = null;
        try {
          recorder.stop();
        } catch {
          // already stopped
        }
      }
      chunks.length = 0;
    },
  };
  if (options.signal?.aborted) {
    await handle.cancel();
    throw new HearError('cancelled');
  }
  return handle;
}

export interface OpenMediaEarMicOptions extends MediaRecorderBaseOptions {
  /** Longest single MediaRecorder segment before rotating to a fresh file. */
  readonly segmentMs?: number | undefined;
  readonly minSegmentMs?: number | undefined;
  readonly now?: (() => number) | undefined;
}

function monitorLevel(stream: MediaStream, onLevel: OpenMicHooks['onLevel']): () => void {
  let context: AudioContext | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let analyser: AnalyserNode | undefined;
  let timer: number | undefined;
  const close = (): void => {
    if (timer !== undefined) window.clearInterval(timer);
    source?.disconnect?.();
    analyser?.disconnect?.();
    void context?.close?.()?.catch(() => undefined);
  };
  try {
    if (!window.AudioContext) return () => undefined;
    context = new window.AudioContext();
    const meter = context.createAnalyser();
    analyser = meter;
    if (typeof meter.getFloatTimeDomainData !== 'function') return close;
    meter.fftSize = 2048;
    source = context.createMediaStreamSource(stream);
    source.connect(meter);
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    const samples = new Float32Array(meter.fftSize);
    timer = window.setInterval(() => {
      meter.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      const rms = Math.min(1, Math.sqrt(sum / samples.length));
      onLevel(rms, rms >= 0.02);
    }, 50);
    return close;
  } catch {
    // Level metering is optional on hosts with partial Web Audio support.
    close();
    return () => undefined;
  }
}

/**
 * Continuous `Ear` mic built on MediaRecorder segment rotation. All segments are complete files kept in memory;
 * `stop()` and `drop()` immediately call `track.stop()` on every track and close AudioContext resources.
 */
export function createMediaEarMic(options: OpenMediaEarMicOptions = {}): OpenMic {
  return async (tag: number, hooks: OpenMicHooks) => {
    let stream: MediaStream;
    try {
      stream = await resolveGetUserMedia(options.getUserMedia)(AUDIO_CONSTRAINTS);
    } catch (error) {
      throw new EarError(micOpenTrouble(error));
    }
    const now = options.now ?? Date.now;
    const segmentMs = options.segmentMs ?? 12_000;
    const minSegmentMs = options.minSegmentMs ?? 200;
    const createRec = resolveCreateRecorder(options.createRecorder, options.mimeType);

    interface Segment {
      readonly recorder: MediaRecorderLike;
      readonly chunks: Blob[];
      readonly tag: number;
      readonly startedAt: number;
    }
    let current: Segment | null = null;
    let currentTag = tag;
    let closed = false;
    let dropped = false;
    let segmentChain: Promise<void> = Promise.resolve();
    let interval: number | undefined;
    const stopMeter = monitorLevel(stream, hooks.onLevel);
    const release = (): void => {
      closed = true;
      if (interval !== undefined) window.clearInterval(interval);
      stopMeter();
      for (const track of stream.getTracks()) {
        track.onended = null;
        track.stop();
      }
    };

    const startSegment = (): void => {
      if (closed) return;
      try {
        const recorder = createRec(stream);
        const seg: Segment = { recorder, chunks: [], tag: currentTag, startedAt: now() };
        recorder.ondataavailable = (ev) => {
          if (!dropped && ev.data && ev.data.size > 0) seg.chunks.push(ev.data);
        };
        recorder.start(500);
        current = seg;
      } catch {
        current = null;
        release();
        hooks.onLost();
      }
    };

    const closeSegment = (seg: Segment, emit: boolean, enforceMin: boolean): Promise<void> => {
      return flushRecorder(seg.recorder, seg.chunks).then(async (buf) => {
        if (!emit || dropped || seg.chunks.length === 0) return;
        if (enforceMin && now() - seg.startedAt < minSegmentMs) return;
        if (buf.byteLength === 0 || dropped) return;
        const clip: Clip = { bytes: buf, rate: PCM_RATE, tag: seg.tag };
        hooks.onClip(clip);
      });
    };

    const rotate = (emit: boolean, enforceMin = true): void => {
      const seg = current;
      current = null;
      if (!seg) return;
      const job = segmentChain.then(() => closeSegment(seg, emit && !closed, enforceMin));
      segmentChain = job.catch(() => undefined);
      if (!closed) startSegment();
    };

    interval = window.setInterval(() => {
      if (closed || !current) return;
      if (now() - current.startedAt >= segmentMs) rotate(true, false);
    }, 250);
    startSegment();
    return {
      mark: (nextTag) => {
        if (closed || nextTag === currentTag) return;
        currentTag = nextTag;
        rotate(true, false);
      },
      stop: async () => {
        if (closed) {
          await segmentChain;
          return;
        }
        release();
        const seg = current;
        current = null;
        if (seg) await closeSegment(seg, !dropped, true);
        await segmentChain;
      },
      drop: () => {
        if (closed) {
          dropped = true;
          return;
        }
        dropped = true;
        release();
        const seg = current;
        current = null;
        if (seg) {
          seg.recorder.ondataavailable = null;
          seg.recorder.onstop = null;
          try {
            if (seg.recorder.state !== 'inactive') seg.recorder.stop();
          } catch {
            // already stopped
          }
        }
        segmentChain = Promise.resolve();
      },
    };
  };
}
