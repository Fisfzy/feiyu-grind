import type { Circuit, Part } from '@/core/model/circuit/plan';
import { copyCircuit, meter, num, partName, resistive, units } from '@/core/model/circuit/plan';
import type { Solved } from '@/core/model/circuit/solve';
import { measured, solveDC } from '@/core/model/circuit/solve';
import { ensureSvgEnvironment } from '@/labs/runtime/svg-env';

import type { Change, Tool } from './connect';
import { addMeter, amend, connect, detach, moveMeter } from './connect';
import { renderDrawing } from './drawing';
import { renderJunction } from './junction';
import { html } from './svg';

export interface WorkpadOptions {
  original: Circuit;
  close?: () => void;
  back?: string;
  focus?: string;
  first?: string;
  junction?: string;
  zh?: boolean;
  onChange?: (circuit: Circuit) => void;
}

export interface WorkpadController {
  readonly el: HTMLElement;
  getCircuit(): Circuit;
  getHistoryLength(): number;
  destroy(): void;
}

export const edgeValue = (p: Part, s: Solved, zh: boolean): string => {
  const r = s.part[p.id]!;
  const volts = num(r.volts) + ' V';
  const amps = num(r.amps) + ' A';
  switch (p.kind) {
    case 'ammeter': return amps;
    case 'voltmeter': return volts;
    case 'source': return (zh ? '供电 ' : 'Supplies ') + num(s.total) + ' A';
    case 'switch': return p.closed ? (zh ? '闭合 · ' : 'Closed · ') + amps : (zh ? '断开 · ' : 'Open · ') + volts;
    case 'lamp': return `${num(r.watts)} W · ${num(Math.abs(r.amps))} A`;
    default: return `${num(Math.abs(r.amps))} A · ${num(Math.abs(r.volts))} V`;
  }
};

const directory: [Tool, string, string][] = [
  ['wire', '导线', 'Wire'], ['resistor', '电阻', 'Resistor'], ['lamp', '灯泡', 'Lamp'], ['switch', '开关', 'Switch'],
  ['ammeter', '电流表', 'Ammeter'], ['voltmeter', '电压表', 'Voltmeter'], ['source', '电源', 'Source'], ['remove', '拆除', 'Remove'],
];

function bare(original: Circuit): Circuit {
  const base = copyCircuit(original);
  delete base.hide;
  return base;
}

export function createWorkpad(container: HTMLElement, options: WorkpadOptions): WorkpadController {
  ensureSvgEnvironment();
  const doc = container.ownerDocument;
  const zh = options.zh ?? true;
  const choose = (cn: string, en: string): string => (zh ? cn : en);
  const btnCls = 'dt2-dc-btn';
  const outerAbort = new AbortController();
  let renderAbort = new AbortController();

  const base = bare(options.original);
  const pressed = base.parts.find((p) => p.id === options.first);
  let history: Circuit[] = pressed?.kind === 'switch' ? [base, amend(base, pressed.id, { closed: !pressed.closed })] : [base];
  let selectedId = options.first ?? options.focus ?? options.original.find?.id;
  let watched: string | undefined = options.junction;
  let running = true;
  let moving = false;
  let tool: Tool | undefined;
  let anchor: string | undefined;
  let message = '';
  let scale: number | undefined;
  let typing: { key: string; text: string } | undefined;

  const root = html(doc, 'section', { class: 'dt2-dc dt2-dc-pad', 'data-dc-mode': 'try', tabindex: '-1' });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (tool || moving) hand(undefined);
    else options.close?.();
  }, { signal: outerAbort.signal });
  container.appendChild(root);

  function current(): Circuit {
    return history[history.length - 1]!;
  }

  function update(c: Circuit): void {
    history = [...history.slice(-39), c];
    message = '';
    typing = undefined;
    options.onChange?.(c);
  }

  function hand(next?: Tool): void {
    watched = undefined;
    moving = false;
    anchor = undefined;
    tool = next;
    message = '';
    draw();
  }

  function swap(edit: Change): void {
    anchor = undefined;
    scale = undefined;
    if (edit.ok) {
      watched = undefined;
      moving = false;
      update(edit.circuit);
      if (edit.select) selectedId = edit.select;
    } else {
      message = edit.issue[zh ? 0 : 1];
    }
    draw();
  }

  function attach(q: string, r?: string): void {
    if (!tool) return;
    const from = r ? q : anchor;
    const to = r ?? q;
    if (from === to) {
      anchor = undefined;
      message = '';
      draw();
      return;
    }
    if (!from) {
      anchor = to;
      message = '';
      draw();
      return;
    }
    swap(connect(current(), tool, from, to));
  }

  function tap(key: string): void {
    const d = current();
    const p = d.parts.find((part) => part.id === key);
    if (!p) return;
    const part = selectedPart();
    if (moving && part) { swap(moveMeter(d, part, p)); return; }
    if (tool === 'remove') { swap(detach(d, p.id)); return; }
    if (tool) return;
    message = '';
    selectedId = key;
    scale = undefined;
    if (p.kind === 'switch') update(amend(d, key, { closed: !p.closed }));
    draw();
  }

  function selectedPart(): Part | undefined {
    const d = current();
    return d.parts.find((p) => p.id === selectedId) ?? d.parts.find(resistive) ?? d.parts[0];
  }

  function drawKnob(part: Part, reference: Part | undefined, signal: AbortSignal): HTMLElement {
    const volts = part.kind === 'source';
    const unit = volts ? 'V' : 'Ω';
    const max = volts ? 1e6 : 1e9;
    const value = part.value!;
    const lo = 1e-6;
    const labelText = part.id + (zh ? (volts ? ' 电压' : ' 电阻') : volts ? ' voltage' : ' resistance');
    const valid = (v: number): boolean => v >= lo && v <= max;
    const baseVal = scale ?? reference?.value ?? value;
    const span = Math.min(max, Math.max(baseVal * 2, value, lo * 10));
    const step = Math.max(lo, 10 ** Math.floor(Math.log10(span) - 2));
    const low = Math.min(baseVal, Math.max(lo, step));
    const wrap = html(doc, 'div', { 'data-knob-for': part.id });
    const row = html(doc, 'div', { class: 'dt2-dc-knob' });
    const range = html(doc, 'input', { type: 'range', 'aria-label': labelText, min: low, max: span, step, value });
    range.setAttribute('data-knob-range', part.id);
    const exact = html(doc, 'input', {
      type: 'number', inputmode: 'decimal', min: lo, max, step: 'any',
      value: typing?.key === part.id + part.kind ? typing.text : value,
      'aria-label': labelText + (zh ? ' 精确值' : ' exact'),
      'data-knob-exact': part.id,
      'data-focus-key': `knob-${part.id}`,
    });
    const applyValue = (v: number): void => {
      if (!reference && scale === undefined) scale = part.value;
      if (v !== part.value) update(amend(current(), part.id, { value: v }));
    };
    range.addEventListener('input', () => {
      typing = undefined;
      applyValue(Number(range.value));
      draw();
    }, { signal });
    exact.addEventListener('input', () => {
      const str = exact.value;
      typing = { key: part.id + part.kind, text: str };
      if (valid(Number(str))) {
        applyValue(Number(str));
        draw();
      } else {
        message = zh ? `请输入 0.000001 到 ${max}，图上仍是 ${value} ${unit}。` : `Enter 0.000001 through ${max}. The drawing still uses ${value} ${unit}.`;
        draw();
      }
    }, { signal });
    exact.addEventListener('blur', () => {
      if (typing === undefined || valid(Number(typing.text))) typing = undefined;
    }, { signal });
    row.append(range, exact, html(doc, 'span', {}, [unit]));
    wrap.appendChild(row);
    if (typing?.key === part.id + part.kind && !valid(Number(typing.text))) {
      wrap.appendChild(html(doc, 'p', { role: 'alert', class: 'dt2-dc-error', 'data-knob-error': 'true' }, [message]));
    }
    return wrap;
  }

  function drawDelta(d: Circuit, s: Solved, original: Circuit, part: Part): HTMLElement | null {
    const before = solveDC(original);
    if (!before.ok) return null;
    const id = d.find?.id;
    const v = measured(d, s);
    const old = measured(original, before);
    const q = d.find?.quantity;
    const total = zh ? '总电流' : 'Supply';
    const changed = num(s.total) !== num(before.total);
    const changeAtTarget = old !== undefined && v !== undefined && id === original.find?.id && num(old) !== num(v);
    if (meter(part) && !changed && !changeAtTarget) {
      const note = part.kind === 'ammeter'
        ? choose('理想电流表内阻为 0。', 'The ideal ammeter has zero resistance. ')
        : choose('理想电压表不分走电流。', 'The ideal voltmeter draws no current. ');
      return html(doc, 'p', { class: 'dt2-dc-tip' }, [note + (zh ? `总电流仍是 ${num(s.total)} A。` : `The total is still ${num(s.total)} A.`)]);
    }
    const fell = changed && s.total < before.total && v !== undefined && old !== undefined && v > old && q === 'current' && Boolean(id)
      && s.part[id!] && before.part[id!] && Math.abs(s.part[id!]!.volts) > Math.abs(before.part[id!]!.volts);
    const box = html(doc, 'div', { class: 'dt2-dc-changes', 'data-dc-changes': 'true' });
    if (changed) box.appendChild(html(doc, 'span', {}, [`${total} · ${num(before.total)} → ${num(s.total)} A`]));
    if (q && id && changeAtTarget) {
      box.appendChild(html(doc, 'span', {}, [`${id} · ${num(old)} → ${num(v)} ${units[q]}`]));
    }
    if (fell) {
      box.appendChild(html(doc, 'span', {}, [zh
        ? `${id} 两端从 ${num(Math.abs(before.part[id!]!.volts))} 升到 ${num(Math.abs(s.part[id!]!.volts))} V。`
        : `The voltage across ${id} rose from ${num(Math.abs(before.part[id!]!.volts))} to ${num(Math.abs(s.part[id!]!.volts))} V.`]));
    }
    return box;
  }

  function draw(): void {
    renderAbort.abort();
    renderAbort = new AbortController();
    const { signal } = renderAbort;
    const activeFocusKey = (doc.activeElement as HTMLElement | null)?.getAttribute?.('data-focus-key') ?? undefined;

    const d = current();
    const s = solveDC(d);
    const inspect = s.ok && !tool && !moving && watched && s.graph.dots.includes(watched) ? watched : undefined;
    const part = selectedPart();
    const reference = part && options.original.parts.find((q) => q.id === part.id);
    const changedJson = JSON.stringify({ circuit: d }) !== JSON.stringify({ circuit: base });
    if (changedJson) root.setAttribute('data-own', JSON.stringify({ circuit: d }));
    else root.removeAttribute('data-own');

    const button = (label: string, onClick: () => void, extra: Record<string, string | boolean | undefined> = {}): HTMLButtonElement => {
      const b = html(doc, 'button', { type: 'button', class: btnCls, ...extra }, [label]);
      b.addEventListener('click', onClick, { signal });
      return b;
    };

    const topRow = html(doc, 'div', { class: 'dt2-dc-row' }, [
      button(tool ? choose('看读数', 'Read') : choose('改接线', 'Edit wiring'), () => hand(tool ? undefined : 'wire'), {
        'data-dc-action': 'edit-wiring', 'aria-pressed': String(Boolean(tool)), 'data-focus-key': 'edit',
      }),
      button(choose('撤销', 'Undo'), () => {
        if (anchor) { anchor = undefined; draw(); return; }
        if (history.length > 1) { history = history.slice(0, -1); typing = undefined; options.onChange?.(current()); }
        draw();
      }, { 'data-dc-action': 'undo', disabled: history.length === 1 && !anchor, 'data-focus-key': 'undo' }),
    ]);
    const backBtn = button(options.back ?? choose('回到题目', 'Back'), () => options.close?.(), { 'data-dc-action': 'close', 'data-dt2-restore': '', style: 'margin-inline-start:auto' });
    topRow.appendChild(backBtn);

    root.replaceChildren(topRow);

    if (moving && part) {
      const row = html(doc, 'div', { class: 'dt2-dc-builder' }, [
        html(doc, 'span', {}, [choose(`点要用 ${part.id} 测量的电阻或灯泡。`, `Tap the lamp or resistor to measure with ${part.id}.`)]),
        button(choose('取消', 'Cancel'), () => hand(undefined)),
      ]);
      root.appendChild(row);
    }

    if (tool) {
      const builder = html(doc, 'div', { class: 'dt2-dc-builder' });
      const select = html(doc, 'select', { 'aria-label': choose('接线工具', 'Wiring tool'), 'data-dc-tool-select': 'true', 'data-focus-key': 'tool-select' });
      for (const [k, ch, en] of directory) {
        const opt = html(doc, 'option', { value: k }, [choose(ch, en)]);
        if (k === tool) opt.selected = true;
        select.appendChild(opt);
      }
      select.addEventListener('change', () => hand(select.value as Tool), { signal });
      const toolNote = tool === 'remove'
        ? choose('点元件或线段拆下它。', 'Tap a part or a wire to remove it.')
        : anchor
          ? choose(`已选 ${anchor}。再点同一行或列的另一端。`, `From ${anchor}, select a second pin in its row or column.`)
          : choose('点两个接线端，或从一个拖到另一个。先点电源或电表的正端。', 'Tap two pins or drag between them. Start at + for sources and meters.');
      builder.append(select, html(doc, 'span', { 'data-dc-tool-note': 'true' }, [toolNote]));
      root.appendChild(builder);
    }

    const drawingHost = html(doc, 'div', { class: 'dsh-grind-dc-drawing-host' });
    const drawing = renderDrawing(doc, {
      circuit: d,
      result: s.ok ? s : undefined,
      paths: !tool,
      running: !tool && !moving && running,
      ...(inspect ? { watch: inspect } : {}),
      ...(s.ok && !tool && !moving ? { inspect: (at: string) => { watched = at === watched ? undefined : at; draw(); } } : {}),
      emphasis: tool || inspect ? [] : moving ? d.parts.filter(resistive).map((p) => p.id) : part ? [part.id] : [],
      ...(!tool || tool === 'remove' ? { select: tap } : {}),
      ...(tool === 'remove'
        ? { wire: (i: number) => swap(detach(current(), i)) }
        : tool ? { connect: attach, ...(anchor ? { anchor } : {}) } : {}),
    }, signal, zh ? 'zh' : 'en');
    drawingHost.appendChild(drawing);
    root.appendChild(drawingHost);

    if (s.ok && inspect) {
      const kcl = renderJunction(doc, { d, s, at: inspect, close: () => { watched = undefined; draw(); }, signal }, zh ? 'zh' : 'en');
      if (kcl) root.appendChild(kcl);
    }

    const errText = message || (!s.ok ? s.issue[zh ? 0 : 1] : '');
    if (errText) {
      root.appendChild(html(doc, 'p', { class: 'dt2-dc-error', role: 'alert', 'data-dc-error': 'true' }, [errText]));
    }

    if (tool) {
      root.appendChild(html(doc, 'div', { class: 'dt2-dc-row' }, [
        button(tool === 'remove' ? choose('接导线', 'Wire') : choose('拆除', 'Remove'), () => hand(tool === 'remove' ? 'wire' : 'remove'), {
          'aria-pressed': String(tool === 'remove'), 'data-dc-action': 'toggle-remove',
        }),
        button(choose('只留电源重接', 'Keep supply only'), () => {
          const source = current().parts.find((q) => q.kind === 'source');
          update({ parts: source ? [{ ...source }] : [] });
          hand('wire');
        }, { 'data-dc-action': 'keep-source' }),
      ]));
    }

    if (!tool && !moving && part) {
      const row = html(doc, 'div', { class: 'dt2-dc-row', 'aria-live': 'polite' }, [
        html(doc, 'strong', {}, [`${part.id} · ${partName(part, zh)}`]),
      ]);
      if (s.ok) {
        row.appendChild(html(doc, 'b', { class: 'dt2-dc-value', 'data-dc-reading': part.id }, [edgeValue(part, s, zh)]));
      }
      row.appendChild(button(running ? choose('停住标记', 'Pause markers') : choose('播放标记', 'Show flow'), () => { running = !running; draw(); }));
      root.appendChild(row);

      if (part.value !== undefined) root.appendChild(drawKnob(part, reference, signal));

      const actions = html(doc, 'div', { class: 'dt2-dc-row' });
      if (resistive(part)) {
        actions.append(
          button(choose('串入电流表', 'Insert ammeter'), () => swap(addMeter(current(), part, 'ammeter')), { 'data-dc-action': 'insert-ammeter' }),
          button(choose('并接电压表', 'Add voltmeter'), () => swap(addMeter(current(), part, 'voltmeter')), { 'data-dc-action': 'add-voltmeter' }),
        );
      }
      if (part.kind === 'switch') {
        actions.appendChild(button(part.closed ? choose('断开', 'Open') : choose('闭合', 'Close'), () => tap(part.id), { 'data-dc-action': 'toggle-switch' }));
      }
      if (meter(part)) {
        actions.appendChild(button(choose('换个测点', 'Move meter'), () => { moving = true; message = ''; draw(); }, { 'data-dc-action': 'move-meter' }));
      }
      if (meter(part) || part.kind === 'source') {
        actions.appendChild(button(choose('对调正负端', 'Reverse polarity'), () => { update(amend(current(), part.id, { a: part.b, b: part.a })); draw(); }, { 'data-dc-action': 'reverse-polarity' }));
      }
      root.appendChild(actions);

      if (!inspect) {
        const delta = s.ok && history.length > 1 ? drawDelta(d, s, base, part) : null;
        if (delta && delta.childNodes.length) root.appendChild(delta);
        else {
          root.appendChild(html(doc, 'p', { class: 'dt2-dc-tip' }, [
            choose('点元件读数，点开关切换。箭头表示电流方向。', 'Tap a part to measure or a switch to toggle. Arrows show conventional current.')
              + (s.ok && s.graph.dots.length ? choose('点圆圈里的接点，看电流往哪儿分。', ' Tap a circled junction to follow the split.') : ''),
          ]));
        }
      }
    }
    if (!part && !tool) {
      root.appendChild(html(doc, 'p', { class: 'dt2-dc-tip' }, [choose('点「改接线」放入元件。', 'Choose Edit wiring to place components.')]));
    }

    if (activeFocusKey) {
      const next = root.querySelector<HTMLElement>(`[data-focus-key="${activeFocusKey}"]`);
      next?.focus({ preventScroll: true });
    }
  }

  draw();
  return {
    el: root,
    getCircuit: () => copyCircuit(current()),
    getHistoryLength: () => history.length,
    destroy() {
      renderAbort.abort();
      outerAbort.abort();
      root.remove();
    },
  };
}
