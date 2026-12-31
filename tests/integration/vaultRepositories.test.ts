import type { Vault as MockVault } from '@test/obsidian/mock';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { GrindError } from '@/contracts/errors';
import { asCourseId, courseLessonKey } from '@/contracts/ids';
import type { Course } from '@/core/model/course/types';
import {
  createVaultRepositories,
  VaultCourseRepository,
} from '@/platform/vault';

import {
  CounterSchema,
  deferred,
  makeCourse,
  makeCourseWithPlan,
  makeLectureEnvelope,
  makeMockApp,
  rawVault,
} from '../unit/vault/testUtils';

const c1 = asCourseId('c1');
const c2 = asCourseId('c2');
const cleanups: (() => void | Promise<void>)[] = [];

afterEach(async () => {
  while (cleanups.length) await cleanups.pop()!();
});

function track<T extends { dispose(): void }>(item: T): T {
  cleanups.push(() => item.dispose());
  return item;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Vault repository concurrency, write queues and race protection (F-P-16, migrated queue/race tests)', () => {
  it('serializes 20 concurrent course writes with continuous revisions and no lost updates', async () => {
    const app = makeMockApp();
    const repo = track(new VaultCourseRepository(app, { schema: CounterSchema }));
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        repo.update(c1, (current) => ({ count: (current?.count ?? 0) + 1, tag: `w-${String(index)}` })),
      ),
    );

    expect(results.map((s) => s.revision).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    const stored = await repo.load(c1);
    expect(stored?.revision).toBe(20);
    expect(stored?.value.count).toBe(20);

    const optimistic = await Promise.allSettled(
      Array.from({ length: 10 }, (_, index) => repo.save(c1, { count: 100 + index }, 20)),
    );
    expect(optimistic.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(optimistic.filter((r) => r.status === 'rejected')).toHaveLength(9);
    expect((await repo.load(c1))?.revision).toBe(21);
  });

  it('shares one per-course write queue across Course and Lecture repositories', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const bundle = track(createVaultRepositories(app));

    await bundle.courses.save(c1, makeCourse('c1'), null);
    await bundle.lectures.save(c1, 'l1', makeLectureEnvelope('c1--l1', []), null);

    const realProcess = vault.process.bind(vault);
    let inside = 0;
    let maxInside = 0;
    vi.spyOn(vault, 'process').mockImplementation(async (file, fn) => {
      inside += 1;
      maxInside = Math.max(maxInside, inside);
      try {
        await delay(2);
        return await realProcess(file, fn);
      } finally {
        inside -= 1;
      }
    });

    await Promise.all([
      ...Array.from({ length: 8 }, (_, i) =>
        bundle.courses.update(c1, (current) => ({ ...current!, topic: `改名 ${String(i)}` })),
      ),
      ...Array.from({ length: 8 }, (_, i) =>
        bundle.lectures.update(c1, 'l1', (current) => {
          const base = current ?? makeLectureEnvelope('c1--l1');
          return { ...base, segments: [...base.segments, makeLectureEnvelope('c1--l1', [`段${String(i)}`]).segments[0]!] };
        }),
      ),
    ]);

    expect(maxInside).toBe(1);
    expect((await bundle.courses.load(c1))?.revision).toBe(9);
    const finalLecture = await bundle.lectures.load(c1, 'l1');
    expect(finalLecture?.value.segments).toHaveLength(8);
    expect(finalLecture?.revision).toBe(9);
  });

  it('lets different courses make progress while one course queue is blocked', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const repo = track(new VaultCourseRepository(app));
    await repo.save(c1, makeCourse('c1', { topic: 'A0' }), null);
    await repo.save(c2, makeCourse('c2', { topic: 'B0' }), null);

    const gate = deferred();
    const startedA = deferred();
    const realProcess = vault.process.bind(vault);
    let blockA = true;
    vi.spyOn(vault, 'process').mockImplementation(async (file, fn) => {
      if (blockA && file.path.includes('/c1/')) {
        blockA = false;
        startedA.resolve();
        await gate.promise;
      }
      return realProcess(file, fn);
    });

    const taskA = repo.update(c1, (cur) => ({ ...cur!, topic: 'A1' }));
    await startedA.promise;
    const taskB = await repo.update(c2, (cur) => ({ ...cur!, topic: 'B1' }));
    expect(taskB.value.topic).toBe('B1');
    gate.resolve();
    expect((await taskA).value.topic).toBe('A1');
  });

  it('preserves queued execution order and rejects stale async results without partial writes (01-023/024)', async () => {
    const app = makeMockApp();
    const schema = z.object({ question: z.string(), segments: z.array(z.string()), hands: z.array(z.string()) });
    const repo = track(new VaultCourseRepository(app, { schema }));
    const cid = asCourseId('race');
    await repo.save(cid, { question: '什么时候发完？', segments: [], hands: ['h-old'] }, null);

    const lateTasks = ['pictures', 'pages', 'named'].map(async (where) => {
      const observedQuestion = (await repo.load(cid))!.value.question;
      const lookup = delay(5).then(async () => {
        await repo.update(cid, (cur) => ({ ...cur!, hands: [] }));
        await repo.update(cid, (cur) => ({ ...cur!, question: '什么时候收到？', hands: ['h-new'] }));
      });
      await lookup;
      await expect(
        repo.update(cid, (cur) => {
          if (cur?.question !== observedQuestion) {
            throw new GrindError('conflict', `rejected: pending question changed during ${where} lookup`);
          }
          return { question: cur!.question, segments: [...cur!.segments, '迟到的解释'], hands: [] };
        }),
      ).rejects.toMatchObject({ code: 'conflict' });
    });
    await Promise.all(lateTasks);

    const finalState = await repo.load(cid);
    expect(finalState?.value.question).toBe('什么时候收到？');
    expect(finalState?.value.hands).toEqual(['h-new']);
    expect(finalState?.value.segments).toEqual([]);
  });
});

describe('atomicity, crash consistency and corrupt recovery (F-P-16 #3/#4)', () => {
  it('keeps the previous file byte-identical when write fails mid-operation and continues queue afterwards', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const repo = track(new VaultCourseRepository(app));
    const path = 'DSH-Grind/courses/c1/course.json';
    const created = await repo.save(c1, makeCourse('c1', { topic: '原始课程' }), null);
    const beforeText = await vault.read(vault.getFileByPath(path)!);

    vi.spyOn(vault, 'process').mockImplementationOnce(async () => {
      throw new Error('simulated adapter failure before atomic replace');
    });

    await expect(repo.save(c1, makeCourse('c1', { topic: '不应落盘' }), created.revision)).rejects.toMatchObject({ code: 'storage' });
    const afterText = await vault.read(vault.getFileByPath(path)!);
    expect(afterText).toBe(beforeText);
    expect((JSON.parse(afterText) as { data: { topic: string } }).data.topic).toBe('原始课程');

    const recovered = await repo.save(c1, makeCourse('c1', { topic: '恢复写入' }), created.revision);
    expect(recovered.revision).toBe(2);
    expect((await repo.load(c1))?.value.topic).toBe('恢复写入');
  });

  it('recovers cleanly on restart after simulated power loss immediately after commit', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const firstBundle = createVaultRepositories(app);
    await firstBundle.courses.save(c1, makeCourse('c1', { topic: '断电前' }), null);

    const realProcess = vault.process.bind(vault);
    vi.spyOn(vault, 'process').mockImplementationOnce(async (file, fn) => {
      await realProcess(file, fn);
      throw new Error('simulated power cut after atomic write');
    });

    await expect(firstBundle.courses.save(c1, makeCourse('c1', { topic: '断电提交' }), 1)).rejects.toMatchObject({ code: 'storage' });
    firstBundle.dispose();
    vi.mocked(vault.process).mockRestore();

    await vault.create('DSH-Grind/courses/c1/junk.json.tmp', '{"uncommitted":');
    const secondBundle = track(createVaultRepositories(app));
    const loaded = await secondBundle.courses.load(c1);
    expect(loaded?.revision).toBe(2);
    expect(loaded?.value.topic).toBe('断电提交');
    expect((await secondBundle.courses.list()).map((c) => c.sessionId)).toEqual(['c1']);
  });

  it('cancels before commit without partial writes when signal aborts during mutation', async () => {
    const app = makeMockApp();
    const repo = track(new VaultCourseRepository(app, { schema: CounterSchema }));
    await repo.save(c1, { count: 1 }, null);
    const gate = deferred();
    const controller = new AbortController();

    const pending = repo.update(c1, async (cur) => {
      await gate.promise;
      return { count: (cur?.count ?? 0) + 1 };
    }, controller.signal);
    controller.abort();
    gate.resolve();

    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    expect(await repo.load(c1)).toMatchObject({ value: { count: 1 }, revision: 1 });
  });
});

describe('external Vault modification reload and anti-overwrite (F-P-16 #2, §7)', () => {
  it('reloads higher external revisions via modify events and refuses stale local overwrite', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const courses = track(new VaultCourseRepository(app));
    const path = 'DSH-Grind/courses/c1/course.json';
    const initial = await courses.save(c1, makeCourse('c1', { topic: '本地版本' }), null);

    const events: { source: string; revision: number | null; topic?: string }[] = [];
    const unsubscribe = courses.subscribe((change) => {
      events.push({
        source: change.source,
        revision: change.snapshot?.revision ?? null,
        ...(change.snapshot ? { topic: change.snapshot.value.topic } : {}),
      });
    });

    const externalCourse = { ...makeCourse('c1'), topic: '外部更高版本' };
    await vault.simulateExternalWrite(path, JSON.stringify({ schemaVersion: 1, revision: 8, data: externalCourse }, null, 2));
    await courses.flush();

    expect(events.some((e) => e.source === 'external' && e.revision === 8 && e.topic === '外部更高版本')).toBe(true);
    expect(await courses.load(c1)).toMatchObject({ revision: 8, value: { topic: '外部更高版本' } });

    await expect(courses.save(c1, makeCourse('c1', { topic: '旧客户端覆盖' }), initial.revision)).rejects.toMatchObject({ code: 'revision_conflict' });
    expect((await courses.load(c1))?.value.topic).toBe('外部更高版本');
    unsubscribe();
  });

  it('detects external writes racing inside the process() CAS window and does not overwrite them', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const courses = track(new VaultCourseRepository(app));
    await courses.save(c1, makeCourse('c1', { topic: '初始' }), null);
    const path = 'DSH-Grind/courses/c1/course.json';
    const realProcess = vault.process.bind(vault);

    vi.spyOn(vault, 'process').mockImplementationOnce(async (file, fn) => {
      const external = { ...makeCourse('c1'), topic: '外部竞态写入' };
      await vault.simulateExternalWrite(path, JSON.stringify({ schemaVersion: 1, revision: 42, data: external }));
      return realProcess(file, fn);
    });

    await expect(courses.save(c1, makeCourse('c1', { topic: '我的并发写' }), 1)).rejects.toMatchObject({ code: 'revision_conflict' });
    await courses.flush();
    expect((await courses.load(c1))?.value.topic).toBe('外部竞态写入');
    expect(await readFileRaw(vault, path)).toContain('外部竞态写入');
  });

  it('emits external deletion and quarantines externally corrupted course files without overwriting them', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const courses = track(new VaultCourseRepository(app));
    await courses.save(c1, makeCourse('c1'), null);
    const path = 'DSH-Grind/courses/c1/course.json';

    const externalSnapshots: (number | null)[] = [];
    courses.subscribe((change) => externalSnapshots.push(change.snapshot ? change.snapshot.revision : null));

    const file = vault.getFileByPath(path)!;
    await vault.trash(file, true);
    await courses.flush();
    expect(externalSnapshots).toContain(null);
    expect(await courses.load(c1)).toBeNull();

    await courses.save(c1, makeCourse('c1', { topic: '重建' }), null);
    await vault.simulateExternalWrite(path, '{"schemaVersion":1,"revision":2,"data":{"bad":true}}');
    await courses.flush();
    expect(await courses.load(c1)).toBeNull();
    expect(vault.getFiles().some((f) => f.path.startsWith(`${path}.bak.`))).toBe(true);
  });
});

describe('restart persistence, ACP binding separation and migrated DSH store/carry contracts', () => {
  it('restores courses, lectures, quizzes, recall cards, library, study, notes and agent binding after full restart', async () => {
    const app = makeMockApp();
    const first = createVaultRepositories(app, { root: '学习数据' });
    const courseId = asCourseId('restart-course');
    const savedCourse = await first.courses.save(
      courseId,
      makeCourseWithPlan(courseId, 3),
      null,
    );
    const savedLecture = await first.lectures.save(courseId, 'l1', makeLectureEnvelope(courseLessonKey(courseId, 'l1'), ['极限概念', '代入求解']), null);
    await first.quizzes.save(courseId, 'l1', 1, {
      v: 1, sessionId: courseId, lessonId: 'l1', no: 1, createdAt: '2026-12-31T09:00:00Z',
      questions: [{ question: 'lim x->0 sinx/x = ?', options: ['0', '1'], right: 1, why: '重要极限' }],
      answers: [1], answeredAt: '2026-12-31T09:10:00Z',
    }, null);
    await first.recall.save([{ v: 1, id: 'card-r1', sessionId: courseId, step: 1, due: '2027-01-03', right: true }], null);
    await first.library.saveBook('book-1', { v: 1, id: 'book-1', name: '高数讲义', kind: 'text', pages: 1, chapters: [], blank: [], tall: 1.4, addedAt: '2026-12-31T08:00:00Z' }, null);
    await first.library.saveBookText('book-1', [{ w: 100, h: 140, lines: [{ y: 0.1, h: 0.02, runs: [[0.1, 0.8, '导数定义']] }] }], null);
    await first.study.save(courseId, { v: 1, sessionId: courseId, mode: 'course', openedAt: '2026-12-31T08:00:00Z', pinned: true }, null);
    await first.courses.saveNotes(courseId, '# 课后笔记\n\n链接 [[原始笔记]]\n', undefined);
    await first.agentBindings.save(courseId, { agentId: 'dsh', acpSessionId: 'acp-native-session-xyz', model: 'deepseek-chat', effort: 'high', updatedAt: '2026-12-31T09:00:00Z' }, null);
    await first.courses.load(courseId);
    first.dispose();

    const second = track(createVaultRepositories(app, { root: '学习数据' }));
    expect((await second.courses.load(courseId))?.revision).toBe(savedCourse.revision);
    expect((await second.courses.load(courseId))?.value.sessionId).toBe(courseId);
    expect((await second.lectures.load(courseId, 'l1'))?.value).toEqual(savedLecture.value);
    expect((await second.quizzes.load(courseId, 'l1', 1))?.value.answers).toEqual([1]);
    expect((await second.recall.load())?.value[0]?.due).toBe('2027-01-03');
    expect((await second.library.loadBookText('book-1'))?.value[0]?.lines[0]?.runs[0]?.[2]).toBe('导数定义');
    expect((await second.study.load(courseId))?.value.pinned).toBe(true);
    expect(await second.courses.loadNotes(courseId)).toBe('# 课后笔记\n\n链接 [[原始笔记]]\n');
    expect((await second.agentBindings.load(courseId))?.value.acpSessionId).toBe('acp-native-session-xyz');
    const rawCourse = JSON.parse(await second.context.vault.read(second.context.vault.getFileByPath('学习数据/courses/restart-course/course.json')!)) as { data: Course };
    expect(JSON.stringify(rawCourse.data)).not.toContain('acp-native-session-xyz');
  });

  it('migrates lecture store immediate-read and restart parity assertions', async () => {
    const app = makeMockApp();
    const first = createVaultRepositories(app);
    const ids = Array.from({ length: 12 }, (_, i) => asCourseId(`course-${String(i + 1)}`));
    for (const [i, id] of ids.entries()) {
      const key = courseLessonKey(id, 'l1');
      await first.lectures.save(id, 'l1', makeLectureEnvelope(key, [`标题${String(i)}`]), null);
    }
    const immediate = await Promise.all(ids.map(async (id) => (await first.lectures.load(id, 'l1'))?.value));
    expect(immediate.map((v) => v?.segments.map((s) => s.title))).toEqual(ids.map((_, i) => [`标题${String(i)}`]));
    first.dispose();

    const second = track(createVaultRepositories(app));
    const reloaded = await Promise.all(ids.map(async (id) => (await second.lectures.load(id, 'l1'))?.value));
    expect(reloaded).toEqual(immediate);
  });

  it('migrates carry interruption guarantees: source survives failed copy and restart settles duplicates', async () => {
    const app = makeMockApp();
    const bundle = track(createVaultRepositories(app));
    await bundle.courses.save(c1, makeCourse('c1', { topic: '导数' }), null);
    await bundle.lectures.save(c1, 'l1', makeLectureEnvelope('c1--l1', ['一', '二']), null);

    // Case 1: backup copy fails before commit -> original untouched, no target course listed.
    vi.spyOn(bundle.courses, 'save').mockRejectedValueOnce(new Error('no space'));
    await expect(copyCourse(bundle, c1, c2)).rejects.toThrow('no space');
    vi.mocked(bundle.courses.save).mockRestore();
    expect(await bundle.courses.load(c1)).not.toBeNull();
    expect((await bundle.courses.list()).map((c) => c.sessionId)).toEqual(['c1']);

    // Case 2: copy committed, failure before source delete -> restart has both, settle leaves only target.
    vi.spyOn(bundle.courses, 'delete').mockRejectedValueOnce(new Error('power cut'));
    await expect(copyCourse(bundle, c1, c2)).rejects.toThrow('power cut');
    vi.mocked(bundle.courses.delete).mockRestore();
    bundle.dispose();

    const reopened = track(createVaultRepositories(app));
    expect(await reopened.courses.load(c1)).not.toBeNull();
    expect(await reopened.courses.load(c2)).not.toBeNull();
    await reopened.courses.delete(c1, (await reopened.courses.load(c1))!.revision);
    expect((await reopened.courses.list()).map((c) => c.sessionId)).toEqual(['c2']);
    expect((await reopened.lectures.load(c2, 'l1'))?.value.segments).toHaveLength(2);

    // Case 3: partial copy (lectures copied, course.json never written) is not listed as a course.
    await reopened.lectures.save(asCourseId('partial'), 'l1', makeLectureEnvelope('partial--l1', ['半份']), null);
    const ids = (await reopened.courses.list()).map((c) => c.sessionId);
    expect(ids).toEqual(['c2']);
  });

  it('backs up corrupted DSH legacy records while preserving valid goals and recall schedules', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const bundle = track(createVaultRepositories(app));
    await bundle.goals.save('goal-ok', { v: 1, id: 'goal-ok', text: '学 Rust', locale: 'zh', createdAt: '2026-12-31T00:00:00Z', intake: {}, diagnosisEndedByLearner: false }, null);
    await vault.create('DSH-Grind/dtutor/goals/corrupt-goal.json', '{"version":1,"record":{"v":1,"broken":true}}');

    expect((await bundle.goals.list()).map((g) => g.id)).toEqual(['goal-ok']);
    expect(vault.getFileByPath('DSH-Grind/dtutor/goals/corrupt-goal.json')).toBeNull();
    expect(vault.getFiles().some((f) => f.path.startsWith('DSH-Grind/dtutor/goals/corrupt-goal.json.bak.'))).toBe(true);
  });
});

async function copyCourse(bundle: ReturnType<typeof createVaultRepositories>, from: typeof c1, to: typeof c1): Promise<void> {
  const source = (await bundle.courses.load(from))!;
  const lectures = await bundle.lectures.list(from);
  for (const lecture of lectures) {
    const existing = await bundle.lectures.load(to, lecture.lessonId);
    await bundle.lectures.save(to, lecture.lessonId, { ...lecture.value, lecture: { ...lecture.value.lecture, sessionId: courseLessonKey(to, lecture.lessonId) } }, existing?.revision ?? null);
  }
  await bundle.courses.save(to, { ...source.value, sessionId: to }, null);
  await bundle.courses.delete(from, source.revision);
}

async function readFileRaw(vault: MockVault, path: string): Promise<string> {
  const file = vault.getFileByPath(path);
  if (!file) throw new Error(`missing ${path}`);
  return vault.read(file);
}
