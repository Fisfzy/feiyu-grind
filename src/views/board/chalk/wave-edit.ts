import { unused } from '@/core/model/lecture/chalk/wave-assign';
import { clone, combine, type Edit, modify, move } from '@/core/model/lecture/chalk/wave-edits';
import { extrema } from '@/core/model/lecture/chalk/wave-solve';
import { factor, num, say, signed, why } from '@/core/model/lecture/chalk/wave-units';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useState } from '@/views/board/native';

import { apart, blue, btn, ghost, hint, hot, ink, line, row, rule, type Shared } from './wave-ui';
function Value({ name, v, set, step }: { name: string; v: number; set: (next: number) => void; step: number }) {
  const [current, show] = useState(String(+v.toPrecision(11)));
  useEffect(() => show(String(+v.toPrecision(11))), [v]);
  const reset = () => show(String(+v.toPrecision(11)));
  function write() {
    if (!current.trim() || !Number.isFinite(+current) || current === String(+v.toPrecision(11))) return reset();
    set(+current);
    reset();
  }
  return _jsxs('label', {
    style: { display: 'grid', gap: 2, minWidth: 0 },
    children: [
      _jsx('span', { style: hint, children: name }),
      _jsx('input', {
        type: 'number',
        step: 'any',
        value: current,
        'aria-label': name,
        onChange: (e) => show(e.currentTarget.value),
        onBlur: write,
        onKeyDown: (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            reset();
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            set(v + step * (e.key === 'ArrowUp' ? 1 : -1));
          }
        },
        style: {
          fontFamily: 'inherit',
          fontSize: 16,
          boxSizing: 'border-box',
          padding: '5px 7px',
          width: '100%',
          minWidth: 0,
          border: '1px solid ' + line,
          color: ink,
          background: 'transparent',
          borderRadius: 5,
        },
      }),
    ],
  });
}
function delta(v: number) {
  return v === 0 ? 0.1 : 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1);
}
function nearest(d: Shared, peak: boolean) {
  const { field: n, pattern: p } = d;
  const marks = p.envelope!;
  const points = extrema(n.from, n.to, peak ? marks.peak : marks.node, marks.spacing);
  return points.sort((x, y) => Math.abs(x - n.point.x) - Math.abs(y - n.point.x))[0];
}
export function Editor({ d }: { d: Shared }) {
  const { field: n, zh, pattern: p } = d,
    z = say(zh);
  const [note, warn] = useState('');
  const w = n.selected;
  const send = (create: () => Edit) => {
    try {
      warn('');
      d.edit?.(create());
    } catch (e) {
      warn(why(e));
    }
  };
  const coefficient = factor(n.unit);
  const amplitude = w.amplitude / coefficient;
  const negative = signed(w.phase / 360) * 360;
  const phase = negative === -180 && w.phase > 0 ? 180 : negative;
  const displaySpeed = n.medium?.speed !== undefined || w.part.speed !== undefined;
  const overdetermined =
    displaySpeed &&
    (w.part.k !== undefined || w.part.wavelength !== undefined || w.part.lambda !== undefined) &&
    (w.part.hz !== undefined ||
      w.part.frequency !== undefined ||
      w.part.omega !== undefined ||
      w.part.period !== undefined);
  const extra = () => {
    const taken = [...n.probes, ...n.sources, ...(n.medium ? [n.medium] : [])].map((x) => x.id);
    const x = n.point.x + n.shortest / 4 <= n.to ? n.point.x + n.shortest / 4 : n.point.x - n.shortest / 4;
    return move(n, Math.max(n.from, x), unused(taken, 'P'));
  };
  const a = p.envelope ? nearest(d, false) : undefined,
    b = p.envelope ? nearest(d, true) : undefined;
  const add = (opposite: boolean) => {
    const e = clone(n, w, opposite);
    if (n.local) e.add![0]!.phase = w.phase + 90;
    return e;
  };
  return _jsxs('div', {
    style: rule,
    children: [
      !n.local &&
        _jsxs('div', {
          style: { ...row, marginBottom: 6 },
          children: [
            _jsx('span', { style: hint, children: z('测点', 'Probe') }),
            n.probes.length > 1 &&
              n.probes.map((t) =>
                _jsxs(
                  'button',
                  {
                    type: 'button',
                    style: { ...ghost, color: t === n.point ? blue : ink },
                    'aria-pressed': t === n.point,
                    onClick: () => send(() => move(n, t.x, t.id)),
                    children: [t.id, ' \u00B7 ', num(t.x), ' m'],
                  },
                  t.id,
                ),
              ),
            a !== undefined &&
              _jsx('button', {
                style: ghost,
                type: 'button',
                onClick: () => send(() => move(n, a)),
                children: p.kind === 'standing' ? z('移到波节', 'Node') : z('移到最弱处', 'Minimum'),
              }),
            b !== undefined &&
              _jsx('button', {
                style: ghost,
                type: 'button',
                onClick: () => send(() => move(n, b)),
                children: p.kind === 'standing' ? z('移到波腹', 'Antinode') : z('移到最强处', 'Maximum'),
              }),
            n.probes.length < 6 &&
              _jsx('button', {
                type: 'button',
                style: ghost,
                onClick: () => send(extra),
                children: z('加一个测点', 'Add probe'),
              }),
            n.probes.length > 1 &&
              _jsxs('button', {
                type: 'button',
                style: ghost,
                onClick: () => send(() => ({ drop: [n.point.id], focus: [w.id] })),
                children: [z('移除', 'Remove'), ' ', n.point.id],
              }),
          ],
        }),
      _jsxs('div', {
        style: { ...apart, marginBottom: 7 },
        children: [
          _jsxs('strong', { style: { fontWeight: 580 }, children: [z('调这一列', 'Adjust wave'), ' \u00B7 ', w.id] }),
          _jsxs('div', {
            style: row,
            children: [
              w.sign !== 0 &&
                _jsx('button', {
                  type: 'button',
                  style: ghost,
                  onClick: () =>
                    send(() => ({
                      set: [{ id: w.id, direction: w.sign === 1 ? 'left' : 'right' }],
                    })),
                  children: w.sign === 1 ? z('改为向左 ←', 'Travel left ←') : z('改为向右 →', 'Travel right →'),
                }),
              _jsxs('button', {
                type: 'button',
                style: ghost,
                onClick: () => send(() => modify(n, w, 'phase', w.phase + 180)),
                children: [z('反相', 'Invert'), ' 180\u00B0'],
              }),
            ],
          }),
        ],
      }),
      _jsxs('div', {
        style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(106px,1fr))', gap: '5px 10px' },
        children: [
          _jsx(Value, {
            name: z('振幅', 'Amplitude') + (n.unit === 'relative' ? '' : ' / ' + n.unit),
            v: amplitude,
            step: delta(amplitude),
            set: (v) => send(() => modify(n, w, 'amplitude', v * coefficient)),
          }),
          !overdetermined &&
            _jsx(Value, {
              name: z('频率 / Hz', 'Frequency / Hz'),
              v: w.hz,
              step: delta(w.hz),
              set: (v) => send(() => modify(n, w, 'hz', v)),
            }),
          _jsx(Value, {
            name: z('初相 / °', 'Phase / °'),
            v: w.phase,
            step: 15,
            set: (v) => send(() => modify(n, w, 'phase', v)),
          }),
          !n.local &&
            !overdetermined &&
            (displaySpeed
              ? _jsx(Value, {
                  name: (n.medium?.speed !== undefined ? z('共用波速', 'Shared speed') : z('波速', 'Speed')) + ' / m/s',
                  step: delta(w.speed),
                  v: w.speed,
                  set: (v) => send(() => modify(n, w, 'speed', v)),
                })
              : _jsx(Value, {
                  name: z('波长 / m', 'Wavelength / m'),
                  v: w.wavelength,
                  step: delta(w.wavelength),
                  set: (v) => send(() => modify(n, w, 'wavelength', v)),
                })),
          !n.local &&
            _jsx(Value, {
              name: z('测点 x / m', 'Probe x / m'),
              v: n.point.x,
              step: n.shortest / 16,
              set: (v) => send(() => move(n, v)),
            }),
        ],
      }),
      _jsxs('div', {
        style: { ...row, marginTop: 6 },
        children: [
          _jsx('span', { style: hint, children: '\u2212180\u00B0' }),
          _jsx('input', {
            type: 'range',
            min: -180,
            max: 180,
            step: 0.5,
            value: phase,
            'aria-label': w.id + z(' 初相滑块', ' phase'),
            style: { minWidth: 85, flex: 1, height: 25, accentColor: blue, cursor: 'pointer' },
            onChange: (e) => send(() => modify(n, w, 'phase', e.currentTarget.valueAsNumber)),
          }),
          _jsx('span', { style: hint, children: '180\u00B0' }),
        ],
      }),
      overdetermined &&
        _jsx('div', {
          style: hint,
          children: z(
            '题里同时给出了频率、波速、波长。只改其中一个会与另外两个冲突。',
            'Frequency, speed and wavelength are all specified. Changing just one would contradict the other two.',
          ),
        }),
      _jsxs('div', {
        style: { ...row, marginTop: 4 },
        children: [
          n.sources.length < 12 &&
            _jsxs(_Fragment, {
              children: [
                !n.local &&
                  _jsx('button', {
                    type: 'button',
                    style: btn,
                    onClick: () => send(() => add(true)),
                    children: z('叠一列反向波', 'Add opposite wave'),
                  }),
                _jsx('button', {
                  type: 'button',
                  style: btn,
                  onClick: () => send(() => add(false)),
                  children: n.local ? z('加一列，初相多 90°', 'Add a copy at +90°') : z('复制同向波', 'Add a copy'),
                }),
              ],
            }),
          n.sources.length > 1 &&
            _jsxs('button', {
              type: 'button',
              style: ghost,
              onClick: () =>
                send(() =>
                  combine({
                    drop: [w.id],
                    focus: [n.sources.find((s) => s !== w)!.id, ...(n.point.id ? [n.point.id] : [])],
                  }),
                ),
              children: [z('移除', 'Remove'), ' ', w.id],
            }),
        ],
      }),
      note && _jsx('div', { role: 'alert', style: { color: hot }, children: note }),
    ],
  });
}
