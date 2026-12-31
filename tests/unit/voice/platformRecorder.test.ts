import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GrindError } from '@/contracts/errors';
import type { CourseId } from '@/contracts/ids';
import { encodePcm16Wav, isSpeechWav } from '@/core/voice/audio';
import { Dictation } from '@/core/voice/dictate';
import { VoiceSecrets } from '@/core/voice/keys';
import { VoiceRecordingController } from '@/core/voice/voiceController';
import {
  createMediaEarMic,
  type MediaRecorderLike,
  openMediaCapture,
  toSpeechWav,
} from '@/platform/audio/recorder';

function wavBytes(seconds = 1): Uint8Array {
  return encodePcm16Wav(new Float32Array(16000 * seconds));
}

function ab(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

class FakeTrack {
  onended: (() => void) | null = null;
  stop = vi.fn(() => { (this as { state: string }).state = 'ended'; });
  state = 'live';
}

class FakeStream {
  readonly tracks: FakeTrack[];
  constructor(n = 2) { this.tracks = Array.from({ length: n }, () => new FakeTrack()); }
  getTracks(): FakeTrack[] { return this.tracks; }
}

class FakeMediaRecorder implements MediaRecorderLike {
  static instances: FakeMediaRecorder[] = [];
  state = 'inactive';
  mimeType: string;
  ondataavailable: ((event: { readonly data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  started = false;

  constructor(readonly stream: FakeStream, mime = 'audio/webm') {
    this.mimeType = mime;
    FakeMediaRecorder.instances.push(this);
  }
  start(): void { this.state = 'recording'; this.started = true; }
  emit(bytes: Uint8Array): void {
    const b = Object.assign(new Blob([ab(bytes)], { type: this.mimeType }), { arrayBuffer: async () => ab(bytes) });
    this.ondataavailable?.({ data: b });
  }
  stop(): void { this.state = 'inactive'; this.onstop?.(); }
}

function setupMedia(options: { getUserMediaImpl?: () => Promise<FakeStream> } = {}) {
  FakeMediaRecorder.instances = [];
  const stream = new FakeStream(2);
  const getUserMedia = vi.fn(options.getUserMediaImpl ?? (async () => stream));
  const createRecorder = vi.fn((s: MediaStream) => new FakeMediaRecorder(s as unknown as FakeStream));
  return { stream, getUserMedia, createRecorder };
}

describe('MediaRecorder capture and WAV conversion', () => {
  afterEach(() => {
    setRequestUrlHandler(null);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opens mic only on explicit call, stops every track synchronously on stop and returns 16kHz WAV in memory', async () => {
    const { stream, getUserMedia, createRecorder } = setupMedia();
    expect(getUserMedia).not.toHaveBeenCalled();
    const handle = await openMediaCapture({
      getUserMedia: getUserMedia as never,
      createRecorder,
    });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    FakeMediaRecorder.instances[0]!.emit(wavBytes(1));
    const stopping = handle.stop();
    // track.stop() must happen synchronously, before encoding/transcribing finishes
    for (const track of stream.tracks) expect(track.stop).toHaveBeenCalledTimes(1);
    const wav = await stopping;
    expect(isSpeechWav(wav)).toBe(true);
    expect(await handle.stop()).toBe(wav);
  });

  it('toSpeechWav downmixes multi-channel audio and resamples to 16kHz mono PCM and closes AudioContext', async () => {
    const stereoLeft = new Float32Array(48_000).fill(0.5);
    const stereoRight = new Float32Array(48_000).fill(-0.5);
    const close = vi.fn(async () => undefined);
    const decodeAudioData = vi.fn(async () => ({
      numberOfChannels: 2, length: 48_000, sampleRate: 48_000,
      getChannelData: (ch: number) => (ch === 0 ? stereoLeft : stereoRight),
    }));
    const wav = await toSpeechWav(new Uint8Array(64).fill(7), { createContext: () => ({ decodeAudioData, close }) });
    expect(isSpeechWav(wav)).toBe(true);
    expect(wav.byteLength).toBe(44 + 16_000 * 2);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('rejects decoded recordings over 120 seconds before upload and closes context', async () => {
    const close = vi.fn(async () => undefined);
    const err = await toSpeechWav(new Uint8Array(64), {
      createContext: () => ({
        close,
        decodeAudioData: async () => ({ numberOfChannels: 1, length: 16_000 * 121, sampleRate: 16_000, getChannelData: () => new Float32Array(4) }),
      }),
    }).catch((e: unknown) => e) as { code: string };
    expect(err.code).toBe('too-long');
    expect(close).toHaveBeenCalled();
  });

  it('cancel stops tracks immediately and discards captured audio; maxSeconds timer auto-stops', async () => {
    vi.useFakeTimers();
    const { stream, getUserMedia, createRecorder } = setupMedia();
    const onAutoStop = vi.fn();
    const handle = await openMediaCapture({ getUserMedia: getUserMedia as never, createRecorder, maxSeconds: 120, onAutoStop });
    FakeMediaRecorder.instances[0]!.emit(wavBytes(1));
    await handle.cancel();
    for (const t of stream.tracks) expect(t.stop).toHaveBeenCalledTimes(1);
    await expect(handle.stop()).rejects.toMatchObject({ code: 'cancelled' });

    const second = await openMediaCapture({ getUserMedia: getUserMedia as never, createRecorder, maxSeconds: 120, onAutoStop });
    FakeMediaRecorder.instances.at(-1)!.emit(wavBytes(1));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(onAutoStop).toHaveBeenCalledTimes(1);
    expect(isSpeechWav(await second.stop())).toBe(true);
  });

  it('continuous MediaRecorder ear mic emits complete segment Clips by tag and delivers final segment before stop resolves', async () => {
    const { stream, getUserMedia, createRecorder } = setupMedia();
    const clips: { tag: number; size: number }[] = [];
    const openMic = createMediaEarMic({ getUserMedia: getUserMedia as never, createRecorder, segmentMs: 60_000, minSegmentMs: 0 });
    const mic = await openMic(0, { onLevel: () => undefined, onClip: (c) => clips.push({ tag: c.tag, size: c.bytes.byteLength }), onLost: () => undefined });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    FakeMediaRecorder.instances[0]!.emit(wavBytes(1));
    mic.mark(7);
    await vi.waitFor(() => expect(clips).toHaveLength(1));
    expect(clips[0]!.tag).toBe(0);
    FakeMediaRecorder.instances.at(-1)!.emit(wavBytes(1));
    const stopping = mic.stop();
    for (const t of stream.tracks) expect(t.stop).toHaveBeenCalledTimes(1);
    await stopping;
    expect(clips.map((c) => c.tag)).toEqual([0, 7]);

    // drop discards audio immediately
    const before = clips.length;
    const mic2 = await openMic(3, { onLevel: () => undefined, onClip: () => { throw new Error('must not emit after drop'); }, onLost: () => undefined });
    mic2.drop();
    expect(clips.length).toBe(before);
  });
});

describe('VoiceRecordingController (VoiceDomainController contract)', () => {
  const COURSE = 'courseVoice' as CourseId;

  afterEach(() => {
    setRequestUrlHandler(null);
    vi.restoreAllMocks();
  });

  function makeController(overrides: { key?: string; getUserMediaImpl?: () => Promise<FakeStream>; preferredWay?: 'local' | 'cloud' } = {}) {
    const { stream, getUserMedia, createRecorder } = setupMedia(overrides.getUserMediaImpl ? { getUserMediaImpl: overrides.getUserMediaImpl } : {});
    const map = new Map<string, string>();
    if (overrides.key) map.set('deepseek-api-key', overrides.key);
    const secrets = new VoiceSecrets({ getSecret: (id) => map.get(id) ?? null, setSecret: (id, v) => map.set(id, v) });
    const dictation = new Dictation(secrets);
    const controller = new VoiceRecordingController({
      openCapture: (opts) => openMediaCapture({ ...opts, getUserMedia: getUserMedia as never, createRecorder }),
      dictation,
      ...(overrides.preferredWay ? { preferredWay: () => overrides.preferredWay } : {}),
    });
    return { controller, stream, getUserMedia };
  }

  it('start/stop returns transcribed text without audioPath and never writes sound to disk', async () => {
    let asrCalls = 0;
    let bodyBytes = 0;
    setRequestUrlHandler(async (req) => {
      asrCalls += 1;
      bodyBytes = ((req as { body?: ArrayBuffer }).body?.byteLength) ?? 0;
      return { status: 200, headers: {}, arrayBuffer: new ArrayBuffer(0), text: '{"text":" 这是费曼复述原话 "}', json: { text: ' 这是费曼复述原话 ' } };
    });
    const { controller, getUserMedia } = makeController({ key: 'ds-rec-key-1234' });
    expect(getUserMedia).not.toHaveBeenCalled();
    const { recordingId } = await controller.startRecording(COURSE, 'l1');
    FakeMediaRecorder.instances[0]!.emit(wavBytes(1));
    const result = await controller.stopRecording(recordingId);
    expect(result).toEqual({ text: '这是费曼复述原话' });
    expect('audioPath' in result).toBe(false);
    expect(asrCalls).toBe(1);
    expect(bodyBytes).toBeGreaterThan(44);
    expect(controller.activeCount).toBe(0);
  });

  it('cancelRecording stops mic immediately and prevents any upload', async () => {
    const handler = vi.fn();
    setRequestUrlHandler(handler);
    const { controller, stream } = makeController({ key: 'ds-rec-key-1234' });
    const { recordingId } = await controller.startRecording(COURSE);
    FakeMediaRecorder.instances[0]!.emit(wavBytes(1));
    await controller.cancelRecording(recordingId);
    for (const t of stream.tracks) expect(t.stop).toHaveBeenCalled();
    await expect(controller.stopRecording(recordingId)).rejects.toMatchObject({ code: 'not_found' });
    expect(handler).not.toHaveBeenCalled();
  });

  it('cancel during in-flight ASR rejects with cancelled and cleans up session', async () => {
    setRequestUrlHandler(() => new Promise(() => undefined));
    const { controller } = makeController({ key: 'ds-rec-key-1234' });
    const { recordingId } = await controller.startRecording(COURSE);
    FakeMediaRecorder.instances[0]!.emit(wavBytes(1));
    const stopping = controller.stopRecording(recordingId);
    stopping.catch(() => undefined);
    await new Promise((r) => window.setTimeout(r, 20));
    await controller.cancelRecording(recordingId);
    await expect(stopping).rejects.toMatchObject({ code: 'cancelled' });
    expect(controller.activeCount).toBe(0);
  });

  it('maps mic permission denial and missing device to clear GrindError codes', async () => {
    const denied = makeController({ getUserMediaImpl: async () => { throw Object.assign(new Error('denied'), { name: 'NotAllowedError' }); } });
    const e1 = await denied.controller.startRecording(COURSE).catch((e: unknown) => e);
    expect(GrindError.is(e1) && e1.code).toBe('permission_denied');
    expect(denied.getUserMedia).toHaveBeenCalledTimes(1);

    const missing = makeController({ getUserMediaImpl: async () => { throw Object.assign(new Error('none'), { name: 'NotFoundError' }); } });
    const e2 = await missing.controller.startRecording(COURSE).catch((e: unknown) => e);
    expect(GrindError.is(e2) && e2.code).toBe('service_unavailable');
  });

  it('rejects >120s recordings without uploading and refuses cloud when no key is configured (text fallback)', async () => {
    let uploads = 0;
    setRequestUrlHandler(async () => { uploads += 1; return { status: 200, headers: {}, arrayBuffer: new ArrayBuffer(0), text: '{}', json: { text: 'x' } }; });
    const longRec = makeController({ key: 'ds-rec-key-1234' });
    const { recordingId } = await longRec.controller.startRecording(COURSE);
    FakeMediaRecorder.instances[0]!.emit(wavBytes(121));
    await expect(longRec.controller.stopRecording(recordingId)).rejects.toMatchObject({ code: 'validation' });
    expect(uploads).toBe(0);

    const noKey = makeController();
    const { recordingId: r2 } = await noKey.controller.startRecording(COURSE);
    FakeMediaRecorder.instances.at(-1)!.emit(wavBytes(1));
    await expect(noKey.controller.stopRecording(r2)).rejects.toMatchObject({ code: 'unsupported_capability' });
    expect(uploads).toBe(0);
  });

  it('starting a new recording cancels previous mic and dispose cleans all active captures', async () => {
    setRequestUrlHandler(async () => ({ status: 200, headers: {}, arrayBuffer: new ArrayBuffer(0), text: '{"text":"ok"}', json: { text: 'ok' } }));
    const { controller } = makeController({ key: 'ds-rec-key-1234' });
    const first = await controller.startRecording(COURSE);
    const firstTracks = FakeMediaRecorder.instances[0]!.stream.tracks;
    const second = await controller.startRecording(COURSE);
    expect(controller.activeCount).toBe(1);
    for (const t of firstTracks) expect(t.stop).toHaveBeenCalled();
    await controller.dispose();
    expect(controller.activeCount).toBe(0);
    await expect(controller.startRecording(COURSE)).rejects.toMatchObject({ code: 'cancelled' });
    await controller.cancelRecording(first.recordingId);
    await controller.cancelRecording(second.recordingId);
  });
});
