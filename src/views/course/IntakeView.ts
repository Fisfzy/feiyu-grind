import { Component } from 'obsidian';

import type { CoursePageModel } from '@/core/course/CourseService';
import type { IntakeBatchView, IntakeQuestionView } from '@/core/course/intake';
import { basicBatchOf } from '@/core/course/intake';
import { skipped, unasked } from '@/core/model/course/level';
import { createLine } from '@/views/design/words';
import { createDiv, createEl } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { choiceLabel, grillCard, progressDots } from './design';

export interface IntakeDraftState {
  batchId: string | undefined;
  given: (string | null)[];
  sprint: boolean;
}

export function createIntakeDraftState(): IntakeDraftState {
  return { batchId: undefined, given: [], sprint: false };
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
  if (batch && batch.id === 'basics' && state.sprint && model.kind === 'review') {
    batch = basicBatchOf({ kind: model.kind, locale: model.locale }, true);
  }
  if (!batch) {
    root.appendChild(createDiv({ className: 'dsh-grind-empty-note', text: copy.loading }, doc));
    return root;
  }
  if (state.batchId !== batch.id) {
    state.batchId = batch.id;
    state.given = [];
  }
  const questions = batch.questions;
  const at = Math.min(state.given.length, questions.length - 1);
  const question: IntakeQuestionView | undefined = questions[at];
  if (!question) return root;

  const rerender = (): void => {
    options.ctx.component.removeChild(scope);
    root.replaceWith(renderIntakeSection(options));
  };
  const card = grillCard(root, batch.own ? copy.tutorBatchTitle : copy.basicsTitle, model.topic);
  const top = card.appendChild(createDiv({ className: 'dsh-grind-intake-top dt2-grill-top' }, doc));
  top.append(progressDots(doc, at, questions.length), createSpanCounter(doc, copy.counter(at + 1, questions.length)));
  const title = card.appendChild(createEl('h2', {
    className: 'dsh-grind-intake-question dt2-grill-q', attrs: { 'data-question-index': String(at) },
  }, doc));
  title.append(createLine(doc, question.question, true));
  if (question.multi) card.append(createDiv({ className: 'dt2-muted', text: copy.multiHint }, doc));

  const status = makeStatus(card, doc);
  const alert = makeAlert(card, doc);
  const picked: number[] = [];
  const submitAnswer = (answer: string | null): void => {
    const currentBatchId = batch.id;
    const givenBefore = [...state.given];
    const nextGiven = [...givenBefore, answer, ...skipped(questions, givenBefore.length, answer)];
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
          if (currentBatchId === 'basics') await ctx.service.answerBasics(model.courseId, answers, {}, ctx.signal);
          else await ctx.controller.answerIntake(model.courseId, currentBatchId, answers, ctx.signal);
          state.given = [];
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
  question.options.forEach((optionLabel, index) => {
    const btn = ctx.controls.button(optionsHost, ctx.component, {
      text: '',
      className: `dt2-choice dsh-grind-intake-option${question.none && optionLabel === question.none ? ' is-way-out' : ''}`,
      onClick: () => {
        if (btn.el.disabled) return;
        if (question.multi && index !== noneIndex) {
          if (picked.includes(index)) picked.splice(picked.indexOf(index), 1);
          else picked.push(index);
          picked.sort((a, b) => a - b);
          btn.el.classList.toggle('is-selected', picked.includes(index));
          btn.el.setAttribute('aria-pressed', String(picked.includes(index)));
          return;
        }
        btn.el.classList.add('is-selected');
        submitAnswer(optionLabel);
      },
    });
    choiceLabel(btn.el, index, optionLabel);
    btn.el.setAttribute('data-option-index', String(index));
    btn.el.setAttribute('aria-pressed', 'false');
  });

  const ownRow = createDiv({ className: 'dsh-grind-intake-own dt2-grill-own' }, doc);
  const ownInput = ctx.controls.text(ownRow, ctx.component, {
    placeholder: copy.ownPlaceholder,
    ariaLabel: copy.ownPlaceholder,
  });
  ownInput.el.classList.add('dt2-input');
  ownInput.el.setAttribute('data-intake-own-input', '1');
  const sendBtn = ctx.controls.button(ownRow, ctx.component, {
    className: 'dt2-btn',
    text: copy.ownSend,
    onClick: () => {
      const own = ownInput.getValue().trim();
      if (!own && !question.multi) return;
      const together = [...picked.map((i) => question.options[i] ?? ''), own]
        .filter(Boolean)
        .join(model.locale === 'zh' ? '、' : ', ');
      if (together) submitAnswer(together);
    },
  });
  scope.registerDomEvent(ownInput.el, 'keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    sendBtn.el.click();
  });
  sendBtn.el.setAttribute('data-action', 'send-own');

  const footer = createDiv({ className: 'dsh-grind-intake-footer dt2-row' }, doc);
  if (at > 0 || state.given.length > 0) {
    const prevBtn = ctx.controls.button(footer, ctx.component, {
      className: 'dt2-btn',
      text: copy.previous,
      onClick: () => {
        let back = state.given.length - 1;
        const hidden = unasked(questions, state.given);
        while (back > 0 && hidden.has(back)) back -= 1;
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
        const together = picked.map((i) => question.options[i] ?? '').join(model.locale === 'zh' ? '、' : ', ');
        if (together) submitAnswer(together);
      },
    });
    pickedBtn.el.setAttribute('data-action', 'picked');
  }

  if (batch.own) {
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
