import type { Edge } from '@/core/model/lecture/chalk/circuit-net';
import { metric, nominal, ohmic, supply } from '@/core/model/lecture/chalk/circuit-net';
import { about } from '@/core/model/lecture/chalk/circuit-report';
import type { Result } from '@/core/model/lecture/chalk/circuit-solve';
import { symbol, tailless } from '@/core/model/lecture/chalk/readable';
import type { KeyboardEvent, ReactNode } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
export const ink = 'var(--chalk-ink)',
  sub = 'var(--chalk-sub)',
  blue = 'var(--chalk-blue)';
export const hot = 'var(--chalk-hot)',
  sea = 'var(--chalk-green)',
  paper = 'var(--chalk-paper)',
  line = 'var(--chalk-line)';
export interface DiagramProps {
  s: Result;
  active: Edge;
  compact?: boolean | undefined;
  zh: boolean;
  hidden: boolean;
  narrow: boolean;
  select?: ((id: string) => void) | undefined;
  branches?: string[] | undefined;
}
export function Paper({
  width,
  height,
  title,
  children,
}: {
  width: number;
  height: number;
  title: string;
  children: ReactNode;
}) {
  return _jsx('div', {
    style: { overflowX: 'auto', maxWidth: '100%', overscrollBehaviorInline: 'contain' },
    children: _jsx('svg', {
      viewBox: `0 0 ${width} ${height}`,
      role: 'group',
      'aria-label': title,
      width: width,
      height: height,
      className: 'dt2-chalk-circuit',
      style: {
        display: 'block',
        margin: 'auto',
        width: '100%',
        height: 'auto',
        minWidth: width * 0.91,
        maxWidth: width * 1.19,
        fontFamily: 'inherit',
      },
      children: _jsx('g', {
        stroke: ink,
        strokeWidth: 1.65,
        fill: 'none',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        children: children,
      }),
    }),
  });
}
export function Label({
  x,
  y,
  color = ink,
  align = 'middle',
  size = 14,
  bold,
  text,
  mask = false,
  id,
}: {
  /** 元件代号，数字排成下标，写在 text 前面。 */
  id?: string;
  x: number;
  y: number;
  color?: string;
  align?: 'start' | 'middle' | 'end';
  size?: number;
  bold?: boolean;
  text: string;
  mask?: boolean;
}) {
  return _jsxs('text', {
    x: x,
    y: y + size * 0.34,
    textAnchor: align,
    stroke: mask ? paper : 'none',
    strokeWidth: mask ? 5 : 0,
    paintOrder: 'stroke',
    fill: color,
    fontWeight: bold ? 650 : 480,
    fontSize: size,
    style: { fontVariantNumeric: 'tabular-nums' },
    children: [
      id !== undefined &&
        _jsxs(_Fragment, {
          children: [
            symbol(id)[0],
            symbol(id)[1] && _jsx('tspan', { fontSize: size * 0.72, dy: size * 0.22, children: symbol(id)[1] }),
          ],
        }),
      id !== undefined && symbol(id)[1] && text ? _jsx('tspan', { dy: -size * 0.22, children: text }) : text,
    ],
  });
}
export function Joint({
  x,
  y,
  name,
  above = false,
}: {
  x: number;
  y: number;
  name?: string | undefined;
  above?: boolean;
}) {
  return _jsxs('g', {
    children: [
      _jsx('circle', { cx: x, cy: y, r: 3, fill: ink, stroke: 'none' }),
      name && _jsx(Label, { text: name, x: x, y: y + (above ? -16 : 16), size: 13.5, bold: true, mask: true }),
    ],
  });
}
export function Ground({ x, y }: { x: number; y: number }) {
  return _jsx('path', { d: `M${x} ${y}v7m-9 0h18m-15 4h12m-9 4h6` });
}
function Glyph({ p, color, angle }: { p: Edge; color: string; angle: number }) {
  const disc = _jsx('circle', { r: 14.5, fill: paper });
  const axis = _jsx('path', { d: 'M-20 0H-15M15 0H20' });
  const poles = _jsxs('g', {
    strokeWidth: '1.35',
    children: [
      _jsx('path', { d: 'M-11 0h6m-3 -3v6' }),
      _jsx('path', { d: 'M5 0h6', transform: `rotate(${-angle} 8 0)` }),
    ],
  });
  if (ohmic(p) && p.kind === 'resistor')
    return _jsxs(_Fragment, {
      children: [
        _jsx('rect', { x: -19, y: -7.5, width: 38, height: 15, rx: 1.5, fill: paper, strokeWidth: 1.9 }),
        _jsx('path', { d: 'M-17 3H17V6H-17Z', fill: color, opacity: 0.18, stroke: 'none' }),
        _jsx('path', { d: 'M-14 4H14', opacity: 0.52, strokeWidth: '1.45', strokeDasharray: '.2 3' }),
      ],
    });
  if (p.kind === 'switch')
    return _jsxs(_Fragment, {
      children: [
        _jsx('circle', { cx: -17, r: 2.2, fill: paper }),
        _jsx('circle', { cx: 17, r: 2.2, fill: paper }),
        _jsx('path', { d: p.closed ? 'M-14.8 0H15' : 'M-15 -1L10 -14', strokeWidth: 2.15 }),
      ],
    });
  if (p.kind === 'wire') return _jsx('path', { d: 'M-20 0H20' });
  if (p.kind === 'capacitor')
    return _jsxs(_Fragment, {
      children: [
        _jsx('path', { d: 'M-20 0H-4M4 0H20' }),
        _jsx('path', { d: 'M-4 -14V14M4 -14V14', strokeWidth: 2.7 }),
        _jsx('path', { d: 'M-16 -9h6m-3 -3v6', strokeWidth: '1.3' }),
        _jsx('path', { d: 'M10 -9h6', transform: `rotate(${-angle} 13 -9)`, strokeWidth: '1.3' }),
      ],
    });
  if (p.kind === 'diode')
    return _jsxs(_Fragment, {
      children: [
        _jsx('path', { d: 'M-20 0H-11M10 0H20M10 -12V12' }),
        _jsx('path', { d: 'M-11 -11L10 0L-11 11Z', fill: paper, strokeWidth: 2 }),
        _jsx('path', { d: 'M-8 2H3L-8 8Z', stroke: 'none', fill: color, opacity: 0.45 }),
      ],
    });
  if (p.kind === 'lamp')
    return _jsxs(_Fragment, { children: [axis, disc, _jsx('path', { d: 'M-10 -10L10 10M10 -10L-10 10' })] });
  if (p.kind === 'current')
    return _jsxs(_Fragment, { children: [axis, disc, _jsx('path', { d: 'M-8 0H8M2 -5L8 0 2 5' })] });
  if (supply(p)) return _jsxs(_Fragment, { children: [axis, disc, poles] });
  return _jsxs(_Fragment, {
    children: [
      axis,
      disc,
      _jsx('g', {
        transform: `rotate(${-angle})`,
        children: _jsx(Label, { x: 0, y: 0, bold: true, text: p.kind === 'ammeter' ? 'A' : 'V', color: color }),
      }),
      _jsx('path', { d: 'M-21 -9h6m-3 -3v6', strokeWidth: '1.3' }),
      _jsx('path', { d: 'M15 -9h6', transform: `rotate(${-angle} 18 -9)`, strokeWidth: '1.3' }),
    ],
  });
}
export function press(props: DiagramProps, p: Edge) {
  const { s, zh, hidden, select } = props;
  const label = hidden ? [p.id, p.a, p.b, nominal(p, zh)].join(' ') : about(s, p, zh);
  return {
    'data-chalk-id': p.id,
    'aria-label': label,
    role: select ? 'button' : 'img',
    tabIndex: select ? 0 : undefined,
    onClick: select ? () => select(p.id) : undefined,
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (select && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        e.stopPropagation();
        select(p.id);
      }
    },
    style: { cursor: select ? 'pointer' : 'default' },
  };
}
/** 图上写的元件名。 */
export const shown = (s: Result, p: Edge) =>
  tailless(
    p.id,
    s.net.edges.filter((e) => e.kind !== 'wire').map((e) => e.id),
  );
export function Component({
  d,
  p,
  x,
  y,
  flip = false,
  vertical = false,
  place = 'normal',
  arrow = true,
}: {
  d: DiagramProps;
  p: Edge;
  x: number;
  y: number;
  flip?: boolean;
  vertical?: boolean;
  place?: 'left' | 'right' | 'above' | 'below' | 'normal' | 'inline';
  arrow?: boolean;
}) {
  const { s, hidden, active, zh } = d,
    lit = p === active;
  const col = lit ? blue : ink,
    angle = (vertical ? 90 : 0) + (flip ? 180 : 0);
  const current = s.branch.get(p.id)!.i;
  const val = nominal(p, zh);
  const branch = !hidden && d.branches?.includes(p.id) ? metric(Math.abs(current), 'A') : undefined;
  const title = place === 'inline' ? ' · ' + val : branch && p.id.length + branch.length <= 10 ? ' · ' + branch : '';
  const side = vertical || place === 'right' || place === 'left';
  const textX = side ? (place === 'left' ? -24 : 24) : 0;
  const align = side ? (place === 'left' ? 'end' : 'start') : 'middle';
  const h =
    place === 'inline'
      ? p.kind === 'switch'
        ? -24
        : -21
      : side
        ? val
          ? -9
          : 0
        : place === 'below'
          ? 24
          : p.kind === 'switch'
            ? -27
            : place === 'above'
              ? -40
              : -24;
  const otherY = side ? 10 : place === 'below' ? 43 : place === 'above' ? -22 : 24;
  return _jsxs('g', {
    ...press(d, p),
    transform: `translate(${x} ${y})`,
    stroke: col,
    children: [
      _jsx('rect', { x: -34, y: -22, width: 68, height: 44, rx: 9, fill: 'transparent', stroke: 'none' }),
      _jsxs('g', {
        transform: `rotate(${angle})`,
        children: [
          lit &&
            _jsx('rect', {
              x: -24,
              y: -17.5,
              width: 48,
              height: 35,
              rx: 10,
              fill: blue,
              opacity: 0.09,
              stroke: 'none',
            }),
          _jsx('path', { d: 'M-22 0H-19M19 0H22', strokeWidth: 2 }),
          _jsx(Glyph, { p: p, color: col, angle: angle }),
          arrow &&
            !hidden &&
            current !== 0 &&
            p.kind !== 'current' &&
            p.kind !== 'wire' &&
            _jsx('path', {
              d: 'M25 -4L33 0 25 4Z',
              transform: current > 0 ? '' : 'rotate(180)',
              fill: lit ? blue : sea,
              stroke: 'none',
              'data-current': p.id,
            }),
        ],
      }),
      _jsx(Label, {
        id: shown(s, p),
        text: title,
        x: textX,
        y: h,
        align: align,
        color: branch ? sea : col,
        bold: true,
      }),
      val &&
        place !== 'inline' &&
        _jsx(Label, { text: val, x: textX, y: otherY, size: 13.5, align: align, color: lit ? blue : sub }),
    ],
  });
}
