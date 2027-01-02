import { handsOf } from '@/core/model/lecture/pending';
import type { Circled, LectureView } from '@/core/model/lecture/types';

import { circledFromStroke } from '../circle';
import { type Box, type Dot, inkPath, loopAround, loopsAround } from './shape';

const NS = 'http://www.w3.org/2000/svg';

function layer(sheet: HTMLElement, name: string): SVGSVGElement {
  const svg = sheet.ownerDocument.createElementNS(NS, 'svg');
  svg.setAttribute('class', name);
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

function path(svg: SVGSVGElement): SVGPathElement {
  const stroke = svg.appendChild(svg.ownerDocument.createElementNS(NS, 'path'));
  stroke.setAttribute('class', 'dt2-wb-loop');
  return stroke;
}

export class CircleStroke {
  private readonly svg: SVGSVGElement;
  private readonly ink: SVGPathElement;
  private dots: Dot[] = [];
  readonly pointer: number;

  constructor(private sheet: HTMLElement, event: PointerEvent) {
    this.pointer = event.pointerId;
    this.svg = sheet.appendChild(layer(sheet, 'dt2-wb-ink'));
    this.ink = path(this.svg);
    this.move(event);
  }

  move(event: PointerEvent): void {
    const rect = this.sheet.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    const last = this.dots.at(-1);
    if (last && Math.hypot(last.x - x, last.y - y) < 2) return;
    if (this.dots.length >= 512) this.dots = this.dots.filter((_, i) => i % 2 === 0);
    this.dots.push({ x, y });
    this.ink.setAttribute('d', inkPath(this.dots));
  }

  finish(event: PointerEvent): Circled | null {
    this.move(event);
    this.cancel();
    const rect = this.sheet.getBoundingClientRect();
    return circledFromStroke(this.sheet, this.dots.map(({ x, y }) => ({ x: x + rect.left, y: y + rect.top })));
  }

  cancel(): void { this.svg.remove(); }
}

function boxes(item: HTMLElement, spots: readonly string[], root: DOMRect): Box[] {
  const rect = item.getBoundingClientRect();
  const local = (box: DOMRect): Box => ({ x: box.left - root.left, y: box.top - root.top, w: box.width, h: box.height });
  const out: Box[] = [];
  for (const spot of spots) {
    const units = /^u(\d+)-(\d+)$/.exec(spot);
    const region = /^r([\d.]+),([\d.]+),([\d.]+),([\d.]+)$/.exec(spot);
    if (region) {
      const [x, y, w, h] = region.slice(1).map(Number);
      out.push({ x: rect.left - root.left + x! * rect.width, y: rect.top - root.top + y! * rect.height,
        w: w! * rect.width, h: h! * rect.height });
    } else if (units) {
      for (const unit of item.querySelectorAll<HTMLElement>('[data-u]:not(.dsh-grind-wb-unit-hidden)')) {
        const index = Number(unit.dataset.u);
        if (index >= Number(units[1]) && index <= Number(units[2])) out.push(local(unit.getBoundingClientRect()));
      }
    } else {
      for (const part of item.querySelectorAll('[data-spot]')) {
        if (part.getAttribute('data-spot') === spot) out.push(local(part.getBoundingClientRect()));
      }
    }
  }
  if (!out.length && !item.querySelector('[data-u]')) out.push(local(rect));
  return loopsAround(out.filter(box => box.w > 0 && box.h > 0));
}

/** Re-resolve semantic spots in the current layout. No screen coordinates are persisted. */
export function renderRings(sheet: HTMLElement, view: LectureView | undefined, current: Circled | null): void {
  sheet.querySelector(':scope > .dt2-wb-rings')?.remove();
  const rings = new Map<string, { at: string; spots: string[]; tone: string }>();
  const add = (spot: Circled | undefined, tone: string): void => {
    if (!spot) return;
    for (const { at, spots } of [spot, ...(spot.more ?? [])]) rings.set(at + '|' + spots.join('|'), { at, spots, tone });
  };
  if (view) {
    for (const part of view.segments) if (!part.dropped) add(part.circled, 'answered');
    for (const hand of handsOf(view.lecture)) add(hand.asked, 'thinking');
    for (const line of view.lecture.retells?.at(-1)?.lines ?? []) add(line.circled, 'told');
  }
  if (current) add(current, 'picked');
  if (!rings.size) return;
  const svg = layer(sheet, 'dt2-wb-rings');
  const root = sheet.getBoundingClientRect();
  const items = [...sheet.querySelectorAll<HTMLElement>('[data-at], [data-title-at]')];
  for (const { at, spots, tone } of rings.values()) {
    const targets = items.filter(el => el.dataset.at === at);
    if (!targets.length) {
      const title = items.find(el => el.dataset.titleAt === at);
      if (title) targets.push(title);
    }
    for (const item of targets) {
      for (const box of boxes(item, spots, root)) {
        const loop = path(svg);
        loop.dataset.dt2WbRing = tone;
        loop.toggleAttribute('data-small', box.h < 34);
        loop.setAttribute('d', inkPath(loopAround(box)));
      }
    }
  }
  if (svg.childElementCount) sheet.appendChild(svg);
}
