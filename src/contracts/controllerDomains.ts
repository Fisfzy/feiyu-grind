import { z } from 'zod';

import type { ModelSelection } from './agent';
import type { ControllerOperationResult } from './controller';
import type { CourseId } from './ids';
import type { GrindLocale, ReasoningEffort } from './settings';

export const TeachingDepthSchema = z.enum(['kept', 'rusty', 'lost']);
export type TeachingDepth = z.infer<typeof TeachingDepthSchema>;

export const StudyModeSchema = z.enum(['teach', 'review', 'course']);
export type StudyMode = z.infer<typeof StudyModeSchema>;

export interface CourseOrganizationPatch {
  readonly title?: string | null | undefined;
  readonly pinned?: boolean | undefined;
  readonly away?: boolean | undefined;
}

export interface CourseAdminDomainController {
  updateOrganization(courseId: CourseId, patch: CourseOrganizationPatch, signal?: AbortSignal): Promise<{ readonly revision: number }>;
  trashCourse(courseId: CourseId, signal?: AbortSignal): Promise<{ readonly revision: number }>;
  restoreCourse(courseId: CourseId, signal?: AbortSignal): Promise<{ readonly revision: number }>;
  deleteCoursePermanently(courseId: CourseId, signal?: AbortSignal): Promise<void>;
  setStudyMode(courseId: CourseId, mode: StudyMode, signal?: AbortSignal): Promise<{ readonly revision: number }>;
}

export interface TopicPileInput {
  readonly id?: string | undefined;
  readonly name: string;
  readonly questionIds: readonly string[];
}

export interface TopicDomainController {
  updateTopics(courseId: CourseId, topics: readonly TopicPileInput[], signal?: AbortSignal): Promise<{ readonly revision: number }>;
}

export interface GaugeAnswerInput {
  readonly blockId: string;
  readonly choice: number | null;
}

export interface GaugeDomainController {
  answerGauge(courseId: CourseId, answers: readonly GaugeAnswerInput[], signal?: AbortSignal): Promise<{ readonly revision: number }>;
  skipGauge(courseId: CourseId, signal?: AbortSignal): Promise<{ readonly revision: number }>;
  moveGaugeBlock(courseId: CourseId, blockId: string, targetBucket: string, signal?: AbortSignal): Promise<{ readonly revision: number }>;
}

export interface LectureDomainController {
  reteachLesson(courseId: CourseId, lessonId: string, note?: string, signal?: AbortSignal): Promise<ControllerOperationResult>;
  correctSegment(
    courseId: CourseId,
    lessonId: string,
    segmentId: string,
    correction: string,
    signal?: AbortSignal,
  ): Promise<ControllerOperationResult>;
  setLectureDepth(courseId: CourseId, depth: TeachingDepth, signal?: AbortSignal): Promise<{ readonly revision: number }>;
  setLocale(courseId: CourseId, locale: GrindLocale, signal?: AbortSignal): Promise<{ readonly revision: number }>;
}

export interface VoiceDomainController {
  startRecording(courseId: CourseId, lessonId?: string, signal?: AbortSignal): Promise<{ readonly recordingId: string }>;
  stopRecording(recordingId: string, signal?: AbortSignal): Promise<{ readonly text: string; readonly audioPath?: string | undefined }>;
  cancelRecording(recordingId: string): Promise<void>;
}

export interface TransferDomainController {
  exportOfflineHtml(courseId: CourseId, options?: { readonly includeAnswers?: boolean | undefined }, signal?: AbortSignal): Promise<{ readonly path: string }>;
  exportCoursePackage(
    courseId: CourseId,
    options?: { readonly includeSources?: boolean | undefined },
    signal?: AbortSignal,
  ): Promise<{ readonly path: string }>;
  importCoursePackage(source: { readonly path: string }, signal?: AbortSignal): Promise<{ readonly courseId: CourseId }>;
}

export interface ModelDomainController {
  setModel(courseId: CourseId, selection: ModelSelection, signal?: AbortSignal): Promise<void>;
  setReasoningEffort(courseId: CourseId, effort: ReasoningEffort, signal?: AbortSignal): Promise<void>;
}

export interface GrindDomainMap {
  readonly courseAdmin: CourseAdminDomainController;
  readonly topics: TopicDomainController;
  readonly gauge: GaugeDomainController;
  readonly lecture: LectureDomainController;
  readonly voice: VoiceDomainController;
  readonly transfer: TransferDomainController;
  readonly model: ModelDomainController;
}

export type GrindDomainKey = keyof GrindDomainMap;

export type PartialGrindDomainMap = Partial<GrindDomainMap>;

export interface DomainDisposerAware {
  dispose?(): void | Promise<void>;
}

