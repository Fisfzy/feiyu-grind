import type { DshRecordMigration } from './types';
import { DSH_RECORD_VERSION } from './types';

export class UnsupportedDshRecordVersionError extends Error {
  constructor(readonly version: number) {
    super(`Unsupported DSH record version: ${String(version)}`);
    this.name = 'UnsupportedDshRecordVersionError';
  }
}

export class MissingDshRecordMigrationError extends Error {
  constructor(readonly version: number) {
    super(`Missing DSH record migration from version ${String(version)}`);
    this.name = 'MissingDshRecordMigrationError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function builtinMigration(domain: string, table: string, fromVersion: number): DshRecordMigration | undefined {
  if (fromVersion !== 0 || DSH_RECORD_VERSION !== 1) return undefined;
  return (raw, { key }) => {
    if (!isRecord(raw)) return raw;
    const next: Record<string, unknown> = { ...raw };
    if (next.v === undefined) next.v = 1;
    if (domain === 'dtcourse' && table === 'courses') {
      if (next.sessionId === undefined) next.sessionId = key;
      if (next.rounds === undefined) next.rounds = [];
      if (next.lastLesson === undefined) next.lastLesson = 0;
    } else if (domain === 'wblecture' && table === 'lectures') {
      if (next.sessionId === undefined) next.sessionId = key;
    } else if (domain === 'wblecture' && table === 'segments') {
      const lastSep = key.lastIndexOf('--');
      if (next.sessionId === undefined && lastSep > 0) next.sessionId = key.slice(0, lastSep);
      if (next.id === undefined && lastSep > 0) next.id = key.slice(lastSep + 2);
      if (next.seq === undefined) next.seq = 1;
      if (next.createdAt === undefined) next.createdAt = '1970-01-01T00:00:00.000Z';
    } else if (domain === 'wblecture' && table === 'jots') {
      if (next.sessionId === undefined) next.sessionId = key;
      if (next.jots === undefined) next.jots = [];
    } else if (domain === 'dtstudy' && table === 'sessions') {
      if (next.sessionId === undefined) next.sessionId = key;
      if (next.mode === undefined) next.mode = 'course';
      if (next.openedAt === undefined) next.openedAt = '1970-01-01T00:00:00.000Z';
    }
    return next;
  };
}

export function migrateDshRecordVersion(
  domain: string,
  table: string,
  fromVersion: number,
  value: unknown,
  key: string,
  custom?: Readonly<Record<number, DshRecordMigration>>,
): unknown {
  if (!Number.isInteger(fromVersion) || fromVersion < 0 || fromVersion > DSH_RECORD_VERSION) {
    throw new UnsupportedDshRecordVersionError(fromVersion);
  }
  let current: unknown = value;
  for (let version = fromVersion; version < DSH_RECORD_VERSION; version += 1) {
    const customStep = custom?.[version];
    const baseStep = builtinMigration(domain, table, version);
    const migrate = customStep ?? baseStep;
    if (!migrate) throw new MissingDshRecordMigrationError(version);
    current = migrate(current, { key, domain, table });
    if (customStep && baseStep) current = baseStep(current, { key, domain, table });
  }
  return current;
}
