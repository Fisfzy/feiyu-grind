// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/paper.tsx.
import type { SceneProps } from '../../../core/model/lecture/physics/types.js';
import { namesOnFigure } from '../../../core/model/lecture/quantity-names.js';
import { Label as Lowered } from '../../native/label.js';
import { tex } from '../../native/shims.js';
import { PlaceOnAxis,Position } from '../../native/shims.js';
import { spot } from '../../native/shims.js';
import type { ComponentType, ReactNode } from '../../runtime/index.js';
import { createContext, useContext } from '../../runtime/index.js';
import { jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
export { PlaceOnAxis,Position, spot };
export type { SceneProps } from '../../../core/model/lecture/physics/types.js';
export { waitingForMark } from '../../native/shims.js';
export { Skin } from '../../native/shims.js';
export { Drag } from '../physics/drag.js';
export { Arrow } from '../physics/marks.js';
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
    return _jsx("foreignObject", { x: x - w / 2, y: y - h / 2, width: w, height: h, pointerEvents: "none", ...spot('lab-math-' + x + '-' + y, math), children: _jsx("div", { style: { display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: ink, fontSize: size }, dangerouslySetInnerHTML: { __html: tex(math) } }) });
}
/** 晶体管这些图里，VCC、IC、RE 的下标都放低。别的图里 IC、RC 可能是别的意思，只认 VCC 这种不会混的。 */
export const CircuitNames = createContext(false);
export const circuitry = (View: ComponentType<SceneProps>): ComponentType<SceneProps> => props => _jsx(CircuitNames.Provider, { value: true, children: _jsx(View, { ...props }) });
const written = (children: ReactNode, circuit: boolean): ReactNode => {
    const parts = [children].flat(Infinity).filter(part => part != null && typeof part !== 'boolean');
    if (!parts.length || !parts.every(one => typeof one === 'string' || typeof one === 'number'))
        return children;
    const text = parts.join(''), lowered = namesOnFigure(text, circuit);
    return lowered === text ? children : _jsx(Lowered, { text: lowered });
};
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
    return _jsx("text", { className: color === paper ? 'dt2-lab-bare' : undefined, x: x, y: y, textAnchor: anchor, fontSize: size, fontWeight: strong ? 620 : 450, fill: color, "data-detail": detail ? '' : undefined, ...(id && word ? spot(id, word) : {}), children: written(children, useContext(CircuitNames)) });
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
    return _jsxs("g", { ...spot(id, word), children: [_jsx("circle", { cx: x, cy: y, r: r, fill: outline ? paper : color, stroke: outline ? color : paper, strokeWidth: outline ? 3 : 2 }), _jsx("circle", { cx: x, cy: y, r: Math.max(11, r), fill: "transparent", pointerEvents: "none" })] });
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
    return _jsx("path", { d: `M${x} ${y}L${u} ${v}`, stroke: color, strokeDasharray: dash ? '5 5' : undefined, fill: "none", strokeWidth: width });
}
