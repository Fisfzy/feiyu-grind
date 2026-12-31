// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-modes.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {modes} from "../../../core/model/lecture/labs/mechanics-pendula.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,ochre,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,  ink,muted,paper,PlaceOnAxis,poly,type SceneProps,Skin,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
function Coil({ x, u, y, link = false }: {
    x: number;
    u: number;
    y: number;
    link?: boolean;
}) {
    const height = Math.min(7, (u - x) * .17);
    return _jsx(Trace, { "points": poly(108, f => [x + (u - x) * f, y + (f > .06 && f < .94 ? Math.sin((f - .06) / .88 * 14 * Math.PI) * height : 0)]), "c": link ? warm : muted, "width": link ? 2.8 : 2.1 });
}
export function Coupled({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), m = useMark(), hide = waitingForMark(m), a = modes(p, hide ? 0 : t);
    const R = Math.max(Math.abs(p.left!), Math.abs(p.right!)) || 1;
    const end = Math.max(R, Math.abs(counterpart?.left ?? 0), Math.abs(counterpart?.right ?? 0));
    const track = compact ? 86 : 71, size = compact ? 34 : 41, U = w * .142 / end;
    const A = w * .278, B = w * .722, x = A + a.x * U, y = B + a.y * U;
    const rail = track + size / 2 + 1, handle = rail + 17;
    const axis = hide ? h * .61 : handle + (compact ? 35 : 24), dx = (w - 100) / (2 * R), scale = (v: number) => w / 2 + dx * v;
    const link = a.c ? (zh ? '中间簧 ' : 'Link ') + clean(a.c, 4) + ' N/m' : zh ? '已取下中间簧' : 'Link removed';
    const q = (a.x + a.y) * .5, d = (a.x - a.y) * .5;
    const bars = [a.A, a.C, a.B], colors = [blue, warm, teal];
    const names = zh ? ['甲与左簧', '中间弹簧', '乙与右簧'] : ['A + left', 'Link', 'B + right'];
    const base = h - 31, level = compact ? 184 : 144;
    const total = Math.max(a.total, counterpart ? modes(counterpart, 0).total : 0) || 1;
    const energy = (zh ? '总能量 ' : 'Total ') + clean(a.total, 6) + ' J';
    return _jsxs("g", { children: [_jsx(Txt, { "x": w / 2, "y": 21, "w": w * .36, "text": link, "c": a.c ? warm : muted, "bold": true, "size": 16, "id": "link" }), _jsx("path", { "d": `M13 ${track - size * .75}V${rail}H${w - 13}V${track - size * .75}`, "stroke": ink, "strokeWidth": 2.4, "fill": "none" }), _jsx(Coil, { "x": 13, "u": x - size / 2, "y": track }), !!a.c && _jsx(Coil, { "x": x + size / 2, "u": y - size / 2, "y": track, "link": true }), _jsx(Coil, { "x": y + size / 2, "u": w - 13, "y": track }), [x, y].map((u, i) => {
                const v = i ? B : A, c = i ? teal : blue, key = i ? 'right' : 'left';
                const home = v + U * p[key]!, position = (i ? zh ? '乙 ' : 'B ' : zh ? '甲 ' : 'A ') + clean(i ? a.y : a.x, 5) + ' m';
                return _jsxs("g", { "key": i, ...spot('mass' + i, position), children: [_jsx(Txt, { "x": w * (i ? .838 : .162), "y": 21, "w": w * .295, "text": position, "c": c, "bold": true }), _jsx(Guide, { "x": v, "y": 34, "u": v, "v": handle + 6, "color": muted }), _jsx(Skin, { "name": "physics/mass", "x": u - size / 2, "y": track - size / 2, "w": size, "h": size, children: _jsx("rect", { "x": u - size / 2, "y": track - size / 2, "width": size, "height": size, "rx": 4, "stroke": c, "fill": paper, "strokeWidth": 2 }) }), _jsx("path", { "d": `M${u - size / 2} ${rail}h${size}`, "stroke": c, "strokeWidth": 4 }), Math.abs(u - v) > .5 && _jsx("path", { "d": `M${v} ${track - size / 2 - 9}H${u}m0 -4v8M${v} ${track - size / 2 - 13}v8`, "stroke": c, "strokeWidth": 2, "fill": "none" }), !hide && _jsxs("g", { children: [_jsx(Dot, { "x": home, "y": handle, "c": c, "open": true, "r": 6.6, "name": (i ? zh ? '乙初位移 ' : 'Initial B ' : zh ? '甲初位移 ' : 'Initial A ') + p[key] + ' m', "id": key }), _jsx(Drag, { "cx": home, "cy": handle, "control": key, "value": z => (z - v) / U, "fixed": true, "at": "start", "r": 16 }), _jsx(Drag, { "cx": u, "cy": track, "control": key, "value": z => (z - v) / U, "fixed": true, "at": "start", "r": size * .55 })] })] });
            }), m && _jsxs("g", { children: [_jsx(Guide, { "x": scale(-R), "y": axis, "u": scale(R), "v": axis, "dash": false, "color": ink }), [-R, 0, R].map(v => _jsxs("g", { "key": v, children: [_jsx("path", { "d": `M${scale(v)} ${axis - 5}v10`, "stroke": muted, "strokeWidth": 2 }), _jsx(Txt, { "x": scale(v), "y": axis + 24, "w": 86, "text": clean(v) + ' m', "c": muted, "size": 16 })] })), m.value !== undefined && _jsx("circle", { "data-mark": "", "cx": scale(m.value), "cy": axis, "r": 11, "strokeDasharray": "4 3", "strokeWidth": 2.5, "stroke": warm, "fill": "none", ...spot('guess', m.describe(m.value)) }), m.phase === 'done' && _jsx("path", { "data-answer": "", "d": `M${scale(a.y)} ${axis - 8}l8 8-8 8-8-8Z`, "fill": teal }), _jsx(PlaceOnAxis, { "x": 27, "y": axis - 21, "width": w - 54, "height": 50, "zero": scale(0), "unit": dx })] }), hide ? _jsxs("g", { children: [_jsx(Txt, { "x": w / 2, "y": axis - 40, "w": w - 15, "text": zh ? '从平衡位置量起，向右为正。' : 'Right of equilibrium is positive.', "c": muted }), _jsx(Txt, { "x": w / 2, "y": axis + 68, "w": w - 16, "text": zh ? '在尺上标出乙的位移。' : 'Mark B’s displacement on the scale.', "c": teal, "bold": true })] }) : _jsxs("g", { children: [!m && [A, B].map((v, i) => {
                        const split = v + U * q, tip = i ? y : x, c = i ? teal : blue;
                        return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": v, "y": level - 14, "u": v, "v": level + 16, "color": muted, "dash": false }), _jsx(Arrow, { "x1": v, "y1": level - 7, "x2": split, "y2": level - 7, "color": ink, "width": 3.2 }), _jsx(Guide, { "x": split, "y": level - 7, "u": split, "v": level + 8, "color": faint, "dash": false }), _jsx(Arrow, { "x1": split, "y1": level + 8, "x2": tip, "y2": level + 8, "color": ochre, "width": 3.2 }), _jsx(Dot, { "x": tip, "y": level + 8, "c": c, "r": 4.7 }), _jsx(Txt, { "x": v, "y": level + (compact ? 42 : 33), "w": w * .42, "text": i ? zh ? '乙 = q₊ − q₋' : 'B = q₊ − q₋' : zh ? '甲 = q₊ + q₋' : 'A = q₊ + q₋', "c": c, "bold": true, "size": 16 })] });
                    }), [q, d].map((v, i) => {
                        const label = (i ? zh ? '反相 q₋' : 'Opposite q₋' : zh ? '同相 q₊' : 'Common q₊') + '  ' + clean(v, 5) + ' m';
                        const omega = (i ? 'ω₋' : 'ω₊') + ' = ' + clean(i ? a.v : a.w, 5) + ' rad/s';
                        return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": w * (i ? .75 : .25), "y": h - 136 + (compact ? 0 : 19), "w": w * .465, "text": label, "c": i ? ochre : ink, "bold": true, "size": 16, "id": 'mode' + i }), _jsx(Txt, { "x": w * (i ? .75 : .25), "y": h - 113 + (compact ? 0 : 17), "w": w * .465, "text": omega, "size": 16, "c": muted, "id": 'rate' + i })] });
                    }), bars.map((v, i) => {
                        const value = clean(v, 5) + ' J', c = colors[i]!, left = bars.slice(0, i).reduce((s, x) => s + x, 0);
                        return _jsxs("g", { "key": i, ...spot('energy' + i, names[i] + '  ' + value), children: [_jsx(Txt, { "x": w * (i + .5) / 3, "y": base - 37, "w": w * .31, "text": names[i]!, "c": c, "size": 16 }), _jsx(Txt, { "x": w * (i + .5) / 3, "y": base - 16, "w": w * .31, "text": value, "c": c, "bold": true }), _jsx("rect", { "x": 15 + (w - 30) * left / total, "y": base - 7, "width": (w - 30) * v / total, "height": 9, "fill": c })] });
                    }), _jsx(Txt, { "x": w / 2, "y": h - 7, "w": w - 16, "text": energy, "size": 16, "bold": true, "id": "total" })] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */