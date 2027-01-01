import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseVoiceChoice, VOICE_PREF_RE } from '@/core/model/tts-types';
import { VOICE_KINDS } from '@/core/model/voices/kinds';
import { VoiceConfigStore } from '@/core/voice/configStore';
import { SpeechError } from '@/core/voice/errors';
import { VoiceSecrets } from '@/core/voice/keys';
import { say } from '@/core/voice/services/index';
import { talk } from '@/core/voice/services/socket';
import { Speech } from '@/core/voice/speech';
import type { VoiceTransport } from '@/core/voice/transport';

function memStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getSecret: (id: string) => map.get(id) ?? null,
    setSecret: (id: string, v: string) => { map.set(id, v); },
  };
}

function mp3Ab(): ArrayBuffer {
  return Uint8Array.from(Buffer.concat([Buffer.from('ID3'), Buffer.alloc(200, 7)])).buffer as ArrayBuffer;
}

describe('VoiceTransport multi-service integration and secret isolation', () => {
  const cleanups: (() => Promise<void>)[] = [];
  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await Promise.all(cleanups.splice(0).map((fn) => fn()));
  });

  async function makeStore(storage = memStorage()) {
    const dir = await mkdtemp(join(tmpdir(), 'obsidsh-multi-voice-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const secrets = new VoiceSecrets(storage);
    const store = new VoiceConfigStore({
      ttsDir: join(dir, 'tts'),
      voicesDir: join(dir, 'tts', 'voices'),
      communityVoicesDir: join(dir, 'tts', 'community'),
      gptSovitsDir: join(dir, 'tts', 'gpt-sovits'),
    }, secrets, join(dir, 'vault'));
    await store.open();
    return { dir, storage, secrets, store };
  }

  it('exposes the upstream catalog and sapi voice choice parsing', () => {
    const where = (w: string): number => VOICE_KINDS.filter((kind) => kind.where === w).length;
    expect(where('cn')).toBe(19);
    expect(where('abroad')).toBe(29);
    expect(where('home')).toBe(26);
    expect(where('any')).toBe(2);
    expect(parseVoiceChoice('sapi:Microsoft Huihui Desktop')).toEqual({ provider: 'sapi', name: 'Microsoft Huihui Desktop' });
    expect(parseVoiceChoice('sapi:   ')).toEqual({ provider: 'system' });
    expect(parseVoiceChoice(`sapi:${'x'.repeat(161)}`)).toEqual({ provider: 'system' });
    expect(VOICE_PREF_RE.test('sapi:Microsoft Huihui Desktop')).toBe(true);
    expect(VOICE_PREF_RE.test('sapi:')).toBe(false);
    expect(parseVoiceChoice('openai:oa-1:v-2')).toEqual({ provider: 'openai', endpointId: 'oa-1', voiceId: 'v-2' });
  });

  it('say() runs directly through a VoiceTransport and never sends keys to audio download URLs', async () => {
    const seen: { url: string; method?: string; headers?: Readonly<Record<string, string>> }[] = [];
    const transport: VoiceTransport = async (req) => {
      seen.push(req);
      if (req.url.includes('api.heygen.com')) {
        const payload = JSON.stringify({ data: { audio_url: 'https://cdn.example.com/a.mp3' } });
        return { status: 200, headers: { 'content-type': 'application/json' }, arrayBuffer: new TextEncoder().encode(payload).buffer as ArrayBuffer, text: payload, json: {} };
      }
      return { status: 200, headers: { 'content-type': 'audio/mpeg' }, arrayBuffer: mp3Ab(), text: '', json: {} };
    };
    const clip = await say(
      { kind: 'heygen', baseUrl: 'https://api.heygen.com', model: 'heygen-voice-1', responseFormat: 'mp3', apiKey: 'hg-secret-key-12345' },
      { voice: 'v1' },
      'hello',
      { transport },
    );
    expect(clip.contentType).toBe('audio/mpeg');
    expect(clip.audio.byteLength).toBeGreaterThan(100);
    expect(seen).toHaveLength(2);
    const download = seen.find((entry) => entry.url === 'https://cdn.example.com/a.mp3');
    expect(download).toBeDefined();
    expect(JSON.stringify(download?.headers ?? {})).not.toContain('hg-secret-key-12345');
  });

  it('persists kind/extra without secrets, keeps secondary apikey in SecretStorage, and routes speech by kind', async () => {
    const ctx = await makeStore();
    const key = 'el-secret-key-abcdef123';
    const ep = await ctx.store.upsertOpenAiEndpoint({
      kind: 'elevenlabs',
      extra: { lang: 'es' },
      name: 'ElevenLabs ES',
      baseUrl: 'https://api.elevenlabs.io',
      model: 'eleven_v3',
      responseFormat: 'mp3',
      voices: [{ id: 'v1', name: 'Ana', voice: 'v-ana' }],
    });
    ctx.secrets.setOpenAiKey(key, ep.id);

    await ctx.store.upsertOpenAiEndpoint({
      kind: 'spark',
      extra: { appid: 'app-1', apikey: 'spark-secondary-key-999' },
      name: 'Spark',
      baseUrl: 'https://cbm01.cn-huabei-1.xf-yun.com/v1/private/mcd9m97e6',
      model: '',
      responseFormat: 'mp3',
      voices: [{ id: 's1', name: '聆小璇', voice: 'x6_lingxiaoxuan_pro' }],
    });

    const rawFile = await readFile(ctx.store.configPath, 'utf8');
    expect(rawFile).toContain('"elevenlabs"');
    expect(rawFile).toContain('"es"');
    expect(rawFile).not.toContain(key);
    expect(rawFile).not.toContain('spark-secondary-key-999');

    const reloaded = new VoiceConfigStore(ctx.store.paths, ctx.secrets);
    await reloaded.open();
    const withKeys = reloaded.configWithKeys().openai;
    expect(withKeys.find((e) => e.id === ep.id)?.apiKey).toBe(key);
    expect(withKeys.find((e) => e.kind === 'spark')?.extra?.apikey).toBe('spark-secondary-key-999');
    expect(JSON.stringify(reloaded.toOpenAiViews())).not.toContain(key);
    expect(JSON.stringify(reloaded.toOpenAiViews())).not.toContain('spark-secondary-key-999');

    const seen: { url: string; headers?: Readonly<Record<string, string>>; body?: string | ArrayBuffer }[] = [];
    const transport: VoiceTransport = async (req) => {
      seen.push(req);
      return { status: 200, headers: { 'content-type': 'audio/mpeg' }, arrayBuffer: mp3Ab(), text: '', json: {} };
    };
    const speech = new Speech(ctx.secrets, { store: reloaded, transport });
    const clip = await speech.speakChoice('Hola mundo', `openai:${ep.id}:v1`);
    expect(clip.contentType).toBe('audio/mpeg');
    expect(seen[0]?.url).toBe('https://api.elevenlabs.io/v1/text-to-speech/v-ana?output_format=mp3_44100_128');
    expect(seen[0]?.headers?.['xi-api-key']).toBe(key);
    expect(JSON.parse(String(seen[0]?.body))).toMatchObject({ language_code: 'es', model_id: 'eleven_v3' });
  });

  it('reuses saved SecretStorage key when listing voices and surfaces redacted provider error reasons', async () => {
    const ctx = await makeStore();
    const key = 'sk-elevenlabs-super-secret-123';
    const ep = await ctx.store.upsertOpenAiEndpoint({
      kind: 'elevenlabs',
      name: 'ElevenLabs',
      baseUrl: 'https://api.elevenlabs.io',
      model: 'eleven_v3',
      responseFormat: 'mp3',
      voices: [{ name: 'Ana', voice: 'v1' }],
    });
    ctx.secrets.setOpenAiKey(key, ep.id);

    let broken = false;
    const transport: VoiceTransport = async (req) => {
      expect(req.headers?.['xi-api-key']).toBe(key);
      const body = JSON.stringify(broken ? { detail: { message: `bad key ${key}` } } : { voices: [{ voice_id: 'v1', name: 'Ana', labels: { gender: 'female' } }] });
      return {
        status: broken ? 401 : 200,
        headers: { 'content-type': 'application/json' },
        arrayBuffer: new TextEncoder().encode(body).buffer as ArrayBuffer,
        text: body,
        json: broken ? { detail: { message: `bad key ${key}` } } : { voices: [{ voice_id: 'v1', name: 'Ana' }] },
      };
    };
    const speech = new Speech(ctx.secrets, { store: ctx.store, transport });
    const draft = { kind: 'elevenlabs', baseUrl: 'https://api.elevenlabs.io', model: 'eleven_v3', responseFormat: 'mp3' as const, extra: { lang: 'es' }, id: ep.id };
    const rows = await speech.listServiceVoices(draft, 'zh');
    expect(rows).toEqual([{ voice: 'v1', name: 'Ana', about: 'female' }]);

    broken = true;
    const failure = await speech.listServiceVoices(draft, 'zh').catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(SpeechError);
    const speechErr = failure as SpeechError;
    expect(speechErr.code).toBe('no-account');
    expect(`${speechErr.message} ${speechErr.detail ?? ''}`).toContain('bad key ***');
    expect(`${speechErr.message} ${speechErr.detail ?? ''}`).not.toContain(key);
  });

  it('propagates 402 balance errors with provider reason and never leaks the key into notes', async () => {
    const key = 'secret-balance-key-12345';
    const notes: unknown[] = [];
    const transport: VoiceTransport = async () => ({
      status: 402,
      headers: { 'content-type': 'application/json' },
      arrayBuffer: new TextEncoder().encode(`{"message":"insufficient balance ${key}"}`).buffer as ArrayBuffer,
      text: `{"message":"insufficient balance ${key}"}`,
      json: { message: `insufficient balance ${key}` },
    });
    const dir = await mkdtemp(join(tmpdir(), 'obsidsh-bal-'));
    cleanups.push(() => rm(dir, { recursive: true, force: true }));
    const secrets = new VoiceSecrets(memStorage());
    const store = new VoiceConfigStore({
      ttsDir: join(dir, 'tts'), voicesDir: join(dir, 'tts', 'voices'),
      communityVoicesDir: join(dir, 'tts', 'community'), gptSovitsDir: join(dir, 'tts', 'gpt-sovits'),
    }, secrets, join(dir, 'vault'));
    await store.open();
    const ep = await store.upsertOpenAiEndpoint({
      kind: 'minimax', name: 'MiniMax', baseUrl: 'https://api.minimax.cn', model: 'speech-2.8-hd', responseFormat: 'mp3',
      voices: [{ id: 'v1', name: '女声', voice: 'female-shaonv' }],
    });
    secrets.setOpenAiKey(key, ep.id);
    const speech = new Speech(secrets, { store, transport, onNote: (line) => notes.push(line) });
    await expect(speech.speakChoice('你好', `openai:${ep.id}:v1`)).rejects.toMatchObject({ code: 'no-balance' });
    const err = await speech.speakChoice('你好', `openai:${ep.id}:v1`).catch((e: unknown) => e) as SpeechError;
    expect(err.detail).toContain('insufficient balance');
    expect(`${err.message} ${err.detail ?? ''}`).not.toContain(key);
    expect(JSON.stringify(notes)).not.toContain(key);
  });

  it('WebSocket talk cleans up timers, listeners and socket on timeout and abort', async () => {
    const clearSpy = vi.spyOn(window, 'clearTimeout');
    let closed = 0;
    const fakeSocket = {
      binaryType: '',
      onopen: null as (() => void) | null,
      onmessage: null as ((ev: { data: string }) => void) | null,
      onerror: null as (() => void) | null,
      onclose: null as (() => void) | null,
      close: () => { closed += 1; },
      send: () => undefined,
    };
    const dial = (): WebSocket => fakeSocket as unknown as WebSocket;
    const timeoutWork = talk({ url: 'wss://tts.example.test/ws', first: ['hi'], timeoutMs: 25, hear: () => ({ done: true }) }, {
      signal: new AbortController().signal,
      dial,
    });
    await expect(timeoutWork).rejects.toThrow('voice service timed out');
    expect(closed).toBe(1);
    expect(fakeSocket.onmessage).toBeNull();
    expect(fakeSocket.onopen).toBeNull();

    const controller = new AbortController();
    const abortWork = talk({ url: 'wss://tts.example.test/ws', first: [], hear: () => ({}) }, {
      signal: controller.signal,
      dial,
    });
    controller.abort();
    await expect(abortWork).rejects.toBeInstanceOf(Error);
    expect(closed).toBe(2);
    expect(fakeSocket.onclose).toBeNull();
    expect(clearSpy).toHaveBeenCalledTimes(2);
  });
});
