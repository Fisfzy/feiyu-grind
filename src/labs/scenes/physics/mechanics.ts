// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/mechanics.tsx.
import { digits, niceTop } from "../../../core/model/lecture/physics/controls.js";
import { collisionAt, motionAt, motionSpan, projectileAt, springAt } from "../../../core/model/lecture/physics/mechanics.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { PlaceOnAxis, Position, waitingForMark } from "../../native/shims.js";
import { spot } from "../../native/shims.js";
import { Skin } from "../../native/shims.js";
import type { ReactNode } from "../../runtime/index.js";
import { useContext } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Drag } from "./drag.js";
import { Flight } from "./flight.js";
import { Arrow } from "./marks.js";
import {
  amber,   Ball, Block, blue, BUMPER, Cart, Energy, ink, line, many, Mark, muted, num, paper, Rail, teal, Vector,
warm, wash,
} from "./mechanics-art.js";
import { Incline, Pulley } from "./mechanics-forces.js";
import { Circular, Pendulum } from "./mechanics-orbit.js";
const { sin, cos, PI, min, max, abs, atan2 } = Math;
/** 发射仰角在固定的小量角器上调，改变角度导致全图缩放时，手下的圆心不能跟着跑。 */
function Aim({ angle, x, y }: {
    angle: number;
    x: number;
    y: number;
}) {
    const a = angle * PI / 180, px = x + 53 * cos(a), py = y - 53 * sin(a);
    return _jsxs("g", { children: [_jsx("path", { ...spot('mv-aim', `θ = ${angle}°`), "d": `M${x} ${y}v-54a54 54 0 0 1 54 54Z`, "fill": paper, "stroke": muted, "strokeWidth": "1.5" }), many(10, i => _jsx("path", { "key": i, "transform": `translate(${x} ${y}) rotate(${-10 * i})`, "d": i % 3 ? 'M50 0h4' : 'M46 0h8', "stroke": muted, "strokeWidth": "1.4" })), _jsx("path", { "d": `M${x} ${y}l40 0A40 40 0 0 0 ${x + 40 * cos(a)} ${y - 40 * sin(a)}Z`, "fill": amber }), _jsx("path", { "d": `M${x} ${y}L${px} ${py}`, "stroke": blue, "strokeWidth": "3.5" }), _jsx("circle", { "cx": x, "cy": y, "r": "3.2", "fill": ink }), _jsx("circle", { "cx": px, "cy": py, "r": "6.8", "stroke": paper, "strokeWidth": "2", "fill": blue }), _jsxs("text", { ...spot('mv-degrees', `θ = ${angle}°`), "x": x + 25, "y": y + 22, "textAnchor": "middle", children: [angle, "\u00B0"] }), _jsx(Drag, { "cx": px, "cy": py, "r": 32, "control": "angle", "at": "release", "value": (xx, yy) => atan2(max(0, y - yy), max(0, xx - x)) * 180 / PI })] });
}
function Projectile({ p, t, zh, compact }: SceneProps) {
    const { x, y, height, flight, vx, vy, peak, range } = projectileAt(p, t);
    const W = compact ? 400 : 640, H = compact ? 400 : 320, floor = H - 68;
    const g = p.gravity ?? 9.8, angle = p.angle ?? 40, speed = p.speed ?? 18;
    // 水平、竖直共用一把尺，轨迹画到当前时刻，曲线切向就是瞬时速度。
    // 给量角器留出空位，尤其是从高处水平发射的情形。
    const scale = min((W - 138) / max(range, .00001), (floor - 83) / max(peak, .00001), speed > 0 ? (floor - 123) / max(height, .00001) : Infinity);
    const origin = 62 + (W - 138 - range * scale) / 2;
    const X = (u: number) => origin + u * scale, Y = (v: number) => floor - v * scale;
    const arc = (from: number, to: number) => {
        const a = projectileAt(p, from), b = projectileAt(p, to);
        return `M${X(a.x)} ${Y(a.y)}Q${X((a.x + b.x) / 2)} ${Y(a.y + a.vy * (to - from) / 2)} ${X(b.x)} ${Y(b.y)}`;
    };
    const px = X(x), py = Y(y), top = X(vx * projectileAt(p, 0).vy / g);
    const k = 45 / max(1, Math.hypot(vx, projectileAt(p, flight).vy));
    const vertical = vx === 0, peakHere = vy <= 0 && peak > 0 && (peak - height) * scale > 16;
    const dots = compact ? 8 : 12, base = Y(height);
    const step = flight / dots, delta = range / dots, landed = t >= flight;
    const visited = landed ? dots : Math.floor(t / step);
    const separated = range * scale > 155, space = Y(peak) > 174 && separated;
    const ruler = min(131, Y(peak) - 52);
    const interval = step > 0 && step < .1 ? num(step * 1000) + ' ms' : num(step) + ' s';
    return _jsxs("g", { children: [_jsx(Rail, { "y": floor + 10, "right": W - 18 }), space && visited > 0 && _jsxs("g", { children: [_jsx("path", { "d": `M${origin} ${ruler}h${x * scale}`, "stroke": muted, "strokeWidth": "1.3" }), _jsxs("text", { "x": W / 2, "y": ruler - 16, "textAnchor": "middle", children: ["\u0394x = ", delta < .01 ? num(delta * 1000) + ' mm' : num(delta) + ' m'] }), many(visited + 1, i => {
                        const here = X(delta * i), yy = Y(projectileAt(p, step * i).y);
                        return _jsxs("g", { "key": i, children: [_jsx("path", { "d": `M${here} ${ruler + 4}V${yy - 6}`, "stroke": muted, "strokeDasharray": "2 6", "opacity": ".46" }), _jsx("circle", { "cx": here, "cy": ruler, "r": "3.1", "fill": blue })] });
                    })] }), height * scale >= 4 && _jsxs("g", { children: [_jsx("path", { "d": `M${origin - 11} ${base}h-27V${floor + 9}h27Z`, "fill": wash, "stroke": muted, "strokeWidth": "1.6" }), many(Math.floor((height * scale + 10) / 25), i => _jsx("path", { "key": i, "d": `M${origin - 35} ${base + 2 + i * 25}l21 21m-21 0l21 -21`, "stroke": muted, "opacity": ".53", "strokeWidth": "1.55" })), _jsx("path", { "d": `M${origin - 42} ${base}h39`, "stroke": ink, "strokeWidth": "4" }), _jsx("circle", { "cx": origin - 34, "cy": base + 4, "r": "1.8", "fill": muted }), _jsx("circle", { "cx": origin - 15, "cy": base + 4, "r": "1.8", "fill": muted })] }), flight > 0 && t > 0 && _jsxs("g", { "fill": "none", children: [_jsx("path", { ...spot('mv-trail', `${zh ? '已走的轨迹' : 'Path travelled'} · Δt = ${interval}`, 'line'), "d": arc(0, t), "stroke": blue, "strokeWidth": "2.6" }), many(visited + 1, i => {
                        const when = flight * i / dots, point = projectileAt(p, when), cx = X(point.x);
                        return _jsxs("g", { "key": i, children: [separated && !space && _jsx("path", { "d": `M${cx} ${floor + 14}V${floor + 6}`, "stroke": muted, "strokeWidth": "1.4" }), _jsx("circle", { "cx": cx, "cy": Y(point.y), "r": "3.35", "stroke": blue, "fill": blue, "strokeWidth": "1.5" })] });
                    })] }), peakHere && _jsxs("g", { children: [_jsx("path", { "d": `M${top} ${Y(peak) - 6}l8 -19 16 -2`, "stroke": warm, "strokeWidth": "1.6", "fill": "none" }), _jsx("text", { ...spot('mv-apex', `${zh ? '最高点' : 'Apex'} · y = ${num(peak)} m, vᵧ = 0`), "x": top + 27, "y": Y(peak) - 22, "style": { fill: warm }, children: "v\u1D67 = 0" })] }), !vertical && _jsx("path", { "d": `M${px} ${py}V${floor}`, "stroke": muted, "strokeDasharray": "5 5", "strokeWidth": "1.4" }), _jsx("ellipse", { "cx": px, "cy": floor + 10, "rx": "11", "ry": "2.8", "fill": ink, "opacity": ".13" }), _jsx("g", { ...spot('mv-ball', `${zh ? '小球' : 'Ball'} · t = ${num(t)} s, x = ${num(x)} m, y = ${num(y)} m`), children: _jsx(Ball, { "x": px, "y": py, "r": 10.4 }) }), _jsx(Vector, { "id": "mv-vx", "name": `vₓ = ${num(vx)} m/s`, "x1": px, "y1": py, "x2": px + k * vx, "y2": py, "color": blue, "width": 3.4 }), _jsx(Vector, { "id": "mv-vy", "name": `vᵧ = ${num(vy)} m/s`, "x1": px, "y1": py, "x2": px, "y2": py - k * vy, "color": warm, "width": 3.4 }), flight > 0 ? _jsxs("text", { "x": W - 20, "y": "28", "textAnchor": "end", children: [zh ? '每点间隔' : 'Time step', interval] }) : _jsx(Mark, { "x": W / 2, "y": floor - 48, "width": zh ? 158 : 235, children: zh ? '试着调高初始高度' : 'Raise the launch point' }), speed > 0 && _jsx(Aim, { "x": 26, "y": 77, "angle": angle }), vertical || landed ? _jsxs("text", { ...spot('mv-span', `${vertical ? 'h' : 'R'} = ${num(vertical ? height : range)} m`), "x": "23", "y": H - 18, children: [vertical ? 'h' : zh ? '射程' : 'Range', "= ", !vertical && range > 0 && range < .01 ? num(range * 1000) + ' mm' : num(vertical ? height : range) + ' m'] }) : _jsxs("text", { ...spot('mv-x', `x = ${num(x)} m`), "x": "23", "y": H - 18, children: ["x = ", num(x), "m"] }), !vertical && _jsxs("g", { "transform": `translate(${W - 160} ${H - 24})`, children: [_jsx(Arrow, { "x1": 0, "y1": 0, "x2": 31, "y2": 0, "color": blue }), _jsx("text", { ...spot('mv-vx-label', `vₓ = ${num(vx)} m/s`), "x": "40", "y": "6", children: "v\u2093" }), _jsx(Arrow, { "x1": 94, "y1": 11, "x2": 94, "y2": -15, "color": warm }), _jsx("text", { ...spot('mv-vy-label', `vᵧ = ${num(vy)} m/s`), "x": "108", "y": "6", children: "v\u1D67" })] }), vertical && flight > 0 && vy <= 0 && _jsxs("g", { children: [_jsx("path", { "d": `M${origin + 38} ${Y(peak)}h12m-6 0V${floor}m-6 0h12`, "stroke": muted, "strokeWidth": "1.6", "fill": "none" }), _jsxs("text", { "x": origin + 57, "y": (Y(peak) + floor) / 2 + 6, children: [num(peak), "m"] }), speed === 0 && _jsx(Drag, { "control": "time", "cx": px, "cy": py, "value": (_, yy) => Math.sqrt(2 * max(0, yy - base) / (scale * g)) })] })] });
}
/** 钢丝螺旋。背面半圈先排完，再画前面半圈及其沿线高光。 */
function Coil({ start, end, y, n }: {
    start: number;
    end: number;
    y: number;
    n: number;
}) {
    const pitch = (end - start) / n, half = pitch / 2, rev = min(17, pitch * 0.84), h = n === 8 ? 18 : 20;
    const loops = (front: boolean) => Array.from({ length: n }, (_, i) => {
        const x = pitch * i + (front ? half : 0), dy = front ? h : -h, bulge = front ? rev : -rev;
        return `M${x} ${dy} C${x + bulge} ${dy} ${x + half + bulge} ${-dy} ${x + half} ${-dy}`;
    }).join(' ');
    return _jsxs("g", { "transform": `translate(${start} ${y})`, "fill": "none", children: [_jsx("path", { "d": `M-20 0h8C-1 0 -12 ${-h} 0 ${-h} M${end - start} ${-h}C${end - start + 11} ${-h} ${end - start + 4} 0 ${end - start + 13} 0h11`, "stroke": ink, "strokeWidth": "3.5" }), _jsx("path", { "d": loops(false), "stroke": muted, "strokeWidth": "3.2" }), _jsx("path", { "d": loops(true), "stroke": ink, "strokeWidth": "4.35" }), _jsx("path", { "d": loops(true), "stroke": paper, "transform": "translate(-.45 -.35)", "opacity": ".60", "strokeWidth": "1.05" })] });
}
/** 猜反向位置时只留真实刻度和起点。不能先用 −A 替学生标出答案。 */
function SpringRuler({ x, cx, origin, unit, span, rail, size, zh, wide }: {
    x: number;
    cx: number;
    origin: number;
    unit: number;
    span: number;
    rail: number;
    size: number;
    zh: boolean;
    wide: boolean;
}) {
    const mark = useContext(Position);
    const predicted = mark?.value ?? (mark?.phase === 'place' ? mark.axis.start : undefined);
    const row = rail + 44, chosen = predicted === undefined ? undefined : origin + unit * predicted;
    return _jsxs("g", { children: [_jsx("path", { "d": `M${origin - span * unit} ${row}h${2 * span * unit}`, "stroke": ink, "strokeWidth": 1.5 }), many(21, i => {
                const v = span * (i - 10) / 10, major = i % (wide || span === 1 ? 5 : 10) === 0;
                return _jsxs("g", { "key": i, "transform": `translate(${origin + unit * v} ${row})`, children: [_jsx("path", { "d": major ? 'M0 -9V4' : 'M0 -5V1', "stroke": muted, "strokeWidth": major ? 2 : 1.4 }), major && _jsxs("text", { "y": 27, "fill": i === 10 ? ink : muted, "textAnchor": "middle", children: [digits(v, 4).replace('-', '−'), i === 20 && ' m'] })] });
            }), _jsx("text", { "x": origin, "y": row + 58, "textAnchor": "middle", "fontSize": wide ? 18 : 17, "fill": muted, children: zh ? '平衡位置' : 'Equilibrium' }), _jsx("path", { "d": `M${cx} ${rail + 6}V${row - 9}`, "stroke": blue, "strokeWidth": 2.4, "strokeDasharray": "4 4" }), chosen !== undefined && _jsxs("g", { "data-student-mark": predicted, ...spot('lab-my-mark', mark!.describe(predicted!)), children: [_jsxs("g", { "transform": `translate(${chosen} ${rail}) scale(${size})`, children: [_jsx("rect", { "x": -43, "y": -58, "width": 86, "height": 61, "rx": 8, "fill": warm, "fillOpacity": ".065", "stroke": paper, "strokeWidth": 5, "strokeDasharray": "7 5" }), _jsx("rect", { "x": -43, "y": -58, "width": 86, "height": 61, "rx": 8, "fill": "none", "stroke": warm, "strokeWidth": 2.8, "strokeDasharray": "7 5" })] }), _jsx("path", { "d": `M${chosen} ${rail - 66}V${row - 5}`, "stroke": warm, "strokeWidth": 2.25, "strokeDasharray": "5 4" }), _jsx("path", { "d": `M${chosen} ${rail + 7}l-5 -8h10Z`, "fill": warm }), _jsx("text", { "x": chosen, "y": rail - 76, "textAnchor": "middle", "fill": warm, "fontWeight": 620, children: mark?.value === undefined ? (zh ? '拖动' : 'Drag') : (zh ? '你标的' : 'Yours') }), mark?.phase === 'done' && Math.abs(cx - chosen) > 8 && _jsx("path", { "d": `M${chosen} ${row - 25}v9m0-5H${cx}m0-4v9`, "fill": "none", "stroke": warm, "strokeWidth": 2 })] }), mark && !waitingForMark(mark) && _jsx("circle", { "cx": origin + unit * x, "cy": row, "r": 4.5, "fill": blue, "stroke": paper, "strokeWidth": 1.6 }), _jsx(PlaceOnAxis, { "x": origin - span * unit - 38, "y": rail - 107, "width": 2 * span * unit + 76, "height": 184, "zero": origin, "unit": unit })] });
}
function SpringFocus({ focus, p, t, w, cx, rail, zh }: {
    focus: string;
    p: SceneProps['p'];
    t: number;
    w: number;
    cx: number;
    rail: number;
    zh: boolean;
}) {
    const { x, v, force, kinetic, potential, A, period } = springAt(p, t);
    const forceView = focus === 'force', motion = focus === 'v';
    const charge = focus === 'kinetic' || focus === 'potential';
    const value = motion ? v : forceView ? force : charge ? (focus === 'kinetic' ? kinetic : potential) : x;
    const unit = motion ? 'm/s' : forceView ? 'N' : charge ? 'J' : 'm';
    const label = motion ? (zh ? '速度' : 'Velocity') : forceView ? (zh ? '回复力' : 'Force')
        : charge ? focus === 'kinetic' ? (zh ? '动能' : 'Kinetic energy') : (zh ? '弹性势能' : 'Spring energy') : (zh ? '位移' : 'Position');
    const color = forceView ? warm : blue, name = `${label} ${num(value)} ${unit}`;
    const span = motion ? (v * period / (2 * PI * A)) : -x / A;
    const length = Math.min(84, Math.max(0, w - cx - 17), Math.max(0, cx - 17));
    return _jsxs("g", { ...spot('mv-spring-value', name), children: [_jsx("text", { "x": w / 2, "y": 31, "fill": color, "textAnchor": "middle", "fontSize": 21, "fontWeight": 620, children: name }), (motion || forceView) && _jsxs("g", { "transform": `translate(${cx} ${rail - 80})`, children: [_jsx(Vector, { "id": "mv-focus", "name": name, "x1": 0, "y1": 0, "x2": length * span, "y2": 0, "width": 3.7, "color": color }), _jsx("circle", { "r": 3.2, "fill": color })] }), charge && _jsxs("g", { "transform": `translate(${w / 2 - 92} 48)`, children: [_jsx("path", { "d": "M0 0H184", "stroke": line, "strokeWidth": 9 }), value > 1e-9 && _jsx("path", { "d": `M0 0h${184 * value / (kinetic + potential)}`, "stroke": blue, "strokeWidth": 9 })] })] });
}
function Spring({ p, t, zh, rulers, compact = false, uid, focus, paired, graph }: SceneProps) {
    const mark = useContext(Position);
    const { x, kinetic, potential, force, A } = springAt(p, t);
    if (paired || graph)
        focus = 'v';
    const w = compact ? 400 : 640, rail = focus ? (compact ? 207 : 160) : compact ? 183 : 148;
    const span = mark?.axis.max ?? niceTop(rulers?.find(c => c.key === 'amplitude')?.max ?? 1.2 * A);
    const origin = compact ? 242 : 368, unit = (compact ? 101 : 191) / span, cx = origin + unit * x;
    // 每一组实验内，箭长正比于回复力；拉到最大时，箭头不会越过平衡线。
    const f = cx + force * unit / (p.stiffness ?? 16), size = compact ? .86 : 1, y = rail - 27 * size;
    const gap = max(0, 34 - unit * A);
    return _jsxs("g", { children: [_jsx(Rail, { "right": w - 18, "y": rail }), _jsxs("g", { "transform": `translate(30 ${rail})`, children: [_jsx("path", { "d": "M-18 0V-97L1 -96V0Z", "fill": line, "opacity": ".5" }), many(9, i => _jsx("path", { "key": i, "d": `M-15 ${-4 - 10 * i}l13 -11`, "stroke": muted, "strokeWidth": "1.45" })), _jsx("path", { "d": "M0 0V-96M-16 -96H3", "stroke": ink, "strokeWidth": "3.3" })] }), _jsx("path", { ...spot('mv-equilibrium', zh ? '平衡位置 x = 0' : 'Equilibrium x = 0', 'line'), "d": `M${origin} 41V${rail + 27}`, "stroke": muted, "strokeDasharray": "5 5", "strokeWidth": "1.6" }), !focus && _jsx(_Fragment, { children: [_jsx("path", { "d": `M${origin - unit * A} ${rail + 15}h${2 * unit * A}`, "stroke": blue, "strokeWidth": "2" }), [-1, 0, 1].map(i => _jsxs("g", { "key": i, "transform": `translate(${origin + unit * A * i} ${rail + 15})`, children: [_jsx("path", { "d": "M0 -5V7", "stroke": ink, "strokeWidth": "1.8" }), _jsx("text", { ...spot(`mv-end-${i}`, `x = ${num(A * i)} m`), "x": gap * i, "y": "29", "textAnchor": "middle", children: i === 0 ? '0' : i < 0 ? '−A' : '+A' })] }))] }), _jsx("ellipse", { "cx": cx, "cy": rail, "rx": 40 * size, "ry": "4", "fill": ink, "opacity": ".13" }), _jsx("g", { ...spot('mv-coil', `${zh ? '弹簧' : 'Spring'} · k = ${p.stiffness ?? 16} N/m, x = ${num(x)} m`), children: _jsx(Coil, { "start": 49, "end": cx - 39 * size - 17, "y": y, "n": compact ? 8 : 12 }) }), _jsx("path", { "d": `M30 ${y - 7}c15 0 15 14 0 14Z`, "fill": paper, "stroke": ink, "strokeWidth": "2.7" }), _jsx("path", { "d": `M30 ${y}h12`, "stroke": ink, "strokeWidth": "3" }), _jsx("g", { ...spot('mv-block', `${zh ? '木块' : 'Block'} · m = ${p.mass ?? 1} kg, x = ${num(x)} m, t = ${num(t)} s`), "transform": `translate(${cx} ${rail})`, children: _jsx(Skin, { "name": "physics/block", "x": -39 * size, "y": -55 * size, "w": 79 * size, "h": 55 * size, children: _jsx(Block, { "size": size }) }) }), _jsx("path", { "d": `M${cx} ${rail + 5}l-5 -8h10Z`, "fill": blue }), paired ? _jsxs("g", { children: [_jsx("text", { "x": w / 2, "y": 66, "fontSize": 31, "fontWeight": "600", "textAnchor": "middle", ...spot('spring-paired-x', `x = ${num(x)} m`), children: `x = ${num(x)} m` }), _jsx("path", { "d": `M${origin} ${rail + 49}H${cx}`, "stroke": teal, "strokeWidth": 6 }), _jsx("text", { "x": origin, "y": rail + 91, "textAnchor": "middle", "fontSize": 27, children: "0" })] }) : focus ? _jsx(_Fragment, { children: [_jsx(SpringRuler, { "span": span, "x": x, "cx": cx, "origin": origin, "unit": unit, "rail": rail, "size": size, "zh": zh, "wide": !compact }), !mark && !graph && _jsx(SpringFocus, { ...{ focus, p, t, w, cx, rail, zh } })] }) : _jsx(_Fragment, { children: [_jsxs("g", { "transform": `translate(0 ${rail - 83})`, children: [_jsx(Vector, { "id": "mv-force", "name": `${zh ? '回复力' : 'Restoring force'} F = ${num(force)} N`, "x1": cx, "y1": 0, "x2": f, "y2": 0, "width": 4, "color": warm }), _jsx("circle", { "cx": cx, "r": "3.6", "fill": warm }), _jsx("text", { ...spot('mv-force-label', `F = ${num(force)} N`), "x": (cx + f) / 2, "y": "-13", "textAnchor": "middle", "style": { fill: warm }, "fontStyle": "italic", children: abs(force) < 1e-9 ? 'F = 0' : 'F' })] }), _jsx(Mark, { "x": compact ? 200 : 320, "y": compact ? 267 : 219, "width": zh ? 107 : 153, children: zh ? '拉开后松手' : 'Pull and release' }), _jsx(Energy, { ...{ kinetic, total: kinetic + potential, zh, compact, uid } })] }), !mark && _jsx(Drag, { "cx": cx, "cy": y, "r": 35, "control": "amplitude", "at": xx => xx < origin ? 'opposite' : 'release', "value": xx => abs(xx - origin) / unit })] });
}
function Collision({ p, t, zh, compact = false, uid }: SceneProps) {
    const { v1, v2, hit, u, x1, x2, initial, kinetic } = collisionAt(p, t);
    const w = compact ? 400 : 640, rail = compact ? 208 : 168, size = compact ? .78 : 1;
    const half = BUMPER * size, scale = (w - 4 * half - 48) / 6;
    const contact = 22 + 2 * half + scale * 2;
    const a = contact - half + x1 * scale, b = contact + half + x2 * scale;
    return _jsxs("g", { children: [_jsx(Mark, { "x": compact ? 86 : 108, "y": 33, "width": zh ? 78 : 139, children: t < hit ? (zh ? '碰撞前' : 'Before impact') : (zh ? '碰撞后' : 'After impact') }), _jsxs("text", { "data-detail": "", "x": w - 20, "y": "33", "textAnchor": "end", children: [zh ? '碰撞时刻' : 'Impact at', num(hit), "s"] }), _jsx(Rail, { "right": w - 15, "y": rail }), _jsx("path", { ...spot('mv-impact', `${zh ? '碰撞时刻' : 'Impact'} t = ${num(hit)} s`, 'line'), "d": `M${contact} 53V${rail + 18}`, "stroke": muted, "strokeDasharray": "4 5", "strokeWidth": "1.6" }), _jsx("path", { "d": `M${contact - 5} ${rail + 20}l5 -8 5 8Z`, "fill": warm }), _jsx("g", { ...spot('mv-a', `${zh ? '甲车' : 'Cart A'} · m₁ = ${p.mass1 ?? 1} kg, v₁ = ${num(v1)} m/s`), children: _jsx(Cart, { "x": a, "y": rail, "roll": x1 * scale, "color": blue, "name": zh ? '甲' : 'A', "size": size }) }), _jsx("g", { ...spot('mv-b', `${zh ? '乙车' : 'Cart B'} · m₂ = ${p.mass2 ?? 1.5} kg, v₂ = ${num(v2)} m/s`), children: _jsx(Cart, { "x": b, "y": rail, "roll": x2 * scale, "color": teal, "name": zh ? '乙' : 'B', "size": size }) }), _jsx(Vector, { "id": "mv-v1", "name": `v₁ = ${num(v1)} m/s`, "x1": a, "y1": rail - 70, "x2": a + 28 * v1 / u, "y2": rail - 70, "width": 3.8, "color": blue }), _jsx(Vector, { "id": "mv-v2", "name": `v₂ = ${num(v2)} m/s`, "x1": b, "y1": rail - 94, "x2": b + 28 * v2 / u, "y2": rail - 94, "width": 3.8, "color": teal }), _jsxs("text", { "data-detail": "", ...spot('mv-v1-label', `v₁ = ${num(v1)} m/s`), "x": max(51, min(a, (a + b) / 2 - 53)), "y": rail + 46, "textAnchor": "middle", "style": { fill: blue }, children: [num(v1), "m/s"] }), _jsxs("text", { "data-detail": "", ...spot('mv-v2-label', `v₂ = ${num(v2)} m/s`), "x": min(w - 51, max(b, (a + b) / 2 + 53)), "y": rail + 46, "textAnchor": "middle", "style": { fill: teal }, children: [num(v2), "m/s"] }), _jsx("g", { "data-detail": "", children: _jsx(Energy, { ...{ kinetic, total: initial, collision: true, zh, compact, uid } }) }), t <= hit && _jsx(Drag, { "cx": a, "cy": rail - 23, "control": "time", "r": 31, "value": xx => min(hit, hit + (xx - contact + half) / (scale * u)) }), t >= hit && _jsx(Drag, { "cx": b, "cy": rail - 23, "control": "time", "r": 31, "value": xx => max(hit, hit + (xx - contact - half) / (scale * v2)) })] });
}
function Motion({ p, t, zh, compact }: SceneProps) {
    const span = motionSpan(p), intervals = span > 600 ? 3 : 6;
    const end = motionAt(p, span), { x, v, v0, turn } = motionAt(p, t);
    const w = compact ? 400 : 640, rail = compact ? 107 : 88;
    const extreme = turn > 0 && turn < span ? motionAt(p, turn).x : 0;
    const lo = min(0, end.x, extreme), hi = max(0, end.x, extreme);
    const X = (s: number) => w / 2 + (w - 128) * (s - (lo + hi) / 2) / max(hi - lo, 1);
    const vmax = max(1, abs(v0), abs(end.v));
    const zero = compact ? 267 : 218, top = compact ? 86 : 55;
    const T = (s: number) => 62 + s * (w - 105) / span, V = (u: number) => zero - u * top / vmax;
    const edge = min(t, max(0, turn));
    const fill = (from: number, to: number) => {
        const a = motionAt(p, from).v, b = motionAt(p, to).v;
        const color = a + b > 0 ? blue : warm;
        return _jsxs("g", { children: [_jsx("path", { "d": `M${T(from)} ${zero}V${V(a)}L${T(to)} ${V(b)}V${zero}Z`, "fill": color, "opacity": ".23" }), T(to) - T(from) > 47 && abs(V((a + b) / 2) - zero) > 22 && _jsx("text", { "x": T((from + to) / 2), "y": V((a + b) / 4) + 6, "fontWeight": "bold", "textAnchor": "middle", "style": { fill: color }, children: a + b > 0 ? '+' : '−' })] });
    };
    return _jsxs("g", { children: [_jsx(Rail, { "y": rail, "right": w - 18 }), _jsxs("text", { "data-detail": "", "x": w / 2, "y": 23, "textAnchor": "middle", "fontWeight": 600, children: ["x = ", num(x), "m"] }), _jsx("path", { "d": `M${X(0)} 25V${rail + 14}`, "stroke": muted, "strokeDasharray": "4 5", "strokeWidth": "1.6" }), _jsx("text", { "x": X(0), "y": rail + 31, "textAnchor": "middle", children: "0 m" }), abs(X(extreme) - X(0)) > 62 && _jsxs("g", { children: [_jsx("path", { "d": `M${X(extreme)} ${rail}v14`, "stroke": warm, "strokeWidth": "2" }), _jsx("text", { ...spot('mv-turn', `${zh ? '折返' : 'Turn'} · x = ${num(extreme)} m, t = ${num(turn)} s`), "x": X(extreme), "y": rail + 31, "textAnchor": "middle", "style": { fill: warm }, children: "v = 0" })] }), _jsx("g", { ...spot('mv-cart', `${zh ? '小车' : 'Cart'} · x = ${num(x)} m, v = ${num(v)} m/s`), children: _jsx(Cart, { "x": X(x), "y": rail, "roll": X(x) - X(0), "name": "x", "color": blue }) }), _jsx(Vector, { "id": "mv-velocity", "name": `v = ${num(v)} m/s`, "x1": X(x), "y1": rail - 68, "x2": X(x) + 48 * v / vmax, "y2": rail - 68, "color": v < 0 ? warm : blue, "width": 3.6 }), _jsx("text", { "x": "16", "y": V(vmax) - 18, children: "v (m/s)" }), _jsx("text", { "x": w - 21, "y": V(vmax) - 18, "textAnchor": "end", children: zh ? '带符号面积 = 位移' : 'Signed area = displacement' }), Array.from({ length: intervals + 1 }, (_, i) => i * span / intervals).map(i => _jsxs("g", { "key": i, children: [_jsx("path", { "d": `M${T(i)} ${V(vmax)}V${V(-vmax)}`, "stroke": line }), _jsx("text", { "x": T(i), "y": V(-vmax) + 30, "textAnchor": "middle", children: digits(i, 4) })] })), [vmax, 0, -vmax].map(u => _jsxs("g", { "key": u, children: [_jsx("path", { "d": `M62 ${V(u)}H${T(span)}`, "stroke": u ? line : muted, "strokeWidth": u ? 1 : 1.8 }), _jsx("text", { "x": "53", "y": V(u) + 6, "textAnchor": "end", children: num(u) })] })), _jsx("text", { "x": w - 15, "y": V(-vmax) + 30, "textAnchor": "end", children: "s" }), fill(0, edge), fill(edge, t), _jsx("path", { ...spot('mv-velocity-graph', `v₀ = ${v0} m/s, a = ${end.a} m/s²`, 'line'), "d": `M62 ${V(v0)}L${T(span)} ${V(end.v)}`, "stroke": muted, "strokeDasharray": "5 6", "strokeWidth": "1.8" }), _jsx("path", { "d": `M62 ${V(v0)}L${T(t)} ${V(v)}`, "stroke": blue, "strokeWidth": "3" }), _jsx("path", { "d": `M${T(t)} ${V(v)}V${zero}`, "stroke": warm, "strokeWidth": "1.7" }), _jsx("circle", { ...spot('mv-now', `t = ${num(t)} s, v = ${num(v)} m/s`), "cx": T(t), "cy": V(v), "r": "6.5", "fill": warm, "stroke": paper, "strokeWidth": "2" }), _jsx(Drag, { "control": "time", "cx": T(t), "cy": V(v), "value": xx => (xx - 62) * span / (w - 105) })] });
}
export function MechanicsScene(props: SceneProps): ReactNode {
    switch (props.name) {
        case 'projectile': return props.focus || props.reference || props.graph ? _jsx(Flight, { ...props, "aim": _jsx(Aim, { "x": 26, "y": 77, "angle": props.p.angle! }) }) : _jsx(Projectile, { ...props });
        case 'motion': return _jsx(Motion, { ...props });
        case 'incline': return _jsx(Incline, { ...props });
        case 'spring': return _jsx(Spring, { ...props });
        case 'collision': return _jsx(Collision, { ...props });
        case 'pendulum': return _jsx(Pendulum, { ...props });
        case 'circular': return _jsx(Circular, { ...props });
        case 'pulley': return _jsx(Pulley, { ...props });
        default: return null;
    }
}
