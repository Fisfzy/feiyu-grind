// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/silicon-paper.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type {ReactNode} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {navy,sky,Wire} from "./devices-paper.js";
import {paper} from "./paper.js";
// 用同一墨色的排线区分材料。每个实验和对比列都有自己的图案 ID。
export function Grain({ id, tone = navy, pitch = 7, tilt = 34 }: {
    id: string;
    tone?: string;
    pitch?: number;
    tilt?: number;
}) {
    return _jsx("defs", { children: _jsx("pattern", { "id": id, "width": pitch, "height": pitch, "patternUnits": "userSpaceOnUse", "patternTransform": `rotate(${tilt})`, children: _jsx("path", { "d": `M0 0V${pitch}`, "stroke": tone, "opacity": .31, "strokeWidth": 1.25 }) }) });
}
export function Wafer({ uid, x, y, w, h, children, depth = 8 }: {
    uid: string;
    x: number;
    y: number;
    w: number;
    h: number;
    depth?: number;
    children?: ReactNode;
}) {
    const base = uid + '-base', side = uid + '-edge', r = x + w, b = y + h, d = depth;
    return _jsxs("g", { children: [_jsx("defs", { children: _jsxs("linearGradient", { "id": base, "x1": ".1", "y1": "0", "x2": ".9", "y2": "1", children: [_jsx("stop", { "offset": "0", "stopColor": paper }), _jsx("stop", { "offset": ".53", "stopColor": sky, "stopOpacity": .33 }), _jsx("stop", { "offset": "1", "stopColor": sky, "stopOpacity": .69 })] }) }), _jsx(Grain, { "id": side, "pitch": 4.5 }), _jsx("path", { "d": `M${x} ${b}l${d} ${d}H${r + d}V${y + d}l${-d} ${-d}V${b}Z`, "stroke": navy, "strokeWidth": 1.35, "fill": sky }), _jsx("path", { "d": `M${x} ${b}l${d} ${d}H${r + d}V${y + d}l${-d} ${-d}V${b}Z`, "fill": `url(#${side})` }), _jsx(Wire, { "d": `M${r} ${b}l${d} ${d}`, "width": 1.3 }), _jsx("rect", { "x": x, "y": y, "width": w, "height": h, "fill": `url(#${base})`, "stroke": navy, "strokeWidth": 1.6 }), children] });
}
export function DotCharge({ x, y, r = 7, tone, positive = false, open = false }: {
    x: number;
    y: number;
    r?: number;
    tone: string;
    positive?: boolean;
    open?: boolean;
}) {
    return _jsxs("g", { "transform": `translate(${x} ${y})`, children: [_jsx("circle", { "r": r, "fill": open ? paper : tone, "stroke": tone, "strokeWidth": 1.7 }), _jsx("path", { "d": `M${-r * .52} 0H${r * .52}` + (positive ? `M0 ${-r * .52}V${r * .52}` : ''), "stroke": open ? tone : paper, "strokeWidth": 1.9, "strokeLinecap": "round" })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */