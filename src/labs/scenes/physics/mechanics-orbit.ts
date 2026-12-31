// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/mechanics-orbit.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { circularAt, pendulumAt } from "../../../core/model/lecture/physics/mechanics.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { spot } from "../../native/shims.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Drag } from "./drag.js";
import { amber, Ball, blue, ink, line, many, muted, num, paper, teal, Vector, warm, wash } from "./mechanics-art.js";
const { cos, sin, PI, min, max, abs, atan2 } = Math;
/** 横轴画一整周，时间点和器材共用同一个 t。未来用铅笔虚线，经过的部分用实线。 */
function Cycle({ t, period, limit, series, compact, uid }: {
    t: number;
    period: number;
    limit: number;
    compact: boolean;
    uid: string;
    series: {
        color: string;
        values: number[];
        now: number;
        name: string;
    }[];
}) {
    const left = compact ? 62 : 376, width = compact ? 310 : 237;
    const X = (phase: number) => left + width * phase;
    const Y = (v: number) => compact ? 310 - 47 * v / limit : 149 - 75 * v / limit;
    const x = X(t / period), title = Y(limit) - 19;
    return _jsxs("g", { children: [_jsx("defs", { children: _jsx("clipPath", { "id": `${uid}-trace`, children: _jsx("rect", { "x": left, "width": max(0, x - left), "height": "400" }) }) }), [-limit, 0, limit].map(v => _jsxs("g", { "key": v, children: [_jsx("text", { "x": left - 8, "y": Y(v) + 5, "textAnchor": "end", children: Number(v.toPrecision(3)) }), _jsx("path", { "d": `M${left} ${Y(v)}h${width}`, "stroke": v === 0 ? muted : line, "strokeWidth": v === 0 ? 1.6 : 1 })] })), ['0', 'T/4', 'T/2', '3T/4', 'T'].map((name, i) => _jsxs("g", { "key": i, children: [_jsx("path", { "d": `M${X(i / 4)} ${Y(limit)}V${Y(-limit)}`, "stroke": i ? line : muted }), _jsx("text", { "x": X(i / 4), "y": Y(-limit) + 26, "textAnchor": "middle", children: name })] })), _jsx("path", { "d": `M${x} ${Y(limit) - 6}V${Y(-limit) + 5}`, "stroke": warm, "strokeWidth": "1.5", "strokeDasharray": "4 5" }), series.map(({ color, values, now, name }, i) => {
                const xy = values.map((v, j) => `${X(j / (values.length - 1))},${Y(v)}`).join(' ');
                return _jsxs("g", { "key": color, children: [_jsx("text", { "x": X((i + .5) / series.length), "y": title, "textAnchor": "middle", "style": { fill: color }, children: name }), _jsx("polyline", { ...spot(`mv-trace-${i}`, `${name}, T = ${num(period)} s`, 'line'), "fill": "none", "stroke": color, "strokeDasharray": "4 5", "opacity": ".61", "strokeWidth": "2", "points": xy }), _jsx("polyline", { "fill": "none", "stroke": color, "clipPath": `url(#${uid}-trace)`, "strokeWidth": "3.1", "points": xy }), _jsx("circle", { ...spot(`mv-now-${i}`, `${name} · ${num(now)}, t = ${num(t)} s`), "cx": x, "cy": Y(now), "r": "6.3", "fill": color, "stroke": paper, "strokeWidth": "2" }), _jsx(Drag, { "control": "time", "cx": x, "cy": Y(now), "value": xx => (xx - left) / width * period })] });
            }), !compact && _jsxs("text", { "data-detail": "", "x": X(.5), "y": "293", "textAnchor": "middle", children: ["T = ", num(period), "s"] })] });
}
export function Pendulum({ p, t, zh, compact = false, uid }: SceneProps) {
    const { theta, limit, length, angle, period, v } = pendulumAt(p, t);
    const radius = min(compact ? 135 : 137, 82 + length * (compact ? 21 : 23));
    const ox = compact ? 200 : 163, oy = compact ? 64 : 69;
    const X = (a: number) => ox + radius * sin(a), Y = (a: number) => oy + radius * cos(a);
    const values = Array.from({ length: 65 }, (_, i) => pendulumAt(p, i * period / 64).angle);
    const extent = p.angle ?? 35, x = X(theta), y = Y(theta);
    return _jsxs("g", { children: [_jsxs("text", { "data-detail": "", "x": compact ? 23 : 19, "y": "33", children: ["L = ", num(length), "m"] }), _jsxs("text", { "data-detail": "", ...spot('mv-angle', `θ = ${num(angle)}°`), "x": compact ? 375 : 308, "y": "33", "textAnchor": "end", "style": { fill: blue }, children: ["\u03B8 = ", num(angle), "\u00B0"] }), _jsxs("g", { "transform": `translate(${ox} ${oy})`, children: [_jsx("path", { "d": "M-55 -27L54 -26V-13H-55Z", "fill": wash, "stroke": ink, "strokeWidth": "1.9" }), many(13, i => _jsx("path", { "key": i, "d": `M${-52 + 8 * i} -15l7 -10`, "stroke": muted, "strokeWidth": "1.25" })), _jsx("path", { "d": "M-15 -13L-6 4Q0 11 6 4L15 -13Z", "fill": line, "stroke": ink, "strokeWidth": "2.1" })] }), _jsx("path", { "d": `M${ox} ${oy}V${Y(0) + 18} M${X(-limit)} ${Y(limit)}A${radius} ${radius} 0 0 0 ${X(limit)} ${Y(limit)}`, "stroke": muted, "strokeWidth": "1.7", "fill": "none", "strokeDasharray": "4 5" }), [-limit, limit].map(a => _jsxs("g", { "key": a, "opacity": ".69", children: [_jsx("line", { "x1": ox, "y1": oy, "x2": X(a), "y2": Y(a), "stroke": muted, "strokeDasharray": "4 5" }), _jsx("circle", { ...spot(a < 0 ? 'mv-left' : 'mv-right', `θ = ${num(a * 180 / PI)}°, v = 0`, 'weak'), "cx": X(a), "cy": Y(a), "r": "15", "fill": wash, "stroke": muted, "strokeWidth": "1.65", "strokeDasharray": "4 5" })] })), _jsx("path", { "d": `M${ox} ${oy}v54A54 54 0 0 ${theta > 0 ? 0 : 1} ${ox + 54 * sin(theta)} ${oy + 54 * cos(theta)}Z`, "fill": amber, "stroke": warm, "strokeWidth": "1.6" }), _jsx("path", { ...spot('mv-cord', `L = ${length} m, θ = ${num(angle)}°`, 'line'), "d": `M${ox} ${oy}L${x} ${y}`, "stroke": ink, "strokeWidth": "2.5" }), _jsx("circle", { ...spot('mv-pivot', zh ? '固定悬点' : 'Fixed pivot'), "cx": ox, "cy": oy, "r": "5.4", "fill": ink }), _jsx("circle", { "cx": ox - 1, "cy": oy - 1, "r": "1.9", "fill": paper }), _jsx("g", { "transform": `translate(${x} ${y}) rotate(${-angle})`, children: _jsx("path", { "d": "M-4 -14V-18Q0 -22 4 -18V-14Z", "fill": line, "stroke": ink, "strokeWidth": "1.7" }) }), _jsx("g", { ...spot('mv-bob', `${zh ? '摆球' : 'Bob'} · t = ${num(t)} s, θ = ${num(angle)}°, |v| = ${num(abs(v))} m/s`), children: _jsx(Ball, { "x": x, "y": y, "r": 16.5 }) }), !compact && _jsx("text", { "x": ox, "y": "293", "textAnchor": "middle", children: zh ? '向右为正' : 'Positive to the right' }), _jsx(Cycle, { ...{ t, period, compact, uid }, "limit": extent, "series": [{ color: blue, values, now: angle, name: zh ? '摆角 θ (°)' : 'Angle θ (°)' }] }), _jsx(Drag, { "control": "angle", "cx": x, "cy": y, "r": 28, "at": xx => xx < ox ? 'opposite' : 'release', "value": (xx, yy) => atan2(abs(xx - ox), max(0, yy - oy)) * 180 / PI })] });
}
export function Circular({ p, t, zh, uid, compact = false }: SceneProps) {
    const { v, r, vx, vy, theta, period, a } = circularAt(p, t);
    const radius = compact ? min(84, 50 + r * 12) : min(101, 56 + r * 16);
    const ox = compact ? 186 : 155, oy = compact ? 113 : 155;
    const x = ox + radius * cos(theta), y = oy - radius * sin(theta);
    const phases = Array.from({ length: 65 }, (_, i) => i * PI / 32);
    const len = min(0.63 * radius, 33 + 4 * v);
    const dx = vx * len / v, dy = -vy * len / v;
    const inward = min(46, radius * .74);
    return _jsxs("g", { children: [_jsxs("text", { "data-detail": "", "x": "17", "y": "29", children: ["r = ", num(r), "m"] }), _jsx("circle", { ...spot('mv-path', `r = ${r} m, T = ${num(period)} s`, 'line'), "cx": ox, "cy": oy, "r": radius, "fill": wash, "fillOpacity": ".52", "stroke": muted, "strokeWidth": "1.8", "strokeDasharray": "5 5" }), _jsx("circle", { "cx": ox, "cy": oy, "r": radius, "transform": `translate(0 ${2 * oy}) scale(1 -1)`, "pathLength": "1", "fill": "none", "stroke": blue, "strokeWidth": "2.3", "strokeDasharray": `${min(t / period, 1)} 1` }), _jsx("path", { "d": `M${ox} ${oy}L${x} ${y}`, "stroke": muted, "strokeWidth": "1.7" }), _jsx("circle", { ...spot('mv-centre', zh ? '圆心' : 'Centre'), "cx": ox, "cy": oy, "r": "4", "fill": ink }), _jsx("path", { "d": `M${x} ${y}h${dx}v${dy}`, "fill": "none", "stroke": teal, "strokeWidth": "1.7", "strokeDasharray": "3 4" }), _jsx("g", { "transform": `translate(${x} ${y}) rotate(${-theta * 180 / PI})`, children: _jsx("path", { "d": "M-17 0V-17H0", "stroke": muted, "fill": "none", "strokeWidth": "1.35" }) }), _jsx(Vector, { "id": "mv-velocity", "name": `vₓ = ${num(vx)} m/s, vᵧ = ${num(vy)} m/s`, "x1": x, "y1": y, "x2": x + dx, "y2": y + dy, "color": blue, "width": 3.8 }), _jsx(Vector, { "id": "mv-inward", "name": `${zh ? '向心加速度' : 'Centripetal acceleration'} a = ${num(a)} m/s²`, "x1": x, "y1": y, "x2": x - inward * cos(theta), "y2": y + inward * sin(theta), "color": warm, "width": 3.5 }), _jsx("g", { ...spot('mv-ball', `${zh ? '小球' : 'Ball'} · t = ${num(t)} s, |v| = ${num(v)} m/s, r = ${r} m`), children: _jsx(Ball, { "x": x, "y": y, "r": 9 }) }), _jsxs("g", { "transform": compact ? 'translate(301 91)' : 'translate(42 292)', children: [_jsx("text", { "style": { fill: blue }, children: zh ? '速度 v' : 'Velocity v' }), _jsx("text", { "x": compact ? 0 : 108, "y": compact ? 37 : 0, "style": { fill: warm }, children: zh ? 'a 方向' : 'Inward a' })] }), _jsx(Cycle, { ...{ t, period, compact, uid }, "limit": v, "series": [
                    { color: blue, values: phases.map(a => -v * sin(a)), now: vx, name: 'vₓ (m/s)' },
                    { color: teal, values: phases.map(a => v * cos(a)), now: vy, name: 'vᵧ (m/s)' },
                ] }), _jsx(Drag, { "control": "time", "cx": x, "cy": y, "value": (xx, yy) => ((atan2(oy - yy, xx - ox) / (2 * PI) + 1) % 1) * period })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */