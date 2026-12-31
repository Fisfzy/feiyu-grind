// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/dynamics-map.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {levels} from "../../../core/model/lecture/labs/dynamics-map.js";
import {useMemo} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,Arrow,blue,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,FreePoint,plane,space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export {Logistic} from "./m17-map.js";
function gasket(n: number) {
    const visit = (x: number, y: number, s: number, j: number): string => {
        if (!j)
            return `M${x} ${y}l${-s / 2} ${s}h${s}Z`;
        const d = s / 2;
        return visit(x, y, d, j - 1) + visit(x - d / 2, y + d, d, j - 1) + visit(x + d / 2, y + d, d, j - 1);
    };
    return visit(128, 0, 256, n);
}
function parameterPlane() {
    const shade = ['', '', '', ''];
    for (let j = 0; j < 96; j++)
        for (let i = 0; i < 96; i++) {
            const x = (i + .5) / 32 - 2, y = 1.5 - (j + .5) / 32;
            let a = 0, b = 0, n = 0;
            while (n < 40 && a * a + b * b <= 4) {
                [a, b] = [a * a - b * b + x, 2 * a * b + y];
                n++;
            }
            if (n < 3)
                continue;
            const bucket = a * a + b * b <= 4 ? 3 : n <= 4 ? 0 : n <= 8 ? 1 : 2;
            shade[bucket] += `M${i} ${j}h1.02v1.02h-1.02Z`;
        }
    return shade;
}
// 左边保留上一轮，右边是它缩小一半的三份。先分别画三个角，再数总块数。
function Copies({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = levels(p, t);
    const unit = useMemo(() => gasket(Math.max(0, a.n - 1)), [a.n]);
    const height = compact ? 131 : 124, size = height * 2 / Math.sqrt(3), top = compact ? 106 : 81;
    const left = w * .237, right = w * .763, mid = top + height / 2;
    const at = (x: number, y: number, scale = 1) => 'translate(' + (x - size * scale / 2) + ' ' + y + ') scale(' + (scale * size / 256) + ' ' + (scale * height / 256) + ')';
    const title = (n: number) => (zh ? '第 ' + n + ' 轮 · ' : 'Step ' + n + ' · ') + 3 ** n + (zh ? ' 块' : ' copies');
    const info = (zh ? '边长 ' : 'Side ') + (a.n ? '1/' + a.scale : '1') + (zh ? ' · 面积还剩 ' : ' · area left ') + clean(a.area, 5) + '%';
    return _jsxs("g", { children: [a.n ? _jsxs("g", { children: [_jsx(Label, { "x": left, "y": top - 16, "width": w * .45, "text": title(a.n - 1), "tone": muted, "size": 17 }), _jsx("path", { "d": unit, "transform": at(left, top), "fill": blue, "opacity": .78 }), _jsx(Label, { "x": right, "y": top - 16, "width": w * .46, "text": title(a.n), "tone": blue, "size": 18, "strong": true, "id": "count" }), [[right, top], [right - size / 4, mid], [right + size / 4, mid]].map(([x, y], i) => _jsx("path", { "key": i, "d": unit, "transform": at(x!, y!, .5), "fill": i === 0 ? teal : blue, "opacity": i === 1 ? .7 : 1, ...spot('copy' + i, (i + 1) + ' · ' + title(a.n - 1)) })), _jsx("path", { "d": 'M' + (right - size / 4) + ' ' + mid + 'h' + size / 2 + 'l' + (-size / 4) + ' ' + height / 2 + 'Z', "fill": amber, "fillOpacity": .18, "stroke": warm, "strokeDasharray": "4 5", "strokeWidth": 1.3 }), _jsx(Label, { "x": w / 2, "y": mid - 8, "width": 60, "text": "\u00D7 3", "size": 18, "strong": true, "tone": teal }), _jsx(Arrow, { "x1": w * .443, "x2": w * .557, "y1": mid + 6, "y2": mid + 6, "color": teal, "width": 2.6 })] }) : _jsxs("g", { children: [_jsx("path", { "d": unit, "transform": at(w / 2, top), "fill": blue }), _jsx(Label, { "x": w / 2, "y": top - 14, "width": w - 22, "text": title(0), "size": 18, "strong": true, "id": "count" })] }), _jsx(Label, { "x": w / 2, "y": top + height + (compact ? 36 : 28), "text": info, "width": w - 14, "size": 17, "tone": ink, "id": "area" }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 81 : 61), "text": zh ? '极限维数   ln 3 / ln 2 ≈ 1.58496' : 'Limit dimension   ln 3 / ln 2 ≈ 1.58496', "size": 17, "strong": true, "tone": teal, "id": "dim", "width": w - 22 }), seq(8).map(j => {
                const x = w * (j + .5) / 8, current = p.depth === j + 1;
                return _jsxs("g", { "key": j, children: [_jsx(Tag, { "x": x, "y": h - 19, "size": 18, "color": current ? blue : muted, "strong": current, children: j + 1 }), current && _jsx("path", { "d": 'M' + (x - 11) + ' ' + (h - 11) + 'h22', "stroke": blue, "strokeWidth": 2.5 }), _jsx(Tap, { "x": x, "y": h - 24, "control": "depth", "label": (zh ? '细分 ' : 'Depth ') + (j + 1), "value": j + 1, "w": w / 8, "h": 39 })] });
            })] });
}
function Escape({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = levels(p, t), mandel = useMemo(parameterPlane, []);
    // 按所选迭代上限确定整段轨迹的尺，越界前后圆的大小及两条半径尺都不跳变。
    const view = useMemo(() => counterpart?.mode ? [levels(p, 8), levels(counterpart, 8)] : [levels(p, 8)], [p.real, p.imag, p.iter, counterpart?.mode, counterpart?.real, counterpart?.imag, counterpart?.iter]);
    const size = compact ? 165 : 148, top = compact ? 86 : 65, left = w * .249, right = w * .75;
    const frame = (c: number) => ({ top, bottom: h - top - size, left: c - size / 2, right: w - c - size / 2, equal: true });
    const m = Math.max(1.7, ...[p, ...counterpart?.mode ? [counterpart] : []].map(k => Math.max(Math.abs(k.real! + .5), Math.abs(k.imag!)) * 1.13));
    const L = Math.max(2.94, ...view.flatMap(q => q.points.map(([x, y]) => 1.12 * Math.max(Math.abs(x), Math.abs(y)))));
    const c = plane(w, h, -m - .5, m - .5, -m, m, frame(left));
    const g = plane(w, h, -L, L, -L, L, frame(right));
    const k = a.escape || a.k, last = a.points[k]!, first = a.points[Math.max(0, k - 1)]!;
    const word = 'c = (' + clean(p.real!, 5) + ', ' + clean(p.imag!, 5) + ')';
    const caption = !k ? (zh ? '从 z₀ = 0 开始' : 'Start at z₀ = 0') : a.escape ? (zh ? '第 ' + k + ' 步逃逸' : 'Escaped at ' + k) :
        (zh ? '前 ' + k + ' 步未越界，尚不能确定' : 'No escape in ' + k + ' · undecided');
    const radii = [Math.hypot(...first), Math.hypot(...last)];
    const bound = Math.max(3, ...view.flatMap(q => q.points.slice(-2).map(pt => Math.hypot(...pt) * 1.06)));
    const start = compact ? 77 : 123, end = w - (compact ? 101 : 143), B = (v: number) => start + (end - start) * v / bound;
    const y0 = top + size + (compact ? 37 : 34), gap = compact ? 34 : 25;
    return _jsxs("g", { children: [_jsx(Label, { "x": left, "y": top - 11, "text": zh ? '参数 c · 底图 40 步' : 'c map · 40 steps', "width": w * .46, "tone": blue, "strong": true, "size": 16 }), _jsx(Label, { "x": right, "y": top - 11, "text": zh ? '轨迹 z · 圈半径 2' : 'z orbit · radius 2', "width": w * .46, "tone": warm, "strong": true, "size": 16 }), _jsx("g", { "transform": 'translate(' + c.X(-2) + ' ' + c.Y(1.5) + ') scale(' + c.sx / 32 + ')', children: mandel.map((d, i) => _jsx("path", { "key": i, "d": d, "opacity": [.09, .18, .36, .78][i], "fill": blue })) }), [c, g].map((q, i) => _jsxs("g", { "key": i, children: [_jsx("rect", { "x": q.l, "y": q.t, "width": q.r - q.l, "height": q.b - q.t, "fill": "none", "stroke": faint }), _jsx(Guide, { "x": q.l, "y": q.Y(0), "u": q.r, "v": q.Y(0), "color": muted, "dash": false, "width": 1.2 }), _jsx(Guide, { "x": q.X(0), "y": q.t, "u": q.X(0), "v": q.b, "color": muted, "dash": false, "width": 1.2 })] })), _jsx(FreePoint, { "g": c, "x": p.real!, "y": p.imag!, "xkey": "real", "ykey": "imag", "tone": teal, "label": word }), _jsx("circle", { "cx": g.X(0), "cy": g.Y(0), "r": 2 * g.sx, "fill": teal, "fillOpacity": .06, "stroke": teal, "strokeDasharray": "5 4", "strokeWidth": 2.1 }), _jsx("polyline", { "points": a.points.map(([x, y]) => g.X(x) + ',' + g.Y(y)).join(' '), "fill": "none", "stroke": warm, "strokeWidth": 1.8, "opacity": .66 }), k > 0 && _jsxs("g", { children: [_jsx(Guide, { "x": g.X(first[0]), "y": g.Y(first[1]), "u": g.X(last[0]), "v": g.Y(last[1]), "color": warm, "dash": false, "width": 3 }), _jsx("circle", { "cx": g.X(first[0]), "cy": g.Y(first[1]), "r": 4, "fill": paper, "stroke": warm, "strokeWidth": 2 })] }), _jsx(Pin, { "x": g.X(last[0]), "y": g.Y(last[1]), "color": warm, "r": 5.3, "id": "z", "word": 'z = (' + last.map(v => clean(v, 4)).join(', ') + ')' }), radii.map((r, j) => {
                const y = y0 + j * gap, tone = j && a.escape ? warm : j ? blue : muted;
                if (!k && !j)
                    return null;
                const rounded = clean(r, 6), value = rounded === '2' ? '|z|' : rounded;
                const relation = j && a.escape ? ' > 2' : r === 2 ? ' = 2' : ' < 2';
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": start / 2, "y": y + 5, "width": start - 5, "text": (zh ? '第 ' + (k + j - 1) + ' 步' : 'Step ' + (k + j - 1)), "size": 16, "tone": tone }), _jsx("rect", { "x": start, "y": y - 5, "width": end - start, "height": 10, "fill": faint }), _jsx("rect", { "x": start, "y": y - 5, "width": B(r) - start, "height": 10, "fill": tone }), _jsx(Label, { "x": (end + w) / 2, "y": y + 6, "width": w - end - 6, "text": value + relation, "size": 16, "tone": tone, "strong": !!j })] });
            }), _jsx(Guide, { "x": B(2), "y": y0 - 11, "u": B(2), "v": y0 + gap + 11, "color": ink, "width": 1.9, "dash": false }), compact ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h - 46, "text": word, "width": w - 16, "tone": teal, "size": 16 }), _jsx(Label, { "x": w / 2, "y": h - 14, "text": caption, "width": w - 16, "tone": a.escape ? warm : ink, "strong": true, "size": 18, "id": "escape" })] }) : _jsxs("g", { children: [_jsx(Label, { "x": w * .245, "y": h - 13, "text": word, "width": w * .45, "tone": teal, "size": 17 }), _jsx(Label, { "x": w * .73, "y": h - 13, "text": caption, "width": w * .51, "tone": a.escape ? warm : ink, "strong": true, "size": 18, "id": "escape" })] })] });
}
export function Fractal(props: SceneProps) {
    const { p, compact, zh } = props, { w } = space(compact);
    return _jsxs("g", { children: [_jsx(Options, { "x": 8, "w": w - 16, "y": 21, "control": "mode", "selected": p.mode!, "items": zh ? ['自相似三角形', 'Mandelbrot 集'] : ['Self-similar triangle', 'Mandelbrot'], "at": "keep" }), p.mode ? _jsx(Escape, { ...props }) : _jsx(Copies, { ...props })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */