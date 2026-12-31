import { TFile } from 'obsidian';
import type { z } from 'zod';

import { GrindError } from '../../contracts/errors';
import type { CourseId } from '../../contracts/ids';
import { asCourseId, isCourseId } from '../../contracts/ids';
import type { VaultPaths } from '../../contracts/paths';
import type { CourseRepository, RepositorySnapshot } from '../../contracts/repositories';
import { CourseSchema } from '../../core/model/course/schema';
import type { Course } from '../../core/model/course/types';
import { assertNotAborted } from '../../core/store';
import { courseFromCourseFile } from './pathMatchers';
import type { UpdateMutator, VaultHost, VaultRepositoryOptions } from './types';
import { normalizeRepositoryOptions, resolveVault } from './types';
import { VaultRepositoryBase } from './VaultRepositoryBase';
import { acquireVaultContext } from './VaultStorageContext';

export class VaultCourseRepository<TCourse = Course>
  extends VaultRepositoryBase<TCourse>
  implements CourseRepository<TCourse>
{
  private readonly paths: VaultPaths;

  constructor(host: VaultHost, options?: VaultRepositoryOptions<TCourse> | string) {
    const opts = normalizeRepositoryOptions(options, host);
    const vault = resolveVault(host);
    const acquired = acquireVaultContext(vault, opts);
    const { context } = acquired;
    const paths = context.paths;
    super(context, opts, () => {
      if (acquired.releaseOnDispose) context.release();
    }, CourseSchema as unknown as z.ZodType<TCourse>, {
      matchPath: (path) => {
        const courseId = courseFromCourseFile(path, paths.coursesDir);
        return courseId ? { key: courseId, courseId } : null;
      },
    });
    this.paths = paths;
  }

  async list(signal?: AbortSignal): Promise<readonly TCourse[]> {
    this.assertOpen();
    const prefix = `${this.paths.coursesDir}/`;
    const courseIds = this.context.vault
      .getFiles()
      .map((file) => file.path)
      .filter((path) => path.startsWith(prefix) && path.endsWith('/course.json') && !path.slice(prefix.length, -'/course.json'.length).includes('/'))
      .map((path) => path.slice(prefix.length, -'/course.json'.length))
      .filter((id) => isCourseId(id))
      .map((id) => asCourseId(id));
    const snapshots = await Promise.all(courseIds.map((id) => this.load(id, signal)));
    return snapshots.filter((s): s is RepositorySnapshot<TCourse> => s !== null).map((s) => s.value);
  }

  async load(courseId: CourseId, signal?: AbortSignal): Promise<RepositorySnapshot<TCourse> | null> {
    this.assertOpen();
    return this.file(this.paths.courseFile(courseId)).load(signal);
  }

  async save(courseId: CourseId, value: TCourse, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<TCourse>> {
    this.assertOpen();
    return this.file(this.paths.courseFile(courseId)).save(value, expectedRevision, signal);
  }

  async delete(courseId: CourseId, expectedRevision: number | null, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    return this.file(this.paths.courseFile(courseId)).delete(expectedRevision, signal);
  }

  async update(courseId: CourseId, mutator: UpdateMutator<TCourse>, signal?: AbortSignal): Promise<RepositorySnapshot<TCourse>> {
    this.assertOpen();
    return this.file(this.paths.courseFile(courseId)).update(mutator, signal);
  }

  reload(courseId: CourseId, signal?: AbortSignal): Promise<RepositorySnapshot<TCourse> | null> {
    return this.load(courseId, signal);
  }

  async loadNotes(courseId: CourseId, signal?: AbortSignal): Promise<string | null> {
    this.assertOpen();
    const path = this.paths.notesFile(courseId);
    return this.context.queue.run(this.context.queueKeyFor(path), async () => {
      assertNotAborted(signal);
      const entry = this.context.vault.getAbstractFileByPath(path);
      if (!(entry instanceof TFile)) return null;
      return this.context.vault.read(entry);
    }, signal);
  }

  async saveNotes(courseId: CourseId, markdown: string, signal?: AbortSignal): Promise<void> {
    this.assertOpen();
    const path = this.paths.notesFile(courseId);
    return this.context.queue.run(this.context.queueKeyFor(path), async () => {
      assertNotAborted(signal);
      await this.context.ensureParent(path);
      const entry = this.context.vault.getAbstractFileByPath(path);
      if (entry instanceof TFile) {
        await this.context.runTracked(path, () => this.context.vault.process(entry, () => markdown));
      } else if (!entry) {
        try {
          await this.context.runTracked(path, () => this.context.vault.create(path, markdown));
        } catch (error) {
          if (this.context.vault.getAbstractFileByPath(path)) {
            throw new GrindError('revision_conflict', '笔记文件已存在', { cause: error });
          }
          throw new GrindError('storage', '写入课程笔记失败', { cause: error });
        }
      } else {
        throw new GrindError('storage', `笔记路径不是文件: ${path}`);
      }
    }, signal);
  }
}
