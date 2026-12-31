import { FileSystemAdapter } from '@test/obsidian/mock';
import type { Vault } from 'obsidian';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import { asCourseId } from '@/contracts/ids';
import {
  assertNoSecrets,
  CorruptRecordError,
  decodeStoredRecord,
  encodeStoredRecord,
  KeyedWriteQueue,
  STORAGE_SCHEMA_VERSION,
} from '@/core/store';
import {
  createVaultPaths,
  DesktopVaultPathAdapter,
  ensureCourseWorkspaceCwd,
  getDesktopVaultBasePath,
  normalizeVaultFilePath,
  resolveCourseWorkspaceCwd,
} from '@/platform/vault';

import { deferred, makeMockApp, rawVault } from './testUtils';

describe('KeyedWriteQueue and SerialWriteQueue primitives', () => {
  it('serializes work per key while different keys run independently', async () => {
    const queue = new KeyedWriteQueue();
    const gate = deferred();
    const order: string[] = [];

    const first = queue.run('course-a', async () => {
      order.push('a1-start');
      await gate.promise;
      order.push('a1-end');
      return 1;
    });
    const second = queue.run('course-a', async () => {
      order.push('a2');
      return 2;
    });
    const other = queue.run('course-b', async () => {
      order.push('b1');
      return 9;
    });

    expect(await other).toBe(9);
    expect(order).toEqual(['a1-start', 'b1']);
    gate.resolve();
    expect(await Promise.all([first, second])).toEqual([1, 2]);
    expect(order).toEqual(['a1-start', 'b1', 'a1-end', 'a2']);
  });

  it('keeps draining after a rejected task and honors pre-start cancellation', async () => {
    const queue = new KeyedWriteQueue();
    const calls: number[] = [];
    await expect(
      queue.run('k', async () => {
        calls.push(1);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await queue.run('k', () => 2)).toBe(2);
    expect(calls).toEqual([1]);

    const controller = new AbortController();
    controller.abort();
    let ran = false;
    await expect(
      queue.run('k', () => {
        ran = true;
      }, controller.signal),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(ran).toBe(false);
    expect(queue.pendingCount()).toBe(0);
  });
});

describe('storage envelope, schema versions and secret guard', () => {
  const schema = z.object({ title: z.string() });

  it('round-trips envelopes and upgrades legacy flat records and older schema versions', () => {
    const encoded = encodeStoredRecord({ title: 'hello' }, 3);
    const decoded = decodeStoredRecord(encoded, { schema });
    expect(decoded).toMatchObject({ value: { title: 'hello' }, revision: 3, schemaVersion: STORAGE_SCHEMA_VERSION });

    const legacy = decodeStoredRecord(JSON.stringify({ title: 'old', revision: 4 }), { schema });
    expect(legacy).toMatchObject({ value: { title: 'old' }, revision: 4 });

    const migrated = decodeStoredRecord(
      JSON.stringify({ schemaVersion: 1, revision: 7, data: { name: 'migrated' } }),
      {
        schema,
        schemaVersion: 2,
        migrations: { 1: (value) => ({ title: (value as { name: string }).name }) },
      },
    );
    expect(migrated).toEqual({ value: { title: 'migrated' }, revision: 7, schemaVersion: 2, migrated: true });
  });

  it('marks broken records corrupt without throwing away newer-version files', () => {
    expect(() => decodeStoredRecord('{not-json', { schema })).toThrow(CorruptRecordError);
    expect(() => decodeStoredRecord(JSON.stringify({ schemaVersion: 1, revision: 2, data: {} }), { schema })).toThrow(
      CorruptRecordError,
    );
    const caught = (() => {
      try {
        decodeStoredRecord(JSON.stringify({ schemaVersion: 99, revision: 1, data: { title: 'x' } }), { schema });
        return null;
      } catch (error) {
        return error;
      }
    })();
    expect(GrindError.is(caught)).toBe(true);
    expect((caught as GrindError).code).toBe('conflict');
  });

  it('rejects secret-like fields recursively', () => {
    expect(() => assertNoSecrets({ nested: { apiKey: 'sk-secret-123456789' } })).toThrowError(/敏感字段/);
    expect(() => assertNoSecrets({ mcpToken: 'route-secret' })).toThrowError(GrindError);
    expect(() => assertNoSecrets({ plan: { rev: 2, topic: '正常内容' } })).not.toThrow();
  });
});

describe('Vault path normalization and desktop ACP cwd adaptation', () => {
  it('normalizes Vault paths through Obsidian normalizePath and rejects escapes', () => {
    expect(normalizeVaultFilePath('DSH-Grind\\courses\\c1\\course.json')).toBe('DSH-Grind/courses/c1/course.json');
    expect(normalizeVaultFilePath('DSH-Grind//courses/./c1/course.json')).toBe('DSH-Grind/courses/c1/course.json');
    expect(() => normalizeVaultFilePath('DSH-Grind/courses/../secret.json')).toThrowError(GrindError);
    expect(() => normalizeVaultFilePath('/absolute/course.json')).toThrowError(GrindError);
    expect(() => createVaultPaths('/')).toThrowError(GrindError);
  });

  it('resolves desktop FileSystemAdapter roots and course-scoped ACP cwd only', async () => {
    const app = makeMockApp();
    const mockVault = rawVault(app);
    mockVault.adapter = new FileSystemAdapter('/Users/test/Documents/My Vault');
    const paths = createVaultPaths('DSH-Grind');

    expect(getDesktopVaultBasePath(mockVault as unknown as Vault)).toBe('/Users/test/Documents/My Vault');
    expect(resolveCourseWorkspaceCwd(mockVault as unknown as Vault, asCourseId('c1'))).toBe(
      '/Users/test/Documents/My Vault/DSH-Grind/workspaces/c1',
    );

    const cwd = await ensureCourseWorkspaceCwd(mockVault as unknown as Vault, asCourseId('c1'), { paths, instructions: '# Custom scope\n' });
    expect(cwd).toBe('/Users/test/Documents/My Vault/DSH-Grind/workspaces/c1');
    expect(cwd).not.toBe(getDesktopVaultBasePath(mockVault as unknown as Vault));
    const file = mockVault.getFileByPath('DSH-Grind/workspaces/c1/AGENTS.md');
    expect(file).not.toBeNull();
    expect(await mockVault.read(file!)).toBe('# Custom scope\n');

    const adapter = new DesktopVaultPathAdapter(mockVault as unknown as Vault, paths);
    expect(adapter.courseWorkspaceCwd(asCourseId('c1'))).toBe(cwd);

    mockVault.adapter = { getFullPath: (p: string) => p } as unknown as FileSystemAdapter;
    expect(() => getDesktopVaultBasePath(mockVault as unknown as Vault)).toThrowError(GrindError);
  });
});
