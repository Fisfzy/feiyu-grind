import { Component as MockComponent } from '@test/obsidian/mock';
import type { Component as ObsidianComponent } from 'obsidian';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CourseId } from '@/contracts/ids';
import type { RunId } from '@/contracts/ids';
import { executeTeachingTool } from '@/contracts/tools';
import type { LecturePromptRequest } from '@/core/lecture/classroom';
import { LectureClassroom } from '@/core/lecture/classroom';
import { InMemoryLecturePersistence } from '@/core/lecture/persistence';
import { LectureService } from '@/core/lecture/service';
import { openRetell } from '@/core/model/lecture/retell';
import type { LessonSheet } from '@/core/model/lecture/types';
import { createListenTool } from '@/core/tools/lecture/listen';
import { FeynmanRetellSession } from '@/core/voice/retellSession';
import { circledFromRegion, circledFromText } from '@/views/board/circle';
import type { LessonExportPort, LessonExportRequest, LessonExportResult } from '@/views/board/ports';
import { createWhiteboardRouteRenderer,WhiteboardClassroomView } from '@/views/board/WhiteboardView';
import { createShellControls } from '@/views/shared/controls';
import { createI18n } from '@/views/shared/i18n';
import type { RouteMountResult } from '@/views/shell/types';
import type { ShellRouteContext } from '@/views/shell/types';
import { SpokenRetellComponent } from '@/views/voice/SpokenRetellComponent';
import type { SpeakOptions, Voice } from '@/whiteboard';

class ControllableVoice implements Voice {
  readonly silent = false;
  calls: { text: string; options: SpeakOptions; stopped: boolean }[] = [];
  speak(text: string, options: SpeakOptions): () => void {
    const entry = { text, options, stopped: false };
    this.calls.push(entry);
    return () => { entry.stopped = true; };
  }
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return {
      canvas: this,
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      createImageData: (_w: number, h: number) => ({ data: new Uint8ClampedArray(_w * h * 4) }),
      putImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
  } as never);
});

const boards = new Set<MockComponent>();
afterEach(() => {
  for (const owner of boards) owner.unload();
  boards.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const settleAsync = async (ms = 15): Promise<void> => {
  await new Promise((resolve) => window.setTimeout(resolve, ms));
};

const sheetFixture: LessonSheet = {
  words: [{ word: '加速度', en: 'acceleration', def: '速度随时间的变化率', tex: 'a = \\frac{\\Delta v}{\\Delta t}' }],
  learned: ['合外力决定加速度的方向与大小'],
  careful: ['速度大不代表加速度大'],
};

async function harness(options: { exportLesson?: LessonExportPort } = {}) {
  const persistence = new InMemoryLecturePersistence();
  const service = new LectureService(persistence);
  const prompts: LecturePromptRequest[] = [];
  const classroom = new LectureClassroom(service, {
    prompt: async (request) => { prompts.push(request); return { prompted: true }; },
  });
  const courseId = 'courseV' as CourseId;
  const lessonId = 'l1';
  const sessionKey = 'courseV--l1';
  await service.start({ sessionId: sessionKey, topic: '牛顿第二定律', locale: 'zh' });
  await service.addSegment(sessionKey, {
    kind: 'lesson',
    title: '从合力到加速度',
    steps: [
      { say: '先看合力与加速度。', do: { type: 'write', id: 'w1', text: '合力改变速度，$F = ma$' } },
      { say: '看这条曲线。', do: { type: 'plot', id: 'plot1', fn: 'x^2', xMin: 0, xMax: 4 } },
      {
        say: '你选哪个？',
        do: { type: 'ask', question: '力越大加速度？', options: ['越大', '越小'], answer: '越大', replies: ['对，F等于ma。', '不对，二者成正比。', '答案是越大。'] },
      },
    ],
    last: false,
    wonder: ['为什么力和加速度成正比？'],
  });

  const voice = new ControllableVoice();
  const i18n = createI18n('zh');
  const owner = new MockComponent();
  const container = document.createElement('div');
  document.body.appendChild(container);
  owner.load();
  boards.add(owner);
  const view = new WhiteboardClassroomView({
    parentEl: container,
    courseId,
    lessonId,
    classroom,
    i18n,
    voice,
    integrations: options.exportLesson ? { exportLesson: options.exportLesson } : undefined,
    glass: true,
  });
  (owner as unknown as ObsidianComponent).addChild(view);
  await view.whenReady();
  return { view, owner, service, persistence, classroom, prompts, voice, container, sessionKey, courseId, lessonId };
}

describe('WhiteboardClassroomView', () => {
  it('puts player progress, tutor, and three transport zones in one dock with optional drawers', async () => {
    const { view } = await harness();
    expect(view.el.matches('.dt2-wb-stage')).toBe(true);
    expect(view.el.querySelector('.dt2-bar .dt2-bar-title')?.textContent).toBe('牛顿第二定律');
    expect(view.el.querySelector('.dt2-wb-board-wrap > .dt2-wb-board .dt2-wb-sheet')).not.toBeNull();
    const dock = view.el.querySelector<HTMLElement>('.dt2-wb-dock')!;
    expect(dock.querySelector('.dt2-wb-say .dt2-face')).not.toBeNull();
    expect(dock.querySelector('.dt2-wb-caption[aria-live="polite"]')).not.toBeNull();
    expect(dock.querySelectorAll('.dt2-wb-bar > div')).toHaveLength(3);
    expect(dock.querySelectorAll('.dt2-wb-steps i')).toHaveLength(3);
    const play = dock.querySelector<HTMLButtonElement>('.dt2-wb-main .dt2-btn-accent.dt2-wb-round')!;
    play.click();
    expect(play.dataset.dt2WbAct).toBe('pause');
    expect(dock.querySelectorAll('.dt2-wb-steps i[data-on]')).toHaveLength(1);
    expect(dock.querySelector('.dt2-wb-count')?.textContent).toBe('1 / 3');
    play.click();
    expect(play.dataset.dt2WbAct).toBe('play');
    const pen = view.el.querySelector<HTMLElement>('.dt2-wb-jotbar')!;
    const ask = dock.querySelector<HTMLElement>('.dsh-grind-wb-askbar')!;
    expect(pen.hidden).toBe(true);
    expect(ask.hidden).toBe(true);
    const annotate = dock.querySelector<HTMLButtonElement>('[data-dt2-wb-act="jot"]')!;
    annotate.click();
    expect(pen.hidden).toBe(false);
    expect(view.el.dataset.penMode).toBe('true');
    const hand = dock.querySelector<HTMLButtonElement>('.dsh-grind-wb-raise-hand')!;
    hand.click();
    expect(pen.hidden).toBe(true);
    expect(annotate.getAttribute('aria-pressed')).toBe('false');
    expect(ask.hidden).toBe(false);
    expect(document.activeElement).toBe(ask.querySelector('textarea'));
    hand.click();
    expect(ask.hidden).toBe(true);
    const tune = dock.querySelector<HTMLButtonElement>('.dsh-grind-wb-toggle-tune')!;
    const pop = dock.querySelector<HTMLElement>('.dt2-wb-pop')!;
    expect(pop.hidden).toBe(true);
    tune.click();
    expect(pop.hidden).toBe(false);
    expect(pop.querySelector('[data-role="rate-select"]')).not.toBeNull();
    const glass = pop.querySelector<HTMLButtonElement>('.dsh-grind-wb-toggle-glass')!;
    expect(glass.getAttribute('aria-pressed')).toBe('true');
    glass.click();
    expect(view.el.dataset.dt2Back).not.toBe('glass');
    expect(glass.getAttribute('aria-pressed')).toBe('false');
    glass.click();
    expect(view.el.dataset.dt2Back).toBe('glass');
    pop.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(pop.hidden).toBe(true);
    expect(document.activeElement).toBe(tune);
  });

  it('matches high-DPI colored previews to scaled jots and observes sheet resizing until unload', async () => {
    const watchers = new Map<Element, { run: () => void; disconnect: () => void }>();
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly callback: () => void) {}
      disconnect = vi.fn();
      observe(el: Element): void { watchers.set(el, { run: this.callback, disconnect: this.disconnect }); }
    });
    vi.stubGlobal('devicePixelRatio', 2);
    const { view, owner } = await harness();
    const sheet = view.el.querySelector<HTMLElement>('.dt2-wb-sheet')!;
    const pane = view.el.querySelector<HTMLElement>('.dt2-wb-board')!;
    const svg = sheet.querySelector('svg.dsh-grind-wb-jot-svg')!;
    const canvas = sheet.querySelector('canvas')!;
    const observer = watchers.get(sheet)!;
    Object.defineProperty(sheet, 'clientWidth', { value: 400, configurable: true });
    Object.defineProperty(sheet, 'clientHeight', { value: 1000 });
    Object.defineProperty(pane, 'clientHeight', { value: 400 });
    pane.scrollTop = 300;
    observer.run();
    expect(svg.getAttribute('viewBox')).toBe('0 0 400 1000');
    view.el.querySelector<HTMLButtonElement>('.dt2-wb-note-open')!.click();
    const color = view.el.querySelector<HTMLSelectElement>('.dt2-wb-jotbar select')!;
    color.value = 'red';
    color.dispatchEvent(new Event('change'));
    view.setPenTool('mark');
    const ctx = canvas.getContext('2d')!;
    vi.spyOn(canvas, 'getContext').mockReturnValue(ctx);
    sheet.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 20 }));
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 30, clientY: 40 }));
    expect([canvas.width, canvas.height]).toEqual([800, 2000]);
    expect(ctx.lineTo).toHaveBeenLastCalledWith(60, 80);
    expect(ctx.globalAlpha).toBe(0.35);
    expect(ctx.lineWidth).toBe(14);
    expect(ctx.strokeStyle).toBe('#dc4c4c');
    window.dispatchEvent(new MouseEvent('pointerup'));
    const mark = svg.querySelector('polyline')!;
    expect(mark.getAttribute('stroke')).toBe(ctx.strokeStyle);
    expect(mark.getAttribute('stroke-width')).toBe('7');
    expect(mark.getAttribute('stroke-opacity')).toBe('0.35');
    view.setPenTool('text');
    const input = view.el.querySelector<HTMLInputElement>('[data-role="jot-text-input"]')!;
    input.value = 'Center';
    input.dispatchEvent(new Event('input'));
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-jot-add')!.click();
    expect(svg.querySelector('text')?.getAttribute('x')).toBe('200');
    expect(svg.querySelector('text')?.getAttribute('y')).toBe('500');
    Object.defineProperty(sheet, 'clientWidth', { value: 800 });
    observer.run();
    expect(svg.getAttribute('viewBox')).toBe('0 0 800 1000');
    expect(svg.querySelector('polyline')?.getAttribute('stroke-width')).toBe('14');
    owner.unload();
    expect(observer.disconnect).toHaveBeenCalledOnce();
  });

  it('keeps spoken retell feedback grouped and preserves the editor while typing', async () => {
    const { view, container, owner } = await harness();
    const initial = view.view!;
    const session = new FeynmanRetellSession({
      initialView: {
        ...initial,
        lecture: {
          ...initial.lecture,
          retells: [{
            no: 1, toldAt: '2026-01-01', lines: [{ text: 'Force' }, { text: 'Speed' }, { text: 'Energy' }],
            back: {
              marks: [{ line: 1, heard: 'right' }, { line: 2, heard: 'wrong' }, { line: 3, heard: 'unclear' }],
              hard: [], missed: [{ what: 'Mass', note: 'Use kilograms' }], say: 'Try again',
            },
          }],
        },
      },
      tell: vi.fn(), speak: () => () => undefined, getEars: vi.fn(),
    });
    const panel = new SpokenRetellComponent({ containerEl: container, session, locale: 'en' });
    (owner as unknown as ObsidianComponent).addChild(panel);
    session.show();
    const feedback = container.querySelector('.dt2-wb-retell .dt2-wb-tell .dt2-wb-told')!;
    for (const heard of ['right', 'wrong', 'unclear', 'missed']) {
      expect(feedback.querySelector(`.dt2-wb-piece[data-heard="${heard}"]`)).not.toBeNull();
    }
    session.start();
    session.type(true);
    const area = container.querySelector<HTMLTextAreaElement>('.dt2-wb-tell [data-input="draft"]')!;
    area.focus();
    area.value = 'Acceleration';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.activeElement).toBe(area);
    expect(session.state.draft.text).toBe(area.value);
    expect(container.querySelector('.dt2-wb-tell-bar [data-action="finish"]')).not.toBeNull();
  });

  it('mounts native whiteboard, renders KaTeX and SVG plots as playback advances, and persists rate', async () => {
    const { view, voice, container, service, sessionKey } = await harness();
    expect(view.player.getView().phase).toBe('ready');
    expect(container.querySelector('canvas.dsh-grind-wb-jot-canvas')).not.toBeNull();
    expect(container.querySelector('.dsh-grind-wb-askbar [data-dt2-wb-act="symbols"]')).not.toBeNull();
    expect(view.el.dataset.dt2Back).toBe('glass');

    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-play')!.click();
    expect(view.player.getView().phase).toBe('playing');
    expect(container.querySelector('.katex')).not.toBeNull();
    expect(view.el.querySelector('[data-role="caption"]')?.textContent).toContain('合力');

    view.player.setInstant(true);
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-next')!.click();
    expect(container.querySelector('.dsh-grind-wb-curve')).not.toBeNull();

    const rateSelect = view.el.querySelector<HTMLSelectElement>('[data-role="rate-select"]')!;
    rateSelect.value = '1.5';
    rateSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await settleAsync();
    expect(service.requireView(sessionKey).lecture.rate).toBe(1.5);
    expect(view.player.getView().rate).toBe(1.5);
    expect(voice.calls.length).toBeGreaterThan(0);
  });

  it('answers board questions with instant replies and handles text, circle and hand interruptions', async () => {
    const { view, service, prompts, sessionKey } = await harness();
    view.player.setInstant(true);
    view.player.restart();
    view.player.nextStep();
    view.player.nextStep();
    const choice = view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-choice');
    expect(choice).not.toBeNull();
    choice!.click();
    await settleAsync();
    expect(service.requireView(sessionKey).segments.find((s) => s.id === 's1')?.reply).toBe('越大');
    expect(service.fullEnvelope(sessionKey).segments.some((s) => s.instant)).toBe(true);

    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-raise-hand')!.click();
    await settleAsync();
    expect(service.requireView(sessionKey).lecture.raised).toBe(true);

    const circled = { at: 's1:0', spots: ['u0-3'], words: '合力改变速度' };
    view.setCircled(circled);
    expect(view.el.querySelectorAll('.dsh-grind-wb-spot-lit').length).toBeGreaterThan(0);
    expect(view.el.querySelector('[data-role="circled-chip"]')?.textContent).toContain('合力改变速度');

    const input = view.el.querySelector<HTMLInputElement>('[data-role="question-input"]')!;
    input.value = '圈住的这一步为什么成立？';
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-send-question')!.click();
    await settleAsync(25);
    const latestHands = service.requireView(sessionKey).lecture.hands ?? [];
    expect(latestHands.at(-1)?.asked?.words).toBe('合力改变速度');
    expect(prompts.at(-1)?.expectedTool).toBe('whiteboard_teach');
    expect(prompts.at(-1)?.text).toContain('圈住的这一步为什么成立？');
  });

  it('supports pure circle helpers from text and mocked DOM regions', () => {
    const fromText = circledFromText('变化率', 's1:0', '加速度是速度的变化率');
    expect(fromText?.at).toBe('s1:0');
    expect(fromText?.spots[0]).toMatch(/^u\d+-\d+$/);

    const board = document.createElement('div');
    const item = board.appendChild(document.createElement('div'));
    item.setAttribute('data-at', 's1:0');
    item.setAttribute('data-text', '完整的板书文字');
    const rect = { left: 0, top: 0, right: 200, bottom: 50, width: 200, height: 50, x: 0, y: 0, toJSON: () => ({}) };
    item.getBoundingClientRect = () => rect;
    const found = circledFromRegion(board, { x: 10, y: 5, width: 100, height: 40 });
    expect(found?.at).toBe('s1:0');
    expect(found?.words).toBe('完整的板书文字');
  });

  it('draws pen strokes via pointer events, supports undo and persists jots to storage', async () => {
    const { view, service, persistence, sessionKey } = await harness();
    view.player.setInstant(true);
    view.player.play();
    view.setPenTool('pen');
    Object.defineProperty(view.el.querySelector('.dsh-grind-wb-sheet')!, 'clientWidth', { value: 800, configurable: true });
    const sheet = view.el.querySelector<HTMLElement>('.dsh-grind-wb-sheet')!;
    sheet.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) });

    sheet.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 40, clientY: 50, button: 0 }));
    window.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 120, clientY: 90, button: 0 }));
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 140, clientY: 100, button: 0 }));
    expect(view.jots.some((jot) => jot.kind === 'pen')).toBe(true);
    expect(view.el.querySelectorAll('polyline[data-jot-id]')).toHaveLength(1);

    view.setPenTool('none');
    const jotInput = view.el.querySelector<HTMLInputElement>('[data-role="jot-text-input"]')!;
    jotInput.value = '我的旁注';
    jotInput.dispatchEvent(new Event('input', { bubbles: true }));
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-jot-add')!.click();
    expect(view.jots.some((jot) => jot.kind === 'text')).toBe(true);
    expect(view.el.querySelector('text[data-jot-id]')?.textContent).toBe('我的旁注');

    expect(view.undoJots()).toBe(true);
    expect(view.jots.some((jot) => jot.kind === 'text')).toBe(false);

    await view.flushJots();
    const fresh = new LectureService(persistence);
    await fresh.load(sessionKey);
    expect(fresh.jots(sessionKey).some((jot) => jot.kind === 'pen')).toBe(true);
    expect(service.jots(sessionKey).length).toBe(1);
  });

  it('submits segment corrections and retriggers reteach prompts', async () => {
    const { view, prompts, sessionKey, service } = await harness();
    view.player.setInstant(true);
    view.player.play();
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-correct')!.click();
    const input = view.el.querySelector<HTMLInputElement>('[data-role="correct-input"]')!;
    expect(input).not.toBeNull();
    input.value = '公式里 m 的单位写错了';
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-correct-submit')!.click();
    await settleAsync(20);
    expect(prompts.at(-1)?.text).toContain('公式里 m 的单位写错了');
    expect(service.requireView(sessionKey).lecture.raised).toBe(true);

    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-reteach')!.click();
    await settleAsync(20);
    expect(service.requireView(sessionKey).lecture.from).toBeGreaterThan(1);
    expect(prompts.at(-1)?.expectedTool).toBe('whiteboard_teach');
  });

  it('renders notes, exports markdown/shared/personal payloads and runs Feynman listen loop', async () => {
    const exportLesson = vi.fn(async (request: LessonExportRequest): Promise<LessonExportResult> => { void request; return { path: 'DSH-Grind/notes/test.md' }; });
    const { view, service, prompts, sessionKey } = await harness({ exportLesson });
    await service.addSegment(sessionKey, {
      kind: 'lesson',
      title: '收尾',
      steps: [{ say: '总结', do: { type: 'term', id: 'termAcc', word: '加速度', en: 'acceleration', def: '速度变化率' } }],
      last: true,
      sheet: sheetFixture,
    });

    view.applyJotEdit({
      put: [{ kind: 'text', id: 'note1', at: 's1:0', color: 'blue', unit: 800, x: 30, y: 40, text: '保存这条笔记' }],
      drop: [],
    });
    await view.flushJots();

    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-toggle-notes')!.click();
    expect(view.el.querySelector('[data-panel="notes"]')?.textContent).toContain('加速度');
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-export-md')!.click();
    await settleAsync();
    expect(exportLesson.mock.calls.some(([req]) => req.kind === 'markdown')).toBe(true);

    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-export-saved')!.click();
    await settleAsync(25);
    const savedCall = exportLesson.mock.calls.find(([req]) => req.kind === 'saved-notes')?.[0];
    const savedData = savedCall && 'data' in savedCall ? savedCall.data : undefined;
    expect(savedData && 'jots' in savedData ? savedData.jots.length : 0).toBeGreaterThan(0);

    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-share')!.click();
    await settleAsync(25);
    const sharedCall = exportLesson.mock.calls.find(([req]) => req.kind === 'shared-lesson')?.[0];
    const parts = sharedCall && 'data' in sharedCall && sharedCall.data && 'parts' in sharedCall.data ? sharedCall.data.parts : [];
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.every((part) => !('reply' in part))).toBe(true);

    await service.setCursor(sessionKey, { segmentId: 's1', step: 0 }, 1);
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-toggle-retell')!.click();
    const textarea = view.el.querySelector<HTMLTextAreaElement>('[data-role="retell-input"]')!;
    textarea.value = '加速度就是速度变化有多快';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-retell-add')!.click();
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-retell-submit')!.click();
    await settleAsync(25);
    expect(openRetell(service.requireView(sessionKey).lecture)).toBeDefined();
    expect(prompts.at(-1)?.expectedTool).toBe('whiteboard_listen');

    const listen = createListenTool({ classroom: (view as unknown as { options: { classroom: LectureClassroom } }).options.classroom });
    const listened = await executeTeachingTool(listen, {
      marks: [{ line: 1, heard: 'wrong', note: '加速度是速度的变化率，不是变化得多快的口语模糊说法', show: { target: 'termAcc', snippet: '加速度' } }],
      say: '还有一点不太准确。',
    }, { courseId: view.sessionKey.split('--')[0] as CourseId, runId: 'run-listen' as RunId, signal: new AbortController().signal });
    expect(listened.kind).toBe('json');
    await settleAsync(10);
    expect(view.el.querySelector('.dsh-grind-wb-mark-wrong')).not.toBeNull();
    expect(view.el.querySelector('[data-role="retell-say"]')?.textContent).toContain('不太准确');
  });

  it('cleans up the backdrop, timers and DOM listeners on component unload and flushes pending jots', async () => {
    const { view, owner, persistence, sessionKey } = await harness();
    expect(document.querySelector('[data-dsh-grind-board-style]')).toBeNull();
    expect(view.el.dataset.dt2Back).toBe('glass');
    view.applyJotEdit({ put: [{ kind: 'text', id: 'lastJot', at: 's1:0', color: 'ink', unit: 800, x: 5, y: 5, text: '卸载前的最后一笔' }], drop: [] });
    owner.unload();
    await settleAsync(20);
    const storedJots = await persistence.loadJots(sessionKey);
    expect(storedJots?.value.jots.some((jot) => jot.id === 'lastJot')).toBe(true);
    expect(view.el.isConnected).toBe(false);
    expect(view.el.dataset.dt2Back).toBeUndefined();
    expect(document.querySelectorAll('[data-dsh-grind-board-style]').length).toBe(0);
    const state = (owner as unknown as MockComponent).debugState();
    expect(state.domListeners).toBe(0);
    expect(state.intervals).toBe(0);
  });

  it('mounts through createWhiteboardRouteRenderer and cleans up via route dispose', async () => {
    const { classroom } = await harness();
    const owner = new MockComponent();
    owner.load();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const ctx = {
      app: {},
      containerEl: container,
      component: owner,
      controller: { openLesson: vi.fn(async () => ({ lessonKey: 'k', revision: 1 })) },
      events: { subscribe: () => () => undefined },
      i18n: createI18n('zh'),
      controls: createShellControls(),
      markdown: async () => undefined,
      data: {},
      signal: new AbortController().signal,
      route: { kind: 'whiteboard', courseId: 'courseR' as CourseId, lessonId: 'l1' },
      lastStudy: undefined,
      navigate: () => undefined,
      back: vi.fn(),
      refresh: async () => undefined,
      updateChrome: vi.fn(),
    } as unknown as ShellRouteContext;
    const renderer = createWhiteboardRouteRenderer({ classroom });
    const result = await renderer(ctx);
    expect(container.querySelector('.dsh-grind-wb')).not.toBeNull();
    container.querySelector<HTMLButtonElement>('.dt2-bar .dsh-grind-wb-exit')!.click();
    expect(ctx.back).toHaveBeenCalledOnce();
    const mounted: RouteMountResult = result && 'dispose' in result ? result : {};
    await mounted.refresh?.();
    await mounted.dispose?.();
    expect(container.querySelector('.dsh-grind-wb')).toBeNull();
    (owner as unknown as ObsidianComponent).unload();
  });
});
