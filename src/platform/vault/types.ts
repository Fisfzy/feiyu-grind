import type { App, FileManager, Vault } from 'obsidian';
import type { z } from 'zod';

import { GrindError } from '../../contracts/errors';
import type { CourseId } from '../../contracts/ids';
import type { Logger } from '../../contracts/logger';
import type { VaultPaths } from '../../contracts/paths';
import type { RepositorySnapshot } from '../../contracts/repositories';
import type { SchemaMigration } from '../../core/store';
import type { VaultStorageContext } from './VaultStorageContext';

export interface CorruptRecordReport {
  readonly path: string;
  readonly backupPath: string;
  readonly reason: string;
  readonly at: string;
}

export interface VaultRepositoryOptions<TValue = unknown> {
  readonly root?: string;
  readonly paths?: VaultPaths;
  readonly logger?: Logger;
  readonly schema?: z.ZodType<TValue>;
  readonly schemaVersion?: number;
  readonly migrations?: Readonly<Record<number, SchemaMigration>>;
  readonly onCorruptRecord?: (report: CorruptRecordReport) => void;
  readonly fileManager?: FileManager;
  readonly useSystemTrash?: boolean;
  /** Pre-built shared context. When omitted, a context shared per (vault, root) is acquired and released on dispose(). */
  readonly context?: VaultStorageContext;
}

export type VaultHost = Vault | App;

export function isVaultHostApp(input: VaultHost): input is App {
  return typeof input === 'object' && input !== null && 'vault' in input;
}

export function resolveVault(input: VaultHost): Vault {
  if (isVaultHostApp(input)) {
    if (!input.vault) throw new GrindError('validation', 'App 缺少 Vault 实例');
    return input.vault;
  }
  return input;
}

export interface PathMatch {
  readonly key: string;
  readonly courseId?: CourseId;
  readonly lessonId?: string;
  readonly quizNo?: number;
  readonly bookId?: string;
}

export interface RepositoryChange<T> extends PathMatch {
  readonly path: string;
  readonly source: 'local' | 'external';
  readonly snapshot: RepositorySnapshot<T> | null;
}

export type RepositoryChangeListener<T> = (change: RepositoryChange<T>) => void;

export type UpdateMutator<T> = (current: T | null, currentRevision: number | null) => T | Promise<T>;

export function normalizeRepositoryOptions<T>(
  options?: VaultRepositoryOptions<T> | string,
  host?: VaultHost,
): VaultRepositoryOptions<T> {
  const base: VaultRepositoryOptions<T> = typeof options === 'string' ? { root: options } : (options ?? {});
  const fileManager = base.fileManager ?? (host && isVaultHostApp(host) ? host.fileManager : undefined);
  return fileManager ? { ...base, fileManager } : base;
}
