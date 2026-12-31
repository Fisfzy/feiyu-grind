// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/flight.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { projectileAt } from "../../../core/model/lecture/physics/mechanics.js";
import { landingScale } from "../../../core/model/lecture/physics/prediction.js";
import { decimal } from "../../../core/model/lecture/physics/registry.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { PlaceOnAxis, Position, waitingForMark } from "../../native/shims.js";
import { spot } from "../../native/shims.js";
import type { ReactNode } from "../../runtime/index.js";
import { useContext } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Arrow } from "./marks.js";
import { Ball, blue, ink, many, muted, paper, Rail, warm, wash } from "./mechanics-art.js";
/** 课堂从给定条件定尺，不从真实落点倒推画幅。横竖同一比例，只给经过的路上色。 */
export function Flight({ p, t, zh, compact, focus, aim, reference, elapsed, graph }: SceneProps & {
    aim: ReactNode;
}) {
    const mark = useContext(Position), waiting = waitingForMark(mark);
    const current = landingScale(p);
    const axis = reference && landingScale(reference).max > current.max ? landingScale(reference) : current;
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const limit = h - (compact ? 86 : 78);
    const { x, y, vx, vy, height, flight } = projectileAt(p, t);
    const { vy: vy0 } = projectileAt(p, 0);
    const speed = p.speed!, angle = p.angle! * Math.PI / 180;
    const ceiling = Math.max(height + ((vy0 > 0 || reference) ? speed * speed / (2 * p.gravity!) : 0), reference ? reference.height! + reference.speed! ** 2 / (2 * reference.gravity!) : 0);
    const scale = Math.min((w - 86) / axis.max, (limit - (mark ? 60 : 112)) / Math.max(ceiling, 0.001));
    const floor = Math.min(limit, (limit + ceiling * scale + (mark ? 88 : 137)) / 2);
    const ticks = Math.round(axis.max / 10 ** Math.floor(Math.log10(axis.max)));
    const count = ticks === 3 || ticks === 6 ? 6 : [2, 4, 8].includes(ticks) ? 4 : 5;
    const left = (w - axis.max * scale) / 2 + 4, right = left + axis.max * scale;
    const X = (u: number) => left + u * scale, Y = (u: number) => floor - u * scale;
    const px = X(x), py = Y(y), base = Y(height), time = Math.min(t, flight);
    const controlY = Y(height + vy0 * time / 2);
    const prior = reference && projectileAt(reference, elapsed ?? time);
    const before = reference && projectileAt(reference, 0);
    const oldTime = prior ? Math.min(prior.flight, elapsed ?? time) : 0;
    const landed = t >= flight;
    const vScale = Math.min(50, Math.max(8, w - px - 6)) / Math.max(1, Math.hypot(speed, Math.sqrt(2 * p.gravity! * height)));
    const flag = mark?.value ?? (mark?.phase === 'place' ? axis.start : undefined);
    const label = focus === 'vx' ? `vₓ = ${decimal(vx)} m/s` : focus === 'vy' ? `vᵧ = ${decimal(vy)} m/s`
        : focus === 'y' ? `y = ${decimal(y)} m` : `x = ${decimal(x)} m`;
    return _jsxs("g", { children: [_jsx(Rail, { "left": left - 35, "y": floor + 11, "right": right + 24 }), _jsxs("g", { "transform": `translate(${left} ${floor + 34})`, "fontSize": compact ? 17 : 18, "fill": muted, children: [_jsx("path", { "d": `M0 0H${axis.max * scale}`, "stroke": muted, "strokeWidth": 1.6 }), many(count * 5 + 1, i => _jsxs("g", { "key": i, "transform": `translate(${i * axis.max * scale / (5 * count)} 0)`, children: [_jsx("path", { "d": i % 5 ? 'M0 0V-5' : 'M0 0V-10', "stroke": ink, "strokeWidth": i % 5 ? 1.2 : 1.8 }), i % 5 === 0 && _jsxs("text", { "textAnchor": "middle", "y": 22, children: [decimal(axis.max * i / (5 * count)), i === count * 5 ? ' m' : ''] })] }))] }), base < floor - 5 && _jsxs("g", { ...spot('mv-launch', `h = ${height} m`), children: [_jsx("path", { "d": `M${left - 31} ${base + 11}h31V${floor + 10}h-31Z`, "fill": wash, "stroke": ink, "strokeWidth": 1.7 }), many(Math.floor((floor - base - 2) / 26), i => _jsx("path", { "key": i, "d": `M${left - 30} ${base + 12 + i * 26}l29 25m0 -25l-29 25`, "stroke": muted, "fill": "none", "strokeWidth": 1.5 })), _jsx("path", { "d": `M${left - 37} ${base + 10}h47`, "stroke": ink, "strokeWidth": 3.7 })] }), waiting && speed > 0 && _jsx("g", { children: _jsx(Arrow, { "x1": left, "y1": base, "x2": left + Math.cos(angle) * 54, "y2": base - Math.sin(angle) * 54, "color": blue, "width": 3.6 }) }), prior && before && _jsxs("g", { "opacity": ".76", "data-trail": "A", "data-setup": "A", children: [_jsx("path", { "d": `M${left} ${Y(before.height)}Q${(left + X(prior.x)) / 2} ${Y(before.height + before.vy * oldTime / 2)} ${X(prior.x)} ${Y(prior.y)}`, ...spot('mv-previous-trail', `${zh ? '小球飞过的路线' : 'Path travelled'} · θ = ${reference.angle}°`, 'line'), "fill": "none", "stroke": muted, "strokeWidth": 2.8, "strokeDasharray": "7 5" }), _jsx("circle", { ...spot('mv-previous', `θ = ${reference.angle}° · x = ${decimal(prior.x)} m, y = ${decimal(prior.y)} m`), "cx": X(prior.x), "cy": Y(prior.y), "r": 10.6, "fill": "none", "stroke": muted, "strokeDasharray": "4 3", "strokeWidth": "2.3" })] }), time > 0 && !waiting && _jsxs("g", { children: [_jsx("path", { ...spot('mv-trail', zh ? '小球飞过的路线' : 'Path travelled', 'line'), "d": `M${left} ${base}Q${(left + px) / 2} ${controlY} ${px} ${py}`, "fill": "none", "stroke": blue, "strokeWidth": 2.65 }), many(12, i => {
                        const at = flight * i / 12;
                        if (at >= time || flight === 0)
                            return null;
                        const point = projectileAt(p, at);
                        return _jsx("circle", { "key": i, "cx": X(point.x), "cy": Y(point.y), "r": 3.2, "fill": blue });
                    }), _jsx("path", { "d": `M${px} ${py}V${floor + 32}`, "stroke": blue, "strokeWidth": 1.6, "strokeDasharray": "4 4" })] }), flag !== undefined && _jsxs("g", { "transform": `translate(${X(flag)} ${floor + 10})`, "data-student-mark": flag, "opacity": mark?.value === undefined ? .56 : 1, ...spot('lab-my-mark', mark!.describe(flag)), children: [_jsx("path", { "d": "M0 20V-63", "stroke": paper, "strokeWidth": 5 }), _jsx("path", { "d": "M0 20V-63", "stroke": warm, "strokeWidth": 2.6, "strokeDasharray": "6 4" }), _jsx("path", { "d": "M0-61L29-51 0-41Z", "stroke": warm, "strokeWidth": 2, "fill": warm, "fillOpacity": ".74" }), _jsx("circle", { "cy": -64, "r": 3.4, "fill": warm }), mark?.value !== undefined && _jsx("text", { "y": -88, "x": X(flag) < left + 40 ? 36 : X(flag) > right - 32 ? -20 : 0, "textAnchor": "middle", "fill": warm, "fontWeight": 600, children: zh ? '你标的' : 'Yours' })] }), mark?.phase === 'done' && flag !== undefined && Math.abs(X(flag) - px) > 8 && _jsx("path", { "d": `M${X(flag)} ${floor + 17}v9m0-4H${px}m0-5v9`, "fill": "none", "stroke": warm, "strokeWidth": 2 }), !mark && _jsxs("g", { children: [speed > 0 && aim, !graph && _jsx("text", { ...spot('mv-value', label), "x": w - 26, "y": 31, "fontWeight": 600, "fontSize": 21, "fill": focus === 'vy' ? warm : blue, "textAnchor": "end", children: label }), graph && _jsxs("g", { children: [_jsx("path", { "d": `M${left} ${py}H${px}V${floor}`, "stroke": muted, "strokeDasharray": "5 6", "fill": "none" }), _jsx("g", { ...spot('mv-horiz', `vₓ = ${decimal(vx)} m/s`), children: _jsx(Arrow, { "x1": px, "y1": py, "x2": px + vx * vScale, "y2": py, "color": blue, "width": 3.5 }) }), _jsx("g", { ...spot('mv-vert', `vᵧ = ${decimal(vy)} m/s`), children: _jsx(Arrow, { "x1": px, "y1": py, "x2": px, "y2": py - vy * vScale, "color": warm, "width": 3.5 }) })] }), !graph && focus === 'vx' && _jsx(Arrow, { "x1": px, "y1": py, "x2": px + vx * vScale, "y2": py, "color": blue, "width": 3.5 }), !graph && focus === 'vy' && _jsx(Arrow, { "x1": px, "y1": py, "x2": px, "y2": py - vy * vScale, "color": warm, "width": 3.5 }), focus === 'y' && _jsx("path", { "d": `M${px + 15} ${py}h8m-4 0V${floor}m-4 0h8`, "stroke": blue, "strokeWidth": 1.8, "fill": "none" })] }), _jsx("ellipse", { "cx": px, "cy": floor + 10, "rx": 12, "ry": 2.8, "fill": ink, "opacity": ".14" }), _jsxs("g", { ...spot('mv-ball', waiting ? (zh ? '出发点' : 'Launch') : `t = ${decimal(time)} s, x = ${decimal(x)} m, y = ${decimal(y)} m`), children: [_jsx(Ball, { "x": px, "y": py, "r": 10.5 }), landed && !waiting && _jsx("path", { "d": `M${px} ${floor + 33}l-5 8h10Z`, "fill": blue })] }), _jsx(PlaceOnAxis, { "x": left - 26, "y": floor - 104, "width": right - left + 53, "height": 172, "zero": left, "unit": scale })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */