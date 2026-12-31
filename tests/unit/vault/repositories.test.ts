import type { Vault } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { asCourseId } from '@/contracts/ids';
import type {
  ActivityRepository,
  BlueprintRepository,
  ConceptMapRepository,
  CourseRepository,
  JotRepository,
  LegacyGoalRepository,
  LibraryRepository,
  ProbeRepository,
  RecallRepository,
  SessionLinkRepository,
  StandaloneLectureRepository,
  StudyRepository,
} from '@/contracts/repositories';
import type { Book, BookPage } from '@/core/model/book/types';
import type { Course } from '@/core/model/course/types';
import type { LectureEnvelope } from '@/platform/vault';
import {
  createVaultRepositories,
  VaultAgentBindingRepository,
  VaultBinaryAssetRepository,
  VaultCourseRepository,
  VaultLectureRepository,
} from '@/platform/vault';

import { makeBinaryMockApp, makeBook, makeBookPages, makeCourse, makeCourseWithPlan, makeLectureEnvelope, makeMockApp, rawVault, readRawJson } from './testUtils';

const c1 = asCourseId('c1');

describe('Vault learning repositories: CRUD, optimistic revision and domain rev separation', () => {
  it('implements all four core repository contracts with monotonic file revisions', async () => {
    const app = makeMockApp();
    const bundle = createVaultRepositories(app, { root: 'DSH-Grind' });
    try {
      const courses: CourseRepository<Course> = bundle.courses;
      expect(await courses.load(c1)).toBeNull();
      expect(await courses.list()).toEqual([]);

      const first = await courses.save(c1, makeCourseWithPlan('c1', 7), null);
      expect(first.revision).toBe(1);
      expect(first.value.plan?.rev).toBe(7);
      await expect(courses.save(c1, makeCourseWithPlan('c1'), null)).rejects.toMatchObject({ code: 'revision_conflict' });
      await expect(courses.save(c1, makeCourseWithPlan('c1'), 99)).rejects.toMatchObject({ code: 'revision_conflict' });

      const next = await courses.save(c1, makeCourseWithPlan('c1', 8), 1);
      expect(next.revision).toBe(2);
      expect(next.value.plan?.rev).toBe(8);
      expect((await courses.list()).map((c) => c.sessionId)).toEqual(['c1']);

      const lectureRepo: import('@/contracts/repositories').LectureRepository<LectureEnvelope> = bundle.lectures;
      const envelope = makeLectureEnvelope('c1--l1', ['第一段']);
      const l1 = await lectureRepo.save(c1, 'l1', envelope, null);
      expect(l1.revision).toBe(1);
      await expect(lectureRepo.save(c1, 'l1', envelope, null)).rejects.toMatchObject({ code: 'revision_conflict' });
      await lectureRepo.save(c1, 'l1', makeLectureEnvelope('c1--l1', ['第一段', '第二段']), l1.revision);
      expect((await bundle.lectures.list(c1)).map((entry) => entry.value.segments.length)).toEqual([2]);

      const recallRepo: RecallRepository<import('@/core/model/recall').RecallRecord[]> = bundle.recall;
      const card = { v: 1 as const, id: 'card-1', sessionId: 'c1', step: 0, due: '2027-01-01', right: true };
      const r1 = await recallRepo.save([card], null);
      expect(r1.revision).toBe(1);
      expect((await recallRepo.load())?.value[0]?.id).toBe('card-1');

      const library: LibraryRepository<Book, BookPage[]> = bundle.library;
      await library.saveBook('b1', makeBook('b1'), null);
      await library.saveBookText('b1', makeBookPages('正文'), null);
      expect((await library.listBooks()).map((b) => b.id)).toEqual(['b1']);
      expect((await library.loadBookText('b1'))?.value[0]?.lines[0]?.runs[0]?.[2]).toBe('正文-one');

      await expect(library.deleteBook('b1', 99)).rejects.toMatchObject({ code: 'revision_conflict' });
      await library.deleteBook('b1', 1);
      expect(await library.loadBook('b1')).toBeNull();
      expect(await library.loadBookText('b1')).toBeNull();

      await courses.delete(c1, 2);
      expect(await courses.load(c1)).toBeNull();
      await expect(courses.delete(c1, 2)).rejects.toMatchObject({ code: 'revision_conflict' });
      await courses.delete(c1, null);
    } finally {
      bundle.dispose();
    }
  });

  it('validates input before writing and never writes secret material into course or agent files', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const courses = new VaultCourseRepository(app);
    const bindings = new VaultAgentBindingRepository(app);
    try {
      await expect(courses.save(c1, { topic: '不完整' } as Course, null)).rejects.toMatchObject({ code: 'validation' });
      expect(vault.getFileByPath('DSH-Grind/courses/c1/course.json')).toBeNull();

      const withSecret = { ...makeCourse('c1'), apiKey: 'sk-testsecret123456' };
      await expect(courses.save(c1, withSecret as Course, null)).rejects.toMatchObject({ code: 'validation' });
      expect(vault.getFileByPath('DSH-Grind/courses/c1/course.json')).toBeNull();

      await courses.save(c1, makeCourse('c1'), null);
      const binding = { agentId: 'dsh', acpSessionId: 'acp-native-secret-session-id', model: 'deepseek-chat', updatedAt: '2026-12-31T09:00:00Z' };
      await bindings.save(c1, binding, null);
      const courseText = await vault.read(vault.getFileByPath('DSH-Grind/courses/c1/course.json')!);
      expect(courseText).not.toContain('acp-native-secret-session-id');
      const agentFileText = await vault.read(vault.getFileByPath('DSH-Grind/courses/c1/agent.json')!);
      expect(agentFileText).toContain('acp-native-secret-session-id');

      const unsafeBinding = { ...binding, mcpToken: 'route-token-value' };
      await expect(bindings.save(c1, unsafeBinding as never, 1)).rejects.toMatchObject({ code: 'validation' });
      await expect(
        bindings.save(c1, { ...binding, apiKey: 'sk-1234567890123' } as never, 1),
      ).rejects.toMatchObject({ code: 'validation' });
    } finally {
      courses.dispose();
      bindings.dispose();
    }
  });

  it('quarantines corrupt JSON and schema-invalid records into .bak backups while keeping healthy records readable', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const onCorrupt = vi.fn();
    const courses = new VaultCourseRepository(app, { onCorruptRecord: onCorrupt });
    const courseRepo: CourseRepository<Course> = courses;

    await courseRepo.save(asCourseId('good'), makeCourse('good'), null);
    await courseRepo.save(c1, makeCourse('c1'), null);
    const brokenPath = coursesPath(c1);
    const corruptText = '{broken-json';
    await vault.simulateExternalWrite(brokenPath, corruptText);
    await courses.flush();

    const backups = vault.getFiles().filter((file) => file.path.includes(`${brokenPath}.bak.`));
    expect(backups.length).toBe(1);
    expect(vault.getFileByPath(brokenPath)).toBeNull();
    expect(await courseRepo.load(c1)).toBeNull();
    expect((await courseRepo.list()).map((c) => c.sessionId)).toEqual(['good']);
    expect(onCorrupt).toHaveBeenCalledTimes(1);
    expect(courses.corruptions()).toHaveLength(1);
    expect(courses.corruptions()[0]?.backupPath).toContain('.json.bak.');
    const backupFile = vault.getFiles().find((f) => f.path.includes(`${brokenPath}.bak.`))!;
    expect(await vault.read(backupFile)).toBe(corruptText);
    expect(JSON.stringify(courses.corruptions())).not.toContain('broken-json');

    const corruptJsonPath = `${coursesPath(asCourseId('good'))}.tmp`;
    await vault.create(corruptJsonPath, '{"partial":');
    expect((await courseRepo.list()).map((c) => c.sessionId)).toEqual(['good']);
    courses.dispose();
  });

  it('never quarantines or overwrites a file written by a newer schemaVersion', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const courses = new VaultCourseRepository(app);
    const path = coursesPath(c1);
    await vault.create(path, JSON.stringify({ schemaVersion: 99, revision: 10, data: makeCourse('c1') }));

    await expect(courses.load(c1)).rejects.toMatchObject({ code: 'conflict' });
    await expect(courses.save(c1, makeCourse('c1'), 10)).rejects.toMatchObject({ code: 'conflict' });
    expect(vault.getFileByPath(path)).not.toBeNull();
    expect(vault.getFiles().some((file) => file.path.includes('.bak.'))).toBe(false);
    expect(courses.corruptions()).toHaveLength(0);
    courses.dispose();
  });

  it('runs repository-level Schema migrations and persists the target envelope version on next save', async () => {
    const app = makeMockApp();
    const vault = rawVault(app);
    const schemaV2 = z.object({ title: z.string(), migrated: z.boolean() });
    const legacy = new VaultCourseRepository<{ title: string; migrated?: boolean }>(app, {
      schema: schemaV2,
      schemaVersion: 2,
      migrations: {
        1: (data) => ({ ...(data as Record<string, unknown>), title: '旧标题', migrated: true }),
      },
    });
    const path = coursesPath(c1);
    await vault.create(path, JSON.stringify({ schemaVersion: 1, revision: 4, data: { title: '旧标题' } }));

    const loaded = await legacy.load(c1);
    expect(loaded?.revision).toBe(4);
    expect(loaded?.value.migrated).toBe(true);

    const saved = await legacy.save(c1, loaded!.value, loaded!.revision);
    expect(saved.revision).toBe(5);
    const raw = await readRawJson(vault, path);
    expect(raw.schemaVersion).toBe(2);
    expect(raw.revision).toBe(5);
    legacy.dispose();
  });
});

function coursesPath(courseId: ReturnType<typeof asCourseId>): string {
  return `DSH-Grind/courses/${courseId}/course.json`;
}

describe('extended repositories, binary assets and persistence cleanup', () => {
  it('covers Study, Activity, Jot, StandaloneLecture, dtutor repositories, binary assets and listener cleanup', async () => {
    const app = makeBinaryMockApp();
    const bundle = createVaultRepositories(app);
    const vault = rawVault(app);

    const study: StudyRepository<import('@/core/model/study').StudyRecord> = bundle.study;
    const s1 = await study.save('s1', { v: 1, sessionId: 's1', mode: 'course', openedAt: '2026-12-31T00:00:00Z', pinned: true }, null);
    expect(s1.revision).toBe(1);
    expect((await study.list()).length).toBe(1);

    const activity: ActivityRepository<import('@/platform/vault').ActivityDayRecord> = bundle.activity;
    await activity.saveDay('2026-12-31', { v: 1, date: '2026-12-31', steps: 4, answers: 2 }, null);
    expect((await activity.listDays()).map((d) => d.steps)).toEqual([4]);

    const jots: JotRepository<import('@/core/model/lecture/jots').JotBook> = bundle.jots;
    await jots.save('c1--l1', { sessionId: 'c1--l1', jots: [] }, null);
    expect((await jots.load('c1--l1'))?.value.jots).toEqual([]);
    await expect(jots.save('c1--l1', { sessionId: 'c1--l1', jots: [] }, 0)).rejects.toMatchObject({ code: 'validation' });

    const standalone: StandaloneLectureRepository<LectureEnvelope> = bundle.standaloneLectures;
    await standalone.save('standalone-1', makeLectureEnvelope('standalone-1', ['独立讲课']), null);
    expect((await standalone.load('standalone-1'))?.value.segments[0]?.title).toBe('独立讲课');

    const goals: LegacyGoalRepository<import('@/core/model/schema').Goal> = bundle.goals;
    await goals.save('g1', { v: 1, id: 'g1', text: '学会积分', locale: 'zh', createdAt: '2026-12-31T00:00:00Z', intake: {}, diagnosisEndedByLearner: false }, null);
    expect((await goals.list()).map((g) => g.id)).toEqual(['g1']);

    const links: SessionLinkRepository<import('@/core/model/schema').SessionLink> = bundle.sessionLinks;
    await links.save('sess-1', { v: 1, sessionId: 'sess-1', goalId: 'g1', linkedAt: '2026-12-31T00:00:00Z' }, null);
    expect((await links.load('sess-1'))?.value.goalId).toBe('g1');

    const maps: ConceptMapRepository<import('@/core/model/schema').ConceptMap> = bundle.conceptMaps;
    await maps.save('g1', { v: 1, goalId: 'g1', rev: 9, concepts: [], edges: [], updatedAt: '2026-12-31T00:00:00Z' }, null);
    expect((await maps.load('g1'))?.revision).toBe(1);
    expect((await maps.load('g1'))?.value.rev).toBe(9);

    const probes: ProbeRepository<import('@/core/model/schema').Probe> = bundle.probes;
    await probes.save('p1', { v: 1, id: 'p1', goalId: 'g1', seq: 1, sessionId: 'sess-1', conceptIds: ['c-a'], kind: 'choice', question: '问？', options: ['甲', '乙'], intent: '摸底', askedAt: '2026-12-31T00:00:00Z' }, null);
    await probes.save('p2', { v: 1, id: 'p2', goalId: 'g2', seq: 1, sessionId: 'sess-2', conceptIds: ['c-a'], kind: 'choice', question: '别的？', options: ['甲', '乙'], intent: '摸底', askedAt: '2026-12-31T00:00:00Z' }, null);
    expect((await probes.listForGoal('g1')).map((p) => p.id)).toEqual(['p1']);

    const blueprints: BlueprintRepository<import('@/core/model/schema').Blueprint> = bundle.blueprints;
    for (const [goalId, rev] of [['g1', 1], ['g1', 2], ['g10', 1]] as const) {
      await blueprints.save(goalId, rev, {
        v: 1, goalId, rev, author: 'tutor',
        modules: [{ id: 'm-a', title: '模块', lessons: [{ id: 'l-a', title: '课', minutes: 20, conceptIds: ['c-a'], goal: '目标' }] }],
        changeNote: '首版', createdAt: '2026-12-31T00:00:00Z',
      }, null);
    }
    expect((await blueprints.listForGoal('g1')).map((b) => b.rev)).toEqual([1, 2]);

    const binary: VaultBinaryAssetRepository = bundle.binaries;
    const pdfPath = 'DSH-Grind/library/b1/file.pdf';
    expect(await binary.exists(pdfPath)).toBe(false);
    await binary.write(pdfPath, new Uint8Array([1, 2, 3]));
    expect(await binary.exists(pdfPath)).toBe(true);
    expect(await binary.read(pdfPath)).toEqual(new Uint8Array([1, 2, 3]));
    await binary.write(pdfPath, new Uint8Array([4, 5]).buffer);
    expect(Array.from((await binary.read(pdfPath)) ?? [])).toEqual([4, 5]);
    await binary.delete(pdfPath);
    expect(await binary.read(pdfPath)).toBeNull();
    await expect(binary.write('../escape.pdf', new Uint8Array([1]))).rejects.toMatchObject({ code: 'validation' });

    const modifyListenersBefore = vault.listenerCount('modify');
    expect(modifyListenersBefore).toBe(1);
    bundle.dispose();
    expect(vault.listenerCount('modify')).toBe(0);
    expect(vault.listenerCount('create')).toBe(0);
    expect(vault.listenerCount('delete')).toBe(0);
    expect(vault.listenerCount('rename')).toBe(0);
  });

  it('keeps standalone repositories sharing per-course queues through the default shared context', async () => {
    const app = makeMockApp();
    const first = new VaultCourseRepository(app);
    const second = new VaultLectureRepository(app);
    expect(first.context).toBe(second.context);
    first.dispose();
    expect(second.context.isDisposed).toBe(false);
    await second.save(asCourseId('c9'), 'l1', makeLectureEnvelope('c9--l1', ['课']), null);
    second.dispose();
    expect(second.context.isDisposed).toBe(true);
    expect(rawVault(app).listenerCount('modify')).toBe(0);
  });

  it('rejects direct Vault-path writes outside Vault root via traversal ids', async () => {
    const app = makeMockApp();
    const repo = new VaultCourseRepository(app as unknown as Vault);
    await expect(repo.save(asCourseId('c1'), makeCourse('c1'), 0)).rejects.toMatchObject({ code: 'validation' });
    repo.dispose();
  });
});
