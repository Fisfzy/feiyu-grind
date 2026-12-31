// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/waves-art.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { digits } from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
/** 数值线严格走模型坐标，手画的笔触只落在引线、尺子和实体上。 */
export const ink = 'var(--lab-ink)', guide = 'var(--lab-line)', paper = 'var(--lab-paper)', muted = 'var(--lab-muted)';
export const teal = 'var(--lab-accent)', blue = 'var(--lab-blue)', warm = 'var(--lab-warm)';
export const amber = 'var(--lab-amber)', ochre = 'var(--lab-ochre)', wash = 'var(--lab-wash)';
export const rounded = (value: number, places = 2) => Math.abs(value) < 1e-12 ? 0 : Math.abs(value) < 10 ** -places ? Number(value.toPrecision(3)) : Number(value.toFixed(places));
export const steps = (n: number) => Array.from({ length: n }, (_, i) => i);
export const point = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
export const curve = (left: number, width: number, fn: (ratio: number) => number, n = 192) => steps(n + 1).map((i) => (i ? 'L' : 'M') + point(left + i * width / n, fn(i / n))).join(' ');
export function Stroke({ x, y, w }: {
    x: number;
    y: number;
    w: number;
}) {
    return _jsx("path", { "d": `M${x - w / 2} ${y - 4} q${w / 2} -1 ${w} -2 l-2 9 q-${w / 2} -1 -${w - 1} 1Z`, "fill": amber, "opacity": 0.78 });
}
/** 纸面法向：点代表箭头，叉代表箭尾。 */
export function FieldSign({ x, y, outward, radius = 8 }: {
    x: number;
    y: number;
    outward: boolean;
    radius?: number;
}) {
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${radius / 8})`, "stroke": "currentColor", "strokeWidth": 1.6, "fill": "none", children: [_jsx("path", { "d": "M.6 -8C-10 -8.6 -11 7 -.8 8C10 9 11 -7 1 -8" }), outward ? _jsx("circle", { "r": 1.5, "fill": "currentColor" }) : _jsx("path", { "d": "M-4 -4L4 4M-4 4L4 -4" })] });
}
export function Scale({ x, y, length, span, every = 1, unit = 'm', mark, offset = 0 }: {
    x: number;
    y: number;
    length: number;
    span: number;
    every?: number;
    unit?: string;
    mark?: number;
    offset?: number;
}) {
    const n = Math.round(span / every);
    return _jsxs("g", { "transform": `translate(${x} ${y})`, children: [_jsx("path", { "d": `M0 .6 Q${length / 2} -.7 ${length} 0`, "fill": "none", "stroke": muted, "strokeWidth": 1.5 }), steps(4 * n + 1).map((i) => {
                const value = offset + i * every / 4;
                const active = mark !== undefined && Math.abs(value - mark) < every / 1000;
                const label = digits(value, 5);
                return _jsxs("g", { "key": i, "transform": `translate(${i * length / (4 * n)} 0)`, children: [_jsx("path", { "d": i % 4 ? 'M0 -3v3' : 'M0 -8v10', "stroke": active ? warm : muted, "strokeWidth": i % 4 ? 1 : 1.8 }), active && _jsx(Stroke, { "x": 0, "y": 23, "w": 40 }), i % 4 === 0 && _jsxs("text", { "x": 0, "y": 24, "fill": active ? warm : muted, "fontWeight": active ? 700 : 400, "textAnchor": label.length <= 4 ? 'middle' : i === 0 ? 'start' : i === 4 * n ? 'end' : 'middle', "className": active ? 'dt2-lab-bare' : undefined, children: [label, ' ', unit] })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */