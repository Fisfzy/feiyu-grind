import { createMockApp, createPluginManifest, loadPlugin, unloadPlugin } from '@test/obsidian/app';
import { SecretStorage as MockSecretStorage } from '@test/obsidian/mock';
import { describe, expect, it, vi } from 'vitest';

import { DefaultGrindController } from '@/app/GrindController';
import { GrindEventBus } from '@/app/GrindEvents';
import { GrindPlugin } from '@/app/GrindPlugin';
import type {
  CourseAdminDomainController,
  LectureDomainController,
  LibraryDomainController,
  ShareDomainController,
  VoiceDomainController,
} from '@/contracts/controllerDomains';
import { GrindError } from '@/contracts/errors';
import type { EventDisposer, GrindEventName } from '@/contracts/events';
import { GrindEventPayloadSchemas } from '@/contracts/events';
import { asCourseId, INITIAL_PLAN_REVISION, isPlanRevision, PlanRevisionSchema } from '@/contracts/ids';
import { createLogger, MemoryLogSink } from '@/contracts/logger';
import {
  assertOutsideVault,
  blueprintRecordKey,
  createDesktopStoragePaths,
  createVaultPaths,
} from '@/contracts/paths';
import type {
  ActivityRepository,
  BinaryAssetRepository,
  BlueprintRepository,
  ConceptMapRepository,
  JotRepository,
  LegacyGoalRepository,
  ProbeRepository,
  RepositorySnapshot,
  SessionLinkRepository,
  StudyRepository,
} from '@/contracts/repositories';
import { DEFAULT_GRIND_SETTINGS, GrindSettingsSchema, SECRET_STORAGE_KEYS } from '@/contracts/settings';

function makeMemoryRepository<T>(): {
  repo: LegacyGoalRepository<T> & StudyRepository<T> & SessionLinkRepository<T> & JotRepository<T>;
} {
  const map = new Map<string, RepositorySnapshot<T>>();
  let nextRev = 1;
  const repo = {
    async list() {
      return [...map.values()].map((s) => s.value);
    },
    async load(key: string) {
      return map.get(key) ?? null;
    },
    async save(key: string, value: T, expectedRevision: number | null) {
      const current = map.get(key) ?? null;
      if ((current?.revision ?? null) !== expectedRevision) {
        throw new GrindError('revision_conflict', `Revision mismatch for ${key}`);
      }
      const snapshot: RepositorySnapshot<T> = { value, revision: current ? current.revision + 1 : nextRev++ };
      map.set(key, snapshot);
      return snapshot;
    },
    async delete(key: string, expectedRevision: number | null) {
      const current = map.get(key) ?? null;
      if (current && (current.revision !== expectedRevision)) {
        throw new GrindError('revision_conflict', `Revision mismatch for ${key}`);
      }
      if (!current && expectedRevision !== null) {
        throw new GrindError('revision_conflict', `Record missing for ${key}`);
      }
      map.delete(key);
    },
  };
  return { repo };
}

describe('expanded storage paths and external desktop storage', () => {
  it('provides jots, dtdays, dtutor, study and binary resource paths under the Vault root', () => {
    const paths = createVaultPaths();
    const c1 = asCourseId('c1');
    expect(paths.courseJotFile(c1, 'l2')).toBe('DSH-Grind/courses/c1/jots/l2.json');
    expect(paths.jotFileForKey('c1--l2')).toBe('DSH-Grind/courses/c1/jots/l2.json');
    expect(paths.jotFileForKey('standalone-teach-1')).toBe('DSH-Grind/standalone/standalone-teach-1/jots.json');
    expect(paths.standaloneLectureFile('s1')).toBe('DSH-Grind/standalone/s1/lecture.json');

    expect(paths.legacyGoalFile('g1')).toBe('DSH-Grind/dtutor/goals/g1.json');
    expect(paths.sessionLinkFile('s1')).toBe('DSH-Grind/dtutor/session-links/s1.json');
    expect(paths.conceptMapFile('g1')).toBe('DSH-Grind/dtutor/maps/g1.json');
    expect(paths.probeFile('p1')).toBe('DSH-Grind/dtutor/probes/p1.json');
    expect(paths.blueprintFile('g1', 3)).toBe(`DSH-Grind/dtutor/blueprints/${blueprintRecordKey('g1', 3)}.json`);
    expect(blueprintRecordKey('g1', 3)).toBe('g1-r3');

    expect(paths.activityDayFile('2026-12-31')).toBe('DSH-Grind/dtdays/2026-12-31.json');
    expect(() => paths.activityDayFile('../../etc')).toThrowError(GrindError);
    expect(paths.studyRecordFile('s1')).toBe('DSH-Grind/study/s1.json');

    expect(paths.bookPdfFile('b1')).toBe('DSH-Grind/library/b1/file.pdf');
    expect(paths.bookPageImageFile('b1', 4)).toBe('DSH-Grind/library/b1/pages/p4.png');
    expect(paths.bookMarksFile('b1')).toBe('DSH-Grind/library/b1/marks.json');
    expect(paths.bookPhotoFile('b1', 0, 'jpg')).toBe('DSH-Grind/library/b1/photos/0.jpg');
    expect(() => paths.bookPhotoFile('b1', -1, 'jpg')).toThrowError(GrindError);
    expect(paths.pictureFile('pic-1', 'png')).toBe('DSH-Grind/assets/pictures/pic-1.png');
    expect(paths.pictureMetaFile('pic-1')).toBe('DSH-Grind/assets/pictures/pic-1.meta.json');
    expect(paths.chatFile(c1)).toBe('DSH-Grind/courses/c1/chat.json');
    expect(() => paths.lectureFile(c1, 'invalid')).toThrowError(GrindError);
    expect(() => paths.legacyGoalFile('../escape')).toThrowError(GrindError);
  });

  it('resolves Vault-external desktop storage outside the Vault and rejects unsafe custom paths', () => {
    const appSupport = '/Users/test/Library/Application Support/Obsidian';
    const desktop = createDesktopStoragePaths(appSupport);
    expect(desktop.root).toBe(`${appSupport}/obsidsh-grind`);
    expect(desktop.gptSovitsDir).toBe(`${appSupport}/obsidsh-grind/tts/gpt-sovits`);
    expect(desktop.ttsCacheDir).toBe(`${appSupport}/obsidsh-grind/cache/tts`);
    const custom = createDesktopStoragePaths(appSupport, '/Volumes/External/grind-data');
    expect(custom.root).toBe('/Volumes/External/grind-data');
    expect(custom.workspaceDir(asCourseId('c1'))).toBe('/Volumes/External/grind-data/workspaces/c1');
    expect(() => createDesktopStoragePaths('relative/support')).toThrowError(GrindError);
    expect(() => createDesktopStoragePaths(appSupport, 'relative/custom')).toThrowError(GrindError);

    assertOutsideVault('/Users/test/External/grind-models', '/Users/test/Documents/Vault');
    assertOutsideVault('/Users/test/Documents/Vault2/grind', '/Users/test/Documents/Vault');
    expect(() => assertOutsideVault('/Users/test/Documents/Vault/DSH-Grind/cache', '/Users/test/Documents/Vault')).toThrowError(
      GrindError,
    );
    expect(() => assertOutsideVault('/Users/test/Documents/Vault', '/Users/test/Documents/Vault')).toThrowError(GrindError);
  });
});

describe('settings external storage, SecretStorage keys, and planRev distinction', () => {
  it('supports picturesEnabled and externalStorageDir validation', () => {
    const base = GrindSettingsSchema.parse({
      schemaVersion: 1,
      backend: 'dsh',
      cliPath: '',
      customCommand: '',
      customArgs: [],
      model: '',
      effort: 'default',
      vaultRoot: 'DSH-Grind',
      defaultCourseKind: 'short',
      locale: 'zh',
      picturesEnabled: true,
      externalStorageDir: '',
    });
    expect(GrindSettingsSchema.safeParse({ ...base, externalStorageDir: 'relative/dir' }).success).toBe(false);
    expect(GrindSettingsSchema.safeParse({ ...base, externalStorageDir: '/Volumes/ext' }).success).toBe(true);
  });

  it('defines SecretStorage keys compatible with Obsidian SecretStorage', () => {
    const storage = new MockSecretStorage();
    for (const key of Object.values(SECRET_STORAGE_KEYS)) {
      expect(key).toMatch(/^[a-z0-9-]+$/);
      storage.setSecret(key, 'value-for-key');
      expect(storage.getSecret(key)).toBe('value-for-key');
    }
  });

  it('distinguishes Plan.rev (draft version) from Vault file revision', async () => {
    expect(INITIAL_PLAN_REVISION).toBe(1);
    expect(isPlanRevision(2)).toBe(true);
    expect(isPlanRevision(0)).toBe(false);
    expect(PlanRevisionSchema.safeParse(1).success).toBe(true);

    const controller = new DefaultGrindController({
      events: new GrindEventBus(),
      logger: createLogger(new MemoryLogSink().push),
      getPorts: () => ({
        updateRoute: async () => ({ revision: 3, planRev: 7 }),
        confirmRoute: async () => ({ revision: 4, planRev: 7 }),
      }),
    });
    const updated = await controller.updateRoute(asCourseId('c-rev'), [
      { id: 'l1', title: 't', goal: 'g', points: ['p'], minutes: 20, day: 1 },
    ]);
    expect(updated.revision).toBe(3);
    expect(updated.planRev).toBe(7);
    const confirmed = await controller.confirmRoute(asCourseId('c-rev'));
    expect(confirmed.revision).toBe(4);
    expect(confirmed.planRev).toBe(7);
  });
});

describe('expanded repository interfaces and optimistic concurrency contract', () => {
  it('enforces expectedRevision without confusing record rev with file revision', async () => {
    const { repo } = makeMemoryRepository<{ rev: number; title: string }>();
    const created = await repo.save('g1', { rev: 1, title: 'first' }, null);
    expect(created.revision).toBe(1);
    await expect(repo.save('g1', { rev: 2, title: 'dup create' }, null)).rejects.toMatchObject({ code: 'revision_conflict' });

    const updated = await repo.save('g1', { rev: 10, title: 'second' }, created.revision);
    expect(updated.revision).toBe(2);
    expect(updated.value.rev).toBe(10);
    expect((await repo.load('g1'))?.value.title).toBe('second');

    await repo.delete('g1', updated.revision);
    expect(await repo.load('g1')).toBeNull();
  });

  it('types all additional repositories and binary asset repository', async () => {
    const activity: ActivityRepository<{ date: string }> = {
      listDays: async () => [],
      loadDay: async () => null,
      saveDay: async (_d, value, rev) => ({ value, revision: rev ?? 1 }),
      deleteDay: async () => undefined,
    };
    const conceptMap: ConceptMapRepository<{ rev: number }> = {
      load: async () => null,
      save: async (_g, value, rev) => ({ value, revision: rev ?? 1 }),
      delete: async () => undefined,
    };
    const probe: ProbeRepository<{ id: string }> = {
      listForGoal: async () => [],
      load: async () => null,
      save: async (_id, value, rev) => ({ value, revision: rev ?? 1 }),
      delete: async () => undefined,
    };
    const blueprints: BlueprintRepository<{ rev: number }> = {
      listForGoal: async () => [],
      load: async () => null,
      save: async (_g, _r, value, rev) => ({ value, revision: rev ?? 1 }),
      delete: async () => undefined,
    };
    const binaryFiles = new Map<string, Uint8Array>();
    const binary: BinaryAssetRepository = {
      exists: async (p) => binaryFiles.has(p),
      read: async (p) => binaryFiles.get(p) ?? null,
      write: async (p, data) => {
        binaryFiles.set(p, data instanceof Uint8Array ? data : new Uint8Array(data));
      },
      delete: async (p) => {
        binaryFiles.delete(p);
      },
    };
    void activity;
    void conceptMap;
    void probe;
    void blueprints;
    await binary.write('DSH-Grind/library/b1/file.pdf', new Uint8Array([1, 2, 3]));
    expect(await binary.exists('DSH-Grind/library/b1/file.pdf')).toBe(true);
    expect(await binary.read('DSH-Grind/library/b1/file.pdf')).toEqual(new Uint8Array([1, 2, 3]));
  });
});

describe('GrindController domain extensions and event payload schemas', () => {
  it('exposes typed domain controllers once wired and disposes them on clear/unload', async () => {
    const app = createMockApp();
    const plugin = new GrindPlugin(app, createPluginManifest());
    await loadPlugin(plugin);

    expect(() => plugin.controller.domain('voice')).toThrowError(GrindError);
    expect(() => plugin.controller.domain('course')).toThrowError(GrindError);
    expect(() => plugin.controller.domain('library')).toThrowError(GrindError);
    expect(() => plugin.controller.domain('share')).toThrowError(GrindError);

    const voiceDispose = vi.fn();
    const voice: VoiceDomainController & { dispose(): void } = {
      startRecording: vi.fn(async () => ({ recordingId: 'rec-1' })),
      stopRecording: vi.fn(async () => ({ text: '复述内容' })),
      cancelRecording: vi.fn(async () => undefined),
      dispose: voiceDispose,
    };
    const courseAdmin: CourseAdminDomainController = {
      updateOrganization: vi.fn(async () => ({ revision: 2 })),
      trashCourse: vi.fn(async () => ({ revision: 3 })),
      restoreCourse: vi.fn(async () => ({ revision: 4 })),
      deleteCoursePermanently: vi.fn(async () => undefined),
      setStudyMode: vi.fn(async () => ({ revision: 5 })),
    };
    const library: LibraryDomainController = {
      chooseBooks: vi.fn(async () => ({ revision: 6 })),
      setBookRange: vi.fn(async () => ({ revision: 7 })),
      removeBook: vi.fn(async () => ({ revision: 8 })),
    };
    const share: ShareDomainController = {
      exportOfflineHtml: vi.fn(async () => ({ path: 'out.html' })),
      exportCoursePackage: vi.fn(async () => ({ path: 'pkg.zip' })),
      importCoursePackage: vi.fn(async () => ({ courseId: asCourseId('imported') })),
    };
    const whiteboard: LectureDomainController = {
      reteachLesson: vi.fn(async (cid) => ({ courseId: cid, revision: 9 })),
      correctSegment: vi.fn(async (cid) => ({ courseId: cid, revision: 10 })),
      setLectureDepth: vi.fn(async () => ({ revision: 11 })),
      setLocale: vi.fn(async () => ({ revision: 12 })),
    };
    plugin.setDomainControllers({ voice, course: courseAdmin, library, share, whiteboard });

    const started = await plugin.controller.domain('voice').startRecording(asCourseId('c1'));
    expect(started.recordingId).toBe('rec-1');
    expect(await plugin.controller.domain('course').trashCourse(asCourseId('c1'))).toEqual({ revision: 3 });
    expect(await plugin.controller.domain('library').chooseBooks(asCourseId('c1'), { choice: 'use', books: [{ bookId: 'b1', from: 1 }] })).toEqual({ revision: 6 });
    expect(await plugin.controller.domain('share').exportOfflineHtml(asCourseId('c1'))).toEqual({ path: 'out.html' });
    expect((await plugin.controller.domain('whiteboard').setLectureDepth(asCourseId('c1'), 'kept')).revision).toBe(11);
    expect(() => plugin.controller.domain('gauge')).toThrowError(GrindError);

    unloadPlugin(plugin);
    expect(voiceDispose).toHaveBeenCalledTimes(1);
  });

  it('validates emitted payloads against GrindEventPayloadSchemas and supports EventDisposer', () => {
    const courseId = asCourseId('c-events');
    const checked: string[] = [];
    const sampleEmits: { event: GrindEventName; payload: unknown }[] = [
      { event: 'course:created', payload: { courseId, revision: 1 } },
      { event: 'course:updated', payload: { courseId, revision: 1, source: 'local' } },
      { event: 'course:deleted', payload: { courseId } },
      { event: 'route:updated', payload: { courseId, revision: 2 } },
      { event: 'lesson:opened', payload: { courseId, lessonId: 'l1' } },
      { event: 'lecture:updated', payload: { courseId, lessonId: 'l1', revision: 2 } },
      { event: 'quiz:updated', payload: { courseId, lessonId: 'l1', quizNo: 1, revision: 3 } },
      { event: 'recall:updated', payload: { cardId: 'k1', revision: 4 } },
      {
        event: 'session:update',
        payload: { courseId, runId: asRunIdTest(), update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'hi' } } },
      },
      { event: 'agent:status-changed', payload: { courseId, status: 'reconnecting' } },
      { event: 'permission:requested', payload: { requestId: 'req-1', courseId, toolName: 'bash' } },
      { event: 'run:started', payload: { courseId, runId: asRunIdTest(), revision: 1, kind: 'question' } },
      { event: 'run:finished', payload: { courseId, runId: asRunIdTest(), stopReason: 'end_turn', revision: 1 } },
      { event: 'run:error', payload: { courseId, runId: asRunIdTest(), revision: 1, error: { code: 'agent_crashed', message: 'x' } } },
      { event: 'mcp:tool', payload: { courseId, runId: asRunIdTest(), toolName: 'course_ask', ok: true } },
      { event: 'settings:changed', payload: { settings: DEFAULT_GRIND_SETTINGS } },
    ];
    for (const { event, payload } of sampleEmits) {
      const schema = GrindEventPayloadSchemas[event];
      expect(schema.safeParse(payload).success, `schema for ${event}`).toBe(true);
      checked.push(event);
    }
    expect(checked).toHaveLength(16);
    expect(Object.keys(GrindEventPayloadSchemas).sort()).toEqual((checked as GrindEventName[]).sort());
    expect(GrindEventPayloadSchemas['agent:status-changed'].safeParse({ courseId, status: 'bogus' }).success).toBe(false);

    const bus = new GrindEventBus();
    let calls = 0;
    const dispose: EventDisposer = bus.subscribe('course:created', () => {
      calls += 1;
    });
    bus.emit('course:created', { courseId, revision: 1 });
    expect(calls).toBe(1);
    dispose();
    bus.emit('course:created', { courseId, revision: 2 });
    expect(calls).toBe(1);
    expect(bus.listenerCount()).toBe(0);
  });
});

function asRunIdTest() {
  return 'run-test-fixed' as unknown as import('@/contracts/ids').RunId;
}
