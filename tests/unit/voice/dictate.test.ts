import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Dictation, HearError, VoiceSecrets } from '@/core/voice';
import { encodePcm16Wav } from '@/core/voice/audio';
import { buildMultipartFile } from '@/core/voice/dictate';
import { isLoopbackBaseUrl, LocalWhisperHttpProvider as PlatformWhisper } from '@/platform/audio/localAsr';

function wav(seconds = 1): Uint8Array {
  return encodePcm16Wav(new Float32Array(Math.floor(16000 * seconds)));
}

function storage(key?: string) {
  const map = new Map<string, string>();
  if (key) map.set('deepseek-api-key', key);
  return {
    map,
    getSecret: (id: string) => map.get(id) ?? null,
    setSecret: (id: string, v: string) => { map.set(id, v); },
  };
}

describe('Dictation ASR', () => {
  afterEach(() => {
    setRequestUrlHandler(null);
    vi.restoreAllMocks();
  });

  it('lists local before cloud by default and never falls back local-only when local is unprepared', async () => {
    const local = { id: 'l1', isReady: vi.fn(() => true), transcribe: vi.fn(async () => '本地结果') };
    const d1 = new Dictation(new VoiceSecrets(storage('ds-key-1234')), { localProvider: local });
    expect(await d1.ways()).toEqual({ ways: ['local', 'cloud'] });

    local.isReady.mockReturnValue(false);
    const d2 = new Dictation(new VoiceSecrets(storage('ds-key-1234')), {
      localProvider: local,
      preferredWay: () => 'local',
      selectionMode: () => 'explicit',
    });
    expect(await d2.ways()).toEqual({ ways: [], lack: 'unprepared' });
    const cloudHandler = vi.fn();
    setRequestUrlHandler(cloudHandler);
    await expect(d2.text(wav(), 'local')).rejects.toMatchObject({ code: 'unprepared' });
    expect(cloudHandler).not.toHaveBeenCalled();
    expect(local.transcribe).not.toHaveBeenCalled();
  });

  it('never falls back from a failing local provider to cloud ASR', async () => {
    const local = { id: 'l1', isReady: () => true, transcribe: vi.fn(async () => { throw new Error('local crash'); }) };
    const d = new Dictation(new VoiceSecrets(storage('ds-key-1234')), { localProvider: local });
    const cloudHandler = vi.fn();
    setRequestUrlHandler(cloudHandler);
    await expect(d.text(wav(), 'local')).rejects.toMatchObject({ code: 'failed' });
    expect(cloudHandler).not.toHaveBeenCalled();
  });

  it('rejects oversized (>120s) or non-WAV audio before any upload', async () => {
    const handler = vi.fn();
    setRequestUrlHandler(handler);
    const d = new Dictation(new VoiceSecrets(storage('ds-key-1234')));
    await expect(d.text(new Uint8Array(44 + 16000 * 2 * 121), 'cloud')).rejects.toMatchObject({ code: 'too-long' });
    await expect(d.text(new Uint8Array(100), 'cloud')).rejects.toMatchObject({ code: 'bad-audio' });
    expect(handler).not.toHaveBeenCalled();
  });

  it('uploads 16kHz WAV multipart to DeepSeek via requestUrl with SecretStorage Bearer key and parses text', async () => {
    const seen: Record<string, unknown>[] = [];
    setRequestUrlHandler(async (req) => {
      seen.push(req as Record<string, unknown>);
      return { status: 200, headers: { 'content-type': 'application/json' }, arrayBuffer: abText(JSON.stringify({ text: '  加速度是速度的变化率  ' })), text: JSON.stringify({ text: '  加速度是速度的变化率  ' }), json: { text: '  加速度是速度的变化率  ' } };
    });
    const key = 'ds-asr-key-98765';
    const d = new Dictation(new VoiceSecrets(storage(key)));
    const audio = wav(2);
    const text = await d.text(audio, 'cloud', 'zh');
    expect(text).toBe('加速度是速度的变化率');
    expect(seen).toHaveLength(1);
    const req = seen[0]!;
    expect(req['url']).toBe('https://api.deepseek.com/v1/tools/asr');
    expect(req['throw']).toBe(false);
    expect((req['headers'] as Record<string, string>)['authorization']).toBe(`Bearer ${key}`);
    const rawBody = new Uint8Array(req['body'] as ArrayBuffer);
    expect(new TextDecoder().decode(rawBody.subarray(0, 300))).toContain('filename="speech.wav"');
    expect(rawBody.byteLength).toBeGreaterThan(audio.byteLength);
  });

  it('maps ASR HTTP and network problems to specific codes without leaking key', async () => {
    const key = 'ds-asr-secret-123';
    for (const [status, code] of [[401, 'no-account'], [402, 'no-balance'], [429, 'busy'], [400, 'bad-audio'], [500, 'failed']] as const) {
      setRequestUrlHandler(async () => ({ status, headers: {}, arrayBuffer: abText(key), text: key, json: {} }));
      const d = new Dictation(new VoiceSecrets(storage(key)));
      const err = await d.text(wav(), 'cloud').catch((e: unknown) => e) as HearError;
      expect(err).toBeInstanceOf(HearError);
      expect(err.code).toBe(code);
      expect(err.message).not.toContain(key);
    }
    setRequestUrlHandler(() => new Promise(() => undefined));
    const d = new Dictation(new VoiceSecrets(storage(key)), { timeoutMs: 40 });
    await expect(d.text(wav(), 'cloud')).rejects.toMatchObject({ code: 'timeout' });
  });

  it('supports cancellation of in-flight cloud ASR', async () => {
    setRequestUrlHandler(() => new Promise(() => undefined));
    const d = new Dictation(new VoiceSecrets(storage('ds-key-12345')));
    const controller = new AbortController();
    const p = d.text(wav(), 'cloud', 'zh', controller.signal);
    controller.abort();
    await expect(p).rejects.toMatchObject({ code: 'cancelled' });
  });

  it('local whisper HTTP provider enforces loopback-only URLs and uses multipart inference', async () => {
    expect(isLoopbackBaseUrl('http://127.0.0.1:8080')).toBe(true);
    expect(isLoopbackBaseUrl('https://whisper.example.com')).toBe(false);
    expect(() => new PlatformWhisper({ baseUrl: 'https://whisper.example.com' })).toThrow();
    expect(() => new PlatformWhisper({ baseUrl: 'http://192.168.1.20:8080' })).toThrow();

    const urls: string[] = [];
    const local = new PlatformWhisper({
      baseUrl: 'http://127.0.0.1:8080/',
      transport: async (req) => {
        urls.push(`${req.method} ${req.url}`);
        if (req.url.endsWith('/health')) return { status: 200, headers: {}, arrayBuffer: abText('ok'), text: 'ok', json: {} };
        return { status: 200, headers: { 'content-type': 'application/json' }, arrayBuffer: abText('{"text":"本机识别"}'), text: '{"text":"本机识别"}', json: { text: '本机识别' } };
      },
    });
    expect(await local.isReady()).toBe(true);
    expect(await local.transcribe(wav(), { language: 'zh' })).toBe('本机识别');
    expect(urls).toEqual(['GET http://127.0.0.1:8080/health', 'POST http://127.0.0.1:8080/inference']);
    const form = buildMultipartFile('file', 'a.wav', 'audio/wav', new Uint8Array([1, 2]), { language: 'zh' });
    expect(new TextDecoder().decode(form.body)).toContain('name="language"');
  });
});

function abText(s: string): ArrayBuffer {
  return new TextEncoder().encode(s).buffer as ArrayBuffer;
}
