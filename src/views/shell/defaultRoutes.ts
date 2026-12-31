import { Component as ObsidianComponent } from 'obsidian';

import type { CourseKind, CourseSource } from '../../contracts/controller';
import { CourseKindSchema } from '../../contracts/controller';
import { GrindError, toGrindError } from '../../contracts/errors';
import type { AgentSessionStatus } from '../../contracts/events';
import { LESSON_ID_PATTERN } from '../../contracts/ids';
import { createDiv, createSpan, grindClass } from '../shared/dom';
import { MarkdownView } from '../shared/markdown';
import { AsyncBoundary } from '../shared/states';
import type { CourseDetail, CourseSummary, LessonContent, ReviewCard, RouteMountResult, RouteRenderer, ShellRouteContext } from './types';

export const DEFAULT_ENABLED_COURSE_KINDS: readonly CourseKind[] = ['short', 'long'];
export const ALL_COURSE_KINDS: readonly CourseKind[] = CourseKindSchema.options;

const AGENT_STATUS_KEYS: Record<AgentSessionStatus, string> = {
  starting: 'agent.starting',
  idle: 'agent.idle',
  running: 'agent.running',
  reconnecting: 'agent.reconnecting',
  crashed: 'agent.crashed',
  closed: 'agent.closed',
};

export interface HomeRouteOptions {
  readonly courseKinds?: readonly CourseKind[];
  readonly prefillGoal?: string;
  readonly defaultKind?: CourseKind;
}

export function createHomeRouteRenderer(options: HomeRouteOptions = {}): RouteRenderer {
  const kinds = options.courseKinds ?? DEFAULT_ENABLED_COURSE_KINDS;
  return (ctx) => {
    const root = ctx.containerEl.appendChild(createDiv({ className: grindClass('home') }, ctx.containerEl.ownerDocument));

    const agentBar = root.appendChild(
      createDiv({ className: grindClass('agent-status'), attrs: { role: 'status' } }, root.ownerDocument),
    );
    const initialStatus = ctx.data.getAgentStatus?.();
    updateAgentBar(agentBar, ctx, initialStatus);
    const unsubAgent = ctx.events.subscribe('agent:status-changed', (payload) => {
      updateAgentBar(agentBar, ctx, payload.status);
    });
    ctx.component.register(() => unsubAgent());

    if (ctx.lastStudy) {
      const last = ctx.lastStudy;
      const continueRow = root.appendChild(createDiv({ className: grindClass('continue-row') }, root.ownerDocument));
      ctx.controls.button(continueRow, ctx.component, {
        text: ctx.i18n.t('home.continueLast'),
        onClick: () => {
          ctx.navigate(
            last.lessonId
              ? { kind: 'whiteboard', courseId: last.courseId, lessonId: last.lessonId }
              : { kind: 'course', courseId: last.courseId },
          );
        },
      });
    }

    const formBox = root.appendChild(createDiv({ className: grindClass('goal-form') }, root.ownerDocument));
    formBox.appendChild(createDiv({ className: grindClass('section-title'), text: ctx.i18n.t('home.newGoal') }, root.ownerDocument));
    let goalValue = options.prefillGoal ?? '';
    const goalArea = ctx.controls.textarea(formBox, ctx.component, {
      value: goalValue,
      placeholder: ctx.i18n.t('home.goalPlaceholder'),
      ariaLabel: ctx.i18n.t('home.newGoal'),
      onChange: (value) => {
        goalValue = value;
      },
    });

    const kindRow = ctx.controls.row(formBox, { name: ctx.i18n.t('home.kind') });
    let selectedKind: CourseKind = options.defaultKind && kinds.includes(options.defaultKind) ? options.defaultKind : kinds[0] ?? 'short';
    ctx.controls.select(kindRow.controlEl, ctx.component, {
      options: kinds.map((kind) => ({ value: kind, label: ctx.i18n.t(`kind.${kind}`) })),
      value: selectedKind,
      ariaLabel: ctx.i18n.t('home.kind'),
      onChange: (value) => {
        if (kinds.includes(value as CourseKind)) selectedKind = value as CourseKind;
      },
    });

    let useCurrentNote = false;
    if (ctx.data.getCurrentNoteSource) {
      const sourceRow = ctx.controls.row(formBox, { name: ctx.i18n.t('home.sourceLabel') });
      ctx.controls.select(
        sourceRow.controlEl,
        ctx.component,
        {
          options: [
            { value: 'none', label: ctx.i18n.t('home.sourceNone') },
            { value: 'current-note', label: ctx.i18n.t('home.sourceCurrentNote') },
          ],
          value: 'none',
          ariaLabel: ctx.i18n.t('home.sourceLabel'),
          onChange: (value) => {
            useCurrentNote = value === 'current-note';
          },
        },
      );
    }

    const formStatus = formBox.appendChild(
      createDiv({ className: grindClass('form-status'), attrs: { role: 'status', 'aria-live': 'polite' } }, formBox.ownerDocument),
    );
    let submitting = false;
    const submitButton = ctx.controls.button(formBox, ctx.component, {
      text: ctx.i18n.t('home.start'),
      cta: true,
      onClick: () => {
        if (submitting) return;
        submitting = true;
        void submitNewCourse(
          ctx,
          goalValue,
          selectedKind,
          useCurrentNote,
          formStatus,
          (disabled) => submitButton.setDisabled(disabled),
          () => {
            submitting = false;
          },
        );
      },
    });
    if (!goalArea.getValue().trim()) submitButton.setCta(true);

    const reviewSection = root.appendChild(createDiv({ className: grindClass('today-review') }, root.ownerDocument));
    reviewSection.appendChild(createDiv({ className: grindClass('section-title'), text: ctx.i18n.t('home.todayReview') }, root.ownerDocument));
    const reviewBody = reviewSection.appendChild(createDiv({ className: grindClass('review-summary') }, root.ownerDocument));
    let reviewBoundary: AsyncBoundary<number> | null = null;
    if (ctx.data.countDueRecall) {
      reviewBoundary = new AsyncBoundary<number>({
        parent: reviewBody,
        controls: ctx.controls,
        i18n: ctx.i18n,
        showCancelOnLoading: false,
      });
      ctx.component.addChild(reviewBoundary);
      void reviewBoundary.start(
        (signal) => ctx.data.countDueRecall!(signal),
        (count, el, bctx) => {
          el.appendChild(
            createSpan({ className: grindClass('due-count'), text: ctx.i18n.t('home.dueCount', { count }) }, el.ownerDocument),
          );
          ctx.controls.button(el, bctx.component, {
            text: ctx.i18n.t('home.reviewOpen'),
            onClick: () => ctx.navigate({ kind: 'review' }),
          });
        },
      );
    } else {
      ctx.controls.button(reviewBody, ctx.component, {
        text: ctx.i18n.t('home.reviewOpen'),
        onClick: () => ctx.navigate({ kind: 'review' }),
      });
    }

    const recentSection = root.appendChild(createDiv({ className: grindClass('recent-courses') }, root.ownerDocument));
    recentSection.appendChild(createDiv({ className: grindClass('section-title'), text: ctx.i18n.t('home.recent') }, root.ownerDocument));
    let coursesBoundary: AsyncBoundary<readonly CourseSummary[]> | null = null;
    if (ctx.data.listCourses) {
      coursesBoundary = new AsyncBoundary<readonly CourseSummary[]>({
        parent: recentSection,
        controls: ctx.controls,
        i18n: ctx.i18n,
        emptyDescription: ctx.i18n.t('home.emptyCourses'),
        showCancelOnLoading: false,
      });
      ctx.component.addChild(coursesBoundary);
      void coursesBoundary.start(
        (signal) => ctx.data.listCourses!(signal),
        (courses, el, bctx) => renderCourseList(courses, el, bctx.component, ctx),
      );
    } else {
      recentSection.appendChild(
        createDiv({ className: grindClass('empty-note'), text: ctx.i18n.t('home.noCourseLoader') }, recentSection.ownerDocument),
      );
    }

    return {
      refresh: async () => {
        const pending: Promise<void>[] = [];
        if (coursesBoundary) pending.push(coursesBoundary.reload());
        if (reviewBoundary) pending.push(reviewBoundary.reload());
        await Promise.all(pending);
      },
    } satisfies RouteMountResult;
  };
}

async function submitNewCourse(
  ctx: ShellRouteContext,
  rawGoal: string,
  kind: CourseKind,
  useCurrentNote: boolean,
  statusEl: HTMLElement,
  setDisabled: (disabled: boolean) => void,
  onSettled: () => void,
): Promise<void> {
  const goal = rawGoal.trim();
  statusEl.classList.remove(grindClass('is-error'));
  try {
    if (!goal) {
      statusEl.textContent = ctx.i18n.t('home.goalRequired');
      statusEl.classList.add(grindClass('is-error'));
      return;
    }
    let source: CourseSource | undefined;
    if (useCurrentNote) {
      const noteSource = ctx.data.getCurrentNoteSource?.() ?? null;
      if (!noteSource) {
        statusEl.textContent = ctx.i18n.t('home.sourceNoteMissing');
        statusEl.classList.add(grindClass('is-error'));
        return;
      }
      source = noteSource;
    }
    setDisabled(true);
    statusEl.textContent = ctx.i18n.t('home.starting');
    try {
      const result = await ctx.controller.createCourse(
        {
          goal,
          kind,
          locale: ctx.i18n.getLocale(),
          ...(source ? { source } : {}),
        },
        ctx.signal,
      );
      if (ctx.signal.aborted) return;
      ctx.navigate({ kind: 'course', courseId: result.courseId });
    } catch (error) {
      if (ctx.signal.aborted) return;
      const normalized = toGrindError(error);
      statusEl.textContent = normalized.message;
      statusEl.classList.add(grindClass('is-error'));
      statusEl.setAttribute('data-error-code', normalized.code);
    } finally {
      if (!ctx.signal.aborted) setDisabled(false);
    }
  } finally {
    onSettled();
  }
}

function renderCourseList(
  courses: readonly CourseSummary[],
  container: HTMLElement,
  owner: ObsidianComponent,
  ctx: ShellRouteContext,
): void {
  const list = container.appendChild(createDiv({ className: grindClass('course-list') }, container.ownerDocument));
  for (const course of courses) {
    const card = list.appendChild(createDiv({ className: grindClass('course-card') }, list.ownerDocument));
    const text = course.progressLabel ? `${course.title} · ${course.progressLabel}` : course.title;
    ctx.controls.button(card, owner, {
      text,
      className: grindClass('course-open'),
      onClick: () => ctx.navigate({ kind: 'course', courseId: course.courseId }),
    });
  }
}

function updateAgentBar(el: HTMLElement, ctx: ShellRouteContext, status: AgentSessionStatus | undefined): void {
  const current: AgentSessionStatus = status ?? 'closed';
  el.setAttribute('data-agent-status', current);
  const key = AGENT_STATUS_KEYS[current] ?? 'agent.unknown';
  el.textContent = ctx.i18n.t('home.agentStatus', { status: ctx.i18n.t(key) });
}

export function createCourseRouteRenderer(): RouteRenderer {
  return (ctx) => {
    if (ctx.route.kind !== 'course') return;
    const courseId = ctx.route.courseId;
    const root = ctx.containerEl.appendChild(
      createDiv({ className: grindClass('course'), attrs: { 'data-course-id': courseId } }, ctx.containerEl.ownerDocument),
    );
    const detailHost = root.appendChild(createDiv({ className: grindClass('course-detail') }, root.ownerDocument));

    let detailBoundary: AsyncBoundary<CourseDetail> | null = null;
    let resolvedLessonId = ctx.route.lessonId;
    if (ctx.data.loadCourse) {
      const loadCourse = ctx.data.loadCourse.bind(ctx.data);
      detailBoundary = new AsyncBoundary<CourseDetail>({
        parent: detailHost,
        controls: ctx.controls,
        i18n: ctx.i18n,
        showCancelOnLoading: false,
      });
      ctx.component.addChild(detailBoundary);
      void detailBoundary.start(
        async (signal) => {
          const detail = await loadCourse(courseId, signal);
          if (!detail) throw new GrindError('not_found', ctx.i18n.t('course.notFound'));
          return detail;
        },
        async (detail, el, bctx) => {
          ctx.updateChrome({ courseTitle: detail.title });
          resolvedLessonId = ctx.route.kind === 'course' && ctx.route.lessonId ? ctx.route.lessonId : detail.lessons?.[0]?.lessonId;
          el.appendChild(createDiv({ className: grindClass('course-title'), text: detail.title }, el.ownerDocument));
          if (detail.phase) {
            el.appendChild(
              createSpan(
                { className: grindClass('phase-badge'), text: detail.phase, attrs: { 'data-phase': detail.phase } },
                el.ownerDocument,
              ),
            );
          }
          if (detail.summaryMarkdown) {
            const markdownView = bctx.component.addChild(new MarkdownView(el, ctx.app, { renderMarkdown: ctx.markdown }));
            await markdownView.render(detail.summaryMarkdown);
          }
          el.appendChild(createDiv({ className: grindClass('section-title'), text: ctx.i18n.t('course.lessons') }, el.ownerDocument));
          if (detail.lessons && detail.lessons.length > 0) {
            const list = el.appendChild(createDiv({ className: grindClass('lesson-list') }, el.ownerDocument));
            for (const lesson of detail.lessons) {
              const meta = lesson.minutes !== undefined ? ` · ${ctx.i18n.t('course.lessonMinutes', { minutes: lesson.minutes })}` : '';
              ctx.controls.button(list, bctx.component, {
                text: `${lesson.title}${meta}`,
                className: grindClass('lesson-item'),
                onClick: () => ctx.navigate({ kind: 'whiteboard', courseId, lessonId: lesson.lessonId }),
              });
            }
          } else {
            el.appendChild(createDiv({ className: grindClass('empty-note'), text: ctx.i18n.t('course.emptyLessons') }, el.ownerDocument));
          }
        },
      );
      const reloadOnEvent = (): void => {
        void detailBoundary?.reload();
      };
      for (const name of ['course:updated', 'route:updated', 'quiz:updated'] as const) {
        const unsub = ctx.events.subscribe(name, (payload) => {
          if (payload.courseId === courseId) reloadOnEvent();
        });
        ctx.component.register(unsub);
      }
      const unsubDeleted = ctx.events.subscribe('course:deleted', (payload) => {
        if (payload.courseId === courseId) ctx.navigate({ kind: 'home' });
      });
      ctx.component.register(unsubDeleted);
    } else {
      detailHost.appendChild(createDiv({ className: grindClass('empty-note'), text: ctx.i18n.t('course.unavailable') }, root.ownerDocument));
    }

    const actions = root.appendChild(createDiv({ className: grindClass('course-actions') }, root.ownerDocument));
    const openRow = ctx.controls.row(actions, { name: ctx.i18n.t('course.openLesson') });
    let lessonInput = resolvedLessonId ?? '';
    ctx.controls.text(openRow.controlEl, ctx.component, {
      value: lessonInput,
      placeholder: 'l1',
      ariaLabel: ctx.i18n.t('course.openLesson'),
      onChange: (value) => {
        lessonInput = value.trim();
      },
    });
    const actionStatus = actions.appendChild(
      createDiv({ className: grindClass('form-status'), attrs: { role: 'status', 'aria-live': 'polite' } }, actions.ownerDocument),
    );
    ctx.controls.button(openRow.controlEl, ctx.component, {
      text: ctx.i18n.t('course.openLesson'),
      onClick: () => {
        const candidate = lessonInput || resolvedLessonId || '';
        if (!LESSON_ID_PATTERN.test(candidate)) {
          actionStatus.textContent = ctx.i18n.t('course.askRequired');
          actionStatus.classList.add(grindClass('is-error'));
          return;
        }
        ctx.navigate({ kind: 'whiteboard', courseId, lessonId: candidate });
      },
    });

    const askRow = ctx.controls.row(actions, { name: ctx.i18n.t('course.askLabel') });
    let askText = '';
    ctx.controls.text(askRow.controlEl, ctx.component, {
      placeholder: ctx.i18n.t('course.askPlaceholder'),
      ariaLabel: ctx.i18n.t('course.askLabel'),
      onChange: (value) => {
        askText = value;
      },
    });
    let asking = false;
    const askButton = ctx.controls.button(askRow.controlEl, ctx.component, {
      text: ctx.i18n.t('course.askSend'),
      cta: true,
      onClick: () => {
        if (asking) return;
        const text = askText.trim();
        if (!text) {
          actionStatus.textContent = ctx.i18n.t('course.askRequired');
          actionStatus.classList.add(grindClass('is-error'));
          return;
        }
        asking = true;
        actionStatus.classList.remove(grindClass('is-error'));
        actionStatus.textContent = ctx.i18n.t('course.asking');
        askButton.setDisabled(true);
        void ctx.controller
          .ask(courseId, text, ctx.signal)
          .then(() => {
            if (ctx.signal.aborted) return;
            actionStatus.textContent = ctx.i18n.t('course.askSent');
          })
          .catch((error: unknown) => {
            if (ctx.signal.aborted) return;
            actionStatus.textContent = toGrindError(error).message;
            actionStatus.classList.add(grindClass('is-error'));
          })
          .finally(() => {
            asking = false;
            if (!ctx.signal.aborted) askButton.setDisabled(false);
          });
      },
    });

    const secondaryRow = ctx.controls.row(actions, { name: ctx.i18n.t('course.cancelRun') });
    ctx.controls.button(secondaryRow.controlEl, ctx.component, {
      text: ctx.i18n.t('course.cancelRun'),
      destructive: true,
      onClick: () => {
        void ctx.controller
          .cancel(courseId)
          .then(() => {
            if (ctx.signal.aborted) return;
            actionStatus.textContent = ctx.i18n.t('course.cancelledRun');
          })
          .catch((error: unknown) => {
            if (ctx.signal.aborted) return;
            actionStatus.textContent = toGrindError(error).message;
          });
      },
    });

    return {
      refresh: () => (detailBoundary ? detailBoundary.reload() : Promise.resolve()),
    } satisfies RouteMountResult;
  };
}

export function createWhiteboardRouteRenderer(): RouteRenderer {
  return (ctx) => {
    if (ctx.route.kind !== 'whiteboard') return;
    const { courseId, lessonId } = ctx.route;
    const root = ctx.containerEl.appendChild(
      createDiv(
        {
          className: grindClass('whiteboard'),
          attrs: { 'data-course-id': courseId, 'data-lesson-id': lessonId },
        },
        ctx.containerEl.ownerDocument,
      ),
    );
    const contentHost = root.appendChild(createDiv({ className: grindClass('whiteboard-content') }, root.ownerDocument));
    const statusEl = root.appendChild(
      createDiv({ className: grindClass('form-status'), attrs: { role: 'status', 'aria-live': 'polite' } }, root.ownerDocument),
    );

    let contentBoundary: AsyncBoundary<LessonContent | null> | null = null;
    const openLessonAction = (): void => {
      void ctx.controller
        .openLesson(courseId, lessonId, ctx.signal)
        .then(async () => {
          if (ctx.signal.aborted) return;
          statusEl.textContent = ctx.i18n.t('whiteboard.opened');
          if (contentBoundary) await contentBoundary.reload();
        })
        .catch((error: unknown) => {
          if (ctx.signal.aborted) return;
          statusEl.textContent = toGrindError(error).message;
          statusEl.classList.add(grindClass('is-error'));
        });
    };

    if (ctx.data.loadLesson) {
      const loadLesson = ctx.data.loadLesson.bind(ctx.data);
      contentBoundary = new AsyncBoundary({
        parent: contentHost,
        controls: ctx.controls,
        i18n: ctx.i18n,
        emptyTitle: ctx.i18n.t('whiteboard.title'),
        emptyDescription: ctx.i18n.t('whiteboard.emptyLesson'),
        emptyAction: { label: ctx.i18n.t('whiteboard.openLesson'), onClick: openLessonAction },
        onCancelTask: () => ctx.controller.cancel(courseId),
        showCancelOnLoading: true,
      });
      ctx.component.addChild(contentBoundary);
      void contentBoundary.start(
        (signal) => loadLesson(courseId, lessonId, signal),
        async (content, el, bctx) => {
          if (!content) return;
          ctx.updateChrome({ lessonTitle: content.title });
          el.appendChild(createDiv({ className: grindClass('whiteboard-title'), text: content.title }, el.ownerDocument));
          const markdownView = bctx.component.addChild(
            new MarkdownView(el, ctx.app, { renderMarkdown: ctx.markdown, sourcePath: content.sourcePath ?? '' }),
          );
          await markdownView.render(content.markdown, content.sourcePath ?? '');
          el.appendChild(createDiv({ className: grindClass('whiteboard-mount') }, el.ownerDocument));
        },
      );
      const unsubLecture = ctx.events.subscribe('lecture:updated', (payload) => {
        if (payload.courseId === courseId && payload.lessonId === lessonId) void contentBoundary?.reload();
      });
      ctx.component.register(unsubLecture);
    } else {
      const mount = contentHost.appendChild(createDiv({ className: grindClass('whiteboard-mount') }, contentHost.ownerDocument));
      mount.appendChild(createDiv({ className: grindClass('empty-note'), text: ctx.i18n.t('whiteboard.unavailable') }, mount.ownerDocument));
    }

    const controlsBar = root.appendChild(createDiv({ className: grindClass('whiteboard-controls') }, root.ownerDocument));
    ctx.controls.button(controlsBar, ctx.component, {
      text: ctx.i18n.t('whiteboard.openLesson'),
      onClick: openLessonAction,
    });
    ctx.controls.button(controlsBar, ctx.component, {
      text: ctx.i18n.t('course.cancelRun'),
      destructive: true,
      onClick: () => {
        void ctx.controller
          .cancel(courseId)
          .then(() => {
            if (ctx.signal.aborted) return;
            statusEl.textContent = ctx.i18n.t('course.cancelledRun');
          })
          .catch((error: unknown) => {
            if (ctx.signal.aborted) return;
            statusEl.textContent = toGrindError(error).message;
          });
      },
    });

    let question = '';
    ctx.controls.text(controlsBar, ctx.component, {
      placeholder: ctx.i18n.t('course.askPlaceholder'),
      ariaLabel: ctx.i18n.t('whiteboard.askLabel'),
      onChange: (value) => {
        question = value;
      },
    });
    ctx.controls.button(controlsBar, ctx.component, {
      text: ctx.i18n.t('course.askSend'),
      onClick: () => {
        const text = question.trim();
        if (!text) {
          statusEl.textContent = ctx.i18n.t('course.askRequired');
          return;
        }
        void ctx.controller
          .ask(courseId, text, ctx.signal)
          .then(() => {
            if (!ctx.signal.aborted) statusEl.textContent = ctx.i18n.t('course.askSent');
          })
          .catch((error: unknown) => {
            if (!ctx.signal.aborted) statusEl.textContent = toGrindError(error).message;
          });
      },
    });

    return contentBoundary ? { refresh: () => contentBoundary.reload() } satisfies RouteMountResult : undefined;
  };
}

export function createReviewRouteRenderer(): RouteRenderer {
  return (ctx) => {
    const root = ctx.containerEl.appendChild(createDiv({ className: grindClass('review') }, ctx.containerEl.ownerDocument));
    if (!ctx.data.loadReviewCards) {
      root.appendChild(createDiv({ className: grindClass('empty-note'), text: ctx.i18n.t('review.unavailable') }, root.ownerDocument));
      ctx.controls.button(root, ctx.component, {
        text: ctx.i18n.t('state.backHome'),
        onClick: () => ctx.navigate({ kind: 'home' }),
      });
      return;
    }
    const loadCards = ctx.data.loadReviewCards.bind(ctx.data);
    const boundary = new AsyncBoundary<readonly ReviewCard[]>({
      parent: root,
      controls: ctx.controls,
      i18n: ctx.i18n,
      emptyTitle: ctx.i18n.t('review.empty'),
      emptyDescription: ctx.i18n.t('state.emptyHint'),
      emptyAction: { label: ctx.i18n.t('state.backHome'), onClick: () => ctx.navigate({ kind: 'home' }) },
      showCancelOnLoading: false,
    });
    ctx.component.addChild(boundary);
    void boundary.start(
      (signal) => loadCards(signal),
      (cards, container, bctx) => {
        renderReviewSession(cards, container, bctx.component, bctx.signal, ctx, bctx.reload);
      },
    );
    return { refresh: () => boundary.reload() } satisfies RouteMountResult;
  };
}

function renderReviewSession(
  cards: readonly ReviewCard[],
  container: HTMLElement,
  owner: ObsidianComponent,
  signal: AbortSignal,
  ctx: ShellRouteContext,
  reloadAll: () => Promise<void>,
): void {
  let index = 0;
  let cardScope: ObsidianComponent | null = null;
  let disposed = false;

  const clearCardScope = (): void => {
    if (cardScope) {
      owner.removeChild(cardScope);
      cardScope = null;
    }
  };
  owner.register(() => {
    disposed = true;
    clearCardScope();
  });

  const renderSummary = (): void => {
    if (disposed) return;
    clearCardScope();
    container.replaceChildren();
    const scope = owner.addChild(new ObsidianComponent());
    cardScope = scope;
    const box = container.appendChild(createDiv({ className: grindClass('review-finish') }, container.ownerDocument));
    box.appendChild(createDiv({ className: grindClass('state-title'), text: ctx.i18n.t('review.finish') }, box.ownerDocument));
    ctx.controls.button(box, scope, {
      text: ctx.i18n.t('review.restart'),
      onClick: () => {
        void reloadAll();
      },
    });
    ctx.controls.button(box, scope, {
      text: ctx.i18n.t('state.backHome'),
      onClick: () => ctx.navigate({ kind: 'home' }),
    });
  };

  const renderCard = (cardIndex: number): void => {
    if (disposed || cardIndex >= cards.length) {
      renderSummary();
      return;
    }
    index = cardIndex;
    clearCardScope();
    container.replaceChildren();
    const card = cards[index]!;
    const scope = owner.addChild(new ObsidianComponent());
    cardScope = scope;
    const box = container.appendChild(createDiv({ className: grindClass('review-card') }, container.ownerDocument));
    box.appendChild(
      createDiv(
        { className: grindClass('review-progress'), text: ctx.i18n.t('review.progress', { index: index + 1, total: cards.length }) },
        box.ownerDocument,
      ),
    );
    const promptHost = box.appendChild(createDiv({ className: grindClass('review-prompt') }, box.ownerDocument));
    const promptMarkdown = scope.addChild(
      new MarkdownView(promptHost, ctx.app, { renderMarkdown: ctx.markdown, sourcePath: card.sourcePath ?? '' }),
    );
    void promptMarkdown.render(card.prompt, card.sourcePath ?? '').catch(() => undefined);

    let selected: number | null = null;
    let submitting = false;
    const choiceButtons: { setCta: (cta: boolean) => void }[] = [];
    const choicesRow = box.appendChild(createDiv({ className: grindClass('review-choices') }, box.ownerDocument));
    card.choices.forEach((choiceLabel, choiceIndex) => {
      const btn = ctx.controls.button(choicesRow, scope, {
        text: choiceLabel,
        className: grindClass('review-choice'),
        onClick: () => {
          if (submitting || resultEl.childElementCount > 0) return;
          selected = choiceIndex;
          choiceButtons.forEach((b, i) => b.setCta(i === choiceIndex));
        },
      });
      choiceButtons.push(btn);
    });

    const resultEl = box.appendChild(
      createDiv({ className: grindClass('review-result'), attrs: { role: 'status', 'aria-live': 'polite' } }, box.ownerDocument),
    );

    const submitBtn = ctx.controls.button(box, scope, {
      text: ctx.i18n.t('review.submit'),
      cta: true,
      onClick: () => {
        if (submitting || selected === null) {
          if (selected === null && !submitting) resultEl.textContent = ctx.i18n.t('review.chooseHint');
          return;
        }
        submitting = true;
        submitBtn.setDisabled(true);
        const chosen = selected;
        resultEl.textContent = ctx.i18n.t('review.submitting');
        void ctx.controller
          .answerRecall(card.cardId, chosen, signal)
          .then(async (result) => {
            if (disposed || signal.aborted) return;
            const feedbackKey =
              result.correct === true ? 'review.correct' : result.correct === false ? 'review.incorrect' : 'review.recorded';
            resultEl.textContent = ctx.i18n.t(feedbackKey);
            resultEl.setAttribute('data-result', result.correct === undefined ? 'recorded' : String(result.correct));
            if (card.explanation) {
              const explanation = scope.addChild(new MarkdownView(box, ctx.app, { renderMarkdown: ctx.markdown }));
              await explanation.render(card.explanation);
            }
            ctx.controls.button(box, scope, {
              text: ctx.i18n.t('review.next'),
              cta: true,
              className: grindClass('review-next'),
              onClick: () => renderCard(index + 1),
            });
          })
          .catch((error: unknown) => {
            if (disposed || signal.aborted) return;
            submitting = false;
            submitBtn.setDisabled(false);
            resultEl.textContent = toGrindError(error).message;
          });
      },
    });
  };

  renderCard(0);
}

export function createDefaultRouteRenderers(): Record<'home' | 'course' | 'whiteboard' | 'review', RouteRenderer> {
  return {
    home: createHomeRouteRenderer(),
    course: createCourseRouteRenderer(),
    whiteboard: createWhiteboardRouteRenderer(),
    review: createReviewRouteRenderer(),
  };
}
