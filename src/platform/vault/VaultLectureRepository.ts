import type { z } from 'zod';

import type { CourseId } from '../../contracts/ids';
import { courseLessonKey, LESSON_ID_PATTERN } from '../../contracts/ids';
import type { VaultPaths } from '../../contracts/paths';
import type { LectureRepository, RepositorySnapshot } from '../../contracts/repositories';
import { lessonFromLectureFile } from './pathMatchers';
import type { LectureEnvelope } from './schemas';
import { LectureEnvelopeSchema } from './schemas';
import type { UpdateMutator, VaultHost, VaultRepositoryOptions } from './types';
import { normalizeRepositoryOptions, resolveVault } from './types';
import { VaultRepositoryBase } from './VaultRepositoryBase';
import { acquireVaultContext } from './VaultStorageContext';

export interface LectureRevisionEntry<T> {
  readonly lessonId: string;
  readonly value: T;
  readonly revision: number;
}

export class VaultLectureRepository<TLectureEnvelope = LectureEnvelope>
  extends VaultRepositoryBase<TLectureEnvelope>
  implements LectureRepository<TLectureEnvelope>
{
  private readonly paths: VaultPaths;

  constructor(host: VaultHost, options?: VaultRepositoryOptions<TLectureEnvelope> | string) {
    const opts = normalizeRepositoryOptions(options, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, opts);
    const { context } = acquired;
    const paths = context.paths;
    super(context, opts, () => {
      if (acquired.releaseOnDispose) context.release();
    }, LectureEnvelopeSchema as unknown as z.ZodType<TLectureEnvelope>, {
      matchPath: (path) => {
        const found = lessonFromLectureFile(path, paths.coursesDir);
        if (!found) return null;
        return {
          key: courseLessonKey(found.courseId, found.lessonId),
          courseId: found.courseId,
          lessonId: found.lessonId,
        };
      },
    });
    this.paths = paths;
  }

  async load(courseId: CourseId, lessonId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLectureEnvelope> | null> {
    this.assertOpen();
    return this.file(this.paths.lectureFile(courseId, lessonId)).load(signal);
  }

  async save(
    courseId: CourseId,
    lessonId: string,
    value: TLectureEnvelope,
    expectedRevision: number | null,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TLectureEnvelope>> {
    this.assertOpen();
    return this.file(this.paths.lectureFile(courseId, lessonId)).save(value, expectedRevision, signal);
  }

  async delete(courseId: CourseId, lessonId: string, expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    return this.file(this.paths.lectureFile(courseId, lessonId)).delete(expectedRevision, signal);
  }

  async update(
    courseId: CourseId,
    lessonId: string,
    mutator: UpdateMutator<TLectureEnvelope>,
    signal?: AbortSignal,
  ): Promise<RepositorySnapshot<TLectureEnvelope>> {
    this.assertOpen();
    return this.file(this.paths.lectureFile(courseId, lessonId)).update(mutator, signal);
  }

  reload(courseId: CourseId, lessonId: string, signal?: AbortSignal): Promise<RepositorySnapshot<TLectureEnvelope> | null> {
    return this.load(courseId, lessonId, signal);
  }

  async list(courseId: CourseId, signal?: AbortSignal): Promise<readonly LectureRevisionEntry<TLectureEnvelope>[]> {
    this.assertOpen();
    const dir = this.paths.lecturesDir(courseId);
    const prefix = `${dir}/`;
    const lessonIds = this.context.vault
      .getFiles()
      .map((file) => file.path)
      .filter((path) => path.startsWith(prefix) && path.endsWith('.json') && !path.slice(prefix.length).includes('/'))
      .map((path) => path.slice(prefix.length, -'.json'.length))
      .filter((lessonId) => LESSON_ID_PATTERN.test(lessonId));

    const loaded = await Promise.all(lessonIds.map(async (lessonId) => ({ lessonId, snapshot: await this.load(courseId, lessonId, signal) })));
    return loaded
      .filter((entry): entry is { lessonId: string; snapshot: RepositorySnapshot<TLectureEnvelope> } => entry.snapshot !== null)
      .map(({ lessonId, snapshot }) => ({ lessonId, value: snapshot.value, revision: snapshot.revision }))
      .sort((a, b) => a.lessonId.localeCompare(b.lessonId, undefined, { numeric: true }));
  }
}
