import { findSnippet, parseInk, unitsOf } from '../../core/model/lecture/ink';
import type { Circled, Segment } from '../../core/model/lecture/types';

export interface Region {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function circledFromText(text: string, at: string, contextText = ''): Circled | null {
  const trimmed = text.trim();
  if (!trimmed || !/^[A-Za-z0-9_-]{1,128}:\d{1,2}$/.test(at)) return null;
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

const overlaps = (rect: RectLike, region: Region): number => {
  const x1 = Math.max(rect.left, region.x), x2 = Math.min(rect.right, region.x + region.width);
  const y1 = Math.max(rect.top, region.y), y2 = Math.min(rect.bottom, region.y + region.height);
  if (x2 <= x1 || y2 <= y1) return 0;
  const area = (x2 - x1) * (y2 - y1);
  const own = Math.max(1, rect.width * rect.height);
  return area / own;
};

export function circledFromRegion(boardEl: HTMLElement, region: Region): Circled | null {
  if (region.width < 3 || region.height < 3) return null;
  const items = [...boardEl.querySelectorAll<HTMLElement>('[data-at]')];
  const caughtList: { at: string; spots: string[]; words: string; share: number }[] = [];
  for (const item of items) {
    const rect = item.getBoundingClientRect();
    const share = overlaps(rect, region);
    if (share <= 0.15 && overlaps(rect, { x: region.x + region.width * 0.25, y: region.y + region.height * 0.25, width: region.width * 0.5, height: region.height * 0.5 }) <= 0) continue;
    const at = item.getAttribute('data-at');
    if (!at) continue;
    const spotEls = [...item.querySelectorAll<HTMLElement>('[data-spot]')].filter((el) => overlaps(el.getBoundingClientRect(), region) > 0.2);
    let spots: string[] = [];
    let words: string[] = [];
    if (spotEls.length > 0) {
      spots = [...new Set(spotEls.map((el) => el.getAttribute('data-spot')!).filter(Boolean))].slice(0, 12);
      words = spotEls.map((el) => el.getAttribute('data-label') ?? el.textContent ?? '').map((text) => text.trim()).filter(Boolean);
    } else {
      const unitEls = [...item.querySelectorAll<HTMLElement>('[data-u]')];
      const inside = unitEls.filter((el) => overlaps(el.getBoundingClientRect(), region) > 0.2);
      if (inside.length > 0) {
        const indices = inside.map((el) => Number(el.getAttribute('data-u'))).filter(Number.isInteger).sort((a, b) => a - b);
        spots = rangesOf(indices).map(([a, b]) => `u${a}-${b}`).slice(0, 12);
        words = [inside.map((el) => el.textContent ?? '').join('')];
      } else if (item.hasAttribute('data-text')) {
        spots = ['u0-9999'];
        words = [item.getAttribute('data-text') ?? ''];
      } else {
        const rx = Math.max(0, (region.x - rect.left) / Math.max(1, rect.width));
        const ry = Math.max(0, (region.y - rect.top) / Math.max(1, rect.height));
        const rw = Math.min(1 - rx, region.width / Math.max(1, rect.width));
        const rh = Math.min(1 - ry, region.height / Math.max(1, rect.height));
        spots = [`r${[rx, ry, rw, rh].map((value) => value.toFixed(3)).join(',')}`];
        words = [item.getAttribute('data-label') ?? item.textContent?.trim().slice(0, 40) ?? '这部分'];
      }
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
    const item = [...boardEl.querySelectorAll<HTMLElement>('[data-at]')].find((el) => el.getAttribute('data-at') === group.at);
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
