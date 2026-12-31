// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/constructions-primes.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {explicit,partials,powers} from "../../../core/model/lecture/labs/constructions-primes.js";
import {digits,niceTop} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {Axes,Clipped,plane,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
type PrimePower = ReturnType<typeof powers>[number];
function jumpWord(row: PrimePower) {
    let power = 0, v = row.n;
    while (v > 1) {
        v /= row.p;
        power++;
    }
    return power === 1 ? String(row.n) : row.n + ' = ' + row.p + [...String(power)].map(j => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+j]).join('');
}
// 右侧只放大最近这一项的权重，三个位置分别是跳点左侧、跳点、右侧。
function Jump({ row, x, left, right, top, bottom, zh }: {
    row: PrimePower;
    x: number;
    left: number;
    right: number;
    top: number;
    bottom: number;
    zh: boolean;
}) {
    const cx = (left + right) / 2, cy = (top + bottom) / 2, half = (bottom - top) / 2 - 20;
    const j = Math.sign(x - row.n), u = (right - left) * .32;
    const weight = (j < 0 ? '0' : (j ? '' : '½ ') + 'ln ' + row.p);
    const title = (row.n >= 100 && right - left < 130 ? '' : zh ? '这一项  ' : 'Term  ') + jumpWord(row);
    return _jsxs("g", { children: [_jsx(Label, { "x": cx, "y": top + 5, "text": title, "tone": ink, "width": right - left, "size": 16, "id": "power" }), _jsx("path", { "d": 'M' + (cx - u) + ' ' + (cy + half) + ' H' + cx + ' V' + (cy - half) + ' H' + (cx + u), "fill": "none", "stroke": faint, "strokeWidth": 2.6 }), [-1, 1].map(k => _jsx("circle", { "key": k, "cx": cx, "cy": cy - k * half, "r": 4, "fill": paper, "stroke": muted, "strokeWidth": 1.8 })), _jsx("circle", { "cx": cx, "cy": cy, "r": 3.5, "fill": muted }), _jsx(Pin, { "x": cx + j * u, "y": cy - j * half, "r": 6, "color": warm, "id": "fraction", "word": jumpWord(row) + ' · ' + weight }), _jsx(Label, { "x": cx, "y": bottom + 5, "text": weight, "tone": warm, "width": right - left, "size": 17, "strong": true, "id": "weight" }), _jsx(Tap, { "x": cx, "y": cy, "w": right - left, "h": bottom - top + 12, "control": "x", "value": row.n, "at": "keep", "label": (zh ? '跳到 ' : 'Set x to ') + row.n })] });
}
// 第一步先展开直接和。点某一项，取样点会回到这个跳点。
function Contributions({ x, w, top, bottom, compact, zh }: {
    x: number;
    w: number;
    top: number;
    bottom: number;
    compact: SceneProps['compact'];
    zh: boolean;
}) {
    const items = powers(x), limit = !compact || x < 10 ? 6 : x < 100 ? 5 : 4;
    const start = compact ? 68 : 91, cy = (top + bottom) / 2, rows = items.slice(-limit);
    const step = (w - start - 5) / Math.max(1, rows.length), last = rows.at(-1);
    if (!last)
        return _jsx(Label, { "x": w / 2, "y": cy + 5, "size": 17, "width": w - 16, "text": zh ? '还没到第一个素数 2' : 'No prime power yet · the first is 2' });
    return _jsxs("g", { children: [_jsx(Label, { "x": start / 2, "y": cy - 10, "text": zh ? '素数幂' : 'Power', "width": start - 5, "size": 16, "tone": ink }), _jsx(Label, { "x": start / 2, "y": cy + 18, "text": zh ? '加多少' : 'Add', "width": start - 5, "size": 16, "tone": ink }), items.length > limit && _jsx(Tag, { "x": start, "y": cy + 5, "color": muted, "size": 15, children: "\u2026" }), rows.map(({ n, p }, i) => {
                const cx = start + step * (i + .5), weight = (n === x ? '½ ' : '') + 'ln ' + p;
                const color = n === x ? warm : p === last.p ? teal : ink;
                return _jsxs("g", { "key": n, ...spot('term' + i, n + ' · ' + weight), children: [_jsx(Tag, { "x": cx, "y": cy - 10, "size": 17, "color": color, "strong": n === x, children: n }), _jsx(Guide, { "x": cx - 13, "y": cy - 2, "u": cx + 13, "v": cy - 2, "color": p === last.p ? teal : faint, "dash": false }), _jsx(Label, { "x": cx, "y": cy + 18, "text": weight, "width": step - 1, "tone": color, "size": 16, "strong": n === x }), _jsx(Tap, { "x": cx, "y": cy, "w": step - 1, "h": 49, "control": "x", "value": n, "at": "keep", "label": n + ' · ' + weight })] });
            }), _jsx(Guide, { "x": 6, "u": w - 6, "y": bottom + 4, "v": bottom + 4, "color": faint, "dash": false })] });
}
// 每个整数 n 只用前 n 对表内零点。上下对比时，误差的纵尺也不随 n 各自伸缩。
function Errors({ a, other, w, h, compact, zh, start }: {
    a: ReturnType<typeof explicit>;
    other: ReturnType<typeof explicit>;
    w: number;
    h: number;
    compact: SceneProps['compact'];
    zh: boolean;
    start: boolean;
}) {
    const errors = (v: typeof a) => partials(v.x, 32).map(q => q - v.delta), data = errors(a);
    const span = niceTop(Math.max(.001, ...[...data, ...errors(other)].map(Math.abs)));
    const top = compact ? 268 : 223, g = plane(w, h, 0, 32, -span, span, { left: compact ? 79 : 97, right: 28, top, bottom: 50 });
    const { X, Y } = g;
    const points = (n: number) => data.slice(0, n + 1).map((v, i) => X(i) + ',' + Y(v)).join(' ');
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": top - 15, "width": w - 17, "size": 17, "id": "delta", "tone": ink, "text": (zh ? '误差（近似 − 直接）= ' : 'Estimate − direct = ') + digits(a.error, 8) }), start ? _jsx(Contributions, { "x": a.x, "w": w, "top": g.t, "bottom": g.b, "compact": compact, "zh": zh }) : _jsxs("g", { children: [_jsx(Guide, { "x": g.l, "u": g.r, "y": Y(0), "v": Y(0), "color": muted, "width": 1.5, "dash": false }), [-span, 0, span].map(v => _jsxs("g", { "key": v, children: [_jsx(Label, { "x": g.l / 2 - 3, "y": Y(v) + 5, "text": digits(v), "size": 15, "width": g.l - 11, "tone": muted }), v !== 0 && _jsx(Guide, { "x": g.l, "u": g.r, "y": Y(v), "v": Y(v), "color": faint })] })), _jsx("polyline", { "points": points(32), "fill": "none", "stroke": faint, "strokeWidth": 1.65, "strokeDasharray": "4 4" }), _jsx("polyline", { "points": points(a.n), "fill": "none", "stroke": blue, "strokeWidth": 2.5, ...spot('history', zh ? '逐对加入后的误差' : 'Error by pair count', 'line') }), _jsx(Guide, { "x": X(a.n), "y": Y(0), "u": X(a.n), "v": Y(a.error), "color": warm, "width": 2.4, "dash": false }), _jsx(Pin, { "x": X(a.n), "y": Y(a.error), "color": blue, "r": 5.2, "id": "difference", "word": a.n + ' · ' + digits(a.error, 8) }), _jsx(Drag, { "cx": X(a.n), "cy": Y(a.error), "control": "pairs", "value": g.u, "fixed": true, "at": "end", "r": 16 })] }), _jsx(Label, { "x": g.l / 2 - 7, "y": h - 14, "text": zh ? '零点对' : 'Pairs', "width": g.l - 20, "tone": ink, "size": 15 }), [0, 4, 12, 24, 32].map(n => {
                const cx = X(n), selected = n === a.n;
                return _jsxs("g", { "key": n, children: [!start && !selected && _jsx("circle", { "cx": cx, "cy": Y(data[n]!), "r": 3.5, "fill": n < a.n ? blue : muted }), !start && _jsx(Guide, { "x": cx, "y": g.b + 7, "u": cx, "v": g.b + 14, "color": selected ? blue : faint, "dash": false }), _jsx(Tag, { "x": cx, "y": h - 14, "size": 17, "strong": selected, "color": selected ? blue : ink, children: n }), _jsx(Tap, { "x": cx, "y": h - 18, "w": compact ? 35 : 53, "h": 36, "control": "pairs", "value": n, "label": n + (zh ? ' 对零点' : ' zero pairs') })] });
            })] });
}
export function Zeta({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = explicit(p, t), other = counterpart ? explicit(counterpart, t) : a;
    const lo = Math.max(1.01, Math.min(1980, Math.floor((Math.min(a.x, other.x) - 8) / 5) * 5));
    const hi = Math.min(2000, Math.max(lo + 20, Math.ceil(Math.max(a.x, other.x) / 5) * 5 + 3));
    const data = powers(hi), step: [
        number,
        number
    ][] = [];
    const closest = data.reduce((prev, item) => Math.abs(a.x - item.n) < Math.abs(a.x - prev.n) ? item : prev);
    let y = 0;
    for (const r of data)
        if (r.n < lo)
            y += r.weight;
    step.push([lo, y - lo]);
    const middle: {
        row: PrimePower;
        v: number;
    }[] = [];
    for (const r of data) {
        if (r.n < lo)
            continue;
        middle.push({ row: r, v: y + .5 * r.weight - r.n });
        step.push([r.n, y - r.n]);
        y += r.weight;
        step.push([r.n, y - r.n]);
    }
    step.push([hi, y - hi]);
    let span = Math.max(2, ...step.map(c => Math.abs(c[1])));
    const grid = seq(481).map(i => lo + (hi - lo) * i / 480);
    if (hi - lo > 30)
        grid.push(...seq(321).map(i => lo * (hi / lo) ** (i / 320)));
    const curve = [...new Set([...grid, a.x, other.x])].sort((u, v) => u - v).map(x => {
        const terms = partials(x, 32);
        for (const term of terms)
            span = Math.max(span, Math.abs(term));
        return [x, terms[a.n]!] as [
            number,
            number
        ];
    });
    span = Math.ceil(1.08 * span);
    const edge = compact ? 122 : 176;
    const g = plane(w, h, lo, hi, -span, span, { top: compact ? 74 : 58, left: 37, right: edge, bottom: compact ? 191 : 151 });
    const { X, Y } = g, path = (v: [
        number,
        number
    ][]) => v.map(([x, y]) => X(x) + ',' + Y(y)).join(' ');
    const tick = Math.ceil((hi - lo) / 20) * 5;
    const ticks = seq(5).map(j => Math.ceil(lo / tick) * tick + tick * j).filter(x => x <= hi);
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .24, "y": 22, "width": w * .46, "text": (zh ? '直接求和 ' : 'Direct ') + digits(a.delta, 6), "tone": teal, "id": "exact", "size": 17, "strong": true }), _jsx(Label, { "x": w * .736, "y": 22, "width": w * .51, "text": a.n + (zh ? ' 对近似  ' : a.n === 1 ? ' pair  ' : ' pairs  ') + digits(a.estimate, 6), "tone": blue, "id": "approx", "size": 17, "strong": true }), _jsx(Label, { "x": w / 2, "y": compact ? 53 : 45, "width": w - 14, "text": 'ψ₀(x) − x    ·    x = ' + digits(a.x, 7), "tone": ink, "size": 17, "id": "probe" }), _jsx(Axes, { "g": g, "xs": ticks, "ys": [-span, 0, span], "x": "", "y": "" }), _jsxs(Clipped, { "g": g, children: [_jsx("polyline", { "points": path(step), "fill": "none", "stroke": teal, "strokeWidth": 1.8 }), _jsx("polyline", { "points": path(curve), "fill": "none", "stroke": blue, "strokeWidth": 2.55 }), _jsx(Guide, { "x": X(a.x), "y": g.t, "u": X(a.x), "v": g.b, "color": warm, "width": 1.8 }), middle.filter(q => q.row.p === closest.p).map(({ row, v }) => _jsx("circle", { "key": row.n, "cx": X(row.n), "cy": Y(v), "r": 3.1, "fill": teal, ...spot('power' + row.n, jumpWord(row) + ' · ln ' + row.p) }))] }), _jsx(Pin, { "x": X(a.x), "y": Y(a.delta), "color": teal, "id": "psi", "word": 'ψ₀(x) − x = ' + digits(a.delta, 8), "r": 7.4, "outline": true }), _jsx(Pin, { "x": X(a.x), "y": Y(a.estimate), "color": blue, "id": "approximation", "word": (zh ? '近似 ' : 'Estimate ') + digits(a.estimate, 8), "r": 4.6 }), _jsx(Drag, { "cx": X(a.x), "cy": Y(a.delta), "control": "x", "fixed": true, "value": g.u, "r": 23 }), _jsx(Jump, { "row": closest, "x": a.x, "left": g.r + 9, "right": w - 1, "top": g.t + 6, "bottom": g.b - 4, "zh": zh }), _jsx(Errors, { "a": a, "other": other, "start": t === 0, "compact": compact, "zh": zh, "w": w, "h": h })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */