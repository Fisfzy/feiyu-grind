import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve, sep } from 'node:path';

import { assertOutsideVault } from '../../contracts/paths';
import {
  GptSovitsConfigSchema,
  GptSovitsVoiceSchema,
  OpenAiTtsEndpointSchema,
  TtsConfigSchema,
} from '../model/tts';
import type {
  GptSovitsConfig,
  GptSovitsStatus,
  GptSovitsView,
  GptSovitsVoice,
  OpenAiTtsEndpoint,
  OpenAiTtsEndpointView,
  TtsConfig,
} from '../model/tts-types';
import { kindOf } from '../model/voices/kinds';
import { detectAudioFormat } from './audio';
import type { VoiceSecrets } from './keys';

export const MAX_REF_AUDIO_BYTES = 20 * 1024 * 1024;
const MANAGED_REF_RE = /^ref-[0-9a-f]{16}\.(wav|mp3|ogg|flac|m4a|webm)$/;

export interface VoiceStorePaths {
  readonly ttsDir: string;
  readonly voicesDir: string;
  readonly communityVoicesDir: string;
  readonly gptSovitsDir: string;
}

export function isManagedRefAudio(ref: string): boolean {
  return MANAGED_REF_RE.test(ref);
}

export function makeVoiceId(prefix: string): string {
  return `${prefix}-${randomBytes(4).toString('hex')}`;
}

export function isSecretExtraField(id: string): boolean {
  return /^(?:apikey|secret|secretkey)$/i.test(id);
}

export function secretExtraFieldIds(kindId: string | undefined): readonly string[] {
  const fromKind = (kindOf(kindId)?.fields ?? []).map((field) => field.id).filter(isSecretExtraField);
  return [...new Set(['apikey', ...fromKind])];
}

function stripEndpointSecrets(endpoint: OpenAiTtsEndpoint): OpenAiTtsEndpoint {
  const { apiKey: _apiKey, extra, ...rest } = endpoint;
  const cleanExtra = Object.fromEntries(
    Object.entries(extra ?? {}).filter(([key, value]) => !isSecretExtraField(key) && value !== undefined),
  );
  return { ...rest, ...(Object.keys(cleanExtra).length > 0 ? { extra: cleanExtra } : {}) };
}

function withoutKeys(config: TtsConfig): TtsConfig {
  return {
    v: 1,
    gptsovits: { ...config.gptsovits, apiKey: undefined },
    openai: config.openai.map(stripEndpointSecrets),
  };
}

/** Stores non-secret TTS config and reference audio outside the Vault; API keys stay in SecretStorage. */
export class VoiceConfigStore {
  #config: TtsConfig;
  readonly configPath: string;

  constructor(
    readonly paths: VoiceStorePaths,
    private readonly secrets: VoiceSecrets,
    vaultBaseDir?: string,
  ) {
    for (const target of [paths.ttsDir, paths.voicesDir, paths.communityVoicesDir, paths.gptSovitsDir]) {
      if (!isAbsolute(target)) throw new Error(`Voice store path must be absolute: ${target}`);
      if (vaultBaseDir) assertOutsideVault(target, vaultBaseDir);
    }
    this.configPath = join(paths.ttsDir, 'tts.json');
    this.#config = TtsConfigSchema.parse({});
  }

  get config(): TtsConfig {
    return this.#config;
  }

  get voicesDir(): string {
    return this.paths.voicesDir;
  }

  get communityDir(): string {
    return this.paths.communityVoicesDir;
  }

  get defaultGptSovitsDir(): string {
    return this.paths.gptSovitsDir;
  }

  async open(): Promise<this> {
    await this.reload(true);
    return this;
  }

  async reload(force = false): Promise<TtsConfig> {
    try {
      const raw = JSON.parse(await readFile(this.configPath, 'utf8')) as Record<string, unknown>;
      const strip = (obj: Record<string, unknown>, key: string): Record<string, unknown> => {
        const copy = { ...obj };
        delete copy[key];
        return copy;
      };
      if (raw.gptsovits && typeof raw.gptsovits === 'object') {
        raw.gptsovits = strip(raw.gptsovits as Record<string, unknown>, 'apiKey');
      }
      if (Array.isArray(raw.openai)) {
        raw.openai = (raw.openai as unknown[]).map((item: unknown) => {
          if (!item || typeof item !== 'object') return item;
          const record = strip(item as Record<string, unknown>, 'apiKey');
          if (record.extra && typeof record.extra === 'object' && !Array.isArray(record.extra)) {
            const extra: Record<string, unknown> = { ...(record.extra as Record<string, unknown>) };
            const id = typeof record.id === 'string' ? record.id : '';
            for (const key of Object.keys(extra)) {
              if (!isSecretExtraField(key)) continue;
              const value = extra[key];
              if (id && typeof value === 'string' && value.trim()) this.secrets.setEndpointExtraSecret(id, key, value);
              delete extra[key];
            }
            if (Object.keys(extra).length > 0) record.extra = extra;
            else delete record.extra;
          }
          return record;
        });
      }
      this.#config = TtsConfigSchema.parse(raw);
      void force;
    } catch {
      if (force) this.#config = TtsConfigSchema.parse({});
    }
    return this.#config;
  }

  /** Config view with API keys resolved from SecretStorage in memory only. */
  configWithKeys(): TtsConfig {
    const key = this.secrets.gptSovitsKey();
    return {
      v: 1,
      gptsovits: { ...this.#config.gptsovits, ...(key ? { apiKey: key } : {}) },
      openai: this.#config.openai.map((endpoint) => {
        const own = this.mainKeyFor(endpoint.kind, endpoint.id);
        const extra = { ...(endpoint.extra ?? {}) };
        for (const field of secretExtraFieldIds(endpoint.kind)) {
          const secret = this.secrets.endpointExtraSecret(endpoint.id, field);
          if (secret) extra[field] = secret;
        }
        return {
          ...endpoint,
          ...(own ? { apiKey: own } : {}),
          ...(Object.keys(extra).length > 0 ? { extra } : {}),
        };
      }),
    };
  }

  effectiveInstallDir(cfg: GptSovitsConfig = this.#config.gptsovits): string {
    return cfg.installDir.trim() || this.defaultGptSovitsDir;
  }

  resolveRefAudio(refAudio: string): string | null {
    if (isManagedRefAudio(refAudio)) {
      const root = resolve(this.voicesDir);
      const target = resolve(root, refAudio);
      return target.startsWith(`${root}${sep}`) ? target : null;
    }
    return isAbsolute(refAudio) ? refAudio : null;
  }

  async saveRefAudio(bytes: Uint8Array): Promise<{ readonly refAudio: string; readonly mime: string }> {
    if (bytes.length === 0 || bytes.length > MAX_REF_AUDIO_BYTES) throw new Error('invalid-audio-size');
    const detected = detectAudioFormat(bytes);
    if (!detected) throw new Error('unsupported-audio');
    const refAudio = `ref-${randomBytes(8).toString('hex')}.${detected.ext}`;
    await mkdir(this.voicesDir, { recursive: true, mode: 0o700 });
    const file = join(this.voicesDir, refAudio);
    await writeFile(`${file}.part`, bytes, { mode: 0o600 });
    await rename(`${file}.part`, file);
    return { refAudio, mime: detected.mime };
  }

  async deleteManagedAudio(refAudio: string): Promise<void> {
    if (!isManagedRefAudio(refAudio)) return;
    const file = this.resolveRefAudio(refAudio);
    if (file) await rm(file, { force: true }).catch(() => undefined);
  }

  async updateGptSovits(
    patch: Partial<Omit<GptSovitsConfig, 'voices' | 'apiKey'>>,
  ): Promise<GptSovitsConfig> {
    await this.reload();
    const current = this.#config.gptsovits;
    const defined = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
    const next = GptSovitsConfigSchema.parse({ ...current, ...defined, apiKey: undefined, voices: current.voices });
    await this.#write({ ...this.#config, gptsovits: next });
    return next;
  }

  async upsertGptSovitsVoice(input: Omit<GptSovitsVoice, 'id'> & { readonly id?: string | undefined }): Promise<GptSovitsVoice> {
    await this.reload();
    const id = input.id?.trim() || makeVoiceId('gs');
    const voice = GptSovitsVoiceSchema.parse({
      ...input,
      id,
      gptWeights: input.gptWeights?.trim() || undefined,
      sovitsWeights: input.sovitsWeights?.trim() || undefined,
      modelVersion: input.modelVersion && input.modelVersion !== 'auto' ? input.modelVersion : undefined,
      refFileName: input.refFileName?.trim() || undefined,
    });
    const existing = this.#config.gptsovits.voices.find((one) => one.id === id);
    const voices = existing
      ? this.#config.gptsovits.voices.map((one) => (one.id === id ? voice : one))
      : [...this.#config.gptsovits.voices, voice];
    await this.#write({ ...this.#config, gptsovits: { ...this.#config.gptsovits, voices } });
    if (existing && existing.refAudio !== voice.refAudio && !voices.some((one) => one.refAudio === existing.refAudio)) {
      await this.deleteManagedAudio(existing.refAudio);
    }
    return voice;
  }

  async deleteGptSovitsVoice(id: string): Promise<boolean> {
    await this.reload();
    const target = this.#config.gptsovits.voices.find((one) => one.id === id);
    if (!target) return false;
    const voices = this.#config.gptsovits.voices.filter((one) => one.id !== id);
    await this.#write({ ...this.#config, gptsovits: { ...this.#config.gptsovits, voices } });
    if (!voices.some((one) => one.refAudio === target.refAudio)) await this.deleteManagedAudio(target.refAudio);
    return true;
  }

  async upsertOpenAiEndpoint(
    input: Omit<OpenAiTtsEndpoint, 'id' | 'voices' | 'apiKey'> & {
      readonly id?: string | undefined;
      readonly voices: readonly (Omit<OpenAiTtsEndpoint['voices'][number], 'id'> & { readonly id?: string | undefined })[];
    },
  ): Promise<OpenAiTtsEndpoint> {
    await this.reload();
    const id = input.id?.trim() || makeVoiceId('oa');
    const existing = this.#config.openai.find((one) => one.id === id);
    const voices = input.voices.map((voice) => ({
      id: voice.id?.trim() || makeVoiceId('v'),
      name: voice.name,
      voice: voice.voice,
      ...(voice.model?.trim() ? { model: voice.model.trim() } : {}),
    }));
    for (const [field, value] of Object.entries(input.extra ?? {})) {
      if (isSecretExtraField(field) && value.trim()) this.secrets.setEndpointExtraSecret(id, field, value.trim());
    }
    const cleanInput = stripEndpointSecrets({ ...input, id, apiKey: undefined, voices, name: input.name, model: input.model, responseFormat: input.responseFormat, baseUrl: input.baseUrl });
    const endpoint = OpenAiTtsEndpointSchema.parse({ ...cleanInput, apiKey: undefined, voices });
    const openai = existing
      ? this.#config.openai.map((one) => (one.id === id ? endpoint : one))
      : [...this.#config.openai, endpoint];
    await this.#write({ ...this.#config, openai });
    return endpoint;
  }

  async deleteOpenAiEndpoint(id: string): Promise<boolean> {
    await this.reload();
    const target = this.#config.openai.find((one) => one.id === id);
    if (!target) return false;
    await this.#write({ ...this.#config, openai: this.#config.openai.filter((one) => one.id !== id) });
    this.secrets.setOpenAiKey('', id);
    this.secrets.setEndpointKey(id, '');
    for (const field of secretExtraFieldIds(target.kind)) {
      this.secrets.setEndpointExtraSecret(id, field, '');
    }
    return true;
  }

  toGptSovitsView(status: GptSovitsStatus): GptSovitsView {
    const gs = this.#config.gptsovits;
    return {
      enabled: gs.enabled,
      mode: gs.mode,
      baseUrl: gs.baseUrl,
      installDir: gs.installDir,
      defaultInstallDir: this.defaultGptSovitsDir,
      command: gs.command,
      version: gs.version,
      device: gs.device,
      mirror: gs.mirror,
      pipMirror: gs.pipMirror,
      repoUrl: gs.repoUrl,
      repoBranch: gs.repoBranch,
      idleMinutes: gs.idleMinutes,
      hasKey: this.secrets.gptSovitsKey() !== null,
      status,
      install: { state: 'idle', step: '', progress: 0, logs: [] },
      voices: gs.voices.map((voice) => ({ ...voice, managedAudio: isManagedRefAudio(voice.refAudio) })),
    };
  }

  toOpenAiViews(): OpenAiTtsEndpointView[] {
    return this.#config.openai.map(({ apiKey: _apiKey, ...rest }) => ({
      ...rest,
      hasKey: this.mainKeyFor(rest.kind, rest.id) !== null,
    }));
  }

  mainKeyFor(kind: string | undefined, id: string): string | null {
    return !kind || kind === 'openai-like' ? this.secrets.openAiKey(id) : this.secrets.endpointKey(id);
  }

  async #write(next: TtsConfig): Promise<void> {
    const clean = TtsConfigSchema.parse(withoutKeys(next));
    await mkdir(this.paths.ttsDir, { recursive: true, mode: 0o700 });
    await writeFile(`${this.configPath}.part`, `${JSON.stringify(clean, null, 2)}\n`, { mode: 0o600 });
    await rename(`${this.configPath}.part`, this.configPath);
    await stat(this.configPath).catch(() => undefined);
    this.#config = clean;
  }
}
