// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/lattice.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {braggAngle,diffraction,intensity,latticeMode} from "../../../core/model/lecture/labs/lattice.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Binding,Daughter} from "./lattice-nucleus.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,poly,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
function Span({ x, u, y, color }: {
    x: number;
    u: number;
    y: number;
    color: string;
}) {
    return _jsx("path", { "d": `M${x} ${y - 5}v10m0 -5H${u}m0 -5v10`, "stroke": color, "strokeWidth": 2.3, "fill": "none" });
}
function Bragg({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = diffraction(p, t), N = p.layers!, maxQ = 4 * Math.PI / p.lambda!;
    // 主图沿法线取 1 维截线。跟踪极高级次时只画游标邻域，保留每个主峰及两侧首零点。
    // 两组同用一把绝对 q 尺。常见的 0.1 至 0.5 nm 在单图也共用 0 至 110 nm⁻¹。
    const short = Math.min(a.a, counterpart?.spacing ?? a.a), long = Math.max(a.a, counterpart?.spacing ?? a.a);
    const base = short >= .1 && long <= .58 ? 110 : Math.min(110 / short, Math.max(2.65 * 2 * Math.PI / short, 7.8 * 2 * Math.PI / long));
    const cursor = Math.max(a.q, counterpart ? diffraction(counterpart, t).q : 0), range = base / a.g;
    const broad = range > 18 || cursor - a.q > base * .8;
    const span = broad ? 7.5 : range, low = Math.max(0, (broad ? a.u : cursor / a.g) - span * .85), high = low + span;
    const X = (u: number) => 29 + (w - 58) * (u - low) / (high - low), b = h * .765, A = h * .267, Y = (v: number) => b - A * v;
    const orders = seq(Math.max(0, Math.floor(high) - Math.ceil(low) + 1)).map(i => Math.ceil(low) + i);
    const mesh = [...seq(501).map(i => low + (high - low) * i / 500), a.u,
        ...orders.flatMap(n => seq(49).map(i => n + (i - 24) / N / 8))].filter(v => v >= low && v <= high).sort((a, b) => a - b);
    const area = long, scale = Math.max(area, area < .04 ? area * 1.2 : .4);
    const D = (w * .405) / scale / 5, gap = D * a.a, x = 22, top = h * .125;
    const qx = X(a.u), rx = Math.min(w - 29, Math.max(29, X(maxQ / a.g)));
    const near = Math.min(Math.floor(high) - 1, Math.max(Math.ceil(low), Math.round(a.u) - 1));
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .247, "y": 24, "width": w * .48, "size": 17, "text": 'd = ' + digits(a.a, 5) + ' nm', "tone": blue }), _jsx(Label, { "x": w * .74, "y": 24, "width": w * .48, "size": 17, "text": 'θ = ' + digits(a.theta, 5) + '°', "tone": warm }), seq(Math.min(6, N)).map(i => {
                const cx = x + i * gap;
                return _jsxs("g", { "key": i, ...spot('plane' + i, (zh ? '晶面 ' : 'Layer ') + (i + 1)), children: [_jsx(Guide, { "x": cx, "y": top, "u": cx, "v": h * .303, "dash": false, "color": blue, "width": 1.6 }), seq(4).map(j => _jsx("circle", { "key": j, "cx": cx, "cy": top + h * .058 * j, "r": Math.min(gap * .289, 5), "fill": blue }))] });
            }), N > 1 && _jsxs("g", { ...spot('period', 'd = ' + digits(a.a, 5) + ' nm'), children: [_jsx(Span, { "x": x, "u": x + gap, "y": h * .343, "color": blue }), _jsx("circle", { "cx": x + gap * (Math.min(6, N) - 1), "cy": top + h * .085, "r": 7, "stroke": blue, "strokeWidth": 2, "fill": paper })] }), _jsx(Label, { "x": w * .743, "y": h * .186, "width": w * .48, "size": 16, "tone": muted, "text": 'n = ' + a.n + '\u3000·\u3000N = ' + N }), _jsx(Label, { "x": w * .743, "y": h * .277, "width": w * .48, "size": 17, "tone": ink, "text": a.bragg === null ? (zh ? '找不到这个级次' : 'Unreachable order') : 'θB = ' + digits(a.bragg, 5) + '°' }), N > 1 && _jsx(Drag, { "cx": x + gap * (Math.min(6, N) - 1), "cy": top + h * .085, "control": "spacing", "fixed": true, "value": u => (u - x) / (D * (Math.min(6, N) - 1)) }), _jsx(Label, { "x": w / 2, "y": h * .407, "width": w - 15, "size": 18, "tone": teal, "text": (zh ? '倒格间距 ' : 'Peak spacing ') + digits(a.g, 6) + ' nm⁻¹', "id": "spacing" }), broad && _jsx(Tag, { "x": w - 8, "y": h * .348, "color": muted, "size": 15, "anchor": "end", children: zh ? '局部放大' : 'Zoom' }), N > 1 && near >= low && near + 1 <= high && _jsxs("g", { ...spot('G', 'G = 2π/d'), children: [_jsx(Span, { "x": X(near), "u": X(near + 1), "y": h * .455, "color": teal }), [near, near + 1].map(n => {
                        const start = Math.max(low, n - 1 / N), end = Math.min(high, n + 1 / N, maxQ / a.g);
                        if (end <= start)
                            return null;
                        return _jsx("polygon", { "key": n, "points": X(start) + ',' + b + ' ' + poly(80, f => {
                                const u = start + (end - start) * f;
                                return [X(u), Y(intensity(u, N))];
                            }) + ' ' + X(end) + ',' + b, "fill": teal, "opacity": .25 });
                    })] }), _jsx("rect", { "x": rx, "y": Y(1.02), "width": w - 29 - rx, "height": A * 1.02, "fill": muted, "opacity": ".14" }), _jsx(Guide, { "x": X(low), "y": b, "u": w - 29, "v": b, "color": ink, "dash": false }), _jsx("polyline", { "points": mesh.map(u => [X(u), Y(intensity(u, N))].join(',')).join(' '), "stroke": teal, "strokeWidth": 2.3, "fill": "none", ...spot('slices', (zh ? '相对强度 ' : 'Intensity ') + digits(a.I * 100, 5) + '%') }), orders.map(n => {
                const th = braggAngle(n, p.lambda!, a.a);
                return _jsxs("g", { "key": n, children: [n % Math.ceil(span / (compact ? 7 : 11)) === 0 && n.toString().length < 5 && _jsx(Tag, { "x": X(n), "y": b + 21, "size": 16, "color": muted, children: n + 'G' }), th !== null && _jsx(Tap, { "x": X(n), "y": Y(.5) + 7, "w": Math.min(65, (w - 58) / (high - low)), "h": A + 24, "label": n + 'G · ' + digits(th, 5) + '°', "control": "angle", "value": th })] });
            }), _jsx(Guide, { "x": qx, "y": Y(1.04), "u": qx, "v": b, "color": warm }), _jsx(Pin, { "x": qx, "y": Y(a.I), "color": warm, "id": "q", "word": 'q = ' + digits(a.q, 6) + ' nm⁻¹', "r": 7 }), _jsx(Drag, { "cx": qx, "cy": Y(a.I), "control": "angle", "fixed": true, "value": u => 180 / Math.PI * Math.asin(Math.min(1, Math.max(0, (low + (u - 29) * (high - low) / (w - 58)) * a.g / maxQ))), "at": "end" }), _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 16, "size": 17, "text": 'q = ' + digits(a.q, 5) + ' nm⁻¹\u3000·\u3000I = ' + digits(a.I * 100, 5) + '%', "tone": warm })] });
}
function Phonon({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = latticeMode(p, t), step = (w - 32) / 12, L = 16 + step / 2, y = h * .204;
    const site = (i: number) => L + step * i, atom = (i: number) => site(i) + step * .282 * a.x(i);
    const scale = a.top / Math.max(a.top, counterpart ? latticeMode(counterpart, t).top : 0);
    const X = (m: number) => 35 + (m + 6) * (w - 70) / 12, b = h * .716, Y = (f: number) => b - h * .297 * f * scale;
    const vg = a.speed === null ? (zh ? '左右极限反号' : 'opposite limits') : digits(a.speed, 5) + ' m/s';
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 27, "width": w - 22, "text": (zh ? '周期链\u3000·\u3000两端相接' : 'Periodic chain · ends join') + '\u3000 m = ' + a.m, "size": 17 }), seq(12).map(i => {
                const u = atom(i), x = site(i), z = atom(i + 1);
                return _jsxs("g", { "key": i, ...spot('atom' + i, (zh ? '格点 ' : 'Site ') + (i + 1) + ' · ' + (zh ? '相对位移 ' : 'Displacement / amplitude ') + digits(a.x(i), 5)), children: [_jsx(Guide, { "x": x, "y": y - 21, "u": x, "v": y + 21, "color": muted }), _jsx(Guide, { "x": u, "y": y, "u": Math.min(w - 4, z), "v": y, "dash": false, "color": z - u < step ? warm : faint, "width": 1.6 + 4 * a.elastic(i) }), _jsx(Guide, { "x": x, "u": u, "y": y + 17, "v": y + 17, "color": i ? blue : warm, "width": 3, "dash": false }), _jsx("circle", { "cx": u, "cy": y + 17, "r": 2.6, "fill": i ? blue : warm }), _jsx("circle", { "cx": u, "cy": y, "r": Math.min(9, step * .2), "fill": i === 0 ? warm : blue, "stroke": paper, "strokeWidth": 1.3 }), i === 0 && _jsx(Guide, { "x": 4, "y": y, "u": u - 6, "v": y, "color": atom(0) - atom(-1) < step ? warm : faint, "width": 1.6 + 4 * a.elastic(-1), "dash": false })] });
            }), _jsx(Tag, { "x": 20, "y": h * .36, "anchor": "start", "size": 17, children: zh ? '频率 / THz' : 'Frequency / THz' }), _jsx(Tag, { "x": w - 20, "y": h * .36, "anchor": "end", "size": 17, "color": blue, children: 'f = ' + digits(a.freq, 6) }), _jsx(Guide, { "x": X(-6), "y": b, "u": X(6), "v": b, "dash": false, "color": muted }), _jsx(Guide, { "x": X(0), "y": Y(1), "u": X(0), "v": b, "color": muted }), _jsx("polyline", { "points": poly(144, f => [X(12 * f - 6), Y(Math.abs(Math.cos(Math.PI * f)))]), "fill": "none", "stroke": teal, "strokeWidth": 2.4, ...spot('dispersion', (zh ? '最高频率 ' : 'Maximum ') + digits(a.top, 5) + ' THz') }), (a.m === 6 ? [-6, 6] : a.m ? [a.m] : []).map(m => {
                const slope = Math.sign(m) * Math.PI / 12 * Math.cos(m * Math.PI / 12);
                const dx = Math.max(-1.6, -6 - m, m > 0 ? -m : -1.6), du = Math.min(1.6, 6 - m, m < 0 ? -m : 1.6);
                return _jsxs("g", { "key": m, ...spot('slope' + m, vg), children: [_jsx(Guide, { "x": X(m), "u": X(m), "y": Y(a.ratio), "v": b, "color": blue }), _jsx(Guide, { "x": X(m + dx), "y": Y(a.ratio + dx * slope), "u": X(m + du), "v": Y(a.ratio + du * slope), "color": warm, "width": 4, "dash": false })] });
            }), [-6, -3, 0, 3, 6].map(n => _jsx(Tag, { "key": n, "x": X(n), "y": b + 27, "color": muted, "size": 16, children: n === -6 ? '−π' : n === 6 ? 'π' : n === 3 ? 'π/2' : n === -3 ? '−π/2' : '0' })), seq(13).map(i => {
                const n = i - 6, x = X(n), cy = Y(Math.abs(Math.sin(n * Math.PI / 12))), on = n === a.m || (n === -6 && a.m === 6);
                return _jsxs("g", { "key": i, children: [_jsx(Pin, { "x": x, "y": cy, "r": on ? 8 : 4.4, "outline": !on, "id": 'mode' + i, "word": 'm = ' + n, "color": on ? blue : teal }), _jsx(Tap, { "x": x, "y": cy, "w": (w - 70) / 12, "h": 46, "control": "mode", "value": n === -6 ? 6 : n, "at": "keep", "label": 'm = ' + n })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 37, "width": w - 22, "text": 'ka\u3000·\u3000' + (zh ? '点选波数' : 'Select a wave number'), "tone": muted, "size": 16 }), _jsx(Label, { "x": w / 2, "y": h - 10, "width": w - 20, "text": (zh ? '群速度 ' : 'Group velocity ') + vg, "size": 18, "tone": blue, "id": "speed" })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { daughter: Daughter, bindingcurve: Binding, bragg: Bragg, phonon: Phonon };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */