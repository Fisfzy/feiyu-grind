// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/math-curves.tsx.
import { fmt, tex } from "../../../core/model/lecture/labs/lab-kit.js";
import { arcAngles, mapping,taylor } from "../../../core/model/lecture/labs/math-curves.js";
import { digits,niceTop } from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import type { SceneProps } from "./paper.js";
import { blue, Drag, faint, Guide, ink, MathLine, muted, Pin, poly, seq, spot,Tag, teal, warm } from "./paper.js";
function Transform({ p, t, zh, uid, compact, counterpart }: SceneProps) {
    const { x, y, k, h } = mapping(p, t);
    const w = compact ? 400 : 640, ox = w / 2, oy = compact ? 289 : 227;
    const radius = Math.max(2.1, Math.abs(p.original!), Math.abs(counterpart?.original ?? 0));
    const reach = (q: typeof p) => Math.abs(q.shift!) + radius / Math.min(q.factor!, 1);
    const bound = niceTop(Math.max(radius, reach(p), counterpart ? reach(counterpart) : 0));
    const top = niceTop(radius * radius);
    const u = (w - 106) / (2 * bound), v = (oy - 44) / top;
    const X = (x: number) => ox + u * x, Y = (y: number) => oy - v * y;
    return _jsxs("g", { children: [_jsx("defs", { children: _jsx("clipPath", { "id": uid + 'window', children: _jsx("rect", { "x": "14", "width": w - 28, "y": "20", "height": oy + 6 }) }) }), [-1, -.5, 0, .5, 1].map(j => j * bound).map(i => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(i), "y": oy, "u": X(i), "v": 27, "color": i === 0 ? muted : faint, "dash": false }), _jsx(Tag, { "x": X(i), "y": oy + 21, "color": muted, "size": 15, children: i })] })), [0, top / 2, top].map(i => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(-bound), "y": Y(i), "u": X(bound), "v": Y(i), "color": i === 0 ? muted : faint, "dash": false }), !!i && _jsx(Tag, { "x": X(-bound) - 14, "y": Y(i) + 5, "color": muted, "size": 15, children: i })] })), _jsx(Tag, { "x": X(bound) + 17, "y": oy + 5, children: "x" }), _jsx(Tag, { "x": 17, "y": 30, children: "y" }), _jsx("g", { "clipPath": `url(#${uid}window)`, children: [0, t].map((time, i) => _jsx("polyline", { "key": i, "points": poly(120, f => {
                        const v = mapping(p, time, (2 * f - 1) * Math.sqrt(top));
                        return [X(v.x), Y(v.y)];
                    }), "fill": "none", "strokeWidth": i ? 3.2 : 2.2, "stroke": i ? blue : warm, "strokeDasharray": i ? undefined : '6 4', ...spot(i ? 'shift' : 'input', i ? `k=${fmt(k)}, h=${fmt(h)}` : 'f(u)=u²', 'line') })) }), _jsx(Guide, { "x": X(p.original!), "y": Y(y), "u": X(x), "v": Y(y), "color": teal }), _jsx(Guide, { "x": X(x), "y": Y(y), "u": X(x), "v": oy, "color": blue }), _jsx(Pin, { "x": X(p.original!), "y": Y(y), "id": "source", "word": `u = ${p.original}`, "color": warm, "outline": true, "r": 8 }), _jsx(Pin, { "x": X(x), "y": Y(y), "id": "image", "word": `(${fmt(x)}, ${fmt(y)})` }), _jsx(MathLine, { "x": ox, "y": oy + 57, "w": w - 22, "math": tex `f(u)=u^2\qquad ${k === 1 ? '' : fmt(k, 2)}${h === 0 ? 'x' : `(x${h < 0 ? '+' : '-'}${fmt(Math.abs(h), 2)})`}=${fmt(p.original!)}`, "size": 18 }), compact && _jsx(Tag, { "x": ox, "y": 383, "color": warm, "size": 16, children: zh ? '虚线是原来的图像' : 'Dashes show the original curve' }), _jsx(Drag, { "cx": X(p.original!), "cy": Y(y), "control": "original", "value": xx => (xx - ox) / u })] });
}
const rad = Math.PI / 180;
function Inscribed({ p, t, zh, compact }: SceneProps) {
    const { arc, position } = arcAngles(p, t), cx = compact ? 198 : 208, cy = compact ? 176 : 158, r = compact ? 131 : 121;
    const X = (a: number, d = r) => cx + d * Math.cos(a * rad), Y = (a: number, d = r) => cy - d * Math.sin(a * rad);
    const a = arc / 2, px = X(position), py = Y(position), ax = X(a), ay = Y(a), by = Y(-a);
    const boundary = 12 + a, last = boundary + (360 - 2 * boundary) * p.travel!;
    const angle = (x: number, y: number) => { const z = (Math.atan2(cy - y, x - cx) / rad + 360) % 360; return 5 * (z - boundary) / (last - boundary); };
    const wedge = (x: number, y: number, radius: number) => {
        const start = Math.atan2(ay - y, ax - x), stop = Math.atan2(by - y, ax - x);
        return `M${x} ${y}l${radius * Math.cos(start)} ${radius * Math.sin(start)}A${radius} ${radius} 0 0 1 ${x + radius * Math.cos(stop)} ${y + radius * Math.sin(stop)}Z`;
    };
    return _jsxs("g", { children: [_jsx("circle", { "cx": cx, "cy": cy, "r": r, "fill": "none", "stroke": muted, "strokeWidth": 1.6 }), _jsx("path", { "d": `M${ax} ${ay}A${r} ${r} 0 0 1 ${ax} ${by}`, "stroke": teal, "fill": "none", "strokeWidth": 5, ...spot('AB', `AB · ${fmt(arc)}°`, 'line') }), _jsx("path", { "d": `M${ax} ${ay}L${cx} ${cy}L${ax} ${by}`, "fill": "none", "stroke": warm, "strokeDasharray": "6 4", "strokeWidth": 2 }), _jsx("path", { "d": wedge(cx, cy, 25), "stroke": warm, "fill": warm, "fillOpacity": .16, ...spot('aob', `∠AOB = ${fmt(arc)}°`) }), _jsx("path", { "d": `M${ax} ${ay}L${px} ${py}L${ax} ${by}`, "fill": "none", "stroke": blue, "strokeWidth": 2.8 }), _jsx("path", { "d": wedge(px, py, 23), "stroke": blue, "fill": blue, "fillOpacity": .24, ...spot('apb', `∠APB = ${fmt(arc / 2)}°`) }), _jsx(Tag, { "x": cx - 14, "y": cy + 6, "color": warm, children: "O" }), [a, -a, position].map((q, i) => _jsxs("g", { "key": i, children: [_jsx(Pin, { "x": X(q), "y": Y(q), "id": 'abc' + i, "word": `${'ABP'[i]} · ${fmt(q)}°`, "color": i === 2 ? blue : teal, "r": i === 2 ? 7 : 4 }), _jsx(Tag, { "x": X(q, r + 19), "y": Y(q, r + 19) + 6, "color": i === 2 ? blue : ink, "strong": true, children: 'ABP'[i] })] })), _jsxs(Tag, { "x": compact ? 200 : 501, "y": compact ? 373 : 142, "color": warm, children: ["\u2220AOB\u3000", fmt(arc), "\u00B0"] }), !compact && _jsx(Tag, { "x": 501, "y": 188, "color": teal, "size": 17, children: zh ? '盯住右边的弧 AB' : 'Watch the arc AB' }), _jsx(Drag, { "cx": px, "cy": py, "control": "time", "value": angle })] });
}
function Taylor({ p, t, zh, compact }: SceneProps) {
    const w = compact ? 400 : 640, ox = w / 2 + 13, base = compact ? 294 : 222, xx = p.point!, v = taylor(p, t);
    const bound = Math.max(3.2, Math.ceil(Math.abs(xx) * 2) / 2);
    const u = (w - 108) / (2 * bound), points = seq(241).map(i => taylor(p, t, bound * (i - 120) / 120).value);
    const low = Math.min(-1, ...points, v.value), high = Math.max(1, ...points, v.value);
    // 保住 cos x 的振幅，超过 ±1 的部分另用有标记的压缩刻度，真实值仍从多项式读。
    const compressed = high - low > 7;
    const scale = (n: number) => compressed && Math.abs(n) > 1 ? Math.sign(n) * (1 + Math.log10(Math.abs(n)) * .55) : n;
    const a = scale(low) - .15, b = scale(high) + .15;
    const X = (x: number) => ox + x * u, Y = (y: number) => base - (scale(y) - a) / (b - a) * (base - 51);
    const marks = [-1, 0, 1, ...[low, high].filter(z => Math.abs(Y(z) - Y(Math.sign(z))) > 23)];
    return _jsxs("g", { children: [_jsx("path", { "d": `M${X(-bound)} ${Y(0)}H${X(bound)}M${ox} 43V${base}`, "stroke": muted, "strokeWidth": 1.5, "fill": "none" }), [-1, -.5, 0, .5, 1].map(q => q * bound).map(q => _jsx(Tag, { "key": q, "x": X(q), "y": base + 20, "color": muted, "size": 16, children: q })), marks.map(q => _jsx(Tag, { "key": q, "x": X(-bound) - 7, "y": Y(q) + 5, "anchor": "end", "color": muted, "size": 16, children: digits(q, 3) })), _jsx(Tag, { "x": X(bound) + 31, "y": base + 20, "color": muted, "size": 16, children: "x" }), compressed && _jsx(_Fragment, { children: [[-1, 1].map(q => _jsx(Guide, { "key": q, "x": X(-bound), "y": Y(q), "u": X(bound), "v": Y(q), "color": faint })), _jsx(Tag, { "x": ox, "y": base + 84, "color": muted, "size": 15, children: zh ? '±1 以外的纵轴用对数刻度' : 'Log spacing beyond ±1 on y' })] }), _jsx(Tag, { "x": w * .29, "y": 25, "color": muted, children: "cos x" }), _jsx(Tag, { "x": w * .69, "y": 25, "color": blue, "strong": true, children: zh ? `${v.order} 次多项式` : `Degree ${v.order}` }), _jsx("polyline", { "points": poly(180, f => [X((2 * f - 1) * bound), Y(Math.cos((2 * f - 1) * bound))]), "fill": "none", "stroke": ink, "strokeDasharray": "6 4", "strokeWidth": 2.5, ...spot('cos', 'cos x', 'line') }), _jsx("polyline", { "points": points.map((z, i) => [X((i - 120) * bound / 120), Y(z)].join(',')).join(' '), "fill": "none", "stroke": blue, "strokeWidth": 3, ...spot('series', `P${v.order}`, 'line') }), _jsx(Guide, { "x": X(xx), "y": 46, "u": X(xx), "v": base, "color": teal }), _jsx(Guide, { "x": X(xx), "y": Y(v.value), "u": X(xx), "v": Y(Math.cos(xx)), "width": 4, "color": warm, "dash": false }), _jsx(Pin, { "x": X(xx), "y": Y(Math.cos(xx)), "color": ink, "id": "actual", "word": 'cos x = ' + fmt(Math.cos(xx), 6), "outline": true, "r": 8 }), _jsx(Pin, { "x": X(xx), "y": Y(v.value), "id": "probe", "word": `P${v.order} = ${fmt(v.value, 6)}` }), _jsx(MathLine, { "x": ox, "y": base + 51, "w": w - 10, "h": 34, "math": tex `x=${fmt(xx)}\quad P_{${v.order}}(x)${v.order === 0 ? '=' : '\\approx'}${fmt(v.value, 5)}` }), _jsx(Drag, { "cx": X(xx), "cy": Y(v.value), "control": "point", "value": x => (x - ox) / u })] });
}
export const curveViews = { transform: Transform, inscribed: Inscribed, taylor: Taylor };
