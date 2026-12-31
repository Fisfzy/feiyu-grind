import { describe, expect, it, vi } from 'vitest';

import { DefaultGrindController } from '@/app/GrindController';
import { GrindEventBus } from '@/app/GrindEvents';
import type { CourseCallContext, GrindServicePorts } from '@/contracts/controller';
import { GrindError } from '@/contracts/errors';
import type { GrindEventMap, GrindEventName } from '@/contracts/events';
import { asAcpSessionId, asCourseId, asRunId } from '@/contracts/ids';
import { createLogger, MemoryLogSink } from '@/contracts/logger';

function createHarness(ports: Partial<GrindServicePorts> = {}) {
  const events = new GrindEventBus();
  const sink = new MemoryLogSink();
  const logger = createLogger(sink.push, 'test');
  let runCounter = 0;
  const controller = new DefaultGrindController({
    events,
    logger,
    getPorts: () => ports,
    createRunId: () => asRunId(`run-fixed-${++runCounter}`),
  });
  const emitted: { event: GrindEventName; payload: unknown }[] = [];
  const names: GrindEventName[] = [
    'course:created',
    'course:updated',
    'route:updated',
    'lesson:opened',
    'quiz:updated',
    'recall:updated',
    'run:started',
    'run:finished',
    'run:error',
  ];
  for (const name of names) {
    events.on(name, (payload) => emitted.push({ event: name, payload: structuredClone(payload as object) }));
  }
  return { controller, events, emitted, sink, ports };
}

function fullPorts(overrides: Partial<GrindServicePorts> = {}): GrindServicePorts {
  return {
    createCourse: vi.fn(async () => ({ revision: 1 })),
    answerIntake: vi.fn(async () => ({ revision: 2 })),
    updateRoute: vi.fn(async () => ({ revision: 3 })),
    confirmRoute: vi.fn(async () => ({ revision: 4 })),
    openLesson: vi.fn(async () => ({ revision: 5 })),
    ask: vi.fn(async () => ({ revision: 6 })),
    cancelRun: vi.fn(async () => undefined),
    answerQuiz: vi.fn(async () => ({ revision: 7 })),
    answerRecall: vi.fn(async () => ({ cardId: 'c-1', correct: true, due: null })),
    exportLessonNotes: vi.fn(async () => ({ path: 'DSH-Grind/courses/x/notes.md' })),
    ...overrides,
  };
}

const lessonInput = {
  id: 'l1',
  kind: 'lesson' as const,
  title: '基尔霍夫定律',
  goal: '理解节点与回路',
  points: ['KCL'],
  minutes: 20,
  day: 1,
};

describe('DefaultGrindController contracts', () => {
  it('rejects with service_unavailable instead of returning fake data when ports are missing', async () => {
    const { controller } = createHarness({});
    const courseId = asCourseId('c-missing');
    await expect(controller.createCourse({ goal: '学电路', kind: 'short' })).rejects.toMatchObject({ code: 'service_unavailable' });
    await expect(controller.answerIntake(courseId, 'r1', ['a'])).rejects.toMatchObject({ code: 'service_unavailable' });
    await expect(controller.updateRoute(courseId, [lessonInput])).rejects.toMatchObject({ code: 'service_unavailable' });
    await expect(controller.confirmRoute(courseId)).rejects.toMatchObject({ code: 'service_unavailable' });
    await expect(controller.openLesson(courseId, 'l1')).rejects.toMatchObject({ code: 'service_unavailable' });
    await expect(controller.ask(courseId, '问题')).rejects.toMatchObject({ code: 'service_unavailable' });
    await expect(controller.answerQuiz(courseId, 'l1', 1, [0])).rejects.toMatchObject({ code: 'service_unavailable' });
    await expect(controller.answerRecall('card-1', 0)).rejects.toMatchObject({ code: 'service_unavailable' });
    await expect(controller.exportLessonNotes(courseId, 'l1')).rejects.toMatchObject({ code: 'service_unavailable' });
  });

  it('validates inputs before invoking ports', async () => {
    const ports = fullPorts();
    const { controller } = createHarness(ports);
    const courseId = asCourseId('c-valid');
    await expect(controller.createCourse({ goal: '   ', kind: 'short' })).rejects.toBeInstanceOf(GrindError);
    await expect(controller.answerIntake(courseId, '', ['a'])).rejects.toMatchObject({ code: 'validation' });
    await expect(controller.answerIntake(courseId, 'r1', ['1', '2', '3', '4', '5', '6'])).rejects.toMatchObject({ code: 'validation' });
    await expect(controller.openLesson(courseId, 'bad-id')).rejects.toMatchObject({ code: 'validation' });
    await expect(controller.answerQuiz(courseId, 'l1', 0, [1])).rejects.toMatchObject({ code: 'validation' });
    await expect(controller.updateRoute(courseId, [])).rejects.toMatchObject({ code: 'validation' });
    expect(ports.createCourse).not.toHaveBeenCalled();
    expect(ports.updateRoute).not.toHaveBeenCalled();
  });

  it('delegates all view methods and separates courseId from native acpSessionId', async () => {
    const acpSessionId = asAcpSessionId('native-acp-session-xyz');
    const ports = fullPorts({
      createCourse: vi.fn(async (_input, call: CourseCallContext) => {
        expect(call.courseId).toMatch(/^[0-9a-f-]{36}$/);
        return { revision: 1, acpSessionId };
      }),
    });
    const { controller, emitted } = createHarness(ports);
    const created = await controller.createCourse({ goal: '读懂电路', kind: 'short', source: { type: 'text', text: '材料' } });
    expect(created.courseId).not.toBe(acpSessionId);
    expect(created.acpSessionId).toBe(acpSessionId);
    expect(created.runId).toBe('run-fixed-1');

    const courseId = created.courseId;
    await expect(controller.answerIntake(courseId, 'round1', ['选项A', null])).resolves.toMatchObject({ courseId, revision: 2 });
    await expect(controller.updateRoute(courseId, [lessonInput])).resolves.toMatchObject({ courseId, revision: 3 });
    await expect(controller.confirmRoute(courseId)).resolves.toMatchObject({ courseId, revision: 4 });
    await expect(controller.openLesson(courseId, 'l1')).resolves.toMatchObject({ lessonKey: `${courseId}--l1`, revision: 5 });
    await expect(controller.ask(courseId, '为什么并联分流？')).resolves.toMatchObject({ courseId, revision: 6 });
    await expect(controller.answerQuiz(courseId, 'l1', 1, [0, null])).resolves.toMatchObject({ courseId, revision: 7 });
    await expect(controller.answerRecall('card-1', 1)).resolves.toEqual({ cardId: 'c-1', correct: true, due: null });
    await expect(controller.exportLessonNotes(courseId, 'l1')).resolves.toEqual({ path: 'DSH-Grind/courses/x/notes.md' });

    const names = emitted.map((e) => e.event);
    expect(names).toContain('course:created');
    expect(names).toContain('route:updated');
    expect(names).toContain('lesson:opened');
    expect(names).toContain('quiz:updated');
    expect(names).toContain('recall:updated');
  });

  it('serializes concurrent operations on the same course while different courses proceed independently', async () => {
    const order: string[] = [];
    let releaseFirst: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const ports = fullPorts({
      ask: vi.fn(async (_courseId, text: string) => {
        order.push(`start:${text}`);
        if (text === 'first') await gate;
        order.push(`end:${text}`);
        return { revision: 1 };
      }),
    });
    const { controller } = createHarness(ports);
    const courseA = asCourseId('course-A');
    const courseB = asCourseId('course-B');
    const p1 = controller.ask(courseA, 'first');
    const p2 = controller.ask(courseA, 'second');
    const pOther = controller.ask(courseB, 'other');
    await vi.waitFor(() => expect(order).toContain('start:other'));
    expect(order).not.toContain('start:second');
    releaseFirst();
    await Promise.all([p1, p2, pOther]);
    expect(order.indexOf('start:second')).toBeGreaterThan(order.indexOf('end:first'));
  });

  it('cancel aborts the active run, notifies run port and emits cancelled stopReason rather than run:error', async () => {
    let capturedSignal: AbortSignal | undefined;
    const ports = fullPorts({
      ask: vi.fn((_courseId, _text, call) => {
        capturedSignal = call.signal;
        return new Promise<{ revision: number }>((_resolve, reject) => {
          call.signal.addEventListener('abort', () => reject(new GrindError('cancelled', 'cancelled')), { once: true });
        });
      }),
    });
    const { controller, emitted } = createHarness(ports);
    const courseId = asCourseId('cancel-course');
    const pending = controller.ask(courseId, 'stop me').catch((error: unknown) => error);
    await vi.waitFor(() => expect(capturedSignal).toBeDefined());
    await controller.cancel(courseId);
    const error = await pending;
    expect(error).toMatchObject({ code: 'cancelled' });
    expect(capturedSignal?.aborted).toBe(true);
    expect(ports.cancelRun).toHaveBeenCalledWith(courseId, 'run-fixed-1');
    expect(controller.activeRunCount()).toBe(0);
    expect(emitted.some((e) => e.event === 'run:error')).toBe(false);
    expect(emitted.some((e) => e.event === 'run:finished' && (e.payload as GrindEventMap['run:finished']).stopReason === 'cancelled')).toBe(true);
  });

  it('drops queued work cancelled before execution starts', async () => {
    const ports = fullPorts({
      ask: vi.fn((_courseId, _text, call) => new Promise<{ revision: number }>(() => {
        void call;
      })),
    });
    const { controller } = createHarness(ports);
    const courseId = asCourseId('queue-cancel');
    const first = controller.ask(courseId, 'hang').catch((e: unknown) => e);
    const second = controller.updateRoute(courseId, [lessonInput]).catch((e: unknown) => e);
    await controller.cancel(courseId);
    expect(await first).toMatchObject({ code: 'cancelled' });
    expect(await second).toMatchObject({ code: 'cancelled' });
    expect(ports.updateRoute).not.toHaveBeenCalled();
  });

  it('discards stale late results from ports that ignore abort', async () => {
    let resolvePort: (value: { revision: number }) => void = () => undefined;
    const ports = fullPorts({
      updateRoute: vi.fn(() => new Promise<{ revision: number }>((resolve) => {
        resolvePort = resolve;
      })),
    });
    const { controller, emitted } = createHarness(ports);
    const courseId = asCourseId('stale-course');
    const pending = controller.updateRoute(courseId, [lessonInput]).catch((e: unknown) => e);
    await vi.waitFor(() => expect(resolvePort).toBeDefined());
    await controller.cancel(courseId);
    resolvePort({ revision: 99 });
    expect(await pending).toMatchObject({ code: 'cancelled' });
    expect(emitted.some((e) => e.event === 'route:updated')).toBe(false);
  });

  it('dispose aborts active runs and blocks any further calls', async () => {
    const ports = fullPorts({
      ask: vi.fn(() => new Promise<{ revision: number }>(() => undefined)),
    });
    const { controller } = createHarness(ports);
    const courseId = asCourseId('dispose-course');
    const pending = controller.ask(courseId, 'x').catch((e: unknown) => e);
    await vi.waitFor(() => expect(controller.activeRunCount()).toBe(1));
    controller.dispose();
    expect(controller.activeRunCount()).toBe(0);
    await vi.waitFor(() => expect(ports.cancelRun).toHaveBeenCalledWith(courseId, 'run-fixed-1'));
    expect(await pending).toMatchObject({ code: 'cancelled' });
    await expect(controller.ask(courseId, 'after dispose')).rejects.toMatchObject({ code: 'service_unavailable' });
  });
});
