// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-ink.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { blue, ink, muted, paper, spot } from "./paper.js";
import { extent } from "./step-paper.js";
export const navy = 'var(--lab-print)';
export const honey = 'var(--lab-ochre)';
export const line = 'color-mix(in srgb, var(--lab-print) 38%, var(--lab-paper))';
export const tint = (tone: string, percent: number) => `color-mix(in srgb, ${tone} ${percent}%, var(--lab-paper))`;
/** 箭头的尖端落在给定位置。弯线末段按切线定向。 */
export function Pointer({ x, y, u, v, cx = (x + u) / 2, cy = (y + v) / 2, tone = blue, width = 2.7, head = 8, dash = false }: {
    x: number;
    y: number;
    u: number;
    v: number;
    cx?: number;
    cy?: number;
    tone?: string;
    width?: number;
    head?: number;
    dash?: boolean;
}) {
    const angle = Math.atan2(v - cy, u - cx);
    return _jsxs("g", { children: [_jsx("path", { "d": `M${x} ${y}Q${cx} ${cy} ${u - head * .65 * Math.cos(angle)} ${v - head * .65 * Math.sin(angle)}`, "stroke": tone, "strokeWidth": width, "fill": "none", "strokeDasharray": dash ? '4 5' : undefined }), _jsx("path", { "d": `M0 0 L-${head * 1.25} ${head * .6}l${head * .23} -${head * .60}l-${head * .23} -${head * .6}Z`, "transform": `translate(${u} ${v}) rotate(${angle * 180 / Math.PI})`, "fill": tone })] });
}
export function Swash({ x, y, w, h = 10, tone = 'var(--lab-amber)' }: {
    x: number;
    y: number;
    w: number;
    h?: number;
    tone?: string;
}) {
    return _jsx("path", { "d": `M${x - w / 2} ${y}l${w} -1 -3 ${h} -${w - 4} 1 -4 -1z`, "fill": tone });
}
/** 暗色也用实色纸底，保证穿过节点的连线不会透到文字上。 */
export function Keycap({ x, y, w = 42, h = 38, value, id, word, size = 20, tone = blue, round = false, kind = 'plain' }: {
    x: number;
    y: number;
    w?: number;
    h?: number;
    value: string | number;
    id?: string;
    word?: string;
    size?: number;
    tone?: string;
    round?: boolean;
    kind?: 'plain' | 'ghost' | 'solid' | 'gold' | 'tint';
}) {
    const ghost = kind === 'ghost', solid = kind === 'solid', gold = kind === 'gold', lit = kind !== 'plain' && !ghost;
    const stroke = gold ? navy : lit ? tone : line;
    const fg = solid ? paper : gold ? '#10295e' : ghost ? muted : lit ? tone : ink;
    const px = Math.min(size, (w - 6) / Math.max(1, extent(String(value))));
    const rx = round ? h / 2 : Math.min(6, h / 4);
    return _jsxs("g", { "transform": `translate(${x} ${y})`, ...(id ? spot(id, word ?? String(value)) : {}), children: [lit && _jsx("rect", { "x": -w / 2, "y": -h / 2 + 2.5, "width": w, "height": h, "rx": rx, "fill": stroke, "opacity": .2 }), _jsx("rect", { "x": -w / 2, "y": -h / 2, "width": w, "height": h, "rx": rx, "fill": solid ? tone : gold ? honey : kind === 'tint' ? tint(tone, 11) : paper, "stroke": stroke, "strokeWidth": lit ? 2.3 : 1.5, "strokeDasharray": ghost ? '4 4' : undefined }), gold && _jsx("rect", { "x": -w / 2, "y": -h / 2, "width": w, "height": h, "rx": rx, "fill": "var(--lab-amber)" }), lit && h > 23 && _jsx("path", { "stroke": solid ? paper : stroke, "d": `M${-w * .28} ${h * .36}h${w * .56}`, "strokeDasharray": "0.4 3.1", "opacity": .46, "strokeWidth": 1.4 }), _jsx("text", { "textAnchor": "middle", "fontSize": px, "fontWeight": lit ? 690 : 530, "y": px * .34, "fill": fg, "className": "dt2-lab-bare", children: value })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */