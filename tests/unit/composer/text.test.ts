import { describe, expect, it } from 'vitest';

import { COURSE_KINDS } from '@/core/model/course/types';
import type { ComposerCopy } from '@/views/composer/text';
import { composerText } from '@/views/composer/text';

/** Every string in the copy, by its path. Functions are listed by arity so both languages offer the same words. */
function shape(value: unknown, at = ''): string[] {
  if (typeof value === 'string') return [`${at}:s`];
  if (typeof value === 'function') return [`${at}:f${value.length}`];
  if (Array.isArray(value)) return value.flatMap((one, index) => shape(one, `${at}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).flatMap(([key, one]) => shape(one, at ? `${at}.${key}` : key));
  }
  return [`${at}:${String(value)}`];
}

function strings(value: unknown, at = ''): [string, string][] {
  if (typeof value === 'string') return [[at, value]];
  if (Array.isArray(value)) return value.flatMap((one, index) => strings(one, `${at}[${index}]`));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, one]) => strings(one, at ? `${at}.${key}` : key));
  return [];
}

const CJK = /[一-鿿]/;

describe('the words of the composer, in both languages', () => {
  const zh = composerText('zh');
  const en = composerText('en');

  it('offers the same words in both languages, Chinese here and English there', () => {
    expect(composerText('en')).toBe(en);
    expect(shape(en)).toEqual(shape(zh));
    for (const [at, text] of strings(zh)) expect(text, `${at} should be Chinese`).toMatch(CJK);
    for (const [at, text] of strings(en)) expect(text, `${at} should not be Chinese`).not.toMatch(CJK);
  });

  it("says what the original says on the composer and the four ways of learning", () => {
    expect(zh.newHeading).toBe('今天想学点什么？');
    expect(en.newHeading).toBe('What do you want to learn today?');
    expect(zh.kinds).toEqual({ short: '短时间搞懂', long: '长期自学', review: '复习备考', paper: '读懂一篇论文' });
    expect(en.kinds).toEqual({ short: 'Get it quickly', long: 'Study it properly', review: 'Prepare for an exam', paper: 'Read a paper' });
    expect(zh.kindHints).toEqual({ short: '今天就想弄明白一件事', long: '从头到尾，扎扎实实学下来', review: '考前带你过一遍，也能期末速通', paper: '放进来，照你的情况讲明白' });
    expect(en.kindHints).toEqual({ short: 'Understand one thing today', long: 'Start to finish, step by step', review: 'Go over it before the exam, or sprint', paper: 'Add one and have it explained your way' });
    expect(zh.topicPlaceholders.paper).toBe('先把论文放进来，PDF、Word 都行');
    expect(en.topicPlaceholders.review).toBe('What is the exam about? e.g. calculus tomorrow: limits and derivatives');
    expect(zh.switchLabel).toBe('怎么学');
    expect([zh.start, zh.starting, en.start, en.starting]).toEqual(['开始', '正在开始…', 'Start', 'Starting…']);
    expect(zh.dropMaterial).toBe('不用这份材料');
    expect(zh.material['vault-note']).toBe('照着这篇笔记学');
    expect(en.material.folder).toBe('Based on this folder');
  });

  it('has a suggested topic for every way of learning but reading a paper, as the original', () => {
    for (const kind of COURSE_KINDS) expect(zh.ideas[kind]).toHaveLength(kind === 'paper' ? 0 : 3);
    expect(zh.ideasLabel).toBe('没想好？点一个就开始');
    expect(zh.ideas.short).toEqual(['CPU 怎么从内存里取数', '为什么天空是蓝的', '导数到底在说什么']);
    expect(zh.ideas.review).toEqual(['高等数学：极限和导数', '有机化学反应', '中国近代史']);
    expect(en.ideas.short).toEqual(['How a CPU reads from memory', 'Why the sky is blue', 'What a derivative really means']);
    expect(en.ideas.long).toEqual(['Python from scratch', 'Reading economic news', 'English writing']);
  });

  it('names the troubles the way the original does, for a start and for a course file', () => {
    expect(zh.startFailed).toBe('没有开始成功，写好的内容还在，请再试一次。');
    expect(zh.noWorkspace).toBe('还没有工作区。先在左栏打开一个文件夹，再回来开始。');
    expect(en.startGone).toContain('under “Model” at the top right');
    expect(zh.take.take).toBe('导入课程');
    expect(zh.take.takeHint).toBe('选别人分享的课程文件，也可以拖进来');
    expect(zh.take.trouble).toEqual({ 'not-course': '这不是 DSH-Grind 的课程文件。', newer: '这门课是新版存的，先更新 DSH-Grind。', broken: '文件不完整，让对方重新存一份。' });
    expect(en.take.trouble.broken).toBe('The file is incomplete. Ask them to save it again.');
  });

  it("keeps the tray's words, the drop overlay's and the role switch's", () => {
    expect(zh.books.put).toBe('放教材、往年卷子或论文');
    expect(zh.books.putPaper).toBe('把论文放进来');
    expect(zh.books.drop).toBe('松手，放进来');
    expect(zh.books.dropHint).toBe('课本、老师的 PPT、自己的笔记、往年卷子、论文都行，拍的照片也行，可以一次放几份');
    expect(en.books.drop).toBe('Let go to add it');
    expect(zh.books.roles).toEqual({ book: '教材、资料', exam: '往年卷子', article: '论文' });
    expect(zh.books.wait).toBe('还在读…');
    expect(zh.books.pick).toBe('先勾上要学的章节');
    expect(zh.books.scan.first).toBe('先把扫描的那一份认出来');
    expect(zh.books.article.first).toBe('先把论文放进来');
    expect(zh.books.article.which).toBe('哪一份是论文？在上面点一下');
    expect(zh.books.trouble.full).toBe('一门课最多带 24 份。');
    expect(zh.books.trouble.type).toBe('认不出这种文件。能放 PDF、Word、PPT、Markdown、txt 和照片。');
    expect(zh.books.open('导数')).toBe('看「导数」里有哪几节');
    expect(en.books.open('Derivatives')).toBe('Show the sections of “Derivatives”');
  });

  it('counts sheets and chapters the way each language says it', () => {
    expect(zh.books.size.pdf(12)).toBe('12 页');
    expect(zh.books.size.slides(3)).toBe('3 张');
    expect(zh.books.size.text(5)).toBe('5 段');
    expect(en.books.size.pdf(1)).toBe('1 page');
    expect(en.books.size.photos(2)).toBe('2 photos');
    expect(zh.books.chosen(0, '页')).toBe('还没选要学哪里');
    expect(zh.books.chosen(7, '页')).toBe('选了 7 页');
    expect(en.books.chosen(0, '页')).toBe('nothing chosen yet');
    expect(en.books.chosen(7, '页')).toBe('7 chosen');
    expect([zh.books.all, zh.books.none, en.books.all, en.books.none]).toEqual(['全选', '全不选', 'Select all', 'Clear']);
    expect(zh.books.title(['高数', '线代'], '第一章')).toBe('《高数》《线代》 第一章');
    expect(en.books.title(['Calculus'], undefined)).toBe('Calculus');
    expect(zh.books.examTitle(['高数'], 2, true)).toBe('《高数》和 2 张往年卷子');
    expect(zh.books.examTitle(['卷'], 3, false)).toBe('《卷》等 3 张往年卷子');
    expect(zh.books.scan.whole(4, false)).toBe('这一份是扫描的，4 页都是图。先请模型看一遍，把字认出来。');
    expect(en.books.scan.whole(1, true)).toBe('1 photo is in. Ask a model to read the words first.');
    expect(zh.obsidian.importPicked(2)).toBe('放进选中的 2 篇');
    expect(en.obsidian.importPicked(2)).toBe('Import 2 selected');
  });

  it('labels the one button that opens online courses and textbooks', () => {
    const both: ComposerCopy = composerText('zh');
    expect(both.both.open).toBe('网课 / 教材');
    expect(both.web.open).toBe('照网上的课学');
    expect(en.web.open).toBe('Follow an online course');
    expect(zh.obsidian.open).toBe('从 Obsidian 选');
  });
});
