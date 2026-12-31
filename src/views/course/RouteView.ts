import type { RouteLessonInput } from '@/contracts/controller';
import type { CoursePageModel } from '@/core/course/CourseService';
import { ROUTE_RULES } from '@/core/model/rules';
import { createDiv, createEl } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';

export interface RouteSectionState {
  editing: boolean;
  draft: RouteLessonInput[];
  selectedLessonId: string | undefined;
}

export function createRouteSectionState(selectedLessonId?: string): RouteSectionState {
  return { editing: false, draft: [], selectedLessonId };
}

export interface RouteSectionOptions {
  readonly parent: HTMLElement;
  readonly model: CoursePageModel;
  readonly ctx: CourseViewContext;
  readonly state: RouteSectionState;
  readonly onChanged: () => Promise<void> | void;
  readonly onSelectLesson?: (lessonId: string | undefined) => void;
}

export function renderRouteSection(options: RouteSectionOptions): HTMLElement {
  const { parent, model, ctx, state, onChanged } = options;
  const copy = copyFor(ctx, model.locale);
  const doc = parent.ownerDocument;
  const root = createDiv({ className: 'dsh-grind-route', attrs: { 'data-phase': model.phase } }, doc);
  parent.appendChild(root);

  const status = makeStatus(root, doc);
  const alert = makeAlert(root, doc);

  if (!model.lessons.length) {
    root.appendChild(createDiv({ className: 'dsh-grind-empty-note', text: copy.loading }, doc));
    return root;
  }

  const summary = createDiv({ className: 'dsh-grind-route-summary' }, doc);
  const minutes = model.schedule?.totalMinutes ?? model.lessons.reduce((s, l) => s + l.minutes, 0);
  summary.textContent = model.locale === 'zh' ? `${model.lessons.length} 节 · 约 ${minutes} 分钟` : `${model.lessons.length} lessons · about ${minutes} min`;
  root.appendChild(summary);

  const lessonsHost = createDiv({ className: 'dsh-grind-route-lessons' }, doc);
  root.appendChild(lessonsHost);

  if (state.editing) {
    if (state.draft.length === 0) {
      state.draft = model.lessons.map((l) => ({
        id: l.id,
        kind: l.kind,
        title: l.title,
        goal: l.goal,
        points: [...l.points],
        minutes: l.minutes,
        day: l.day,
        ...(l.unit !== undefined ? { unit: l.unit } : {}),
      }));
    }
    state.draft.forEach((draftLesson, index) => {
      const before = model.lessons.find((l) => l.id === draftLesson.id);
      const row = createDiv({ className: 'dsh-grind-route-edit-row', attrs: { 'data-lesson-id': draftLesson.id, 'data-index': String(index) } }, doc);
      const titleInput = ctx.controls.text(row, ctx.component, { value: draftLesson.title, ariaLabel: `${copy.routeTitle} title` });
      titleInput.el.setAttribute('data-field', 'title');
      const kindSelect = ctx.controls.select(row, ctx.component, {
        options: [
          { value: 'lesson', label: model.locale === 'zh' ? '讲解' : 'Lesson' },
          { value: 'test', label: model.locale === 'zh' ? '测试' : 'Test' },
        ],
        value: draftLesson.kind ?? 'lesson',
      });
      kindSelect.el.setAttribute('data-field', 'kind');

      const numRow = createDiv({ className: 'dsh-grind-route-edit-nums' }, doc);
      row.appendChild(numRow);
      const dayInput = createEl('input', { attrs: { type: 'number', min: '1', 'data-field': 'day', 'aria-label': 'day' } }, doc);
      dayInput.value = String(draftLesson.day);
      numRow.appendChild(dayInput);
      const minInput = createEl('input', { attrs: { type: 'number', min: '5', max: '90', 'data-field': 'minutes', 'aria-label': 'minutes' } }, doc);
      minInput.value = String(draftLesson.minutes);
      numRow.appendChild(minInput);
      dayInput.addEventListener('change', () => {
        draftLesson.day = Math.max(1, Math.round(Number(dayInput.value) || 1));
      });
      minInput.addEventListener('change', () => {
        draftLesson.minutes = Math.round(Number(minInput.value) || 5);
      });
      titleInput.el.addEventListener('input', () => {
        draftLesson.title = titleInput.getValue();
      });
      kindSelect.el.addEventListener('change', () => {
        draftLesson.kind = kindSelect.getValue() === 'test' ? 'test' : 'lesson';
      });

      const goalInput = ctx.controls.text(row, ctx.component, { value: draftLesson.goal, placeholder: 'goal' });
      goalInput.el.setAttribute('data-field', 'goal');
      goalInput.el.addEventListener('input', () => {
        draftLesson.goal = goalInput.getValue();
      });
      const pointsArea = ctx.controls.textarea(row, ctx.component, { value: draftLesson.points.join('\n'), placeholder: 'points (one per line)' });
      pointsArea.el.setAttribute('data-field', 'points');
      pointsArea.el.addEventListener('input', () => {
        draftLesson.points = pointsArea
          .getValue()
          .split('\n')
          .map((p) => p.trim())
          .filter(Boolean);
      });

      const rowActions = createDiv({ className: 'dsh-grind-route-edit-actions' }, doc);
      row.appendChild(rowActions);
      const upBtn = ctx.controls.button(rowActions, ctx.component, {
        text: copy.moveUp,
        onClick: () => {
          if (index <= 0) return;
          const item = state.draft[index]!;
          const neighbor = state.draft[index - 1]!;
          state.draft[index] = { ...item, day: neighbor.day };
          state.draft[index - 1] = { ...neighbor, day: item.day };
          state.draft = state.draft.map((l) => ({ ...l }));
          rerender();
        },
      });
      upBtn.el.setAttribute('data-action', 'move-up');
      const downBtn = ctx.controls.button(rowActions, ctx.component, {
        text: copy.moveDown,
        onClick: () => {
          if (index >= state.draft.length - 1) return;
          const item = state.draft[index]!;
          const neighbor = state.draft[index + 1]!;
          state.draft[index] = { ...item, day: neighbor.day };
          state.draft[index + 1] = { ...neighbor, day: item.day };
          state.draft = state.draft.map((l) => ({ ...l }));
          rerender();
        },
      });
      downBtn.el.setAttribute('data-action', 'move-down');
      const removeBtn = ctx.controls.button(rowActions, ctx.component, {
        text: copy.remove,
        destructive: true,
        disabled: before?.started === true,
        onClick: () => {
          state.draft.splice(index, 1);
          rerender();
        },
      });
      removeBtn.el.setAttribute('data-action', 'remove');
      if (before?.started) row.appendChild(createDiv({ className: 'dsh-grind-muted', text: copy.startedLocked }, doc));
      lessonsHost.appendChild(row);
    });

    const editActions = createDiv({ className: 'dsh-grind-route-edit-bar' }, doc);
    root.appendChild(editActions);
    const nextTempId = (): string => {
      const used = new Set(state.draft.map((l) => Number(l.id.slice(1)) || 0));
      let n = Math.max(0, ...used) + 1;
      while (used.has(n)) n += 1;
      return `l${n}`;
    };
    const addLessonBtn = ctx.controls.button(editActions, ctx.component, {
      text: copy.addLesson,
      onClick: () => {
        state.draft.push({
          id: nextTempId(),
          kind: 'lesson',
          title: model.locale === 'zh' ? '新课节' : 'New lesson',
          goal: model.locale === 'zh' ? '学完这一节能完成一件事' : 'A concrete thing the learner can do',
          points: [model.locale === 'zh' ? '要点：先写一个小点' : 'First point'],
          minutes: 15,
          day: model.lessons.at(-1)?.day ?? 1,
        });
        rerender();
      },
    });
    addLessonBtn.el.setAttribute('data-action', 'add-lesson');
    const addTestBtn = ctx.controls.button(editActions, ctx.component, {
      text: copy.addTest,
      onClick: () => {
        state.draft.push({
          id: nextTempId(),
          kind: 'test',
          title: model.locale === 'zh' ? '阶段测试' : 'Checkpoint test',
          goal: model.locale === 'zh' ? '检查最近学的内容' : 'Check recent lessons',
          points: [model.locale === 'zh' ? '综合练习' : 'Mixed practice'],
          minutes: 20,
          day: model.lessons.at(-1)?.day ?? 1,
        });
        rerender();
      },
    });
    addTestBtn.el.setAttribute('data-action', 'add-test');

    const saveBtn = ctx.controls.button(editActions, ctx.component, {
      text: copy.editDone,
      cta: true,
      onClick: () => {
        runUiAction({
          button: saveBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: async () => {
            const cleaned = state.draft.map((l) => ({
              ...l,
              title: l.title.trim() || '未命名',
              points: l.points.length ? l.points : ['要点：待导师上课时补充'],
              minutes: Math.min(90, Math.max(5, Math.round(l.minutes))),
            }));
            await ctx.controller.updateRoute(model.courseId, cleaned, ctx.signal);
            state.editing = false;
            state.draft = [];
          },
          onDone: onChanged,
        });
      },
    });
    saveBtn.el.setAttribute('data-action', 'save-route');
    const cancelBtn = ctx.controls.button(editActions, ctx.component, {
      text: copy.editCancel,
      onClick: () => {
        state.editing = false;
        state.draft = [];
        rerender();
      },
    });
    cancelBtn.el.setAttribute('data-action', 'cancel-edit');
  } else {
    model.lessons.forEach((lesson) => {
      const row = createDiv(
        { className: `dsh-grind-lesson-row${state.selectedLessonId === lesson.id ? ' is-selected' : ''}`, attrs: { 'data-lesson-id': lesson.id } },
        doc,
      );
      const stateLabel = lesson.done ? copy.lessonDone : lesson.taught ? copy.lessonTaught : lesson.started ? copy.lessonStarted : copy.lessonNew;
      row.appendChild(
        createDiv({ className: 'dsh-grind-lesson-heading' }, doc),
      );
      const heading = row.lastElementChild as HTMLElement;
      heading.textContent = `${lesson.title}${lesson.kind === 'test' ? (model.locale === 'zh' ? '（测试）' : ' (test)') : ''} · ${copy.day(lesson.day)} · ${copy.minutes(lesson.minutes)} · ${stateLabel}`;
      if (lesson.quiz) {
        row.appendChild(createDiv({ className: 'dsh-grind-lesson-quiz-meta', text: `${lesson.quiz.correct}/${lesson.quiz.answered} (${lesson.quiz.items.length})` }, doc));
      }
      row.appendChild(createDiv({ className: 'dsh-grind-muted', text: lesson.goal }, doc));

      const actions = createDiv({ className: 'dsh-grind-lesson-actions' }, doc);
      row.appendChild(actions);
      const openBtn = ctx.controls.button(actions, ctx.component, {
        text: copy.openLesson,
        onClick: () => {
          runUiAction({
            button: openBtn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: async () => {
              await ctx.controller.openLesson(model.courseId, lesson.id, ctx.signal);
              state.selectedLessonId = lesson.id;
              if (lesson.kind === 'test') {
                await onChanged();
                return;
              }
              ctx.navigate({ kind: 'whiteboard', courseId: model.courseId, lessonId: lesson.id });
            },
            onDone: async () => {
              if (lesson.kind === 'test') await onChanged();
            },
          });
        },
      });
      openBtn.el.setAttribute('data-action', 'open-lesson');

      const quizBtn = ctx.controls.button(actions, ctx.component, {
        text: copy.quizTab,
        onClick: () => {
          state.selectedLessonId = lesson.id;
          if (options.onSelectLesson) options.onSelectLesson(lesson.id);
          runUiAction({
            button: quizBtn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: async () => {
              if (!lesson.quiz || lesson.quiz.done) await ctx.service.requestQuiz(model.courseId, lesson.id, ctx.signal);
            },
            onDone: onChanged,
          });
        },
      });
      quizBtn.el.setAttribute('data-action', 'show-quiz');

      if (model.confirmed && lesson.kind === 'lesson' && lesson.taught) {
        const reteachBtn = ctx.controls.button(actions, ctx.component, {
          text: copy.reteach,
          onClick: () => {
            runUiAction({
              button: reteachBtn,
              statusEl: status,
              errorEl: alert,
              signal: ctx.signal,
              action: () => ctx.service.reteachLesson(model.courseId, lesson.id, undefined, ctx.signal),
              onDone: onChanged,
            });
          },
        });
        reteachBtn.el.setAttribute('data-action', 'reteach');
      }

      if (lesson.half?.rest) {
        const restBtn = ctx.controls.button(actions, ctx.component, {
          text: copy.renewRest,
          onClick: () => {
            runUiAction({
              button: restBtn,
              statusEl: status,
              errorEl: alert,
              signal: ctx.signal,
              action: () => ctx.service.renewLessonRest(model.courseId, lesson.id, ctx.signal),
              onDone: onChanged,
            });
          },
        });
        restBtn.el.setAttribute('data-action', 'renew-rest');
        const keepBtn = ctx.controls.button(actions, ctx.component, {
          text: copy.keepOld,
          onClick: () => {
            runUiAction({
              button: keepBtn,
              statusEl: status,
              errorEl: alert,
              signal: ctx.signal,
              action: () => ctx.service.keepLessonOld(model.courseId, lesson.id),
              onDone: onChanged,
            });
          },
        });
        keepBtn.el.setAttribute('data-action', 'keep-old');
      }

      if (lesson.pauses.length > 0) {
        const checkBtn = ctx.controls.button(actions, ctx.component, {
          text: copy.checkPauses,
          onClick: () => {
            runUiAction({
              button: checkBtn,
              statusEl: status,
              errorEl: alert,
              signal: ctx.signal,
              action: () => ctx.service.requestCheck(model.courseId, lesson.id, ctx.signal),
              onDone: onChanged,
            });
          },
        });
        checkBtn.el.setAttribute('data-action', 'check-pauses');
      }

      const weakPoints = lesson.marks
        .map((mark, i) => ({ mark, i }))
        .filter(({ mark }) => mark.unfound || (mark.again && !mark.again.mended) || (mark.missed && lesson.done));
      if (model.confirmed && weakPoints.length > 0) {
        const pointsHost = createDiv({ className: 'dsh-grind-makeup-points' }, doc);
        row.appendChild(pointsHost);
        for (const { i } of weakPoints) {
          const pointLabel = lesson.points[i] ?? `point ${i + 1}`;
          const mendBtn = ctx.controls.button(pointsHost, ctx.component, {
            text: `${copy.makeup}：${pointLabel}`,
            onClick: () => {
              runUiAction({
                button: mendBtn,
                statusEl: status,
                errorEl: alert,
                signal: ctx.signal,
                action: () => ctx.service.makeupPoint(model.courseId, lesson.id, i + 1, undefined, ctx.signal),
                onDone: onChanged,
              });
            },
          });
          mendBtn.el.setAttribute('data-action', 'makeup-point');
          mendBtn.el.setAttribute('data-point', String(i + 1));
        }
      }
      lessonsHost.appendChild(row);
    });
  }

  const bottomBar = createDiv({ className: 'dsh-grind-route-bottom' }, doc);
  root.appendChild(bottomBar);
  if (model.phase === 'draft' && !state.editing) {
    bottomBar.appendChild(createDiv({ className: 'dsh-grind-muted', text: copy.confirmHint }, doc));
    const confirmBtn = ctx.controls.button(bottomBar, ctx.component, {
      text: copy.confirm,
      cta: true,
      onClick: () => {
        runUiAction({
          button: confirmBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => ctx.controller.confirmRoute(model.courseId, ctx.signal),
          onDone: onChanged,
        });
      },
    });
    confirmBtn.el.setAttribute('data-action', 'confirm-route');
    const editBtn = ctx.controls.button(bottomBar, ctx.component, {
      text: copy.edit,
      onClick: () => {
        state.editing = true;
        state.draft = [];
        rerender();
      },
    });
    editBtn.el.setAttribute('data-action', 'start-edit-route');
  }

  const changeRow = createDiv({ className: 'dsh-grind-route-ask' }, doc);
  bottomBar.appendChild(changeRow);
  const changeInput = ctx.controls.text(changeRow, ctx.component, { placeholder: copy.askChange, ariaLabel: copy.askChangeSend });
  changeInput.el.setAttribute('data-route-ask-input', '1');
  const changeBtn = ctx.controls.button(changeRow, ctx.component, {
    text: copy.askChangeSend,
    onClick: () => {
      const text = changeInput.getValue().trim();
      if (!text) return;
      runUiAction({
        button: changeBtn,
        statusEl: status,
        errorEl: alert,
        signal: ctx.signal,
        busyText: copy.changingRoute,
        action: async () => {
          await ctx.service.requestPlanChange(model.courseId, text, ctx.signal);
          changeInput.setValue('');
        },
        onDone: onChanged,
      });
    },
  });
  changeBtn.el.setAttribute('data-action', 'ask-route-change');

  if (model.confirmed) {
    const supRow = createDiv({ className: 'dsh-grind-route-supplement' }, doc);
    bottomBar.appendChild(supRow);
    const supInput = ctx.controls.text(supRow, ctx.component, { placeholder: copy.supplementPlaceholder, ariaLabel: copy.supplement });
    supInput.el.setAttribute('data-supplement-input', '1');
    const supBtn = ctx.controls.button(supRow, ctx.component, {
      text: copy.supplementSend,
      onClick: () => {
        const text = supInput.getValue().trim();
        if (!text) return;
        runUiAction({
          button: supBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: async () => {
            await ctx.service.supplementRoute(model.courseId, text, ctx.signal);
            supInput.setValue('');
          },
          onDone: onChanged,
        });
      },
    });
    supBtn.el.setAttribute('data-action', 'supplement-route');
  }

  function rerender(): void {
    const host = root.parentElement;
    root.remove();
    if (host) {
      const next = renderRouteSection({ ...options, parent: host, model, ctx, state });
      // Keep position relative to status/alert siblings by appending at end; callers mount in dedicated hosts.
      void next;
    }
  }

  return root;
}

export function isRouteRulesDated(rules: number | undefined): boolean {
  return rules !== undefined && rules < ROUTE_RULES;
}
