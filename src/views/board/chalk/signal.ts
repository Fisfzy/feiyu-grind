import { args, digital, indexAt, rangeForOutput, sampling, sources } from '@/core/model/lecture/chalk/signal-network';
import { connection, fmt, focus, sampled, stamp } from '@/core/model/lecture/chalk/signal-read';
import { products, solve, type Trace } from '@/core/model/lecture/chalk/signal-solve';
import type { ChalkViewProps, Part } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useRef, useState } from '@/views/board/native';

import { blue, Diagram, dim, hot, ink, line } from './signal-diagram';
import { button, Editor } from './signal-edit';
import { Overlap } from './signal-overlap';
import { Waves } from './signal-waves';
function Details({ t, p, zh, hidden }: { t: Trace; p: Part; zh: boolean; hidden: boolean }) {
  const rows = p.kind === 'conv' && !hidden ? products(t, p, t.at) : [];
  const samples = hidden ? [] : sampled(t, p);
  const show = samples.length > 0 && p.kind === 'sample' && digital(t.byId.get(String(p.input))!);
  const z = (a: string, b: string) => (zh ? a : b);
  return _jsxs('div', {
    style: { display: 'grid', gap: 4, padding: '4px 4px 8px', fontSize: 13, overflowWrap: 'anywhere', color: dim },
    children: [
      _jsxs('div', {
        children: [
          _jsx('strong', { style: { fontWeight: 600, color: blue }, children: p.id }),
          '  ·  ',
          connection(p, zh),
        ],
      }),
      show &&
        _jsxs('div', {
          children: [
            z('按取样顺序', 'Sample order'),
            '  ',
            _jsx('b', {
              style: { letterSpacing: 2, fontVariantNumeric: 'tabular-nums', color: ink },
              children: samples.map((v) => fmt(v)).join(''),
            }),
          ],
        }),
      rows.length > 0 &&
        _jsxs('div', {
          style: { display: 'flex', gap: 12, alignItems: 'center', overflowX: 'auto', padding: '6px 0' },
          children: [
            _jsxs('div', {
              style: { display: 'grid', gap: 5, flex: 'none', color: ink },
              children: [
                _jsxs('span', { children: [args(p)[0], '[k]'] }),
                _jsxs('span', { children: [args(p)[1], '[', indexAt(t), '\u2212k]'] }),
                _jsx('span', { style: { borderTop: `1px solid ${line}` }, children: z('积', 'Product') }),
              ],
            }),
            rows.map(({ k, left, right, term }) =>
              _jsxs(
                'div',
                {
                  style: { display: 'grid', gap: 5, textAlign: 'center', flex: 'none', minWidth: 26 },
                  children: [
                    _jsx('span', { style: { color: ink }, children: fmt(left) }),
                    _jsxs('span', { style: { color: blue }, children: ['\u00D7 ', fmt(right)] }),
                    _jsx('b', { style: { borderTop: `1px solid ${line}`, color: hot }, children: fmt(term) }),
                  ],
                },
                k,
              ),
            ),
          ],
        }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  const { scene, zh, narrow, edit, hidden, guess, predict, pick } = props;
  const outer = useRef<HTMLDivElement>(null);
  const [width, resize] = useState(narrow ? 300 : 524);
  const [selected, selectId] = useState<string>();
  const [sample, setSample] = useState<{
    id: string;
    index: number;
  }>();
  useEffect(() => {
    const node = outer.current;
    if (!node) return;
    const measure = () => {
      if (node.clientWidth) resize(node.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(node);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    selectId(undefined);
    setSample(undefined);
  }, [scene.id, scene.focus?.join(' ')]);
  const select = (id: string, index?: number) => {
    selectId(id);
    setSample(index === undefined ? undefined : { id, index });
    pick?.(id);
  };
  let t: Trace;
  try {
    t = solve(scene);
  } catch (e) {
    return _jsx('p', {
      role: 'status',
      children: e instanceof Error ? e.message : zh ? '请检查时间轴和接线。' : 'Check the time base and wires.',
    });
  }
  const target = focus(t, scene);
  const active = selected ? (t.byId.get(selected) ?? target) : target;
  const chosen = hidden ? target : active;
  const binary = digital(target) || (sampling(target) && digital(t.byId.get(String(target.input))!));
  const w = Math.max(225, width);
  const seek = edit && !hidden ? (n: number) => edit({ at: n }) : undefined;
  const conv = t.parts.find((p) => p.kind === 'conv');
  if (
    conv &&
    t.parts.length === 3 &&
    new Set(args(conv)).size === 2 &&
    rangeForOutput(conv, t.byId).last === indexAt(t, t.end)
  ) {
    return _jsxs('div', {
      ref: outer,
      style: {
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        overflowX: 'auto',
        fontSize: 13,
        lineHeight: 1.45,
        color: ink,
        fontVariantNumeric: 'tabular-nums',
      },
      children: [
        _jsx(Overlap, {
          masked: props.preview === 'pairs',
          t: t,
          p: conv,
          width: w,
          zh: zh,
          hidden: hidden,
          select: select,
          selected: sample,
          seek: seek,
        }),
        !hidden &&
          _jsxs('details', {
            style: { color: dim, padding: '4px 3px 8px' },
            children: [
              _jsx('summary', {
                style: { cursor: 'pointer', fontSize: 12 },
                children: zh ? '同一时段的原始波形和接线' : 'Aligned signals and connections',
              }),
              t.parts.some((row) => row.kind === 'seq' && row.start !== undefined && row.start !== 0) &&
                _jsx('p', {
                  style: { margin: '6px 0', fontSize: 12 },
                  children: zh
                    ? '这里按输出的下标 n 同时读原始序列。上面相乘的两项，各有自己的下标。'
                    : 'These tracks share the output index n. The paired samples above have separate indices.',
                }),
              _jsx(Diagram, { net: t, w: w, zh: zh, select: select, hidden: false, active: chosen.id }),
              _jsx(Waves, {
                net: t,
                w: w,
                active: chosen.id,
                target: conv.id,
                zh: zh,
                hidden: false,
                select: select,
                seek: seek,
              }),
            ],
          }),
        edit &&
          !hidden &&
          _jsx(Editor, {
            ...props,
            net: t,
            active: chosen,
            select: select,
            sample: sample?.id === chosen.id ? sample.index : undefined,
          }),
      ],
    });
  }
  return _jsxs('div', {
    ref: outer,
    style: {
      minWidth: 0,
      width: '100%',
      maxWidth: '100%',
      color: ink,
      fontSize: 13,
      lineHeight: 1.45,
      fontVariantNumeric: 'tabular-nums',
      overflowX: 'auto',
    },
    children: [
      _jsx(Diagram, { net: t, w: w, zh: zh, select: select, hidden: hidden, active: chosen.id }),
      _jsx(Details, { t: t, p: chosen, zh: zh, hidden: hidden }),
      _jsxs('div', {
        style: {
          display: 'flex',
          fontSize: 13,
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 4,
          borderTop: `1px solid ${line}`,
          padding: '8px 4px 1px',
        },
        children: [
          _jsx('span', { style: { color: hot, fontWeight: 600 }, children: stamp(t) }),
          seek &&
            _jsx('span', {
              style: { color: dim, fontSize: 12 },
              children: zh ? '拖竖线 · 点元件改接' : 'Drag the cursor · Select a block',
            }),
        ],
      }),
      _jsx(Waves, {
        net: t,
        w: w,
        active: chosen.id,
        target: target.id,
        zh: zh,
        hidden: hidden,
        select: select,
        seek: seek,
        guess: guess,
        predict: predict,
      }),
      hidden &&
        predict &&
        binary &&
        !sources.includes(target.kind) &&
        _jsxs('div', {
          style: { display: 'flex', gap: 7, padding: 4, alignItems: 'center' },
          children: [
            _jsxs('span', { children: [zh ? '标出你的预测' : 'Place your prediction', ' \u00B7 ', target.id] }),
            [0, 1].map((v) =>
              _jsx(
                'button',
                {
                  type: 'button',
                  'aria-pressed': guess === v,
                  style: { ...button, minWidth: 40, borderColor: guess === v ? blue : line },
                  onClick: () => predict(v),
                  children: v,
                },
                v,
              ),
            ),
          ],
        }),
      edit && !hidden && _jsx(Editor, { ...props, net: t, active: chosen, select: select }),
    ],
  });
}
