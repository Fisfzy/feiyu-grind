import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_GRIND_SETTINGS, GrindSettingsSchema, normalizeGrindSettings } from '@/contracts/settings';
import { normalizeLocalWhisperUrl, probeLocalWhisper } from '@/core/voice/localWhisper';

describe('PC voice settings parity', () => {
  afterEach(() => vi.restoreAllMocks());

  it('normalizes loopback Whisper URLs and rejects public or non-http endpoints', () => {
    expect(DEFAULT_GRIND_SETTINGS.localWhisperUrl).toBe('');
    expect(normalizeGrindSettings({ localWhisperUrl: ' http://127.0.0.1:8080/// ' }).localWhisperUrl).toBe('http://127.0.0.1:8080///');
    expect(normalizeLocalWhisperUrl(' http://127.0.0.1:8080/// ')).toBe('http://127.0.0.1:8080');
    expect(normalizeGrindSettings({ localWhisperUrl: 'http://localhost:9000/' }).localWhisperUrl).toBe('http://localhost:9000/');
    expect(GrindSettingsSchema.safeParse({ ...DEFAULT_GRIND_SETTINGS, localWhisperUrl: 'http://[::1]:8080' }).success).toBe(true);
    expect(GrindSettingsSchema.safeParse({ ...DEFAULT_GRIND_SETTINGS, localWhisperUrl: 'https://127.0.0.1:8080' }).success).toBe(false);
    expect(GrindSettingsSchema.safeParse({ ...DEFAULT_GRIND_SETTINGS, localWhisperUrl: 'http://192.0.2.10:8080' }).success).toBe(false);
  });

  it('probes the loopback health endpoint through VoiceTransport and falls back to root', async () => {
    const calls: string[] = [];
    const transport = vi.fn(async (request: { url: string }) => {
      calls.push(request.url);
      if (request.url.endsWith('/health')) return { status: 404, headers: {}, arrayBuffer: new ArrayBuffer(0), text: '', json: {} };
      return { status: 200, headers: {}, arrayBuffer: new ArrayBuffer(0), text: 'ready', json: {} };
    });
    await expect(probeLocalWhisper('http://127.0.0.1:8080/', { transport })).resolves.toMatchObject({ ok: true, status: 200 });
    expect(calls).toEqual(['http://127.0.0.1:8080/health', 'http://127.0.0.1:8080/']);
    await expect(probeLocalWhisper('https://public.example', { transport })).resolves.toMatchObject({ ok: false });
    expect(transport).toHaveBeenCalledTimes(2);
  });
});

