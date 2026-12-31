// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-longrun.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {energyStep,errors,longRun} from "../../../core/model/lecture/labs/crossover-errors.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Pick,Trace,turn,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,Clipped,plane,space} from "./plot-paper.js";
import {Options,Tap} from "./step-paper.js";
// 从长序列里取原模型的整数步。开头留足分辨率，当前步和前一步随时可查。
function samples(n: number, k: number, oscillating = false) {
    if (n < 340)
        return seq(k + 1);
    // 每段取一个真实的步。错开所取步在段内的位置，避免固定采样间隔与振动周期锁定。
    const ticks = seq(33).concat(seq(300).map(i => {
        const f = oscillating ? ((i * i * 13 + i * 41 + 31) % 127 + .5) / 127 : .5;
        // 先划分互不重叠的整数区间，防止相邻样本取到相同步号，回拨时遗留重复点。
        const lo = Math.floor((n - 32) * i / 300), hi = Math.floor((n - 32) * (i + 1) / 300);
        return 33 + lo + Math.floor((hi - lo) * f);
    }));
    return ticks.filter(i => i < k - 1).concat(k ? [k - 1, k] : [0]);
}
export function Counter({ x, y, width, k, n, zh }: {
    x: number;
    y: number;
    width: number;
    k: number;
    n: number;
    zh: boolean;
}) {
    return _jsxs("g", { children: [[-1, 1].map(d => {
                const cx = x + d * (width - 35) / 2, on = k + d >= 0 && k + d <= n;
                return _jsxs("g", { "key": d, children: [_jsx(Txt, { "x": cx, "y": y, "w": 30, "text": d < 0 ? '−1' : '+1', "c": on ? blue : muted, "size": 16 }), on && _jsx(Tap, { "x": cx, "y": y - 5, "w": 38, "h": 35, "control": "time", "value": 6 * (k + d) / n, "label": (zh ? '查看 n = ' : 'Show n = ') + (k + d) })] });
            }), _jsx(Txt, { "x": x, "y": y, "w": width - 78, "text": 'n = ' + k, "id": "count", "size": 17, "bold": true })] });
}
function Energy({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = longRun(p, t), N = a.total, h0 = p.step!, q = a.now;
    const b = counterpart && !counterpart.method ? counterpart : p;
    const top = Math.max(q.upper, energyStep(b.step!, 0).upper), log = top > 4;
    const scale = (v: number) => log ? Math.log1p(v) : v;
    const extent = Math.max(N, b.steps!);
    const g = plane(w, h, 0, extent, 0, scale(top * 1.09), { left: compact ? 48 : 296, right: 38, top: compact ? 200 : 75, bottom: 103 });
    const { X } = g, Y = (v: number) => g.Y(scale(v)), sparse = N > Math.min(185, (g.r - g.l) * .62);
    const rk = q.rk < 1e-5 ? '10^(' + clean(q.log10, 5) + ')' : clean(q.rk, 7);
    const sym = (zh ? '辛欧拉 ' : 'Symplectic ') + clean(q.energy, 7);
    const ox = compact ? 87 : 124, oy = compact ? 88 : 126, r = compact ? 68 : 81;
    const z = (h: number) => Math.sqrt(1 - h * h / 4), unit = r * Math.min(z(h0), z(b.step!));
    const U = (x: number) => ox + x * unit, V = (v: number) => oy - v * unit;
    const legend = compact ? 284 : 451, indices = samples(N, a.k, true);
    // 同一坐标系。实线椭圆是辛欧拉保留的二次型，虚线单位圆对应真实能量。
    const locus = (f: number) => {
        const v = -Math.sin(turn * f) / z(h0);
        return [U(Math.cos(turn * f) + h0 * v / 2), V(v)] as [
            number,
            number
        ];
    };
    return _jsxs("g", { children: [_jsx(Guide, { "x": ox - r - 7, "u": ox + r + 7, "y": oy, "v": oy, "color": faint, "dash": false }), _jsx(Guide, { "x": ox, "u": ox, "y": oy - r - 6, "v": oy + r + 6, "color": faint, "dash": false }), _jsx(Txt, { "x": ox + r + 17, "y": oy + 5, "w": 16, "text": "x", "size": 15, "c": muted }), _jsx(Txt, { "x": ox - 14, "y": oy - r - 2, "w": 16, "text": "v", "size": 15, "c": muted }), _jsx("circle", { "cx": ox, "cy": oy, "r": unit, "stroke": teal, "strokeWidth": 2, "fill": "none", "strokeDasharray": "5 4", ...spot('circle', zh ? '单位圆 · E / E₀ = 1' : 'Unit circle · E / E₀ = 1', 'line') }), _jsx(Trace, { "points": poly(144, locus), "width": 1.8, "c": blue, "id": "ellipse", "name": "x\u00B2 + v\u00B2 \u2212 hxv = 1" }), seq(Math.min(9, a.k)).map(j => {
                const u = energyStep(h0, a.k - j - 1);
                return _jsxs("g", { "key": j, "opacity": .67 - .063 * j, children: [_jsx("circle", { "cx": U(u.x), "cy": V(u.v), "r": 3.1, "fill": blue }), _jsx("circle", { "cx": U(u.rx), "cy": V(u.rv), "r": 3.1, "fill": warm })] });
            }), _jsx(Guide, { "x": ox, "y": oy, "u": U(q.x), "v": V(q.v), "color": blue, "dash": false, "width": 2.4 }), _jsx(Guide, { "x": ox, "y": oy, "u": U(q.rx), "v": V(q.rv), "color": warm, "dash": false, "width": 2.4 }), _jsx("circle", { "cx": U(q.rx), "cy": V(q.rv), "r": 7.1, "stroke": warm, "fill": "none", "strokeWidth": 2.5, ...spot('rk-pair', 'RK4 · x = ' + clean(q.rx, 6) + ', v = ' + clean(q.rv, 6)) }), _jsx(Dot, { "x": U(q.x), "y": V(q.v), "r": 5, "id": "sym-pair", "name": 'x = ' + clean(q.x, 6) + ', v = ' + clean(q.v, 6) }), _jsx(Txt, { "x": compact ? legend : ox, "y": 24, "w": compact ? 217 : 227, "text": 'E / E₀ = x² + v²', "size": 16, "c": ink }), _jsx(Txt, { "x": compact ? legend : 319, "y": compact ? 56 : 24, "w": compact ? 215 : 199, "text": sym, "c": blue, "id": "sym", "bold": true }), _jsx(Txt, { "x": compact ? legend : 531, "y": compact ? 86 : 24, "w": compact ? 213 : 204, "text": 'RK4  ' + rk, "c": warm, "id": "rk" }), _jsx(Txt, { "x": compact ? legend : ox, "y": compact ? 117 : 244, "w": compact ? 208 : 226, "text": 'h = ' + clean(h0, 6), "size": 16 }), _jsx(Counter, { "x": legend, "y": compact ? 153 : 55, "width": compact ? 211 : 251, "k": a.k, "n": N, "zh": zh }), [0, 1, ...(top > 1.32 ? [top] : [])].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": g.l, "u": g.r, "y": Y(v), "v": Y(v), "color": v === 1 ? teal : faint, "width": 1.5 }), (v || Y(0) - Y(1) > 19) ? _jsx(Txt, { "x": g.l - 8, "y": Y(v) + 5, "w": compact ? 37 : 56, "text": clean(v, 3), "size": 15, "align": "end", "c": v === 1 ? teal : muted }) : null] })), _jsxs(Clipped, { "g": g, children: [_jsx("rect", { "x": g.l, "width": g.r - g.l, "y": Y(q.upper), "height": Y(q.lower) - Y(q.upper), "fill": blue, "fillOpacity": .1, ...spot('band', clean(q.lower, 7) + ' … ' + clean(q.upper, 7)) }), [q.lower, q.upper].map(v => _jsx(Guide, { "key": v, "x": g.l, "u": g.r, "y": Y(v), "v": Y(v), "color": blue })), sparse ? _jsx("g", { ...spot('samples', zh ? '抽取的整数步' : 'Sampled integer steps'), children: indices.slice(0, -1).map(i => _jsx("circle", { "key": i, "cx": X(i), "cy": Y(energyStep(h0, i).energy), "r": 1.55, "opacity": .62, "fill": blue })) }) : _jsx(Trace, { "points": indices.map(i => X(i) + ',' + Y(energyStep(h0, i).energy)).join(' '), "width": 1.75 }), _jsx(Trace, { "points": indices.map(i => X(i) + ',' + Y(energyStep(h0, i).rk)).join(' '), "c": warm, "width": 2.65 }), _jsx(Guide, { "x": X(a.k), "y": g.t, "u": X(a.k), "v": g.b, "color": muted })] }), _jsx("circle", { "cx": X(a.k), "cy": Y(q.rk), "r": 7.6, "fill": "none", "stroke": warm, "strokeWidth": 2.4, ...spot('rkenergy', 'RK4 ' + rk) }), _jsx(Dot, { "x": X(a.k), "y": Y(q.energy), "r": 5.4, "id": "energy", "name": sym }), _jsx(Drag, { "cx": X(a.k), "cy": Y(q.energy), "control": "time", "value": x => 6 * Math.round(g.u(x)) / N, "label": zh ? '计算步数' : 'Integration step' }), _jsx(Txt, { "x": g.l, "y": g.b + 22, "w": 40, "text": "0", "size": 15, "c": muted }), _jsx(Txt, { "x": (g.l + g.r) / 2, "y": g.b + 22, "w": 212, "size": 15, "c": muted, "text": log ? 'n  ·  ln(1 + E / E₀)' : zh ? '步数 n' : 'Step n' }), _jsx(Txt, { "x": g.r, "y": g.b + 22, "w": 72, "text": String(extent), "size": 15, "c": muted }), _jsx(Txt, { "x": w / 2, "y": h - 54, "w": w - 16, "text": (zh ? '蓝带 · 辛欧拉能量比 ' : 'Symplectic bounds  ') +
                    clean(q.lower, 5) + ' – ' + clean(q.upper, 5), "c": blue, "size": 16 })] });
}
function Monte({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = longRun(p, t), n = a.k, N = a.total;
    const r = compact ? 139 : 170, ox = compact ? 16 : 32, oy = compact ? 157 : 212;
    const extent = Math.max(N, counterpart?.method ? counterpart.steps! : 0);
    const g = plane(w, h, 0, extent, 0, 4, { left: compact ? 49 : 275, right: 37, top: compact ? 198 : 90, bottom: 106 }), { X } = g;
    // 保留 0 和 4 两个可能的端点。长程试验把 π 附近放大，两处断尺都给出数值。
    const focus = extent >= 200, span = Math.max(.04, 4 * a.se(extent));
    const lo = Math.round((Math.PI - span) * 100) / 100, hi = Math.round((Math.PI + span) * 100) / 100;
    const dy = (g.b - g.t) * .217;
    const Y = (v: number) => !focus ? g.Y(v) : v <= lo ? g.b - dy * v / lo : v >= hi ? g.t + dy * (4 - v) / (4 - hi) :
        g.b - dy - (v - lo) * (g.b - g.t - 2 * dy) / (hi - lo);
    const marks = focus ? [0, lo, Math.PI, hi, 4] : [0, Math.PI, 4];
    const other = errors.longrun!.study.compare!(p).seed!;
    const start = compact ? 225 : 64, seedStep = compact ? 79 : 80;
    const now = a.estimate(n), prev = n > 1 ? a.estimate(n - 1) : null;
    const mean = (zh ? '估计 ' : 'Estimate ') + (now === null ? '—' : clean(now, 7));
    const hit = a.hits(n) > a.hits(n - 1), indices = samples(N, n).slice(1), full = samples(N, N).slice(1);
    const legend = compact ? 280 : 450;
    const change = now === null || prev === null ? '' : Math.abs(now - Math.PI) - Math.abs(prev - Math.PI);
    const closer = change === '' ? '' : change > 0 ? zh ? '离 π 更远' : 'Farther from π' : change < 0 ? zh ? '离 π 更近' : 'Closer to π' : zh ? '估计未变' : 'Unchanged';
    const gap = (v: number) => clean(Math.abs(v - Math.PI), 4);
    const delta = prev === null || now === null ? '' : '   ' + gap(prev) + ' → ' + gap(now);
    const last = n ? ((hit ? zh ? '命中' : 'Hit' : zh ? '未中' : 'Miss') + (closer ? ' · ' + closer + delta : '')) : zh ? '还未抽样' : 'No samples';
    return _jsxs("g", { children: [_jsx("rect", { "x": ox, "y": oy - r, "width": r, "height": r, "fill": "none", "stroke": muted, "strokeWidth": 1.6 }), _jsx("path", { "d": `M${ox} ${oy - r}a${r} ${r} 0 0 1 ${r} ${r}H${ox}Z`, "fill": blue, "fillOpacity": .075, "stroke": blue, "strokeWidth": 2 }), a.points.map((q, i) => {
                const x = ox + r * q.x, y = oy - r * q.y;
                return _jsxs("g", { "key": i, children: [q.inside ? _jsx("circle", { "cx": x, "cy": y, "r": 1.85, "fill": blue }) : _jsx("path", { "d": `M${x - 2} ${y - 2}l4 4m-4 0l4 -4`, "stroke": warm, "strokeWidth": 1.7 }), i === n - 1 && _jsx("circle", { "cx": x, "cy": y, "r": 6.7, "stroke": ink, "strokeWidth": 2, "fill": "none", ...spot('last', last) })] });
            }), _jsx(Txt, { "x": ox + r / 2, "y": compact ? 180 : 238, "w": r + 20, "text": n > 300 ? zh ? '仅画前 300 点' : 'First 300 only' :
                    zh ? '单位正方形' : 'Unit square', "size": 15, "c": muted }), _jsx(Txt, { "x": start - 29, "y": 24, "w": 55, "size": 16, "text": zh ? '种子' : 'Seed' }), [p.seed!, other].sort((a, b) => a - b).map((v, j) => _jsx(Pick, { "key": v, "x": start + (j + .5) * seedStep, "y": 24, "w": seedStep, "size": 16, "active": p.seed === v, "value": v, "control": "seed", "text": String(v) })), _jsx(Txt, { "x": compact ? legend : 353, "y": compact ? 52 : 24, "w": 205, "text": mean, "c": blue, "bold": true, "id": "estimate" }), _jsx(Txt, { "x": compact ? legend : 546, "y": compact ? 80 : 24, "w": compact ? 224 : 181, "c": teal, "id": "se", "text": (zh ? '标准误 ' : 'SE ') + (n ? clean(a.se(n), 6) : '—'), "size": 16 }), _jsx(Txt, { "x": compact ? legend : 308, "y": compact ? 108 : 59, "w": compact ? 212 : 181, "text": (zh ? '圆内 ' : 'Hits ') + a.hits(n), "id": "hits" }), _jsx(Counter, { "x": compact ? legend : 514, "y": compact ? 144 : 59, "width": compact ? 212 : 217, "k": n, "n": N, "zh": zh }), _jsxs(Clipped, { "g": g, children: [_jsx("polygon", { "points": [1, -1].flatMap(d => (d > 0 ? full : [...full].reverse()).map(i => X(i) + ',' + Y(Math.PI + d * a.se(i)))).join(' '), "fill": teal, "opacity": .21, ...spot('se-band', zh ? 'π 上下各一个理论标准误' : 'One theoretical SE on either side of π') }), _jsx(Guide, { "x": g.l, "u": g.r, "y": Y(Math.PI), "v": Y(Math.PI), "color": warm, "width": 2 }), n > 0 && _jsx(Trace, { "points": indices.map(i => X(i) + ',' + Y(a.estimate(i)!)).join(' '), "width": 2.3 })] }), _jsx(Guide, { "x": g.l, "y": g.b, "u": g.r, "v": g.b, "dash": false }), _jsx(Guide, { "x": g.l, "y": g.t, "u": g.l, "v": g.b, "dash": false }), marks.map(v => _jsxs("g", { "key": v, children: [focus && (v === lo || v === hi) && _jsxs("g", { children: [_jsx(Guide, { "x": g.l, "y": Y(v), "u": g.r, "v": Y(v), "color": faint }), _jsx("path", { "d": `M${g.l - 4} ${Y(v)}l8 -4m-8 8l8 -4`, "stroke": muted, "strokeWidth": 1.5 })] }), _jsx(Txt, { "x": g.l - 10, "y": Y(v) + 5, "w": 39, "size": 15, "align": "end", "text": v === Math.PI ? 'π' : String(v), "c": v === Math.PI ? warm : muted })] })), now !== null && _jsx(Dot, { "x": X(n), "y": Y(now), "r": 5.7, "id": "mean", "name": mean }), _jsx(Drag, { "cx": X(n), "cy": Y(now ?? 2), "control": "time", "value": x => 6 * Math.round(g.u(x)) / N, "label": zh ? '点数' : 'Samples' }), _jsx(Txt, { "x": g.l, "y": g.b + 22, "w": 32, "text": "0", "size": 15, "c": muted }), _jsx(Txt, { "x": g.r, "y": g.b + 22, "w": 70, "text": String(extent), "size": 15, "c": muted }), _jsx(Txt, { "x": (g.l + g.r) / 2, "y": g.b + 22, "w": 225, "text": (focus ? zh ? '中段放大 · ' : 'Zoomed middle · ' : '') + (zh ? '绿带为 π ± 标准误' : 'π ± 1 SE'), "c": teal, "size": 15 }), _jsx(Txt, { "x": w / 2, "y": h - 54, "w": w - 18, "text": last, "size": 16, "c": n ? hit ? blue : warm : muted, "id": "latest" })] });
}
export function Runs(props: SceneProps) {
    const { w, h } = space(props.compact);
    return _jsxs("g", { children: [props.p.method ? _jsx(Monte, { ...props }) : _jsx(Energy, { ...props }), _jsx(Options, { "x": 8, "w": w - 16, "y": h - 16, "control": "method", "selected": props.p.method!, "items": props.zh ? ['振子能量', '估计 π'] : ['Oscillator', 'Estimate π'] })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */