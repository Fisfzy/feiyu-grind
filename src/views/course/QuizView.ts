import { Component } from 'obsidian';

import type { CoursePageModel } from '@/core/course/CourseService';
import { hasPicture, pictureLine } from '@/core/model/course/figure';
import { isPartly, isRight, type Picked, picks, textOf, togglePick } from '@/core/model/course/picks';
import type { QuizItem } from '@/core/model/course/types';
import { createDiv } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { renderQuestionFigure } from './QuestionFigure';

export interface QuizSectionState {
  viewIndex: number | undefined;
  quizNo: number | undefined;
  earlierFor?: number | undefined;
  lessonId: string | undefined;
  selectedChoice: Picked | null | undefined;
}

export function createQuizSectionState(): QuizSectionState {
  return { viewIndex: undefined, quizNo: undefined, lessonId: undefined, selectedChoice: undefined };
}

export interface QuizSectionOptions {
  readonly parent: HTMLElement;
  readonly model: CoursePageModel;
  readonly lessonId: string;
  readonly ctx: CourseViewContext;
  readonly state: QuizSectionState;
  readonly onChanged: () => Promise<void> | void;
  readonly onLessonChange?: (lessonId: string) => void;
}

export function renderQuizSection(options: QuizSectionOptions): HTMLElement {
  const { parent, model, lessonId, state, onChanged } = options;
  const scope = options.ctx.component.addChild(new Component());
  const ctx = { ...options.ctx, component: scope };
  const zh = model.locale === 'zh';
  const copy = copyFor(ctx, model.locale);
  const doc = parent.ownerDocument;
  const lesson = model.lessons.find((l) => l.id === lessonId);
  const root = createDiv({ className: 'dsh-grind-quiz', attrs: { 'data-lesson-id': lessonId } }, doc);
  parent.appendChild(root);
  if (!lesson) return root;

  const status = makeStatus(root, doc);
  const alert = makeAlert(root, doc);
  // A targeted check can arrive while the lesson quiz is still in progress.
  const latest = lesson.check && (!lesson.quiz || lesson.check.no > lesson.quiz.no) ? lesson.check : lesson.quiz;
  const earlier = latest === lesson.check ? lesson.quiz : lesson.check;
  if (state.lessonId !== lessonId || state.earlierFor !== latest?.no) state.earlierFor = undefined;
  const quiz = state.earlierFor !== undefined && earlier ? earlier : latest;
  root.setAttribute('data-quiz-no', String(quiz?.no ?? 0));

  if (!quiz) {
    root.appendChild(createDiv({ className: 'dsh-grind-empty-note', text: copy.quizNone }, doc));
    const reqBtn = ctx.controls.button(root, ctx.component, {
      text: copy.quizRequest,
      cta: true,
      onClick: () => {
        runUiAction({
          button: reqBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => ctx.service.requestQuiz(model.courseId, lessonId, ctx.signal),
          onDone: onChanged,
        });
      },
    });
    reqBtn.el.setAttribute('data-action', 'request-quiz');
    return root;
  }

  root.appendChild(createDiv({ className: 'dsh-grind-quiz-progress', text: `${copy.quizTab} #${quiz.no} · ${quiz.answered}/${quiz.items.length}` }, doc));
  if (earlier && latest) {
    const other = quiz === earlier ? latest : earlier;
    const switchQuiz = ctx.controls.button(root, scope, {
      text: (other === lesson.check ? copy.checkPauses : copy.quizTab) + ' #' + other.no,
      onClick: () => {
        state.earlierFor = other === earlier ? latest.no : undefined;
        rerender();
      },
    });
    switchQuiz.el.setAttribute('data-action', 'switch-quiz');
  }

  if (state.quizNo !== quiz.no || state.lessonId !== lessonId || state.viewIndex === undefined) {
    state.quizNo = quiz.no;
    state.lessonId = lessonId;
    state.viewIndex = quiz.answered < quiz.items.length ? quiz.answered : 0;
    state.selectedChoice = undefined;
  }
  const idx = Math.min(Math.max(0, state.viewIndex), Math.max(0, quiz.items.length - 1));
  state.viewIndex = idx;
  const item = quiz.items[idx];
  if (!item) return root;
  const answered = item.right !== undefined || idx < quiz.answered;

  const card = createDiv({ className: 'dsh-grind-quiz-card', attrs: { 'data-question-index': String(idx), 'data-answered': String(answered) } }, doc);
  root.appendChild(card);
  card.appendChild(createDiv({ className: 'dsh-grind-quiz-question', text: item.question }, doc));
  renderQuestionFigure(card, item, answered, scope, ctx.i18n, model.locale);
  if (item.multi) card.appendChild(createDiv({ className: 'dsh-grind-muted', text: zh ? '多选题，全部选对才算正确' : 'Select all correct answers.' }, doc));

  const askDirectly = (entry: QuizItem): Promise<unknown> => {
    const correct = textOf(entry.options, entry.right);
    const chosen = textOf(entry.options, entry.chosen) || copy.unsure;
    const source = hasPicture(entry) ? ' [' + pictureLine(entry) + ']' : '';
    const prompt = zh
      ? `请直接在对话里讲解这道题，不要调用工具或另出题。题目「${entry.question}」${source}。我选了「${chosen}」，正确答案是「${correct}」。请从关键一步讲起。`
      : `Explain this question directly in chat, starting with the key step. Do not call tools or set another question. "${entry.question}"${source}. I chose "${chosen}". Correct answer "${correct}".`;
    return ctx.controller.ask(model.courseId, prompt, ctx.signal);
  };
  const optionButtons: { el: HTMLButtonElement; setCta: (cta: boolean) => void }[] = [];
  const optionsHost = createDiv({ className: 'dsh-grind-quiz-options' }, doc);
  card.appendChild(optionsHost);
  item.options.forEach((optionLabel, optionIndex) => {
    const correct = answered && picks(item.right, optionIndex);
    const isChosen = picks(item.chosen, optionIndex);
    const selected = !answered && picks(state.selectedChoice, optionIndex);
    const btn = ctx.controls.button(optionsHost, ctx.component, {
      text: optionLabel,
      className: `dsh-grind-quiz-option${correct ? ' is-right' : ''}${isChosen ? ' is-chosen' : ''}${selected ? ' is-selected' : ''}`,
      disabled: answered,
      onClick: () => {
        if (answered) return;
        state.selectedChoice = item.multi ? togglePick(state.selectedChoice, optionIndex) : optionIndex;
        optionButtons.forEach((b, i) => {
          const checked = picks(state.selectedChoice, i);
          b.el.classList.toggle('is-selected', checked);
          b.el.setAttribute(item.multi ? 'aria-checked' : 'aria-pressed', String(checked));
          if (item.multi) b.el.textContent = (checked ? '☑ ' : '☐ ') + item.options[i];
        });
        for (const b of unsureButtons) b.el.classList.remove('is-selected');
        alert.textContent = '';
      },
    });
    if (item.multi) {
      btn.el.setAttribute('role', 'checkbox');
      btn.el.textContent = (isChosen || selected ? '☑ ' : '☐ ') + optionLabel;
    }
    btn.el.setAttribute(item.multi ? 'aria-checked' : 'aria-pressed', String(isChosen || selected));
    btn.el.setAttribute('data-quiz-option', String(optionIndex));
    optionButtons.push(btn);
  });

  const unsureButtons: { el: HTMLButtonElement }[] = [];
  if (!answered) {
    const unsureBtn = ctx.controls.button(optionsHost, ctx.component, {
      text: copy.unsure,
      className: 'dsh-grind-quiz-unsure',
      onClick: () => {
        state.selectedChoice = null;
        optionButtons.forEach((b, i) => {
          b.el.classList.remove('is-selected');
          b.el.setAttribute(item.multi ? 'aria-checked' : 'aria-pressed', 'false');
          if (item.multi) b.el.textContent = '☐ ' + item.options[i];
        });
        unsureBtn.el.classList.add('is-selected');
      },
    });
    unsureBtn.el.setAttribute('data-quiz-choice', 'unsure');
    unsureButtons.push(unsureBtn);

    const submitBtn = ctx.controls.button(card, ctx.component, {
      text: item.multi ? (zh ? '确定' : 'Confirm') : copy.submitQuiz,
      cta: true,
      onClick: () => {
        if (state.selectedChoice === undefined || (Array.isArray(state.selectedChoice) && !state.selectedChoice.length)) {
          alert.textContent = zh ? '请先选择答案' : 'Choose an answer first.';
          return;
        }
        const chosen = state.selectedChoice;
        runUiAction({
          button: submitBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: async () => {
            if (item.multi) await ctx.service.answerQuiz(model.courseId, lessonId, quiz.no, [chosen], ctx.signal, idx);
            else await ctx.controller.answerQuiz(model.courseId, lessonId, quiz.no, [typeof chosen === 'number' ? chosen : null], ctx.signal);
            state.selectedChoice = undefined;
          },
          onDone: onChanged,
        });
      },
    });
    submitBtn.el.setAttribute('data-action', 'submit-quiz');
  } else {
    const correct = isRight(item.chosen, item.right);
    const verdict = correct ? copy.correct : isPartly(item.chosen, item.right) ? (zh ? '没选全' : 'Some correct options are missing') : item.chosen === null || item.chosen === undefined ? copy.unsureResult : copy.wrong;
    card.appendChild(createDiv({ className: 'dsh-grind-quiz-verdict', text: verdict, attrs: { 'data-verdict': correct ? 'right' : 'missed' } }, doc));
    if (item.right !== undefined) {
      card.appendChild(createDiv({ className: 'dsh-grind-quiz-right', text: `${copy.rightAnswer}: ${textOf(item.options, item.right)}` }, doc));
    }
    if (item.why !== undefined) {
      card.appendChild(createDiv({ className: 'dsh-grind-quiz-why', text: `${copy.explanation}: ${item.why}` }, doc));
    }
    if (item.astray) {
      card.appendChild(createDiv({ className: 'dsh-grind-muted', text: 'Explanation letters follow the original option order.' }, doc));
    }
    const explainBtn = ctx.controls.button(card, ctx.component, {
      text: correct ? copy.explainByTutor : (zh ? '直接讲这道错题' : 'Explain this mistake in chat'),
      onClick: () => {
        runUiAction({
          button: explainBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => askDirectly(item),
        });
      },
    });
    explainBtn.el.setAttribute('data-action', 'explain-quiz-item');
  }

  const navRow = createDiv({ className: 'dsh-grind-quiz-nav' }, doc);
  card.appendChild(navRow);
  if (idx > 0 && (answered || quiz.items[idx - 1]!.right !== undefined)) {
    const prevBtn = ctx.controls.button(navRow, ctx.component, {
      text: copy.prevQuestion,
      onClick: () => {
        state.viewIndex = idx - 1;
        state.selectedChoice = undefined;
        rerender();
      },
    });
    prevBtn.el.setAttribute('data-action', 'quiz-prev');
  }
  if (!answered && idx < quiz.items.length - 1) {
    const skip = ctx.controls.button(navRow, scope, {
      text: zh ? '跳过' : 'Skip for now',
      onClick: () => runUiAction({
        button: skip, statusEl: status, errorEl: alert, signal: ctx.signal,
        action: async () => {
          state.selectedChoice = undefined;
          await ctx.service.skipQuiz(model.courseId, lessonId, quiz.no, idx, ctx.signal);
        },
        onDone: onChanged,
      }),
    });
    skip.el.setAttribute('data-action', 'quiz-skip');
  }
  if (idx < quiz.items.length - 1 && answered) {
    const nextBtn = ctx.controls.button(navRow, ctx.component, {
      text: copy.nextQuestion,
      cta: true,
      onClick: () => {
        state.viewIndex = idx + 1;
        state.selectedChoice = undefined;
        rerender();
      },
    });
    nextBtn.el.setAttribute('data-action', 'quiz-next');
  }

  if (quiz.done) {
    const summary = createDiv({ className: 'dsh-grind-quiz-summary', text: copy.quizResult(quiz.correct, quiz.items.length), attrs: { 'data-quiz-summary': `${quiz.correct}/${quiz.items.length}` } }, doc);
    root.appendChild(summary);
    const retakeBtn = ctx.controls.button(root, ctx.component, {
      text: copy.retakeQuiz,
      onClick: () => {
        runUiAction({
          button: retakeBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => ctx.service.requestQuiz(model.courseId, lessonId, ctx.signal),
          onDone: onChanged,
        });
      },
    });
    retakeBtn.el.setAttribute('data-action', 'retake-quiz');

    if (quiz.correct === 0) {
      const first = quiz.items.find(q => q.chosen != null) ?? quiz.items[0]!;
      const hint = zh ? '先讲清一道错题' : 'Start with one missed question';
      const help = ctx.controls.button(root, scope, {
        text: hint, cta: true,
        onClick: () => runUiAction({ button: help, statusEl: status, errorEl: alert, signal: ctx.signal, action: () => askDirectly(first) }),
      });
      help.el.setAttribute('data-action', 'quiz-try-one');
    } else if (model.nextLessonId && model.nextLessonId !== lessonId) {
      const nextId = model.nextLessonId;
      const nextLesson = model.lessons.find((l) => l.id === nextId);
      const nextLessonBtn = ctx.controls.button(root, ctx.component, {
        text: `${copy.nextLesson}: ${nextLesson?.title ?? nextId}`,
        cta: quiz.correct * 2 >= quiz.items.length && !lesson.work,
        onClick: () => {
          runUiAction({
            button: nextLessonBtn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: async () => {
              await ctx.controller.openLesson(model.courseId, nextId, ctx.signal);
              state.lessonId = undefined;
              options.onLessonChange?.(nextId);
              ctx.navigate({ kind: 'whiteboard', courseId: model.courseId, lessonId: nextId });
            },
          });
        },
      });
      nextLessonBtn.el.setAttribute('data-action', 'quiz-next-lesson');
    }
  }

  function rerender(): void {
    const host = root.parentElement;
    options.ctx.component.removeChild(scope);
    if (host) root.replaceWith(renderQuizSection({ ...options, parent: host }));
  }

  return root;
}
