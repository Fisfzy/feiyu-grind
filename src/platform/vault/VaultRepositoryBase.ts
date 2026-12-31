import type { z } from 'zod';

import { GrindError } from '../../contracts/errors';
import type { RepositorySnapshot } from '../../contracts/repositories';
import type { PathMatch, RepositoryChange, RepositoryChangeListener, VaultRepositoryOptions } from './types';
import { VaultJsonFile, type VaultJsonFileOptions } from './VaultJsonFile';
import type { ContextChangeEvent, VaultExternalEvent, VaultStorageContext } from './VaultStorageContext';

export interface VaultRepositorySpec {
  readonly matchPath: (path: string) => PathMatch | null;
}

export abstract class VaultRepositoryBase<T> {
  readonly context: VaultStorageContext;

  protected readonly itemSchema: z.ZodType<T>;
  protected readonly fileOptions: VaultJsonFileOptions<T>;

  protected readonly spec: VaultRepositorySpec;
  private readonly releaseContext: () => void;
  private readonly unsubscribers: (() => void)[] = [];
  private readonly listeners = new Set<RepositoryChangeListener<T>>();
  private readonly cache = new Map<string, VaultJsonFile<T>>();
  private disposed = false;

  protected constructor(
    context: VaultStorageContext,
    options: VaultRepositoryOptions<T>,
    releaseContext: () => void,
    defaultSchema: z.ZodType<T>,
    spec: VaultRepositorySpec,
  ) {
    this.context = context;
    this.releaseContext = releaseContext;
    this.itemSchema = options.schema ?? defaultSchema;
    this.fileOptions = {
      schema: this.itemSchema,
      ...(options.schemaVersion !== undefined ? { schemaVersion: options.schemaVersion } : {}),
      ...(options.migrations !== undefined ? { migrations: options.migrations } : {}),
    };
    this.spec = spec;

    if (options.onCorruptRecord) {
      this.unsubscribers.push(
        context.addCorruptionListener((report) => {
          if (!this.disposed && spec.matchPath(report.path)) options.onCorruptRecord?.(report);
        }),
      );
    }

    this.unsubscribers.push(context.addChangeListener((event) => this.handleContextChange(event)));
    this.unsubscribers.push(context.addExternalListener((event) => this.handleExternalEvent(event)));
  }

  subscribe(listener: RepositoryChangeListener<T>): () => void {
    this.assertOpen();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onDidChange(listener: RepositoryChangeListener<T>): () => void {
    return this.subscribe(listener);
  }

  listenerCount(): number {
    return this.listeners.size;
  }

  corruptions() {
    return this.context.corruptions().filter((report) => this.spec.matchPath(report.path) !== null);
  }

  flush(): Promise<void> {
    return this.context.flush();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const dispose of this.unsubscribers.splice(0)) dispose();
    this.listeners.clear();
    this.cache.clear();
    this.releaseContext();
  }

  protected file(path: string): VaultJsonFile<T> {
    const existing = this.cache.get(path);
    if (existing) return existing;
    const created = new VaultJsonFile<T>(this.context, path, this.fileOptions);
    this.cache.set(path, created);
    return created;
  }

  protected assertOpen(): void {
    if (this.disposed) throw new GrindError('storage', 'Vault 仓储已释放');
  }

  private handleContextChange(event: ContextChangeEvent): void {
    if (this.disposed) return;
    const match = this.spec.matchPath(event.path);
    if (!match) return;
    const change: RepositoryChange<T> = {
      ...match,
      path: event.path,
      source: event.source,
      snapshot: event.snapshot as RepositorySnapshot<T> | null,
    };
    for (const listener of [...this.listeners]) {
      try {
        listener(change);
      } catch (error) {
        this.context.logger.warn('Repository change listener failed', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  private async handleExternalEvent(event: VaultExternalEvent): Promise<void> {
    if (this.disposed) return;
    const match = this.spec.matchPath(event.path);
    if (!match) return;
    const file = this.file(event.path);

    await this.context.queue.run(this.context.queueKeyFor(event.path), async () => {
      if (this.disposed) return;
      const previous = this.context.observed.get(event.path);
      const snapshot = await file.readUnlocked();
      const nextFingerprint = snapshot ? JSON.stringify(snapshot.value) : null;
      const changed =
        snapshot !== null
          ? !previous || previous.revision !== snapshot.revision || previous.fingerprint !== nextFingerprint
          : previous !== undefined || event.deleted;
      if (changed) {
        this.context.emitChange({
          path: event.path,
          source: 'external',
          snapshot: snapshot,
        });
      }
    });
  }
}
