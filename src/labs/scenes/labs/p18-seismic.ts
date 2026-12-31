// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-seismic.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {earthRadius,earthRay} from "../../../core/model/lecture/labs/crossover-earth.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,ochre,Trace,turn,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Options} from "./step-paper.js";
type Ray = ReturnType<typeof earthRay>;
const deg = (v: number) => clean(360 * v / turn, 6) + '°';
const name = (s: number) => s ? 'S' : 'P';
function Boundary({ x, y, l, a, zh, w }: {
    x: number;
    y: number;
    l: number;
    a: Ray;
    zh: boolean;
    w: number;
}) {
    const u = x - l * Math.sin(a.i), v = y - l * Math.cos(a.i), j = x + l * Math.sin(a.j), k = y + l * Math.cos(a.j);
    return _jsxs("g", { children: [_jsx("path", { "d": `M${x - l} ${y}h${2 * l}v${l}h${-2 * l}Z`, "fill": a.halt ? warm : teal, "opacity": .08 }), _jsx(Guide, { "x": x - l - 6, "y": y, "u": x + l + 6, "v": y, "color": muted, "dash": false }), _jsx(Guide, { "x": x, "u": x, "y": y - l - 3, "v": y + l + 2, "color": muted }), _jsx("path", { "d": `M${x} ${y - l * .56}A${l * .56} ${l * .56} 0 0 0 ${(x + u) * .5 + (u - x) * .06} ${y + .56 * (v - y)}`, "fill": "none", "stroke": ochre, "strokeWidth": 2.6 }), _jsx(Arrow, { "x1": u, "y1": v, "x2": x, "y2": y, "color": blue, "width": 2.5 }), a.halt ? _jsxs("g", { children: [_jsx("path", { "d": `M${x - 7} ${y - 7}l14 14m0 -14l-14 14`, "stroke": warm, "strokeWidth": 3.8 }), _jsx(Txt, { "x": x, "y": y + .64 * l, "w": 2 * l - 6, "c": warm, "bold": true, "size": 16, "text": zh ? '液态核' : 'Liquid' })] }) : _jsxs("g", { children: [_jsx("path", { "d": `M${x} ${y + l * .56}A${l * .56} ${l * .56} 0 0 0 ${x + .56 * (j - x)} ${y + .56 * (k - y)}`, "fill": "none", "stroke": teal, "strokeWidth": 2.6 }), _jsx(Arrow, { "x1": x, "y1": y, "x2": j, "y2": k, "color": blue, "width": 2.5 })] }), _jsx(Txt, { "x": x, "y": y - l - 13, "w": w, "size": 16, "c": ochre, "id": "from", "text": (zh ? '入射 ' : 'Incidence ') + deg(a.i) }), a.through && _jsx(Txt, { "x": x, "y": y + l + 19, "w": w, "size": 16, "c": teal, "id": "to", "text": (zh ? '折射 ' : 'Refraction ') + deg(a.j) })] });
}
export function Earth({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), R = earthRadius, a = earthRay(p), shear = p.shear!, other = 1 - shear;
    const b = earthRay({ ...p, shear: other }), time = t * a.end / 6, done = t >= 6, otherDone = time >= b.end;
    const r = compact ? 98 : 111, ox = compact ? 114 : 148, oy = compact ? 148 : 137;
    const X = (x: number) => ox + r * x / R, Y = (y: number) => oy - r * y / R, sky = oy - r;
    const path = a.walk(t / 6), last = path[path.length - 1]!, alt = b.walk(Math.min(1, time / b.end)), cursor = alt[alt.length - 1]!;
    const points = (points: Ray['nodes']) => points.map(v => X(v.x) + ',' + Y(v.y)).join(' ');
    const theta = p.angle! * turn / 360, d = .282 * r, cx = ox + Math.sin(theta) * d, cy = sky + Math.cos(theta) * d;
    const hx = cx - 24, hy = cy + 12;
    const words = zh ? ['均匀', '液态核', '固态核假设'] : ['Uniform', 'Liquid core', 'Solid test'];
    const angle = name(shear) + '  ' + clean(p.angle!, 6) + '°';
    const state = a.halt ? zh ? '截止于核界' : 'Stops at core' : a.through ? zh ? '穿过核' : 'Through core' :
        p.layer ? zh ? '未穿核' : 'Misses core' : zh ? '均匀球' : 'Uniform';
    const phase = (q: Ray, end: boolean) => end ? q.halt ? zh ? '截止' : 'Blocked' : zh ? '已到站' : 'Arrived' :
        q.through && time >= q.nodes[1]!.t && time < q.nodes[2]!.t ? zh ? '核内' : 'In core' : zh ? '传播中' : 'In flight';
    const speed = a.through && time >= a.nodes[1]!.t && time < a.nodes[2]!.t ? a.w : a.v;
    const distance = done ? a.distance === null ? zh ? '无直达波' : 'No arrival' : (zh ? '震中距 ' : 'Δ ') + clean(a.distance, 6) + '°' : 'v = ' + clean(speed, 5) + ' km/s';
    const x = compact ? 308 : 454, y = compact ? 125 : 123, l = compact ? 44 : 55, col = compact ? 168 : 285;
    const controlY = compact ? 337 : h - 17, stamp = clean(time, 7) + ' s';
    const stop = (u: number, v: number) => _jsx("path", { "d": `M${u - 6} ${v - 6}l12 12m0 -12l-12 12`, "stroke": warm, "strokeWidth": 3.7, "fill": "none" });
    const sweep = a.delta !== null && a.delta <= Math.PI;
    const outline = r + 9;
    return _jsxs("g", { children: [_jsx("circle", { "cx": ox, "cy": oy, "r": r, "fill": teal, "fillOpacity": .05, "stroke": muted, "strokeWidth": 1.7 }), !!p.layer && _jsx("circle", { "cx": ox, "cy": oy, "r": p.radius! * r / R, "fill": p.layer === 1 ? warm : blue, "stroke": p.layer === 1 ? warm : blue, "fillOpacity": .09, "strokeDasharray": p.layer === 1 ? '5 3' : undefined, "strokeWidth": 2, ...spot('core', words[p.layer] + ' · ' + p.radius + ' km') }), seq(15).map(i => {
                const q = earthRay(p, 5 * (i + 1));
                return _jsx("g", { "key": i, children: [-1, 1].map(j => _jsx(Trace, { "key": j, "c": muted, "opacity": .16, "width": 1.1, "points": q.nodes.map(v => X(j * v.x) + ',' + Y(v.y)).join(' ') })) });
            }), _jsx(Guide, { "x": ox, "y": sky, "u": ox, "v": oy, "color": muted }), a.touches && _jsx(Guide, { "x": ox, "y": oy, "u": X(a.nodes[1]!.x * 1.35), "v": Y(a.nodes[1]!.y * 1.35), "color": muted }), done && a.delta !== null && _jsx("path", { "d": `M${ox} ${oy - outline}A${outline} ${outline} 0 0 ${sweep ? 1 : 0}
      ${ox + outline * Math.sin(a.delta)} ${oy - outline * Math.cos(a.delta)}`, "stroke": ochre, "strokeWidth": 3, "fill": "none", ...spot('angleArc', distance, 'line') }), _jsx(Trace, { "points": points(alt), "c": teal, "width": 4.7, "dash": "5 6", "id": "other", "name": name(other) + ' · ' + phase(b, otherDone) + ' · ' + clean(Math.min(time, b.end), 7) + ' s' }), _jsx(Trace, { "points": points(path), "width": 3, "id": "main", "name": angle + ' · ' + state }), _jsx(Dot, { "x": ox, "y": sky, "id": "source", "name": (zh ? '震源 ' : 'Source ') + angle, "r": 5.5, "c": ink }), _jsx(Dot, { "x": X(cursor.x), "y": Y(cursor.y), "r": 8.3, "open": true, "c": teal, "id": "peer", "name": name(other) + ' · ' + phase(b, otherDone) }), otherDone && b.halt && stop(X(cursor.x), Y(cursor.y)), _jsx(Guide, { "x": ox, "y": sky, "u": cx, "v": cy, "color": blue, "width": 1.6 }), _jsx(Guide, { "x": hx, "y": hy, "u": cx, "v": cy, "color": blue, "width": 1.4 }), _jsx(Pin, { "x": hx, "y": hy, "id": "angle", "word": (zh ? '出射角 ' : 'Launch ') + angle, "outline": true, "r": 6.7 }), _jsx(Dot, { "x": X(last.x), "y": Y(last.y), "id": "arrival", "name": name(shear) + ' · ' + stamp + ' · ' + distance, "c": done && a.halt ? paper : blue, "r": done && a.halt ? 7 : 5.5 }), done && a.halt && stop(X(last.x), Y(last.y)), _jsx(Drag, { "cx": hx, "cy": hy, "control": "angle", "fixed": true, "at": "end", "label": zh ? '调发射角' : 'Change launch angle', "value": (u, v) => Math.atan2(u + cx - hx - ox, Math.max(0, v + cy - hy - sky)) * 360 / turn }), _jsx(Txt, { "x": compact ? ox : x - 88, "y": 21, "w": compact ? 205 : 194, "c": blue, "bold": true, "text": angle + ' · ' + state, "id": "state" }), _jsx(Txt, { "x": compact ? x : x + 79, "y": 21, "w": compact ? 171 : 149, "text": 't = ' + stamp, "id": "time", "size": 16 }), a.touches ? _jsx(Boundary, { "x": x, "y": y, "w": col, "a": a, "zh": zh, "l": l }) : _jsxs("g", { children: [_jsx(Txt, { "x": x, "y": y - 42, "w": col, "text": zh ? '离球心最近处' : 'Closest radius', "c": muted, "size": 16 }), _jsx(Txt, { "x": x, "y": y - 16, "w": col, "text": clean(a.b, 6) + ' km', "c": blue, "id": "closest" }), _jsx(Guide, { "x": x - l, "y": y, "u": x + l, "v": y, "color": faint, "width": 5, "dash": false }), _jsx(Guide, { "x": x - l, "y": y, "u": x - l + 2 * l * a.b / R, "v": y, "color": blue, "width": 5, "dash": false }), !!p.layer && _jsx(Guide, { "x": x - l + 2 * l * p.radius! / R, "u": x - l + 2 * l * p.radius! / R, "y": y - 10, "v": y + 10, "color": warm, "dash": false, "width": 2.4 }), _jsx(Txt, { "x": x, "y": y + 33, "w": col, "c": p.layer ? warm : muted, "size": 16, "text": p.layer ? (zh ? '核半径 ' : 'Core ') + clean(p.radius!, 6) + ' km' : a.v + ' km/s' })] }), _jsx(Txt, { "x": x, "y": compact ? 235 : 232, "w": col, "text": distance, "c": done && a.halt ? warm : ochre, "id": "distance", "bold": true, "size": 18 }), [shear, other].map((s, i) => {
                const line = compact ? 286 : 268, u = compact ? 18 + i * 189 : 95 + i * 278;
                const c = i ? teal : blue;
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": u, "y": line, "u": u + 32, "v": line, "color": c, "dash": !!i, "width": 3 }), _jsx(Txt, { "x": u + 41, "y": line + 5, "w": compact ? 139 : 206, "align": "start", "size": 16, "c": c, "text": name(s) + ' · ' + (i ? phase(b, otherDone) : phase(a, done)) })] });
            }), _jsx(Options, { "x": compact ? 35 : 4, "y": controlY, "w": compact ? w - 70 : 224, "items": zh ? ['纵波 P', '横波 S'] : ['P wave', 'S wave'], "selected": shear, "control": "shear" }), _jsx(Options, { "x": compact ? 6 : 238, "y": h - 17, "w": compact ? w - 12 : w - 242, "items": words, "selected": p.layer!, "control": "layer" })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */