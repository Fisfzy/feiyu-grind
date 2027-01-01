import { describe, expect, it, vi } from 'vitest';

import { ACCEPT } from '@/core/model/book/formats';
import type { ComposerActions, ComposerBookItem, ComposerStartPayload, ComposerTocNode, ComposerVaultNoteOption } from '@/views/composer';
import { MUCH, SHORT_TOC } from '@/views/composer/trayState';

import { action, all, choose, drag, file, mount, one, press, settle, type } from './helpers';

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

/** Long enough that it opens with the chapters only. */
const longToc = (): ComposerTocNode[] =>
  Array.from({ length: Math.ceil(SHORT_TOC / 2) + 1 }, (_at, no) => ({
    title: `第${no + 1}章`,
    from: no * 10 + 1,
    to: no * 10 + 10,
    ticked: 'none',
    children: [{ title: `${no + 1}.1 节`, from: no * 10 + 1, to: no * 10 + 5, ticked: 'none' }],
  }));

const book = (change: Partial<ComposerBookItem> & Pick<ComposerBookItem, 'id' | 'name'>): ComposerBookItem => ({
  kind: 'pdf',
  status: 'ready',
  pages: 100,
  toc: toc(),
  ...change,
});

const findRow = (root: ParentNode, title: string): HTMLLabelElement => {
  for (const row of all<HTMLLabelElement>(root, '.dt2-toc-row')) if (row.querySelector('b')?.textContent === title) return row;
  throw new Error(`no row ${title}`);
};
/** The card of the book called `name`. */
const cardOf = (root: ParentNode, name: string): HTMLLIElement => {
  for (const card of all<HTMLLIElement>(root, 'li.dt2-paper')) if (card.querySelector(':scope > .dt2-paper-head > b')?.textContent === name) return card;
  throw new Error(`no card ${name}`);
};
const statusOf = (root: ParentNode, name: string): string | null => cardOf(root, name).querySelector(':scope > .dt2-paper-head > p:first-of-type')?.textContent ?? null;
const names = (root: ParentNode): (string | null)[] => all(root, 'li.dt2-paper > .dt2-paper-head > b').map((one) => one.textContent);
const kindRadio = (root: ParentNode, kind: string): HTMLInputElement => one<HTMLInputElement>(root, `input[type="radio"][name="kind"][value="${kind}"]`);

describe('one book on the tray', () => {
  it('is a card: its first page on the left, then what it is, then the chapters to tick', async () => {
    const onAttachFiles = vi.fn(async () => [book({ id: 'b1', name: '高数.pdf', coverDataUrl: 'data:image/webp;base1,AAAA' })]);
    const { el, picker } = mount({ actions: { onStart: vi.fn(), onAttachFiles } });
    choose(one<HTMLInputElement>(el, 'input[data-dt2-file=""]'), [file('高数.pdf')]);
    await settle();
    expect(onAttachFiles).toHaveBeenCalledTimes(1);
    expect(picker.working).toBe(false);

    const card = cardOf(el, '高数.pdf');
    expect(card.parentElement).toBe(one(el, '.dt2-papers > ul'));
    expect(card.dataset.dt2Paper).toBe('ready');
    const [front, head, remove, body] = [...card.children] as HTMLElement[];
    expect(front!.className).toBe('dt2-paper-front');
    const img = front!.firstElementChild!;
    expect(img.tagName).toBe('IMG');
    expect(img.getAttribute('src')).toBe('data:image/webp;base1,AAAA');
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('draggable')).toBe('false');
    expect(front!.hasAttribute('data-busy')).toBe(false);
    expect(head!.className).toBe('dt2-paper-head');
    const [name, status, seg] = [...head!.children] as HTMLElement[];
    expect(name!.textContent).toBe('高数.pdf');
    expect(name!.getAttribute('title')).toBe('高数.pdf');
    expect(status!.getAttribute('role')).toBe('status');
    // Nothing chosen stands out in amber
    expect(status!.textContent).toBe('100 页 · 还没选要学哪里');
    expect(one(status!, 'span[data-none]').textContent).toBe('还没选要学哪里');
    expect(seg!.className).toBe('dt2-seg');
    expect(seg!.getAttribute('role')).toBe('group');
    expect(seg!.getAttribute('aria-label')).toBe('这一份是什么');
    expect(seg!.dataset.of).toBe('3');
    expect(seg!.dataset.at).toBe('0');
    expect(all(seg!, 'button.dt2-seg-item').map((one) => [one.dataset.dt2Role, one.textContent, one.getAttribute('aria-pressed')])).toEqual([
      ['book', '教材、资料', 'true'],
      ['exam', '往年卷子', 'false'],
      ['article', '论文', 'false'],
    ]);
    expect(remove!.dataset.dt2Action).toBe('drop-paper');
    expect(remove!.getAttribute('aria-label')).toBe('不带这一份');
    expect(remove!.querySelector('[data-icon="close"]')).not.toBeNull();
    expect(body).toBe(one(card, '.dt2-toc[data-dt2-toc="b1"]'));
  });

  it('shows what the tray is doing while it reads, scans or fails', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    component.store.setBooks([
      book({ id: 'r', name: '读.pdf', status: 'reading', progress: 0.4 }),
      book({ id: 'u', name: '扫.pdf', status: 'scan' }),
      book({ id: 's', name: '扫2.pdf', status: 'scan', progress: 0.5, kind: 'photos', pages: 3, toc: undefined }),
      book({ id: 'f', name: '坏.pdf', status: 'failed', error: 'locked' }),
      book({ id: 'w', name: '网课', status: 'failed', error: '这个 DSH 还不会读 Word' }),
      book({ id: 'p', name: '照片.pdf', status: 'failed', kind: 'photos' }),
    ]);
    expect(all(el, 'li.dt2-paper').map((one) => one.dataset.dt2Paper)).toEqual(['reading', 'unread', 'scanning', 'failed', 'failed', 'failed']);
    const lines = (name: string): string[] => all(cardOf(el, name), ':scope > .dt2-paper-head > p').map((one) => one.textContent ?? '');

    // Reading: three bars where the cover will be, and how far along
    const reading = cardOf(el, '读.pdf');
    expect(reading.querySelector('.dt2-paper-front')?.getAttribute('aria-hidden')).toBe('true');
    expect(all(reading, '.dt2-paper-front > i')).toHaveLength(3);
    expect(lines('读.pdf')).toEqual(['正在读，认一认目录…', '40%']);
    expect(one(reading, '[data-dt2-progress="reading"] .dt2-paper-bar > i').style.width).toBe('40%');
    expect(reading.querySelector('.dt2-seg, .dt2-toc')).toBeNull();
    // A scan nobody has read yet says so, and has no say yet in what it is
    const unread = cardOf(el, '扫.pdf');
    expect(unread.querySelector('.dt2-paper-front')?.hasAttribute('data-busy')).toBe(false);
    expect(lines('扫.pdf')).toEqual(['100 页']);
    expect(one(unread, '.dt2-scan[data-whole] > p').textContent).toBe('这一份是扫描的，100 页都是图。先在本机识别文字。');
    expect(action(one(unread, '.dt2-scan-ways'), 'read-scan').disabled).toBe(false);
    expect(unread.querySelector('.dt2-seg, .dt2-toc')).toBeNull();
    // Being read from the pictures: a light passes over the cover
    const scanning = cardOf(el, '扫2.pdf');
    expect(scanning.querySelector('.dt2-paper-front')?.hasAttribute('data-busy')).toBe(true);
    expect(scanning.querySelector('.dt2-paper-front')?.hasAttribute('data-photo')).toBe(true);
    expect(lines('扫2.pdf')).toEqual(['3 张照片']);
    const progress = one(scanning, '.dt2-scan [data-dt2-progress="scanning"]');
    expect(progress.textContent).toBe('50%');
    expect(one(progress, '.dt2-paper-bar > i').style.width).toBe('50%');
    expect(action(scanning, 'read-scan').disabled).toBe(true);
    // Could not be read: a mark where the cover would be, and why
    for (const name of ['坏.pdf', '网课', '照片.pdf']) {
      expect(cardOf(el, name).querySelector('.dt2-paper-front [data-icon="alert"]')).not.toBeNull();
      expect(cardOf(el, name).querySelector('.dt2-paper-head > p')?.getAttribute('role')).toBe('alert');
      expect(cardOf(el, name).querySelector('.dt2-seg, .dt2-toc')).toBeNull();
    }
    expect(lines('坏.pdf')).toEqual(['这一份加了密码。先去掉密码，再放进来。']);
    expect(lines('网课')).toEqual(['这个 DSH 还不会读 Word']);
    expect(lines('照片.pdf')).toEqual(['没读成，再放一次试试。']);
  });

  it('says a file that could not be read is just that, by its name', async () => {
    const onAttachFiles = vi.fn(async () => {
      throw new Error('no reader');
    });
    const { el, component, picker } = mount({ actions: { onStart: vi.fn(), onAttachFiles } });
    await picker.attachFiles([file('讲义.pptx'), file('笔记.md', 'text/markdown'), file('照片.jpg', 'image/jpeg'), file('读我.pdf')]);
    expect(component.snapshot.tray).toBe('none');
    expect(names(el)).toEqual(['讲义.pptx', '笔记.md', '照片.jpg', '读我.pdf']);
    expect(component.snapshot.books.map((one) => one.kind)).toEqual(['slides', 'text', 'photos', 'pdf']);
    expect(all(el, 'li.dt2-paper[data-dt2-paper="failed"]')).toHaveLength(4);
  });

  it('counts sheets the way the kind says, and a web page has no say in what it is', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    component.store.setBooks([
      book({ id: 's', name: '课件.pptx', kind: 'slides', pages: 30, toc: undefined }),
      book({ id: 'n', name: '笔记.md', kind: 'text', pages: 8, toc: undefined }),
      book({ id: 'w', name: '网页课', kind: 'web', pages: 12, toc: undefined }),
      book({ id: 'm', name: '短笔记.md', kind: 'text', pages: 4, toc: [{ title: '一段', from: 1, to: 4, ticked: 'none' }] }),
    ]);
    // Without a contents the whole thing is learned, so all of it is chosen
    expect(statusOf(el, '课件.pptx')).toBe('30 张 · 选了 30 张');
    expect(statusOf(el, '笔记.md')).toBe('8 段 · 选了 8 段');
    expect(statusOf(el, '网页课')).toBe('12 段 · 选了 12 段');
    expect(statusOf(el, '短笔记.md')).toBe('4 段 · 还没选要学哪里');
    const range = (name: string) => all<HTMLInputElement>(cardOf(el, name), 'p.dt2-toc-pages > input.dt2-input[type="number"]').map((input) => input.valueAsNumber);
    expect(range('课件.pptx')).toEqual([1, 30]);
    expect(range('网页课')).toEqual([1, 12]);
    expect(cardOf(el, '网页课').querySelector('.dt2-toc')).toBeNull();
    expect(cardOf(el, '网页课').querySelector('.dt2-paper-front [data-icon="globe"]')).not.toBeNull();
    expect(cardOf(el, '课件.pptx').querySelector('.dt2-paper-front [data-icon="book"]')).not.toBeNull();
    // A web page is neither a past exam nor a paper; words alone cannot be cut into exam questions
    expect(cardOf(el, '网页课').querySelector('.dt2-seg')).toBeNull();
    expect(all(cardOf(el, '短笔记.md'), '.dt2-seg-item').map((one) => one.dataset.dt2Role)).toEqual(['book', 'article']);
    expect(cardOf(el, '短笔记.md').querySelector('.dt2-seg')?.getAttribute('data-of')).toBe('2');
  });

  it('keeps a bounded range after scan recognition and submits the edited selection', async () => {
    const scan = book({ id: 'scan', name: 'Notes.pdf', pages: 20, status: 'scan', toc: undefined });
    const onRecognizeScan = vi.fn<NonNullable<ComposerActions['onRecognizeScan']>>()
      .mockRejectedValueOnce(new Error('Try again'))
      .mockResolvedValueOnce({ ...scan, status: 'ready' });
    const onStart = vi.fn<ComposerActions['onStart']>(async () => undefined);
    const { el, store } = mount({ locale: 'en', actions: { onStart, onRecognizeScan } });
    store.addBooks([scan]);
    action(el, 'read-scan').click();
    expect(one(el, '.dt2-scan .dt2-paper-bar > i').style.width).toBe('5%');
    await settle();
    expect(one(el, '.dt2-scan > [role="alert"]').textContent).toBe('Try again');
    action(el, 'read-scan').click();
    await settle();
    expect(el.querySelector('.dt2-scan')).toBeNull();
    const from = one<HTMLInputElement>(el, '.dt2-toc-pages [data-edge="from"]');
    const to = one<HTMLInputElement>(el, '.dt2-toc-pages [data-edge="to"]');
    const change = (field: HTMLInputElement, value: string) => {
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    expect([from.min, to.max]).toEqual(['1', '20']);
    change(from, '0');
    change(to, '21');
    expect([from.value, to.value]).toEqual(['1', '20']);
    change(from, '6');
    change(to, '13');
    change(to, '');
    expect(to.value).toBe('13');
    expect(statusOf(el, 'Notes.pdf')).toContain('8 chosen');
    expect(press(from, { key: 'Enter' }).defaultPrevented).toBe(true);
    expect(onStart).not.toHaveBeenCalled();
    action(el, 'start-topic').click();
    await settle();
    expect(onStart.mock.calls[0]?.[0].books[0]?.selectedPages).toEqual([[6, 13]]);
  });
});

describe('ticking the contents', () => {
  it('keeps editable adjacent ranges and submits only the requested disjoint pages', async () => {
    const onStart = vi.fn<ComposerActions['onStart']>().mockResolvedValue(undefined);
    const { el, store } = mount({ actions: { onStart } });
    store.setBooks([book({ id: 'a', name: '课本', pages: 90, toc: toc() })]);
    action(el, 'toggle-pages').click();
    const edge = (index: number, side: string) => one<HTMLInputElement>(el, '[data-range="' + index + '"][data-edge="' + side + '"]');
    type('10', edge(0, 'to'), 'change');
    action(el, 'add-span').click();
    expect(edge(1, 'from').value).toBe('11');
    expect(store.getSnapshot().books[0]?.selectedPages).toEqual([[1, 11]]);
    type('25', edge(1, 'from'), 'change');
    expect(edge(1, 'to').value).toBe('25');
    type('500', edge(1, 'to'), 'change');
    expect(edge(1, 'to').value).toBe('90');
    action(el, 'add-span').click();
    expect(edge(2, 'from').value).toBe('11');
    all<HTMLButtonElement>(el, '[data-dt2-action="drop-span"]')[1]!.click();
    action(el, 'toggle-pages').click();
    expect(store.getSnapshot().tray).toBe('pick');
    action(el, 'toggle-pages').click();
    action(el, 'start-topic').click();
    await settle();
    expect(onStart.mock.calls[0]?.[0].books[0]?.selectedPages).toEqual([[1, 10], [25, 90]]);
  });

  it('distinguishes explicitly skipped books from untouched books and exam references', async () => {
    const onStart = vi.fn<ComposerActions['onStart']>().mockResolvedValue(undefined);
    const { el, store } = mount({ actions: { onStart } });
    store.setBooks([book({ id: 'a', name: '极限', pages: 90, toc: toc() }), book({ id: 'b', name: '几何', pages: 10, toc: [] })]);
    expect(store.getSnapshot().tray).toBe('pick');
    expect(one(el, '[data-dt2-unpicked]').textContent).toContain('极限');
    store.tickAll('a', true);
    store.tickAll('a', false);
    expect(el.textContent).toContain('这次不带');
    store.setRole('b', 'exam');
    expect(el.textContent).not.toContain('这次不带');
    store.setRole('b', 'book');
    action(el, 'start-topic').click();
    await settle();
    expect(onStart.mock.calls[0]?.[0].books.map(item => item.id)).toEqual(['b']);
    expect(onStart.mock.calls[0]?.[0].goal).toBe('《几何》');
  });

  it('offers pictures beside documents separately and clears pending after a failed read', async () => {
    const read = vi.fn<NonNullable<ComposerActions['onAttachFiles']>>().mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('Could not read'));
    const { el, picker, store } = mount({ actions: { onStart: vi.fn(), onAttachFiles: read } });
    const files = ['1.pdf', '2.jpg', 'readme.txt'].map(name => {
      const item = file(name);
      Object.defineProperty(item, 'webkitRelativePath', { value: 'book/' + name });
      return item;
    });
    await picker.dropFiles(files);
    expect(read).toHaveBeenCalledWith([files[0]]);
    expect(el.textContent).toContain('1 张图');
    action(el, 'take-beside').click();
    await settle();
    expect(read).toHaveBeenLastCalledWith([files[1]]);
    expect(store.getSnapshot().tray).toBe('none');
    expect(picker.working).toBe(false);
  });

  it('a chapter stands or falls with its sections, and the other way round', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    component.store.addBooks([book({ id: 'b1', name: '高数.pdf' })]);
    const contents = one(el, '.dt2-toc[data-dt2-toc="b1"]');
    expect(one(contents, 'p.dt2-toc-ask > span').textContent).toBe('要学哪几章？没勾的不讲。');
    expect(action(contents, 'tick-all').textContent).toBe('全选');
    // Short enough to open all the way
    const chapter = findRow(contents, '第一章 极限');
    expect(chapter.dataset.ticked).toBe('none');
    expect(chapter.querySelector('input')?.getAttribute('aria-label')).toBe('第一章 极限');
    expect(chapter.querySelector('input')?.getAttribute('type')).toBe('checkbox');
    expect(chapter.querySelector('i.dt2-toc-box')?.getAttribute('aria-hidden')).toBe('true');
    expect(chapter.querySelector('.dt2-toc-box [data-icon="check"]')).toBeNull();
    expect(chapter.querySelector('.dt2-toc-name > span > b')?.textContent).toBe('第一章 极限');
    expect(chapter.querySelector('small')?.textContent).toBe('PDF 第 1–40 页');
    expect(chapter.parentElement?.className).toBe('dt2-toc-line');
    const more = one<HTMLButtonElement>(chapter.parentElement!, '.dt2-toc-more');
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(more.getAttribute('aria-label')).toBe('看「第一章 极限」里有哪几节');
    expect(more.querySelector('[data-icon="forward"]')).not.toBeNull();
    // Sections hang under their chapter, in their own list; a chapter without sections has its row on its own
    expect(findRow(contents, '1.1 数列').closest('li')?.parentElement).toBe(chapter.closest('li')?.querySelector(':scope > ul'));
    expect(findRow(contents, '第二章 导数').closest('li')?.querySelector('.dt2-toc-more')).toBeNull();

    // Ticking a section: the chapter is partly ticked
    findRow(contents, '1.1 数列').querySelector<HTMLInputElement>('input')!.click();
    expect(findRow(contents, '1.1 数列').dataset.ticked).toBe('all');
    expect(findRow(contents, '1.1 数列').querySelector('.dt2-toc-box [data-icon="check"]')).not.toBeNull();
    expect(chapter.dataset.ticked).toBe('some');
    expect(chapter.querySelector<HTMLInputElement>('input')!.checked).toBe(false);
    expect(chapter.querySelector<HTMLInputElement>('input')!.indeterminate).toBe(true);
    expect(chapter.querySelector('.dt2-toc-box [data-icon="check"]')).toBeNull();
    expect(statusOf(el, '高数.pdf')).toBe('100 页 · 选了 12 页');
    expect(component.snapshot.tray).toBe('ready');
    expect(component.snapshot.books[0]?.selectedPages).toEqual([[1, 12]]);

    // Ticking the chapter: the rest of its sections come along, and it counts from its first sheet
    chapter.querySelector<HTMLInputElement>('input')!.click();
    expect(chapter.dataset.ticked).toBe('all');
    expect(chapter.querySelector('.dt2-toc-box [data-icon="check"]')).not.toBeNull();
    expect(findRow(contents, '1.2 函数').dataset.ticked).toBe('all');
    expect(component.snapshot.books[0]?.selectedPages).toEqual([[1, 40]]);
    // Clicking what is full empties it, sections and all
    chapter.querySelector<HTMLInputElement>('input')!.click();
    expect(chapter.dataset.ticked).toBe('none');
    expect(findRow(contents, '1.1 数列').dataset.ticked).toBe('none');
    expect(component.snapshot.tray).toBe('pick');
    expect(action(contents, 'tick-all').textContent).toBe('全选');
  });

  it('select all and clear are one button that says what it will do', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    component.store.addBooks([book({ id: 'b1', name: '高数.pdf' })]);
    const contents = one(el, '.dt2-toc[data-dt2-toc="b1"]');
    action(contents, 'tick-all').click();
    expect(component.snapshot.books[0]?.selectedPages).toEqual([[1, 90]]);
    expect(all(contents, '.dt2-toc-row[data-ticked="all"]')).toHaveLength(4);
    expect(action(contents, 'tick-all').textContent).toBe('全不选');
    // Clearing with one section ticked first: everything goes
    findRow(contents, '1.2 函数').querySelector<HTMLInputElement>('input')!.click();
    expect(findRow(contents, '第一章 极限').dataset.ticked).toBe('some');
    action(contents, 'tick-all').click();
    expect(all(contents, '.dt2-toc-row').every((row) => row.dataset.ticked === 'none')).toBe(true);
    expect(action(contents, 'tick-all').textContent).toBe('全选');
  });

  it('warns when so much is chosen that a course could not go into detail', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    component.store.setBooks([book({ id: 'b1', name: '高数.pdf', pages: 120, toc: [{ title: '全书', from: 1, to: 120, ticked: 'all' }] })]);
    expect(el.querySelector('.dt2-papers-note')).toBeNull();
    component.store.setBooks([book({ id: 'big', name: '大部头.pdf', pages: 300, toc: [{ title: '全书', from: 1, to: 300, ticked: 'all' }] })]);
    const note = one(el, '.dt2-papers > p.dt2-papers-note[role="status"]');
    expect(note.textContent).toBe('已选 300 页。可以按这个范围排课，也可以先挑一两章。');
    expect(note.nextElementSibling).toBe(one(el, '.dt2-papers-put'));
    expect(MUCH).toBe(120);
  });

  it('folds the sections of a chapter away and unfolds them, keeping the ticks', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    component.store.addBooks([book({ id: 'b1', name: '厚书.pdf', toc: longToc() })]);
    const contents = one(el, '.dt2-toc[data-dt2-toc="b1"]');
    // Long: only the chapters are shown at first
    expect(all(contents, '.dt2-toc-row')).toHaveLength(8);
    expect(contents.querySelector('.dt2-toc-more[aria-expanded="true"]')).toBeNull();
    const first = contents.querySelector<HTMLLabelElement>('.dt2-toc-row')!;
    const more = one<HTMLButtonElement>(first.parentElement!, '.dt2-toc-more');
    more.click();
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(all(contents, '.dt2-toc-row')).toHaveLength(9);
    // Each chapter here has one section, so ticking it ticks the chapter
    findRow(contents, '1.1 节').querySelector<HTMLInputElement>('input')!.click();
    expect(first.dataset.ticked).toBe('all');
    more.click();
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(contents.textContent).not.toContain('1.1 节');
    expect(statusOf(el, '厚书.pdf')).toBe('100 页 · 选了 10 页');
    more.click();
    expect(findRow(contents, '1.1 节').dataset.ticked).toBe('all');
    expect(first.dataset.ticked).toBe('all');
  });

  it('with exams or a paper along, the textbook is only for looking things up', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    const ask = (): string => one(el, '.dt2-toc[data-dt2-toc="b1"] .dt2-toc-ask > span').textContent ?? '';
    component.store.setBooks([book({ id: 'e', name: '往年卷.pdf', role: 'exam', toc: undefined }), book({ id: 'b1', name: '高数.pdf' })]);
    expect(ask()).toBe('只学其中几章？不勾就整本都能翻，考到哪里翻到哪里。');
    expect(statusOf(el, '高数.pdf')).toBe('100 页 · 整本都带上');
    expect(statusOf(el, '往年卷.pdf')).toBe('100 页');
    expect(component.snapshot.tray).toBe('ready');
    component.store.setBooks([book({ id: 'a', name: '论文.pdf', role: 'article', toc: undefined }), book({ id: 'b1', name: '高数.pdf' })]);
    expect(ask()).toBe('只翻其中几章？不勾就整本都能翻，缺什么翻什么。');
    expect(statusOf(el, '高数.pdf')).toBe('100 页 · 整本都带上，缺什么翻什么');
    expect(component.snapshot.tray).toBe('ready');
    component.store.setBooks([book({ id: 'b1', name: '高数.pdf' })]);
    expect(ask()).toBe('要学哪几章？没勾的不讲。');
    expect(component.snapshot.tray).toBe('pick');
  });
});

describe('what this one is', () => {
  it('the learner decides, and the way of learning follows until it is theirs', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    component.store.addBooks([book({ id: 'b1', name: '高数.pdf' })]);
    const card = () => cardOf(el, '高数.pdf');
    const seg = (role: string): HTMLButtonElement => one<HTMLButtonElement>(card(), `.dt2-seg-item[data-dt2-role="${role}"]`);
    expect(seg('book').getAttribute('aria-pressed')).toBe('true');
    seg('exam').click();
    expect(component.snapshot.books[0]?.role).toBe('exam');
    expect(seg('exam').getAttribute('aria-pressed')).toBe('true');
    expect(seg('book').getAttribute('aria-pressed')).toBe('false');
    expect(one(card(), '.dt2-seg').dataset.at).toBe('1');
    // A past exam along: exam preparation, and what happens next is said once
    expect(component.snapshot.draft.kind).toBe('review');
    expect(one(card(), '.dt2-snips[data-dt2-snips="0"] > p').textContent).toBe('开始以后再把题一道道剪出来');
    expect(one(card(), '.dt2-snips > small').textContent).toBe('点「开始」以后，导师把考同一个考点的题叠成一摞，你来挑复习哪几摞。');
    expect(card().querySelector('.dt2-toc')).toBeNull();
    seg('article').click();
    expect(component.snapshot.draft.kind).toBe('paper');
    expect(one(card(), '.dt2-snips > small').textContent).toBe('点「开始」以后先问你几句：为什么读、这个方向熟不熟、有多少时间、想怎么学。导师读完论文可能再问两三句，然后照你的情况来讲。');
    seg('book').click();
    // The way was never picked by hand, so with no exam or paper left it goes back to a plain one
    expect(component.snapshot.draft.kind).toBe('short');
    expect(component.snapshot.missing).toBe(false);
    expect(card().querySelector('.dt2-toc')).not.toBeNull();
    // Leaving one out
    action(card(), 'drop-paper').click();
    expect(component.snapshot.books).toEqual([]);
    expect(el.querySelector('li.dt2-paper')).toBeNull();
  });

  it('tells the host which one was left out', () => {
    const onRemoveBook = vi.fn();
    const { el, component } = mount({ actions: { onStart: vi.fn(), onRemoveBook } });
    component.store.addBooks([book({ id: 'b1', name: '高数.pdf' }), book({ id: 'b2', name: '线代.pdf' })]);
    action(cardOf(el, '线代.pdf'), 'drop-paper').click();
    expect(onRemoveBook).toHaveBeenCalledWith('b2');
    expect(names(el)).toEqual(['高数.pdf']);
  });
});

describe('the action row', () => {
  it('has a place for files, for the vault and for online courses, as far as the host offers them', () => {
    const full = mount({
      actions: {
        onStart: vi.fn(),
        onAttachFiles: vi.fn(async () => []),
        onPickVaultNotes: vi.fn(async () => []),
        onAttachVaultNote: vi.fn(async () => null),
        onOpenWebCourses: () => undefined,
        onOpenTextbooks: () => undefined,
        onImportCourseFile: async () => undefined,
      },
    });
    const row = one(full.el, '.dt2-papers > .dt2-papers-put');
    const what = (one: Element): string => `${one.tagName}:${one.getAttribute('data-dt2-action') ?? one.getAttribute('data-dt2-file') ?? one.className}`;
    expect(all(row, ':scope > *').map(what)).toEqual(['INPUT:', 'BUTTON:put-papers', 'BUTTON:obsidian-open-home', 'BUTTON:web-open', 'SMALL:', 'INPUT:course', 'BUTTON:take-course']);
    const input = one<HTMLInputElement>(row, 'input[data-dt2-file=""]');
    expect(input.getAttribute('accept')).toBe(ACCEPT);
    expect(input.hasAttribute('multiple')).toBe(true);
    expect(input.hasAttribute('hidden')).toBe(true);
    expect(ACCEPT.split(',')).toEqual(expect.arrayContaining(['.pdf', '.docx', '.pptx', '.md', '.txt', '.jpg', '.png']));
    const put = action(row, 'put-papers');
    expect(put.className).toBe('dt2-btn dt2-btn-tint');
    expect(put.querySelector(':scope > [data-icon="book"]')?.getAttribute('width')).toBe('18');
    expect(put.textContent).toBe('放教材、往年卷子或论文');
    const vault = action(row, 'obsidian-open-home');
    expect(vault.className).toBe('dt2-btn dt2-btn-quiet');
    expect(vault.textContent).toBe('从 Obsidian 选');
    expect(vault.querySelector('[data-icon="note"]')).not.toBeNull();
    const web = action(row, 'web-open');
    expect(web.textContent).toBe('网课 / 教材');
    expect(web.querySelector('[data-icon="globe"]')).not.toBeNull();
    expect(one(row, ':scope > small').textContent).toBe('PDF、Word、PPT、Markdown、txt、拍的照片，文件夹也行，可以直接拖进来');
    expect(row.lastElementChild).toBe(action(row, 'take-course'));

    const bare = mount({ actions: { onStart: vi.fn() } });
    expect(all(one(bare.el, '.dt2-papers-put'), ':scope > *').map(what)).toEqual(['SMALL:']);
    const onlyWeb = mount({ actions: { onStart: vi.fn(), onOpenWebCourses: () => undefined } });
    expect(action(onlyWeb.el, 'web-open').textContent).toBe('照网上的课学');
    const onlyBooks = mount({ actions: { onStart: vi.fn(), onOpenTextbooks: () => undefined } });
    expect(action(onlyBooks.el, 'web-open').textContent).toBe('找教材');
    const halfVault = mount({ actions: { onStart: vi.fn(), onPickVaultNotes: vi.fn(async () => []) } });
    expect(halfVault.el.querySelector('[data-dt2-action="obsidian-open-home"]')).toBeNull();
  });

  it('asks for a paper first when that is the way of learning and there is none', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn(), onAttachFiles: vi.fn(async () => []) } });
    const put = (): HTMLButtonElement => action(el, 'put-papers');
    const hint = (): string => one(el, '.dt2-papers-put > small').textContent ?? '';
    expect(put().className).toBe('dt2-btn dt2-btn-tint');
    expect(put().querySelector('[data-icon="book"]')).not.toBeNull();
    kindRadio(el, 'paper').click();
    expect(put().className).toBe('dt2-btn dt2-btn-accent');
    expect(put().querySelector('[data-icon="file"]')).not.toBeNull();
    expect(put().textContent).toBe('把论文放进来');
    expect(hint()).toBe('PDF、Word、PPT、Markdown、txt、拍的照片，文件夹也行，可以直接拖进来');
    // Something is on the tray that is no paper: asked which one it is
    component.store.setBooks([book({ id: 'x', name: '坏的.pdf', status: 'failed' })]);
    expect(put().className).toBe('dt2-btn dt2-btn-quiet');
    expect(put().textContent).toBe('把论文放进来');
    expect(hint()).toBe('哪一份是论文？在上面点一下');
    // A plain book brought in while a paper is wanted is taken to be the paper, so the hint moves on
    component.store.setBooks([book({ id: 'a', name: '论文.pdf', role: 'article', toc: undefined })]);
    expect(put().className).toBe('dt2-btn dt2-btn-quiet');
    expect(put().textContent).toBe('放教材、往年卷子或论文');
    expect(hint()).toBe('资料只存在这台电脑上。导师备课时读到哪几页，才把那几页发给模型。');
    kindRadio(el, 'short').click();
    component.store.setBooks([book({ id: 'r', name: '读.pdf', status: 'reading' })]);
    expect(put().className).toBe('dt2-btn dt2-btn-quiet');
    expect(put().disabled).toBe(false);
  });

  it('waits while files are being read, then shows them at the end of the tray', async () => {
    let answer!: (books: readonly ComposerBookItem[]) => void;
    const onAttachFiles = vi.fn(() => new Promise<readonly ComposerBookItem[]>((resolve) => {
      answer = resolve;
    }));
    const { el, component, picker } = mount({ actions: { onStart: vi.fn(), onAttachFiles } });
    component.store.addBooks([book({ id: 'b0', name: '旧.pdf', toc: undefined })]);
    choose(one<HTMLInputElement>(el, 'input[data-dt2-file=""]'), [file('新.pdf'), file('新2.pdf')]);
    expect(onAttachFiles).toHaveBeenCalledTimes(1);
    expect(picker.working).toBe(true);
    expect(component.snapshot.tray).toBe('wait');
    expect(action(el, 'put-papers').disabled).toBe(true);
    answer([book({ id: 'b1', name: '新.pdf', toc: undefined }), book({ id: 'b2', name: '新2.pdf', toc: undefined })]);
    await settle();
    expect(picker.working).toBe(false);
    expect(action(el, 'put-papers').disabled).toBe(false);
    expect(names(el)).toEqual(['旧.pdf', '新.pdf', '新2.pdf']);
    expect(component.snapshot.tray).toBe('ready');
  });
});

describe('notes from the vault', () => {
  const options: readonly ComposerVaultNoteOption[] = [
    { path: '数学/极限.md', title: '极限', isActive: true, kind: 'note' },
    { path: '数学/导数.md', title: '导数', kind: 'note' },
    { path: '数学', title: '数学', kind: 'folder' },
  ];
  const noBook = vi.fn(async (): Promise<ComposerBookItem | null> => null);
  const actionsWith = (list: NonNullable<ComposerActions['onPickVaultNotes']>, attach: NonNullable<ComposerActions['onAttachVaultNote']> = noBook): ComposerActions => ({
    onStart: vi.fn(),
    onPickVaultNotes: list,
    onAttachVaultNote: attach,
  });
  const note = (title: string): ComposerBookItem => ({ id: title, name: `${title}.md`, kind: 'text', status: 'ready', pages: 5, toc: undefined, source: `数学/${title}.md` });
  const panel = (el: ParentNode): HTMLElement => one(el, '.dt2-papers > .dt2-obsidian-put[data-open="true"] > .dt2-obsidian[data-dt2-obsidian]');
  const box = (el: ParentNode, path: string): HTMLInputElement => one<HTMLInputElement>(panel(el), `label[data-dt2-path="${path}"] > input[type="checkbox"]`);

  it('lists what may be brought, says which note is open, and takes nothing until asked', async () => {
    const list = vi.fn(async () => options);
    const attach = vi.fn(async (): Promise<ComposerBookItem | null> => null);
    const { el } = mount({ actions: actionsWith(list, attach) });
    const toggle = action(el, 'obsidian-open-home');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('.dt2-obsidian')).toBeNull();
    expect(list).not.toHaveBeenCalled();

    toggle.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const title = one(panel(el), 'h3.dt2-obsidian-title');
    expect(title.textContent).toBe('从库里选笔记');
    expect(title.querySelector('[data-icon="note"]')).not.toBeNull();
    expect(one(panel(el), 'p.dt2-muted.dt2-obsidian-keep').textContent).toBe('只读库里的文件，不改也不写。读完的字留在本机，导师读到哪几段，才把那几段发给模型。');
    expect(one(panel(el), 'p.dt2-obsidian-loading[role="status"]').textContent).toBe('正在列…');
    expect(action(panel(el), 'obsidian-import-picked').disabled).toBe(true);
    await settle();
    expect(list).toHaveBeenCalledTimes(1);

    const [limit, derivative, folder] = all(panel(el), 'ul.dt2-obsidian-entries > li');
    expect(all(panel(el), 'ul.dt2-obsidian-entries > li')).toHaveLength(3);
    expect(limit!.firstElementChild!.tagName).toBe('LABEL');
    expect(limit!.firstElementChild!.className).toBe('dt2-obsidian-entry');
    expect(limit!.firstElementChild!.getAttribute('data-dt2-note')).toBe('极限');
    expect(limit!.firstElementChild!.getAttribute('data-dt2-path')).toBe('数学/极限.md');
    expect(box(el, '数学/极限.md').checked).toBe(false);
    expect(limit!.querySelector('[data-icon="note"]')).not.toBeNull();
    expect(limit!.querySelector('span')?.textContent).toBe('极限');
    expect(limit!.querySelector('small')?.textContent).toBe('当前笔记');
    expect(derivative!.querySelector('small')).toBeNull();
    expect(folder!.firstElementChild!.tagName).toBe('BUTTON');
    expect(folder!.firstElementChild!.getAttribute('data-dt2-action')).toBe('obsidian-folder');
    expect(folder!.firstElementChild!.getAttribute('data-dt2-path')).toBe('数学');
    expect(folder!.querySelector('[data-icon="folder"]')).not.toBeNull();
    expect(folder!.querySelector('small')?.textContent).toBe('整个文件夹');
    expect(panel(el).querySelector('.dt2-obsidian-loading, .dt2-error')).toBeNull();
    expect(attach).not.toHaveBeenCalled();
    expect(action(panel(el), 'obsidian-import-picked').textContent).toBe('放进选中的 0 篇');
  });

  it('reads the notes that were ticked, several at once, and the folder whole', async () => {
    const attach = vi.fn(async (option: ComposerVaultNoteOption): Promise<ComposerBookItem | null> => (option.kind === 'folder' ? note('数学') : note(option.title)));
    const { el, component } = mount({ actions: actionsWith(vi.fn(async () => options), attach) });
    action(el, 'obsidian-open-home').click();
    await settle();
    box(el, '数学/极限.md').click();
    expect(action(panel(el), 'obsidian-import-picked').textContent).toBe('放进选中的 1 篇');
    expect(action(panel(el), 'obsidian-import-picked').disabled).toBe(false);
    box(el, '数学/导数.md').click();
    expect(action(panel(el), 'obsidian-import-picked').textContent).toBe('放进选中的 2 篇');
    box(el, '数学/极限.md').click();
    expect(action(panel(el), 'obsidian-import-picked').textContent).toBe('放进选中的 1 篇');
    box(el, '数学/极限.md').click();
    expect(action(panel(el), 'obsidian-import-picked').textContent).toBe('放进选中的 2 篇');
    action(panel(el), 'obsidian-import-picked').click();
    expect(component.snapshot.tray).toBe('wait');
    await settle();
    expect(attach.mock.calls.map(([option]) => option.path)).toEqual(['数学/极限.md', '数学/导数.md']);
    expect(names(el)).toEqual(['极限.md', '导数.md']);
    // Handed over: the panel folds
    expect(el.querySelector('.dt2-obsidian')).toBeNull();
    expect(action(el, 'obsidian-open-home').getAttribute('aria-expanded')).toBe('false');

    action(el, 'obsidian-open-home').click();
    await settle();
    expect(all(panel(el), 'input[type="checkbox"]:checked')).toHaveLength(0);
    action(panel(el), 'obsidian-folder').click();
    expect(component.snapshot.tray).toBe('wait');
    await settle();
    expect(attach).toHaveBeenLastCalledWith(options[2]);
    expect(names(el)).toEqual(['极限.md', '导数.md', '数学.md']);
    expect(cardOf(el, '数学.md').querySelector('.dt2-paper-front [data-icon="book"]')).not.toBeNull();
    expect(el.querySelector('.dt2-obsidian')).toBeNull();
  });

  it('stays open and says so when nothing came of it, or the list did not come', async () => {
    const attach = vi.fn(async (): Promise<ComposerBookItem | null> => null);
    const { el } = mount({ actions: actionsWith(vi.fn(async () => options), attach) });
    action(el, 'obsidian-open-home').click();
    await settle();
    box(el, '数学/极限.md').click();
    action(panel(el), 'obsidian-import-picked').click();
    await settle();
    expect(one(panel(el), 'p.dt2-error[role="alert"]').textContent).toBe('没有读成，再试一次。');
    // What was ticked stays ticked, so it can be tried again
    expect(action(panel(el), 'obsidian-import-picked').disabled).toBe(false);
    expect(box(el, '数学/极限.md').checked).toBe(true);
    expect(action(el, 'obsidian-open-home').getAttribute('aria-expanded')).toBe('true');

    attach.mockRejectedValueOnce(new Error('not a note'));
    box(el, '数学/导数.md').click();
    action(panel(el), 'obsidian-import-picked').click();
    await settle();
    expect(one(panel(el), 'p.dt2-error[role="alert"]').textContent).toBe('没有读成，再试一次。');
    expect(names(el)).toEqual([]);

    // A listing that does not come back
    const failed = mount({
      actions: actionsWith(
        vi.fn(async () => {
          throw new Error('no vault');
        }),
        attach,
      ),
    });
    action(failed.el, 'obsidian-open-home').click();
    await settle();
    expect(one(panel(failed.el), 'p.dt2-error[role="alert"]').textContent).toBe('没能列出库里的笔记。再试一次，或者直接把文件放进来。');
    expect(failed.el.querySelector('ul.dt2-obsidian-entries')).toBeNull();
    // Nothing there
    const empty = mount({ actions: actionsWith(vi.fn(async () => []), attach) });
    action(empty.el, 'obsidian-open-home').click();
    await settle();
    expect(one(panel(empty.el), 'p.dt2-muted.dt2-obsidian-empty').textContent).toBe('库里没有找到笔记。也可以直接把文件放进来。');
    expect(empty.el.querySelector('p.dt2-error')).toBeNull();
    // Folded and opened again
    action(empty.el, 'obsidian-open-home').click();
    expect(empty.el.querySelector('.dt2-obsidian')).toBeNull();
    action(empty.el, 'obsidian-open-home').click();
    await settle();
    expect(panel(empty.el)).toBeDefined();
  });

  it('drops a listing that comes back after the panel was folded', async () => {
    const answers: ((options: readonly ComposerVaultNoteOption[]) => void)[] = [];
    const list = vi.fn(() => new Promise<readonly ComposerVaultNoteOption[]>((resolve) => {
      answers.push(resolve);
    }));
    const { el } = mount({ actions: actionsWith(list) });
    action(el, 'obsidian-open-home').click();
    action(el, 'obsidian-open-home').click();
    expect(el.querySelector('.dt2-obsidian')).toBeNull();
    answers[0]!(options);
    await settle();
    expect(el.querySelector('.dt2-obsidian')).toBeNull();
    action(el, 'obsidian-open-home').click();
    answers[1]!(options);
    await settle();
    expect(all(panel(el), 'li')).toHaveLength(3);
  });
});

describe('online courses and textbooks', () => {
  function hosted() {
    const disposed: string[] = [];
    const hosts: HTMLElement[] = [];
    const topics: string[] = [];
    let adopted: ((book: ComposerBookItem) => void) | undefined;
    const onOpenWebCourses = vi.fn((host: HTMLElement, onAdopted: (book: ComposerBookItem) => void): (() => void) => {
      hosts.push(host);
      adopted = onAdopted;
      host.appendChild(host.ownerDocument.createElement('input')).setAttribute('data-dt2-input', 'web');
      return () => disposed.push('web');
    });
    const onOpenTextbooks = vi.fn((host: HTMLElement, topic: string): (() => void) => {
      hosts.push(host);
      topics.push(topic);
      return () => disposed.push('textbooks');
    });
    const onStart = vi.fn<(payload: ComposerStartPayload) => Promise<void>>(async () => undefined);
    return { disposed, hosts, topics, onStart, onOpenWebCourses, adopt: (item: ComposerBookItem): void => adopted?.(item), actions: { onStart, onOpenWebCourses, onOpenTextbooks } };
  }

  const panelOf = (el: ParentNode): HTMLElement => one(el, '.dt2-papers > .dt2-web[data-open="true"] > .dt2-web-panel[data-dt2-web]');

  it('gives the host a place for each, and takes it away when folded', () => {
    const web = hosted();
    const { el } = mount({ actions: web.actions });
    const toggle = action(el, 'web-open');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('.dt2-web')).toBeNull();
    toggle.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const panel = panelOf(el);
    expect(all(panel, ':scope > section')).toHaveLength(2);
    expect(web.hosts).toHaveLength(2);
    expect(web.hosts[0]).toBe(panel.firstElementChild);
    expect(web.hosts[1]).toBe(panel.lastElementChild);
    expect(web.hosts[0]?.tagName).toBe('SECTION');
    expect(web.topics).toEqual(['']);
    expect(panel.querySelector('[data-dt2-input="web"]')).not.toBeNull();
    expect(web.disposed).toEqual([]);
    // The panel sits under the action row, at the end of the tray
    expect(panel.parentElement).toBe(one(el, '.dt2-papers > .dt2-web'));
    toggle.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('.dt2-web')).toBeNull();
    expect(web.disposed).toEqual(['web', 'textbooks']);
    toggle.click();
    expect(panelOf(el)).not.toBe(panel);
    expect(web.onOpenWebCourses).toHaveBeenCalledTimes(2);
  });

  it('keeps Enter in one of their text boxes from starting the course', async () => {
    const web = hosted();
    const { el } = mount({ actions: web.actions });
    action(el, 'web-open').click();
    type('极限', one<HTMLTextAreaElement>(el, 'textarea'));
    expect(action(el, 'start-topic').disabled).toBe(false);
    const box = one<HTMLInputElement>(panelOf(el), '[data-dt2-input="web"]');
    type('操作系统', box);
    const event = press(box, { key: 'Enter' });
    await settle();
    expect(event.defaultPrevented).toBe(true);
    expect(web.onStart).not.toHaveBeenCalled();
    // In the topic box itself, Enter starts as usual
    const own = press(one(el, 'textarea'), { key: 'Enter' });
    await settle();
    expect(own.defaultPrevented).toBe(true);
    expect(web.onStart).toHaveBeenCalledTimes(1);
  });

  it('puts what is adopted on the tray like any other book, and folds', () => {
    const web = hosted();
    const { el } = mount({ actions: web.actions });
    action(el, 'web-open').click();
    web.adopt(book({ id: 'w1', name: '操作系统课', kind: 'web', pages: 12, toc: undefined }));
    expect(names(el)).toEqual(['操作系统课']);
    expect(cardOf(el, '操作系统课').querySelector('.dt2-paper-front [data-icon="globe"]')).not.toBeNull();
    expect(el.querySelector('.dt2-web')).toBeNull();
    expect(web.disposed).toEqual(['web', 'textbooks']);
    // A read of the host's that finishes after the panel folded still lands on the tray
    web.adopt(book({ id: 'w2', name: '晚到的', kind: 'web', toc: undefined }));
    expect(names(el)).toEqual(['操作系统课', '晚到的']);
  });

  it('asks for textbooks again once the learner stops typing', () => {
    vi.useFakeTimers();
    try {
      const web = hosted();
      const { el } = mount({ actions: web.actions });
      action(el, 'web-open').click();
      type('操', one<HTMLTextAreaElement>(el, 'textarea'));
      type('操作', one<HTMLTextAreaElement>(el, 'textarea'));
      type('操作系统', one<HTMLTextAreaElement>(el, 'textarea'));
      expect(web.topics).toEqual(['']);
      vi.advanceTimersByTime(299);
      expect(web.topics).toEqual(['']);
      vi.advanceTimersByTime(1);
      expect(web.topics).toEqual(['', '操作系统']);
      expect(web.disposed).toEqual(['textbooks']);
      expect(web.hosts).toHaveLength(3);
      // Folded before the wait is over: nothing is asked, and no timer is left running
      type('系统', one<HTMLTextAreaElement>(el, 'textarea'));
      action(el, 'web-open').click();
      vi.advanceTimersByTime(1000);
      expect(web.topics).toEqual(['', '操作系统']);
      expect(web.disposed).toEqual(['textbooks', 'web', 'textbooks']);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('takes the hosted panels down with it', () => {
    const web = hosted();
    const { component } = mount({ actions: web.actions });
    action(component.el, 'web-open').click();
    component.unload();
    expect(web.disposed).toEqual(['web', 'textbooks']);
  });
});

describe('files dropped on the picker alone', () => {
  it('go to the tray like files chosen', async () => {
    const onAttachFiles = vi.fn(async () => [book({ id: 'b1', name: '高数.pdf' })]);
    const { el, picker, component } = mount({ actions: { onStart: vi.fn(), onAttachFiles } });
    const tray = one(el, '.dt2-papers');
    drag(tray, 'dragenter');
    drag(tray, 'drop', [file('高数.pdf')]);
    await settle();
    expect(onAttachFiles).toHaveBeenCalledTimes(1);
    expect(component.snapshot.books).toHaveLength(1);
    expect(picker.el.querySelector('li.dt2-paper')).not.toBeNull();
  });
});
