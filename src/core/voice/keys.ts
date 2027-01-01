import { SECRET_STORAGE_KEYS } from '../../contracts/settings';

export interface SecretStorageLike {
  getSecret(id: string): string | null;
  setSecret(id: string, secret: string): void;
}

export const VOICE_SECRET_IDS = {
  deepseekApiKey: SECRET_STORAGE_KEYS.deepseekApiKey,
  openAiApiKey: SECRET_STORAGE_KEYS.openaiCompatibleTtsApiKey,
  gptSovitsApiKey: 'gpt-sovits-api-key',
} as const;

export function openAiEndpointSecretId(endpointId: string): string {
  const clean = endpointId.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `openai-tts-${clean || 'default'}`;
}

export function serviceExtraSecretId(endpointId: string, field: string): string {
  const cleanEndpoint = endpointId.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const cleanField = field.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  return `tts-extra-${cleanEndpoint || 'default'}-${cleanField || 'field'}`;
}

/** Reads API keys exclusively from Obsidian SecretStorage; keys never enter config files. */
export class VoiceSecrets {
  constructor(private readonly storage: SecretStorageLike | undefined) {}

  private read(id: string): string | null {
    try {
      const value = this.storage?.getSecret(id);
      return value && value.trim().length > 0 ? value.trim() : null;
    } catch {
      return null;
    }
  }

  deepseekKey(): string | null {
    return this.read(VOICE_SECRET_IDS.deepseekApiKey);
  }

  openAiKey(endpointId?: string): string | null {
    if (endpointId) {
      const own = this.read(openAiEndpointSecretId(endpointId));
      if (own) return own;
    }
    return this.read(VOICE_SECRET_IDS.openAiApiKey);
  }

  gptSovitsKey(): string | null {
    return this.read(VOICE_SECRET_IDS.gptSovitsApiKey);
  }

  hasDeepSeekKey(): boolean {
    return this.deepseekKey() !== null;
  }

  setDeepSeekKey(value: string): void {
    this.storage?.setSecret(VOICE_SECRET_IDS.deepseekApiKey, value.trim());
  }

  setOpenAiKey(value: string, endpointId?: string): void {
    const id = endpointId ? openAiEndpointSecretId(endpointId) : VOICE_SECRET_IDS.openAiApiKey;
    this.storage?.setSecret(id, value.trim());
  }

  setGptSovitsKey(value: string): void {
    this.storage?.setSecret(VOICE_SECRET_IDS.gptSovitsApiKey, value.trim());
  }

  /** Endpoint-specific key only, with no fallback to the legacy global OpenAI key. */
  endpointKey(endpointId: string): string | null {
    return this.read(openAiEndpointSecretId(endpointId));
  }

  setEndpointKey(endpointId: string, value: string): void {
    this.storage?.setSecret(openAiEndpointSecretId(endpointId), value.trim());
  }

  endpointExtraSecret(endpointId: string, field: string): string | null {
    return this.read(serviceExtraSecretId(endpointId, field));
  }

  setEndpointExtraSecret(endpointId: string, field: string, value: string): void {
    this.storage?.setSecret(serviceExtraSecretId(endpointId, field), value.trim());
  }

  secretValues(): readonly string[] {
    return [this.deepseekKey(), this.openAiKey(), this.gptSovitsKey()].filter((one): one is string => one !== null);
  }
}
