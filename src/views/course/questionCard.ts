import { toGrindError } from '@/contracts/errors';
import { isPartly, isRight, type Picked, picks, textOf, togglePick } from '@/core/model/course/picks';
import type { QuizItem } from '@/core/model/course/types';
import { createLine } from '@/views/design/words';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { makeAlert } from './context';
import { choiceLabel, design, progressDots, richLine } from './design';
import { renderQuestionFigure } from './QuestionFigure';
import { courseUi } from './text';

type CardContext = Pick<CourseViewContext, 'controls' | 'component' | 'i18n' | 'signal'>;
interface QuestionCardOptions {
  parent: HTMLElement;
  ctx: CardContext;
  locale: 'zh' | 'en';
  kind: 'quiz' | 'recall';
  item: QuizItem;
  index: number;
  total: number;
  answered: boolean;
  selected: Picked | null | undefined;
  onSelect: (choice: Picked | null) => void;
  onSubmit: (choice: Picked | null) => Promise<void>;
  onNext?: () => void;
  onBack?: () => void;
  onSkip?: () => Promise<void>;
  from?: HTMLElement;
  afterVerdict?: (feedback: HTMLElement) => void;
}

function bindChoiceKeys(ctx: CardContext, card: HTMLElement, buttons: HTMLButtonElement[]): void {
  const doc = card.ownerDocument;
  ctx.component.registerDomEvent(doc, 'keydown', (event) => {
    if (ctx.signal.aborted || event.defaultPrevented || event.isComposing || event.repeat ||
        event.ctrlKey || event.altKey || event.metaKey || !/^[1-9a-z]$/i.test(event.key)) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('textarea, input, select, [contenteditable], [role="textbox"]')) return;
    // Do not claim shortcuts from another Obsidian pane or an open dialog.
    if (event.target === doc || target === doc.body) {
      if (doc.querySelectorAll('.dt2-quiz-card[data-answered="false"]').length > 1) return;
    } else if (!target || !card.closest('.dt2-course')?.contains(target)) return;
    const index = /[1-9]/.test(event.key) ? Number(event.key) - 1 : event.key.toUpperCase().charCodeAt(0) - 65;
    const button = buttons[index];
    if (!button || button.disabled) return;
    event.preventDefault();
    event.stopPropagation();
    button.click();
  });
}

export function renderQuestionCard(options: QuestionCardOptions): HTMLElement {
  const { parent, ctx, item, index, total, answered, locale, kind, onNext, onBack, onSkip } = options;
  const { controls, component } = ctx;
  const doc = parent.ownerDocument;
  const zh = locale === 'zh';
  const copy = courseUi(locale);
  const recall = kind === 'recall';
  const prefix = recall ? 'dsh-grind-review' : 'dsh-grind-quiz';
  const card = parent.appendChild(createDiv({
    className: prefix + '-card dt2-quiz-card',
    attrs: { 'data-question-index': String(index), 'data-answered': String(answered) },
  }, doc));
  const top = card.appendChild(createDiv({ className: 'dt2-grill-top' }, doc));
  const counter = recall ? (zh ? `第 ${index + 1} / ${total} 张` : `Card ${index + 1} of ${total}`) : copy.counter(index + 1, total);
  top.append(progressDots(doc, index, total), createSpan({ className: prefix + '-progress', text: counter }, doc));
  if (options.from) top.append(options.from);

  const error = makeAlert(card, doc);
  let busy = false;
  const run = async (action: () => Promise<void>): Promise<void> => {
    if (busy || ctx.signal.aborted) return;
    busy = true;
    error.textContent = '';
    const buttons = card.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    for (const button of buttons) button.disabled = true;
    try {
      await action();
    } catch (cause) {
      if (!ctx.signal.aborted) error.textContent = toGrindError(cause).message;
    } finally {
      busy = false;
      for (const button of buttons) button.disabled = false;
    }
  };
  if (onBack || onSkip || (!recall && onNext)) {
    const nav = top.appendChild(createDiv({ className: 'dsh-grind-quiz-nav dt2-quiz-steps' }, doc));
    const step = (id: string, label: string, click: () => void, back = false): void => {
      const btn = controls.button(nav, component, { className: 'dt2-btn dt2-btn-quiet', text: label, onClick: click });
      btn.el.dataset.action = id;
      if (back) btn.el.prepend(design.createIcon(doc, 'back', 16));
      else btn.el.append(design.createIcon(doc, 'forward', 16));
    };
    if (onBack) step('quiz-prev', copy.prevQuestion, onBack, true);
    if (answered && onNext) step('quiz-forward', copy.nextQuestion, onNext);
    if (!answered && onSkip) step('quiz-skip', zh ? '跳过' : 'Skip for now', () => void run(onSkip));
  }
  const question = card.appendChild(createEl('h2', { className: prefix + '-question dt2-grill-q' }, doc));
  question.append(createLine(doc, item.question, true));
  if (item.multi) card.append(createDiv({ className: 'dt2-muted', text: zh ? '多选题，全部选对才算正确' : 'Select all correct answers.' }, doc));
  renderQuestionFigure(card, item, answered, component, ctx.i18n, locale);

  const choices = card.appendChild(createDiv({
    className: (recall ? prefix + '-choices' : prefix + '-options dt2-quiz-options') + ' dt2-grill-options',
  }, doc));
  let selected = answered ? item.chosen : options.selected;
  let unsure: HTMLButtonElement | undefined;
  const buttons: HTMLButtonElement[] = [];
  const paint = (): void => {
    buttons.forEach((button, i) => {
      const checked = picks(selected, i);
      button.classList.toggle('is-selected', checked && !answered);
      button.setAttribute(item.multi ? 'aria-checked' : 'aria-pressed', String(checked));
    });
    unsure?.classList.toggle('is-selected', selected === null);
    unsure?.setAttribute('aria-pressed', String(selected === null));
  };
  const select = (value: Picked | null): void => {
    if (answered || busy) return;
    selected = value;
    options.onSelect(value);
    error.textContent = '';
    paint();
  };
  item.options.forEach((text, i) => {
    const button = controls.button(choices, component, {
      text: '',
      className: (recall ? prefix + '-choice' : prefix + '-option') + ' dt2-choice',
      disabled: answered,
      onClick: () => select(item.multi ? togglePick(selected, i) : i),
    }).el;
    choiceLabel(button, i, text);
    button.setAttribute('data-' + kind + '-option', String(i));
    if (item.multi) button.setAttribute('role', 'checkbox');
    if (answered) {
      const right = picks(item.right, i);
      const chosen = picks(item.chosen, i);
      const wrong = !right && chosen && item.right !== undefined;
      button.dataset.mark = right ? 'right' : wrong ? 'wrong' : 'rest';
      button.classList.toggle('is-chosen', chosen);
      button.classList.toggle('is-right', right);
      button.classList.toggle('dt2-choice-right', right);
      button.classList.toggle('dt2-choice-wrong', wrong);
    } else {
      const letter = String.fromCharCode(65 + i);
      button.setAttribute('aria-keyshortcuts', i < 9 ? `${i + 1} ${letter}` : letter);
    }
    buttons.push(button);
  });

  if (!answered) {
    const foot = card.appendChild(createDiv({ className: prefix + '-actions dt2-grill-foot' }, doc));
    unsure = controls.button(foot, component, {
      text: copy.unsure, className: prefix + '-unsure dt2-btn dt2-btn-quiet',
      onClick: () => {
        select(null);
        if (recall) void run(() => options.onSubmit(null));
      },
    }).el;
    if (recall) unsure.dataset.action = 'recall-unsure';
    else unsure.dataset.quizChoice = 'unsure';
    controls.button(foot, component, {
      className: 'dt2-btn dt2-btn-accent',
      text: item.multi ? (zh ? '确定' : 'Confirm') : copy.submitQuiz,
      onClick: () => {
        const choice = selected;
        if (choice === undefined || (Array.isArray(choice) && !choice.length)) {
          error.textContent = zh ? '请先选择答案' : 'Choose an answer first.';
          return;
        }
        void run(() => options.onSubmit(choice));
      },
    }).el.dataset.action = 'submit-' + kind;
    bindChoiceKeys(ctx, card, buttons);
  } else {
    const correct = isRight(item.chosen, item.right);
    const recorded = item.right === undefined;
    const verdict = recorded ? (zh ? '已记录' : 'Recorded') : correct ? copy.correct
      : isPartly(item.chosen, item.right) ? (zh ? '没选全' : 'Some correct options are missing')
      : item.chosen == null ? copy.unsureResult : copy.wrong;
    const result = card.appendChild(createDiv({
      className: (recall ? prefix + '-result' : prefix + '-verdict') + ' dt2-verdict',
      attrs: { 'data-verdict': correct ? 'right' : 'missed', 'data-right': String(correct), role: 'status' },
    }, doc));
    if (recall) result.dataset.result = recorded ? 'recorded' : String(correct);
    const face = design.createTutorFace(doc, { size: 34 });
    if (face) result.append(face);
    const feedback = result.appendChild(createDiv({}, doc));
    feedback.append(createDiv({ className: 'dt2-verdict-title' + (recall ? ' dsh-grind-review-verdict' : ''), text: verdict }, doc));
    if (!recorded) {
      feedback.append(richLine(doc, prefix + (recall ? '-right-answer' : '-right'), `${copy.rightAnswer}: ${textOf(item.options, item.right)}`, true));
    }
    if (item.why) feedback.append(richLine(doc, prefix + '-why', `${copy.explanation}: ${item.why}`, true));
    if (item.astray) feedback.append(createDiv({ className: 'dt2-muted', text: zh ? '解析中的字母按原选项顺序排列。' : 'Explanation letters follow the original option order.' }, doc));
    options.afterVerdict?.(feedback);
    if (onNext) {
      controls.button(result, component, {
        text: recall ? (zh ? '下一张' : 'Next card') : copy.nextQuestion,
        className: 'dt2-btn dt2-btn-accent' + (recall ? ' dsh-grind-review-next' : ''), onClick: onNext,
      }).el.dataset.action = recall ? 'next-recall-card' : 'quiz-next';
    }
  }
  paint();
  card.append(error);
  return card;
}
