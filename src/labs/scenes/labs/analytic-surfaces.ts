// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/analytic-surfaces.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {carry,rad,routes,sphere,type Vec} from "../../../core/model/lecture/labs/analytic-surfaces.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,Drag,faint,Guide,muted,Pin,PlaceOnAxis,poly,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Axes,clean,plane,space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
function globe(cx: number, cy: number, R: number, az: number, tilt: number) {
    const x = Math.cos(az), y = Math.sin(az), c = Math.cos(tilt), s = Math.sin(tilt);
    const path = ([u, v, z]: Vec): [
        number,
        number
    ] => [cx + R * (x * v - y * u), cy + R * (s * (x * u + y * v) - c * z)];
    const wire = _jsxs("g", { children: [_jsx("circle", { "cx": cx, "cy": cy, "r": R, "stroke": muted, "strokeWidth": 1.45, "fill": blue, "fillOpacity": .035 }), seq(5).flatMap(i => [0, 1].map(j => _jsx("polyline", { "key": i + ':' + j, "fill": "none", "stroke": muted, "strokeWidth": 1.1, "opacity": .34, "points": poly(90, f => path(j ? sphere(2 * Math.PI * f, (i - 2) * Math.PI / 6) : sphere(az + (i - 2) * Math.PI / 6, Math.PI * (f - .5)))) })))] });
    return { path, wire };
}
export function Geodesic({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = routes(p, t), R = compact ? 78 : 74;
    const { path, wire } = globe(.755 * w, h * .403, R, 0, a.lat * .7);
    const half = Math.abs(p.lat!) === 90 ? 0 : p.span! / 2;
    const map = plane(w, h, -90, 90, -90, 90, { left: 35, right: w * .52, bottom: 124, top: 55, equal: true });
    const proj = (v: Vec): [
        number,
        number
    ] => [map.X(Math.atan2(v[1], v[0]) / rad), map.Y(Math.asin(Math.max(-1, Math.min(1, v[2]))) / rad)];
    const graph = (u: number, v: number): [
        number,
        number
    ] => {
        const [x, y, z] = a.graph(u, v);
        return [w / 2 + R * (x - .66 * y), h * .46 + R * (.27 * x + .42 * y - 1.2 * z / Math.max(1, p.bend!))];
    };
    const tip = graph(a.u, 0);
    const pair = counterpart ? routes(counterpart, t) : a, scale = Math.max(.01, a.parallel, pair.parallel);
    const bar = (v: number) => w * (.34 + .61 * v / scale);
    return _jsxs("g", { children: [_jsx(Options, { "x": w * .1, "y": 25, "w": w * .8, "items": zh ? ['球面', '鞍面'] : ['Sphere', 'Saddle'], "control": "saddle", "selected": p.saddle!, "at": "keep" }), p.saddle ? _jsxs("g", { children: [seq(13).flatMap(i => [0, 1].map(j => _jsx("polyline", { "key": i + ':' + j, "stroke": i === 6 ? teal : muted, "opacity": i === 6 ? 1 : .48, "strokeWidth": i === 6 ? 2.3 : 1.2, "fill": "none", "points": poly(44, f => j ? graph((i - 6) / 6, 2 * f - 1) : graph(2 * f - 1, (i - 6) / 6)) }))), _jsx("polyline", { "fill": "none", "stroke": blue, "strokeWidth": 4, "points": poly(64, f => graph(-1 + f * 2 * a.f, 0)) }), _jsx(Pin, { "x": tip[0], "y": tip[1], "id": "section", "word": 'x = ' + clean(a.u), "color": blue, "outline": true }), _jsx(Drag, { "cx": tip[0], "cy": tip[1], "control": "time", "value": x => 3 * ((x - w / 2) / R + 1) }), _jsx(Label, { "x": w / 2, "y": h - 47, "width": w - 12, "text": (zh ? '弧长 ' : 'Length ') + clean(a.distance, 5) + '   ·   K = ' + clean(a.curvature, 5), "tone": blue, "id": "curvature" }), _jsx(Label, { "x": w / 2, "y": h - 15, "width": w - 12, "text": zh ? '沿 y = 0 走 · 高度随 k 缩放' : 'Section y = 0 · height rescaled with k', "tone": muted, "size": 16 })] }) : _jsxs("g", { children: [wire, _jsx(Axes, { "g": map, "xs": [-90, 0, 90], "ys": [-90, 0, 90], "x": "", "y": "" }), [0, 1].map(i => {
                        const route = i ? a.great : (q: number) => sphere(a.arc * (2 * q - 1), a.lat);
                        const color = i ? blue : warm, title = i ? zh ? '大圆' : 'Great circle' : zh ? '纬线' : 'Parallel';
                        const length = a.f * (i ? a.angle : a.parallel), value = clean(length, 5), word = title + '  ' + value;
                        const id = i ? 'travel' : 'other', y = compact ? h - 102 + 45 * i : h - 77 + 27 * i;
                        return _jsxs("g", { "key": i, children: [[proj, path].map((xy, j) => {
                                    const to = (f: number) => !j && !i ? [map.X(half * (2 * f - 1)), map.Y(p.lat!)] as [
                                        number,
                                        number
                                    ] : xy(route(f));
                                    const point = to(a.f);
                                    return _jsxs("g", { "key": j, children: [_jsx("polyline", { "fill": "none", "stroke": color, "strokeDasharray": i ? undefined : '6 4', "strokeWidth": 2.6, "points": poly(94, to) }), _jsx(Pin, { "x": point[0], "y": point[1], "color": color, "word": word, "id": 'walk' + i + j, "r": i ? 4 : 7 })] });
                                }), compact ? _jsxs("g", { ...spot(id, word), children: [_jsx(Label, { "x": w * .162, "y": y - 5, "text": title, "tone": color, "width": w * .31, "size": 17 }), _jsx(Label, { "x": w * .162, "y": y + 15, "text": value, "tone": color, "strong": true, "width": w * .31, "size": 17 })] }) : _jsx(Label, { "x": w * .162, "y": y + 5, "text": word, "tone": color, "strong": true, "width": w * .31, "size": 17, "id": id }), _jsx(Guide, { "x": bar(0), "y": y, "u": bar(scale), "v": y, "color": faint, "width": 4, "dash": false }), _jsx(Guide, { "x": bar(0), "y": y, "u": bar(length), "v": y, "color": color, "width": 4, "dash": !i }), _jsx("circle", { "cx": bar(length), "cy": y, "r": 5, "fill": color })] });
                    }), _jsx(Pin, { "x": map.X(-half), "y": map.Y(p.lat!), "id": "start", "word": p.lat + '°', "outline": true, "color": warm }), _jsx(Drag, { "cx": map.X(-half), "cy": map.Y(p.lat!), "control": "lat", "value": (_, v) => map.v(v), "at": "keep" }), _jsx(Label, { "x": w / 2, "y": h - 14, "width": w - 14, "text": zh ? '经纬图（°）与单位球 · K = 1 · 路程按半径计' : 'Map (°) · unit sphere · K = 1 · arcs in radii', "tone": muted, "size": 16 })] })] });
}
export function Transport({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), m = useMark(), hidden = waitingForMark(m);
    const a = carry(p.angle!, hidden ? 0 : t), R = compact ? 83 : 85, cx = w * .755, cy = h * .405;
    const { wire, path } = globe(w * .27, cy, R, a.a / 2, .45), [x, y] = path(a.point);
    const [X, Y] = path([a.point[0] + .43 * a.arrow[0], a.point[1] + .43 * a.arrow[1], a.point[2] + .43 * a.arrow[2]]);
    const top = (d: number): [
        number,
        number
    ] => [cx + .75 * R * Math.cos(d * rad), cy - .75 * R * Math.sin(d * rad)];
    const done = !hidden && t === 6, axis = h - 53, P = (u: number) => 34 + u / 180 * (w - 68);
    const radius = p.radius!, area = a.a * radius ** 2, curvature = 1 / radius ** 2;
    const sector = poly(60, f => top(f * p.angle!));
    return _jsxs("g", { children: [wire, !hidden && _jsx("polygon", { "fill": teal, "opacity": ".21", "points": poly(170, f => path(carry(p.angle!, f * 6).point)) }), done && _jsx("polygon", { "points": cx + ',' + cy + ' ' + sector, "fill": blue, "opacity": ".15" }), [0, 1, 2].map(i => {
                const start = [0, a.reach, a.returning][i]!, end = [a.reach, a.returning, 6][i]!;
                const line = (u: number) => poly(50, f => path(carry(p.angle!, start + f * (u - start)).point));
                return _jsxs("g", { "key": i, children: [_jsx("polyline", { "points": line(end), "fill": "none", "stroke": teal, "strokeDasharray": "4 3", "strokeWidth": 2 }), !hidden && t > start && _jsx("polyline", { "points": line(Math.min(end, t)), "stroke": blue, "fill": "none", "strokeWidth": 3.2 })] });
            }), _jsxs("g", { ...spot('tangent', zh ? '沿球面平行移动的切向量' : 'Parallel tangent vector'), children: [_jsx(Arrow, { "x1": x, "y1": y, "x2": X, "y2": Y, "color": warm, "width": 3.6 }), _jsx(Pin, { "x": x, "y": y, "color": warm, "word": zh ? '现在的位置' : 'Current location', "id": "traveler" })] }), _jsx(Label, { "x": cx, "y": cy - R * .93, "text": zh ? '从北极上方看' : 'Above the pole', "size": 17, "width": w * .46 }), _jsx("circle", { "cx": cx, "cy": cy, "r": R * .8, "fill": "none", "stroke": faint, "strokeWidth": 1.4 }), _jsx(Arrow, { "x1": cx, "y1": cy, "x2": top(0)[0], "y2": cy, "color": muted, "dashed": true }), m?.value !== undefined && _jsx("g", { "data-mark": "", ...spot('guess', m.describe(m.value)), children: _jsx(Arrow, { "x1": cx, "y1": cy, "x2": top(m.value)[0], "y2": top(m.value)[1], "color": warm, "dashed": true }) }), done && _jsx("g", { "data-answer": "", children: _jsx(Arrow, { "x1": cx, "y1": cy, "x2": top(p.angle!)[0], "y2": top(p.angle!)[1], "color": blue, "width": 3.6 }) }), _jsx(Label, { "x": cx, "y": cy + R * .55, "width": w * .36, "text": done ? p.angle + '°' : zh ? '灰线是出发方向' : 'Gray = start', "tone": done ? blue : muted, "size": 16, "id": "turn" }), !hidden && _jsx(Label, { "x": w / 2, "y": h - 87, "width": w - 12, "size": 16, "tone": teal, "id": "product", "text": (zh ? '面积 ' : 'Area ') + clean(area, 5) + ' m² × ' + (zh ? '曲率 ' : 'K ') + clean(curvature, 5) + ' m⁻²' + (done ? ' ≈ ' + clean(a.a, 5) + ' rad' : '') }), m ? _jsxs("g", { children: [_jsx(Guide, { "x": P(0), "y": axis, "u": P(180), "v": axis, "dash": false }), [0, 45, 90, 135, 180].map(v => _jsxs(Tag, { "x": P(v), "y": axis + 24, "key": v, "color": muted, "size": 16, children: [v, "\u00B0"] })), m.value !== undefined && _jsx("circle", { "cx": P(m.value), "cy": axis, "r": 10, "stroke": warm, "strokeDasharray": "4 3", "strokeWidth": 2.5, "fill": "none" }), done && _jsx("path", { "d": `M${P(p.angle!)} ${axis - 8}l8 8-8 8-8-8Z`, "fill": blue }), _jsx(PlaceOnAxis, { "x": 12, "y": axis - 22, "height": 53, "width": w - 24, "zero": P(0), "unit": (w - 68) / 180 })] }) : _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": axis - 3, "width": w - 16, "size": 16, "tone": muted, "text": zh ? '选择向东走的角度' : 'Choose the eastward arc' }), [0, 30, 60, 90, 120, 180].map((v, i) => {
                        const x = w * (i + .5) / 6;
                        return _jsxs("g", { "key": i, children: [_jsxs(Tag, { "x": x, "y": h - 17, "color": v === p.angle ? blue : muted, "size": 18, children: [v, "\u00B0"] }), _jsx(Tap, { "x": x, "y": h - 23, "h": 42, "w": w / 6, "label": v + '°', "control": "angle", "value": v })] });
                    })] })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */