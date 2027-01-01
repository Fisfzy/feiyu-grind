import { afterEach, describe, expect, it, vi } from 'vitest';

import { DshHomeView } from '../../../src/views/home/DshHomeView';
import type { HomeComposerSlot, HomeComposerSlotOptions } from '../../../src/views/home/types';
import { fixedNow, flushMicrotasks, makeCourse, makeFakeDesign, makeFakeProvider, makeTopic, recallView } from './helpers';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

function markerOf(el: Element): string | undefined {
  const names = [
    'dt2-about-open',
    'dt2-today',
    'dt2-home-failed',
    'dt2-resume',
    'dt2-recall',
    'dt2-home-new',
    'dt2-shelf',
    'dt2-sample',
    'dt2-home-sample',
    'dt2-home-credit',
  ];
  return names.find((name) => el.classList.contains(name));
}

function mountHome(provider = makeFakeProvider(), composer?: HomeComposerSlot) {
  const design = makeFakeDesign();
  const view = new DshHomeView(document.body, {
    design: design.kit,
    provider: provider.provider,
    locale: 'zh',
    version: '0.1.0',
    now: () => fixedNow(),
    ...(composer ? { composer } : {}),
  });
  view.load();
  return { view, provider, design };
}

describe('DshHomeView container orchestration', () => {
  it('orders home sections exactly like reference and keeps slot mounted once', async () => {
    const topics = [
      makeTopic('t1', { title: '正在学的课', course: makeCourse({ phase: 'learning' }) }),
      makeTopic('t2', { title: '另一门课', course: makeCourse({ phase: 'finished' }) }),
    ];
    const fake = makeFakeProvider({ topics, recall: recallView(2) });
    const refreshSlot = vi.fn();
    const disposeSlot = vi.fn();
    const slotCalls: HomeComposerSlotOptions[] = [];
    const slot: HomeComposerSlot = vi.fn((host, options) => {
      slotCalls.push(options);
      const form = host.ownerDocument.createElement('form');
      form.className = 'dt2-composer';
      form.dataset.dummy = 'slot';
      host.appendChild(form);
      return { refresh: refreshSlot, dispose: disposeSlot };
    });

    const { view, design } = mountHome(fake, slot);
    await view.whenIdle();

    const body = view.el.querySelector('.dt2-home-body');
    expect(view.el.getAttribute('data-dt2-root')).toBe('home');
    expect(body?.getAttribute('data-first')).toBe('false');
    expect(Array.from(body?.children ?? []).map(markerOf)).toEqual([
      'dt2-about-open',
      'dt2-today',
      'dt2-resume',
      'dt2-recall',
      'dt2-home-new',
      'dt2-shelf',
      'dt2-home-sample',
      'dt2-home-credit',
    ]);
    expect(slot).toHaveBeenCalledTimes(1);
    expect(slotCalls[0]?.first).toBe(false);
    expect(slotCalls[0]?.component).toBeTruthy();

    const form = body?.querySelector('form.dt2-composer');
    await view.refresh();
    expect(slot).toHaveBeenCalledTimes(1);
    expect(body?.querySelector('form.dt2-composer')).toBe(form);

    const resumeBtn = body?.querySelector('.dt2-resume [data-dt2-action="resume"]');
    expect(resumeBtn?.className).toBe('dt2-btn dt2-btn-accent');
    slotCalls[0]?.onDraftChange(true);
    expect(resumeBtn?.className).toBe('dt2-btn');
    slotCalls[0]?.onDraftChange(false);
    expect(resumeBtn?.className).toBe('dt2-btn dt2-btn-accent');
    slotCalls[0]?.onBusyChange(true);
    expect(resumeBtn?.className).toBe('dt2-btn');
    slotCalls[0]?.onBusyChange(false);
    expect(resumeBtn?.className).toBe('dt2-btn dt2-btn-accent');

    view.el.scrollTop = 180;
    await view.refresh();
    expect(view.el.scrollTop).toBe(180);
    expect(view.el.getAttribute('data-backdrop-probed')).toBe('1');

    view.unload();
    expect(view.el.isConnected).toBe(false);
    expect(disposeSlot).toHaveBeenCalledTimes(1);
    expect(design.backdropCleanups()).toBe(1);
  });

  it('shows the sample first and focuses the original composer on completion', async () => {
    const fake = makeFakeProvider({ topics: [] });
    let sawFirst: boolean | undefined;
    const slot: HomeComposerSlot = (host, options) => {
      sawFirst = options.first;
      host.appendChild(host.ownerDocument.createElement('textarea'));
      return {};
    };
    const { view } = mountHome(fake, slot);
    expect(view.el.querySelector('.dt2-today-log')).toBeNull();
    await view.whenIdle();

    const body = view.el.querySelector('.dt2-home-body');
    expect(body?.getAttribute('data-first')).toBe('true');
    expect(sawFirst).toBe(true);
    expect(body?.querySelector('.dt2-today > .dt2-today-top + .dt2-home-new + .dt2-today-log')).toBeTruthy();
    expect(Array.from(body?.children ?? []).map(markerOf)).toEqual([
      'dt2-about-open',
      'dt2-sample',
      'dt2-today',
      'dt2-home-credit',
    ]);
    const topic = body!.querySelector('textarea')!;
    let finish: (() => void) | undefined;
    fake.provider.openSample = (onChooseTopic) => { finish = onChooseTopic; };
    body!.querySelector<HTMLButtonElement>('[data-dt2-action="sample"]')!.click();
    finish!();
    expect(document.activeElement).toBe(topic);
    expect(body?.querySelector('.dt2-sample')).toBeNull();
    expect(body?.querySelector('.dt2-home-sample')).toBeTruthy();
    view.unload();
  });

  it('reloads dates, activity and recall at local midnight and after sleep, then stops on unload', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
    const fake = makeFakeProvider({ topics: [] });
    const view = new DshHomeView(document.body, { design: makeFakeDesign().kit, provider: fake.provider });
    view.load();
    await view.whenIdle();
    const day = () => view.el.querySelector<HTMLElement>('[data-dt2-today]')?.dataset.dt2Today;
    expect(day()).toBe('2026-12-31');
    await vi.advanceTimersByTimeAsync(1000);
    await view.whenIdle();
    expect(day()).toBe('2027-01-01');
    expect(fake.spies.loadActivity).toHaveBeenCalledTimes(2);
    expect(fake.spies.loadRecall).toHaveBeenCalledTimes(2);
    vi.setSystemTime(new Date(2027, 0, 3, 8));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
    await view.whenIdle();
    expect(day()).toBe('2027-01-03');
    expect(fake.spies.loadActivity).toHaveBeenCalledTimes(3);
    view.unload();
    vi.setSystemTime(new Date(2027, 0, 4, 8));
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fake.spies.loadRecall).toHaveBeenCalledTimes(3);
  });

  it('keeps a single draft while archiving and bringing back the only course', async () => {
    const fake = makeFakeProvider({ topics: [makeTopic('only')] });
    const setFirst = vi.fn();
    const slot = vi.fn<HomeComposerSlot>((host) => {
      host.appendChild(document.createElement('textarea'));
      return { setFirst };
    });
    const { view } = mountHome(fake, slot);
    await view.whenIdle();
    const body = view.el.querySelector('.dt2-home-body')!;
    const draft = body.querySelector('textarea')!;
    draft.value = 'still writing';
    expect(body.querySelector('.dt2-shelf')).toBeNull();
    expect(body.querySelector('.dt2-resume-actions [data-icon="more"]')).toBeTruthy();
    const archive = (section: string): void => {
      body.querySelector<HTMLButtonElement>(section + ' .dt2-row-menu > button')!.click();
      body.querySelector<HTMLButtonElement>(section + ' [data-dt2-do="box"]')!.click();
    };
    archive('.dt2-resume');
    await flushMicrotasks();
    expect(fake.spies.arrangeTopic).toHaveBeenCalledWith('only', { away: true });
    expect(body.querySelector('.dt2-resume')).toBeNull();
    expect(body.querySelector('.dt2-shelf[data-dt2-shelf="away"]')).toBeTruthy();
    expect(body.querySelector('.dt2-today > .dt2-today-top + .dt2-home-new + .dt2-today-log')).toBeTruthy();
    expect(setFirst).toHaveBeenLastCalledWith(true);

    archive('.dt2-shelf');
    await flushMicrotasks();
    expect(fake.spies.arrangeTopic).toHaveBeenLastCalledWith('only', { away: false });
    expect(body.querySelector('.dt2-today + .dt2-resume + .dt2-home-new')).toBeTruthy();
    expect(body.querySelector('.dt2-shelf')).toBeNull();
    expect(setFirst).toHaveBeenLastCalledWith(false);
    expect(slot).toHaveBeenCalledTimes(1);
    expect(body.querySelector('textarea')).toBe(draft);
    expect(draft.value).toBe('still writing');
    view.unload();
  });

  it('shares inline rename, IME handling, rollback and menu dismissal with the shelf', async () => {
    const fake = makeFakeProvider({ topics: [makeTopic('only', { title: '数学' })] });
    const { view } = mountHome(fake);
    await view.whenIdle();
    const resume = view.el.querySelector('.dt2-resume')!;
    const open = (): void => resume.querySelector<HTMLButtonElement>('.dt2-row-menu > button')!.click();
    const edit = (): HTMLInputElement => {
      open();
      resume.querySelector<HTMLButtonElement>('[data-dt2-do="edit"]')!.click();
      return resume.querySelector<HTMLInputElement>(':scope > input[data-rename-input]')!;
    };
    const input = edit();
    expect(document.activeElement).toBe(input);
    input.value = '  统计入门  ';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true }));
    expect(fake.spies.arrangeTopic).not.toHaveBeenCalled();
    await view.refresh();
    expect(document.activeElement).toBe(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await flushMicrotasks();
    expect(fake.spies.arrangeTopic).toHaveBeenCalledWith('only', { title: '统计入门' });
    expect(resume.querySelector('.dt2-resume-name')?.textContent).toBe('统计入门');

    const cancel = edit();
    expect(cancel.placeholder).toBe('数学');
    cancel.value = 'ignored';
    cancel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(fake.spies.arrangeTopic).toHaveBeenCalledTimes(1);
    fake.spies.arrangeTopic.mockResolvedValueOnce(false);
    const reset = edit();
    reset.value = ' ';
    reset.blur();
    expect(fake.spies.arrangeTopic).toHaveBeenLastCalledWith('only', { title: null });
    await flushMicrotasks();
    expect(resume.querySelector('.dt2-resume-name')?.textContent).toBe('统计入门');
    open();
    expect(document.activeElement).toBe(resume.querySelector('[role="menuitem"]'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.activeElement).toBe(resume.querySelector('.dt2-row-menu > button'));
    open();
    document.body.click();
    expect(resume.querySelector('.dt2-menu')).toBeNull();
    open();
    const pin = resume.querySelector<HTMLButtonElement>('[data-dt2-do="pin"]')!;
    view.unload();
    pin.click();
    expect(fake.spies.arrangeTopic).toHaveBeenCalledTimes(2);
  });

  it('confirms Resume deletion, reports failure, and restores through the eight-second undo bar', async () => {
    vi.useFakeTimers();
    const fake = makeFakeProvider({ topics: [makeTopic('only')] });
    const { view } = mountHome(fake);
    await view.whenIdle();
    const click = (selector: string): void => view.el.querySelector<HTMLButtonElement>(selector)!.click();
    const ask = (): void => {
      click('.dt2-resume .dt2-row-menu > button');
      click('.dt2-resume [data-dt2-do="trash"]');
      expect(view.el.querySelector('.dt2-resume [data-dt2-remove-ask="bin"]')).toBeTruthy();
    };
    const confirm = '[data-dt2-action="remove-yes"]';
    ask();
    click('[data-dt2-action="remove-no"]');
    expect(fake.spies.removeTopic).not.toHaveBeenCalled();
    ask();
    fake.spies.removeTopic.mockResolvedValueOnce(false);
    click(confirm);
    await flushMicrotasks();
    expect(view.el.querySelector('.dt2-resume .dt2-error')).toBeTruthy();
    click(confirm);
    await flushMicrotasks();
    expect(fake.spies.removeTopic).toHaveBeenCalledWith('only');
    expect(view.el.querySelector('.dt2-resume')).toBeNull();
    vi.advanceTimersByTime(7_999);
    click('[data-dt2-action="undo-remove"]');
    expect(fake.spies.restoreTopic).toHaveBeenCalledWith('only');
    expect(view.el.querySelector('[data-dt2-latest="only"] .dt2-menu')).toBeNull();
    expect(view.el.querySelector('[data-dt2-latest="only"] .dt2-row-menu')).toBeTruthy();
    ask();
    click(confirm);
    await flushMicrotasks();
    vi.advanceTimersByTime(8_000);
    expect(view.el.querySelector('.dt2-removed')).toBeNull();
    expect(fake.spies.eraseTopic).not.toHaveBeenCalled();
    view.unload();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps a rejected undo in the bin and never transfers menu state to the next course', async () => {
    const fake = makeFakeProvider({ topics: [makeTopic('one'), makeTopic('two')] });
    const { view } = mountHome(fake);
    await view.whenIdle();
    const click = (selector: string): void => view.el.querySelector<HTMLButtonElement>(selector)!.click();
    click('[data-dt2-latest="one"] .dt2-row-menu > button');
    click('.dt2-resume [data-dt2-do="trash"]');
    click('.dt2-resume [data-dt2-action="remove-yes"]');
    await flushMicrotasks();
    expect(view.el.querySelector('[data-dt2-latest="two"] .dt2-row-menu[data-open="false"]')).toBeTruthy();
    fake.spies.restoreTopic.mockResolvedValueOnce(false);
    click('[data-dt2-action="undo-remove"]');
    await flushMicrotasks();
    expect(view.el.querySelector('[data-dt2-latest="two"]')).toBeTruthy();
    click('[data-dt2-kind="gone"]');
    expect(view.el.querySelector('[data-dt2-gone="one"]')).toBeTruthy();
    view.unload();
  });

  it('shows failure bar with retry and mounts Composer after failure too', async () => {
    const fake = makeFakeProvider({ topics: [makeTopic('only', { title: '唯一一门课' })] });
    fake.spies.listTopics.mockRejectedValueOnce(new Error('network down'));
    const slot = vi.fn<HomeComposerSlot>(() => ({}));
    const { view } = mountHome(fake, slot);
    await view.whenIdle();

    const failedBar = view.el.querySelector('.dt2-home-failed');
    expect(failedBar?.getAttribute('role')).toBe('alert');
    expect(failedBar?.textContent).toContain('学过的主题读不出来');
    expect(view.el.querySelector('.dt2-home-new')).not.toBeNull();

    failedBar?.querySelector<HTMLButtonElement>('button')?.click();
    await view.whenIdle();
    await flushMicrotasks();
    expect(view.el.querySelector('.dt2-home-failed')).toBeNull();
    expect(slot).toHaveBeenCalledTimes(1);
    view.unload();
  });

  it('wires topic removal to bottom JustRemoved bar and Undo restores via provider', async () => {
    const fake = makeFakeProvider({
      topics: [
        makeTopic('k1', { title: '保留的课程' }),
        makeTopic('k2', { title: '待删的课程' }),
      ],
    });
    const { view } = mountHome(fake);
    await view.whenIdle();

    view.el.querySelector<HTMLButtonElement>('[data-dt2-topic="k2"]')?.closest('li')?.querySelector<HTMLButtonElement>('.dt2-row-menu > button')?.click();
    view.el.querySelector<HTMLButtonElement>('[data-dt2-do="trash"]')?.click();
    view.el.querySelector<HTMLButtonElement>('[data-dt2-remove-ask="bin"] [data-dt2-action="remove-yes"]')?.click();
    await flushMicrotasks();

    const undoBar = view.el.querySelector<HTMLElement>(':scope > .dt2-removed');
    expect(undoBar).not.toBeNull();
    expect(undoBar?.parentElement).toBe(view.el);
    expect(undoBar?.textContent).toContain('删掉了「待删的课程」');
    expect(view.el.querySelector('[data-dt2-topic="k2"]')).toBeNull();

    undoBar?.querySelector<HTMLButtonElement>('[data-dt2-action="undo-remove"]')?.click();
    expect(fake.spies.restoreTopic).toHaveBeenCalledWith('k2');
    expect(view.el.querySelector('.dt2-removed')).toBeNull();
    view.unload();
  });

  it('auto-dismisses the JustRemoved bar after 8 seconds on a real Component timer', async () => {
    vi.useFakeTimers();
    const fake = makeFakeProvider({
      topics: [
        makeTopic('k1', { title: '保留的课程' }),
        makeTopic('k2', { title: '待删的课程' }),
      ],
    });
    const { view } = mountHome(fake);
    await view.whenIdle();

    view.el.querySelector<HTMLButtonElement>('[data-dt2-topic="k2"]')?.closest('li')?.querySelector<HTMLButtonElement>('.dt2-row-menu > button')?.click();
    view.el.querySelector<HTMLButtonElement>('[data-dt2-do="trash"]')?.click();
    view.el.querySelector<HTMLButtonElement>('[data-dt2-remove-ask="bin"] [data-dt2-action="remove-yes"]')?.click();
    await flushMicrotasks();
    expect(view.el.querySelector('.dt2-removed')).not.toBeNull();

    const timers = vi.getTimerCount();
    expect(timers).toBeGreaterThan(0);
    vi.advanceTimersByTime(8_000);
    expect(view.el.querySelector('.dt2-removed')).toBeNull();
    view.unload();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cleans listeners so clicks after unload do nothing', async () => {
    const fake = makeFakeProvider({ topics: [] });
    const { view } = mountHome(fake);
    await view.whenIdle();
    const modelBtn = view.el.querySelector<HTMLButtonElement>('[data-dt2-action="model"]');
    view.unload();
    modelBtn?.click();
    expect(fake.spies.openModelPicker).not.toHaveBeenCalled();
    expect(document.body.childElementCount).toBe(0);
  });
});
