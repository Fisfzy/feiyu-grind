import type { CourseId } from './ids';

export interface RepositorySnapshot<T> {
  readonly value: T;
  /** Vault file write revision (monotonic per stored file). Distinct from `Plan.rev`, `ConceptMap.rev` and `Blueprint.rev`. */
  readonly revision: number;
}

/**
 * Optimistic concurrency contract shared by all Vault repositories:
 * - `expectedRevision: null` requires the record to not exist yet (create).
 * - `expectedRevision: number` requires the stored file revision to equal it (update).
 * - Implementations throw `GrindError` with code `revision_conflict` on mismatch.
 * - Write queues serialize mutations per course/file, and domain record revisions
 *   (`plan.rev`, `ConceptMap.rev`, `Blueprint.rev`) stay inside `value`, never equal to `revision`.
 */

export interface CourseRepository<TCourse = unknown> {
  list(signal?: AbortSignal): Promise<readonly TCourse[]>;
  load(courseId: CourseId, signal?: AbortSignal): Promise<RepositorySnapshot<TCourse> | null>;
  save(
    courseId: CourseId,
    value: TCourse,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TCourse>>;
  delete(courseId: CourseId, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/** Persists the lecture header and segments envelope in `courses/<courseId>/lectures/<lessonId>.json`. */
export interface LectureRepository<TLectureEnvelope = unknown> {
  load(courseId: CourseId, lessonId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLectureEnvelope> | null>;
  save(
    courseId: CourseId,
    lessonId: string,
    value: TLectureEnvelope,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TLectureEnvelope>>;
  delete(courseId: CourseId, lessonId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/** Persists standalone legacy `teach` lectures that have no course lesson (`standalone/<sessionKey>/lecture.json`). */
export interface StandaloneLectureRepository<TLectureEnvelope = unknown> {
  load(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLectureEnvelope> | null>;
  save(
    sessionKey: string,
    value: TLectureEnvelope,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TLectureEnvelope>>;
  delete(sessionKey: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/**
 * Owns `wblecture.jots` JotBook records. Key is `lessonKey` (`${courseId}--${lessonId}`)
 * for course lessons or the session key for standalone lectures, mapped by `VaultPaths.jotFileForKey`.
 */
export interface JotRepository<TJotBook = unknown> {
  load(jotKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<TJotBook> | null>;
  save(
    jotKey: string,
    value: TJotBook,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TJotBook>>;
  delete(jotKey: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/**
 * Single owner of study organization metadata (`mode`, `title`, `pinned`, `away`,
 * `deletedAt`, `lastAt`), persisted at `study/<sessionKey>.json` via `studyRecordFile`.
 * Views and course services must update these fields only through this repository
 * (or GrindController methods delegating to it), never by dual-writing course.json.
 * Soft delete sets `deletedAt` via `save`; `delete` is hard removal for retention cleanup.
 */
export interface StudyRepository<TStudyRecord = unknown> {
  list(signal?: AbortSignal): Promise<readonly TStudyRecord[]>;
  load(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<TStudyRecord> | null>;
  save(
    sessionKey: string,
    value: TStudyRecord,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TStudyRecord>>;
  delete(sessionKey: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/** Owns `dtdays` daily activity records keyed by YYYY-MM-DD (`dtdays/<YYYY-MM-DD>.json`). */
export interface ActivityRepository<TDayRecord = unknown> {
  listDays(signal?: AbortSignal): Promise<readonly TDayRecord[]>;
  loadDay(day: string, signal?: AbortSignal): Promise<RepositorySnapshot<TDayRecord> | null>;
  saveDay(
    day: string,
    value: TDayRecord,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TDayRecord>>;
  deleteDay(day: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/** Legacy `dtutor.goals` records keyed by `goalId`. */
export interface LegacyGoalRepository<TGoal = unknown> {
  list(signal?: AbortSignal): Promise<readonly TGoal[]>;
  load(goalId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TGoal> | null>;
  save(goalId: string, value: TGoal, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TGoal>>;
  delete(goalId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/** Legacy `dtutor.session_links` records keyed by session link key. */
export interface SessionLinkRepository<TSessionLink = unknown> {
  list(signal?: AbortSignal): Promise<readonly TSessionLink[]>;
  load(sessionKey: string, signal?: AbortSignal): Promise<RepositorySnapshot<TSessionLink> | null>;
  save(
    sessionKey: string,
    value: TSessionLink,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TSessionLink>>;
  delete(sessionKey: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/** Legacy `dtutor.maps` ConceptMap records keyed by `goalId` (record `rev` is `mapRev`, distinct from file revision). */
export interface ConceptMapRepository<TConceptMap = unknown> {
  load(goalId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TConceptMap> | null>;
  save(
    goalId: string,
    value: TConceptMap,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TConceptMap>>;
  delete(goalId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/** Legacy `dtutor.probes` Probe records keyed by `probeId`. */
export interface ProbeRepository<TProbe = unknown> {
  listForGoal(goalId: string, signal?: AbortSignal): Promise<readonly TProbe[]>;
  load(probeId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TProbe> | null>;
  save(probeId: string, value: TProbe, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TProbe>>;
  delete(probeId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/** Legacy `dtutor.blueprints` records addressed by `(goalId, rev)` using `${goalId}-r${rev}` storage keys. */
export interface BlueprintRepository<TBlueprint = unknown> {
  listForGoal(goalId: string, signal?: AbortSignal): Promise<readonly TBlueprint[]>;
  load(goalId: string, rev: number, signal?: AbortSignal): Promise<RepositorySnapshot<TBlueprint> | null>;
  save(
    goalId: string,
    rev: number,
    value: TBlueprint,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TBlueprint>>;
  delete(goalId: string, rev: number, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

export interface RecallRepository<TRecallState = unknown> {
  load(signal?: AbortSignal): Promise<RepositorySnapshot<TRecallState> | null>;
  save(
    value: TRecallState,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TRecallState>>;
}

export interface LibraryRepository<TLibraryBook = unknown, TLibraryText = unknown> {
  listBooks(signal?: AbortSignal): Promise<readonly TLibraryBook[]>;
  loadBook(bookId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLibraryBook> | null>;
  saveBook(
    bookId: string,
    book: TLibraryBook,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TLibraryBook>>;
  loadBookText(bookId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLibraryText> | null>;
  saveBookText(
    bookId: string,
    text: TLibraryText,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TLibraryText>>;
  deleteBook(bookId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

/**
 * Vault binary resources (original `file.pdf`, `pages/p<no>.png`, photos, `assets/pictures/*`),
 * persisted via Vault `createBinary`/`modifyBinary`/`readBinary`. Paths come from `VaultPaths`
 * or `BinaryAssetRepository` callers, never from unvalidated model strings.
 */
export interface BinaryAssetRepository {
  exists(path: string, signal?: AbortSignal): Promise<boolean>;
  read(path: string, signal?: AbortSignal): Promise<Uint8Array | null>;
  write(path: string, data: Uint8Array | ArrayBuffer, signal?: AbortSignal): Promise<void>;
  delete(path: string, signal?: AbortSignal): Promise<void>;
}
