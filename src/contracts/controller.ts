import { z } from 'zod';

import type { CourseExam } from '../core/model/book/exam';
import type { CourseBook } from '../core/model/book/types';
import type { GrindDomainKey, GrindDomainMap, PartialGrindDomainMap } from './controllerDomains';
import type { AcpSessionId, CourseId, RunId } from './ids';
import { GrindLocaleSchema } from './settings';

export const CourseKindSchema = z.enum(['review', 'long', 'short', 'paper']);
export type CourseKind = z.infer<typeof CourseKindSchema>;

export const CourseSourceSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('vault-note'), path: z.string().min(1) }),
  z.object({ type: z.literal('selection'), path: z.string().min(1), text: z.string().min(1) }),
  z.object({ type: z.literal('folder'), path: z.string().min(1) }),
  z.object({ type: z.literal('text'), text: z.string().min(1) }),
]);
export type CourseSource = z.infer<typeof CourseSourceSchema>;

const MaterialSheet = z.number().int().min(1);
const MaterialCuts = z.array(z.object({ page: MaterialSheet, x: z.number(), y: z.number(), w: z.number(), h: z.number(), low: z.number().optional() })).min(1);

const CourseBookInputSchema: z.ZodType<CourseBook> = z.object({
  id: z.string().regex(/^b[0-9a-f]{10}$/),
  name: z.string(),
  kind: z.enum(['pdf', 'word', 'slides', 'photos', 'web', 'text']),
  pages: MaterialSheet,
  shift: z.number().int().nonnegative().optional(),
  chapters: z.array(z.object({ title: z.string(), level: z.union([z.literal(1), z.literal(2)]), from: MaterialSheet, to: MaterialSheet })),
  picks: z.array(z.tuple([MaterialSheet, MaterialSheet])).min(1),
  source: z.object({ url: z.url(), by: z.enum(['direct', 'deepseek']), from: MaterialSheet }).optional(),
  article: z.object({
    title: z.string().optional(),
    parts: z.array(z.object({ id: z.string(), kind: z.enum(['figure', 'table', 'formula']), no: z.string(), text: z.string(), cuts: MaterialCuts })),
  }).optional(),
});

const CourseExamInputSchema: z.ZodType<CourseExam> = z.object({
  files: z.array(z.object({ id: z.string().regex(/^b[0-9a-f]{10}$/), name: z.string(), kind: z.enum(['pdf', 'word', 'slides', 'photos', 'web', 'text']), pages: MaterialSheet })).min(1).max(24),
  papers: z.array(z.object({
    key: z.string().regex(/^[a-z]$/),
    book: z.string().regex(/^b[0-9a-f]{10}$/),
    name: z.string(),
    from: MaterialSheet,
    to: MaterialSheet,
    questions: z.array(z.object({
      id: z.string().regex(/^[a-z]\d{1,3}$/),
      by: z.literal('tutor').optional(),
      no: z.string(),
      at: z.tuple([MaterialSheet, z.number().int().nonnegative()]),
      marks: z.number().optional(),
      start: z.string(),
      cuts: MaterialCuts,
    })),
  })).max(26),
  topics: z.array(z.object({ id: z.string().regex(/^t\d{1,2}$/), name: z.string(), questions: z.array(z.string().regex(/^[a-z]\d{1,3}$/)), pages: z.object({ book: z.string().regex(/^b[0-9a-f]{10}$/), from: MaterialSheet, to: MaterialSheet }) })).optional(),
  aside: z.array(z.string().regex(/^[a-z]\d{1,3}$/)).optional(),
  picked: z.array(z.string().regex(/^t\d{1,2}$/)).optional(),
});

export const CreateCourseInputSchema = z.object({
  goal: z.string().trim().min(1).max(500),
  background: z.string().trim().max(500).optional(),
  kind: CourseKindSchema,
  source: CourseSourceSchema.optional(),
  locale: GrindLocaleSchema.optional(),
  model: z.string().optional(),
  books: z.array(CourseBookInputSchema).min(1).max(24).optional(),
  exam: CourseExamInputSchema.optional(),
});
export type CreateCourseInput = z.infer<typeof CreateCourseInputSchema>;

export const RouteLessonInputSchema = z.object({
  id: z.string().regex(/^l\d+$/),
  kind: z.enum(['lesson', 'test']).optional(),
  title: z.string().min(1),
  goal: z.string().min(1),
  points: z.array(z.string()),
  minutes: z.number().int().positive(),
  day: z.number().int().positive(),
  unit: z.string().optional(),
});
export type RouteLessonInput = z.infer<typeof RouteLessonInputSchema>;

export interface CreateCourseResult {
  readonly courseId: CourseId;
  readonly revision: number;
  readonly acpSessionId?: AcpSessionId | undefined;
  readonly runId?: RunId | undefined;
}

export interface ControllerOperationResult {
  readonly courseId: CourseId;
  /** Vault file revision (write-queue version), NOT `plan.rev`. */
  readonly revision: number;
  readonly planRev?: number | undefined;
  readonly runId?: RunId | undefined;
}

export interface OpenLessonResult {
  readonly lessonKey: string;
  readonly revision: number;
  readonly runId?: RunId | undefined;
}

export interface RecallAnswerResult {
  readonly cardId: string;
  readonly correct?: boolean | undefined;
  readonly due?: string | null | undefined;
}

export interface ExportLessonNotesResult {
  readonly path: string;
}

export type AnswerChoice = number | readonly number[] | null;

export interface GrindController {
  createCourse(input: CreateCourseInput, signal?: AbortSignal): Promise<CreateCourseResult>;
  answerIntake(
    courseId: CourseId,
    roundId: string,
    answers: readonly (string | null)[],
    signal?: AbortSignal,
  ): Promise<ControllerOperationResult>;
  updateRoute(
    courseId: CourseId,
    lessons: readonly RouteLessonInput[],
    signal?: AbortSignal,
  ): Promise<ControllerOperationResult>;
  confirmRoute(courseId: CourseId, signal?: AbortSignal): Promise<ControllerOperationResult>;
  openLesson(courseId: CourseId, lessonId: string, signal?: AbortSignal): Promise<OpenLessonResult>;
  ask(courseId: CourseId, text: string, signal?: AbortSignal): Promise<ControllerOperationResult>;
  cancel(courseId: CourseId): Promise<void>;
  answerQuiz(
    courseId: CourseId,
    lessonId: string,
    quizNo: number,
    answers: readonly AnswerChoice[],
    signal?: AbortSignal,
  ): Promise<ControllerOperationResult>;
  answerRecall(cardId: string, choice: AnswerChoice, signal?: AbortSignal): Promise<RecallAnswerResult>;
  exportLessonNotes(courseId: CourseId, lessonId: string, signal?: AbortSignal): Promise<ExportLessonNotesResult>;
  /**
   * Typed domain sub-controller lookup for full-version extensions (course admin,
   * topics, gauge, lecture controls, voice, transfer, model). Views use this instead
   * of touching services directly. Throws `GrindError` with `service_unavailable`
   * when the domain has not been wired by the composition root yet.
   */
  domain<K extends GrindDomainKey>(key: K): GrindDomainMap[K];
}

export interface CourseCallContext {
  readonly courseId: CourseId;
  readonly runId: RunId;
  readonly signal: AbortSignal;
}

/**
 * Service ports implemented by domain/ACP services (T11/T20/T22/T21) and wired
 * into DefaultGrindController by the composition root. Missing ports never
 * return fake data: DefaultGrindController rejects with `service_unavailable`.
 */
export interface StandaloneCallContext {
  readonly runId: RunId;
  readonly signal: AbortSignal;
}

export interface GrindServicePorts {
  /** `call.courseId` is the preallocated internal courseId the service must persist. */
  createCourse(
    input: CreateCourseInput,
    call: CourseCallContext,
  ): Promise<{ readonly revision: number; readonly acpSessionId?: AcpSessionId | undefined }>;
  answerIntake(
    courseId: CourseId,
    roundId: string,
    answers: readonly (string | null)[],
    call: CourseCallContext,
  ): Promise<{ readonly revision: number }>;
  updateRoute(
    courseId: CourseId,
    lessons: readonly RouteLessonInput[],
    call: CourseCallContext,
  ): Promise<{ readonly revision: number; readonly planRev?: number | undefined }>;
  confirmRoute(courseId: CourseId, call: CourseCallContext): Promise<{ readonly revision: number; readonly planRev?: number | undefined }>;
  openLesson(courseId: CourseId, lessonId: string, call: CourseCallContext): Promise<{ readonly revision: number }>;
  ask(courseId: CourseId, text: string, call: CourseCallContext): Promise<{ readonly revision: number }>;
  cancelRun(courseId: CourseId, runId: RunId): Promise<void>;
  answerQuiz(
    courseId: CourseId,
    lessonId: string,
    quizNo: number,
    answers: readonly AnswerChoice[],
    call: CourseCallContext,
  ): Promise<{ readonly revision: number }>;
  answerRecall(cardId: string, choice: AnswerChoice, call: StandaloneCallContext): Promise<RecallAnswerResult>;
  exportLessonNotes(courseId: CourseId, lessonId: string, call: CourseCallContext): Promise<ExportLessonNotesResult>;
}

/** Composition-root interface implemented by DefaultGrindController to attach domain controllers. */
export interface GrindDomainRegistryHost {
  registerDomains(domains: PartialGrindDomainMap): void;
  clearDomains(): void;
}
