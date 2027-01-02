import { Component } from 'obsidian';

import type { CoursePageModel } from '@/core/course/CourseService';
import type { IntakeBatchView, IntakeQuestionView } from '@/core/course/intake';
import { basicBatchOf } from '@/core/course/intake';
import { skipped, unasked } from '@/core/model/course/level';
import { saysSprint } from '@/core/model/course/sprint';
import { createLine } from '@/views/design/words';
import { courseTitle } from '@/views/home/title';
import { createDiv, createEl } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { choiceLabel, grillCard, progressDots } from './design';

export interface IntakeDraftState {
  batchId: string | undefined;
  given: (string | null)[];
  was?: (string | null)[];
}

export function pickedIn(said: string, options: readonly string[], multi: boolean, separator: string): { picks: number[]; own: string } {
  const picks: number[] = [];
  let own = said;
  for (const [i, option] of options.entries()) {
    if (own === option) {
      picks.push(i);
      own = '';
      break;
    }
    if (multi && own.startsWith(option + separator)) {
      picks.push(i);
      own = own.slice(option.length + separator.length);
    }
  }
  return { picks, own };
}

/** 导师自己出的题里「都还不行」「以上都没有」这种，和别的选项不能一起选。 */
const NOT_ANY = /^(以上|上面|这些)?都(还)?(不|没)|^none\b/i;

export function createIntakeDraftState(): IntakeDraftState {
  return { batchId: undefined, given: [] };
}

export interface IntakeSectionOptions {
  readonly parent: HTMLElement;
  readonly model: CoursePageModel;
  readonly ctx: CourseViewContext;
  readonly state: IntakeDraftState;
  readonly onChanged: () => Promise<void> | void;
}

export function renderIntakeSection(options: IntakeSectionOptions): HTMLElement {
  const { parent, model, state, onChanged } = options;
  const scope = options.ctx.component.addChild(new Component());
  const ctx = { ...options.ctx, component: scope };
  const copy = copyFor(ctx, model.locale);
  const doc = parent.ownerDocument;
  const root = createDiv({ className: 'dsh-grind-intake', attrs: { 'data-intake-id': model.intakeBatch?.id ?? 'none' } }, doc);
  parent.appendChild(root);

  let batch: IntakeBatchView | null = model.intakeBatch;
  if (!batch) {
    root.appendChild(createDiv({ className: 'dsh-grind-empty-note', text: copy.loading }, doc));
    return root;
  }
  if (state.batchId !== batch.id) {
    state.batchId = batch.id;
    state.was = [];
    state.given = [];
  }
  if (batch.id === 'basics') {
    const sprint = model.kind === 'review' && saysSprint(state.given[0], model.locale);
    batch = basicBatchOf(model, sprint);
  }
  const questions = batch.questions;
  const at = Math.min(state.given.length, questions.length - 1);
  const question: IntakeQuestionView | undefined = questions[at];
  if (!question) return root;

  const rerender = (): void => {
    options.ctx.component.removeChild(scope);
    root.replaceWith(renderIntakeSection(options));
  };
  const card = grillCard(root, batch.own ? copy.tutorBatchTitle : copy.basicsTitle, courseTitle(model));
  if (!batch.own) {
    const plan = model.kind === 'review' ? '排复习。排好' : model.kind === 'paper' ? '定怎么讲。定好' : '排课。排好';
    const ahead = model.locale === 'zh' ? '答完这几题，导师就照着' + plan + '先给你看，你点头才开讲。'
      : 'The tutor plans around your answers. You see the plan first, and nothing starts until you say yes.';
    card.prepend(createDiv({ className: 'dt2-muted dsh-grind-intake-ahead', text: ahead }, doc));
  }
  const top = card.appendChild(createDiv({ className: 'dsh-grind-intake-top dt2-grill-top' }, doc));
  top.append(progressDots(doc, at, questions.length), createSpanCounter(doc, copy.counter(at + 1, questions.length)));
  const title = card.appendChild(createEl('h2', {
    className: 'dsh-grind-intake-question dt2-grill-q', attrs: { 'data-question-index': String(at) },
  }, doc));
  title.append(createLine(doc, question.question, true));
  if (question.multi) card.append(createDiv({ className: 'dt2-muted', text: copy.multiHint }, doc));

  const status = makeStatus(card, doc);
  const alert = makeAlert(card, doc);
  const separator = model.locale === 'zh' ? '、' : ', ';
  const { picks: picked, own } = pickedIn(state.was?.[at] ?? '', question.options, !!question.multi, separator);
  const together = (): string => [...picked.map(i => question.options[i]), ownInput.getValue().trim()].filter(Boolean).join(separator);
  const submitAnswer = (answer: string | null): void => {
    const currentBatchId = batch.id;
    const givenBefore = [...state.given];
    const nextGiven = [...givenBefore, answer, ...skipped(questions, givenBefore.length, answer)];
    state.was = [...nextGiven, ...(state.was ?? []).slice(nextGiven.length)];
    if (nextGiven.length < questions.length) {
      state.given = nextGiven;
      rerender();
      return;
    }
    const buttons = card.querySelectorAll('button');
    for (const button of buttons) button.disabled = true;
    runUiAction({
      statusEl: status,
      errorEl: alert,
      signal: ctx.signal,
      action: async () => {
        try {
          const answers = nextGiven.slice(0, questions.length);
          await ctx.controller.answerIntake(model.courseId, currentBatchId, answers, ctx.signal);
          state.given = [];
          state.was = [];
        } finally {
          for (const button of buttons) button.disabled = false;
        }
      },
      onDone: onChanged,
    });
  };

  const optionsHost = createDiv({ className: 'dsh-grind-intake-options dt2-grill-options' }, doc);
  card.appendChild(optionsHost);
  const noneIndex = question.none !== undefined ? question.options.indexOf(question.none) : -1;
  // The host may append its own skip option after the tutor's “none of these”.
  const lone = question.multi ? question.options.findIndex((text, i) => i !== noneIndex && NOT_ANY.test(text)) : -1;
  const showPicks = (): void => {
    optionsHost.querySelectorAll('button').forEach((option, i) => {
      option.classList.toggle('is-selected', picked.includes(i));
      option.setAttribute('aria-pressed', String(picked.includes(i)));
    });
  };
  question.options.forEach((optionLabel, index) => {
    const btn = ctx.controls.button(optionsHost, ctx.component, {
      text: '',
      className: `dt2-choice dsh-grind-intake-option${question.none && optionLabel === question.none ? ' is-way-out' : ''}`,
      onClick: () => {
        if (btn.el.disabled) return;
        if (question.multi && index !== noneIndex) {
          if (picked.includes(index)) picked.splice(picked.indexOf(index), 1);
          else if (index === lone) picked.splice(0, picked.length, index);
          else {
            if (picked.includes(lone)) picked.splice(picked.indexOf(lone), 1);
            if (picked.includes(noneIndex)) picked.splice(picked.indexOf(noneIndex), 1);
            picked.push(index);
          }
          picked.sort((a, b) => a - b);
          showPicks();
          return;
        }
        picked.splice(0, picked.length, index);
        showPicks();
        submitAnswer(optionLabel);
      },
    });
    choiceLabel(btn.el, index, optionLabel);
    btn.el.setAttribute('data-option-index', String(index));
    btn.el.setAttribute('aria-pressed', 'false');
  });

  showPicks();
  const ownRow = createDiv({ className: 'dsh-grind-intake-own dt2-grill-own' }, doc);
  const ownInput = ctx.controls.text(ownRow, ctx.component, {
    value: own,
    placeholder: copy.ownPlaceholder,
    ariaLabel: copy.ownPlaceholder,
  });
  ownInput.el.classList.add('dt2-input');
  ownInput.el.setAttribute('data-intake-own-input', '1');
  const sendBtn = ctx.controls.button(ownRow, ctx.component, {
    className: 'dt2-btn',
    text: copy.ownSend,
    onClick: () => {
      const text = question.multi ? together() : ownInput.getValue().trim();
      if (text) submitAnswer(text);
    },
  });
  scope.registerDomEvent(ownInput.el, 'keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    sendBtn.el.click();
  });
  sendBtn.el.setAttribute('data-action', 'send-own');

  const footer = createDiv({ className: 'dsh-grind-intake-footer dt2-row dt2-grill-foot' }, doc);
  if (at > 0 || state.given.length > 0) {
    const prevBtn = ctx.controls.button(footer, ctx.component, {
      className: 'dt2-btn',
      text: copy.previous,
      onClick: () => {
        let back = state.given.length - 1;
        const hidden = unasked(questions, state.given);
        while (back > 0 && hidden.has(back)) back -= 1;
        state.was = [...state.given, ...state.was?.slice(state.given.length) ?? []];
        state.given = state.given.slice(0, Math.max(0, back));
        rerender();
      },
    });
    prevBtn.el.setAttribute('data-action', 'previous');
  }
  const decideBtn = ctx.controls.button(footer, ctx.component, {
    className: 'dt2-btn',
    text: copy.youDecide,
    onClick: () => submitAnswer(null),
  });
  decideBtn.el.setAttribute('data-action', 'you-decide');

  if (question.multi) {
    const pickedBtn = ctx.controls.button(footer, ctx.component, {
      text: copy.picked,
      className: 'dt2-btn dt2-btn-accent',
      onClick: () => {
        const text = together();
        if (text) submitAnswer(text);
      },
    });
    pickedBtn.el.setAttribute('data-action', 'picked');
  }

  if (batch.own && !model.exam) {
    const skipBtn = ctx.controls.button(footer, ctx.component, {
      className: 'dt2-btn',
      text: copy.skipIntake,
      onClick: () => {
        runUiAction({
          button: skipBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: async () => {
            await ctx.service.skipIntake(model.courseId, batch.id, state.given.slice(0, at), ctx.signal);
            state.given = [];
          },
          onDone: onChanged,
        });
      },
    });
    skipBtn.el.setAttribute('data-action', 'skip-intake');
  }

  card.append(ownRow, footer, status, alert);
  return root;
}

function createSpanCounter(doc: Document, text: string): HTMLElement {
  const span = doc.createElement('span');
  span.className = 'dsh-grind-intake-counter';
  span.setAttribute('data-intake-counter', text);
  span.textContent = text;
  return span;
}
