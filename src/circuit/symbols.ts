import type { DrawnKind, End } from '@/core/model/circuit/drawn';
import type { Part } from '@/core/model/circuit/plan';

import type { Tripod, XY } from './paper';
import { svg } from './svg';

const PAPER = 'var(--dc-paper)';

/** Distance from a two-pin symbol's centre to the ends of its leads. */
export const GAP: Readonly<Partial<Record<Part['kind'], number>>> = {
  capacitor: 6, inductor: 26, diode: 13, zener: 13, led: 13, ac: 19, current: 19, controlled: 23,
  resistor: 24, source: 23, switch: 22,
};

export function twoPin(doc: Document, kind: DrawnKind, angle: number): SVGElement[] {
  const triangle = () => svg(doc, 'path', { d: 'M-13 -12V12L11 0Z', fill: PAPER });
  const circle = () => svg(doc, 'circle', { r: 19, fill: PAPER });
  const current = () => svg(doc, 'path', { d: 'M-11 0H10M3 -6L11 0L3 6' });
  switch (kind) {
    case 'capacitor': return [svg(doc, 'path', { d: 'M-6 -18V18M6 -18V18', 'stroke-width': 3.4 })];
    case 'inductor': return [svg(doc, 'path', { d: 'M-26 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 13 0' })];
    case 'diode':
    case 'led': {
      const body = [triangle(), svg(doc, 'path', { d: 'M12 -13V13', 'stroke-width': 3.2 })];
      if (kind === 'led') body.push(svg(doc, 'path', {
        d: 'M2 -18L12 -29M12 -29l-6 1.5M12 -29l-1.2 6M13 -16L23 -27M23 -27l-6 1.5M23 -27l-1.2 6',
        'stroke-width': 2,
      }));
      return body;
    }
    case 'zener': return [triangle(), svg(doc, 'path', { d: 'M6 -16L12 -12V12L18 16', 'stroke-width': 3 })];
    case 'ac': return [circle(), svg(doc, 'path', { d: 'M-11 0C-8 -11 -3 -11 0 0S8 11 11 0', transform: `rotate(${-angle})` })];
    case 'current': return [circle(), current()];
    case 'controlled': return [svg(doc, 'path', { d: 'M-23 0L0 -19L23 0L0 19Z', fill: PAPER }), current()];
    default: return [];
  }
}

function arrow(from: XY, to: XY, at: number, back: boolean): string {
  const x = from.x + (to.x - from.x) * at, y = from.y + (to.y - from.y) * at;
  const way = Math.atan2(to.y - from.y, to.x - from.x) + (back ? Math.PI : 0);
  const spot = (far: number, side: number) =>
    `${x + Math.cos(way) * far - Math.sin(way) * side} ${y + Math.sin(way) * far + Math.cos(way) * side}`;
  return `M${spot(9, 0)}L${spot(-6, 7)}L${spot(-6, -7)}Z`;
}

export function threePin(doc: Document, part: Part, tri: Tripod): SVGElement[] {
  const { mid, side, lone, first, second } = tri;
  const at = (x: number, y: number): XY => ({ x: mid.x + x * side, y: mid.y + y });
  const go = (...dots: XY[]): string => 'M' + dots.map(({ x, y }) => `${x} ${y}`).join('L');
  const up = Math.sign(first.y - mid.y), down = Math.sign(second.y - mid.y);
  if (part.kind === 'opamp') {
    const p = at(-44, up * 28), m = at(-44, down * 28);
    const polarity = (pin: XY) => go({ x: pin.x + 15 * side - 7, y: pin.y }, { x: pin.x + 15 * side + 7, y: pin.y });
    return [
      svg(doc, 'path', { d: go(first, { x: first.x, y: p.y }, p) + go(second, { x: second.x, y: m.y }, m) + go(at(52, 0), lone) }),
      svg(doc, 'path', { d: go(at(-44, -60), at(52, 0), at(-44, 60)) + 'Z', fill: PAPER }),
      svg(doc, 'path', {
        d: polarity(p) + go({ x: p.x + 15 * side, y: p.y - 7 }, { x: p.x + 15 * side, y: p.y + 7 }) + polarity(m),
        'stroke-width': 2.4,
      }),
    ];
  }
  const inward = part.kind === 'pnp' || part.kind === 'pmos';
  const body = svg(doc, 'circle', { cx: at(9, 0).x, cy: mid.y, r: 32, fill: PAPER });
  if (part.kind === 'nmos' || part.kind === 'pmos') {
    const drain = at(14, 17 * up), source = at(14, 17 * down);
    return [
      body,
      svg(doc, 'path', { d: go(lone, at(24, 0)) + go(first, { x: mid.x, y: drain.y }, drain) + go(second, { x: mid.x, y: source.y }, source) }),
      svg(doc, 'path', { d: go(at(24, -19), at(24, 19)) + go(at(14, -25), at(14, 25)), 'stroke-width': 3.6 }),
      svg(doc, 'path', { d: arrow(source, { x: mid.x, y: source.y }, 0.55, inward), fill: 'currentColor', stroke: 'none' }),
    ];
  }
  const collector = at(17, 9 * up), emitter = at(17, 9 * down);
  const upper = at(0, 27 * up), lower = at(0, 27 * down);
  return [
    body,
    svg(doc, 'path', { d: go(lone, at(17, 0)) + go(first, upper, collector) + go(second, lower, emitter) }),
    svg(doc, 'path', { d: go(at(17, -20), at(17, 20)), 'stroke-width': 4.4 }),
    svg(doc, 'path', { d: arrow(emitter, lower, 0.6, inward), fill: 'currentColor', stroke: 'none' }),
  ];
}

export function endMark(doc: Document, end: End, { x, y }: XY, way: number): SVGElement {
  if (end.is === 'ground') return svg(doc, 'path', {
    d: `M${x} ${y}v${14 * way}M${x - 15} ${y + 14 * way}h30M${x - 9.5} ${y + 20 * way}h19M${x - 4} ${y + 26 * way}h8`,
  });
  if (end.is === 'supply') return svg(doc, 'path', { d: `M${x} ${y}v${13 * way}M${x - 13} ${y + 13 * way}h26`, 'stroke-width': 3 });
  return svg(doc, 'circle', { cx: x, cy: y, r: 6, fill: PAPER });
}
