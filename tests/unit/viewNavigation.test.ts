import { createMockApp } from '@test/obsidian/app';
import { WorkspaceLeaf as MockWorkspaceLeaf } from '@test/obsidian/mock';
import type { App, ViewStateResult, WorkspaceLeaf } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';

import { DefaultGrindController } from '@/app/GrindController';
import { GrindEventBus } from '@/app/GrindEvents';
import type { GrindServicePorts } from '@/contracts/controller';
import { asCourseId, createCourseId } from '@/contracts/ids';
import { createLogger, MemoryLogSink } from '@/contracts/logger';
import { DEFAULT_GRIND_SETTINGS } from '@/contracts/settings';
import { GrindView } from '@/views/shell/GrindView';
import { GRIND_VIEW_TYPE } from '@/views/shell/routes';
import type { GrindViewOptions, ShellDataSource } from '@/views/shell/types';

interface Harness {
  app: App;
  events: GrindEventBus;
  controller: DefaultGrindController;
  ports: GrindServicePorts;
  createView: (overrides?: Partial<GrindViewOptions>) => GrindView;
}

function findButton(root: ParentNode, text: string): HTMLButtonElement {
  const btn = Array.from(root.querySelectorAll('button')).find((b) => b.textContent === text);
  if (!btn) throw new Error(`Button not found: ${text}`);
  return btn;
}

function debugOf(target: object): { loaded: boolean; children: number; cleanups: number; intervals: number; domListeners: number; eventRefs: number } {
  return (target as unknown as { debugState(): ReturnType<typeof debugOf> }).debugState();
}

function makeHarness(portOverrides: Partial<GrindServicePorts> = {}): Harness {
  const app = createMockApp();
  const events = new GrindEventBus();
  const logger = createLogger(new MemoryLogSink().push, 'test');
  let counter = 0;
  const ports: GrindServicePorts = {
    createCourse: vi.fn(async () => ({ revision: 1 })),
    answerIntake: vi.fn(async () => ({ revision: 1 })),
    updateRoute: vi.fn(async () => ({ revision: 1 })),
    confirmRoute: vi.fn(async () => ({ revision: 1 })),
    openLesson: vi.fn(async () => ({ revision: 1 })),
    ask: vi.fn(async () => ({ revision: 1 })),
    cancelRun: vi.fn(async () => undefined),
    answerQuiz: vi.fn(async () => ({ revision: 1 })),
    answerRecall: vi.fn(async (cardId: string) => ({ cardId, correct: true })),
    exportLessonNotes: vi.fn(async () => ({ path: 'DSH-Grind/export.md' })),
    ...portOverrides,
  };
  const controller = new DefaultGrindController({
    events,
    logger,
    getPorts: () => ports,
    createCourseId: () => {
      counter += 1;
      return asCourseId(`course_${counter}`);
    },
  });
  const createView = (overrides: Partial<GrindViewOptions> = {}): GrindView => {
    const leaf = new MockWorkspaceLeaf() as unknown as WorkspaceLeaf;
    const view = new GrindView(leaf, {
      app,
      controller,
      events,
      ...overrides,
    });
    return view;
  };
  return { app, events, controller, ports, createView };
}

async function mountView(view: GrindView): Promise<void> {
  view.load();
  await view.whenIdle();
}

describe('GrindView managed ItemView and navigation shell', () => {
  it('navigates home > course > whiteboard with clickable breadcrumbs and back stack in one leaf', async () => {
    const c1 = asCourseId('course_alpha');
    const data: ShellDataSource = {
      loadCourse: async (courseId) => ({
        courseId,
        title: 'Physics 101',
        phase: 'learning',
        lessons: [{ lessonId: 'l1', title: 'Kinematics', minutes: 20 }],
      }),
      loadLesson: async () => ({ title: 'Kinematics Board', markdown: '## Velocity\n\nSpeed with direction' }),
    };
    const h = makeHarness();
    const getLeaf = vi.spyOn(h.app.workspace, 'getLeaf');
    const view = h.createView({ data });
    await mountView(view);

    expect(view.getViewType()).toBe(GRIND_VIEW_TYPE);
    expect(view.getDisplayText()).toBe('学习');
    expect(view.containerEl.querySelectorAll('.dsh-grind-shell')).toHaveLength(1);
    expect(view.containerEl.querySelector('.dsh-grind-home')).not.toBeNull();

    view.openCourse(c1);
    await view.whenIdle();
    await vi.waitFor(() => expect(view.containerEl.textContent).toContain('Kinematics'));

    const lessonBtn = view.containerEl.querySelector<HTMLButtonElement>('.dsh-grind-lesson-item');
    expect(lessonBtn).not.toBeNull();
    lessonBtn?.click();
    await view.whenIdle();
    await vi.waitFor(() => {
      const crumbs = view.containerEl.querySelectorAll('.dsh-grind-breadcrumb-item');
      expect(crumbs).toHaveLength(3);
      expect(crumbs[2]?.textContent).toBe('Kinematics Board');
    });
    const crumbs = view.containerEl.querySelectorAll('.dsh-grind-breadcrumb-item');
    expect(crumbs[0]?.textContent).toBe('主页');
    expect(crumbs[1]?.textContent).toBe('Physics 101');
    expect(crumbs[2]?.getAttribute('aria-current')).toBe('page');
    expect(view.navigator.depth).toBe(3);
    expect(view.navigator.canGoBack).toBe(true);

    const saved = view.getState();
    expect(JSON.stringify(saved)).toBeTruthy();

    const courseCrumbBtn = view.containerEl.querySelectorAll<HTMLButtonElement>('.dsh-grind-breadcrumb-link')[1];
    courseCrumbBtn?.click();
    await view.whenIdle();
    expect(view.navigator.current).toEqual({ kind: 'course', courseId: c1 });
    expect(view.navigator.depth).toBe(2);

    const homeCrumbBtn = view.containerEl.querySelector<HTMLButtonElement>('.dsh-grind-breadcrumb-link');
    homeCrumbBtn?.click();
    await view.whenIdle();
    expect(view.navigator.current).toEqual({ kind: 'home' });
    expect(view.navigator.depth).toBe(1);
    expect(view.back()).toBe(false);
    expect(getLeaf).not.toHaveBeenCalled();
    expect(view.leaf).toBeDefined();

    view.unload();
  });

  it('roundtrips getState/setState, sanitizes hostile state and isolates sibling leaves', async () => {
    const c1 = asCourseId('course_one');
    const c2 = asCourseId('course_two');
    const h = makeHarness();
    const data: ShellDataSource = {
      loadCourse: async (courseId) => ({ courseId, title: `<img src=x>${courseId}`, lessons: [] }),
    };
    const viewA = h.createView({ data });
    const viewB = h.createView({ data });
    await mountView(viewA);
    await mountView(viewB);

    viewA.navigate({ kind: 'whiteboard', courseId: c1, lessonId: 'l2' });
    await viewA.whenIdle();
    const state = viewA.getState();

    await viewB.setState(state, {} as ViewStateResult);
    expect(viewB.navigator.current).toEqual({ kind: 'whiteboard', courseId: c1, lessonId: 'l2' });
    expect(viewB.navigator.getLastStudy()).toEqual({ courseId: c1, lessonId: 'l2' });

    viewA.navigate({ kind: 'course', courseId: c2 });
    await viewA.whenIdle();
    expect(viewA.navigator.current).toEqual({ kind: 'course', courseId: c2 });
    expect(viewB.navigator.current).toEqual({ kind: 'whiteboard', courseId: c1, lessonId: 'l2' });
    expect(viewB.containerEl.querySelector('[data-course-id]')?.getAttribute('data-course-id')).toBe(c1);

    await viewA.setState(
      {
        route: { kind: 'whiteboard', courseId: 'invalid course id', lessonId: 'bad' },
        stack: [null, { kind: 'course', courseId: 42 }],
      },
      {} as ViewStateResult,
    );
    expect(viewA.navigator.current).toEqual({ kind: 'home' });
    expect(viewA.containerEl.querySelector('.dsh-grind-home')).not.toBeNull();

    const malicious = h.createView({
      data: { loadCourse: async (courseId) => ({ courseId, title: '<img src=x onerror=alert(1)>', lessons: [] }) },
    });
    await mountView(malicious);
    malicious.openCourse(c2);
    await malicious.whenIdle();
    await vi.waitFor(() => expect(malicious.containerEl.querySelector('.dsh-grind-course-title')).not.toBeNull());
    expect(malicious.containerEl.querySelector('img')).toBeNull();
    expect(malicious.containerEl.textContent).toContain('<img src=x onerror=alert(1)>');

    const preMount = h.createView({ data });
    await preMount.setState(state, {} as ViewStateResult);
    expect(preMount.containerEl.querySelector('.dsh-grind-shell')).toBeNull();
    await mountView(preMount);
    expect(preMount.navigator.current).toEqual({ kind: 'whiteboard', courseId: c1, lessonId: 'l2' });

    preMount.unload();
    viewA.unload();
    viewB.unload();
    malicious.unload();
    expect(h.events.listenerCount()).toBe(0);
  });

  it('survives repeated load/open/close/unload cycles with zero leaked listeners or DOM nodes', async () => {
    const h = makeHarness();
    const view = h.createView({
      data: {
        listCourses: async () => [],
        countDueRecall: async () => 2,
      },
    });
    for (let i = 0; i < 5; i += 1) {
      view.load();
      await view.onOpen();
      await view.whenIdle();
      expect(view.containerEl.querySelectorAll('.dsh-grind-shell')).toHaveLength(1);
      expect(h.events.listenerCount()).toBeGreaterThan(0);

      await view.onClose();
      view.unload();
      expect(h.events.listenerCount()).toBe(0);
      const state = debugOf(view);
      expect(state.children).toBe(0);
      expect(state.cleanups).toBe(0);
      expect(state.domListeners).toBe(0);
      expect(state.intervals).toBe(0);
      expect(view.containerEl.querySelector('.dsh-grind-shell')).toBeNull();
    }

    view.load();
      await view.onOpen();
    await view.whenIdle();
    expect(view.containerEl.querySelectorAll('.dsh-grind-shell')).toHaveLength(1);
    await view.onClose();
    await view.onClose();
    view.unload();
    view.unload();
    expect(h.events.listenerCount()).toBe(0);
  });

  it('reacts to locale settings changes and agent status events', async () => {
    const h = makeHarness();
    const view = h.createView();
    await mountView(view);

    h.events.emit('agent:status-changed', { courseId: createCourseId(), status: 'running' });
    const agentBar = view.containerEl.querySelector('.dsh-grind-agent-status');
    expect(agentBar?.getAttribute('data-agent-status')).toBe('running');
    expect(agentBar?.textContent).toContain('运行中');

    h.events.emit('settings:changed', { settings: { ...DEFAULT_GRIND_SETTINGS, locale: 'en' } });
    await vi.waitFor(() => expect(findButton(view.containerEl, 'Start learning')).toBeDefined());
    expect(view.getDisplayText()).toBe('Study');
    expect(view.containerEl.querySelector('.dsh-grind-breadcrumb-current')?.textContent).toBe('Home');

    h.events.emit('settings:changed', { settings: { ...DEFAULT_GRIND_SETTINGS, locale: 'zh' } });
    await vi.waitFor(() => expect(findButton(view.containerEl, '开始学习')).toBeDefined());
    expect(agentBar?.isConnected).toBe(false);
    view.unload();
  });

  it('creates courses through GrindController with validation, double-submit guard and honest error UI', async () => {
    const h = makeHarness();
    const view = h.createView();
    await mountView(view);

    const form = view.containerEl.querySelector('.dsh-grind-goal-form') as HTMLElement;
    findButton(form, '开始学习').click();
    expect(h.ports.createCourse).not.toHaveBeenCalled();
    expect(form.querySelector('.dsh-grind-form-status')?.textContent).toContain('请先输入学习目标');
    expect(view.navigator.current).toEqual({ kind: 'home' });

    const textarea = form.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'Learn quantum mechanics';
    textarea.dispatchEvent(new Event('input'));
    const select = form.querySelector('select') as HTMLSelectElement;
    select.value = 'long';
    select.dispatchEvent(new Event('change'));

    findButton(form, '开始学习').click();
    await vi.waitFor(() => expect(view.navigator.current.kind).toBe('course'));
    expect(h.ports.createCourse).toHaveBeenCalledTimes(1);
    expect(vi.mocked(h.ports.createCourse).mock.calls[0]?.[0]).toMatchObject({
      goal: 'Learn quantum mechanics',
      kind: 'long',
      locale: 'zh',
    });
    expect(view.navigator.current).toEqual({ kind: 'course', courseId: asCourseId('course_1') });
    await view.whenIdle();
    view.unload();

    let resolveCreate!: (value: { revision: number }) => void;
    const slowCreate = vi.fn(() => new Promise<{ revision: number }>((res) => {
      resolveCreate = res;
    }));
    const h2 = makeHarness({ createCourse: slowCreate });
    const view2 = h2.createView();
    await mountView(view2);
    const form2 = view2.containerEl.querySelector('.dsh-grind-goal-form') as HTMLElement;
    const textarea2 = form2.querySelector('textarea') as HTMLTextAreaElement;
    textarea2.value = 'Double click test';
    textarea2.dispatchEvent(new Event('input'));
    const submitBtn = findButton(form2, '开始学习');
    submitBtn.click();
    submitBtn.click();
    await vi.waitFor(() => expect(slowCreate).toHaveBeenCalledTimes(1));
    resolveCreate({ revision: 1 });
    await vi.waitFor(() => expect(view2.navigator.current.kind).toBe('course'));
    view2.unload();

    const h3 = makeHarness();
    const brokenController = new DefaultGrindController({
      events: h3.events,
      logger: createLogger(new MemoryLogSink().push, 'broken'),
      getPorts: () => ({}),
    });
    const view3 = new GrindView(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf, {
      app: h3.app,
      controller: brokenController,
      events: h3.events,
    });
    await mountView(view3);
    const form3 = view3.containerEl.querySelector('.dsh-grind-goal-form') as HTMLElement;
    const textarea3 = form3.querySelector('textarea') as HTMLTextAreaElement;
    textarea3.value = 'Will fail honestly';
    textarea3.dispatchEvent(new Event('input'));
    findButton(form3, '开始学习').click();
    await vi.waitFor(() =>
      expect(form3.querySelector('.dsh-grind-form-status')?.getAttribute('data-error-code')).toBe('service_unavailable'),
    );
    expect(view3.navigator.current).toEqual({ kind: 'home' });
    view3.unload();
  });

  it('opens review cards one at a time, never leaks explanations early and calls answerRecall', async () => {
    const h = makeHarness();
    const cards = [
      { cardId: 'card-1', prompt: 'First prompt', choices: ['Alpha', 'Beta'], explanation: 'Hidden explanation 1' },
      { cardId: 'card-2', prompt: 'Second prompt', choices: ['Gamma', 'Delta'] },
    ];
    const view = h.createView({ data: { loadReviewCards: async () => cards } });
    await mountView(view);
    view.navigate({ kind: 'review' });
    await view.whenIdle();
    await vi.waitFor(() => expect(view.containerEl.textContent).toContain('First prompt'));
    expect(view.containerEl.textContent).not.toContain('Hidden explanation 1');
    expect(view.containerEl.querySelectorAll('.dsh-grind-review-card')).toHaveLength(1);

    view.containerEl.querySelectorAll<HTMLButtonElement>('.dsh-grind-review-choice')[1]?.click();
    findButton(view.containerEl, '提交答案').click();
    await vi.waitFor(() => expect(h.ports.answerRecall).toHaveBeenCalledTimes(1));
    expect(vi.mocked(h.ports.answerRecall).mock.calls[0]?.slice(0, 2)).toEqual(['card-1', 1]);
    await vi.waitFor(() => expect(view.containerEl.textContent).toContain('Hidden explanation 1'));

    findButton(view.containerEl, '下一张').click();
    await vi.waitFor(() => expect(view.containerEl.textContent).toContain('Second prompt'));
    view.containerEl.querySelectorAll<HTMLButtonElement>('.dsh-grind-review-choice')[0]?.click();
    findButton(view.containerEl, '提交答案').click();
    await vi.waitFor(() => expect(h.ports.answerRecall).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(findButton(view.containerEl, '下一张')).toBeDefined());
    findButton(view.containerEl, '下一张').click();
    expect(view.containerEl.textContent).toContain('本轮复习已完成');
    view.unload();

    const emptyView = h.createView({ data: { loadReviewCards: async () => [] } });
    await mountView(emptyView);
    emptyView.navigate({ kind: 'review' });
    await emptyView.whenIdle();
    await vi.waitFor(() => expect(emptyView.containerEl.textContent).toContain('今日没有到期的复习卡片'));
    findButton(emptyView.containerEl, '返回主页').click();
    await emptyView.whenIdle();
    expect(emptyView.navigator.current).toEqual({ kind: 'home' });
    emptyView.unload();
  });

  it('cancels an active course ask run through controller.cancel and cancelRun port', async () => {
    const h = makeHarness({
      ask: vi.fn(() => new Promise<{ revision: number }>(() => undefined)),
    });
    const courseId = asCourseId('course_cancel');
    const view = h.createView();
    await mountView(view);
    view.navigate({ kind: 'course', courseId });
    await view.whenIdle();

    const actions = view.containerEl.querySelector('.dsh-grind-course-actions') as HTMLElement;
    const inputs = actions.querySelectorAll<HTMLInputElement>('input');
    const askInput = inputs[1]!;
    askInput.value = 'Why is the sky blue?';
    askInput.dispatchEvent(new Event('input'));
    findButton(actions, '发送').click();
    await vi.waitFor(() => expect(h.ports.ask).toHaveBeenCalledTimes(1));
    expect(h.controller.activeRunCount()).toBe(1);

    findButton(actions, '停止当前任务').click();
    await vi.waitFor(() => expect(h.ports.cancelRun).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(h.controller.activeRunCount()).toBe(0));
    await vi.waitFor(() =>
      expect(actions.querySelector('.dsh-grind-form-status')?.textContent?.length ?? 0).toBeGreaterThan(0),
    );
    view.unload();
    expect(h.controller.activeRunCount()).toBe(0);
  });
});
