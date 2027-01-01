import type { Component } from 'obsidian';

import { mountQuestionFigure } from '@/circuit/question';
import { type Figure, hasPicture, type Incline, type Pictured } from '@/core/model/course/figure';
import { INDEX, MEDIA } from '@/core/model/lecture/ray';
import type { Locale, RayAction } from '@/core/model/lecture/types';
import { renderItem } from '@/views/board/render';
import { createDiv } from '@/views/shared/dom';
import type { I18n } from '@/views/shared/i18n';
import type { Item } from '@/whiteboard/fold';

let nextPicture = 0;

function stillItem(action: Exclude<Figure, Incline>): Item {
  const base = { beat: -1, at: 'question-' + (++nextPicture) + ':0' };
  switch (action.type) {
    case 'plot': return { ...base, kind: action.type, action, points: [], curves: [], areas: [], planned: [] };
    case 'diagram': return { ...base, kind: action.type, action, sends: [], sets: [], planned: [] };
    case 'plane': return { ...base, kind: action.type, action, moves: [], planned: [] };
    case 'molecule': return { ...base, kind: action.type, action, moves: [] };
    case 'ray': return { ...base, kind: action.type, action, moves: [] };
    case 'table': return { ...base, kind: action.type, action, changes: [] };
    case 'bars': return { ...base, kind: action.type, action };
    case 'scene': return { ...base, kind: action.type, action, grows: [] };
  }
}

function draw(parent: Element, tag: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const node = parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text) node.textContent = text;
  return parent.appendChild(node);
}

// Draw only the givens. The board renderer includes the refracted ray and its angle.
function incidentRay(host: HTMLElement, ray: RayAction, locale: Locale): void {
  const svg = draw(host, 'svg', { viewBox: '0 0 420 260', class: 'dsh-grind-wb-svg', fill: 'currentColor' });
  const angle = ray.angle * Math.PI / 180;
  draw(svg, 'rect', { x: 0, y: 130, width: 420, height: 130, fill: 'var(--color-blue)', opacity: 0.12 });
  draw(svg, 'path', { d: 'M10 130H410', stroke: 'currentColor', 'stroke-width': 2 });
  draw(svg, 'path', { d: 'M210 14V246', stroke: 'currentColor', 'stroke-dasharray': '5 4' });
  draw(svg, 'line', { x1: 210 - 105 * Math.sin(angle), y1: 130 - 105 * Math.cos(angle), x2: 210, y2: 130, stroke: 'var(--color-orange)', 'stroke-width': 3, 'data-spot': 'ray-in' });
  draw(svg, 'text', { x: 218, y: 103 }, ray.angle + '°');
  draw(svg, 'text', { x: 12, y: 22 }, MEDIA[ray.from][locale] + ' n=' + INDEX[ray.from]);
  draw(svg, 'text', { x: 12, y: 246 }, MEDIA[ray.to][locale] + ' n=' + INDEX[ray.to]);
  if (ray.label) draw(svg, 'text', { x: 230, y: 22 }, ray.label);
}

function incline(host: HTMLElement, { parts: [plane, block] }: Incline, answered: boolean): void {
  const a = plane.angle * Math.PI / 180;
  const dx = 190 * Math.cos(a), dy = 190 * Math.sin(a);
  const svg = draw(host, 'svg', { viewBox: '0 0 420 280', class: 'dsh-grind-wb-svg', fill: 'currentColor' });
  draw(svg, 'polygon', { points: '84,224 ' + (84 + dx) + ',224 ' + (84 + dx) + ',' + (224 - dy), stroke: 'currentColor', 'fill-opacity': 0.08 });
  const group = draw(svg, 'g', { transform: 'translate(84 224) rotate(-' + plane.angle + ')' });
  draw(group, 'rect', { x: 70, y: -36, width: 50, height: 36, fill: 'var(--interactive-accent)' });
  draw(group, 'text', { x: 95, y: -13, 'text-anchor': 'middle', fill: 'var(--text-on-accent)' }, block.id);
  draw(svg, 'text', { x: 82, y: 247 }, plane.angle + '°');
  const givens = [block.m + ' kg', plane.g && 'g = ' + plane.g, plane.mu !== undefined && 'μ = ' + plane.mu, plane.static !== undefined && 'μs = ' + plane.static];
  givens.filter(Boolean).forEach((value, i) => draw(svg, 'text', { x: 285, y: 40 + i * 22 }, String(value)));
  if (!answered) return;
  const weight = block.m * (plane.g ?? 9.8);
  const normal = weight * Math.cos(a);
  const along = weight * Math.sin(a);
  draw(svg, 'text', { x: 285, y: 150 }, 'N ≈ ' + Number(normal.toFixed(2)) + ' N');
  draw(svg, 'text', { x: 285, y: 175 }, 'G∥ ≈ ' + Number(along.toFixed(2)) + ' N');
  const friction = block.state === 'rest' ? along : plane.mu === undefined ? undefined : normal * plane.mu;
  if (friction !== undefined) draw(svg, 'text', { x: 285, y: 200 }, 'f ≈ ' + Number(friction.toFixed(2)) + ' N');
}

/** Quiz, homework and recall use exactly the same visibility rules. */
export function renderQuestionFigure(parent: HTMLElement, picture: Pictured, answered: boolean, owner: Component, i18n: I18n, locale: Locale): HTMLElement | undefined {
  if (!hasPicture(picture)) return;
  const { figure, circuit, lab } = picture;
  const host = parent.appendChild(createDiv({ className: 'dsh-grind-quiz-figure', attrs: {
    'data-question-figure': figure?.type ?? (circuit ? 'circuit' : 'lab'), 'data-answered': String(answered),
  } }, parent.ownerDocument));
  if (!figure) {
    const mounted = mountQuestionFigure(host, { circuit, lab, answered, zh: locale === 'zh' });
    owner.register(() => mounted.destroy());
  } else if (figure.type === 'chalk') {
    incline(host, figure, answered);
  } else if (!answered && figure.type === 'ray') {
    incidentRay(host, figure, locale);
  } else {
    const action = !answered && figure.type === 'molecule' ? { ...figure, show: [] } : figure;
    const ignore = (): void => undefined;
    const item = renderItem(host, stillItem(action), {
      owner, locale, t: i18n.t, activeBeat: -1, progressOf: () => 1, elapsedMsOf: () => 0, durationMsOf: () => 0,
      onAnswer: ignore, onWonder: ignore, onReplayPart: ignore, onCorrect: ignore, onRedraw: ignore,
      getPicture: () => undefined, requestPicture: ignore, labStore: new Map(),
    });
    if (!answered && figure.type === 'plane') {
      for (const node of item.querySelectorAll('svg text')) {
        if (node.textContent?.startsWith('area = ')) node.remove();
      }
    }
  }
  return host;
}
