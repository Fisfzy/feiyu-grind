import katex from 'katex';

import type { Context, VNode } from '../runtime';
import { createContext, createElement, useContext, useRef } from '../runtime';
import type { AffineMatrix } from '../runtime/svg-env';
import { ensureSvgEnvironment, pointInMatrix } from '../runtime/svg-env';

export type Locale = 'zh' | 'en';

export interface Axis {
  unit: string;
  min: number;
  max: number;
  start: number;
  step: number;
}

export interface Marker {
  readonly choice?: boolean;
  readonly phase: 'choose' | 'place' | 'run' | 'done';
  readonly value?: number | undefined;
  readonly axis: Axis;
  readonly label: string;
  readonly timed: boolean;
  readonly describe: (value: number) => string;
  readonly set?: ((n: number | undefined) => void) | undefined;
}

export interface Comparison {
  marker: Marker;
  panel?: unknown;
}

export const Position: Context<Marker | null> = createContext<Marker | null>(null);

export const waitingForMark = (marker: Marker | null): boolean => marker?.phase === 'choose' || marker?.phase === 'place';

const tight = (source: string): string => source.replace(/(?<!\\)([(,]\s*)-(\d+(?:\.\d+)?|[a-zA-Z])/g, '$1{-$2}');

const texCache = new Map<string, string>();

export function tex(source: string, display = false): string {
  const key = `${display ? 'd' : 'i'}:${source}`;
  const hit = texCache.get(key);
  if (hit !== undefined) return hit;
  const html = katex.renderToString(tight(source), {
    displayMode: display,
    output: 'mathml',
    throwOnError: false,
    strict: 'ignore',
    trust: false,
  });
  if (texCache.size >= 4096) texCache.clear();
  texCache.set(key, html);
  return html;
}

/** Renders `$...$` or plain text into an HTMLElement with safe parsed nodes. */
export function renderMathInto(el: HTMLElement, text: string): void {
  const doc = el.ownerDocument;
  const parts = text.split(/(\$[^$]*\$)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      const span = doc.createElement('span');
      applyMathHtml(span, tex(part.slice(1, -1)));
      el.appendChild(span);
    } else {
      el.appendChild(doc.createTextNode(part));
    }
  }
}

function applyMathHtml(el: HTMLElement, html: string): void {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  for (const node of Array.from(parsed.body.childNodes)) {
    el.appendChild(el.ownerDocument.importNode(node, true));
  }
}

export function spot(key: string, name: string, kind?: 'line' | 'weak'): Record<string, string> {
  return { 'data-spot': key, 'data-name': name, ...(kind ? { 'data-spot-kind': kind } : {}) };
}

export function axis(xMin: number, xMax: number, left: number, right: number): Record<string, string> {
  return { 'data-axis': [xMin, xMax, left, right].join(' ') };
}

export function Skin({ children }: { name: string; x: number; y: number; w: number; h: number; children?: unknown }): unknown {
  return children ?? null;
}

export function usePlain(): boolean {
  return false;
}

interface Press {
  pointer: number;
  inverse: AffineMatrix;
  saved: number | undefined;
}

export function PlaceOnAxis({ x, y, width, height, zero, unit, vertical = false, project }: {
  x: number; y: number; width: number; height: number; zero: number; unit: number; vertical?: boolean;
  project?: (x: number, y: number) => number;
}): VNode | null {
  const mark = useContext(Position);
  const held = useRef<Press | null>(null);
  if (!mark?.set) return null;
  const { set, axis: scale, value, label, describe } = mark;
  const { min, max, step } = scale;
  const n = value ?? scale.start;
  const snap = (v: number): number => Math.max(min, Math.min(max, Number((Math.round(v / step) * step).toFixed(10))));
  function key(e: KeyboardEvent): void {
    const jump = e.shiftKey ? 10 * step : step;
    let to: number;
    switch (e.key) {
      case 'Home': to = min; break
      case 'End': to = max; break
      case 'ArrowLeft': case 'ArrowDown': to = n - jump; break
      case 'ArrowRight': case 'ArrowUp': to = n + jump; break
      case 'PageUp': to = n + 10 * step; break
      case 'PageDown': to = n - 10 * step; break
      case 'Enter': case ' ': to = n; break
      default: return
    }
    e.preventDefault();
    e.stopPropagation();
    set(snap(to));
  }
  function move(e: PointerEvent): void {
    const drag = held.current;
    if (!drag || e.pointerId !== drag.pointer) return;
    const pt = pointInMatrix(e.clientX, e.clientY, drag.inverse);
    set(snap(project ? project(pt.x, pt.y) : ((vertical ? pt.y : pt.x) - zero) / unit));
  }
  function start(e: PointerEvent): void {
    if (held.current || !e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget as SVGRectElement;
    const matrix = el.getScreenCTM?.();
    if (!matrix) return;
    ensureSvgEnvironment();
    e.preventDefault();
    e.stopPropagation();
    el.focus({ preventScroll: true });
    el.setPointerCapture?.(e.pointerId);
    held.current = { pointer: e.pointerId, saved: value, inverse: matrix.inverse() };
    move(e);
  }
  function end(e: PointerEvent): void {
    const drag = held.current;
    if (!drag || drag.pointer !== e.pointerId) return;
    if (e.type === 'pointerup') move(e);
    else set(drag.saved);
    held.current = null;
  }
  return createElement('rect', {
    'data-guess-axis': vertical ? 'y' : 'x',
    className: 'dt2-lab-drag',
    x, y, width, height, rx: 9,
    fill: 'transparent', stroke: 'transparent',
    tabIndex: 0, role: 'slider', 'aria-label': label,
    'aria-orientation': vertical ? 'vertical' : 'horizontal',
    'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': n,
    'aria-valuetext': value === undefined ? label : describe(n),
    onKeyDown: key,
    onPointerDown: start,
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  });
}

export function hostDocument(): Document {
  return (typeof window !== 'undefined' ? window['document'] : undefined) as Document;
}
