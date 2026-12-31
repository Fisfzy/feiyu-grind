// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/quantum-mark.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Guide,muted,PlaceOnAxis,spot,Tag,useMark,warm} from "./paper.js";
export function ProbabilityLine({ w, y, answer }: {
    w: number;
    y: number;
    answer?: number | undefined;
}) {
    const mark = useMark(), pred = mark?.value ?? 0, X = (v: number) => 34 + v * (w - 68) / 100;
    return _jsxs("g", { children: [_jsx(Guide, { "x": X(0), "y": y, "u": X(100), "v": y, "color": muted, "dash": false }), [0, 25, 50, 75, 100].map(v => _jsxs(Tag, { "x": X(v), "y": y + 21, "key": v, "size": 16, "color": muted, children: [v, "%"] })), mark && (mark.set || mark.value !== undefined) && _jsx("circle", { "data-mark": "", "cx": X(pred), "cy": y, "r": 12, "fill": "none", "stroke": warm, "strokeDasharray": "5 3", "strokeWidth": 2.6, ...spot('guess', mark.describe(pred)) }), answer !== undefined && _jsx("path", { "data-answer": "", "fill": blue, "d": `M${X(answer)} ${y - 9}l9 9-9 9-9-9Z` }), _jsx(PlaceOnAxis, { "x": 22, "y": y - 22, "width": w - 44, "height": 51, "zero": 34, "unit": (w - 68) / 100 })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */