// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-phase.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {hamilton,phaseSpan,type XP} from "../../../core/model/lecture/labs/mechanics.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Trace,Txt} from "./p18-ink.js";
import {blue,faint,Guide,ink,muted,paper,poly,type SceneProps,spot,Tag,teal,warm} from "./paper.js";
import {clean,FreePoint,plane,space} from "./plot-paper.js";
export function PhaseSpace({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = hamilton(p, t), b = hamilton(p, 0);
    const both = counterpart ? [p, counterpart] : [p];
    const duration = Math.max(...both.map(phaseSpan)), trail = Math.min(t, phaseSpan(p));
    const bounds = both.map(q => {
        const z = hamilton(q, 0), amp = z.m * z.ω;
        const r = Math.abs(z.x) + q.width! / 2, s = Math.abs(z.q) + q.height! / 2;
        return { x: amp ? Math.hypot(r, s / amp) : r + duration * s / z.m, p: amp ? Math.hypot(amp * r, s) : s };
    });
    const rx = 1.04 * Math.max(...bounds.map(m => m.x)), ry = 1.04 * Math.max(...bounds.map(m => m.p));
    const g = plane(w, h, -rx, rx, -ry, ry, { left: 32, right: 42, top: 55, bottom: compact ? 130 : 113 });
    const { X, Y } = g, rail = g.b + 31;
    const same = a.now.x === a.twin.x, match = a.now.p === a.twin.p;
    const detail = same ? match ? zh ? '位置、动量都相同' : 'Same x and p' : zh ? '同一位置，不同动量' : 'Same x, different p' :
        match ? zh ? '位置不同，动量相同' : 'Same p, different x' : zh ? '位置和动量都不同' : 'Different x and p';
    const title = (zh ? '框面积 ' : 'Area ') + clean(a.area, 6) + ' J·s';
    const word = (v: XP) => clean(v.x, 5) + ' m · ' + clean(v.p, 5) + ' kg·m/s';
    return _jsxs("g", { "role": "group", "aria-label": title + ' · ' + detail, children: [_jsx(Txt, { "x": w * .245, "y": 22, "w": w * .46, "text": title, "c": teal, "bold": true, "id": "area" }), _jsx(Txt, { "x": w * .744, "y": 22, "w": w * .48, "text": detail, "c": ink, "bold": true }), _jsx(Guide, { "x": g.l, "y": Y(0), "u": g.r, "v": Y(0), "dash": false }), _jsx(Guide, { "x": X(0), "y": g.t, "u": X(0), "v": g.b, "dash": false }), _jsx(Tag, { "x": X(0), "y": 46, "size": 15, "color": muted, children: "p / (kg\u00B7m/s)" }), _jsx(Tag, { "x": g.r + 22, "y": Y(0) + 5, "size": 15, "color": muted, children: "x/m" }), [b, a].map((q, i) => {
                const z = q.vertices;
                return _jsxs("g", { "key": i, ...spot('phaseBox' + i, (i ? zh ? '当前框 ' : 'Now ' : zh ? '初始框 ' : 'Start ') + title), children: [_jsx("polygon", { "points": z.map(v => X(v.x) + ',' + Y(v.p)).join(' '), "stroke": i ? teal : muted, "fill": teal, "fillOpacity": i ? .17 : .02, "strokeDasharray": i ? undefined : '5 5', "strokeWidth": i ? 2.3 : 1.6 }), [0, 1].map(side => {
                            const u = z[side]!, v = z[(side + 1) % 4]!, r = z[side + 2]!, s = z[(side + 3) % 4]!;
                            return _jsx(Guide, { "key": side, "x": X((u.x + v.x) / 2), "y": Y((u.p + v.p) / 2), "u": X((r.x + s.x) / 2), "v": Y((r.p + s.p) / 2), "color": i ? teal : faint, "width": 1.2, "dash": !i });
                        })] });
            }), _jsx(Guide, { "x": g.l, "y": rail, "u": g.r, "v": rail, "color": ink, "width": 1.8, "dash": false }), _jsx(Txt, { "x": g.r + 22, "y": rail + 5, "w": 38, "text": zh ? '位置' : 'x', "size": 15, "c": ink }), _jsx("path", { "d": `M${X(0)} ${rail - 6}v12`, "stroke": ink, "strokeWidth": 2 }), [a.now, a.twin].map((v, i) => {
                const c = i ? warm : blue, name = i ? zh ? '乙' : 'B' : zh ? '甲' : 'A', desc = name + ' ' + word(v);
                const q = i ? -a.q : a.q, x = X(v.x), y = Y(v.p);
                return _jsxs("g", { "key": i, children: [_jsx(Trace, { "points": poly(128, f => { const z = a.shift({ x: a.x, p: q }, a.ω ? t - (1 - f) * trail : f * t); return [X(z.x), Y(z.p)]; }), "c": c, "width": i ? 2.7 : 2.4, "dash": i ? '7 5' : undefined, "opacity": .78 }), _jsx(Guide, { "x": x, "y": y, "u": x, "v": rail, "color": c }), _jsx(Dot, { "x": x, "y": y, "r": i ? 4.6 : 7.1, "c": c, "id": 'state' + i, "name": desc }), _jsx("path", { "d": i ? `M${x} ${rail}l-7 11h14Z` : `M${x} ${rail}l-7 -11h14Z`, "fill": c, "stroke": paper, "strokeWidth": 1.1 }), _jsx(Txt, { "x": w * (i ? .75 : .25), "y": h - 50, "w": w * .475, "text": name + '   x = ' + clean(v.x, 5) + ' m', "c": c, "bold": true, "size": 17, "id": 'X' + i }), _jsx(Txt, { "x": w * (i ? .75 : .25), "y": h - 25, "w": w * .475, "text": 'p = ' + clean(v.p, 5) + ' kg·m/s', "c": c, "size": 16, "id": 'P' + i })] });
            }), _jsx(FreePoint, { "g": g, "x": a.x, "y": a.q, "xkey": "x", "ykey": "momentum", "label": (zh ? '甲的初态 ' : 'Initial A ') + word(b.now), "r": 8 }), a.now.x === a.x && a.now.p === a.q && _jsxs("g", { "pointerEvents": "none", children: [_jsx(Dot, { "x": X(a.x), "y": Y(a.q), "r": 4.6, "c": blue }), same && match && _jsx(Dot, { "x": X(a.x), "y": Y(a.q), "r": 2.5, "c": warm })] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */