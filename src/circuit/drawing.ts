import { drawnOnly, litLeads, pinsOf } from '@/core/model/circuit/drawn';
import type { Circuit, Part } from '@/core/model/circuit/plan';
import { between, layout, meter, num, partName, pin } from '@/core/model/circuit/plan';
import type { Solved } from '@/core/model/circuit/solve';
import { namesOnFigure } from '@/core/model/lecture/quantity-names';
import { labelSpans } from '@/labs/native/label';
import { spot } from '@/labs/native/shims';
import { ensureSvgEnvironment } from '@/labs/runtime/svg-env';

import type { Glyph, Note } from './paper';
import { gridPoint, label, page, point, route } from './paper';
import { attachPress, svg } from './svg';
import { endMark, GAP, threePin, twoPin } from './symbols';

export interface DrawingProps {
  circuit: Circuit;
  result?: Solved | undefined;
  emphasis?: readonly string[] | undefined;
  /** Highlight the connecting wires in the given order. */
  along?: boolean;
  pins?: readonly string[] | undefined;
  paths?: boolean | undefined;
  running?: boolean | undefined;
  select?: ((id: string) => void) | undefined;
  inspect?: ((at: string) => void) | undefined;
  watch?: string | undefined;
  wire?: ((index: number) => void) | undefined;
  connect?: ((p: string, q?: string) => void) | undefined;
  anchor?: string | undefined;
}

let drawingSeq = 1;

function details(p: Part, zh: boolean, s: Solved | undefined, drawn: boolean): string {
  const value = p.note ?? (drawn && p.kind === 'resistor' && p.value === undefined ? '' : label(p));
  const state = p.kind !== 'switch' ? '' : p.closed === undefined ? (zh ? '状态未知' : 'state hidden') : p.closed ? (zh ? '闭合' : 'closed') : (zh ? '断开' : 'open');
  const reading = s?.part[p.id];
  const poles = p.kind === 'source' || meter(p) ? `+ ${p.a} − ${p.b}` : pinsOf(p).join('–');
  const q = [p.id, partName(p, zh), value, state, poles];
  if (reading) {
    if (p.kind !== 'voltmeter') q.push(`${num(p.kind === 'source' ? -reading.amps : reading.amps)} A`);
    if (p.kind !== 'ammeter' && p.kind !== 'source') q.push(`${num(reading.volts)} V`);
  }
  return q.filter(Boolean).join(' · ');
}

function symbol(doc: Document, item: Glyph, pattern: string, lit: boolean): SVGElement[] {
  const { part: p, angle } = item;
  const circle = (): SVGCircleElement => svg(doc, 'circle', { r: 19, fill: 'var(--dc-paper)' });
  const plus = (): SVGGElement => svg(doc, 'g', { 'stroke-width': 2, 'stroke-linecap': 'round' }, [
    svg(doc, 'path', { d: 'M-28 -15h10m-5 -5v10' }),
    svg(doc, 'path', { d: 'M18 -15h10', transform: `rotate(${-angle} 23 -15)` }),
  ]);
  switch (p.kind) {
    case 'source': return [
      svg(doc, 'path', { d: 'M-23 0H-5M5 0H23M-5 -20V20M5 -10V10', 'stroke-width': 3 }),
      plus(),
    ];
    case 'resistor': return [
      svg(doc, 'rect', { x: -24, y: -10, rx: 1, width: 48, height: 20, fill: 'var(--dc-paper)' }),
      svg(doc, 'path', { d: 'M-22 3h44v5h-44Z', stroke: 'none', fill: pattern }),
    ];
    case 'lamp': return [
      circle(),
      ...(lit ? [svg(doc, 'circle', { r: 16, fill: 'var(--dc-light)', stroke: 'none' })] : []),
      svg(doc, 'path', { d: 'M-13 -13L13 13M13 -13L-13 13' }),
    ];
    case 'switch': return [
      svg(doc, 'circle', { cx: -19, r: 3.4, fill: 'var(--dc-paper)' }),
      svg(doc, 'circle', { cx: 19, r: 3.4, fill: 'var(--dc-paper)' }),
      p.closed === undefined
        ? svg(doc, 'text', { stroke: 'none', fill: 'currentColor', 'text-anchor': 'middle', 'font-size': 21, transform: `rotate(${-angle})`, y: 7 }, ['?'])
        : svg(doc, 'path', { d: p.closed ? 'M-17 0H16' : 'M-17 -1L12 -20', 'stroke-width': 3.4 }),
    ];
    case 'ammeter':
    case 'voltmeter': return [
      circle(),
      plus(),
      svg(doc, 'text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 650, fill: 'currentColor', stroke: 'none', y: 7, transform: `rotate(${-angle})` }, [p.kind === 'ammeter' ? 'A' : 'V']),
    ];
    default: return twoPin(doc, p.kind, angle);
  }
}

function caption(doc: Document, note: Note, paint: string, id: string, drawn: boolean): SVGGElement {
  const { x, y, size, sub, gap, lines, fit } = note;
  const tall = size + gap + (lines.length - 1) * sub;
  const group = svg(doc, 'g', { 'data-dc-label': id, 'aria-hidden': 'true', fill: paint, 'text-anchor': 'middle', stroke: 'none' });
  lines.forEach((txt, i) => {
    const attrs: Record<string, string | number> = {
      'font-size': i ? sub : size,
      'font-weight': i ? 520 : 650,
      x,
      y: y - tall / 2 + (i ? size + gap + (i - 1) * sub + sub * 0.84 : size * 0.84),
    };
    if (fit && i === lines.length - 1) {
      (attrs).textLength = fit;
      (attrs).lengthAdjust = 'spacingAndGlyphs';
    }
    const name = i === 0 && txt.length > 1 && /^(?:[A-Za-z]{1,5}\d{0,2}|r[πβ])$/.test(txt)
      ? `${txt[0]}_(${txt.slice(1)})` : namesOnFigure(txt, true);
    const spans = drawn ? labelSpans(name) : undefined;
    group.appendChild(svg(doc, 'text', attrs, spans?.map(({ text, dy, fontSize }) =>
      svg(doc, 'tspan', { dy, 'font-size': fontSize }, [text])) ?? [txt]));
  });
  return group;
}

/** Builds a native SVG DC circuit drawing; attach under a container with an AbortSignal for cleanup. */
export function renderDrawing(doc: Document, props: DrawingProps, signal: AbortSignal, locale: 'zh' | 'en' = 'zh'): SVGElement | HTMLElement {
  const { circuit: d } = props;
  const drawn = drawnOnly(d);
  const s = drawn ? undefined : props.result;
  ensureSvgEnvironment();
  const zh = locale === 'zh';
  const tag = `dc${drawingSeq++}`;
  const g = s?.graph ?? layout(d);
  if (!g.ok) {
    const alert = doc.createElement('span');
    alert.setAttribute('role', 'alert');
    alert.textContent = zh ? '这张图的接线无法显示。' : 'Cannot draw this wiring.';
    return alert;
  }
  const paper = page(d, g, Boolean(props.connect));
  const { items, names, captions, tips, heads, box, W, H } = paper;
  const lit = props.along && props.emphasis ? litLeads(d, g.leads, props.emphasis) : new Set<number>();
  const onWay = new Set(g.leads.flatMap((lead, i) => lit.has(i) ? [lead.a, lead.b] : []));
  const net = props.pins?.length && s ? props.pins.map((q) => s.group[q]) : [];
  const color = (q: string): string | undefined => s && net.includes(s.group[q]) ? (net.indexOf(s.group[q]) === 0 ? 'var(--dc-warm)' : 'var(--dc-teal)') : undefined;
  const lively = (amps: number): boolean => Boolean(props.paths) && Boolean(s) && Math.abs(amps) > Math.abs(s!.total) * 1e-10;
  const flow = (path: string, current: number): SVGElement | null => {
    if (!lively(current)) return null;
    const seconds = Math.min(4, Math.max(0.46, 0.53 * Math.sqrt(Math.abs(s!.total / current))));
    return svg(doc, 'path', {
      d: path, class: 'dt2-dc-pulse', 'stroke-width': 3.3, 'stroke-dasharray': '2 16', stroke: 'var(--dc-current)',
      style: `animation-duration:${seconds}s;animation-direction:${current < 0 ? 'reverse' : 'normal'}`,
    });
  };
  const interactive = Boolean(props.select || props.inspect || props.wire || props.connect);
  const title = drawn ? (zh ? '电路图' : 'Circuit diagram') : (zh ? '直流电路图' : 'DC circuit diagram');
  const desc = [
    ...d.parts.map((p) => details(p, zh, s, drawn)),
    ...(d.wires ?? []).map((w) => (zh ? '导线 ' : 'wire ') + w),
    ...(d.nodes ?? []).map((n) => `${n.name} = ${n.at}`),
    ...(d.ends ?? []).map((end) => `${end.name ?? (zh ? '地' : 'ground')} = ${end.at}`),
  ].join(zh ? '。' : '. ');

  const rootAttrs: Record<string, string | number | boolean> = {
    class: 'dt2-dc-paper',
    'data-dc-drawing': '',
    'data-running': props.running ? 'true' : 'false',
    viewBox: box,
    width: W,
    height: H,
    role: interactive ? 'group' : 'img',
    'aria-label': interactive ? title : `${title} · ${desc}`,
    style: `max-width:${Math.max(382, W)}px`,
    fill: 'none',
  };
  const root = svg(doc, 'svg', rootAttrs);
  root.appendChild(svg(doc, 'desc', {}, [desc]));
  const defs = svg(doc, 'defs');
  const pattern = svg(doc, 'pattern', { id: `h${tag}`, width: 4, height: 4, patternUnits: 'userSpaceOnUse' });
  pattern.appendChild(svg(doc, 'circle', { cx: 1.1, cy: 1.1, r: 1, fill: 'currentColor', opacity: 0.37 }));
  defs.appendChild(pattern);
  root.appendChild(defs);

  const main = svg(doc, 'g', { 'stroke-width': 2.65, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  root.appendChild(main);

  const leads = [...g.leads.entries()].sort(([, a], [, b]) => Number(a.a[1] === a.b[1]) - Number(b.a[1] === b.b[1]));
  for (const [i, l] of leads) {
    const path = route(l, g);
    const I = s?.wire[i] ?? 0;
    const name = (zh ? '导线 ' : 'wire ') + `${l.a}–${l.b}` + (s ? ` · ${num(I)} A` : '');
    const tint = color(l.a);
    const cross = g.bridges.some((j) => j.wire === l.wire);
    const strokeStyle = tint ?? (lit.has(i) ? 'var(--dc-warm)' : lively(I) ? 'var(--dc-active)' : 'var(--dc-ink)');
    const group = svg(doc, 'g', { 'data-lead': l.wire, stroke: strokeStyle, ...spot(`lead${i}`, name, 'line') });
    if (cross) group.appendChild(svg(doc, 'path', { d: path, stroke: 'var(--dc-paper)', 'stroke-width': 10 }));
    if (tint) group.appendChild(svg(doc, 'path', { d: path, 'stroke-width': 10, opacity: 0.15 }));
    group.appendChild(svg(doc, 'path', { d: path, 'stroke-width': tint ? 3.8 : lit.has(i) ? 3.2 : 2.65 }));
    const f = flow(path, I);
    if (f) group.appendChild(f);
    if (props.wire) group.appendChild(svg(doc, 'path', { d: path, stroke: 'transparent', 'stroke-width': 29 }));
    attachPress(group, name, props.wire ? () => props.wire!(l.wire) : undefined, signal);
    main.appendChild(group);
  }

  for (const item of items) {
    const { x, y, length, angle, part: p } = item;
    const current = s?.part[p.id]?.amps ?? 0;
    const bright = props.emphasis?.includes(p.id);
    const stroke = bright ? 'var(--dc-warm)' : lively(current) ? 'var(--dc-active)' : 'var(--dc-ink)';
    const name = details(p, zh, s, drawn);
    const group = svg(doc, 'g', { 'data-part': p.id, ...spot('part' + p.id, name) });
    const cap = captions.get(p.id);
    if (item.tri) {
      const inner = svg(doc, 'g', { stroke, color: stroke });
      if (bright) inner.appendChild(svg(doc, 'circle', { cx: x, cy: y, r: p.kind === 'opamp' ? 68 : 46, fill: stroke, opacity: 0.105, stroke: 'none' }));
      inner.append(...threePin(doc, p, item.tri));
      group.appendChild(inner);
      if (cap) group.appendChild(caption(doc, cap, stroke, p.id, drawn));
      main.appendChild(group);
      continue;
    }
    const l = length / 2;
    const gap = GAP[p.kind] ?? 19;
    const path = `M${-l} 0H${-gap}M${gap} 0H${l}`;
    const direct = Boolean(props.select) && p.kind === 'switch';
    const arrow = Math.sign(current);
    const t = -((gap + l) / 2) * arrow;
    const inner = svg(doc, 'g', { transform: `translate(${x} ${y}) rotate(${angle})`, stroke, color: stroke });
    if (bright) inner.appendChild(svg(doc, 'rect', { x: -35, y: -26, width: 70, height: 52, rx: 16, fill: 'var(--dc-warm)', opacity: 0.105, stroke: 'none' }));
    inner.appendChild(svg(doc, 'path', { d: path }));
    const f = flow(path, current);
    if (f) inner.appendChild(f);
    for (const node of symbol(doc, item, `url(#h${tag})`, lively(current))) inner.appendChild(node);
    if (lively(current) && l > gap + 19) {
      inner.appendChild(svg(doc, 'path', { d: 'M-5 -5L5 0L-5 5Z', transform: `translate(${t} 0) scale(${arrow} 1)`, fill: stroke, stroke: 'none' }));
    }
    if (props.select) {
      inner.appendChild(svg(doc, 'rect', { class: 'dt2-dc-handle', x: -Math.min(41, l - 2), y: -28, width: 2 * Math.min(41, l - 2), height: 56, rx: 9, stroke: 'transparent', fill: 'transparent' }));
    }
    group.appendChild(inner);
    if (cap) group.appendChild(caption(doc, cap, bright ? 'var(--dc-warm)' : 'var(--dc-ink)', p.id, drawn));
    attachPress(group, name + (direct ? (zh ? '，按下切换开关' : ', press to toggle') : ''), props.select ? () => props.select!(p.id) : undefined, signal);
    main.appendChild(group);
  }

  for (const q of g.points) {
    const { x, y } = point(q);
    const paint = q === props.watch ? 'var(--dc-warm)' : color(q);
    const node = names.get(q);
    const explore = Boolean(props.inspect) && g.dots.includes(q);
    const name = (zh ? '节点 ' : 'Node ') + (d.nodes?.find((n) => n.at === q)?.name ?? q) + (s ? ` · ${num(s.volts[q]!)} V` : '');
    if (!node && !g.dots.includes(q)) continue;
    const group = svg(doc, 'g', { 'data-junction': q, ...spot('node' + q, name) });
    if (explore) group.appendChild(svg(doc, 'circle', { class: 'dt2-dc-handle', cx: x, cy: y, r: 27, fill: 'transparent' }));
    if (explore || q === props.watch) {
      group.appendChild(svg(doc, 'circle', { cx: x, cy: y, r: q === props.watch ? 13 : 10, fill: 'none', stroke: q === props.watch ? 'var(--dc-warm)' : 'var(--dc-active)', 'stroke-width': q === props.watch ? 2.8 : 1.7, opacity: q === props.watch ? 1 : 0.65 }));
    }
    if (paint) group.appendChild(svg(doc, 'circle', { cx: x, cy: y, r: 10, fill: paint, opacity: 0.2 }));
    group.appendChild(paint === 'var(--dc-teal)'
      ? svg(doc, 'rect', { x: x - 5, y: y - 5, width: 10, height: 10, fill: 'var(--dc-teal)' })
      : svg(doc, 'circle', { cx: x, cy: y, r: g.dots.includes(q) ? 5.8 : 4, fill: paint ?? (onWay.has(q) ? 'var(--dc-warm)' : 'var(--dc-ink)') }));
    if (node) {
      const bright = props.emphasis?.includes(d.nodes!.find((n) => n.at === q)!.name);
      group.appendChild(caption(doc, node, bright ? 'var(--dc-warm)' : paint ?? 'var(--dc-ink)', 'node' + q, drawn));
    }
    attachPress(group, name + (zh ? '，查看电流从哪里来、到哪里去' : ', inspect incoming and outgoing current'), explore ? () => props.inspect!(q) : undefined, signal);
    root.appendChild(group);
  }

  for (const end of d.ends ?? []) {
    const paint = end.name && props.emphasis?.includes(end.name) ? 'var(--dc-warm)' : 'var(--dc-ink)';
    const group = svg(doc, 'g', {
      'data-end': end.is, stroke: paint, 'stroke-width': 2.65, fill: 'none', 'stroke-linecap': 'round',
      ...spot('end' + end.at, end.name ?? (zh ? '接地' : 'ground')),
    });
    group.appendChild(endMark(doc, end, point(end.at), heads.get(end.at)!));
    const tip = tips.get(end.at);
    if (tip) group.appendChild(caption(doc, tip, paint, 'end' + end.at, true));
    root.appendChild(group);
  }

  if (props.connect && !drawn) {
    const connect = props.connect;
    const guide = svg(doc, 'path', { fill: 'none', stroke: 'var(--dc-active)', 'stroke-width': 4, 'stroke-dasharray': '8 6', 'stroke-linecap': 'round', 'pointer-events': 'none' });
    const pinsGroup = svg(doc, 'g', { class: 'dt2-dc-pins' }, [guide]);
    root.appendChild(pinsGroup);
    const terminal = (e: PointerEvent, fallback: string): string | undefined => {
      const matrix = (e.currentTarget as SVGElement).ownerSVGElement?.getScreenCTM?.();
      if (!matrix) return fallback;
      const v = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
      const end = gridPoint(v);
      const p = point(end);
      return Math.hypot(v.x - p.x, v.y - p.y) > 60 ? undefined : end;
    };
    for (let i = 0; i < 30; i += 1) {
      const at = pin(i % 5, Math.floor(i / 5));
      const { x, y } = point(at);
      const selected = props.anchor === at;
      if (d.parts.some((p) => between(at, p.a, p.b))) continue;
      const pinGroup = svg(doc, 'g', {
        'data-terminal': at, role: 'button', 'aria-label': `${zh ? '接线端 ' : 'Terminal '}${at}`,
        'aria-pressed': selected ? 'true' : 'false', tabindex: 0,
      });
      pinGroup.append(
        svg(doc, 'circle', { cx: x, cy: y, r: 30, fill: 'transparent' }),
        svg(doc, 'circle', { cx: x, cy: y, r: selected ? 12 : 8, fill: selected ? 'var(--dc-active)' : 'var(--dc-paper)', stroke: 'var(--dc-active)', 'stroke-width': selected ? 4 : 2.5 }),
        svg(doc, 'circle', { cx: x, cy: y, r: 3, fill: selected ? 'var(--dc-paper)' : 'var(--dc-active)' }),
      );
      pinGroup.addEventListener('pointerdown', (e) => {
        if (e.button === 0 && e.isPrimary) (e.currentTarget as Element).setPointerCapture(e.pointerId);
      }, { signal });
      pinGroup.addEventListener('pointermove', (e) => {
        if (!guide || !(e.currentTarget as Element).hasPointerCapture(e.pointerId)) return;
        const matrix = (e.currentTarget as SVGElement).ownerSVGElement?.getScreenCTM?.();
        if (!matrix) return;
        const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
        guide.setAttribute('d', `M${x} ${y}L${q.x} ${q.y}`);
      }, { signal });
      pinGroup.addEventListener('lostpointercapture', () => guide.removeAttribute('d'), { signal });
      pinGroup.addEventListener('pointercancel', () => guide.removeAttribute('d'), { signal });
      pinGroup.addEventListener('pointerup', (e) => {
        const current = e.currentTarget as Element;
        if (e.button !== 0 || !current.hasPointerCapture(e.pointerId)) return;
        guide.removeAttribute('d');
        current.releasePointerCapture(e.pointerId);
        const other = terminal(e, at);
        if (other) connect(at, other === at ? undefined : other);
      }, { signal });
      pinGroup.addEventListener('click', (e) => {
        if (e.detail === 0) connect(at);
      }, { signal });
      pinGroup.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          connect(at);
        }
      }, { signal });
      pinsGroup.appendChild(pinGroup);
    }
  }

  return root;
}
