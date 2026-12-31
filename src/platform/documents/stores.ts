import { mkdir, readdir, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

import { GrindError } from '../../contracts/errors';
import type { BinaryAssetRepository } from '../../contracts/repositories';
import { assertSafeKey } from '../../core/documents/artifacts';
import type { ArtifactStore } from '../../core/documents/types';

let tmpCounter = 0;

export class FileArtifactStore implements ArtifactStore {
  private readonly root: string;

  constructor(root: string) {
    this.root = resolve(root);
  }

  private pathFor(key: string): string {
    assertSafeKey(key);
    const full = resolve(this.root, ...key.split('/'));
    if (!full.startsWith(`${this.root}${sep}`)) {
      throw new GrindError('validation', '工件路径越界，拒绝读写', { details: { reason: 'unsafe-path' } });
    }
    return full;
  }

  async readBinary(key: string): Promise<Uint8Array | null> {
    const path = this.pathFor(key);
    try {
      const data = await readFile(path);
      return new Uint8Array(data);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  async writeBinary(key: string, data: Uint8Array): Promise<void> {
    const path = this.pathFor(key);
    await mkdir(dirname(path), { recursive: true });
    tmpCounter += 1;
    const tmp = `${path}.${String(process.pid)}.${String(tmpCounter)}.tmp`;
    try {
      await writeFile(tmp, data);
      await rename(tmp, path);
    } finally {
      await unlink(tmp).catch(() => undefined);
    }
  }

  async readJson<T>(key: string): Promise<T | null> {
    const bytes = await this.readBinary(key);
    if (!bytes) return null;
    try {
      return JSON.parse(new TextDecoder().decode(bytes)) as T;
    } catch {
      return null;
    }
  }

  async writeJson(key: string, value: unknown): Promise<void> {
    await this.writeBinary(key, new TextEncoder().encode(JSON.stringify(value)));
  }

  async exists(key: string): Promise<boolean> {
    return (await this.readBinary(key)) !== null;
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }

  async removePrefix(prefix: string): Promise<void> {
    if (prefix.endsWith('/')) {
      assertSafeKey(`${prefix}item`);
      await rm(resolve(this.root, ...prefix.slice(0, -1).split('/')), { recursive: true, force: true });
      return;
    }
    const parts = prefix.split('/');
    const leaf = parts.pop() ?? '';
    const dirKey = parts.join('/');
    const dir = dirKey ? this.pathFor(dirKey) : this.root;
    assertSafeKey(prefix);
    const entries = await readdir(dir).catch(() => [] as string[]);
    await Promise.all(entries.filter((entry) => entry.startsWith(leaf)).map((entry) => rm(resolve(dir, entry), { recursive: true, force: true })));
  }
}

const MAPPED_SUBDIRS: readonly string[] = ['file.pdf', 'meta.json', 'ocr-state.json', 'index-state.json', 'photo-hashes.json'];

/** ArtifactStore over T10 Vault BinaryAssetRepository, storing under <prefix>/library/<bookId>/. */
export class VaultArtifactStore implements ArtifactStore {
  constructor(
    private readonly binaries: BinaryAssetRepository,
    private readonly prefix = 'DSH-Grind',
  ) {}

  private vaultPath(key: string): string {
    assertSafeKey(key);
    if (key.startsWith('books/')) return `${this.prefix}/library/${key.slice('books/'.length)}`;
    return `${this.prefix}/documents-cache/${key}`;
  }

  readBinary(key: string): Promise<Uint8Array | null> {
    return this.binaries.read(this.vaultPath(key));
  }

  writeBinary(key: string, data: Uint8Array): Promise<void> {
    return this.binaries.write(this.vaultPath(key), data);
  }

  async readJson<T>(key: string): Promise<T | null> {
    const bytes = await this.readBinary(key);
    if (!bytes) return null;
    try {
      return JSON.parse(new TextDecoder().decode(bytes)) as T;
    } catch {
      return null;
    }
  }

  async writeJson(key: string, value: unknown): Promise<void> {
    await this.writeBinary(key, new TextEncoder().encode(JSON.stringify(value)));
  }

  exists(key: string): Promise<boolean> {
    return this.binaries.exists(this.vaultPath(key));
  }

  async remove(key: string): Promise<void> {
    await this.binaries.delete(this.vaultPath(key));
  }

  async removePrefix(prefix: string): Promise<void> {
    if (prefix.startsWith('books/') && prefix.endsWith('/')) {
      const bookId = prefix.slice('books/'.length, -1);
      if (!/^[A-Za-z0-9_-]+$/.test(bookId)) return;
      for (const sub of MAPPED_SUBDIRS) await this.remove(`books/${bookId}/${sub}`);
    }
  }

}
