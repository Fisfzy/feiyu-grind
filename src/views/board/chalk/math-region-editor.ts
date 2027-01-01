import type { Operation } from '@/core/model/lecture/chalk/math-curves';
import { pickId, simulate } from '@/core/model/lecture/chalk/math-lesson';
import { validateMath } from '@/core/model/lecture/chalk/math-state';
import type { ChalkViewProps, Change, Part } from '@/core/model/lecture/chalk/types';
import type { CSSProperties } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import { blue, hot, ink, line, mix, paper, sub } from './math-grid';
import { bandName, type RegionKey } from './math-region-key';
const row: CSSProperties = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 7 };
const small: CSSProperties = {
  font: 'inherit',
  fontSize: 13,
  minHeight: 34,
  borderRadius: 6,
  border: '1px solid ' + line,
  background: 'transparent',
  color: ink,
  padding: '4px 8px',
  maxWidth: '100%',
  boxSizing: 'border-box',
};
const choose = (active = false): CSSProperties => ({
  ...small,
  cursor: 'pointer',
  minWidth: 35,
  borderColor: active ? mix(blue, 58) : line,
  color: active ? blue : ink,
  background: active ? mix(blue, 8) : paper,
});
type Props = {
  m: Operation;
  p: ChalkViewProps;
  use?: RegionKey | undefined;
};
function Functions({ m, p }: { m: Operation; p: ChalkViewProps }) {
  const r = m.region!,
    zh = p.zh;
  const [f, setF] = useState(String(m.f.part.fn)),
    [g, setG] = useState(String(m.g?.part.fn ?? '0'));
  const [auto, setAuto] = useState(r.auto),
    [from, setFrom] = useState(String(r.from ?? '')),
    [to, setTo] = useState(String(r.to ?? ''));
  const [error, setError] = useState('');
  const apply = () => {
    const mark: Change = { id: m.part.id, stage: 14, cursor: 0.5 };
    const set: Change[] = [{ id: m.f.part.id, fn: f.trim() }, mark];
    const add: Part[] = [];
    if (m.g) set.push({ id: m.g.part.id, fn: g.trim() });
    else if (g.trim() && g.trim() !== '0') {
      const id = pickId(p.scene.parts, 'g');
      add.push({ id, kind: 'curve', fn: g.trim() });
      mark.g = id;
    }
    if (!auto) {
      if (!from.trim() || !to.trim() || ![from, to].every((v) => Number.isFinite(Number(v)))) {
        setError(zh ? '要给出上下限两个数。' : 'Enter two numeric limits.');
        return;
      }
      Object.assign(mark, { from: Number(from), to: Number(to), enclosed: false, split: true });
    }
    // Switching back removes both absolute bounds. A patch alone would leave
    // stale fields on the saved object, so replace just the measurement by id.
    const drop: string[] = [];
    if (auto && !r.auto) {
      const next: Part = {
        id: m.part.id,
        kind: 'integral',
        f: m.f.part.id,
        enclosed: true,
        unsigned: !!m.part.unsigned,
      };
      if (mark.g || m.g) next.g = mark.g ?? m.g!.part.id;
      set.splice(1, 1);
      drop.push(m.part.id);
      add.push(next);
    }
    const patch = { set, add, drop, focus: [m.part.id] };
    const errors = validateMath(simulate(p.scene, { type: 'revise', target: p.scene.id, ...patch }));
    if (errors.length) {
      setError(zh ? '请检查函数、系数和括号。这里支持 12 次以内的多项式。' : errors[0]!);
      return;
    }
    setError('');
    p.edit?.(patch);
  };
  const formulaField = (label: string, value: string, set: (s: string) => void) =>
    _jsxs('label', {
      style: { ...row, flex: '1 1 200px', minWidth: 0 },
      children: [
        _jsxs('span', { children: [label, '(x) ='] }),
        _jsx('input', {
          type: 'text',
          maxLength: 160,
          style: { ...small, flex: 1, minWidth: 94 },
          value: value,
          spellCheck: false,
          autoComplete: 'off',
          'aria-label': label + '(x)',
          onChange: (e) => set(e.target.value),
          onKeyDown: (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          },
        }),
      ],
    });
  const limit = (label: string, value: string, set: (s: string) => void) =>
    _jsxs('label', {
      style: row,
      children: [
        label,
        _jsx('input', {
          type: 'number',
          step: 'any',
          'aria-label': label,
          style: { ...small, width: 96 },
          value: value,
          onChange: (e) => set(e.target.value),
        }),
      ],
    });
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: { ...row, fontSize: 13 },
        children: [
          formulaField(m.f.part.id, f, setF),
          formulaField(m.g?.part.id ?? pickId(p.scene.parts, 'g'), g, setG),
        ],
      }),
      _jsxs('div', {
        style: { ...row, fontSize: 13, marginTop: 7 },
        children: [
          _jsxs('label', {
            style: { ...row, minHeight: 34, cursor: 'pointer' },
            children: [
              _jsx('input', {
                type: 'checkbox',
                checked: auto,
                onChange: (e) => setAuto(e.target.checked),
                style: { accentColor: blue, width: 16, height: 16 },
              }),
              zh ? '用交点定边界' : 'Use the intersections',
            ],
          }),
          !auto &&
            _jsxs(_Fragment, {
              children: [limit(zh ? '下限' : 'From', from, setFrom), limit(zh ? '上限' : 'To', to, setTo)],
            }),
          _jsx('button', { type: 'button', style: choose(true), onClick: apply, children: zh ? '重画' : 'Redraw' }),
        ],
      }),
      error && _jsx('div', { style: { color: hot, fontSize: 13 }, role: 'alert', children: error }),
    ],
  });
}
export function RegionEditor({ m, p, use }: Props) {
  const { edit, zh } = p,
    r = m.region!,
    id = m.part.id;
  if (!edit) return null;
  const count = r.sections.length;
  const step = (stage: number, label: string) => {
    const active = r.total ? stage === 14 : r.shown === stage;
    return _jsx(
      'button',
      {
        type: 'button',
        'aria-pressed': active,
        style: choose(active),
        onClick: () => edit({ set: [{ id, stage, cursor: 0.5 }], focus: [id] }),
        children: label,
      },
      stage,
    );
  };
  return _jsxs('div', {
    style: { marginTop: 8 },
    children: [
      !!count &&
        _jsxs('div', {
          style: row,
          children: [
            step(0, zh ? '交点' : 'Crossings'),
            r.sections.map((_, i) => step(i + 1, bandName(i, use))),
            step(14, zh ? '合计' : 'Totals'),
          ],
        }),
      m.f.part.kind === 'curve' &&
        (!m.g || m.g.part.kind === 'curve') &&
        _jsxs('details', {
          style: { marginTop: 5 },
          children: [
            _jsxs('summary', {
              style: { cursor: 'pointer', fontSize: 13, color: sub, lineHeight: 2.4 },
              children: [
                zh ? '改函数或边界' : 'Edit curves or limits',
                use ? ' · ' + m.f.part.id + '、' + (m.g?.part.id ?? '0') : '',
              ],
            }),
            _jsx(Functions, { m: m, p: p }, JSON.stringify([m.f.part.fn, m.g?.part.fn, r.auto, r.from, r.to])),
          ],
        }),
    ],
  });
}
