import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { title } from '@/core/model/lecture/chalk/wave-assign';
import { type Edit, preview, sync } from '@/core/model/lecture/chalk/wave-edits';
import { read } from '@/core/model/lecture/chalk/wave-field';
import { formula } from '@/core/model/lecture/chalk/wave-formula';
import { component, extremaOfMotion, movement } from '@/core/model/lecture/chalk/wave-report';
import { type Frame, sample, solve } from '@/core/model/lecture/chalk/wave-solve';
import { factor, freq, length, num, say, why, yValue } from '@/core/model/lecture/chalk/wave-units';
import { Line, listen } from '@/views/board/components';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useState } from '@/views/board/native';

import { Asked } from './wave-asked';
import { Editor } from './wave-edit';
import { Estimate } from './wave-guess';
import { Beats, Phases } from './wave-phases';
import { Plot } from './wave-plot';
import { apart, blue, ghost, hint, hot, ink, row, rule, type Shared, styleOf, useWidth } from './wave-ui';
function Key({ d }: { d: Shared }) {
  const { field: n, zh } = d,
    z = say(zh);
  const listed = n.sources.length > 4 ? n.sources.filter((p) => p.id === n.selected.id) : n.sources;
  return _jsxs('div', {
    style: { ...row, marginTop: 4 },
    children: [
      listed.map((s) => {
        const i = n.sources.indexOf(s),
          st = styleOf(i);
        return _jsxs(
          'button',
          {
            style: { ...ghost, ...row, fontSize: 13, gap: 4, maxWidth: '100%', color: ink },
            type: 'button',
            'aria-pressed': s === n.selected,
            'aria-label': component(s, n, zh),
            'data-chalk-id': s.id,
            onClick: () => d.select(s.id),
            children: [
              n.sources.length > 1 &&
                _jsx('svg', {
                  'aria-hidden': 'true',
                  width: '20',
                  height: '10',
                  children: _jsx('path', {
                    d: 'M0 5H20',
                    stroke: st.color,
                    strokeDasharray: st.dash,
                    strokeWidth: s === n.selected ? 2.5 : 1.8,
                  }),
                }),
              _jsxs('span', {
                style: { fontWeight: s === n.selected ? 640 : 430 },
                children: [s.id, ' ', s.sign === 1 ? '→' : s.sign === -1 ? '←' : ''],
              }),
              !d.hidden &&
                _jsxs('span', {
                  style: hint,
                  children: [
                    freq(s.hz),
                    n.sources.length === 1 && s.sign !== 0 ? ' · λ = ' + length(s.wavelength) : '',
                  ],
                }),
            ],
          },
          s.id,
        );
      }),
      n.sources.length > 4 &&
        _jsx('select', {
          value: n.selected.id,
          'aria-label': z('挑一列看', 'Select a component'),
          onChange: (e) => d.select(e.target.value),
          style: { font: 'inherit', maxWidth: '100%', color: ink, background: 'var(--chalk-paper)' },
          children: n.sources.map((s) => _jsx('option', { value: s.id, children: s.id }, s.id)),
        }),
      !d.hidden &&
        n.sources.length > 1 &&
        _jsxs('span', { style: { ...hint, color: blue }, children: ['\u2501\u2501 ', z('合成', 'Sum')] }),
      !d.hidden &&
        d.pattern.kind === 'standing' &&
        _jsx('span', { style: { ...hint, color: blue }, children: z('驻波 Standing wave', 'Standing wave') }),
      n.unit === 'relative' && !n.local && _jsx('span', { style: hint, children: z('纵轴取相对值', 'Relative scale') }),
    ],
  });
}
function Details({ d }: { d: Shared }) {
  const { field: n, reading: r, zh } = d,
    z = say(zh);
  const [open, expand] = useState(false);
  const peaks = extremaOfMotion(d, zh);
  const probes = n.probes.filter((p) => p.id !== n.point.id);
  return _jsxs('details', {
    style: { ...hint, marginTop: 8 },
    ref: listen<HTMLDetailsElement>('toggle', (e) => expand(e.currentTarget.open)),
    children: [
      _jsx('summary', {
        style: { color: blue, cursor: 'pointer' },
        children: z('各列的条件和读数', 'Sources and readings'),
      }),
      _jsxs('div', {
        style: { display: 'grid', gap: 6, marginTop: 7 },
        children: [
          _jsx('div', {
            children: n.local
              ? z(
                  '这里只比较同一点的信号。未指定波速，无法推出空间分布。',
                  'One location only. Without a speed there is no spatial plot.',
                )
              : z(
                  '一维线性叠加，不计衰减。图中横纵比例不同，时间按轴上的数读。',
                  'Linear waves in one dimension, without damping. Axis scales differ. Read time from the labels.',
                ),
          }),
          open &&
            _jsxs('div', {
              'data-chalk-id': n.selected.id,
              children: [
                _jsx('div', {
                  style: { color: ink, fontSize: 14, maxWidth: '100%', overflowX: 'auto', padding: '4px 0' },
                  children: _jsx(Line, { text: formula(n.selected, n) }),
                }),
                _jsxs('span', {
                  children: [
                    z('波源 ', 'Source '),
                    n.selected.id,
                    ' \u00B7 ',
                    n.local ? '' : 'x / m · ',
                    't / s \u00B7 y / ',
                    n.unit === 'relative' ? z('相对值', 'relative') : n.unit,
                  ],
                }),
              ],
            }),
          peaks && _jsxs('div', { children: [peaks.speed, ' \u00B7 ', peaks.acceleration] }),
          r.waves.map((c) =>
            _jsxs(
              'div',
              {
                'data-chalk-id': c.source.id,
                children: [
                  _jsx('button', {
                    type: 'button',
                    style: { ...ghost, fontSize: 12, textAlign: 'start', minHeight: 20, maxWidth: '100%', color: ink },
                    onClick: () => d.select(c.source.id),
                    children: component(c.source, n, zh),
                  }),
                  _jsxs('div', {
                    children: [
                      z('此刻按正弦参考的相位', 'Phase now, sine reference'),
                      ' ',
                      num(c.turn === -0.5 && c.source.phase > 0 ? 180 : c.turn * 360),
                      '\u00B0 \u00B7 y = ',
                      yValue(c.y, n.unit, zh),
                    ],
                  }),
                ],
              },
              c.source.id,
            ),
          ),
          probes.map((t) =>
            _jsxs(
              'div',
              {
                'data-chalk-id': t.id,
                children: [
                  t.id,
                  ' \u00B7 x = ',
                  length(t.x),
                  ' \u00B7 y = ',
                  yValue(sample(n, t.x, r.t).y, n.unit, zh),
                ],
              },
              t.id,
            ),
          ),
        ],
      }),
    ],
  });
}
function Body({ d }: { d: Shared }) {
  const { field: n, reading: r, pattern: p, zh, w, guess } = d,
    z = say(zh);
  if (d.hidden && d.asked)
    return _jsxs(_Fragment, { children: [n.sources.length > 1 && _jsx(Key, { d: d }), _jsx(Asked, { d: d })] });
  if (d.hidden) return _jsx(Estimate, { d: d });
  const dual = w >= 598,
    panel = dual ? Math.floor((w - 22) / 2) : w;
  const left = dual ? { ...d, w: panel } : d;
  const right = dual ? { ...d, w: w - 22 - panel } : d;
  const sum = yValue(r.y, n.unit, zh);
  const label =
    n.unit === 'relative' ? z('此刻', 'Now') : n.sources.length > 1 ? z('合位移', 'Sum') : z('位移', 'Displacement');
  const units = factor(n.unit);
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: apart,
        children: [
          _jsxs('b', { style: { fontWeight: 630, color: hot, fontSize: 15 }, children: [label, ' \u00B7 ', sum] }),
          !n.local &&
            _jsxs('span', {
              style: { fontSize: 13 },
              children: [r.rate === 0 ? '' : r.rate > 0 ? '↑ ' : '↓ ', movement(n, r, zh)],
            }),
          guess !== undefined &&
            _jsxs('div', {
              style: hint,
              children: [
                '\u25C7 ',
                z('预测 ', 'Guess '),
                yValue(guess * units, n.unit, zh),
                ' \u00B7 ',
                z('相差 ', 'Off by '),
                yValue(Math.abs(guess * units - r.y), n.unit, zh),
              ],
            }),
        ],
      }),
      _jsx(Key, { d: d }),
      _jsxs('div', {
        style: {
          ...rule,
          display: 'grid',
          gridTemplateColumns: dual ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,1fr)',
          gap: dual ? 22 : 0,
          marginTop: 5,
          paddingTop: 8,
        },
        children: [
          n.local ? _jsx(Phases, { d: left }) : _jsx(Plot, { d: left, space: true }),
          _jsx('div', { style: dual ? undefined : rule, children: _jsx(Plot, { d: right, space: false }) }),
        ],
      }),
      p.beats && _jsx(Beats, { d: d }, n.sources.map((v) => v.hz).join(',')),
      _jsx(Details, { d: d }),
      d.edit && _jsx(Editor, { d: d }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  const { scene, zh, hidden, peer } = props;
  const { ref, width } = useWidth(props.narrow);
  const [err, warn] = useState('');
  const [selected, highlight] = useState<string>();
  useEffect(() => {
    warn('');
    highlight(undefined);
  }, [scene.id, scene.focus?.join(' '), hidden, !!props.edit]);
  let frame: Frame;
  try {
    frame = solve(scene);
  } catch (e) {
    return _jsx('div', { role: 'alert', children: why(e) });
  }
  const n = frame.field;
  const active = n.sources.find((w) => w.id === selected);
  if (active) n.selected = active;
  let extent = Math.max(n.bound, Math.abs(props.guess ?? 0) * factor(n.unit));
  if (peer?.domain === 'wave' && !hidden) {
    try {
      const other = read(peer);
      if ((other.unit === 'relative') === (n.unit === 'relative')) extent = Math.max(extent, other.bound);
    } catch {
      /* A missing peer never hides the valid scene. */
    }
  }
  const edit = (delta: Edit) => {
    try {
      const action = sync(scene, delta);
      const frameAfter = solve(preview(scene, action));
      if ((action.add || action.drop) && scene.title === title(frame, zh)) action.title = title(frameAfter, zh);
      props.edit?.(action);
      warn('');
    } catch (e) {
      warn(why(e));
    }
  };
  const select = (id: string) => {
    highlight(id);
    props.pick?.(id);
    if (props.edit) edit({ focus: [id, ...(n.point.id ? [n.point.id] : [])] });
  };
  const d: Shared = {
    ...props,
    ...frame,
    inspectId: selected ?? scene.focus?.[0],
    w: width,
    extent: extent || factor(n.unit),
    select,
    edit: props.edit && !hidden ? edit : undefined,
  };
  return _jsxs('div', {
    ref: ref,
    style: {
      color: ink,
      minWidth: 0,
      maxWidth: '100%',
      boxSizing: 'border-box',
      width: '100%',
      fontSize: 13,
      overflowWrap: 'anywhere',
      fontVariantNumeric: 'tabular-nums',
      lineHeight: 1.45,
    },
    children: [
      _jsx(Body, { d: d }),
      err && !hidden && _jsx('div', { role: 'alert', style: { color: hot, marginTop: 6 }, children: err }),
      !hidden &&
        n.sources.length > 1 &&
        n.local &&
        n.unit !== 'relative' &&
        _jsx('span', { style: hint, children: zh ? '仅看测点 · 无声' : 'Local signal · silent' }),
    ],
  });
}
