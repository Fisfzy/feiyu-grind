import type { EventRef, FileManager, TFile, Vault } from 'obsidian';

import { GrindError } from '../../contracts/errors';
import type { Logger } from '../../contracts/logger';
import { createLogger } from '../../contracts/logger';
import type { VaultPaths } from '../../contracts/paths';
import { createVaultPaths } from '../../contracts/paths';
import type { RepositorySnapshot } from '../../contracts/repositories';
import { KeyedWriteQueue } from '../../core/store';
import type { CorruptRecordReport, VaultRepositoryOptions } from './types';
import { ensureVaultFolder, normalizeVaultFilePath, resolveVaultPaths } from './VaultPaths';

export interface ContextChangeEvent {
  readonly path: string;
  readonly source: 'local' | 'external';
  readonly snapshot: RepositorySnapshot<unknown> | null;
}

export interface VaultExternalEvent {
  readonly path: string;
  readonly deleted: boolean;
}

const registry = new WeakMap<Vault, Map<string, VaultStorageContext>>();

export class VaultStorageContext {
  readonly vault: Vault;
  readonly paths: VaultPaths;
  readonly queue = new KeyedWriteQueue();
  readonly logger: Logger;
  readonly observed = new Map<string, { readonly revision: number; readonly fingerprint: string }>();

  private readonly eventRefs: EventRef[] = [];
  private readonly writingCounts = new Map<string, number>();
  private readonly changeListeners = new Set<(event: ContextChangeEvent) => void>();
  private readonly externalListeners = new Set<(event: VaultExternalEvent) => void | Promise<void>>();
  private readonly corruptionListeners = new Set<(report: CorruptRecordReport) => void>();
  private readonly corruptionReports: CorruptRecordReport[] = [];
  private readonly fileManager: FileManager | undefined;
  private readonly useSystemTrash: boolean;
  private refCount = 1;
  private disposed = false;

  constructor(vault: Vault, options: Pick<VaultRepositoryOptions, 'root' | 'paths' | 'logger' | 'fileManager' | 'useSystemTrash'> = {}) {
    this.vault = vault;
    this.paths = options.paths ?? createVaultPaths(options.root);
    this.logger = options.logger ?? createLogger();
    this.fileManager = options.fileManager;
    this.useSystemTrash = options.useSystemTrash ?? true;
    this.eventRefs.push(
      this.vault.on('create', (file) => this.handleVaultEvent(file.path, false)),
      this.vault.on('modify', (file) => this.handleVaultEvent(file.path, false)),
      this.vault.on('delete', (file) => this.handleVaultEvent(file.path, true)),
      this.vault.on('rename', (file) => this.handleVaultEvent(file.path, false)),
    );
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  retain(): this {
    if (this.disposed) throw new GrindError('storage', 'Vault 存储上下文已释放');
    this.refCount += 1;
    return this;
  }

  release(): void {
    this.refCount -= 1;
    if (this.refCount <= 0) this.disposeNow();
  }

  dispose(): void {
    this.disposeNow();
  }

  addChangeListener(listener: (event: ContextChangeEvent) => void): () => void {
    this.assertOpen();
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  addExternalListener(listener: (event: VaultExternalEvent) => void | Promise<void>): () => void {
    this.assertOpen();
    this.externalListeners.add(listener);
    return () => {
      this.externalListeners.delete(listener);
    };
  }

  addCorruptionListener(listener: (report: CorruptRecordReport) => void): () => void {
    this.assertOpen();
    this.corruptionListeners.add(listener);
    return () => {
      this.corruptionListeners.delete(listener);
    };
  }

  corruptions(): readonly CorruptRecordReport[] {
    return [...this.corruptionReports];
  }

  clearCorruptions(): void {
    this.corruptionReports.length = 0;
  }

  queueKeyFor(path: string): string {
    const normalized = normalizeVaultFilePath(path);
    const coursesPrefix = `${this.paths.coursesDir}/`;
    if (normalized.startsWith(coursesPrefix)) {
      const courseId = normalized.slice(coursesPrefix.length).split('/')[0];
      if (courseId) return `course:${courseId}`;
    }
    const libraryPrefix = `${this.paths.libraryDir}/`;
    if (normalized.startsWith(libraryPrefix)) {
      const bookId = normalized.slice(libraryPrefix.length).split('/')[0];
      if (bookId) return `book:${bookId}`;
    }
    return `file:${normalized}`;
  }

  isWriting(path: string): boolean {
    return (this.writingCounts.get(path) ?? 0) > 0;
  }

  async runTracked<T>(path: string, operation: () => Promise<T>, extraPaths: readonly string[] = []): Promise<T> {
    const tracked = [path, ...extraPaths];
    for (const entry of tracked) this.writingCounts.set(entry, (this.writingCounts.get(entry) ?? 0) + 1);
    try {
      return await operation();
    } finally {
      for (const entry of tracked) {
        const next = (this.writingCounts.get(entry) ?? 1) - 1;
        if (next <= 0) this.writingCounts.delete(entry);
        else this.writingCounts.set(entry, next);
      }
    }
  }

  async ensureParent(filePath: string): Promise<void> {
    const normalized = normalizeVaultFilePath(filePath);
    const slash = normalized.lastIndexOf('/');
    if (slash > 0) await ensureVaultFolder(this.vault, normalized.slice(0, slash));
  }

  emitChange(event: ContextChangeEvent): void {
    for (const listener of [...this.changeListeners]) {
      try {
        listener(event);
      } catch (error) {
        this.logger.warn('Vault change listener failed', { error: error instanceof Error ? error.message : String(error) });
      }
    }
  }

  async quarantineFile(file: TFile, rawText: string, reason: string): Promise<CorruptRecordReport> {
    const originalPath = file.path;
    const stamp = Date.now();
    let backupPath = `${originalPath}.bak.${String(stamp)}`;
    let suffix = 0;
    while (this.vault.getAbstractFileByPath(backupPath)) {
      suffix += 1;
      backupPath = `${originalPath}.bak.${String(stamp)}-${String(suffix)}`;
    }
    backupPath = normalizeVaultFilePath(backupPath);

    await this.runTracked(
      originalPath,
      async () => {
        try {
          await this.vault.rename(file, backupPath);
        } catch {
          await this.vault.create(backupPath, rawText);
          await this.deleteFile(file);
        }
      },
      [backupPath],
    );

    const report: CorruptRecordReport = {
      path: originalPath,
      backupPath,
      reason,
      at: new Date().toISOString(),
    };
    this.corruptionReports.push(report);
    this.observed.delete(originalPath);
    this.logger.warn('Quarantined corrupt Vault record', { path: originalPath, backupPath, reason });
    for (const listener of [...this.corruptionListeners]) {
      try {
        listener(report);
      } catch (error) {
        this.logger.warn('Corruption listener failed', { error: error instanceof Error ? error.message : String(error) });
      }
    }
    return report;
  }

  async flush(): Promise<void> {
    await Promise.resolve();
    await this.queue.onIdle();
    await Promise.resolve();
  }

  private assertOpen(): void {
    if (this.disposed) throw new GrindError('storage', 'Vault 存储上下文已释放');
  }

  private handleVaultEvent(path: string, deleted: boolean): void {
    if (this.disposed || this.externalListeners.size === 0) return;
    const normalized = path.replace(/\\/g, '/');
    const rootPrefix = `${this.paths.root}/`;
    if (!normalized.startsWith(rootPrefix)) return;
    if (!normalized.endsWith('.json') || normalized.includes('.bak.')) return;
    if (this.isWriting(normalized)) return;
    const event: VaultExternalEvent = { path: normalized, deleted };
    for (const listener of [...this.externalListeners]) {
      try {
        const result = listener(event);
        void Promise.resolve(result).catch((error: unknown) => {
          this.logger.warn('External Vault change handler failed', {
            path: normalized,
            error: error instanceof Error ? error.message : String(error),
          });
        });
      } catch (error) {
        this.logger.warn('External Vault change listener threw', {
          path: normalized,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  private disposeNow(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const ref of this.eventRefs.splice(0)) this.vault.offref(ref);
    this.changeListeners.clear();
    this.externalListeners.clear();
    this.corruptionListeners.clear();
    this.observed.clear();
    this.writingCounts.clear();
    const byRoot = registry.get(this.vault);
    if (byRoot && byRoot.get(this.paths.root) === this) byRoot.delete(this.paths.root);
  }

  async deleteFile(file: TFile): Promise<void> {
    if (this.fileManager) {
      await this.fileManager.trashFile(file);
    } else {
      await this.vault.trash(file, this.useSystemTrash);
    }
  }

  static forRoot(
    vault: Vault,
    options: Pick<VaultRepositoryOptions, 'root' | 'paths' | 'logger' | 'fileManager' | 'useSystemTrash'> = {},
  ): VaultStorageContext {
    const paths = options.paths ?? resolveVaultPaths(options.root);
    let byRoot = registry.get(vault);
    if (!byRoot) {
      byRoot = new Map();
      registry.set(vault, byRoot);
    }
    const existing = byRoot.get(paths.root);
    if (existing && !existing.isDisposed) return existing.retain();
    const context = new VaultStorageContext(vault, {
      ...options,
      root: paths.root,
      paths,
    });
    byRoot.set(paths.root, context);
    return context;
  }
}

export function acquireVaultContext(
  vault: Vault,
  options: VaultRepositoryOptions,
): { readonly context: VaultStorageContext; readonly releaseOnDispose: boolean } {
  if (options.context) return { context: options.context, releaseOnDispose: false };
  return {
    context: VaultStorageContext.forRoot(vault, options),
    releaseOnDispose: true,
  };
}
