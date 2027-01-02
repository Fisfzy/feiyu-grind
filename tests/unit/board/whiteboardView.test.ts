import { Component as MockComponent } from '@test/obsidian/mock';
import type { Component as ObsidianComponent } from 'obsidian';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { branchCircuit } from '@/circuit/fixtures';
import type { GrindEventBus, GrindEventMap } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import type { RunId } from '@/contracts/ids';
import { executeTeachingTool } from '@/contracts/tools';
import type { LecturePromptRequest } from '@/core/lecture/classroom';
import { LectureClassroom } from '@/core/lecture/classroom';
import { InMemoryLecturePersistence } from '@/core/lecture/persistence';
import { LectureService } from '@/core/lecture/service';
import { openRetell } from '@/core/model/lecture/retell';
import type { Action, LessonSheet, Revise } from '@/core/model/lecture/types';
import { createListenTool } from '@/core/tools/lecture/listen';
import { FeynmanRetellSession } from '@/core/voice/retellSession';
import { circledFromRegion, circledFromText } from '@/views/board/circle';
import type { AskFollowAttempt, AskFollowMove, BoardAsk } from '@/views/board/followup';
import * as boardMount from '@/views/board/mount';
import type { LessonExportPort, LessonExportRequest, LessonExportResult, WhiteboardIntegrationPorts } from '@/views/board/ports';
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
  localStorage.removeItem('feiyu-grind:board-playback');
  vi.useRealTimers();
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

async function harness(options: {
  exportLesson?: LessonExportPort;
  integrations?: WhiteboardIntegrationPorts;
  empty?: boolean;
  action?: Action;
  last?: boolean;
  autoPlay?: boolean;
} = {}) {
  const listeners = new EventTarget();
  const events = {
    subscribe(name: string, cb: (payload: unknown) => void) {
      const listener = (event: Event): void => cb((event as CustomEvent).detail);
      listeners.addEventListener(name, listener);
      return () => listeners.removeEventListener(name, listener);
    },
  } as unknown as GrindEventBus;
  const emit = <K extends keyof GrindEventMap>(name: K, detail: GrindEventMap[K]): void => {
    listeners.dispatchEvent(new CustomEvent(name, { detail }));
  };
  const onBack = vi.fn();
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
  if (!options.empty) await service.addSegment(sessionKey, {
    kind: 'lesson',
    title: '从合力到加速度',
    steps: options.action ? [{ say: '看这一行。', do: options.action }] : [
      { say: '先看合力与加速度。', do: { type: 'write', id: 'w1', text: '合力改变速度，$F = ma$' } },
      { say: '看这条曲线。', do: { type: 'plot', id: 'plot1', fn: 'x^2', xMin: 0, xMax: 4 } },
      {
        say: '你选哪个？',
        do: { type: 'ask', question: '力越大加速度？', options: ['越大', '越小'], answer: '越大', replies: ['对，F等于ma。', '不对，二者成正比。', '答案是越大。'] },
      },
    ],
    last: options.last ?? false,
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
    events,
    onBack,
    points: ['合力的方向'],
    autoPlay: options.autoPlay,
    integrations: options.exportLesson ? { exportLesson: options.exportLesson } : options.integrations,
    glass: true,
  });
  (owner as unknown as ObsidianComponent).addChild(view);
  await view.whenReady();
  return { emit, onBack, view, owner, service, persistence, classroom, prompts, voice, container, sessionKey, courseId, lessonId };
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
    expect(pop.querySelector('.dt2-wb-rates')).not.toBeNull();
    expect(pop.querySelectorAll('.dt2-wb-rates button')).toHaveLength(5);
    expect(pop.querySelector('.dt2-wb-font')).not.toBeNull();
    expect(pop.querySelector('[data-dt2-plain="on"]')).not.toBeNull();
    expect(view.el.querySelector('.dt2-cols > .dt2-board-col > .dt2-wb-root')).not.toBeNull();
    const glassOff = pop.querySelector<HTMLButtonElement>('[data-dt2-glass="off"]')!;
    const glassOn = pop.querySelector<HTMLButtonElement>('[data-dt2-glass="on"]')!;
    expect(glassOn.getAttribute('aria-pressed')).toBe('true');
    glassOff.click();
    expect(view.el.dataset.dt2Back).not.toBe('glass');
    expect(glassOff.getAttribute('aria-pressed')).toBe('true');
    glassOn.click();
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

    const rateBtn = view.el.querySelector<HTMLButtonElement>('.dt2-wb-rates button[data-rate="1.5"]')!;
    rateBtn.click();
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
    expect(service.requireView(sessionKey).lecture.raised).toBeFalsy();
    expect(service.requireView(sessionKey).lecture.hands ?? []).toHaveLength(0);

    const circled = { at: 's1:0', spots: ['u0-3'], words: '合力改变速度' };
    view.setCircled(circled);
    expect(view.el.querySelectorAll('.dsh-grind-wb-spot-lit').length).toBeGreaterThan(0);
    expect(view.el.querySelector('[data-role="circled-chip"]')?.textContent).toContain('合力改变速度');

    const input = view.el.querySelector<HTMLInputElement>('[data-role="question-input"]')!;
    input.value = '圈住的这一步为什么成立？';
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-send-question')!.click();
    await settleAsync(25);
    const latestHands = service.requireView(sessionKey).lecture.hands ?? [];
    expect(latestHands).toHaveLength(1);
    expect(latestHands.at(-1)?.asked?.words).toBe('合力改变速度');
    expect(prompts.at(-1)?.expectedTool).toBe('whiteboard_teach');
    expect(prompts.at(-1)?.text).toContain('圈住的这一步为什么成立？');
  });

  it('interrupts locally, resumes on toggle or Escape and submits a quick question only once', async () => {
    const { view, classroom, service, sessionKey } = await harness();
    const raise = vi.spyOn(classroom, 'raiseHand');
    const ask = vi.spyOn(classroom, 'ask');
    const resume = vi.spyOn(view.player, 'resume');
    const hand = view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-raise-hand')!;
    const question = view.el.querySelector<HTMLTextAreaElement>('[data-role="question-input"]')!;
    view.player.play();
    hand.click();
    expect(view.player.getView().phase).toBe('interrupted');
    hand.click();
    hand.click();
    question.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(resume).toHaveBeenCalledTimes(2);
    expect(hand.getAttribute('aria-expanded')).toBe('false');
    expect(raise).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
    expect(service.requireView(sessionKey).lecture.hands ?? []).toHaveLength(0);
    hand.click();
    const chips = view.el.querySelectorAll<HTMLButtonElement>('.dsh-grind-wb-quick-ask button');
    expect(chips).toHaveLength(3);
    chips[0]!.click();
    expect(document.activeElement).toBe(question);
    expect(question.value).toBe('举个例子');
    const send = view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-send-question')!;
    send.click();
    send.click();
    expect(view.el.querySelector('[data-role="status"]')?.textContent).toBe('正在请导师解答…');
    await settleAsync();
    expect(ask).toHaveBeenCalledExactlyOnceWith(sessionKey, { text: '举个例子' });
    expect(service.requireView(sessionKey).lecture.hands).toHaveLength(1);
    expect(hand.getAttribute('aria-expanded')).toBe('false');
    expect(resume).toHaveBeenCalledTimes(2);
  });

  it('keeps a failed question editable and surfaces its error', async () => {
    const { view, classroom } = await harness();
    vi.spyOn(classroom, 'ask').mockRejectedValueOnce(new Error('发送失败'));
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-raise-hand')!.click();
    const input = view.el.querySelector<HTMLTextAreaElement>('[data-role="question-input"]')!;
    input.value = '为什么？';
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-send-question')!.click();
    await settleAsync();
    expect(input.value).toBe('为什么？');
    expect(view.el.querySelector('[data-role="status"]')?.textContent).toContain('发送失败');
    expect(view.el.querySelector<HTMLElement>('.dt2-wb-raise')!.hidden).toBe(false);
  });

  it('tracks preparation, filters events, retries and plays the first incoming lesson', async () => {
    vi.useFakeTimers();
    const onOpenSample = vi.fn(), onTitleLoaded = vi.fn();
    const { view, service, sessionKey, courseId, classroom, emit, onBack } = await harness({
      empty: true, integrations: { onOpenSample, onTitleLoaded, getDefaultRate: () => 1.5 },
    });
    const start = { courseId, runId: 'run1' as RunId, revision: 2, kind: 'teaching' as const };
    emit('run:started', start);
    const card = (): HTMLElement => view.el.querySelector<HTMLElement>('.dt2-wb-wait')!;
    expect(card().querySelector('.dt2-face')).not.toBeNull();
    expect(card().textContent).toContain('导师正在备课写板书…');
    expect(card().textContent).toContain('合力的方向');
    expect(onTitleLoaded).toHaveBeenCalledExactlyOnceWith('牛顿第二定律');
    expect(view.player.getView().rate).toBe(1.5);
    await vi.advanceTimersByTimeAsync(2000);
    expect(card().textContent).toContain('2 秒');
    card().querySelector('button')!.click();
    expect(onOpenSample).toHaveBeenCalledOnce();
    const failure = { ...start, error: { code: 'timeout' as const, message: '连接超时' } };
    emit('run:error', { ...failure, courseId: 'other' as CourseId });
    emit('run:error', { ...failure, runId: 'older' as RunId });
    expect(card().textContent).not.toContain('连接超时');
    emit('run:error', failure);
    expect(card().textContent).toContain('连接超时');
    const retry = vi.spyOn(classroom, 'continueLesson').mockResolvedValueOnce();
    card().querySelectorAll('button')[1]!.click();
    expect(onBack).toHaveBeenCalledOnce();
    card().querySelector<HTMLButtonElement>('.dsh-grind-wb-retry')!.click();
    expect(retry).toHaveBeenCalledExactlyOnceWith(sessionKey);
    expect(card().textContent).not.toContain('连接超时');
    emit('agent:status-changed', { courseId, status: 'running' });
    await service.addSegment(sessionKey, {
      kind: 'lesson', title: '开始', last: false, steps: [{ say: '牛顿定律', do: { type: 'write', id: 'a', text: 'F=ma' } }],
    });
    expect(card()).toBeNull();
    expect(view.player.getView().phase).toBe('playing');
    expect(onTitleLoaded).toHaveBeenCalledOnce();
  });

  it('offers retry after an idle timeout and respects disabled autoplay', async () => {
    vi.useFakeTimers();
    const { view, service, sessionKey } = await harness({ empty: true, autoPlay: false });
    await vi.advanceTimersByTimeAsync(31_000);
    expect(view.el.querySelector('.dt2-wb-wait')?.textContent).toContain('再叫一次');
    await service.addSegment(sessionKey, {
      kind: 'lesson', title: '开始', last: false, steps: [{ say: '定律', do: { type: 'write', id: 'a', text: 'F=ma' } }],
    });
    expect(view.player.getView().phase).toBe('ready');
  });

  it('uses only the inline schematic guess and advances on reveal', async () => {
    const { view } = await harness({ action: { type: 'schematic', id: 'test', circuit: branchCircuit(), guess: '电流是多少？' } });
    view.player.play();
    expect(view.player.getView().phase).toBe('guessing');
    expect(view.el.querySelector('[data-panel="guess"]')).toBeNull();
    view.el.querySelector<HTMLButtonElement>('[data-dc-action="reveal-guess"]')!.click();
    expect(view.player.getView().phase).not.toBe('guessing');
  });

  it('keeps the retell session connected to run changes and one-shot circle requests', async () => {
    const running = vi.fn(), picked = vi.fn();
    const { view, emit, courseId } = await harness({ integrations: {
      renderRetell: (host, ctx) => {
        const request = host.appendChild(document.createElement('button'));
        request.dataset.role = 'request-spot';
        ctx.owner.registerDomEvent(request, 'click', () => {
          ctx.onCoveredChange?.(false);
          ctx.requestBoardSpot?.(picked);
        });
        ctx.onCoveredChange?.(true);
        return ctx.subscribeRunning?.(running);
      },
    } });
    const toggle = view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-toggle-retell')!;
    toggle.click();
    expect(view.el.querySelector('.dt2-wb-board.is-board-covered')).not.toBeNull();
    expect(running).toHaveBeenLastCalledWith(false);
    emit('agent:status-changed', { courseId, status: 'running' });
    expect(running).toHaveBeenLastCalledWith(true);
    view.el.querySelector<HTMLButtonElement>('[data-role="request-spot"]')!.click();
    expect(view.el.dataset.circleMode).toBe('true');
    expect(view.el.querySelector('.dt2-wb-board.is-board-covered')).toBeNull();
    const spot = { at: 's1:0', spots: ['u0-3'], words: '合力' };
    view.setCircled(spot);
    view.setCircled(null);
    expect(view.el.dataset.circleMode).toBe('false');
    expect(picked).toHaveBeenCalledExactlyOnceWith(spot);
    toggle.click();
    emit('agent:status-changed', { courseId, status: 'idle' });
    expect(running).toHaveBeenCalledTimes(2);
  });

  it('preserves a chalk revision when the learner asks about their edits', async () => {
    const mount = vi.spyOn(boardMount, 'mountChalkBoard').mockImplementation(() => () => undefined);
    const { view, classroom, sessionKey } = await harness({ action: {
      type: 'chalk', domain: 'incline', id: 'slope', parts: [
        { kind: 'plane', id: 'p', angle: 30, g: 10, static: 1 },
        { kind: 'block', id: 'b', on: 'p', m: 2, state: 'rest' },
      ],
    } });
    const ask = vi.spyOn(classroom, 'ask').mockResolvedValue(view.view!);
    view.player.play();
    const props = mount.mock.calls.at(-1)![1];
    const edit: Revise = { type: 'revise', target: 'slope', focus: ['p'] };
    if ('item' in props) props.onAsk?.('看看修改', edit);
    expect(ask).toHaveBeenCalledExactlyOnceWith(sessionKey, { text: '看看修改', edit });
  });

  it('offers continuation only between parts when no run is active', async () => {
    const { view, emit, classroom, courseId, sessionKey } = await harness({ action: { type: 'write', id: 'a', text: '开始' } });
    const more = vi.spyOn(classroom, 'continueLesson').mockResolvedValue();
    view.player.setInstant(true);
    view.player.play();
    view.player.nextStep();
    expect(view.player.getView().phase).toBe('part-end');
    expect(view.el.querySelector('.dsh-grind-wb-continue')?.textContent).toBe('继续讲');
    emit('run:started', { courseId, runId: 'r' as RunId, kind: 'teaching', revision: 1 });
    expect(view.el.querySelector('.dsh-grind-wb-continue')).toBeNull();
    emit('run:finished', { courseId, runId: 'r' as RunId, stopReason: 'end_turn', revision: 2 });
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-continue')!.click();
    expect(more).toHaveBeenCalledExactlyOnceWith(sessionKey);
  });

  it('offers lesson actions and pace controls with the current course and lesson', async () => {
    const onOpenQuiz = vi.fn(), onOpenWork = vi.fn(), onNextLesson = vi.fn(), onSetPace = vi.fn(async () => undefined);
    const { view, courseId, lessonId, onBack } = await harness({
      action: { type: 'write', id: 'a', text: '总结' }, last: true,
      integrations: { onOpenQuiz, onOpenWork, onNextLesson, onSetPace },
    });
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-slower')!.click();
    expect(onSetPace).toHaveBeenCalledWith(courseId, lessonId, 'slower');
    view.player.setInstant(true);
    view.player.play();
    view.player.nextStep();
    expect(view.player.getView().phase).toBe('done');
    expect(view.el.querySelector('.dt2-wb-end .dt2-wb-burst')).not.toBeNull();
    const buttons = view.el.querySelectorAll<HTMLButtonElement>('.dt2-wb-endcard button');
    expect([...buttons].map(btn => btn.textContent)).toEqual(['去做小测', '去写作业', '换我来讲', '下一节', '返回路线']);
    buttons.forEach(btn => btn.click());
    for (const fn of [onOpenQuiz, onOpenWork, onNextLesson]) expect(fn).toHaveBeenCalledWith(courseId, lessonId);
    expect(onBack).toHaveBeenCalledOnce();
    expect(view.el.querySelector('.dsh-grind-wb-toggle-retell')?.getAttribute('aria-pressed')).toBe('true');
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
    const { classroom, courseId } = await harness();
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
      route: { kind: 'whiteboard', courseId, lessonId: 'l1' },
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
    expect(ctx.updateChrome).toHaveBeenCalledWith({ lessonTitle: '牛顿第二定律' });
    await mounted.dispose?.();
    expect(container.querySelector('.dsh-grind-wb')).toBeNull();
    (owner as unknown as ObsidianComponent).unload();
  });
});

describe('question cover and playback', () => {
  const ask: BoardAsk = {
    type: 'ask', question: '月亮自己发光吗？', options: ['会', '不会'], answer: '不会',
    replies: ['不对。月亮反射太阳光。', '对。月亮反射太阳光。', '想想太阳的作用。'],
  };
  const click = (view: WhiteboardClassroomView, selector: string) =>
    view.el.querySelector<HTMLButtonElement>(selector)!.click();

  it('defaults to an uncovered question and remembers the setting for the next question', async () => {
    const { view } = await harness({ action: ask });
    view.player.play();
    view.player.skip();
    expect(view.el.querySelector('.dt2-wb-closed')).toBeNull();
    expect(view.el.querySelector('[data-dt2-cover-ask="off"]')?.getAttribute('aria-pressed')).toBe('true');
    click(view, '.dsh-grind-wb-toggle-tune');
    click(view, '[data-dt2-cover-ask="on"]');
    expect(view.el.querySelector('.dt2-wb-closed')).toBeNull();
    const { view: next } = await harness({ action: ask });
    next.player.play();
    next.player.skip();
    expect(next.el.querySelectorAll('.dt2-wb-ask')).toHaveLength(1);
    expect(next.el.querySelector('.dt2-wb-board[inert][aria-hidden="true"]')).not.toBeNull();
    expect(next.el.querySelector('.dt2-wb-float[inert]')).not.toBeNull();
    expect(document.activeElement).toBe(next.el.querySelector('.dt2-wb-closed .dsh-grind-wb-choice'));
    expect(next.el.querySelector('.dt2-wb-dock')?.closest('[inert]')).toBeNull();
    click(next, '.dsh-grind-wb-choice');
    expect(next.el.querySelector('.dt2-wb-closed .dsh-grind-wb-skip:disabled')).not.toBeNull();
    await settleAsync();
    expect(next.el.querySelector('.dt2-wb-closed')).toBeNull();
    expect(next.el.querySelector('.dt2-wb-board[inert]')).toBeNull();
    expect(next.el.querySelectorAll('.dt2-wb-ask')).toHaveLength(1);
    expect(next.el.querySelector('.dt2-wb-board .is-wrong .dt2-wb-choice-body')?.textContent).toBe('会');
  });

  it('keeps the same draft through peek, re-cover, hand, redraw, disabling and submission', async () => {
    const { view, service, sessionKey } = await harness({ action: { type: 'ask', question: '怎么算？' } });
    click(view, '[data-dt2-cover-ask="on"]');
    view.player.play();
    view.player.skip();
    const panel = view.el.querySelector<HTMLElement>('.dt2-wb-closed')!;
    const input = panel.querySelector('textarea')!;
    input.value = '先算路程';
    const peek = panel.querySelector<HTMLButtonElement>('[data-dt2-wb-act="peek-board"]')!;
    expect(peek.textContent).toBe('看一眼白板');
    peek.click();
    expect(panel.hasAttribute('data-peek')).toBe(true);
    expect(peek.getAttribute('aria-expanded')).toBe('true');
    expect(view.el.querySelector('.dt2-wb-board')?.hasAttribute('aria-hidden')).toBe(false);
    peek.click();
    expect(panel.hasAttribute('data-peek')).toBe(false);
    click(view, '.dsh-grind-wb-raise-hand');
    expect(panel.hidden).toBe(true);
    expect(view.el.querySelector('.dt2-wb-board[inert]')).toBeNull();
    expect(document.activeElement).toBe(view.el.querySelector('[data-role="question-input"]'));
    click(view, '.dsh-grind-wb-raise-hand');
    await settleAsync();
    expect(panel.hidden).toBe(false);
    expect(panel.querySelector('textarea')).toBe(input);
    click(view, '[data-dt2-cover-ask="off"]');
    expect(panel.hasAttribute('data-peek')).toBe(true);
    expect(panel.querySelector('.dt2-wb-peek')).toBeNull();
    expect(input.value).toBe('先算路程');
    click(view, '.dsh-grind-wb-answer-submit');
    await settleAsync();
    expect(service.requireView(sessionKey).segments[0]?.reply).toBe('先算路程');
    expect(view.el.querySelector('.dt2-wb-closed')).toBeNull();
  });

  it('keeps a failed reply retryable under the cover even without browser storage', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const { view, classroom } = await harness({ action: ask });
    click(view, '[data-dt2-cover-ask="on"]');
    view.player.play();
    view.player.skip();
    vi.spyOn(classroom, 'answer').mockRejectedValueOnce(new Error('try again'));
    click(view, '.dsh-grind-wb-skip');
    await settleAsync();
    expect(view.el.querySelector('.dt2-wb-closed .dsh-grind-wb-skip:enabled')).not.toBeNull();
    click(view, '.dsh-grind-wb-skip');
    await settleAsync();
    expect(view.view?.segments[0]?.reply).toBeNull();
    expect(view.el.querySelector('.dt2-wb-closed')).toBeNull();
  });

  it.each(['answer', 'skip'])('returns to the explanation after a hand and an inline %s', async mode => {
    const { view, service, sessionKey } = await harness({ action: ask });
    click(view, '[data-dt2-cover-ask="on"]');
    view.player.play();
    view.player.skip();
    await settleAsync();
    click(view, '.dsh-grind-wb-raise-hand');
    expect(view.el.querySelector('.dt2-wb-closed[hidden]')).not.toBeNull();
    view.el.querySelector<HTMLTextAreaElement>('[data-role="question-input"]')!.value = '提示？';
    click(view, '.dsh-grind-wb-send-question');
    await settleAsync();
    await service.addSegment(sessionKey, { kind: 'answer', title: '提示', steps: [{ say: '想想光源。' }], last: false });
    view.player.skip();
    expect(view.player.getView().phase).toBe('answered');
    expect(view.el.querySelectorAll('.dt2-wb-ask')).toHaveLength(1);
    click(view, mode === 'answer' ? '.dsh-grind-wb-choice' : '.dsh-grind-wb-skip');
    await settleAsync();
    click(view, '[aria-label="回到刚才讲到的地方"]');
    expect(view.player.getView()).toMatchObject({ phase: 'paused', answerNext: true });
    click(view, '[data-dt2-wb-act="play"]');
    expect(view.player.getView().phase).toBe('playing');
    expect(view.el.querySelector('.dt2-wb-bubble')).not.toBeNull();
  });

  it.each(['answer first', 'step first'])('preserves the local cursor, reply and instant explanation with concurrent input, %s', async order => {
    const { view, service, sessionKey, voice } = await harness({ action: ask });
    await service.addSegment(sessionKey, { kind: 'lesson', title: '下一段', steps: [{ say: '继续。' }], last: true });
    const original = service.requireView(sessionKey);
    view.player.play();
    const answer = () => click(view, '.dsh-grind-wb-choice');
    const step = () => click(view, '.dsh-grind-wb-next');
    for (const act of order === 'answer first' ? [answer, step] : [step, answer]) act();
    await settleAsync();
    expect(view.player.getView().caption).toBe('不对。');
    voice.calls.at(-1)!.options.onEnd();
    expect(view.player.getView().caption).toContain('月亮反射太阳光');
    expect(view.el.querySelector('.dt2-wb-bubble')?.textContent).toContain('月亮反射太阳光');
    for (const latest of [view.view, await service.load(sessionKey)]) {
      expect(latest?.lecture.cursor).toMatchObject({ segmentId: 's3', step: 0 });
      expect(latest?.segments[0]).toMatchObject({ reply: '会', repliedAfter: 2 });
      expect(latest?.segments[2]).toMatchObject({ kind: 'answer', instant: true, anchor: 's1:0' });
    }
    expect(original.segments[0]?.reply).toBeUndefined();
  });

  it.each(['right', 'wrong', 'skipped'])('gates a targeted exercise and shows its %s explanation once', async result => {
    const { view, classroom, service, sessionKey } = await harness({ action: ask });
    const practice: BoardAsk = { ...ask, fixes: [{ for: '会', say: '月亮反射太阳光。', follow: {
      question: '哪一个是光源？', options: ['太阳', '月亮'], answer: '太阳',
      replies: ['太阳自己发光。', '月亮只能反射光。', '光源能自行发光。'],
    } }] };
    // Emulate the optional classroom port until the model is available here.
    let attempt: AskFollowAttempt | undefined;
    const peek = service.peek.bind(service);
    vi.spyOn(service, 'peek').mockImplementation(key => {
      const current = peek(key);
      return current && { ...current, segments: current.segments.map(segment => segment.id === 's1'
        ? { ...segment, steps: [{ say: '想一想。', do: practice }], followup: attempt } : segment) };
    });
    const followup = vi.fn(async (_key: string, _id: string, move: AskFollowMove) => {
      attempt = { for: '会', openedAt: '2026-01-02', ...(move.act === 'open' ? {} :
        { repliedAt: '2026-01-03', reply: move.act === 'skip' ? null : move.reply }) };
    });
    Object.assign(classroom, { followup });
    view.player.play();
    view.player.skip();
    click(view, '.dsh-grind-wb-choice');
    await settleAsync();
    expect(view.el.querySelector('.dt2-wb-board')?.textContent?.match(/月亮反射太阳光/g)).toHaveLength(1);
    const start = '[data-dt2-wb-act="try-followup"]';
    followup.mockRejectedValueOnce(new Error('could not open'));
    click(view, start);
    await settleAsync();
    expect(view.player.getView().phase).toBe('playing');
    click(view, start);
    expect(view.player.getView().phase).toBe('paused');
    await settleAsync();
    expect(followup).toHaveBeenLastCalledWith(sessionKey, 's1', { act: 'open' });
    expect(view.el.querySelectorAll('[data-dt2-wb-followup="open"] .dt2-choice')).toHaveLength(2);
    expect(view.el.querySelector('.dsh-grind-wb-play:disabled')).not.toBeNull();
    view.player.nextStep();
    view.player.play();
    expect(view.player.getView().phase).toBe('paused');
    const pick = result === 'skipped' ? '[data-dt2-wb-act="skip-followup"]'
      : `.dt2-wb-followup [data-choice-index="${result === 'right' ? 0 : 1}"]`;
    followup.mockRejectedValueOnce(new Error('could not save'));
    click(view, pick);
    await settleAsync();
    expect(view.el.querySelector('.dsh-grind-wb-play:disabled')).not.toBeNull();
    expect(view.el.querySelector(pick)?.matches(':enabled')).toBe(true);
    click(view, pick);
    await settleAsync();
    expect(view.el.querySelector(`[data-dt2-wb-followup="${result}"]`)?.textContent)
      .toContain(result === 'right' ? '太阳自己发光。' : result === 'wrong' ? '月亮只能反射光。' : '光源能自行发光。');
    expect(view.player.getView().phase).toBe('playing');
    expect(view.el.querySelector('.dsh-grind-wb-play:enabled')).not.toBeNull();
  });
});

describe('board state during requests', () => {
  it('remembers selected pace and rate, and rejects corrupt stored values', async () => {
    const { view } = await harness();
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-pace')!.click();
    view.el.querySelector<HTMLButtonElement>('.dt2-wb-rates button[data-rate="1.25"]')!.click();
    const next = await harness();
    expect(next.view.player.getView()).toMatchObject({ pace: 'step', rate: 1.25 });
    localStorage.setItem('feiyu-grind:board-playback', JSON.stringify({ pace: 'unknown', rate: 40 }));
    expect((await harness()).view.player.getView()).toMatchObject({ pace: 'flow', rate: 1 });
  });

  it('resumes on body Escape and captures a spoken selection before moving focus', async () => {
    const { view, service, sessionKey } = await harness();
    view.player.play();
    view.setCircleMode(true);
    expect(view.player.getView().phase).toBe('interrupted');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(view.el.dataset.circleMode).toBe('false');
    expect(view.player.getView().phase).toBe('playing');
    view.player.setReading(true);
    await settleAsync();
    const spoken = view.el.querySelector<HTMLElement>('[data-at="s1:0/said"] .dt2-wb-spoken')!;
    const range = document.createRange();
    range.selectNodeContents(spoken);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
    view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-raise-hand')!.click();
    expect(view.el.querySelector('[data-role="circled-chip"]')?.textContent).toContain('先看合力');
    expect(service.requireView(sessionKey).lecture.hands ?? []).toHaveLength(0);
  });

  it('does not restore an old unanswered snapshot after the reply lands', async () => {
    const { view, classroom, service, sessionKey } = await harness();
    view.player.play();
    view.player.nextStep();
    view.player.nextStep();
    await settleAsync();
    const original = service.requireView(sessionKey);
    let release!: () => void;
    vi.spyOn(classroom, 'load').mockImplementationOnce(() => new Promise(resolve => { release = () => resolve(original); }));
    const refreshing = view.refresh();
    const answer = vi.spyOn(classroom, 'answer');
    const skip = view.el.querySelector<HTMLButtonElement>('.dsh-grind-wb-skip')!;
    skip.click();
    skip.click();
    await settleAsync();
    release();
    await refreshing;
    expect(answer).toHaveBeenCalledOnce();
    expect(view.view?.segments[0]?.reply).toBeNull();
    expect(view.el.querySelector('[data-role="caption"]')?.textContent).not.toContain('导师正在看你写的');
  });

  it('shows elapsed minutes and a longer wait notice without replacing the running card', async () => {
    vi.useFakeTimers();
    const { view, emit, courseId } = await harness({ empty: true });
    emit('agent:status-changed', { courseId, status: 'running' });
    await vi.advanceTimersByTimeAsync(151000);
    const message = view.el.querySelector('.dt2-wb-waited')?.textContent;
    expect(message).toContain('2分31秒');
    expect(message).toContain('不用重来');
  });

  it('reports save failure, blocks stale exports, then retries the still pending changes', async () => {
    const exportLesson = vi.fn(async () => ({}));
    const { view, classroom } = await harness({ exportLesson });
    vi.spyOn(classroom, 'applyJots').mockRejectedValueOnce(new Error('device busy'));
    view.applyJotEdit({ put: [{ id: 'n', kind: 'text', at: 's1:0', unit: 800, color: 'ink', x: 12, y: 15, text: 'Note' }], drop: [] });
    expect(await view.exportSavedNotes()).toBeNull();
    expect(view.el.querySelector('[data-role="status"]')?.textContent).toContain('还没保存好');
    expect(exportLesson).not.toHaveBeenCalled();
    await view.exportSavedNotes();
    expect(exportLesson).toHaveBeenCalledOnce();
    expect(view.el.hasAttribute('data-jots-unsaved')).toBe(false);
  });
});
