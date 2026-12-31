// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/numerical.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {cubic,interpolation,rootIssue,rootTrace,rungeFn} from "../../../core/model/lecture/labs/numerical.js";
import {optimizePath,optName,polygon} from "../../../core/model/lecture/labs/numerical-opt.js";
import {evolution} from "../../../core/model/lecture/labs/numerical-step.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,Guide,ink,MathLine,muted,Pin,poly,type SceneProps,seq,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Axes,clean,Clipped,Grip,plane,space} from "./plot-paper.js";
import {Label,Options,Scale} from "./step-paper.js";
function Newton({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = rootTrace(p, t), n = a.rows.length - 1;
    // 学生把两端拉反后仍要够得着两个点。保留原次序，让他自己把区间调回来。
    const starts = a.bisect ? [p.lo!, p.hi!] : [p.x!];
    const both = [...a.rows, ...(counterpart ? rootTrace(counterpart, t).rows : [])];
    const L = Math.min(-2.15, ...both.map(r => r.x - .2), ...starts);
    const R = Math.max(1.6, ...both.map(r => r.x + .2), ...starts);
    const D = Math.min(-2.7, ...both.map(r => 1.1 * r.y)), U = Math.max(3.8, ...both.map(r => 1.1 * r.y));
    const g = plane(w, h, L, R, D, U, { top: 46, bottom: 104, left: Math.max(-D, U) >= 1e5 ? 76 : 51 }), { X, Y } = g;
    const repeat = !a.bisect && n >= 2 && a.rows[n - 1]!.x !== a.x && a.x === a.rows[n - 2]!.x;
    const tail = a.rows.slice(-4).map(r => clean(r.x, 6)).join(' → ');
    return _jsxs("g", { children: [_jsx(Options, { "x": w * .05, "w": w * .9, "y": 22, "control": "bisect", "selected": p.bisect!, "items": zh ? ['牛顿法', '二分法'] : ['Newton', 'Bisection'], "at": "keep" }), _jsx(Axes, { "g": g, "x": "x", "y": "", "xs": R - L > 10 ? [L, (L + R) / 2, R] : [-2, -1, 0, 1], "ys": [.75 * D, 0, .8 * U] }), _jsxs(Clipped, { "g": g, children: [a.bisect && !a.issue && _jsx("rect", { "x": X(a.lo), "width": Math.max(1, X(a.hi) - X(a.lo)), "y": g.t, "height": g.b - g.t, "fill": teal, "opacity": ".17" }), _jsx("polyline", { "points": poly(360, f => { const x = L + f * (R - L); return [X(x), Y(cubic(x))]; }), "stroke": blue, "fill": "none", "strokeWidth": 2.8, ...spot('cubic', 'f(x) = x³ − 2x + 2') }), a.rows.slice(-8).map((r, i, rows) => {
                        const next = rows[i + 1], active = i >= rows.length - 2;
                        return _jsxs("g", { "key": i, "opacity": active ? 1 : .38, children: [_jsx(Guide, { "x": X(r.x), "y": Y(0), "u": X(r.x), "v": Y(r.y), "color": teal, "width": 2 }), next && !a.bisect && _jsx(Guide, { "x": X(r.x), "y": Y(r.y), "u": X(next.x), "v": Y(0), "dash": false, "width": active ? 3 : 1.5, "color": warm }), _jsx("circle", { "cx": X(r.x), "cy": Y(0), "r": 3.3, "fill": teal })] });
                    })] }), starts.map((v, i) => _jsxs("g", { "key": i, children: [_jsx(Pin, { "x": X(v), "y": Y(0), "outline": true, "color": warm, "id": 'start' + i, "word": 'x = ' + digits(v), "r": 9 }), _jsx(Grip, { "cx": X(v), "cy": Y(0), "control": a.bisect ? (i ? 'hi' : 'lo') : 'x', "value": g.u, "fixed": true, ...(i ? { avoid: { x: X(p.lo!), y: Y(0), w, h, name: zh ? '右' : 'R', tone: warm } } : {}) })] })), _jsx(Pin, { "x": X(a.x), "y": Y(a.y), "id": "current", "word": 'f(' + digits(a.x, 7) + ') = ' + digits(a.y, 6), "color": blue }), !a.issue && a.rows.slice(-4).map((r, i, rows) => {
                const yy = h - 69 + i * 10, prev = rows[i - 1];
                if (a.bisect)
                    return _jsx(Guide, { "key": i, "x": X(r.lo), "y": yy, "u": X(r.hi), "v": yy, "color": i === rows.length - 1 ? teal : muted, "width": 5, "dash": false });
                return _jsxs("g", { "key": i, children: [prev && _jsx("path", { "d": `M${X(prev.x)} ${yy - 10}L${X(r.x)} ${yy}`, "stroke": warm, "strokeWidth": 2.4 }), _jsx("circle", { "cx": X(r.x), "cy": yy, "r": 4, "fill": i === rows.length - 1 ? blue : muted })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 13, "width": w - 16, "tone": a.issue ? warm : ink, "size": 18, "id": "iterates", "text": rootIssue(a.issue, zh) || (a.bisect ? `[${digits(a.lo, 9)}, ${digits(a.hi, 9)}]` : (repeat ? (zh ? '回到原处  ' : 'Cycle  ') : n > 3 ? '… → ' : '') + tail) })] });
}
function Runge({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = interpolation(p, t), x = p.x!;
    const xs = seq(561).map(i => -Math.cos(Math.PI * i / 560)), ys = xs.map(a.evalAt);
    const pair = counterpart ? interpolation(counterpart, t) : a;
    const extrema = [...ys, a.value, ...(counterpart ? [...xs.map(pair.evalAt), pair.value] : [])];
    const log = Math.max(...extrema.map(Math.abs)) > 8, S = (v: number) => log ? Math.sign(v) * Math.log10(1 + Math.abs(v)) : v;
    const low = Math.min(-.08, ...extrema.map(S)), high = Math.max(S(1), ...extrema.map(S)), pad = (high - low) * .07;
    // 压缩只影响坐标。标在刻度上的始终是与探针同单位的原始函数值。
    const xTicks = [-1, -.5, 0, .5, 1];
    const ticks = [...(low < -.25 ? [Math.min(...extrema)] : []), 0, Math.max(1, ...extrema)];
    const labels = ticks.map(v => digits(v, 4)), left = Math.max(72, 12 + 10 * Math.max(...labels.map(s => s.length)));
    const g = plane(w, h, -1, 1, low - pad, high + pad, { left, right: 44, top: 64, bottom: 105 }), { X, Y } = g;
    const points = a.nodes.slice(0, a.shown + 1).map(v => [X(v), Y(S(rungeFn(v)))].join(',')).join(' ');
    const reveal = t >= 3;
    return _jsxs("g", { children: [_jsx(Options, { "x": w * .08, "w": w * .84, "y": 22, "items": zh ? ['等距点', '切比雪夫点'] : ['Equidistant', 'Chebyshev'], "selected": p.cheb!, "control": "cheb", "at": "keep" }), _jsx(Label, { "x": w / 2, "y": 52, "width": w - 16, "size": 16, "tone": muted, "text": 'n = ' + a.degree + '   ·   ' + (log ? (zh ? '纵轴带符号对数压缩 · 刻度为原值' : 'Signed log · unscaled labels') : (zh ? '虚线为真值 · 灰线连样本' : 'Dashed truth · gray chords')) }), _jsx(Axes, { "g": g, "xs": xTicks, "x": "", "y": "", "labels": !compact }), _jsx(Label, { "x": g.r + 32, "y": Y(0) + 5, "width": 18, "size": 17, "tone": muted, "text": "x" }), compact && xTicks.map(v => _jsx(Label, { "key": v, "x": X(v), "y": g.b + 20, "width": 50, "size": 17, "tone": muted, "text": String(v) })), ticks.map((v, i) => {
                const y = Y(S(v));
                if (v !== 0 && Math.abs(y - Y(0)) < 22)
                    return null;
                return _jsxs("g", { "key": i, children: [v !== 0 && _jsx(Guide, { "x": g.l, "y": y, "u": g.r, "v": y, "color": muted }), _jsx(Label, { "x": left / 2 - 2, "y": y + 5, "width": left - 12, "size": compact ? 17 : 16, "tone": muted, "text": labels[i]! })] });
            }), _jsx("polygon", { "points": `${X(-1)},${Y(0)} ${points} ${X(a.nodes[a.shown]!)},${Y(0)}`, "fill": muted, "opacity": ".13" }), a.nodes.slice(0, a.shown + 1).map((v, i) => _jsx(Guide, { "key": i, "x": X(v), "y": Y(0), "u": X(v), "v": Y(S(rungeFn(v))), "color": muted, "dash": false })), _jsx("polyline", { "points": points, "fill": "none", "stroke": muted, "strokeWidth": 1.8, ...spot('chords', (zh ? '梯形面积 ' : 'Trapezoids ') + clean(a.trapezoid, 6)) }), _jsx("polyline", { "points": poly(320, f => [X(2 * f - 1), Y(S(rungeFn(2 * f - 1)))]), "stroke": teal, "strokeDasharray": "6 4", "fill": "none", "strokeWidth": 2.7 }), reveal && _jsx("polyline", { "points": xs.map((v, i) => X(v) + ',' + Y(S(ys[i]!))).join(' '), "stroke": blue, "fill": "none", "strokeWidth": 2.7 }), a.nodes.map((v, i) => _jsx("circle", { "key": i, "cx": X(v), "cy": Y(S(rungeFn(v))), "r": a.degree > 28 ? 2.6 : 4, "fill": ink })), _jsx(Guide, { "x": X(x), "y": g.t, "u": X(x), "v": g.b, "color": warm }), reveal && _jsxs("g", { children: [_jsx(Guide, { "x": X(x), "y": Y(S(a.truth)), "u": X(x), "v": Y(S(a.value)), "width": 3.2, "color": warm, "dash": false }), _jsx(Pin, { "x": X(x), "y": Y(S(a.value)), "id": "value", "word": (zh ? '插值 ' : 'Interpolant ') + digits(a.value, 7), "color": blue })] }), _jsx(Pin, { "x": X(x), "y": Y(S(a.truth)), "outline": true, "id": "probe", "word": 'f(' + x + ') = ' + digits(a.truth, 6), "color": warm, "r": 8 }), _jsx(Drag, { "cx": X(x), "cy": Y(S(a.truth)), "control": "x", "value": g.u, "at": "end" }), reveal && _jsxs("g", { children: [_jsx(Guide, { "x": X(-1), "y": h - 63, "u": X(1), "v": h - 63, "color": muted, "dash": false }), a.nodes.map((q, j) => _jsx(Guide, { "key": j, "x": X(q), "y": h - 70, "u": X(q), "v": h - 56, "color": teal, "width": 2, "dash": false })), _jsx("circle", { "cx": X(x), "cy": h - 63, "r": 5, "fill": warm }), _jsx(Label, { "x": w / 2, "y": h - 35, "width": w - 14, "size": 16, "tone": blue, "text": (zh ? '插值 ' : 'Interpolant ') + digits(a.value, 6) + (zh ? '   ·   真值 ' : '   ·   True ') + digits(a.truth, 6) })] }), _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 12, "size": 18, "tone": warm, "id": "probe-error", "text": 'x = ' + digits(x, 6) + '  ·  ' + (reveal ? (zh ? '插值误差 ' : 'Error ') + digits(a.error, 6) : (zh ? '梯形 ' : 'Trapezoids ') + a.shown + ' / ' + a.degree) })] });
}
function Steps({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = evolution(p, t);
    const sampled = a.n > 240, count = sampled ? 120 : a.n;
    const indexes = sampled ? [0, ...seq(count).flatMap(i => { const j = Math.round((i + 1) * a.n / count); return [j - 1, j]; })] : seq(a.n + 1);
    const values = indexes.map(a.row);
    const keys = ['euler', 'rk', 'exact'] as const;
    const other = counterpart ? evolution(counterpart, t) : a;
    const range = counterpart ? [...values, other.row(0), other.row(other.n), other.row(Math.max(0, other.n - 1))] : values;
    const log = !!range.find(r => keys.some(k => typeof r[k].y === 'string' || Math.abs(Number(r[k].y)) > 12));
    const S = (v: typeof a.euler) => log ? v.s : Number(v.y);
    const ys = range.flatMap(r => keys.map(k => S(r[k]))), lo = Math.min(0, ...ys), hi = Math.max(...ys), pad = (hi - lo) * .09;
    const g = plane(w, h, 0, Math.max(a.end, other.end), lo - pad, hi + pad, { top: 62, bottom: 117, left: 55, right: 43 }), { X, Y } = g;
    const labels = zh ? ['欧拉', 'RK4', '精确解'] : ['Euler', 'RK4', 'Exact'], colors = [warm, blue, teal];
    const first = Math.min(a.h, a.end);
    const span = Math.max(1.4, Math.abs(a.alpha), a.beta, Math.abs(other.alpha), other.beta);
    const gain = (q: number) => w * .69 + w * .25 * q / span;
    return _jsxs("g", { children: [_jsx(Axes, { "g": g, "xs": [0, a.end / 2, a.end], "ys": lo < -.2 ? [lo, 0, hi] : [0, hi], "x": "t/s", "y": "" }), keys.map((k, i) => {
                const L = labels[i]!, color = colors[i]!, cx = w * (i + .5) / 3, word = L + ' ' + a[k].text;
                return _jsxs("g", { "key": k, ...spot(k, word), children: [_jsx(Label, { "x": cx, "y": 18, "width": w * .32, "text": L, "size": 16, "tone": color }), _jsx(Label, { "x": cx, "y": 42, "width": w * .32, "text": a[k].text, "size": 17, "tone": color, "strong": true }), i === 2 ? _jsx("polyline", { "points": poly(240, f => {
                                const j = f * f * a.time, v = Math.exp(-a.k * j);
                                return [X(j), Y(log ? Math.log10(1 + v) : v)];
                            }), "fill": "none", "stroke": color, "strokeWidth": 2.4, "strokeDasharray": "4 4" }) :
                            !sampled && _jsx("polyline", { "points": values.map(r => X(r.time) + ',' + Y(S(r[k]))).join(' '), "fill": "none", "stroke": color, "strokeWidth": 2.2 }), i < 2 && values.map(r => i === 0 ? _jsx("circle", { "key": r.n, "cx": X(r.time), "cy": Y(S(r[k])), "r": sampled ? 2.5 : 5, "fill": color }) : _jsx("rect", { "key": r.n, "x": X(r.time) - 4, "y": Y(S(r[k])) - 4, "width": 8, "height": 8, "fill": color }))] });
            }), _jsx(Guide, { "x": X(first), "y": g.t, "u": X(first), "v": g.b, "color": warm }), _jsx(Pin, { "x": X(first), "y": Y(0), "r": 9, "color": warm, "outline": true, "id": "first", "word": 'h = ' + a.h + ' s' }), _jsx(Drag, { "cx": X(first), "cy": Y(0), "control": "h", "value": x => a.h + g.u(x) - first, "fixed": true, "at": "end" }), [a.alpha, a.beta].map((q, i) => {
                const yy = h - 68 + i * 25;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": w * .21, "y": yy + 5, "width": w * .4, "text": labels[i] + ' × ' + digits(q, 5), "size": 16, "tone": colors[i]! }), _jsx(Guide, { "x": gain(-span), "y": yy, "u": gain(span), "v": yy, "color": muted, "width": 1.3, "dash": false }), _jsx(Guide, { "x": gain(-1), "y": yy, "u": gain(1), "v": yy, "color": teal, "width": 10, "dash": false }), _jsx("circle", { "cx": gain(q), "cy": yy, "r": 6.5, "fill": colors[i]!, "stroke": "var(--lab-paper)", "strokeWidth": 1.5 })] });
            }), [-1, 1].map(i => _jsx(Guide, { "key": i, "x": gain(i), "y": h - 79, "u": gain(i), "v": h - 32, "color": muted })), _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 10, "size": 16, "id": "grid", "text": (zh ? '绿段 [−1, 1]   ' : 'Green [−1, 1]   ') + `h = ${digits(a.h, 5)} s   ·   n = ${a.n}${sampled ? (zh ? '  抽样' : '  sampled') : ''}${log ? (zh ? '  纵轴有符号对数' : '  signed log') : ''}` })] });
}
function Linear({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), hide = waitingForMark(mark), a = polygon(p, t);
    const g = plane(w, h, 0, a.u * 1.17, 0, a.v * 1.14, { top: 79, bottom: mark ? 121 : 104, left: 55, right: 39 }), { X, Y } = g;
    const end = !hide && t === 6;
    const path = a.vertices.map(([x, y]) => X(x) + ',' + Y(y)).join(' ');
    const values = a.vertices.map(a.f);
    const lo = a.vertices[values.indexOf(a.low)]!, hi = a.vertices[values.indexOf(a.best)]!;
    const x = (1 - t / 6) * lo[0] + t / 6 * hi[0], y = (1 - t / 6) * lo[1] + t / 6 * hi[1];
    const tangent = Math.hypot(a.b * g.sx, a.a * g.sy) || 1, dx = w * 2 * a.b * g.sx / tangent, dy = w * 2 * a.a * g.sy / tangent;
    const diagonal = a.u + a.v > a.cap;
    const edge = seq(5).map(i => {
        const s = i / 4, xx = diagonal ? a.cap - a.v + (a.u + a.v - a.cap) * s : a.u * s;
        const yy = diagonal ? a.cap - xx : a.v;
        return { xx, yy, value: a.f([xx, yy]) };
    });
    const status = a.dim === 2 ? (zh ? '处处为 0' : 'Zero throughout') : (zh ? '橙线目标值 ' : 'Level ') + digits(a.level, 6);
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 20, "width": w - 6, "size": 17, "text": `x ≤ ${p.u}\u3000·\u3000y ≤ ${p.v}\u3000·\u3000x + y ≤ ${p.cap}` }), _jsx(Label, { "x": w / 2, "y": 46, "width": w - 10, "size": 18, "strong": true, "tone": end ? blue : ink, "id": "target", "text": `max\u3000${a.a}x ${a.b < 0 ? '−' : '+'} ${Math.abs(a.b)}y${hide ? '' : '    ·    ' + status}` }), _jsx(Axes, { "g": g, "x": "x", "y": "y", "xs": [0, a.u / 2, a.u], "ys": [a.v / 2, a.v] }), _jsx("polygon", { "points": path, "stroke": blue, "strokeWidth": 2.5, "fill": blue, "fillOpacity": end && a.dim === 2 ? .24 : .1, ...spot('feasible', zh ? '可行域' : 'Feasible region') }), !hide && a.dim !== 2 && _jsxs(Clipped, { "g": g, children: [_jsx(Guide, { "x": X(x) - dx, "y": Y(y) - dy, "u": X(x) + dx, "v": Y(y) + dy, "color": warm, "width": 3.1, "dash": false }), end && a.dim === 1 && _jsx("polyline", { "fill": "none", "stroke": teal, "strokeWidth": 9, "points": a.winners.map(([u, v]) => X(u) + ',' + Y(v)).join(' ') })] }), a.vertices.map((point, j) => {
                const [u, v] = point, on = end && a.winners.includes(point);
                return _jsx(Pin, { "key": j, "x": X(u), "y": Y(v), "color": on ? teal : blue, "r": on ? 8 : 4, "id": 'vertex' + j, "word": `(${clean(u)}, ${clean(v)})${hide ? '' : ' → ' + digits(a.f(point), 6)}` });
            }), !hide && a.dim !== 2 && _jsxs("g", { children: [_jsx("circle", { "cx": X(x), "cy": Y(y), "r": 11, "fill": "none", "stroke": warm, "strokeWidth": 2 }), _jsx(Drag, { "cx": X(x), "cy": Y(y), "control": "time", "value": (u, v) => 6 * (a.f([g.u(u), g.v(v)]) - a.low) / (a.best - a.low), "fixed": true })] }), !hide && _jsxs("g", { children: [_jsx(Label, { "x": w * .174, "y": h - (mark ? 79 : 55), "width": w * .32, "size": 15, "text": diagonal ? (zh ? '斜边从左到右' : 'Diagonal →') : (zh ? '上边从左到右' : 'Top edge →') }), edge.map(({ xx, yy, value }, i) => {
                        const cx = w * (.395 + i * .13), cy = h - (mark ? 84 : 60);
                        return _jsxs("g", { "key": i, children: [_jsx("circle", { "cx": X(xx), "cy": Y(yy), "r": 4, "fill": teal, "stroke": "var(--lab-paper)", "strokeWidth": 1.3 }), _jsx(Label, { "x": cx, "y": cy + 5, "width": w * .122, "size": 16, "tone": teal, "text": clean(value, 4) })] });
                    })] }), mark ? _jsx(Scale, { "w": w, "y": h - 39, "start": 0, "n": 3, "label": i => i + ` · ` + optName(i, zh), "answer": mark.phase === 'done' ? a.dim : -1 }) : _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 10, "text": end ? optName(a.dim, zh) + '    ' + a.winners.map(([u, v]) => '(' + clean(u, 5) + ', ' + clean(v, 5) + ')').join('   ') :
                    a.dim === 2 ? (zh ? '每个可行点都最优。' : 'All points tie.') : zh ? '拖橙圈，让目标值变大。' : 'Drag the circle to increase the objective.', "tone": teal, "size": 17, "id": "value" })] });
}
function Stationary({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = optimizePath(p, t), n = a.rows.length - 1;
    const pair = counterpart ? optimizePath(counterpart, t) : a;
    const R = Math.max(1.55, Math.abs(a.x) + .55, Math.abs(pair.x) + .55, ...[...a.rows, ...pair.rows].map(r => Math.abs(r.x) * 1.08)), top = Math.max(a.f(R), pair.f(R)) * 1.12;
    const g = plane(w, h, -R, R, -top * .08, top, { left: 49, top: 72, bottom: 99 }), { X, Y } = g;
    const start = a.rows[0]!;
    return _jsxs("g", { children: [_jsx(Options, { "x": w * .04, "y": 20, "w": w * .92, "selected": p.newton!, "control": "newton", "at": "keep", "items": zh ? ['动量法', '牛顿法'] : ['Momentum', 'Newton'] }), _jsx(MathLine, { "x": w / 2, "y": 45, "w": w - 12, "size": 15, "math": p.convex ? 'f(x)=x^2/2' : 'f(x)=(x^2-1)^2/4' }), _jsx(Axes, { "g": g, "xs": R < 2.1 ? [-1, 0, 1] : [-R, 0, R], "ys": R < 1.9 && !a.convex ? [0, .25] : [0, top * .8], "x": "x", "y": "" }), _jsx("polyline", { "points": poly(280, f => { const x = R * (2 * f - 1); return [X(x), Y(a.f(x))]; }), "fill": "none", "stroke": blue, "strokeWidth": 3 }), (!a.convex ? [-1, 0, 1] : [0]).map(x => _jsx("circle", { "key": x, "cx": X(x), "cy": Y(a.f(x)), "r": 4.8, "fill": teal })), _jsx("polyline", { "points": a.rows.map(r => X(r.x) + ',' + Y(r.y)).join(' '), "stroke": warm, "strokeWidth": 2.2, "strokeDasharray": "5 4", "fill": "none" }), a.rows.slice(-28).map((r, j) => _jsx("circle", { "key": j, "cx": X(r.x), "cy": Y(r.y), "r": 3.4, "fill": warm })), _jsxs(Clipped, { "g": g, children: [_jsx(Guide, { "x": X(a.x - .54), "y": Y(a.y - .54 * a.d(a.x)), "u": X(a.x + .54), "v": Y(a.y + .54 * a.d(a.x)), "color": teal, "width": 2.5, "dash": false }), [-.5, .5].map(dx => _jsxs("g", { "key": dx, children: [_jsx(Guide, { "x": X(a.x + dx), "y": Y(a.y), "u": X(a.x + dx), "v": Y(a.f(a.x + dx)), "color": warm, "width": 3, "dash": false }), _jsx("circle", { "cx": X(a.x + dx), "cy": Y(a.f(a.x + dx)), "r": 4, "fill": teal })] }))] }), [-.5, 0, .5].map((dx, i) => _jsx(Label, { "key": i, "x": w * (i + .5) / 3, "y": h - 48, "width": w * .32, "size": 16, "tone": i === 1 ? warm : teal, "text": ['f(x−½)', 'f(x)', 'f(x+½)'][i] + ' ' + digits(a.f(a.x + dx), 4) })), _jsx(Pin, { "x": X(start.x), "y": Y(start.y), "id": "start", "word": 'x₀ = ' + p.x, "outline": true, "color": warm, "r": 10 }), _jsx(Pin, { "x": X(a.x), "y": Y(a.y), "id": "current", "word": 'f(' + digits(a.x, 6) + ') = ' + digits(a.y, 6), "color": warm, "r": 6 }), _jsx(Drag, { "cx": X(start.x), "cy": Y(start.y), "fixed": true, "control": "x", "value": g.u }), _jsx(Label, { "x": w / 2, "y": h - 15, "width": w - 15, "text": a.issue ? (zh ? '计算在这一步暂停' : 'Stopped on this step') :
                    `n = ${n}   ·   f′ = ${digits(a.d(a.x), 5)}   ·   f″ = ${digits(a.dd(a.x), 5)}`, "tone": warm, "size": 17, "id": "curvature" })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { newtonroot: Newton, runge: Runge, timestep: Steps, linearopt: Linear, stationary: Stationary };

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */