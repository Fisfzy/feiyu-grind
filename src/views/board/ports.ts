import type { Component } from 'obsidian';

import type { CourseId } from '../../contracts/ids';
import type { ReasoningEffort } from '../../contracts/settings';
import type { BookPage } from '../../core/model/book/types';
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
import type { VoiceSuite } from '../../core/voice/suite';
import type { Item } from '../../whiteboard/fold';
import type { Turn } from './views/guess';

export interface ExperimentRenderContext {
  readonly action: PhysicsAction;
  readonly elapsedMs: number;
  readonly durationMs: number;
  readonly held?: boolean;
  readonly moves?: Extract<Item, { kind: 'physics' }>['moves'];
  readonly again?: boolean;
  readonly turn?: Turn;
  readonly onFrame?: (fn: () => void) => () => void;
  readonly onPauseLesson?: () => void;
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
  readonly subscribeRunning?: (cb: (running: boolean) => void) => () => void;
  readonly requestBoardSpot?: (cb: (spot: Circled | null) => void) => void;
  readonly locateAt?: (at: string) => void;
  readonly onCoveredChange?: (covered: boolean) => void;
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

export interface WhiteboardQuestion {
  readonly text: string;
  readonly circled?: Circled;
  readonly effort?: ReasoningEffort;
}

export interface WhiteboardIntegrationPorts {
  /** Override the shell course kind when the host knows the current study mode. */
  readonly reviewMode?: boolean;
  /** Submit a raise-hand question instead of the default classroom.ask handler. */
  readonly onAsk?: (sessionKey: string, question: WhiteboardQuestion) => void | Promise<unknown>;
  readonly onOpenQuiz?: (courseId: CourseId, lessonId: string) => void;
  readonly onOpenWork?: (courseId: CourseId, lessonId: string) => void;
  readonly onNextLesson?: (courseId: CourseId, lessonId: string) => void;
  readonly onSetPace?: (courseId: CourseId, lessonId: string, pace: 'faster' | 'slower') => Promise<void>;
  readonly getDefaultRate?: () => number;
  readonly isRunning?: (sessionKey: string) => boolean;
  readonly onOpenSample?: () => void;
  readonly onTitleLoaded?: (title: string) => void;
  readonly voiceSuite?: VoiceSuite;
  readonly openVoiceSettings?: () => void;
  readonly renderExperiment?: ExperimentRenderPort;
  readonly renderDocument?: DocumentRenderPort;
  /** Optional page geometry for positioning quotations on bitmap previews. */
  readonly getDocumentPage?: (bookId: string, page: number) => Promise<BookPage | undefined>;
  readonly renderRetell?: RetellRenderPort;
  readonly openShare?: ShareOpenPort;
  readonly exportLesson?: LessonExportPort;
}
