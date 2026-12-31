import type { z } from 'zod';

import { GrindError } from '../../contracts/errors';

export const STORAGE_SCHEMA_VERSION = 1;

export type SchemaMigration = (value: unknown) => unknown;

export interface StoredEnvelope<T> {
  readonly schemaVersion: number;
  readonly revision: number;
  readonly data: T;
}

export interface DecodedStoredRecord<T> {
  readonly value: T;
  readonly revision: number;
  readonly schemaVersion: number;
  readonly migrated: boolean;
}

export interface DecodeStoredOptions<T> {
  readonly schema: z.ZodType<T>;
  readonly schemaVersion?: number;
  readonly migrations?: Readonly<Record<number, SchemaMigration>>;
}

export class CorruptRecordError extends Error {
  readonly details: Readonly<Record<string, unknown>> | undefined;

  constructor(message: string, options: { cause?: unknown; details?: Readonly<Record<string, unknown>> } = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'CorruptRecordError';
    this.details = options.details;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

export function encodeStoredRecord<T>(value: T, revision: number, schemaVersion = STORAGE_SCHEMA_VERSION): string {
  if (!Number.isInteger(revision) || revision < 1) {
    throw new GrindError('validation', 'Vault revision 必须是 >= 1 的整数');
  }
  if (!validVersion(schemaVersion)) {
    throw new GrindError('validation', '存储 Schema 版本必须是正整数');
  }
  const envelope: StoredEnvelope<T> = { schemaVersion, revision, data: value };
  return `${JSON.stringify(envelope, null, 2)}\n`;
}

export function decodeStoredRecord<T>(raw: string, options: DecodeStoredOptions<T>): DecodedStoredRecord<T> {
  const targetVersion = options.schemaVersion ?? STORAGE_SCHEMA_VERSION;
  if (!validVersion(targetVersion)) {
    throw new GrindError('validation', '目标存储 Schema 版本必须是正整数');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw) as unknown;
  } catch (error) {
    throw new CorruptRecordError('JSON 解析失败', { cause: error });
  }

  let revision = 1;
  let data: unknown = parsedJson;
  let version = targetVersion;

  if (isPlainRecord(parsedJson)) {
    const hasEnvelopeMarker = 'schemaVersion' in parsedJson;
    if (hasEnvelopeMarker) {
      const rawVersion: unknown = parsedJson.schemaVersion;
      if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 0) {
        throw new CorruptRecordError('存储 Schema 版本字段非法');
      }
      version = rawVersion;
      if (version > targetVersion) {
        throw new GrindError('conflict', 'Vault 文件由更新版本的插件写入，拒绝覆盖', {
          details: { reason: 'unsupported_schema_version', schemaVersion: version, supportedSchemaVersion: targetVersion },
        });
      }
      if (!('data' in parsedJson)) throw new CorruptRecordError('存储信封缺少 data 字段');
      data = parsedJson.data;
    } else {
      const copy: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(parsedJson)) {
        if (key !== 'revision' && key !== 'schemaVersion') copy[key] = entry;
      }
      data = copy;
    }

    if ('revision' in parsedJson) {
      if (!Number.isInteger(parsedJson.revision) || (parsedJson.revision as number) < 1) {
        throw new CorruptRecordError('存储 revision 字段非法');
      }
      revision = parsedJson.revision as number;
    }
  }

  if (version < targetVersion) {
    for (let current = version; current < targetVersion; current += 1) {
      const migrate = options.migrations?.[current];
      if (!migrate) throw new CorruptRecordError(`缺少存储 Schema v${current} -> v${current + 1} 迁移函数`);
      try {
        data = migrate(data);
      } catch (error) {
        throw new CorruptRecordError('存储 Schema 迁移失败', { cause: error });
      }
    }
  }

  const validated = options.schema.safeParse(data);
  if (!validated.success) {
    throw new CorruptRecordError('记录未通过 Schema 校验', {
      details: { issues: validated.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) },
    });
  }

  return {
    value: validated.data,
    revision,
    schemaVersion: targetVersion,
    migrated: version !== targetVersion,
  };
}
