import { Component } from 'obsidian';

import { toGrindError } from '@/contracts/errors';
import type { CoursePageModel, CourseService } from '@/core/course/CourseService';
import { waysCopy } from '@/core/course/intake';
import { createDiv } from '@/views/shared/dom';
import type { RouteMountResult,RouteRenderer } from '@/views/shell/types';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { renderDiagnosticSection } from './DiagnosticPanel';
import { renderGaugeSection } from './GaugeView';
import { createIntakeDraftState, renderIntakeSection } from './IntakeView';
import { createQuizSectionState,renderQuizSection } from './QuizView';
import { createRouteSectionState,renderRouteSection } from './RouteView';
import { renderWorkSection, renderWorkSwitch } from './WorkView';

export interface CoursePageRendererOptions {
  readonly service: CoursePageContextService;
}

type CoursePageContextService = CourseService;

interface PageViewState {
  selectedLessonId: string | undefined;
  quizLessonId: string | undefined;
  examPicked: Set<string> | undefined;
  showNotes: boolean;
  notesMarkdown: string | undefined;
  wayDraft: string;
  learnDraft: string;
}

export function createCoursePageRouteRenderer(options: CoursePageRendererOptions): RouteRenderer {
  return (ctx): RouteMountResult => {
    if (ctx.route.kind !== 'course') return {};
    const courseId = ctx.route.courseId;
    const service = options.service;
    const baseViewCtx: CourseViewContext = {
      app: ctx.app,
      containerEl: ctx.containerEl,
      component: ctx.component,
      controller: ctx.controller,
      events: ctx.events,
      i18n: ctx.i18n,
      controls: ctx.controls,
      markdown: ctx.markdown,
      service,
      navigate: ctx.navigate,
      signal: ctx.signal,
      locale: ctx.i18n.getLocale(),
    };
    let viewCtx = baseViewCtx;
    let renderScope: Component | null = null;
    const copy = copyFor(viewCtx, ctx.i18n.getLocale());
    const doc = ctx.containerEl.ownerDocument;
    const root = createDiv({ className: 'dsh-grind-course-page', attrs: { 'data-course-id': courseId } }, doc);
    ctx.containerEl.appendChild(root);

    const headerEl = createDiv({ className: 'dsh-grind-course-header' }, doc);
    root.appendChild(headerEl);
    const adminHost = createDiv({ className: 'dsh-grind-admin-host' }, doc);
    root.appendChild(adminHost);
    const bodyEl = createDiv({ className: 'dsh-grind-course-body' }, doc);
    root.appendChild(bodyEl);
    const footerStatus = makeStatus(root, doc);
    const footerAlert = makeAlert(root, doc);

    const intakeState = createIntakeDraftState();
    const routeState = createRouteSectionState(ctx.route.kind === 'course' ? ctx.route.lessonId : undefined);
    const workDrafts = new Map<string, string>();
    const quizState = createQuizSectionState();
    const state: PageViewState = {
      selectedLessonId: ctx.route.kind === 'course' ? ctx.route.lessonId : undefined,
      quizLessonId: undefined,
      examPicked: undefined,
      showNotes: false,
      notesMarkdown: undefined,
      wayDraft: '',
      learnDraft: '',
    };

    let currentModel: CoursePageModel | null = null;
    let disposed = false;
    let dirty = false;
    let running = false;

    const render = (model: CoursePageModel): void => {
      currentModel = model;
      routeState.selectedLessonId = state.selectedLessonId ?? model.openLessonId;
      ctx.updateChrome({ courseTitle: model.title });
      if (renderScope) ctx.component.removeChild(renderScope);
      renderScope = ctx.component.addChild(new Component());
      viewCtx = { ...baseViewCtx, component: renderScope };
      headerEl.replaceChildren();
      adminHost.replaceChildren();
      bodyEl.replaceChildren();

      const title = createDiv({ className: 'dsh-grind-course-title', text: model.title }, doc);
      headerEl.appendChild(title);
      const badges = createDiv({ className: 'dsh-grind-course-badges' }, doc);
      headerEl.appendChild(badges);
      badges.appendChild(createDiv({ className: 'dsh-grind-phase-badge', text: model.phase, attrs: { 'data-phase': model.phase } }, doc));
      badges.appendChild(createDiv({ className: 'dsh-grind-kind-badge', text: model.kind, attrs: { 'data-kind': model.kind } }, doc));

      renderAdminBar(model);
      if (model.study.deletedAt) {
        bodyEl.appendChild(createDiv({ className: 'dsh-grind-trash-banner', text: copy.erasedHint, attrs: { 'data-section': 'trashed' } }, doc));
        return;
      }

      renderWaysBar(model);

      const diagHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-diagnostic-host' }, doc));
      renderDiagnosticSection({ parent: diagHost, model, ctx: viewCtx, onChanged: requestRefresh });


      if (model.phase === 'asking' && (model.intakeBatch || !model.basics || model.asking)) {
        const intakeHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-intake-host' }, doc));
        renderIntakeSection({ parent: intakeHost, model, ctx: viewCtx, state: intakeState, onChanged: requestRefresh });
        if (model.roundsTold.length > 0) {
          const toldHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-told-host' }, doc));
          toldHost.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.toldTitle }, doc));
          for (const t of model.roundsTold) {
            toldHost.appendChild(createDiv({ className: 'dsh-grind-told-item', text: `${t.question}: ${t.answer ?? copy.leftToTutor}` }, doc));
          }
        }
        return;
      }

      if (model.phase === 'gauging') {
        const gaugeHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-gauge-host' }, doc));
        renderGaugeSection({ parent: gaugeHost, model, ctx: viewCtx, onChanged: requestRefresh });
        return;
      }

      if (model.phase === 'picking' || (model.exam && !model.confirmed && model.phase !== 'draft')) {
        renderExamSection(model);
      }

      if (model.phase === 'textbooks') {
        const tbHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-textbooks-box' }, doc));
        tbHost.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.textbooksTitle }, doc));
        tbHost.appendChild(createDiv({ className: 'dsh-grind-muted', text: copy.useBooksHint }, doc));
        const skipBtn = ctx.controls.button(tbHost, viewCtx.component, {
          text: copy.skipBooks,
          onClick: () => {
            runUiAction({
              button: skipBtn,
              statusEl: footerStatus,
              errorEl: footerAlert,
              signal: ctx.signal,
              action: () => service.chooseBooks(model.courseId, 'skip', undefined, undefined, ctx.signal),
              onDone: requestRefresh,
            });
          },
        });
        skipBtn.el.setAttribute('data-action', 'skip-textbooks');
      }

      if (model.phase === 'planning') {
        const planningHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-planning-box', attrs: { 'data-section': 'planning' } }, doc));
        planningHost.appendChild(createDiv({ className: 'dsh-grind-muted', text: model.locale === 'zh' ? '摸底已完成，导师正在按你的情况排课…' : 'Intake finished. Your tutor is planning the route…' }, doc));
        const nudgeBtn = ctx.controls.button(planningHost, viewCtx.component, {
          text: model.locale === 'zh' ? '请导师排课 / 再叫一次' : 'Ask tutor to plan',
          onClick: () => {
            runUiAction({
              button: nudgeBtn,
              statusEl: footerStatus,
              errorEl: footerAlert,
              signal: ctx.signal,
              action: () => ctx.controller.ask(model.courseId, model.locale === 'zh' ? '我都答完了，请按我的回答排课。' : 'I have answered everything. Please plan the course.', ctx.signal),
              onDone: requestRefresh,
            });
          },
        });
        nudgeBtn.el.setAttribute('data-action', 'nudge-plan');
      }

      if (model.phase === 'draft' || model.phase === 'learning' || model.phase === 'finished') {
        renderWorkSwitch({ parent: bodyEl, model, ctx: viewCtx, onChanged: requestRefresh });
        const routeHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-route-host' }, doc));
        renderRouteSection({
          parent: routeHost,
          model,
          ctx: viewCtx,
          state: routeState,
          onChanged: requestRefresh,
          onSelectLesson: (lessonId) => {
            state.quizLessonId = lessonId;
            state.selectedLessonId = lessonId;
          },
        });

        const quizTarget = pickQuizLesson(model);
        if (quizTarget) {
          const quizHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-quiz-host' }, doc));
          renderQuizSection({
            parent: quizHost,
            model,
            lessonId: quizTarget,
            ctx: viewCtx,
            state: quizState,
            onChanged: requestRefresh,
            onLessonChange: (nextId) => {
              state.selectedLessonId = nextId;
              state.quizLessonId = nextId;
            },
          });
          const lesson = model.lessons.find(one => one.id === quizTarget);
          if (lesson?.work && (lesson.quiz?.done || lesson.work.turns.length || lesson.work.skippedAt)) {
            renderWorkSection({ parent: bodyEl, ctx: viewCtx, model, work: lesson.work, drafts: workDrafts, onChanged: requestRefresh });
          }
        }

        renderNotesBox(model);
      }

      if (model.gauge?.settledAt) {
        const firstHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-settled-gauge-host' }, doc));
        renderGaugeSection({ parent: firstHost, model, ctx: viewCtx, onChanged: requestRefresh });
      }

    };

    const renderAdminBar = (model: CoursePageModel): void => {
      const admin = createDiv({ className: 'dsh-grind-course-admin' }, doc);
      adminHost.appendChild(admin);
      const trash = controllerDomainCourse(viewCtx, service);
      if (model.study.deletedAt) {
        const restoreBtn = ctx.controls.button(admin, viewCtx.component, {
          text: copy.restore,
          cta: true,
          onClick: () => {
            runUiAction({
              button: restoreBtn,
              statusEl: footerStatus,
              errorEl: footerAlert,
              signal: ctx.signal,
              action: () => trash.restoreCourse(model.courseId, ctx.signal),
              onDone: requestRefresh,
            });
          },
        });
        restoreBtn.el.setAttribute('data-action', 'restore-course');
        const eraseBtn = ctx.controls.button(admin, viewCtx.component, {
          text: copy.eraseForever,
          destructive: true,
          onClick: () => {
            runUiAction({
              button: eraseBtn,
              statusEl: footerStatus,
              errorEl: footerAlert,
              signal: ctx.signal,
              action: () => trash.deleteCoursePermanently(model.courseId, ctx.signal),
              onDone: () => ctx.navigate({ kind: 'home' }),
            });
          },
        });
        eraseBtn.el.setAttribute('data-action', 'delete-course-permanently');
        return;
      }

      const renameRow = createDiv({ className: 'dsh-grind-admin-row' }, admin.ownerDocument);
      admin.appendChild(renameRow);
      const renameInput = ctx.controls.text(renameRow, viewCtx.component, { placeholder: copy.renamePlaceholder, ariaLabel: copy.rename });
      renameInput.el.setAttribute('data-rename-input', '1');
      const renameBtn = ctx.controls.button(renameRow, viewCtx.component, {
        text: copy.rename,
        onClick: () => {
          const title = renameInput.getValue().trim();
          if (!title) return;
          runUiAction({
            button: renameBtn,
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: () => trash.updateOrganization(model.courseId, { title }, ctx.signal),
            onDone: requestRefresh,
          });
        },
      });
      renameBtn.el.setAttribute('data-action', 'rename-course');

      const pinBtn = ctx.controls.button(renameRow, viewCtx.component, {
        text: model.study.pinned ? copy.unpin : copy.pin,
        onClick: () => {
          runUiAction({
            button: pinBtn,
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: () => trash.updateOrganization(model.courseId, { pinned: !model.study.pinned }, ctx.signal),
            onDone: requestRefresh,
          });
        },
      });
      pinBtn.el.setAttribute('data-action', 'pin-course');

      const archiveBtn = ctx.controls.button(renameRow, viewCtx.component, {
        text: model.study.away ? copy.unarchive : copy.archive,
        onClick: () => {
          runUiAction({
            button: archiveBtn,
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: () => trash.updateOrganization(model.courseId, { away: !model.study.away }, ctx.signal),
            onDone: requestRefresh,
          });
        },
      });
      archiveBtn.el.setAttribute('data-action', 'archive-course');

      const trashBtn = ctx.controls.button(renameRow, viewCtx.component, {
        text: copy.trash,
        destructive: true,
        onClick: () => {
          runUiAction({
            button: trashBtn,
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: () => trash.trashCourse(model.courseId, ctx.signal),
            onDone: requestRefresh,
          });
        },
      });
      trashBtn.el.setAttribute('data-action', 'trash-course');

      const cancelBtn = ctx.controls.button(renameRow, viewCtx.component, {
        text: copy.cancelRun,
        onClick: () => {
          runUiAction({
            button: cancelBtn,
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: () => ctx.controller.cancel(model.courseId),
          });
        },
      });
      cancelBtn.el.setAttribute('data-action', 'cancel-course-run');
    };

    const renderWaysBar = (model: CoursePageModel): void => {
      const ways = waysCopy(model.locale);
      const host = createDiv({ className: 'dsh-grind-ways-bar' }, doc);
      adminHost.appendChild(host);
      const waySelect = ctx.controls.select(host, viewCtx.component, {
        options: [
          { value: '', label: `${ways.way.label}: ${ways.leave}` },
          ...(['direct', 'story', 'book'] as const).map((k) => ({ value: k, label: ways.way.names[k] })),
        ],
        value: model.way && ['direct', 'story', 'book'].includes(model.way) ? model.way : '',
        ariaLabel: copy.wayLabel,
        onChange: (value) => {
          runUiAction({
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: () => service.setWay(model.courseId, { way: value || undefined }, ctx.signal),
            onDone: requestRefresh,
          });
        },
      });
      waySelect.el.setAttribute('data-way-select', '1');
      const learnSelect = ctx.controls.select(host, viewCtx.component, {
        options: [
          { value: '', label: `${ways.learn.label}: ${ways.leave}` },
          ...(['listen', 'try', 'tell'] as const).map((k) => ({ value: k, label: ways.learn.names[k] })),
        ],
        value: model.learn && ['listen', 'try', 'tell'].includes(model.learn) ? model.learn : '',
        ariaLabel: copy.learnLabel,
        onChange: (value) => {
          runUiAction({
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: () => service.setWay(model.courseId, { learn: value || undefined }, ctx.signal),
            onDone: requestRefresh,
          });
        },
      });
      learnSelect.el.setAttribute('data-learn-select', '1');
    };

    const renderExamSection = (model: CoursePageModel): void => {
      const exam = model.exam!;
      const host = createDiv({ className: 'dsh-grind-exam-box' }, doc);
      bodyEl.appendChild(host);
      host.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.examTitle }, doc));
      if (!state.examPicked) {
        state.examPicked = new Set(exam.pickedTopics ?? exam.topics.map((t) => t.id));
      }
      for (const topic of exam.topics) {
        const checked = state.examPicked.has(topic.id);
        const btn = ctx.controls.button(host, viewCtx.component, {
          text: `${checked ? '☑' : '☐'} ${topic.name} (${topic.count})`,
          className: 'dsh-grind-exam-topic',
          onClick: () => {
            if (state.examPicked!.has(topic.id)) state.examPicked!.delete(topic.id);
            else state.examPicked!.add(topic.id);
            btn.el.textContent = `${state.examPicked!.has(topic.id) ? '☑' : '☐'} ${topic.name} (${topic.count})`;
            btn.el.setAttribute('aria-pressed', String(state.examPicked!.has(topic.id)));
          },
        });
        btn.el.setAttribute('data-exam-topic', topic.id);
        btn.el.setAttribute('aria-pressed', String(checked));
      }
      const pickBtn = ctx.controls.button(host, viewCtx.component, {
        text: copy.pickExam,
        cta: true,
        onClick: () => {
          runUiAction({
            button: pickBtn,
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: async () => {
              await service.pickTopics(model.courseId, [...(state.examPicked ?? new Set())], ctx.signal);
              state.examPicked = undefined;
            },
            onDone: requestRefresh,
          });
        },
      });
      pickBtn.el.setAttribute('data-action', 'pick-exam-topics');
    };

    const renderNotesBox = (model: CoursePageModel): void => {
      const host = createDiv({ className: 'dsh-grind-notes-box' }, doc);
      bodyEl.appendChild(host);
      const showBtn = ctx.controls.button(host, viewCtx.component, {
        text: copy.showNotes,
        onClick: () => {
          state.showNotes = !state.showNotes;
          runUiAction({
            button: showBtn,
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: async () => {
              state.notesMarkdown = await service.getCheatSheetMarkdown(model.courseId, ctx.signal);
            },
            onDone: requestRefresh,
          });
        },
      });
      showBtn.el.setAttribute('data-action', 'toggle-notes');
      const exportBtn = ctx.controls.button(host, viewCtx.component, {
        text: copy.exportNotes,
        onClick: () => {
          runUiAction({
            button: exportBtn,
            statusEl: footerStatus,
            errorEl: footerAlert,
            signal: ctx.signal,
            action: async () => {
              const lessonId = state.selectedLessonId ?? model.openLessonId ?? model.lessons[0]?.id;
              const result = lessonId
                ? await ctx.controller.exportLessonNotes(model.courseId, lessonId, ctx.signal)
                : await service.exportCourseNotes(model.courseId, ctx.signal);
              footerStatus.textContent = copy.exportedTo(result.path);
            },
          });
        },
      });
      exportBtn.el.setAttribute('data-action', 'export-notes');
      if (state.showNotes && state.notesMarkdown) {
        const notesEl = host.appendChild(createDiv({ className: 'dsh-grind-notes-content' }, doc));
        void ctx.markdown(state.notesMarkdown, notesEl, '').catch(() => {
          notesEl.textContent = state.notesMarkdown ?? '';
        });
      }
    };

    const pickQuizLesson = (model: CoursePageModel): string | undefined => {
      if (state.quizLessonId) return state.quizLessonId;
      const unfinished = model.lessons.find((l) => (l.quiz && !l.quiz.done) || (l.check && !l.check.done));
      if (unfinished) return unfinished.id;
      return state.selectedLessonId ?? model.openLessonId ?? model.nextLessonId ?? model.lessons[0]?.id;
    };

    const requestRefresh = async (): Promise<void> => {
      dirty = true;
      if (running || disposed || ctx.signal.aborted) return;
      running = true;
      try {
        while (dirty && !disposed && !ctx.signal.aborted) {
          dirty = false;
          try {
            const model = await service.getPageModel(courseId, ctx.signal);
            if (disposed || ctx.signal.aborted) return;
            if (!model) {
              bodyEl.replaceChildren(createDiv({ className: 'dsh-grind-empty-note', text: copy.courseNotFound }, doc));
              return;
            }
            render(model);
          } catch (error) {
            if (disposed || ctx.signal.aborted) return;
            const err = toGrindError(error);
            footerAlert.textContent = err.message;
            footerAlert.setAttribute('data-error-code', err.code);
          }
        }
      } finally {
        running = false;
      }
    };

    const eventNames = ['course:updated', 'route:updated', 'quiz:updated', 'lecture:updated'] as const;
    for (const name of eventNames) {
      const unsub = ctx.events.subscribe(name, (payload) => {
        if ('courseId' in payload && payload.courseId === courseId) void requestRefresh();
      });
      ctx.component.register(unsub);
    }
    const unsubDeleted = ctx.events.subscribe('course:deleted', (payload) => {
      if (payload.courseId === courseId && currentModel && !currentModel.study.deletedAt) {
        // course was hard-deleted elsewhere
        void requestRefresh();
      }
    });
    ctx.component.register(unsubDeleted);
    ctx.component.register(() => {
      disposed = true;
    });

    void requestRefresh();
    return {
      refresh: requestRefresh,
    };
  };
}

function controllerDomainCourse(ctx: CourseViewContext, fallback: CourseService) {
  try {
    return ctx.controller.domain('course');
  } catch {
    return fallback.domainControllers.course;
  }
}
