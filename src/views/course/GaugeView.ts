import type { CoursePageModel, CourseService } from '@/core/course/CourseService';
import { createDiv } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';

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
  readonly onChanged: () => Promise<void> | void;
}

export function renderGaugeSection(options: GaugeSectionOptions): HTMLElement {
  const { parent, model, ctx, onChanged } = options;
  const copy = copyFor(ctx, model.locale);
  const doc = parent.ownerDocument;
  const root = createDiv({ className: 'dsh-grind-gauge', attrs: { 'data-gauge-settled': model.gauge?.settledAt ? 'true' : 'false' } }, doc);
  parent.appendChild(root);
  root.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.gaugeTitle }, doc));
  root.appendChild(createDiv({ className: 'dsh-grind-muted', text: copy.gaugeHint }, doc));

  const status = makeStatus(root, doc);
  const alert = makeAlert(root, doc);
  const gauge = model.gauge;
  const gaugeCtl = gaugeDomain(ctx, ctx.service);

  if (!gauge || gauge.blocks.length === 0) {
    root.appendChild(createDiv({ className: 'dsh-grind-muted', text: copy.loading }, doc));
    const skipEmpty = ctx.controls.button(root, ctx.component, {
      text: copy.skipGauge,
      onClick: () => {
        runUiAction({
          button: skipEmpty,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => gaugeCtl.skipGauge(model.courseId, ctx.signal),
          onDone: onChanged,
        });
      },
    });
    skipEmpty.el.setAttribute('data-action', 'skip-gauge');
    return root;
  }

  const nextBlock = gauge.nextBlockId ? gauge.blocks.find((b) => b.id === gauge.nextBlockId) : undefined;
  if (nextBlock && !gauge.answersShown) {
    const card = createDiv({ className: 'dsh-grind-gauge-card', attrs: { 'data-block-id': nextBlock.id } }, doc);
    root.appendChild(card);
    card.appendChild(createDiv({ className: 'dsh-grind-gauge-name', text: nextBlock.name }, doc));
    card.appendChild(createDiv({ className: 'dsh-grind-gauge-question', text: nextBlock.question }, doc));
    const choices = createDiv({ className: 'dsh-grind-gauge-options' }, doc);
    card.appendChild(choices);
    nextBlock.options.forEach((optionText, choiceIndex) => {
      const btn = ctx.controls.button(choices, ctx.component, {
        text: optionText,
        className: 'dsh-grind-gauge-option',
        onClick: () => {
          runUiAction({
            button: btn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: () => gaugeCtl.answerGauge(model.courseId, [{ blockId: nextBlock.id, choice: choiceIndex }], ctx.signal),
            onDone: onChanged,
          });
        },
      });
      btn.el.setAttribute('data-choice-index', String(choiceIndex));
    });
    const cannotBtn = ctx.controls.button(choices, ctx.component, {
      text: copy.cannotRecall,
      className: 'dsh-grind-gauge-cannot',
      onClick: () => {
        runUiAction({
          button: cannotBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => gaugeCtl.answerGauge(model.courseId, [{ blockId: nextBlock.id, choice: null }], ctx.signal),
          onDone: onChanged,
        });
      },
    });
    cannotBtn.el.setAttribute('data-choice', 'cannot');
  }

  const results = createDiv({ className: 'dsh-grind-gauge-results' }, doc);
  root.appendChild(results);
  results.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.gaugeResultTitle }, doc));

  for (const item of gauge.placed) {
    const row = createDiv({ className: 'dsh-grind-gauge-result-row', attrs: { 'data-block-id': item.blockId, 'data-heap': item.heap } }, doc);
    results.appendChild(row);
    row.appendChild(createDiv({ className: 'dsh-grind-gauge-heap-label', text: `${copy.heaps[item.heap]} · ${item.name}` }, doc));
    const moveRow = createDiv({ className: 'dsh-grind-gauge-move-row' }, doc);
    row.appendChild(moveRow);
    moveRow.appendChild(createDiv({ className: 'dsh-grind-muted', text: copy.moveTo }, doc));
    for (const target of ['kept', 'rusty', 'lost', 'out'] as const) {
      if (target === item.heap) continue;
      const btn = ctx.controls.button(moveRow, ctx.component, {
        text: copy.heaps[target],
        onClick: () => {
          runUiAction({
            button: btn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: () => gaugeCtl.moveGaugeBlock(model.courseId, item.blockId, target, ctx.signal),
            onDone: onChanged,
          });
        },
      });
      btn.el.setAttribute('data-action', 'move-gauge');
      btn.el.setAttribute('data-to', target);
    }
    const blockInfo = gauge.blocks.find((b) => b.id === item.blockId);
    if (blockInfo && (item.later || blockInfo.put || gauge.placed.some((p) => p.later))) {
      const inBtn = ctx.controls.button(moveRow, ctx.component, {
        text: copy.putIn,
        onClick: () => {
          runUiAction({
            button: inBtn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: () => gaugeCtl.moveGaugeBlock(model.courseId, item.blockId, 'in', ctx.signal),
            onDone: onChanged,
          });
        },
      });
      inBtn.el.setAttribute('data-action', 'gauge-in');
      const laterBtn = ctx.controls.button(moveRow, ctx.component, {
        text: copy.putLater,
        onClick: () => {
          runUiAction({
            button: laterBtn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: () => gaugeCtl.moveGaugeBlock(model.courseId, item.blockId, 'later', ctx.signal),
            onDone: onChanged,
          });
        },
      });
      laterBtn.el.setAttribute('data-action', 'gauge-later');
    }

    if (gauge.answersShown && gauge.revealed) {
      const rev = gauge.revealed.find((r) => r.id === item.blockId);
      if (rev) {
        row.appendChild(createDiv({ className: 'dsh-grind-gauge-answer', text: `${copy.rightAnswer}: ${rev.rightText}`, attrs: { 'data-revealed-right': String(rev.right) } }, doc));
        row.appendChild(createDiv({ className: 'dsh-grind-gauge-why', text: rev.why }, doc));
      }
    }
  }

  if (!gauge.answersShown) {
    const moreInput = ctx.controls.text(root, ctx.component, { placeholder: copy.morePlaceholder, ariaLabel: copy.settleGauge });
    moreInput.el.setAttribute('data-gauge-more', '1');
    const settleBtn = ctx.controls.button(root, ctx.component, {
      text: copy.settleGauge,
      cta: true,
      disabled: !gauge.canSettle,
      onClick: () => {
        runUiAction({
          button: settleBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => ctx.service.settleGauge(model.courseId, moreInput.getValue().trim() || undefined, ctx.signal),
          onDone: onChanged,
        });
      },
    });
    settleBtn.el.setAttribute('data-action', 'settle-gauge');
    const skipBtn = ctx.controls.button(root, ctx.component, {
      text: copy.skipGauge,
      onClick: () => {
        runUiAction({
          button: skipBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => gaugeCtl.skipGauge(model.courseId, ctx.signal),
          onDone: onChanged,
        });
      },
    });
    skipBtn.el.setAttribute('data-action', 'skip-gauge');
  } else if (gauge.firstSteps && gauge.firstSteps.length > 0) {
    const page = createDiv({ className: 'dsh-grind-first-steps', attrs: { 'data-section': 'first-steps' } }, doc);
    root.appendChild(page);
    page.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.firstStepsTitle }, doc));
    for (const step of gauge.firstSteps) {
      const item = createDiv({ className: 'dsh-grind-first-step' }, doc);
      item.appendChild(createDiv({ text: `${step.name}${step.later ? ' (later)' : ''}`, className: 'dsh-grind-strong' }, doc));
      item.appendChild(createDiv({ text: step.step, className: 'dsh-grind-first-step-step' }, doc));
      item.appendChild(createDiv({ text: step.why, className: 'dsh-grind-muted' }, doc));
      page.appendChild(item);
    }
  }

  return root;
}
