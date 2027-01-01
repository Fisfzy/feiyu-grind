import { describe, expect, it, vi } from 'vitest';

import { notesId, sha256Hex } from '@/core/library/hash';
import { resolveChapterSelection } from '@/core/library/selection';
import { MOST_NOTES } from '@/core/library/types';
import { pageText } from '@/core/model/book/find';
import { BOOK_ID } from '@/core/model/book/types';

import { makeShelf, makeTestApp } from './helpers';

describe('LibraryShelf：Vault 原生书架导入与元数据', () => {
  it('repairs old slide titles on reimport without changing the raw-byte identity or picks', async () => {
    const shelf = makeShelf(makeTestApp());
    const file = { name: 'notes.pptx', bytes: new Uint8Array([5, 6, 7]) };
    const pages = ['初速度', '加速度', '总位移'].map(title => ({
      w: 160, h: 90, lines: [
        { y: 0.05, h: 0.08, runs: [[0, 1, title]] },
        { y: 0.25, h: 0.18, runs: [[0, 1, 'v = u + at']] },
      ],
    }));
    shelf.registerDocumentBackend({
      id: 'slides', supports: () => true,
      importDocument: vi.fn().mockResolvedValue({
        name: 'Slides', kind: 'slides', pages, chapters: pages.map((_, i) => ({ title: 'v = u + at', level: 1, from: i + 1, to: i + 1 })),
      }),
    });
    try {
      const { book } = await shelf.importTextFile(file);
      expect(book.id).toBe('b' + sha256Hex(file.bytes).slice(0, 10));
      await shelf.setPicks(book.id, [[1, 1], [3, 3]]);
      const second = await shelf.importTextFile(file);
      expect(second.existed).toBe(true);
      expect(second.book.chapters.map(chapter => chapter.title)).toEqual(['初速度', '加速度', '总位移']);
      expect((await shelf.requireBook(book.id)).picks).toEqual([[1, 1], [3, 3]]);
      const snapshot = (await shelf.repository.loadBook(book.id))!;
      await shelf.repository.saveBook(book.id, { ...snapshot.value, index: { done: 3, preview: 1, state: 'reading' } }, snapshot.revision);
      expect((await shelf.listBooks())[0]?.index?.state).toBe('ready');
      expect((await shelf.importTextFile(file)).book.index?.state).toBe('ready');
      const nested = { ...book, chapters: [
        { title: 'A', from: 1, to: 2, level: 1 as const }, { title: 'a1', from: 1, to: 1, level: 2 as const },
        { title: 'a2', from: 2, to: 2, level: 2 as const }, { title: 'B', from: 3, to: 3, level: 1 as const },
      ] };
      expect(resolveChapterSelection(nested, { leafIndices: [1, 3] })).toEqual([[1, 1], [3, 3]]);
      expect(() => resolveChapterSelection(nested, { leafIndices: [0] })).toThrow();
    } finally {
      shelf.dispose();
    }
  });

  it('当前笔记：用 MetadataCache 读 title/Frontmatter/标签/链接、Vault.read 读正文，源笔记只读不动', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    try {
      const md = [
        '---',
        'title: 线性代数精讲',
        'tags: [数学, 考研]',
        'difficulty: 3',
        'token: keep-out',
        '---',
        '# 行列式',
        '见 [[矩阵论#逆矩阵|矩阵逆]]，公式 $A^{-1} = \\frac{1}{\\det A} A^*$ 与 `det(A)`。',
        '```js',
        'const x = a < b ? 1 : 0; // # 不是标题',
        '```',
      ].join('\n');
      const file = await env.app.vault.create('数学/线性代数.md', md);
      env.setMeta(file.path, {
        frontmatter: { title: '线性代数精讲', tags: ['数学', '考研'], difficulty: 3, token: 'keep-out' },
        tags: ['线代'],
        links: ['矩阵论'],
      });
      vi.spyOn(env.app.workspace, 'getActiveFile').mockReturnValue(file);
      const readSpy = vi.spyOn(env.app.vault, 'read');
      const cachedSpy = vi.spyOn(env.app.vault, 'cachedRead');

      const { book, existed } = await shelf.importCurrentNote();
      expect(existed).toBe(false);
      expect(book.id).toMatch(BOOK_ID);
      expect(book.name).toBe('线性代数精讲');
      expect(book.kind).toBe('text');
      expect(book.tags).toEqual(expect.arrayContaining(['数学', '考研', '线代']));
      expect(book.links).toContain('矩阵论');
      expect(book.origin?.frontmatter?.difficulty).toBe(3);
      expect(book.origin?.frontmatter?.token).toBeUndefined();
      expect(book.origin?.backlink).toContain('[[线性代数');
      expect(book.origin?.linktext).toBe('线性代数');
      expect(readSpy).toHaveBeenCalledWith(file);
      expect(cachedSpy).not.toHaveBeenCalled();

      const pages = await shelf.getPages(book.id);
      const all = pages.map(pageText).join('\n');
      expect(all).toContain('Tags: 数学, 考研');
      expect(all).toContain('$A^{-1} = \\frac{1}{\\det A} A^*$');
      expect(all).toContain('const x = a < b ? 1 : 0; // # 不是标题');
      expect(all).toContain('见 矩阵逆，公式');

      // 原笔记未被写入或修改
      expect(await env.app.vault.read(file)).toBe(md);
      expect(file.stat.mtime).toBeLessThanOrEqual(Date.now());

      // 原笔记反向链接解析回原文件，且能找到链向原笔记的其它笔记
      const other = await env.app.vault.create('复习清单.md', '见 [[线性代数]]');
      env.setMeta(other.path, { links: ['线性代数'] });
      expect(book.origins[0]).toBeDefined();
      expect(book.origin?.link).toBe('[[线性代数]]');
      expect(shelf.originBacklinkMarkdown(book)).toContain('[[线性代数|线性代数精讲]]');
      expect(await shelf.findSourceBacklinks(book.id)).toEqual(['复习清单.md']);
      const opened: string[] = [];
      vi.spyOn(env.app.workspace, 'openLinkText').mockImplementation((link) => {
        opened.push(link);
        return Promise.resolve();
      });
      await shelf.openOriginFile(book);
      expect(opened[0]).toBe('线性代数');
      shelf.dispose();
    } finally {
      shelf.dispose();
    }
  });

  it('选区导入：记录起止行与最近标题、内容哈希随选区变化、重复导入幂等', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    try {
      const raw = '# 微积分\n\n## 导数定义\n导数是极限 $f\'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}$。\n\n## 积分定义\n积分是求和。';
      const file = await env.app.vault.create('数学/微积分.md', raw);
      env.setMeta(file.path, {
        headings: [
          { heading: '微积分', level: 1, line: 0 },
          { heading: '导数定义', level: 2, line: 2 },
          { heading: '积分定义', level: 2, line: 5 },
        ],
      });
      vi.spyOn(env.app.workspace, 'getActiveFile').mockReturnValue(file);

      const sel1 = await shelf.importSelection({ text: '导数是极限 $f\'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}$。' });
      expect(sel1.book.sourceKind).toBe('selection');
      expect(sel1.book.name).toBe('导数定义');
      expect(sel1.book.origin?.heading).toBe('导数定义');
      expect(sel1.book.origin?.lineStart).toBe(3);
      expect(sel1.book.origin?.backlink).toBe('[[微积分#导数定义]]');
      expect((await shelf.getPages(sel1.book.id)).map(pageText).join('\n')).toContain('\\lim_{h\\to 0}');

      const again = await shelf.importSelection({ text: '导数是极限 $f\'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}$。' });
      expect(again.existed).toBe(true);
      expect(again.book.id).toBe(sel1.book.id);

      const sel2 = await shelf.importSelection({ text: '积分是求和。' });
      expect(sel2.book.id).not.toBe(sel1.book.id);
      expect(sel2.book.name).toBe('积分定义');
      await expect(shelf.importSelection({ text: '   ' })).rejects.toMatchObject({ code: 'validation' });
      expect(await shelf.listBooks()).toHaveLength(2);
    } finally {
      shelf.dispose();
    }
  });

  it('多篇笔记与文件夹：一篇一章、跳过隐藏目录与文件、200 篇上限、picks 相对路径过滤', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    try {
      await env.app.vault.createFolder('教材');
      await env.app.vault.create('.obsidian/workspace.md', '# 配置');
      await env.app.vault.create('.trash/删掉.md', '# 已删');
      await env.app.vault.create('教材/.隐藏/秘密.md', '# 秘密');
      await env.app.vault.create('教材/.隐藏.md', '# 隐藏文件');
      await env.app.vault.create('教材/readme.txt', '不该进默认文件夹');
      const a = await env.app.vault.create('教材/01-导数.md', '---\ntitle: 导数\n---\n# 导数正文\n$$f(x+h)-f(x)$$');
      await env.app.vault.create('教材/02-积分.md', '# 积分标题\n积分内容。');
      await env.app.vault.create('教材/03-空.md', '%% 只有注释 %%');
      await env.app.vault.create('教材/10-级数.md', '# 级数\n收敛判别。');

      const folder = await shelf.importFolder('教材');
      const level1 = folder.book.chapters.filter((c) => c.level === 1).map((c) => c.title);
      expect(level1).toEqual(['导数', '积分标题', '级数']);
      expect(folder.skipped.some((p) => p.includes('03-空'))).toBe(true);
      expect(folder.book.origins.map((o) => o.path)).toEqual(['教材/01-导数.md', '教材/02-积分.md', '教材/10-级数.md']);
      expect(folder.book.name).toBe('教材');

      const picked = await shelf.importFolder('教材', { picks: ['10-级数.md'], name: '只学级数' });
      expect(picked.book.name).toBe('只学级数');
      expect(picked.book.chapters.filter((c) => c.level === 1).map((c) => c.title)).toEqual(['级数']);

      const multi = await shelf.importNotes([a, '教材/10-级数.md']);
      expect(multi.book.chapters.filter((c) => c.level === 1)).toHaveLength(2);
      expect(multi.book.chapters.filter((c) => c.level === 1).map((c) => c.title)).toEqual(['导数', '级数']);

      // 源文件 mtime 与内容完全未变
      expect(await env.app.vault.read(a)).toBe('---\ntitle: 导数\n---\n# 导数正文\n$$f(x+h)-f(x)$$');

      const hiddenTarget = await env.app.vault.create('.obsidian/secret-note.md', '# 机密');
      await expect(shelf.importNote(hiddenTarget)).rejects.toMatchObject({ code: 'permission_denied' });
      await expect(shelf.importNote('../outside.md')).rejects.toMatchObject({ code: 'validation' });
      await expect(shelf.importNote('教材/readme.txt')).rejects.toMatchObject({ code: 'validation' });

      for (let i = 0; i < 200; i += 1) {
        await env.app.vault.create(`批量/笔记${String(i).padStart(3, '0')}.md`, `# 第 ${String(i)} 讲\n极限公式 $x < y$。`);
      }
      const twoHundred = await shelf.importFolder('批量');
      expect(twoHundred.book.chapters.filter((c) => c.level === 1)).toHaveLength(200);
      await env.app.vault.create('批量/笔记200.md', '# 第 201 讲\n超出一篇');
      await expect(shelf.importFolder('批量')).rejects.toMatchObject({ code: 'validation', details: expect.objectContaining({ reason: 'too-many' }) });
      expect(MOST_NOTES).toBe(200);
    } finally {
      shelf.dispose();
    }
  });

  it('Markdown/TXT 独立文件：多级标题目录、代码与公式原样、图片占位、drop 后哈希与旧快照隔离', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    try {
      const md = '# 上篇\n\n![图](./x.png)\n\n## 甲\n内容 $a<b$。\n\n# 下篇\n```\n# 代码井号\n```';
      const file = await env.app.vault.create('资料/数学讲义.md', md);
      const imported = await shelf.importTextFile(file);
      expect(imported.book.sourceKind).toBe('file');
      expect(imported.book.name).toBe('数学讲义');
      expect(imported.book.chapters.filter((c) => c.level === 1).map((c) => c.title)).toEqual(['上篇', '下篇']);
      const all = (await shelf.getPages(imported.book.id)).map(pageText).join('\n');
      expect(all).toContain('# 代码井号');
      expect(all).toContain('$a<b$');
      expect(all).toContain('[图片：图]');

      const txtPath = '资料/讲义.txt';
      const txtRaw = '---\nignore: true\n---\n第一章 温度\n冷热。\n第二章 热\n热学。';
      const txtFile = await env.app.vault.create(txtPath, txtRaw);
      const fullTxt = await shelf.importTextFile(txtFile);
      const dropped = await shelf.importTextFile(txtPath, { drop: 4 });
      expect(dropped.book.id).not.toBe(fullTxt.book.id);
      expect(dropped.book.contentHash).not.toBe(fullTxt.book.contentHash);
      const droppedText = (await shelf.getPages(dropped.book.id)).map(pageText).join('\n');
      expect(droppedText).toContain('冷热');
      expect(droppedText).not.toContain('第一章 温度');

      // 修改源笔记后重新导入生成新哈希 ID，旧 bookId 内容不变
      await env.app.vault.modify(file, md + '\n\n# 新增篇\n新内容');
      const reimport = await shelf.importTextFile(file);
      expect(reimport.book.id).not.toBe(imported.book.id);
      const oldPages = (await shelf.getPages(imported.book.id)).map(pageText).join('\n');
      expect(oldPages).toBe(all);
      expect(reimport.book.chapters.filter((c) => c.level === 1).map((c) => c.title)).toContain('新增篇');
      expect(notesId(droppedText)).toBeDefined();
    } finally {
      shelf.dispose();
    }
  });

  it('PDF/Office 与 OCR 提供稳定扩展接口：未挂载后端明确报 unsupported_capability，OCR 必须显式确认', async () => {
    const env = makeTestApp();
    const shelf = makeShelf(env);
    try {
      await env.app.vault.create('教材/扫描.pdf', '%PDF-1.7');
      await expect(shelf.importTextFile('教材/扫描.pdf')).rejects.toMatchObject({ code: 'unsupported_capability' });
      await expect(shelf.recognizePages('b0123456789', { confirmed: true, at: '2026-12-31T00:00:00Z' })).rejects.toMatchObject({
        code: 'unsupported_capability',
      });

      const note = await env.app.vault.create('教材/真实.md', '# 真实笔记\n文字');
      const real = await shelf.importNote(note);

      const recognizeSpy = vi.fn().mockResolvedValue({ pages: [{ page: 1, text: '识别结果' }], remainingTodo: [], engine: 'mac' });
      const renderPage = vi.fn().mockResolvedValue({ data: new Uint8Array([1, 2, 3]), mimeType: 'image/png' });
      const importDocument = vi.fn().mockResolvedValue({
        name: '转换后的 PDF',
        kind: 'pdf' as const,
        pages: [{ w: 100, h: 200, lines: [{ y: 0, h: 0.1, runs: [[0, 1, 'PDF 第一页']] }] }],
        chapters: [{ title: '第 1 页', level: 1 as const, from: 1, to: 1 }],
      });
      const unregister = shelf.registerDocumentBackend({
        id: 't31-stub',
        supports: (name) => name.toLowerCase().endsWith('.pdf'),
        importDocument,
        recognizePages: recognizeSpy,
        renderPage,
      });

      const viaBackend = await shelf.importTextFile('教材/扫描.pdf');
      expect(importDocument).toHaveBeenCalledTimes(1);
      expect(viaBackend.book.kind).toBe('pdf');
      expect(viaBackend.book.pages).toBe(1);

      await expect(shelf.recognizePages(real.book.id, { confirmed: false, at: '2026-12-31T00:00:00Z' })).rejects.toMatchObject({
        code: 'permission_denied',
      });
      expect(recognizeSpy).not.toHaveBeenCalled();

      const ocr = await shelf.recognizePages(real.book.id, { confirmed: true, at: '2026-12-31T00:00:00Z', pageNumbers: [1] });
      expect(ocr.engine).toBe('mac');
      expect(recognizeSpy).toHaveBeenCalledTimes(1);

      const image = await shelf.renderPageImage(real.book.id, 1);
      expect(renderPage.mock.calls[0]?.slice(0, 2)).toEqual([real.book.id, 1]);
      expect(image?.mimeType).toBe('image/png');
      unregister();
      await expect(shelf.importTextFile('教材/扫描.pdf')).rejects.toMatchObject({ code: 'unsupported_capability' });
      expect(env.app.vault.getFileByPath('教材/扫描.pdf')).not.toBeNull();
      expect(env.app.vault.getAbstractFileByPath('src/platform/documents')).toBeNull();
    } finally {
      shelf.dispose();
    }
  });
});
