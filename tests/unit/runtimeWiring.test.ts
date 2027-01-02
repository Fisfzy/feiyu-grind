import { WorkspaceLeaf as MockLeaf } from '@test/obsidian/mock';
import { makeBinaryMockApp, makeCourseWithPlan } from '@test/unit/vault/testUtils';
import { Component, type WorkspaceLeaf } from 'obsidian';
import { afterEach, expect, it, vi } from 'vitest';

import * as providers from '@/acp/providers';
import { attachCourseFiles, composerBook } from '@/app/courseMaterials';
import { GrindEventBus } from '@/app/GrindEvents';
import { createGrindRuntime, type GrindRuntime, type GrindRuntimeOptions } from '@/app/GrindRuntime';
import { createDocumentRenderPort, createWhiteboardVoiceAdapter } from '@/app/runtimeIntegrations';
import type { ACPSession } from '@/contracts/agent';
import type { GrindController } from '@/contracts/controller';
import { GrindError } from '@/contracts/errors';
import { asAcpSessionId, asCourseId, courseLessonKey, createRunId } from '@/contracts/ids';
import { DEFAULT_GRIND_SETTINGS } from '@/contracts/settings';
import { InMemoryArtifactStore } from '@/core/documents/artifacts';
import { toCourseBook } from '@/core/library';
import type { Step } from '@/core/model/lecture/types';
import { lessonProtocolText, tutorProtocolText } from '@/core/protocols';
import * as lectureTools from '@/core/tools/lecture';
import * as playback from '@/core/voice/playback';
import type { VoiceSuite } from '@/core/voice/suite';
import * as png from '@/platform/documents/png';
import { pngFile } from '@/platform/documents/png';
import { GrindView } from '@/views/shell/GrindView';

const courseId = asCourseId('runtime-course');
const key = courseLessonKey(courseId, 'l1');
const call = () => ({ courseId, runId: createRunId(), signal: new AbortController().signal });
const runtimes: GrindRuntime[] = [];

async function setup(options: Partial<GrindRuntimeOptions> = {}) {
  const app = makeBinaryMockApp();
  const events = new GrindEventBus();
  const settings = { ...DEFAULT_GRIND_SETTINGS, picturesEnabled: false };
  const runtime = createGrindRuntime({ app, events, getSettings: () => settings, ...options });
  runtimes.push(runtime);
  await runtime.ready;
  return { runtime, events, settings, app };
}

async function plan(runtime: GrindRuntime, kind: 'lesson' | 'test' = 'lesson') {
  const course = makeCourseWithPlan(courseId);
  course.plan!.lessons[0]!.kind = kind;
  await runtime.module.store.start({ sessionId: courseId, kind: 'short', topic: course.topic, locale: 'zh' });
  await runtime.module.store.change(courseId, () => ({ plan: course.plan, confirmedAt: course.createdAt, open: 'l1' }));
}

afterEach(async () => {
  for (const runtime of runtimes.splice(0)) await runtime.dispose();
  vi.restoreAllMocks();
});

it('wakes teaching on prepare-ahead, hand, question and reteach and tracks overlapping runs', async () => {
  const prompt = vi.fn(async () => ({ prompted: true }));
  const { runtime, events } = await setup({ promptBridge: prompt });
  await plan(runtime);
  const { classroom, lectureService } = runtime;
  await classroom.openLesson(courseId, 'l1');
  prompt.mockClear();
  await lectureService.addSegment(key, { kind: 'lesson', title: 'Limits', steps: [{ say: 'Look at x.' }], last: false });
  const notify = vi.spyOn(classroom, 'notifyRunEnded');
  const runs = [createRunId(), createRunId()];
  const finish = (runId: ReturnType<typeof createRunId>) =>
    events.emit('run:finished', { courseId, runId, revision: 1, stopReason: 'end_turn' });
  for (const runId of runs) events.emit('run:started', { courseId, runId, revision: 1, kind: 'teaching' });
  finish(runs[0]!);
  const cursor = { segmentId: 's1', step: 0 };
  await classroom.reportCursor(key, cursor, 1);
  expect(prompt).not.toHaveBeenCalled();
  finish(runs[1]!);
  expect(notify).toHaveBeenCalledWith(key);
  await classroom.reportCursor(key, cursor, 1);
  await classroom.raiseHand(key);
  await classroom.ask(key, { text: 'Why?' });
  await classroom.reteach(key, 'Try again');
  expect(prompt).toHaveBeenCalledTimes(4);
  expect(prompt).toHaveBeenCalledWith(courseId, expect.stringContaining('Why?'), expect.objectContaining({ kind: 'teaching' }));
  await vi.waitFor(async () => expect((await runtime.repos.activity.list())[0]?.steps).toBe(2));
  await classroom.startStandalone({ sessionId: 'solo', topic: 'Limits', locale: 'en' });
  expect(prompt).toHaveBeenLastCalledWith('solo', expect.stringContaining('Limits'), expect.objectContaining({ kind: 'teaching' }));
});

it('uses app secrets, binds lecture tools to the open course and resolves allowed material', async () => {
  const registration = vi.spyOn(lectureTools, 'registerLectureTools');
  const providersCreated = vi.spyOn(providers, 'createAgentProviderRegistry');
  const { app, runtime } = await setup();
  expect(providersCreated).toHaveBeenCalledWith(expect.objectContaining({ secretStorage: app.secretStorage }));
  const hooks = registration.mock.calls[0]![1];
  await plan(runtime);
  const { book } = await runtime.shelf.importTextFile({ name: 'limits.md', bytes: new TextEncoder().encode('A limit example') });
  await runtime.shelf.access.grantBook(courseId, book);
  const cuts = [{ page: 1, x: 0, y: 0, w: 1, h: 1 }];
  await runtime.module.store.change(courseId, () => ({
    books: [{ ...toCourseBook(book), article: { parts: [{ id: 'f1', kind: 'figure', no: '1', text: 'Example', cuts }] } }],
    exam: { files: [book], papers: [{ key: 'a', book: book.id, name: 'Exam', from: 1, to: 1,
      questions: [{ id: 'a1', at: [1, 0], no: '1', start: 'A limit', cuts }] }] },
  }));
  runtime.classroom.bindActiveLesson(courseId, 'l3');
  expect(hooks.sessionKeyFor!(call(), undefined, 'lesson')).toBe(key);
  expect(hooks.sessionKeyFor!(call(), 'l2', 'lesson')).toBe(courseLessonKey(courseId, 'l2'));
  expect(hooks.nextHint!(key)).toBeTruthy();
  expect(hooks.canSeeImages!(call())).toBe(false);
  const steps: Step[] = [
    { say: 'Page', do: { type: 'page', id: 'p', book: book.id, page: 1 } },
    { say: 'Exam', do: { type: 'exam', id: 'q', q: 'a1' } },
    { say: 'Clip', do: { type: 'clip', id: 'c', part: 'f1' } },
  ];
  const page = await hooks.pageOf!(key, steps, new Map());
  expect(page!(book.id, 1)).toMatchObject({ lines: expect.any(Array) });
  expect(typeof page!(book.id, 2)).toBe('string');
  expect((await hooks.questionOf!(key, steps, new Map()))!('a1')).toHaveLength(1);
  expect((await hooks.clipOf!(key, steps, new Map()))!({ part: 'f1' })).toHaveLength(1);
  const named = await hooks.named!(key, steps);
  for (const item of named.slice(1)) expect(item.do).toMatchObject({ book: book.id, cuts });
});

it('reopens a crashed session, splits protocols, refreshes launch settings and revokes on deletion', async () => {
  const registration = vi.spyOn(lectureTools, 'registerLectureTools');
  const { runtime, events, settings } = await setup();
  await plan(runtime);
  const service = runtime.getSessionService();
  const prompt = vi.fn<ACPSession['prompt']>().mockResolvedValue({ stopReason: 'end_turn' });
  const status = vi.fn();
  events.on('agent:status-changed', status);
  let active: ACPSession | undefined;
  const open = vi.spyOn(service, 'openCourseSession').mockImplementation(async () => {
    active = {
      courseId, state: 'idle', acpSessionId: asAcpSessionId('reused'), agentId: 'demo',
      capabilities: { images: true }, prompt, close: vi.fn(async () => undefined),
    } as unknown as ACPSession;
    return active;
  });
  vi.spyOn(service, 'getSession').mockImplementation(() => active);
  const send = () => runtime.module.promptBridge!(courseId, 'Teach', { kind: 'teaching' });
  prompt.mockRejectedValueOnce(new GrindError('agent_crashed', 'Process exited'));
  await expect(send()).rejects.toMatchObject({ code: 'agent_crashed' });
  expect(status).toHaveBeenLastCalledWith({ courseId, status: 'crashed' });
  await send();
  await send();
  expect(open).toHaveBeenCalledTimes(2);
  expect(registration.mock.calls[0]![1].canSeeImages!(call())).toBe(true);
  const protocol = lessonProtocolText(runtime.module.store.getCachedCourse(courseId));
  expect(prompt.mock.calls[1]![0]).toContain(protocol);
  expect(prompt.mock.calls[2]![0]).not.toContain(protocol);
  expect(new TextEncoder().encode(open.mock.calls[0]![0].protocolText).length).toBeLessThan(30_000);
  Object.assign(active!, { state: 'error' });
  await send();
  settings.customArgs = ['changed'];
  await send();
  expect(open).toHaveBeenCalledTimes(4);
  await runtime.module.course.setStudyMode(courseId, 'review');
  await runtime.reconnectCourse(courseId);
  await send();
  expect(open).toHaveBeenCalledTimes(5);
  expect(open.mock.calls.at(-1)![0].protocolText).toContain(tutorProtocolText(true));
  expect(prompt.mock.calls.at(-1)![0]).toContain(tutorProtocolText(true));
  events.emit('course:deleted', { courseId });
  await vi.waitFor(() => expect(runtime.getRoute(courseId)).toBeUndefined());
});

it('shares one resolved voice for prefetch and playback and gives each sentence one terminal callback', async () => {
  const prepare = vi.fn();
  const dispose = vi.fn();
  const choose = vi.spyOn(playback, 'chosenVoice').mockResolvedValue({
    silent: false, prepare, dispose,
    speak: (_text, opts) => {
      opts.onFail();
      opts.onEnd();
      return () => undefined;
    },
  });
  const prefs = { voice: 'system' };
  const listeners = new Set<() => void>();
  const suite = {
    prefs,
    version: 0,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  } as unknown as VoiceSuite;
  const adapter = createWhiteboardVoiceAdapter(suite, () => 'en');
  const onTrouble = vi.fn();
  adapter.setObserver({ onTrouble });
  const opts = { rate: 1, onStart: vi.fn(), onProgress: vi.fn(), onFail: vi.fn(), onEnd: vi.fn() };
  adapter.prepare!(['one', 'two']);
  adapter.speak('one', opts);
  await vi.waitFor(() => expect(opts.onFail).toHaveBeenCalledOnce());
  adapter.speak('two', opts);
  await vi.waitFor(() => expect(opts.onFail).toHaveBeenCalledTimes(2));
  expect(prepare).toHaveBeenCalledWith(['one', 'two']);
  expect(choose).toHaveBeenCalledOnce();
  expect(dispose).not.toHaveBeenCalled();
  expect(opts.onEnd).not.toHaveBeenCalled();
  prefs.voice = 'system:other';
  adapter.prepare!(['three']);
  await vi.waitFor(() => expect(dispose).toHaveBeenCalledOnce());
  // Triggering suite subscriber invalidates cached voice even with identical voice choice
  listeners.forEach((fn) => fn());
  await vi.waitFor(() => expect(dispose).toHaveBeenCalledTimes(2));
  adapter.prepare!(['four']);
  await vi.waitFor(() => expect(choose).toHaveBeenCalledTimes(3));
  // Verify onTrouble callback forwards trouble message
  const troubleCb = choose.mock.calls[0]![2];
  troubleCb('offline', 'down');
  expect(onTrouble).toHaveBeenCalledWith(expect.stringContaining('down'), 'offline');
  adapter.dispose();
  await vi.waitFor(() => expect(dispose).toHaveBeenCalledTimes(3));
});

it.each(['lesson', 'test'] as const)('resumes a %s from Home into its own route', async (kind) => {
  const { runtime, app, events } = await setup({ promptBridge: async () => ({ prompted: true }) });
  await plan(runtime, kind);
  const open = vi.spyOn(runtime.module.course, 'openLessonAsync');
  const view = new GrindView(new MockLeaf() as unknown as WorkspaceLeaf, {
    app, events, controller: {} as GrindController, routes: { home: runtime.shellRoutes.home! },
  });
  view.load();
  try {
    await view.whenIdle();
    await vi.waitFor(() => expect(view.containerEl.querySelector('[data-dt2-action="resume"]')).toBeTruthy());
    view.containerEl.querySelector<HTMLButtonElement>('[data-dt2-action="resume"]')!.click();
    await vi.waitFor(() => expect(view.navigator.current).toEqual({
      kind: kind === 'test' ? 'course' : 'whiteboard', courseId, lessonId: 'l1',
    }));
    expect(open).toHaveBeenCalledTimes(kind === 'lesson' ? 1 : 0);
  } finally {
    view.unload();
  }
});

it('navigates after saving while the first course turn is still pending', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => { finish = resolve; });
  const promptBridge = vi.fn(async () => { await pending; return { prompted: true }; });
  const { app, runtime, events } = await setup({ promptBridge });
  const view = new GrindView(new MockLeaf() as unknown as WorkspaceLeaf, {
    app, events, controller: {} as GrindController, routes: { home: runtime.shellRoutes.home! },
  });
  view.load();
  try {
    await view.whenIdle();
    await vi.waitFor(() => expect(view.containerEl.querySelector('textarea[name=topic]')).toBeTruthy());
    const topic = view.containerEl.querySelector<HTMLTextAreaElement>('textarea[name=topic]')!;
    topic.value = 'Linear algebra';
    topic.dispatchEvent(new Event('input', { bubbles: true }));
    expect(topic.form?.dataset.ready).toBe('true');
    topic.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(promptBridge).toHaveBeenCalledOnce());
    const route = view.navigator.current;
    if (route.kind !== 'course') throw new Error('Home did not navigate before prompt completion');
    expect(runtime.module.store.getCachedCourse(route.courseId)?.topic).toBe('Linear algebra');
    expect(runtime.module.course.isPromptRunning(route.courseId)).toBe(true);
    finish();
    await vi.waitFor(() => expect(runtime.module.course.isPromptRunning(route.courseId)).toBe(false));
  } finally {
    finish();
    view.unload();
  }
});

it('crops two exam cuts from one render of the source page', async () => {
  const { runtime } = await setup();
  const page = vi.spyOn(runtime.shelf, 'renderPageImage').mockResolvedValue({
    data: pngFile(100, 80, 3, new Uint8Array(100 * 80 * 3)), mimeType: 'image/png',
  });
  const crop = vi.spyOn(png, 'cropPng');
  const render = createDocumentRenderPort(runtime.shelf, runtime.documentBackend);
  const owner = new Component();
  owner.load();
  try {
    await render(document.createElement('div'), {
      type: 'exam', id: 'exam', q: 'a1', book: 'b1234567890',
      cuts: [0, 0.5].map((x) => ({ page: 1, x, y: 0, w: 0.5, h: 0.5 })),
    }, owner);
    expect(page).toHaveBeenCalledOnce();
    expect(crop.mock.calls.map(([, rect]) => rect)).toEqual([
      { x: 0, y: 0, width: 50, height: 40 },
      { x: 50, y: 0, width: 50, height: 40 },
    ]);
  } finally {
    owner.unload();
  }
});

it('creates one shelf book for a batch of photos and keeps scan and material metadata', async () => {
  const { runtime } = await setup({ documentOptions: {
    store: new InMemoryArtifactStore(),
    pdf: {
      extract: async () => ({ ok: true, total: 2, pages: [1, 2].map(() => ({ w: 64, h: 64, lines: [] })), marks: [], labels: null }),
      renderPlates: async () => ({ plates: new Map(), rest: [] }), dispose: async () => undefined,
    },
  } });
  const imported = vi.spyOn(runtime.documentBackend, 'importPhotos');
  const files = [1, 2].map((i) => ({
    name: i + '.png', type: 'image/png',
    arrayBuffer: async () => pngFile(64, 64, 3, new Uint8Array(64 * 64 * 3).fill(i)).buffer,
  } as File));
  const items = await attachCourseFiles(files, runtime.shelf, runtime.documentBackend, call().signal);
  expect(imported).toHaveBeenCalledOnce();
  expect(items).toMatchObject([{ kind: 'photos', status: 'scan', pages: 2 }]);
  const book = await runtime.shelf.requireBook(items[0]!.id);
  expect(await runtime.shelf.getPages(book.id)).toHaveLength(2);
  const pdf = { ...book, kind: 'pdf' as const, scan: undefined, scanAll: [], blank: [] };
  expect(composerBook(pdf).status).toBe('ready');
  for (const metadata of [{ scanAll: [2] }, { blank: [1] }, { scan: { all: [1], todo: [1] } }]) {
    expect(composerBook({ ...pdf, ...metadata }).status).toBe('scan');
  }
  expect(composerBook({ ...pdf, exam: { likely: true, papers: [] } }).role).toBe('exam');
  expect(composerBook({ ...pdf, article: { likely: true, parts: [] } }).role).toBe('article');
});
