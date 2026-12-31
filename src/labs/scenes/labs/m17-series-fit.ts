// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-series-fit.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {seriesAt,sumsAt} from "../../../core/model/lecture/labs/limits.js";
import {regression} from "../../../core/model/lecture/labs/limits-stat.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,Arrow,blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,Clipped,plane,space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
// 宽度就是贡献。长块按项号分段，首尾不落在整格时也按真实的部分和相减。
function strips(n: number, block: boolean, max: number) {
    const count = Math.min(n, max);
    const marks = block ? seq(count + 1).map(i => n + Math.floor(i * n / count)) :
        [0, 1, ...seq(Math.floor(Math.log2(n))).map(i => 2 ** (i + 1)), n];
    const bounds = [...new Set(marks)];
    const sums = bounds.map(sumsAt);
    return sums.slice(1).map((s, i) => ({
        lo: bounds[i]! + 1, hi: bounds[i + 1]!, h: s.h - sums[i]!.h, s: s.s - sums[i]!.s,
    }));
}
export function Series({ p, t, zh, compact, counterpart, paired }: SceneProps) {
    const a = seriesAt(p, t), block = !p.view, { w, h } = space(compact);
    const N = Math.max(p.count!, counterpart?.count ?? 0), extent = Math.log2(Math.max(2, N));
    const top = block ? .8 : Math.max(1.8, sumsAt(N).h * 1.09), val = block ? [a.bh, a.bs] : [a.h, a.s];
    const g = plane(w, h, 0, extent, 0, top, { left: 46, right: 38, top: 46, bottom: compact ? 251 : 204 });
    const ticks = seq(Math.floor(extent) + 1).filter(i => i % Math.ceil(extent / (compact ? 5 : 8)) === 0);
    const show = ticks.filter(i => Math.pow(2, i) <= N && g.r - g.X(i) > 52);
    const X = (n: number) => g.X(Math.log2(n));
    const pts = [...new Set([1, a.n, ...seq(160).map(i => Math.round(N ** (i / 159)))])]
        .sort((a, b) => a - b).map(count => seriesAt({ count }, 6));
    const get = (q: typeof a, j: number) => j ? (block ? q.bs : q.s) : (block ? q.bh : q.h);
    const cells = strips(a.n, block, compact ? 30 : 56);
    const max = block ? 1 : top, left = compact ? 59 : 77, right = w - 20;
    const B = (v: number) => left + v / max * (right - left);
    const words = block ? (zh ? '新加第 ' + (a.n + 1) + ' 至 ' + 2 * a.n + ' 项' : 'Add terms ' + (a.n + 1) + '–' + 2 * a.n) :
        (zh ? '前 ' + a.n + ' 项的总和' : 'Sum of the first ' + a.n + ' terms');
    const subtitle = block && a.n > cells.length ? (zh ? '每格合并多项' : 'Terms grouped') :
        block ? (zh ? '一格一项' : '1 term per cell') : (zh ? '按倍增分块' : 'Doubling blocks');
    const englishNarrow = compact && !zh;
    const y0 = compact ? 213 : 166, dy = compact ? 89 : 71;
    const base = block ? .5 : Math.PI ** 2 / 6;
    const getOther = (j: number) => block ? (j ? a.s : a.h) : (j ? a.bs : a.bh);
    return _jsxs("g", { children: [_jsx(Label, { "x": w * (englishNarrow ? .325 : .37), "y": 24, "text": words, "width": w * (englishNarrow ? .625 : .7), "strong": true, "size": 20 }), _jsx(Label, { "x": w * (englishNarrow ? .825 : .857), "y": 24, "text": subtitle, "width": w * (englishNarrow ? .32 : .264), "size": 15, "tone": muted }), _jsx(Guide, { "x": g.l, "y": g.b, "u": g.r, "v": g.b, "dash": false }), _jsx(Guide, { "x": g.l, "y": g.Y(base), "u": g.r, "v": g.Y(base), "color": muted }), _jsx(Label, { "x": 22, "y": g.Y(base) + 5, "text": block ? '0.5' : 'π²/6', "width": 40, "tone": muted, "size": 15 }), show.map(i => _jsx(Label, { "x": g.X(i), "y": g.b + 21, "key": i, "width": 56, "text": clean(2 ** i, 4), "tone": muted, "size": 15 })), N > 1 && _jsx(Label, { "x": X(N), "y": g.b + 21, "width": 72, "text": clean(N, 4), "size": 15, "tone": muted }), _jsx(Guide, { "x": X(a.n), "y": g.t - 7, "u": X(a.n), "v": g.b, "color": muted }), [blue, teal].map((tone, j) => {
                const v = val[j]!, y = y0 + dy * j, name = j ? '1/k²' : '1/k', word = name + '   ' + clean(v, 6);
                const rule = j ? 1 / a.n : .5;
                const bound = j ? (zh ? '不超过 ' : 'At most ') + '1/' + a.n : (zh ? '至少 1/2' : 'At least 1/2');
                const alternate = block ? (zh ? '总和 ' : 'Sum ') : (zh ? '新增 ' : 'Block ');
                const desc = paired ? alternate + clean(getOther(j), 6) : block ? bound : (j ? (zh ? '趋近 π²/6' : 'Approaches π²/6') : (zh ? '持续增长' : 'Keeps growing'));
                let prior = 0;
                return _jsxs("g", { "key": j, children: [_jsx("polyline", { "points": pts.map(q => [X(q.n), g.Y(get(q, j))].join(',')).join(' '), "stroke": tone, "fill": "none", "strokeWidth": 2.7, "strokeDasharray": j ? '6 4' : undefined, ...spot('series' + j, word, 'line') }), _jsx(Pin, { "x": X(a.n), "y": g.Y(v), "color": tone, "r": 6, "outline": !!j, "id": 'block' + j, "word": word }), p.count! > 1 && _jsx(Drag, { "cx": X(a.n), "cy": g.Y(v), "control": "time", "r": j && Math.abs(g.Y(val[0]!) - g.Y(v)) < 28 ? 0 : 24, "value": x => 6 * g.u(x) / Math.log2(p.count!) }), _jsx(Label, { "x": left / 2, "y": y + 15, "text": name, "tone": tone, "size": 17, "width": left - 6, "strong": true }), _jsx("path", { "d": 'M' + left + ' ' + (y + 9) + 'H' + right, "stroke": faint, "strokeWidth": 18, "strokeLinecap": "butt" }), cells.map((c, k) => {
                            const start = prior, amt = j ? c.s : c.h;
                            prior += amt;
                            const x = B(start), end = B(k === cells.length - 1 ? v : prior);
                            const label = (c.lo === c.hi ? String(c.lo) : c.lo + '–' + c.hi) + ' · ' + clean(amt, 6);
                            return _jsxs("g", { "key": k, ...spot('part' + j + '-' + k, label), children: [_jsx("rect", { "x": x, "y": y, "width": Math.max(0, end - x), "height": 18, "fill": tone, "fillOpacity": k % 2 ? .72 : 1 }), block && !j && c.lo === c.hi && end - x > 33 && c.hi < 100 && _jsx(Tag, { "x": (x + end) / 2, "y": y + 14, "color": paper, "size": 14, "strong": true, children: '1/' + c.hi }), end - x > 4 && _jsx("path", { "d": 'M' + x + ' ' + y + 'v18', "stroke": paper, "strokeWidth": 1.3 })] });
                        }), block && _jsx("path", { "d": 'M' + B(rule) + ' ' + (y - 9) + 'v9m0 18v7m-4 -34h8', "stroke": ink, "strokeWidth": 1.9, "fill": "none" }), _jsx("circle", { "cx": B(v), "cy": y + 9, "r": 4.5, "fill": amber, "stroke": tone, "strokeWidth": 1.6 }), _jsx(Label, { "x": left + 68, "y": y + 44, "width": 138, "size": 18, "strong": true, "tone": tone, "text": clean(v, 7) }), _jsx(Label, { "x": right - (compact ? 84 : 126), "y": y + 44, "width": compact ? 167 : 248, "size": 16, "text": desc })] });
            }), _jsx(Options, { "control": "view", "selected": p.view!, "items": zh ? ['接下来的 n 项', '前 n 项'] : ['Next n terms', 'First n terms'], "x": 0, "w": w, "y": h - 15, "at": "keep" })] });
}
type Fit = ReturnType<typeof regression>;
// 这个小图专看原来的五点。五根竖线的起点都在零，横坐标也始终是原来五个。
function Residuals({ a, x, y, width, height, max, zh }: {
    a: Fit;
    x: number;
    y: number;
    width: number;
    height: number;
    max: number;
    zh: boolean;
}) {
    const X = (i: number) => x + width * (i + .5) / 5, z = y + height / 2;
    const Y = (i: number) => z - a.errors[i]! * (height / 2 - 9) / max;
    return _jsxs("g", { children: [_jsx(Label, { "x": x + width / 2, "y": y - 9, "width": width, "size": 16, "strong": true, "tone": teal, "text": zh ? '原来 5 点的残差 · 放大' : '5 residuals · zoom' }), _jsx(Guide, { "x": x, "y": z, "u": x + width, "v": z, "color": muted, "dash": false }), _jsx(Label, { "x": x - 11, "y": z + 5, "width": 20, "text": "0", "tone": muted, "size": 15 }), _jsx("polyline", { "points": seq(5).map(i => X(i) + ',' + Y(i)).join(' '), "stroke": teal, "strokeWidth": 2, "fill": "none", "strokeDasharray": "3 4" }), seq(5).map(i => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(i), "y": z, "u": X(i), "v": Y(i), "width": 3.4, "color": teal, "dash": false }), _jsx(Pin, { "x": X(i), "y": Y(i), "color": teal, "r": 4.8, "id": 'residual' + i, "word": 'x = ' + (i - 2) + ' · e = ' + clean(a.errors[i]!, 5) }), _jsx(Label, { "x": X(i), "y": y + height + 16, "width": width / 5 - 4, "text": String(i - 2), "tone": muted, "size": 15 })] }))] });
}
export function Regression({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = regression(p, t), err = !!p.errors, near = p.errors === 2;
    const variants = [a, ...counterpart ? [regression(counterpart, t)] : []];
    const dotXs = variants.map(q => q.dot.x), x0 = near ? -2.4 : Math.min(-3, ...dotXs), x1 = near ? 2.4 : Math.max(3, ...dotXs);
    const pad = .065 * (x1 - x0);
    const ys = variants.flatMap(q => err ? q.errors.slice(0, near ? 5 : 6) : [q.dot.y, 4, q.fit(-2), q.fit(2), q.fit(q.dot.x)]);
    const ymin = Math.min(-1, ...ys), ymax = Math.max(1, ...ys), margin = (ymax - ymin) * .12;
    const bottom = err ? h - 95 : compact ? 160 : 221;
    const g = plane(w, h, x0 - pad, x1 + pad, ymin - margin, ymax + margin, { left: 47, right: err ? 32 : compact ? 28 : 247, top: 55, bottom: h - bottom });
    const { X, Y } = g, xm = X(a.dot.x), ym = Y(a.dot.y);
    const limit = Math.max(...variants.flatMap(q => q.errors.slice(0, 5).map(Math.abs)), 1);
    const id = zh ? '斜率 ' : 'Slope ', mark = a.include ? (zh ? '6 点拟合' : '6-point fit') : (zh ? '5 点拟合' : '5-point fit');
    const hint = near ? (zh ? '沿原来的 x 看竖线，拟合线没变' : 'Read at the same x · fit unchanged') :
        err ? (zh ? '向上为正，向下为负' : 'Above zero is positive, below is negative') :
            (zh ? '橙点 ' : 'Orange ') + '(' + clean(a.dot.x, 5) + ', ' + clean(a.dot.y, 5) + ')  ' + (a.include ? (zh ? '参与拟合' : 'included') : (zh ? '未参与拟合' : 'excluded'));
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .16, "y": 23, "width": w * .29, "text": mark, "size": 17, "tone": muted }), _jsx(Label, { "x": w * .495, "y": 23, "width": w * .34, "text": 'R² = ' + clean(a.r2, 5), "size": 19, "tone": blue, "id": "score", "strong": true }), _jsx(Label, { "x": w * .837, "y": 23, "width": w * .30, "text": id + clean(a.slope, 5), "size": 17, "id": "k" }), _jsx(Guide, { "x": g.l, "y": Y(0), "u": g.r, "v": Y(0), "dash": false }), _jsx(Guide, { "x": X(0), "y": g.t, "u": X(0), "v": g.b, "dash": false, "color": faint }), _jsx(Label, { "x": g.r + 13, "y": Y(0) + 5, "text": "x", "width": 22, "size": 15, "tone": muted }), _jsx(Label, { "x": 22, "y": Y(0) + 5, "text": "0", "width": 38, "size": 15, "tone": muted }), _jsx(Label, { "x": 22, "y": Math.min(g.t + 2, Y(0) - 15), "text": err ? 'e' : 'y', "width": 38, "size": 16, "tone": muted }), _jsxs(Clipped, { "g": g, children: [!err && _jsxs("g", { children: [_jsx("rect", { "x": X(-2.3), "y": g.t, "width": 4.6 * g.sx, "height": g.b - g.t, "fill": teal, "fillOpacity": .065 }), _jsx(Guide, { "x": g.l, "y": Y(2), "u": g.r, "v": Y(2), "color": muted, "width": 1.8 }), _jsx(Guide, { "x": g.l, "y": Y(a.fit(g.x0)), "u": g.r, "v": Y(a.fit(g.x1)), "color": blue, "width": 2.8, "dash": false })] }), a.rows.map((q, i) => {
                        if (near && i === 5)
                            return null;
                        const e = a.errors[i]!, x = X(q.x), y = Y(err ? e : q.y), v = Y(err ? 0 : a.fit(q.x));
                        const word = '(' + q.x + ', ' + q.y + ') · e = ' + clean(e, 5), tone = i === 5 ? warm : teal;
                        return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": x, "y": v, "u": x, "v": v + (y - v) * (err || !a.include ? 1 : Math.min(1, (t - 1) / 2)), "color": tone, "width": err ? 4 : 2.6, "dash": false }), (i < 5 || err) && _jsx(Pin, { "x": x, "y": y, "color": err ? tone : ink, "r": err ? 6 : 4.8, "id": 'sample' + i, "word": word })] });
                    }), err && _jsx("polyline", { "fill": "none", "stroke": teal, "strokeWidth": 2.1, "strokeDasharray": "4 4", "points": a.errors.slice(0, 5).map((e, i) => X(i - 2) + ',' + Y(e)).join(' ') })] }), (g.sx > 28 ? [-2, -1, 0, 1, 2] : g.sx > 9 ? [-2, 2] : [0]).map(k => _jsx(Label, { "key": k, "x": X(k), "y": g.b + 20, "width": 34, "size": 15, "tone": muted, "text": String(k) })), !err && _jsxs("g", { children: [_jsx(Pin, { "x": xm, "y": ym, "color": warm, "id": "extra", "word": '(' + p.x + ', ' + p.y + ')', "r": 8, "outline": true }), _jsx(Drag, { "cx": xm, "cy": ym, "control": "x", "value": g.u, "vertical": { control: 'y', value: (_, y) => g.v(y) }, "fixed": true, "at": "end" }), Math.abs(a.dot.x) > 6 && _jsx(Label, { "x": xm, "y": g.b + 20, "width": 65, "text": clean(a.dot.x, 4), "tone": warm, "size": 15 }), !compact && _jsx(Arrow, { "x1": 409, "y1": 142, "x2": 434, "y2": 142, "color": muted, "width": 2 }), _jsx(Residuals, { "a": a, "x": compact ? 43 : 458, "y": compact ? 222 : 80, "width": compact ? 338 : 166, "height": compact ? 84 : 127, "max": limit, "zh": zh }), a.include && !compact && _jsx(Label, { "x": 242, "y": 47, "width": 320, "size": 15, "tone": muted, "text": zh ? '虚线是原拟合线 y = 2' : 'Dashed line · original fit y = 2' })] }), _jsx(Label, { "x": w / 2, "y": h - 45, "width": w - 18, "size": 16, "text": hint, "tone": err ? teal : warm }), _jsx(Options, { "control": "errors", "selected": p.errors!, "items": zh ? ['散点', '残差', '放大原来 5 点'] : ['Data', 'Residuals', 'Zoom original 5'], "x": 0, "w": w, "y": h - 14 })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */