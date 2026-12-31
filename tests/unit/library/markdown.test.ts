import type { CachedMetadata } from 'obsidian';
import { describe, expect, it } from 'vitest';

import { backlinkMarkdown, wikiLinkFor } from '@/core/library/backlinks';
import { notesId, sha256Hex } from '@/core/library/hash';
import {
  BookError,
  frontmatterOf,
  noteMetaFromCache,
  prepareNote,
  sanitizeFrontmatter,
  textBook,
  transformWikilinksOutsideMath,
  wordsOf,
} from '@/core/library/markdown';
import type { LibraryOrigin } from '@/core/library/types';
import { pageText } from '@/core/model/book/find';
import { pageName } from '@/core/model/book/types';

describe('Markdown / TXT 解析与原样保留', () => {
  it('frontmatterOf 提取 title 与 tags（支持中文、列表与行内数组），正文从属性块后开始', () => {
    const md = '---\ntitle: "数值分析"\ntags:\n  - math\n  - #教材\ntags_extra: x\naliases: [a]\n---\n# 第一章\n正文';
    const got = frontmatterOf(md);
    expect(got.meta.title).toBe('数值分析');
    expect(got.meta.tags).toEqual(['math', '教材']);
    expect(got.body.trim()).toBe('# 第一章\n正文');
    expect(frontmatterOf('---\ntags: [数学, 物理]\n...\n正文\n').meta.tags).toEqual(['数学', '物理']);
    expect(frontmatterOf('没有属性块').meta).toEqual({ tags: [] });
  });

  it('noteMetaFromCache 合并 MetadataCache frontmatter、行内标签并剔除敏感字段', () => {
    const cache = {
      frontmatter: { title: '缓存标题', tags: ['线性代数'], token: 'secret-value' },
      tags: [{ tag: '#考研', position: { start: { line: 0, col: 0, offset: 0 }, end: { line: 0, col: 2, offset: 2 } } }],
    } as unknown as CachedMetadata;
    const meta = noteMetaFromCache(cache, '---\ntitle: 回退\n---\n正文');
    expect(meta.title).toBe('缓存标题');
    expect(meta.tags).toEqual(expect.arrayContaining(['线性代数', '考研']));
    expect(meta.frontmatter?.token).toBeUndefined();
    expect(sanitizeFrontmatter({ author: '张三', password: 'x', level: 3, list: ['a'] })).toEqual({ author: '张三', level: 3, list: ['a'] });
  });

  it('prepareNote 一篇一章：title 优先，公式、代码、双链与 callout 处理精确', () => {
    const md =
      '---\ntitle: 迭代法\ntags: [math, 数值]\n---\n# 旧标题\n见 [[第二章#迭代法|雅可比迭代]]、[[第三章]] 与 [[第四章#线性]]，![[Figure 1.png]]\n> [!note] 注意 [[第四节]]\n当 $a<b$ 且 $c>d$ 时成立\n公式里的 $a [[x]] %% y$ 不改\n代码 `%% [[x]]` 不改\n```c\n// # 不是标题 [[代码里的链接]]\nif (a<b && b>c) x == y;\n```';
    const note = prepareNote(md, { fallback: '文件名' });
    expect(note?.title).toBe('迭代法');
    expect(note?.body.startsWith('# 迭代法\nTags: math, 数值\n')).toBe(true);
    const { book, pages } = textBook(new TextEncoder().encode(note!.body), 'b0123456789', '迭代法.md', new Date('2026-12-31T00:00:00Z'));
    const all = pages.map(pageText).join('\n');
    expect(book.kind).toBe('text');
    expect(all).toContain('见 雅可比迭代、第三章 与 第四章 > 线性，');
    expect(all).toContain('[图片：Figure 1.png]');
    expect(all).toContain('注意 第四节');
    expect(all).toContain('当 $a<b$ 且 $c>d$ 时成立');
    expect(all).toContain('$a [[x]] %% y$');
    expect(all).toContain('`%% [[x]]`');
    expect(all).toContain('// # 不是标题 [[代码里的链接]]\nif (a<b && b>c) x == y;');
    expect(pageName(book, 1, 2, 'zh')).toBe('第 1–2 段');

    const titleless = prepareNote('%%只有注释%%', { fallback: '空' });
    expect(titleless).toBeUndefined();
    expect(prepareNote('正文第一行\n# 首个 H1\n内容', { fallback: '文件' })?.title).toBe('首个 H1');
  });

  it('drop 在属性块之后生效，转换双链不碰数学和代码', () => {
    const note = prepareNote('---\ntitle: x\n---\n乱码一\n乱码二\n正文保留', { drop: 2, fallback: '备用' });
    expect(note?.body).toContain('正文保留');
    expect(note?.body).not.toContain('乱码');
    const converted = transformWikilinksOutsideMath('# 标题\n见 [[甲|乙]] 与 $a[[丙]]$ 和 `[[丁]]`\n```\n[[戊]] # 注释\n```');
    expect(converted).toContain('# 标题\n见 乙 与 $a[[丙]]$ 和 `[[丁]]`');
    expect(converted).toContain('[[戊]] # 注释');
  });

  it('Markdown/TXT 目录识别不把代码里的 # 当标题，图片留占位，txt 认中文章节且支持 GBK', () => {
    const md = [
      '# 一级标题',
      '## 二级标题',
      '```python',
      '# 这是注释，不是标题',
      '    indented()',
      '```',
      '$$E = mc^2$$',
      '![示意图](./a.png)',
      '<b>HTML标签</b>正文',
    ].join('\n');
    const built = textBook(new TextEncoder().encode(md), 'b0123456789', 'a.md');
    expect(built.book.chapters[0]).toMatchObject({ title: '一级标题', level: 1 });
    expect(built.book.chapters.some((c) => c.title.includes('这是注释'))).toBe(false);
    const all = built.pages.map(pageText).join('\n');
    expect(all).toContain('    indented()');
    expect(all).toContain('$$E = mc^2$$');
    expect(all).toContain('[图片：示意图]');
    expect(all).toContain('HTML标签正文');

    const gbkBytes = Uint8Array.from([0xb5, 0xda, 0xd2, 0xbb, 0xd5, 0xc2, 0x20, 0xce, 0xc2, 0xb6, 0xc8, 0x0a, 0xc0, 0xe4, 0xc8, 0xc8]);
    const gbkBook = textBook(gbkBytes, 'b0123456789', 'gbk.txt');
    expect(gbkBook.pages.map(pageText).join('\n')).toContain('第一章 温度');
    expect(() => textBook(Uint8Array.from([65, 0, 66]), 'b0123456789', 'bad.txt')).toThrow(BookError);
    const txt = textBook(new TextEncoder().encode('第一章 温度\n冷热程度。\n第二章 热\n热传导。'), 'b0123456789', '物理.txt');
    expect(txt.book.chapters.map((c) => c.title)).toEqual(['第一章 温度', '第二章 热']);
    expect(wordsOf(Uint8Array.from([0xb5, 0xda, 0xd2, 0xbb]))).toContain('第一');
  });

  it('内容哈希与 wiki 反向链接工具稳定且可读', () => {
    expect(notesId('同样的内容')).toBe(notesId('同样的内容'));
    expect(notesId('同样的内容')).toMatch(/^b[0-9a-f]{10}$/);
    expect(sha256Hex('甲')).not.toBe(sha256Hex('乙'));
    expect(wikiLinkFor('数学/线性代数.md', { alias: '代数|别名' })).toBe('[[数学/线性代数|代数别名]]');
    expect(wikiLinkFor('线性代数.md', { heading: '矩阵 #1' })).toBe('[[线性代数#矩阵 #1]]');

    const origin: LibraryOrigin = {
      path: '笔记/线性代数.md',
      name: '线性代数',
      title: '线性代数',
      linktext: '线性代数',
      link: '[[线性代数]]',
      backlink: '[[线性代数]]',
      mtime: 1,
      size: 10,
      sourceHash: 'abc',
      contentHash: 'def',
      tags: ['数学'],
      links: [],
    };
    expect(backlinkMarkdown({ origins: [origin], origin })).toContain('[[线性代数]]');
  });
});
