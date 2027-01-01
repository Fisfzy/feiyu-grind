import { drawnOnly } from '@/core/model/circuit/drawn';
import type { Rewire } from '@/core/model/circuit/lesson';
import { predictDC, rewired } from '@/core/model/circuit/lesson';
import type { Circuit, Schematic } from '@/core/model/circuit/plan';
import { num } from '@/core/model/circuit/plan';
import { measured, solveDC } from '@/core/model/circuit/solve';
import { circuitStart, levelOf, solve } from '@/core/model/lecture/circuit';
import type { CircuitAction } from '@/core/model/lecture/types';
import { renderMathInto } from '@/labs/native/shims';
import { ensureSvgEnvironment } from '@/labs/runtime/svg-env';

import { renderDrawing } from './drawing';
import type { CircuitContext } from './pending';
import { derivedTrace, pendingCircuit } from './pending';
import { html, svg } from './svg';
import type { WorkpadController } from './workpad';
import { createWorkpad } from './workpad';

export interface BulbBoardOptions {
  action: CircuitAction;
  zh?: boolean;
  interactive?: boolean;
  onChange?: (action: CircuitAction) => void;
}

export interface SimpleController<T> {
  readonly el: HTMLElement;
  getState(): T;
  destroy(): void;
}

export interface BulbBoardState {
  action: CircuitAction;
  closed: boolean;
  total: number;
  levels: (0 | 1 | 2)[];
}

/** Native bulb board: series/parallel wiring, volts, open/closed switch and unscrewed/failed bulbs. */
export function mountBulbBoard(container: HTMLElement, options: BulbBoardOptions): SimpleController<BulbBoardState> {
  const doc = container.ownerDocument;
  const zh = options.zh ?? true;
  let action: CircuitAction = { ...options.action, out: [...(options.action.out ?? [])] };
  let closed = circuitStart(action).closed;
  const root = html(doc, 'div', { class: 'dt2-dc dsh-grind-bulb-board' });
  container.appendChild(root);

  const draw = (): void => {
    const out = action.out ?? [];
    const state = { wiring: action.wiring, volts: action.volts, out, closed };
    const solved = solve(action.ohms, state);
    const levels = solved.lamps.map(levelOf);
    const allDark = solved.total === 0;
    root.replaceChildren();
    root.setAttribute('data-wiring', action.wiring);
    root.setAttribute('data-total', num(solved.total));

    if (action.label) root.appendChild(html(doc, 'strong', {}, [action.label]));
    const svgRoot = svg(doc, 'svg', { viewBox: '0 0 560 230', class: 'dsh-grind-wb-svg', role: 'img', 'aria-label': action.label ?? (zh ? '灯泡电路' : 'Bulb circuit'), fill: 'currentColor', 'data-bulb-drawing': '' });
    const w = 520, h = 120, left = 20, top = 40;
    svgRoot.append(
      svg(doc, 'line', { x1: left, y1: top, x2: left + w, y2: top, stroke: 'currentColor', 'stroke-width': 2 }),
      svg(doc, 'line', { x1: left, y1: top + h, x2: left + w, y2: top + h, stroke: 'currentColor', 'stroke-width': 2 }),
      svg(doc, 'line', { x1: left, y1: top, x2: left, y2: top + 40, stroke: 'currentColor', 'stroke-width': 2 }),
      svg(doc, 'line', { x1: left, y1: top + 70, x2: left, y2: top + h, stroke: 'currentColor', 'stroke-width': 2 }),
      svg(doc, 'line', { x1: left - 10, y1: top + 40, x2: left + 10, y2: top + 40, stroke: 'currentColor', 'stroke-width': 3 }),
      svg(doc, 'line', { x1: left - 5, y1: top + 50, x2: left + 5, y2: top + 50, stroke: 'currentColor', 'stroke-width': 2 }),
    );
    const voltsText = svg(doc, 'text', { x: left - 4, y: top + 72, 'text-anchor': 'end', 'font-size': 12 }, [`${action.volts}V`]);
    svgRoot.appendChild(voltsText);

    const positions: { x: number; y: number }[] = [];
    if (action.wiring === 'series') {
      action.ohms.forEach((_, i) => positions.push({ x: 110 + i * ((w - 120) / Math.max(1, action.ohms.length - 1 || 1)), y: top }));
    } else {
      action.ohms.forEach((_, i) => {
        const x = 140 + i * 130;
        positions.push({ x, y: top + h / 2 });
        svgRoot.appendChild(svg(doc, 'line', { x1: x, y1: top, x2: x, y2: top + 18, stroke: 'currentColor', 'stroke-width': 2 }));
        svgRoot.appendChild(svg(doc, 'line', { x1: x, y1: top + h - 18, x2: x, y2: top + h, stroke: 'currentColor', 'stroke-width': 2 }));
      });
    }
    positions.forEach((pos, i) => {
      const lamp = solved.lamps[i]!;
      const level = levels[i]!;
      const isOut = out.includes(i + 1);
      const group = svg(doc, 'g', {
        'data-spot': `sb${i}`, 'data-label': zh ? `灯泡 ${i + 1}` : `Bulb ${i + 1}`, 'data-bulb': i + 1, 'data-out': isOut ? 'true' : 'false', 'data-level': level,
        transform: `translate(${pos.x}, ${pos.y})`,
      });
      group.append(
        svg(doc, 'path', {
          d: 'M-8.5 -11C-8.5 -19 -21 -23 -21 -38A21 21 0 1 1 21 -38C21 -23 8.5 -19 8.5 -11Z',
          fill: level === 0 ? 'var(--background-secondary, #eee)' : '#ffd23f',
          'fill-opacity': level === 0 ? 1 : level === 1 ? 0.55 : 0.95,
          stroke: isOut ? 'var(--color-red, #d14b4b)' : 'currentColor',
          'stroke-width': 1.8,
          ...(isOut ? { 'stroke-dasharray': '4 3' } : {}),
        }),
        svg(doc, 'rect', { x: -9, y: -12, width: 18, height: 8, rx: 2, fill: 'var(--background-modifier-border, #ccc)' }),
        svg(doc, 'text', { x: 0, y: 20, 'text-anchor': 'middle', 'font-size': 11 }, [`#${i + 1} ${num(lamp.amps, 3)}A`]),
      );
      svgRoot.appendChild(group);
    });
    const totalText = svg(doc, 'text', { x: left + w, y: top + h + 24, 'text-anchor': 'end', 'font-size': 12 }, [
      `${zh ? '总电流' : 'Total'} ${num(solved.total, 4)} A · ${action.wiring}`,
    ]);
    svgRoot.appendChild(totalText);
    root.appendChild(svgRoot);

    root.appendChild(html(doc, 'div', { class: 'dt2-dc-tip' }, [
      zh ? `每灯电流：${solved.lamps.map((l) => num(l.amps, 3) + ' A').join('，')}` : `Lamp currents: ${solved.lamps.map((l) => num(l.amps, 3) + ' A').join(', ')}`,
    ]));
    if (allDark) {
      root.appendChild(html(doc, 'p', { role: 'status', 'data-circuit-dark': 'true' }, [
        out.length ? (zh ? '有灯泡拧下或损坏，通路中断。' : 'A bulb is removed or faulty; the circuit is dark.')
          : !closed ? (zh ? '开关断开，电路中没有电流。' : 'The switch is open; no current flows.') : '',
      ]));
    }
    if (options.interactive !== false) {
      const row = html(doc, 'div', { class: 'dt2-dc-row' });
      const switchBtn = html(doc, 'button', { type: 'button', class: 'dt2-dc-btn', 'data-bulb-action': 'switch', 'aria-pressed': String(closed) }, [
        closed ? (zh ? '断开开关' : 'Open switch') : (zh ? '闭合开关' : 'Close switch'),
      ]);
      switchBtn.addEventListener('click', () => { closed = !closed; draw(); });
      row.appendChild(switchBtn);
      action.ohms.forEach((_, i) => {
        const isOut = out.includes(i + 1);
        const b = html(doc, 'button', { type: 'button', class: 'dt2-dc-btn', 'data-bulb-fault': i + 1, 'aria-pressed': String(isOut) }, [
          isOut ? (zh ? `装回 #${i + 1}` : `Fit #${i + 1}`) : (zh ? `拧下 #${i + 1}` : `Unscrew #${i + 1}`),
        ]);
        b.addEventListener('click', () => {
          const now = action.out ?? [];
          const nextOut = now.includes(i + 1) ? now.filter((n) => n !== i + 1) : [...now, i + 1];
          action = { ...action, out: nextOut };
          options.onChange?.({ ...action, out: [...nextOut] });
          draw();
        });
        row.appendChild(b);
      });
      root.appendChild(row);
    }
  };
  draw();

  let disposed = false;
  return {
    el: root,
    getState: () => ({ action: { ...action, out: [...(action.out ?? [])] }, closed, total: solve(action.ohms, { ...circuitStart(action), out: action.out ?? [], closed }).total, levels: solve(action.ohms, { ...circuitStart(action), out: action.out ?? [], closed }).lamps.map(levelOf) }),
    destroy() {
      if (disposed) return;
      disposed = true;
      root.remove();
    },
  };
}

export interface SchematicBoardOptions {
  schematic: Schematic | Circuit;
  moves?: readonly Rewire[];
  context?: CircuitContext;
  guess?: boolean;
  onDecide?: (guess: number[] | null) => void;
  zh?: boolean;
  editable?: boolean;
}

export interface SchematicBoardState {
  circuit: Circuit;
  solved: boolean;
  ownCircuit: Circuit | null;
}

/** Folds teacher rewiring moves; learner rewiring stays local in the workpad. */
export function mountSchematicBoard(container: HTMLElement, options: SchematicBoardOptions): SimpleController<SchematicBoardState> {
  ensureSvgEnvironment();
  const doc = container.ownerDocument;
  const zh = options.zh ?? true;
  const isSchematic = (x: Schematic | Circuit): x is Schematic => 'circuit' in x;
  const baseAction: Schematic = isSchematic(options.schematic)
    ? options.schematic
    : { type: 'schematic', id: 'custom', circuit: options.schematic };
  const moves = options.moves ?? options.context?.item.moves.map(({ action }) => action) ?? [];
  const last = moves.at(-1);
  const before = last ? moves.slice(0, -1).reduce(rewired, baseAction) : baseAction;
  const folded = last ? rewired(before, last) : baseAction;
  const d = folded.circuit;
  const wiring = drawnOnly(d);
  const guess = options.guess ?? Boolean(baseAction.guess && !last);
  const blind = !guess && options.context && pendingCircuit(options.context);
  const mode = wiring ? 'wiring' : blind ? 'question' : guess ? 'predict' : 'board';
  const root = html(doc, 'div', { class: 'dt2-dc', 'data-dc-mode': mode });
  container.appendChild(root);

  let workpad: WorkpadController | null = null;
  let exploring = false;
  let revealed = !guess;
  let guessFeedbackText = '';
  let drawAbort = new AbortController();

  const closeWorkpad = (): void => {
    workpad?.destroy();
    workpad = null;
    exploring = false;
    draw();
  };

  const draw = (): void => {
    drawAbort.abort();
    drawAbort = new AbortController();
    if (exploring) {
      root.replaceChildren();
      workpad = createWorkpad(root, {
        original: d, zh,
        ...(d.find?.id ? { focus: d.find.id } : {}),
        close: closeWorkpad,
        back: zh ? '回到板书' : 'Back to the board',
      });
      return;
    }
    workpad?.destroy();
    workpad = null;
    root.replaceChildren();
    if (wiring) {
      if (folded.label) renderMathInto(root.appendChild(html(doc, 'strong')), folded.label);
      const fresh = last?.circuit && !last.trace
        ? d.parts.filter((p) => !before.circuit.parts.some((q) => q.id === p.id && q.kind === p.kind)).map((p) => p.id)
        : [];
      root.appendChild(renderDrawing(doc, {
        circuit: d,
        emphasis: fresh.length ? fresh : folded.trace?.split('-') ?? [],
        along: !fresh.length,
      }, drawAbort.signal, zh ? 'zh' : 'en'));
      return;
    }
    const p = d.parts.find((q) => q.id === folded.trace);
    if (blind && options.context) {
      const emphasis = p?.kind === 'resistor' && derivedTrace(options.context) === p.id ? [p.id] : [];
      root.appendChild(renderDrawing(doc, { circuit: d, emphasis }, drawAbort.signal, zh ? 'zh' : 'en'));
      return;
    }
    const s = solveDC(d);
    if (!s.ok) {
      root.appendChild(html(doc, 'p', { role: 'alert' }, [s.issue[zh ? 0 : 1]]));
      return;
    }
    if (folded.label && revealed) renderMathInto(root.appendChild(html(doc, 'strong')), folded.label);
    const notes = (d.nodes ?? []).filter((q) => folded.trace === 'nodes' || folded.trace === q.name);
    const pins = notes.map((q) => q.at);
    const netText = notes.length
      ? notes.map((n) => `${n.name} · ${num(s.volts[n.at]!)} V`).join('　')
      : p ? `${p.id} · ${num(s.part[p.id]!.amps, 4)} A` : (zh ? '总电流 ' : 'Supply ') + `${num(s.total)} A`;
    root.appendChild(renderDrawing(doc, {
      circuit: d,
      result: revealed ? s : undefined,
      emphasis: revealed && p ? [p.id] : [],
      pins: revealed ? pins : [],
      paths: revealed,
      running: revealed,
      ...(revealed && options.editable !== false ? { inspect: () => { exploring = true; draw(); } } : {}),
      ...(revealed ? { select: (id: string) => {
        const part = d.parts.find((item) => item.id === id);
        if (part) root.setAttribute('data-selected-part', part.id);
      } } : {}),
    }, drawAbort.signal, zh ? 'zh' : 'en'));

    if (!revealed) {
      const row = html(doc, 'form', { class: 'dt2-dc-row' });
      const input = html(doc, 'input', { type: 'number', step: 'any', 'data-dc-guess-input': 'true', 'aria-label': zh ? '预测读数' : 'Predicted reading' });
      const revealBtn = html(doc, 'button', { type: 'submit', class: 'dt2-dc-btn', 'data-dc-action': 'reveal-guess' }, [zh ? '揭晓读数' : 'Reveal']);
      const feedback = html(doc, 'p', { class: 'dt2-dc-note', 'data-dc-guess-feedback': 'true', 'aria-live': 'polite' });
      row.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!input.value.trim()) {
          revealed = true;
          draw();
          options.onDecide?.(null);
          return;
        }
        const n = input.valueAsNumber;
        if (!Number.isFinite(n)) {
          feedback.textContent = zh ? '请先输入一个数值。' : 'Enter a number first.';
          return;
        }
        const result = predictDC(folded, [n], zh ? 'zh' : 'en');
        revealed = true;
        guessFeedbackText = `${result.close ? (zh ? '猜对了。' : 'Correct. ') : (zh ? '再想想。' : 'Not quite. ')}${result.text}`;
        root.setAttribute('data-guess-close', String(result.close));
        draw();
        options.onDecide?.([n]);
      }, { signal: drawAbort.signal });
      row.append(input, revealBtn);
      root.append(row, feedback);
    } else {
      if (guessFeedbackText) root.appendChild(html(doc, 'p', { class: 'dt2-dc-note', 'data-dc-guess-feedback': 'true', 'aria-live': 'polite' }, [guessFeedbackText]));
      const summary = notes.length || p ? netText : (zh ? '总电流 ' : 'Supply ') + `${num(s.total)} A`;
      root.appendChild(html(doc, 'div', { class: 'dt2-dc-tip', 'data-dc-summary': 'true' }, [
        `${summary} · ${zh ? '电源供电' : 'Total'} ${num(s.total)} A · ${measured(d, s) ?? ''}`,
      ]));
    }
    if (revealed && options.editable !== false) {
      const editBtn = html(doc, 'button', { type: 'button', class: 'dt2-dc-btn', 'data-dc-action': 'open-workpad' }, [zh ? '改接线' : 'Edit wiring']);
      editBtn.addEventListener('click', () => { exploring = true; draw(); }, { signal: drawAbort.signal });
      root.appendChild(editBtn);
    }
  };
  draw();

  let disposed = false;
  return {
    el: root,
    getState: () => ({ circuit: d, solved: !wiring && solveDC(d).ok, ownCircuit: workpad ? workpad.getCircuit() : null }),
    destroy() {
      if (disposed) return;
      disposed = true;
      drawAbort.abort();
      workpad?.destroy();
      root.remove();
    },
  };
}
