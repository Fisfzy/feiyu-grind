// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-lagrange.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {restricted,saddle} from "../../../core/model/lecture/labs/gravity-points.js";
import {niceTop} from "../../../core/model/lecture/physics/controls.js";
import {useMemo} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,ochre,Pick,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,Skin,spot,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Options} from "./step-paper.js";
type Point = {
    x: number;
    y: number;
};
// 偏离量常远小于主星间距。事先用整段轨迹选尺，回拨与两系对照时不追着飞船缩放。
function driftRange(p: SceneProps['p']) {
    if (!p.offset)
        return 0;
    const { eq, path } = restricted(p, 6);
    return Math.max(...path.map(v => Math.hypot(v.x - eq.x, v.y - eq.y)));
}
export function Points({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = restricted(p, t), mu = p.mu!, n = p.point!, moving = !!p.frame;
    const q = a.rotate(a.q.x, a.q.y), eq = a.rotate(a.eq.x, a.eq.y);
    const g = a.rotate(a.g.gx, a.g.gy), d = a.rotate(a.q.x + 2 * a.q.v, a.q.y - 2 * a.q.u);
    const orbit = Math.hypot(a.eq.x, a.eq.y), r = Math.hypot(q.x, q.y);
    const special = !p.offset && n === 1 && mu === .5, arm = a.rotate(1, 0);
    const rx = w * .247, cy = compact ? 136 : 105, U = w * .749;
    const s = Math.min(w * .214, cy - 35) / 1.33, X = (x: number) => rx + x * s, Y = (y: number) => cy - y * s;
    const x = X(q.x), y = Y(q.y), size = Math.min(w * .212, cy - 38);
    // 同一面板内各加速度共用比例。切坐标系只换矢量方向和惯性项。
    const maxArrow = (model: typeof p, state: typeof a) => model.mu === .5 && !model.offset && model.point === 1 ? 2 :
        Math.max(state.gravity, Math.hypot(state.q.x + 2 * state.q.v, state.q.y - 2 * state.q.u));
    const other = counterpart ? maxArrow(counterpart, restricted(counterpart, t)) : 0;
    const scale = size / Math.max(1.37, maxArrow(p, a), other);
    const arrow = (v: Point, dash = false) => _jsx(Arrow, { "x1": U, "y1": cy, "x2": U + scale * v.x, "y2": cy - scale * v.y, "color": dash ? teal : blue, "dashed": dash, "width": 3.6 });
    const gravity = (zh ? '合引力加速度 ' : 'Gravity ') + clean(a.gravity, 7);
    const rotating = (zh ? '共转系加速度 ' : 'Rotating a ') + clean(a.rotating, 7);
    const term = zh ? '离心与科里奥利项' : 'Centrifugal and Coriolis terms';
    const elements = special ? (zh ? '两股引力抵消' : 'Pulls cancel') : moving ? (zh ? '合引力' : 'Net gravity') :
        (zh ? '实线引力，虚线惯性项' : 'g + frame terms');
    const drift = (zh ? '距 L' : 'From L') + n + ' = ' + clean(a.drift, 7), fig = h - (compact ? 156 : 130);
    const rail = h - (compact ? 110 : 100), left = w * .48, right = w - 20;
    const initial = Math.hypot(a.q0.x - a.eq.x, a.q0.y - a.eq.y);
    const limit = useMemo(() => niceTop(Math.max(driftRange(p), counterpart ? driftRange(counterpart) : 0) * 1.1), [p, counterpart]);
    const zoom = Math.max(1, Math.floor((right - left) / (s * limit)));
    const D = (v: number) => left + s * zoom * v;
    const craft = (zh ? '飞船放大示意' : 'Craft enlarged') + ' · ' + drift;
    return _jsxs("g", { children: [_jsx(Txt, { "x": w * .25, "y": 23, "w": w * .47, "text": gravity, "c": blue, "id": "gravity", "bold": true }), _jsx(Txt, { "x": w * .75, "y": 23, "w": w * .47, "text": rotating, "c": teal, "id": "rotating", "bold": true }), _jsx("circle", { "cx": rx, "cy": cy, "r": s * orbit, "fill": "none", "stroke": faint, "strokeDasharray": "4 5", "strokeWidth": 1.6 }), _jsx(Guide, { "x": rx, "y": cy, "u": x, "v": y, "color": blue, "dash": false, "width": 1.8 }), moving && _jsx(Guide, { "x": rx, "y": cy, "u": X(a.eq.x), "v": Y(a.eq.y), "color": muted }), seq(5).map(j => {
                const pt = saddle(mu, j + 1), b = a.rotate(pt.x, pt.y);
                return _jsx("circle", { "key": j, "cx": X(b.x), "cy": Y(b.y), "r": n === j + 1 ? 7.4 : 3.4, "fill": "none", "stroke": n === j + 1 ? ochre : muted, "strokeWidth": n === j + 1 ? 2.8 : 1.6, ...spot('point' + j, 'L' + (j + 1)) });
            }), [-mu, 1 - mu].map((position, i) => {
                const z = a.rotate(position, 0), m = i ? mu : 1 - mu;
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(z.x), "y": Y(z.y), "u": X(eq.x), "v": Y(eq.y), "color": faint }), _jsx("circle", { "cx": X(z.x), "cy": Y(z.y), "r": 2.6 + 4.8 * Math.cbrt(m), "stroke": paper, "strokeWidth": 1.5, "fill": i ? teal : warm, ...spot('body' + i, (zh ? '质量占比 ' : 'Mass fraction ') + clean(m, 7)) })] });
            }), _jsx("path", { "d": `M${rx - 7} ${cy}h14m-7 -7v14`, "stroke": ink, "strokeWidth": 2.3, ...spot('center', zh ? '质心' : 'Barycenter') }), moving && _jsx(Trace, { "points": poly(74, f => {
                    const b = a.path[Math.round(f * (a.path.length - 1))]!, pos = a.rotate(b.x, b.y, f * a.span);
                    return [X(pos.x), Y(pos.y)];
                }), "width": 2.9, "id": "orbit", "name": 'ωt = ' + clean(a.span, 6) + ' rad' }), _jsx(Dot, { "x": x, "y": y, "c": blue, "r": 4.7, "id": "position", "name": drift }), _jsx(Guide, { "x": U - size, "y": cy, "u": U + size, "v": cy, "color": faint }), _jsx(Guide, { "x": U, "y": cy - size, "u": U, "v": cy + size, "color": faint }), special ? _jsx("g", { ...spot('two', zh ? '相等反向，各为 2' : 'Equal opposite pulls of 2'), children: [-1, 1].map(j => _jsx("g", { "key": j, children: arrow({ x: j * 2 * arm.x, y: j * 2 * arm.y }) })) }) : _jsxs("g", { children: [_jsx("g", { ...spot('acceleration', gravity), children: arrow(g) }), !moving && _jsx("g", { ...spot('frame', term + ' · ' + clean(Math.hypot(d.x, d.y), 7)), children: arrow(d, true) })] }), _jsx("g", { "transform": `translate(${U} ${cy}) rotate(${Math.atan2(special ? arm.x : q.x, special ? arm.y : q.y) * 180 / Math.PI})`, ...spot('craft', craft), children: _jsx(Skin, { "name": "physics/satellite", "x": -22, "y": -4.63, "w": 44, "h": 9.26, children: _jsxs("g", { "data-craft-marker": "", children: [_jsx("rect", { "x": -17, "y": -3, "width": 34, "height": 6, "rx": 1.5, "fill": blue }), _jsx("circle", { "r": 5, "fill": ink })] }) }) }), p.offset ? _jsx(Txt, { "x": w * .25, "y": fig, "w": w * .47, "text": 'μ = ' + clean(mu, 7), "id": "mu", "c": muted, "size": 16 }) : _jsx(Txt, { "x": w * .25, "y": fig, "w": w * .47, "text": (zh ? '距质心 r = ' : 'Radius r = ') + clean(r, 7), "c": blue, "id": "distance", "word": (zh ? '飞船距质心 ' : 'From barycenter ') + clean(r, 8) }), _jsx(Txt, { "x": w * .75, "y": fig, "w": w * .478, "text": elements, "c": muted, "size": 16, "id": "terms", "word": craft + ' · ' + elements }), _jsx(Txt, { "x": 9, "y": rail + 5, "w": w * .42, "align": "start", "text": drift, "c": p.offset ? warm : ink, "size": 16, "id": "drift" }), p.offset ? _jsxs("g", { children: [_jsx(Txt, { "x": (left + right) / 2, "y": rail - 10, "w": right - left + 18, "text": (zh ? '○ 起点 · 放大 ' : '○ Start · ') +
                            '×' + clean(zoom, 3), "c": muted, "size": 15 }), _jsx(Guide, { "x": left, "y": rail + 4, "u": right, "v": rail + 4, "color": faint, "dash": false }), _jsx(Guide, { "x": left, "y": rail - 2, "u": left, "v": rail + 10, "color": muted, "dash": false }), _jsx(Guide, { "x": left, "y": rail + 4, "u": D(a.drift), "v": rail + 4, "color": warm, "width": 2.8, "dash": false }), _jsx(Dot, { "x": D(initial), "y": rail + 4, "c": muted, "r": 5.8, "open": true, "id": "initial", "name": (zh ? '初始偏离 ' : 'Initial drift ') + clean(initial, 7) }), _jsx(Dot, { "x": D(a.drift), "y": rail + 4, "c": warm, "r": 4.7 })] }) : _jsx(Txt, { "x": w - 10, "y": rail + 5, "w": w * .49, "text": 'μ = ' + clean(mu, 7), "size": 16, "c": muted, "align": "end", "id": "mu" }), seq(5).map(i => _jsx(Pick, { "key": i, "x": w * (i + .5) / 5, "y": h - 61, "w": w / 5, "text": 'L' + (i + 1), "control": "point", "value": i + 1, "active": i + 1 === n })), _jsx(Options, { "x": 5, "y": h - 19, "w": w - 10, "items": zh ? ['共转系', '惯性系'] : ['Rotating', 'Inertial'], "selected": p.frame!, "control": "frame", "at": "keep" })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */