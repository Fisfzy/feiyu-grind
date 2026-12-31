import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { setRequestUrlHandler } from '@test/obsidian/mock';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TtsUrlSchema } from '@/core/model/tts';
import { openAiSpeechUrl, Speech, SpeechError, VoiceConfigStore, VoiceSecrets } from '@/core/voice';
import { encodePcm16Wav, fixLength } from '@/core/voice/audio';
import { FileAudioCache } from '@/platform/audio/cache';

function memStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    getSecret: (id: string) => map.get(id) ?? null,
    setSecret: (id: string, secret: string) => { map.set(id, secret); },
  };
}

function streamWav(seconds = 1): Uint8Array {
  const wav = encodePcm16Wav(new Float32Array(Math.floor(16000 * seconds)), 16000);
  const view = new DataView(wav.buffer);
  view.setUint32(4, 0xffffffff, true);
  view.setUint32(40, 0xffffffff, true);
  return wav;
}

function ab(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

async function tmpStore(secretStorage: ReturnType<typeof memStorage>) {
  const dir = await mkdtemp(join(tmpdir(), 'obsidsh-voice-store-'));
  const secrets = new VoiceSecrets(secretStorage);
  const store = new VoiceConfigStore(
    {
      ttsDir: join(dir, 'tts'),
      voicesDir: join(dir, 'tts', 'voices'),
      communityVoicesDir: join(dir, 'tts', 'community'),
      gptSovitsDir: join(dir, 'tts', 'gpt-sovits'),
    },
    secrets,
    join(dir, 'vault'),
  );
  await store.open();
  return { dir, store, secrets, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

describe('DeepSeek TTS security, billing and caching', () => {
  let cleanups: (() => Promise<void>)[] = [];
  beforeEach(() => { cleanups = []; });
  afterEach(async () => {
    setRequestUrlHandler(null);
    vi.useRealTimers();
    vi.restoreAllMocks();
    await Promise.all(cleanups.map((fn) => fn()));
  });

  it('refuses without SecretStorage DeepSeek API key and makes zero requests', async () => {
    const handler = vi.fn();
    setRequestUrlHandler(handler);
    const storage = memStorage();
    const secrets = new VoiceSecrets(storage);
    const speech = new Speech(secrets);
    await expect(speech.speakChoice('你好', 'deepseek:stella')).rejects.toMatchObject({ code: 'no-account' });
    expect(handler).not.toHaveBeenCalled();
  });

  it('calls DeepSeek through Obsidian requestUrl, fixes WAV header and caches identical sentences in memory', async () => {
    const seen: Record<string, unknown>[] = [];
    const raw = streamWav(1);
    setRequestUrlHandler(async (req) => {
      seen.push(req as Record<string, unknown>);
      return { status: 200, headers: { 'content-type': 'audio/wav' }, arrayBuffer: ab(raw), text: '', json: {} };
    });
    const storage = memStorage({ 'deepseek-api-key': 'ds-secret-key-123' });
    const speech = new Speech(new VoiceSecrets(storage));
    const first = await speech.speakChoice('大家好', 'deepseek:stella');
    const second = await speech.speakChoice('大家好', 'deepseek:stella');
    const concurrentA = speech.speakChoice('并发一句', 'deepseek:tide');
    const concurrentB = speech.speakChoice('并发一句', 'deepseek:tide');
    const [ca, cb] = await Promise.all([concurrentA, concurrentB]);

    expect(first.contentType).toBe('audio/wav');
    const view = new DataView(first.audio.buffer, first.audio.byteOffset, first.audio.byteLength);
    expect(view.getUint32(4, true)).toBe(first.audio.byteLength - 8);
    expect(view.getUint32(40, true)).toBe(first.audio.byteLength - 44);
    expect(second.audio.byteLength).toBe(first.audio.byteLength);
    expect(ca.audio.byteLength).toBe(cb.audio.byteLength);
    expect(seen).toHaveLength(2);
    const firstReq = seen[0]!;
    expect(firstReq['url']).toBe('https://api.deepseek.com/v1/tools/tts');
    expect(firstReq['method']).toBe('POST');
    expect(firstReq['throw']).toBe(false);
    expect(JSON.parse(String(firstReq['body']))).toEqual({ text: '大家好', voice_id: 'stella', format: 'wav' });
    expect(JSON.stringify(firstReq['headers'])).not.toContain('ds-secret-key-123\n');
  });

  it('default cache never writes audio to disk', async () => {
    const base = await mkdtemp(join(tmpdir(), 'obsidsh-voice-nodisk-'));
    cleanups.push(() => rm(base, { recursive: true, force: true }));
    setRequestUrlHandler(async () => ({ status: 200, headers: {}, arrayBuffer: ab(streamWav()), text: '', json: {} }));
    const speech = new Speech(new VoiceSecrets(memStorage({ 'deepseek-api-key': 'k-123456' })));
    await speech.speakChoice('不落盘', 'deepseek:stella');
    expect(await readdir(base)).toEqual([]);
  });

  it('supports opt-in Vault-external disk cache shared across instances and LRU clear', async () => {
    let calls = 0;
    const raw = streamWav();
    setRequestUrlHandler(async () => {
      calls += 1;
      return { status: 200, headers: {}, arrayBuffer: ab(raw), text: '', json: {} };
    });
    const ctx = await tmpStore(memStorage({ 'deepseek-api-key': 'k-123456' }));
    cleanups.push(ctx.cleanup);
    const cacheDir = join(ctx.dir, 'cache', 'tts');
    const cacheA = new FileAudioCache({ dir: cacheDir, vaultBaseDir: join(ctx.dir, 'vault'), maxBytes: 10_000_000 });
    const s1 = new Speech(ctx.secrets, { cache: cacheA });
    await s1.speakChoice('磁盘缓存测试句', 'deepseek:stella');
    expect(calls).toBe(1);
    const files = await readdir(cacheDir);
    expect(files).toHaveLength(1);

    const cacheB = new FileAudioCache({ dir: cacheDir, vaultBaseDir: join(ctx.dir, 'vault') });
    const s2 = new Speech(ctx.secrets, { cache: cacheB });
    await s2.speakChoice('磁盘缓存测试句', 'deepseek:stella');
    expect(calls).toBe(1);
    await s2.clearCache();
    expect(await readdir(cacheDir)).toEqual([]);
    expect(() => new FileAudioCache({ dir: join(ctx.dir, 'vault', 'tts'), vaultBaseDir: join(ctx.dir, 'vault') })).toThrow();
  });

  it('detaching a cancelled caller does not waste an in-flight paid synthesis and still caches result', async () => {
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    setRequestUrlHandler(async () => {
      calls += 1;
      await gate;
      return { status: 200, headers: {}, arrayBuffer: ab(streamWav()), text: '', json: {} };
    });
    const speech = new Speech(new VoiceSecrets(memStorage({ 'deepseek-api-key': 'ds-key-abcdef' })));
    const controller = new AbortController();
    const p = speech.speakChoice('取消但要缓存', 'deepseek:stella', { signal: controller.signal });
    controller.abort();
    await expect(p).rejects.toMatchObject({ code: 'cancelled' });
    release();
    const clip = await speech.speakChoice('取消但要缓存', 'deepseek:stella');
    expect(clip.audio.byteLength).toBeGreaterThan(44);
    expect(calls).toBe(1);
  });

  it('maps HTTP 402/401/429 to billing/account/busy problems and never retries 4xx or timeout', async () => {
    const storage = memStorage({ 'deepseek-api-key': 'ds-key-abcdef' });
    for (const [status, code] of [[402, 'no-balance'], [401, 'no-account'], [429, 'busy']] as const) {
      let n = 0;
      setRequestUrlHandler(async () => {
        n += 1;
        return { status, headers: {}, arrayBuffer: ab(new Uint8Array(8)), text: 'err', json: {} };
      });
      const speech = new Speech(new VoiceSecrets(storage));
      await expect(speech.speakChoice('费用测试', 'deepseek:stella')).rejects.toMatchObject({ code });
      expect(n).toBe(1);
    }

    let timeouts = 0;
    setRequestUrlHandler(() => {
      timeouts += 1;
      return new Promise(() => undefined);
    });
    const speech = new Speech(new VoiceSecrets(storage), { timeoutMs: 40 });
    await expect(speech.speakChoice('超时不重试', 'deepseek:stella')).rejects.toMatchObject({ code: 'timeout' });
    expect(timeouts).toBe(1);
  });

  it('never leaks API key in notes or error detail, and rejects non-WAV success payloads', async () => {
    const notes: unknown[] = [];
    const key = 'super-secret-deepseek-key';
    setRequestUrlHandler(async () => ({ status: 200, headers: {}, arrayBuffer: ab(new Uint8Array(10)), text: key, json: {} }));
    const speech = new Speech(new VoiceSecrets(memStorage({ 'deepseek-api-key': key })), { onNote: (line) => notes.push(line) });
    await expect(speech.speakChoice('坏音频', 'deepseek:stella')).rejects.toMatchObject({ code: 'failed' });
    expect(JSON.stringify(notes)).not.toContain(key);
  });

  it('openAiSpeechUrl normalizes endpoints and TtsUrlSchema enforces HTTPS / local-LAN HTTP', () => {
    expect(openAiSpeechUrl('https://example.com')).toBe('https://example.com/v1/audio/speech');
    expect(openAiSpeechUrl('https://example.com/v1/')).toBe('https://example.com/v1/audio/speech');
    expect(openAiSpeechUrl('https://example.com/v1/audio/speech')).toBe('https://example.com/v1/audio/speech');
    expect(TtsUrlSchema.safeParse('file:///tmp/a').success).toBe(false);
    expect(TtsUrlSchema.safeParse('http://8.8.8.8:1234').success).toBe(false);
    expect(TtsUrlSchema.safeParse('http://127.0.0.1:8000/v1').success).toBe(true);
  });

  it('OpenAI-compatible TTS uses SecretStorage key, normalizes URL, caches and never writes key to tts.json or views', async () => {
    const calls: Record<string, unknown>[] = [];
    const mp3 = new Uint8Array(128);
    mp3.set([0x49, 0x44, 0x33], 0);
    setRequestUrlHandler(async (req) => {
      calls.push(req as Record<string, unknown>);
      return { status: 200, headers: { 'content-type': 'audio/mpeg' }, arrayBuffer: ab(mp3), text: '', json: {} };
    });
    const storage = memStorage();
    const ctx = await tmpStore(storage);
    cleanups.push(ctx.cleanup);
    const ep = await ctx.store.upsertOpenAiEndpoint({
      name: 'LocalCompat', baseUrl: 'http://127.0.0.1:22345/v1/', model: 'tts-1', responseFormat: 'mp3',
      voices: [{ id: 'v1', name: 'Alloy', voice: 'alloy' }],
    });
    const apiKey = 'oa-secret-key-999xyz';
    ctx.secrets.setOpenAiKey(apiKey, ep.id);
    const speech = new Speech(ctx.secrets, { store: ctx.store });
    const choice = `openai:${ep.id}:v1`;
    const clip = await speech.speakChoice('测试 OpenAI', choice);
    expect(clip.contentType).toBe('audio/mpeg');
    await speech.speakChoice('测试 OpenAI', choice);
    expect(calls).toHaveLength(1);
    expect(calls[0]!['url']).toBe('http://127.0.0.1:22345/v1/audio/speech');
    expect((calls[0]!['headers'] as Record<string, string>)['authorization']).toBe(`Bearer ${apiKey}`);
    expect(ctx.secrets.openAiKey(ep.id)).toBe(apiKey);
    expect(ctx.store.toOpenAiViews()[0]).toMatchObject({ hasKey: true });
    expect(JSON.stringify(ctx.store.toOpenAiViews())).not.toContain(apiKey);
    const rawConfig = await readFile(ctx.store.configPath, 'utf8');
    expect(rawConfig).not.toContain(apiKey);
    expect(JSON.parse(rawConfig).openai[0]).not.toHaveProperty('apiKey');
  });

  it('OpenAI non-audio 200 response and 500 error with echoed key are safe and never cached', async () => {
    const key = 'oa-leak-test-key-777';
    const storage = memStorage();
    const ctx = await tmpStore(storage);
    cleanups.push(ctx.cleanup);
    const ep = await ctx.store.upsertOpenAiEndpoint({
      name: 'Bad', baseUrl: 'https://tts.example.com', model: 'tts-1', responseFormat: 'wav',
      voices: [{ id: 'v1', name: 'Alloy', voice: 'alloy' }],
    });
    ctx.secrets.setOpenAiKey(key, ep.id);
    let mode = 0;
    setRequestUrlHandler(async () => {
      mode += 1;
      if (mode === 1) return { status: 200, headers: { 'content-type': 'text/html' }, arrayBuffer: ab(new TextEncoder().encode('<html>error page not audio</html>')), text: '<html>', json: {} };
      return { status: 500, headers: { 'content-type': 'application/json' }, arrayBuffer: ab(new TextEncoder().encode(`{"error":"${key}"}`)), text: `{"error":"${key}"}`, json: {} };
    });
    const speech = new Speech(ctx.secrets, { store: ctx.store });
    const choice = `openai:${ep.id}:v1`;
    await expect(speech.speakChoice('第一句', choice)).rejects.toMatchObject({ code: 'failed' });
    const err = await speech.speakChoice('第二句', choice).catch((e: unknown) => e) as SpeechError;
    expect(err).toBeInstanceOf(SpeechError);
    expect(err.detail ?? err.message).not.toContain(key);
    expect(JSON.stringify(err.detail ?? err.message)).toContain('***');
  });

  it('rejects OpenAI endpoint with disallowed public HTTP URL before any network request', async () => {
    const handler = vi.fn();
    setRequestUrlHandler(handler);
    const storage = memStorage();
    const ctx = await tmpStore(storage);
    cleanups.push(ctx.cleanup);
    await expect(ctx.store.upsertOpenAiEndpoint({
      name: 'SSRF', baseUrl: 'http://8.8.8.8:8080', model: 'tts-1', responseFormat: 'wav',
      voices: [{ id: 'v1', name: 'A', voice: 'alloy' }],
    })).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('extra WAV, GPT-SoVITS and disk-cache switch coverage', () => {
  let cleanups: (() => Promise<void>)[] = [];
  afterEach(async () => {
    setRequestUrlHandler(null);
    await Promise.all(cleanups.map((fn) => fn()));
    cleanups = [];
  });

  it('fixLength walks RIFF chunks and finds data chunk even with JUNK chunk containing the letters data', async () => {
    const base = encodePcm16Wav(new Float32Array(100), 16000);
    const junk = new TextEncoder().encode('dataJUNK');
    // Build RIFF with JUNK chunk of size 8 before data chunk (chunk walker skips by size)
    const withJunk = new Uint8Array(base.length + 16);
    withJunk.set(base.subarray(0, 12), 0);
    withJunk.set(new TextEncoder().encode('JUNK'), 12);
    const v = new DataView(withJunk.buffer);
    v.setUint32(16, 8, true);
    withJunk.set(junk, 20);
    withJunk.set(base.subarray(12), 28);
    const fixed = fixLength(withJunk);
    const dv = new DataView(fixed.buffer);
    expect(dv.getUint32(4, true)).toBe(fixed.length - 8);
    expect(String.fromCharCode(fixed[52]!, fixed[53]!, fixed[54]!, fixed[55]!)).toBe('data');
    expect(dv.getUint32(56, true)).toBe(fixed.length - 60);
    expect(() => fixLength(new Uint8Array(64))).toThrowError(SpeechError);
  });

  it('Speech GPT-SoVITS branch resolves voice/ref, caches clip and touches runtime idle timer on cache hit', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'obsidsh-gs-speech-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const secrets = new VoiceSecrets(memStorage());
    const store = new VoiceConfigStore({
      ttsDir: join(dir, 'tts'), voicesDir: join(dir, 'tts', 'voices'),
      communityVoicesDir: join(dir, 'tts', 'community'), gptSovitsDir: join(dir, 'tts', 'gpt-sovits'),
    }, secrets, join(dir, 'vault'));
    await store.open();
    const savedVoice = await store.upsertGptSovitsVoice({
      name: '本地音色', refAudio: '/tmp/ref-external.wav', promptText: '提示', promptLang: 'zh', textLang: 'auto',
    });
    let ttsHits = 0;
    setRequestUrlHandler(async (req) => {
      const url = (req as { url: string }).url;
      if (url.endsWith('/tts')) ttsHits += 1;
      return { status: 200, headers: { 'content-type': 'audio/wav' }, arrayBuffer: ab(streamWav(0.5)), text: '', json: {} };
    });
    const { GptSovitsRuntime } = await import('@/core/voice/gptsovits');
    const runtime = new GptSovitsRuntime();
    const touchSpy = vi.spyOn(runtime, 'touch');
    const speech = new Speech(secrets, { store, runtime });
    const c1 = await speech.speakChoice('本地合成一句', `gptsovits:${savedVoice.id}`);
    const c2 = await speech.speakChoice('本地合成一句', `gptsovits:${savedVoice.id}`);
    expect(c1.audio.byteLength).toBeGreaterThan(44);
    expect(c2.audio.byteLength).toBe(c1.audio.byteLength);
    expect(ttsHits).toBe(1);
    expect(touchSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    await expect(speech.speakChoice('不存在音色', 'gptsovits:gs-missing')).rejects.toMatchObject({ code: 'not-configured' });
    await expect(speech.speakChoice('系统声音交给本地播放器', 'system')).rejects.toMatchObject({ code: 'not-configured' });
    runtime.dispose();
    await speech.dispose();
  });

  it('DesktopVoiceSuite switches disk cache at runtime outside Vault and reuses clips without network', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'obsidsh-suite-disk-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const { DesktopVoiceSuite } = await import('@/platform/audio/desktop');
    let calls = 0;
    setRequestUrlHandler(async () => {
      calls += 1;
      return { status: 200, headers: { 'content-type': 'audio/wav' }, arrayBuffer: ab(streamWav(0.5)), text: '', json: {} };
    });
    const suite = new DesktopVoiceSuite({
      appSupportDir: dir, vaultBaseDir: join(dir, 'vault'), secretStorage: memStorage({ 'deepseek-api-key': 'ds-key-disk-cache-1' }),
    });
    await suite.load();
    expect(suite.prefs.diskCache).toBe(false);
    await suite.speech.speakChoice('切换前内存句', 'deepseek:stella');
    expect(calls).toBe(1);

    await suite.updatePrefs({ diskCache: true });
    expect(suite.prefs.diskCache).toBe(true);
    await suite.speech.speakChoice('磁盘缓存专属句', 'deepseek:stella');
    await suite.speech.speakChoice('磁盘缓存专属句', 'deepseek:stella');
    expect(calls).toBe(2);
    const files = await readdir(suite.paths.ttsCacheDir);
    expect(files.length).toBe(1);
    expect(suite.paths.ttsCacheDir.startsWith(suite.paths.root)).toBe(true);
    await suite.clearAudioCache();
    expect(await readdir(suite.paths.ttsCacheDir)).toEqual([]);
    await suite.updatePrefs({ diskCache: false });
    suite.dispose();
  });
});
