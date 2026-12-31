import { TFile } from 'obsidian';
import { describe, expect, it } from 'vitest';

import { GrindError } from '@/contracts/errors';
import { sanitizeNoteFileName, sourceWikiLink } from '@/core/course/notes';
import { buildLessonMarkdown, replaceMarkdownIfUnchanged, writeMarkdownNonOverwrite, writeTextNonOverwrite } from '@/core/export/markdown';
import type { LectureView } from '@/core/model/lecture/types';
import { createVaultRepositories } from '@/platform/vault';

import { makeMockApp } from '../vault/testUtils';

const view: LectureView = {
  lecture: {
    v: 1,
    sessionId: 'course--l1',
    topic: '线性代数：矩阵乘法',
    locale: 'zh',
    createdAt: '2026-12-31T00:00:00.000Z',
  },
  segments: [
    {
      v: 1,
      id: 's1',
      sessionId: 'course--l1',
      seq: 1,
      kind: 'lesson',
      title: '矩阵相乘',
      steps: [
        { say: '每一行乘每一列。', do: { type: 'write', id: 'w1', text: '**内积** 对应相加' } },
        { say: '公式。', do: { type: 'derive', id: 'd1', lines: [{ tex: 'C_{ij}=\\sum_k A_{ik}B_{kj}', why: '定义' }] } },
      ],
      createdAt: '2026-12-31T00:01:00.000Z',
      sheet: { words: [{ word: '内积', def: '对应分量相乘求和' }], learned: ['会做一次矩阵乘法'] },
    },
    {
      v: 1,
      id: 's2',
      sessionId: 'course--l1',
      seq: 2,
      kind: 'answer',
      title: '答疑',
      question: 'PRIVATE-Q-为什么要转置？',
      reply: 'PRIVATE-A-因为维度要匹配',
      steps: [{ say: '维度匹配才能相乘。' }],
      createdAt: '2026-12-31T00:02:00.000Z',
    },
  ],
};

describe('Markdown export and non-overwrite Vault writes', () => {
  it('writes personal or public lesson Markdown and links back to the origin note', () => {
    const personal = buildLessonMarkdown(view, {
      audience: 'self',
      sourceLink: sourceWikiLink({ kind: 'file', name: '线性代数.md', path: '笔记/线性代数.md' }),
      jots: [{ kind: 'text', id: 'j1', color: 'blue', at: 's1:0', unit: 16, x: 1, y: 2, text: 'JOT-私密想法' }],
    });
    expect(personal).toContain('[[笔记/线性代数|线性代数]]');
    expect(personal).toContain('PRIVATE-Q-为什么要转置？');
    expect(personal).toContain('JOT-私密想法');
    expect(personal).toContain('内积');

    const publicMd = buildLessonMarkdown(view, { audience: 'public' });
    expect(publicMd).not.toContain('PRIVATE-Q');
    expect(publicMd).not.toContain('PRIVATE-A');
    expect(publicMd).not.toContain('JOT-');
    expect(publicMd).toContain('矩阵相乘');

    const safeName = sanitizeNoteFileName('a/b\\c:d*e?f"g<h>i|j\u0000...   ');
    expect(safeName).not.toMatch(/[\\/:*?"<>|]/);
    expect(safeName.length).toBeLessThanOrEqual(60);
  });

  it('creates numbered versions instead of overwriting and refuses silent external overwrites', async () => {
    const app = makeMockApp();
    const repos = createVaultRepositories(app);
    try {
      const vault = app.vault;
      const readAt = async (path: string): Promise<string> => {
        const entry = vault.getAbstractFileByPath(path);
        if (!(entry instanceof TFile)) throw new Error(`missing file ${path}`);
        return vault.read(entry);
      };
      const first = await writeMarkdownNonOverwrite(vault, { directory: 'DSH-Grind/学习笔记', topic: '同名主题', content: '版本 1' });
      const second = await writeMarkdownNonOverwrite(vault, { directory: 'DSH-Grind/学习笔记', topic: '同名主题', content: '版本 2' });
      expect(first.path).toBe('DSH-Grind/学习笔记/同名主题.md');
      expect(second.path).toBe('DSH-Grind/学习笔记/同名主题 2.md');
      expect(await readAt(first.path)).toBe('版本 1');

      await replaceMarkdownIfUnchanged(vault, first.path, '版本 1', '更新后的版本 1');
      expect(await readAt(first.path)).toBe('更新后的版本 1');

      const file = vault.getAbstractFileByPath(first.path);
      if (!(file instanceof TFile)) throw new Error('expected TFile');
      await vault.modify(file, '外部编辑器修改的内容');
      await expect(replaceMarkdownIfUnchanged(vault, first.path, '更新后的版本 1', '覆盖')).rejects.toMatchObject({ code: 'revision_conflict' });
      expect(await readAt(first.path)).toBe('外部编辑器修改的内容');

      const html1 = await writeTextNonOverwrite(vault, 'DSH-Grind/exports', '../../evil.html', '<!doctype html>');
      const html2 = await writeTextNonOverwrite(vault, 'DSH-Grind/exports', 'lesson.html', '<!doctype html>');
      expect(html1.path).not.toContain('..');
      expect(html2.path).toBe('DSH-Grind/exports/lesson.html');
      await expect(writeMarkdownNonOverwrite(vault, { directory: '../outside', topic: 'x', content: 'x' })).rejects.toThrowError(GrindError);
      expect(repos.paths.root).toBe('DSH-Grind');
    } finally {
      repos.dispose();
    }
  });
});
