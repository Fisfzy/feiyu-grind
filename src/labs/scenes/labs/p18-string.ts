// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-string.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {stringWave} from "../../../core/model/lecture/labs/waveflow.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,num,Pick,signed,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
export function Standing({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = stringWave(p, t), other = counterpart ? stringWave(counterpart, t) : a;
    const l = compact ? 104 : 133, r = w - 19, from = compact ? 61 : 49, step = compact ? 60 : 48;
    const wide = Math.min(1, 10 / Math.max(a.n, other.n)), left = Math.max(0, Math.min(1 - wide, a.f - wide / 2));
    const X = (f: number) => l + (r - l) * (f - left) / wide, F = (x: number) => left + wide * (x - l) / (r - l);
    const amp = step * .20 / Math.max(a.amp, other.amp), Y = (v: number, i: number) => from + i * step - v * amp;
    const names = zh ? ['向右', '向左', '合成'] : ['Right', 'Left', 'Sum'];
    const steps = Math.max(160, Math.ceil(42 * a.n * wide)), f0 = X(a.f);
    const samples = seq(steps + 1).map(i => stringWave(p, t, left + i * wide / steps));
    const peak = Math.max(2 * a.total / a.L, 2 * other.total / other.L), floor = h - (compact ? 101 : 83);
    const meter = (v: number) => floor - (compact ? 49 : 44) * v / peak;
    const first = Math.ceil(left * a.n), last = Math.floor((left + wide) * a.n);
    const fText = 'f = ' + num(a.nu) + ' Hz', probe = 'x = ' + num(a.f * a.L) + ' m';
    const tick = zh ? '沿弦拖探针' : 'Move along the string';
    return _jsxs("g", { "role": "group", "aria-label": fText + ' · ' + probe, children: [_jsx(Txt, { "x": w * .25, "y": 21, "w": w * .47, "text": fText, "id": "frequency", "bold": true }), _jsx(Txt, { "x": w * .74, "y": 21, "w": w * .48, "text": probe + (wide < 1 ? zh ? ' · 局部' : ' · Zoom' : ''), "id": "position" }), _jsx(Guide, { "x": f0, "y": 33, "u": f0, "v": floor, "color": muted, "width": 1.4 }), (['right', 'left', 'y'] as const).map((key, i) => {
                const c = [teal, warm, blue][i]!, y = Y(0, i), v = Y(a[key], i);
                const label = names[i]!, value = signed(a[key] * 1000, 4) + ' mm';
                return _jsxs("g", { "key": key, ...spot('wave' + i, label + ' ' + value), children: [_jsx(Txt, { "x": l * .43, "y": y - 4, "w": l * .78, "text": label, "c": c, "bold": true, "size": 16 }), _jsx(Txt, { "x": l * .43, "y": y + 16, "w": l * .85, "text": value, "c": c, "size": 16, "bold": i === 2 }), _jsx(Guide, { "x": l, "y": y, "u": r, "v": y, "color": faint, "dash": false }), _jsx(Trace, { "points": samples.map(q => X(q.f) + ',' + Y(q[key], i)).join(' '), "c": c, "dash": i === 1 ? '6 4' : undefined, "width": i === 2 ? 3.5 : 2.4 }), i !== 2 && _jsx(Arrow, { "x1": i ? r : l, "x2": i ? r - 25 : l + 25, "y1": y - step * .34, "y2": y - step * .34, "color": c, "width": 1.7 }), i === 2 && seq(last - first + 1).map(j => _jsx("path", { "key": j, "d": `M${X((first + j) / a.n)} ${y - 5}v10`, "stroke": ink, "strokeWidth": 2 })), i === 2 && _jsx(Trace, { "c": warm, "width": 2.2, "id": "slope", "name": (zh ? '斜率 ' : 'Slope ') + num(a.slope), "points": poly(2, f => {
                                const q = Math.min(left + wide, Math.max(left, a.f + (f - .5) * .23 / a.n));
                                return [X(q), Y(a.y + a.slope * a.L * (q - a.f), i)];
                            }) }), _jsx("path", { "d": `M${f0} ${y}V${v}`, "stroke": c, "strokeWidth": 3 }), _jsx(Dot, { "x": f0, "y": v, "c": c, "open": true, "r": 5.5, "id": 'read' + i, "name": label + ' ' + value }), _jsx(Drag, { "cx": f0, "cy": v, "control": "probe", "value": x => 100 * F(x), "fixed": true, "label": tick + ' · ' + label })] });
            }), _jsx(Txt, { "x": l * .43, "y": floor - 25, "w": l * .85, "text": zh ? '能量密度' : 'Energy', "size": 16 }), _jsx(Txt, { "x": l * .43, "y": floor - 4, "w": l * .85, "text": "\u00B5J/m", "size": 16, "c": muted }), _jsx(Guide, { "x": l, "y": floor, "u": r, "v": floor, "dash": false }), (['elastic', 'kinetic'] as const).map((key, i) => {
                const c = i ? teal : warm, name = i ? zh ? '动能' : 'Kinetic' : zh ? '弹性势能' : 'Elastic';
                const label = name + '  ' + num(a[key] * 1e6, 5) + ' µJ/m';
                const pts = samples.map(q => X(q.f) + ',' + meter(q[key])).join(' ');
                return _jsxs("g", { "key": key, children: [_jsx("polygon", { "points": l + ',' + floor + ' ' + pts + ' ' + r + ',' + floor, "fill": c, "opacity": .1 }), _jsx(Trace, { "points": pts, "c": c, "width": 2.1, "dash": i ? '5 3' : undefined, "id": key, "name": label }), _jsx("circle", { "cx": f0, "cy": meter(a[key]), "r": i ? 3.3 : 5.8, "fill": i ? teal : paper, "stroke": c, "strokeWidth": 1.9 }), _jsx(Txt, { "x": w * (.25 + .5 * i), "y": floor + (compact ? 34 : 26), "w": w * .48, "text": label, "size": 17, "c": c, "bold": true })] });
            }), [1, 2, 3, 4].map((n, i) => _jsx(Pick, { "key": n, "x": w * (i + .5) / 4, "y": h - 13, "w": w * .24, "text": 'n = ' + n, "value": n, "active": n === a.n, "control": "harmonic" }))] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */