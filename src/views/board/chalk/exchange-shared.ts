import type { Patch } from '@/core/model/lecture/chalk/exchange-change';
import type { Frame, Schedule } from '@/core/model/lecture/chalk/exchange-model';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import type { KeyboardEvent, PointerEvent } from '@/views/board/native';
import { useEffect, useRef, useState } from '@/views/board/native';
export interface Props extends ChalkViewProps {
  a: Schedule;
  f: Frame;
  width: number;
  src: number;
  dst: number;
  selected: number;
  select: (i: number, j: number) => void;
  choose: (i: number) => void;
  apply: (p: Patch) => void;
}
export const ink = 'var(--ex-ink)',
  dim = 'var(--ex-dim)',
  paper = 'var(--ex-paper)',
  hair = 'var(--ex-hair)';
export const blue = 'var(--ex-blue)',
  orange = 'var(--ex-hot)',
  green = 'var(--ex-green)';
const colors = [blue, orange, green, 'var(--ex-purple)', 'var(--ex-ocean)', 'var(--ex-gold)', 'var(--ex-pink)', dim];
export const color = (i: number) => colors[i] ?? ink;
export function shortName(s: string, pixels: number, font = 13) {
  let n = 0,
    result = '';
  for (const c of s) {
    n += font * (c.charCodeAt(0) > 255 ? 1.04 : /[MW%@]/.test(c) ? 0.9 : 0.62);
    if (n > pixels - 4) return [...result].slice(0, -1).join('') + '…';
    result += c;
  }
  return result;
}
export function useWidth(narrow: boolean) {
  const host = useRef<HTMLDivElement>(null);
  const [measured, set] = useState(0);
  useEffect(() => {
    const el = host.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observe = new ResizeObserver(([entry]) => set(Math.floor(entry!.contentRect.width)));
    observe.observe(el);
    return () => observe.disconnect();
  }, []);
  return { host, width: Math.max(248, measured || (narrow ? 314 : 630)) };
}
export function activate(onClick: () => void) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick,
    onKeyDown: (e: KeyboardEvent<SVGElement>) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }
    },
  };
}
export function slider(
  lo: number,
  hi: number,
  current: number,
  step: number,
  label: string,
  describe: string,
  change: (v: number) => void,
  x0: number,
  x1: number,
  width: number,
) {
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const t = (((e.clientX - b.left) * width) / b.width - x0) / (x1 - x0);
    const v = lo + Math.max(0, Math.min(1, t)) * (hi - lo);
    change(v);
  };
  return {
    role: 'slider',
    tabIndex: 0,
    'aria-label': label,
    'aria-valuemin': lo,
    'aria-valuemax': hi,
    'aria-valuenow': current,
    'aria-valuetext': describe,
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      move(e);
    },
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
    },
    onKeyDown: (e: KeyboardEvent<SVGSVGElement>) => {
      const next =
        e.key === 'Home'
          ? lo
          : e.key === 'End'
            ? hi
            : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
              ? current - step
              : e.key === 'ArrowRight' || e.key === 'ArrowUp'
                ? current + step
                : undefined;
      if (next !== undefined) {
        e.preventDefault();
        e.stopPropagation();
        change(Math.max(lo, Math.min(hi, next)));
      }
    },
  };
}
