import type { Jot, JotChange, StrokeJot, TextJot } from '../../core/model/lecture/jots';
import { withJots } from '../../core/model/lecture/jots-limits';

export type JotTool = 'none' | 'pen' | 'mark' | 'lit' | 'text' | 'eraser';

interface HistoryEntry {
  readonly undo: JotChange;
  readonly redo: JotChange;
}

export class JotHistory {
  private readonly stack: HistoryEntry[] = [];

  constructor(private readonly limit = 100) {}

  get size(): number {
    return this.stack.length;
  }

  clear(): void {
    this.stack.length = 0;
  }

  record(before: readonly Jot[], change: JotChange): void {
    const beforeMap = new Map(before.map((jot) => [jot.id, jot]));
    const previousPut = change.put.flatMap((jot) => {
      const old = beforeMap.get(jot.id);
      return old ? [old] : [];
    });
    const removedNew = change.put.filter((jot) => !beforeMap.has(jot.id)).map((jot) => jot.id);
    const droppedOld = before.filter((jot) => change.drop.includes(jot.id));
    const undo: JotChange = { put: [...previousPut, ...droppedOld], drop: removedNew };
    const redo: JotChange = { put: change.put.map((jot) => structuredClone(jot)), drop: [...new Set(change.drop)] };
    this.stack.push({ undo, redo });
    if (this.stack.length > this.limit) this.stack.shift();
  }

  undo(current: readonly Jot[]): { jots: Jot[]; change: JotChange } | null {
    const entry = this.stack.pop();
    if (!entry) return null;
    return { jots: withJots(current, entry.undo), change: entry.undo };
  }
}

export function jotId(): string {
  return `j${Math.random().toString(36).slice(2, 10)}`;
}

export function eraseJotsAt(jots: readonly Jot[], x: number, y: number, radius = 10): { jots: Jot[]; drop: string[] } {
  const drop = jots.filter((jot) => jotHits(jot, x, y, radius)).map((jot) => jot.id);
  return { jots: jots.filter((jot) => !drop.includes(jot.id)), drop };
}

export function moveJot(jot: Jot, dx: number, dy: number): Jot {
  if (jot.kind === 'text') return { ...jot, x: jot.x + dx, y: jot.y + dy };
  if (jot.kind !== 'pen' && jot.kind !== 'mark') return jot;
  const dots = [...jot.dots];
  for (let i = 0; i < dots.length; i += 2) {
    dots[i] = (dots[i] ?? 0) + dx;
    dots[i + 1] = (dots[i + 1] ?? 0) + dy;
  }
  return { ...jot, dots };
}

export function resizeJotsForScale(jots: readonly Jot[], scale: number): Jot[] {
  if (scale === 1) return [...jots];
  return jots.map((jot) => {
    if (jot.kind === 'text') return { ...jot, x: jot.x * scale, y: jot.y * scale };
    if (jot.kind !== 'pen' && jot.kind !== 'mark') return jot;
    const dots = [...jot.dots];
    for (let i = 0; i < dots.length; i += 1) dots[i] = (dots[i] ?? 0) * scale;
    return { ...jot, dots };
  });
}

export function dotsToPolyline(dots: readonly number[]): string {
  const pairs: string[] = [];
  for (let i = 0; i + 1 < dots.length; i += 2) pairs.push(`${round(dots[i]!)},${round(dots[i + 1]!)}`);
  return pairs.join(' ');
}

export function jotHits(jot: Jot, x: number, y: number, radius: number): boolean {
  if (jot.kind === 'lit') return false;
  if (jot.kind === 'text') return x >= jot.x - radius && x <= jot.x + textWidth(jot) && y >= jot.y - radius && y <= jot.y + jot.unit;
  const width = jot.kind === 'mark' ? Math.max(radius, 10) : radius;
  for (let i = 0; i + 3 < jot.dots.length; i += 2) {
    if (segmentDistance(x, y, jot.dots[i]!, jot.dots[i + 1]!, jot.dots[i + 2]!, jot.dots[i + 3]!) <= width) return true;
  }
  return false;
}

export type StrokeDraft = Pick<StrokeJot, 'kind' | 'color'> & { dots: number[] };
export type TextDraft = Pick<TextJot, 'kind' | 'color' | 'text'>;

const textWidth = (jot: TextJot): number => Math.max(jot.unit, Array.from(jot.text).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1 : 0.6), 0) * jot.unit * 0.62);

function segmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

const round = (value: number): number => Math.round(value * 10) / 10;
