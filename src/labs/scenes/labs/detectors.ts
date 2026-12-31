// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/detectors.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {diphoton,oscillation,spectrum,trajectory} from "../../../core/model/lecture/labs/detectors.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Domains,Meissner} from "./detectors-materials.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,PlaceOnAxis,poly,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Axes,plane,space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
function Tracks({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = trajectory(p, t), x = w * .321, y = h * .519, r = Math.min(w * .291, h * .37), side = w * .813, bw = w * .35;
    const xy = (s: number, q: number) => {
        const v = a.xy(s, q);
        return [x + r * .5 * v.x, y - r * .5 * v.y] as [
            number,
            number
        ];
    };
    return _jsxs("g", { children: [[1, .72, .44].map((v, i) => _jsx("circle", { "key": i, "cx": x, "cy": y, "r": r * v, "fill": "none", "stroke": i ? faint : ink, "strokeWidth": i ? 2 : 2.3 })), _jsx(Guide, { "x": x, "y": y, "u": x + Math.min(a.length, 2) * r * .5, "v": y, "color": muted }), [-1, 1].map(q => {
                const [u, v] = xy(a.length, q);
                return _jsxs("g", { "key": q, ...spot('track' + q, 'q = ' + q + ' e'), children: [_jsx(Guide, { "x": u, "y": y, "u": u, "v": v, "color": q > 0 ? blue : warm }), _jsx("polyline", { "points": poly(100, z => xy(z * a.length, q)), "stroke": q > 0 ? blue : warm, "strokeWidth": 2.6, "fill": "none", "strokeDasharray": q > 0 ? undefined : '6 4' }), _jsx("circle", { "cx": u, "cy": v, "r": 6, "fill": q > 0 ? blue : warm }), a.length > 0 && Math.abs(v - y) > 14 && _jsx(Tag, { "x": u > x + r - 10 ? u - 16 : u + 16, "y": v + 5, "size": 17, "color": q > 0 ? blue : warm, children: q > 0 ? '+' : '−' })] });
            }), _jsx(Pin, { "x": x, "y": y, "id": "interaction", "word": zh ? '碰撞点' : 'Interaction', "color": ink, "r": 4 }), _jsx(Label, { "x": side, "y": h * .237, "width": bw, "text": 'B ⊙ ' + digits(p.magnet!, 4) + ' T', "id": "magnet", "size": 17 }), _jsx(Label, { "x": side, "y": h * .384, "width": bw, "text": 'pT ' + digits(p.pt!, 5) + ' GeV/c', "tone": blue, "id": "pt", "size": 17 }), _jsx(Label, { "x": side, "y": h * .525, "width": bw, "text": a.radius ? 'R = ' + digits(a.radius, 5) + ' m' : zh ? '直线' : 'Straight', "id": "R", "size": 18 }), _jsx(Label, { "x": side, "y": h * .662, "width": bw, "text": a.hit ? (zh ? '能到外圈' : 'Hits ring') : (zh ? '碰不到外圈' : 'Misses ring'), "tone": a.hit ? teal : warm, "size": 16 }), _jsx(Label, { "x": side, "y": h * .827, "width": bw, "text": zh ? '外圈半径 2 m' : 'Ring radius 2 m', "size": 15, "tone": muted }), _jsx(Label, { "x": x, "y": h - 11, "width": w * .6, "text": zh ? '切换横动量 1.2 ↔ 2.4' : 'Toggle pT 1.2 ↔ 2.4', "tone": blue, "size": 16 }), _jsx(Tap, { "x": x, "y": h - 20, "w": w * .58, "h": 38, "label": zh ? '换横动量' : 'Change pT', "control": "pt", "value": p.pt === 1.2 ? 2.4 : 1.2 })] });
}
function Photons({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = spectrum(p, t), real = p.view === 1, e = a.event;
    const x = w * .218, y = h * .444, r = Math.min(w * .181, h * .202), side = w * .707, bw = w * .55;
    const bwid = (w - 84) / 50, base = h * .704, top = h * .287;
    const ymax = 1.05 * Math.max(real || p.signal ? a.max : spectrum({ ...p, signal: 1 }, 6).max, counterpart?.view === 2 ? spectrum({ ...counterpart, signal: 1 }, 6).max : 0);
    const background = a.base.slice(22, 28).reduce((sum, v) => sum + v, 0);
    const delta = a.window - background, outside = a.total - a.base.reduce((sum, v) => sum + v, 0) - delta;
    const X = (v: number) => 50 + (v - 100) * bwid, Y = (v: number) => base - (base - top) * v / ymax;
    return real ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h * .188, "width": w - 18, "text": zh ? 'CMS · 只选了 120–130 GeV 的 10 对' : 'CMS · 10 selected pairs in 120–130 GeV', "size": 16, "tone": warm, "id": "cut" }), _jsx("circle", { "cx": x, "cy": y, "r": r, "fill": "none", "stroke": faint, "strokeWidth": 10 }), _jsx("circle", { "cx": x, "cy": y, "r": 3.5, "fill": ink }), [e.a1, e.a2].map((phi, i) => {
                const u = x + r * Math.cos(phi), v = y - r * Math.sin(phi), color = i ? teal : blue;
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": x, "y": y, "u": u, "v": v, "color": color, "width": 2.3 }), _jsx(Pin, { "x": u, "y": v, "word": 'γ' + (i + 1) + ' φ = ' + phi, "id": 'g' + i, "color": color, "outline": !!i }), _jsx("circle", { "cx": x + .64 * (u - x), "cy": y + .64 * (v - y), "r": 9, "fill": paper }), _jsx(Tag, { "x": x + .64 * (u - x), "y": y + .64 * (v - y) + 5, "color": color, "size": 16, children: i + 1 })] });
            }), [e.p1, e.p2].map((pt, i) => _jsx(Label, { "key": i, "x": side, "y": h * (.302 + .101 * i), "width": bw, "text": 'γ' + (i + 1) + '   pT ' + pt + ' GeV', "tone": i ? teal : blue, "id": 'pt' + i, "size": 17 })), _jsx(Label, { "x": side, "y": h * .503, "width": bw, "size": 16, "text": 'Δη ' + digits(e.e1 - e.e2, 4) + '\u3000·\u3000Δφ ' + digits(e.a1 - e.a2, 4), "id": "angles" }), t >= 3 && _jsx(Label, { "x": side, "y": h * .61, "width": bw, "text": 'm = ' + digits(e.mass, 7) + ' GeV', "id": "mass", "strong": true }), seq(Math.min(10, a.total)).map(i => {
                const mass = diphoton(i).mass, x = 36 + (mass - 120) * (w - 72) / 10;
                return _jsx("path", { "key": i, "d": `M${x} ${h * .75 - 15}v15`, "stroke": muted, "strokeWidth": 2, ...spot('candidate' + i, 'CMS ' + (i + 1) + ' · ' + digits(mass, 7) + ' GeV') });
            }), _jsx(Guide, { "x": 36, "y": h * .75, "u": w - 36, "v": h * .75, "color": muted, "dash": false }), [120, 125, 130].map(v => _jsx(Tag, { "key": v, "x": 36 + (v - 120) * (w - 72) / 10, "y": h * .75 + 22, "size": 15, "color": muted, children: v })), t >= 3 && _jsx(Pin, { "x": 36 + (e.mass - 120) * (w - 72) / 10, "y": h * .75, "word": 'm = ' + digits(e.mass, 7) + ' GeV', "id": "computed", "color": teal }), seq(10).map(i => {
                const dx = (w - 10) / 10, cx = 5 + dx * (i + .5), on = p.event === i + 1;
                return _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": cx, "y": h - 17, "size": 17, "color": on ? blue : muted, "strong": on, children: i + 1 }), on && _jsx(Guide, { "x": cx - 10, "y": h - 10, "u": cx + 10, "v": h - 10, "color": blue, "dash": false, "width": 2.3 }), _jsx(Tap, { "x": cx, "y": h - 23, "w": dx, "h": 44, "control": "event", "label": 'CMS ' + (i + 1), "value": i + 1 })] });
            })] }) : _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h * .203, "width": w - 18, "text": (zh ? '模拟 · 事件数 ' : 'Simulation · count ') + a.total + '\u3000·\u3000' + (zh ? '窗外新增 ' : 'Added outside ') + outside, "size": 17, "id": "count" }), _jsx("rect", { "x": X(122), "y": top, "width": X(128) - X(122), "height": base - top, "fill": teal, "opacity": .14 }), [122, 128].map(n => _jsx(Guide, { "key": n, "x": X(n), "u": X(n), "y": top, "v": base, "color": teal })), a.counts.map((v, i) => {
                const n = a.base[i]!, x = X(i + 100), d = Math.max(.8, bwid - 1);
                return _jsxs("g", { "key": i, ...spot('bin' + i, '[' + (i + 100) + ', ' + (101 + i) + ') GeV · ' + v), children: [_jsx("rect", { "x": x, "y": Y(n), "height": base - Y(n), "width": d, "fill": muted, "opacity": .72 }), _jsx("rect", { "x": x, "y": Y(v), "height": Y(n) - Y(v), "width": d, "fill": i >= 22 && i < 28 ? blue : warm })] });
            }), [0, Math.floor(a.max / 2), a.max].map(n => _jsxs("g", { "key": n, children: [_jsx(Tag, { "x": 39, "y": Y(n) + 4, "size": 15, "anchor": "end", "color": muted, children: n }), _jsx(Guide, { "x": 50, "y": Y(n), "u": w - 34, "v": Y(n), "color": faint })] })), [100, 110, 120, 130, 140, 150].map(i => _jsx(Tag, { "key": i, "x": X(i), "y": base + 21, "size": 15, "color": muted, children: i })), _jsx(Label, { "x": w * .312, "y": h * .862, "width": w * .58, "size": 16, "text": "[122, 128) GeV", "tone": teal }), _jsx(Label, { "x": w * .312, "y": h * .95, "width": w * .58, "size": 18, "text": background + ' + ' + delta + ' = ' + a.window, "id": "interval" }), _jsx(Label, { "x": w * .793, "y": h * .915, "width": w * .36, "text": p.signal ? zh ? '去掉信号' : 'Signal off' : zh ? '加上信号' : 'Signal on', "tone": blue }), _jsx(Tap, { "control": "signal", "x": w * .793, "y": h * .892, "w": w * .368, "h": 48, "value": 1 - p.signal!, "label": zh ? '切换信号' : 'Toggle signal' })] });
}
function Chamber(o: SceneProps) {
    const { w } = space(o.compact);
    return _jsxs("g", { children: [_jsx(Options, { "x": 6, "y": 25, "w": w - 12, "control": "view", "selected": o.p.view!, "items": o.zh ? ['带电径迹', 'CMS 候选', '模拟质量谱'] : ['Tracks', 'CMS pairs', 'Simulation'] }), o.p.view ? _jsx(Photons, { ...o }) : _jsx(Tracks, { ...o })] });
}
function Neutrino({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = oscillation(p, t), mark = useMark(), wait = waitingForMark(mark);
    const peer = counterpart && oscillation(counterpart, t), end = Math.max(a.L, peer?.L ?? 0) || 1;
    const span = wait ? end : Math.min(end, 4 * (a.first ?? end), 4 * (peer?.first ?? end));
    const left = Math.max(0, Math.min(a.km - span / 2, end - span));
    const g = plane(w, h, left, left + span, 0, 100, { left: 56, top: 64, right: 36, bottom: 98 }), { X, Y } = g;
    const x = X(a.km), z = X(wait ? a.L : a.km);
    const name = zh ? '已走距离' : 'Distance';
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .5, "y": 25, "width": w - 20, "text": (wait ? zh ? '探测器 ' : 'Detector ' : name + ' ') + digits(wait ? a.L : a.km, 7) + ' km', "id": "L" }), _jsx(Axes, { "g": g, "xs": a.L ? [left, left + .5 * span, left + span] : [], "ys": [0, 50, 100], "x": "", "y": "" }), _jsx(Tag, { "x": 21, "y": 51, "color": muted, "size": 16, children: "%" }), _jsx(Label, { "x": w / 2, "y": h - 47, "width": w - 18, "text": wait ? (zh ? '标出原来那一种的比例' : 'Mark the initial flavor fraction') : zh ? '距离 / km' : 'Distance / km', "tone": muted, "size": 16 }), !wait && [1, 0].map(k => {
                const d = Math.max(0, a.km - left);
                return _jsx("polyline", { "key": k, "fill": "none", "stroke": k ? blue : teal, "strokeWidth": 2.8, "strokeDasharray": k ? undefined : '7 4', "points": poly(220, f => [X(left + d * f), Y(100 * Math.abs(k - a.probability(left + d * f)))]) });
            }), !wait && _jsxs("g", { ...spot('shares', 'P₁ + P₂ = 100%'), children: [_jsx("rect", { "x": g.l, "y": 40, "width": (g.r - g.l) * a.same, "height": 10, "fill": blue }), _jsx("rect", { "x": g.l + (g.r - g.l) * a.same, "y": 40, "width": (g.r - g.l) * a.other, "height": 10, "fill": teal }), _jsx("path", { "d": `M${g.l + (g.r - g.l) * a.same} 36v18`, "stroke": ink, "strokeWidth": 2 }), _jsx(Guide, { "x": g.l, "u": x, "y": Y(100 * a.same), "v": Y(100 * a.same), "color": blue }), _jsx(Guide, { "x": g.l, "u": x, "y": Y(100 * a.other), "v": Y(100 * a.other), "color": teal })] }), _jsx(Guide, { "x": z, "y": Y(0), "v": Y(100), "u": z, "color": warm }), !wait && _jsxs("g", { children: [_jsx("circle", { "data-answer": "", "cx": x, "cy": Y(100 * a.same), "r": 6, "stroke": paper, "strokeWidth": 1.8, "fill": blue, ...spot('answer', digits(100 * a.same, 6) + '%') }), _jsx(Pin, { "x": x, "y": Y(100 * a.other), "id": "other", "word": digits(100 * a.other, 6) + '%', "color": teal, "outline": true }), _jsx(Label, { "x": w * .255, "y": h - 14, "width": w * .486, "size": 17, "text": (zh ? '原味 ' : 'Initial ') + digits(100 * a.same, 6) + '%', "tone": blue, "id": "same" }), _jsx(Label, { "x": w * .746, "y": h - 14, "width": w * .481, "size": 17, "text": (zh ? '另一味 ' : 'Other ') + digits(100 * a.other, 6) + '%', "tone": teal, "id": "changed" }), !!a.L && _jsx(Drag, { "cx": x, "cy": Y(100 * a.same), "control": "time", "label": name, "fixed": true, "value": v => 6 * g.u(v) / a.L })] }), mark?.value !== undefined && _jsx("circle", { "data-mark": "", "cx": X(a.L <= left + span ? a.L : left + span), "cy": Y(mark.value), "r": 11, "stroke": warm, "strokeWidth": 2.5, "fill": "none", "strokeDasharray": "5 3", ...spot('guess', mark.describe(mark.value)) }), _jsx(PlaceOnAxis, { "x": g.l - 6, "y": g.t, "vertical": true, "zero": g.b, "unit": -g.sy, "width": g.r - g.l + 12, "height": g.b - g.t })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { chamber: Chamber, neutrino: Neutrino, domains: Domains, meissner: Meissner };

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */