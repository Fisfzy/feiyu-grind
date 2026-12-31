import type { App, Component } from 'obsidian';

import type {
  CourseKind,
  CourseSource,
  GrindController,
} from '../../contracts/controller';
import type { AgentSessionStatus, GrindEventBus } from '../../contracts/events';
import type { CourseId } from '../../contracts/ids';
import type { GrindLocale } from '../../contracts/settings';
import type { ShellControlFactory } from '../shared/controls';
import type { I18n } from '../shared/i18n';
import type { MarkdownRenderFn } from '../shared/markdown';
import type { ShellRoute, ShellRouteKind } from './routes';

export interface CourseSummary {
  readonly courseId: CourseId;
  readonly title: string;
  readonly kind?: CourseKind;
  readonly lastLessonId?: string;
  readonly progressLabel?: string;
}

export interface LessonSummary {
  readonly lessonId: string;
  readonly title: string;
  readonly goal?: string;
  readonly minutes?: number;
  readonly day?: number;
  readonly completed?: boolean;
}

export interface CourseDetail {
  readonly courseId: CourseId;
  readonly title: string;
  readonly phase?: string;
  readonly summaryMarkdown?: string;
  readonly lessons?: readonly LessonSummary[];
}

export interface LessonContent {
  readonly title: string;
  readonly markdown: string;
  readonly sourcePath?: string;
}

export interface ReviewCard {
  readonly cardId: string;
  readonly prompt: string;
  readonly sourcePath?: string;
  readonly choices: readonly string[];
  readonly explanation?: string;
}

export interface ShellDataSource {
  listCourses?(signal: AbortSignal): Promise<readonly CourseSummary[]>;
  countDueRecall?(signal: AbortSignal): Promise<number>;
  getAgentStatus?(): AgentSessionStatus | undefined;
  getCurrentNoteSource?(): CourseSource | null;
  loadCourse?(courseId: CourseId, signal: AbortSignal): Promise<CourseDetail | null>;
  loadLesson?(courseId: CourseId, lessonId: string, signal: AbortSignal): Promise<LessonContent | null>;
  loadReviewCards?(signal: AbortSignal): Promise<readonly ReviewCard[]>;
}

export interface ShellChromeUpdate {
  readonly courseTitle?: string;
  readonly lessonTitle?: string;
}

export interface ShellRouteContext {
  readonly app: App;
  readonly containerEl: HTMLElement;
  readonly component: Component;
  readonly controller: GrindController;
  readonly events: GrindEventBus;
  readonly i18n: I18n;
  readonly controls: ShellControlFactory;
  readonly markdown: MarkdownRenderFn;
  readonly data: ShellDataSource;
  readonly signal: AbortSignal;
  readonly route: ShellRoute;
  readonly lastStudy: { readonly courseId: CourseId; readonly lessonId?: string } | undefined;
  readonly navigate: (route: ShellRoute) => void;
  readonly back: () => void;
  readonly refresh: () => Promise<void>;
  readonly updateChrome: (patch: ShellChromeUpdate) => void;
}

export interface RouteMountResult {
  readonly dispose?: () => void | Promise<void>;
  readonly refresh?: () => void | Promise<void>;
}

export type RouteRendererResult = void | Component | RouteMountResult;
export type RouteRenderer = (ctx: ShellRouteContext) => RouteRendererResult | Promise<RouteRendererResult>;

export type PartialShellRouteRenderers = Partial<Record<ShellRouteKind, RouteRenderer>>;

export interface GrindViewOptions {
  readonly app: App;
  readonly controller: GrindController;
  readonly events: GrindEventBus;
  readonly locale?: GrindLocale;
  readonly i18n?: I18n;
  readonly data?: ShellDataSource;
  readonly routes?: PartialShellRouteRenderers;
  readonly markdownRenderer?: MarkdownRenderFn;
  readonly controls?: ShellControlFactory;
  readonly viewType?: string;
  readonly icon?: string;
  readonly courseKinds?: readonly CourseKind[];
}
