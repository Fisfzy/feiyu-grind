import type { z } from 'zod';

import { GrindError } from '../../contracts/errors';
import type { VaultPaths } from '../../contracts/paths';
import type { LibraryRepository, RepositorySnapshot } from '../../contracts/repositories';
import type { Book, BookPage } from '../../core/model/book/types';
import type { SchemaMigration } from '../../core/store';
import { bookFromBookFile } from './pathMatchers';
import { LibraryBookSchema, LibraryBookTextSchema } from './schemas';
import type { UpdateMutator, VaultHost, VaultRepositoryOptions } from './types';
import { normalizeRepositoryOptions, resolveVault } from './types';
import { VaultJsonFile } from './VaultJsonFile';
import { VaultRepositoryBase } from './VaultRepositoryBase';
import { acquireVaultContext } from './VaultStorageContext';

export interface VaultLibraryRepositoryOptions<TBook, TText> extends VaultRepositoryOptions<TBook> {
  readonly textSchema?: z.ZodType<TText>;
  readonly textMigrations?: Readonly<Record<number, SchemaMigration>>;
}

export class VaultLibraryRepository<TLibraryBook = Book, TLibraryText = BookPage[]>
  extends VaultRepositoryBase<TLibraryBook>
  implements LibraryRepository<TLibraryBook, TLibraryText>
{
  private readonly paths: VaultPaths;
  private readonly textFileOptions: { schema: z.ZodType<TLibraryText>; schemaVersion?: number; migrations?: Readonly<Record<number, SchemaMigration>> };
  private readonly textFiles = new Map<string, VaultJsonFile<TLibraryText>>();

  constructor(host: VaultHost, options?: VaultLibraryRepositoryOptions<TLibraryBook, TLibraryText> | string) {
    const opts: VaultLibraryRepositoryOptions<TLibraryBook, TLibraryText> =
      typeof options === 'string' ? { root: options } : (options ?? {});
    const baseOpts = normalizeRepositoryOptions<TLibraryBook>(opts, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, baseOpts);
    const { context } = acquired;
    const paths = context.paths;
    super(context, baseOpts, () => {
      if (acquired.releaseOnDispose) context.release();
    }, LibraryBookSchema as unknown as z.ZodType<TLibraryBook>, {
      matchPath: (path) => {
        const bookId = bookFromBookFile(path, paths.libraryDir);
        return bookId ? { key: bookId, bookId } : null;
      },
    });
    this.paths = paths;
    this.textFileOptions = {
      schema: opts.textSchema ?? (LibraryBookTextSchema as unknown as z.ZodType<TLibraryText>),
      ...(opts.schemaVersion !== undefined ? { schemaVersion: opts.schemaVersion } : {}),
      ...(opts.textMigrations !== undefined
        ? { migrations: opts.textMigrations }
        : opts.migrations !== undefined
          ? { migrations: opts.migrations }
          : {}),
    };
  }

  async listBooks(signal?: AbortSignal): Promise<readonly TLibraryBook[]> {
    this.assertOpen();
    const bookIds = this.context.vault
      .getFiles()
      .map((file) => bookFromBookFile(file.path, this.paths.libraryDir))
      .filter((id): id is string => id !== null);
    const loaded = await Promise.all(bookIds.map((id) => this.loadBook(id, signal)));
    return loaded.filter((s): s is RepositorySnapshot<TLibraryBook> => s !== null).map((s) => s.value);
  }

  async loadBook(bookId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLibraryBook> | null> {
    this.assertOpen();
    return this.file(this.paths.bookFile(bookId)).load(signal);
  }

  async saveBook(bookId: string, book: TLibraryBook, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TLibraryBook>> {
    this.assertOpen();
    return this.file(this.paths.bookFile(bookId)).save(book, expectedRevision, signal);
  }

  updateBook(bookId: string, mutator: UpdateMutator<TLibraryBook>, signal?: AbortSignal): Promise<RepositorySnapshot<TLibraryBook>> {
    this.assertOpen();
    return this.file(this.paths.bookFile(bookId)).update(mutator, signal);
  }

  async loadBookText(bookId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLibraryText> | null> {
    this.assertOpen();
    return this.textFile(bookId).load(signal);
  }

  async saveBookText(bookId: string, text: TLibraryText, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TLibraryText>> {
    this.assertOpen();
    return this.textFile(bookId).save(text, expectedRevision, signal);
  }

  async deleteBook(bookId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    const bookFile = this.file(this.paths.bookFile(bookId));
    const textFile = this.textFile(bookId);
    await this.context.queue.run(this.context.queueKeyFor(this.paths.bookFile(bookId)), async () => {
      const bookSnapshot = await bookFile.readUnlocked(signal);
      if ((bookSnapshot?.revision ?? null) !== expectedRevision) {
        throw new GrindError('revision_conflict', `教材 revision 冲突: ${bookId}`, {
          details: { expectedRevision, actualRevision: bookSnapshot?.revision ?? null },
        });
      }
      const textSnapshot = await textFile.readUnlocked(signal);
      if (bookSnapshot) await bookFile.deleteUnlocked(expectedRevision, signal);
      if (textSnapshot) await textFile.deleteUnlocked(textSnapshot.revision, signal);
    }, signal);
  }

  override dispose(): void {
    super.dispose();
    this.textFiles.clear();
  }

  private textFile(bookId: string): VaultJsonFile<TLibraryText> {
    const path = this.paths.bookTextFile(bookId);
    const existing = this.textFiles.get(path);
    if (existing) return existing;
    const created = new VaultJsonFile<TLibraryText>(this.context, path, this.textFileOptions);
    this.textFiles.set(path, created);
    return created;
  }
}
