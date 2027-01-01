import type { Mock } from 'vitest';
import { describe, expect, it, vi } from 'vitest';

import type { CourseSource } from '@/contracts/controller';
import { GrindError } from '@/contracts/errors';
import { COURSE_KINDS } from '@/core/model/course/types';
import type { ComposerBookItem, ComposerStartPayload } from '@/views/composer';
import { ComposerComponent, oneLine, submitsOnEnter } from '@/views/composer';
import { composerText } from '@/views/composer/text';

import { action, all, choose, deferred, drag, file, mount, one, press, settle, type } from './helpers';

const text = composerText('zh');
/** A start that works, typed so what it was handed can be read back. */
type Start = (payload: ComposerStartPayload) => Promise<void>;
const aStart = (): Mock<Start> => vi.fn<Start>(async () => undefined);

const book = (change: Partial<ComposerBookItem> & Pick<ComposerBookItem, 'id' | 'name'>): ComposerBookItem => ({
  kind: 'pdf',
  status: 'ready',
  pages: 100,
  toc: [
    { title: '第一章 极限', from: 1, to: 40, ticked: 'none', children: [{ title: '1.1 数列', from: 1, to: 12, ticked: 'none' }] },
    { title: '第二章 导数', from: 41, to: 100, ticked: 'none' },
  ],
  ...change,
});

const radio = (el: ParentNode, kind: string): HTMLInputElement => one<HTMLInputElement>(el, `input[type="radio"][name="kind"][value="${kind}"]`);

function debugOf(target: object): { loaded: boolean; children: number; cleanups: number; domListeners: number } {
  return (target as unknown as { debugState(): { loaded: boolean; children: number; cleanups: number; domListeners: number } }).debugState();
}

describe('the home composer, as the original draws it', () => {
  it('wears the original markup: a heading, a form, the topic box, the tray and four ways of learning', () => {
    const { el, parent, kit } = mount({ actions: { onStart: vi.fn() } });
    expect(el.className).toBe('dt2-home-new');
    expect(el.tagName).toBe('SECTION');
    expect(el.parentElement).toBe(parent);
    expect(el.firstElementChild).toBe(one(el, ':scope > h2.dt2-home-h'));
    expect(one(el, 'h2.dt2-home-h').textContent).toBe('今天想学点什么？');

    const form = one<HTMLFormElement>(el, ':scope > form.dt2-composer');
    expect(form.dataset.dt2Form).toBe('new-topic');
    expect(form.dataset.ready).toBe('false');
    const ask = one(form, ':scope > .dt2-composer-ask');
    const box = one<HTMLTextAreaElement>(ask, ':scope > textarea.dt2-composer-text');
    expect(box.name).toBe('topic');
    expect(box.rows).toBe(1);
    expect(box.maxLength).toBe(300);
    expect(box.getAttribute('placeholder')).toBe(text.topicPlaceholders.short);
    expect(box.getAttribute('aria-label')).toBe('想学什么');
    const go = action(ask, 'start-topic');
    expect(go.type).toBe('submit');
    expect(go.className).toBe('dt2-btn dt2-composer-go');
    expect(go.disabled).toBe(false);
    expect(go.textContent).toBe('开始');
    expect(one(form, '.dt2-papers')).toBe(one(el, '.dt2-papers'));

    const kinds = one<HTMLFieldSetElement>(form, ':scope > fieldset.dt2-kinds');
    expect(kinds.getAttribute('aria-label')).toBe('怎么学');
    expect(all(kinds, ':scope > label.dt2-kind').map((one) => one.querySelector('input')?.value)).toEqual(COURSE_KINDS);
    const icons = { short: 'spark', long: 'route', review: 'clock', paper: 'file' };
    for (const kind of COURSE_KINDS) {
      const label = one(kinds, `:scope > label.dt2-kind:has(input[value="${kind}"])`);
      expect(label.children[0]).toBe(radio(kinds, kind));
      expect(label.children[1]?.getAttribute('data-icon')).toBe(icons[kind]);
      expect(label.children[1]?.getAttribute('width')).toBe('20');
      const words = label.children[2];
      expect(words?.tagName).toBe('SPAN');
      expect(words?.querySelector(':scope > b')?.textContent).toBe(text.kinds[kind]);
      expect(words?.querySelector(':scope > small')?.textContent).toBe(text.kindHints[kind]);
    }
    expect(radio(kinds, 'short').checked).toBe(true);
    expect(kit.icons.filter((one) => one.size === 20).map((one) => one.name)).toEqual(['spark', 'route', 'clock', 'file']);
    expect(el.querySelector('.dt2-ideas, .dt2-error, .dt2-material, .dt2-drop')).toBeNull();
  });

  it('learns English when asked', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() }, locale: 'en' });
    expect(one(el, 'h2').textContent).toBe('What do you want to learn today?');
    component.setLocale('zh');
    expect(one(el, 'h2').textContent).toBe('今天想学点什么？');
    component.setLocale('zh');
    expect(one(el, 'h2').textContent).toBe('今天想学点什么？');
  });
});

describe('the four ways of learning', () => {
  it('switch by a click, and the words follow', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    radio(el, 'long').click();
    expect(component.snapshot.draft).toMatchObject({ kind: 'long', chosen: true });
    expect(radio(el, 'long').checked).toBe(true);
    expect(radio(el, 'short').checked).toBe(false);
    expect(one<HTMLTextAreaElement>(el, 'textarea').getAttribute('placeholder')).toBe(text.topicPlaceholders.long);
    radio(el, 'paper').click();
    expect(one<HTMLTextAreaElement>(el, 'textarea').getAttribute('placeholder')).toBe(text.topicPlaceholders.paper);
    expect(component.snapshot.missing).toBe(true);
  });

  it('follow what is brought in, until the learner picks a way themselves', async () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    component.store.addBooks([book({ id: 'e', name: '往年卷.pdf', role: 'exam' })]);
    expect(radio(el, 'review').checked).toBe(true);
    expect(one<HTMLTextAreaElement>(el, 'textarea').getAttribute('placeholder')).toBe(text.books.exam.topic);
    component.store.removeBook('e');
    component.store.addBooks([book({ id: 'a', name: '论文.pdf', role: 'article' })]);
    expect(radio(el, 'paper').checked).toBe(true);
    expect(component.snapshot.missing).toBe(false);
    component.store.removeBook('a');
    expect(radio(el, 'short').checked).toBe(true);

    // Picked by hand: exams brought in later do not change it
    radio(el, 'long').click();
    component.store.addBooks([book({ id: 'e', name: '往年卷.pdf', role: 'exam' })]);
    await settle();
    expect(radio(el, 'long').checked).toBe(true);
    expect(component.snapshot.draft.kind).toBe('long');
  });

  it('are locked while a course is starting', async () => {
    const wait = deferred<void>();
    const onStart = vi.fn<Start>(() => wait.promise);
    const { el } = mount({ actions: { onStart } });
    type('极限', one<HTMLTextAreaElement>(el, 'textarea'));
    one<HTMLFormElement>(el, 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(one<HTMLFieldSetElement>(el, 'fieldset.dt2-kinds').disabled).toBe(true);
    expect(one<HTMLTextAreaElement>(el, 'textarea').disabled).toBe(true);
    expect(action(el, 'start-topic').textContent).toBe('正在开始…');
    radio(el, 'long').click();
    expect(radio(el, 'long').checked).toBe(false);
    wait.resolve();
    await settle();
    expect(one<HTMLFieldSetElement>(el, 'fieldset.dt2-kinds').disabled).toBe(false);
  });
});

describe('saying a topic', () => {
  const box = (el: HTMLElement): HTMLTextAreaElement => one<HTMLTextAreaElement>(el, 'textarea.dt2-composer-text');

  it('Enter starts the course, but not the input method\'s Enter, nor Shift+Enter', async () => {
    const onStart = aStart();
    const { el } = mount({ actions: { onStart } });
    type('极限', box(el));
    expect(box(el).value).toBe('极限');

    press(box(el), { key: 'Enter', isComposing: true });
    press(box(el), { key: 'Enter', keyCode: 229 });
    const shifted = press(box(el), { key: 'Enter', shiftKey: true });
    press(box(el), { key: 'a' });
    await settle();
    expect(onStart).not.toHaveBeenCalled();
    // The newline is left to the box
    expect(shifted.defaultPrevented).toBe(false);

    const plain = press(box(el), { key: 'Enter' });
    await settle();
    expect(plain.defaultPrevented).toBe(true);
    expect(onStart).toHaveBeenCalledTimes(1);
    const [payload] = onStart.mock.calls[0]!;
    expect(payload).toEqual({ goal: '极限', kind: 'short', books: [] });
    expect('source' in payload).toBe(false);

    expect(submitsOnEnter({ key: 'Enter', shiftKey: false, isComposing: false })).toBe(true);
    expect(submitsOnEnter({ key: 'Enter', shiftKey: true, isComposing: false })).toBe(false);
    expect(submitsOnEnter({ key: 'Enter', shiftKey: false, isComposing: true })).toBe(false);
    expect(submitsOnEnter({ key: 'Enter', shiftKey: false, isComposing: false, keyCode: 229 })).toBe(false);
    expect(submitsOnEnter({ key: 'Enter', shiftKey: false, isComposing: false, keyCode: 13 })).toBe(true);
  });

  it('stays on one line and within 300 characters', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    type('极限\n导数\n积分', box(el));
    expect(component.snapshot.draft.topic).toBe('极限 导数 积分');
    expect(box(el).value).toBe('极限 导数 积分');
    type('x'.repeat(400), box(el));
    expect(component.snapshot.draft.topic).toHaveLength(300);
    expect(oneLine('a\nb\nc')).toBe('a b c');
    expect(oneLine('x'.repeat(305))).toHaveLength(300);
  });

  it('tells the host whether anything is written', () => {
    const onDraftChange = vi.fn();
    const { el } = mount({ actions: { onStart: vi.fn(), onDraftChange } });
    expect(onDraftChange).toHaveBeenLastCalledWith(false);
    type('  ', box(el));
    type(' 极限 ', box(el));
    expect(onDraftChange).toHaveBeenLastCalledWith(true);
    type('', box(el));
    expect(onDraftChange).toHaveBeenLastCalledWith(false);
    // Only a change is told, not every keystroke
    expect(onDraftChange).toHaveBeenCalledTimes(3);
  });
});

describe('"Start"', () => {
  const go = (el: HTMLElement): HTMLButtonElement => action(el, 'start-topic');

  it('explains an incomplete start and returns focus to the topic without losing the draft', () => {
    const onStart = vi.fn();
    const { el, store } = mount({ actions: { onStart }, first: true });
    const hint = one(el, '.dt2-composer-lacks');
    expect(hint.hidden).toBe(true);
    go(el).click();
    expect(onStart).not.toHaveBeenCalled();
    expect(hint.hidden).toBe(false);
    expect(hint.textContent).toContain('没想好');
    expect(document.activeElement).toBe(el.querySelector('textarea'));
    store.setTopic('复习');
    expect(hint.hidden).toBe(true);
    store.addBooks([book({ id: 's', name: '扫描', status: 'scan' })]);
    go(el).click();
    expect(hint.textContent).toContain('扫描');
    expect(store.getSnapshot().draft.topic).toBe('复习');
  });

  it('lights up only when there is something to start from', () => {
    const { el, component } = mount({ actions: { onStart: vi.fn() } });
    const form = one<HTMLFormElement>(el, 'form');
    expect(go(el).disabled).toBe(false);
    expect(go(el).className).not.toContain('dt2-btn-accent');
    type('   ', el.querySelector('textarea')!);
    expect(go(el).disabled).toBe(false);

    type('CPU', el.querySelector('textarea')!);
    expect(go(el).disabled).toBe(false);
    expect(go(el).className).toBe('dt2-btn dt2-btn-accent dt2-composer-go');
    expect(form.dataset.ready).toBe('true');
    expect(go(el).hasAttribute('title')).toBe(false);

    // Brought along: the topic may stay empty, but the material has to be ready
    type('', el.querySelector('textarea')!);
    component.store.addBooks([book({ id: 'r', name: '读.pdf', status: 'reading' })]);
    expect(go(el).disabled).toBe(false);
    expect(go(el).textContent).toBe('还在读…');
    expect(go(el).title).toBe('还在读…');

    component.store.setBooks([book({ id: 'b', name: '书.pdf' })]);
    expect(go(el).disabled).toBe(false);
    expect(go(el).textContent).toBe('开始');
    expect(go(el).title).toBe('先勾上要学的章节');
    expect(component.snapshot.tray).toBe('pick');

    component.store.tick('b', '1');
    expect(go(el).disabled).toBe(false);
    expect(go(el).className).toContain('dt2-btn-accent');
    component.store.setBooks([book({ id: 's', name: '扫.pdf', status: 'scan' })]);
    expect(go(el).title).toBe('先把扫描的那一份认出来');

    // Reading a paper without one
    radio(el, 'paper').click();
    component.store.setBooks([]);
    expect(go(el).disabled).toBe(false);
    expect(go(el).title).toBe('先把论文放进来');
  });

  it('hands over what was written, the way of learning and the tray', async () => {
    const onStart = aStart();
    const { el, component } = mount({ actions: { onStart }, kind: 'review' });
    const brought = book({ id: 'b', name: '高数.pdf' });
    component.store.addBooks([brought]);
    // The one section of the first chapter: the chapter is then whole, and counts from its first sheet
    component.store.tick('b', '0.0');
    go(el).click();
    await settle();
    const [payload] = onStart.mock.calls[0]!;
    expect(payload.kind).toBe('review');
    // Nothing written: the course is called after the one chapter ticked
    expect(payload.goal).toBe('《高数》 第一章 极限');
    expect(payload.books[0]?.id).toBe('b');
    expect(payload.books[0]?.selectedPages).toEqual([[1, 40]]);
    expect(payload.books[0]?.toc?.[0]?.ticked).toBe('all');
    // The course started: the tray is empty again and the way of learning stays
    expect(component.snapshot).toMatchObject({ books: [], tray: 'none', draft: { kind: 'review', topic: '' } });
    expect(el.querySelector('li.dt2-paper')).toBeNull();
  });

  it('keeps what was written and brought when the start fails, and says why', async () => {
    const onStart = vi.fn<Start>(async () => {
      throw new Error('offline');
    });
    const { el, component } = mount({ actions: { onStart } });
    type('极限', one<HTMLTextAreaElement>(el, 'textarea'));
    component.store.addBooks([book({ id: 'b', name: '高数.pdf' })]);
    component.store.tick('b', '0');
    go(el).click();
    await settle();
    const error = one(el, ':scope > p.dt2-error');
    expect(error.getAttribute('role')).toBe('alert');
    expect(error.textContent).toBe('没有开始成功，写好的内容还在，请再试一次。');
    expect(one<HTMLTextAreaElement>(el, 'textarea').value).toBe('极限');
    expect(one(el, 'li.dt2-paper b').textContent).toBe('高数.pdf');
    expect(component.snapshot.draft.topic).toBe('极限');
    expect(go(el).disabled).toBe(false);
    // The error line sits between the form and the suggested topics
    expect(el.children[1]).toBe(one(el, 'form'));
    expect(el.children[2]).toBe(error);

    for (const [thrown, said] of [
      [{ code: 'model-gone' }, text.startGone],
      [{ code: 'no-workspace' }, text.noWorkspace],
      [new GrindError('service_unavailable', '模型没接上'), text.startFailed],
      ['a string', text.startFailed],
    ] as const) {
      onStart.mockRejectedValueOnce(thrown);
      go(el).click();
      await settle();
      expect(one(el, 'p.dt2-error').textContent).toBe(said);
    }

    // Writing again clears it
    type('导数', one<HTMLTextAreaElement>(el, 'textarea'));
    expect(el.querySelector('p.dt2-error')).toBeNull();
    onStart.mockImplementationOnce(async () => undefined);
    go(el).click();
    await settle();
    expect(el.querySelector('p.dt2-error')).toBeNull();
    expect(one<HTMLTextAreaElement>(el, 'textarea').value).toBe('');
    expect(el.querySelector('li.dt2-paper')).toBeNull();
  });

  it('tells the host when the tray makes the home busy, and when it is quiet again', () => {
    const onBusyChange = vi.fn();
    const mounted = mount({ actions: { onStart: vi.fn(), onBusyChange } });
    const { component } = mounted;
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
    component.store.addBooks([book({ id: 'b', name: '书.pdf' })]);
    expect(onBusyChange).toHaveBeenLastCalledWith(true);
    component.store.removeBook('b');
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
    expect(onBusyChange).toHaveBeenCalledTimes(3);
  });
});

describe('importing a shared course', () => {
  it('is offered while the tray is empty, and hands the file to the host', async () => {
    const onImportCourseFile = vi.fn(async () => undefined);
    const onAttachFiles = vi.fn(async () => []);
    const { el, component } = mount({ actions: { onStart: vi.fn(), onImportCourseFile, onAttachFiles } });
    const take = action(el, 'take-course');
    expect(take.className).toBe('dt2-btn dt2-btn-quiet');
    expect(take.title).toBe('选别人分享的课程文件，也可以拖进来');
    expect(take.textContent).toBe('导入课程');
    const input = one<HTMLInputElement>(el, 'input[type="file"][data-dt2-file="course"]');
    expect(input.hasAttribute('hidden')).toBe(true);
    expect(input.getAttribute('accept')).toBe('.json,application/json');
    const opened = vi.spyOn(input, 'click');
    take.click();
    expect(opened).toHaveBeenCalledTimes(1);

    const shared = file('极限（DSH-Grind 课程）.json', 'application/json');
    choose(input, [shared]);
    await settle();
    expect(onImportCourseFile).toHaveBeenCalledTimes(1);
    expect(onImportCourseFile).toHaveBeenCalledWith(shared);
    expect(input.value).toBe('');
    // Once there is material the course comes from it
    component.store.addBooks([book({ id: 'b', name: '书.pdf' })]);
    expect(el.querySelector('[data-dt2-action="take-course"]')).toBeNull();
    component.store.removeBook('b');
    expect(action(el, 'take-course').textContent).toBe('导入课程');
  });

  it('is not offered without the host, nor its button', () => {
    const { el } = mount({ actions: { onStart: vi.fn() } });
    expect(el.querySelector('[data-dt2-action="take-course"], [data-dt2-file="course"]')).toBeNull();
  });

  it('says why the file was not a course', async () => {
    const onImportCourseFile = vi.fn(async () => undefined);
    const { el } = mount({ actions: { onStart: vi.fn(), onImportCourseFile } });
    const input = one<HTMLInputElement>(el, 'input[data-dt2-file="course"]');
    const cases = [
      [{ code: 'not-course' }, '这不是 DSH-Grind 的课程文件。'],
      [{ code: 'newer' }, '这门课是新版存的，先更新 DSH-Grind。'],
      [{ code: 'invalid-input' }, '文件不完整，让对方重新存一份。'],
      [{ code: 'no-workspace' }, '还没有工作区。先在左栏打开一个文件夹，再回来开始。'],
      [new GrindError('validation', '坏了'), '没有开始成功，写好的内容还在，请再试一次。'],
    ] as const;
    for (const [thrown, said] of cases) {
      onImportCourseFile.mockRejectedValueOnce(thrown);
      choose(input, [file('课.json', 'application/json')]);
      await settle();
      expect(one(el, 'p.dt2-error[role="alert"]').textContent).toBe(said);
    }
    onImportCourseFile.mockResolvedValueOnce(undefined);
    choose(input, [file('课.json', 'application/json')]);
    await settle();
    expect(el.querySelector('p.dt2-error')).toBeNull();
    expect(onImportCourseFile).toHaveBeenCalledTimes(6);
  });
});

describe('files held over the composer', () => {
  it('show the amber overlay, and let go of it once they leave', () => {
    const { el } = mount({ actions: { onStart: vi.fn() } });
    const form = one<HTMLFormElement>(el, 'form');
    const enter = drag(el, 'dragenter');
    expect(enter.defaultPrevented).toBe(true);
    const over = one(form, ':scope > .dt2-drop');
    expect(over.getAttribute('aria-hidden')).toBe('true');
    expect(over.children[0]?.getAttribute('data-icon')).toBe('book');
    expect(over.children[0]?.getAttribute('width')).toBe('30');
    expect(over.children[1]?.textContent).toBe('松手，放进来');
    expect(over.children[2]?.textContent).toBe(text.books.dropHint);
    expect(over.tagName).toBe('DIV');

    const held = drag(el, 'dragover');
    expect(held.defaultPrevented).toBe(true);
    expect((held as DragEvent).dataTransfer?.dropEffect).toBe('copy');
    expect(all(form, '.dt2-drop')).toHaveLength(1);

    // Dragging over a child fires enter and leave in pairs; only the last leave means "gone"
    drag(el, 'dragenter');
    drag(el, 'dragleave');
    expect(all(form, '.dt2-drop')).toHaveLength(1);
    drag(el, 'dragleave');
    expect(form.querySelector('.dt2-drop')).toBeNull();
  });

  it('are left alone when they are not files', () => {
    const { el } = mount({ actions: { onStart: vi.fn() } });
    const event = drag(el, 'dragenter', [], false);
    expect(event.defaultPrevented).toBe(false);
    expect(el.querySelector('.dt2-drop')).toBeNull();
  });

  it('go to the host when let go: a course file as a course, the rest as material', async () => {
    const onImportCourseFile = vi.fn(async () => undefined);
    const onAttachFiles = vi.fn(async () => []);
    const { el } = mount({ actions: { onStart: vi.fn(), onImportCourseFile, onAttachFiles } });
    const shared = file('课.json', 'application/json');
    drag(el, 'dragenter');
    drag(el, 'dragover');
    const dropped = drag(el, 'drop', [shared]);
    expect(dropped.defaultPrevented).toBe(true);
    expect(el.querySelector('.dt2-drop')).toBeNull();
    await settle();
    expect(onImportCourseFile).toHaveBeenCalledWith(shared);
    expect(onAttachFiles).not.toHaveBeenCalled();

    const pdf = file('高数.pdf');
    // As the original: a course file among them is taken as a course, and nothing else is read from that drop
    drag(el, 'dragenter');
    drag(el, 'drop', [pdf, shared]);
    await settle();
    expect(onImportCourseFile).toHaveBeenCalledTimes(2);
    expect(onImportCourseFile).toHaveBeenLastCalledWith(shared);
    expect(onAttachFiles).not.toHaveBeenCalled();
    // Without one, what is let go is material
    drag(el, 'drop', [pdf]);
    await settle();
    expect(onAttachFiles).toHaveBeenCalledTimes(1);
    expect(onAttachFiles).toHaveBeenCalledWith([pdf]);
  });
});

describe('suggested topics for the first time', () => {
  const ideas = (el: HTMLElement): HTMLButtonElement[] => all<HTMLButtonElement>(el, '.dt2-ideas > button.dt2-idea');

  it('are three cards with a drawn cover, and one of them starts the course', async () => {
    const onStart = aStart();
    const { el, kit } = mount({ actions: { onStart }, first: true });
    const group = one(el, ':scope > .dt2-ideas');
    expect(group.getAttribute('role')).toBe('group');
    expect(group.getAttribute('aria-label')).toBe('没想好？点一个就开始');
    expect(one(group, ':scope > p.dt2-ideas-h').textContent).toBe('没想好？点一个就开始');
    const cards = ideas(el);
    expect(cards.map((card) => card.querySelector(':scope > span:last-child')?.textContent)).toEqual(text.ideas.short);
    expect(cards.map((card) => card.style.getPropertyValue('--n'))).toEqual(['0', '1', '2']);
    for (const card of cards) {
      expect(card.type).toBe('button');
      const cover = card.firstElementChild!;
      expect(cover.className).toBe('dt2-art');
      expect(cover.hasAttribute('data-draw')).toBe(true);
    }
    expect(kit.covers).toEqual(text.ideas.short.map((title) => ({ title, draw: true })));

    cards[1]!.click();
    await settle();
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart.mock.calls[0]![0]).toMatchObject({ goal: '为什么天空是蓝的', kind: 'short' });
    // The course is on its way and the tray is cleared; the box is empty again
    expect(one<HTMLTextAreaElement>(el, 'textarea').value).toBe('');
  });

  it('follow the way of learning, and step aside when material is brought', () => {
    const { el, component, kit } = mount({ actions: { onStart: vi.fn() }, first: true });
    radio(el, 'review').click();
    expect(ideas(el).map((card) => card.textContent)).toEqual(text.ideas.review);
    radio(el, 'paper').click();
    expect(el.querySelector('.dt2-ideas')).toBeNull();
    radio(el, 'short').click();
    expect(kit.covers.map((one) => one.title)).toEqual([...text.ideas.short, ...text.ideas.review, ...text.ideas.short]);

    component.store.addBooks([book({ id: 'b', name: '书.pdf' })]);
    expect(el.querySelector('.dt2-ideas')).toBeNull();
    component.store.removeBook('b');
    expect(ideas(el)).toHaveLength(3);
    component.setFirst(false);
    expect(el.querySelector('.dt2-ideas')).toBeNull();
    component.setFirst(true);
    expect(ideas(el)).toHaveLength(3);
  });

  it('stay in the topic box when the course does not start', async () => {
    const onStart = vi.fn(async () => {
      throw new Error('offline');
    });
    const { el, component } = mount({ actions: { onStart }, first: true });
    ideas(el)[0]!.click();
    await settle();
    expect(component.snapshot.draft.topic).toBe(text.ideas.short[0]);
    expect(one<HTMLTextAreaElement>(el, 'textarea').value).toBe(text.ideas.short[0]);
    expect(ideas(el)).toHaveLength(3);
    expect(one(el, 'p.dt2-error').textContent).toBe('没有开始成功，写好的内容还在，请再试一次。');
  });

  it('are not shown to someone who has topics already', () => {
    const { el } = mount({ actions: { onStart: vi.fn() }, first: false });
    expect(el.querySelector('.dt2-ideas')).toBeNull();
  });
});

describe('the note the learner has open', () => {
  const note: CourseSource = { type: 'vault-note', path: '数学/极限/1.md' };

  it('is offered as the material to learn from, until it is sent away', async () => {
    const onStart = aStart();
    let open: CourseSource | null = note;
    const { el, component } = mount({ actions: { onStart, getActiveNoteSource: () => open } });
    const form = one<HTMLFormElement>(el, 'form');
    const strip = one(form, ':scope > p.dt2-material');
    expect(form.firstElementChild).toBe(strip);
    expect(strip.dataset.dt2Material).toBe('vault-note');
    expect(strip.children[0]?.getAttribute('data-icon')).toBe('note');
    expect(strip.children[0]?.getAttribute('width')).toBe('16');
    expect(strip.children[1]?.textContent).toBe('照着这篇笔记学');
    expect(strip.children[2]?.tagName).toBe('B');
    expect(strip.children[2]?.textContent).toBe('1.md');
    const drop = action(strip, 'drop-material');
    expect(drop.getAttribute('aria-label')).toBe('不用这份材料');
    expect(drop.querySelector('[data-icon="close"]')).not.toBeNull();

    // The material alone is not a course: a topic is still needed, as with nothing brought
    one<HTMLFormElement>(el, 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(onStart).not.toHaveBeenCalled();
    type('极限', one<HTMLTextAreaElement>(el, 'textarea'));
    one<HTMLFormElement>(el, 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(onStart.mock.calls[0]![0]?.source).toEqual(note);

    // Sent away: not offered again while the same note is open, offered when another one is
    drop.click();
    expect(form.querySelector('.dt2-material')).toBeNull();
    component.render();
    expect(form.querySelector('.dt2-material')).toBeNull();
    open = { type: 'selection', path: '数学/导数.md', text: '导数是……' };
    component.render();
    const next = one(form, ':scope > p.dt2-material');
    expect(next.dataset.dt2Material).toBe('selection');
    expect(next.children[1]?.textContent).toBe('照着选中的几段学');
    expect(next.children[2]?.textContent).toBe('导数.md');
    open = null;
    component.render();
    expect(form.querySelector('.dt2-material')).toBeNull();
  });

  it('is named after its first words when what was brought is an answer', () => {
    const long = '答'.repeat(60);
    const { el } = mount({ actions: { onStart: vi.fn(), getActiveNoteSource: () => ({ type: 'text', text: long }) } });
    expect(one(el, '.dt2-material > b').textContent).toBe(`${'答'.repeat(40)}…`);
    expect(one(el, '.dt2-material > [data-icon]').getAttribute('data-icon')).toBe('chat');
  });
});

describe('taking the composer down', () => {
  it('leaves nothing behind', () => {
    const onStart = vi.fn(async () => undefined);
    const { el, parent, component, store } = mount({ actions: { onStart }, first: true });
    type('极限', one<HTMLTextAreaElement>(el, 'textarea'));
    expect(debugOf(component).domListeners).toBeGreaterThan(5);
    component.unload();
    expect(debugOf(component)).toMatchObject({ loaded: false, children: 0, cleanups: 0, domListeners: 0 });
    expect(debugOf(component.picker)).toMatchObject({ loaded: false, cleanups: 0, domListeners: 0 });
    expect(el.isConnected).toBe(false);
    expect(parent.children).toHaveLength(0);

    // Nothing left to hear the store
    store.setTopic('导数');
    store.addBooks([book({ id: 'b', name: '书.pdf' })]);
    drag(el, 'dragenter');
    one<HTMLTextAreaElement>(el, 'textarea').dispatchEvent(new Event('input', { bubbles: true }));
    expect(el.querySelector('.dt2-drop')).toBeNull();
    expect(component.snapshot.draft.topic).toBe('导数');
    expect(onStart).not.toHaveBeenCalled();
  });

  it('does not mind a start that comes back after it is gone', async () => {
    const wait = deferred<void>();
    const onStart = vi.fn(() => wait.promise);
    const { el, component, store } = mount({ actions: { onStart } });
    type('极限', one<HTMLTextAreaElement>(el, 'textarea'));
    one<HTMLFormElement>(el, 'form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    component.unload();
    wait.resolve();
    await settle();
    expect(store.getSnapshot().draft.topic).toBe('极限');
    expect(component.picker.el.isConnected).toBe(false);
  });

  it('can be mounted again in the same place', () => {
    const actions = { onStart: vi.fn(async () => undefined) };
    const first = mount({ actions });
    const parent = first.parent;
    first.component.unload();
    const kit = first.kit;
    const next = new ComposerComponent(parent, { kit, actions });
    next.load();
    try {
      expect(parent.children).toHaveLength(1);
      expect(one(parent, 'h2').textContent).toBe('今天想学点什么？');
    } finally {
      next.unload();
    }
    expect(parent.children).toHaveLength(0);
  });
});
