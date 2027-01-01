import { describe, expect, it } from 'vitest';

import type { ComposerBookItem, ComposerTocNode } from '@/views/composer';
import {
  articlesIn,
  ComposerStore,
  examsIn,
  goalOf,
  isComposerReady,
  leafKeys,
  nodeAt,
  pagesIn,
  pickedSpans,
  reconcileToc,
  roleOf,
  selectedPagesOf,
  tickedToc,
  toggledToc,
  trayStateOf,
  withSettledToc,
} from '@/views/composer/trayState';

const book = (change: Partial<ComposerBookItem> & Pick<ComposerBookItem, 'id' | 'name'>): ComposerBookItem => ({
  kind: 'pdf',
  status: 'ready',
  pages: 100,
  ...change,
});

const toc = (): ComposerTocNode[] => [
  {
    title: '第一章 极限',
    from: 1,
    to: 40,
    ticked: 'none',
    children: [
      { title: '1.1 数列', from: 1, to: 12, ticked: 'none' },
      { title: '1.2 函数', from: 13, to: 40, ticked: 'none' },
    ],
  },
  { title: '第二章 导数', from: 41, to: 90, ticked: 'none' },
];

describe('the contents of one book: ticking', () => {
  it('only the smallest ones are ticked on their own, and a chapter stands or falls with its sections', () => {
    expect(leafKeys(toc())).toEqual(['0.0', '0.1', '1']);
    const full = toggledToc(toc(), '0');
    expect(full?.[0]?.ticked).toBe('all');
    expect(full?.[0]?.children?.map((one) => one.ticked)).toEqual(['all', 'all']);
    // Ticked all the way: the whole chapter counts, from its first sheet
    expect(pickedSpans(full ?? [])).toEqual([[1, 40]]);

    const part = toggledToc(toc(), '0.1');
    expect(part?.[0]?.ticked).toBe('some');
    expect(part?.[0]?.children?.map((one) => one.ticked)).toEqual(['none', 'all']);
    expect(pickedSpans(part ?? [])).toEqual([[13, 40]]);
    // Clicking what is already full empties it
    expect(toggledToc(full ?? [], '0')?.[0]?.ticked).toBe('none');
    expect(toggledToc(part ?? [], '0')?.[0]?.ticked).toBe('all');
    expect(toggledToc(toc(), '9')).toBeUndefined();
  });

  it("a branch that says 'all' while nothing under it is ticked is set straight", () => {
    const stray: ComposerTocNode[] = [{ title: '一章', from: 1, to: 9, ticked: 'all', children: [{ title: '节', from: 1, to: 9, ticked: 'none' }] }];
    expect(reconcileToc(stray)[0]?.ticked).toBe('none');
    const half: ComposerTocNode[] = [{ title: '一章', from: 1, to: 9, ticked: 'none', children: [{ title: '节', from: 1, to: 4, ticked: 'all' }, { title: '二节', from: 5, to: 9, ticked: 'none' }] }];
    expect(reconcileToc(half)[0]?.ticked).toBe('some');
  });

  it('select all and clear touch every leaf, and neighbouring sheets are joined', () => {
    const all = tickedToc(toc(), true);
    expect(leafKeys(all).every((key) => nodeAt(all, key)?.ticked === 'all')).toBe(true);
    expect(pickedSpans(all)).toEqual([[1, 90]]);
    expect(pickedSpans(tickedToc(all, false))).toEqual([]);
    const next = toggledToc(toggledToc(toc(), '1') ?? [], '0.1');
    expect(pickedSpans(next ?? [])).toEqual([[13, 90]]);
  });

  it('writes the ticks back into an item as the sheets to learn', () => {
    const item = book({ id: 'b1', name: '高数.pdf', toc: toggledToc(toc(), '0.0') });
    const settled = withSettledToc(item);
    expect(settled.selectedPages).toEqual([[1, 12]]);
    expect(settled.toc?.[0]?.ticked).toBe('some');
    // Without a contents the whole item is learned; with chosen sheets, those
    expect(selectedPagesOf(book({ id: 'b2', name: '笔记.md', kind: 'text' }))).toEqual([[1, 100]]);
    expect(selectedPagesOf(book({ id: 'b3', name: 'x.pdf', toc: [], selectedPages: [[5, 9], [20, 24]] }))).toEqual([[5, 9], [20, 24]]);
    // Exams and papers are brought whole and do not count as chosen sheets
    expect(pagesIn(book({ id: 'b4', name: '卷子.pdf', role: 'exam' }))).toBe(0);
    expect(pagesIn(settled)).toBe(12);
  });
});

describe('whether a course can start from the tray', () => {
  const exam = book({ id: 'e', name: '往年卷.pdf', role: 'exam' });
  const article = book({ id: 'a', name: '论文.pdf', role: 'article' });
  const ticked = book({ id: 'b', name: '书.pdf', toc: tickedToc(toc(), true), selectedPages: [[1, 90]] });
  const unticked = book({ id: 'u', name: '书.pdf', toc: toc() });

  it('names what the tray is waiting for', () => {
    expect(trayStateOf([])).toBe('none');
    expect(trayStateOf([book({ id: 'r', name: '读.pdf', status: 'reading' })])).toBe('wait');
    expect(trayStateOf([book({ id: 's', name: '扫.pdf', status: 'scan' })])).toBe('scan');
    expect(trayStateOf([unticked])).toBe('pick');
    expect(trayStateOf([ticked])).toBe('ready');
    // Files the host has not answered for yet are still being read
    expect(trayStateOf([], 1)).toBe('wait');
    expect(trayStateOf([book({ id: 'f', name: '坏.pdf', status: 'failed' })])).toBe('none');
    expect(trayStateOf([book({ id: 'f', name: '坏.pdf', status: 'failed' }), unticked])).toBe('pick');
  });

  it('with exams or a paper along, the textbook is only there to look things up', () => {
    expect(trayStateOf([unticked, exam])).toBe('ready');
    expect(trayStateOf([unticked, article])).toBe('ready');
    // A failed one does not count as brought
    expect(trayStateOf([unticked, book({ id: 'x', name: '卷.pdf', role: 'exam', status: 'failed' })])).toBe('pick');
    expect(examsIn([exam, book({ id: 'x', name: '卷.pdf', role: 'exam', status: 'failed' })]).map((one) => one.id)).toEqual(['e']);
    expect(articlesIn([article, exam]).map((one) => one.id)).toEqual(['a']);
  });

  it('needs a topic with nothing brought, and a ready tray with something; reading a paper needs one', () => {
    expect(isComposerReady({ kind: 'short', topic: '', books: [] })).toBe(false);
    expect(isComposerReady({ kind: 'short', topic: '  CPU  ', books: [] })).toBe(true);
    expect(isComposerReady({ kind: 'short', topic: 'CPU', books: [book({ id: 'r', name: '读.pdf', status: 'reading' })] })).toBe(false);
    expect(isComposerReady({ kind: 'short', topic: '', books: [unticked] })).toBe(false);
    expect(isComposerReady({ kind: 'short', topic: '', books: [ticked] })).toBe(true);
    expect(isComposerReady({ kind: 'paper', topic: ' transformer ', books: [ticked] })).toBe(false);
    expect(isComposerReady({ kind: 'paper', topic: '', books: [article] })).toBe(true);
    expect(isComposerReady({ kind: 'short', topic: 'CPU', books: [book({ id: 'f', name: '坏.pdf', status: 'failed' })] })).toBe(true);
  });

  it('the course is called what the learner wrote, or else what was brought', () => {
    expect(goalOf('zh', '  极限  ', [ticked])).toBe('极限');
    expect(goalOf('zh', '', [])).toBe('');
    expect(goalOf('zh', '', [book({ id: 'b', name: '高数.pdf', toc: toggledToc(toc(), '0') ?? [], selectedPages: [[1, 40]] })])).toBe('《高数》 第一章 极限');
    // Only some sections of the one chapter: no chapter is named
    expect(goalOf('zh', '', [book({ id: 'b', name: '高数.pdf', toc: toggledToc(toc(), '0.1') ?? [] })])).toBe('《高数》 1.2 函数');
    // Several chapters: nothing is singled out
    expect(goalOf('zh', '', [book({ id: 'b', name: '高数.pdf', toc: tickedToc(toc(), true) })])).toBe('《高数》');
    expect(goalOf('zh', '', [ticked])).toBe('《书》');
    expect(goalOf('zh', '', [exam])).toBe('《往年卷》');
    expect(goalOf('zh', '', [article])).toBe('论文');
    expect(goalOf('en', '', [ticked])).toBe('书');
    expect(goalOf('zh', '', [book({ id: 'f', name: '坏.pdf', status: 'failed' })])).toBe('');
  });
});

describe('the tray itself', () => {
  it("exams brought in mean exam preparation, a paper means reading it, until the learner picks a way themselves", () => {
    const store = new ComposerStore({ locale: 'zh' });
    expect(store.getSnapshot().draft.kind).toBe('short');
    store.addBooks([book({ id: 'e', name: '卷.pdf', role: 'exam' })]);
    expect(store.getSnapshot().draft.kind).toBe('review');
    store.removeBook('e');
    store.addBooks([book({ id: 'a', name: '文.pdf', role: 'article' })]);
    expect(store.getSnapshot().draft.kind).toBe('paper');
    // They said they want to read a paper and there is none: back to a plain way
    store.removeBook('a');
    expect(store.getSnapshot().draft.kind).toBe('short');

    store.chooseKind('long');
    store.addBooks([book({ id: 'e', name: '卷.pdf', role: 'exam' }), book({ id: 'a', name: '文.pdf', role: 'article' })]);
    expect(store.getSnapshot().draft).toMatchObject({ kind: 'long', chosen: true });
    store.removeBook('e');
    store.removeBook('a');
    expect(store.getSnapshot().draft.kind).toBe('long');
  });

  it("they said they want to read a paper and brought one the program did not recognise: that is the paper, once", () => {
    const store = new ComposerStore({ locale: 'zh' });
    store.chooseKind('paper');
    store.addBooks([book({ id: 'b', name: '不知是什么.pdf', toc: toc() })]);
    expect(store.getSnapshot().books[0]?.role).toBe('article');
    // They changed their mind about it: it is not changed back for them
    store.setRole('b', 'book');
    expect(store.getSnapshot().books[0]?.role).toBe('book');
    expect(store.getSnapshot().tray).toBe('pick');
    store.tick('b', '0');
    expect(store.getSnapshot().tray).toBe('ready');
    // The kind was not picked by hand: nothing is decided on the learner's behalf
    const fresh = new ComposerStore({ locale: 'zh', kind: 'paper' });
    fresh.addBooks([book({ id: 'b', name: '不知是什么.pdf' })]);
    expect(roleOf(fresh.getSnapshot().books[0]!)).toBe('book');
    expect(fresh.getSnapshot().draft).toMatchObject({ kind: 'short', chosen: false });
  });

  it('keeps ticks, roles and the tray in order, and clears when the course has started', () => {
    const store = new ComposerStore({ locale: 'zh' });
    store.addBooks([book({ id: 'b', name: '书.pdf', toc: toc() }), book({ id: 'c', name: '另一本.pdf', pages: 10 })]);
    store.tick('b', '1');
    expect(store.getSnapshot().tray).toBe('ready');
    expect(store.getSnapshot().books[0]?.selectedPages).toEqual([[41, 90]]);
    store.tickAll('b', true);
    expect(store.getSnapshot().books[0]?.selectedPages).toEqual([[1, 90]]);
    store.tickAll('b', false);
    expect(store.getSnapshot().tray).toBe('ready');
    expect(store.getSnapshot().books[0]?.out).toBe(true);
    // Adding what is already there replaces it and keeps the order
    store.addBooks([book({ id: 'c', name: '改名.pdf', pages: 10 }), book({ id: 'b', name: '书.pdf', toc: tickedToc(toc(), true) })]);
    expect(store.getSnapshot().books.map((one) => one.name)).toEqual(['书.pdf', '改名.pdf']);
    expect(store.getSnapshot().tray).toBe('ready');
    store.setTopic('极限');
    store.chooseKind('review');
    store.resetAfterStart();
    expect(store.getSnapshot()).toMatchObject({ books: [], tray: 'none', draft: { kind: 'review', chosen: false, topic: '' } });
  });

  it('tells whoever listens, and only while they listen', () => {
    const store = new ComposerStore({ locale: 'zh' });
    const heard: string[] = [];
    const off = store.subscribe(() => heard.push(store.getSnapshot().tray));
    store.addBooks([book({ id: 'r', name: '读.pdf', status: 'reading' })]);
    expect(heard).toEqual(['wait']);
    off();
    store.setPending(1);
    expect(heard).toEqual(['wait']);
    expect(store.getSnapshot().tray).toBe('wait');
    store.setPending(0);
    expect(store.getSnapshot().tray).toBe('wait');
    expect(store.getSnapshot().draft.chosen).toBe(false);
  });
});
