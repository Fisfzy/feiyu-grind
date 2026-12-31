import { decimal } from '@/core/model/lecture/physics/registry';
import type { Params, Trace } from '@/core/model/lecture/physics/types';
import { spot } from '@/labs/native/shims';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(doc: Document, tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = doc.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}

export interface TracePlotOptions {
  p: Params;
  t: number;
  end: number;
  lines: readonly Trace[];
  zh: boolean;
  tick: string;
  compact: boolean;
  labelAt: (t: number) => string;
}

export function renderTracePlot(doc: Document, opts: TracePlotOptions): SVGSVGElement {
  const { p, zh, tick, compact, labelAt } = opts;
  const end = Math.max(opts.end, 1e-6);
  const t = Math.min(Math.max(0, opts.t), end);
  const lines = opts.lines;
  const w = compact ? 364 : 600;
  const l = compact ? 95 : 126;
  const r = w - 16;
  const X = (u: number): number => l + (u * (r - l)) / end;
  const height = lines.length === 1 ? 80 : 59;
  const base = lines.length * height;
  const samples = lines.map((row) => {
    const steps = row.steps ? Math.min(600, Math.max(1, Math.ceil(end))) : 168;
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const at = (i * end) / steps;
      return { at, value: row.read(p, at) };
    });
    const vs = points.map((v) => v.value).filter(Number.isFinite);
    return { points, lo: Math.min(0, ...vs), hi: Math.max(0, ...vs) };
  });
  const root = svgEl(doc, 'svg', {
    viewBox: `0 0 ${w} ${base + 24}`,
    class: 'dt2-lab-traces dsh-grind-lab-traces',
    'data-traces': '',
    role: 'img',
    'aria-label': zh ? '同一时刻，各行纵轴单位不同' : 'Same time, separate vertical scales',
    'font-size': compact ? 13.7 : 15,
    fill: 'var(--lab-ink)',
  });
  root.appendChild(svgEl(doc, 'path', { d: `M${X(t)} 3V${base}`, stroke: 'var(--lab-muted)', 'stroke-width': 1.1, 'stroke-dasharray': '3 3' }));
  lines.forEach((row, i) => {
    const color = `var(--lab-${row.tone})`;
    const name = zh ? row.label : row.en;
    const { points } = samples[i]!;
    const related = samples.filter((_, j) => lines[j]?.unit === row.unit);
    const lo = Math.min(...related.map((s) => s.lo));
    const hi = Math.max(...related.map((s) => s.hi));
    const value = row.read(p, t);
    const bottom = i * height + height - 9;
    const Y = (v: number): number => bottom - ((height - 18) * (v - lo)) / (hi - lo || 1);
    const path = [...points.filter((v) => v.at < t), { at: t, value }]
      .map(({ at, value: v }, j) => (j === 0 ? `M${l} ${Y(v)}` : row.steps ? `H${X(at)}V${Y(v)}` : `L${X(at)} ${Y(v)}`))
      .join('');
    const n = `${decimal(value, row.digits)} ${row.unit}`.trim();
    const word = `${tick} · ${name} ${n}`;
    const group = svgEl(doc, 'g', { 'data-trace': row.key });
    const label = svgEl(doc, 'g', { transform: `translate(3 ${bottom - height / 2 + 5})`, ...spot('lab-line-' + row.key, word) });
    const textName = svgEl(doc, 'text', { fill: color });
    textName.textContent = name;
    const textVal = svgEl(doc, 'text', { y: 18, 'font-weight': 550 });
    textVal.textContent = n;
    label.append(textName, textVal);
    const grid = svgEl(doc, 'path', { d: `M${l} ${Y(0)}H${r}M${l} ${bottom}v-${height - 18}`, stroke: 'var(--lab-muted)', opacity: 0.46, fill: 'none' });
    const zero = svgEl(doc, 'text', { x: l - 4, y: Y(0) + 4, 'font-size': 11, 'text-anchor': 'end', fill: 'var(--lab-muted)' });
    zero.textContent = '0';
    const line = svgEl(doc, 'path', { d: path, stroke: color, fill: 'none', 'stroke-width': 2.3, ...spot('lab-wire-' + row.key, word, 'line') });
    const marker = svgEl(doc, 'g', { transform: `translate(${X(t)} ${Y(value)})`, stroke: 'var(--lab-paper)', 'stroke-width': 1.7, fill: color, ...spot('lab-current-' + row.key, word) });
    marker.appendChild(i === 1
      ? svgEl(doc, 'rect', { x: -5, y: -5, width: 10, height: 10 })
      : i === 2 ? svgEl(doc, 'path', { d: 'M0 -7L7 5H-7Z' }) : svgEl(doc, 'circle', { r: 5.4 }));
    group.append(label, grid, zero, line, marker);
    root.appendChild(group);
  });
  if (t > 0 && t < end) {
    const tickNode = svgEl(doc, 'text', { x: 3, y: base + 16, fill: 'var(--lab-muted)' });
    tickNode.textContent = tick;
    root.appendChild(tickNode);
  }
  const zeroLabel = svgEl(doc, 'text', { x: l, y: base + 16, fill: 'var(--lab-muted)' });
  zeroLabel.textContent = '0';
  const endLabel = svgEl(doc, 'text', { x: r, y: base + 16, 'text-anchor': 'end', fill: 'var(--lab-muted)' });
  endLabel.textContent = labelAt(end);
  root.append(zeroLabel, endLabel);
  return root;
}
