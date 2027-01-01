import { instantaneous, mag, pair } from '@/core/model/lecture/chalk/phasor-complex';
import type { Group } from '@/core/model/lecture/chalk/phasor-group';
import { angleAt, type Edge, nominal, source } from '@/core/model/lecture/chalk/phasor-net';
import { nominalFact } from '@/core/model/lecture/chalk/phasor-report';
import type { ReactNode } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { arrow, blue, choose, color, hint, hot, ink, paper, row, type Shared, span, sub } from './phasor-ui';
function Label({
  x,
  y,
  text,
  tone = ink,
  bold = false,
}: {
  x: number;
  y: number;
  text: string;
  tone?: string;
  bold?: boolean;
}) {
  return _jsx('text', {
    x: x,
    y: y + 4.3,
    stroke: 'none',
    fill: tone,
    fontSize: bold ? 13.5 : 12.5,
    textAnchor: 'middle',
    fontWeight: bold ? 640 : 460,
    children: text,
  });
}
function joint(x: number, y: number, id?: string) {
  return _jsxs(
    'g',
    {
      children: [
        _jsx('circle', { cx: x, cy: y, r: '3', stroke: 'none', fill: ink }),
        id &&
          _jsxs(_Fragment, {
            children: [
              _jsx('rect', {
                x: x - span(id) / 2 - 3,
                y: y - 25,
                width: span(id) + 6,
                height: '17',
                rx: '2',
                fill: paper,
                stroke: 'none',
              }),
              _jsx(Label, { x: x, y: y - 17, text: id, tone: sub }),
            ],
          }),
      ],
    },
    x + ':' + y + ':' + id,
  );
}
function glyph(p: Edge, flip: boolean, tone: string) {
  const a = flip ? -1 : 1;
  switch (p.kind) {
    case 'resistor':
      return _jsxs(_Fragment, {
        children: [
          _jsx('rect', { x: '-19', y: '-7', width: '38', height: '14', fill: paper, rx: '.7' }),
          _jsx('path', { d: 'M-15 -3H15', opacity: '.24', strokeWidth: '1.3' }),
        ],
      });
    case 'inductor':
      return _jsx('path', {
        d: 'M-19 0a4.75 6.5 0 0 1 9.5 0a4.75 6.5 0 0 1 9.5 0a4.75 6.5 0 0 1 9.5 0a4.75 6.5 0 0 1 9.5 0',
      });
    case 'capacitor':
      return _jsxs(_Fragment, {
        children: [
          _jsx('path', { d: 'M-19 0H-4M4 0H19' }),
          _jsx('path', { d: 'M-4 -12v24M4 -12v24', strokeWidth: '2.6' }),
        ],
      });
    case 'switch':
      return _jsxs(_Fragment, {
        children: [
          _jsx('path', { d: p.closed ? 'M-19 0H19' : 'M-19 0L12 -13' }),
          [-19, 19].map((x) => _jsx('circle', { cx: x, cy: 0, r: '3', fill: paper }, x)),
        ],
      });
    case 'wire':
      return _jsx('path', { d: 'M-19 0H19' });
    default:
      return _jsxs(_Fragment, {
        children: [
          _jsx('path', { d: 'M-19 0H-15M15 0H19' }),
          _jsx('circle', { r: '15', fill: paper }),
          p.kind === 'current'
            ? _jsxs(_Fragment, {
                children: [_jsx('path', { d: `M${-a * 9} 0H${a * 9}` }), arrow(a * 9, 0, flip ? 180 : 0, tone, 8)],
              })
            : p.kind === 'source'
              ? _jsx('path', { d: 'M-10 0Q-5 -10 0 0T10 0' })
              : _jsx(Label, {
                  x: 0,
                  y: 0,
                  text: p.kind === 'port' ? 'Z' : p.kind === 'ammeter' ? 'A' : 'V',
                  tone: tone,
                  bold: true,
                }),
          (p.kind === 'source' || p.kind === 'port') &&
            _jsx('g', {
              transform: `scale(${a} 1)`,
              strokeWidth: '1.5',
              children: _jsx('path', { d: 'M-28 -14h8m-4 -4v8M20 -14h8' }),
            }),
        ],
      });
  }
}
function Element({ d, p, x, y, flip = false }: { d: Shared; p: Edge; x: number; y: number; flip?: boolean }) {
  const yes = d.active.id === p.id;
  const tone = yes ? (source(p) ? blue : color(p)) : ink;
  const value = nominal(p, d.zh);
  const v = !d.hidden && 'branch' in d.state ? d.state.branch.get(p.id) : undefined;
  const i = v ? instantaneous(v.i, angleAt(d.n)) * (flip ? -1 : 1) : 0;
  const size = Math.max(span(value) + 12, span(p.id) + 12, 70);
  return _jsxs('g', {
    ...choose(p, nominalFact(p, d.zh), d.select),
    transform: `translate(${x} ${y})`,
    stroke: tone,
    children: [
      _jsx('rect', {
        x: -size / 2,
        y: '-36',
        width: size,
        height: '72',
        rx: '7',
        fill: tone,
        fillOpacity: yes ? 0.055 : 0,
        stroke: 'none',
      }),
      glyph(p, flip, tone),
      _jsx(Label, { x: 0, y: -26, text: p.id, tone: tone, bold: true }),
      _jsx(Label, { x: 0, y: 26, text: value, tone: yes ? tone : sub }),
      yes && v && mag(v.i) > 0 && i !== 0 && arrow(i > 0 ? -25 : -34, 0, i > 0 ? 0 : 180, hot, 9),
    ],
  });
}
interface Box {
  g: Group;
  w: number;
  h: number;
  children: Box[];
}
function measure(g: Group, zh: boolean): Box {
  if (g.kind === 'one') {
    const w = Math.max(83, span(g.e.id) + 25, span(nominal(g.e, zh)) + 16);
    return { g, w, h: 80, children: [] };
  }
  const children = g.children.map((p) => measure(p, zh));
  const ws = children.map((p) => p.w),
    hs = children.map((p) => p.h);
  const add = (a: number, b: number) => a + b;
  const w = g.kind === 'series' ? ws.reduce(add, 0) : Math.max(...ws) + 24;
  const h = g.kind === 'series' ? Math.max(...hs) : hs.reduce(add, 0);
  return { g, w, h, children };
}
function Tree(
  props: Shared & {
    tree: Group;
  },
) {
  const { n, zh, w, tree } = props;
  const z = pair(zh),
    box = measure(tree, zh);
  const left = Math.max(15, span(n.high) / 2 + 6),
    right = Math.max(15, span(n.low) / 2 + 6);
  const width = Math.max(
    w,
    box.w + left + right,
    span(nominal(n.source, zh)) + left + right + 20,
    span(n.source.id) + left + right + 18,
  );
  const y = box.h / 2 + 4,
    bottom = box.h + 55,
    far = width - right,
    u = (left + far) / 2;
  const wires: string[] = [];
  const things: ReactNode[] = [];
  const marks: ReactNode[] = [];
  function branch(t: Box, x: number, y: number, width: number) {
    if (t.g.kind === 'one') {
      const p = t.g.e,
        c = x + width / 2;
      wires.push(`M${x} ${y}H${c - 19}M${c + 19} ${y}H${x + width}`);
      things.push(_jsx(Element, { d: props, p: p, x: c, y: y, flip: p.a !== t.g.a }, p.id));
      return;
    }
    if (t.g.kind === 'series') {
      let x0 = x;
      for (const [i, node] of t.children.entries()) {
        const part = (width * node.w) / t.w;
        if (i) marks.push(joint(x0, y, node.g.a));
        branch(node, x0, y, part);
        x0 += part;
      }
      return;
    }
    const l = x + 12,
      r = x + width - 12,
      top = y - t.h / 2 + t.children[0]!.h / 2,
      base = y + t.h / 2 - t.children.at(-1)!.h / 2;
    wires.push(`M${x} ${y}H${l}M${r} ${y}H${x + width}M${l} ${top}V${base}M${r} ${top}V${base}`);
    let row = y - t.h / 2;
    const dots = new Set([y]);
    for (const node of t.children) {
      const cy = row + node.h / 2;
      dots.add(cy);
      branch(node, l, cy, r - l);
      row += node.h;
    }
    for (const cy of dots) if (cy > top && cy < base) marks.push(joint(l, cy), joint(r, cy));
  }
  branch(box, left, y, far - left);
  wires.push(`M${left} ${y}V${bottom}H${u - 19}M${u + 19} ${bottom}H${far}V${y}`);
  return _jsxs('svg', {
    width: width,
    height: bottom + 40,
    role: 'group',
    'aria-label': z('交流电路，按端点连线', 'AC circuit connected by terminal names'),
    style: { display: 'block', fontFamily: 'inherit' },
    strokeWidth: '1.85',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
    stroke: ink,
    children: [
      _jsx('path', { d: wires.join('') }),
      joint(left, y, n.high),
      joint(far, y, n.low),
      marks,
      things,
      _jsx(Element, { d: props, p: n.source, x: u, y: bottom, flip: n.source.a !== n.high }),
    ],
  });
}
/** Non-series-parallel networks are laid out as labelled node rails; only a solid dot connects. */
function Rail(d: Shared) {
  const { n, zh, active } = d;
  const columns = n.nodes.map((name) => ({ name, w: Math.max(32, span(name) + 16) }));
  const rail = columns.reduce((a, b) => a + b.w, 0);
  const x = (s: string) =>
    columns
      .slice(
        0,
        columns.findIndex((t) => t.name === s),
      )
      .reduce((a, t) => a + t.w, 0) +
    columns.find((t) => t.name === s)!.w / 2;
  const side = Math.max(65, ...n.edges.map((p) => Math.max(span(p.id), span(nominal(p, zh))) / 2 + 12));
  const w = Math.max(d.w, rail + side * 2 + 28),
    center = (rail + w) / 2,
    far = w - 14;
  const h = 43 + n.edges.length * 94;
  function connection(id: string, y: number, r: number, on: boolean) {
    const c = on ? blue : ink;
    return _jsxs('g', {
      children: [
        _jsx('path', { d: `M${x(id)} ${y}H${r}`, stroke: paper, strokeWidth: '8' }),
        _jsx('path', { d: `M${x(id)} ${y}H${r}`, stroke: c }),
        _jsx('circle', { cx: x(id), cy: y, r: '3.7', fill: c, stroke: 'none' }),
      ],
    });
  }
  return _jsx(_Fragment, {
    children: _jsxs('svg', {
      width: w,
      height: h,
      style: { display: 'block', fontFamily: 'inherit' },
      fill: 'none',
      stroke: ink,
      strokeWidth: '1.8',
      strokeLinejoin: 'round',
      role: 'group',
      'aria-label': zh ? '节点与支路' : 'Node rails and branches',
      children: [
        columns.map((c) => {
          const v = [active.a, active.b].includes(c.name) ? blue : sub;
          return _jsxs(
            'g',
            {
              children: [
                _jsx(Label, { x: x(c.name), y: 14, text: c.name, tone: v, bold: true }),
                _jsx('path', { d: `M${x(c.name)} 30V${h - 8}`, stroke: v, opacity: v === blue ? 1 : 0.65 }),
              ],
            },
            c.name,
          );
        }),
        n.edges.map((p, j) => {
          const y = 71 + j * 94,
            on = p === active;
          return _jsxs(
            'g',
            {
              children: [
                connection(p.a, y, center - 19, on),
                connection(p.b, y + 41, far, on),
                _jsx('path', { d: `M${center + 19} ${y}H${far}V${y + 41}`, stroke: on ? blue : ink }),
                _jsx(Element, { d: d, p: p, x: center, y: y }),
              ],
            },
            p.id,
          );
        }),
      ],
    }),
  });
}
export function Diagram(d: Shared) {
  const { zh, n, hidden } = d,
    z = pair(zh);
  const sets = n.sources.filter((e) => e.kind !== 'port');
  const test = !hidden && 'output' in d.state ? d.state.test : undefined;
  const rms = sets.every((p) => !p.peak);
  const title = test
    ? z(`测阻抗 · 测试源 1 ${test}`, `Impedance test · 1 ${test}`)
    : sets.length === 0
      ? z('测试端口', 'Test port')
      : rms
        ? z('电源标的是有效值', 'Source marked in RMS')
        : z('源旁“峰”表示峰值', 'pk = peak');
  const names = sets
    .filter((p) => p.sine)
    .map((p) => p.id)
    .join(' / ');
  return _jsxs(_Fragment, {
    children: [
      _jsx('div', {
        style: { overflowX: 'auto' },
        children: n.tree ? _jsx(Tree, { ...d, tree: n.tree }) : _jsx(Rail, { ...d }),
      }),
      _jsxs('div', {
        style: { ...hint, ...row, justifyContent: 'space-between' },
        children: [
          _jsxs('span', { children: [title, names && ` · ${names} sin`] }),
          !n.tree
            ? _jsx('span', { children: z('实心点相连，跨线处不接', 'Only solid dots connect') })
            : !hidden &&
              'output' in d.state &&
              _jsxs('span', {
                children: [
                  _jsx('b', { style: { color: hot }, children: '\u25B8' }),
                  ' ',
                  z('此刻电流方向', 'Instantaneous current'),
                ],
              }),
        ],
      }),
    ],
  });
}
