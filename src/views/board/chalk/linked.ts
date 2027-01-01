import { type Pair, type Pane, panes } from '@/core/model/lecture/chalk/linked-panels';
import { rate } from '@/core/model/lecture/chalk/linked-rate';
import { numberStr as fmt, texNum } from '@/core/model/lecture/chalk/math-expression';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useMemo } from '@/views/board/native';

import { View as Circuit } from './circuit';
import { blue, Board, clamp, green, grid, Handle, ink, MathInk, sub } from './math-grid';
import { renderers } from './registry';
function Accumulation({ pair, other, props: p }: { pair: Pair; other: Pair | undefined; props: ChalkViewProps }) {
  const { zh, edit } = p;
  const out = pair.left.study.prediction!,
    amount = rate(pair, zh)!;
  const watts = pair.link!.law === 'heat';
  const sweep = pair.right.scene.parts.find((t) => t.kind === 'sweep')!;
  const limit = Number(sweep.to),
    end = pair.end,
    at = pair.right.scene.at ?? end;
  const elapsed = (limit * at) / end;
  const peer = other?.link?.law === pair.link!.law ? other?.left.study.prediction : undefined;
  const k = out.value;
  const alternative = peer?.unit === out.unit && peer?.value !== k ? peer?.value : undefined;
  const span = Math.max(Math.abs(k), Math.abs(alternative ?? 0)) * limit || 1;
  const low = Math.min(k, alternative ?? 0, 0) * limit,
    high = Math.max(k, alternative ?? 0, 0) * limit;
  const g = grid(340, p.narrow ? 130 : 176, {
    left: 0,
    right: limit * 1.07,
    bottom: low - 0.065 * span,
    top: high + 0.18 * span,
  });
  const { X, Y } = g;
  const x = X(elapsed),
    y = Y(amount.value);
  const begin = 'M' + X(0) + ' ' + Y(0) + 'L';
  const original = alternative === undefined ? undefined : begin + X(limit) + ' ' + Y(alternative * limit);
  const point = fmt(elapsed) + ' s · ' + fmt(amount.value) + ' ' + amount.unit;
  const name = amount.label + ' · ' + point;
  const rounded = (n: number) => Number(n.toPrecision(6));
  const simple = [k, elapsed, amount.value].every((n) => Math.abs(n - rounded(n)) <= Math.abs(n) * 1e-12);
  const product = simple
    ? texNum(rounded(k)) + String.raw`\times ` + texNum(rounded(elapsed)) + '='
    : String.raw`\approx `;
  const move = (mx: number, my: number, keyboard: boolean) =>
    edit?.({ at: clamp(Math.round(keyboard ? at + mx + my : (g.valX(mx) * end) / limit), 0, end) });
  return _jsxs('div', {
    style: { maxWidth: 430, marginInline: 'auto', textAlign: 'center', width: '100%' },
    children: [
      _jsxs('div', {
        style: {
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
          fontSize: 13,
        },
        children: [
          _jsxs('span', { style: { color: ink }, children: [amount.label, ' / ', amount.unit] }),
          original &&
            _jsx('span', { style: { fontSize: 12, color: sub }, children: zh ? '虚线 · 原条件' : 'Dashed · original' }),
          _jsxs('span', { style: { color: sub }, children: [zh ? '通电时间' : 'Time', ' / s'] }),
        ],
      }),
      _jsxs(Board, {
        g: g,
        name: name,
        xLabel: '',
        yLabel: '',
        over: _jsx(Handle, {
          id: sweep.id,
          x: x,
          y: y,
          c: green,
          name: name,
          value: elapsed,
          move: edit ? move : undefined,
          pick: p.pick,
        }),
        children: [
          original &&
            _jsx('path', {
              d: original,
              stroke: sub,
              strokeDasharray: '6 4',
              opacity: 0.65,
              fill: 'none',
              strokeWidth: 1.6,
            }),
          _jsx('path', {
            d: begin + X(limit) + ' ' + Y(k * limit),
            fill: 'none',
            stroke: blue,
            strokeWidth: 1.55,
            opacity: 0.4,
          }),
          _jsx('path', {
            d: 'M' + x + ' ' + Y(0) + 'V' + y + 'H' + X(0),
            stroke: green,
            strokeDasharray: '4 4',
            fill: 'none',
            strokeWidth: 1.25,
          }),
          _jsx('path', { d: begin + x + ' ' + y, fill: 'none', stroke: blue, strokeWidth: 2.6 }),
        ],
      }),
      _jsx('div', {
        'data-chalk-id': pair.link!.id,
        'aria-label': amount.reason,
        style: { color: ink, fontSize: 14, lineHeight: 1.65, overflowX: 'auto' },
        children: _jsx(MathInk, {
          body:
            (simple ? '' : 't=' + texNum(rounded(elapsed)) + String.raw`\,\mathrm{s},\quad `) +
            'Q=' +
            (watts ? 'P' : 'I') +
            't' +
            (simple ? '=' : '') +
            product +
            texNum(rounded(amount.value)) +
            String.raw`\,\mathrm{` +
            amount.unit +
            '}',
        }),
      }),
    ],
  });
}
export function View(p: ChalkViewProps) {
  const { scene, zh, hidden, edit } = p;
  const pair = useMemo(() => panes(scene, zh), [scene, zh]);
  const other = useMemo(
    () => (p.peer?.domain === 'linked' && !hidden ? panes(p.peer, zh) : undefined),
    [p.peer, zh, hidden],
  );
  const { left, right, link } = pair;
  if (p.narrow && link?.law && !hidden) {
    const actions = edit
      ? (patch: Parameters<typeof edit>[0]) =>
          edit({ ...patch, add: patch.add?.map((row) => ({ ...row, pane: left.key })) })
      : undefined;
    return _jsx('div', {
      'data-linked-board': true,
      children: _jsx(Circuit, {
        scene: left.scene,
        peer: other?.left.scene,
        narrow: true,
        zh: zh,
        hidden: false,
        edit: actions,
        pick: p.pick,
        afterReading: _jsx('div', {
          style: { marginBlock: 6 },
          children: _jsx(Accumulation, { pair: pair, other: other, props: p }),
        }),
      }),
    });
  }
  const block = (pane: Pane, old?: Pane) => {
    const Picture = renderers[pane.scene.domain];
    const editable = edit && !hidden && (!link || pane === left);
    return _jsxs('div', {
      style: { minWidth: 0, width: '100%' },
      children: [
        !hidden &&
          pane.title &&
          _jsx('div', { style: { color: sub, fontSize: 13, marginBottom: 6 }, children: pane.title }),
        Picture &&
          _jsx(Picture, {
            scene: pane.scene,
            peer: old?.scene,
            narrow: true,
            zh: zh,
            hidden: hidden,
            edit: editable
              ? (patch) => edit({ ...patch, add: patch.add?.map((row) => ({ ...row, pane: pane.key })) })
              : undefined,
            pick: p.pick,
          }),
      ],
    });
  };
  return _jsxs('div', {
    'data-linked-board': true,
    style: {
      display: 'grid',
      gap: p.narrow ? 8 : 22,
      alignItems: 'center',
      gridTemplateColumns: hidden || p.narrow ? 'minmax(0,1fr)' : 'repeat(auto-fit,minmax(min(100%,300px),1fr))',
    },
    children: [
      block(left, other?.left),
      !hidden && (link?.law ? _jsx(Accumulation, { pair: pair, other: other, props: p }) : block(right, other?.right)),
    ],
  });
}
