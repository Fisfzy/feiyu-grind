// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/detectors-materials.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {cooling,domainState} from "../../../core/model/lecture/labs/detectors-materials.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,Pin,poly,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {Axes,plane,space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export function Domains({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = domainState(p, t), max = Math.max(p.peak!, counterpart?.peak ?? 0) || 1;
    const g = plane(w, h, -max * 1.09, max * 1.09, -1.1, 1.1, { left: w * .477, right: 22, top: 70, bottom: 112 }), { X, Y } = g;
    const sx = w * .064, sy = (g.b - g.t) / 6;
    const U = (i: number) => 36 + ((i % 4) + .5) * sx, V = (i: number) => g.t + (.5 + Math.floor(i / 4)) * sy;
    const path = [0, 1, 0, -1, 0, 1], tx = (s: number) => 28 + (w - 56) * s / 5, ty = (v: number) => h - 55 - 14 * v, step = Math.min(4, Math.floor(t));
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .245, "y": 27, "width": w * .47, "text": 'H = ' + digits(a.H, 5) + ' A/m', "size": 18, "id": "H" }), _jsx(Label, { "x": w * .744, "y": 27, "width": w * .47, "text": 'M/Mₛ = ' + digits(a.M, 6), "tone": teal, "id": "M" }), _jsx(Label, { "x": w * .219, "y": g.t - 12, "width": w * .37, "text": '↑ ' + a.positive + '\u3000·\u3000↓ ' + (24 - a.positive), "size": 17, "id": "signs" }), a.thresholds.map((threshold, j) => {
                const v = a.spins[2 * j]!, other = a.spins[2 * j + 1]!, x = U(2 * j), y = V(2 * j);
                if (v !== other)
                    return null;
                return _jsx("rect", { "key": j, "x": x - sx * .46, "y": y - sy * .45, "width": sx * 1.92, "height": sy * .9, "fill": "none", "rx": 6, "stroke": v > 0 ? blue : warm, "strokeWidth": 2, ...spot('pair' + j, '±' + digits(threshold, 5) + ' A/m') });
            }), a.spins.map((v, i) => {
                const x = U(i), y = V(i), c = v > 0 ? blue : warm;
                return _jsxs("g", { "key": i, ...spot('dom' + i, (v > 0 ? '↑ ' : '↓ ') + (zh ? '门槛 ' : 'Threshold ') + digits(a.thresholds[i >> 1]!, 5) + ' A/m'), children: [_jsx("rect", { "x": x - sx * .46, "y": y - sy * .46, "width": sx * .92, "height": sy * .92, "rx": 5, "fill": c, "opacity": .109 }), _jsx("path", { "d": "M0 8V-8M-5-3L0-8L5-3", "stroke": c, "strokeWidth": 2.4, "strokeLinecap": "round", "fill": "none", "transform": `translate(${x} ${y}) scale(1 ${v})` })] });
            }), _jsx(Axes, { "g": g, "xs": [-max, max], "ys": [-1, 1], "x": "H", "y": "M/M\u209B" }), _jsx("polyline", { "points": a.history.map(v => [X(v.H), Y(v.M)]).join(' '), "stroke": teal, "strokeWidth": 2.8, "fill": "none" }), [0, 2, 4].map(i => {
                if (i > t)
                    return null;
                const m = domainState(p, i).M, cy = Y(m), tone = i === 0 ? ink : m > 0 ? blue : warm;
                return _jsxs("g", { "key": i, ...spot('memory' + i, 'H = 0 · M/Mₛ = ' + digits(m, 5)), children: [_jsx(Guide, { "x": X(0) - 14, "y": cy, "u": X(0) + 14, "v": cy, "color": tone, "dash": false, "width": 3 }), _jsx("circle", { "cx": X(0), "cy": cy, "r": 4, "fill": tone }), _jsx(Guide, { "x": tx(i), "u": tx(i), "y": ty(0), "v": ty(0) - m * 19, "color": tone, "width": 4, "dash": false })] });
            }), _jsx(Pin, { "x": X(a.H), "y": Y(a.M), "outline": true, "id": "here", "word": digits(a.H, 6) + ' A/m · ' + digits(a.M, 6) }), _jsx(Label, { "x": w * .206, "y": g.b + 21, "width": w * .39, "text": (zh ? '同向对数 ' : 'Aligned pairs ') + a.thresholds.filter((_, j) => a.spins[2 * j] === a.spins[2 * j + 1]).length + '/12', "size": 16, "tone": muted }), _jsx("polyline", { "points": path.map((v, i) => [tx(i), ty(p.peak ? v : 0)]).join(' '), "stroke": muted, "strokeWidth": 1.7, "fill": "none" }), path.map((v, i) => {
                const x = tx(i), y = ty(p.peak ? v : 0), label = !p.peak ? '0' : ['0', '+', '0', '−', '0', '+'][i]!;
                return _jsxs("g", { "key": i, children: [_jsx("circle", { "cx": x, "cy": y, "r": 3, "fill": ink }), _jsx(Tag, { "x": x, "y": h - 6, "size": 15, "color": muted, children: label }), _jsx(Tap, { "x": x, "y": h - 17, "w": 50, "h": 34, "control": "time", "value": i, "label": 'H = ' + digits(v * p.peak!, 4) + ' A/m · ' + i })] });
            }), _jsx(Pin, { "x": tx(t), "y": ty(p.peak ? a.H / p.peak : 0), "r": 7, "outline": true, "id": "sweep", "word": (zh ? '外场历程 ' : 'Field history ') + step + ' → ' + (step + 1) }), _jsx(Drag, { "control": "time", "r": 21, "cx": tx(t), "cy": ty(p.peak ? a.H / p.peak : 0), "label": zh ? '拖外场历程' : 'Scrub field history', "value": u => 5 * (u - 28) / (w - 56) })] });
}
export function Meissner({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = cooling(p, t), d = a.d, level = p.applied!, top = Math.max(level, counterpart?.applied ?? 0) || 1;
    const edge = Math.max(d, counterpart?.half ?? 0);
    const g = plane(w, h, -edge, edge, 0, top * 1.13, { left: 56, right: 30, top: 108, bottom: 96 }), { X, Y } = g;
    const state = a.superconducting ? zh ? '超导' : 'Meissner' : a.perfect ? zh ? '磁通保持' : 'Frozen flux' : zh ? '正常态' : 'Normal';
    const tx = 28 + t / 6 * (w - 56), threshold = p.ideal ? p.tc! : a.threshold;
    const when = a.crossing === null ? null : a.crossing / 6;
    return _jsxs("g", { children: [_jsx(Options, { "x": 13, "y": 25, "w": w - 26, "control": "ideal", "selected": p.ideal!, "items": zh ? ['超导平板', '理想导体'] : ['Superconductor', 'Perfect conductor'], "at": "keep" }), _jsx(Label, { "x": w * .254, "y": 64, "width": w * .47, "text": 'T = ' + digits(a.T, 5) + ' K', "id": "temp", "tone": blue, "size": 17 }), _jsx(Label, { "x": w * .746, "y": 64, "width": w * .47, "text": state, "id": "state", "tone": a.superconducting ? teal : ink, "size": 17 }), _jsx("rect", { "x": X(-d), "y": g.t, "width": X(d) - X(-d), "height": g.b - g.t, "fill": blue, "fillOpacity": .045 }), _jsx("polygon", { "points": X(-d) + ',' + Y(0) + ' ' + poly(260, f => {
                    const v = d * Math.sin((f - .5) * Math.PI);
                    return [X(v), Y(a.profile(v))];
                }) + ' ' + X(d) + ',' + Y(0), "fill": teal, "fillOpacity": .18 }), seq(13).map(i => {
                const q = d * (i - 6) / 6;
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(q), "y": Y(level), "u": X(q), "v": Y(a.profile(q)), "color": muted }), _jsx(Guide, { "x": X(q), "y": Y(a.profile(q)), "u": X(q), "v": Y(0), "color": teal, "dash": false, "width": 2 })] });
            }), _jsx(Axes, { "g": g, "xs": [-d, 0, d], "ys": [0, top], "x": "", "y": "", "grid": false }), _jsx(Label, { "x": w / 2, "y": 91, "width": w - 30, "text": (zh ? '中心场比 ' : 'B(0) / Bc(0) = ') + digits(a.center, 6), "tone": teal, "size": 17, "id": "center" }), _jsx(Guide, { "x": X(-d), "y": Y(level), "u": X(d), "v": Y(level), "color": muted }), _jsx("polyline", { "points": poly(260, f => {
                    const v = d * Math.sin((f - .5) * Math.PI);
                    return [X(v), Y(a.profile(v))];
                }), "fill": "none", "stroke": teal, "strokeWidth": 3 }), _jsx(Pin, { "x": X(0), "y": Y(a.center), "color": teal, "id": "probe", "word": 'B(0)/Bc(0) = ' + digits(a.center, 7) }), _jsx(Label, { "x": w / 2, "y": h - 48, "width": w - 18, "text": 'x / λ₀\u3000·\u3000B / Bc(0)\u3000·\u3000' + (zh ? '外场 ' : 'Applied ') + digits(level, 4), "size": 16, "tone": muted }), _jsx(Guide, { "x": 28, "y": h - 25, "u": w - 28, "v": h - 25, "color": muted, "dash": false }), when !== null && when <= 1 && when >= 0 && _jsx("path", { "d": `M${28 + when * (w - 56)} ${h - 35}v20`, "stroke": warm, "strokeWidth": 2, ...spot('Tc', digits(threshold, 5) + ' K') }), _jsx(Pin, { "x": tx, "y": h - 25, "id": "cool", "outline": true, "word": digits(a.T, 6) + ' K' }), _jsx(Drag, { "cx": tx, "cy": h - 25, "control": "time", "label": zh ? '冷却过程' : 'Cooling', "value": u => 6 * (u - 28) / (w - 56) })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */