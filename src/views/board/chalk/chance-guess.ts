import { askLabel } from '@/core/model/lecture/chalk/chance-report';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { type PointerEvent, useRef } from '@/views/board/native';

import type { SpaceProps } from './chance-space';
export function Guess({ a, zh, predict, guess, hidden }: SpaceProps) {
  const active = useRef<number | undefined>(undefined);
  if (!hidden || !predict || a.issue || a.op === 'independent') return null;
  const send = (v: number) => predict(Math.max(0, Math.min(100, Math.round(10 * v) / 10)));
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== active.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0) send((100 * (e.clientX - rect.left)) / rect.width);
  };
  const hint = zh ? '在横条上标一个比例' : 'Place your estimate on the bar';
  return _jsxs('div', {
    className: 'ch-guess',
    children: [
      _jsxs('div', {
        className: 'ch-pair',
        children: [
          _jsx('span', { children: hint }),
          _jsx('b', { className: 'ch-red', children: guess === undefined ? '' : guess + '%' }),
        ],
      }),
      _jsxs('div', {
        role: 'slider',
        tabIndex: 0,
        'aria-label': askLabel(a, zh),
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': guess ?? 50,
        'aria-valuetext':
          guess === undefined
            ? zh
              ? '还没标，方向键从中间开始'
              : 'Unset. Arrow keys start from the middle.'
            : guess + '%',
        className: 'ch-track',
        onPointerDown: (e) => {
          if (e.button !== 0 || active.current !== undefined) return;
          active.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.focus({ preventScroll: true });
          e.stopPropagation();
          drag(e);
        },
        onPointerMove: (e) => {
          if (active.current === e.pointerId) {
            drag(e);
            e.stopPropagation();
          }
        },
        onPointerUp: (e) => {
          if (active.current === e.pointerId) {
            drag(e);
            active.current = undefined;
            e.stopPropagation();
          }
        },
        onLostPointerCapture: () => (active.current = undefined),
        onPointerCancel: () => (active.current = undefined),
        onKeyDown: (e) => {
          const x = guess ?? 50,
            delta = e.shiftKey ? 0.1 : 1;
          const values: Record<string, number> = {
            ArrowRight: x + delta,
            ArrowUp: x + delta,
            ArrowLeft: x - delta,
            ArrowDown: x - delta,
            Home: 0,
            End: 100,
            PageUp: x + 10,
            PageDown: x - 10,
          };
          if (Object.hasOwn(values, e.key)) {
            e.preventDefault();
            e.stopPropagation();
            send(values[e.key]!);
          }
        },
        children: [
          _jsx('div', {
            className: 'rail',
            children: guess !== undefined && _jsx('div', { className: 'fill', style: { width: guess + '%' } }),
          }),
          guess !== undefined && _jsx('span', { className: 'thumb', style: { left: guess + '%' } }),
        ],
      }),
      _jsx('div', {
        className: 'scale',
        children: [0, 25, 50, 75, 100].map((n) => _jsxs('span', { children: [n, '%'] }, n)),
      }),
    ],
  });
}
