import { z } from 'zod';

import { GrindError } from './errors';
import { isAbsolutePathString, normalizeVaultRoot } from './paths';

export const AGENT_BACKEND_KINDS = ['dsh', 'claude', 'codex', 'custom'] as const;
export type AgentBackendKind = (typeof AGENT_BACKEND_KINDS)[number];

export const GrindLocaleSchema = z.enum(['zh', 'en']);
export type GrindLocale = z.infer<typeof GrindLocaleSchema>;

export const ReasoningEffortSchema = z.enum(['default', 'low', 'medium', 'high']);
export type ReasoningEffort = z.infer<typeof ReasoningEffortSchema>;

/** Local Whisper is intentionally restricted to loopback HTTP endpoints. */
export function isLocalWhisperUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return true;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    return url.protocol === 'http:' && (host === '127.0.0.1' || host === 'localhost' || host === '::1');
  } catch {
    return false;
  }
}

export const LocalWhisperUrlSchema = z.string().trim().refine(isLocalWhisperUrl, {
  error: 'Local Whisper URL must be empty or an http:// loopback URL',
});

/**
 * Non-secret settings persisted through `Plugin.loadData()/saveData()` under the
 * plugin id `feiyu-grind`. Secrets never live here: they go to Obsidian
 * SecretStorage under the keys in SECRET_STORAGE_KEYS.
 */
export const GrindSettingsSchema = z.object({
  schemaVersion: z.literal(1),
  backend: z.enum(AGENT_BACKEND_KINDS),
  cliPath: z.string(),
  customCommand: z.string(),
  customArgs: z.array(z.string()),
  model: z.string(),
  effort: ReasoningEffortSchema,
  vaultRoot: z.string().min(1),
  defaultCourseKind: z.enum(['short', 'long']),
  locale: GrindLocaleSchema,
  picturesEnabled: z.boolean(),
  localWhisperUrl: LocalWhisperUrlSchema,
  externalStorageDir: z
    .string()
    .refine((value) => value === '' || isAbsolutePathString(value), 'External storage directory must be an absolute path or empty'),
});

export type GrindSettings = z.infer<typeof GrindSettingsSchema>;

export const DEFAULT_GRIND_SETTINGS: GrindSettings = {
  schemaVersion: 1,
  backend: 'dsh',
  cliPath: '',
  customCommand: '',
  customArgs: [],
  model: '',
  effort: 'default',
  vaultRoot: 'DSH-Grind',
  defaultCourseKind: 'short',
  locale: 'zh',
  picturesEnabled: true,
  localWhisperUrl: '',
  externalStorageDir: '',
};

/** Obsidian SecretStorage IDs (lowercase letters, digits and dashes only). */
export const SECRET_STORAGE_KEYS = {
  deepseekApiKey: 'deepseek-api-key',
  openaiCompatibleTtsApiKey: 'openai-tts-api-key',
} as const;

export type SecretStorageKey = (typeof SECRET_STORAGE_KEYS)[keyof typeof SECRET_STORAGE_KEYS];

export function normalizeGrindSettings(raw: unknown): GrindSettings {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_GRIND_SETTINGS, customArgs: [...DEFAULT_GRIND_SETTINGS.customArgs] };
  }
  const record = raw as Record<string, unknown>;
  const shape = GrindSettingsSchema.shape;
  const merged: Record<string, unknown> = { ...DEFAULT_GRIND_SETTINGS };
  for (const key of Object.keys(shape) as (keyof GrindSettings)[]) {
    if (!(key in record) || record[key] === undefined) continue;
    if (key === 'vaultRoot' && typeof record[key] === 'string') {
      try {
        merged.vaultRoot = normalizeVaultRoot(record[key]);
      } catch {
        merged.vaultRoot = DEFAULT_GRIND_SETTINGS.vaultRoot;
      }
      continue;
    }
    const parsed = shape[key].safeParse(record[key]);
    if (parsed.success) merged[key] = parsed.data;
  }
  return GrindSettingsSchema.parse(merged);
}

export function validateCustomBackend(settings: GrindSettings): void {
  if (settings.backend === 'custom' && settings.customCommand.trim().length === 0) {
    throw new GrindError('validation', '自定义后端需要填写启动命令');
  }
}
