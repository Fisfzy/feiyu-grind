import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { checkGptSovitsDevice, fetchGptSovitsModelStatus, inspectGptSovitsModels } from '@/core/voice/gptsovitsSetup';

describe('GPT-SoVITS setup helpers', () => {
  const cleanups: (() => Promise<void>)[] = [];
  afterEach(async () => Promise.all(cleanups.splice(0).map((cleanup) => cleanup())));

  it('reports hardware readiness without running installers', () => {
    const result = checkGptSovitsDevice({ platform: 'darwin', arch: 'x64', memoryGb: 8, freeDiskGb: 20, hasGit: false, hasUv: false });
    expect(result.supported).toBe(false);
    expect(result.blocked).toBe('intel-mac');
    expect(result.missing).toContain('git');
  });

  it('reports local model catalog files and remote metadata through VoiceTransport', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'feiyu-gptsovits-models-'));
    cleanups.push(async () => rm(dir, { recursive: true, force: true }));
    await mkdir(join(dir, 'GPT_SoVITS/pretrained_models/v2Pro'), { recursive: true });
    await writeFile(join(dir, 'GPT_SoVITS/pretrained_models/s1v3.ckpt'), new Uint8Array([1]));
    await writeFile(join(dir, 'GPT_SoVITS/pretrained_models/v2Pro/s2Gv2Pro.pth'), new Uint8Array([1]));
    const local = await inspectGptSovitsModels(dir);
    expect(local.find((one) => one.version === 'v2Pro')).toMatchObject({ installed: true, missing: [] });
    const remote = await fetchGptSovitsModelStatus('http://127.0.0.1:9880', {
      transport: async () => ({ status: 200, headers: {}, arrayBuffer: new ArrayBuffer(0), text: '', json: { models: ['v2Pro'] } }),
    });
    expect(remote.find((one) => one.version === 'v2Pro')).toMatchObject({ installed: true });
  });
});

