import type { Component } from 'obsidian';

import type { PhysicsAction } from '../../core/model/lecture/types';
import type { ClipAction, ExamAction, PageAction, SavedNotes, SharedLesson } from '../../core/model/lecture/types';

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
  readonly exportLesson?: LessonExportPort;
}
