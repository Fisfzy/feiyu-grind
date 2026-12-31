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

/** 课程域扩展：整理、软删除/恢复/彻底删除、学习模式切换。 */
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

/** 白板域扩展：重讲、纠错、讲课深度/节奏与语言切换。 */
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

export interface BookSelectionInput {
  readonly bookId: string;
  readonly from?: number | undefined;
  readonly to?: number | undefined;
}

export interface BookChoiceInput {
  readonly choice: 'own' | 'find' | 'use' | 'skip' | 'revise';
  readonly books?: readonly BookSelectionInput[] | undefined;
  readonly topic?: string | undefined;
}

/** 资料域扩展：教材/试卷选择、资料页码范围与移除资料。 */
export interface LibraryDomainController {
  chooseBooks(courseId: CourseId, input: BookChoiceInput, signal?: AbortSignal): Promise<{ readonly revision: number }>;
  setBookRange(
    courseId: CourseId,
    bookId: string,
    from: number,
    to?: number,
    signal?: AbortSignal,
  ): Promise<{ readonly revision: number }>;
  removeBook(courseId: CourseId, bookId: string, signal?: AbortSignal): Promise<{ readonly revision: number }>;
}

/** 语音域扩展：录音开始、停止与取消。 */
export interface VoiceDomainController {
  startRecording(courseId: CourseId, lessonId?: string, signal?: AbortSignal): Promise<{ readonly recordingId: string }>;
  stopRecording(recordingId: string, signal?: AbortSignal): Promise<{ readonly text: string; readonly audioPath?: string | undefined }>;
  cancelRecording(recordingId: string): Promise<void>;
}

/** 分享与迁移域扩展：离线 HTML、课程包导出与导入。 */
export interface ShareDomainController {
  exportOfflineHtml(courseId: CourseId, options?: { readonly includeAnswers?: boolean | undefined }, signal?: AbortSignal): Promise<{ readonly path: string }>;
  exportCoursePackage(
    courseId: CourseId,
    options?: { readonly includeSources?: boolean | undefined },
    signal?: AbortSignal,
  ): Promise<{ readonly path: string }>;
  importCoursePackage(source: { readonly path: string }, signal?: AbortSignal): Promise<{ readonly courseId: CourseId }>;
}

export type TransferDomainController = ShareDomainController;

export interface ModelDomainController {
  setModel(courseId: CourseId, selection: ModelSelection, signal?: AbortSignal): Promise<void>;
  setReasoningEffort(courseId: CourseId, effort: ReasoningEffort, signal?: AbortSignal): Promise<void>;
}

/**
 * Domain extension slots on GrindController. Views access sub-controllers only via
 * `controller.domain(key)` and never touch services, ACP or Vault directly.
 * Keys cover 课程(course)、白板(whiteboard)、资料(library)、语音(voice)、分享(share)
 * plus fine-grained topics/gauge/model slots owned by T20/T23.
 */
export interface GrindDomainMap {
  readonly course: CourseAdminDomainController;
  readonly whiteboard: LectureDomainController;
  readonly library: LibraryDomainController;
  readonly voice: VoiceDomainController;
  readonly share: ShareDomainController;
  readonly topics: TopicDomainController;
  readonly gauge: GaugeDomainController;
  readonly model: ModelDomainController;
}

export type GrindDomainKey = keyof GrindDomainMap;

export type PartialGrindDomainMap = Partial<GrindDomainMap>;

export interface DomainDisposerAware {
  dispose?(): void | Promise<void>;
}
