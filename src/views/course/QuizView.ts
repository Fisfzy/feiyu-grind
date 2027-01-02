import { Component } from 'obsidian';

import type { CoursePageModel } from '@/core/course/CourseService';
import { hasPicture, pictureLine } from '@/core/model/course/figure';
import { isRight, type Picked, textOf } from '@/core/model/course/picks';
import type { QuizItem } from '@/core/model/course/types';
import { createLine } from '@/views/design/words';
import { createDiv, createEl } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { design, resultPips } from './design';
import { renderMendButton } from './often';
import { renderQuestionCard } from './questionCard';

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
  readonly onOpenChat?: () => void;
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
  const root = createDiv({ className: 'dsh-grind-quiz dt2-quiz dt2-cq', attrs: { 'data-lesson-id': lessonId } }, doc);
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

  const askQuiz = async (): Promise<void> => {
    const { prompted } = await ctx.service.requestQuiz(model.courseId, lessonId, ctx.signal);
    if (!prompted) throw new Error(ctx.service.getLastPromptError(model.courseId)?.message ??
      (zh ? '没能请导师出题，请再试一次。' : 'Could not request a quiz. Please try again.'));
  };
  if (!quiz) {
    root.appendChild(createDiv({ className: 'dsh-grind-empty-note', text: copy.quizNone }, doc));
    const reqBtn = ctx.controls.button(root, ctx.component, {
      text: copy.quizRequest,
      className: 'dt2-btn dt2-btn-accent',
      onClick: () => {
        runUiAction({
          button: reqBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: askQuiz,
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
      className: 'dt2-btn dt2-btn-quiet',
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

  const askDirectly = (entry: QuizItem): Promise<unknown> => {
    options.onOpenChat?.();
    const correct = textOf(entry.options, entry.right);
    const chosen = textOf(entry.options, entry.chosen) || copy.unsure;
    const source = hasPicture(entry) ? ' [' + pictureLine(entry) + ']' : '';
    const prompt = zh
      ? `请直接在对话里讲解这道题，不要调用工具或另出题。题目「${entry.question}」${source}。我选了「${chosen}」，正确答案是「${correct}」。请从关键一步讲起。`
      : `Explain this question directly in chat, starting with the key step. Do not call tools or set another question. "${entry.question}"${source}. I chose "${chosen}". Correct answer "${correct}".`;
    return ctx.controller.ask(model.courseId, prompt, ctx.signal);
  };
  const go = (to: number): void => {
    state.viewIndex = to;
    state.selectedChoice = undefined;
    rerender();
  };
  const hasNext = idx < quiz.items.length - 1;
  renderQuestionCard({
    parent: root, ctx, locale: model.locale, kind: 'quiz', item, answered,
    index: idx, total: quiz.items.length, selected: state.selectedChoice,
    onSelect: (choice) => { state.selectedChoice = choice; },
    onSubmit: async (chosen) => {
      await ctx.controller.answerQuiz(model.courseId, lessonId, quiz.no, [chosen], ctx.signal);
      state.selectedChoice = undefined;
      await onChanged();
    },
    ...(idx > 0 && (answered || quiz.items[idx - 1]?.right !== undefined) && { onBack: () => go(idx - 1) }),
    ...(hasNext && answered && { onNext: () => go(idx + 1) }),
    ...(hasNext && !answered && {
      onSkip: async () => {
        await ctx.service.skipQuiz(model.courseId, lessonId, quiz.no, idx, ctx.signal);
        state.selectedChoice = undefined;
        await onChanged();
      },
    }),
    afterVerdict: (feedback) => {
      if (item.point !== undefined) {
        renderMendButton({
          parent: feedback,
          ctx,
          courseId: model.courseId,
          lessonId,
          point: item.point,
          mark: lesson.marks[item.point - 1],
          locale: model.locale,
        });
      }
      const explain = ctx.controls.button(feedback, scope, {
        className: 'dt2-btn dt2-btn-quiet',
        text: isRight(item.chosen, item.right) ? copy.explainByTutor : (zh ? '直接讲这道错题' : 'Explain this mistake in chat'),
        onClick: () => runUiAction({
          button: explain, statusEl: status, errorEl: alert, signal: ctx.signal, action: () => askDirectly(item),
        }),
      });
      explain.el.dataset.action = 'explain-quiz-item';
    },
  });
  if (quiz.done) {
    const summary = createDiv({
      className: 'dsh-grind-quiz-summary dt2-cq-result',
      attrs: { 'data-quiz-summary': `${quiz.correct}/${quiz.items.length}` },
    }, doc);
    root.prepend(summary);
    const header = summary.appendChild(createEl('header', {}, doc));
    const face = design.createTutorFace(doc, { size: 56 });
    if (face) header.append(face);
    header.append(createEl('h2', { text: copy.quizResult(quiz.correct, quiz.items.length) }, doc),
      resultPips(doc, quiz.items.map((entry) => isRight(entry.chosen, entry.right))));
    const actions = header.appendChild(createDiv({ className: 'dt2-row' }, doc));
    const retakeBtn = ctx.controls.button(actions, ctx.component, {
      className: 'dt2-btn',
      text: copy.retakeQuiz,
      onClick: () => {
        runUiAction({
          button: retakeBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: askQuiz,
          onDone: onChanged,
        });
      },
    });
    retakeBtn.el.setAttribute('data-action', 'retake-quiz');

    if (quiz.correct === 0) {
      const first = quiz.items.find(q => q.chosen != null) ?? quiz.items[0]!;
      const hint = zh ? '先讲清一道错题' : 'Start with one missed question';
      const help = ctx.controls.button(actions, scope, {
        text: hint, className: 'dt2-btn dt2-btn-accent',
        onClick: () => runUiAction({ button: help, statusEl: status, errorEl: alert, signal: ctx.signal, action: () => askDirectly(first) }),
      });
      help.el.setAttribute('data-action', 'quiz-try-one');
    }
    const following = model.lessons[model.lessons.indexOf(lesson) + 1];
    const nextId = model.nextLessonId && model.nextLessonId !== lessonId ? model.nextLessonId : following?.id;
    if (nextId) {
      const nextLesson = model.lessons.find((l) => l.id === nextId);
      const nextLessonBtn = ctx.controls.button(actions, ctx.component, {
        text: '',
        className: quiz.correct * 2 >= quiz.items.length && !lesson.work ? 'dt2-btn dt2-btn-accent' : 'dt2-btn',
        onClick: () => {
          runUiAction({
            button: nextLessonBtn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: async () => {
              await ctx.service.openLessonAsync(model.courseId, nextId, ctx.signal);
              state.lessonId = undefined;
              options.onLessonChange?.(nextId);
              if (nextLesson?.kind === 'test') {
                if (options.onLessonChange) await onChanged();
                else ctx.navigate({ kind: 'course', courseId: model.courseId, lessonId: nextId });
              } else {
                ctx.navigate({ kind: 'whiteboard', courseId: model.courseId, lessonId: nextId });
              }
            },
          });
        },
      });
      nextLessonBtn.el.append(createLine(doc, `${copy.nextLesson}: ${nextLesson?.title ?? nextId}`));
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
