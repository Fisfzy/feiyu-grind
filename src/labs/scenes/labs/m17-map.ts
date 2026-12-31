// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-map.tsx.
import {bifurcations,orbitMap} from "../../../core/model/lecture/labs/dynamics-map.js";
import {useMemo} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,muted,Pin,PlaceOnAxis,type SceneProps,seq,spot,Tag,teal,useMark,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Label} from "./step-paper.js";
// 每一列都从 0.231 重新开始。选中列单独取值，避免用最近的背景像素替代所选 r。
function Fork({ w, h, top, r, zh }: {
    w: number;
    h: number;
    top: number;
    r: number;
    zh: boolean;
}) {
    const l = 42, end = w - 88, b = h - 37, x = w - 42;
    const R = (n: number) => l + n / 4 * (end - l), Y = (n: number) => b - n * (b - top);
    const cloud = useMemo(() => seq(380).map(i => {
        const v = 4 * i / 379;
        return [...new Set(bifurcations(v).map(n => Math.round(Y(n))))].map(y => 'M' + R(v).toFixed(1) + ' ' + y + 'h1').join('');
    }).join(''), [w, h, top]);
    const sample = bifurcations(r);
    const ys = [...new Set(sample.map(n => Math.round(Y(n))))];
    const pair = sample.slice(0, 2).sort((a, b) => a - b);
    const alternating = ys.length === 2 && sample.every((x, j) => Math.abs(x - sample[j % 2]!) < 1e-8);
    const key = alternating ? (zh ? '241–304 次交替 ' : '241–304 alternate ') + pair.map(x => clean(x, 4)).join(' / ') :
        (zh ? '第 241–304 次 · 右侧是所选列' : 'Steps 241–304 · selection at right');
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .165, "y": top - 18, "width": w * .30, "text": 'r = ' + clean(r, 5), "size": 17, "strong": true, "tone": warm }), _jsx(Label, { "x": w * .641, "y": top - 18, "width": w * .672, "text": key, "size": 15, "tone": muted }), _jsx("path", { "d": cloud, "fill": "none", "stroke": teal, "strokeWidth": 1.2, "opacity": .83 }), _jsx(Guide, { "x": l, "y": b, "u": end, "v": b, "dash": false }), [0, 1, 2, 3, 4].map(v => _jsx(Tag, { "x": R(v), "key": v, "y": b + 23, "color": muted, "size": 16, children: v })), _jsx(Tag, { "x": 15, "y": b + 23, "size": 16, children: "r" }), _jsx(Guide, { "x": R(r), "y": top, "u": R(r), "v": b, "dash": false, "color": warm, "width": 2.3 }), _jsx("rect", { "x": x - 23, "y": top, "width": 46, "height": b - top, "fill": warm, "opacity": .08 }), ys.map(y => _jsx("path", { "key": y, "d": 'M' + (x - 15) + ' ' + y + 'h30', "stroke": warm, "strokeWidth": ys.length < 4 ? 3.3 : 1.8 })), ys.length <= 3 && ys.map(y => _jsx(Guide, { "key": y, "x": R(r), "y": y, "u": x - 15, "v": y, "color": warm, "width": 1.3 })), _jsx(Pin, { "id": "r", "word": 'r = ' + r, "x": R(r), "y": top + 11, "color": warm, "outline": true }), _jsx(Drag, { "cx": R(r), "cy": top + 11, "control": "r", "value": u => 4 * (u - l) / (end - l), "at": "keep" })] });
}
export function Logistic({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), m = useMark(), hide = !!m && m.phase !== 'done', s = orbitMap(p, t);
    const l = compact ? 66 : 72, r = w - 36, X = (v: number) => l + (r - l) * v;
    const top = compact ? 46 : 39, base = compact ? 132 : 91, Y = (v: number) => base - v * (base - top);
    const upper = base + (compact ? 29 : 19), floor = upper + (compact ? 49 : 32);
    const fork = compact ? 277 : 208;
    const bar = !!m && s.n < 2, y0 = hide ? h * .56 : h - 44;
    const N = bar ? 1 : Math.max(p.steps!, counterpart?.steps ?? 0);
    const W = (i: number) => X(i / N);
    const word = s.n ? (zh ? '相差 ' : 'Gap ') + clean(s.diff, 9) : (zh ? '起点差 ' : 'Initial gap ') + p.delta;
    const distance = (i: number) => Math.abs(s.a[i]! - s.b[i]!);
    const G = (v: number) => upper - (floor - upper) * Math.log10(Math.max(v, 1e-6)) / 6;
    const once = p.r + ' × ' + p.x + ' × ' + clean(1 - p.x!, 5) + ' = ' + clean(s.a[1] ?? s.a[0]!, 7);
    return _jsxs("g", { children: [hide && _jsx(_Fragment, { children: [_jsx(Label, { "x": w / 2, "y": 51, "width": w - 20, "text": 'r = ' + p.r + ' · x₀ = ' + p.x, "size": 19, "strong": true }), _jsx(Label, { "x": w / 2, "y": y0 - 56, "width": w - 16, "text": zh ? '把下一步标在这把尺上' : 'Mark the next value on this scale', "size": 19 })] }), bar && _jsxs("g", { children: [_jsx(Guide, { "x": l, "y": y0, "u": r, "v": y0, "dash": false }), [0, .25, .5, .75, 1].map(v => _jsx(Tag, { "x": X(v), "y": y0 + 26, "key": v, "color": muted, "size": 16, children: v })), m.value !== undefined && _jsx("circle", { "data-mark": "", "cx": X(m.value), "cy": y0, "r": 12, "fill": "none", "stroke": warm, "strokeDasharray": "5 3", "strokeWidth": 2.4, ...spot('guess', m.describe(m.value)) }), !hide && s.n === 1 && _jsx("path", { "data-answer": "", "fill": blue, "d": 'M' + X(s.a[1]!) + ' ' + (y0 - 9) + 'l9 9-9 9-9-9Z' }), _jsx(PlaceOnAxis, { "x": l - 14, "y": y0 - 25, "width": r - l + 28, "height": 57, "zero": l, "unit": r - l })] }), !hide && _jsxs("g", { children: [_jsx(Label, { "x": w * .11, "y": 22, "width": w * .19, "text": 'n = ' + s.n, "size": 17, "strong": true, "id": "index" }), [s.a, s.b].map((path, j) => {
                        const tone = j ? warm : blue, offset = w * (j ? .616 : .23);
                        // 起点差最小为 10⁻¹²。第 0 轮保留足够位数，不能让相邻两格看起来一样。
                        const value = clean(path[s.n]!, s.n ? 7 : 13);
                        return _jsxs("g", { "key": j, ...spot('path' + j, 'x' + s.n + ' = ' + value), children: [_jsx(Guide, { "x": offset, "u": offset + 26, "y": 17, "v": 17, "color": tone, "dash": !!j, "width": 2.5 }), _jsx(Label, { "x": offset + w * .213, "y": 22, "width": w * .29, "size": 17, "strong": true, "tone": tone, "text": value }), _jsx("polyline", { "points": path.map((v, i) => W(i) + ',' + Y(v)).join(' '), "fill": "none", "stroke": tone, "strokeWidth": j ? 2.1 : 2.6, "strokeDasharray": j ? '5 4' : undefined }), _jsx(Pin, { "x": W(s.n), "y": Y(path[s.n]!), "id": 'now' + j, "word": String(path[s.n]!), "color": tone, "outline": !!j, "r": j ? 4.5 : 7 })] });
                    }), [0, 1].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": l, "y": Y(v), "u": r, "v": Y(v), "color": faint, "dash": false }), _jsx(Tag, { "x": l - 16, "y": Y(v) + 5, "color": muted, "size": 15, children: v })] })), _jsx(Guide, { "x": W(s.n), "y": Y(s.a[s.n]!), "u": W(s.n), "v": Y(s.b[s.n]!), "color": teal, "width": 3 }), !bar && s.n === 1 && _jsx(Label, { "x": X(.68), "y": (top + base) / 2 + 6, "width": (r - l) * .61, "text": once, "tone": blue, "size": 16, "strong": true }), _jsx(Guide, { "x": l, "y": upper, "u": r, "v": upper, "color": faint }), _jsx(Guide, { "x": l, "y": floor, "u": r, "v": floor, "color": faint, "dash": false }), _jsx(Label, { "x": l / 2, "y": upper + 4, "width": l - 3, "size": 15, "text": "1", "tone": muted }), _jsx(Label, { "x": l / 2, "y": floor + 5, "width": l - 3, "size": 15, "text": "\u226410\u207B\u2076", "tone": muted }), _jsx("polyline", { "points": s.a.map((_, i) => W(i) + ',' + G(distance(i))).join(' '), "stroke": teal, "strokeWidth": 2.2, "fill": "none" }), _jsx(Pin, { "x": W(s.n), "y": G(s.diff), "id": "gap", "word": word, "color": teal, "r": 5.5 }), _jsx(Label, { "x": w * .25, "y": floor + 23, "width": w * .47, "text": zh ? '两线距离 · 对数尺' : 'Gap · log scale', "size": 16, "tone": teal }), _jsx(Label, { "x": w * .73, "y": floor + 23, "width": w * .49, "text": word, "size": 17, "tone": teal, "strong": true, "id": "diff" }), bar ? _jsx(Label, { "x": w / 2, "y": y0 - 28, "width": w - 22, "text": s.n ? once : zh ? '起点' : 'Start', "size": 18, "strong": true }) : _jsx(Fork, { "w": w, "h": h, "top": fork, "r": p.r!, "zh": zh })] })] });
}
