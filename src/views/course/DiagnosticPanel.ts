import type { CoursePageModel } from '@/core/course/CourseService';
import { createLine } from '@/views/design/words';
import { createDiv, createEl } from '@/views/shared/dom';

import { renderConceptGraph } from './ConceptGraph';
import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';
import { choiceLabel, design, richLine } from './design';

const STATUS_LABELS: Record<string, { zh: string; en: string }> = {
  solid: { zh: '已掌握', en: 'Solid' },
  skipped: { zh: '已跳过', en: 'Skipped' },
  unprobed: { zh: '还没测过', en: 'Unprobed' },
  shown: { zh: '讲过', en: 'Shown' },
  claimed: { zh: '自己说会', en: 'Claimed' },
  partial: { zh: '会一部分', en: 'Partial' },
  gap: { zh: '还不会', en: 'Gap' },
  misconception: { zh: '有误解', en: 'Misconception' },
};

export { conceptLayers } from './ConceptGraph';

export interface DiagnosticSectionOptions {
  readonly parent: HTMLElement;
  readonly model: CoursePageModel;
  readonly ctx: CourseViewContext;
  readonly onOpenChat?: () => void;
  readonly onChanged: () => Promise<void> | void;
}

export function renderDiagnosticSection(options: DiagnosticSectionOptions): HTMLElement {
  const { parent, model, ctx, onChanged } = options;
  const copy = copyFor(ctx, model.locale);
  const doc = parent.ownerDocument;
  const root = createDiv({ className: 'dsh-grind-diagnostic', attrs: { 'data-diagnostic-phase': model.diagnostic?.phase ?? 'none' } }, doc);
  parent.appendChild(root);

  const status = makeStatus(root, doc);
  const alert = makeAlert(root, doc);
  const view = model.diagnostic;

  if (!view) {
    const startBtn = ctx.controls.button(root, ctx.component, {
      className: 'dt2-btn',
      text: copy.startDiagnostic,
      onClick: () => {
        runUiAction({
          button: startBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => {
            options.onOpenChat?.();
            return ctx.service.startDiagnostic(model.courseId, ctx.signal);
          },
          onDone: onChanged,
        });
      },
    });
    startBtn.el.setAttribute('data-action', 'start-diagnostic');
    return root;
  }

  renderConceptGraph({ parent: root, view, locale: model.locale, component: ctx.component });

  if (view.pendingProbe) {
    const probe = view.pendingProbe;
    const probeCard = createDiv({ className: 'dsh-grind-probe-card dt2-grill-card', attrs: { 'data-probe-id': probe.id, 'data-probe-kind': probe.kind } }, doc);
    root.appendChild(probeCard);
    const heading = probeCard.appendChild(createDiv({ className: 'dt2-grill-say' }, doc));
    const face = design.createTutorFace(doc, { size: 34 });
    if (face) heading.append(face);
    heading.append(createEl('strong', { text: copy.probeTitle }, doc));
    probeCard.append(richLine(doc, 'dsh-grind-probe-question dt2-grill-q', probe.question, true));
    if (probe.kind === 'choice' && probe.options) {
      const optHost = createDiv({ className: 'dsh-grind-probe-options dt2-grill-options' }, doc);
      probeCard.appendChild(optHost);
      probe.options.forEach((optionText, optionIndex) => {
        const btn = ctx.controls.button(optHost, ctx.component, {
          text: '',
          className: 'dsh-grind-probe-option dt2-choice',
          onClick: () => {
            runUiAction({
              button: btn,
              statusEl: status,
              errorEl: alert,
              signal: ctx.signal,
              action: () => {
                options.onOpenChat?.();
                return ctx.service.answerProbe(model.courseId, probe.id, { option: optionIndex }, ctx.signal);
              },
              onDone: onChanged,
            });
          },
        });
        choiceLabel(btn.el, optionIndex, optionText);
        btn.el.setAttribute('data-probe-option', String(optionIndex));
      });
    } else {
      const answerArea = ctx.controls.textarea(probeCard, ctx.component, { placeholder: copy.probeAnswerPlaceholder, ariaLabel: copy.probeAnswerPlaceholder });
      answerArea.el.classList.add('dt2-input');
      answerArea.el.setAttribute('data-probe-input', '1');
      const submitBtn = ctx.controls.button(probeCard, ctx.component, {
        text: copy.probeSubmit,
        className: 'dt2-btn dt2-btn-accent',
        onClick: () => {
          const text = answerArea.getValue().trim();
          if (!text) return;
          runUiAction({
            button: submitBtn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: () => {
              options.onOpenChat?.();
              return ctx.service.answerProbe(model.courseId, probe.id, { text }, ctx.signal);
            },
            onDone: onChanged,
          });
        },
      });
      submitBtn.el.setAttribute('data-action', 'submit-probe');
    }
  } else if (view.unjudgedProbe) {
    root.appendChild(createDiv({ className: 'dsh-grind-muted', text: model.locale === 'zh' ? '已收到你的回答，导师正在判断…' : 'Your tutor is reviewing your answer…' }, doc));
  }

  if (view.phase === 'diagnosing') {
    const endBtn = ctx.controls.button(root, ctx.component, {
      className: 'dt2-btn',
      text: copy.endDiagnosis,
      onClick: () => {
        runUiAction({
          button: endBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => {
            options.onOpenChat?.();
            return ctx.service.endDiagnosis(model.courseId, ctx.signal);
          },
          onDone: onChanged,
        });
      },
    });
    endBtn.el.setAttribute('data-action', 'end-diagnosis');
  }

  const judged = view.probes.filter((p) => p.answer && p.judgment).slice(-5);
  if (judged.length > 0) {
    const hist = createDiv({ className: 'dsh-grind-probe-history' }, doc);
    hist.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.recentProbes }, doc));
    for (const p of judged) {
      const item = createDiv({ className: 'dsh-grind-probe-history-item', attrs: { 'data-probe-id': p.id } }, doc);
      const judgment = p.judgment!;
      item.dataset.verdict = judgment.verdict;
      const label = STATUS_LABELS[judgment.verdict]?.[model.locale] ?? judgment.verdict;
      item.append(richLine(doc, 'dsh-grind-strong', p.question),
        richLine(doc, 'dsh-grind-probe-response', p.answer!.text),
        richLine(doc, 'dsh-grind-probe-judgment', label + ' · ' + judgment.reason));
      hist.appendChild(item);
    }
    root.appendChild(hist);
  }

  if (view.blueprint) {
    const { latest, warnings } = view.blueprint;
    const bp = createDiv({ className: 'dsh-grind-blueprint', attrs: { 'data-blueprint-rev': String(latest.rev) } }, doc);
    root.appendChild(bp);
    bp.appendChild(createDiv({ className: 'dsh-grind-section-title', text: `${copy.blueprintTitle} (${copy.blueprintRev(latest.rev)})` }, doc));
    for (const mod of latest.modules) {
      const modEl = createDiv({ className: 'dsh-grind-blueprint-module', attrs: { 'data-module-id': mod.id } }, doc);
      modEl.appendChild(createEl('h3', {}, doc)).append(createLine(doc, mod.title));
      mod.lessons.forEach((lesson, lessonIndex) => {
        const row = createDiv({ className: 'dsh-grind-blueprint-lesson', attrs: { 'data-lesson-id': lesson.id } }, doc);
        row.append(createEl('b', { text: String(lessonIndex + 1) }, doc));
        const info = row.appendChild(createDiv({}, doc));
        info.append(richLine(doc, 'dsh-grind-strong', lesson.title), richLine(doc, 'dt2-muted', lesson.goal));
        row.append(createEl('small', { text: copy.minutes(lesson.minutes) }, doc));
        if (lessonIndex > 0) {
          const upBtn = ctx.controls.button(row, ctx.component, {
            className: 'dt2-btn',
            text: copy.moveUp,
            onClick: () => {
              runUiAction({
                button: upBtn,
                statusEl: status,
                errorEl: alert,
                signal: ctx.signal,
                action: () => ctx.service.editBlueprint(model.courseId, latest.rev, [{ op: 'move-lesson', lessonId: lesson.id, toModuleId: mod.id, index: lessonIndex - 1 }]),
                onDone: onChanged,
              });
            },
          });
          upBtn.el.setAttribute('data-action', 'move-blueprint-lesson');
        }
        modEl.appendChild(row);
      });
      bp.appendChild(modEl);
    }
    if (warnings.length) {
      const warnBox = createDiv({ className: 'dsh-grind-blueprint-warnings' }, doc);
      warnBox.appendChild(createDiv({ className: 'dsh-grind-strong', text: copy.warnings }, doc));
      for (const w of warnings) warnBox.appendChild(richLine(doc, 'dsh-grind-muted', w.message));
      bp.appendChild(warnBox);
    }
    if (view.goal.confirmedBlueprintRev === undefined) {
      const confirmBp = ctx.controls.button(bp, ctx.component, {
        text: copy.confirmBlueprint,
        className: 'dt2-btn dt2-btn-accent',
        onClick: () => {
          runUiAction({
            button: confirmBp,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: () => {
              options.onOpenChat?.();
              return ctx.service.confirmBlueprint(model.courseId, latest.rev, ctx.signal);
            },
            onDone: onChanged,
          });
        },
      });
      confirmBp.el.setAttribute('data-action', 'confirm-blueprint');
    }
  }

  return root;
}
