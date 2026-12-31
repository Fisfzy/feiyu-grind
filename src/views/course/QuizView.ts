import { mountQuestionFigure } from '@/circuit/question';
import type { CoursePageModel } from '@/core/course/CourseService';
import { createDiv } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';

export interface QuizSectionState {
  viewIndex: number | undefined;
  quizNo: number | undefined;
  lessonId: string | undefined;
  selectedChoice: number | null | undefined;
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
  const { parent, model, lessonId, ctx, state, onChanged } = options;
  const copy = copyFor(ctx, model.locale);
  const doc = parent.ownerDocument;
  const lesson = model.lessons.find((l) => l.id === lessonId);
  const root = createDiv({ className: 'dsh-grind-quiz', attrs: { 'data-lesson-id': lessonId, 'data-quiz-no': String(lesson?.quiz?.no ?? 0) } }, doc);
  parent.appendChild(root);
  if (!lesson) return root;

  const status = makeStatus(root, doc);
  const alert = makeAlert(root, doc);
  const quiz = lesson.quiz;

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
  if (item.circuit || item.lab) {
    const figureHost = createDiv({ className: 'dsh-grind-quiz-figure', attrs: { 'data-question-figure': item.circuit ? 'circuit' : 'lab' } }, doc);
    card.appendChild(figureHost);
    const figure = mountQuestionFigure(figureHost, {
      ...(item.circuit ? { circuit: item.circuit } : {}),
      ...(item.lab ? { lab: item.lab } : {}),
      answered,
      zh: model.locale !== 'en',
    });
    ctx.component.register(() => figure.destroy());
  }

  const optionButtons: { el: HTMLButtonElement; setCta: (cta: boolean) => void }[] = [];
  const optionsHost = createDiv({ className: 'dsh-grind-quiz-options' }, doc);
  card.appendChild(optionsHost);
  item.options.forEach((optionLabel, optionIndex) => {
    const isRight = answered && item.right === optionIndex;
    const isChosen = item.chosen === optionIndex;
    const btn = ctx.controls.button(optionsHost, ctx.component, {
      text: optionLabel,
      className: `dsh-grind-quiz-option${isRight ? ' is-right' : ''}${isChosen ? ' is-chosen' : ''}${!answered && state.selectedChoice === optionIndex ? ' is-selected' : ''}`,
      disabled: answered,
      onClick: () => {
        if (answered || state.selectedChoice === optionIndex) return;
        state.selectedChoice = optionIndex;
        for (const b of optionButtons) b.el.classList.remove('is-selected');
        for (const b of unsureButtons) b.el.classList.remove('is-selected');
        btn.el.classList.add('is-selected');
      },
    });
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
        for (const b of optionButtons) b.el.classList.remove('is-selected');
        unsureBtn.el.classList.add('is-selected');
      },
    });
    unsureBtn.el.setAttribute('data-quiz-choice', 'unsure');
    unsureButtons.push(unsureBtn);

    const submitBtn = ctx.controls.button(card, ctx.component, {
      text: copy.submitQuiz,
      cta: true,
      onClick: () => {
        if (state.selectedChoice === undefined) {
          alert.textContent = copy.unsure;
          return;
        }
        const chosen = state.selectedChoice;
        runUiAction({
          button: submitBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: async () => {
            await ctx.controller.answerQuiz(model.courseId, lessonId, quiz.no, [chosen], ctx.signal);
            state.selectedChoice = undefined;
          },
          onDone: onChanged,
        });
      },
    });
    submitBtn.el.setAttribute('data-action', 'submit-quiz');
  } else {
    const verdict = item.chosen === item.right ? copy.correct : item.chosen === null || item.chosen === undefined ? copy.unsureResult : copy.wrong;
    card.appendChild(createDiv({ className: 'dsh-grind-quiz-verdict', text: verdict, attrs: { 'data-verdict': item.chosen === item.right ? 'right' : 'missed' } }, doc));
    if (item.right !== undefined) {
      card.appendChild(createDiv({ className: 'dsh-grind-quiz-right', text: `${copy.rightAnswer}: ${item.options[item.right] ?? ''}` }, doc));
    }
    if (item.why !== undefined) {
      card.appendChild(createDiv({ className: 'dsh-grind-quiz-why', text: `${copy.explanation}: ${item.why}` }, doc));
    }
    if (item.astray) {
      card.appendChild(createDiv({ className: 'dsh-grind-muted', text: 'Explanation letters follow the original option order.' }, doc));
    }
    const explainBtn = ctx.controls.button(card, ctx.component, {
      text: copy.explainByTutor,
      onClick: () => {
        const rightText = item.right !== undefined ? item.options[item.right] ?? '' : '';
        const chosenText = item.chosen != null ? (item.options[item.chosen] ?? '') : copy.unsure;
        const promptText =
          model.locale === 'zh'
            ? `小测第 ${quiz.no} 份里的这道题「${item.question}」我选了「${chosenText}」，正确答案是「${rightText}」。请一步步给我讲明白，再出一道类似的让我自己做。`
            : `For this quiz question "${item.question}" I chose "${chosenText}" (right answer: "${rightText}"). Please walk me through it and give me one fresh similar question to try myself.`;
        runUiAction({
          button: explainBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => ctx.controller.ask(model.courseId, promptText, ctx.signal),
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

    if (model.nextLessonId && model.nextLessonId !== lessonId) {
      const nextId = model.nextLessonId;
      const nextLesson = model.lessons.find((l) => l.id === nextId);
      const nextLessonBtn = ctx.controls.button(root, ctx.component, {
        text: `${copy.nextLesson}: ${nextLesson?.title ?? nextId}`,
        cta: true,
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
    root.remove();
    if (host) renderQuizSection({ ...options, parent: host });
  }

  return root;
}
