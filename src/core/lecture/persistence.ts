import { GrindError } from '../../contracts/errors';
import type { CourseId } from '../../contracts/ids';
import { isCourseId, splitCourseLessonKey } from '../../contracts/ids';
import type {
  JotRepository,
  LectureRepository,
  RepositorySnapshot,
  StandaloneLectureRepository,
} from '../../contracts/repositories';
import type { JotBook } from '../model/lecture/jots';
import { LectureSchema, SegmentSchema } from '../model/lecture/schema';
import type { LectureView } from '../model/lecture/types';

export type LectureEnvelope = LectureView;

export interface LecturePersistence {
  loadLecture(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<LectureEnvelope> | null>;
  saveLecture(
    sessionKey: string,
    value: LectureEnvelope,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<LectureEnvelope>>;
  loadJots(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<JotBook> | null>;
  saveJots(
    sessionKey: string,
    value: JotBook,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<JotBook>>;
}

export interface VaultLecturePersistenceOptions {
  readonly lectures: LectureRepository<LectureEnvelope>;
  readonly standaloneLectures?: StandaloneLectureRepository<LectureEnvelope>;
  readonly jots: JotRepository<JotBook>;
}

export class VaultLecturePersistence implements LecturePersistence {
  constructor(private readonly options: VaultLecturePersistenceOptions) {}

  loadLecture(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<LectureEnvelope> | null> {
    const target = courseLesson(sessionKey);
    if (target) return this.options.lectures.load(target.courseId, target.lessonId, signal);
    if (!this.options.standaloneLectures) {
      return Promise.reject(new GrindError('service_unavailable', 'Standalone lecture storage is not configured'));
    }
    return this.options.standaloneLectures.load(sessionKey, signal);
  }

  saveLecture(
    sessionKey: string,
    value: LectureEnvelope,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<LectureEnvelope>> {
    const target = courseLesson(sessionKey);
    if (target) return this.options.lectures.save(target.courseId, target.lessonId, value, expectedRevision, signal);
    if (!this.options.standaloneLectures) {
      return Promise.reject(new GrindError('service_unavailable', 'Standalone lecture storage is not configured'));
    }
    return this.options.standaloneLectures.save(sessionKey, value, expectedRevision, signal);
  }

  loadJots(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<JotBook> | null> {
    return this.options.jots.load(sessionKey, signal);
  }

  saveJots(
    sessionKey: string,
    value: JotBook,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<JotBook>> {
    return this.options.jots.save(sessionKey, value, expectedRevision, signal);
  }
}

function courseLesson(sessionKey: string): { courseId: CourseId; lessonId: string } | null {
  const split = splitCourseLessonKey(sessionKey);
  if (!split.lessonId || !isCourseId(split.courseId)) return null;
  return { courseId: split.courseId, lessonId: split.lessonId };
}

export interface InMemoryLecturePersistenceOptions {
  readonly beforeSaveLecture?: (sessionKey: string, expectedRevision: number | null) => void | Promise<void>;
  readonly beforeSaveJots?: (sessionKey: string, expectedRevision: number | null) => void | Promise<void>;
}

interface Stored<T> {
  value: T;
  revision: number;
}

export class InMemoryLecturePersistence implements LecturePersistence {
  private readonly lectures = new Map<string, Stored<LectureEnvelope>>();
  private readonly jots = new Map<string, Stored<JotBook>>();

  constructor(private readonly options: InMemoryLecturePersistenceOptions = {}) {}

  async loadLecture(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<LectureEnvelope> | null> {
    throwIfAborted(signal);
    const found = this.lectures.get(sessionKey);
    return found ? cloneSnapshot(found) : null;
  }

  async saveLecture(
    sessionKey: string,
    value: LectureEnvelope,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<LectureEnvelope>> {
    throwIfAborted(signal);
    await this.options.beforeSaveLecture?.(sessionKey, expectedRevision);
    throwIfAborted(signal);
    // Mirror the vault's persisted shape, including hand cursors, edits and answer frames.
    const lecture = LectureSchema.parse(value.lecture);
    const segments = value.segments.map((part) => SegmentSchema.parse(part));
    return this.commit(this.lectures, sessionKey, { lecture, segments }, expectedRevision);
  }

  async loadJots(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<JotBook> | null> {
    throwIfAborted(signal);
    const found = this.jots.get(sessionKey);
    return found ? cloneSnapshot(found) : null;
  }

  async saveJots(
    sessionKey: string,
    value: JotBook,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<JotBook>> {
    throwIfAborted(signal);
    await this.options.beforeSaveJots?.(sessionKey, expectedRevision);
    throwIfAborted(signal);
    return this.commit(this.jots, sessionKey, value, expectedRevision);
  }

  seedLecture(sessionKey: string, value: LectureEnvelope): RepositorySnapshot<LectureEnvelope> {
    return this.commit(this.lectures, sessionKey, value, this.lectures.get(sessionKey)?.revision ?? null);
  }

  async writeExternalLecture(sessionKey: string, mutator: (value: LectureEnvelope) => LectureEnvelope): Promise<void> {
    const current = this.lectures.get(sessionKey);
    if (!current) throw new GrindError('not_found', 'Lecture does not exist');
    this.lectures.set(sessionKey, { value: structuredClone(mutator(current.value)), revision: current.revision + 1 });
  }

  private commit<T>(map: Map<string, Stored<T>>, key: string, value: T, expectedRevision: number | null): RepositorySnapshot<T> {
    const current = map.get(key);
    if (expectedRevision === null ? current !== undefined : current?.revision !== expectedRevision) {
      throw new GrindError('revision_conflict', `Stored lecture revision changed for ${key}`);
    }
    const next: Stored<T> = { value: structuredClone(value), revision: (current?.revision ?? 0) + 1 };
    map.set(key, next);
    return cloneSnapshot(next);
  }
}

function cloneSnapshot<T>(stored: Stored<T>): RepositorySnapshot<T> {
  return { value: structuredClone(stored.value), revision: stored.revision };
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new GrindError('cancelled', 'Lecture operation was cancelled');
}
