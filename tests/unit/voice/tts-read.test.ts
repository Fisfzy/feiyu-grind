import { mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { readTtsConfig } from '@/core/model/tts';
import { VoiceConfigStore } from '@/core/voice/configStore';
import { VoiceSecrets } from '@/core/voice/keys';
import { withHeader } from '@/core/voice/services';
import { Speech } from '@/core/voice/speech';
import { readConfig, ttsRead, withOdd } from '@/core/voice/tts-read';

const voice = { id: 'v1', name: 'Teacher', voice: 'demo' };
const service = { id: 'custom', name: 'My service', baseUrl: 'https://voice.example', voices: [voice] };
const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map(dir => rm(dir, { force: true, recursive: true })));
});
async function setup() {
  const dir = await mkdtemp(join(tmpdir(), 'tts-read-'));
  dirs.push(dir);
  const values = new Map<string, string>();
  const secrets = new VoiceSecrets({ getSecret: id => values.get(id) ?? null, setSecret: (id, value) => { values.set(id, value); } });
  const store = new VoiceConfigStore({ ttsDir: dir, voicesDir: dir, communityVoicesDir: dir, gptSovitsDir: dir }, secrets);
  const requests: string[] = [];
  const speech = new Speech(secrets, { store, transport: async req => {
    requests.push(String(req.body));
    const wave = withHeader(Buffer.alloc(16), 16000);
    return { status: 200, text: '', json: undefined, headers: {}, arrayBuffer: new Uint8Array(wave).buffer };
  } });
  return { dir, store, secrets, speech, requests };
}

describe('resilient tts.json', () => {
  it('repairs just invalid fields and preserves the other providers and voices', () => {
    const { config, flawed } = readTtsConfig({
      v: 2, gptsovits: { enabled: true, device: 'cuda:0', idleMinutes: 7 },
      openai: [null, { ...service, responseFormat: 'broken', voices: [voice, { id: 'broken' }] }, { ...service, id: 'two' }],
    });
    expect(flawed).toBe(true);
    expect(config.gptsovits).toMatchObject({ device: 'auto', enabled: true, idleMinutes: 7 });
    expect(config.openai).toMatchObject([{ ...service, responseFormat: 'wav' }, { ...service, id: 'two' }]);
  });

  it('strips BOM, keeps unsupported rows through multiple saves, and omits plaintext credentials', async () => {
    const { dir, store, secrets } = await setup();
    const future = { ...service, id: 'future', kind: 'new-voice', custom: { language: 'zh' } };
    const odd = { id: 'bad', name: 'Incomplete', baseUrl: 'invalid' };
    const key = 'demo-key-123';
    const written = {
      openai: [{ ...future, apiKey: key, extra: { token: key, lang: 'en' } }, odd, { ...service, extra: { apikey: key } }],
      gptsovits: { apiKey: key, voices: [{ id: 'unfinished' }] },
    };
    await writeFile(store.configPath, '\ufeff' + JSON.stringify(written));
    await store.open();
    expect(store.config.openai).toMatchObject([service]);
    expect(secrets.endpointExtraSecret(service.id, 'apikey')).toBe(key);
    for (const idleMinutes of [4, 8]) {
      await store.updateGptSovits({ idleMinutes });
      const saved = await readFile(store.configPath, 'utf8');
      expect(saved).not.toContain(key);
      expect(JSON.parse(saved)).toMatchObject({
        openai: [service, { ...future, extra: { lang: 'en' } }, odd],
        gptsovits: { idleMinutes, voices: [{ id: 'unfinished' }] },
      });
    }
    expect(await readdir(dir)).toEqual(['tts.json']);
  });

  it('retains services beyond the supported limit for a future version', () => {
    const providers = Array.from({ length: 33 }, (_, index) => ({ ...service, id: 's' + index }));
    const { config, odd, lost } = readConfig(JSON.stringify({ openai: providers }));
    expect(config.openai).toHaveLength(32);
    expect(lost).toBe(false);
    expect(withOdd(config, odd)).toMatchObject({ openai: providers });
  });

  it.each(['{truncated', JSON.stringify({ gptsovits: { device: 'unknown' }, openai: [service] })])('keeps a private recovery copy only on the first destructive save', async text => {
    const { dir, store } = await setup();
    await writeFile(store.configPath, text);
    await store.open();
    await store.updateGptSovits({ idleMinutes: 9 });
    await store.updateGptSovits({ idleMinutes: 10 });
    const copies = (await readdir(dir)).filter(name => name.startsWith('tts.json.bad-'));
    expect(copies).toHaveLength(1);
    const copy = join(dir, copies[0]!);
    expect(await readFile(copy, 'utf8')).toBe(text);
    const mode = (await stat(copy)).mode & 0o777;
    expect(process.platform === 'win32' || mode === 0o600).toBe(true);
    expect((await store.reload()).gptsovits.idleMinutes).toBe(10);
  });
});

describe('provider-specific synthesis input', () => {
  it('loads the configured kind before first use, honors voice overrides and separates locales in cache', async () => {
    const { store, speech, requests } = await setup();
    const endpoint = { ...service, kind: 'doubao2', model: 'seed-icl-2.0', voices: [{ ...voice, model: 'seed-tts-2.0' }, { ...voice, id: 'v2' }] };
    await writeFile(store.configPath, JSON.stringify({ openai: [endpoint] }));
    const text = '奇数和曲线';
    await speech.speakChoice(text, 'openai:custom:v1', { priority: 'prefetch', locale: 'zh' });
    await speech.speakChoice(text, 'openai:custom:v1', { locale: 'zh' });
    await speech.speakChoice(text, 'openai:custom:v1', { locale: 'en' });
    await speech.speakChoice(text, 'openai:custom:v2', { locale: 'zh' });
    expect(requests).toHaveLength(3);
    expect(requests[0]).toContain('jī数和qū线');
    expect(requests[1]).toContain(text);
    expect(requests[2]).toContain('基数和曲线');
    await speech.dispose();
  });

  it('selects the measured models only, leaving English untouched', () => {
    expect(ttsRead('光滑曲线', 'zh', 'deepseek')).toBe('光滑qū线');
    expect(ttsRead('奇函数', 'zh', 'doubao', 'doubao-seed-tts-3.0')).toBe('jī函数');
    expect(ttsRead('奇偶性', 'zh', 'bailian', 'qwen-audio-4-tts')).toBe('jī偶性');
    expect(ttsRead('奇函数', 'zh', 'bailian', 'qwen3-tts-flash')).toBe('jī函数');
    expect(ttsRead('奇偶性', 'zh', 'bailian', 'cosyvoice-v3-plus')).toBe('jī偶性');
    expect(ttsRead('奇函数', 'en', 'deepseek')).toBe('奇函数');
    expect(ttsRead('奇函数', 'zh', 'openai-like', 'qwen3-tts-flash')).toBe('基函数');
  });
});
