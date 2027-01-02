import { Component } from 'obsidian';

import type { RouteLessonInput } from '@/contracts/controller';
import type { CoursePageModel } from '@/core/course/CourseService';
import { unitsOf } from '@/core/model/course/units';
import { isHandedIn, lastTurn } from '@/core/model/course/work';
import { ROUTE_RULES } from '@/core/model/rules';
import { createLine } from '@/views/design/words';
import { handleRenameKey, renameButton, renameInput } from '@/views/home/title';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { design, richLine } from './design';

export interface RouteSectionState {
  editing: boolean;
  draft: RouteLessonInput[];
  request?: string;
  supplement?: string;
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
  readonly preferences?: HTMLElement;
  readonly onRename?: (title: string | null) => void;
  readonly onSelectLesson?: (lessonId: string | undefined) => void;
}

export function renderRouteSection(options: RouteSectionOptions): HTMLElement {
  const { parent, model, state, onChanged } = options;
  const scope = options.ctx.component.addChild(new Component());
  const ctx = { ...options.ctx, component: scope };
  const zh = model.locale === 'zh';
  const copy = copyFor(ctx, model.locale);
  const doc = parent.ownerDocument;
  const root = createDiv({ className: 'dsh-grind-route dt2-route', attrs: { 'data-phase': model.phase } }, doc);
  parent.appendChild(root);

  const status = makeStatus(root, doc);
  const alert = makeAlert(root, doc);

  if (!model.lessons.length) {
    root.appendChild(createDiv({ className: 'dsh-grind-empty-note', text: copy.loading }, doc));
    return root;
  }

  const header = root.appendChild(createEl('header', { className: 'dt2-route-head' }, doc));
  header.append(design.createCover(doc, model.topic));
  const heading = header.appendChild(createDiv({}, doc));
  heading.append(createEl('p', { className: 'dt2-route-kind', text: copy.routeTitle }, doc));
  const title = heading.appendChild(createDiv({ className: 'dt2-route-title' }, doc));
  const name = title.appendChild(createEl('h1', {}, doc));
  name.append(createLine(doc, model.title));
  const { onRename } = options;
  if (onRename && !model.study.deletedAt) {
    const pencil = title.appendChild(renameButton(doc, design, copy.rename, true));
    const input = renameInput(doc, model.study, copy.rename);
    const finish = (save: boolean): void => {
      // Replacing the focused input can itself cause blur. Settle before removing it.
      if (!editing) return;
      editing = false;
      const value = input.value.trim();
      title.replaceChildren(name, pencil);
      if (save && value !== model.title) onRename(value || null);
      else if (!save) pencil.focus();
    };
    let editing = false;
    scope.registerDomEvent(pencil, 'click', () => {
      editing = true;
      input.value = model.title;
      title.replaceChildren(input);
      input.focus();
      input.select();
    });
    scope.registerDomEvent(input, 'keydown', (event) => handleRenameKey(event, finish));
    scope.registerDomEvent(input, 'blur', () => finish(true));
  }
  const summary = createDiv({ className: 'dsh-grind-route-summary dt2-muted' }, doc);
  const minutes = model.schedule?.totalMinutes ?? model.lessons.reduce((s, l) => s + l.minutes, 0);
  summary.textContent = model.locale === 'zh' ? `${model.lessons.length} 节 · 约 ${minutes} 分钟` : `${model.lessons.length} lessons · about ${minutes} min`;
  heading.append(summary);

  const body = root.appendChild(createDiv({ className: 'dt2-route-body' }, doc));
  body.toggleAttribute('data-draft', model.phase === 'draft');
  const main = body.appendChild(createDiv({ className: 'dt2-route-main' }, doc));
  const side = body.appendChild(createEl('aside', { className: 'dt2-route-side' }, doc));
  if (model.rulesDated) {
    const notice = side.appendChild(createDiv({ className: 'dsh-grind-rules-notice dt2-route-note', attrs: { 'data-section': 'rules-dated' } }, doc));
    notice.append(zh ? '这份路线按旧版规则编排。你可以请导师调整，或保留原路线。' : 'This route uses older rules. Ask the tutor to revise it or keep the current route.');
    const keep = ctx.controls.button(notice, scope, {
      text: zh ? '保留原路线' : 'Keep route', className: 'dt2-btn',
      onClick: () => runUiAction({ button: keep, errorEl: alert, signal: ctx.signal, action: () => ctx.service.keepPlan(model.courseId), onDone: onChanged }),
    });
    keep.el.dataset.action = 'keep-plan';
  }
  if (model.planNote) {
    const note = side.appendChild(createEl('p', { className: 'dt2-route-note' }, doc));
    const face = design.createTutorFace(doc, { size: 34 });
    if (face) note.append(face);
    note.append(createLine(doc, model.planNote));
  }
  if (options.preferences) side.append(options.preferences);
  const lessonsHost = main.appendChild(createDiv({
    className: 'dsh-grind-route-lessons ' + (state.editing ? 'dt2-edit-list' : 'dt2-units'),
  }, doc));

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
    const swap = (index: number, other: number): void => {
      const item = state.draft[index];
      const neighbor = state.draft[other];
      if (!item || !neighbor) return;
      state.draft[index] = { ...neighbor, day: item.day };
      state.draft[other] = { ...item, day: neighbor.day };
      rerender();
    };
    state.draft.forEach((draftLesson, index) => {
      const before = model.lessons.find((l) => l.id === draftLesson.id);
      const row = createDiv({ className: 'dsh-grind-route-edit-row dt2-edit-row', attrs: { 'data-lesson-id': draftLesson.id, 'data-index': String(index) } }, doc);
      row.append(createSpan({ className: 'dt2-edit-no', text: String(index + 1) }, doc));
      const fields = row.appendChild(createDiv({ className: 'dt2-edit-fields' }, doc));
      const titleInput = ctx.controls.text(fields, scope, { value: draftLesson.title, ariaLabel: zh ? '课节名称' : 'Lesson title' });
      titleInput.el.classList.add('dt2-input');
      titleInput.el.setAttribute('data-field', 'title');
      const kindSelect = ctx.controls.select(row, ctx.component, {
        options: [
          { value: 'lesson', label: model.locale === 'zh' ? '讲解' : 'Lesson' },
          { value: 'test', label: model.locale === 'zh' ? '测试' : 'Test' },
        ],
        value: draftLesson.kind ?? 'lesson',
      });
      kindSelect.el.classList.add('dt2-input');
      kindSelect.el.setAttribute('aria-label', zh ? '课节类型' : 'Lesson type');
      kindSelect.el.setAttribute('data-field', 'kind');

      const numRow = createDiv({ className: 'dsh-grind-route-edit-nums' }, doc);
      row.appendChild(numRow);
      const numberField = (field: 'day' | 'minutes', label: string, min: number): HTMLInputElement => {
        const parentLabel = numRow.appendChild(createEl('label', { text: label }, doc));
        const input = parentLabel.appendChild(createEl('input', {
          className: 'dt2-input', attrs: { type: 'number', min: String(min), 'data-field': field },
        }, doc));
        input.value = String(draftLesson[field]);
        return input;
      };
      const dayInput = numberField('day', zh ? '第几天' : 'Day', 1);
      const minInput = numberField('minutes', zh ? '分钟' : 'Minutes', 5);
      minInput.max = '90';
      scope.registerDomEvent(dayInput, 'change', () => {
        draftLesson.day = Math.max(1, Math.round(Number(dayInput.value) || 1));
      });
      scope.registerDomEvent(minInput, 'change', () => {
        draftLesson.minutes = Math.round(Number(minInput.value) || 5);
      });
      scope.registerDomEvent(titleInput.el, 'input', () => {
        draftLesson.title = titleInput.getValue();
      });
      scope.registerDomEvent(kindSelect.el, 'change', () => {
        draftLesson.kind = kindSelect.getValue() === 'test' ? 'test' : 'lesson';
      });

      const goalLabel = zh ? '学习目标' : 'Learning goal';
      const goalInput = ctx.controls.text(fields, scope, { value: draftLesson.goal, placeholder: goalLabel, ariaLabel: goalLabel });
      goalInput.el.classList.add('dt2-input', 'dt2-edit-goal');
      goalInput.el.setAttribute('data-field', 'goal');
      scope.registerDomEvent(goalInput.el, 'input', () => {
        draftLesson.goal = goalInput.getValue();
      });
      const pointsLabel = zh ? '知识点（每行一个）' : 'Points (one per line)';
      const pointsArea = ctx.controls.textarea(fields, scope, { value: draftLesson.points.join('\n'), placeholder: pointsLabel, ariaLabel: pointsLabel });
      pointsArea.el.classList.add('dt2-input');
      pointsArea.el.setAttribute('data-field', 'points');
      scope.registerDomEvent(pointsArea.el, 'input', () => {
        draftLesson.points = pointsArea
          .getValue()
          .split('\n')
          .map((p) => p.trim())
          .filter(Boolean);
      });

      const rowActions = createDiv({ className: 'dsh-grind-route-edit-actions dt2-edit-tools dt2-row' }, doc);
      row.appendChild(rowActions);
      const upBtn = ctx.controls.button(rowActions, ctx.component, {
        className: 'dt2-btn',
        text: copy.moveUp,
        disabled: index === 0,
        onClick: () => swap(index, index - 1),
      });
      upBtn.el.setAttribute('data-action', 'move-up');
      const downBtn = ctx.controls.button(rowActions, ctx.component, {
        className: 'dt2-btn',
        text: copy.moveDown,
        disabled: index + 1 === state.draft.length,
        onClick: () => swap(index, index + 1),
      });
      downBtn.el.setAttribute('data-action', 'move-down');
      const removeBtn = ctx.controls.button(rowActions, ctx.component, {
        className: 'dt2-btn',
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

    const editActions = createDiv({ className: 'dsh-grind-route-edit-bar dt2-row' }, doc);
    main.appendChild(editActions);
    const nextTempId = (): string => {
      const used = new Set(state.draft.map((l) => Number(l.id.slice(1)) || 0));
      let n = Math.max(0, ...used) + 1;
      while (used.has(n)) n += 1;
      return `l${n}`;
    };
    const addLessonBtn = ctx.controls.button(editActions, ctx.component, {
      className: 'dt2-btn',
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
      className: 'dt2-btn',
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
      className: 'dt2-btn dt2-btn-accent',
      onClick: () => {
        runUiAction({
          button: saveBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: async () => {
            const cleaned = state.draft.map((l) => ({
              ...l,
              title: l.title.trim() || (zh ? '未命名' : 'Untitled'),
              points: l.points.length ? l.points : [zh ? '要点：待导师上课时补充' : 'Points to be added by the tutor'],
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
      className: 'dt2-btn',
      text: copy.editCancel,
      onClick: () => {
        state.editing = false;
        state.draft = [];
        rerender();
      },
    });
    cancelBtn.el.setAttribute('data-action', 'cancel-edit');
  } else {
    const units = unitsOf(model.lessons);
    const current = state.selectedLessonId ?? model.nextLessonId ?? model.lessons[0]?.id;
    units.forEach((unit, number) => {
      const group = lessonsHost.appendChild(createEl('section', { className: 'dt2-unit dt2-unit-' + number % 4 }, doc));
      const head = group.appendChild(createEl('header', { className: 'dt2-unit-head' }, doc));
      head.append(createEl('b', { text: String(number + 1), attrs: { 'aria-hidden': 'true' } }, doc));
      const label = zh ? `第 ${number + 1} 单元` : `Unit ${number + 1}`;
      head.appendChild(createEl('h2', {}, doc)).append(createLine(doc, unit.name ?? (units.length > 1 ? label : copy.lessons)));
      const stats = head.appendChild(createDiv({ className: 'dt2-unit-side' }, doc));
      const done = unit.lessons.filter((lesson) => lesson.done).length;
      stats.append(createEl('small', { text: `${done}/${unit.lessons.length} · ${copy.minutes(unit.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0))}` }, doc));
      const list = group.appendChild(createEl('ul', { className: 'dt2-unit-list' }, doc));
      unit.lessons.forEach((lesson, offset) => {
        const active = current === lesson.id;
        const row = list.appendChild(createEl('li', {
          className: 'dsh-grind-lesson-row dt2-line' + (active ? ' is-selected' : ''),
          attrs: { 'data-lesson-id': lesson.id, 'data-state': lesson.done ? 'done' : active ? 'now' : 'later' },
        }, doc));
        row.toggleAttribute('data-open', active);
        const toggle = ctx.controls.button(row, scope, {
          text: '', className: 'dsh-grind-lesson-heading dt2-line-open dt2-stop',
          onClick: () => {
            detail.hidden = !detail.hidden;
            row.toggleAttribute('data-open', !detail.hidden);
            toggle.el.setAttribute('aria-expanded', String(!detail.hidden));
          },
        });
        toggle.el.dataset.kind = lesson.kind;
        toggle.el.dataset.state = row.dataset.state;
        toggle.el.setAttribute('aria-expanded', String(active));
        const dot = toggle.el.appendChild(createSpan({ className: 'dt2-line-no dt2-stop-dot' }, doc));
        if (lesson.done || lesson.kind === 'test') dot.append(design.createIcon(doc, lesson.done ? 'check' : 'quiz', 15));
        else dot.append(String(unit.from + offset + 1));
        const name = toggle.el.appendChild(createSpan({ className: 'dt2-line-name' }, doc));
        name.append(createLine(doc, lesson.title));
        const stateLabel = lesson.done ? copy.lessonDone : lesson.taught ? copy.lessonTaught : lesson.started ? copy.lessonStarted : copy.lessonNew;
        const kind = lesson.kind === 'test' ? (zh ? '测试 · ' : 'Test · ') : '';
        name.append(createEl('small', { text: kind + stateLabel }, doc));
        const pips = toggle.el.appendChild(createSpan({ className: 'dt2-pips', attrs: { 'aria-hidden': 'true' } }, doc));
        const detail = row.appendChild(createDiv({ className: 'dt2-lesson' }, doc));
        detail.hidden = !active;
        detail.append(richLine(doc, 'dt2-muted', lesson.goal));
        const points = detail.appendChild(createEl('ul', { className: 'dt2-points' }, doc));
        lesson.points.forEach((point, i) => {
          const mark = lesson.marks[i];
          const result = mark?.missed ? 'missed' : mark?.right ? 'right' : mark?.unfound ? 'unfound' : mark?.heard ? 'heard' : 'new';
          pips.append(createEl('i', { attrs: { 'data-point': result } }, doc));
          const line = points.appendChild(createEl('li', { attrs: { 'data-point': result } }, doc));
          line.append(createEl('i', { className: 'dt2-point-dot' }, doc), createLine(doc, point));
        });
        toggle.el.append(createSpan({ className: 'dt2-line-when', text: copy.day(lesson.day) }, doc),
          createSpan({ className: 'dt2-line-long', text: copy.minutes(lesson.minutes) }, doc), design.createIcon(doc, 'down', 16));
        if (lesson.quiz) {
          detail.append(createDiv({ className: 'dsh-grind-lesson-quiz-meta dt2-muted', text: copy.quizResult(lesson.quiz.correct, lesson.quiz.answered) }, doc));
        }
        if (!model.confirmed) return;
        const goToBoard = (): void => ctx.navigate({ kind: 'whiteboard', courseId: model.courseId, lessonId: lesson.id });
        const actions = detail.appendChild(createDiv({ className: 'dsh-grind-lesson-actions dt2-row' }, doc));
        if (lesson.work) {
          const work = lesson.work;
          const statusText = work.skippedAt ? (zh ? '已跳过' : 'Skipped')
            : isHandedIn(work) ? (zh ? '待批改' : 'Submitted')
              : lastTurn(work)?.review ? (zh ? '已批改' : 'Reviewed')
                : lesson.quiz?.done ? (zh ? '待完成' : 'To do') : (zh ? '小测后解锁' : 'After quiz');
          name.append(createEl('small', { className: 'dsh-grind-work-badge dt2-chip', text: (zh ? '作业 · ' : 'Homework · ') + statusText }, doc));
          ctx.controls.button(actions, scope, {
            className: 'dt2-btn', text: zh ? '去作业' : 'Homework',
            onClick: () => {
              options.onSelectLesson?.(lesson.id);
              void onChanged();
            },
          }).el.dataset.action = 'show-work';
        }
        const openBtn = ctx.controls.button(actions, ctx.component, {
          className: 'dt2-btn',
          text: copy.openLesson,
          onClick: () => {
            runUiAction({
              button: openBtn,
              statusEl: status,
              errorEl: alert,
              signal: ctx.signal,
              action: async () => {
                await ctx.service.openLessonAsync(model.courseId, lesson.id, ctx.signal);
                state.selectedLessonId = lesson.id;
                if (lesson.kind === 'test') {
                  options.onSelectLesson?.(lesson.id);
                  return;
                }
                goToBoard();
              },
              onDone: async () => {
                if (lesson.kind === 'test') await onChanged();
              },
            });
          },
        });
        openBtn.el.setAttribute('data-action', 'open-lesson');

        const quizBtn = ctx.controls.button(actions, ctx.component, {
          className: 'dt2-btn',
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
                if (!lesson.quiz) await ctx.service.requestQuiz(model.courseId, lesson.id, ctx.signal);
              },
              onDone: onChanged,
            });
          },
        });
        quizBtn.el.setAttribute('data-action', 'show-quiz');

        if (model.confirmed && lesson.kind === 'lesson' && lesson.taught) {
          const reteachBtn = ctx.controls.button(actions, ctx.component, {
            className: 'dt2-btn',
            text: copy.reteach,
            onClick: () => {
              runUiAction({
                button: reteachBtn,
                statusEl: status,
                errorEl: alert,
                signal: ctx.signal,
                action: () => ctx.service.reteachLesson(model.courseId, lesson.id, undefined, ctx.signal, true),
                onDone: goToBoard,
              });
            },
          });
          reteachBtn.el.setAttribute('data-action', 'reteach');
        }

        if (lesson.half?.rest) {
          const restBtn = ctx.controls.button(actions, ctx.component, {
            className: 'dt2-btn',
            text: copy.renewRest,
            onClick: () => {
              runUiAction({
                button: restBtn,
                statusEl: status,
                errorEl: alert,
                signal: ctx.signal,
                action: () => ctx.service.renewLessonRest(model.courseId, lesson.id, ctx.signal, true),
                onDone: goToBoard,
              });
            },
          });
          restBtn.el.setAttribute('data-action', 'renew-rest');
          const keepBtn = ctx.controls.button(actions, ctx.component, {
            className: 'dt2-btn',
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
            className: 'dt2-btn',
            text: copy.checkPauses,
            onClick: () => {
              runUiAction({
                button: checkBtn,
                statusEl: status,
                errorEl: alert,
                signal: ctx.signal,
                action: async () => {
                  await ctx.service.requestCheck(model.courseId, lesson.id, ctx.signal);
                  options.onSelectLesson?.(lesson.id);
                },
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
          const pointsHost = createDiv({ className: 'dsh-grind-makeup-points dt2-row' }, doc);
          detail.appendChild(pointsHost);
          for (const { i } of weakPoints) {
            const pointLabel = lesson.points[i] ?? `point ${i + 1}`;
            const mendBtn = ctx.controls.button(pointsHost, ctx.component, {
              className: 'dt2-btn',
              text: '',
              onClick: () => {
                runUiAction({
                  button: mendBtn,
                  statusEl: status,
                  errorEl: alert,
                  signal: ctx.signal,
                  action: () => ctx.service.makeupPoint(model.courseId, lesson.id, i + 1, undefined, ctx.signal, true),
                  onDone: goToBoard,
                });
              },
            });
            mendBtn.el.append(createLine(doc, copy.makeup + ' · ' + pointLabel));
            mendBtn.el.setAttribute('data-action', 'makeup-point');
            mendBtn.el.setAttribute('data-point', String(i + 1));
          }
        }
      });
    });
  }

  const bottomBar = body.appendChild(createEl('footer', { className: 'dsh-grind-route-bottom dt2-route-foot' }, doc));
  if (state.editing) bottomBar.append(alert);
  else {
    alert.classList.add('dt2-route-trouble');
    root.append(alert);
  }
  let editHost: HTMLElement = bottomBar;
  if (model.phase === 'draft' && !state.editing) {
    bottomBar.classList.add('dt2-route-foot-draft');
    bottomBar.appendChild(createDiv({ className: 'dt2-muted', text: copy.confirmHint }, doc));
    const actions = bottomBar.appendChild(createDiv({ className: 'dt2-row' }, doc));
    const confirmBtn = ctx.controls.button(actions, scope, {
      text: copy.confirm,
      className: 'dt2-btn dt2-btn-accent',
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
    editHost = actions;
  }
  if (!state.editing && (model.phase === 'draft' || model.phase === 'learning')) {
    const editBtn = ctx.controls.button(editHost, scope, {
      className: 'dt2-btn',
      text: copy.edit,
      onClick: () => {
        state.editing = true;
        state.draft = [];
        rerender();
      },
    });
    editBtn.el.setAttribute('data-action', 'start-edit-route');
  }

  const failed = (): Error => new Error(ctx.service.getLastPromptError(model.courseId)?.message ??
    (zh ? '没有发给导师，写好的内容还在，请再试一次。' : 'Could not reach the tutor. Your text is still here. Please try again.'));
  const changeRow = createDiv({ className: 'dsh-grind-route-ask dt2-row' }, doc);
  bottomBar.appendChild(changeRow);
  const changeInput = ctx.controls.text(changeRow, ctx.component, { value: state.request ?? '', placeholder: copy.askChange, ariaLabel: copy.askChangeSend });
  scope.registerDomEvent(changeInput.el, 'input', () => { state.request = changeInput.getValue(); });
  changeInput.el.classList.add('dt2-input');
  changeInput.el.setAttribute('data-route-ask-input', '1');
  const changeBtn = ctx.controls.button(changeRow, ctx.component, {
    className: 'dt2-btn',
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
          const { prompted } = await ctx.service.requestPlanChange(model.courseId, text, ctx.signal);
          if (!prompted) throw failed();
          if (state.request?.trim() === text) state.request = '';
        },
        onDone: onChanged,
      });
    },
  });
  changeBtn.el.setAttribute('data-action', 'ask-route-change');

  if (model.confirmed) {
    const supRow = createDiv({ className: 'dsh-grind-route-supplement dt2-row' }, doc);
    bottomBar.appendChild(supRow);
    const supInput = ctx.controls.text(supRow, ctx.component, { value: state.supplement ?? '', placeholder: copy.supplementPlaceholder, ariaLabel: copy.supplement });
    scope.registerDomEvent(supInput.el, 'input', () => { state.supplement = supInput.getValue(); });
    supInput.el.classList.add('dt2-input');
    supInput.el.setAttribute('data-supplement-input', '1');
    const supBtn = ctx.controls.button(supRow, ctx.component, {
      className: 'dt2-btn',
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
            const { prompted } = await ctx.service.supplementRoute(model.courseId, text, ctx.signal);
            if (!prompted) throw failed();
            if (state.supplement?.trim() === text) state.supplement = '';
          },
          onDone: onChanged,
        });
      },
    });
    supBtn.el.setAttribute('data-action', 'supplement-route');
  }

  function rerender(): void {
    options.ctx.component.removeChild(scope);
    root.replaceWith(renderRouteSection(options));
  }

  return root;
}

export function isRouteRulesDated(rules: number | undefined): boolean {
  return rules !== undefined && rules < ROUTE_RULES;
}
