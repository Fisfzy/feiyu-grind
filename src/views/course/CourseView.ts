import { Component } from 'obsidian';

import { toGrindError } from '@/contracts/errors';
import type { CourseId } from '@/contracts/ids';
import type { CoursePageModel, CourseService } from '@/core/course/CourseService';
import { waysCopy } from '@/core/course/intake';
import type { DesignIconName } from '@/views/design';
import { createLine } from '@/views/design/words';
import { watchToday } from '@/views/home/today';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';
import { buzzOnTap } from '@/views/shared/press';
import type { RouteMountResult, RouteRenderer } from '@/views/shell/types';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { design, renderPageBar } from './design';
import { renderDiagnosticSection } from './DiagnosticPanel';
import { renderGaugeSection } from './GaugeView';
import { createIntakeDraftState, renderIntakeSection } from './IntakeView';
import { createQuizSectionState, renderQuizSection } from './QuizView';
import { createRouteSectionState, renderRouteSection } from './RouteView';
import { createTutorChat } from './TutorChat';
import { endWait, waitingTimer } from './waiting';
import { renderWorkSection, renderWorkSwitch } from './WorkView';

export interface CoursePageRendererOptions {
  readonly service: CoursePageContextService;
  readonly openShare?: (ctx: { courseId: CourseId; lessonId?: string; courseTitle?: string }) => void;
  readonly getAgentText?: (courseId: CourseId) => string;
  readonly getToolTitles?: (courseId: CourseId) => readonly string[];
  readonly onPickBooks?: (courseId: CourseId, topic: string) => void;
  readonly recognizeHandwriting?: CourseViewContext['recognizeHandwriting'];
  readonly convertHeic?: CourseViewContext['convertHeic'];
  readonly handDeskAvailable?: CourseViewContext['handDeskAvailable'];
}

type CoursePageContextService = CourseService;

type CourseTab = 'route' | 'lesson' | 'notes' | 'exam';

interface PageViewState {
  selectedLessonId: string | undefined;
  examPicked: Set<string> | undefined;
  tab: CourseTab | undefined;
  previousTab: CourseTab;
  notesMarkdown: string | undefined;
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
      ...(options.recognizeHandwriting ? { recognizeHandwriting: options.recognizeHandwriting } : {}),
      ...(options.convertHeic ? { convertHeic: options.convertHeic } : {}),
      ...(options.handDeskAvailable ? { handDeskAvailable: options.handDeskAvailable } : {}),
    };
    let viewCtx = baseViewCtx;
    let renderScope: Component | null = null;
    const copy = copyFor(viewCtx, ctx.i18n.getLocale());
    const doc = ctx.containerEl.ownerDocument;
    const root = ctx.containerEl.appendChild(createDiv({
      className: 'dsh-grind-course-page dt2-home', attrs: { 'data-course-id': courseId, 'data-dt2-root': 'course' },
    }, doc));
    ctx.component.register(design.applyBackdrop(root));
    ctx.component.register(buzzOnTap(root));
    const canvas = root.appendChild(createDiv({ className: 'dt2-course dsh-grind-course-body dt2-course-shell', attrs: { 'data-course-layout': 'single' } }, doc));
    const chat = createTutorChat(canvas, baseViewCtx, courseId, options);
    const bodyEl = canvas.appendChild(createDiv({ className: 'dsh-grind-course-content' }, doc));
    const footerStatus = makeStatus(canvas, doc);
    const footerAlert = makeAlert(canvas, doc);
    footerAlert.classList.add('dt2-route-trouble');
    const adminHost = createEl('details', { className: 'dsh-grind-admin-host' }, doc);
    ctx.component.registerDomEvent(doc, 'pointerdown', (event) => {
      if (adminHost.open && !adminHost.contains(event.target as Node)) adminHost.open = false;
    });
    ctx.component.registerDomEvent(adminHost, 'keydown', (event) => {
      if (event.key !== 'Escape' || !adminHost.open) return;
      event.stopPropagation();
      adminHost.open = false;
      adminHost.querySelector('summary')?.focus();
    });
    let bar: HTMLElement | undefined;
    let notesRequest = 0;
    const intakeState = createIntakeDraftState();
    const routeState = createRouteSectionState(ctx.route.lessonId);
    const workDrafts = new Map<string, string>();
    const quizState = createQuizSectionState();
    const state: PageViewState = {
      selectedLessonId: ctx.route.lessonId,
      examPicked: undefined,
      tab: undefined,
      previousTab: 'route',
      notesMarkdown: undefined,
    };

    let currentModel: CoursePageModel | null = null;
    let disposed = false;
    let dirty = false;
    let running = false;

    const switchTab = (tab: CourseTab): void => {
      const model = currentModel;
      if (!model) return;
      const previous = state.tab ?? 'route';
      const next = tab === 'notes' && previous === 'notes' ? state.previousTab : tab;
      if (next === previous) return;
      const ticket = ++notesRequest;
      if (next === 'notes') {
        state.previousTab = previous;
        state.notesMarkdown = undefined;
      }
      state.tab = next;
      canvas.scrollTop = 0;
      render(model);
      if (next !== 'notes') return;
      void service.getCheatSheetMarkdown(courseId, ctx.signal).then((markdown) => {
        if (disposed || ctx.signal.aborted || ticket !== notesRequest || !currentModel) return;
        state.notesMarkdown = markdown;
        render(currentModel);
      }).catch((error: unknown) => {
        if (disposed || ctx.signal.aborted || ticket !== notesRequest) return;
        footerAlert.textContent = toGrindError(error).message;
        switchTab(state.previousTab);
      });
    };

    const renderHeader = (model: CoursePageModel, active: boolean): HTMLElement => {
      bar?.remove();
      const right = createDiv({ className: 'dsh-grind-course-header dt2-row' }, doc);
      const badges = right.appendChild(createDiv({ className: 'dsh-grind-course-badges' }, doc));
      badges.append(
        createSpan({ className: 'dsh-grind-phase-badge', text: copy.phases[model.phase], attrs: { 'data-phase': model.phase } }, doc),
        createSpan({ className: 'dsh-grind-kind-badge', text: copy.kinds[model.kind], attrs: { 'data-kind': model.kind } }, doc),
      );
      if (!model.study.deletedAt) {
        chat.toolbar(right, viewCtx.component);
        if (options.openShare) {
          ctx.controls.button(right, viewCtx.component, {
            className: 'dt2-btn dt2-btn-quiet', text: model.locale === 'zh' ? '分享 / 导出' : 'Share / Export',
            onClick: () => {
              const lessonId = state.tab === 'lesson' ? pickQuizLesson(model) : undefined;
              options.openShare?.({ courseId, courseTitle: model.title, ...(lessonId ? { lessonId } : {}) });
            },
          }).el.dataset.action = 'share-course';
        }
      }
      const summary = createEl('summary', {
        className: 'dt2-btn dt2-btn-icon dt2-btn-quiet', title: copy.adminTitle, attrs: { 'aria-label': copy.adminTitle },
      }, doc);
      summary.append(design.createIcon(doc, 'more'));
      adminHost.replaceChildren(summary);
      adminHost.open = !!model.study.deletedAt;
      right.append(adminHost);
      const admin = adminHost.appendChild(createDiv({ className: 'dsh-grind-course-admin' }, doc));
      renderAdminBar(model, admin);
      const tabs: CourseTab[] = active ? ['route', 'lesson', 'notes'] : [];
      if (active && (model.exam || model.gauge?.settledAt)) tabs.push('exam');
      const icons: Record<CourseTab, DesignIconName> = { route: 'route', lesson: 'quiz', notes: 'note', exam: 'book' };
      bar = renderPageBar(root, {
        owner: viewCtx.component, locale: model.locale, title: model.title, cover: model.topic,
        levels: [{ at: 'home', label: copy.home, go: () => ctx.navigate({ kind: 'home' }) }],
        options: tabs.map((key) => ({
          key, label: copy.tabs[key], icon: icons[key], on: key === state.tab, go: () => switchTab(key),
        })),
        rightContent: right,
      });
      bar.querySelector('.dt2-bar-title')?.classList.add('dsh-grind-course-title');
      bar.querySelector('[data-dt2-mode="notes"]')?.setAttribute('data-action', 'toggle-notes');
      canvas.before(bar);
      return admin;
    };

    const renderWaiting = (model: CoursePageModel): void => {
      const zh = model.locale === 'zh';
      const waiting = model.phase === 'planning' ? (zh ? '正在准备课程路线…' : 'Preparing your route…')
        : model.phase === 'picking' ? (zh ? '正在按考点整理试卷…' : 'Grouping exam questions…')
          : zh ? '已收到你的回答，正在准备下一轮问题…' : 'Answers received. Preparing the next questions…';
      const host = bodyEl.appendChild(createDiv({
        className: 'dsh-grind-planning-box dt2-work',
        attrs: { 'data-tutor-waiting': model.phase, 'data-section': model.phase, 'data-waiting': waiting,
          'data-busy': zh ? '导师正在处理…' : 'Your tutor is working…' },
      }, doc));
      makeStatus(host, doc);
      chat.update();
      const restart = waitingTimer(host, viewCtx.component, model);
      const retry = ctx.controls.button(host, viewCtx.component, {
        className: 'dt2-btn', text: zh ? '再叫一次' : 'Try again',
        onClick: () => runUiAction({
          button: retry, errorEl: footerAlert, signal: ctx.signal,
          action: () => {
            restart();
            return service.nudge(courseId, ctx.signal);
          }, onDone: requestRefresh,
        }),
      });
      retry.el.dataset.action = model.phase === 'planning' ? 'nudge-plan' : 'nudge-' + model.phase;
      retry.el.dataset.retry = '1';
      if (model.phase === 'asking' && !model.exam) {
        const skip = ctx.controls.button(host, viewCtx.component, {
          className: 'dt2-btn dt2-btn-quiet', text: copy.skipIntake,
          onClick: () => runUiAction({
            button: skip, errorEl: footerAlert, signal: ctx.signal,
            action: () => service.skipIntake(courseId, undefined, [], ctx.signal), onDone: requestRefresh,
          }),
        });
        skip.el.dataset.action = 'skip-intake';
      }
      chat.update();
    };

    const render = (model: CoursePageModel): void => {
      currentModel = model;
      routeState.selectedLessonId = state.selectedLessonId ?? model.openLessonId;
      ctx.updateChrome({ courseTitle: model.title });
      if (renderScope) ctx.component.removeChild(renderScope);
      renderScope = ctx.component.addChild(new Component());
      viewCtx = { ...baseViewCtx, component: renderScope };
      bodyEl.replaceChildren();
      const active = !model.study.deletedAt && ['draft', 'learning', 'finished'].includes(model.phase);
      const lessonId = pickQuizLesson(model);
      const lesson = model.lessons.find((entry) => entry.id === lessonId);
      if (active && !state.tab) {
        const resume = state.selectedLessonId || (lesson?.quiz && !lesson.quiz.done) ||
          (lesson?.check && !lesson.check.done) || (lesson?.quiz?.done && lesson.work);
        state.tab = model.confirmed && resume ? 'lesson' : 'route';
      }
      if (state.tab === 'exam' && !model.exam && !model.gauge?.settledAt) state.tab = 'route';
      const admin = renderHeader(model, active);
      if (model.study.deletedAt) {
        bodyEl.appendChild(createDiv({ className: 'dsh-grind-trash-banner', text: copy.erasedHint, attrs: { 'data-section': 'trashed' } }, doc));
        return;
      }

      if (model.fromOther) {
        const zh = model.locale === 'zh';
        const card = bodyEl.appendChild(createEl('section', { className: 'dsh-grind-reception dt2-work', attrs: { 'data-section': 'from-other' } }, doc));
        card.append(createEl('h2', { text: zh ? '收到分享的课程' : 'Shared course' }, doc));
        const missing = model.fromOther.lacks.map(book => book.name);
        if (missing.length) card.append(createEl('p', {
          text: zh ? '缺少教材或试卷：' + missing.join('、') : 'Missing books or papers: ' + missing.join(', '),
        }, doc));
        card.append(createEl('p', { text: zh ? '告诉导师你的基础和目标，让导师按你的水平调整路线。' : 'Tell the tutor your level and goals to adapt the route.' }, doc));
      }

      const preferences = renderWaysBar(model);
      if (active) renderWorkSwitch({ parent: preferences, model, ctx: viewCtx, onChanged: requestRefresh });
      if (!active || state.tab !== 'route') admin.append(preferences);
      if (!model.diagnostic) {
        renderDiagnosticSection({ parent: admin, model, ctx: viewCtx, onChanged: requestRefresh, onOpenChat: chat.open });
      } else if (!active || state.tab === 'route') {
        const panel = bodyEl.appendChild(createEl('details', { className: 'dsh-grind-diagnostic-host' }, doc));
        panel.open = model.diagnostic.phase === 'diagnosing' || !!model.diagnostic.pendingProbe;
        panel.append(createEl('summary', { text: copy.conceptMapTitle }, doc));
        renderDiagnosticSection({ parent: panel, model, ctx: viewCtx, onChanged: requestRefresh, onOpenChat: chat.open });
      }

      if ((model.phase === 'asking' && model.basics && !model.asking) ||
          (model.phase === 'picking' && !model.exam?.topics.length) || model.phase === 'planning') {
        renderWaiting(model);
        return;
      }

      endWait(model.courseId);
      if (model.phase === 'asking' && (model.intakeBatch || !model.basics || model.asking)) {
        const intakeHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-intake-host' }, doc));
        renderIntakeSection({ parent: intakeHost, model, ctx: viewCtx, state: intakeState, onChanged: requestRefresh });
        if (model.roundsTold.length > 0) {
          const toldHost = bodyEl.appendChild(createEl('details', { className: 'dsh-grind-told-host' }, doc));
          toldHost.append(createEl('summary', { text: copy.toldTitle }, doc));
          const told = toldHost.appendChild(createEl('dl', { className: 'dt2-told' }, doc));
          for (const entry of model.roundsTold) {
            const pair = told.appendChild(createDiv({ className: 'dsh-grind-told-item' }, doc));
            pair.appendChild(createEl('dt', {}, doc)).append(createLine(doc, entry.question));
            pair.appendChild(createEl('dd', {}, doc)).append(createLine(doc, entry.answer ?? copy.leftToTutor));
          }
        }
        return;
      }

      if (model.phase === 'gauging') {
        const gaugeHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-gauge-host' }, doc));
        renderGaugeSection({ parent: gaugeHost, model, ctx: viewCtx, onChanged: requestRefresh });
        chat.update();
        return;
      }

      if (model.exam && (model.phase === 'picking' || (!active && !model.confirmed))) {
        renderExamSection(model);
      }

      if (model.phase === 'textbooks') {
        const tbHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-textbooks-box' }, doc));
        tbHost.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.textbooksTitle }, doc));
        tbHost.appendChild(createDiv({ className: 'dsh-grind-muted', text: model.textbooks?.step === 'ask'
          ? (model.locale === 'zh' ? '没有也没关系，选「' + copy.skipBooks + '」就行。' : 'No book is fine. You can go straight to the lesson.')
          : copy.useBooksHint }, doc));
        if (options.onPickBooks) {
          ctx.controls.button(tbHost, viewCtx.component, {
            className: 'dt2-btn dt2-btn-accent', text: model.locale === 'zh' ? '选择教材/资料' : 'Choose books or materials',
            onClick: () => options.onPickBooks?.(courseId, model.topic),
          }).el.dataset.action = 'pick-textbooks';
        }
        const skipBtn = ctx.controls.button(tbHost, viewCtx.component, {
          className: 'dt2-btn',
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

      if (active && state.tab === 'route') {
        renderRouteSection({
          parent: bodyEl, model, ctx: viewCtx, state: routeState, preferences,
          onChanged: requestRefresh,
          onRename: (title) => {
            const course = controllerDomainCourse(viewCtx, service);
            const next = { ...model, title: title ?? model.topic };
            render(next);
            runUiAction({
              errorEl: footerAlert, signal: ctx.signal,
              action: async () => {
                try {
                  await course.updateOrganization(courseId, { title }, ctx.signal);
                } catch (error) {
                  if (currentModel === next && !disposed && !ctx.signal.aborted) render(model);
                  throw error;
                }
              },
              onDone: requestRefresh,
            });
          },
          onSelectLesson: (id) => {
            state.selectedLessonId = id;
            state.tab = 'lesson';
            canvas.scrollTop = 0;
          },
        });
      } else if (active && state.tab === 'lesson' && lesson) {
        state.selectedLessonId = lesson.id;
        const lessonHead = bodyEl.appendChild(createDiv({ className: 'dsh-grind-course-lesson dt2-row' }, doc));
        lessonHead.append(design.createIcon(doc, 'quiz'), createLine(doc, lesson.title));
        const quizHost = bodyEl.appendChild(createDiv({ className: 'dsh-grind-quiz-host' }, doc));
        renderQuizSection({
          parent: quizHost, model, lessonId: lesson.id, ctx: viewCtx, state: quizState,
          onChanged: requestRefresh, onOpenChat: chat.open, onLessonChange: (id) => { state.selectedLessonId = id; },
        });
        if (lesson.work && (lesson.quiz?.done || lesson.work.turns.length || lesson.work.skippedAt)) {
          renderWorkSection({ parent: bodyEl, ctx: viewCtx, model, work: lesson.work, drafts: workDrafts, onChanged: requestRefresh });
        }
      } else if (active && state.tab === 'notes') {
        renderNotesBox(model);
      } else if (active && state.tab === 'exam' && model.exam) {
        renderExamSection(model);
      }
      if (model.gauge?.settledAt && (!active || state.tab === 'exam')) {
        renderGaugeSection({ parent: bodyEl, model, ctx: viewCtx, onChanged: requestRefresh });
      }
    };

    const renderAdminBar = (model: CoursePageModel, admin: HTMLElement): void => {
      const trash = controllerDomainCourse(viewCtx, service);
      if (model.study.deletedAt) {
        const restoreBtn = ctx.controls.button(admin, viewCtx.component, {
          text: copy.restore,
          className: 'dt2-btn dt2-btn-accent',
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
          className: 'dt2-btn',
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

      const renameRow = createDiv({ className: 'dsh-grind-admin-row dt2-row' }, admin.ownerDocument);
      admin.appendChild(renameRow);
      const renameInput = ctx.controls.text(renameRow, viewCtx.component, { placeholder: copy.renamePlaceholder, ariaLabel: copy.rename });
      renameInput.el.classList.add('dt2-input');
      renameInput.el.setAttribute('data-rename-input', '1');
      const renameBtn = ctx.controls.button(renameRow, viewCtx.component, {
        className: 'dt2-btn',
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
        className: 'dt2-btn',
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
        className: 'dt2-btn',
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
        className: 'dt2-btn',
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
        className: 'dt2-btn',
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

    const renderWaysBar = (model: CoursePageModel): HTMLElement => {
      const ways = waysCopy(model.locale);
      const preferences = createEl('details', { className: 'dt2-route-ways' }, doc);
      const summary = preferences.appendChild(createEl('summary', { title: copy.waysTitle }, doc));
      summary.append(design.createIcon(doc, 'tune', 16), copy.wayLabel + ' · ' + copy.learnLabel);
      const host = preferences.appendChild(createDiv({ className: 'dsh-grind-ways-bar dt2-ways' }, doc));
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
            action: () => service.setWay(model.courseId, { way: value || null }, ctx.signal),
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
            action: () => service.setWay(model.courseId, { learn: value || null }, ctx.signal),
            onDone: requestRefresh,
          });
        },
      });
      learnSelect.el.setAttribute('data-learn-select', '1');
      waySelect.el.classList.add('dt2-input');
      learnSelect.el.classList.add('dt2-input');
      return preferences;
    };

    const renderExamSection = (model: CoursePageModel): void => {
      const exam = model.exam!;
      const host = createDiv({ className: 'dsh-grind-exam-box dt2-piles' }, doc);
      bodyEl.appendChild(host);
      host.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.examTitle }, doc));
      if (!state.examPicked) {
        state.examPicked = new Set(exam.pickedTopics ?? exam.topics.map((t) => t.id));
      }
      const desk = host.appendChild(createDiv({ className: 'dt2-desk' }, doc));
      for (const topic of exam.topics) {
        const checked = state.examPicked.has(topic.id);
        const btn = ctx.controls.button(desk, viewCtx.component, {
          text: '',
          className: 'dsh-grind-exam-topic dt2-choice',
          onClick: () => {
            if (state.examPicked!.has(topic.id)) state.examPicked!.delete(topic.id);
            else state.examPicked!.add(topic.id);
            btn.el.setAttribute('aria-pressed', String(state.examPicked!.has(topic.id)));
          },
        });
        btn.el.append(createSpan({ className: 'dt2-choice-key', text: String(topic.count) }, doc), createLine(doc, topic.name));
        btn.el.setAttribute('data-exam-topic', topic.id);
        btn.el.setAttribute('aria-pressed', String(checked));
      }
      const pickBtn = ctx.controls.button(host, viewCtx.component, {
        text: copy.pickExam,
        className: 'dt2-btn dt2-btn-accent',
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
      const host = bodyEl.appendChild(createDiv({ className: 'dsh-grind-notes-box dt2-notes' }, doc));
      const heading = host.appendChild(createEl('header', { className: 'dt2-notes-head' }, doc));
      heading.append(design.createCover(doc, model.topic));
      const info = heading.appendChild(createDiv({}, doc));
      info.appendChild(createEl('h1', {}, doc)).append(createLine(doc, model.title));
      info.append(createSpan({ className: 'dt2-muted', text: copy.notesTitle }, doc));
      const exportBtn = ctx.controls.button(host, viewCtx.component, {
        className: 'dt2-btn',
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
      if (state.notesMarkdown === undefined) {
        host.append(createDiv({ className: 'dt2-muted', text: copy.loading }, doc));
      } else {
        const markdown = state.notesMarkdown;
        const notesEl = host.appendChild(createDiv({ className: 'dsh-grind-notes-content dt2-notes-sheet' }, doc));
        void ctx.markdown(markdown, notesEl, '').catch(() => {
          notesEl.replaceChildren(createLine(doc, markdown));
        });
      }
    };

    const pickQuizLesson = (model: CoursePageModel): string | undefined => {
      if (model.lessons.some((lesson) => lesson.id === state.selectedLessonId)) return state.selectedLessonId;
      const unfinished = model.lessons.find((l) => (l.quiz && !l.quiz.done) || (l.check && !l.check.done));
      if (unfinished) return unfinished.id;
      return model.openLessonId ?? model.nextLessonId ?? model.lessons[0]?.id;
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
    ctx.component.register(watchToday(doc, () => { void requestRefresh(); }));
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
