import { access, stat } from 'node:fs/promises';
import { join } from 'node:path';

import type { GptSovitsVersion } from '../model/tts-types';
import { GPTSOVITS_INSTALLABLE, GPTSOVITS_VERSIONS } from '../model/tts-types';
import { checkGptSovitsSetup, type GptSovitsHardwareProfile, type GptSovitsSetupCheck } from './preflight';
import { requestUrlTransport, type VoiceTransport } from './transport';

export interface GptSovitsModelCatalogEntry {
  readonly version: GptSovitsVersion;
  readonly label: string;
  readonly expectedFiles: readonly string[];
}

export const GPTSOVITS_MODEL_CATALOG: readonly GptSovitsModelCatalogEntry[] = GPTSOVITS_INSTALLABLE.map((version) => ({
  version,
  label: `GPT-SoVITS ${version}`,
  expectedFiles: version === 'v4'
    ? ['GPT_SoVITS/pretrained_models/gsv-v4-pretrained/s2Gv4.pth']
    : version === 'v5turbo'
      ? ['GPT_SoVITS/pretrained_models/gsv-v5-pretrained/s2Gv5turbo.pth']
      : [
        'GPT_SoVITS/pretrained_models/s1v3.ckpt',
        `GPT_SoVITS/pretrained_models/v2Pro/${version === 'v2ProPlus' ? 's2Gv2ProPlus.pth' : 's2Gv2Pro.pth'}`,
      ],
}));

export interface GptSovitsModelStatus {
  readonly version: GptSovitsVersion;
  readonly installed: boolean;
  readonly missing: readonly string[];
}

export function checkGptSovitsDevice(profile: GptSovitsHardwareProfile): GptSovitsSetupCheck {
  return checkGptSovitsSetup(profile);
}

export async function inspectGptSovitsModels(installDir: string): Promise<readonly GptSovitsModelStatus[]> {
  const root = installDir.trim();
  return Promise.all(GPTSOVITS_MODEL_CATALOG.map(async (entry) => {
    const missing: string[] = [];
    for (const relative of entry.expectedFiles) {
      const file = join(root, relative);
      try {
        const info = await stat(file);
        if (!info.isFile() || info.size <= 0) missing.push(relative);
      } catch {
        missing.push(relative);
      }
    }
    return { version: entry.version, installed: missing.length === 0, missing };
  }));
}

export async function hasGptSovitsInstall(installDir: string): Promise<boolean> {
  try {
    await access(join(installDir, 'api_v2.py'));
    return true;
  } catch {
    return false;
  }
}

/** Ask an already-running service for model metadata without downloading or installing anything. */
export async function fetchGptSovitsModelStatus(
  baseUrl: string,
  options: { readonly transport?: VoiceTransport | undefined; readonly signal?: AbortSignal | undefined } = {},
): Promise<readonly GptSovitsModelStatus[]> {
  const send = options.transport ?? requestUrlTransport;
  const root = baseUrl.trim().replace(/\/+$/, '');
  if (!root) return [];
  try {
    const reply = await send({ url: `${root}/models`, method: 'GET', timeoutMs: 3_000, ...(options.signal ? { signal: options.signal } : {}) });
    if (reply.status < 200 || reply.status >= 300) return [];
    const raw = (reply.json && typeof reply.json === 'object' ? reply.json : JSON.parse(reply.text)) as { models?: unknown };
    if (!Array.isArray(raw.models)) return [];
    const ready = new Set(raw.models.filter((value): value is string => typeof value === 'string'));
    return GPTSOVITS_VERSIONS.filter((version): version is GptSovitsVersion => version !== 'auto').map((version) => ({
      version,
      installed: ready.has(version),
      missing: ready.has(version) ? [] : ['remote metadata'],
    }));
  } catch {
    return [];
  }
}

