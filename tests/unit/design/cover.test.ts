import { describe, expect, it } from 'vitest';

import type { DesignPalette, DesignSubject } from '@/views/design/contracts';
import { coverSrcOf, createCover, paletteOf, subjectOf } from '@/views/design/cover';

/** The original classification table: how ordinary people name a topic is how it has to be recognized. */
const CASES: readonly [title: string, subject: DesignSubject][] = [
  ['学习强化学习', 'ai'], ['深度学习入门', 'ai'], ['大模型是怎么训练的', 'ai'], ['Reinforcement learning', 'ai'],
  ['有机化学', 'chemistry'], ['化学反应速率', 'chemistry'], ['铁为什么会生锈', 'chemistry'],
  ['雪花为啥都是六个角的啊', 'physics'], ['彩虹是怎么来的', 'physics'], ['为啥月亮有时候圆有时候弯啊', 'astronomy'], ['Why is the moon round', 'astronomy'],
  ['恐龙是怎么灭绝的', 'biology'], ['血为什么是红的', 'biology'], ['阿司匹林这种药怎么起作用', 'medicine'],
  ['我想学线性代数', 'math'], ['概率论与数理统计', 'stats'], ['Python 列表和 for 循环', 'code'], ['HTTP 缓存', 'network'], ['CPU 是怎么从内存里取数据的', 'hardware'], ['电路分析', 'engineering'],
  ['供给和需求', 'economy'], ['会计入门', 'business'], ['罗马帝国', 'history'], ['合同法', 'law'], ['康德的伦理学', 'philosophy'], ['为什么会焦虑', 'psychology'], ['板块运动和地震', 'geography'],
  ['乐理入门', 'music'], ['素描基础', 'art'], ['雅思写作', 'language'], ['Training for a marathon', 'sport'], ['怎么做一碗面', 'life'], ['怎么跟邻居相处', 'other'],
  ['马尔可夫决策过程', 'ai'], ['热学小课本 冷却', 'physics'], ['世界史', 'history'], ['中国近代史', 'history'], ['音乐史', 'music'], ['供需', 'economy'], ['博弈论', 'economy'], ['比特币', 'code'], ['Excel 函数', 'code'], ['密码学', 'math'], ['红楼梦', 'language'], ['信号与系统', 'engineering'], ['逻辑回归', 'stats'], ['围棋', 'life'], ['How plants react to light', 'biology'],
];

const SUBJECT_PALETTE: Readonly<Record<DesignSubject, DesignPalette>> = {
  ai: 'leaf', stats: 'sun', code: 'coral', hardware: 'sun', network: 'sea', engineering: 'sun', physics: 'slate', astronomy: 'slate',
  chemistry: 'sea', biology: 'leaf', medicine: 'leaf', geography: 'leaf', psychology: 'coral', economy: 'coral', business: 'coral',
  history: 'sun', law: 'sun', philosophy: 'sea', language: 'coral', art: 'coral', music: 'sea', sport: 'sea', life: 'sun', other: 'sea',
  math: 'sun',
};

const titleOf = (subject: DesignSubject): string => CASES.find(([, s]) => s === subject)?.[0] ?? '怎么做决定';

describe('subject classification', () => {
  it.each(CASES)('%s → %s', (title, subject) => {
    expect(subjectOf(title)).toBe(subject);
  });

  it('lets the more specific name win over the one hidden inside it', () => {
    // 「强化学习」 contains 「化学」; 「音乐史」 contains 「历史」
    expect(subjectOf('强化学习')).toBe('ai');
    expect(subjectOf('化学')).toBe('chemistry');
    expect(subjectOf('音乐史')).toBe('music');
    expect(subjectOf('中国历史')).toBe('history');
    // 「逻辑回归」 is statistics, not philosophy
    expect(subjectOf('逻辑回归')).toBe('stats');
    expect(subjectOf('逻辑')).toBe('philosophy');
    // a bare 「光」 is physics: 「光合」 is biology
    expect(subjectOf('光')).toBe('physics');
    expect(subjectOf('光合作用')).toBe('biology');
    // 「血」 alone is gated: 「血为什么」 is biology
    expect(subjectOf('血为什么是红的')).toBe('biology');
    expect(subjectOf('下雨')).toBe('physics');
    expect(subjectOf('函数')).toBe('math');
    expect(subjectOf('Excel 函数')).toBe('code');
  });

  it('falls back to the general picture and ignores case', () => {
    const others = ['', '怎么做决定', 'said'].map((title) => ({ title, subject: subjectOf(title) }));
    expect(others).toEqual([{ title: '', subject: 'other' }, { title: '怎么做决定', subject: 'other' }, { title: 'said', subject: 'other' }]);
    const folded = [['PYTHON', 'code'], ['Machine Learning', 'ai'], ['machine learning', 'ai'], ['AI 入门', 'ai']] as const;
    expect(folded.map(([title]) => subjectOf(title))).toEqual(folded.map(([, subject]) => subject));
  });

  it('covers every subject of the contract', () => {
    const seen = new Set(CASES.map(([, subject]) => subject));
    expect([...seen].sort()).toEqual(Object.keys(SUBJECT_PALETTE).sort());
  });
});

describe('palettes and pictures', () => {
  it.each(CASES)('palette of %s follows its picture', (title, subject) => {
    expect(paletteOf(title)).toBe(SUBJECT_PALETTE[subject]);
  });

  it('has all five palettes', () => {
    expect(new Set(Object.values(SUBJECT_PALETTE))).toEqual(new Set(['sea', 'coral', 'sun', 'leaf', 'slate']));
  });

  it('gives every subject its own picture and falls back to the general one', () => {
    const topics: Partial<Record<DesignSubject, string>> = {
      biology: '光合作用', hardware: 'CPU 是怎么从内存里取数据的', network: 'HTTP 缓存', math: '导数的直觉', code: 'Python 列表',
      economy: '供给和需求', history: '罗马共和国', chemistry: '化学键', physics: '为什么天空是蓝的', language: '英语写作',
    };
    for (const [name, title] of Object.entries(topics)) expect(coverSrcOf(title)).toContain(`/${name}.webp`);
    expect(coverSrcOf('')).toContain('/other.webp');
    expect(coverSrcOf('怎么做决定')).toContain('/other.webp');
  });

  it('is deterministic and distinct: the same topic always gets the same picture, 25 subjects get 25 pictures', () => {
    const subjects = Object.keys(SUBJECT_PALETTE) as DesignSubject[];
    const pictures = new Set<string>();
    for (const subject of subjects) {
      const src = coverSrcOf(titleOf(subject));
      expect(coverSrcOf(titleOf(subject))).toBe(src);
      pictures.add(src);
    }
    expect(pictures.size).toBe(25);
  });
});

describe('createCover', () => {
  it('renders the decorative span with the palette and the picture', () => {
    const cover = createCover(document, 'Python 列表');
    expect(cover.tagName).toBe('SPAN');
    expect(cover.className).toBe('dt2-art dt2-art-coral');
    expect(cover.getAttribute('aria-hidden')).toBe('true');
    expect(cover.childElementCount).toBe(1);
    const img = cover.firstElementChild;
    expect(img?.tagName).toBe('IMG');
    expect(img?.getAttribute('alt')).toBe('');
    expect(img?.getAttribute('draggable')).toBe('false');
    expect(img?.getAttribute('src')).toContain('/code.webp');
  });

  it('adds the print animation only when asked and keeps the extra class', () => {
    expect(createCover(document, '强化学习', { draw: true }).className).toBe('dt2-art dt2-art-leaf dt2-art-draw');
    expect(createCover(document, '强化学习', { className: 'dt2-idea-art' }).className).toBe('dt2-art dt2-art-leaf dt2-idea-art');
    expect(createCover(document, '强化学习', { draw: true, className: 'x' }).className).toBe('dt2-art dt2-art-leaf dt2-art-draw x');
    expect(createCover(document, '', { draw: false, className: '' }).className).toBe('dt2-art dt2-art-sea');
  });

  it('builds into the document it was given', () => {
    const frame = document.implementation.createHTMLDocument('other');
    const cover = createCover(frame, '乐理入门');
    expect(cover.ownerDocument).toBe(frame);
    expect(cover.firstElementChild?.ownerDocument).toBe(frame);
  });
});
