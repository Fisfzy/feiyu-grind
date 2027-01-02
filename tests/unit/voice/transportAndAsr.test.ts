import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { encodePcm16Wav } from '@/core/voice/audio';
import { VoiceSuite } from '@/core/voice/suite';
import { requestUrlTransport } from '@/core/voice/transport';
import { createMediaEarMic } from '@/platform/audio/recorder';

afterEach(() => {
  setRequestUrlHandler(null);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('voice transport and local ASR', () => {
  it.each(['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/pcm', 'application/zip'])('does not parse a %s response as JSON', async (type) => {
    const arrayBuffer = new Uint8Array([255, 254, 0, 1]).buffer;
    const parse = vi.fn(() => { throw new SyntaxError('binary'); });
    setRequestUrlHandler(async () => ({
      status: 200, headers: { 'content-type': type }, arrayBuffer, text: '',
      get json() { return parse(); },
    }));
    const response = await requestUrlTransport({ url: 'https://example.org/audio', timeoutMs: 1000 });
    expect(response.arrayBuffer).toBe(arrayBuffer);
    expect(parse).not.toHaveBeenCalled();
    expect(response.json).toBeUndefined();
  });

  it('hoists mixed-case Content-Type out of headers and handles throwing res.text getters', async () => {
    let seenInit: Record<string, unknown> | undefined;
    const bytes = new Uint8Array([0x52, 0x49, 0x46, 0x46]).buffer;
    setRequestUrlHandler(async (req) => {
      seenInit = req as unknown as Record<string, unknown>;
      return {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' },
        arrayBuffer: bytes,
        get text() { throw new Error('binary text getter'); },
        get json() { throw new SyntaxError('binary json'); },
      };
    });
    const response = await requestUrlTransport({
      url: 'https://example.org/tts',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer x' },
      body: '{"input":"hi"}',
      timeoutMs: 1000,
    });
    expect(seenInit?.contentType).toBe('application/json');
    expect((seenInit?.headers as Record<string, string>)['Content-Type']).toBeUndefined();
    expect((seenInit?.headers as Record<string, string>).Authorization).toBe('Bearer x');
    expect(response.arrayBuffer).toBe(bytes);
    expect(response.text).toBe('RIFF');
  });

  it('uses the injected local provider when the user selects use-local', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'voice-local-'));
    const transcribe = vi.fn(async () => 'local transcript');
    const transport = vi.fn();
    const suite = new VoiceSuite({
      appSupportDir: dir, vaultBaseDir: join(dir, 'vault'), secretStorage: undefined, transport,
      localAsrProvider: { id: 'local', isReady: () => true, transcribe },
    });
    try {
      await suite.load();
      await suite.updatePrefs({ hearWay: 'local', hearWayExplicit: true });
      expect((await suite.dictation.ways()).ways).toEqual(['local']);
      expect(await suite.dictation.text(encodePcm16Wav(new Float32Array(16_000)), 'local')).toBe('local transcript');
      expect(transcribe).toHaveBeenCalledOnce();
      expect(transport).not.toHaveBeenCalled();
    } finally {
      suite.dispose();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('keeps recording with a partial Web Audio implementation and releases its context', async () => {
    vi.useFakeTimers();
    const close = vi.fn(async () => undefined);
    const start = vi.fn();
    vi.stubGlobal('AudioContext', class { close = close; });
    const open = createMediaEarMic({
      getUserMedia: async () => ({ getTracks: () => [] }) as unknown as MediaStream,
      createRecorder: () => ({
        state: 'inactive', mimeType: 'audio/webm', ondataavailable: null, onstop: null, onerror: null,
        start, stop: vi.fn(),
      }),
    });
    const mic = await open(1, { onLevel: vi.fn(), onClip: vi.fn(), onLost: vi.fn() });
    expect(start).toHaveBeenCalledOnce();
    await mic.stop();
    expect(close).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['stop', 'drop'] as const)('reports RMS and releases the meter on %s', async (end) => {
    vi.useFakeTimers();
    const disconnect = vi.fn();
    const close = vi.fn(async () => undefined);
    const onLevel = vi.fn();
    vi.stubGlobal('AudioContext', class {
      createAnalyser() {
        return { disconnect, getFloatTimeDomainData: (data: Float32Array) => data.fill(0.5) };
      }
      createMediaStreamSource() { return { connect: vi.fn(), disconnect }; }
      close = close;
    });
    const open = createMediaEarMic({
      getUserMedia: async () => ({ getTracks: () => [] }) as unknown as MediaStream,
      createRecorder: () => ({
        state: 'inactive', mimeType: 'audio/webm', ondataavailable: null, onstop: null, onerror: null,
        start: vi.fn(), stop: vi.fn(),
      }),
    });
    const mic = await open(1, { onLevel, onClip: vi.fn(), onLost: vi.fn() });
    await vi.advanceTimersByTimeAsync(100);
    expect(onLevel).toHaveBeenCalledWith(0.5, true);
    await mic[end]();
    const count = onLevel.mock.calls.length;
    await vi.advanceTimersByTimeAsync(500);
    expect(onLevel).toHaveBeenCalledTimes(count);
    expect(disconnect).toHaveBeenCalledTimes(2);
    expect(close).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});
