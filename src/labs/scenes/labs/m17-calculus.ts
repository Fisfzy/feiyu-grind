// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-calculus.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {accumulation,punctured} from "../../../core/model/lecture/labs/limits.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,Arrow,blue,Drag,faint,Guide,ink,muted,paper,Pin,poly,type SceneProps,spot,teal,warm} from "./paper.js";
import {clean,Clipped,plane,space} from "./plot-paper.js";
import {extent,Label,Options} from "./step-paper.js";
// 在 ±ε 的真实交点处分段。δ 足够大时抛物线可能同时穿过上下边界。
function arcs(a: number, e: number, d: number) {
    const cuts = [-d, 0, d];
    for (const gap of [e, -e]) {
        if (a * a + gap < 0)
            continue;
        const root = -a - (a < 0 ? -1 : 1) * Math.sqrt(a * a + gap);
        for (const u of [root, -gap / root])
            if (Math.abs(u) < d)
                cuts.push(u);
    }
    const xs = [...new Set(cuts)].sort((x, y) => x - y);
    return xs.slice(1).map((v, i) => {
        const u = xs[i]!, m = (u + v) / 2;
        return { u, v, inside: Math.abs(m * (2 * a + m)) < e };
    });
}
function Distance({ x, y, width, title, v, limit, ratio, label, tone, show }: {
    x: number;
    y: number;
    width: number;
    title: string;
    v: number;
    limit: number;
    ratio: number;
    label: string;
    tone: string;
    show: boolean;
}) {
    const pos = (n: number) => x + width * (n / limit) / ratio;
    const end = pos(limit), color = v < limit ? tone : warm;
    const relation = v < limit ? ' < ' : v > limit ? ' > ' : ' = ';
    return _jsxs("g", { children: [_jsx(Label, { "x": x + width / 2, "y": y, "text": title, "tone": tone, "size": 16, "width": width }), _jsx("path", { "d": 'M' + x + ' ' + (y + 21) + 'H' + (x + width), "stroke": faint, "strokeWidth": 4 }), _jsx("path", { "d": 'M' + x + ' ' + (y + 21) + 'H' + end, "stroke": tone, "strokeOpacity": .24, "strokeWidth": 10, "strokeLinecap": "butt" }), _jsx(Guide, { "x": end, "y": y + 9, "u": end, "v": y + 32, "color": tone, "width": 2 }), show && _jsxs("g", { children: [_jsx("path", { "d": 'M' + x + ' ' + (y + 21) + 'H' + pos(v), "stroke": color, "strokeWidth": 3 }), _jsx("circle", { "cx": pos(v), "cy": y + 21, "r": 6, "fill": color, "stroke": paper, "strokeWidth": 2 })] }), _jsx(Label, { "x": x + width / 2, "y": y + 53, "width": width + 10, "size": 18, "strong": true, "tone": show ? color : muted, "text": (show ? clean(v, 6) + relation : '') + label + ' = ' + clean(limit, 6) })] });
}
export function Limit({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = punctured(p, t), other = counterpart ? punctured(counterpart, t) : a;
    const span = Math.max(a.d * 1.26, other.d * 1.26, a.best * 1.65, other.best * 1.65);
    const high = Math.max(a.e * 1.65, a.cap * 1.2, other.e * 1.65, other.cap * 1.2);
    const v = high > .45 ? Math.max(1.17, high) : high;
    const g = plane(w, h, -span, span, -v, v, { left: 51, right: compact ? 43 : 263, top: 59, bottom: compact ? 153 : 71 });
    const { X, Y } = g, F = (u: number) => u * (2 * a.a + u);
    const line = (u: number, v: number) => poly(80, i => { const m = u + (v - u) * i; return [X(m), Y(F(m))]; });
    const x = X(a.h), y = Y(a.error), bad = Math.abs(a.error) >= a.e;
    const r = Math.max(1.35, a.cap / a.e * 1.06, other.cap / other.e * 1.06);
    const verdict = t < 3 ? (zh ? '中心空着，只查两条蓝线之间' : 'Skip the center and both edges') :
        a.works ? (zh ? '开区间内，误差始终小于 ε' : 'Inside the open interval, the error stays below ε') :
            (zh ? '横向够近，纵向却越界' : 'Near enough in x, outside the band in y');
    const right = compact ? 218 : 423, bw = compact ? 164 : 196;
    const center = 'a = ' + clean(a.a, 6) + ' · L = ' + clean(a.L, 6);
    const point = 'f(a) = ' + clean(a.L + 1, 7) + (zh ? '  不检查' : '  excluded');
    const keyX = (text: string, size: number, at: number) => at - Math.min(w * .435, extent(text) * size) / 2 - 10;
    return _jsxs("g", { children: [_jsx("circle", { "cx": keyX(center, 19, w * .25 + 8), "cy": 19, "r": 6, "fill": paper, "stroke": ink, "strokeWidth": 2 }), _jsx(Label, { "x": w * .25 + 8, "y": 25, "width": w * .435, "text": center, "strong": true }), _jsx("circle", { "cx": keyX(point, 17, w * .764), "cy": 19, "r": 5.5, "fill": warm }), _jsx(Label, { "x": w * .764, "y": 25, "width": w * .435, "tone": warm, "size": 17, "text": point }), _jsx("rect", { "x": g.l, "y": Y(a.e), "width": g.r - g.l, "height": 2 * a.e * g.sy, "fill": teal, "fillOpacity": .13 }), _jsx("rect", { "x": X(-a.d), "y": g.t, "width": 2 * a.d * g.sx, "height": g.b - g.t, "fill": blue, "fillOpacity": .08 }), _jsx(Guide, { "x": g.l, "y": Y(0), "u": g.r, "v": Y(0), "dash": false }), _jsx(Guide, { "x": X(0), "y": g.t, "u": X(0), "v": g.b, "dash": false }), _jsx(Label, { "x": X(0), "y": g.t - 9, "width": 120, "size": 15, "text": "f \u2212 L", "tone": muted }), _jsx(Label, { "x": g.r + 23, "y": Y(0) + 5, "width": 41, "size": 15, "text": "x\u2212a", "tone": muted }), _jsxs(Clipped, { "g": g, children: [_jsx("polyline", { "points": line(-span, span), "fill": "none", "stroke": muted, "strokeWidth": 1.9 }), arcs(a.a, a.e, a.d).map(({ u, v, inside }, i) => _jsx("polyline", { "key": i, "points": line(u, v), "fill": "none", "stroke": inside ? blue : warm, "strokeWidth": inside ? 3.5 : 5, "strokeLinecap": "round" }))] }), [-1, 1].map(sign => _jsxs("g", { "key": sign, children: [_jsx(Guide, { "x": g.l, "y": Y(sign * a.e), "u": g.r, "v": Y(sign * a.e), "color": teal, "width": 2 }), a.e * g.sy > 11 && _jsx(Label, { "x": 27, "y": Y(sign * a.e) + 5, "text": sign < 0 ? '−ε' : '+ε', "width": 42, "tone": teal, "strong": true, "size": 16 }), _jsx(Guide, { "x": X(sign * a.d), "y": g.t, "u": X(sign * a.d), "v": g.b, "color": blue, "width": 1.8 }), _jsx(Pin, { "x": X(sign * a.d), "y": Y(0), "id": 'edge' + sign, "word": 'δ = ' + a.d, "r": 7, "color": blue, "outline": true }), _jsx("circle", { "cx": X(sign * a.d), "cy": Y(F(sign * a.d)), "r": 4.6, "stroke": blue, "fill": paper, "strokeWidth": 2 }), a.d * g.sx > 16 && _jsx(Label, { "x": X(sign * a.d), "y": g.b + 23, "text": sign < 0 ? '−δ' : '+δ', "width": 40, "size": 16, "strong": true, "tone": blue }), _jsx(Drag, { "cx": X(sign * a.d), "cy": Y(0), "control": "delta", "r": sign < 0 && a.d * g.sx < 15 ? 0 : 24, "value": x => Math.abs(g.u(x)), "fixed": true, "at": "end" })] })), Y(1) >= g.t && _jsx(Pin, { "x": X(0), "y": Y(1), "color": warm, "r": 5, "word": 'f(a) = ' + clean(a.L + 1, 7), "id": "defined" }), !!a.h && _jsxs("g", { children: [_jsx(Guide, { "x": X(0), "y": Y(0), "u": x, "v": Y(0), "color": blue, "width": 2.5, "dash": false }), _jsx(Guide, { "x": x, "y": Y(0), "u": x, "v": y, "color": bad ? warm : teal, "width": 2.2 }), _jsx(Guide, { "x": x, "y": y, "u": X(0), "v": y, "color": bad ? warm : teal }), _jsx(Pin, { "x": x, "y": y, "id": "check", "word": 'x = ' + clean(a.x, 7) + ' · Δy = ' + clean(a.error, 6), "color": bad ? warm : teal, "r": 7 })] }), _jsx(Pin, { "x": X(0), "y": Y(0), "id": "hole", "word": 'L = ' + clean(a.L, 6), "color": ink, "outline": true, "r": 6 }), _jsx(Distance, { "x": compact ? 17 : right, "y": compact ? 293 : 74, "width": bw, "title": (zh ? '横向距离' : 'Input gap') + '  |x−a|', "v": Math.abs(a.h), "limit": a.d, "ratio": 1.35, "label": "\u03B4", "tone": blue, "show": !!a.h }), _jsx(Distance, { "x": right, "y": compact ? 293 : 175, "width": bw, "title": (zh ? '纵向误差' : 'Output gap') + '  |f−L|', "v": Math.abs(a.error), "limit": a.e, "ratio": r, "label": "\u03B5", "tone": teal, "show": !!a.h }), _jsx(Label, { "x": w / 2, "y": h - 16, "width": w - 15, "size": 18, "strong": true, "tone": t < 3 ? ink : a.works ? teal : warm, "text": (t >= 3 && !a.works ? 'x = ' + clean(a.x, 6) + '   ' : '') + verdict })] });
}
// 上下两图同时读一个 x。橙箭头只指示运动方向，速度读中间相乘的两个数。
export function AreaRate({ p, t, zh, compact, counterpart }: SceneProps) {
    const a = accumulation(p, t), { w, h } = space(compact), d = p.span!;
    const span = Math.max(d, counterpart?.span ?? 0);
    const modes = [p, ...counterpart ? [counterpart] : []];
    const hi = Math.max(...modes.map(q => q.square ? q.span! ** 2 : q.span!));
    const lo = Math.min(...modes.map(q => q.square ? 0 : -q.span!));
    const y = hi + hi * hi / 2, low = lo < -1 ? -.5 : lo + lo * lo / 2;
    const mid = compact ? 184 : 142;
    const g = plane(w, h, lo, hi, Math.min(0, 1 + lo) - .1 * (1 + hi), 1.22 * (1 + hi), { left: 46, right: 37, top: 39, bottom: h - mid + 39 });
    const b = plane(w, h, -span, span, low - .1 * y, y * 1.1, { left: 46, right: 37, top: mid + 55, bottom: 76 });
    const x = b.X(a.x), v = b.Y(a.area), edge = g.X(a.u), height = g.Y(a.height);
    const dot = poly(144, f => { const q = accumulation(p, 6 * f); return [b.X(q.x), b.Y(q.area)]; });
    const z = g.Y(0), move = Math.sign(a.dx);
    const arrowX = move > 0 ? Math.min(g.r - 36, edge) : Math.max(g.l + 36, edge);
    const dir = a.dx === 0 ? (zh ? '上限停住' : 'Bound stops') : a.dx < 0 ? (zh ? '上限往左' : 'Bound moves left') : (zh ? '上限往右' : 'Bound moves right');
    const speed = clean(a.dx, 5), rate = clean(a.rate, 5);
    const x0 = Math.max(-d, a.x - d * .22), x1 = Math.min(d, a.x + d * .22);
    const tangent = (xx: number) => b.Y(a.area + (xx - a.x) * a.rate);
    const names = zh ? ['边缘高度', '上限速度', '面积变化率'] : ['Edge height', 'Bound speed', 'Area slope'];
    const signed = (from: number, to: number, color: string) => _jsx("path", { "d": 'M' + g.X(from) + ' ' + z + 'V' + g.Y(1 + from) + 'L' + g.X(to) + ' ' + g.Y(1 + to) + 'V' + z + 'Z', "fill": color, "fillOpacity": .25, "stroke": color, "strokeWidth": 1 });
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .17, "y": 24, "width": w * .31, "size": 18, "strong": true, "tone": teal, "text": 'u = ' + clean(a.u, 5), "id": "upper" }), _jsx(Label, { "x": w * .51, "y": 24, "width": w * .34, "size": 17, "tone": warm, "strong": true, "text": dir }), _jsx(Label, { "x": w * .84, "y": 24, "width": w * .28, "size": 18, "text": 'A = ' + clean(a.area, 5), "id": "area" }), _jsx(Guide, { "x": g.l, "y": z, "u": g.r, "v": z, "dash": false }), _jsx(Guide, { "x": g.X(0), "y": g.t, "u": g.X(0), "v": g.b, "dash": false }), _jsx(Label, { "x": g.r + 16, "y": z + 4, "text": "s", "width": 25, "size": 16, "tone": muted }), _jsx(Label, { "x": 24, "y": g.t + 10, "text": "1+s", "width": 40, "size": 16, "tone": muted }), _jsx(Guide, { "x": g.l, "y": g.Y(1 + lo), "u": g.r, "v": g.Y(1 + hi), "color": ink, "dash": false, "width": 2.4 }), signed(0, Math.max(-1, a.u), a.u >= 0 ? teal : warm), a.u < -1 && signed(-1, a.u, teal), _jsx(Guide, { "x": edge, "y": z, "u": edge, "v": height, "color": teal, "dash": false, "width": 4 }), _jsx(Pin, { "x": edge, "y": height, "word": 'u = ' + clean(a.u, 5), "id": "limit", "color": teal }), move ? _jsx(Arrow, { "x1": arrowX, "y1": g.b + 12, "x2": arrowX + move * 36, "y2": g.b + 12, "color": warm, "width": 3.5 }) : _jsx("circle", { "cx": edge, "cy": g.b + 12, "r": 5, "stroke": warm, "fill": paper, "strokeWidth": 3 }), _jsx(Guide, { "x": edge, "y": z, "u": edge, "v": g.b + 12, "color": warm }), [clean(a.height, 5), speed, rate].map((s, i) => _jsxs("g", { "key": i, ...spot(['height', 'speed', 'rateValue'][i]!, names[i] + ' ' + s), children: [_jsx(Label, { "x": w * (i + .5) / 3, "y": mid + 3, "width": w * .29, "text": names[i]!, "size": 16, "tone": muted }), _jsx(Label, { "x": w * (i + .5) / 3, "y": mid + 29, "width": w * .27, "text": s, "size": 22, "strong": true, "tone": [teal, warm, blue][i]! }), i > 0 && _jsx(Label, { "x": w * i / 3, "y": mid + 21, "width": 26, "text": i === 1 ? '×' : '=', "size": 21 })] })), _jsx(Guide, { "x": b.l, "y": b.Y(0), "u": b.r, "v": b.Y(0), "dash": false }), _jsx(Guide, { "x": b.X(0), "y": b.t, "u": b.X(0), "v": b.b, "dash": false }), _jsx(Label, { "x": 24, "y": b.t + 9, "text": "A", "width": 34, "size": 17, "tone": blue }), _jsx(Label, { "x": b.r + 17, "y": b.Y(0) + 5, "text": "x", "width": 26, "size": 16, "tone": muted }), _jsx("polyline", { "points": dot, "stroke": blue, "fill": "none", "strokeWidth": 2.8 }), _jsxs(Clipped, { "g": b, children: [_jsx(Guide, { "x": b.l, "y": tangent(-span), "u": b.r, "v": tangent(span), "color": warm, "width": 2 }), _jsx(Arrow, { "x1": b.X(x0), "x2": b.X(x1), "y1": tangent(x0), "y2": tangent(x1), "color": warm, "width": 3.4 }), p.square && Math.abs(a.x) * b.sx > 13 && _jsxs("g", { children: [_jsx(Guide, { "x": x, "y": v, "u": b.X(-a.x), "v": v, "color": teal }), _jsx("circle", { "cx": b.X(-a.x), "cy": v, "r": 5, "fill": paper, "stroke": teal, "strokeWidth": 2 })] })] }), _jsx(Guide, { "x": x, "y": v, "u": x, "v": b.b + 3, "color": blue }), _jsx("circle", { "cx": x, "cy": v, "r": 10, "fill": amber }), _jsx(Pin, { "x": x, "y": v, "color": blue, "word": 'A′ = ' + rate, "id": "rate", "r": 6 }), _jsx(Label, { "x": Math.max(58, Math.min(w - 58, x)), "y": b.b + 35, "width": 108, "text": 'x = ' + clean(a.x, 5), "size": 16, "tone": blue, "strong": true }), _jsx(Drag, { "cx": x, "cy": v, "control": "time", "value": x => 3 * (1 + b.u(x) / d) }), _jsx(Options, { "selected": p.square!, "control": "square", "items": ['u = x', 'u = x²'], "x": 0, "w": w, "y": h - 15, "at": "keep" })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */