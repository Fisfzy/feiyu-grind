// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/photonics-optics.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {laser,sizeMessage} from "../../../core/model/lecture/labs/photonics-laser.js";
import {objective,surfaceRay} from "../../../core/model/lecture/labs/photonics-lens.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,Pin,poly,type SceneProps,spot,Tag,teal,warm} from "./paper.js";
import {Clipped,plane,space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
function Lens({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = objective(p, t), R = p.radius!, mid = h * .427, x = w * .17;
    const other = counterpart && counterpart.kind === p.kind ? objective(counterpart, t) : a;
    const extent = (b: typeof a) => Math.min(6 * b.R, Math.max(b.red.paraxial, b.blue.paraxial));
    const scale = Math.min(w * .78 / Math.max(extent(a), extent(other)), h * .22 / Math.max(a.R, other.R));
    const X = (z: number) => x + scale * z, Y = (z: number) => mid - scale * z;
    const range = Math.max(1, Math.abs(p.first!), Math.abs(p.second!), p.spacing! * .6, Math.abs(counterpart?.first ?? 0), Math.abs(counterpart?.second ?? 0), (counterpart?.spacing ?? 0) * .6);
    const left = Math.min(a.red.focus, a.blue.focus, other.red.focus, other.blue.focus);
    const right = Math.max(a.red.paraxial, a.blue.paraxial, other.red.paraxial, other.blue.paraxial);
    const zoom = (z: number) => w * .35 + w * .58 * (z - left) / Math.max(right - left, R * 1e-5);
    const g = plane(w, h, -.4 * range, 3.12 * range, -2, 2, { top: 54, left: 16, right: 15, bottom: 104 });
    const mark = (v: number | null) => v === null ? (zh ? '平行' : 'Parallel') : digits(v, 5) + ' cm';
    const term = zh ? '后焦距 ' : 'Back ';
    return _jsxs("g", { children: [_jsx(Options, { "x": 5, "y": 24, "w": w - 10, "control": "kind", "selected": p.kind!, "items": zh ? ['单球面', '两薄透镜'] : ['One surface', 'Thin pair'] }), !p.kind ? _jsxs("g", { children: [_jsx(Guide, { "x": 12, "y": mid, "u": w - 9, "v": mid }), _jsx("path", { "d": `M${X(R)} ${Y(R)}a${R * scale} ${R * scale} 0 0 0 0 ${2 * R * scale}H${w - 10}V${Y(R)}Z`, "fill": blue, "opacity": ".08" }), _jsx("path", { "d": `M${X(R)} ${Y(R)}a${R * scale} ${R * scale} 0 0 0 0 ${2 * R * scale}`, "stroke": ink, "strokeWidth": 2.8, "fill": "none" }), _jsx(Guide, { "x": X(R), "y": mid, "u": X(a.red.hit), "v": Y(a.red.tip), "color": muted }), [p.red!, p.blue!].map((n, i) => {
                        const tone = i ? blue : warm, focus = i ? a.blue.focus : a.red.focus;
                        return _jsxs("g", { "key": i, ...spot('rays' + i, (i ? zh ? '蓝光 ' : 'Blue ' : zh ? '红光 ' : 'Red ') + digits(focus, 5) + ' cm'), children: [[-1, -.5, .5, 1].map(j => {
                                    const v = surfaceRay(R, n, a.h * j), end = Math.min(v.focus, (w - 11 - x) / scale), d = v.tip * (v.focus - end) / (v.focus - v.hit);
                                    return _jsx("polyline", { "key": j, "points": `14,${Y(v.tip)} ${X(v.hit)},${Y(v.tip)} ${X(end)},${Y(d)}`, "stroke": tone, "fill": "none", "opacity": Math.abs(j) === 1 ? 1 : .45, "strokeWidth": 2.6, "strokeDasharray": i ? '5 5' : undefined });
                                }), X(focus) < w - 9 && _jsx("circle", { "cx": X(focus), "cy": mid, "r": i ? 8 : 3.5, "fill": i ? 'none' : tone, "stroke": tone, "strokeWidth": 1.9, ...spot('focus' + i, digits(focus, 5) + ' cm') })] });
                    }), X(a.red.paraxial) < w - 9 && _jsxs("g", { children: [_jsx(Guide, { "x": X(a.red.paraxial), "y": mid - 25, "u": X(a.red.paraxial), "v": mid + 25, "color": muted }), _jsx(Tag, { "x": Math.min(w - 23, X(a.red.paraxial)), "y": mid - 31, "color": muted, "size": 16, children: "F\u2080" })] }), _jsx(Pin, { "x": w * .086, "y": Y(a.red.tip), "r": 8, "color": teal, "id": "height", "word": digits(a.red.tip, 5) + ' cm' }), _jsx(Drag, { "cx": w * .086, "cy": Y(a.red.tip), "control": "height", "at": "end", "value": (_, v) => 100 * Math.abs(v - mid) / (R * scale) }), _jsxs("g", { ...spot('zoom', zh ? '交点横向放大' : 'Enlarged focus scale'), children: [_jsx(Label, { "x": w * .16, "y": h * .723, "width": w * .30, "text": zh ? '交点放大' : 'Focus zoom', "size": 16, "tone": muted }), _jsx(Guide, { "x": w * .334, "y": h * .71, "u": w * .95, "v": h * .71, "color": muted, "dash": false }), _jsx(Guide, { "x": zoom(a.red.paraxial), "y": h * .71 - 10, "u": zoom(a.red.paraxial), "v": h * .71 + 10, "color": ink, "width": 2 }), [a.red, a.blue].map((ray, i) => {
                                const z = zoom(ray.focus), sign = i ? 1 : -1;
                                return _jsx("path", { "key": i, "d": `M${z} ${h * .71}l-7 ${sign * 10}h14Z`, "fill": i ? blue : warm });
                            })] }), _jsx(Label, { "x": w / 2, "y": h * .816, "width": w - 12, "text": (zh ? '红光 ━ ' : 'Red ━ ') + mark(a.red.focus) + '\u3000' + (zh ? '蓝光 ┄ ' : 'Blue ┄ ') + mark(a.blue.focus) }), _jsx(Label, { "x": w / 2, "y": h - 17, "width": w - 14, "size": 17, "tone": teal, "text": (zh ? '高度 ' : 'Height ') + mark(a.red.tip) + '\u3000·\u3000F₀ ' + mark(a.red.paraxial) })] }) : a.invalid ? _jsx(Label, { "x": w / 2, "y": mid, "width": w - 15, "text": zh ? '焦距不能为 0。' : 'Zero focal length is invalid.', "tone": warm }) : _jsxs("g", { children: [_jsx(Guide, { "x": g.l, "y": g.Y(0), "u": g.r, "v": g.Y(0) }), _jsxs(Clipped, { "g": g, children: [[-1, -.5, .5, 1].map(i => {
                                const H = i * 1.28 / Math.max(1, Math.abs(a.A)), u = g.X(a.d), v = g.Y(a.A * H), real = a.back !== null && a.back >= 0;
                                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": u, "y": v, "u": g.r, "v": v, "color": teal }), _jsx("polyline", { "points": `${g.l},${g.Y(H)} ${g.X(0)},${g.Y(H)} ${u},${v} ${g.r},${g.Y(H * (a.A + a.C * (g.u(g.r) - a.d)))}`, "stroke": blue, "strokeWidth": 2.4, "fill": "none" }), !real && a.back !== null && _jsx(Guide, { "x": u, "y": v, "u": g.X(a.d + a.back), "v": g.Y(0), "color": warm })] });
                            }), a.back !== null && _jsx(Pin, { "x": g.X(a.d + a.back), "y": g.Y(0), "id": "back", "word": term + mark(a.back), "color": warm })] }), [0, a.d].map((v, i) => _jsx("g", { "key": i, ...spot('lens' + i, 'f' + (i + 1) + ' = ' + digits(i ? p.second! : p.first!) + ' cm'), children: _jsx(Guide, { "x": g.X(v), "y": g.Y(1.68), "u": g.X(v), "v": g.Y(-1.68), "color": i ? teal : ink, "dash": false, "width": 4 }) })), _jsx(Pin, { "x": g.X(a.d), "y": g.Y(1.68), "color": teal, "r": 8, "word": mark(a.d), "id": "spacing" }), _jsx(Drag, { "cx": g.X(a.d), "cy": g.Y(1.68), "control": "spacing", "at": "end", "fixed": true, "value": x => g.u(x) }), _jsx(Label, { "x": w / 2, "y": h * .825, "width": w - 12, "text": `f₁ = ${p.first}\u3000·\u3000f₂ = ${p.second}\u3000·\u3000d = ${mark(a.d)}` }), _jsx(Label, { "x": w / 2, "y": h - 15, "width": w - 16, "text": 'f = ' + mark(a.effective) + '\u3000·\u3000' + term + mark(a.back), "tone": teal })] })] });
}
function Laser({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), T = Math.max(p.lifetime!, counterpart?.lifetime ?? 0, t);
    const a = laser(p, T), q = a.at(t);
    if (a.trip)
        return _jsx(Label, { "x": w / 2, "y": h * .45, "width": w - 20, "text": sizeMessage(zh), "tone": warm });
    const other = counterpart ? laser(counterpart, T) : a;
    const X = (s: number) => 44 + (w - 70) * s / T, r = h * .225;
    // Solve each crossing inside its own time step, including the downward pass.
    const bands: [
        number,
        number
    ][] = [];
    let start = 0;
    for (let i = 1; i < a.path.length; i++) {
        const on = a.path[i - 1]!.d > 1;
        if ((a.path[i]!.d > 1) === on)
            continue;
        let l = a.time(i - 1), u = a.time(i);
        for (let j = 0; j < 30; j++) {
            const mid = (l + u) / 2;
            if ((a.at(mid).d > 1) === on)
                l = mid;
            else
                u = mid;
        }
        if (on)
            bands.push([start, u]);
        else
            start = u;
    }
    if (a.path.at(-1)!.d > 1)
        bands.push([start, a.T]);
    return _jsxs("g", { children: [bands.map(([l, u], i) => _jsx("g", { "key": i, ...spot('gain' + i, zh ? '反转量高于阈值的时段' : 'Above threshold'), children: [.386, .814].map(v => _jsx("rect", { "key": v, "x": X(l), "y": h * v - r, "width": X(u) - X(l), "height": r, "fill": teal, "opacity": ".15" })) })), (['d', 's'] as const).map((k, i) => {
                const top = (b: typeof a) => b.path.reduce((n, z) => Math.max(n, z[k]), 1);
                const max = Math.max(top(a), top(other)) * 1.07;
                const y = h * (i ? .814 : .386), Y = (v: number) => y - r * v / max, color = i ? teal : blue;
                const title = i ? zh ? '相对光强 S' : 'Intensity S' : zh ? '相对反转量 D' : 'Inversion D';
                return _jsxs("g", { "key": k, ...spot(k, title + ' ' + digits(q[k], 5)), children: [_jsx(Label, { "x": w / 2, "y": y - r - 15, "width": w - 13, "text": title + '\u3000' + digits(q[k], i ? 7 : 6), "strong": true, "tone": color }), _jsx(Guide, { "x": X(0), "y": y - r, "u": X(0), "v": y, "dash": false, "color": muted }), _jsx(Guide, { "x": X(0), "y": y, "u": X(a.T), "v": y, "dash": false, "color": muted }), _jsx(Guide, { "x": X(0), "y": Y(1), "u": X(a.T), "v": Y(1), "color": i ? faint : warm }), r / max >= 18 && _jsx(Tag, { "x": 24, "y": Y(1) + 6, "size": 16, "color": i ? muted : warm, children: "1" }), _jsx(Tag, { "x": 24, "y": y + 4, "size": 16, "color": muted, children: "0" }), _jsx("polyline", { "points": poly(256, f => [X(f * a.T), Y(a.at(f * a.T)[k])]), "strokeWidth": 1.6, "opacity": ".32", "stroke": color, "fill": "none" }), _jsx("polyline", { "points": poly(256, f => [X(f * t), Y(a.at(f * t)[k])]), "strokeWidth": 3, "stroke": color, "fill": "none" }), _jsx(Guide, { "x": X(t), "y": y - r, "u": X(t), "v": y, "color": ink }), _jsx(Pin, { "x": X(t), "y": Y(q[k]), "id": 'time' + i, "color": color, "word": digits(t, 5) + ' τ' }), _jsx(Drag, { "cx": X(t), "cy": Y(q[k]), "value": x => T * (x - 44) / (w - 70), "control": "time", "at": "keep" })] });
            }), _jsx(Tag, { "x": X(0), "y": h * .888, "size": 16, children: "0" }), _jsx(Label, { "x": w * .49, "y": h * .888, "width": w * .52, "text": zh ? '阴影内 D > 1' : 'Shaded where D > 1', "size": 16, "tone": teal }), _jsx(Tag, { "x": X(T), "y": h * .888, "anchor": "end", "size": 16, children: digits(T) + ' τ' }), _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 12, "size": 17, "tone": warm, "text": !p.seed ? (zh ? '无种子光，忽略自发辐射。' : 'No seed and no spontaneous light.') :
                    q.d > 1 ? (zh ? 'D > 1，增益超过损耗。' : 'D > 1, gain exceeds loss.') : q.d < 1 ? (zh ? 'D < 1，损耗占上风。' : 'D < 1, loss dominates.') : zh ? 'D = 1，净增长为 0。' : 'D = 1, zero net growth.' })] });
}
export const opticsViews: Record<string, ComponentType<SceneProps>> = { aberration: Lens, inversionlight: Laser };

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */