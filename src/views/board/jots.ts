import type { Jot, JotChange, StrokeJot, TextJot } from '../../core/model/lecture/jots';
import { JotSchema } from '../../core/model/lecture/jots';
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
  if (jot.kind === 'text') return jot.text.split('\n').some((line, i) => {
    const baseline = jot.y + i * JOT_LINE_HEIGHT;
    return x >= jot.x - radius && x <= jot.x + textWidth(line) + radius
      && y >= baseline - JOT_FONT_SIZE - radius && y <= baseline + radius;
  });
  const width = jot.kind === 'mark' ? Math.max(radius, 10) : radius;
  for (let i = 0; i + 3 < jot.dots.length; i += 2) {
    if (segmentDistance(x, y, jot.dots[i]!, jot.dots[i + 1]!, jot.dots[i + 2]!, jot.dots[i + 3]!) <= width) return true;
  }
  return false;
}

export type StrokeDraft = Pick<StrokeJot, 'kind' | 'color'> & { dots: number[] };
export type TextDraft = Pick<TextJot, 'kind' | 'color' | 'text'>;

export const JOT_FONT_SIZE = 16;
export const JOT_LINE_HEIGHT = 20;
const textWidth = (text: string): number =>
  Array.from(text).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1 : 0.65), 0) * JOT_FONT_SIZE;

function segmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

const round = (value: number): number => Math.round(value * 10) / 10;

// Keep the original step on older hosts whose jot schema predates side panels
// and speech. The live canvas always uses the more precise address.
function persistedJot(jot: Jot): Jot {
  if (!/(:v|\/said)$/.test(jot.at) || JotSchema.safeParse(jot).success) return jot;
  return { ...jot, at: jot.at.replace(/(:v|\/said)$/, '') };
}

/** A board owns one queue. Only a successful save of the same version removes
 * an edit. Exports and autosave drain the same in-flight request. */
export class JotSaver {
  private readonly put = new Map<string, Jot>();
  private readonly drop = new Set<string>();
  private readonly refused = new Set<string>();
  private sending: Promise<void> | undefined;
  private single = 0;

  constructor(private readonly save: (change: JotChange) => Promise<unknown>) {}

  get dirty(): boolean { return !!this.sending || !!(this.put.size + this.drop.size + this.refused.size); }
  get retryable(): boolean { return this.put.size + this.drop.size > 0; }

  queue(change: JotChange): void {
    for (const id of change.drop) {
      this.refused.delete(id);
      this.put.delete(id);
      this.drop.add(id);
    }
    for (const jot of change.put) {
      this.refused.delete(jot.id);
      this.drop.delete(jot.id);
      this.put.set(jot.id, structuredClone(jot));
    }
  }

  async flush(): Promise<void> {
    while (this.sending || this.retryable) {
      await (this.sending ??= this.send().finally(() => { this.sending = undefined; }));
    }
    if (this.refused.size) throw new Error('Unsaved notes');
  }

  private async send(): Promise<void> {
    const put = [...this.put.values()].slice(0, this.single ? 1 : 100);
    const drop = [...this.drop];
    try {
      await this.save({ put: put.map(persistedJot), drop });
      for (const id of drop) this.drop.delete(id);
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (!put.length || !(code === 'validation' || code === 'invalid-input' || (error instanceof Error && error.name === 'ZodError'))) throw error;
      if (put.length > 1) { this.single = put.length; return; }
      for (const jot of put) if (this.put.get(jot.id) === jot) this.refused.add(jot.id);
    }
    for (const jot of put) if (this.put.get(jot.id) === jot) this.put.delete(jot.id);
    this.single = Math.max(0, this.single - 1);
  }
}

export const REF_JOT_WIDTH = 800;
const distance = (box: DOMRect, x: number, y: number) =>
  Math.hypot(Math.max(0, box.left - x, x - box.right), Math.max(0, box.top - y, y - box.bottom));

function nearest(root: HTMLElement, selector: string, x: number, y: number): HTMLElement | undefined {
  let best: HTMLElement | undefined;
  let gap = Infinity;
  for (const item of root.querySelectorAll<HTMLElement>(selector)) {
    const box = item.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const away = distance(box, x, y);
    if (away < gap) { best = item; gap = away; }
  }
  return best;
}

type InkJot = Exclude<Jot, { kind: 'lit' }>;
function origin(sheet: HTMLElement, item: HTMLElement, on: string | undefined, side: InkJot['side']) {
  const root = sheet.getBoundingClientRect();
  const unit = on && [...item.querySelectorAll<HTMLElement>('[data-u]')].find(el => 'u' + el.dataset.u === on);
  const rect = (unit || item).getBoundingClientRect();
  const scale = REF_JOT_WIDTH / (sheet.clientWidth || root.width || REF_JOT_WIDTH);
  return { x: ((side === 'right' ? item.getBoundingClientRect().right : rect.left) - root.left) * scale,
    y: (rect.top - root.top) * scale };
}

/** Sheet coordinates are used for pointer input. Store offsets from a nearby
 * character or picture edge so a reflow moves the note with its card. */
export function anchorJot(sheet: HTMLElement, jot: InkJot): Jot {
  const root = sheet.getBoundingClientRect();
  const scale = (sheet.clientWidth || root.width || REF_JOT_WIDTH) / REF_JOT_WIDTH;
  const x = root.left + (jot.kind === 'text' ? jot.x : jot.dots[0]!) * scale;
  const y = root.top + (jot.kind === 'text' ? jot.y : jot.dots[1]!) * scale;
  const item = nearest(sheet, '.dsh-grind-wb-item[data-at]', x, y);
  if (!item?.dataset.at) return jot;
  const box = item.getBoundingClientRect();
  const letter = x >= box.left && x <= box.right ? nearest(item, '[data-u]:not(.dsh-grind-wb-unit-hidden)', x, y) : undefined;
  const on = letter ? 'u' + letter.dataset.u : undefined;
  const side = letter ? undefined : x > box.right ? 'right' : 'left';
  const offset = origin(sheet, item, on, side);
  const moved = moveJot(jot, -offset.x, -offset.y);
  return { ...moved, at: item.dataset.at, ...(on ? { on } : {}), ...(side ? { side } : {}) };
}

/** Unanchored jots are older, sheet-relative notes. */
export function sheetJot(sheet: HTMLElement, jot: Jot): Jot | undefined {
  if (jot.kind === 'lit' || (!jot.on && !jot.side)) return jot;
  const item = [...sheet.querySelectorAll<HTMLElement>('.dsh-grind-wb-item[data-at]')].find(el => el.dataset.at === jot.at);
  if (!item) return undefined;
  const offset = origin(sheet, item, jot.on, jot.side);
  const placed = moveJot(jot, offset.x, offset.y);
  if (placed.kind !== 'text' || !placed.on) return placed;

  // Reflow a letter-anchored note inside its own card. Always start from the
  // saved text and offset so widening the board restores the original layout.
  const root = sheet.getBoundingClientRect();
  const box = item.getBoundingClientRect();
  const scale = placed.unit / (sheet.clientWidth || root.width || placed.unit);
  const width = (box.width - 8) * scale;
  if (width < JOT_FONT_SIZE) return placed;
  const left = (box.left - root.left + 4) * scale;
  const lines: string[] = [];
  let line = '', used = 0;
  for (const ch of placed.text) {
    const size = textWidth(ch);
    if (ch === '\n' || used + size > width) {
      lines.push(line);
      line = '';
      used = 0;
      if (ch === '\n') continue;
    }
    line += ch;
    used += size;
  }
  lines.push(line);
  const rightmost = left + width - Math.max(...lines.map(textWidth));
  return { ...placed, x: Math.max(left, Math.min(placed.x, rightmost)), text: lines.join('\n') };
}

const CONTROLS = 'button, a, input, textarea, select, label, summary, video, [data-jot-edit], [contenteditable=true], [role=button], [role=slider]';
const GRIPS = '.dt2-wb-draw rect, .dt2-wb-grab, .dt2-wb-aim, .dt2-wb-bar-room, .dt2-lab-drag, [data-lab-miss], [data-grip], [data-point]';
const TEXT = '[data-u], .dsh-grind-wb-line > span, .dsh-grind-wb-group-head > *, .dsh-grind-wb-card-title, .dsh-grind-wb-note, .dt2-wb-note, .dt2-wb-title, .dt2-wb-term, .dt2-wb-versus, .dt2-wb-end, .dt2-rich-text, .dt2-wb-table-scroll, .dt2-wb-endcard, .dt2-kit-reads, .dt2-chalk-tools, .dt2-lab > header > *, .dt2-lab-below > *';

export function canPan(target: Element, middle = false): boolean {
  if (target.closest(CONTROLS) || target.closest(GRIPS)) return false;
  return middle || !target.closest(TEXT);
}
