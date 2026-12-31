import { TFile } from 'obsidian';
import type { z } from 'zod';

import { GrindError } from '../../contracts/errors';
import type { CourseId } from '../../contracts/ids';
import { asCourseId, isCourseId, LESSON_ID_PATTERN } from '../../contracts/ids';
import type { CourseAgentBinding, VaultPaths } from '../../contracts/paths';
import { CourseAgentBindingSchema } from '../../contracts/paths';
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
  StandaloneLectureRepository,
  StudyRepository,
} from '../../contracts/repositories';
import { QuizSchema } from '../../core/model/course/schema';
import type { Quiz } from '../../core/model/course/types';
import type { JotBook } from '../../core/model/lecture/jots';
import type {
  Blueprint,
  ConceptMap,
  Goal,
  Probe,
  SessionLink,
} from '../../core/model/schema';
import { SAFE_KEY } from '../../core/model/schema';
import type { StudyRecord } from '../../core/model/study';
import { assertNotAborted } from '../../core/store';
import type { ActivityDayRecord, LectureEnvelope } from './schemas';
import {
  ActivityDayRecordSchema,
  BlueprintSchema,
  ConceptMapSchema,
  GoalSchema,
  JotBookSchema,
  LectureEnvelopeSchema,
  ProbeSchema,
  SessionLinkSchema,
  StudyRecordSchema,
} from './schemas';
import type { PathMatch, UpdateMutator, VaultHost, VaultRepositoryOptions } from './types';
import { normalizeRepositoryOptions, resolveVault } from './types';
import { normalizeVaultFilePath } from './VaultPaths';
import { VaultRepositoryBase } from './VaultRepositoryBase';
import { acquireVaultContext, type VaultStorageContext } from './VaultStorageContext';

interface KeyedSpec<T> {
  readonly schema: z.ZodType<T>;
  readonly dir?: (paths: VaultPaths) => string;
  readonly pathFor: (paths: VaultPaths, key: string) => string;
  readonly matchPath?: (paths: VaultPaths, path: string) => PathMatch | null;
}

function defaultMatchPath(paths: VaultPaths, path: string, dir: (paths: VaultPaths) => string): PathMatch | null {
  const base = dir(paths);
  if (!path.startsWith(`${base}/`)) return null;
  const fileName = path.slice(base.length + 1);
  if (fileName.includes('/') || !fileName.endsWith('.json')) return null;
  const key = fileName.slice(0, -5);
  return SAFE_KEY.test(key) ? { key } : null;
}

export class VaultKeyedRepository<T> extends VaultRepositoryBase<T> {
  private readonly paths: VaultPaths;
  private readonly keyedSpec: KeyedSpec<T>;

  constructor(host: VaultHost, options: VaultRepositoryOptions<T> | string | undefined, spec: KeyedSpec<T>) {
    const opts = normalizeRepositoryOptions(options, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, opts);
    const { context } = acquired;
    const paths = context.paths;
    super(context, opts, () => {
      if (acquired.releaseOnDispose) context.release();
    }, spec.schema, {
      matchPath: (path) =>
        spec.matchPath ? spec.matchPath(paths, path) : defaultMatchPath(paths, path, spec.dir ?? (() => paths.root)),
    });
    this.paths = paths;
    this.keyedSpec = spec;
  }

  protected pathFor(key: string): string {
    return this.keyedSpec.pathFor(this.paths, key);
  }

  async list(signal?: AbortSignal): Promise<readonly T[]> {
    const entries = await this.listSnapshots(signal);
    return entries.map((entry) => entry.value);
  }

  async listSnapshots(signal?: AbortSignal): Promise<readonly RepositorySnapshot<T>[]> {
    this.assertOpen();
    if (!this.keyedSpec.dir) return [];
    const keys = this.context.vault
      .getFiles()
      .map((file) => file.path)
      .map((path) => this.spec.matchPath(path))
      .filter((match): match is PathMatch => match !== null)
      .map((match) => match.key);
    const loaded = await Promise.all(keys.map((key) => this.load(key, signal)));
    return loaded.filter((s): s is RepositorySnapshot<T> => s !== null);
  }

  protected async listWhere(predicate: (value: T) => boolean, signal?: AbortSignal): Promise<readonly T[]> {
    const values = await this.list(signal);
    return values.filter(predicate);
  }

  async load(key: string, signal?: AbortSignal): Promise<RepositorySnapshot<T> | null> {
    this.assertOpen();
    return this.file(this.pathFor(key)).load(signal);
  }

  async save(key: string, value: T, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<T>> {
    this.assertOpen();
    return this.file(this.pathFor(key)).save(value, expectedRevision, signal);
  }

  async delete(key: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    return this.file(this.pathFor(key)).delete(expectedRevision, signal);
  }

  async update(key: string, mutator: UpdateMutator<T>, signal?: AbortSignal): Promise<RepositorySnapshot<T>> {
    this.assertOpen();
    return this.file(this.pathFor(key)).update(mutator, signal);
  }

  reload(key: string, signal?: AbortSignal): Promise<RepositorySnapshot<T> | null> {
    return this.load(key, signal);
  }
}

export class VaultStandaloneLectureRepository<TLectureEnvelope = LectureEnvelope>
  extends VaultKeyedRepository<TLectureEnvelope>
  implements StandaloneLectureRepository<TLectureEnvelope>
{
  constructor(host: VaultHost, options?: VaultRepositoryOptions<TLectureEnvelope> | string) {
    super(host, options, {
      schema: LectureEnvelopeSchema as unknown as z.ZodType<TLectureEnvelope>,
      pathFor: (paths, key) => paths.standaloneLectureFile(key),
      matchPath: (paths, path) => {
        const prefix = `${paths.standaloneDir}/`;
        if (!path.startsWith(prefix)) return null;
        const parts = path.slice(prefix.length).split('/');
        const key = parts[0];
        if (parts.length !== 2 || parts[1] !== 'lecture.json' || !key || !SAFE_KEY.test(key)) return null;
        return { key };
      },
    });
  }
}

export class VaultJotRepository<TJotBook = JotBook>
  extends VaultKeyedRepository<TJotBook>
  implements JotRepository<TJotBook>
{
  constructor(host: VaultHost, options?: VaultRepositoryOptions<TJotBook> | string) {
    super(host, options, {
      schema: JotBookSchema as unknown as z.ZodType<TJotBook>,
      pathFor: (paths, key) => paths.jotFileForKey(key),
      matchPath: (paths, path) => {
        const standalonePrefix = `${paths.standaloneDir}/`;
        if (path.startsWith(standalonePrefix)) {
          const parts = path.slice(standalonePrefix.length).split('/');
          const key = parts[0];
          if (parts.length === 2 && parts[1] === 'jots.json' && key && SAFE_KEY.test(key)) return { key };
          return null;
        }
        const coursesPrefix = `${paths.coursesDir}/`;
        if (!path.startsWith(coursesPrefix)) return null;
        const parts = path.slice(coursesPrefix.length).split('/');
        if (parts.length !== 3 || parts[1] !== 'jots' || !parts[0] || !parts[2]?.endsWith('.json')) return null;
        const lessonId = parts[2].slice(0, -5);
        if (!LESSON_ID_PATTERN.test(lessonId)) return null;
        return { key: `${parts[0]}--${lessonId}` };
      },
    });
  }
}

export class VaultStudyRepository<TStudyRecord = StudyRecord>
  extends VaultKeyedRepository<TStudyRecord>
  implements StudyRepository<TStudyRecord>
{
  constructor(host: VaultHost, options?: VaultRepositoryOptions<TStudyRecord> | string) {
    super(host, options, {
      schema: StudyRecordSchema as unknown as z.ZodType<TStudyRecord>,
      dir: (paths) => paths.studyDir,
      pathFor: (paths, key) => paths.studyRecordFile(key),
    });
  }
}

export class VaultActivityRepository<TDayRecord = ActivityDayRecord>
  extends VaultKeyedRepository<TDayRecord>
  implements ActivityRepository<TDayRecord>
{
  constructor(host: VaultHost, options?: VaultRepositoryOptions<TDayRecord> | string) {
    super(host, options, {
      schema: ActivityDayRecordSchema as unknown as z.ZodType<TDayRecord>,
      dir: (paths) => paths.dtdaysDir,
      pathFor: (paths, key) => paths.activityDayFile(key),
    });
  }

  listDays(signal?: AbortSignal): Promise<readonly TDayRecord[]> {
    return this.list(signal);
  }

  async loadDay(day: string, signal?: AbortSignal): Promise<RepositorySnapshot<TDayRecord> | null> {
    return this.load(day, signal);
  }

  async saveDay(day: string, value: TDayRecord, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TDayRecord>> {
    return this.save(day, value, expectedRevision, signal);
  }

  deleteDay(day: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    return this.delete(day, expectedRevision, signal);
  }
}

export class VaultLegacyGoalRepository<TGoal = Goal>
  extends VaultKeyedRepository<TGoal>
  implements LegacyGoalRepository<TGoal>
{
  constructor(host: VaultHost, options?: VaultRepositoryOptions<TGoal> | string) {
    super(host, options, {
      schema: GoalSchema as unknown as z.ZodType<TGoal>,
      dir: (paths) => `${paths.dtutorDir}/goals`,
      pathFor: (paths, key) => paths.legacyGoalFile(key),
    });
  }
}

export class VaultSessionLinkRepository<TSessionLink = SessionLink>
  extends VaultKeyedRepository<TSessionLink>
  implements SessionLinkRepository<TSessionLink>
{
  constructor(host: VaultHost, options?: VaultRepositoryOptions<TSessionLink> | string) {
    super(host, options, {
      schema: SessionLinkSchema as unknown as z.ZodType<TSessionLink>,
      dir: (paths) => `${paths.dtutorDir}/session-links`,
      pathFor: (paths, key) => paths.sessionLinkFile(key),
    });
  }
}

export class VaultConceptMapRepository<TConceptMap = ConceptMap>
  extends VaultKeyedRepository<TConceptMap>
  implements ConceptMapRepository<TConceptMap>
{
  constructor(host: VaultHost, options?: VaultRepositoryOptions<TConceptMap> | string) {
    super(host, options, {
      schema: ConceptMapSchema as unknown as z.ZodType<TConceptMap>,
      dir: (paths) => `${paths.dtutorDir}/maps`,
      pathFor: (paths, key) => paths.conceptMapFile(key),
    });
  }
}

export class VaultProbeRepository<TProbe = Probe>
  extends VaultKeyedRepository<TProbe>
  implements ProbeRepository<TProbe>
{
  constructor(host: VaultHost, options?: VaultRepositoryOptions<TProbe> | string) {
    super(host, options, {
      schema: ProbeSchema as unknown as z.ZodType<TProbe>,
      dir: (paths) => `${paths.dtutorDir}/probes`,
      pathFor: (paths, key) => paths.probeFile(key),
    });
  }

  listForGoal(goalId: string, signal?: AbortSignal): Promise<readonly TProbe[]> {
    return this.listWhere((value) => (value as { goalId?: unknown }).goalId === goalId, signal);
  }
}

export class VaultBlueprintRepository<TBlueprint = Blueprint>
  extends VaultRepositoryBase<TBlueprint>
  implements BlueprintRepository<TBlueprint>
{
  private readonly paths: VaultPaths;

  constructor(host: VaultHost, options?: VaultRepositoryOptions<TBlueprint> | string) {
    const opts = normalizeRepositoryOptions(options, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, opts);
    const { context } = acquired;
    const paths = context.paths;
    const blueprintsDir = `${paths.dtutorDir}/blueprints`;
    super(context, opts, () => {
      if (acquired.releaseOnDispose) context.release();
    }, BlueprintSchema as unknown as z.ZodType<TBlueprint>, {
      matchPath: (path) => {
        if (!path.startsWith(`${blueprintsDir}/`) || !path.endsWith('.json')) return null;
        const name = path.slice(blueprintsDir.length + 1, -5);
        if (name.includes('/')) return null;
        return { key: name };
      },
    });
    this.paths = paths;
  }

  async listForGoal(goalId: string, signal?: AbortSignal): Promise<readonly TBlueprint[]> {
    const dir = `${this.paths.dtutorDir}/blueprints/`;
    const loaded = await Promise.all(
      this.context.vault
        .getFiles()
        .map((file) => file.path)
        .filter((path) => path.startsWith(dir) && path.endsWith('.json'))
        .map(async (path): Promise<TBlueprint | null> => {
          const name = path.slice(dir.length, -5);
          const match = /^(.*)-r(\d+)$/.exec(name);
          if (!match || match[1] !== goalId) return null;
          const rev = Number(match[2]);
          if (!Number.isInteger(rev) || rev < 1) return null;
          const snapshot = await this.load(goalId, rev, signal);
          return snapshot ? snapshot.value : null;
        }),
    );
    const items: (TBlueprint | null)[] = loaded;
    return items.filter((item): item is TBlueprint => item !== null);
  }

  async load(goalId: string, rev: number, signal?: AbortSignal): Promise<RepositorySnapshot<TBlueprint> | null> {
    return this.file(this.paths.blueprintFile(goalId, rev)).load(signal);
  }

  async save(goalId: string, rev: number, value: TBlueprint, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TBlueprint>> {
    return this.file(this.paths.blueprintFile(goalId, rev)).save(value, expectedRevision, signal);
  }

  async delete(goalId: string, rev: number, expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    return this.file(this.paths.blueprintFile(goalId, rev)).delete(expectedRevision, signal);
  }
}

export interface CourseQuizRepository<TQuiz> {
  load(courseId: CourseId, lessonId: string, quizNo: number, signal?: AbortSignal): Promise<RepositorySnapshot<TQuiz> | null>;
  save(
    courseId: CourseId,
    lessonId: string,
    quizNo: number,
    value: TQuiz,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TQuiz>>;
  delete(courseId: CourseId, lessonId: string, quizNo: number, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

export class VaultQuizRepository<TQuiz = Quiz>
  extends VaultRepositoryBase<TQuiz>
  implements CourseQuizRepository<TQuiz>
{
  private readonly paths: VaultPaths;

  constructor(host: VaultHost, options?: VaultRepositoryOptions<TQuiz> | string) {
    const opts = normalizeRepositoryOptions(options, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, opts);
    const { context } = acquired;
    const paths = context.paths;
    super(context, opts, () => {
      if (acquired.releaseOnDispose) context.release();
    }, QuizSchema as unknown as z.ZodType<TQuiz>, {
      matchPath: (path) => matchQuizPath(path, paths),
    });
    this.paths = paths;
  }

  async load(courseId: CourseId, lessonId: string, quizNo: number, signal?: AbortSignal): Promise<RepositorySnapshot<TQuiz> | null> {
    return this.file(this.paths.quizFile(courseId, lessonId, quizNo)).load(signal);
  }

  async save(
    courseId: CourseId,
    lessonId: string,
    quizNo: number,
    value: TQuiz,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TQuiz>> {
    return this.file(this.paths.quizFile(courseId, lessonId, quizNo)).save(value, expectedRevision, signal);
  }

  async delete(courseId: CourseId, lessonId: string, quizNo: number, expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    return this.file(this.paths.quizFile(courseId, lessonId, quizNo)).delete(expectedRevision, signal);
  }

  async update(
    courseId: CourseId,
    lessonId: string,
    quizNo: number,
    mutator: UpdateMutator<TQuiz>,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TQuiz>> {
    return this.file(this.paths.quizFile(courseId, lessonId, quizNo)).update(mutator, signal);
  }
}

function matchQuizPath(path: string, paths: VaultPaths): PathMatch | null {
  const prefix = `${paths.coursesDir}/`;
  if (!path.startsWith(prefix)) return null;
  const parts = path.slice(prefix.length).split('/');
  const courseId = parts[0];
  if (parts.length !== 3 || parts[1] !== 'quizzes' || !courseId) return null;
  const match = /^(l\d+)-(\d+)\.json$/.exec(parts[2] ?? '');
  if (!match || !match[1] || !match[2]) return null;
  const quizNo = Number(match[2]);
  if (!Number.isInteger(quizNo) || quizNo < 1 || !LESSON_ID_PATTERN.test(match[1])) return null;
  return {
    key: `${courseId}--${match[1]}-${String(quizNo)}`,
    ...(isCourseId(courseId) ? { courseId: asCourseId(courseId) } : {}),
    lessonId: match[1],
    quizNo,
  };
}

export class VaultAgentBindingRepository<TBinding = CourseAgentBinding> extends VaultRepositoryBase<TBinding> {
  private readonly paths: VaultPaths;

  constructor(host: VaultHost, options?: VaultRepositoryOptions<TBinding> | string) {
    const opts = normalizeRepositoryOptions(options, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, opts);
    const { context } = acquired;
    const paths = context.paths;
    super(context, opts, () => {
      if (acquired.releaseOnDispose) context.release();
    }, CourseAgentBindingSchema as unknown as z.ZodType<TBinding>, {
      matchPath: (path) => {
        const prefix = `${paths.coursesDir}/`;
        if (!path.startsWith(prefix)) return null;
        const parts = path.slice(prefix.length).split('/');
        const key = parts[0];
        if (parts.length === 2 && parts[1] === 'agent.json' && key && isCourseId(key)) {
          return { key, courseId: asCourseId(key) };
        }
        return null;
      },
    });
    this.paths = paths;
  }

  async load(courseId: CourseId, signal?: AbortSignal): Promise<RepositorySnapshot<TBinding> | null> {
    return this.file(this.paths.agentFile(courseId)).load(signal);
  }

  async save(courseId: CourseId, value: TBinding, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TBinding>> {
    return this.file(this.paths.agentFile(courseId)).save(value, expectedRevision, signal);
  }

  async delete(courseId: CourseId, expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    return this.file(this.paths.agentFile(courseId)).delete(expectedRevision, signal);
  }

  async getBinding(courseId: CourseId, signal?: AbortSignal): Promise<TBinding | null> {
    const snapshot = await this.load(courseId, signal);
    return snapshot ? snapshot.value : null;
  }
}

export class VaultBinaryAssetRepository implements BinaryAssetRepository {
  private readonly context: VaultStorageContext;
  private readonly releaseContext: () => void;
  private disposed = false;

  constructor(host: VaultHost, options: VaultRepositoryOptions | string = {}) {
    const opts = normalizeRepositoryOptions(options, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, opts);
    this.context = acquired.context;
    this.releaseContext = () => {
      if (acquired.releaseOnDispose) this.context.release();
    };
  }

  exists(path: string, signal?: AbortSignal): Promise<boolean> {
    this.assertOpen();
    return this.runForPath(path, (normalized) => Promise.resolve(this.context.vault.getAbstractFileByPath(normalized) instanceof TFile), signal);
  }

  read(path: string, signal?: AbortSignal): Promise<Uint8Array | null> {
    this.assertOpen();
    return this.runForPath(path, async (normalized) => {
      const file = this.context.vault.getAbstractFileByPath(normalized);
      if (!(file instanceof TFile)) return null;
      const buffer = await this.context.vault.readBinary(file);
      return new Uint8Array(buffer);
    }, signal);
  }

  write(path: string, data: Uint8Array | ArrayBuffer, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    const buffer = toArrayBuffer(data);
    return this.runForPath(path, async (normalized) => {
      await this.context.ensureParent(normalized);
      const file = this.context.vault.getAbstractFileByPath(normalized);
      await this.context.runTracked(normalized, async () => {
        if (file instanceof TFile) await this.context.vault.modifyBinary(file, buffer);
        else await this.context.vault.createBinary(normalized, buffer);
      });
    }, signal);
  }

  async delete(path: string, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    return this.runForPath(path, async (normalized) => {
      const file = this.context.vault.getAbstractFileByPath(normalized);
      if (file instanceof TFile) await this.context.runTracked(normalized, () => this.context.deleteFile(file));
    }, signal);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseContext();
  }

  private async runForPath<T>(rawPath: string, operation: (path: string) => Promise<T>, signal?: AbortSignal): Promise<T> {
    assertNotAborted(signal);
    const normalized = normalizeVaultFilePath(rawPath);
    return this.context.queue.run(`binary:${normalized}`, async () => {
      assertNotAborted(signal);
      try {
        return await operation(normalized);
      } catch (error) {
        if (GrindError.is(error)) throw error;
        throw new GrindError('storage', `Vault 二进制文件操作失败: ${normalized}`, { cause: error });
      }
    }, signal);
  }

  private assertOpen(): void {
    if (this.disposed) throw new GrindError('storage', 'Vault 二进制仓储已释放');
  }
}

function toArrayBuffer(data: Uint8Array | ArrayBuffer): ArrayBuffer {
  if (data instanceof ArrayBuffer) return data;
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}
