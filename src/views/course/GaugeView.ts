import { Component } from 'obsidian';

import type { CoursePageModel, CourseService } from '@/core/course/CourseService';
import { createLine } from '@/views/design/words';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { choiceLabel, design, grillCard, progressDots, richLine } from './design';

function gaugeDomain(ctx: CourseViewContext, fallback: CourseService) {
  try {
    return ctx.controller.domain('gauge');
  } catch {
    return fallback.domainControllers.gauge;
  }
}

export interface GaugeSectionOptions {
  readonly parent: HTMLElement;
  readonly model: CoursePageModel;
  readonly ctx: CourseViewContext;
  readonly previousId?: string;
  readonly onChanged: () => Promise<void> | void;
}

export function renderGaugeSection(options: GaugeSectionOptions): HTMLElement {
  const { parent, model, onChanged } = options;
  const ctx = { ...options.ctx, component: options.ctx.component.addChild(new Component()) };
  const copy = copyFor(ctx, model.locale);
  const doc = parent.ownerDocument;
  const root = createDiv({ className: 'dsh-grind-gauge', attrs: { 'data-gauge-settled': model.gauge?.settledAt ? 'true' : 'false' } }, doc);
  parent.appendChild(root);
  const statusEl = makeStatus(root, doc);
  const errorEl = makeAlert(root, doc);
  const gauge = model.gauge;
  const ctl = gaugeDomain(ctx, ctx.service);
  const { component, controls, signal } = ctx;
  const { courseId } = model;
  const actionButton = (host: HTMLElement, id: string, text: string, action: () => Promise<unknown>, className = 'dt2-btn dt2-btn-quiet') => {
    const button = controls.button(host, component, {
      text, className,
      onClick: () => runUiAction({ button, statusEl, errorEl, signal, action, onDone: onChanged }),
    });
    button.el.dataset.action = id;
    return button;
  };
  const skip = (host: HTMLElement): void => {
    actionButton(host, 'skip-gauge', copy.skipGauge, () => ctl.skipGauge(courseId, signal));
  };

  const next = gauge?.blocks.find((block) => block.id === (options.previousId ?? gauge.nextBlockId));
  if (!gauge?.blocks.length || (next && !gauge.answersShown)) {
    const grill = root.appendChild(createDiv({}, doc));
    const card = grillCard(grill, copy.gaugeTitle, copy.gaugeHint);
    if (!gauge || !next) {
      const waiting = model.locale === 'zh' ? '导师正在准备摸底题…' : 'Preparing the memory check…';
      card.dataset.tutorWaiting = 'gauging';
      card.dataset.waiting = waiting;
      card.dataset.busy = waiting;
      card.append(statusEl);
      statusEl.textContent = ctx.service.getLastPromptError(courseId)?.message ?? waiting;
      const retry = actionButton(card, 'nudge-gauge', model.locale === 'zh' ? '再叫一次' : 'Try again', () => ctx.service.nudge(courseId, signal));
      retry.el.dataset.retry = '1';
    } else {
      card.classList.add('dsh-grind-gauge-card');
      card.dataset.blockId = next.id;
      const at = gauge.blocks.indexOf(next);
      const top = card.appendChild(createDiv({ className: 'dt2-grill-top' }, doc));
      top.append(progressDots(doc, at, gauge.blocks.length), createSpan({ text: copy.counter(at + 1, gauge.blocks.length) }, doc));
      if (at > 0) {
        const previousId = gauge.blocks[at - 1]!.id;
        controls.button(top, component, {
          text: copy.prevQuestion, className: 'dt2-btn dt2-btn-quiet',
          onClick: () => {
            options.ctx.component.removeChild(component);
            root.replaceWith(renderGaugeSection({ ...options, previousId }));
          },
        }).el.dataset.action = 'gauge-previous';
      }
      const question = card.appendChild(createEl('h2', { className: 'dsh-grind-gauge-question dt2-grill-q' }, doc));
      question.appendChild(createEl('em', { className: 'dsh-grind-gauge-name' }, doc)).append(createLine(doc, next.name));
      question.append(createLine(doc, next.question, true));
      const choices = card.appendChild(createDiv({ className: 'dsh-grind-gauge-options dt2-grill-options' }, doc));
      [...next.options, copy.cannotRecall].forEach((text, i) => {
        const choice = i === next.options.length ? null : i;
        const button = controls.button(choices, component, {
          text: '', className: choice === null ? 'dt2-choice dsh-grind-gauge-cannot' : 'dt2-choice dsh-grind-gauge-option',
          onClick: () => {
            const buttons = card.querySelectorAll('button');
            for (const option of buttons) option.disabled = true;
            button.el.setAttribute('aria-pressed', 'true');
            runUiAction({
              statusEl, errorEl, signal,
              action: async () => {
                try {
                  await ctl.answerGauge(courseId, [{ blockId: next.id, choice }], signal);
                } finally {
                  for (const option of buttons) option.disabled = false;
                  button.el.setAttribute('aria-pressed', 'false');
                }
              },
              onDone: onChanged,
            });
          },
        });
        choiceLabel(button.el, i, text);
        button.el.setAttribute('aria-pressed', 'false');
        if (choice === null) button.el.dataset.choice = 'cannot';
        else button.el.dataset.choiceIndex = String(choice);
      });
    }
    skip(card.appendChild(createDiv({ className: 'dt2-grill-foot' }, doc)));
    card.append(statusEl, errorEl);
    return root;
  }

  const results = root.appendChild(createDiv({ className: 'dsh-grind-gauge-results dt2-gauge' }, doc));
  const header = results.appendChild(createEl('header', { className: 'dt2-gauge-head' }, doc));
  const face = design.createTutorFace(doc, { size: 52 });
  if (face) header.append(face);
  const title = header.appendChild(createDiv({}, doc));
  title.append(createEl('h1', { text: gauge.answersShown ? copy.gaugeTitle : copy.gaugeResultTitle }, doc));
  if (!gauge.answersShown) title.append(createEl('p', { className: 'dt2-muted', text: copy.gaugeHint }, doc));
  const heaps = results.appendChild(createDiv({ className: 'dt2-gauge-heaps' }, doc));
  const groups = ['kept', 'rusty', 'lost', 'out'] as const;
  for (const heap of groups) {
    const placed = gauge.placed.filter((item) => item.heap === heap);
    if (heap === 'out' && !placed.length) continue;
    const section = heaps.appendChild(createEl('section', { attrs: { 'data-dt2-heap': heap, 'data-count': String(placed.length) } }, doc));
    const heading = section.appendChild(createEl('h2', {}, doc));
    heading.append(createEl('b', { text: String(placed.length) }, doc), copy.heaps[heap]);
    const list = section.appendChild(createEl('ul', {}, doc));
    for (const item of placed) {
      const row = list.appendChild(createEl('li', {
        className: 'dsh-grind-gauge-result-row dt2-strip', attrs: { 'data-block-id': item.blockId, 'data-heap': heap },
      }, doc));
      const toggle = controls.button(row, component, {
        text: '', className: 'dt2-strip-open',
        onClick: () => {
          body.hidden = !body.hidden;
          row.toggleAttribute('data-open', !body.hidden);
          toggle.el.setAttribute('aria-expanded', String(!body.hidden));
        },
      });
      toggle.el.appendChild(createEl('b', { className: 'dsh-grind-gauge-heap-label' }, doc)).append(createLine(doc, item.name));
      toggle.el.append(createEl('small', { text: item.later ? copy.putLater : copy.minutes(item.minutes) }, doc), design.createIcon(doc, 'forward', 16));
      const body = row.appendChild(createDiv({ className: 'dt2-strip-body' }, doc));
      body.hidden = !gauge.answersShown;
      row.toggleAttribute('data-open', !body.hidden);
      toggle.el.setAttribute('aria-expanded', String(!body.hidden));
      const block = gauge.blocks.find((entry) => entry.id === item.blockId);
      if (block) body.append(richLine(doc, 'dt2-muted', block.question, true));
      const answer = gauge.revealed?.find((entry) => entry.id === item.blockId);
      if (answer) {
        const right = richLine(doc, 'dsh-grind-gauge-answer', copy.rightAnswer + ': ' + answer.rightText, true);
        right.dataset.revealedRight = String(answer.right);
        body.append(right, richLine(doc, 'dsh-grind-gauge-why', answer.why, true));
      }
      if (!gauge.answersShown) {
        const moveRow = body.appendChild(createDiv({ className: 'dsh-grind-gauge-move-row dt2-strip-move' }, doc));
        moveRow.append(createSpan({ text: copy.moveTo }, doc));
        const move = (to: string) => ctl.moveGaugeBlock(courseId, item.blockId, to, signal);
        for (const target of groups) {
          if (target === heap || (target === 'out' && block?.topic)) continue;
          const btn = actionButton(moveRow, 'move-gauge', copy.heaps[target], () => move(target), 'dt2-chip');
          btn.el.dataset.to = target;
        }
        if (gauge.sprint) {
          actionButton(moveRow, 'gauge-in', copy.putIn, () => move('in'), 'dt2-chip');
          actionButton(moveRow, 'gauge-later', copy.putLater, () => move('later'), 'dt2-chip');
        }
      }
    }
  }

  if (!gauge.answersShown) {
    const foot = results.appendChild(createEl('footer', { className: 'dt2-gauge-foot' }, doc));
    const more = controls.text(foot, component, { placeholder: copy.morePlaceholder, ariaLabel: copy.morePlaceholder });
    more.el.classList.add('dt2-input');
    more.el.dataset.gaugeMore = '1';
    skip(foot);
    const settle = actionButton(foot, 'settle-gauge', copy.settleGauge,
      () => ctx.service.settleGauge(courseId, more.getValue().trim() || undefined, signal), 'dt2-btn dt2-btn-accent');
    settle.setDisabled(!gauge.canSettle || gauge.placed.every(item => item.heap === 'out'));
    foot.append(statusEl, errorEl);
  } else if (gauge.firstSteps?.length) {
    const page = results.appendChild(createDiv({ className: 'dsh-grind-first-steps dt2-exam-page', attrs: { 'data-section': 'first-steps' } }, doc));
    page.append(createEl('h2', { text: copy.firstStepsTitle }, doc));
    const steps = page.appendChild(createEl('ol', {}, doc));
    for (const step of gauge.firstSteps) {
      const item = steps.appendChild(createEl('li', { className: 'dsh-grind-first-step' }, doc));
      const name = item.appendChild(createEl('b', {}, doc));
      name.append(createLine(doc, step.name));
      if (step.later) name.append(createEl('small', { text: copy.putLater }, doc));
      item.append(richLine(doc, 'dsh-grind-first-step-step', step.step, true), richLine(doc, 'dt2-muted', step.why, true));
    }
  }
  return root;
}
