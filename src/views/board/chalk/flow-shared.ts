import type { Patch } from '@/core/model/lecture/chalk/flow-change';
import type { Frame, Schedule } from '@/core/model/lecture/chalk/flow-sim';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from '@/views/board/native';
export interface Props extends ChalkViewProps {
  a: Schedule;
  f: Frame;
  width: number;
  station: string;
  batch: string;
  selected: number;
  setStation: (id: string) => void;
  setBatch: (id: string) => void;
  choose: (n: number) => void;
  apply: (p: Patch, frame?: 'end' | 'now') => void;
}
export const clip = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));
export const accent = (group: number) =>
  ['var(--fl-blue)', 'var(--fl-teal)', 'var(--fl-amber)', 'var(--fl-ink)'][group % 4]!;
export const useMarker = () => useId().replace(/\W/g, '');
export function useWidth(narrow: boolean) {
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(narrow ? 320 : 620);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(215, Math.floor(el.clientWidth)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const r = new ResizeObserver(measure);
    r.observe(el);
    return () => r.disconnect();
  }, []);
  return { host, width };
}
export function activate(proc: () => void) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick: proc,
    onKeyDown: (e: KeyboardEvent<SVGElement>) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        proc();
      }
    },
  };
}
export function shorten(label: string, max: number) {
  let n = 0,
    val = '';
  for (const ch of label) {
    n += ch.charCodeAt(0) > 255 ? 1 : 0.59;
    if (n > max) return val + '…';
    val += ch;
  }
  return val;
}
