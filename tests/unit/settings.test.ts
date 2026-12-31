import { describe, expect, it } from 'vitest';

import { GrindError } from '@/contracts/errors';
import {
  DEFAULT_GRIND_SETTINGS,
  GrindSettingsSchema,
  normalizeGrindSettings,
  validateCustomBackend,
} from '@/contracts/settings';

describe('GrindSettings model', () => {
  it('defaults to DSH, Chinese UI, short course and non-root DSH-Grind vault dir', () => {
    expect(DEFAULT_GRIND_SETTINGS.backend).toBe('dsh');
    expect(DEFAULT_GRIND_SETTINGS.locale).toBe('zh');
    expect(DEFAULT_GRIND_SETTINGS.defaultCourseKind).toBe('short');
    expect(DEFAULT_GRIND_SETTINGS.vaultRoot).toBe('DSH-Grind');
    expect(DEFAULT_GRIND_SETTINGS).not.toHaveProperty('hotkeys');
  });

  it('falls back cleanly on non-object data and validates against Zod schema', () => {
    for (const raw of [null, undefined, 42, 'str', []]) {
      expect(normalizeGrindSettings(raw)).toEqual(DEFAULT_GRIND_SETTINGS);
    }
    const result = normalizeGrindSettings({ backend: 'claude', model: 'sonnet' });
    expect(GrindSettingsSchema.safeParse(result).success).toBe(true);
  });

  it('isolates invalid fields instead of wiping valid settings', () => {
    const result = normalizeGrindSettings({
      backend: 'not-a-backend',
      cliPath: '/usr/local/bin/dsh',
      model: 'deepseek-reasoner',
      locale: 'en',
      effort: 'invalid-effort',
      vaultRoot: 'Custom\\GrindData\\',
    });
    expect(result.backend).toBe('dsh');
    expect(result.effort).toBe('default');
    expect(result.cliPath).toBe('/usr/local/bin/dsh');
    expect(result.model).toBe('deepseek-reasoner');
    expect(result.locale).toBe('en');
    expect(result.vaultRoot).toBe('Custom/GrindData');
  });

  it('never normalizes vaultRoot to the Vault root and returns fresh array instances', () => {
    for (const root of ['/', '.', '', '../escape']) {
      expect(normalizeGrindSettings({ vaultRoot: root }).vaultRoot).toBe('DSH-Grind');
    }
    const first = normalizeGrindSettings({ customArgs: ['a'] });
    first.customArgs.push('b');
    expect(normalizeGrindSettings(null).customArgs).toEqual([]);
    expect(DEFAULT_GRIND_SETTINGS.customArgs).toEqual([]);
  });

  it('requires customCommand when backend is custom', () => {
    const custom = { ...DEFAULT_GRIND_SETTINGS, backend: 'custom' as const };
    expect(() => validateCustomBackend(custom)).toThrowError(GrindError);
    expect(() => validateCustomBackend({ ...custom, customCommand: '/bin/agent' })).not.toThrow();
  });
});
