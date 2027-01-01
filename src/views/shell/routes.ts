import type { CourseId } from '../../contracts/ids';
import { isCourseId, LESSON_ID_PATTERN } from '../../contracts/ids';
import type { I18n } from '../shared/i18n';
import { FEIYU_ICON_ID } from './icon';

export const GRIND_VIEW_TYPE = 'dsh-grind-view';
export const GRIND_VIEW_ICON = FEIYU_ICON_ID;

export type ShellRouteKind = 'home' | 'course' | 'whiteboard' | 'review';

export type ShellRoute =
  | { readonly kind: 'home' }
  | { readonly kind: 'course'; readonly courseId: CourseId; readonly lessonId?: string }
  | { readonly kind: 'whiteboard'; readonly courseId: CourseId; readonly lessonId: string }
  | { readonly kind: 'review'; readonly cardId?: string };

const MAX_STACK_DEPTH = 64;

export function parseShellRoute(value: unknown): ShellRoute | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  switch (record.kind) {
    case 'home':
      return { kind: 'home' };
    case 'course': {
      if (!isCourseId(record.courseId)) return null;
      const lessonId = record.lessonId;
      if (lessonId !== undefined && (typeof lessonId !== 'string' || !LESSON_ID_PATTERN.test(lessonId))) return null;
      return {
        kind: 'course',
        courseId: record.courseId,
        ...(typeof lessonId === 'string' ? { lessonId } : {}),
      };
    }
    case 'whiteboard': {
      if (!isCourseId(record.courseId)) return null;
      if (typeof record.lessonId !== 'string' || !LESSON_ID_PATTERN.test(record.lessonId)) return null;
      return { kind: 'whiteboard', courseId: record.courseId, lessonId: record.lessonId };
    }
    case 'review': {
      const cardId = record.cardId;
      if (cardId !== undefined && (typeof cardId !== 'string' || cardId.trim().length === 0 || cardId.length > 256)) {
        return null;
      }
      return { kind: 'review', ...(typeof cardId === 'string' ? { cardId } : {}) };
    }
    default:
      return null;
  }
}

export function routeKey(route: ShellRoute): string {
  switch (route.kind) {
    case 'home':
      return 'home';
    case 'course':
      return `course:${route.courseId}:${route.lessonId ?? ''}`;
    case 'whiteboard':
      return `whiteboard:${route.courseId}:${route.lessonId}`;
    case 'review':
      return `review:${route.cardId ?? ''}`;
  }
}

export type NavigationListener = (current: ShellRoute, previous: ShellRoute) => void;

export class ShellNavigator {
  private stack: ShellRoute[] = [{ kind: 'home' }];
  private lastCourseId: CourseId | undefined;
  private lastLessonId: string | undefined;
  private readonly listeners = new Set<NavigationListener>();

  get current(): ShellRoute {
    return this.stack[this.stack.length - 1] ?? { kind: 'home' };
  }

  get canGoBack(): boolean {
    return this.stack.length > 1;
  }

  get depth(): number {
    return this.stack.length;
  }

  getStack(): readonly ShellRoute[] {
    return [...this.stack];
  }

  getLastStudy(): { readonly courseId: CourseId; readonly lessonId?: string } | undefined {
    if (!this.lastCourseId) return undefined;
    return { courseId: this.lastCourseId, ...(this.lastLessonId ? { lessonId: this.lastLessonId } : {}) };
  }

  navigate(route: ShellRoute): ShellRoute {
    const previous = this.current;
    this.rememberStudy(route);
    if (routeKey(previous) === routeKey(route)) return previous;
    this.stack.push(route);
    if (this.stack.length > MAX_STACK_DEPTH) this.stack.splice(0, this.stack.length - MAX_STACK_DEPTH);
    this.notify(previous);
    return this.current;
  }

  replace(route: ShellRoute): ShellRoute {
    const previous = this.current;
    this.rememberStudy(route);
    this.stack[this.stack.length - 1] = route;
    if (routeKey(previous) !== routeKey(route)) this.notify(previous);
    return this.current;
  }

  back(): ShellRoute | null {
    if (this.stack.length <= 1) return null;
    const previous = this.current;
    this.stack.pop();
    this.notify(previous);
    return this.current;
  }

  goTo(target: ShellRoute): ShellRoute {
    const targetKey = routeKey(target);
    let foundIndex = -1;
    for (let i = this.stack.length - 1; i >= 0; i -= 1) {
      if (routeKey(this.stack[i]!) === targetKey) {
        foundIndex = i;
        break;
      }
    }
    if (foundIndex === -1) return this.navigate(target);
    const previous = this.current;
    this.stack = this.stack.slice(0, foundIndex + 1);
    this.rememberStudy(this.current);
    if (routeKey(previous) !== targetKey) this.notify(previous);
    return this.current;
  }

  continueLast(): ShellRoute {
    const last = this.getLastStudy();
    if (!last) return this.navigate({ kind: 'home' });
    const target: ShellRoute = last.lessonId
      ? { kind: 'whiteboard', courseId: last.courseId, lessonId: last.lessonId }
      : { kind: 'course', courseId: last.courseId };
    return this.navigate(target);
  }

  toJSON(): Record<string, unknown> {
    const last = this.getLastStudy();
    return {
      route: this.current,
      stack: [...this.stack],
      ...(last ? { lastCourseId: last.courseId, ...(last.lessonId ? { lastLessonId: last.lessonId } : {}) } : {}),
    };
  }

  restore(state: unknown): ShellRoute {
    if (typeof state !== 'object' || state === null || Array.isArray(state)) {
      return this.resetToHome();
    }
    const record = state as Record<string, unknown>;
    const rawStack = Array.isArray(record.stack) ? record.stack : [];
    const parsedStack: ShellRoute[] = [];
    for (const item of rawStack.slice(-MAX_STACK_DEPTH)) {
      const parsed = parseShellRoute(item);
      if (parsed) parsedStack.push(parsed);
    }
    const explicitRoute = parseShellRoute(record.route);
    const route: ShellRoute = explicitRoute ?? parsedStack[parsedStack.length - 1] ?? { kind: 'home' };
    const stack: ShellRoute[] = parsedStack.length > 0 ? parsedStack : [{ kind: 'home' }];
    if (routeKey(stack[stack.length - 1]!) !== routeKey(route)) {
      stack.push(route);
      if (stack.length > MAX_STACK_DEPTH) stack.splice(0, stack.length - MAX_STACK_DEPTH);
    }
    const previous = this.current;
    const previousKey = routeKey(previous);
    this.stack = stack;
    this.lastCourseId = undefined;
    this.lastLessonId = undefined;
    if (isCourseId(record.lastCourseId)) this.lastCourseId = record.lastCourseId;
    if (typeof record.lastLessonId === 'string' && LESSON_ID_PATTERN.test(record.lastLessonId)) {
      this.lastLessonId = record.lastLessonId;
    }
    this.rememberStudy(route);
    if (routeKey(route) !== previousKey) this.notify(previous);
    return this.current;
  }

  subscribe(listener: NavigationListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private resetToHome(): ShellRoute {
    const previous = this.current;
    this.stack = [{ kind: 'home' }];
    this.lastCourseId = undefined;
    this.lastLessonId = undefined;
    if (routeKey(previous) !== 'home') this.notify(previous);
    return this.current;
  }

  private rememberStudy(route: ShellRoute): void {
    if (route.kind === 'course') {
      this.lastCourseId = route.courseId;
      if (route.lessonId) this.lastLessonId = route.lessonId;
    } else if (route.kind === 'whiteboard') {
      this.lastCourseId = route.courseId;
      this.lastLessonId = route.lessonId;
    }
  }

  private notify(previous: ShellRoute): void {
    const current = this.current;
    for (const listener of [...this.listeners]) listener(current, previous);
  }
}

export interface BreadcrumbItem {
  readonly label: string;
  readonly route?: ShellRoute;
  readonly current: boolean;
}

export function buildBreadcrumbs(
  route: ShellRoute,
  i18n: I18n,
  titles: { readonly courseTitle?: string; readonly lessonTitle?: string } = {},
): BreadcrumbItem[] {
  if (route.kind === 'home') {
    return [{ label: i18n.t('nav.home'), current: true }];
  }
  if (route.kind === 'review') {
    return [
      { label: i18n.t('nav.home'), route: { kind: 'home' }, current: false },
      { label: i18n.t('nav.review'), current: true },
    ];
  }
  const courseLabel = titles.courseTitle?.trim() || i18n.t('nav.course');
  const courseRoute: ShellRoute = { kind: 'course', courseId: route.courseId };
  if (route.kind === 'course') {
    return [
      { label: i18n.t('nav.home'), route: { kind: 'home' }, current: false },
      { label: courseLabel, current: true },
    ];
  }
  return [
    { label: i18n.t('nav.home'), route: { kind: 'home' }, current: false },
    { label: courseLabel, route: courseRoute, current: false },
    { label: titles.lessonTitle?.trim() || route.lessonId, current: true },
  ];
}
