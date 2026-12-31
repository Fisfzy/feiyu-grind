// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/cad-paper.tsx.
import { useState } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { blue, Drag, muted, paper } from "./paper.js";
export const navy = 'var(--lab-print)';
export function Stock({ uid }: {
    uid: string;
}) {
    return _jsxs("defs", { children: [_jsxs("linearGradient", { "id": uid + 'face', "x1": "0", "y1": "0", "x2": ".16", "y2": "1", children: [_jsx("stop", { "stopColor": "var(--lab-sky)", "stopOpacity": ".62" }), _jsx("stop", { "offset": ".48", "stopColor": "var(--lab-sky)", "stopOpacity": ".24" }), _jsx("stop", { "offset": "1", "stopColor": blue, "stopOpacity": ".14" })] }), _jsx("pattern", { "id": uid + 'cut', "width": "8", "height": "8", "patternUnits": "userSpaceOnUse", children: _jsx("path", { "d": "M-1 1L1 -1M0 8L8 0M7 9L9 7", "stroke": navy, "opacity": ".46", "strokeWidth": "1.2" }) })] });
}
export function Face({ uid, x, y, w, h }: {
    uid: string;
    x: number;
    y: number;
    w: number;
    h: number;
}) {
    return _jsxs("g", { children: [_jsx("rect", { "x": x, "y": y, "width": w, "height": h, "fill": paper }), _jsx("rect", { "x": x, "y": y, "width": w, "height": h, "fill": `url(#${uid}face)`, "stroke": navy, "strokeWidth": 1.7 }), _jsx("path", { "d": `M${x + 1.5} ${y + h - 2}h${w - 3}`, "stroke": navy, "opacity": ".14", "strokeWidth": 2 })] });
}
export function Bore({ x, y, r, tone = navy }: {
    x: number;
    y: number;
    r: number;
    tone?: string;
}) {
    return _jsxs("g", { children: [_jsx("circle", { "cx": x, "cy": y, "r": r, "fill": paper, "strokeWidth": 2, "stroke": tone }), _jsx("path", { "d": `M${x - r + 1} ${y}a${r - 1} ${r - 1} 0 0 1 ${2 * r - 2} 0`, "fill": "none", "stroke": tone, "opacity": ".22", "strokeWidth": 2 }), _jsx("path", { "d": `M${x - r - 3} ${y}h${2 * r + 6}M${x} ${y - r - 3}v${2 * r + 6}`, "fill": "none", "stroke": tone, "strokeWidth": 1.2 })] });
}
/** Dimension between witness lines. Small distances keep the exact endpoints. */
export function Span({ x, y, len, tone = muted, vertical = false }: {
    x: number;
    y: number;
    len: number;
    tone?: string;
    vertical?: boolean;
}) {
    const a = Math.min(7, len * .32);
    return _jsxs("g", { "transform": `translate(${x} ${y}) rotate(${vertical ? 90 : 0})`, "fill": tone, children: [_jsx("path", { "d": `M0 -5V5M0 0H${len}M${len} -5V5`, "stroke": tone, "strokeWidth": 1.4 }), a > 1 && _jsx("path", { "d": `M0 0l${a} -3v6zM${len} 0l${-a} -3v6z` })] });
}
export function Grip({ x, y, tone = blue, vertical = false }: {
    x: number;
    y: number;
    tone?: string;
    vertical?: boolean;
}) {
    return _jsxs("g", { "transform": `translate(${x} ${y}) rotate(${vertical ? 90 : 0})`, children: [_jsx("circle", { "r": 17, "fill": paper, "stroke": tone, "strokeWidth": 2 }), _jsx("path", { "d": "M-10 0H10M-5 -5L-10 0L-5 5M5 -5L10 0L5 5", "fill": "none", "stroke": tone, "strokeWidth": 2 })] });
}
/** The whole edge is touchable. Keep the focus ring on the handle, off the dimensions. */
export function EdgeControl({ x, y, reach, vertical = false, centered = false, trying, control, label, read }: {
    x: number;
    y: number;
    reach: number;
    vertical?: boolean;
    centered?: boolean;
    trying: boolean;
    control: string;
    label: string;
    read: (v: number) => number;
}) {
    const [focused, focus] = useState(false);
    const offset = centered ? 0 : 19, hit = centered ? 0 : 9;
    const tx = x + (vertical ? 0 : offset), ty = y + (vertical ? offset : 0);
    return _jsxs("g", { children: [(trying || focused) && _jsx(_Fragment, { children: [!centered && _jsx("path", { "d": `M${x} ${y}L${tx} ${ty}`, "stroke": blue, "strokeWidth": 1.5 }), _jsx(Grip, { "x": tx, "y": ty, "vertical": vertical }), focused && _jsx("circle", { "cx": tx, "cy": ty, "r": 21, "stroke": blue, "strokeWidth": 1.8, "strokeDasharray": "3 4", "fill": "none" })] }), _jsx("g", { "opacity": "0", "onFocus": () => focus(true), "onBlur": () => focus(false), "transform": `translate(${x} ${y}) scale(${vertical ? reach / 29 : 1} ${vertical ? 1 : reach / 29})`, children: _jsx(Drag, { "control": control, "at": "end", "fixed": true, "cx": vertical ? 0 : hit, "cy": vertical ? hit : 0, "r": 29, "label": label, "value": (px, py) => read((vertical ? y + py : x + px) - hit) }) })] });
}
