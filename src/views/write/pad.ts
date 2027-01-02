import { Component } from 'obsidian';

import { createDiv } from '@/views/shared/dom';

import { type Dot, InkHistory, inkPath, rubbed, type Stroke, strokeOf } from './ink';

const SVG = 'http://www.w3.org/2000/svg';
const TAIL = 32;

interface Gesture {
  readonly id: number;
  readonly erasing: boolean;
  readonly dots: Dot[];
  kept: readonly Stroke[];
}

export interface PadOptions {
  readonly label: string;
  readonly start?: readonly Stroke[] | undefined;
  readonly onChange: (strokes: readonly Stroke[]) => void;
}

export class Pad extends Component {
  readonly history: InkHistory;
  readonly el: HTMLDivElement;
  private readonly sheet: SVGSVGElement;
  private readonly live: SVGPathElement;
  private readonly touches = new Map<number, number>();
  private stylus = false;
  private gesture: Gesture | undefined;
  private erasing = false;
  private disabled = false;
  private height = 210;

  constructor(parent: HTMLElement, private readonly options: PadOptions) {
    super();
    this.history = new InkHistory(options.start);
    const doc = parent.ownerDocument;
    this.el = parent.appendChild(createDiv({ className: 'dt2-pad', attrs: { 'data-jot-edit': '' } }, doc));
    this.sheet = this.el.appendChild(doc.createElementNS(SVG, 'svg'));
    this.sheet.setAttribute('role', 'img');
    this.sheet.setAttribute('aria-label', options.label);
    this.live = doc.createElementNS(SVG, 'path');
    this.paint(this.history.strokes);
  }

  override onload(): void {
    this.registerDomEvent(this.el, 'pointerdown', event => this.down(event));
    this.registerDomEvent(this.el, 'pointermove', event => this.move(event));
    this.registerDomEvent(this.el, 'pointerup', event => this.finish(event));
    this.registerDomEvent(this.el, 'pointercancel', event => this.finish(event));
    this.registerDomEvent(this.el, 'lostpointercapture', event => this.finish(event));
    this.register(() => this.el.remove());
  }

  setDisabled(disabled: boolean): void {
    this.disabled = disabled;
    if (disabled) {
      this.touches.clear();
      this.cancel();
    }
  }

  setEraser(on: boolean): void {
    this.erasing = on;
    this.el.toggleAttribute('data-erasing', on);
  }

  undo(): void { this.history.undo(); this.changed(); }
  redo(): void { this.history.redo(); this.changed(); }
  clear(): void { this.history.clear(); this.changed(); }
  markRead(strokes: readonly Stroke[]): void { this.history.markRead(strokes); this.changed(); }

  private changed(): void {
    this.gesture = undefined;
    this.live.removeAttribute('d');
    this.paint(this.history.strokes);
    this.options.onChange(this.history.strokes);
  }

  private paint(strokes: readonly Stroke[]): void {
    let width = 0;
    let bottom = 0;
    const paths = strokes.map(({ dots, read }) => {
      for (const dot of dots) {
        width = Math.max(width, dot.x);
        bottom = Math.max(bottom, dot.y);
      }
      const path = this.sheet.ownerDocument.createElementNS(SVG, 'path');
      path.setAttribute('d', inkPath(dots));
      if (read) path.setAttribute('data-read', '');
      return path;
    });
    if (!strokes.length) this.height = 210;
    else if (bottom > this.height - 90) this.height = Math.min(2400, Math.max(this.height + 150, bottom + 90));
    this.sheet.setAttribute('width', String(width + 12));
    this.sheet.setAttribute('height', String(this.height));
    this.sheet.setAttribute('data-dt2-pad', String(strokes.length));
    this.sheet.replaceChildren(...paths, this.live);
  }

  private cancel(): void {
    if (!this.gesture) return;
    this.gesture = undefined;
    this.live.removeAttribute('d');
    this.paint(this.history.strokes);
  }

  private down(event: PointerEvent): void {
    const tail = (event.buttons & TAIL) !== 0;
    if (this.disabled || (event.button !== 0 && !tail)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.pointerType === 'pen') this.stylus = true;
    if (event.pointerType === 'touch') this.touches.set(event.pointerId, event.clientY);
    try { this.sheet.setPointerCapture?.(event.pointerId); } catch { /* Already released. */ }
    if (this.gesture && this.touches.has(this.gesture.id)) this.cancel();
    if (this.gesture || (event.pointerType === 'touch' && (this.stylus || this.touches.size > 1))) return;
    this.gesture = { id: event.pointerId, erasing: this.erasing || tail, kept: this.history.strokes, dots: [] };
    this.move(event);
  }

  private move(event: PointerEvent): void {
    const touch = this.touches.get(event.pointerId);
    if (touch !== undefined) this.touches.set(event.pointerId, event.clientY);
    const gesture = this.gesture;
    if (!gesture || gesture.id !== event.pointerId) {
      if (touch !== undefined) this.el.scrollTop += (touch - event.clientY) / this.touches.size;
      return;
    }
    const box = this.sheet.getBoundingClientRect();
    const samples = event.getCoalescedEvents?.();
    const before = gesture.kept;
    for (const sample of samples?.length ? samples : [event]) {
      const dot = { x: Math.max(0, sample.clientX - box.left), y: Math.min(2400, Math.max(0, sample.clientY - box.top)) };
      if (gesture.erasing) {
        const gone = rubbed(gesture.kept, dot);
        if (gone.length) gesture.kept = gesture.kept.filter(stroke => !gone.includes(stroke));
      } else {
        const previous = gesture.dots.at(-1);
        if (previous?.x !== dot.x || previous.y !== dot.y) gesture.dots.push(dot);
      }
    }
    if (gesture.kept !== before) this.paint(gesture.kept);
    if (!gesture.erasing) this.live.setAttribute('d', inkPath(gesture.dots));
  }

  private finish(event: PointerEvent): void {
    this.touches.delete(event.pointerId);
    const gesture = this.gesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    if (event.type !== 'pointerup') {
      this.cancel();
      return;
    }
    this.move(event);
    this.history.change(gesture.erasing ? gesture.kept : [...gesture.kept, strokeOf(gesture.dots)]);
    this.changed();
  }
}
