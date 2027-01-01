import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { kindOf } from '@/core/model/voices/kinds';
import { listen, netFrom, openAiSpeechUrl, say, voicesFrom, withHeader } from '@/core/voice/services';
import type { VoiceHttpRequest, VoiceHttpResponse, VoiceTransport } from '@/core/voice/transport';

const cloud = { kind: 'breeze', baseUrl: 'https://api.breeze.blue', apiKey: 'demo-key-123', model: 'breeze-tts-2.6', responseFormat: 'mp3', extra: { lang: 'yue' } } as const;
const home = { kind: 'breeze-home', baseUrl: 'http://127.0.0.1:7860', model: '', responseFormat: 'wav' } as const;
const pcm = Buffer.from([0xff, 0xfb, 0x10, 0x20, 1, 2]);
function reply(bytes: Uint8Array, type: string, status = 200): VoiceHttpResponse {
  return {
    status, headers: { 'Content-Type': type }, arrayBuffer: new Uint8Array(bytes).buffer, text: '',
    get json(): unknown { throw new Error('Binary audio must not be parsed as JSON'); },
  };
}

describe('Breeze voice services', () => {
  it('lists and synthesizes cloud voices through the same transport', async () => {
    expect(kindOf('breeze')).toMatchObject({ where: 'abroad', base: cloud.baseUrl, lists: true, models: ['breeze-tts-2', 'breeze-tts-2.6'] });
    const requests: VoiceHttpRequest[] = [];
    const transport: VoiceTransport = async (req) => {
      requests.push(req);
      return req.method === 'GET'
        ? reply(Buffer.from(JSON.stringify({ voices: [{ voice_id: 'a/b', name: 'A' }] })), 'application/json')
        : reply(Buffer.from('ID3 demo'), 'audio/mpeg');
    };
    expect(await voicesFrom(cloud, '你好', transport)).toMatchObject([{ voice: 'a/b', name: 'A' }]);
    expect(await say(cloud, { voice: 'a/b' }, '你好', transport)).toMatchObject({ contentType: 'audio/mpeg' });
    expect(requests.map(({ url }) => url)).toEqual([
      'https://api.breeze.blue/v1/voices?page_size=100&language_code=zh',
      'https://api.breeze.blue/v1/text-to-speech/a%2Fb?output_format=mp3',
    ]);
    for (const req of requests) expect(req.headers?.['xi-api-key']).toBe(cloud.apiKey);
    expect(JSON.parse(String(requests[1]?.body))).toEqual({ text: '你好', model_id: cloud.model, language_code: 'zh' });
  });

  it('serializes local prefetches, sends multipart instructions and wraps headerless PCM', async () => {
    expect(kindOf('breeze-home')).toMatchObject({ where: 'home', key: 'none', base: home.baseUrl });
    const bodies: string[] = [];
    let active = 0;
    let peak = 0;
    const transport: VoiceTransport = async (req) => {
      expect(req.url).toBe(home.baseUrl + '/v1/audio/speech');
      expect(req.headers?.['content-type']).toMatch(/^multipart\/form-data; boundary=/);
      bodies.push(Buffer.from(req.body as ArrayBuffer).toString());
      peak = Math.max(peak, ++active);
      await Promise.resolve();
      active--;
      return reply(pcm, 'application/octet-stream');
    };
    const clips = await Promise.all(['calm teacher', 'default'].map((voice) => say(home, { voice }, 'hello', transport)));
    expect(peak).toBe(1);
    expect(bodies[0]).toContain('calm teacher');
    expect(bodies[1]).not.toContain('instruction');
    expect(clips[0]?.audio).toEqual(withHeader(pcm, 24000));
  });

  it('accepts an absolute recording and transcript and rejects unreadable references before sending', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'breeze-test-'));
    try {
      const file = join(dir, 'ref.wav');
      await writeFile(file, withHeader(pcm, 24000));
      const send = vi.fn(async (_url: string, init?: { body?: unknown }) => {
        const form = init?.body as FormData;
        expect(form.get('ref_text')).toBe('hello');
        expect((form.get('ref_audio') as File).name).toBe('ref.wav');
        expect((form.get('ref_audio') as File).type).toBe('audio/wav');
        return new Response(new Uint8Array(pcm));
      });
      await expect(say(home, { voice: 'relative.wav###hello' }, 'test', { send })).rejects.toThrow('recording');
      await say(home, { voice: file + '###hello' }, 'test', { send });
      expect(send).toHaveBeenCalledOnce();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('binary responses and compatible URLs', () => {
  it.each([['audio/pcm', 24000], ['audio/x-raw;rate=16000', 16000], ['audio/L16; rate=44100', 44100]] as const)('recognizes %s even when samples start with JSON or MP3 bytes', async (type, rate) => {
    for (const bytes of [pcm, Buffer.from([123, 0, 9, 0])]) {
      const clip = await listen({ url: cloud.baseUrl }, netFrom(async () => reply(bytes, type)));
      expect(clip.contentType).toBe('audio/wav');
      expect(clip.audio).toEqual(withHeader(bytes, rate));
    }
    const wave = withHeader(pcm, 8000);
    expect((await listen({ url: cloud.baseUrl }, netFrom(async () => reply(wave, type)))).audio).toEqual(wave);
  });

  it.each(['openai', 'v2', 'v4'])('uses /%s as-is and retries the legacy path only after 404 or 405', async (path) => {
    const baseUrl = 'https://voices.example/' + path;
    expect(openAiSpeechUrl(baseUrl + '/')).toBe(baseUrl + '/audio/speech');
    const urls: string[] = [];
    const endpoint = { ...home, kind: 'openai-like', baseUrl };
    for (const status of [404, 405]) {
      urls.length = 0;
      const call = say(endpoint, { voice: 'test' }, 'hello', async (req) => {
        urls.push(req.url);
        return urls.length === 1 ? reply(Buffer.alloc(0), 'text/plain', status) : reply(pcm, 'audio/pcm');
      });
      await expect(call).resolves.toMatchObject({ contentType: 'audio/wav' });
      expect(urls).toEqual([baseUrl + '/audio/speech', baseUrl + '/v1/audio/speech']);
    }
    const denied = vi.fn(async () => reply(Buffer.alloc(0), 'text/plain', 401));
    await expect(say(endpoint, { voice: 'test' }, 'hello', denied)).rejects.toMatchObject({ status: 401 });
    expect(denied).toHaveBeenCalledOnce();
  });
});
