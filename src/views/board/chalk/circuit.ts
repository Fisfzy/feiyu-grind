import { metric, ohmic, supply } from '@/core/model/lecture/chalk/circuit-net';
import { flowing, junction, nodeFlow, outcome, selected } from '@/core/model/lecture/chalk/circuit-report';
import { solve } from '@/core/model/lecture/chalk/circuit-solve';
import { symbol } from '@/core/model/lecture/chalk/readable';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import type { ReactNode } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { amplifier } from './circuit-amplifier';
import { Edit } from './circuit-edit';
import { ladder } from './circuit-ladder';
import type { DiagramProps } from './circuit-parts';
import { blue, ink, line, shown, sub } from './circuit-parts';
import { Prediction } from './circuit-predict';
import { rails } from './circuit-rails';
import { Trace } from './circuit-scope';
import { commonNode, standard, wheatstone } from './circuit-series';
import { singleSupply, splitLoad } from './current-change';
function reading(d: DiagramProps) {
  const { zh, active: p, s } = d,
    { v, i } = s.branch.get(p.id)!;
  if (p.kind === 'opamp')
    return `V+ = ${metric(s.potential.get(p.plus)!, 'V')}   ·   V− = ${metric(s.potential.get(p.minus)!, 'V')}`;
  if (p.kind === 'capacitor') return `U = ${metric(v, 'V')}   ·   i = ${metric(i, 'A')}`;
  if (ohmic(p)) {
    if (p.find === 'power') return `P = ${metric(v * i, 'W')}   ·   U = ${metric(v, 'V')}`;
    return `ΔV = ${metric(v, 'V')}   ·   ${flowing(s, p, zh ? '地' : 'GND')}`;
  }
  if (p.kind === 'ammeter' || p.kind === 'voltmeter') return p.kind === 'ammeter' ? metric(i, 'A') : metric(v, 'V');
  if (p === s.net.target) {
    const label = outcome(s, zh);
    return label.startsWith(p.id + ' ') ? label.slice(p.id.length + 1) : label;
  }
  return supply(p)
    ? (zh ? '输出 ' : 'Output ') + metric(-i, 'A')
    : `${metric(v, 'V')}   ·   ${flowing(s, p, zh ? '地' : 'GND')}`;
}
function Nodes({ d }: { d: DiagramProps }) {
  const { s, zh, active } = d;
  const n = junction(s);
  const nodes = [active.a, active.b, ...(n ? [n] : [])].filter((x, i, a) => a.indexOf(x) === i);
  return _jsxs('details', {
    style: { marginTop: 4, fontSize: 14, color: sub },
    children: [
      _jsx('summary', {
        style: { cursor: 'pointer', paddingBlock: 7 },
        children: zh ? '端点电位和电流方向' : 'Pin voltages and current directions',
      }),
      _jsxs('div', { children: [zh ? '电位以 ' : 'Reference ', s.net.ground, ' = 0 V'] }),
      nodes.map((x) => {
        const incoming = nodeFlow(s, x).filter((a) => a.incoming !== 0);
        return _jsxs(
          'div',
          {
            style: { paddingBlock: 5 },
            children: [
              _jsxs('strong', { style: { color: ink }, children: [x, ' \u00B7 ', metric(s.potential.get(x)!, 'V')] }),
              _jsx('div', {
                style: { display: 'flex', gap: '4px 15px', flexWrap: 'wrap' },
                children: incoming.map((a) =>
                  _jsxs(
                    'span',
                    {
                      children: [a.id, a.incoming > 0 ? ' → ' : ' ← ', x, '\u3000', metric(Math.abs(a.incoming), 'A')],
                    },
                    a.id,
                  ),
                ),
              }),
            ],
          },
          x,
        );
      }),
    ],
  });
}
export function View(
  props: ChalkViewProps & {
    afterReading?: ReactNode;
  },
) {
  const { scene, zh, narrow, edit, pick, guess } = props;
  const detail = props.detail === 'reading' ? undefined : props.detail;
  const hidden = props.hidden || !!detail;
  const s = solve(scene);
  const active = selected(s, scene);
  const total = !hidden && ohmic(active) && scene.focus?.length === 2 ? singleSupply(s) : undefined;
  function select(id: string) {
    const p = s.net.edges.find((x) => x.id === id)!;
    if (!edit) pick?.(id);
    else if (p.kind === 'switch') edit({ focus: [id], set: [{ id, closed: !p.closed }] });
    else edit({ focus: [id] });
  }
  const fork = props.preview === 'total' || (!hidden && (scene.focus?.length ?? 0) > 2) ? splitLoad(s) : undefined;
  const reveal = fork && !hidden && fork.src === active && fork.branches.every((id) => scene.focus?.includes(id));
  const d: DiagramProps = {
    s,
    active,
    zh,
    narrow,
    hidden,
    branches: reveal ? fork?.branches : undefined,
    compact:
      !!props.afterReading ||
      !!fork ||
      props.preview === 'split' ||
      (narrow && hidden && s.net.edges.some((e) => e.kind === 'voltmeter' || e.kind === 'ammeter')),
    select: !hidden && (edit || pick) ? select : undefined,
  };
  const loop = s.net.amp ? amplifier(d, detail) : undefined;
  const picture = s.net.amp
    ? (loop ?? rails(d))
    : (standard(d) ?? commonNode(d) ?? wheatstone(d) ?? ladder(d) ?? rails(d));
  const linked = (s.net.cap || s.net.amp) && !hidden && props.detail !== 'reading';
  const wide = linked && !narrow;
  const under = !!s.net.cap && linked && narrow;
  return _jsxs('div', {
    style: { color: ink, fontSize: 14, lineHeight: 1.53, fontVariantNumeric: 'tabular-nums', minWidth: 0 },
    children: [
      _jsxs('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: wide ? 'repeat(auto-fit, minmax(min(100%,320px), 1fr))' : 'minmax(0,1fr)',
          gap: wide ? 14 : 0,
          alignItems: 'center',
        },
        children: [
          loop && narrow && detail === 'wiring'
            ? _jsx('div', { style: { width: 'min(100%,310px)', margin: '0 auto' }, children: picture })
            : picture,
          linked && !under && _jsx(Trace, { d: d, scene: scene, edit: edit, guess: guess }),
        ],
      }),
      !props.detail && (!hidden || !!scene.guess) && _jsx(Prediction, { d: d, props: props }),
      fork &&
        props.preview === 'total' &&
        hidden &&
        _jsxs('div', {
          style: { textAlign: 'center', color: ink },
          'data-given-total': '',
          children: [zh ? '到岔口前 ' : 'Before the split ', metric(fork.total, 'A')],
        }),
      reveal &&
        fork &&
        _jsxs('div', {
          style: { textAlign: 'center', paddingTop: 5 },
          'data-split-readings': '',
          children: [
            _jsx('b', { style: { color: blue }, children: metric(fork.total, 'A') }),
            ' = ',
            fork.branches.map((id, i) => {
              const value = metric(Math.abs(s.branch.get(id)!.i), 'A');
              return _jsxs(
                'span',
                {
                  'data-chalk-id': id,
                  style: { display: 'inline-block', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
                  children: [i > 0 ? ' + ' : '', id.length + value.length > 10 ? id + ' ' : '', value],
                },
                id,
              );
            }),
          ],
        }),
      !reveal &&
        !hidden &&
        (!loop || active.kind !== 'opamp') &&
        _jsxs('div', {
          style: {
            borderTop: '1px solid ' + line,
            paddingTop: 7,
            display: 'flex',
            alignItems: 'baseline',
            gap: '2px 10px',
            flexWrap: 'wrap',
            justifyContent: 'center',
            overflowWrap: 'anywhere',
          },
          children: [
            _jsxs('strong', {
              style: { color: blue },
              children: [symbol(shown(s, active))[0], _jsx('sub', { children: symbol(shown(s, active))[1] })],
            }),
            _jsx('span', { children: reading(d) }),
            total &&
              scene.focus?.includes(total.id) &&
              _jsxs('span', {
                'data-chalk-id': total.id,
                children: [zh ? '干路 ' : 'Total ', metric(-s.branch.get(total.id)!.i, 'A')],
              }),
          ],
        }),
      under && _jsx(Trace, { d: d, scene: scene, edit: edit, guess: guess }),
      props.afterReading,
      !hidden &&
        edit &&
        _jsxs(_Fragment, { children: [_jsx(Edit, { d: d, props: props }, active.id), _jsx(Nodes, { d: d })] }),
    ],
  });
}
