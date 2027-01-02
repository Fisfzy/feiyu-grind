import { afterEach, describe, expect, it, vi } from 'vitest';

import type { StudyTopic } from '../../../src/core/model/study';
import type { ShelfOptions } from '../../../src/views/home/shelf';
import { defaultSubjectOf, groupsOf, JustRemoved, Shelf } from '../../../src/views/home/shelf';
import { flushMicrotasks, makeCourse, makeFakeDesign, makeFakeProvider, makeTopic } from './helpers';

type ShelfOverrides = Partial<Omit<ShelfOptions, 'doc' | 'design' | 'provider' | 'locale' | 'topics'>>;
function mountShelf(topics: StudyTopic[], opts: ShelfOverrides = {}) {
  const design = makeFakeDesign();
  const fake = makeFakeProvider({ topics });
  const shelf = new Shelf({
    doc: document,
    design: design.kit,
    provider: fake.provider,
    locale: 'zh',
    topics,
    ...opts,
  });
  document.body.appendChild(shelf.el);
  shelf.load();
  return { shelf, fake, design };
}

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('Shelf grouping, filter, search and expand', () => {
  it('groups pinned topics into first pinned binder and others by subject', () => {
    const topics = [
      makeTopic('m1', { title: '微积分入门' }),
      makeTopic('c1', { title: 'Python 基础' }),
      makeTopic('p1', { title: '高等数学下', pinned: true }),
      makeTopic('d1', { title: '微积分导数', pinned: true, deletedAt: new Date().toISOString() }),
    ];
    const groups = groupsOf(topics, defaultSubjectOf);
    expect(groups[0]?.key).toBe('pinned');
    expect(groups[0]?.topics.map((t) => t.sessionId)).toEqual(['p1']);
    expect(groups.slice(1).map((g) => g.key)).toEqual(['math', 'code']);
  });

  it('renders meaningful filter chips and search only at 7+ topics, searching original title too', () => {
    const six = [
      makeTopic('1', { title: 'Python 编程' }),
      makeTopic('2', { title: '线性代数', original: '矩阵和向量' }),
      makeTopic('3', { title: '英语写作', course: makeCourse({ phase: 'finished' }) }),
      makeTopic('4', { title: '收起的课', away: true }),
      makeTopic('5', { title: '概率统计', course: makeCourse({ phase: 'finished' }) }),
      makeTopic('6', { title: '化学键' }),
    ];
    const { shelf } = mountShelf(six);
    expect(shelf.el.querySelector('.dt2-home-h')?.textContent).toBe('以前学过的');
    expect(shelf.el.querySelector('.dt2-search')).toBeNull();
    const chips = Array.from(shelf.el.querySelectorAll<HTMLButtonElement>('[data-dt2-kind]'));
    expect(chips.map((c) => c.dataset.dt2Kind)).toEqual(['all', 'open', 'done', 'away']);
    expect(chips[0]?.textContent).toContain('全部');
    expect(chips[0]?.querySelector('small')?.textContent).toBe('5');

    shelf.setTopics([...six, makeTopic('7', { title: '天文学' })]);
    const input = shelf.el.querySelector<HTMLInputElement>('.dt2-search input');
    expect(input).not.toBeNull();
    input!.value = '矩阵';
    input!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(shelf.el.querySelector('input')?.value).toBe('矩阵');
    const openButtons = Array.from(shelf.el.querySelectorAll('[data-dt2-topic]'));
    expect(openButtons.length).toBe(1);
    expect(openButtons[0]?.textContent).toContain('线性代数');

    input!.value = '不存在的词xyz';
    input!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(shelf.el.textContent).toContain('没有找到「不存在的词xyz」。');

    input!.value = '';
    input!.dispatchEvent(new Event('input', { bubbles: true }));
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-kind="away"]')?.click();
    expect(shelf.el.getAttribute('data-dt2-shelf')).toBe('away');
    expect(shelf.el.querySelectorAll('li.dt2-topic').length).toBe(1);
    shelf.unload();
  });

  it('collapses long binders to 4 rows with expand button and renders course step bars', () => {
    const topics = Array.from({ length: 6 }, (_, i) =>
      makeTopic(`t${i}`, {
        title: `数学主题 ${i}`,
        course: makeCourse({ total: 5, done: i % 3, phase: 'learning' }),
      }),
    );
    const { shelf } = mountShelf(topics);
    expect(shelf.el.querySelectorAll('li.dt2-topic').length).toBe(4);
    const expand = shelf.el.querySelector<HTMLButtonElement>('.dt2-binder-all');
    expect(expand?.textContent).toContain('还有 2 个');
    expand?.click();
    expect(shelf.el.querySelectorAll('li.dt2-topic').length).toBe(6);
    expect(shelf.el.querySelector('.dt2-binder-all')).toBeNull();

    const steps = shelf.el.querySelector('.dt2-topic-steps');
    expect(steps?.querySelectorAll('i').length).toBe(5);
    expect(steps?.querySelectorAll('i[data-on]').length).toBe(0);
    shelf.unload();
  });
});

describe('Shelf menu actions: pin, rename, away, remove, restore and erase', () => {
  it('returns focus to the matching opener when Escape closes menu or confirmation', () => {
    const { shelf } = mountShelf([makeTopic('one'), makeTopic('two')]);
    for (const confirm of [false, true]) {
      openMenuFor(shelf, 'two');
      if (confirm) shelf.el.querySelector<HTMLButtonElement>('[data-dt2-do="trash"]')!.click();
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(shelf.el.querySelector('.dt2-menu')).toBeNull();
      expect(document.activeElement).toBe(shelf.el.querySelector('[data-dt2-manage="two"]'));
    }
    shelf.unload();
  });

  function openMenuFor(shelf: Shelf, sessionId: string): void {
    const rowBtn = shelf.el.querySelector(`[data-dt2-topic="${sessionId}"]`);
    const row = rowBtn?.closest('li');
    row?.querySelector<HTMLButtonElement>('.dt2-row-menu > button')?.click();
  }

  it('pins, unpins and puts away topics through provider arrangeTopic', () => {
    const topics = [makeTopic('a', { title: 'Python 基础' }), makeTopic('b', { title: '线性代数' })];
    const { shelf, fake } = mountShelf(topics);
    openMenuFor(shelf, 'a');
    expect(shelf.el.querySelector('.dt2-row-menu')?.getAttribute('data-open')).toBe('true');
    expect(shelf.el.querySelector('[data-dt2-do="pin"]')?.textContent).toContain('置顶');

    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-do="pin"]')?.click();
    expect(fake.spies.arrangeTopic).toHaveBeenCalledWith('a', { pinned: true });
    expect(shelf.el.querySelector('article[data-dt2-subject="pinned"] [data-dt2-topic]')?.getAttribute('data-dt2-topic')).toBe('a');

    openMenuFor(shelf, 'b');
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-do="box"]')?.click();
    expect(fake.spies.arrangeTopic).toHaveBeenCalledWith('b', { away: true });
    shelf.unload();
  });

  it('offers a pencil on each visible course and cancels without opening the course or saving on blur', () => {
    const { shelf, fake } = mountShelf([makeTopic('a'), makeTopic('b', { course: makeCourse({ phase: 'finished' }) })]);
    const pencils = shelf.el.querySelectorAll<HTMLButtonElement>('.dt2-topic-actions > [data-dt2-action="rename"]');
    expect(pencils).toHaveLength(2);
    expect(pencils[0]!.getAttribute('aria-label')).toBe('改名');
    pencils[0]!.click();
    const input = shelf.el.querySelector<HTMLInputElement>('[data-rename-input]')!;
    input.value = '不要保存';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(fake.spies.arrangeTopic).not.toHaveBeenCalled();
    expect(fake.spies.openTopic).not.toHaveBeenCalled();
    expect(shelf.el.querySelectorAll('.dt2-topic-edit')).toHaveLength(2);
    shelf.unload();
  });

  it('renames inline with Enter to save, Escape to cancel and empty to reset', async () => {
    const topics = [makeTopic('a', { title: '旧名字' }), makeTopic('b', { title: '另一门课' })];
    const { shelf, fake } = mountShelf(topics);

    openMenuFor(shelf, 'a');
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-do="edit"]')?.click();
    const input = shelf.el.querySelector<HTMLInputElement>('.dt2-topic > input.dt2-input');
    expect(input).not.toBeNull();
    input!.value = '新名字';
    input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(fake.spies.arrangeTopic).toHaveBeenCalledWith('a', { title: '新名字' });
    await flushMicrotasks();
    expect(shelf.el.querySelector('[data-dt2-topic="a"]')?.textContent).toContain('新名字');

    openMenuFor(shelf, 'a');
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-do="edit"]')?.click();
    const input2 = shelf.el.querySelector<HTMLInputElement>('.dt2-topic > input.dt2-input');
    input2!.value = '不该保存的名字';
    input2!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(fake.spies.arrangeTopic).toHaveBeenCalledTimes(1);
    expect(shelf.el.querySelector('[data-dt2-topic="a"]')?.textContent).toContain('新名字');

    openMenuFor(shelf, 'a');
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-do="edit"]')?.click();
    const input3 = shelf.el.querySelector<HTMLInputElement>('.dt2-topic > input.dt2-input');
    input3!.value = '   ';
    input3!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(fake.spies.arrangeTopic).toHaveBeenLastCalledWith('a', { title: null });
    shelf.unload();
  });

  it('asks twice before removing, supports cancel and failed state, and restores or erases in recently deleted', async () => {
    const deletedAt = new Date(Date.now() - (5 * 86_400_000 + 3_600_000)).toISOString();
    const topics = [
      makeTopic('keep', { title: '保留的课' }),
      makeTopic('del', { title: '要删的课', deletedAt }),
    ];
    const { shelf, fake } = mountShelf(topics);
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-kind="gone"]')?.click();
    const gone = shelf.el.querySelector<HTMLElement>('[data-dt2-gone="del"]');
    expect(gone).not.toBeNull();
    expect(gone?.textContent).toContain('还留 25 天');
    expect(shelf.el.querySelector('.dt2-shelf-note')?.textContent).toContain('本地 Vault / Agent 会话记录');

    const restoreSpy = fake.spies.restoreTopic;
    gone?.querySelector<HTMLButtonElement>('[data-dt2-action="restore"]')?.click();
    expect(restoreSpy).toHaveBeenCalledWith('del');

    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-kind="all"]')?.click();
    openMenuFor(shelf, 'keep');
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-do="trash"]')?.click();
    expect(shelf.el.querySelector('[data-dt2-remove-ask="bin"]')).not.toBeNull();
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-action="remove-no"]')?.click();
    expect(fake.spies.removeTopic).not.toHaveBeenCalled();
    expect(shelf.el.querySelector('[data-dt2-remove-ask]')).toBeNull();

    openMenuFor(shelf, 'keep');
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-do="trash"]')?.click();
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-action="remove-yes"]')?.click();
    expect(fake.spies.removeTopic).toHaveBeenCalledWith('keep');
    await flushMicrotasks();
    expect(shelf.el.querySelector('[data-dt2-topic="keep"]')).toBeNull();

    fake.spies.eraseTopic.mockResolvedValueOnce(false);
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-kind="gone"]')?.click();
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-action="erase"]')?.click();
    expect(shelf.el.querySelector('[data-dt2-remove-ask="forever"]')).not.toBeNull();
    expect(shelf.el.textContent).toContain('本地 Vault / Agent 会话记录');
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-remove-ask="forever"] [data-dt2-action="remove-yes"]')?.click();
    await flushMicrotasks();
    expect(shelf.el.querySelector('[data-dt2-remove-ask="forever"] .dt2-error')).not.toBeNull();

    fake.spies.eraseTopic.mockResolvedValueOnce(true);
    shelf.el.querySelector<HTMLButtonElement>('[data-dt2-remove-ask="forever"] [data-dt2-action="remove-yes"]')?.click();
    await flushMicrotasks();
    expect(shelf.el.querySelector('[data-dt2-gone]')).toBeNull();
    shelf.unload();
  });
});

describe('JustRemoved undo bar', () => {
  it('shows undo toast, restores on undo click, auto-dismisses after 8s and cleans timer on unload', () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const design = makeFakeDesign();
    const fake = makeFakeProvider();
    const restored: string[] = [];
    const bar = new JustRemoved({
      doc: document,
      design: design.kit,
      locale: 'zh',
      provider: fake.provider,
      host,
      onRestored: (id) => restored.push(id),
    });
    bar.load();

    bar.show(makeTopic('u1', { title: '导数专题', deletedAt: new Date().toISOString() }));
    expect(host.querySelector('.dt2-removed')?.getAttribute('role')).toBe('status');
    expect(host.querySelector('.dt2-removed')?.textContent).toContain('删掉了「导数专题」');
    vi.advanceTimersByTime(7_999);
    expect(host.querySelector('.dt2-removed')).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(host.querySelector('.dt2-removed')).toBeNull();

    bar.show(makeTopic('u1', { title: '导数专题', deletedAt: new Date().toISOString() }));
    host.querySelector<HTMLButtonElement>('[data-dt2-action="undo-remove"]')?.click();
    expect(fake.spies.restoreTopic).toHaveBeenCalledWith('u1');
    expect(restored).toEqual(['u1']);
    expect(host.querySelector('.dt2-removed')).toBeNull();

    bar.show(makeTopic('u2', { title: '另一门', deletedAt: new Date().toISOString() }));
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    bar.unload();
    expect(vi.getTimerCount()).toBe(0);
  });
});
