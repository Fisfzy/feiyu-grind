import { drawnOnly } from '@/core/model/circuit/drawn';
import type { Circuit, LabFigure } from '@/core/model/circuit/plan';
import { copyCircuit, quizModels } from '@/core/model/circuit/plan';
import { solveDC } from '@/core/model/circuit/solve';
import { reading } from '@/core/model/circuit/steps';
import { scaleOf } from '@/core/model/lecture/physics/prediction';
import type { Params } from '@/core/model/lecture/physics/types';
import type { PhysicsAction } from '@/core/model/lecture/types';
import type { LabSceneHandle } from '@/labs/mount';
import { mountLabScene } from '@/labs/mount';
import type { Marker } from '@/labs/native/shims';
import { renderMathInto } from '@/labs/native/shims';
import { checkModel, decimal, modelOf, settings, stopTime, studies } from '@/labs/registry';
import type { LabBenchController } from '@/views/labs/LabBench';
import { createLabBench } from '@/views/labs/LabBench';

import { renderDrawing } from './drawing';
import { html } from './svg';
import type { WorkpadController } from './workpad';
import { createWorkpad } from './workpad';

export interface QuestionFigureOptions {
  circuit?: Circuit | undefined;
  lab?: LabFigure | undefined;
  answered?: boolean;
  compact?: boolean;
  zh?: boolean;
}

export interface QuestionFigureController {
  readonly el: HTMLElement;
  setAnswered(answered: boolean): void;
  destroy(): void;
}

/** Blind question figures hide readouts and guessed values until `answered`; explanation adds step trace and workpad. */
export function mountQuestionFigure(container: HTMLElement, options: QuestionFigureOptions): QuestionFigureController {
  const doc = container.ownerDocument;
  const zh = options.zh ?? true;
  const root = doc.createElement('div');
  root.className = 'dsh-grind-question-figure';
  container.appendChild(root);

  let answered = options.answered ?? true;
  let workpad: WorkpadController | null = null;
  let bench: LabBenchController | null = null;
  let scene: LabSceneHandle | null = null;
  let abort = new AbortController();

  function clearInner(): void {
    abort.abort();
    abort = new AbortController();
    workpad?.destroy();
    workpad = null;
    bench?.destroy();
    bench = null;
    scene?.unmount();
    scene = null;
    root.replaceChildren();
  }

  function drawLab(lab: LabFigure): void {
    clearInner();
    const { model, params } = lab;
    const paramList = Array.isArray(params) ? params : Object.entries((params ?? {}) as Record<string, number>).map(([key, value]) => ({ key, value }));
    const action: PhysicsAction = { type: 'physics', id: 'question', model, params: paramList, guess: 'read' } as unknown as PhysicsAction;
    const spec = modelOf(model);
    const forecast = studies[model]?.forecast;
    const unavailable = (): void => {
      root.appendChild(html(doc, 'p', {
        role: 'alert',
      }, [zh ? '这份题图暂时打不开，请按原题条件核对。' : 'This diagram is unavailable. Check the original settings.']));
    };
    if (!(quizModels as readonly string[]).includes(model) || !spec || !forecast || checkModel(action).length) {
      unavailable();
      return;
    }
    const p = settings(spec, action);
    const axis = scaleOf(model, p);
    const clock = answered ? stopTime(action, p, spec) : 0;
    if (!axis || !Number.isFinite(clock)) {
      unavailable();
      return;
    }
    const label = zh ? forecast.label : forecast.en;
    const box = html(doc, 'div', { class: 'dt2-dc dsh-grind-lab-question', 'data-dc-mode': answered ? 'lab-revealed' : 'lab-question', 'data-lab-model': model });
    if (answered) {
      const sceneHost = doc.createElement('div');
      box.appendChild(sceneHost);
      scene = mountLabScene(sceneHost, {
        name: model, p, t: clock, zh, compact: true,
        label: `${label} · ${decimal(forecast.read(p, clock), forecast.digits)} ${forecast.unit}`,
      });
      box.appendChild(html(doc, 'p', { class: 'dt2-dc-value', 'data-lab-answer': 'true' }, [
        `${label}: ${decimal(forecast.read(p, clock), forecast.digits)} ${forecast.unit}`,
      ]));
      box.appendChild(html(doc, 'p', { class: 'dt2-dc-tip' }, [forecast.explain(p, clock, zh)]));
      const trialSlot = html(doc, 'div', { class: 'dsh-grind-lab-trial-slot' });
      const toggleBtn = html(doc, 'button', { type: 'button', class: 'dt2-dc-btn', 'data-dc-action': 'try-lab', 'aria-expanded': 'false' }, [zh ? '自己试试' : 'Try settings']);
      toggleBtn.addEventListener('click', () => {
        if (bench) {
          bench.destroy();
          bench = null;
          toggleBtn.textContent = zh ? '自己试试' : 'Try settings';
          toggleBtn.setAttribute('aria-expanded', 'false');
          sceneHost.hidden = false;
        } else {
          sceneHost.hidden = true;
          toggleBtn.textContent = zh ? '收起试做' : 'Hide trial';
          toggleBtn.setAttribute('aria-expanded', 'true');
          bench = createLabBench(trialSlot, { name: model, params: p, clock, zh });
        }
      }, { signal: abort.signal });
      box.append(toggleBtn, trialSlot);
    } else {
      const sceneHost = doc.createElement('div');
      box.appendChild(sceneHost);
      const marker: Marker = {
        label,
        axis: { unit: axis.unit, min: axis.min, max: axis.max, step: axis.step, start: axis.start },
        choice: true,
        phase: 'choose',
        timed: false,
        describe: (v: number) => String(decimal(v, forecast.digits)),
      };
      scene = mountLabScene(sceneHost, {
        name: model, p, t: clock, zh, compact: true, marker,
        label: `${zh ? '题图' : 'Question diagram'} · ${zh ? '原始条件' : 'Given settings'}`,
      });
      box.appendChild(html(doc, 'p', { class: 'dt2-dc-tip' }, [
        zh ? '题图只显示作答前的初始状态；揭晓后显示同一组条件的计算时刻。' : 'Shows only the initial state before answering.',
      ]));
    }
    root.appendChild(box);
  }

  function drawCircuit(d: Circuit): void {
    clearInner();
    if (!answered || drawnOnly(d)) {
      const box = html(doc, 'div', { class: 'dt2-dc', 'data-dc-mode': 'question' });
      box.appendChild(renderDrawing(doc, { circuit: copyCircuit(d, !answered) }, abort.signal, zh ? 'zh' : 'en'));
      root.appendChild(box);
      return;
    }
    let at = 0;
    let open = !(options.compact ?? false);
    let explore = false;
    const s = solveDC(d);
    if (!s.ok) {
      const box = html(doc, 'div', { class: 'dt2-dc' });
      box.appendChild(renderDrawing(doc, { circuit: d }, abort.signal, zh ? 'zh' : 'en'));
      box.appendChild(html(doc, 'p', { role: 'alert' }, [s.issue[zh ? 0 : 1]]));
      root.appendChild(box);
      return;
    }
    const rows = reading(d, s, zh);
    const box = html(doc, 'div', { class: 'dt2-dc', 'data-dc-mode': 'explain' });

    const drawExplanation = (): void => {
      workpad?.destroy();
      workpad = null;
      root.replaceChildren();
      if (explore) {
        workpad = createWorkpad(root, {
          original: d, zh,
          close: () => { explore = false; drawExplanation(); },
          back: zh ? '回到原题' : 'Back to question',
        });
        return;
      }
      const row = rows[at] ?? rows[0]!;
      const temp = open ? row.lifted : undefined;
      box.replaceChildren();
      box.appendChild(renderDrawing(doc, {
        circuit: temp?.circuit ?? d,
        result: open ? temp?.result ?? s : undefined,
        emphasis: open ? row.parts : [],
        pins: open ? row.pins : [],
        paths: open,
        running: open,
      }, abort.signal, zh ? 'zh' : 'en'));

      const btn = (text: string, action: string, fn: () => void, disabled = false): HTMLButtonElement => {
        const b = html(doc, 'button', { type: 'button', class: 'dt2-dc-btn', 'data-dc-action': action, ...(disabled ? { disabled: 'disabled' } : {}) }, [text]);
        b.addEventListener('click', () => { if (!disabled) fn(); }, { signal: abort.signal });
        return b;
      };

      if (open) {
        const why = html(doc, 'div', { class: 'dt2-dc-why', 'aria-live': 'polite', 'data-dc-step': at + 1 }, [
          html(doc, 'strong', {}, [row.title]),
        ]);
        if (rows.length > 1) why.appendChild(html(doc, 'span', { class: 'dt2-dc-counter' }, [`${at + 1} / ${rows.length}`]));
        if (row.tex) {
          const eq = html(doc, 'div', { class: 'dt2-dc-eq' });
          renderMathInto(eq, `$${row.tex}$`);
          why.appendChild(eq);
        }
        why.appendChild(html(doc, 'p', {}, [row.text]));
        box.appendChild(why);
      }

      const foot = html(doc, 'div', { class: 'dt2-dc-row dt2-dc-foot' });
      const nav = html(doc, 'div', { class: 'dt2-dc-row' });
      if (!open) {
        nav.appendChild(btn(zh ? '沿图看解法' : 'Trace the solution', 'open-steps', () => { open = true; drawExplanation(); }));
      } else {
        if (rows.length > 1) {
          nav.appendChild(btn(zh ? '上一步' : 'Back', 'prev-step', () => { at = Math.max(0, at - 1); drawExplanation(); }, at === 0));
          if (at < rows.length - 1) {
            nav.appendChild(btn(zh ? '下一步' : 'Next step', 'next-step', () => { at = Math.min(rows.length - 1, at + 1); drawExplanation(); }));
          } else {
            nav.appendChild(btn(zh ? '从头看' : 'Start over', 'restart-steps', () => { at = 0; drawExplanation(); }));
          }
        }
        if (options.compact) nav.appendChild(btn(zh ? '收起' : 'Collapse', 'collapse-steps', () => { open = false; drawExplanation(); }));
      }
      foot.appendChild(nav);
      foot.appendChild(btn(zh ? '自己试试' : 'Experiment', 'explore', () => { explore = true; drawExplanation(); }));
      box.appendChild(foot);
      root.replaceChildren(box);
    };
    drawExplanation();
  }

  const redraw = (): void => {
    if (options.lab) drawLab(options.lab);
    else if (options.circuit) drawCircuit(options.circuit);
    else clearInner();
  };
  redraw();

  let disposed = false;
  return {
    el: root,
    setAnswered(next: boolean) {
      if (disposed || answered === next) return;
      answered = next;
      redraw();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      clearInner();
      root.remove();
    },
  };
}

export type { Params };
