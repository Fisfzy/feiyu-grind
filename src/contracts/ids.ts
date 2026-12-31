import { z } from 'zod';

import { GrindError } from './errors';

declare const brand: unique symbol;
type Brand<TName extends string> = string & { readonly [brand]: TName };

export type CourseId = Brand<'CourseId'>;
export type AcpSessionId = Brand<'AcpSessionId'>;
export type RunId = Brand<'RunId'>;

export const COURSE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
export const LESSON_ID_PATTERN = /^l\d+$/;

export function isCourseId(value: unknown): value is CourseId {
  return typeof value === 'string' && COURSE_ID_PATTERN.test(value);
}

export function asCourseId(value: string): CourseId {
  if (!isCourseId(value)) throw new GrindError('validation', '非法的内部 courseId');
  return value;
}

export function asAcpSessionId(value: string): AcpSessionId {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new GrindError('validation', '原生 ACP 会话 ID 不能为空');
  }
  return value as AcpSessionId;
}

export function asRunId(value: string): RunId {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new GrindError('validation', 'runId 不能为空');
  }
  return value as RunId;
}

export function createCourseId(): CourseId {
  return crypto.randomUUID() as CourseId;
}

export function createRunId(): RunId {
  return crypto.randomUUID() as RunId;
}

export type CourseRevision = number;

export const INITIAL_REVISION: CourseRevision = 1;

export function isRevision(value: unknown): value is CourseRevision {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

export function nextRevision(current: CourseRevision): CourseRevision {
  if (!isRevision(current)) throw new GrindError('validation', 'revision 必须是正整数');
  return current + 1;
}

export function courseLessonKey(courseId: CourseId, lessonId: string): string {
  if (!LESSON_ID_PATTERN.test(lessonId)) throw new GrindError('validation', `非法的 lessonId: ${lessonId}`);
  return `${courseId}--${lessonId}`;
}

export function splitCourseLessonKey(key: string): { courseId: string; lessonId?: string } {
  const match = /^(.+)--(l\d+)$/.exec(key);
  if (!match || match[1] === undefined) return { courseId: key };
  return { courseId: match[1], ...(match[2] !== undefined ? { lessonId: match[2] } : {}) };
}

/**
 * Domain draft version `Plan.rev` (route draft version, integer >= 1, returned by
 * `course_plan` as `rev`). This is NOT the Vault file `revision` from
 * `RepositorySnapshot.revision` and NOT `ConceptMap.rev` / `Blueprint.rev`.
 */
export type PlanRevision = number;

export const INITIAL_PLAN_REVISION: PlanRevision = 1;

export function isPlanRevision(value: unknown): value is PlanRevision {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

export const PlanRevisionSchema = z.number().int().min(1);
