import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { applyMigratedTtsSettings } from '@/app/runtimeIntegrations';
import { VoiceSuite } from '@/core/voice/suite';

describe('migrated TTS settings write-back', () => {
  const cleanups: (() => Promise<void>)[] = [];
  afterEach(async () => {
    await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
  });

  it('merges endpoint IDs and voices without persisting migrated secrets or replacing configured values', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'feiyu-migration-settings-'));
    const suite = new VoiceSuite({
      appSupportDir: dir,
      vaultBaseDir: join(dir, 'vault'),
      secretStorage: { getSecret: () => null, setSecret: () => undefined },
    });
    cleanups.push(async () => { suite.dispose(); await rm(dir, { recursive: true, force: true }); });
    await suite.store.open();
    await suite.store.upsertOpenAiEndpoint({
      id: 'endpoint-one', name: 'Existing name', baseUrl: 'https://configured.example', model: 'configured-model', responseFormat: 'wav',
      voices: [{ id: 'voice-one', name: 'Existing voice', voice: 'configured-voice' }],
    });
    await applyMigratedTtsSettings(suite, {
      v: 1,
      gptsovits: {
        enabled: true, mode: 'local', baseUrl: 'http://127.0.0.1:9880', installDir: '', command: '', version: 'v2Pro', device: 'auto',
        mirror: 'modelscope-first', pipMirror: 'aliyun', repoUrl: 'https://example.invalid/repo.git', repoBranch: '', idleMinutes: 20,
        voices: [{ id: 'migrated-voice', name: 'Migrated voice', refAudio: '/tmp/ref.wav', promptText: '', promptLang: 'zh', textLang: 'auto' }],
      },
      openai: [{
        id: 'endpoint-one', name: 'Migrated name', baseUrl: 'https://migrated.example', model: 'migrated-model', responseFormat: 'mp3',
        apiKey: 'redacted-demo', extra: { apikey: 'local-test-val', region: 'west' },
        voices: [{ id: 'voice-two', name: 'Added voice', voice: 'added-voice' }],
      }],
    });
    const endpoint = suite.store.config.openai.find((one) => one.id === 'endpoint-one')!;
    expect(endpoint.name).toBe('Existing name');
    expect(endpoint.baseUrl).toBe('https://configured.example');
    expect(endpoint.voices.map((one) => one.id)).toEqual(['voice-one', 'voice-two']);
    expect(endpoint.extra).toEqual({ region: 'west' });
    const saved = await readFile(suite.store.configPath, 'utf8');
    expect(saved).not.toContain('redacted-demo');
    expect(saved).not.toContain('local-test-val');
    expect(suite.store.config.gptsovits.voices.some((one) => one.id === 'migrated-voice')).toBe(true);
  });
});

