import type { CourseId } from './ids';

export interface RepositorySnapshot<T> {
  readonly value: T;
  readonly revision: number;
}

/**
 * Optimistic concurrency contract shared by all Vault repositories:
 * - `expectedRevision: null` requires the record to not exist yet (create).
 * - `expectedRevision: number` requires the stored revision to equal it (update).
 * - Implementations throw `GrindError` with code `revision_conflict` on mismatch.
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

export interface LectureRepository<TLecture = unknown> {
  load(courseId: CourseId, lessonId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLecture> | null>;
  save(
    courseId: CourseId,
    lessonId: string,
    value: TLecture,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TLecture>>;
  delete(courseId: CourseId, lessonId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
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
