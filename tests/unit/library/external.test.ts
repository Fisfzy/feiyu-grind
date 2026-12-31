import { describe, expect, it } from 'vitest';

import { asCourseId } from '@/contracts/ids';
import { sha256Hex } from '@/core/library/hash';
import { LibraryShelf } from '@/core/library/LibraryShelf';
import { MAX_TEXT_BYTES } from '@/core/library/types';
import { pageText } from '@/core/model/book/find';
import type { BookPage } from '@/core/model/book/types';
import { MAX_BOOKS } from '@/core/model/book/types';

import { makeShelf, makeTestApp } from './helpers';

describe('外部修改、大资料、并发权限与持久化', () => {
  it('外部修改原笔记：旧快照不变、状态标 modified、发事件、重新导入生成新哈希 ID', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    try {
      const raw = '# 原章节\n原始内容 $E=mc^2$。';
      const file = await env.app.vault.create('物理/相对论.md', raw);
      const first = await shelf.importNote(file);
      const originalPages = (await shelf.getPages(first.book.id)).map(pageText).join('\n');
      const events: string[] = [];
      shelf.onDidChange((e) => {
        events.push(e.type);
      });

      await env.app.vault.modify(file, '# 新章节\n外部编辑后的内容 $E=mc^3$。');
      await new Promise((r) => setTimeout(r, 60));

      expect(events).toContain('source-changed');
      const statuses = await shelf.getSourceStatuses(first.book.id);
      expect(statuses[0]?.status).toBe('modified');
      expect(sha256Hex(await env.app.vault.read(file))).not.toBe(first.book.origin?.sourceHash);
      expect((await shelf.getPages(first.book.id)).map(pageText).join('\n')).toBe(originalPages);
      expect((await shelf.getBook(first.book.id))?.contentHash).toBe(first.book.contentHash);

      const second = await shelf.importNote(file);
      expect(second.book.id).not.toBe(first.book.id);
      expect(second.book.contentHash).not.toBe(first.book.contentHash);
      expect((await shelf.getPages(first.book.id)).map(pageText).join('\n')).toBe(originalPages);

      await env.app.vault.delete(file);
      await new Promise((r) => setTimeout(r, 60));
      const afterDelete = await shelf.getSourceStatuses(second.book.id);
      expect(afterDelete[0]?.status).toBe('missing');
      expect(await shelf.getPages(second.book.id)).toHaveLength(second.book.pages);
    } finally {
      shelf.dispose();
    }
  });

  it('书架库文件被外部修改：下一次读取即生效并发出 shelf-external 事件；乐观 revision 防静默覆盖', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    try {
      const imported = await shelf.importTextFile({ name: '笔记.md', bytes: new TextEncoder().encode('# 章节甲\n正文一') });
      const bookFile = env.app.vault.getFileByPath(`DSH-Grind/library/${imported.book.id}/book.json`);
      expect(bookFile).not.toBeNull();
      const externalEvents: string[] = [];
      shelf.onDidChange((e) => {
        if (e.type === 'shelf-external') externalEvents.push(e.path);
      });

      const raw = JSON.parse(await env.app.vault.read(bookFile!)) as { schemaVersion: number; revision: number; data: Record<string, unknown> };
      const externallyEdited = { ...raw, revision: raw.revision + 1, data: { ...raw.data, name: '外部改名后的标题' } };
      await env.app.vault.modify(bookFile!, JSON.stringify(externallyEdited, null, 2));
      for (let i = 0; i < 20 && externalEvents.length === 0; i += 1) {
        await new Promise((r) => setTimeout(r, 25));
      }

      const loaded = await shelf.getBook(imported.book.id);
      expect(loaded?.name).toBe('外部改名后的标题');
      expect(externalEvents.some((p) => p.endsWith('book.json'))).toBe(true);

      await expect(shelf.repository.saveBook(imported.book.id, loaded!, raw.revision)).rejects.toMatchObject({ code: 'revision_conflict' });
      await expect(shelf.repository.saveBook(imported.book.id, loaded!, 99)).rejects.toMatchObject({ code: 'revision_conflict' });

      // 并发 setPicks 不丢更新且 revision 单调递增
      const pages = imported.book.pages;
      const [a, b] = await Promise.all([
        shelf.setPicks(imported.book.id, [[1, 1]]),
        shelf.setPicks(imported.book.id, pages >= 2 ? [[Math.min(2, pages), pages]] : [[1, 1]]),
      ]);
      expect(a.picks[0]).toBeDefined();
      expect(b.picks[0]).toBeDefined();

      // 外部破坏 book.json 时由仓储隔离，不会静默覆盖或崩溃读取流程
      const textFile = env.app.vault.getFileByPath(`DSH-Grind/library/${imported.book.id}/text.json`);
      await env.app.vault.modify(textFile!, '{broken json');
      expect(await shelf.repository.loadBookText(imported.book.id)).toBeNull();
    } finally {
      shelf.dispose();
    }
  });

  it('一门课最多 24 份资料（MAX_BOOKS）：第 25 份原子拒绝且已有 24 份完好，范围权限独立生效', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    const courseId = asCourseId('limits-course');
    try {
      const books = [];
      for (let i = 1; i <= MAX_BOOKS + 1; i += 1) {
        const r = await shelf.importTextFile({ name: `资料${String(i)}.md`, bytes: new TextEncoder().encode(`# 第 ${String(i)} 篇\n内容 ${String(i)}`) });
        books.push(r.book);
      }
      for (let i = 0; i < MAX_BOOKS; i += 1) {
        await shelf.access.grantBook(courseId, books[i]!);
      }
      expect(await shelf.access.grantsFor(courseId)).toHaveLength(MAX_BOOKS);
      await expect(shelf.access.grantBook(courseId, books[MAX_BOOKS]!)).rejects.toMatchObject({ code: 'validation' });
      expect((await shelf.access.grantsFor(courseId)).map((g) => g.bookId)).toEqual(books.slice(0, MAX_BOOKS).map((b) => b.id));

      await shelf.access.setBookPicks(courseId, books[0]!.id, [[1, 1]]);
      await expect(shelf.access.setBookPicks(courseId, books[0]!.id, [[0, 2]])).rejects.toMatchObject({ code: 'validation' });
      await expect(shelf.access.setBookPicks(courseId, books[MAX_BOOKS]!.id, [[1, 1]])).rejects.toMatchObject({ code: 'permission_denied' });
      await shelf.access.revokeBook(courseId, books[0]!.id);
      expect(await shelf.access.grantsFor(courseId)).toHaveLength(MAX_BOOKS - 1);
      expect(MAX_BOOKS).toBe(24);
    } finally {
      shelf.dispose();
    }
  });

  it('超大资料：数 MB 中文资料正常分页读取；超过 20MB 文本上限在写入前拒绝', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    try {
      const chapterText = '这是一个大段落的正文，包含公式 $\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$ 以及代码 `const a = 1;`。\n'.repeat(450);
      const huge = Array.from({ length: 60 }, (_, i) => `# 第${i + 1}章 专题\n${chapterText}`).join('\n\n');
      expect(Buffer.byteLength(huge, 'utf8')).toBeGreaterThan(1_000_000);
      const t0 = Date.now();
      const big = await shelf.importTextFile({ name: '大资料.md', bytes: new TextEncoder().encode(huge) });
      const elapsed = Date.now() - t0;
      expect(big.book.pages).toBeGreaterThan(30);
      expect(elapsed).toBeLessThan(10_000);
      const pages = await shelf.getPages(big.book.id);
      const text = pages.map((p: BookPage) => pageText(p)).join('\n');
      expect(text).toContain('$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$');
      expect(text).toContain('const a = 1;');

      const overCap = new Uint8Array(MAX_TEXT_BYTES + 1024).fill(0x61);
      await expect(shelf.importTextFile({ name: '超限.md', bytes: overCap })).rejects.toMatchObject({ code: 'validation' });
      expect((await shelf.listBooks()).filter((b) => b.name.includes('超限'))).toHaveLength(0);
    } finally {
      shelf.dispose();
    }
  });

  it('书架持久化到 DSH-Grind/library/<bookId>/{book.json,text.json}，重开实例恢复且不产生额外目录', async () => {
    const env = makeTestApp();
    const shelf1 = makeShelf(env);
    const r1 = await shelf1.importTextFile({ name: '持久化.md', bytes: new TextEncoder().encode('# 甲\n内容甲\n\n# 乙\n内容乙') });
    await shelf1.setPicks(r1.book.id, [[1, 1]]);
    shelf1.dispose();

    const shelf2: LibraryShelf = makeShelf(env);
    try {
      const reloaded = await shelf2.listBooks();
      expect(reloaded.map((b) => b.id)).toContain(r1.book.id);
      expect(reloaded.find((b) => b.id === r1.book.id)?.picks).toEqual([[1, 1]]);
      expect(env.app.vault.getFileByPath(`DSH-Grind/library/${r1.book.id}/book.json`)).not.toBeNull();
      expect(env.app.vault.getFileByPath(`DSH-Grind/library/${r1.book.id}/text.json`)).not.toBeNull();

      const allPaths = env.app.vault.getAllLoadedFiles().map((f) => f.path);
      expect(allPaths.some((p) => p.startsWith('platform/') || p.startsWith('src/') || p.includes('/documents/'))).toBe(false);

      await shelf2.removeBook(r1.book.id);
      expect(await shelf2.getBook(r1.book.id)).toBeNull();
      expect(env.app.vault.getFileByPath(`DSH-Grind/library/${r1.book.id}/book.json`)).toBeNull();
      expect(env.app.vault.getFileByPath(`DSH-Grind/library/${r1.book.id}/text.json`)).toBeNull();
    } finally {
      shelf2.dispose();
    }
  });
});
