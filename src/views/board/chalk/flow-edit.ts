import { reroute, simple, splitLast, transferPatch } from '@/core/model/lecture/chalk/flow-change';
import type { Batch } from '@/core/model/lecture/chalk/flow-input';
import { edgeKey, symptom } from '@/core/model/lecture/chalk/flow-input';
import { batchName } from '@/core/model/lecture/chalk/flow-report';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import type { Props } from './flow-shared';
interface FieldProps {
  name: string;
  unit?: string;
  value: number;
  change: (n: number) => void;
  zh: boolean;
  whole?: boolean;
  zero?: boolean;
  max?: number;
}
function Field({ name, unit, value, change, whole, zero, max = 1e12, zh }: FieldProps) {
  const [draft, text] = useState<string>();
  const valid = (n: number) =>
    Number.isFinite(n) && (zero ? n >= 0 : n > 0) && n <= max && (!whole || Number.isInteger(n));
  const ok = draft === undefined || (/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(draft) && valid(Number(draft)));
  const shift = (s: number) =>
    Number((value + s * (whole ? 1 : 10 ** Math.min(0, Math.floor(Math.log10(value || 1))))).toPrecision(12));
  function submit(n: number) {
    if (valid(n)) {
      text(undefined);
      if (value !== n) change(n);
    }
  }
  function commit() {
    if (draft !== undefined && ok) submit(Number(draft));
  }
  return _jsxs('span', {
    className: 'fl-field',
    children: [
      _jsxs('span', { children: [name, unit ? ' · ' + unit : ''] }),
      _jsxs('span', {
        className: 'fl-line-input',
        children: [
          _jsx('button', {
            type: 'button',
            disabled: !valid(shift(-1)),
            onClick: () => submit(shift(-1)),
            'aria-label': name + (zh ? ' 减少' : ' decrease'),
            children: '\u2212',
          }),
          _jsx('input', {
            type: 'text',
            inputMode: whole ? 'numeric' : 'decimal',
            value: draft ?? value,
            'aria-label': name,
            'aria-invalid': !ok,
            onChange: (e) => text(e.currentTarget.value),
            onFocus: (e) => e.currentTarget.select(),
            onBlur: commit,
            onKeyDown: (e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation();
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                e.stopPropagation();
                submit(shift(e.key === 'ArrowDown' ? -1 : 1));
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              }
              if (e.key === 'Escape') {
                e.stopPropagation();
                text(undefined);
              }
            },
          }),
          _jsx('button', {
            type: 'button',
            disabled: !valid(shift(1)),
            onClick: () => submit(shift(1)),
            'aria-label': name + (zh ? ' 增加' : ' increase'),
            children: '+',
          }),
        ],
      }),
      !ok &&
        _jsxs('small', {
          role: 'status',
          children: [(zero ? '≥ 0' : '> 0') + ' · ≤ ' + max, whole ? (zh ? ' · 整数' : ' · integer') : ''],
        }),
    ],
  });
}
function LoadEdit({ p, g }: { p: Props; g: Batch }) {
  const { zh, apply } = p;
  const [times, setTimes] = useState<string>();
  return _jsxs(_Fragment, {
    children: [
      g.bits !== undefined &&
        _jsx(Field, {
          name: zh ? '每包长度' : 'Packet size',
          unit: g.bytes === undefined ? 'bit' : 'B',
          value: g.bytes ?? g.bits,
          whole: true,
          zh: zh,
          change: (n) => apply(simple(g.id, g.bytes === undefined ? { bits: n } : { bytes: n })),
        }),
      g.times
        ? _jsxs('label', {
            className: 'fl-array',
            children: [
              (zh ? '到达时刻' : 'Arrivals') + ' · ' + g.unit,
              _jsx('input', {
                type: 'text',
                value: times ?? g.times.join(', '),
                onChange: (e) => setTimes(e.currentTarget.value),
                onKeyDown: (e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                },
                onBlur: () => {
                  if (times === undefined) return;
                  const arrivals = times
                    .split(/[,，、\s]+/)
                    .filter((t) => !!t)
                    .map(Number);
                  apply(simple(g.id, { arrivals, count: arrivals.length }));
                  setTimes(undefined);
                },
              }),
            ],
          })
        : _jsxs(_Fragment, {
            children: [
              _jsx(Field, {
                name: p.a.network ? (zh ? '包数' : 'Packets') : zh ? '件数' : 'Items',
                value: g.count,
                whole: true,
                max: 128,
                zh: zh,
                change: (n) => apply(simple(g.id, { count: n })),
              }),
              _jsx(Field, {
                name: zh ? '到达间隔' : 'Arrival gap',
                value: g.interval,
                unit: g.unit,
                zero: true,
                zh: zh,
                change: (interval) => apply(simple(g.id, { interval })),
              }),
              _jsx(Field, {
                name: zh ? '首件到达' : 'First arrival',
                value: g.start,
                unit: g.unit,
                zero: true,
                zh: zh,
                change: (start) => apply(simple(g.id, { start })),
              }),
            ],
          }),
      g.cycle !== undefined &&
        _jsx(Field, {
          name: zh ? '时钟周期' : 'Clock period',
          value: p.a.timer.value(p.a.cycle!, g.unit),
          unit: g.unit,
          zh: zh,
          change: (clock) => apply(simple(g.id, { clock })),
        }),
    ],
  });
}
function RouteEdit({ p, g, report }: { p: Props; g: Batch; report: (msg: string) => void }) {
  const { a, zh, apply } = p;
  const [cursor, select] = useState(Math.max(0, g.route.indexOf(p.station)));
  const [candidate, choose] = useState(a.stations[0]!.id);
  const [label, setLabel] = useState(''),
    [time, setTime] = useState('');
  const step = Math.min(cursor, g.route.length - 1);
  const source = a.indexed.get(g.route[step]!)!,
    next = g.route[step + 1];
  const transfer = next ? a.links.get(edgeKey(source.id, next)) : undefined;
  const skip = g.route.filter((_, i) => i !== step);
  const changing = (route: string[]) => apply(reroute(a, g.id, route));
  const insert = (id: string) => [...g.route.slice(0, step + 1), id, ...g.route.slice(step + 1)];
  function add() {
    let id = 'extra';
    while (p.scene.parts.some((x) => x.id === id)) id += '_';
    apply({
      ...reroute(a, g.id, insert(id)),
      add: [{ kind: 'station', id, name: label.trim(), service: Number(time), unit: a.unit }],
    });
  }
  return _jsxs('div', {
    className: 'fl-route-editor',
    children: [
      _jsx('span', { children: zh ? '点选经过的站' : 'Choose a stop' }),
      _jsx('div', {
        children: g.route.map((id, i) =>
          _jsxs(
            'span',
            {
              children: [
                i ? '→ ' : '',
                _jsx('button', {
                  type: 'button',
                  'aria-pressed': i === step,
                  onClick: () => select(i),
                  children: a.indexed.get(id)!.name,
                }),
              ],
            },
            i,
          ),
        ),
      }),
      _jsxs('div', {
        children: [
          _jsx('select', {
            value: candidate,
            'aria-label': zh ? '目标站' : 'Target stop',
            onChange: (e) => choose(e.currentTarget.value),
            children: a.stations.map((s) => _jsx('option', { value: s.id, children: s.name }, s.id)),
          }),
          _jsx('button', {
            type: 'button',
            disabled: candidate === source.id,
            onClick: () => changing(g.route.map((s, i) => (i === step ? candidate : s))),
            children: zh ? '换到这站' : 'Replace',
          }),
          _jsx('button', {
            type: 'button',
            onClick: () => changing(insert(candidate)),
            children: zh ? '接在后面' : 'Insert after',
          }),
          _jsx('button', {
            type: 'button',
            disabled: !skip.length,
            onClick: () => changing(skip),
            children: zh ? '跳过' : 'Skip',
          }),
        ],
      }),
      g.count > 1 &&
        g.order === a.batches.length - 1 &&
        !a.cycle &&
        skip.length > 0 &&
        _jsx('button', {
          type: 'button',
          className: 'fl-btn',
          onClick: () => {
            try {
              apply(splitLast(a, p.scene, g.id, skip));
            } catch (err) {
              report(symptom(err));
            }
          },
          children: zh ? '只让最后一件跳过 ' + source.name : 'Only the final item skips ' + source.name,
        }),
      next &&
        !source.transit.n &&
        !a.cycle &&
        _jsx(Field, {
          name: source.name + ' → ' + a.indexed.get(next)!.name + (zh ? ' 转运' : ' transfer'),
          value: transfer?.delay ?? 0,
          unit: transfer?.unit ?? a.unit,
          zh: zh,
          zero: true,
          change: (n) => apply(transferPatch(a, source.id, next, n)),
        }),
      !a.cycle &&
        _jsxs('details', {
          children: [
            _jsx('summary', { children: zh ? '在后面加新工位' : 'Insert a new processing station' }),
            _jsx('input', {
              type: 'text',
              'aria-label': zh ? '新工位名称' : 'New station name',
              placeholder: zh ? '新工位名称' : 'Name',
              maxLength: 40,
              value: label,
              onChange: (e) => setLabel(e.currentTarget.value),
            }),
            _jsx('input', {
              type: 'text',
              inputMode: 'decimal',
              'aria-label': zh ? '新工位处理时间' : 'New processing time',
              placeholder: (zh ? '工时' : 'Time') + ' · ' + a.unit,
              value: time,
              onChange: (e) => setTime(e.currentTarget.value),
            }),
            _jsx('button', {
              type: 'button',
              disabled: !label.trim() || !(Number(time) > 0),
              onClick: add,
              children: zh ? '加入' : 'Add',
            }),
          ],
        }),
      _jsx('small', {
        children: zh
          ? '新连接不另加转运时间，原站的出站延时仍保留。'
          : 'New connections add no transfer delay. Existing station delays are retained.',
      }),
    ],
  });
}
export function Editor({
  p,
  tab,
  changeTab,
  report,
}: {
  p: Props;
  tab: number;
  changeTab: (n: number) => void;
  report: (msg: string) => void;
}) {
  const { a, zh, station, batch, apply, setStation, setBatch } = p;
  const s = a.indexed.get(station)!,
    g = a.batches.find((x) => x.id === batch)!;
  const tabs = zh ? ['工位', '批次', '路线'] : ['Stations', 'Batches', 'Routes'];
  const stage = tab === 0,
    options = stage ? a.stations : a.batches;
  return _jsxs('div', {
    className: 'fl-editor',
    onInput: () => report(''),
    children: [
      _jsxs('div', {
        children: [
          tabs.map((label, i) =>
            _jsx(
              'button',
              { type: 'button', 'aria-pressed': tab === i, onClick: () => changeTab(i), children: label },
              label,
            ),
          ),
          (stage || options.length > 1) &&
            _jsx('select', {
              'aria-label': stage ? (zh ? '选择工位' : 'Select station') : zh ? '选择批次' : 'Select batch',
              value: stage ? s.id : g.id,
              onChange: (e) => (stage ? setStation(e.currentTarget.value) : setBatch(e.currentTarget.value)),
              children: options.map((x) =>
                _jsx('option', { value: x.id, children: 'count' in x ? batchName(x, zh) : x.name }, x.id),
              ),
            }),
        ],
      }),
      _jsx(
        'div',
        {
          children: stage
            ? _jsxs(_Fragment, {
                children: [
                  s.rate !== undefined
                    ? _jsx(Field, {
                        name: zh ? '速率' : 'Bit rate',
                        unit: 'Mb/s',
                        value: s.rate,
                        zh: zh,
                        change: (rate) => apply(simple(s.id, { rate })),
                      })
                    : _jsx(Field, {
                        name: zh ? '每件用时' : 'Service',
                        unit: s.unit,
                        value: s.service!,
                        zh: zh,
                        change: (service) => apply(simple(s.id, { service })),
                      }),
                  !a.cycle &&
                    s.rate === undefined &&
                    _jsx(Field, {
                      name: zh ? '并行数' : 'Servers',
                      whole: true,
                      value: s.capacity,
                      max: 12,
                      zh: zh,
                      change: (capacity) => apply(simple(s.id, { capacity })),
                    }),
                  s.distance !== undefined
                    ? _jsxs(_Fragment, {
                        children: [
                          _jsx(Field, {
                            name: zh ? '距离' : 'Distance',
                            unit: 'm',
                            value: s.distance,
                            zh: zh,
                            zero: true,
                            change: (distance) => apply(simple(s.id, { distance })),
                          }),
                          _jsx(Field, {
                            name: zh ? '传播速度' : 'Speed',
                            unit: 'm/s',
                            value: s.speed!,
                            zh: zh,
                            change: (speed) => apply(simple(s.id, { speed })),
                          }),
                        ],
                      })
                    : s.delay !== undefined &&
                      _jsx(Field, {
                        name: s.rate ? (zh ? '传播时延' : 'Propagation') : zh ? '出站延时' : 'Exit delay',
                        zero: true,
                        unit: s.unit,
                        value: s.delay,
                        zh: zh,
                        change: (delay) => apply(simple(s.id, { delay })),
                      }),
                ],
              })
            : tab === 1
              ? _jsx(LoadEdit, { p: p, g: g })
              : _jsx(RouteEdit, { p: p, g: g, report: report }),
        },
        (stage ? s.id : g.id) + tab,
      ),
    ],
  });
}
export const editStyle = `
.dsh-grind-root .dt2-flow .fl-editor{border-top:1px solid var(--fl-line);padding:9px 0 4px;margin-top:9px;font-size:13px}
.dsh-grind-root .dt2-flow .fl-editor>div,.dsh-grind-root .dt2-flow .fl-route-editor,.dsh-grind-root .dt2-flow .fl-route-editor>div{display:flex;align-items:center;justify-content:center;
 flex-wrap:wrap;gap:6px 10px;min-width:0;margin:0 0 6px}
.dsh-grind-root .dt2-flow .fl-editor>div:first-child{gap:3px}
.dsh-grind-root .dt2-flow .fl-editor button{color:var(--fl-blue)}
.dsh-grind-root .dt2-flow .fl-editor input,.dsh-grind-root .dt2-flow .fl-editor select{padding:4px;min-height:33px;border-radius:6px;background:var(--fl-paper);border:1px solid var(--fl-line)}
.dsh-grind-root .dt2-flow .fl-editor select{max-width:125px}
.dsh-grind-root .dt2-flow .fl-field{display:grid;gap:3px;text-align:center;font-size:13px;color:var(--fl-dim)}
.dsh-grind-root .dt2-flow .fl-line-input{display:inline-grid;grid-template-columns:35px 70px 35px;
 align-items:center;background:var(--fl-wash);border-radius:7px;max-width:100%}
.dsh-grind-root .dt2-flow .fl-line-input input{text-align:center;font-size:14px;color:var(--fl-ink)}
.dsh-grind-root .dt2-flow .fl-line-input button{font-size:18px;color:var(--fl-blue)}
.dsh-grind-root .dt2-flow .fl-route-editor{display:flex;flex-direction:column;max-width:100%;font-size:13px}
.dsh-grind-root .dt2-flow .fl-route-editor details{text-align:center}
.dsh-grind-root .dt2-flow .fl-route-editor summary{cursor:pointer;color:var(--fl-blue);padding:5px}
.dsh-grind-root .dt2-flow .fl-route-editor input{width:115px;margin:2px}
.dsh-grind-root .dt2-flow .fl-editor input[aria-invalid=true]{border-color:var(--fl-hot)}
.dsh-grind-root .dt2-flow .fl-array{display:flex;flex-direction:column;text-align:center;font-size:13px}
`;
