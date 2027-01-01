import { pair, percent } from '@/core/model/lecture/chalk/quantum-base';
import type { Run } from '@/core/model/lecture/chalk/quantum-evolve';
import { preview, type Update } from '@/core/model/lecture/chalk/quantum-revise';
import { axisName, component, reading, type Solution, solve } from '@/core/model/lecture/chalk/quantum-solve';
import type { ChalkViewProps, Part } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useState } from '@/views/board/native';

import { Editor } from './quantum-edit';
import { Paths } from './quantum-paths';
import { Sphere } from './quantum-spin';
import { Ladder } from './quantum-thermal';
import {
  blue,
  Diamond,
  green,
  Guess,
  hint,
  hot,
  hr,
  ink,
  keys,
  line,
  paper,
  type Props,
  row,
  scrub,
  sub,
  textButton,
  useWidth,
} from './quantum-ui';
function Probability({
  t,
  w,
  zh,
  hidden,
  predict,
  guess,
}: Props & {
  t: Run;
}) {
  const z = pair(zh),
    r = reading(t),
    path = t.type === 'path';
  const a = path ? 'A' : '+',
    b = path ? 'B' : '−';
  const x = 12,
    span = w - 2 * x,
    move = hidden ? predict : undefined;
  if (!hidden && r.p === null)
    return _jsx('div', {
      style: { ...hr, color: hot },
      children: z('到达比例 0% · 条件概率未定义', '0% reach this measurement · probability undefined'),
    });
  return _jsxs('div', {
    style: hr,
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between' },
        children: [
          _jsxs('span', {
            style: { color: blue, fontWeight: 600 },
            children: ['P(', r.label, ')', hidden ? ' = ?' : ' = ' + percent(r.p!)],
          }),
          !hidden &&
            _jsx('span', {
              style: hint,
              children: r.reach === 1 ? z('理论概率', 'Theory') : z('到达比例 ', 'Arrivals ') + percent(r.reach),
            }),
        ],
      }),
      _jsxs('svg', {
        width: w,
        height: '53',
        style: { display: 'block', fontFamily: 'inherit', touchAction: move ? 'pan-y' : 'auto' },
        role: move ? 'slider' : 'img',
        'aria-label': z('结果概率', 'Outcome probability'),
        ...keys(guess ?? 50, 100, `P(${r.label}) %`, move),
        children: [
          _jsx('rect', { x: x, y: '13', width: span, height: '13', fill: line, rx: '3' }),
          !hidden &&
            _jsxs(_Fragment, {
              children: [
                _jsx('rect', {
                  x: x + span * r.p!,
                  y: '13',
                  width: span * (1 - r.p!),
                  height: '13',
                  fill: green,
                  fillOpacity: '.4',
                  rx: '2',
                }),
                _jsx('rect', { x: x, y: '13', width: span * r.p!, height: '13', fill: blue, rx: '2' }),
                _jsx('path', { d: `M${x + span * r.p!} 10v19`, stroke: blue, strokeWidth: '2' }),
              ],
            }),
          _jsx('path', { d: `M${x + span / 2} 10v20`, stroke: sub, strokeDasharray: '3 2' }),
          _jsxs('g', {
            fontSize: '12',
            fill: sub,
            children: [
              _jsx('text', { x: x, y: '45', children: hidden ? '0%' : a }),
              _jsx('text', { x: x + span / 2, y: '45', textAnchor: 'middle', children: '50%' }),
              _jsx('text', {
                x: x + span,
                y: '45',
                textAnchor: 'end',
                children: hidden ? '100%' : b + ' · ' + percent(1 - r.p!),
              }),
            ],
          }),
          guess !== undefined && _jsx(Diamond, { x: x + (span * guess) / 100, y: 19.5 }),
          _jsx('rect', { width: w, height: '53', fill: 'transparent', ...scrub(w, x, span, 100, move) }),
        ],
      }),
      _jsx(Guess, { zh: zh, hidden: hidden, predict: predict, guess: guess }),
    ],
  });
}
function Samples({ t, w, zh }: { t: Run; w: number; zh: boolean }) {
  const z = pair(zh),
    sample = t.tally,
    path = t.type === 'path';
  if (!sample.total) return null;
  const a = path ? 'A' : '+',
    b = path ? 'B' : '−',
    cols = Math.min(32, Math.max(8, Math.floor((w - 8) / 15)));
  const outcomes = sample.outcomes.slice(-2 * cols),
    pitch = (w - 8) / cols,
    n = Math.ceil(outcomes.length / cols);
  const measurements = t.ops.filter((o) => o.p.kind === 'measure');
  const trace = sample.lastPath
    .map((sign, i) => {
      const op = measurements[i]!.p;
      return (path ? op.id : axisName(op)) + ' ' + (sign === 0 ? '—' : sign === 1 ? a : b);
    })
    .join(' → ');
  const count =
    sample.total === 1 ? z('这一次', 'One observation') : z(`模拟 ${sample.total} 次`, `${sample.total} trials`);
  return _jsxs('div', {
    style: hr,
    'data-chalk-id': t.trials!.id,
    children: [
      _jsxs('div', {
        style: row,
        children: [
          _jsx('b', { children: count }),
          _jsxs('span', { style: { color: blue }, children: ['\u25CF ', a, ' \u00B7 ', sample.up] }),
          _jsxs('span', { style: { color: green }, children: ['\u25B2 ', b, ' \u00B7 ', sample.down] }),
          !!sample.lost &&
            _jsxs('span', { style: hint, children: [z('未到达', 'Filtered out'), ' \u00B7 ', sample.lost] }),
        ],
      }),
      _jsx('svg', {
        width: w,
        height: n * 16 + 6,
        style: { display: 'block' },
        role: 'img',
        'aria-label': count,
        children: outcomes.map((v, i) => {
          const x = ((i % cols) + 0.5) * pitch + 4,
            y = 12 + Math.floor(i / cols) * 16;
          return v === 1
            ? _jsx('circle', { cx: x, cy: y, r: '4.5', fill: blue }, i)
            : v === -1
              ? _jsx('path', { d: `M${x} ${y - 5}l5 9h-10Z`, fill: green }, i)
              : _jsx('path', { d: `M${x - 4} ${y}h8`, stroke: sub, strokeWidth: '1.6' }, i);
        }),
      }),
      measurements.length > 1 &&
        _jsxs('div', { style: hint, children: [z('最近一次', 'Last trial'), ' \u00B7 ', trace] }),
      _jsxs('div', {
        style: hint,
        children: [
          sample.total > outcomes.length && z(`仅画末尾 ${outcomes.length} 次 · `, `Last ${outcomes.length} shown · `),
          z('每次重新制备 · 种子 ', 'Fresh preparation · seed '),
          t.seed,
        ],
      }),
    ],
  });
}
function Sequence(
  props: Props & {
    t: Run;
  },
) {
  const { t, selected, zh, hidden, select } = props;
  const path = t.type === 'path';
  const chosen = hidden ? t.initial : selected;
  const parts = [t.initial, ...t.ops.map((o) => o.p)];
  const active = t.last?.op.p ?? t.initial;
  return _jsxs(_Fragment, {
    children: [
      !path &&
        _jsx('div', {
          style: { ...row, gap: '2px 7px' },
          children: parts.map((p, i) =>
            _jsxs(
              'span',
              {
                style: { ...row, gap: 7, maxWidth: '100%' },
                children: [
                  i > 0 && _jsx('span', { 'aria-hidden': 'true', style: { color: sub }, children: '\u2192' }),
                  _jsx('button', {
                    type: 'button',
                    'data-chalk-id': p.id,
                    onClick: () => select(p),
                    style: {
                      ...textButton,
                      borderBottomColor: selected.id === p.id ? blue : 'transparent',
                      color: !hidden && active.id === p.id ? blue : ink,
                      fontWeight: active.id === p.id ? 600 : 400,
                      overflowWrap: 'anywhere',
                    },
                    children: component(p, path, zh),
                  }),
                ],
              },
              p.id,
            ),
          ),
        }),
      path ? _jsx(Paths, { ...props }) : _jsx(Sphere, { ...props }),
      path &&
        chosen.kind !== 'trials' &&
        _jsxs('div', {
          style: { ...hint, margin: '4px 0' },
          'data-chalk-id': chosen.id,
          children: [chosen.id, ' \u00B7 ', component(chosen, path, zh)],
        }),
      _jsx(Probability, { ...props }),
      !hidden && _jsx(Samples, { t: t, w: props.w, zh: zh }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  const { scene, hidden, zh, edit } = props;
  const { ref, w } = useWidth(props.narrow);
  const [current, choose] = useState<string>();
  const [warning, warn] = useState<string>();
  useEffect(() => {
    choose(undefined);
    warn(undefined);
  }, [scene.id, scene.focus?.join(' ')]);
  function select(p: Part) {
    choose(p.id);
    props.pick?.(p.id);
  }
  function apply(delta: Update, end = false) {
    try {
      const next = preview(scene, delta);
      const t = solve(end ? { ...next, at: undefined } : next);
      edit?.(end ? { ...delta, at: t.end } : delta);
      warn(undefined);
    } catch (e) {
      warn(e instanceof Error ? e.message : zh ? '请检查这一步的参数。' : 'Check the inputs.');
    }
  }
  let t: Solution;
  try {
    t = solve(scene);
  } catch (e) {
    return _jsx('div', {
      role: 'status',
      children: e instanceof Error ? e.message : zh ? '请检查条件和单位。' : 'Check the inputs and units.',
    });
  }
  const find = (id: string | undefined) => scene.parts.find((p) => p.id === id && p.kind !== 'order');
  const selected =
    find(current) ??
    find(scene.focus?.[0]) ??
    (t.kind === 'thermal' ? find(t.selected.id)! : (t.last?.op.p ?? t.initial));
  const shared: Props = { ...props, w, selected, apply: edit && !hidden ? apply : undefined, select };
  return _jsxs('div', {
    ref: ref,
    style: {
      boxSizing: 'border-box',
      width: '100%',
      minWidth: 0,
      overflowX: 'auto',
      fontVariantNumeric: 'tabular-nums',
      color: ink,
      fontSize: 13,
      lineHeight: 1.45,
      overflowWrap: 'anywhere',
    },
    children: [
      t.kind === 'thermal' ? _jsx(Ladder, { ...shared, t: t }) : _jsx(Sequence, { ...shared, t: t }),
      shared.apply && _jsx(Editor, { t: t, ...shared }),
      warning &&
        !hidden &&
        _jsx('div', { role: 'alert', style: { color: hot, background: paper, paddingTop: 6 }, children: warning }),
    ],
  });
}
