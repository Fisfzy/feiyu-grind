import type { Edge } from '@/core/model/lecture/chalk/circuit-net';
import { metric, ohmic, supply } from '@/core/model/lecture/chalk/circuit-net';
import type { ReactNode } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import type { DiagramProps } from './circuit-parts';
import { blue, Component, Ground, hot, ink, Joint, Label, line, Paper, paper, press, sub } from './circuit-parts';
import { spanOf } from './circuit-series';
/** An ordinary resistive feedback loop is folded into a single triangle, but only
 * after confirming the actual three terminals and each feedback connection. */
export function amplifier(d: DiagramProps, detail?: 'wiring' | 'pins'): ReactNode {
  const { s, hidden, zh } = d,
    { amp, edges, nodes, ground } = s.net;
  const input = edges.find(supply);
  if (
    !amp ||
    !input ||
    input.b !== ground ||
    amp.a === input.a ||
    nodes.some((t) => spanOf(t) > 46) ||
    edges.some((t) => spanOf(t.id) > 55 || (ohmic(t) && spanOf(metric(t.value, 'Ω', 7)) > 90))
  )
    return;
  const inverse = amp.plus === ground;
  if (!inverse && amp.plus !== input.a) return;
  const direct = amp.a === amp.minus;
  const connect = (p: Edge, a: string, b: string) => ohmic(p) && ((p.a === a && p.b === b) || (p.a === b && p.b === a));
  const feedback = edges.find((p) => connect(p, amp.a, amp.minus));
  const feed = edges.find((p) => connect(p, amp.minus, inverse ? input.a : ground));
  if (direct ? inverse || edges.length !== 2 : !feedback || !feed || feedback === feed || edges.length !== 4) return;
  const brighter = d.active === amp ? blue : ink;
  const focus = !hidden && d.active === amp;
  const pins = focus || detail === 'pins';
  const clipped = pins && s.amplifier?.rail !== 'linear';
  const minus = 126,
    plus = 179,
    center = (minus + plus) / 2;
  const nearX = 114,
    outX = 278,
    axisX = inverse ? 22 : 100;
  const inputY = inverse ? minus + 63 : plus + 49;
  const lift = inverse && d.narrow && detail === 'wiring' ? 32 : 0;
  return _jsxs(Paper, {
    width: 322,
    height: inverse ? (pins ? 266 : 238 - lift) : 296,
    title: zh ? '运放输入和反馈路径' : 'Op-amp input and feedback paths',
    children: [
      _jsx('path', {
        d: `M114 ${126 - lift}H157M114 ${126 - lift}V43H176M216 43H278V${152.5 - lift}H250M278 ${152.5 - lift}H306`,
      }),
      direct
        ? _jsx('path', { d: 'M176 43H216' })
        : _jsx(Component, { d: d, x: 196, y: 43, p: feedback!, flip: feedback!.a === amp.a }),
      _jsxs('g', {
        transform: lift ? 'translate(0 -' + lift + ')' : undefined,
        children: [
          inverse
            ? _jsxs(_Fragment, {
                children: [
                  _jsx('path', { d: 'M22 169V126H48M88 126H114M157 179H134V190' }),
                  _jsx(Ground, { x: 134, y: 190 }),
                ],
              })
            : _jsxs(_Fragment, {
                children: [
                  _jsx('path', { d: 'M100 208V179H157' }),
                  !direct &&
                    _jsxs(_Fragment, {
                      children: [
                        _jsx('path', { d: 'M22 126V130M22 126H48M88 126H114' }),
                        _jsx(Ground, { x: 22, y: 130 }),
                      ],
                    }),
                ],
              }),
          feed && _jsx(Component, { d: d, x: 68, y: 126, p: feed, flip: feed.a === amp.minus }),
          _jsx('path', { d: `M${axisX} ${inputY + 20}v10` }),
          _jsx(Ground, { x: axisX, y: inputY + 30 }),
          _jsx(Component, { d: d, x: axisX, y: inputY, vertical: true, place: 'right', p: input }),
          _jsxs('g', {
            ...press(d, amp),
            stroke: brighter,
            children: [
              _jsx('path', { d: 'M157 96L250 152.5 157 209Z', fill: paper, strokeWidth: 2.1 }),
              _jsx('path', { d: 'M160 188L238 154L160 204Z', fill: blue, opacity: 0.1, stroke: 'none' }),
              _jsx('path', { d: 'M166 126H176M166 179H176M171 174V184', strokeWidth: 2 }),
              _jsx(Label, { id: amp.id, text: '', x: 195, y: 152.5, color: brighter, bold: true }),
              Number.isFinite(amp.low) &&
                _jsx(Label, {
                  text: (zh ? '限幅 ' : 'Rails ') + metric(amp.low, 'V') + ' … ' + metric(amp.high, 'V'),
                  x: 220,
                  y: 220,
                  color: clipped ? hot : sub,
                  size: 13,
                }),
            ],
          }),
          !direct && _jsx(Joint, { x: nearX, y: minus, name: amp.minus, above: false }),
          !direct &&
            pins &&
            _jsxs('g', {
              children: [
                _jsx('path', { d: 'M111 120L92 87H50', stroke: clipped ? hot : blue, strokeDasharray: '3 3' }),
                _jsx(Label, {
                  text: 'V− = ' + metric(s.potential.get(amp.minus)!, 'V'),
                  x: 57,
                  y: 73,
                  color: clipped ? hot : blue,
                  size: 13.5,
                  bold: true,
                  mask: true,
                }),
              ],
            }),
          _jsx(Joint, { x: outX, y: center, name: amp.a, above: true }),
          _jsx(Label, { x: inverse ? 22 : 100, y: inverse ? 95 : 162, text: input.a, bold: true, mask: true }),
          focus &&
            _jsx(Label, {
              x: 270,
              y: center + 23,
              text: metric(s.branch.get(amp.id)!.v, 'V'),
              color: clipped ? hot : blue,
              bold: true,
            }),
          pins &&
            _jsxs('g', {
              children: [
                _jsx('path', { stroke: line, d: 'M170 237H306' }),
                _jsx(Label, {
                  x: 230,
                  y: 251,
                  color: clipped ? hot : blue,
                  size: 13.5,
                  text: clipped
                    ? zh
                      ? '限幅，V+ ≠ V−'
                      : 'Clipped · V+ ≠ V−'
                    : zh
                      ? '线性区，V+ = V−'
                      : 'Linear · V+ = V−',
                }),
              ],
            }),
        ],
      }),
    ],
  });
}
