import type { AgentBackendKind } from '@/contracts/settings';
import { SECRET_STORAGE_KEYS } from '@/contracts/settings';

export interface SecretStorageLike {
  getSecret(id: string): string | null;
  setSecret(id: string, secret: string): void;
}

export const AGENT_SECRET_STORAGE_IDS = {
  deepseekApiKey: SECRET_STORAGE_KEYS.deepseekApiKey,
  legacyDshApiKey: 'dsh-api-key',
  anthropicApiKey: 'anthropic-api-key',
  openaiApiKey: 'openai-api-key',
} as const;

export type AgentSecretPurpose = 'dsh' | 'claude' | 'codex';

export function secretIdsForBackend(backend: AgentBackendKind): readonly string[] {
  switch (backend) {
    case 'dsh':
      return [AGENT_SECRET_STORAGE_IDS.deepseekApiKey, AGENT_SECRET_STORAGE_IDS.legacyDshApiKey];
    case 'claude':
      return [AGENT_SECRET_STORAGE_IDS.anthropicApiKey];
    case 'codex':
      return [AGENT_SECRET_STORAGE_IDS.openaiApiKey];
    case 'custom':
      return [];
  }
}

export function primarySecretIdForBackend(backend: AgentBackendKind): string | null {
  switch (backend) {
    case 'dsh':
      return AGENT_SECRET_STORAGE_IDS.deepseekApiKey;
    case 'claude':
      return AGENT_SECRET_STORAGE_IDS.anthropicApiKey;
    case 'codex':
      return AGENT_SECRET_STORAGE_IDS.openaiApiKey;
    case 'custom':
      return null;
  }
}

export function readFirstSecret(storage: SecretStorageLike | undefined, ids: readonly string[]): string | null {
  if (!storage) return null;
  for (const id of ids) {
    const value = storage.getSecret(id);
    if (value !== null && value.trim().length > 0) return value;
  }
  return null;
}

export function hasBackendSecret(storage: SecretStorageLike | undefined, backend: AgentBackendKind): boolean {
  return readFirstSecret(storage, secretIdsForBackend(backend)) !== null;
}

/** Empty or whitespace-only value clears the key (Obsidian SecretStorage has no delete API). */
export function writeBackendSecret(storage: SecretStorageLike, backend: AgentBackendKind, value: string): void {
  const primary = primarySecretIdForBackend(backend);
  if (!primary) throw new Error('Backend does not use a dedicated API key secret');
  const trimmed = value.trim();
  storage.setSecret(primary, trimmed);
  if (backend === 'dsh' && trimmed.length === 0) {
    storage.setSecret(AGENT_SECRET_STORAGE_IDS.legacyDshApiKey, '');
  }
}

export function buildProviderSecretEnv(
  backend: AgentBackendKind,
  storage: SecretStorageLike | undefined,
): Record<string, string> {
  const secret = readFirstSecret(storage, secretIdsForBackend(backend));
  if (!secret) return {};
  switch (backend) {
    case 'dsh':
      return { DEEPSEEK_API_KEY: secret };
    case 'claude':
      return { ANTHROPIC_API_KEY: secret };
    case 'codex':
      return { OPENAI_API_KEY: secret };
    case 'custom':
      return {};
  }
}

export function collectProviderSecretValues(storage: SecretStorageLike | undefined): string[] {
  if (!storage) return [];
  const values: string[] = [];
  for (const id of Object.values(AGENT_SECRET_STORAGE_IDS)) {
    const value = storage.getSecret(id);
    if (value && value.trim().length >= 4) values.push(value);
  }
  return values;
}
