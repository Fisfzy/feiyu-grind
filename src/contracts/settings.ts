import { z } from 'zod';

import { GrindError } from './errors';
import { normalizeVaultRoot } from './paths';

export const AGENT_BACKEND_KINDS = ['dsh', 'claude', 'codex', 'custom'] as const;
export type AgentBackendKind = (typeof AGENT_BACKEND_KINDS)[number];

export const GrindLocaleSchema = z.enum(['zh', 'en']);
export type GrindLocale = z.infer<typeof GrindLocaleSchema>;

export const ReasoningEffortSchema = z.enum(['default', 'low', 'medium', 'high']);
export type ReasoningEffort = z.infer<typeof ReasoningEffortSchema>;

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
};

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
