import type { OwnFigure } from '@/core/model/lecture/types';
/** 几种活模型共用的零件：松手弹回去、自己动手时底下那一排。 */
import type { ReactNode } from '@/views/board/native';
import { jsx as _jsx } from '@/views/board/native';
import { useEffect, useRef, useState } from '@/views/board/native';

import { clamp01 } from './progress';
/** 弹到位：先冲过头一点，再稳住。0 是起点，1 是终点。 */
export const bounce = (part: number): number => {
  const t = clamp01(part);
  return t === 1 ? 1 : 1 - Math.exp(-5.5 * t) * Math.cos(9 * t);
};
/** 偏离原位多少。拖着的时候跟手，松手自己弹回 0。 */
export function useSpring(): readonly [off: number, hold: (off: number) => void, letGo: () => void] {
  const [off, setOff] = useState(0);
  const now = useRef(0);
  const frame = useRef(0);
  const put = (value: number): void => {
    now.current = value;
    setOff(value);
  };
  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);
  return [
    off,
    (value) => {
      window.cancelAnimationFrame(frame.current);
      put(value);
    },
    () => {
      const [from, began] = [now.current, performance.now()];
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        put(0);
        return;
      }
      const tick = (at: number): void => {
        const part = clamp01((at - began) / 700);
        put(from * (1 - bounce(part)));
        if (part < 1) frame.current = window.requestAnimationFrame(tick);
      };
      frame.current = window.requestAnimationFrame(tick);
    },
  ];
}
/** 学习者自己改过的地方。导师再动这张图时作废。 */
export function useOwn<T>(
  round: number,
): readonly [own: Partial<T>, change: (part: Partial<T>) => void, reset: (() => void) | undefined] {
  const [own, setOwn] = useState<{
    readonly round: number;
    readonly part: Partial<T>;
  } | null>(null);
  const part = own?.round === round ? own.part : {};
  return [
    part,
    (more) => setOwn({ round, part: { ...part, ...more } }),
    Object.keys(part).length > 0 ? () => setOwn(null) : undefined,
  ];
}
/** 自己改成了什么样，写在图上，举手提问时带给导师。没动过、又调回原样的不写。 */
export function ownMark(
  state: OwnFigure,
  scripted: OwnFigure,
): {
  readonly 'data-own'?: string;
} {
  const own = JSON.stringify(state);
  return own === JSON.stringify(scripted) ? {} : { 'data-own': own };
}
export function LiveNote({ children }: { readonly children: ReactNode }): ReactNode {
  return _jsx('p', { className: 'dt2-wb-live-note', children: children });
}
