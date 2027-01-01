import { addForce, type Edit, editableValues, removeLoad, retarget } from '@/core/model/lecture/chalk/rig-edit';
import { isBeam, n, text } from '@/core/model/lecture/chalk/rig-geo';
import type { Rig } from '@/core/model/lecture/chalk/rig-solve';
import { forceName } from '@/core/model/lecture/chalk/rig-teach';
import { listen } from '@/views/board/components';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { type FormEvent, useState } from '@/views/board/native';
export type Submit = (make: () => Edit) => void;
function numeric(raw: string, zh: boolean) {
  const v = raw.trim().replace(/−/g, '-');
  if (!/^[+-]?(?:\d*\.?\d+|\d+\.)(?:[eE][+-]?\d+)?$/.test(v) || !Number.isFinite(Number(v)))
    throw Error(text(zh)('请输入一个数。', 'Enter a number.'));
  return Number(v);
}
function Entry({
  name,
  unit,
  raw,
  submit,
  send,
  zh,
}: {
  name: string;
  unit: string;
  raw: number;
  zh: boolean;
  submit: Submit;
  send: (v: number) => Edit;
}) {
  const [draft, set] = useState(String(raw));
  const apply = () => {
    const v = draft.trim();
    if (v !== String(raw)) submit(() => send(numeric(v, zh)));
  };
  return _jsxs('label', {
    className: 'grg-field',
    children: [
      _jsx('span', { children: name }),
      _jsxs('span', {
        className: 'grg-number',
        children: [
          _jsx('input', {
            'aria-label': name,
            type: 'text',
            inputMode: 'decimal',
            value: draft,
            onChange: (e) => set(e.currentTarget.value),
            onBlur: apply,
            onKeyDown: (e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.blur();
              }
              if (e.key === 'Escape') set(String(raw));
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
                submit(() => send(raw + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 0.1 : 1)));
              }
            },
          }),
          _jsx('small', { children: unit }),
        ],
      }),
    ],
  });
}
function More({ r, zh, submit, select }: { r: Rig; zh: boolean; submit: Submit; select: (id: string) => void }) {
  const t = text(zh);
  const [k, choose] = useState(0),
    beam = r.beams[k] ?? r.beams[0]!;
  function place(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget),
      read = (key: string) => {
        const input = data.get(key);
        return numeric(typeof input === 'string' ? input : '', zh);
      };
    submit(() => {
      const d = read('d'),
        F = read('F'),
        angle = read('angle');
      if (F < 0) throw Error(t('请输入非负的大小。', 'Enter a nonnegative magnitude.'));
      const patch = addForce(r, beam, d, F, angle);
      select(patch.focus![0]!);
      return patch;
    });
  }
  return _jsxs('details', {
    className: 'grg-add',
    children: [
      _jsx('summary', { children: t('再放一个力', 'Add a force') }),
      _jsxs('form', {
        ref: listen<HTMLFormElement>('submit', place),
        className: 'grg-fields',
        children: [
          r.beams.length > 1 &&
            _jsxs('label', {
              children: [
                t('杆', 'Beam'),
                _jsx('select', {
                  value: k,
                  onChange: (e) => choose(Number(e.target.value)),
                  children: r.beams.map((b, i) => _jsx('option', { value: i, children: b.id }, b.id)),
                }),
              ],
            }),
          [
            ['d', t('距 ' + beam.a.id, 'From ' + beam.a.id), r.l],
            ['F', t('力的大小', 'Magnitude'), r.u],
            ['angle', t('方向角', 'Angle'), '°'],
          ].map(([name, label, unit]) =>
            _jsxs(
              'label',
              {
                className: 'grg-field',
                children: [
                  _jsx('span', { children: label }),
                  _jsxs('span', {
                    className: 'grg-number',
                    children: [
                      _jsx('input', {
                        name: name,
                        type: 'text',
                        required: true,
                        inputMode: 'decimal',
                        'aria-label': t('新增', 'New ') + label,
                        placeholder: name === 'd' ? '0…' + n(beam.len, 4) : undefined,
                      }),
                      _jsx('small', { children: unit }),
                    ],
                  }),
                ],
              },
              name,
            ),
          ),
          _jsx('button', { type: 'submit', children: t('放到杆上', 'Attach') }),
        ],
      }),
    ],
  });
}
interface ControlsProps {
  r: Rig;
  zh: boolean;
  selected: string;
  select: (id: string) => void;
  submit: Submit;
}
export function Controls({ r, zh, selected, select, submit }: ControlsProps) {
  const t = text(zh),
    items = r.parts.filter((p) => p.kind !== 'setup' && !isBeam(p));
  const active = items.find((x) => x.id === selected) ?? r.selected?.p ?? items[0]!;
  const { keys } = editableValues(active, r, zh);
  const load = r.loads.find((x) => x.id === active.id);
  const at = load && load.a.on && load.a.p.kind === 'point' ? load.a : undefined;
  const where = at ? editableValues(at.p, r, zh).keys : [];
  const fields = [
    [active.id, keys],
    [at?.id ?? '', where],
  ] as const;
  return _jsxs('section', {
    className: 'grg-controls',
    'aria-label': t('调整受力图', 'Edit forces'),
    children: [
      _jsxs('div', {
        className: 'grg-row',
        children: [
          _jsxs('label', {
            children: [
              t('调整', 'Edit'),
              _jsx('select', {
                'aria-label': t('选择部件', 'Select part'),
                value: active.id,
                onChange: (e) => select(e.currentTarget.value),
                children: items.map((p) =>
                  _jsx('option', { value: p.id, children: p.id + ' · ' + forceName(p, zh) }, p.id),
                ),
              }),
            ],
          }),
          _jsxs('label', {
            children: [
              t('绕哪点', 'About'),
              _jsx('select', {
                'aria-label': t('矩心', 'Moment centre'),
                value: r.origin.id,
                onChange: (e) => {
                  const about = e.currentTarget.value;
                  submit(() => retarget(r, { about }, { at: r.end, focus: [active.id] }));
                },
                children: r.nodes.map((p) => _jsx('option', { value: p.id, children: p.id }, p.id)),
              }),
            ],
          }),
          load &&
            r.loads.length > 1 &&
            _jsx('button', {
              onClick: () => submit(() => removeLoad(r, active, zh)),
              type: 'button',
              children: t('移去这个力', 'Remove force'),
            }),
        ],
      }),
      _jsx('div', {
        className: 'grg-fields',
        children: fields.flatMap(([id, fields]) =>
          fields.map((f) =>
            _jsx(
              Entry,
              {
                name: f.name,
                unit: f.unit,
                raw: f.v,
                zh: zh,
                submit: submit,
                send: (value) => ({ set: [{ id, [f.k]: value }], focus: [active.id], at: r.end }),
              },
              id + f.k + f.v,
            ),
          ),
        ),
      }),
      r.beams.length > 0 && _jsx(More, { r: r, zh: zh, submit: submit, select: select }),
      _jsx('div', {
        className: 'grg-help',
        children: t(
          '拖圆点改位置，拖力箭头改大小和方向。向右为 0°，逆时针为正。',
          'Drag a joint to move it, or a force to change it. Angles start to the right and increase counterclockwise.',
        ),
      }),
    ],
  });
}
