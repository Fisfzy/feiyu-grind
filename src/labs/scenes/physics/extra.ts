// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/extra.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { balance, push } from "../../../core/model/lecture/physics/extra.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { spot } from "../../native/shims.js";
import type { ReactNode } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Drag } from "./drag.js";
import { Photons, Satellite } from "./extra-sky.js";
import { Arrow } from "./marks.js";
import { amber, Block, blue, ink, line, many, Mark, muted, num, ochre, paper, Rail, warm, wash } from "./mechanics-art.js";
/** 一把力尺和一块木块分开画。箭头同源同尺，拖蓝箭头本身也能改变施力。 */
function Force({ p, t, zh, compact }: SceneProps) {
    const { x, a, normal, friction, applied } = push(p, t);
    const w = compact ? 400 : 324;
    const start = 126, stop = w - 56, max = Math.max(3, push(p, 3).x);
    const at = start + x * (stop - start) / max;
    const state = a ? (zh ? '向右加速' : 'Accelerating') : (zh ? '仍然静止' : 'At rest');
    const unit = Math.min(3, (compact ? 88 : 106) / normal, 116 / applied);
    const y = compact ? 123 : 185;
    const left = at - 40, mid = y - 27;
    const reach = 7 + 0.68 * (40 - Math.min(40, applied));
    return _jsxs("g", { children: [_jsx(Mark, { "x": w / 2, "y": compact ? 23 : 39, "width": zh ? 90 : 120, children: state }), _jsxs("g", { "transform": `translate(${left} ${mid})`, ...spot('lab-applied', `${zh ? '水平推力' : 'Push'} ${applied} N`), children: [_jsx("path", { "d": `M-4 -4h-${reach + 13}v8H-4Z`, "fill": line, "stroke": "var(--lab-print)", "strokeWidth": 1.6 }), _jsx("path", { "d": `M-7 -4h-${reach + 9}`, "stroke": paper, "strokeWidth": 1.4 }), _jsxs("g", { "transform": `translate(${-reach} 0)`, children: [_jsx("path", { "d": "M-45 -13L-45 13M-45 0h13", "stroke": "var(--lab-print)", "strokeWidth": 4 }), _jsx("path", { "d": "M-33 -9Q-32 -13 -28 -13L-3 -13Q0 -11 0 -8V9L-3 13H-30L-33 10Z", "fill": wash, "stroke": "var(--lab-print)", "strokeWidth": 1.9 }), _jsx("path", { "d": "M-31 6H-1V11H-30Z", "fill": blue, "opacity": ".35" }), many(5, i => _jsx("path", { "key": i, "d": `M${-5 - 5 * i} -12v${i % 2 ? 4 : 7}`, "stroke": blue, "strokeWidth": 1.5 }))] }), _jsx("rect", { "x": "-5", "y": "-15", "width": "6", "height": "30", "rx": "2", "fill": blue, "stroke": "var(--lab-print)", "strokeWidth": 1.6 })] }), _jsx("g", { "transform": `translate(${at} ${y})`, ...spot('lab-mass', `m = ${p.mass} kg`), children: _jsx(Block, {}) }), _jsx(Rail, { "left": 14, "y": y, "right": w - 14 }), _jsx("path", { "d": `M${start} ${y + 13}v13H${at}V${y + 13}`, "fill": "none", "stroke": muted, "strokeWidth": 1.3 }), _jsx("circle", { "cx": at, "cy": y + 26, "r": 3.6, "fill": blue }), _jsxs("text", { "data-detail": "", "x": w / 2, "y": y + 52, "textAnchor": "middle", children: ["x = ", num(x), "m"] }), a > 0 && _jsx(Drag, { "cx": at, "cy": mid, "r": 32, "control": "time", "value": xx => Math.sqrt(2 * Math.max(0, xx - start) * max / (stop - start) / a) }), _jsxs("g", { "transform": compact ? 'translate(200 285)' : 'translate(485 161)', children: [_jsx("path", { "d": "M-86 0H86M0 -78V78", "stroke": line, "strokeDasharray": "4 6", "strokeWidth": 1.2 }), [-1, 1].map(s => _jsxs("g", { "key": s, children: [_jsx(Arrow, { "x1": 0, "x2": 0, "y1": 0, "y2": s * normal * unit, "color": muted, "width": 3 }), _jsxs("text", { "x": 10, "y": s * (compact ? 71 : 100), "fill": muted, "fontSize": 17, children: [s < 0 ? 'N' : 'G', _jsxs("tspan", { "data-detail": "", children: ["= ", num(normal), "N"] })] })] })), _jsxs("g", { ...spot('lab-friction', `${zh ? '摩擦力' : 'Friction'} ${num(friction)} N`), children: [_jsx(Arrow, { "x1": 0, "x2": -friction * unit, "y1": 0, "y2": 0, "color": warm, "width": 4.8 }), _jsxs("text", { "x": -76, "y": -16, "textAnchor": "middle", "fill": warm, "fontWeight": 600, children: ["f", _jsxs("tspan", { "data-detail": "", children: ["= ", num(friction), "N"] })] })] }), _jsx(Arrow, { "x1": 0, "x2": applied * unit, "y1": 0, "y2": 0, "color": blue, "width": 4.8 }), _jsxs("text", { "x": 76, "y": -16, "textAnchor": "middle", "fill": blue, "fontWeight": 600, children: ["F", _jsxs("tspan", { "data-detail": "", children: ["= ", num(applied), "N"] })] }), _jsx("circle", { "r": 3.7, "fill": ink }), _jsx(Drag, { "cx": applied * unit, "cy": 0, "control": "force", "value": xx => xx / unit })] }), !compact && _jsxs("text", { "data-detail": "", "x": w / 2, "y": 290, "textAnchor": "middle", "fill": muted, children: ["m = ", p.mass, "kg"] })] });
}
/** 两个砝码的质心正好在杆上。重力竖直，量力臂时投影到水平线。 */
function Lever({ p, t, zh, rulers, compact }: SceneProps) {
    const { angle, left, right } = balance(p, t);
    const w = compact ? 400 : 640;
    const x = compact ? 229 : 367, y = compact ? 182 : 153;
    const reach = Math.max(3, rulers?.find(c => c.key === 'arm')?.max ?? p.arm!);
    const step = (compact ? 174 : 288) / reach;
    const L = -p.arm! * step, R = 2 * step;
    const a = Math.cos(angle), b = Math.sin(angle);
    const status = Math.abs(left - right) < 1e-8 ? (zh ? '平衡' : 'Balanced') :
        left > right ? (zh ? '左端下沉' : 'Left side falls') : (zh ? '右端下沉' : 'Right side falls');
    const legs = [{ u: L, m: p.left!, color: blue, moment: left }, { u: R, m: p.right!, color: warm, moment: right }];
    const foot = compact ? 123 : 105;
    const perKg = (compact ? 64 : 44) / Math.max(p.left!, p.right!);
    return _jsxs("g", { children: [_jsx(Mark, { "x": w / 2, "y": 28, "width": zh ? 88 : 130, children: status }), _jsxs("g", { "transform": `translate(${x} ${y})`, children: [_jsx("path", { "d": `M${12 - x} 0H${w - x - 12}`, "stroke": muted, "strokeWidth": 1.3, "strokeDasharray": "4 6", "opacity": ".68" }), _jsxs("g", { ...spot('lab-pivot', zh ? '支点' : 'Pivot'), children: [_jsx("ellipse", { "cx": 3, "cy": foot + 9, "rx": 72, "ry": 4.5, "fill": ink, "opacity": ".09" }), _jsx("path", { "d": `M-7 -2Q0 -14 7 -2L36 ${foot}H-36Z`, "fill": wash, "stroke": "var(--lab-print)", "strokeWidth": 2.1 }), _jsx("path", { "d": `M6 0L35 ${foot}H21Z`, "fill": blue, "fillOpacity": ".24" }), _jsx("path", { "d": `M0 33L15 ${foot - 10}H-15Z`, "fill": paper, "stroke": muted, "strokeWidth": 1.5 }), _jsx("rect", { "x": -53, "width": 106, "y": foot, "height": 9, "rx": 3, "fill": line, "stroke": "var(--lab-print)", "strokeWidth": 2 }), _jsx("path", { "d": `M-46 ${foot + 3}H26`, "stroke": paper, "strokeWidth": 2.4 })] }), _jsxs("g", { "transform": `rotate(${angle * 180 / Math.PI})`, children: [_jsx("rect", { "x": L - 10, "y": -8, "width": R - L + 20, "height": 16, "rx": 3, "stroke": "var(--lab-print)", "strokeWidth": 2, "fill": paper }), _jsx("path", { "d": `M${L - 9} -7H${R + 9}V7H${L - 9}Z`, "fill": amber, "fillOpacity": ".74" }), _jsx("path", { "d": `M${L - 9} 5.5H${R + 9}`, "stroke": ochre, "opacity": ".42", "strokeWidth": 2.6 }), many(Math.floor(10 * p.arm!) + 21, i => {
                                const xx = (20 - i) * step / 10;
                                return xx >= L && _jsx("path", { "key": i, "d": `M${xx} -7v${i % 5 ? 4 : 9}`, "stroke": ochre, "strokeWidth": i % 5 ? 1 : 1.8 });
                            })] }), _jsx("circle", { "r": 10, "fill": paper, "stroke": ink, "strokeWidth": 2.8 }), _jsx("circle", { "r": 4, "fill": muted }), legs.map(({ u, m, color }, i) => {
                        const dx = u * a, dy = u * b, h = Math.min(dy, 0) - 32;
                        const near = Math.abs(dx) < (compact ? 78 : 88);
                        const labelAt = near ? i === 0 ? -57 : 57 : dx / 2;
                        const labelLeft = near ? i === 0 : i !== 0;
                        return _jsxs("g", { "key": i, children: [_jsx("path", { "d": `M${dx} ${dy - 12}V${h - 4}M0 ${h - 4}V-14M${dx} ${h}H0`, "stroke": muted, "fill": "none", "strokeWidth": 1.2 }), _jsxs("text", { "data-detail": "", "x": labelAt, "y": h - 7, "textAnchor": "middle", "fontSize": compact ? 17 : 18, "fill": muted, children: [num(Math.abs(dx) / step), "m"] }), _jsxs("g", { "transform": `translate(${dx} ${dy})`, ...spot(`lab-weight-${i}`, `${m} kg, ${num(Math.abs(dx) / step)} m`), children: [_jsx("circle", { "cx": 2, "cy": 3, "r": 15, "opacity": ".24", "fill": ink }), _jsx("circle", { "r": 15, "fill": paper, "stroke": ink, "strokeWidth": 2 }), _jsx("circle", { "r": 13, "fill": color }), _jsx("path", { "d": "M-9 -5Q-6 -11 1 -10", "stroke": "#fff", "opacity": ".8", "strokeWidth": 2, "fill": "none" }), _jsx("circle", { "r": 4.2, "fill": paper, "stroke": ink, "strokeWidth": 1.4 }), _jsx(Arrow, { "x1": 0, "x2": 0, "y1": 15, "y2": 15 + m * perKg, "color": color, "width": 3.6 }), _jsxs("text", { "data-detail": "", "x": labelLeft ? -12 : 12, "y": 39, "textAnchor": labelLeft ? 'end' : 'start', "fill": color, "fontWeight": 600, children: [m, "kg"] })] })] });
                    }), _jsx(Drag, { "cx": L * a, "cy": L * b, "r": 27, "control": "arm", "at": "release", "value": xx => -xx / step })] }), _jsxs("g", { "transform": `translate(${w / 2} ${compact ? 365 : 303})`, "fontSize": compact ? 19 : 20, "fontWeight": 600, children: [_jsxs("text", { "data-detail": "", "x": -23, "textAnchor": "end", "fill": blue, children: [num(left), "N\u00B7m"] }), _jsx("text", { "data-detail": "", "textAnchor": "middle", children: Math.abs(left - right) < 1e-8 ? '=' : left > right ? '>' : '<' }), _jsxs("text", { "data-detail": "", "x": 23, "fill": warm, children: [num(right), "N\u00B7m"] })] })] });
}
export function ExtraScene(props: SceneProps): ReactNode {
    switch (props.name) {
        case 'force': return _jsx(Force, { ...props });
        case 'lever': return _jsx(Lever, { ...props });
        case 'orbit': return _jsx(Satellite, { ...props });
        case 'photoelectric': return _jsx(Photons, { ...props });
        default: return null;
    }
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */