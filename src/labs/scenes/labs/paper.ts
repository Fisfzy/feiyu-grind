// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/paper.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { tex } from "../../native/shims.js";
import { PlaceOnAxis,Position } from "../../native/shims.js";
import { spot } from "../../native/shims.js";
import type { ReactNode } from "../../runtime/index.js";
import { useContext } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
export { PlaceOnAxis,Position, spot };
export type { SceneProps } from "../../../core/model/lecture/physics/types.js";
export { waitingForMark } from "../../native/shims.js";
export { Skin } from "../../native/shims.js";
export { Drag } from "../physics/drag.js";
export { Arrow } from "../physics/marks.js";
export const ink = 'var(--lab-ink)', muted = 'var(--lab-muted)', faint = 'var(--lab-line)', paper = 'var(--lab-paper)';
export const blue = 'var(--lab-blue)', warm = 'var(--lab-warm)', teal = 'var(--lab-accent)', amber = 'var(--lab-amber)';
export const seq = (length: number) => Array.from({ length }, (_, j) => j);
export const poly = (n: number, xy: (f: number) => [
    number,
    number
]) => seq(n + 1).map(i => xy(i / n).join(',')).join(' ');
export const useMark = () => useContext(Position);
export function MathLine({ x, y, w, h = 42, math, size = 18 }: {
    x: number;
    y: number;
    w: number;
    h?: number;
    math: string;
    size?: number;
}) {
    return _jsx("foreignObject", { "x": x - w / 2, "y": y - h / 2, "width": w, "height": h, "pointerEvents": "none", ...spot('lab-math-' + x + '-' + y, math), children: _jsx("div", { "style": { display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: ink, fontSize: size }, "dangerouslySetInnerHTML": { __html: tex(math) } }) });
}
export function Tag({ x, y, children, color = ink, size = 18, anchor = 'middle', strong, detail, id, word }: {
    x: number;
    y: number;
    children: ReactNode;
    color?: string;
    size?: number;
    anchor?: 'start' | 'middle' | 'end';
    strong?: boolean;
    detail?: boolean;
    id?: string;
    word?: string;
}) {
    return _jsx("text", { "className": color === paper ? 'dt2-lab-bare' : undefined, "x": x, "y": y, "textAnchor": anchor, "fontSize": size, "fontWeight": strong ? 620 : 450, "fill": color, "data-detail": detail ? '' : undefined, ...(id && word ? spot(id, word) : {}), children: children });
}
export function Pin({ x, y, id, word, color = blue, r = 6, outline = false }: {
    x: number;
    y: number;
    id: string;
    word: string;
    color?: string;
    r?: number;
    outline?: boolean;
}) {
    return _jsxs("g", { ...spot(id, word), children: [_jsx("circle", { "cx": x, "cy": y, "r": r, "fill": outline ? paper : color, "stroke": outline ? color : paper, "strokeWidth": outline ? 3 : 2 }), _jsx("circle", { "cx": x, "cy": y, "r": Math.max(11, r), "fill": "transparent", "pointerEvents": "none" })] });
}
export function Guide({ x, y, u, v, color = muted, dash = true, width = 1.5 }: {
    x: number;
    y: number;
    u: number;
    v: number;
    color?: string;
    dash?: boolean;
    width?: number;
}) {
    return _jsx("path", { "d": `M${x} ${y}L${u} ${v}`, "stroke": color, "strokeDasharray": dash ? '5 5' : undefined, "fill": "none", "strokeWidth": width });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */