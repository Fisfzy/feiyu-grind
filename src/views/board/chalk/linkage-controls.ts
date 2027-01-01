import { insertIdler, preview, removeIdler } from '@/core/model/lecture/chalk/linkage-change';
import { deg, type Machine, machine, type Node, pretty } from '@/core/model/lecture/chalk/linkage-machine';
import { labelOf } from '@/core/model/lecture/chalk/linkage-solve';
import { pair } from '@/core/model/lecture/chalk/linkage-teach';
import type { Change, Revise } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import type { Drawing } from './linkage-tools';
type Patch = Omit<Revise, 'type' | 'target'>;
interface Field {
  key: string;
  label: string;
  value: number | undefined;
  unit?: string;
}
function params(m: Machine, n: Node, zh: boolean) {
  const t = pair(zh),
    fields: Field[] = [],
    u = m.length;
  const add = (key: string, label: string, value: number | undefined, unit = u) =>
    fields.push({ key, label, value, unit });
  if (n.kind === 'gear') {
    if (n.z) add('teeth', t('齿数', 'Teeth'), n.z, '');
    else add('r', t('节圆半径', 'Pitch radius'), n.r);
    if (n.m !== undefined && n.part.module !== undefined) add('module', t('模数', 'Module'), n.m);
    if (n.link === 'mesh' && n.part.x === undefined && n.part.y === undefined)
      add('bearing', t('连心线方向', 'Bearing'), Number(n.part.bearing ?? 0), '°');
  } else if (n.kind === 'crank') add('r', t('曲柄长', 'Crank length'), n.r);
  else if (n.kind === 'joint') {
    add('ra', n.a.id + '–' + n.id, n.ra);
    add('rb', n.b.id + '–' + n.id, n.rb);
  } else if (n.kind === 'slider') {
    add('r', t('连杆长', 'Rod length'), n.r);
    add('angle', t('导轨角', 'Rail angle'), Number(n.part.angle ?? 0), '°');
    add('x', t('轨道原点 x', 'Rail x'), Number(n.part.x ?? 0));
    add('y', t('轨道原点 y', 'Rail y'), Number(n.part.y ?? 0));
  } else if (n.kind === 'pivot') {
    add('x', t('轴心 x', 'Pivot x'), n.p.x);
    add('y', t('轴心 y', 'Pivot y'), n.p.y);
  } else {
    add('fraction', t('分点比例', 'Fraction'), n.fraction, '');
    add('offset', t('法向偏移', 'Offset'), n.offset);
  }
  if (n === m.source) {
    add('rpm', t('转速', 'Speed'), m.rpm, 'rpm');
    add('start', t('起始角', 'Start angle'), m.start / deg, '°');
    add('sweep', t('总转角', 'Sweep'), Math.abs(m.sweep / deg), '°');
  }
  return fields;
}
function partName(n: Node, zh: boolean) {
  const t = pair(zh);
  const name = {
    gear: t('齿轮', 'Gear'),
    crank: t('曲柄', 'Crank'),
    pivot: t('定铰', 'Pivot'),
    point: t('标记', 'Marker'),
    slider: t('滑块', 'Slider'),
    joint: t('铰点', 'Joint'),
  };
  return labelOf(n) + ' · ' + name[n.kind];
}
export function Controls({ scene, m, edit, active, select, route, zh }: Drawing) {
  const [issue, flag] = useState(''),
    [selected, setSelected] = useState(''),
    [draft, write] = useState<string>();
  const [teeth, change] = useState('');
  const t = pair(zh),
    n = m.byId.get(active ?? '') ?? m.source;
  const all = params(m, n, zh),
    field = all.find((f) => f.key === selected) ?? all[0]!;
  function apply(patch: Patch | (() => Patch)) {
    try {
      const a = typeof patch === 'function' ? patch() : patch;
      machine(preview(scene, { type: 'revise', target: scene.id, ...a }));
      flag('');
      edit?.(a);
    } catch (e) {
      flag(e instanceof Error ? e.message : t('请检查条件。', 'Check the inputs.'));
    }
  }
  const set = (c: Change, at = m.at) => apply({ set: [c], focus: [c.id], at });
  const submit = () => {
    const v = Number(draft);
    write(undefined);
    if (!draft?.trim() || !Number.isFinite(v) || v === field.value) return;
    const patch: Change = { id: n.id, [field.key]: v };
    if (field.key === 'rpm' && n.part.cw !== undefined) patch.cw = v < 0;
    if (field.key === 'rpm' && v === 0) patch.sweep = 0;
    if (field.key === 'rpm' && v !== 0 && m.rpm === 0) patch.sweep = 360;
    set(patch, (field.key === 'sweep' || field.key === 'rpm') && !v ? 0 : m.at);
  };
  const turn = (sweep: number) => set({ id: m.source.id, sweep }, sweep ? 120 : 0);
  const marks = route.marks.filter((mk) => mk.fraction > 1e-9 && mk.fraction < 1 - 1e-9).slice(0, 3);
  const meshed =
    n.kind === 'gear' && (n.link === 'mesh' ? n : m.gears.find((g) => g.parent === n && g.link === 'mesh'));
  const canRemove =
    meshed && meshed === n && m.gears.some((g) => g.parent === n && g.link === 'mesh') && m.output !== n;
  const point = m.links.find((n) => n.kind === 'point');
  const trace = scene.parts.find((p) => p.kind === 'trace');
  function addTrace() {
    if (n.kind !== 'joint' && n.kind !== 'slider') return;
    let id = 'P';
    while (scene.parts.some((p) => p.id === id)) id += '_';
    apply({
      add: [{ id, kind: 'point', a: n.a.id, b: n.id, fraction: 0.5 }],
      ...(trace ? { set: [{ id: trace.id, of: id, value: 'x' }] } : {}),
      focus: [id],
    });
  }
  return _jsxs('div', {
    className: 'lk-tools',
    children: [
      _jsxs('div', {
        className: 'lk-row',
        children: [
          _jsx('select', {
            'aria-label': t('选择零件', 'Select part'),
            value: n.id,
            onChange: (e) => {
              select(e.currentTarget.value);
              setSelected('');
              write(undefined);
              flag('');
            },
            children: m.ordered.map((v) => _jsx('option', { value: v.id, children: partName(v, zh) }, v.id)),
          }),
          _jsx('select', {
            'aria-label': t('选择参数', 'Select field'),
            value: field.key,
            onChange: (e) => {
              setSelected(e.currentTarget.value);
              write(undefined);
            },
            children: all.map((f) => _jsx('option', { value: f.key, children: f.label }, f.key)),
          }),
          _jsxs('label', {
            className: 'lk-value',
            children: [
              _jsx('input', {
                type: 'number',
                step: 'any',
                'aria-label': field.label,
                value: draft ?? (field.value === undefined ? '' : String(+field.value.toPrecision(10))),
                placeholder: t('未给', 'Unset'),
                onChange: (e) => write(e.currentTarget.value),
                onBlur: submit,
                onKeyDown: (e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') e.currentTarget.blur();
                  if (e.key === 'Escape') write(undefined);
                },
              }),
              field.unit,
            ],
          }),
        ],
      }),
      _jsxs('div', {
        className: 'lk-actions',
        children: [
          (n.kind === 'joint' || n.kind === 'slider') &&
            _jsxs(_Fragment, {
              children: [
                _jsx('button', {
                  type: 'button',
                  onClick: () => set({ id: n.id, branch: -n.branch }),
                  children: t('换另一种装法', 'Flip branch'),
                }),
                !point &&
                  _jsx('button', { type: 'button', onClick: addTrace, children: t('跟住连杆中点', 'Trace midpoint') }),
              ],
            }),
          n.kind === 'gear' &&
            n.part.of !== undefined &&
            n.part.bearing === undefined &&
            _jsx('button', {
              type: 'button',
              onClick: () => set({ id: n.id, link: n.link === 'mesh' ? 'coax' : 'mesh' }),
              children: n.link === 'mesh' ? t('改成同轴', 'Mount on shaft') : t('改成外啮合', 'Mesh externally'),
            }),
          canRemove &&
            _jsx('button', {
              type: 'button',
              onClick: () => apply(() => removeIdler(m, n)),
              children: t('取下这只惰轮', 'Remove idler'),
            }),
          m.rpm !== 0 &&
            Math.abs(Math.abs(m.sweep / deg) - 360) > 1e-7 &&
            _jsx('button', { type: 'button', onClick: () => turn(360), children: t('转满 1 圈', 'One full turn') }),
          marks.map((mk, j) =>
            _jsxs(
              'button',
              {
                type: 'button',
                onClick: () => turn(mk.sweep),
                title: t('把这次转动的终点设在这里', 'Set this as the end of the sweep'),
                children: [
                  mk.what === 'dead' ? t('转到死点', 'Dead centre') : t('转到相切', 'Tangency'),
                  ' ',
                  pretty((m.start + m.sweep * mk.fraction) / deg, 5),
                  '\u00B0',
                ],
              },
              j,
            ),
          ),
        ],
      }),
      meshed &&
        meshed.z &&
        meshed.parent?.z &&
        _jsxs('div', {
          className: 'lk-actions',
          children: [
            _jsxs('label', {
              children: [
                meshed.parent.id,
                ' \u2192 ',
                meshed.id,
                ' \u00A0',
                _jsx('input', {
                  type: 'number',
                  min: '3',
                  max: '360',
                  step: '1',
                  value: teeth,
                  onChange: (e) => change(e.currentTarget.value),
                  'aria-label': t('惰轮齿数', 'Idler teeth'),
                  placeholder: t('齿数', 'Teeth'),
                }),
              ],
            }),
            _jsx('button', {
              type: 'button',
              disabled: !teeth,
              onClick: () => apply(() => insertIdler(m, meshed, Number(teeth))),
              children: t('在中间加惰轮', 'Insert idler'),
            }),
          ],
        }),
      issue && _jsx('span', { role: 'alert', children: issue }),
    ],
  });
}
