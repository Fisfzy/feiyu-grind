import { energyLabel, pair } from '@/core/model/lecture/chalk/quantum-base';
import type { Run } from '@/core/model/lecture/chalk/quantum-evolve';
import { ordered } from '@/core/model/lecture/chalk/quantum-revise';
import type { Solution } from '@/core/model/lecture/chalk/quantum-solve';
import { fresh } from '@/core/model/lecture/chalk/quantum-text';
import type { Thermal } from '@/core/model/lecture/chalk/quantum-thermal';
import type { Part } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import { blue, button, hint, hr, ink, type Props, row } from './quantum-ui';
type Update = (field: string, n: number | string) => void;
const input = { ...button, color: ink };
function Field({
  p,
  k,
  name,
  update,
  initial,
  step = 'any',
}: {
  p: Part;
  k: string;
  name: string;
  update: Update;
  initial?: number;
  step?: number | string;
}) {
  const v = Number(p[k] ?? initial);
  return _jsxs('label', {
    style: { display: 'grid', gap: 3, maxWidth: '100%' },
    children: [
      name,
      _jsx(
        'input',
        {
          type: 'number',
          step: step,
          value: v,
          style: { ...input, width: 108, cursor: 'text' },
          onKeyDown: (e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          },
          onBlur: (e) => {
            const n = e.currentTarget.valueAsNumber;
            if (Number.isFinite(n) && n !== v) update(k, n);
            e.currentTarget.value = String(v);
          },
        },
        p.id + '-' + k + '-' + v,
      ),
    ],
  });
}
function Choose({
  name,
  value,
  items,
  onChange,
}: {
  name: string;
  value: string;
  items: string[][];
  onChange: (x: string) => void;
}) {
  return _jsxs('label', {
    style: { display: 'grid', gap: 3, maxWidth: '100%' },
    children: [
      name,
      _jsx('select', {
        value: value,
        style: input,
        onChange: (e) => onChange(e.target.value),
        children: items.map(([k, s]) => _jsx('option', { value: k, children: s }, k)),
      }),
    ],
  });
}
function BathEditor({ t, props }: { t: Thermal; props: Props }) {
  const { apply, zh, scene, selected, select } = props;
  const z = pair(zh),
    levels = scene.parts.filter((p) => p.kind === 'level');
  const p = selected.kind === 'level' ? selected : levels[0]!;
  const edit: Update = (k, n) => apply?.({ set: [{ id: p.id, [k]: n }] });
  const [energy, setEnergy] = useState('');
  const [g, setG] = useState('1');
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: { ...row, alignItems: 'end' },
        children: [
          _jsx(Field, {
            p: t.bath,
            name: t.unit === 'ε' ? 'k_B T/ε' : z('终温 · K', 'Final T · K'),
            k: 'temperature',
            update: (k, n) => apply?.({ set: [{ id: t.bath.id, [k]: n }] }, true),
          }),
          _jsx(Choose, {
            name: z('选择能级', 'Level'),
            value: p.id,
            items: levels.map((o) => [o.id, o.id]),
            onChange: (id) => select(levels.find((o) => o.id === id)!),
          }),
          _jsx(Field, { p: p, k: 'energy', name: energyLabel(t.unit), update: edit }),
          _jsx(Field, { p: p, k: 'g', name: z('简并度 g', 'Degeneracy g'), step: 1, initial: 1, update: edit }),
          levels.length > 1 &&
            _jsxs('button', {
              type: 'button',
              style: button,
              onClick: () => apply?.({ drop: [p.id], focus: [levels.find((l) => l.id !== p.id)!.id] }),
              children: [z('移去', 'Remove'), ' ', p.id],
            }),
        ],
      }),
      levels.length < 16 &&
        _jsxs('details', {
          children: [
            _jsx('summary', {
              style: { ...hint, cursor: 'pointer', color: blue },
              children: z('增加一个能级', 'Add a level'),
            }),
            _jsxs('div', {
              style: { ...row, paddingTop: 5 },
              children: [
                _jsxs('label', {
                  children: [
                    energyLabel(t.unit),
                    ' ',
                    _jsx('input', {
                      type: 'number',
                      step: 'any',
                      value: energy,
                      style: { ...input, width: 92 },
                      onChange: (e) => setEnergy(e.target.value),
                    }),
                  ],
                }),
                _jsxs('label', {
                  children: [
                    'g ',
                    _jsx('input', {
                      type: 'number',
                      min: 1,
                      step: 1,
                      value: g,
                      style: { ...input, width: 68 },
                      onChange: (e) => setG(e.target.value),
                    }),
                  ],
                }),
                _jsx('button', {
                  type: 'button',
                  disabled: energy === '' || g === '',
                  style: button,
                  onClick: () => {
                    const id = fresh(scene.parts, 'E');
                    apply?.({ add: [{ id, kind: 'level', energy: Number(energy), g: Number(g) }], focus: [id] });
                  },
                  children: z('加入', 'Add'),
                }),
              ],
            }),
          ],
        }),
    ],
  });
}
const axes = ['x', 'y', 'z', '-x', '-y', '-z'];
function ChainEditor({ t, props }: { t: Run; props: Props }) {
  const { apply, zh, scene, selected: p, select } = props;
  const z = pair(zh),
    path = t.type === 'path';
  const [axis, setAxis] = useState('y');
  const [angle, setAngle] = useState('90');
  const list = t.ops.map((o) => o.p);
  const ids = list.map((x) => x.id),
    pos = ids.indexOf(p.id);
  const choose = [t.initial, ...list, ...(t.trials ? [t.trials] : [])];
  const update: Update = (k, n) => apply?.({ set: [{ id: p.id, [k]: n }] }, true);
  function move(j: number) {
    const reordered = [...ids];
    reordered.splice(pos, 1);
    reordered.splice(j, 0, p.id);
    apply?.(ordered(scene, reordered), true);
  }
  function remove(id: string) {
    const remain = ids.filter((k) => k !== id);
    apply?.(ordered(scene, remain, { drop: [id], focus: [remain.at(-1) ?? t.initial.id] }), true);
  }
  function insert(element: Part, j: number) {
    const next = [...ids];
    next.splice(j, 0, element.id);
    apply?.(ordered(scene, next, { add: [element], focus: [element.id] }), true);
  }
  const record = list.slice(0, -1).find((x) => x.kind === 'measure');
  const lastBS = list.findLastIndex((x) => x.kind === 'splitter');
  const label: Record<string, string> = {
    angle: z('角度 · °', 'Angle · °'),
    reflectance: 'R · 0–1',
    theta: 'θ · °',
    phi: 'φ · °',
    freq: 'f · Hz',
    omega: 'ω · rad/s',
    time: 't · s',
    gap: 'Δ · ' + String(p.unit ?? ''),
    visibility: 'η · 0–1',
    length: '|r| · 0–1',
    count: z('试验次数', 'Trials'),
    seed: z('种子', 'Seed'),
  };
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: { ...row, alignItems: 'end' },
        children: [
          _jsx(Choose, {
            name: z('改哪一步', 'Edit stage'),
            items: choose.map((a) => [a.id, a.id]),
            value: p.id,
            onChange: (id) => select(choose.find((o) => o.id === id)!),
          }),
          !path &&
            p.kind !== 'trials' &&
            p.theta === undefined &&
            _jsx(Choose, {
              name: z('轴', 'Axis'),
              value: String(p.axis),
              items: Array.from(new Set([String(p.axis), ...axes])).map((a) => [a, a]),
              onChange: (x) => update('axis', x),
            }),
          p.kind === 'path' &&
            _jsx(Choose, {
              name: z('输入口', 'Input'),
              items: [
                ['A', 'A'],
                ['B', 'B'],
              ],
              value: String(p.port),
              onChange: (x) => update('port', x),
            }),
          p.kind === 'phase' &&
            _jsx(Choose, {
              name: z('移相臂', 'Arm'),
              items: [
                ['A', 'A'],
                ['B', 'B'],
              ],
              value: String(p.arm ?? 'B'),
              onChange: (x) => update('arm', x),
            }),
          Object.keys(label)
            .filter(
              (k) =>
                typeof p[k] === 'number' ||
                (p.kind === 'spin' && k === 'length') ||
                (p.theta !== undefined && k === 'phi') ||
                (p.kind === 'trials' && k === 'seed'),
            )
            .map((k) =>
              _jsx(
                Field,
                {
                  p: p,
                  k: k,
                  name: label[k]!,
                  update: update,
                  initial: k === 'length' ? 1 : k === 'seed' ? 17 : 0,
                  step: k === 'count' || k === 'seed' ? 1 : 'any',
                },
                p.id + k,
              ),
            ),
          p.kind === 'measure' &&
            _jsx(Choose, {
              name: z('测完后保留', 'Keep after measuring'),
              items: [
                ['both', z('两支', 'Both')],
                ['plus', path ? 'A' : '+'],
                ['minus', path ? 'B' : '−'],
              ],
              value: String(p.keep ?? 'both'),
              onChange: (v) => update('keep', v),
            }),
        ],
      }),
      _jsxs('div', {
        style: row,
        children: [
          pos > 0 &&
            _jsx('button', {
              type: 'button',
              style: button,
              onClick: () => move(pos - 1),
              children: z('← 前移', '← Earlier'),
            }),
          pos >= 0 &&
            pos < ids.length - 1 &&
            _jsx('button', {
              type: 'button',
              style: button,
              onClick: () => move(pos + 1),
              children: z('后移 →', 'Later →'),
            }),
          pos >= 0 &&
            _jsxs('button', {
              type: 'button',
              style: button,
              onClick: () => remove(p.id),
              children: [z('移去', 'Remove'), ' ', p.id],
            }),
          path &&
            lastBS > 0 &&
            _jsx('button', {
              type: 'button',
              style: button,
              onClick: () =>
                record ? remove(record.id) : insert({ id: fresh(scene.parts, 'M'), kind: 'measure' }, lastBS),
              children: record
                ? z('不记录路径', 'Remove path readout')
                : z('合束前记录路径', 'Read the path before recombining'),
            }),
          !t.trials &&
            list.at(-1)?.kind === 'measure' &&
            _jsx('button', {
              type: 'button',
              style: button,
              onClick: () =>
                apply?.({ add: [{ id: fresh(scene.parts, 'shots'), kind: 'trials', count: 1, seed: 17 }] }, true),
              children: z('模拟 1 次', 'Simulate once'),
            }),
          t.trials &&
            _jsx('button', {
              type: 'button',
              style: button,
              onClick: () =>
                apply?.(
                  {
                    set: [{ id: t.trials!.id, seed: (t.seed + 1) >>> 0 }],
                  },
                  true,
                ),
              children: z('换一组样本', 'New sample'),
            }),
        ],
      }),
      !path &&
        t.ops.length < 16 &&
        _jsxs('details', {
          children: [
            _jsx('summary', {
              style: { ...hint, color: blue, cursor: 'pointer' },
              children: z('加一次旋转或测量', 'Add a rotation or measurement'),
            }),
            _jsxs('div', {
              style: { ...row, alignItems: 'end', paddingTop: 6 },
              children: [
                _jsx(Choose, {
                  name: z('方向', 'Axis'),
                  value: axis,
                  items: axes.map((a) => [a, a]),
                  onChange: setAxis,
                }),
                _jsxs('label', {
                  style: { display: 'grid' },
                  children: [
                    z('角度 · °', 'Angle · °'),
                    _jsx('input', {
                      type: 'number',
                      value: angle,
                      step: 'any',
                      onChange: (e) => setAngle(e.target.value),
                      style: { ...input, width: 88 },
                    }),
                  ],
                }),
                _jsx('button', {
                  type: 'button',
                  style: button,
                  disabled: angle === '',
                  onClick: () =>
                    insert(
                      { id: fresh(scene.parts, 'r'), kind: 'rotate', axis, angle: Number(angle) },
                      pos >= 0 ? pos : 0,
                    ),
                  children: z('在这一步前旋转', 'Rotate before this step'),
                }),
                _jsx('button', {
                  type: 'button',
                  style: button,
                  onClick: () => insert({ id: fresh(scene.parts, 'm'), kind: 'measure', axis }, ids.length),
                  children: z('在最后测量', 'Measure at the end'),
                }),
              ],
            }),
          ],
        }),
    ],
  });
}
export function Editor(
  props: Props & {
    t: Solution;
  },
) {
  return _jsx('div', {
    style: { ...hr, display: 'grid', gap: 9, color: ink, fontSize: 13 },
    children:
      props.t.kind === 'thermal'
        ? _jsx(BathEditor, { t: props.t, props: props })
        : _jsx(ChainEditor, { t: props.t, props: props }),
  });
}
