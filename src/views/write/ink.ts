import { rasterPng } from './raster';

export interface Dot { readonly x: number; readonly y: number }
export interface Stroke { readonly id: number; readonly dots: readonly Dot[]; readonly read?: true }

let last = 0;
export const strokeOf = (dots: readonly Dot[]): Stroke => ({ id: ++last, dots });
export const fresh = (strokes: readonly Stroke[]): Stroke[] => strokes.filter(stroke => !stroke.read);

/** Distance to the whole segment, even when a fast pen delivered sparse samples. */
export function rubbed(strokes: readonly Stroke[], at: Dot): Stroke[] {
  return strokes.filter(({ dots }) => dots.some((dot, i) => {
    const from = dots[i - 1] ?? dot;
    const dx = dot.x - from.x;
    const dy = dot.y - from.y;
    const along = Math.max(0, Math.min(1, ((at.x - from.x) * dx + (at.y - from.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(from.x + dx * along - at.x, from.y + dy * along - at.y) < 9;
  }));
}

/** Round joins, quadratic midpoints and a tiny segment for a single pen tap. */
export function inkPath(dots: readonly Dot[]): string {
  const first = dots[0];
  if (!first) return '';
  let path = `M${first.x} ${first.y}`;
  if (dots.length === 1) return path + 'h0.01';
  for (let i = 1; i < dots.length - 1; i++) {
    const a = dots[i]!;
    const b = dots[i + 1]!;
    path += `Q${a.x} ${a.y} ${(a.x + b.x) / 2} ${(a.y + b.y) / 2}`;
  }
  const end = dots[dots.length - 1]!;
  return path + `L${end.x} ${end.y}`;
}

/** One history entry per gesture. Reading is permanent across undo and redo. */
export class InkHistory {
  private frames: (readonly Stroke[])[];
  private index = 0;

  constructor(start: readonly Stroke[] = []) {
    this.frames = [start];
    for (const stroke of start) last = Math.max(last, stroke.id);
  }

  get strokes(): readonly Stroke[] { return this.frames[this.index]!; }
  get canUndo(): boolean { return this.index > 0; }
  get canRedo(): boolean { return this.index < this.frames.length - 1; }

  change(next: readonly Stroke[]): void {
    if (next === this.strokes) return;
    this.frames.splice(this.index + 1, this.frames.length, next);
    if (this.frames.length > 100) this.frames.shift();
    this.index = this.frames.length - 1;
  }

  undo(): void { if (this.canUndo) this.index--; }
  redo(): void { if (this.canRedo) this.index++; }
  clear(): void { if (this.strokes.length) this.change([]); }

  markRead(read: readonly Stroke[]): void {
    const replacements = new Map(read.map(stroke => [stroke.id, { ...stroke, read: true as const }]));
    this.frames = this.frames.map(frame => frame.map(stroke => replacements.get(stroke.id) ?? stroke));
  }
}

const EDGE = 24;

function bounds(lines: readonly (readonly Dot[])[]) {
  let x = Infinity;
  let y = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const dots of lines) for (const point of dots) {
    x = Math.min(x, point.x);
    y = Math.min(y, point.y);
    right = Math.max(right, point.x);
    bottom = Math.max(bottom, point.y);
  }
  return { x, y, w: right - x, h: bottom - y };
}

export function brought(lines: readonly (readonly Dot[])[], width: number): Stroke[] {
  const visible = lines.map(dots => dots.filter(dot => Number.isFinite(dot.x) && Number.isFinite(dot.y))).filter(dots => dots.length);
  if (!visible.length) return [];
  const box = bounds(visible);
  const scale = Math.min(1, Math.max(1, width - EDGE * 2) / Math.max(1, box.w), (2400 - EDGE * 2) / Math.max(1, box.h));
  return visible.map(dots => strokeOf(dots.map(({ x, y }) => ({
    x: EDGE + (x - box.x) * scale, y: EDGE + (y - box.y) * scale,
  }))));
}

/** Crop only new ink, with a white margin and an 1800 px upper bound. */
export async function pictureOf(strokes: readonly Stroke[], doc = typeof activeDocument === 'undefined' ? undefined : activeDocument): Promise<Uint8Array> {
  const lines = fresh(strokes).map(stroke => stroke.dots).filter(dots => dots.length);
  if (!lines.length) throw new Error('No unread strokes');
  const box = bounds(lines);
  const w = box.w + EDGE * 2;
  const h = box.h + EDGE * 2;
  const scale = Math.min(2, 1800 / Math.max(w, h));
  const width = Math.ceil(w * scale);
  const height = Math.ceil(h * scale);
  const left = EDGE - box.x;
  const top = EDGE - box.y;
  if (doc && typeof Path2D !== 'undefined') {
    const canvas = doc.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    try {
      const pen = canvas.getContext('2d');
      if (pen) {
        pen.fillStyle = '#fff';
        pen.fillRect(0, 0, width, height);
        pen.setTransform(scale, 0, 0, scale, left * scale, top * scale);
        Object.assign(pen, { strokeStyle: '#111', lineWidth: 2.6, lineCap: 'round', lineJoin: 'round' });
        for (const dots of lines) pen.stroke(new Path2D(inkPath(dots)));
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
        if (blob?.size) return new Uint8Array(await blob.arrayBuffer());
      }
    } catch {
      // A partial DOM may provide the canvas element but no working 2D context.
    }
  }
  return rasterPng(lines, { width, height, left, top, scale });
}
