// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/mechanics-art.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { decimal } from "../../../core/model/lecture/physics/registry.js";
import { Skin } from "../../native/shims.js";
import { spot } from "../../native/shims.js";
/** 所有器材共用纸、墨、两色笔。手画的小偏差只落在外观上，接触点、轴心和尺不动。 */
import type { ComponentProps, ReactNode } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Arrow } from "./marks.js";
/** 给可圈的矢量留一条从尾到尖的中线。沿斜箭头取样，不圈整个矩形。 */
export function Vector({ id, name, ...arrow }: ComponentProps<typeof Arrow> & {
    id: string;
    name: string;
}) {
    const { x1, y1, x2, y2 } = arrow;
    if (Math.hypot(x2 - x1, y2 - y1) < .5)
        return null;
    return _jsxs("g", { children: [_jsx(Arrow, { ...arrow }), _jsx("line", { "x1": x1, "y1": y1, "x2": x2, "y2": y2, "stroke": "none", ...spot(id, name, 'line') })] });
}
export const ink = 'var(--lab-ink)', muted = 'var(--lab-muted)', line = 'var(--lab-line)', paper = 'var(--lab-paper)';
export const teal = 'var(--lab-accent)', blue = 'var(--lab-blue)', warm = 'var(--lab-warm)', wash = 'var(--lab-wash)';
const press = 'var(--lab-print)';
export const amber = 'var(--lab-amber)', ochre = 'var(--lab-ochre)';
export const many = (n: number, each: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => each(i));
export const num = (x: number) => Number(decimal(x));
export function Mark({ x, y, width, children }: {
    x: number;
    y: number;
    width: number;
    children: ReactNode;
}) {
    return _jsxs("g", { "transform": `translate(${x} ${y})`, children: [_jsx("path", { "d": `M${-width / 2} -3q${width / 2} 1.3 ${width} -2l-2 9q${-width / 2} -1 ${-width} 1Z`, "fill": amber, "opacity": ".86" }), _jsx("text", { "className": "dt2-lab-bare", "fontWeight": "600", "textAnchor": "middle", children: children })] });
}
/** 轨道表面是直线，下沿留些深浅不同的排线。 */
export function Rail({ left = 18, right, y }: {
    left?: number;
    right: number;
    y: number;
}) {
    const w = right - left;
    return _jsxs("g", { "transform": `translate(${left} ${y})`, "fill": "none", children: [_jsx("path", { "d": `M0 0h${w}l-5 10Q${w / 2} 7 0 10Z`, "fill": "var(--lab-sky)", "fillOpacity": ".53" }), many(Math.floor(w / 10), (i) => _jsx("path", { "key": i, "d": `M${9.5 + i * 10} 1.5l${-6.6 + Math.sin(i)} ${6 + 1.8 * Math.cos(i * 4)}`, "stroke": muted, "opacity": i % 3 ? 0.45 : 0.69, "strokeWidth": "1.25" })), _jsx("path", { "d": `M-1 0h${w + 2}`, "stroke": press, "strokeWidth": "2.4" })] });
}
export function Ball({ x, y, r, color = blue }: {
    x: number;
    y: number;
    r: number;
    color?: string;
}) {
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${r / 15})`, children: [_jsx("circle", { "r": "15", "fill": paper }), _jsx("circle", { "r": "14.8", "fill": color, "fillOpacity": ".82", "stroke": press, "strokeWidth": "2" }), _jsx("path", { "d": "M-12 7Q2 16 11 -1L14 -2A14 14 0 0 1 -12 7Z", "fill": press, "opacity": ".36" }), _jsx("path", { "d": "M-10 -3Q-9 -8 -3 -10", "fill": "none", "stroke": "white", "strokeWidth": "3.3" }), _jsx("circle", { "cx": "1", "cy": "-10", "r": "1.25", "fill": "white" }), _jsx("path", { "d": "M-6 6h.1m4 0h.1m4 0h.1m4 0h.1m4 0h.1M-4 9h.1m4 0h.1m4 0h.1m4 0h.1M-1 12h.1m4 0h.1", "stroke": press, "strokeLinecap": "round", "opacity": ".75", "strokeWidth": "1.55" })] });
}
/** 木滑块，(0,0) 在底面中心。侧面、年轮和手抓的位置都随木块一起走。 */
export function Block({ size = 1 }: {
    size?: number;
}) {
    return _jsxs("g", { "transform": `scale(${size})`, "stroke": press, "strokeLinejoin": "round", children: [_jsx("path", { "d": "M-39 -3L-39 -52Q-38 -55 -34 -55L30 -55L40 -49V-3Q39 -1 36 -1H-36Z", "fill": paper, "strokeWidth": "2.6" }), _jsx("path", { "d": "M-38 -3L-38 -53L30 -54V-2Z", "fill": amber, "fillOpacity": ".55", "stroke": "none" }), _jsx("path", { "d": "M30 -55L40 -49V-3L30 -1Z", "strokeWidth": "1.65", "fill": ochre, "fillOpacity": ".36" }), _jsx("path", { "d": "M-36 -51Q-11 -52 26 -51", "stroke": "white", "strokeWidth": "2", "opacity": ".7" }), _jsxs("g", { "stroke": ochre, "opacity": ".68", "fill": "none", "strokeWidth": "1.25", children: [_jsx("path", { "d": "M-38 -43Q-20 -46 -13 -43T11 -43T29 -45M-22 -40Q-14 -41 -7 -39M-36 -17q7 0 12 3t15 1Q9 -16 14 -13T29 -12" }), _jsx("path", { "d": "M-37 -13q8 -1 14 4t17 1M9 -11q9 4 19 1M-35 -8l9 2M25 -42q-7 -1 -9 2" }), many(7, (i) => _jsx("path", { "key": i, "d": `M32 ${-40 + 5.7 * i}l6 -5` }))] }), _jsx("path", { "d": "M-37 -3H31", "stroke": ochre, "opacity": ".37", "strokeWidth": "3" }), _jsxs("g", { "stroke": "none", children: [_jsx("text", { "className": "dt2-lab-bare", "x": "-4", "y": "-21", "fill": ink, "style": { font: 'italic 600 24px Georgia, serif' }, "textAnchor": "middle", children: "m" }), _jsx("circle", { "cx": "34.5", "cy": "-31", "r": "2", "fill": ink }), _jsx("circle", { "cx": "34.5", "cy": "-14", "r": "2", "fill": ink })] })] });
}
function Wheel({ x, roll }: {
    x: number;
    roll: number;
}) {
    return _jsx("g", { "transform": `translate(${x} -11) rotate(${roll * 180 / (11 * Math.PI)})`, children: _jsxs(Skin, { "name": "physics/wheel", "x": -11, "y": -11, "w": 22, "h": 22, children: [_jsx("circle", { "r": "11", "fill": press }), _jsx("circle", { "r": "7.6", "fill": paper }), _jsx("path", { "d": "M0 -7V7M-6 -3.5L6 3.5M6 -3.5L-6 3.5", "stroke": muted, "strokeWidth": "1.5" }), _jsx("circle", { "r": "3.3", "fill": press }), _jsx("circle", { "r": "1.3", "fill": paper })] }) });
}
/** 小车保险杠的外缘离轮轴中点 43，碰撞位置按这个宽度算。 */
export const BUMPER = 43;
export function Cart({ x, y, color, name, roll, size = 1 }: {
    x: number;
    y: number;
    color: string;
    name: string;
    roll: number;
    size?: number;
}) {
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${size})`, children: [_jsx("ellipse", { "cy": "1", "rx": "40", "ry": "4", "fill": ink, "opacity": ".10" }), _jsxs(Skin, { "name": "physics/cart", "x": -43, "y": -50, "w": 86, "h": 34, children: [_jsx("path", { "d": "M-43 -23H43V-14H-43Z", "fill": press }), _jsx("path", { "d": "M-35 -20L-33 -46Q-33 -53 -27 -53L25 -53Q31 -54 32 -48L35 -20Z", "fill": paper, "stroke": press, "strokeWidth": "2.5" }), _jsx("path", { "d": "M-33 -21L-31 -47Q-31 -51 -27 -51H25Q30 -51 30 -46L33 -21Z", "fill": color, "opacity": ".26" }), _jsx("path", { "d": "M-28 -47Q-7 -49 26 -47", "stroke": paper, "strokeWidth": "3" }), _jsx("path", { "d": "M-33 -25H33", "stroke": color, "strokeWidth": "4" }), [-25, 25].map(dx => _jsxs("g", { "key": dx, children: [_jsx("circle", { "cx": dx, "cy": "-36", "r": "2.6", "fill": press }), _jsx("circle", { "cx": dx, "cy": "-36.5", "r": "1", "fill": paper })] }))] }), _jsx("path", { "d": "M-39 -19H39", "stroke": color, "strokeWidth": 2.6 }), _jsx("text", { "className": "dt2-lab-bare", "style": { fill: '#122f84', paintOrder: 'stroke', stroke: '#dce7ff', strokeWidth: 2.1 }, "textAnchor": "middle", "y": "-28", "fontWeight": "700", children: name }), _jsx(Wheel, { "x": -22, "roll": roll / size }), _jsx(Wheel, { "x": 22, "roll": roll / size })] });
}
/** 同一尺上分两段，整段长度固定。余下的能量恰好补足到总量。 */
export function Energy({ kinetic, total, collision, zh, compact, uid }: {
    kinetic: number;
    total: number;
    collision?: boolean;
    zh: boolean;
    compact?: boolean;
    uid: string;
}) {
    const w = compact ? 400 : 640, width = w - (compact ? 60 : 96);
    const other = collision ? warm : teal, x = Math.min(width, width * kinetic / total);
    const energy = `${zh ? '动能' : 'Kinetic energy'} ${num(kinetic)} J`;
    const lost = collision ? (zh ? '损失' : 'Lost') : (zh ? '势能' : 'Potential');
    const remainder = `${lost} ${num(Math.max(0, total - kinetic))} J`;
    return _jsxs("g", { "transform": `translate(${(w - width) / 2} ${compact ? 325 : 263})`, children: [_jsx("defs", { children: _jsx("pattern", { "id": `${uid}-pen`, "width": "7", "height": "7", "patternUnits": "userSpaceOnUse", children: _jsx("path", { "d": "M-2 2L2 -2M0 7L7 0M5 9L9 5", "stroke": other, "strokeWidth": "1.5", "opacity": ".76" }) }) }), _jsxs("text", { ...spot('mv-total', `${collision ? (zh ? '初动能' : 'Initial kinetic energy') : (zh ? '机械能' : 'Mechanical energy')} ${num(total)} J`), "x": width / 2, "y": "-15", "textAnchor": "middle", children: [collision ? (zh ? '初动能' : 'Initial KE') : (zh ? '机械能' : 'Energy'), "= ", num(total), "J"] }), _jsx("path", { "d": `M0 -5V-9H${width / 2 - 77} M${width / 2 + 77} -9H${width}V-5`, "stroke": muted, "fill": "none", "strokeWidth": "1.25" }), _jsx("rect", { ...(x > 0 ? spot('mv-kinetic', energy) : {}), "width": x, "height": "18", "fill": blue, "opacity": ".78" }), _jsx("rect", { ...(x < width ? spot('mv-remainder', remainder) : {}), "x": x, "width": width - x, "height": "18", "fill": other, "opacity": ".14" }), _jsx("rect", { "x": x, "width": width - x, "height": "18", "fill": `url(#${uid}-pen)` }), _jsx("rect", { "width": width, "height": "18", "rx": "1", "stroke": ink, "fill": "none", "strokeWidth": "1.65" }), _jsx("path", { "d": `M${x} -3v24`, "stroke": ink, "strokeWidth": "1.8" }), _jsxs("text", { ...spot('mv-kinetic-text', energy), "y": "46", "style": { fill: blue }, children: [zh ? '动能' : 'Kinetic', num(kinetic), "J"] }), _jsxs("text", { ...spot('mv-remainder-text', remainder), "x": width, "y": "46", "textAnchor": "end", "style": { fill: other }, children: [lost, num(Math.max(0, total - kinetic)), "J"] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */