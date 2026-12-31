// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-band.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {bandState} from "../../../core/model/lecture/labs/starlight-carriers.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {num,ochre,signed,Trace,turn,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Options} from "./step-paper.js";
export function Band({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = bandState(p, t);
    const edge = compact ? 365 : 336, X = (k: number) => 34 + (edge - 34) * (.5 + k / turn);
    const height = (v: typeof p) => v.gap! / 2 + v.hopping! * 4;
    const limit = Math.max(height(p), counterpart ? height(counterpart) : 0);
    const mid = compact ? 112 : 140, Y = (e: number) => mid - e * (compact ? 43 : 64) / limit;
    const letter = (m: number) => 'ABCDEF'[(m + 6) % 6]!;
    const left = compact ? 41 : 400, dx = (w - left - 9) / 6, center = (n: number) => left + dx * (n + .5);
    const cy = compact ? 254 : 120, unit = compact ? 25 : 42;
    const shift = t * p.kick! / 6, max = Math.max(90, Math.abs(p.kick!), Math.abs(counterpart?.kick ?? 0));
    const start = compact ? 153 : 193, end = w - 32, slider = (f: number) => start + (f / max + 1) * (end - start) / 2;
    const tag = (v: number) => Math.abs(v) < 1e-12 ? '0' : signed(v, 4);
    const val = a.modes[6]!.speed;
    const focus = p.states === 2 ?
        (Math.abs(val) < 1e-12 ? zh ? '移走和添入的电流项都为 0' : 'Both current terms are zero' :
            zh ? '价带少 ' + tag(val) + '  ·  导带添 ' + tag(-val) : 'Lost ' + tag(val) + '  ·  added ' + tag(-val)) :
        p.states === 1 ? (zh ? 'A 组 ' : 'Pair A ') + tag(val) + '  ' + (tag(-val) === '0' ? '+ 0' : tag(-val)) + ' = 0' :
            zh ? '五项都缺少相隔 π 的搭档' : 'Five terms without π partners';
    const describe = (j: number) => {
        const m = a.modes[j]!, n = a.modes[j + 6]!;
        const contribution = (v: typeof m) => v.pair || v.valence ? signed(v.chargeFlow, 8) : zh ? '空' : 'Empty';
        return letter(j) + ' · ' + contribution(n) + ' / ' + contribution(m);
    };
    return _jsxs("g", { children: [_jsx(Options, { "x": 8, "w": w - 16, "y": 23, "control": "states", "selected": p.states!, "items": zh ? ['部分填充', '价带全满', '激发一对'] : ['Partial', 'Full', 'One pair'] }), _jsx(Txt, { "x": X(0), "y": compact ? 54 : 57, "w": edge - 40, "c": muted, "size": 16, "text": zh ? '横轴 ka   ·   上导带，下价带' : 'ka   ·   conduction above valence' }), _jsx(Guide, { "x": 34, "y": mid, "u": edge, "v": mid, "color": faint, "dash": false }), _jsx(Txt, { "x": 15, "y": mid + 5, "w": 31, "text": "\u2212\u03C0", "size": 15, "c": muted }), _jsx(Txt, { "x": edge + 19, "y": mid + 5, "w": 22, "text": "\u03C0", "size": 15, "c": muted }), [false, true].map(high => _jsx(Trace, { "key": Number(high), "c": muted, "width": 1.75, "points": poly(144, f => [X(turn * (f - .5)), Y(a.level(high, turn * (f - .5)))]) })), a.modes.map(m => {
                const x = X(m.k), L = letter(m.m), lit = L === 'A', y = Y(m.upper);
                const row = compact ? 181 : 230;
                // 零带隙处的圆点可以相接。两条能量曲线仍在原位，用细线标回真实位置。
                return _jsxs("g", { "key": m.m, children: [lit && _jsx("path", { "d": `M${x} ${y - 9}V${row - 17}`, "stroke": ochre, "strokeWidth": 2.3, "strokeDasharray": "4 4" }), [true, false].map(high => {
                            const on = high ? m.pair : m.valence, v = high ? m.upper : m.lower;
                            const cy = mid + (high ? -1 : 1) * Math.max(8.9, mid - y), c = high ? warm : blue;
                            const title = L + ' · ' + (high ? zh ? '导带 ' : 'Conduction ' : zh ? '价带 ' : 'Valence ') + num(v, 6) + ' eV · ' +
                                (on ? (zh ? '电流项 ' : 'Current ') + signed(m.chargeFlow, 8) : zh ? '空态' : 'Empty');
                            return _jsxs("g", { "key": Number(high), ...spot((high ? 'up' : 'low') + m.m, title), children: [Math.abs(cy - Y(v)) > .1 && _jsx(Guide, { "x": x, "u": x, "y": Y(v), "v": cy, "color": muted, "dash": false }), _jsx("circle", { "cx": x, "cy": cy, "r": on ? 6.4 : 4.6, "stroke": on ? paper : m.pair ? warm : muted, "fill": on ? c : paper, "strokeWidth": 1.6, "strokeDasharray": !on && m.pair ? '4 2' : undefined }), lit && (on || m.pair) && _jsx("circle", { "cx": x, "cy": cy, "r": 8.4, "stroke": ochre, "strokeWidth": 1.6, "fill": "none" })] });
                        }), _jsx(Txt, { "x": x, "y": row, "w": 22, "text": L, "size": 15, "c": lit ? ochre : muted, "bold": lit })] });
            }), _jsx(Txt, { "x": (w + left - 12) / 2, "y": compact ? 211 : 56, "w": w - left + 5, "size": 16, "c": ink, "text": zh ? '相隔 π 的两项电流' : 'Current pairs, π apart' }), [-1, 0, 1].map(j => _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": left, "u": w - 9, "y": cy - j * unit, "v": cy - j * unit, "color": j ? faint : muted, "dash": !!j }), _jsx(Txt, { "x": left - 19, "y": cy - j * unit + 5, "w": 30, "text": tag(j), "size": 15, "c": j > 0 ? teal : j < 0 ? warm : muted })] })), seq(6).map(j => {
                const x = center(j), L = letter(j);
                return _jsxs("g", { "key": j, ...spot('terms' + L, describe(j)), children: [!j && _jsx("rect", { "x": x - dx * .43, "width": dx * .86, "y": cy - unit - 5, "height": 2 * unit + 10, "rx": 6, "fill": ochre, "opacity": .12 }), [j + 6, j].map((i, k) => {
                            const m = a.modes[i]!, current = m.chargeFlow, u = x + (k ? 1 : -1) * dx * .16;
                            if (!m.valence && !m.pair)
                                return null;
                            const c = current > 0 ? teal : warm;
                            return _jsxs("g", { "key": i, children: [m.pair && _jsx("path", { "d": `M${u} ${cy}v${-unit * m.speed}`, "stroke": muted, "strokeDasharray": "3 3", "strokeWidth": 3 }), Math.abs(current) < 1e-12 ? _jsx("circle", { "cx": u, "cy": cy, "r": 3.6, "fill": ink }) : _jsx(Guide, { "x": u, "y": cy, "u": u, "v": cy - unit * current, "color": c, "width": dx * .18, "dash": false })] });
                        }), _jsx(Txt, { "x": x, "y": cy + unit + 21, "w": dx - 4, "text": L, "c": j ? muted : ochre, "bold": !j, "size": 16 })] });
            }), _jsx(Txt, { "x": compact ? w / 2 : 505, "y": compact ? 323 : 219, "w": compact ? 376 : 252, "text": focus, "c": muted, "size": 16, "id": "change" }), _jsx(Txt, { "x": compact ? w / 2 : 505, "y": compact ? 350 : 248, "w": compact ? 354 : 246, "c": blue, "size": 20, "bold": true, "text": (zh ? '合电流 ' : 'Net current ') + num(a.total, 6), "id": "sum" }), _jsx(Txt, { "x": 10, "y": h - 20, "w": start - 31, "text": 'Δka = ' + num(shift, 5) + '°', "align": "start", "size": 17, "c": blue }), _jsx(Guide, { "x": start, "y": h - 26, "u": end, "v": h - 26, "dash": false, "color": muted }), [-max, 0, max].map(k => _jsx(Guide, { "key": k, "x": slider(k), "u": slider(k), "y": h - 32, "v": h - 20, "dash": false })), _jsx(Pin, { "x": slider(shift), "y": h - 26, "id": "shift", "r": 8, "word": 'Δka = ' + num(shift, 8) + '°' }), _jsx(Drag, { "cx": slider(shift), "cy": h - 26, "fixed": true, "control": "kick", "value": x => max * (2 * (x - start) / (end - start) - 1), "at": "end" })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */