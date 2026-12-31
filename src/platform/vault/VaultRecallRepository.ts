import type { z } from 'zod';

import type { RecallRepository, RepositorySnapshot } from '../../contracts/repositories';
import type { RecallRecord } from '../../core/model/recall';
import type { RecallState } from './schemas';
import { RecallStateSchema } from './schemas';
import type { UpdateMutator, VaultHost, VaultRepositoryOptions } from './types';
import { normalizeRepositoryOptions, resolveVault } from './types';
import { VaultRepositoryBase } from './VaultRepositoryBase';
import { acquireVaultContext } from './VaultStorageContext';

export class VaultRecallRepository<TRecallState = RecallRecord[]>
  extends VaultRepositoryBase<TRecallState>
  implements RecallRepository<TRecallState>
{
  private readonly recallPath: string;

  constructor(host: VaultHost, options?: VaultRepositoryOptions<TRecallState> | string) {
    const opts = normalizeRepositoryOptions(options, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, opts);
    const { context } = acquired;
    const recallPath = context.paths.recallFile;
    super(context, opts, () => {
      if (acquired.releaseOnDispose) context.release();
    }, RecallStateSchema as unknown as z.ZodType<TRecallState>, {
      matchPath: (path) => (path === recallPath ? { key: 'recall' } : null),
    });
    this.recallPath = recallPath;
  }

  async load(signal?: AbortSignal): Promise<RepositorySnapshot<TRecallState> | null> {
    this.assertOpen();
    return this.file(this.recallPath).load(signal);
  }

  async save(value: TRecallState, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TRecallState>> {
    this.assertOpen();
    return this.file(this.recallPath).save(value, expectedRevision, signal);
  }

  async update(mutator: UpdateMutator<TRecallState>, signal?: AbortSignal): Promise<RepositorySnapshot<TRecallState>> {
    this.assertOpen();
    return this.file(this.recallPath).update(mutator, signal);
  }

  async delete(expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    return this.file(this.recallPath).delete(expectedRevision, signal);
  }

  reload(signal?: AbortSignal): Promise<RepositorySnapshot<TRecallState> | null> {
    return this.load(signal);
  }
}

export type DefaultRecallState = RecallState;
