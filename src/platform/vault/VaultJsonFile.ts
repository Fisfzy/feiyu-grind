import { TFile } from 'obsidian';
import type { z } from 'zod';

import { GrindError } from '../../contracts/errors';
import type { RepositorySnapshot } from '../../contracts/repositories';
import type { DecodedStoredRecord, SchemaMigration } from '../../core/store';
import {
  assertNoSecrets,
  assertNotAborted,
  CorruptRecordError,
  decodeStoredRecord,
  encodeStoredRecord,
} from '../../core/store';
import type { UpdateMutator } from './types';
import { normalizeVaultFilePath } from './VaultPaths';
import type { VaultStorageContext } from './VaultStorageContext';

export interface VaultJsonFileOptions<T> {
  readonly schema: z.ZodType<T>;
  readonly schemaVersion?: number;
  readonly migrations?: Readonly<Record<number, SchemaMigration>>;
}

export class VaultJsonFile<T> {
  readonly path: string;
  private readonly schema: z.ZodType<T>;
  private readonly schemaVersion: number | undefined;
  private readonly migrations: Readonly<Record<number, SchemaMigration>> | undefined;

  constructor(
    private readonly context: VaultStorageContext,
    path: string,
    options: VaultJsonFileOptions<T>,
  ) {
    this.path = normalizeVaultFilePath(path);
    this.schema = options.schema;
    this.schemaVersion = options.schemaVersion;
    this.migrations = options.migrations;
  }

  async load(signal?: AbortSignal): Promise<RepositorySnapshot<T> | null> {
    return this.context.queue.run(this.context.queueKeyFor(this.path), () => this.readUnlocked(signal), signal);
  }

  async save(value: T, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<T>> {
    const validated = this.validate(value);
    return this.context.queue.run(
      this.context.queueKeyFor(this.path),
      () => this.writeUnlocked(validated, expectedRevision, signal),
      signal,
    );
  }

  delete(expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    return this.context.queue.run(
      this.context.queueKeyFor(this.path),
      () => this.deleteUnlocked(expectedRevision, signal),
      signal,
    );
  }

  async deleteUnlocked(expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    this.assertExpectedParam(expectedRevision);
    assertNotAborted(signal);
    const current = await this.readUnlocked(signal);
    const file = this.getFile();
    const actualRevision = current && file ? current.revision : null;
    if (actualRevision !== expectedRevision) {
      throw new GrindError('revision_conflict', `Vault 记录删除 revision 冲突: ${this.path}`, {
        details: { path: this.path, expectedRevision, actualRevision },
      });
    }
    if (!file) return;

    try {
      await this.context.runTracked(this.path, () => this.context.deleteFile(file));
    } catch (error) {
      throw new GrindError('storage', `Vault 文件删除失败: ${this.path}`, { cause: error });
    }
    this.context.observed.delete(this.path);
    this.context.emitChange({ path: this.path, source: 'local', snapshot: null });
  }

  update(mutator: UpdateMutator<T>, signal?: AbortSignal): Promise<RepositorySnapshot<T>> {
    return this.context.queue.run(
      this.context.queueKeyFor(this.path),
      async () => {
        assertNotAborted(signal);
        const current = await this.readUnlocked(signal);
        const next = await mutator(current ? current.value : null, current ? current.revision : null);
        assertNotAborted(signal);
        const validated = this.validate(next);
        return this.writeUnlocked(validated, current ? current.revision : null, signal);
      },
      signal,
    );
  }

  validate(value: T): T {
    assertNoSecrets(value, this.path);
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      throw new GrindError('validation', `记录未通过 Schema 校验: ${this.path}`, {
        details: { issues: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) },
      });
    }
    assertNoSecrets(parsed.data, this.path);
    return parsed.data;
  }

  async readUnlocked(signal?: AbortSignal): Promise<RepositorySnapshot<T> | null> {
    assertNotAborted(signal);
    const entry = this.context.vault.getAbstractFileByPath(this.path);
    if (!entry) {
      this.context.observed.delete(this.path);
      return null;
    }
    if (!(entry instanceof TFile)) {
      throw new GrindError('storage', `Vault 路径不是文件: ${this.path}`);
    }
    let raw: string;
    try {
      raw = await this.context.vault.read(entry);
    } catch (error) {
      if (!this.getFile()) {
        this.context.observed.delete(this.path);
        return null;
      }
      throw new GrindError('storage', `读取 Vault 文件失败: ${this.path}`, { cause: error });
    }
    assertNotAborted(signal);
    try {
      const snapshot = this.toSnapshot(this.decodeText(raw));
      this.context.observed.set(this.path, {
        revision: snapshot.revision,
        fingerprint: JSON.stringify(snapshot.value),
      });
      return snapshot;
    } catch (error) {
      if (error instanceof CorruptRecordError) {
        await this.context.quarantineFile(entry, raw, error.message);
        return null;
      }
      throw error;
    }
  }

  private toSnapshot(decoded: DecodedStoredRecord<T>): RepositorySnapshot<T> {
    return { value: decoded.value, revision: decoded.revision };
  }

  private decodeText(raw: string): DecodedStoredRecord<T> {
    return decodeStoredRecord(raw, {
      schema: this.schema,
      ...(this.schemaVersion !== undefined ? { schemaVersion: this.schemaVersion } : {}),
      ...(this.migrations !== undefined ? { migrations: this.migrations } : {}),
    });
  }

  private getFile(): TFile | null {
    const entry = this.context.vault.getAbstractFileByPath(this.path);
    return entry instanceof TFile ? entry : null;
  }

  private async writeUnlocked(value: T, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<T>> {
    this.assertExpectedParam(expectedRevision);
    assertNotAborted(signal);
    const current = await this.readUnlocked(signal);
    const file = this.getFile();
    const actualRevision = current && file ? current.revision : null;
    if (actualRevision !== expectedRevision) {
      throw new GrindError('revision_conflict', `Vault 记录 revision 冲突: ${this.path}`, {
        details: { path: this.path, expectedRevision, actualRevision },
      });
    }

    const nextRevision = expectedRevision === null ? 1 : expectedRevision + 1;
    const nextText = encodeStoredRecord(value, nextRevision, this.schemaVersion);
    assertNotAborted(signal);

    if (file) {
      try {
        await this.context.runTracked(this.path, () =>
          this.context.vault.process(file, (latestText) => {
            const latest = this.decodeText(latestText);
            if (latest.revision !== expectedRevision) {
              throw new GrindError('revision_conflict', `Vault 文件在写入前已被外部修改: ${this.path}`);
            }
            return nextText;
          }),
        );
      } catch (error) {
        if (GrindError.is(error)) throw error;
        if (error instanceof CorruptRecordError || !this.getFile()) {
          throw new GrindError('revision_conflict', `Vault 文件在写入前已被外部修改或删除: ${this.path}`, { cause: error });
        }
        throw new GrindError('storage', `Vault 原子写入失败: ${this.path}`, { cause: error });
      }
    } else {
      try {
        await this.context.runTracked(this.path, async () => {
          await this.context.ensureParent(this.path);
          await this.context.vault.create(this.path, nextText);
        });
      } catch (error) {
        if (this.getFile()) {
          throw new GrindError('revision_conflict', `Vault 文件已存在，拒绝重复创建: ${this.path}`, { cause: error });
        }
        throw new GrindError('storage', `Vault 文件创建失败: ${this.path}`, { cause: error });
      }
    }

    this.context.observed.set(this.path, { revision: nextRevision, fingerprint: JSON.stringify(value) });
    const snapshot: RepositorySnapshot<T> = { value, revision: nextRevision };
    this.context.emitChange({ path: this.path, source: 'local', snapshot });
    return snapshot;
  }

  private assertExpectedParam(expectedRevision: number | null): void {
    if (expectedRevision !== null && (!Number.isInteger(expectedRevision) || expectedRevision < 1)) {
      throw new GrindError('validation', 'expectedRevision 必须是 null 或 >= 1 的整数');
    }
  }
}
