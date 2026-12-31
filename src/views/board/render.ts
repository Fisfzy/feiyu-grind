import katex from 'katex';
import type { Component } from 'obsidian';

import { mountBulbBoard, mountSchematicBoard } from '../../circuit/board';
import { diagramFacts, } from '../../core/model/circuit/lesson';
import { pointRE, wireRE,xOf, yOf } from '../../core/model/circuit/plan';
import { judged, rightOf } from '../../core/model/lecture/ask';
import { circuitStart, levelOf,solve } from '../../core/model/lecture/circuit';
import type { Unit } from '../../core/model/lecture/ink';
import { bareTex, findSnippet, parseInk, plainMath, unitsOf } from '../../core/model/lecture/ink';
import { curveAt, findRoute, layoutDiagram, layoutPlot, slopeAt, tokenSpan } from '../../core/model/lecture/layout';
import { MOLECULES, placed,RADII } from '../../core/model/lecture/molecule';
import { modelOf, settings, stopTime } from '../../core/model/lecture/physics/registry';
import type { Vec } from '../../core/model/lecture/plane';
import { det, num, tailOf, tipOf } from '../../core/model/lecture/plane';
import { LOST_SAY } from '../../core/model/lecture/pointing';
import { bend,INDEX, MEDIA } from '../../core/model/lecture/ray';
import type { ScenePart } from '../../core/model/lecture/scene';
import { endsOf, sizeOf } from '../../core/model/lecture/scene';
import type {
  CircuitAction, Locale, PhysicsAction, PointAction, RayAction,
} from '../../core/model/lecture/types';
import type { Segment } from '../../core/model/lecture/types';
import {
  diagramValues, liveActionOf, physicsActionOf, planeStateAt, sceneStateOf, schematicOf, tableState,
} from '../../whiteboard/boardModel';
import type { Group, Item } from '../../whiteboard/fold';
import type { TranslateFn } from '../shared/i18n';
import type { DocumentRenderPort, ExperimentRenderPort } from './ports';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface LabLocalState {
  params: Record<string, number>;
  running: boolean;
  manualTime: number | null;
}

export interface RenderContext {
  readonly owner: Component;
  readonly t: TranslateFn;
  readonly locale: Locale;
  readonly activeBeat: number;
  readonly progressOf: (beat: number) => number;
  readonly elapsedMsOf: (beat: number) => number;
  readonly durationMsOf: (beat: number) => number;
  readonly onAnswer: (segmentId: string, reply: string | null) => void;
  readonly onWonder: (text: string, segmentId: string) => void;
  readonly onReplayPart: (segmentId: string) => void;
  readonly onCorrect: (segmentId: string) => void;
  readonly onRedraw: (segmentId: string, targetId: string) => void;
  readonly onPointMove?: (item: Extract<Item, { kind: 'plot' }>, point: PointAction, x: number, y: number) => void;
  readonly pointOverrides?: ReadonlyMap<string, { readonly x: number; readonly y: number }>;
  readonly getPicture: (pick: string) => { readonly title: string; readonly by: string; readonly license: string; readonly page: string; readonly src: string } | undefined;
  readonly requestPicture: (pick: string) => void;
  readonly renderExperiment?: ExperimentRenderPort;
  readonly renderDocument?: DocumentRenderPort;
  readonly labStore: Map<string, LabLocalState>;
  readonly onFrame?: (fn: () => void) => () => void;
}

export function renderGroup(container: HTMLElement, group: Group, segment: Segment | undefined, ctx: RenderContext): void {
  const doc = container.ownerDocument;
  const section = doc.createElement('section');
  section.className = 'dsh-grind-wb-group';
  section.setAttribute('data-kind', group.kind);
  section.setAttribute('data-group-key', group.key);
  section.setAttribute('data-correction', String(group.correction));
  section.id = `dsh-grind-${group.key.replace(/[^A-Za-z0-9_-]/g, '-')}`;

  const head = section.appendChild(doc.createElement('div'));
  head.className = 'dsh-grind-wb-group-head';
  const title = head.appendChild(doc.createElement('span'));
  title.textContent = group.title;
  const headButtons = head.appendChild(doc.createElement('div'));
  button(headButtons, ctx.owner, ctx.t('wb.replayPart'), () => ctx.onReplayPart(group.segmentId), 'dsh-grind-wb-replay');
  button(headButtons, ctx.owner, ctx.t('wb.correct'), () => ctx.onCorrect(group.segmentId), 'dsh-grind-wb-correct');

  if (group.correction) {
    const badge = section.appendChild(doc.createElement('div'));
    badge.className = 'dsh-grind-wb-note';
    badge.setAttribute('data-role', 'correction-badge');
    badge.textContent = ctx.locale === 'zh' ? '这里包含导师的更正' : 'This part corrects an earlier mistake';
  }

  if (group.instant) {
    const line = section.appendChild(doc.createElement('div'));
    line.className = 'dsh-grind-wb-line';
    renderInlineMath(line, group.instant);
  }

  if (segment?.lost?.length) {
    for (const lostIndex of segment.lost) {
      const notice = section.appendChild(doc.createElement('div'));
      notice.className = 'dsh-grind-wb-note';
      notice.setAttribute('data-lost-step', String(lostIndex));
      notice.textContent = LOST_SAY[ctx.locale];
      button(notice, ctx.owner, ctx.t('wb.redraw'), () => ctx.onRedraw(group.segmentId, `lost-${lostIndex}`));
    }
  }

  const grid = section.appendChild(doc.createElement('div'));
  grid.className = 'dsh-grind-wb-group-items';
  for (const item of group.items) renderItem(grid, item, ctx);

  if (segment?.wonder?.length) {
    const wonderBox = section.appendChild(doc.createElement('div'));
    wonderBox.className = 'dsh-grind-wb-wonder';
    wonderBox.setAttribute('data-role', 'wonder');
    for (const question of segment.wonder) {
      const btn = button(wonderBox, ctx.owner, question, () => ctx.onWonder(question, group.segmentId), 'dsh-grind-wb-wonder-btn');
      btn.title = ctx.t('wb.wonderLabel');
    }
  }
  container.appendChild(section);
}

export function renderItem(parent: HTMLElement, item: Item, ctx: RenderContext): HTMLElement {
  const doc = parent.ownerDocument;
  const el = parent.appendChild(doc.createElement('div'));
  el.className = 'dsh-grind-wb-item';
  el.setAttribute('data-at', item.at);
  el.setAttribute('data-kind', item.kind);
  el.setAttribute('data-beat', String(item.beat));
  if ('style' in item.action && typeof item.action.style === 'string' && item.kind === 'write') el.classList.add(`style-${item.action.style}`);
  if ('id' in item.action) el.setAttribute('data-id', item.action.id);
  if (item.crossed !== undefined && (item.crossed < 0 || ctx.progressOf(item.crossed) > 0)) el.classList.add('is-crossed');
  const progress = item.beat < 0 ? 1 : ctx.progressOf(item.beat);

  try {
    switch (item.kind) {
      case 'write': renderWrite(el, item, progress, ctx); break;
      case 'derive': renderDerive(el, item, progress, ctx); break;
      case 'term': renderTerm(el, item, ctx); break;
      case 'brace': renderBrace(el, item, ctx); break;
      case 'versus': renderVersus(el, item, ctx); break;
      case 'diagram': renderDiagram(el, item, progress, ctx); break;
      case 'plot': renderPlot(el, item, ctx); break;
      case 'plane': renderPlane(el, item, ctx); break;
      case 'table': renderTable(el, item, ctx); break;
      case 'bars': renderBars(el, item, ctx); break;
      case 'timeline': renderTimeline(el, item, ctx); break;
      case 'picture': renderPicture(el, item, ctx); break;
      case 'page': case 'exam': case 'clip': renderDocumentItem(el, item, ctx); break;
      case 'molecule': renderMolecule(el, item, ctx); break;
      case 'circuit': renderCircuit(el, item, ctx); break;
      case 'schematic': renderSchematic(el, item, ctx); break;
      case 'ray': renderRay(el, item, ctx); break;
      case 'physics': renderPhysics(el, item, ctx); break;
      case 'scene': renderScene(el, item, ctx); break;
      case 'said': renderInlineMath(el, item.action.text); break;
      case 'ask': renderAsk(el, item, ctx); break;
    }
  } catch {
    el.replaceChildren();
    const notice = el.appendChild(doc.createElement('div'));
    notice.className = 'dsh-grind-wb-note';
    notice.textContent = LOST_SAY[ctx.locale];
    button(el, ctx.owner, ctx.t('wb.redraw'), () => ctx.onRedraw(segmentOfAt(item.at), 'id' in item.action ? item.action.id : 'unknown'));
  }
  return el;
}

const segmentOfAt = (at: string): string => at.split(':')[0] ?? '';

function renderWrite(el: HTMLElement, item: Extract<Item, { kind: 'write' }>, progress: number, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const blocks = parseInk(item.action.text);
  const allUnits = unitsOf(blocks);
  el.setAttribute('data-text', plainUnits(allUnits));
  el.setAttribute('data-label', plainUnits(allUnits).slice(0, 60));
  const limit = progress >= 1 ? allUnits.length : Math.ceil(allUnits.length * progress);
  const ranges: { from: number; to: number; className: string }[] = [];
  for (const { action, beat } of item.marks) {
    if (action.type !== 'mark' && action.type !== 'cross') continue;
    const landed = beat < ctx.activeBeat || ctx.progressOf(beat) >= 0.08 || ctx.elapsedMsOf(beat) === Infinity;
    if (!landed) continue;
    if (!action.snippet) continue;
    const found = findSnippet(allUnits, action.snippet);
    if (found) {
      ranges.push({
        from: found.from,
        to: found.to,
        className: action.type === 'cross' ? 'is-crossed' : `dsh-grind-wb-mark-${action.style}`,
      });
    }
  }
  let unitIndex = 0;
  for (const block of blocks) {
    const line = el.appendChild(doc.createElement('div'));
    line.className = `dsh-grind-wb-line kind-${block.kind}`;
    if (block.marker) line.appendChild(doc.createTextNode(`${block.marker} `));
    if (block.kind === 'code') {
      line.textContent = plainUnits(block.units).slice(0, Math.max(0, limit - unitIndex));
      unitIndex += block.units.length;
      continue;
    }
    for (const unit of block.units) {
      const index = unitIndex++;
      const span = line.appendChild(doc.createElement('span'));
      span.setAttribute('data-u', String(index));
      if (index >= limit) span.classList.add('dsh-grind-wb-unit-hidden');
      for (const range of ranges) {
        if (index >= range.from && index <= range.to) span.classList.add(...range.className.split(' '));
      }
      if (unit.kind === 'math') {
        span.setAttribute('data-math', unit.tex);
        renderMathInto(span, unit.tex, unit.display);
      } else {
        span.textContent = unit.ch;
        if (unit.bold) span.classList.add('dsh-grind-wb-bold');
        if (unit.code) span.classList.add('dsh-grind-wb-code');
      }
    }
  }
  for (const mark of item.planned) {
    if (item.marks.some(({ action, beat }) => action.type === 'mark' && action.note === mark.note && (beat < ctx.activeBeat || ctx.progressOf(beat) >= 0.08 || ctx.elapsedMsOf(beat) === Infinity))) {
      const note = el.appendChild(doc.createElement('div'));
      note.className = 'dsh-grind-wb-note';
      note.textContent = mark.note ?? '';
    }
  }
}

function renderDerive(el: HTMLElement, item: Extract<Item, { kind: 'derive' }>, progress: number, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const lines = item.action.lines;
  const visible = progress >= 1 ? lines.length : Math.ceil(lines.length * progress);
  el.setAttribute('data-text', lines.map((line) => `${line.tex} ${line.why ?? ''}`).join('\n'));
  lines.slice(0, visible).forEach((line, index) => {
    const row = el.appendChild(doc.createElement('div'));
    row.className = 'dsh-grind-wb-derive-line';
    row.setAttribute('data-u', String(index));
    const math = row.appendChild(doc.createElement('span'));
    renderMathInto(math, bareTex(line.tex), true);
    if (line.why) {
      const why = row.appendChild(doc.createElement('span'));
      why.className = 'dsh-grind-wb-why';
      renderInlineMath(why, line.why);
    }
  });
  for (const { action, beat } of item.marks) {
    if (beat >= ctx.activeBeat && ctx.progressOf(beat) < 0.08 && ctx.elapsedMsOf(beat) !== Infinity) continue;
    const snippet = action.snippet;
    for (const row of el.querySelectorAll<HTMLElement>('[data-u]')) {
      if (row.textContent?.includes(plainMath(snippet)) || plainMath(row.textContent ?? '').includes(plainMath(snippet))) {
        if (action.type === 'mark') row.classList.add(`dsh-grind-wb-mark-${action.style}`);
      }
    }
  }
}

function renderTerm(el: HTMLElement, item: Extract<Item, { kind: 'term' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const { word, en, def, tex } = item.action;
  el.setAttribute('data-text', `${word} ${def}`);
  const head = el.appendChild(doc.createElement('div'));
  head.className = 'dsh-grind-wb-card-title';
  const wordSpan = head.appendChild(doc.createElement('span'));
  wordSpan.setAttribute('data-spot', 'u0-9999');
  wordSpan.textContent = word;
  if (en) {
    const enSpan = head.appendChild(doc.createElement('span'));
    enSpan.className = 'dsh-grind-wb-term-en';
    enSpan.textContent = en;
  }
  const body = el.appendChild(doc.createElement('div'));
  body.setAttribute('data-spot', 'u0-9999');
  renderInlineMath(body, def);
  if (tex) {
    const mathBox = el.appendChild(doc.createElement('div'));
    renderMathInto(mathBox, bareTex(tex), true);
  }
  void ctx;
}

function renderBrace(el: HTMLElement, item: Extract<Item, { kind: 'brace' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const title = el.appendChild(doc.createElement('div'));
  title.className = 'dsh-grind-wb-card-title';
  title.textContent = item.action.title;
  const wrap = el.appendChild(doc.createElement('div'));
  wrap.className = 'dsh-grind-wb-brace-wrap';
  const svg = createSvg(wrap, 'svg', { viewBox: '0 0 24 120', width: 24, height: 120, class: 'dsh-grind-wb-svg' });

  createSvg(svg, 'path', { d: 'M20 4 C10 4 10 30 10 52 C10 58 3 60 3 60 C3 60 10 62 10 68 C10 90 10 116 20 116', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 });
  const list = wrap.appendChild(doc.createElement('div'));
  list.className = 'dsh-grind-wb-brace-list';
  item.action.items.forEach(({ label, note }, index) => {
    const row = list.appendChild(doc.createElement('div'));
    row.className = 'dsh-grind-wb-line';
    row.setAttribute('data-spot', `sv${index}`);
    const strong = row.appendChild(doc.createElement('strong'));
    strong.textContent = label;
    if (note) row.appendChild(doc.createTextNode(` — ${note}`));
  });
  void ctx;
}

function renderVersus(el: HTMLElement, item: Extract<Item, { kind: 'versus' }>, _ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const wrap = el.appendChild(doc.createElement('div'));
  wrap.className = 'dsh-grind-wb-versus';
  for (const [sideIndex, side] of [item.action.left, item.action.right].entries()) {
    const col = wrap.appendChild(doc.createElement('div'));
    const title = col.appendChild(doc.createElement('div'));
    title.className = 'dsh-grind-wb-card-title';
    title.textContent = side.title;
    side.points.forEach((point, index) => {
      const row = col.appendChild(doc.createElement('div'));
      row.className = 'dsh-grind-wb-line';
      row.setAttribute('data-spot', `sv${sideIndex}-${index}`);
      row.setAttribute('data-label', point);
      renderInlineMath(row, point);
    });
  }
}

function renderDiagram(el: HTMLElement, item: Extract<Item, { kind: 'diagram' }>, progress: number, ctx: RenderContext): void {
  const values = diagramValues(item);
  const layout = layoutDiagram(item.action, 640, [...values.entries()].map(([node, value]) => ({ node, value })));
  const uid = `dsh-grind-diagram-${item.at.replace(/[^A-Za-z0-9_-]/g, '-')}`;
  const svg = createSvg(el, 'svg', { viewBox: `-12 -16 ${layout.width + 24} ${layout.height + 32}`, class: 'dsh-grind-wb-svg' });
  svg.setAttribute('data-label', item.action.id);
  const defs = createSvg(svg, 'defs');
  const marker = createSvg(defs, 'marker', { id: `${uid}-arrow`, markerWidth: 10, markerHeight: 10, refX: 8, refY: 5, orient: 'auto', markerUnits: 'userSpaceOnUse' });
  createSvg(marker, 'path', { d: 'M0,0 L10,5 L0,10 z', fill: 'currentColor' });

  for (const edge of layout.edges) {
    createSvg(svg, 'path', {
      d: `M${edge.a.x} ${edge.a.y} Q${edge.c.x} ${edge.c.y} ${edge.b.x} ${edge.b.y}`,
      fill: 'none', stroke: 'var(--text-muted)', 'stroke-width': 1.8,
      'marker-end': `url(#${uid}-arrow)`,
      class: 'dsh-grind-wb-edge',
    });
    if (edge.label) edge.label.lines.forEach((text, i) => svgText(svg, edge.label!.at.x, edge.label!.at.y + i * 15, text, 'middle', 12));
  }
  for (const node of layout.nodes) {
    const group = createSvg(svg, 'g', { 'data-spot': `sn${node.id}`, 'data-label': node.label, class: 'dsh-grind-wb-node' });
    createSvg(group, 'rect', {
      x: node.x, y: node.y, width: node.w, height: node.h, rx: 10,
      fill: 'var(--background-primary)', stroke: 'var(--interactive-accent)', 'stroke-width': 1.8,
    });
    node.labelLines.forEach((text, i) => svgText(group, node.x + node.w / 2, node.y + 22 + i * 17, text, 'middle', 13));
    const currentValue = values.get(node.id);
    if (currentValue !== undefined) {
      svgText(group, node.x + node.w / 2, node.y + node.h - 14, currentValue, 'middle', 13);
    }
  }
  item.sends.forEach(({ action, beat }, index) => {
    const route = findRoute(layout, action.from, action.to);
    if (!route) return;
    const t = beat < item.beat || ctx.progressOf(beat) >= 1 ? 1 : Math.max(0, Math.min(1, ctx.progressOf(beat)));
    const span = tokenSpan(layout, route, action.from, action.to, layout.width);
    const at = curveAt(route, span[0] + (span[1] - span[0]) * t);
    const token = createSvg(svg, 'circle', { cx: at.x, cy: at.y, r: 6, fill: 'var(--color-orange, #e07a2f)' });
    token.setAttribute('data-send', String(index));
    svgText(svg, at.x, at.y - 10, action.label, 'middle', 11);
  });
  void progress;
}

function renderPlot(el: HTMLElement, item: Extract<Item, { kind: 'plot' }>, ctx: RenderContext): void {
  const { action } = item;
  const curves = item.curves.map(({ action }) => action.fn);
  const plot = layoutPlot(action, 640, curves);
  const uid = `dsh-grind-plot-${item.at.replace(/[^A-Za-z0-9_-]/g, '-')}`;
  const svg = createSvg(el, 'svg', { viewBox: `0 0 ${plot.width} ${plot.height}`, class: 'dsh-grind-wb-svg' });
  svg.setAttribute('data-label', action.label ?? action.fn);
  for (const tick of plot.xTicks) {
    const x = plot.toX(tick);
    createSvg(svg, 'line', { x1: x, y1: plot.frame.top, x2: x, y2: plot.frame.bottom, stroke: 'var(--background-modifier-border)', 'stroke-width': 0.8 });
    svgText(svg, x, plot.frame.bottom + 18, String(Number(tick.toFixed(2))), 'middle', 11);
  }
  for (const tick of plot.yTicks) {
    const y = plot.toY(tick);
    createSvg(svg, 'line', { x1: plot.frame.left, y1: y, x2: plot.frame.right, y2: y, stroke: 'var(--background-modifier-border)', 'stroke-width': 0.8 });
    svgText(svg, plot.frame.left - 6, y + 4, String(Number(tick.toFixed(2))), 'end', 11);
  }
  const baseline = plot.toY(0);
  createSvg(svg, 'line', { x1: plot.frame.left, y1: baseline, x2: plot.frame.right, y2: baseline, stroke: 'currentColor', 'stroke-width': 1.3 });
  createSvg(svg, 'line', { x1: plot.toX(0), y1: plot.frame.top, x2: plot.toX(0), y2: plot.frame.bottom, stroke: 'currentColor', 'stroke-width': 1.3 });
  if (action.xLabel) svgText(svg, plot.frame.right, plot.height - 2, action.xLabel, 'end', 11);
  if (action.yLabel) svgText(svg, plot.frame.left + 4, plot.frame.top - 4, action.yLabel, 'start', 11);

  for (const area of item.areas) {
    const points: string[] = [];
    for (let i = 0; i <= 40; i += 1) {
      const x = area.action.from + ((area.action.to - area.action.from) * i) / 40;
      const y = plot.fn(x);
      if (Number.isFinite(y)) points.push(`${plot.toX(x)},${plot.toY(y)}`);
    }
    if (points.length > 1) {
      const poly = `${plot.toX(area.action.from)},${baseline} ${points.join(' ')} ${plot.toX(area.action.to)},${baseline}`;
      createSvg(svg, 'polygon', { points: poly, fill: 'var(--interactive-accent)', 'fill-opacity': 0.2, stroke: 'none' });
    }
  }
  createSvg(svg, 'path', { d: pathOf(plot.points), fill: 'none', stroke: 'var(--interactive-accent)', 'stroke-width': 2.6, class: 'dsh-grind-wb-curve' });
  plot.extra.forEach((extra) => {
    createSvg(svg, 'path', { d: pathOf(extra.points), fill: 'none', stroke: 'var(--color-orange, #e07a2f)', 'stroke-width': 2.2 });
  });
  if (item.curves.length) {
    item.curves.forEach(({ action: curve }, index) => {
      if (curve.label && plot.extra[index]) svgText(svg, plot.frame.right - 8, plot.frame.top + 16 * (index + 1), curve.label, 'end', 11);
    });
  }

  item.points.forEach(({ action: point, beat }, index) => {
    if (beat > ctx.activeBeat || (beat === ctx.activeBeat && ctx.progressOf(beat) === 0)) return;
    const name = point.name ?? `p${index}`;
    const override = ctx.pointOverrides?.get(`${action.id}:${name}`);
    const x = override?.x ?? point.x;
    const y = override?.y ?? point.y ?? plot.fn(x);
    if (!Number.isFinite(y)) return;
    const cx = plot.toX(x), cy = plot.toY(y);
    if (point.tangent) {
      const m = slopeAt(plot.fn, x, action.xMax - action.xMin);
      const half = (action.xMax - action.xMin) * 0.25;
      createSvg(svg, 'line', {
        x1: plot.toX(x - half), y1: plot.toY(y - m * half), x2: plot.toX(x + half), y2: plot.toY(y + m * half),
        stroke: 'var(--color-green, #2e9e62)', 'stroke-width': 1.6, 'stroke-dasharray': '5 3',
      });
    }
    const dot = createSvg(svg, 'circle', {
      cx, cy, r: 6, fill: 'var(--color-orange, #e07a2f)', stroke: 'var(--background-primary)', 'stroke-width': 2,
      'data-point-name': name, class: 'dsh-grind-wb-plot-point',
    });
    const wrapDot = createSvg(svg, 'g', { 'data-spot': `pt${name}`, 'data-label': point.label ?? `${num(x)}, ${num(y)}` });
    wrapDot.appendChild(dot);
    svgText(wrapDot, cx + 9, cy - 9, point.label ?? `${num(x)}, ${num(y)}`, 'start', 12);
    if (ctx.onPointMove) {
      const onMove = ctx.onPointMove;
      ctx.owner.registerDomEvent(dot as unknown as HTMLElement, 'pointerdown', (ev) => {
        ev.stopPropagation();
        const startX = ev.clientX, startY = ev.clientY;
        const frame = svg.getBoundingClientRect();
        const scaleX = plot.width / Math.max(1, frame.width);
        const scaleY = plot.height / Math.max(1, frame.height);
        try { dot.setPointerCapture?.(ev.pointerId); } catch { /* optional */ }
        const move = (moveEvent: Event): void => {
          const me = moveEvent as PointerEvent;
          const nx = Math.max(action.xMin, Math.min(action.xMax, x + (me.clientX - startX) * scaleX));
          const ny = point.y === undefined ? plot.fn(nx) : y - (me.clientY - startY) * scaleY;
          dot.setAttribute('cx', String(plot.toX(nx)));
          dot.setAttribute('cy', String(plot.toY(ny)));
          onMove(item, point, nx, ny);
        };
        const up = (): void => {
          svg.removeEventListener('pointermove', move);
          svg.removeEventListener('pointerup', up);
          svg.removeEventListener('pointercancel', up);
        };
        svg.addEventListener('pointermove', move);
        svg.addEventListener('pointerup', up);
        svg.addEventListener('pointercancel', up);
      });
      ctx.owner.register(() => { void uid; });
    }
  });
}

function renderPlane(el: HTMLElement, item: Extract<Item, { kind: 'plane' }>, ctx: RenderContext): void {
  const state = planeStateAt(item, (beat) => ctx.progressOf(beat));
  const svg = createSvg(el, 'svg', { viewBox: '-210 -150 420 300', class: 'dsh-grind-wb-svg' });
  const size = 120;
  const toSvg = (v: Vec): Vec => ({ x: v.x * size, y: -v.y * size });
  for (let i = -5; i <= 5; i += 1) {
    const p1 = toSvg({ x: i * state.grid[0] + state.grid[1] * -5, y: i * state.grid[2] + state.grid[3] * -5 });
    const p2 = toSvg({ x: i * state.grid[0] + state.grid[1] * 5, y: i * state.grid[2] + state.grid[3] * 5 });
    const q1 = toSvg({ x: -5 * state.grid[0] + i * state.grid[1], y: -5 * state.grid[2] + i * state.grid[3] });
    const q2 = toSvg({ x: 5 * state.grid[0] + i * state.grid[1], y: 5 * state.grid[2] + i * state.grid[3] });
    createSvg(svg, 'line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: 'var(--background-modifier-border)', 'stroke-width': i === 0 ? 2 : 1 });
    createSvg(svg, 'line', { x1: q1.x, y1: q1.y, x2: q2.x, y2: q2.y, stroke: 'var(--background-modifier-border)', 'stroke-width': i === 0 ? 2 : 1 });
  }
  const uid = `dsh-grind-plane-${item.at.replace(/[^A-Za-z0-9_-]/g, '-')}`;
  const defs = createSvg(svg, 'defs');
  const marker = createSvg(defs, 'marker', { id: `${uid}-arrow`, markerWidth: 9, markerHeight: 9, refX: 7, refY: 4.5, orient: 'auto', markerUnits: 'userSpaceOnUse' });
  createSvg(marker, 'path', { d: 'M0,0 L9,4.5 L0,9 z', fill: 'var(--interactive-accent)' });
  if (item.action.square) {
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => toSvg({
      x: x! * state.grid[0] + y! * state.grid[1],
      y: x! * state.grid[2] + y! * state.grid[3],
    }));
    createSvg(svg, 'polygon', {
      points: corners.map((p) => `${p.x},${p.y}`).join(' '),
      fill: 'var(--interactive-accent)', 'fill-opacity': 0.14, stroke: 'var(--interactive-accent)', 'stroke-dasharray': '3 3',
    });
    svgText(svg, 4, 14, `area = ${num(Math.abs(det(state.grid)))}`, 'start', 12);
  }
  for (const arrow of state.arrows) {
    const tail = tailOf(state.arrows, arrow), tip = tipOf(state.arrows, arrow);
    const a = toSvg(tail), b = toSvg(tip);
    const group = createSvg(svg, 'g', { 'data-spot': `sn${arrow.name}`, 'data-label': arrow.label ?? arrow.name });
    if (arrow.as === 'point') {
      createSvg(group, 'circle', { cx: b.x, cy: b.y, r: 5, fill: 'var(--color-orange, #e07a2f)' });
    } else {
      createSvg(group, 'line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: 'var(--interactive-accent)', 'stroke-width': 2.5, 'marker-end': `url(#${uid}-arrow)` });
    }
    svgText(group, b.x + 7, b.y - 6, `${arrow.label ?? arrow.name} (${num(arrow.x)}, ${num(arrow.y)})`, 'start', 12);
  }
  if (item.action.label) svgText(svg, -200, -132, item.action.label, 'start', 12);
}

function renderTable(el: HTMLElement, item: Extract<Item, { kind: 'table' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const state = tableState(item);
  if (item.action.label) {
    const label = el.appendChild(doc.createElement('div'));
    label.className = 'dsh-grind-wb-card-title';
    label.textContent = item.action.label;
  }
  const table = el.appendChild(doc.createElement('table'));
  table.className = 'dsh-grind-wb-table';
  table.setAttribute('data-style', state.style);
  const header = state.style === 'table' ? 1 : 0;
  state.rows.forEach((row, r) => {
    const tr = el.ownerDocument.createElement('tr');
    row.forEach((cell, c) => {
      const cellEl = doc.createElement(r < header ? 'th' : 'td');
      if (r < header) cellEl.setAttribute('data-spot', `sh${c}`);
      else cellEl.setAttribute('data-spot', `sd${r - header}-${c}`);
      cellEl.setAttribute('data-label', plainMath(cell));
      const lit = state.lit;
      const isLit = lit && (lit.row !== undefined && lit.col !== undefined
        ? lit.row === r && lit.col === c
        : lit.row === r || lit.col === c);
      if (isLit) cellEl.classList.add('is-lit');
      renderInlineMath(cellEl, cell);
      tr.appendChild(cellEl);
    });
    table.appendChild(tr);
  });
  void ctx;
}

function renderBars(el: HTMLElement, item: Extract<Item, { kind: 'bars' }>, ctx: RenderContext): void {
  const { items } = item.action;
  const max = Math.max(1, ...items.map(({ value }) => Math.max(0, value)));
  const rowH = 40;
  const height = items.length * rowH + 40;
  const svg = createSvg(el, 'svg', { viewBox: `0 0 620 ${height}`, class: 'dsh-grind-wb-svg' });
  svg.setAttribute('data-label', item.action.label ?? item.action.id);
  if (item.action.label) svgText(svg, 10, 18, item.action.label, 'start', 14);
  items.forEach((bar, index) => {
    const group = createSvg(svg, 'g', { 'data-spot': `sb${index}`, 'data-label': bar.label });
    const y = 30 + index * rowH;
    svgText(group, 8, y + 21, bar.label, 'start', 12);
    const width = Math.max(0, bar.value) / max * 390;
    createSvg(group, 'rect', { x: 170, y: y + 4, width, height: 26, rx: 5, fill: 'var(--interactive-accent)', 'fill-opacity': 0.78 });
    svgText(group, 176 + width, y + 22, `${bar.value}${item.action.unit ? ` ${item.action.unit}` : ''}`, 'start', 12);
  });
  void ctx;
}

function renderTimeline(el: HTMLElement, item: Extract<Item, { kind: 'timeline' }>, _ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const list = el.appendChild(doc.createElement('div'));
  list.className = 'dsh-grind-wb-timeline-list';
  item.action.events.forEach(({ when, what }, index) => {
    const row = list.appendChild(doc.createElement('div'));
    row.className = 'dsh-grind-wb-line';
    row.setAttribute('data-spot', `sv${index}`);
    row.setAttribute('data-label', `${when} ${what}`);
    const badge = row.appendChild(doc.createElement('strong'));
    badge.textContent = `${when} · `;
    renderInlineMath(row, what);
  });
}

function renderPicture(el: HTMLElement, item: Extract<Item, { kind: 'picture' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const picture = ctx.getPicture(item.action.pick);
  if (!picture) {
    ctx.requestPicture(item.action.pick);
    const loading = el.appendChild(doc.createElement('div'));
    loading.className = 'dsh-grind-wb-note';
    loading.setAttribute('data-picture-pending', item.action.pick);
    loading.textContent = ctx.t('wb.pictureLoading');
    return;
  }
  const img = el.appendChild(doc.createElement('img'));
  img.className = 'dsh-grind-wb-pic';
  img.src = picture.src;
  img.alt = picture.title;
  el.setAttribute('data-label', item.action.label ?? picture.title);
  if (item.action.label) {
    const caption = el.appendChild(doc.createElement('div'));
    caption.className = 'dsh-grind-wb-card-title';
    caption.textContent = item.action.label;
  }
  const meta = el.appendChild(doc.createElement('div'));
  meta.className = 'dsh-grind-wb-caption-meta';
  meta.textContent = `${picture.title} · ${picture.by} · ${picture.license} · `;
  if (/^https:\/\//.test(picture.page)) {
    const link = meta.appendChild(doc.createElement('a'));
    link.href = picture.page;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = ctx.t('wb.sourceMeta');
  }
}

function renderDocumentItem(el: HTMLElement, item: Extract<Item, { kind: 'page' | 'exam' | 'clip' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  const label = 'label' in item.action && item.action.label ? item.action.label : item.action.type;
  el.setAttribute('data-label', label);
  const title = el.appendChild(doc.createElement('div'));
  title.className = 'dsh-grind-wb-card-title';
  title.textContent = label;
  const detail = el.appendChild(doc.createElement('div'));
  detail.className = 'dsh-grind-wb-caption-meta';
  const action = item.action;
  if (action.type === 'page') detail.textContent = `${ctx.t('wb.sourceMeta')}: ${action.book} · p.${action.page}${action.focus ? ` · ${action.focus}` : ''}`;
  else if (action.type === 'exam') detail.textContent = `${ctx.t('wb.sourceMeta')}: ${action.q}${action.book ? ` · ${action.book}` : ''}`;
  else detail.textContent = `${ctx.t('wb.sourceMeta')}: ${action.book ?? ''} ${action.page ? `p.${action.page}` : ''} ${action.from ?? action.part ?? ''}`;
  if (ctx.renderDocument) {
    const body = el.appendChild(doc.createElement('div'));
    body.className = 'dsh-grind-wb-document-body';
    const result = ctx.renderDocument(body, action, ctx.owner);
    if (typeof result === 'function') ctx.owner.register(result);
    else if (result && typeof result.then === 'function') {
      let active = true;
      ctx.owner.register(() => { active = false; });
      void result.catch(() => {
        if (active) detail.textContent += ' · (preview unavailable)';
      });
    }
  }
}

function renderMolecule(el: HTMLElement, item: Extract<Item, { kind: 'molecule' }>, ctx: RenderContext): void {
  const action = item.action.type === 'molecule' ? (liveActionOf(item) as typeof item.action) : item.action;
  const molecule = MOLECULES[action.formula];
  const show = action.show ?? ['angle'];
  const svg = createSvg(el, 'svg', { viewBox: '0 0 360 230', class: 'dsh-grind-wb-svg' });
  svg.setAttribute('data-label', action.label ?? molecule.name[ctx.locale]);
  const center = { x: 180, y: 110 };
  const [degA, degB] = placed(molecule, 90);
  const bond = molecule.length * 0.62;
  const outer = [degA, degB].map((deg) => ({ x: center.x + Math.cos(deg * Math.PI / 180) * bond, y: center.y + Math.sin(deg * Math.PI / 180) * bond }));
  for (const tip of outer) {
    if (molecule.order === 2 || molecule.order === 1.5) {
      const dx = tip.x - center.x, dy = tip.y - center.y, len = Math.hypot(dx, dy) || 1;
      const ox = (-dy / len) * 3, oy = (dx / len) * 3;
      createSvg(svg, 'line', { x1: center.x + ox, y1: center.y + oy, x2: tip.x + ox, y2: tip.y + oy, stroke: 'currentColor', 'stroke-width': 2 });
      createSvg(svg, 'line', {
        x1: center.x - ox, y1: center.y - oy, x2: tip.x - ox, y2: tip.y - oy, stroke: 'currentColor', 'stroke-width': 2,
        ...(molecule.order === 1.5 ? { 'stroke-dasharray': '4 3' } : {}),
      });
    } else {
      createSvg(svg, 'line', { x1: center.x, y1: center.y, x2: tip.x, y2: tip.y, stroke: 'currentColor', 'stroke-width': 2.4 });
    }
  }
  if (show.includes('angle') && molecule.angle < 180) {
    svgText(svg, center.x, center.y + 42, `${molecule.angle}°`, 'middle', 13);
  }
  const atoms = [{ atom: molecule.center, at: center }, { atom: molecule.outer, at: outer[0]! }, { atom: molecule.outer, at: outer[1]! }];
  for (const [index, { atom, at }] of atoms.entries()) {
    const radius = RADII[atom] / 5.2;
    const group = createSvg(svg, 'g', { 'data-spot': `sb${index}`, 'data-label': atom });
    createSvg(group, 'circle', { cx: at.x, cy: at.y, r: radius, fill: atom === molecule.center ? 'var(--color-red, #d14b4b)' : 'var(--background-primary)', stroke: 'currentColor', 'stroke-width': 1.6 });
    svgText(group, at.x, at.y + 4, atom, 'middle', 12);
  }
  if (show.includes('pairs')) {
    molecule.spare.forEach((count, pairIndex) => {
      const angle = ((pairIndex === 0 ? 180 : 0) + degB) * Math.PI / 180;
      const cx = center.x + Math.cos(angle) * (bond * 0.42), cy = center.y + Math.sin(angle) * (bond * 0.42);
      for (let i = 0; i < count; i += 1) createSvg(svg, 'circle', { cx: cx + (i - (count - 1) / 2) * 6, cy, r: 2.4, fill: 'currentColor' });
    });
  }
  if (show.includes('charge')) {
    svgText(svg, center.x - 22, center.y - 22, molecule.negative === 'center' ? 'δ−' : 'δ+', 'middle', 13);
    for (const tip of outer) svgText(svg, tip.x, tip.y - 22, molecule.negative === 'outer' ? 'δ−' : 'δ+', 'middle', 13);
  }
  if (action.label) svgText(svg, 12, 218, action.label, 'start', 12);
}

function renderCircuit(el: HTMLElement, item: Extract<Item, { kind: 'circuit' }>, ctx: RenderContext): void {
  const action = liveActionOf(item) as CircuitAction;
  const solved = solve(action.ohms, circuitStart(action));
  const svg = createSvg(el, 'svg', { viewBox: '0 0 560 210', class: 'dsh-grind-wb-svg' });
  svg.setAttribute('data-label', action.label ?? 'circuit');
  const w = 520, h = 120, left = 20, top = 40;
  createSvg(svg, 'line', { x1: left, y1: top, x2: left + w, y2: top, stroke: 'currentColor', 'stroke-width': 2 });
  createSvg(svg, 'line', { x1: left, y1: top + h, x2: left + w, y2: top + h, stroke: 'currentColor', 'stroke-width': 2 });
  createSvg(svg, 'line', { x1: left, y1: top, x2: left, y2: top + 40, stroke: 'currentColor', 'stroke-width': 2 });
  createSvg(svg, 'line', { x1: left, y1: top + 70, x2: left, y2: top + h, stroke: 'currentColor', 'stroke-width': 2 });
  createSvg(svg, 'line', { x1: left - 10, y1: top + 40, x2: left + 10, y2: top + 40, stroke: 'currentColor', 'stroke-width': 3 });
  createSvg(svg, 'line', { x1: left - 5, y1: top + 50, x2: left + 5, y2: top + 50, stroke: 'currentColor', 'stroke-width': 2 });
  svgText(svg, left - 4, top + 72, `${action.volts}V`, 'end', 12);

  const positions: { x: number; y: number }[] = [];
  if (action.wiring === 'series') {
    action.ohms.forEach((_, i) => positions.push({ x: 110 + i * ((w - 120) / Math.max(1, action.ohms.length - 1 || 1)), y: top }));
  } else {
    createSvg(svg, 'line', { x1: left, y1: top + h, x2: left, y2: top, stroke: 'none' });
    action.ohms.forEach((_, i) => {
      const x = 140 + i * 130;
      positions.push({ x, y: top + h / 2 });
      createSvg(svg, 'line', { x1: x, y1: top, x2: x, y2: top + 22, stroke: 'currentColor', 'stroke-width': 2 });
      createSvg(svg, 'line', { x1: x, y1: top + h - 22, x2: x, y2: top + h, stroke: 'currentColor', 'stroke-width': 2 });
    });
  }
  positions.forEach((pos, i) => {
    const lamp = solved.lamps[i]!;
    const level = levelOf(lamp);
    const isOut = action.out?.includes(i + 1) ?? false;
    const group = createSvg(svg, 'g', { 'data-spot': `sb${i}`, 'data-label': `bulb ${i + 1}`, transform: `translate(${pos.x}, ${pos.y})` });
    createSvg(group, 'path', {
      d: 'M-8.5 -11C-8.5 -19 -21 -23 -21 -38A21 21 0 1 1 21 -38C21 -23 8.5 -19 8.5 -11Z',
      fill: level === 0 ? 'var(--background-secondary)' : '#ffd23f',
      'fill-opacity': level === 0 ? 1 : level === 1 ? 0.55 : 0.95,
      stroke: isOut ? 'var(--color-red, #d14b4b)' : 'currentColor',
      'stroke-width': 1.8,
      ...(isOut ? { 'stroke-dasharray': '4 3' } : {}),
    });
    createSvg(group, 'rect', { x: -9, y: -12, width: 18, height: 8, rx: 2, fill: 'var(--background-modifier-border)' });
    svgText(group, 0, 20, `#${i + 1} ${Number(lamp.amps.toFixed(2))}A`, 'middle', 11);
  });
  svgText(svg, left + w, top + h + 24, `total ${Number(solved.total.toFixed(3))} A · ${action.wiring}`, 'end', 12);
  if (action.label) svgText(svg, left, 20, action.label, 'start', 12);

  const doc = el.ownerDocument;
  const toggleLabel = ctx.locale === 'zh' ? '电路工作台（开关 / 灯泡故障）' : 'Circuit workbench (switch / bulb faults)';
  const slot = doc.createElement('div');
  slot.className = 'dsh-grind-circuit-workbench-slot';
  let mounted: { destroy(): void } | undefined;
  const toggle = button(el, ctx.owner, toggleLabel, () => {
    if (mounted) {
      mounted.destroy();
      mounted = undefined;
      slot.replaceChildren();
      slot.removeAttribute('data-circuit-board-mounted');
      toggle.setAttribute('aria-pressed', 'false');
      return;
    }
    mounted = mountBulbBoard(slot, { action: liveActionOf(item) as CircuitAction, zh: ctx.locale === 'zh', interactive: true });
    slot.setAttribute('data-circuit-board-mounted', 'bulb');
    toggle.setAttribute('aria-pressed', 'true');
  }, 'dsh-grind-circuit-workbench-toggle');
  toggle.setAttribute('aria-pressed', 'false');
  el.appendChild(slot);
  ctx.owner.register(() => {
    mounted?.destroy();
    mounted = undefined;
  });
}

function renderSchematic(el: HTMLElement, item: Extract<Item, { kind: 'schematic' }>, ctx: RenderContext): void {
  const current = schematicOf(item);
  const circuit = current.circuit;
  const svg = createSvg(el, 'svg', { viewBox: '0 0 520 330', class: 'dsh-grind-wb-svg' });
  svg.setAttribute('data-label', current.label ?? 'schematic');
  const px = (pin: string): number => pointRE.test(pin) ? xOf(pin) * 95 + 50 : 0;
  const py = (pin: string): number => pointRE.test(pin) ? yOf(pin) * 48 + 40 : 0;
  for (const wire of circuit.wires ?? []) {
    if (!wireRE.test(wire)) continue;
    const [a, b] = wire.split('-') as [string, string];
    createSvg(svg, 'line', { x1: px(a), y1: py(a), x2: px(b), y2: py(b), stroke: 'currentColor', 'stroke-width': 1.8 });
  }
  for (const part of circuit.parts) {
    const [x1, y1, x2, y2] = pointRE.test(part.a) && pointRE.test(part.b) ? [px(part.a), py(part.a), px(part.b), py(part.b)] : [0, 0, 0, 0];
    const group = createSvg(svg, 'g', { 'data-spot': `sn${part.id}`, 'data-label': part.id });
    if (x1 !== x2 || y1 !== y2) {
      createSvg(group, 'line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': 2 });
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      createSvg(group, 'rect', { x: mx - 22, y: my - 14, width: 44, height: 28, rx: 5, fill: 'var(--background-primary)', stroke: 'var(--interactive-accent)', 'stroke-width': 1.6 });
      svgText(group, mx, my + 4, part.id, 'middle', 11);
      const valueText = part.kind === 'source' ? `${part.value ?? '?'} V` : part.kind === 'switch' ? (part.closed ? 'closed' : 'open') : `${part.value ?? '?'} Ω`;
      svgText(group, mx, my + 26, valueText, 'middle', 11);
    }
  }
  const facts = diagramFacts(circuit, current.trace);
  svgText(svg, 12, 318, facts.slice(0, 76), 'start', 10);
  const summary = el.appendChild(el.ownerDocument.createElement('div'));
  summary.className = 'dsh-grind-wb-caption-meta';
  summary.textContent = facts;

  const doc = el.ownerDocument;
  const toggleLabel = ctx.locale === 'zh' ? '改接线与测量工作台' : 'Rewire and measure workbench';
  const slot = doc.createElement('div');
  slot.className = 'dsh-grind-circuit-workbench-slot';
  let mounted: { destroy(): void } | undefined;
  const toggle = button(el, ctx.owner, toggleLabel, () => {
    if (mounted) {
      mounted.destroy();
      mounted = undefined;
      slot.replaceChildren();
      slot.removeAttribute('data-circuit-board-mounted');
      toggle.setAttribute('aria-pressed', 'false');
      return;
    }
    mounted = mountSchematicBoard(slot, { schematic: current, zh: ctx.locale === 'zh', editable: true });
    slot.setAttribute('data-circuit-board-mounted', 'schematic');
    toggle.setAttribute('aria-pressed', 'true');
  }, 'dsh-grind-circuit-workbench-toggle');
  toggle.setAttribute('aria-pressed', 'false');
  el.appendChild(slot);
  ctx.owner.register(() => {
    mounted?.destroy();
    mounted = undefined;
  });
}

function renderRay(el: HTMLElement, item: Extract<Item, { kind: 'ray' }>, ctx: RenderContext): void {
  const action = liveActionOf(item) as RayAction;
  const ray = bend(action);
  const svg = createSvg(el, 'svg', { viewBox: '0 0 420 260', class: 'dsh-grind-wb-svg' });
  svg.setAttribute('data-label', action.label ?? 'ray');
  const cx = 210, cy = 130, len = 105;
  createSvg(svg, 'rect', { x: 0, y: cy, width: 420, height: 130, fill: 'var(--color-blue, #4a90e2)', 'fill-opacity': action.to === 'air' ? 0.06 : 0.14, stroke: 'none' });
  createSvg(svg, 'line', { x1: 10, y1: cy, x2: 410, y2: cy, stroke: 'currentColor', 'stroke-width': 2 });
  createSvg(svg, 'line', { x1: cx, y1: 14, x2: cx, y2: 246, stroke: 'var(--text-muted)', 'stroke-dasharray': '5 4', 'stroke-width': 1.2 });
  const radIn = action.angle * Math.PI / 180;
  createSvg(svg, 'line', {
    x1: cx - Math.sin(radIn) * len, y1: cy - Math.cos(radIn) * len, x2: cx, y2: cy,
    stroke: '#f2b705', 'stroke-width': 3.2, 'data-spot': 'ray-in',
  });
  createSvg(svg, 'line', {
    x1: cx, y1: cy, x2: cx + Math.sin(radIn) * len, y2: cy - Math.cos(radIn) * len,
    stroke: '#f2b705', 'stroke-width': 1.6, 'stroke-opacity': Math.max(0.18, Math.min(1, ray.back * 3)), 'stroke-dasharray': '4 3',
  });
  if (ray.out !== null) {
    const radOut = ray.out * Math.PI / 180;
    createSvg(svg, 'line', {
      x1: cx, y1: cy, x2: cx + Math.sin(radOut) * len, y2: cy + Math.cos(radOut) * len,
      stroke: '#f2b705', 'stroke-width': 3, 'data-spot': 'ray-out',
    });
    svgText(svg, cx + 12, cy + 42, `${Number(ray.out.toFixed(1))}°`, 'start', 12);
  } else {
    svgText(svg, cx + 12, cy + 24, ctx.locale === 'zh' ? '全反射' : 'Total reflection', 'start', 12);
  }
  svgText(svg, cx - Math.sin(radIn) * len * 0.6, cy - Math.cos(radIn) * len * 0.6 - 8, `${action.angle}°`, 'end', 12);
  svgText(svg, 12, 22, `${MEDIA[action.from][ctx.locale]} n=${INDEX[action.from]}`, 'start', 12);
  svgText(svg, 12, 246, `${MEDIA[action.to][ctx.locale]} n=${INDEX[action.to]}`, 'start', 12);
  if (action.label) svgText(svg, 300, 22, action.label, 'start', 12);
}

function renderPhysics(el: HTMLElement, item: Extract<Item, { kind: 'physics' }>, ctx: RenderContext): void {
  const action: PhysicsAction = physicsActionOf(item);
  const spec = modelOf(action.model);
  if (!spec) return;
  const doc = el.ownerDocument;
  const customLabel = 'label' in action && typeof action.label === 'string' ? action.label : undefined;
  el.setAttribute('data-label', customLabel ?? (ctx.locale === 'zh' ? spec.title : spec.en));
  el.setAttribute('data-physics-model', action.model);
  if (ctx.renderExperiment) {
    const body = el.appendChild(doc.createElement('div'));
    const cleanup = ctx.renderExperiment(body, {
      action,
      elapsedMs: ctx.elapsedMsOf(item.beat),
      durationMs: ctx.durationMsOf(item.beat),
      zh: ctx.locale === 'zh',
      owner: ctx.owner,
    });
    if (typeof cleanup === 'function') ctx.owner.register(cleanup);
    return;
  }
  const title = el.appendChild(doc.createElement('div'));
  title.className = 'dsh-grind-wb-card-title';
  title.textContent = ctx.locale === 'zh' ? spec.title : spec.en;
  const base = settings(spec, action);
  let state = ctx.labStore.get(action.id);
  if (!state) {
    state = { params: { ...base }, running: false, manualTime: null };
    ctx.labStore.set(action.id, state);
  }
  const local = state;
  const currentSpec = spec;
  const controls = el.appendChild(doc.createElement('div'));
  controls.className = 'dsh-grind-wb-lab-controls';
  for (const control of spec.controls) {
    const label = doc.createElement('label');
    label.className = 'dsh-grind-wb-lab-label';
    const name = `${ctx.locale === 'zh' ? control.label : control.en}: `;
    const valueSpan = doc.createElement('span');
    valueSpan.textContent = `${local.params[control.key] ?? control.initial}${control.unit ? ` ${control.unit}` : ''}`;
    const input = doc.createElement('input');
    input.type = 'range';
    input.min = String(control.slider?.min ?? control.min);
    input.max = String(control.slider?.max ?? control.max);
    input.step = String(control.step || 0.1);
    input.value = String(local.params[control.key] ?? control.initial);
    input.setAttribute('data-lab-param', control.key);
    label.append(doc.createTextNode(name), valueSpan, input);
    controls.appendChild(label);
    ctx.owner.registerDomEvent(input, 'input', () => {
      const next = Number(input.value);
      local.params[control.key] = next;
      valueSpan.textContent = `${next}${control.unit ? ` ${control.unit}` : ''}`;
      local.running = false;
      local.manualTime = null;
      updateReadout();
    });
  }
  const toolbar = el.appendChild(doc.createElement('div'));
  const runBtn = button(toolbar, ctx.owner, local.running ? ctx.t('wb.labPause') : ctx.t('wb.labPlay'), () => {
    local.running = !local.running;
    if (local.running) local.manualTime = null;
    runBtn.textContent = local.running ? ctx.t('wb.labPause') : ctx.t('wb.labPlay');
    updateReadout();
  });
  button(toolbar, ctx.owner, ctx.t('wb.labReset'), () => {
    local.params = { ...settings(spec, action) };
    local.manualTime = 0;
    local.running = false;
    runBtn.textContent = ctx.t('wb.labPlay');
    for (const input of controls.querySelectorAll<HTMLInputElement>('input[type="range"]')) {
      const key = input.getAttribute('data-lab-param')!;
      input.value = String(local.params[key] ?? 0);
    }
    updateReadout();
  });
  const progressBar = el.appendChild(doc.createElement('input'));
  progressBar.type = 'range';
  progressBar.min = '0';
  progressBar.max = '1000';
  progressBar.value = '0';
  progressBar.className = 'dsh-grind-wb-lab-progress';
  progressBar.setAttribute('data-lab-time', 'true');
  ctx.owner.registerDomEvent(progressBar, 'input', () => {
    local.running = false;
    local.manualTime = (Number(progressBar.value) / 1000) * currentSpec.duration(local.params);
    updateReadout();
  });
  const metrics = el.appendChild(doc.createElement('div'));
  metrics.className = 'dsh-grind-wb-lab-metrics';
  const formulaBox = el.appendChild(doc.createElement('div'));
  formulaBox.className = 'dsh-grind-wb-line';
  const noteBox = el.appendChild(doc.createElement('div'));
  noteBox.className = 'dsh-grind-wb-note';

  function updateReadout(): void {
    const duration = Math.max(0.001, currentSpec.duration(local.params));
    const playerT = ctx.durationMsOf(item.beat) > 0 ? (ctx.elapsedMsOf(item.beat) / ctx.durationMsOf(item.beat)) * duration : duration;
    const t = local.manualTime ?? Math.min(duration, Math.max(0, local.running ? playerT : stopTime(action, local.params, currentSpec)));
    if (!local.manualTime) progressBar.value = String(Math.round((t / duration) * 1000));
    const sample = currentSpec.sample(local.params, t, ctx.locale === 'zh');
    metrics.replaceChildren();
    for (const metric of sample.metrics) {
      const chip = metrics.appendChild(doc.createElement('span'));
      chip.className = 'dsh-grind-wb-lab-metric';
      const value = typeof metric.value === 'number' ? metric.value.toFixed(metric.digits ?? 2) : metric.value;
      chip.textContent = `${ctx.locale === 'zh' ? metric.label : metric.en} = ${value}${metric.unit ? ` ${metric.unit}` : ''}`;
      chip.setAttribute('data-metric', metric.label);
    }
    formulaBox.textContent = '';
    if (sample.formula) renderInlineMath(formulaBox, sample.formula.includes('\\') ? `$${sample.formula}$` : sample.formula);
    noteBox.textContent = sample.note ?? sample.issue ?? '';
  }
  updateReadout();
  const unsubscribe = ctx.onFrame?.(() => {
    if (local.running || item.beat === activeBeatHint) updateReadout();
  });
  if (unsubscribe) ctx.owner.register(unsubscribe);
  void activeBeatHint;
}
const activeBeatHint = -2;

function renderScene(el: HTMLElement, item: Extract<Item, { kind: 'scene' }>, ctx: RenderContext): void {
  const state = sceneStateOf(item);
  const svg = createSvg(el, 'svg', { viewBox: '-8 -8 116 86', class: 'dsh-grind-wb-svg' });
  svg.setAttribute('data-label', item.action.label ?? item.action.id);
  const defs = createSvg(svg, 'defs');
  const uid = `dsh-grind-scene-${item.at.replace(/[^A-Za-z0-9_-]/g, '-')}`;
  const marker = createSvg(defs, 'marker', { id: `${uid}-arrow`, markerWidth: 5, markerHeight: 5, refX: 4, refY: 2.5, orient: 'auto', markerUnits: 'userSpaceOnUse' });
  createSvg(marker, 'path', { d: 'M0,0 L5,2.5 L0,5 z', fill: 'currentColor' });

  const toneColor = (part: ScenePart): string =>
    part.tone === 'mine' ? 'var(--color-orange, #e07a2f)' : part.tone === 'wrong' ? 'var(--color-red, #d14b4b)' : part.tone === 'right' ? 'var(--color-green, #2e9e62)' : 'var(--interactive-accent)';
  const lookOpacity = (part: ScenePart): string =>
    part.look === 'faint' ? '0.45' : part.look === 'ghost' ? '0.65' : '1';
  for (const part of state.parts) {
    if (part.look === 'gone') continue;
    const group = createSvg(svg, 'g', {
      'data-spot': `sn${part.id}`,
      'data-label': part.text ?? part.id,
      opacity: lookOpacity(part),
      color: toneColor(part),
      ...(part.tone ? { 'data-tone': part.tone } : {}),
      ...(part.look === 'ghost' ? { 'stroke-dasharray': '2 2' } : {}),
    });
    if (part.is === 'line') {
      const ends = endsOf(part, state.parts, state.places);
      const [a, b] = ends ?? [{ x: part.x ?? 50, y: part.y ?? 35 }, { x: part.x2 ?? part.x ?? 50, y: part.y2 ?? part.y ?? 35 }];
      createSvg(group, 'line', {
        x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        stroke: 'currentColor', 'stroke-width': part.thick ? 0.8 : 0.45,
        ...(part.arrow ? { 'marker-end': `url(#${uid}-arrow)` } : {}),
        ...(part.look === 'ghost' ? { 'stroke-dasharray': '2 2' } : {}),
      });
      if (part.text) svgText(group, (a.x + b.x) / 2, (a.y + b.y) / 2 - 1.5, part.text, 'middle', 3.4);
      continue;
    }
    const at = { x: part.x ?? state.places.get(part.by ?? '')?.x ?? 50, y: part.y ?? state.places.get(part.by ?? '')?.y ?? 35 };
    if (part.is === 'shape') {
      const r = part.r ?? 5;
      const sides = part.sides;
      if (sides !== undefined && sides >= 3) {
        const pts = Array.from({ length: sides }, (_, i) => {
          const angle = ((part.turn ?? -90) + (i * 360) / sides) * Math.PI / 180;
          return `${at.x + Math.cos(angle) * r},${at.y + Math.sin(angle) * r}`;
        });
        createSvg(group, 'polygon', { points: pts.join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 0.45 });
      } else {
        createSvg(group, 'circle', { cx: at.x, cy: at.y, r, fill: 'var(--background-primary)', stroke: 'currentColor', 'stroke-width': 0.45 });
      }
    } else if (part.is === 'dot') {
      const placedAt = state.places.get(part.id) ?? at;
      createSvg(group, 'circle', { cx: placedAt.x, cy: placedAt.y, r: 0.8, fill: 'currentColor' });
      if (part.text) svgText(group, placedAt.x + 1.5, placedAt.y - 1.5, part.text, 'start', 3.2);
      continue;
    } else if (part.is === 'text' || part.is === 'word') {
      const pos = state.places.get(part.by ?? '') ?? at;
      svgText(group, pos.x, pos.y - 5, part.text ?? '', 'middle', 3.8);
      if (part.note) svgText(group, pos.x, pos.y - 1.5, part.note, 'middle', 2.8);
      continue;
    } else {
      const size = sizeOf(part);
      const scale = 0.32;
      const w = Math.max(8, size.w * scale), h = Math.max(5, size.h * scale);
      const placedAt = state.places.get(part.id) ?? at;
      createSvg(group, 'rect', {
        x: placedAt.x - w / 2, y: placedAt.y - h / 2, width: w, height: h, rx: 2,
        fill: part.look === 'bright' ? 'color-mix(in srgb, var(--interactive-accent) 22%, var(--background-primary))' : 'var(--background-primary)',
        stroke: 'currentColor', 'stroke-width': 0.45,
        ...(part.look === 'ghost' ? { 'stroke-dasharray': '2 2' } : {}),
      });
      svgText(group, placedAt.x, placedAt.y + 1, part.text ?? part.thing ?? part.id, 'middle', 3.2);
      if (part.note) svgText(group, placedAt.x, placedAt.y + h / 2 + 3.4, part.note, 'middle', 2.7);
    }
  }
  if (item.action.label) svgText(svg, -4, 76, item.action.label, 'start', 3.4);
  void ctx;
}

function renderAsk(el: HTMLElement, item: Extract<Item, { kind: 'ask' }>, ctx: RenderContext): void {
  const doc = el.ownerDocument;
  el.classList.add('dsh-grind-wb-ask');
  const { action, reply, segmentId } = item;
  const question = el.appendChild(doc.createElement('div'));
  question.className = 'dsh-grind-wb-card-title';
  question.setAttribute('data-ask-segment', segmentId);
  renderInlineMath(question, action.question);

  if (action.options?.length) {
    const choices = el.appendChild(doc.createElement('div'));
    choices.className = 'dsh-grind-wb-choices';
    const right = rightOf(action);
    action.options.forEach((option, index) => {
      const btn = button(choices, ctx.owner, option, () => {
        if (reply === undefined) ctx.onAnswer(segmentId, option);
      }, 'dsh-grind-wb-choice');
      btn.setAttribute('data-choice-index', String(index));
      if (reply !== undefined) {
        btn.setAttribute('disabled', 'true');
        if (right === option) btn.classList.add('is-correct');
        else if (option === reply && right !== undefined) btn.classList.add('is-wrong');
      }
    });
    if (reply === undefined) button(el, ctx.owner, ctx.t('wb.skip'), () => ctx.onAnswer(segmentId, null), 'dsh-grind-wb-skip');
  } else if (reply === undefined) {
    const row = el.appendChild(doc.createElement('div'));
    row.className = 'dsh-grind-wb-answer-input-row';
    const input = doc.createElement('input');
    input.type = 'text';
    input.setAttribute('aria-label', ctx.t('wb.answerLabel'));
    input.placeholder = ctx.t('wb.answerLabel');
    input.className = 'dsh-grind-wb-flex-fill';
    row.appendChild(input);
    const submit = (): void => {
      const text = input.value.trim();
      if (text) ctx.onAnswer(segmentId, text);
    };
    button(row, ctx.owner, ctx.t('wb.answerSubmit'), submit, 'dsh-grind-wb-answer-submit');
    ctx.owner.registerDomEvent(input, 'keydown', (event) => {
      if ((event).key === 'Enter') submit();
    });
    button(el, ctx.owner, ctx.t('wb.skip'), () => ctx.onAnswer(segmentId, null), 'dsh-grind-wb-skip');
  }

  if (reply !== undefined) {
    const result = el.appendChild(doc.createElement('div'));
    result.className = 'dsh-grind-wb-note';
    result.setAttribute('data-role', 'answer-result');
    if (reply === null) result.textContent = ctx.t('wb.skip');
    else {
      const ok = judged(action, reply);
      result.textContent = ok === undefined
        ? (action.options ? ctx.t('wb.noRight') : ctx.t('wb.youChoose', { choice: reply }))
        : `${ok ? ctx.t('wb.right') : ctx.t('wb.wrong')} · ${ctx.t('wb.youChoose', { choice: reply })}${ok === false && rightOf(action) ? ` (${rightOf(action)})` : ''}`;
    }
  }
}

function renderMathInto(parent: HTMLElement, tex: string, display: boolean): void {
  try {
    katex.render(tex, parent, { displayMode: display, throwOnError: false, trust: false, strict: 'ignore' });
  } catch {
    parent.textContent = tex;
  }
}

export function renderInlineMath(parent: HTMLElement, text: string): void {
  const doc = parent.ownerDocument;
  const parts = text.split(/\$([^$\n]+)\$/g);
  parts.forEach((part, index) => {
    if (!part) return;
    if (index % 2 === 1) {
      const span = parent.appendChild(doc.createElement('span'));
      renderMathInto(span, part, false);
    } else parent.appendChild(doc.createTextNode(part));
  });
}

function button(parent: HTMLElement, owner: Component, text: string, onClick: () => void, className?: string): HTMLButtonElement {
  const doc = parent.ownerDocument;
  const el = doc.createElement('button');
  el.type = 'button';
  el.textContent = text;
  if (className) el.className = className;
  parent.appendChild(el);
  owner.registerDomEvent(el, 'click', onClick);
  return el;
}

function svg<K extends keyof SVGElementTagNameMap>(
  doc: Document,
  tag: K,
  attrs?: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = doc.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs ?? {})) el.setAttribute(key, String(value));
  return el;
}

function createSvg<K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attrs?: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = svg(parent.ownerDocument, tag, attrs);
  parent.appendChild(el);
  return el;
}

function svgText(parent: Element, x: number, y: number, text: string, anchor: 'start' | 'middle' | 'end', size: number): void {
  createSvg(parent, 'text', {
    x, y, 'text-anchor': anchor, 'font-size': size, fill: 'currentColor',
  }).textContent = text;
}

function pathOf(points: readonly ({ readonly x: number; readonly y: number } | null)[]): string {
  let d = '';
  let penDown = false;
  for (const point of points) {
    if (!point) { penDown = false; continue; }
    d += `${penDown ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)} `;
    penDown = true;
  }
  return d.trim();
}

function plainUnits(units: readonly Unit[]): string {
  return units.map((unit) => unit.kind === 'char' ? unit.ch : plainMath(unit.tex)).join('');
}
