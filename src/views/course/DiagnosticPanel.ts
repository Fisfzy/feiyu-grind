import type { CoursePageModel } from '@/core/course/CourseService';
import type { GoalView } from '@/core/model/derive';
import { createDiv } from '@/views/shared/dom';

import type { CourseViewContext } from './context';
import { copyFor, makeAlert, makeStatus, runUiAction } from './context';

const STATUS_LABELS: Record<string, { zh: string; en: string }> = {
  unprobed: { zh: '还没测过', en: 'Unprobed' },
  shown: { zh: '讲过', en: 'Shown' },
  claimed: { zh: '自己说会', en: 'Claimed' },
  partial: { zh: '会一部分', en: 'Partial' },
  gap: { zh: '还不会', en: 'Gap' },
  misconception: { zh: '有误解', en: 'Misconception' },
};

export function conceptLayers(view: GoalView): string[][] {
  const active = view.concepts.filter((c) => !c.archived);
  const ids = new Set(active.map((c) => c.id));
  const depth = new Map<string, number>();
  const compute = (id: string, seen: Set<string>): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (seen.has(id)) return 0;
    const nextSeen = new Set(seen).add(id);
    const prerequisites = view.edges.filter((e) => e.to === id && ids.has(e.from)).map((e) => e.from);
    const d = prerequisites.length === 0 ? 0 : Math.max(...prerequisites.map((p) => compute(p, nextSeen))) + 1;
    depth.set(id, d);
    return d;
  };
  for (const c of active) compute(c.id, new Set());
  const maxLayer = Math.max(0, ...depth.values());
  const layers: string[][] = Array.from({ length: maxLayer + 1 }, () => []);
  for (const c of active) layers[depth.get(c.id) ?? 0]!.push(c.id);
  return layers.filter((row) => row.length > 0);
}

export interface DiagnosticSectionOptions {
  readonly parent: HTMLElement;
  readonly model: CoursePageModel;
  readonly ctx: CourseViewContext;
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
      text: copy.startDiagnostic,
      onClick: () => {
        runUiAction({
          button: startBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => ctx.service.startDiagnostic(model.courseId, ctx.signal),
          onDone: onChanged,
        });
      },
    });
    startBtn.el.setAttribute('data-action', 'start-diagnostic');
    return root;
  }

  const mapSection = createDiv({ className: 'dsh-grind-concept-map', attrs: { 'data-section': 'concept-map' } }, doc);
  root.appendChild(mapSection);
  mapSection.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.conceptMapTitle }, doc));
  const layersHost = createDiv({ className: 'dsh-grind-concept-layers' }, doc);
  mapSection.appendChild(layersHost);
  for (const [layerIndex, ids] of conceptLayers(view).entries()) {
    const row = createDiv({ className: 'dsh-grind-concept-layer', attrs: { 'data-layer': String(layerIndex) } }, doc);
    layersHost.appendChild(row);
    for (const id of ids) {
      const c = view.concepts.find((item) => item.id === id)!;
      const label = STATUS_LABELS[c.status]?.[model.locale] ?? c.status;
      const card = createDiv({
        className: `dsh-grind-concept-node status-${c.status}${c.blockedBy?.length ? ' is-blocked' : ''}`,
        attrs: { 'data-concept-id': c.id, 'data-status': c.status },
      }, doc);
      card.appendChild(createDiv({ className: 'dsh-grind-concept-label', text: c.label }, doc));
      card.appendChild(createDiv({ className: 'dsh-grind-concept-status', text: label }, doc));
      if (c.blockedBy?.length) {
        card.appendChild(createDiv({ className: 'dsh-grind-concept-blocked', text: c.blockedBy.join(', ') }, doc));
      }
      row.appendChild(card);
    }
  }
  const edgesHost = createDiv({ className: 'dsh-grind-concept-edges' }, doc);
  mapSection.appendChild(edgesHost);
  for (const edge of view.edges) {
    const from = view.concepts.find((c) => c.id === edge.from)?.label ?? edge.from;
    const to = view.concepts.find((c) => c.id === edge.to)?.label ?? edge.to;
    edgesHost.appendChild(createDiv({ className: 'dsh-grind-concept-edge', text: `${from} → ${to}`, attrs: { 'data-concept-edge': `${edge.from}->${edge.to}` } }, doc));
  }

  if (view.pendingProbe) {
    const probe = view.pendingProbe;
    const probeCard = createDiv({ className: 'dsh-grind-probe-card', attrs: { 'data-probe-id': probe.id, 'data-probe-kind': probe.kind } }, doc);
    root.appendChild(probeCard);
    probeCard.appendChild(createDiv({ className: 'dsh-grind-section-title', text: copy.probeTitle }, doc));
    probeCard.appendChild(createDiv({ className: 'dsh-grind-probe-question', text: probe.question }, doc));
    if (probe.kind === 'choice' && probe.options) {
      const optHost = createDiv({ className: 'dsh-grind-probe-options' }, doc);
      probeCard.appendChild(optHost);
      probe.options.forEach((optionText, optionIndex) => {
        const btn = ctx.controls.button(optHost, ctx.component, {
          text: optionText,
          className: 'dsh-grind-probe-option',
          onClick: () => {
            runUiAction({
              button: btn,
              statusEl: status,
              errorEl: alert,
              signal: ctx.signal,
              action: () => ctx.service.answerProbe(model.courseId, probe.id, { option: optionIndex }, ctx.signal),
              onDone: onChanged,
            });
          },
        });
        btn.el.setAttribute('data-probe-option', String(optionIndex));
      });
    } else {
      const answerArea = ctx.controls.textarea(probeCard, ctx.component, { placeholder: copy.probeAnswerPlaceholder, ariaLabel: copy.probeAnswerPlaceholder });
      answerArea.el.setAttribute('data-probe-input', '1');
      const submitBtn = ctx.controls.button(probeCard, ctx.component, {
        text: copy.probeSubmit,
        cta: true,
        onClick: () => {
          const text = answerArea.getValue().trim();
          if (!text) return;
          runUiAction({
            button: submitBtn,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: () => ctx.service.answerProbe(model.courseId, probe.id, { text }, ctx.signal),
            onDone: onChanged,
          });
        },
      });
      submitBtn.el.setAttribute('data-action', 'submit-probe');
    }
  } else if (view.unjudgedProbe) {
    root.appendChild(createDiv({ className: 'dsh-grind-muted', text: model.locale === 'zh' ? '已收到你的回答，导师正在判断…' : 'Answer received; waiting for judgment…' }, doc));
  }

  if (view.phase === 'diagnosing') {
    const endBtn = ctx.controls.button(root, ctx.component, {
      text: copy.endDiagnosis,
      onClick: () => {
        runUiAction({
          button: endBtn,
          statusEl: status,
          errorEl: alert,
          signal: ctx.signal,
          action: () => ctx.service.endDiagnosis(model.courseId, ctx.signal),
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
      item.appendChild(createDiv({ text: p.question, className: 'dsh-grind-muted' }, doc));
      item.appendChild(createDiv({ text: p.answer!.text }, doc));
      item.appendChild(createDiv({ text: `${p.judgment!.verdict}: ${p.judgment!.reason}`, className: 'dsh-grind-muted' }, doc));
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
      modEl.appendChild(createDiv({ className: 'dsh-grind-strong', text: mod.title }, doc));
      mod.lessons.forEach((lesson, lessonIndex) => {
        const row = createDiv({ className: 'dsh-grind-blueprint-lesson', attrs: { 'data-lesson-id': lesson.id } }, doc);
        row.appendChild(createDiv({ text: `${lesson.title} · ${lesson.minutes}m` }, doc));
        row.appendChild(createDiv({ className: 'dsh-grind-muted', text: lesson.goal }, doc));
        if (lessonIndex > 0) {
          const upBtn = ctx.controls.button(row, ctx.component, {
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
      for (const w of warnings) warnBox.appendChild(createDiv({ className: 'dsh-grind-muted', text: w.message }, doc));
      bp.appendChild(warnBox);
    }
    if (view.goal.confirmedBlueprintRev === undefined) {
      const confirmBp = ctx.controls.button(bp, ctx.component, {
        text: copy.confirmBlueprint,
        cta: true,
        onClick: () => {
          runUiAction({
            button: confirmBp,
            statusEl: status,
            errorEl: alert,
            signal: ctx.signal,
            action: () => ctx.service.confirmBlueprint(model.courseId, latest.rev, ctx.signal),
            onDone: onChanged,
          });
        },
      });
      confirmBp.el.setAttribute('data-action', 'confirm-blueprint');
    }
  }

  return root;
}
