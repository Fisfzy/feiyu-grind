// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-hr.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {endTrack,masses,reached,starAt} from "../../../core/model/lecture/labs/starlight.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,ochre,Trace,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,spot,teal} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Options} from "./step-paper.js";
const ends = masses.map((_, track) => endTrack({ track }));
const giants = masses.map((_, track) => reached({ track }, 3)!);
const maxTime = Math.max(...ends);
const wide = (v: number) => clean(v, 6) + ' Gyr';
export function HR({ p, t, compact, zh, counterpart, elapsed }: SceneProps) {
    const { w, h } = space(compact), k = p.track!, a = starAt(p, t), end = ends[k]!;
    const alt = counterpart && counterpart.track !== k ? counterpart.track! : (k ? 0 : 3);
    const l = 42, r = w * .61, top = compact ? 64 : 52, b = compact ? 211 : 160;
    const X = (v: number) => l + (r - l) * (3.933 - v) / .315, Y = (v: number) => b - (b - top) * (v + .23) / 1.8;
    const cx = w * .824, cy = compact ? 105 : 86, unit = compact ? 5.35 : 4.9;
    const gate = 3 * unit, y = compact ? 269 : 213, dy = compact ? 42 : 31;
    const start = compact ? 80 : 100, span = w - start - (compact ? 116 : 149);
    const A = (time: number) => start + span * time / maxTime;
    const estimate = 10 * starAt(p, 0).requirement;
    const done = t >= end - 1e-9;
    const atGate = Math.abs(t - giants[k]!) < 1e-8;
    const label = atGate ? (zh ? '同从 ' + wide(starAt(p, 0).age) + ' 起' : 'Start at ' + wide(starAt(p, 0).age)) : (zh ? '星龄 ' : 'Age ') + clean(a.age, 6) + ' Gyr';
    const age = (u: number) => maxTime * (u - start) / span;
    return _jsxs("g", { children: [_jsx(Options, { "x": 5, "y": 22, "w": w - 10, "control": "track", "items": masses.map(m => m + ' M☉'), "selected": k, "at": "keep" }), _jsx(Guide, { "x": l, "y": top, "u": l, "v": b, "dash": false }), _jsx(Guide, { "x": l, "y": b, "u": r, "v": b, "dash": false }), _jsx(Txt, { "x": l - 7, "y": top - 4, "w": l - 12, "text": "L\u2609", "c": muted, "align": "end", "size": 16 }), [1, 5, 20].map(L => _jsxs("g", { "key": L, children: [_jsx(Guide, { "x": l, "y": Y(Math.log10(L)), "u": r, "v": Y(Math.log10(L)), "color": faint }), _jsx(Txt, { "x": l - 7, "y": Y(Math.log10(L)) + 5, "align": "end", "w": 31, "text": String(L), "c": muted, "size": 15 })] })), [8000, 6000, 4500].map(T => _jsxs("g", { "key": T, children: [_jsx(Guide, { "x": X(Math.log10(T)), "y": b, "u": X(Math.log10(T)), "v": b + 6, "dash": false }), _jsx(Txt, { "x": X(Math.log10(T)), "y": b + 22, "w": 51, "text": String(T), "c": muted, "size": 15 })] })), _jsx(Txt, { "x": r + 13, "y": b + 22, "w": 20, "text": "K", "c": muted, "size": 15 }), [alt, k].map((track, i) => {
                const q = { track }, last = ends[track]!, gate = giants[track]!, stamp = Math.min(elapsed ?? t, last);
                const now = starAt(q, stamp), initial = starAt(q, 0), stop = starAt(q, gate), final = starAt(q, last);
                const tone = i ? blue : teal, j = y + dy * (2 - i);
                // 包含原表每个转折点，每条曲线严格截在 8 R☉。
                const path = (v: typeof a) => [[X(initial.logT), Y(initial.logL)],
                    ...now.arr.filter(row => row[0]! > 200 && row[0]! < 1000 * v.age).map(d => [X(d[1]!), Y(d[2]!)]),
                    [X(v.logT), Y(v.logL)]].map(pt => pt.join(',')).join(' ');
                const mass = now.mass + ' M☉', time = wide(stop.age);
                const name = mass + ' · ' + clean(now.T, 6) + ' K · ' + clean(now.L, 6) + ' L☉ · ' + wide(now.age);
                return _jsxs("g", { "key": track, children: [_jsx(Trace, { "points": path(final), "width": 2, "c": tone, "dash": "4 4", "opacity": .52 }), _jsx(Trace, { "points": path(now), "width": i ? 3.3 : 2.5, "c": tone, "dash": i ? undefined : '8 3', "id": 'track' + i, "name": name }), _jsx(Dot, { "x": X(now.logT), "y": Y(now.logL), "r": i ? 6.8 : 5, "c": tone, "open": !i, "id": i ? 'star' : 'other', "name": name }), _jsx("path", { "d": `M${X(stop.logT)} ${Y(stop.logL) - 4.6}l4.6 4.6-4.6 4.6-4.6-4.6Z`, "fill": ochre, "stroke": paper, "strokeWidth": 1.3, ...spot('giant' + i, mass + ' · 3 R☉ · ' + time) }), _jsx(Txt, { "x": 9, "y": j + 5, "w": start - 18, "text": mass, "align": "start", "c": tone, "bold": !!i }), _jsx(Guide, { "x": start, "y": j, "u": A(maxTime), "v": j, "color": faint, "dash": false, "width": 1.4 }), _jsx(Guide, { "x": start, "y": j, "u": A(last), "v": j, "color": tone, "dash": true, "width": 2.1 }), _jsx(Guide, { "x": start, "y": j, "u": A(stamp), "v": j, "color": tone, "dash": false, "width": 3.5 }), _jsx("path", { "d": `M${A(gate)} ${j - 7}l7 7-7 7-7-7Z`, "fill": ochre, "stroke": paper, "strokeWidth": 1.5 }), _jsx(Dot, { "x": A(stamp), "y": j, "c": tone, "open": true, "r": 6.5, "id": 'age' + i, "name": mass + ' · ' + wide(now.age) }), Math.abs(stamp - gate) < 1e-8 && _jsx(Dot, { "x": A(gate), "y": j, "r": 4, "c": ochre }), _jsx(Txt, { "x": w - 9, "y": j + 5, "w": w - start - span - 16, "text": time, "c": tone, "align": "end", "bold": !!i, "size": 16, "id": 'threshold' + i, "word": mass + ' · 3 R☉ · ' + time }), i === 1 && _jsx(Drag, { "cx": A(stamp), "cy": j, "r": 22, "control": "time", "value": age, "label": zh ? '沿星龄尺拖动' : 'Drag model age' })] });
            }), _jsxs("g", { ...spot('radius', clean(a.R, 6) + ' R☉'), children: [_jsx("circle", { "cx": cx, "cy": cy, "r": unit * a.R, "fill": blue, "fillOpacity": .14, "stroke": blue, "strokeWidth": 2.2 }), _jsx("circle", { "cx": cx, "cy": cy, "r": gate, "stroke": ochre, "fill": "none", "strokeDasharray": "4 4", "strokeWidth": 2 }), _jsx("circle", { "cx": cx, "cy": cy, "r": unit, "fill": ink, "fillOpacity": .62 })] }), _jsx(Txt, { "x": cx, "y": cy + 62, "w": w * .3, "text": clean(a.R, 5) + ' R☉', "c": blue, "bold": true }), _jsx(Txt, { "x": cx, "y": cy + 85, "w": w * .29, "text": clean(a.T, 5) + ' K', "c": blue, "size": 16, "id": "temperature" }), _jsx(Txt, { "x": cx, "y": cy + 108, "w": w * .293, "text": clean(a.L, 5) + ' L☉', "c": blue, "size": 16, "id": "luminosity" }), _jsx(Txt, { "x": 9, "y": y + 5, "w": w * .47, "text": label, "align": "start", "c": blue, "bold": true, "size": 17, "id": "age", "word": (zh ? '星龄 ' : 'Age ') + wide(a.age) }), _jsx(Txt, { "x": w - 9, "y": y + 5, "w": w * .47, "align": "end", "text": zh ? '◆ 到达 3 R☉ 的星龄' : '◆ Age at 3 R☉', "c": ochre, "size": 16 }), _jsx(Txt, { "x": w / 2, "y": h - 9, "w": w - 16, "size": 16, "c": muted, "id": "life", "text": (done ? zh ? '节选结束 · ' : 'Track ends · ' : '') + (zh ? '按早期光度粗估主序寿命 ' : 'Early-light estimate ') + wide(estimate) })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */