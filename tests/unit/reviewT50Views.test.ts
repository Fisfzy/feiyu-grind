import { createMockApp } from '@test/obsidian/app';
import { Component as MockComponent } from '@test/obsidian/mock';
import type { Component } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';

import { GrindEventBus } from '@/app/GrindEvents';
import { branchCircuit } from '@/circuit/fixtures';
import { asCourseId } from '@/contracts/ids';
import type { CoursePageModel, CourseService } from '@/core/course/CourseService';
import { quizModels } from '@/core/model/circuit/plan';
import type { QuizView } from '@/core/model/course/types';
import { orderBeats } from '@/core/model/lecture/order';
import type { Action, Segment } from '@/core/model/lecture/types';
import { initialParams } from '@/labs/registry';
import { activeRootCount } from '@/labs/runtime';
import { registerBoardMessages } from '@/views/board/i18n';
import type { RenderContext } from '@/views/board/render';
import { renderGroup } from '@/views/board/render';
import type { CourseViewContext } from '@/views/course/context';
import { createCoursePageRouteRenderer } from '@/views/course/CourseView';
import { renderQuizSection } from '@/views/course/QuizView';
import { createQuizSectionState } from '@/views/course/QuizView';
import { createShellControls } from '@/views/shared/controls';
import { createI18n } from '@/views/shared/i18n';
import type { ShellRouteContext } from '@/views/shell/types';
import { foldBoard } from '@/whiteboard/fold';

import { action, mount, settle } from './composer/helpers';

function asComp(mock: MockComponent): Component {
  return mock as unknown as Component;
}

describe('T50 review view regressions', () => {
  it('scan card offers offline OCR button and unlocks Start after recognition, with retry on failure', async () => {
    const bookId = 'b0123456789';
    const recognize = vi.fn()
      .mockRejectedValueOnce(new Error('ocr-temporary-failure'))
      .mockResolvedValueOnce({
        id: bookId,
        name: 'scan.pdf',
        kind: 'pdf',
        status: 'ready',
        pages: 2,
        selectedPages: [[1, 2]],
      });
    const m = mount({
      actions: {
        onStart: vi.fn(async () => undefined),
        onRecognizeScan: recognize,
      },
    });

    m.store.addBooks([{ id: bookId, name: 'scan.pdf', kind: 'pdf', status: 'scan', pages: 2 }]);
    await settle();
    expect(m.store.getSnapshot().tray).toBe('scan');
    expect(m.store.getSnapshot().ready).toBe(false);

    action(m.el, 'read-scan').click();
    await settle(12);
    expect(recognize).toHaveBeenCalledTimes(1);
    const afterFail = m.store.getSnapshot().books[0]!;
    expect(afterFail.status).toBe('scan');
    expect(afterFail.progress).toBeUndefined();
    expect(afterFail.error).toContain('ocr-temporary-failure');
    expect(action(m.el, 'read-scan').disabled).toBe(false);

    action(m.el, 'read-scan').click();
    await settle(12);
    expect(recognize).toHaveBeenCalledTimes(2);
    const afterOk = m.store.getSnapshot().books[0]!;
    expect(afterOk.status).toBe('ready');
    expect(m.store.getSnapshot().tray).toBe('ready');
    expect(m.store.getSnapshot().ready).toBe(true);
  });

  it('renders circuit and lab figures inside quiz items and destroys them on owner unload', () => {
    const mockOwner = new MockComponent();
    mockOwner.load();
    const component = asComp(mockOwner);
    const host = document.createElement('div');
    document.body.appendChild(host);

    const modelName = quizModels[0]!;
    const params = Object.entries(initialParams(modelName) ?? {}).map(([key, value]) => ({ key, value }));
    const quiz: QuizView = {
      no: 1,
      createdAt: '2026-12-31T00:00:00.000Z',
      answered: 0,
      correct: 0,
      done: false,
      items: [
        { question: '并联电路中电流如何变化？', options: ['增大', '减小'], circuit: branchCircuit() },
        { question: '周期读数是多少？', options: ['1s', '2s'], lab: { model: modelName, params } },
      ],
    };
    const model = {
      courseId: asCourseId('c-quiz-figure'),
      locale: 'zh',
      lessons: [{ id: 'l1', title: '电路与实验', quiz }],
    } as unknown as CoursePageModel;

    const ctx: CourseViewContext = {
      app: createMockApp(),
      containerEl: host,
      component,
      controller: { answerQuiz: vi.fn() } as unknown as CourseViewContext['controller'],
      events: new GrindEventBus(),
      i18n: createI18n('zh'),
      controls: createShellControls(),
      markdown: async () => undefined,
      service: {} as CourseViewContext['service'],
      navigate: vi.fn(),
      signal: new AbortController().signal,
      locale: 'zh',
    };

    let stateNext: ReturnType<typeof createQuizSectionState>;
    try {
      let scopeMock = new MockComponent();
      mockOwner.addChild(scopeMock);
      const firstRoot = renderQuizSection({ parent: host, model, lessonId: 'l1', ctx: { ...ctx, component: asComp(scopeMock) }, state: createQuizSectionState(), onChanged: vi.fn() });
      const circuitFigure = firstRoot.querySelector('[data-question-figure="circuit"]');
      expect(circuitFigure).not.toBeNull();
      expect(circuitFigure!.querySelector('.dsh-grind-question-figure')).not.toBeNull();
      expect(circuitFigure!.querySelector('svg')).not.toBeNull();

      // Re-render the way CourseView does: unload previous scope, then replace DOM.
      mockOwner.removeChild(scopeMock);
      expect(activeRootCount()).toBe(0);
      host.replaceChildren();
      scopeMock = new MockComponent();
      mockOwner.addChild(scopeMock);
      stateNext = { viewIndex: 1, quizNo: 1, lessonId: 'l1', selectedChoice: undefined };
      renderQuizSection({ parent: host, model, lessonId: 'l1', ctx: { ...ctx, component: asComp(scopeMock) }, state: stateNext, onChanged: vi.fn() });
      expect(host.querySelector('[data-question-figure="lab"]')).not.toBeNull();
      expect(host.querySelectorAll('[data-lab-model]').length).toBeGreaterThan(0);
      expect(activeRootCount()).toBeGreaterThan(0);

      mockOwner.removeChild(scopeMock);
      host.replaceChildren();
    } finally {
      mockOwner.unload();
    }
    expect(host.querySelector('.dsh-grind-question-figure')).toBeNull();
    expect(activeRootCount()).toBe(0);
    host.remove();
  });

  it('mounts interactive bulb and schematic circuit workbenches on whiteboard and cleans them up', () => {
    const ownerMock = new MockComponent();
    ownerMock.load();
    const owner = asComp(ownerMock);
    const host = document.createElement('div');
    document.body.appendChild(host);

    const actions: Action[] = [
      { type: 'circuit', id: 'c1', wiring: 'series', volts: 12, ohms: [4, 6] },
      { type: 'schematic', id: 'sch1', circuit: branchCircuit() },
    ];
    const segment: Segment = {
      v: 1, id: 'seg-c', sessionId: 's1', seq: 1, kind: 'lesson', title: '电路', createdAt: '2026-12-31T00:00:00.000Z',
      steps: actions.map((doAction, i) => ({ say: `第 ${i + 1} 步`, do: doAction })),
      wonder: [],
    };
    const i18n = createI18n('zh');
    registerBoardMessages(i18n);
    const ctx: RenderContext = {
      owner,
      t: (key, params) => i18n.t(key, params),
      locale: 'zh',
      activeBeat: 10,
      progressOf: () => 1,
      elapsedMsOf: () => 1000,
      durationMsOf: () => 1000,
      onAnswer: vi.fn(),
      onWonder: vi.fn(),
      onReplayPart: vi.fn(),
      onCorrect: vi.fn(),
      onRedraw: vi.fn(),
      onPointMove: vi.fn(),
      getPicture: () => undefined,
      requestPicture: vi.fn(),
      labStore: new Map(),
      onFrame: () => () => undefined,
    };
    for (const group of foldBoard(orderBeats([segment], new Map(), new Set()))) {
      renderGroup(host, group, segment, ctx);
    }

    // UI-4 mounts interactive bulb and schematic workbenches directly with no duplicate static SVG or 2-click toggle.
    expect(host.querySelectorAll('.dsh-grind-circuit-workbench-toggle')).toHaveLength(0);

    const bulbSlot = host.querySelector('.dsh-grind-bulb-board');
    const schematicSlot = host.querySelector('[data-dc-mode]');
    expect(bulbSlot).not.toBeNull();
    expect(schematicSlot).not.toBeNull();

    const switchBtn = bulbSlot!.querySelector<HTMLButtonElement>('[data-bulb-action="switch"]');
    expect(switchBtn).not.toBeNull();
    switchBtn!.click();
    expect(bulbSlot!.querySelector('[data-bulb-action="switch"]')?.getAttribute('aria-pressed')).toBe('false');

    const editBtn = schematicSlot!.querySelector<HTMLButtonElement>('[data-dc-action="open-workpad"]');
    expect(editBtn).not.toBeNull();
    editBtn!.click();
    expect(host.querySelector('[data-dc-mode="try"]')).not.toBeNull();

    ownerMock.unload();
    expect(host.querySelectorAll('.dsh-grind-bulb-board svg, [data-dc-mode] svg').length).toBe(0);
    expect(activeRootCount()).toBe(0);
    host.remove();
  });

  it('unloads previous per-render CourseView scope on each re-render so detached DOM listeners do not accumulate', async () => {
    const rootComponent = new MockComponent();
    rootComponent.load();
    const component = asComp(rootComponent);
    const addSpy = vi.spyOn(rootComponent, 'addChild');
    const removeSpy = vi.spyOn(rootComponent, 'removeChild');
    const events = new GrindEventBus();
    const courseId = asCourseId('c-render-scope');
    const model = {
      courseId,
      title: '渲染作用域测试课',
      kind: 'short',
      locale: 'zh',
      topic: '测试',
      phase: 'asking',
      roundsTold: [],
      asking: false,
      intakeBatch: null,
      intakeSkipped: false,
      basics: [{ question: 'q', answer: 'a' }],
      lessons: [],
      nextLessonId: null,
      confirmed: false,
      rulesDated: false,
      study: { title: '渲染作用域测试课', pinned: false, away: false },
    } as unknown as CoursePageModel;

    const containerEl = document.createElement('div');
    document.body.appendChild(containerEl);
    const routeCtx: ShellRouteContext = {
      app: createMockApp(),
      containerEl,
      component,
      controller: { domain: vi.fn(() => ({})) } as unknown as ShellRouteContext['controller'],
      events,
      i18n: createI18n('zh'),
      controls: createShellControls(),
      markdown: async () => undefined,
      data: {},
      signal: new AbortController().signal,
      route: { kind: 'course', courseId } as const,
      lastStudy: undefined,
      navigate: vi.fn(),
      back: vi.fn(),
      refresh: async () => undefined,
      updateChrome: vi.fn(),
    };

    const renderer = createCoursePageRouteRenderer({
      service: {
        getPageModel: vi.fn(async () => model),
        isPromptRunning: vi.fn(() => false),
        getLastPromptError: vi.fn(() => undefined),
      } as unknown as CourseService,
    });
    const mounted = renderer(routeCtx);
    await settle(12);

    const childrenBefore = addSpy.mock.calls.length;
    for (let i = 0; i < 4; i += 1) {
      events.emit('course:updated', { courseId, revision: i + 2, source: 'local' });
      await settle(12);
    }
    expect(addSpy.mock.calls.length).toBeGreaterThan(childrenBefore + 3);
    expect(removeSpy.mock.calls.length).toBeGreaterThanOrEqual(3);

    // Every child added by CourseView render scopes except the latest is unloaded.
    const scopeAdds = addSpy.mock.calls.map(([child]) => child);
    const loadedScopes = scopeAdds.filter((child) => (child as unknown as MockComponent).loaded);
    expect(loadedScopes.length).toBe(1);

    rootComponent.unload();
    if (mounted && typeof mounted === 'object' && 'dispose' in mounted && typeof mounted.dispose === 'function') await mounted.dispose();
    containerEl.remove();
  });
});
