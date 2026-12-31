import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import type { Vault } from 'obsidian';
import { TFile } from 'obsidian';
import { afterEach, describe, expect, it } from 'vitest';

import { GrindError } from '@/contracts/errors';
import { asCourseId } from '@/contracts/ids';
import type { BinaryAssetRepository } from '@/contracts/repositories';
import { migrateDshHistory, migrateDshRecordVersion } from '@/core/migration';
import type { LectureView } from '@/core/model/lecture/types';
import { createVaultRepositories } from '@/platform/vault';

import { makeBook, makeBookPages, makeMockApp } from '../vault/testUtils';

const AT = '2026-12-20T08:00:00.000Z';
const OLD_SID = 'dsh-session-alpha01';
const TEACH_SID = 'legacy-teach-session1';
const BOOK_ID = 'b0123456789';
const PICK = 'p0123456789-960x640';

class MemoryBinaries implements BinaryAssetRepository {
  readonly data = new Map<string, Uint8Array>();
  async exists(path: string): Promise<boolean> { return this.data.has(path); }
  async read(path: string): Promise<Uint8Array | null> { return this.data.get(path) ?? null; }
  async write(path: string, data: Uint8Array | ArrayBuffer): Promise<void> {
    this.data.set(path, data instanceof Uint8Array ? data : new Uint8Array(data));
  }
  async delete(path: string): Promise<void> { this.data.delete(path); }
}

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()!();
});

function envelope(record: unknown): string {
  return JSON.stringify({ version: 1, record });
}

async function putFile(root: string, relative: string, content: string | Uint8Array): Promise<string> {
  const full = join(root, relative);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, content);
  return full;
}

async function shaAllFiles(root: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const walk = async (dir: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) {
        const rel = full.slice(root.length + 1).split('\\').join('/');
        out[rel] = createHash('sha256').update(await readFile(full)).digest('hex');
      }
    }
  };
  await walk(root);
  return out;
}

function baseCourse(sessionId = OLD_SID) {
  return {
    v: 1,
    sessionId,
    kind: 'short',
    topic: '导数与极限历史课',
    locale: 'zh',
    createdAt: AT,
    rounds: [],
    lastLesson: 1,
    basics: [{ question: '学过导数吗', answer: '一点底子' }],
    confirmedAt: AT,
    open: 'l1',
    plan: {
      rev: 1,
      note: '排课备注',
      by: 'tutor',
      lessons: [{ id: 'l1', kind: 'lesson', title: '极限定义', goal: '理解极限', points: ['极限的直观定义'], minutes: 20, day: 1 }],
    },
  };
}

function lectureHeader(sessionId: string, topic: string) {
  return { v: 1, sessionId, topic, locale: 'zh', createdAt: AT, heardTo: 2 };
}

function segmentRecord(sessionId: string, id: string, seq: number, say: string) {
  return { v: 1, id, sessionId, seq, kind: 'lesson', title: `段 ${String(seq)}`, steps: [{ say }], createdAt: AT };
}

async function buildDshFixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-fixture-'));
  cleanups.push(async () => rm(root, { recursive: true, force: true }));
  const s = join('storages');

  await putFile(root, `${s}/dtcourse/courses/${OLD_SID}.json`, envelope(baseCourse()));
  await putFile(root, `${s}/dtcourse/courses/broken-json.json`, '{"version":1,"record":{broken');
  await putFile(root, `${s}/dtcourse/courses/schema-bad.json`, envelope({ ...baseCourse('schema-bad-id'), kind: 'wrong-kind' }));
  await putFile(root, `${s}/dtcourse/courses/future-ver.json`, JSON.stringify({ version: 2, record: baseCourse('future-version-id') }));
  await putFile(root, `${s}/dtcourse/courses/old-backup.json.bak.20261201`, envelope(baseCourse('backup-should-ignore')));

  const quiz = {
    v: 1, sessionId: OLD_SID, lessonId: 'l1', no: 1, createdAt: AT,
    questions: [{ question: '极限是什么', options: ['A', 'B'], right: 1, why: '解释' }], answers: [0], answeredAt: AT,
  };
  await putFile(root, `${s}/dtcourse/quizzes/${OLD_SID}--l1--q1.json`, envelope(quiz));

  const lessonKey = `${OLD_SID}--l1`;
  await putFile(root, `${s}/wblecture/lectures/${lessonKey}.json`, envelope(lectureHeader(lessonKey, '极限定义')));
  await putFile(root, `${s}/wblecture/segments/${lessonKey}--s1.json`, envelope(segmentRecord(lessonKey, 's1', 1, '第一段讲解')));
  await putFile(root, `${s}/wblecture/segments/${lessonKey}--s2.json`, envelope(segmentRecord(lessonKey, 's2', 2, '第二段讲解')));
  await putFile(root, `${s}/wblecture/segments/${lessonKey}--s3.json`, JSON.stringify({ id: 's3', seq: 3, kind: 'lesson', title: '裸记录段', steps: [{ say: 'v0 迁移来的第三段' }], createdAt: AT }));
  await putFile(root, `${s}/wblecture/segments/${lessonKey}--badseg.json`, envelope({ ...segmentRecord(lessonKey, 'badseg', 9, '坏段'), steps: [] }));

  const jotBook = {
    sessionId: lessonKey,
    jots: [{ kind: 'text', id: 'j1', color: 'blue', at: 's1:0', unit: 16, x: 10, y: 20, text: 'PRIVATE-JOT-学习者自己的笔迹' }],
  };
  await putFile(root, `${s}/wblecture/jots/${lessonKey}.json`, envelope(jotBook));

  await putFile(root, `${s}/wblecture/lectures/${TEACH_SID}.json`, envelope(lectureHeader(TEACH_SID, '旧版独立白板课')));
  await putFile(root, `${s}/wblecture/segments/${TEACH_SID}--s1.json`, envelope(segmentRecord(TEACH_SID, 's1', 1, '旧白板课内容')));

  await putFile(root, `${s}/dtstudy/sessions/${OLD_SID}.json`, envelope({ v: 1, sessionId: OLD_SID, mode: 'course', openedAt: AT, title: '改名后的历史课' }));
  await putFile(root, `${s}/dtstudy/sessions/${TEACH_SID}.json`, envelope({ v: 1, sessionId: TEACH_SID, mode: 'teach', openedAt: AT }));
  await putFile(root, `${s}/dtdays/days/2026-12-30.json`, envelope({ v: 1, date: '2026-12-30', steps: 5, answers: 3 }));

  const recallId = `${OLD_SID}--l1--1-0`;
  await putFile(root, `${s}/dtrecall/cards/${recallId}.json`, envelope({ v: 1, id: recallId, sessionId: OLD_SID, step: 2, due: '2027-01-05', right: false }));

  await putFile(root, `${s}/dtutor/goals/goal1.json`, envelope({ v: 1, id: 'goal1', text: '旧诊断目标', locale: 'zh', createdAt: AT, intake: {}, diagnosisEndedByLearner: false }));
  await putFile(root, `${s}/dtutor/session_links/${OLD_SID}.json`, envelope({ v: 1, sessionId: OLD_SID, goalId: 'goal1', linkedAt: AT }));
  await putFile(root, `${s}/dtutor/maps/goal1.json`, envelope({ v: 1, goalId: 'goal1', rev: 1, concepts: [], edges: [], updatedAt: AT }));

  const data = 'diagnostic-tutor';
  await putFile(root, `${data}/books/${BOOK_ID}/book.json`, JSON.stringify(makeBook(BOOK_ID)));
  await putFile(root, `${data}/books/${BOOK_ID}/text.json`, JSON.stringify(makeBookPages('教材字')));
  await putFile(root, `${data}/books/${BOOK_ID}/file.pdf`, new TextEncoder().encode('%PDF-1.4 fake'));
  await putFile(root, `${data}/books/${BOOK_ID}/p1.png`, new Uint8Array([137, 80, 78, 71]));
  await putFile(root, `${data}/books/${BOOK_ID}/marks.json`, JSON.stringify({ marks: [], labels: null }));
  await putFile(root, `${data}/books/b012345678a/book.json`, JSON.stringify({ ...makeBook('b012345678a'), kind: 'notes', name: '笔记资料' }));
  await putFile(root, `${data}/books/b012345678a/text.json`, JSON.stringify(makeBookPages('笔记页')));
  await putFile(root, `${data}/pictures/${PICK}.json`, JSON.stringify({ title: '图', by: 'Author', license: 'CC0', page: 'https://example.com/p', src: 'data:image/png;base64,iVBORw0KGgo=' }));
  await putFile(root, `${data}/model.json`, JSON.stringify({ provider: 'deepseek', model: 'deepseek-chat', name: 'DeepSeek' }));
  await putFile(root, `${data}/settings.json`, JSON.stringify({ pictures: false }));
  await putFile(root, `${data}/tts.json`, JSON.stringify({
    v: 1,
    gptsovits: { apiKey: 'SK-GPT-SECRET-VALUE' },
    openai: [{ id: 'oai1', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', apiKey: 'SK-OAI-SECRET-VALUE' }],
  }));

  await putFile(root, '.credentials.yaml', 'token: DSH-HOST-CREDENTIAL-NEVER-READ');
  await putFile(root, 'sessions/session-secret.jsonl', '{"type":"meta","routeToken":"ROUTE-TOKEN-NEVER-IMPORT"}\n');
  return root;
}

async function vaultText(vault: Vault): Promise<string> {
  const parts: string[] = [];
  for (const file of vault.getFiles()) {
    if (file instanceof TFile) parts.push(await vault.read(file));
  }
  return parts.join('\n');
}

describe('DSH historical migration', () => {
  it('migrates all 6 domains, books/pictures and settings read-only with session mapping and quarantine', async () => {
    const source = await buildDshFixture();
    const beforeHashes = await shaAllFiles(source);
    const app = makeMockApp();
    const bundle = createVaultRepositories(app);
    const binaries = new MemoryBinaries();
    cleanups.push(() => bundle.dispose());

    const report = await migrateDshHistory({ sourceDir: source, vault: app.vault, repositories: bundle, binaries, now: () => new Date('2026-12-31T00:00:00Z') });

    expect(report.sourceUnchanged).toBe(true);
    expect(await shaAllFiles(source)).toEqual(beforeHashes);
    expect(report.failures).toEqual([]);
    expect(report.ok).toBe(true);

    const courses = await bundle.courses.list();
    expect(courses).toHaveLength(1);
    const courseId = asCourseId(courses[0]!.sessionId);
    expect(courses[0]!.sessionId).toBe(courseId);
    expect(report.courseIdMap[OLD_SID]).toBe(courseId);
    expect(await bundle.agentBindings.load(courseId)).toBeNull();
    expect(report.agentBindingsPending).toContain(courseId);

    expect(report.imported.courses).toBe(1);
    expect(report.imported.lectures).toBe(1);
    expect(report.imported.standaloneLectures).toBe(1);
    expect(report.imported.quizzes).toBe(1);
    expect(report.imported.jots).toBe(1);
    expect(report.imported.activityDays).toBe(1);
    expect(report.imported.recallCards).toBe(1);
    expect(report.imported.books).toBe(2);
    expect((await bundle.library.loadBook('b012345678a'))?.value.kind).toBe('text');
    expect(report.imported.pictures).toBe(1);

    const board = (await bundle.lectures.load(courseId, 'l1'))?.value as LectureView | undefined;
    expect(board).toBeDefined();
    expect(board?.lecture.sessionId).toBe(`${courseId}--l1`);
    expect(board?.segments.map((s) => s.id).sort()).toEqual(['s1', 's2', 's3']);
    expect(board?.segments.every((s) => s.sessionId === `${courseId}--l1`)).toBe(true);

    expect((await bundle.jots.load(`${courseId}--l1`))?.value.jots[0]).toMatchObject({ text: 'PRIVATE-JOT-学习者自己的笔迹' });
    expect((await bundle.quizzes.load(courseId, 'l1', 1))?.value.answers).toEqual([0]);

    expect((await bundle.study.load(courseId))?.value.title).toBe('改名后的历史课');
    expect((await bundle.study.load(TEACH_SID))?.value.mode).toBe('teach');
    const standalone = await bundle.standaloneLectures.load(TEACH_SID);
    expect(standalone?.value.lecture.topic).toBe('旧版独立白板课');

    expect((await bundle.activity.loadDay('2026-12-30'))?.value).toMatchObject({ steps: 5, answers: 3 });
    const recall = (await bundle.recall.load())?.value ?? [];
    expect(recall).toHaveLength(1);
    expect(recall[0]).toMatchObject({ sessionId: courseId, due: '2027-01-05', step: 2, right: false });

    expect((await bundle.sessionLinks.load(courseId))?.value.goalId).toBe('goal1');
    expect((await bundle.goals.load('goal1'))?.value.text).toBe('旧诊断目标');
    expect((await bundle.conceptMaps.load('goal1'))?.value.rev).toBe(1);

    expect((await bundle.library.loadBook(BOOK_ID))?.value.name).toBeDefined();
    expect((await bundle.library.loadBookText(BOOK_ID))?.value).toHaveLength(1);
    expect(binaries.data.has(bundle.paths.bookPdfFile(BOOK_ID))).toBe(true);
    expect(binaries.data.has(bundle.paths.bookPageImageFile(BOOK_ID, 1))).toBe(true);
    expect(binaries.data.has(bundle.paths.pictureFile(PICK, 'png'))).toBe(true);
    const pictureMeta = JSON.parse(new TextDecoder().decode(binaries.data.get(bundle.paths.pictureMetaFile(PICK)))) as Record<string, unknown>;
    expect(pictureMeta).toMatchObject({ ext: 'png', by: 'Author' });

    expect(report.settings.ownModel?.model).toBe('deepseek-chat');
    expect(report.settings.picturesEnabled).toBe(false);
    expect(JSON.stringify(report.settings.tts)).not.toContain('apiKey');
    expect(report.skippedSecretFields).toBe(2);

    expect(report.quarantined).toHaveLength(4);
    for (const entry of report.quarantined) {
      const file = app.vault.getAbstractFileByPath(entry.backupPath);
      expect(file).toBeInstanceOf(TFile);
      expect(entry.reason.length).toBeGreaterThan(0);
    }
    const corruptEntry = report.quarantined.find((entry) => entry.key === 'broken-json');
    expect(corruptEntry).toBeDefined();
    expect(await app.vault.read(app.vault.getAbstractFileByPath(corruptEntry!.backupPath) as TFile)).toBe('{"version":1,"record":{broken');
    expect(await readFile(join(source, 'storages/dtcourse/courses/broken-json.json'), 'utf8')).toBe('{"version":1,"record":{broken');

    const allVaultText = await vaultText(app.vault);
    for (const secret of ['SK-GPT-SECRET-VALUE', 'SK-OAI-SECRET-VALUE', 'DSH-HOST-CREDENTIAL-NEVER-READ', 'ROUTE-TOKEN-NEVER-IMPORT']) {
      expect(allVaultText).not.toContain(secret);
    }
    expect(JSON.stringify(report)).not.toContain('ROUTE-TOKEN-NEVER-IMPORT');
  });

  it('is idempotent across repeated runs and recovers missing lectures after an interrupted write', async () => {
    const source = await buildDshFixture();
    const beforeHashes = await shaAllFiles(source);
    const app = makeMockApp();
    const bundle = createVaultRepositories(app);
    const binaries = new MemoryBinaries();
    cleanups.push(() => bundle.dispose());

    let failLectureWrite = true;
    const flakyLectures = new Proxy(bundle.lectures, {
      get(target, prop, receiver) {
        if (prop === 'save') {
          return async (...args: Parameters<typeof target.save>) => {
            if (failLectureWrite) {
              failLectureWrite = false;
              throw new GrindError('storage', 'simulated interruption');
            }
            return target.save(...args);
          };
        }
        const value = Reflect.get(target, prop, receiver) as unknown;
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    const repositories = { ...bundle, lectures: flakyLectures, binaries };

    const first = await migrateDshHistory({ sourceDir: source, vault: app.vault, repositories });
    expect(first.ok).toBe(false);
    expect(first.sourceUnchanged).toBe(true);
    expect(first.failures.some((failure) => failure.scope === 'lectures')).toBe(true);
    expect(await bundle.courses.list()).toHaveLength(1);
    const courseId = asCourseId((await bundle.courses.list())[0]!.sessionId);
    expect(await bundle.lectures.load(courseId, 'l1')).toBeNull();

    const recovered = await migrateDshHistory({ sourceDir: source, vault: app.vault, repositories });
    expect(recovered.failures).toEqual([]);
    expect(recovered.ok).toBe(true);
    expect(await bundle.lectures.load(courseId, 'l1')).not.toBeNull();
    expect(await bundle.courses.list()).toHaveLength(1);

    const third = await migrateDshHistory({ sourceDir: source, vault: app.vault, repositories });
    expect(third.ok).toBe(true);
    expect(third.imported.courses).toBe(0);
    expect(third.skippedExisting).toBeGreaterThan(0);
    expect(await bundle.courses.list()).toHaveLength(1);
    expect((await bundle.recall.load())?.value).toHaveLength(1);
    expect((await bundle.activity.loadDay('2026-12-30'))?.value).toMatchObject({ steps: 5, answers: 3 });
    expect(await shaAllFiles(source)).toEqual(beforeHashes);
  });

  it('writes explicit native ACP bindings only to agent.json and never mixes them into course.sessionId', async () => {
    const source = await mkdtemp(join(tmpdir(), 'dsh-agent-bind-'));
    cleanups.push(async () => rm(source, { recursive: true, force: true }));
    await putFile(source, 'storages/dtcourse/courses/legacy-session-id.json', envelope(baseCourse('legacy-session-id')));
    const app = makeMockApp();
    const bundle = createVaultRepositories(app);
    cleanups.push(() => bundle.dispose());

    const report = await migrateDshHistory({
      sourceDir: source,
      vault: app.vault,
      repositories: bundle,
      agentBindings: { 'legacy-session-id': { agentId: 'dsh', acpSessionId: 'acp-native-session-xyz' } },
    });
    const courseId = asCourseId(report.courseIdMap['legacy-session-id']!);
    const binding = await bundle.agentBindings.load(courseId);
    expect(binding?.value.acpSessionId).toBe('acp-native-session-xyz');
    const storedCourse = (await bundle.courses.load(courseId))?.value;
    expect(storedCourse?.sessionId).toBe(courseId);
    expect(storedCourse?.sessionId).not.toBe('acp-native-session-xyz');
  });

  it('rejects non-DSH source directories before writing anything and migrates versioned records explicitly', async () => {
    const emptyDir = await mkdtemp(join(tmpdir(), 'dsh-empty-'));
    cleanups.push(async () => rm(emptyDir, { recursive: true, force: true }));
    const app = makeMockApp();
    const bundle = createVaultRepositories(app);
    cleanups.push(() => bundle.dispose());

    await expect(migrateDshHistory({ sourceDir: emptyDir, vault: app.vault, repositories: bundle })).rejects.toThrowError(GrindError);
    expect(await bundle.courses.list()).toHaveLength(0);
    expect(app.vault.getFiles()).toHaveLength(0);

    const migrated = migrateDshRecordVersion('dtcourse', 'courses', 0, { legacyTopic: '旧字段' }, 'key1', {
      0: (raw) => ({ ...(raw as Record<string, unknown>), topic: (raw as Record<string, unknown>).legacyTopic, kind: 'short' }),
    }) as Record<string, unknown>;
    expect(migrated).toMatchObject({ v: 1, topic: '旧字段', kind: 'short', sessionId: 'key1', rounds: [], lastLesson: 0 });
    expect(() => migrateDshRecordVersion('dtcourse', 'courses', 2, {}, 'k')).toThrow();
  });
});
