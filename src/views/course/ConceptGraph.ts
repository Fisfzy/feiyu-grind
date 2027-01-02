import { Component } from 'obsidian';

import type { GoalView } from '@/core/model/derive';
import { createDiv, createEl } from '@/views/shared/dom';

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
  for (const concept of active) compute(concept.id, new Set());
  const maxLayer = Math.max(0, ...depth.values());
  const layers: string[][] = Array.from({ length: maxLayer + 1 }, () => []);
  for (const concept of active) layers[depth.get(concept.id) ?? 0]!.push(concept.id);
  return layers.filter((row) => row.length > 0);
}

export interface ConceptGraphOptions {
  readonly parent: HTMLElement;
  readonly view: GoalView;
  readonly locale?: 'zh' | 'en';
  readonly component?: Component;
}

function descendants(view: GoalView, id: string): Set<string> {
  const out = new Set<string>();
  const queue = [id];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of view.edges) {
      if (edge.from !== current || out.has(edge.to)) continue;
      out.add(edge.to);
      queue.push(edge.to);
    }
  }
  return out;
}

function ancestors(view: GoalView, id: string): Set<string> {
  const out = new Set<string>();
  const queue = [id];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of view.edges) {
      if (edge.to !== current || out.has(edge.from)) continue;
      out.add(edge.from);
      queue.push(edge.from);
    }
  }
  return out;
}

function roundedRectPath(x1: number, y1: number, x2: number, y2: number): string {
  const mid = y1 + (y2 - y1) / 2;
  return `M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`;
}

/** Render the diagnostic concept graph with stable legacy data attributes. */
export function renderConceptGraph(options: ConceptGraphOptions): HTMLElement {
  const { parent, view, locale = 'zh' } = options;
  const owner = options.component ?? new Component();
  const doc = parent.ownerDocument;
  const root = createDiv({ className: 'dsh-grind-concept-map', attrs: { 'data-section': 'concept-map' } }, doc);
  parent.appendChild(root);
  root.appendChild(createDiv({ className: 'dsh-grind-section-title', text: locale === 'zh' ? '知识地图' : 'Concept map' }, doc));

  const toolbar = root.appendChild(createDiv({ className: 'dsh-grind-concept-toolbar dt2-row' }, doc));
  const reset = toolbar.appendChild(createEl('button', {
    className: 'dt2-btn dt2-btn-quiet', text: locale === 'zh' ? '重置视图' : 'Reset view',
    attrs: { type: 'button', 'data-action': 'concept-graph-reset' },
  }, doc));
  const fit = toolbar.appendChild(createEl('button', {
    className: 'dt2-btn dt2-btn-quiet', text: locale === 'zh' ? '适应窗口' : 'Fit graph',
    attrs: { type: 'button', 'data-action': 'concept-graph-fit' },
  }, doc));

  const active = view.concepts.filter((concept) => !concept.archived);
  const layers = conceptLayers(view);
  const width = Math.max(640, layers.reduce((max, row) => Math.max(max, row.length * 190), 0));
  const height = Math.max(220, layers.length * 120 + 40);
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'dsh-grind-concept-svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', locale === 'zh' ? '知识点前置关系图' : 'Concept prerequisite graph');
  const edgeLayer = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
  edgeLayer.setAttribute('class', 'dsh-grind-concept-edge-layer');
  const nodeLayer = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
  nodeLayer.setAttribute('class', 'dsh-grind-concept-node-layer');
  svg.append(edgeLayer, nodeLayer);
  root.appendChild(svg);

  const positions = new Map<string, { x: number; y: number }>();
  layers.forEach((ids, layerIndex) => {
    const y = 48 + layerIndex * 120;
    const step = width / (ids.length + 1);
    ids.forEach((id, index) => positions.set(id, { x: step * (index + 1), y }));
  });
  for (const edge of view.edges) {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    if (!from || !to) continue;
    const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', roundedRectPath(from.x, from.y + 24, to.x, to.y - 24));
    path.setAttribute('class', 'dsh-grind-concept-edge');
    path.setAttribute('data-concept-edge', edge.from + '->' + edge.to);
    path.setAttribute('fill', 'none');
    edgeLayer.appendChild(path);
  }

  let selected: string | undefined;
  const updateSelection = (): void => {
    const upstream = selected ? ancestors(view, selected) : new Set<string>();
    const downstream = selected ? descendants(view, selected) : new Set<string>();
    root.classList.toggle('has-selection', selected !== undefined);
    nodeLayer.querySelectorAll<SVGGElement>('[data-concept-id]').forEach((node) => {
      const id = node.dataset.conceptId!;
      node.classList.toggle('is-selected', id === selected);
      node.classList.toggle('is-upstream', upstream.has(id));
      node.classList.toggle('is-blocked-highlight', downstream.has(id));
      node.setAttribute('aria-pressed', String(id === selected));
    });
    edgeLayer.querySelectorAll<SVGPathElement>('[data-concept-edge]').forEach((edge) => {
      const [from = '', to = ''] = (edge.dataset.conceptEdge ?? '').split('->');
      edge.classList.toggle('is-highlighted', !!selected && (from === selected || to === selected || upstream.has(from) || downstream.has(to)));
    });
  };
  active.forEach((concept) => {
    const point = positions.get(concept.id)!;
    const group = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('class', `dsh-grind-concept-svg-node dsh-grind-concept-node status-${concept.status}`);
    group.setAttribute('data-concept-id', concept.id);
    group.setAttribute('data-status', concept.status);
    group.setAttribute('data-layer', String(layers.findIndex((ids) => ids.includes(concept.id))));
    group.setAttribute('tabindex', '0');
    group.setAttribute('role', 'button');
    group.setAttribute('aria-label', concept.label);
    const rect = doc.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', String(point.x - 78));
    rect.setAttribute('y', String(point.y - 25));
    rect.setAttribute('width', '156');
    rect.setAttribute('height', '50');
    rect.setAttribute('rx', '14');
    const label = doc.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', String(point.x));
    label.setAttribute('y', String(point.y - 2));
    label.setAttribute('text-anchor', 'middle');
    label.textContent = concept.label;
    const status = doc.createElementNS('http://www.w3.org/2000/svg', 'text');
    status.setAttribute('x', String(point.x));
    status.setAttribute('y', String(point.y + 15));
    status.setAttribute('text-anchor', 'middle');
    status.textContent = STATUS_LABELS[concept.status]?.[locale] ?? concept.status;
    group.append(rect, label, status);
    nodeLayer.appendChild(group);
  });
  owner.registerDomEvent(doc, 'click', (event) => {
    const target = (event.target as Element | null)?.closest?.('[data-concept-id]');
    if (!target || !nodeLayer.contains(target)) return;
    const id = target.getAttribute('data-concept-id');
    if (!id) return;
    selected = selected === id ? undefined : id;
    updateSelection();
  });
  owner.registerDomEvent(doc, 'keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = (event.target as Element | null)?.closest?.('[data-concept-id]');
    if (!target || !nodeLayer.contains(target)) return;
    const id = target.getAttribute('data-concept-id');
    if (!id) return;
    event.preventDefault();
    selected = selected === id ? undefined : id;
    updateSelection();
  });
  const resetView = (): void => {
    selected = undefined;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    updateSelection();
  };
  owner.registerDomEvent(reset, 'click', resetView);
  owner.registerDomEvent(fit, 'click', resetView);
  updateSelection();

  const layersHost = createDiv({ className: 'dsh-grind-concept-layers', attrs: { 'aria-hidden': 'true' } }, doc);
  layers.forEach((_, layerIndex) => layersHost.appendChild(createDiv({
    className: 'dsh-grind-concept-layer', attrs: { 'data-layer': String(layerIndex) },
  }, doc)));
  root.appendChild(layersHost);

  return root;
}

