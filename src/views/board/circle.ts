import { findSnippet, parseInk, unitsOf } from '../../core/model/lecture/ink';
import type { Circled, Segment } from '../../core/model/lecture/types';
import { type Dot, regionOf } from './views/shape';

export interface Region {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly contains?: (point: Dot) => boolean;
}

export function circledFromText(text: string, at: string, contextText = ''): Circled | null {
  const trimmed = text.trim();
  if (!trimmed || !/^[A-Za-z0-9_-]{1,128}:\d{1,3}(?::v|\/said)?$/.test(at)) return null;
  const units = unitsOf(parseInk(contextText || trimmed));
  const found = findSnippet(units, trimmed);
  const spots = found ? [`u${found.from}-${found.to}`] : ['u0-9999'];
  return {
    at,
    spots,
    words: trimmed.slice(0, 1200),
    ...(contextText ? { within: contextText.slice(0, 400) } : {}),
  };
}

export function circledFromAction(text: string, segmentId: string, segment: Segment): Circled | null {
  for (const [index, { do: action }] of segment.steps.entries()) {
    if (!action || !('id' in action)) continue;
    const content = action.type === 'write' ? action.text : action.type === 'term' ? `${action.word} ${action.def}` : action.type === 'derive' ? action.lines.map((line) => line.tex).join(' ') : '';
    if (!content) continue;
    const found = circledFromText(text, `${segmentId}:${index}`, content);
    if (found && (action.type !== 'write' || findSnippet(unitsOf(parseInk(action.text)), text) !== null || content.includes(text))) return found;
  }
  return null;
}

interface RectLike { left: number; top: number; right: number; bottom: number; width: number; height: number }

const overlaps = (rect: RectLike, region: Region, boundsOnly = false): number => {
  const x1 = Math.max(rect.left, region.x), x2 = Math.min(rect.right, region.x + region.width);
  const y1 = Math.max(rect.top, region.y), y2 = Math.min(rect.bottom, region.y + region.height);
  if (x2 <= x1 || y2 <= y1) return 0;
  // A passing stroke can graze adjacent letters. Require their centres to be
  // inside, while still accepting a small region within a larger figure.
  if (!boundsOnly && region.contains) {
    const x = rect.width > region.width ? (x1 + x2) / 2 : rect.left + rect.width / 2;
    const y = rect.height > region.height ? (y1 + y2) / 2 : rect.top + rect.height / 2;
    if (!region.contains({ x, y })) return 0;
  }
  const area = (x2 - x1) * (y2 - y1);
  const own = Math.max(1, rect.width * rect.height);
  return area / own;
};

const IGNORED = 'button:not(.dt2-term), input, select, textarea, [data-jot-id], [data-jot], [hidden], [aria-hidden="true"], .dsh-grind-wb-unit-hidden, svg, style, script';
const TITLES = '[data-title-at]';
const wordEdge = /^[\s，。、；：！？,.;:!?（）()「」『』“”"'‘’]$/;

function wordsOf(el: Element): string {
  const source = el.getAttribute('data-math') ?? el.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
  return source ? '$' + source + '$' : el.textContent ?? '';
}

interface Letter { text: string; line: Element; hit: boolean; math?: boolean }
function selected(units: readonly Letter[]): number[] {
  const hits = new Set<number>();
  const latin = (unit?: Letter) => unit && !unit.math && /^[A-Za-z0-9]$/.test(unit.text);
  let previous = -1;
  units.forEach((unit, i) => {
    if (!unit.hit) return;
    if (previous >= 0 && i - previous <= 4 && units[previous]?.line === unit.line) {
      for (let j = previous + 1; j < i; j++) hits.add(j);
    }
    previous = i;
    hits.add(i);
    if (latin(unit)) for (const direction of [-1, 1]) {
      for (let j = i + direction; units[j]?.line === unit.line && latin(units[j]) && !hits.has(j); j += direction) hits.add(j);
    }
  });
  const list = [...hits].sort((a, b) => a - b);
  while (list.length > 1 && wordEdge.test(units[list[0]!]!.text)) list.shift();
  while (list.length > 1 && wordEdge.test(units[list.at(-1)!]!.text)) list.pop();
  return list;
}

// Unnumbered captions and published answers use DOM ranges. Treat a formula
// or a program line as one unit and ignore the duplicate accessible math tree.
function looseWords(root: HTMLElement, region: Region, tap: boolean): string {
  const doc = root.ownerDocument;
  const range = doc.createRange();
  const walker = doc.createTreeWalker(root, 4);
  const letters: Letter[] = [];
  const seen = new Set<Element>();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest(IGNORED)) continue;
    const line = parent.closest('p, h1, h2, h3, h4, li, td, th, dd, dt, figcaption, section, div') ?? root;
    const math = parent.closest('[data-math], .dt2-math, .dt2-math-code, .katex');
    if (math) {
      if (seen.has(math)) continue;
      seen.add(math);
      letters.push({ text: wordsOf(math), line, hit: overlaps(math.getBoundingClientRect(), region) > 0, math: true });
      continue;
    }
    if (!overlaps(line.getBoundingClientRect(), region, true) || doc.defaultView?.getComputedStyle(parent).visibility === 'hidden') continue;
    if (typeof range.getBoundingClientRect !== 'function') {
      if (overlaps(parent.getBoundingClientRect(), region)) letters.push({ text: node.textContent ?? '', line, hit: true });
      continue;
    }
    let offset = 0;
    for (const text of node.textContent ?? '') {
      range.setStart(node, offset);
      range.setEnd(node, offset += text.length);
      letters.push({ text, line, hit: overlaps(range.getBoundingClientRect(), region) > 0 });
    }
  }
  if (tap) {
    const line = letters.find(one => one.hit)?.line;
    for (const letter of letters) letter.hit = letter.line === line;
  }
  const taken = selected(letters);
  return taken.map((i, n) => (n && (taken[n - 1] !== i - 1 || letters[i]!.line !== letters[i - 1]?.line) ? ' ' : '') + letters[i]!.text).join('').trim();
}

/** Capture before moving focus to the question box or rerendering the board. */
export function circledFromSelection(root: HTMLElement): Circled | null {
  const selection = root.ownerDocument.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const start = range.startContainer;
  const parent = start.nodeType === 1 ? start as Element : start.parentElement;
  if (!parent || parent.closest(IGNORED)) return null;
  const item = parent.closest<HTMLElement>('[data-at], [data-title-at]');
  const at = item?.dataset.at ?? item?.dataset.titleAt;
  if (!item || !at) return null;
  const picked = [...item.querySelectorAll<HTMLElement>('[data-u]')].filter(unit => !unit.closest(IGNORED) && range.intersectsNode(unit));
  if (picked.length) return {
    at, spots: rangesOf(picked.map(unit => Number(unit.dataset.u))).slice(0, 12).map(([a, b]) => 'u' + a + '-' + b),
    words: picked.map(wordsOf).join('').trim().slice(0, 1100),
  };
  return circledFromText(selection.toString(), at, item.dataset.text ?? item.textContent ?? '');
}

export function circledFromStroke(board: HTMLElement, dots: readonly Dot[]): Circled | null {
  if (!dots.length) return null;
  const { box, kind, has } = regionOf(dots);
  if (kind === 'tap') return circledFromRegion(board, { x: box.x + box.w / 2, y: box.y + box.h / 2, width: 0, height: 0 });
  // Two opposite corners are still accepted for an old-style drag selection.
  return circledFromRegion(board, {
    x: box.x, y: box.y, width: box.w, height: box.h,
    ...(kind === 'loop' && dots.length > 3 ? { contains: has } : {}),
  });
}

export function circledFromRegion(boardEl: HTMLElement, area: Region): Circled | null {
  const tap = area.width < 3 && area.height < 3;
  const region = tap ? { x: area.x - 3, y: area.y - 3, width: 6, height: 6 } : area;
  const items = [...boardEl.querySelectorAll<HTMLElement>('[data-at], [data-title-at]')].filter(item => !item.closest(IGNORED));
  const caughtList: { at: string; spots: string[]; words: string; share: number }[] = [];
  for (const item of items) {
    const rect = item.getBoundingClientRect();
    const share = overlaps(rect, region, true);
    if (share <= 0) continue;
    const at = item.dataset.at ?? item.dataset.titleAt;
    if (!at) continue;
    const spotEls = [...item.querySelectorAll<HTMLElement>('[data-spot]')].filter(el => !el.closest('button:not(.dt2-term), [hidden]') && overlaps(el.getBoundingClientRect(), region) > (tap ? 0 : 0.2));
    const unitEls = [...item.querySelectorAll<HTMLElement>('[data-u]')].filter(el => !el.closest(IGNORED) && el.style.display !== 'none');
    const units = unitEls.map(el => ({
      line: el.parentElement ?? item, text: wordsOf(el), math: el.hasAttribute('data-math'),
      hit: overlaps(el.getBoundingClientRect(), region) > (tap ? 0 : 0.2),
    }));
    const list = selected(units);
    let spots: string[] = [];
    let words: string[] = [];
    if (list.length) {
      spots = rangesOf(list.map(i => Number(unitEls[i]!.dataset.u))).slice(0, 12).map(([a, b]) => 'u' + a + '-' + b);
      words = [list.map((i, n) => (n && list[n - 1] !== i - 1 ? ' ' : '') + units[i]!.text).join('')];
    } else if (spotEls.length) {
      spots = [...new Set(spotEls.map(el => el.dataset.spot!).filter(Boolean))].slice(0, 12);
      words = spotEls.map(el => el.dataset.name ?? el.dataset.label ?? wordsOf(el));
    } else {
      const loose = item.matches(TITLES) ? item.textContent : looseWords(item, region, tap);
      if ((!loose || item.matches(TITLES)) && !overlaps(rect, region)) continue;
      if (!loose && item.querySelector('[data-u], button, textarea, select') && !item.querySelector('svg')) continue;
      const rx = Math.max(0, (region.x - rect.left) / Math.max(1, rect.width));
      const ry = Math.max(0, (region.y - rect.top) / Math.max(1, rect.height));
      const rw = Math.min(1 - rx, region.width / Math.max(1, rect.width));
      const rh = Math.min(1 - ry, region.height / Math.max(1, rect.height));
      spots = ['r' + [rx, ry, rw, rh].map(value => value.toFixed(3)).join(',')];
      words = [loose || item.dataset.text || item.dataset.label || item.querySelector('svg')?.getAttribute('aria-label') || '这部分'];
    }
    const joined = words.join(' ').replace(/\s+/g, ' ').trim().slice(0, 240) || '这部分';
    caughtList.push({ at, spots, words: joined, share });
  }
  if (caughtList.length === 0) return null;
  caughtList.sort((a, b) => b.share - a.share);
  const main = caughtList[0]!;
  const more = caughtList.slice(1, 8).filter((entry) => entry.at !== main.at || entry.spots.join(',') !== main.spots.join(','));
  return {
    at: main.at,
    spots: main.spots,
    words: [main.words, ...more.map((entry) => entry.words)].join('；').slice(0, 1100),
    ...(more.length > 0 ? { more: more.map(({ at, spots }) => ({ at, spots })) } : {}),
  };
}

export function highlightCircled(boardEl: HTMLElement, circled: Circled | null): void {
  for (const el of boardEl.querySelectorAll('.dsh-grind-wb-spot-lit')) el.classList.remove('dsh-grind-wb-spot-lit');
  if (!circled) return;
  const all = [...(circled.more ? [{ at: circled.at, spots: circled.spots }, ...circled.more] : [{ at: circled.at, spots: circled.spots }])];
  for (const group of all) {
    const item = [...boardEl.querySelectorAll<HTMLElement>('[data-at]')].find(el => el.dataset.at === group.at && !el.closest(IGNORED))
      ?? [...boardEl.querySelectorAll<HTMLElement>(TITLES)].find(el => el.dataset.titleAt === group.at);
    if (!item) continue;
    for (const spot of group.spots) {
      if (spot.startsWith('u')) {
        const match = /^u(\d+)-(\d+)$/.exec(spot);
        const [from, to] = match ? [Number(match[1]), Number(match[2])] : [0, Number.MAX_SAFE_INTEGER];
        for (const unit of item.querySelectorAll<HTMLElement>('[data-u]')) {
          const index = Number(unit.getAttribute('data-u'));
          if (index >= from && index <= to) unit.classList.add('dsh-grind-wb-spot-lit');
        }
      } else {
        for (const el of item.querySelectorAll<HTMLElement>('[data-spot]')) {
          if (el.getAttribute('data-spot') === spot) el.classList.add('dsh-grind-wb-spot-lit');
        }
        if (spot.startsWith('r')) item.classList.add('dsh-grind-wb-spot-lit');
      }
    }
  }
}

function rangesOf(indices: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const index of indices) {
    const last = out.at(-1);
    if (last && index <= last[1] + 1) last[1] = Math.max(last[1], index);
    else out.push([index, index]);
  }
  return out;
}
