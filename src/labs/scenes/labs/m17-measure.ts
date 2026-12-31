// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-measure.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {cantor,level} from "../../../core/model/lecture/labs/algebra-limits.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export function Measure({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), n = level(p, t), a = cantor(n), q = !!p.rational;
    const cells = Math.min(9, a.cells), d = w - 56, X = (x: number) => 28 + d * x, step = d / cells;
    const top = compact ? 82 : 73, base = compact ? 150 : 107, grid = compact ? 196 : 149;
    const height = compact ? 42 : 31, delta = compact ? 33 : 28, left = compact ? 175 : 211;
    const start = compact ? 278 : 211, end = w - 18;
    const pieces = new Set(a.intervals), extra = a.touch - a.intervals.length;
    const zoom = (n > 2 ? (zh ? '左端 9 格放大 ' : 'Left 9 cells × ') + (zh ? '× ' : '') + a.cells / 9 :
        zh ? '全段 ' + cells + ' 格' : cells + ' cells · full width');
    const desc = q ? (zh ? '每格里两种值都能取到' : 'Both values in each cell') :
        (zh ? '另有 ' + extra + ' 格只碰端点' : extra + ' more cells touch endpoints');
    const upper = q ? a.cells : a.touch;
    return _jsxs("g", { children: [_jsx(Options, { "x": 8, "y": 21, "w": w - 16, "items": zh ? ['康托集', '有理数'] : ['Cantor set', 'Rationals'], "control": "rational", "selected": p.rational!, "at": "keep" }), _jsx(Label, { "x": w * .19, "y": compact ? 61 : 55, "width": w * .36, "text": (zh ? '第 ' + n + ' 轮' : 'Step ' + n) + ' / ' + p.n, "size": 16, "strong": true, "id": "depth" }), _jsx(Label, { "x": w * .68, "y": compact ? 61 : 55, "width": w * .61, "text": zoom, "size": 16, "tone": muted }), !q ? _jsxs("g", { children: [seq(n + 1).map(j => {
                        const c = cantor(j), y = n ? top + j * (base - top) / n : base;
                        return _jsx("path", { "key": j, "d": c.intervals.map(k => 'M' + X(k / c.cells) + ' ' + y + 'H' + X((k + 1) / c.cells)).join(' '), "stroke": j === n ? blue : muted, "strokeWidth": j === n ? 4 : n > 5 ? 1.65 : 2.8, "fill": "none", ...spot('cover' + j, 'n = ' + j + ' · ' + c.intervals.length + ' / ' + c.cells) });
                    }), n > 2 && _jsx("path", { "d": 'M' + X(0) + ' ' + (base + 3) + 'H' + X(9 / a.cells) + 'L' + X(1) + ' ' + (grid - height / 2 - 3) + 'H' + X(0) + 'Z', "fill": blue, "fillOpacity": .095, "stroke": blue, "strokeWidth": 1, "strokeDasharray": "4 4" })] }) : _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": top + (compact ? 19 : 4), "width": w - 16, "text": zh ? '有理数取 1，无理数取 0' : '1 at rationals, 0 at irrationals', "size": 17 }), _jsx(Label, { "x": w / 2, "y": base + 5, "width": w - 16, "tone": muted, "size": 15, "text": zh ? '每格各标一个例子' : 'One example of each per cell' })] }), q && _jsxs("g", { children: [_jsx(Tag, { "x": 13, "y": grid - 3, "size": 15, "color": teal, children: "1" }), _jsx(Tag, { "x": 13, "y": grid + 13, "size": 15, "color": muted, children: "0" })] }), seq(cells).map(i => {
                const x = 28 + step * i, inside = pieces.has(i), l = pieces.has(i - 1), r = pieces.has(i + 1);
                const tone = q ? teal : inside ? blue : l || r ? warm : muted;
                const name = q ? (zh ? '两种值' : 'Both values') : inside ? (zh ? '覆盖段' : 'Covered') : l || r ? (zh ? '只碰端点' : 'Endpoint only') : (zh ? '空格' : 'Miss');
                return _jsxs("g", { "key": i, ...spot('cell' + i, (i + 1) + ' · ' + name), children: [_jsx("rect", { "x": x + .65, "y": grid - height / 2, "width": step - 1.3, "height": height, "rx": 2, "fill": tone, "fillOpacity": !q && !inside && !l && !r ? .015 : .12, "stroke": q || inside || l || r ? tone : faint, "strokeWidth": 1.3 }), q ? _jsxs("g", { children: [_jsx("circle", { "cx": x + step / 2, "cy": grid - 8, "r": 4.8, "fill": teal }), _jsx("circle", { "cx": x + step * Math.SQRT2 / 4, "cy": grid + 7, "r": 4.5, "stroke": muted, "fill": paper, "strokeWidth": 1.8 })] }) : inside ? _jsxs("g", { children: [_jsx(Guide, { "x": x, "y": grid, "u": x + step, "v": grid, "dash": false, "width": 5.4, "color": blue }), [x, x + step].map(v => _jsx("circle", { "key": v, "cx": v, "cy": grid, "r": 4, "fill": blue }))] }) : [l, r].map((touch, j) => touch && _jsx("g", { "key": j, children: _jsx("path", { "d": 'M' + (x + j * step) + ' ' + (grid - 6) + 'v-4h' + ((j ? -1 : 1) * Math.min(13, step * .28)), "fill": "none", "stroke": warm, "strokeWidth": 1.7 }) }))] });
            }), !q && seq(cells + 1).map(i => {
                if ((i === 0 || i === cells) || pieces.has(i - 1) === pieces.has(i))
                    return null;
                return _jsx("circle", { "key": i, "cx": 28 + step * i, "cy": grid, "r": 5.2, "fill": warm, "stroke": paper, "strokeWidth": 1 });
            }), _jsx(Label, { "x": w / 2, "y": grid + height / 2 + (compact ? 20 : 19), "width": w - 16, "text": desc, "size": 16, "tone": q ? teal : warm }), (q ? [1] : [0, 1]).map(j => {
                const num = j ? upper : a.intervals.length, y = start + j * delta, color = j ? teal : blue;
                const label = (j ? (zh ? '上和 ' : 'Upper ') : (zh ? '覆盖长 ' : 'Cover ')) + num + ' / ' + a.cells;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": left / 2, "y": y + 5, "width": left - 12, "text": label, "tone": color, "size": 17, "strong": true, "id": j ? 'up' : 'cover' }), _jsx("rect", { "x": left, "y": y - 6, "width": end - left, "height": 12, "fill": faint }), _jsx("rect", { "x": left, "y": y - 6, "width": (end - left) * num / a.cells, "height": 12, "fill": color })] });
            }), q && _jsx(Label, { "x": w / 2, "y": start + 6, "width": w - 14, "text": zh ? '有理数可数，测度为 0' : 'Countable rationals · measure 0', "size": 17, "tone": ink }), _jsx(Label, { "x": w / 2, "y": h - 51, "width": w - 12, "size": 17, "id": "lebesgue", "text": zh ? '下和 0   ·   勒贝格积分 0' : 'Lower sum 0   ·   Lebesgue integral 0' }), seq(10).map(i => {
                const x = w * (i + .5) / 10, on = p.n === i + 1;
                return _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": x, "y": h - 17, "size": 17, "color": on ? blue : muted, "strong": on, children: i + 1 }), on && _jsx(Guide, { "x": x - 10, "y": h - 9, "u": x + 10, "v": h - 9, "color": blue, "dash": false, "width": 2.5 }), _jsx(Tap, { "x": x, "y": h - 22, "w": w / 10, "h": 41, "label": 'n = ' + (i + 1), "control": "n", "value": i + 1 })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */