import type { Component } from 'obsidian';

import type { CourseId } from '../../contracts/ids';
import type {
  Circled,
  ClipAction,
  ExamAction,
  LectureView,
  Locale,
  PageAction,
  PhysicsAction,
  SavedNotes,
  SharedLesson,
  ToldLine,
} from '../../core/model/lecture/types';

export interface ExperimentRenderContext {
  readonly action: PhysicsAction;
  readonly elapsedMs: number;
  readonly durationMs: number;
  readonly zh: boolean;
  readonly owner: Component;
}

/** T30 can mount any registered experiment renderer here; the native computed panel is used otherwise. */
export type ExperimentRenderPort = (container: HTMLElement, context: ExperimentRenderContext) => void | (() => void);

/** T31 document/book page renderer hook for page, exam and clip actions. */
export type DocumentRenderPort = (
  container: HTMLElement,
  action: PageAction | ExamAction | ClipAction,
  owner: Component,
) => void | Promise<void> | (() => void);

export interface RetellRenderContext {
  readonly owner: Component;
  readonly view: LectureView;
  readonly locale: Locale;
  readonly subscribeLecture: (listener: (view: LectureView) => void) => () => void;
  readonly pickBoardSpot: () => Circled | null;
  readonly tell: (lines: readonly ToldLine[]) => Promise<unknown>;
}

/** T32 spoken Feynman retell component hook mounted in the whiteboard retell drawer. */
export type RetellRenderPort = (container: HTMLElement, context: RetellRenderContext) => void | (() => void);

export interface ShareOpenContext {
  readonly courseId: CourseId;
  readonly lessonId: string;
  readonly courseTitle?: string | undefined;
}

/** T34 native share/export modal hook opened from the whiteboard dock. */
export type ShareOpenPort = (context: ShareOpenContext) => void;

export interface LessonExportRequest {
  readonly kind: 'markdown' | 'saved-notes' | 'shared-lesson';
  readonly filename: string;
  readonly markdown?: string;
  readonly data?: SavedNotes | SharedLesson;
}

export interface LessonExportResult {
  readonly path?: string | undefined;
  readonly message?: string | undefined;
}

export type LessonExportPort = (request: LessonExportRequest) => Promise<LessonExportResult> | LessonExportResult;

export interface WhiteboardIntegrationPorts {
  readonly renderExperiment?: ExperimentRenderPort;
  readonly renderDocument?: DocumentRenderPort;
  readonly renderRetell?: RetellRenderPort;
  readonly openShare?: ShareOpenPort;
  readonly exportLesson?: LessonExportPort;
}
