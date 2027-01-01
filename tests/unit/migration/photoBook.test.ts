import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { migrateDshHistory } from '@/core/migration';
import { createVaultRepositories } from '@/platform/vault';

import { makeBook, makeMockApp } from '../vault/testUtils';

it('migrates photo all.pdf under both names without shadowing a dedicated file.pdf', async () => {
  const root = await mkdtemp(join(tmpdir(), 'photo-book-'));
  const app = makeMockApp();
  const bundle = createVaultRepositories(app);
  const files = new Map<string, Uint8Array>();
  const binaries = {
    exists: async (path: string) => files.has(path),
    read: async (path: string) => files.get(path) ?? null,
    write: async (path: string, bytes: Uint8Array | ArrayBuffer) => { files.set(path, new Uint8Array(bytes)); },
    delete: async (path: string) => { files.delete(path); },
  };
  const combined = new TextEncoder().encode('%PDF-1.4 photos');
  const original = new TextEncoder().encode('%PDF-1.4 original');
  const ids = ['b0123456789', 'b123456789a'] as const;
  try {
    await mkdir(join(root, 'storages', 'dtcourse', 'courses'), { recursive: true });
    for (const id of ids) {
      const dir = join(root, 'diagnostic-tutor', 'books', id);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, 'book.json'), JSON.stringify({ ...makeBook(id), kind: 'photos' }));
      await writeFile(join(dir, 'all.pdf'), combined);
      if (id === ids[1]) await writeFile(join(dir, 'file.pdf'), original);
    }
    const report = await migrateDshHistory({ sourceDir: root, vault: app.vault, repositories: bundle, binaries });
    expect(report.failures).toEqual([]);
    expect([...files.get(bundle.paths.bookCombinedPdfFile(ids[0]))!]).toEqual([...combined]);
    expect([...files.get(bundle.paths.bookPdfFile(ids[0]))!]).toEqual([...combined]);
    expect([...files.get(bundle.paths.bookPdfFile(ids[1]))!]).toEqual([...original]);
  } finally {
    await bundle.dispose();
    await rm(root, { recursive: true, force: true });
  }
});
