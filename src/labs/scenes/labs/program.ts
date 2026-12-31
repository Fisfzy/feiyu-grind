// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/program.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { costAt } from "../../../core/model/lecture/labs/program.js";
import { digits, niceTop } from "../../../core/model/lecture/physics/controls.js";
import type { ComponentType } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { line, navy, tint } from "./c01-ink.js";
import { Environments,Names } from "./c01-names.js";
import { Roads } from "./c01-roads.js";
import { blue, Drag, Guide, MathLine, muted, paper, type SceneProps,spot, Tag, warm } from "./paper.js";
import { Label, Tap } from "./step-paper.js";
function Costs({ p, t, compact, zh, counterpart }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, a = costAt(p, t);
    const b = counterpart ? costAt(counterpart, t) : undefined;
    const n = p.n!, c = p.factor!, max = Math.max(n, counterpart?.n ?? 0);
    const top = niceTop(max * Math.max(max, c, counterpart?.factor ?? 0));
    const full = Math.max(a.linear, a.square, b?.linear ?? 0, b?.square ?? 0);
    const l = compact ? 65 : 86, r = w - 30, base = h - (compact ? 155 : 140), axis = 58;
    const X = (i: number) => l + (r - l) * i / max, Y = (v: number) => base - (base - axis) * v / top;
    const tie = c <= n, delta = Math.abs(a.linear - a.square);
    const explain = !a.n ? (zh ? '从 0 项开始' : 'Start with zero items') :
        !delta ? (zh ? '两种操作次数相同' : 'Equal counts') : a.linear < a.square ?
            (zh ? '线性少做 ' + delta + ' 次' : 'Linear saves ' + delta) :
            (zh ? '平方少做 ' + delta + ' 次' : 'Quadratic saves ' + delta);
    const cross = (zh ? '正数交点 ' : 'Tie at ') + 'n = ' + c + (!tie ? (zh ? ' · 图外' : ' · off scale') : '');
    const width = w * .53, barLeft = w * .425, cursor = X(a.n);
    const curve = (from: number, to: number) => {
        const half = X((from + to) / 2), control = Y(from * to);
        return `M${X(from)} ${Y(from * from)} Q${half} ${control} ${X(to)} ${Y(to * to)}`;
    };
    // 二次 Bézier 精确经过平方曲线。直线和抛物线之间的色带以交点为界。
    function shade(lo: number, hi: number, tone: string) {
        if (hi <= lo)
            return null;
        return _jsx("path", { "d": curve(lo, hi) + `L${X(hi)} ${Y(hi * c)}L${X(lo)} ${Y(lo * c)}Z`, "fill": tint(tone, 14) });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .20, "y": 22, "width": w * .37, "size": 20, "strong": true, "text": 'n = ' + a.n, "id": "n", "tone": navy }), _jsx(Label, { "x": w * .69, "y": 22, "width": w * .56, "size": 17, "strong": true, "text": explain, "tone": !delta ? navy : a.linear < a.square ? blue : warm, "id": "gap" }), shade(0, Math.min(c, n), warm), shade(c, n, blue), _jsx(Guide, { "x": l, "y": axis, "u": l, "v": base, "dash": false }), _jsx(Guide, { "x": l, "y": base, "u": r + 14, "v": base, "dash": false }), [top / 2, top].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": l, "y": Y(v), "u": r, "v": Y(v), "color": line }), _jsx(Label, { "x": l / 2, "y": Y(v) + 5, "width": l - 8, "text": digits(v, 4), "size": 15, "tone": muted })] })), _jsx(Tag, { "x": l - 12, "y": base + 5, "anchor": "end", "size": 16, "color": muted, children: "0" }), _jsx(Tag, { "x": l, "y": axis - 14, "anchor": "start", "size": 15, "color": muted, children: zh ? '操作次数' : 'Operations' }), _jsx(Tag, { "x": r + 10, "y": base + 24, "anchor": "end", "size": 16, "color": muted, children: max }), _jsx(Tag, { "x": l, "y": base + 24, "anchor": "start", "size": 15, "color": muted, children: zh ? '输入 n' : 'Input n' }), _jsx(Guide, { "x": l, "y": base, "u": X(n), "v": Y(n * c), "width": 3, "dash": false, "color": blue }), _jsx("path", { "d": curve(0, n), "fill": "none", "stroke": warm, "strokeWidth": 3, "strokeDasharray": "8 5" }), tie && _jsxs("g", { ...spot('tie', 'n = ' + c), children: [_jsx(Guide, { "x": X(c), "y": Y(c * c), "u": X(c), "v": base, "width": 1.8, "color": navy }), _jsx("circle", { "cx": X(c), "cy": Y(c * c), "r": 7, "stroke": navy, "strokeWidth": 2, "fill": paper })] }), _jsx(Guide, { "x": cursor, "y": axis, "u": cursor, "v": base, "color": line, "width": 2 }), _jsx(Guide, { "x": cursor, "y": Y(a.linear), "u": cursor, "v": Y(a.square), "color": navy, "width": 4, "dash": false }), _jsx("circle", { "cx": cursor, "cy": Y(a.linear), "r": 7, "fill": paper, "stroke": blue, "strokeWidth": 3, ...spot('linear', 'n = ' + a.n + ' · ' + a.linear) }), _jsx("rect", { "x": cursor - 4.5, "y": Y(a.square) - 4.5, "width": 9, "height": 9, "fill": warm, ...spot('square', 'n = ' + a.n + ' · ' + a.square) }), _jsx("path", { "d": `M${cursor} ${base}l-7 11h14z`, "fill": navy }), _jsx(Label, { "x": w * .53, "y": base + 24, "text": cross, "width": w * .40, "size": 16, "tone": navy, "strong": true }), tie && _jsx(Tap, { "x": w * .53, "y": base + 22, "w": w * .34, "h": 29, "control": "time", "value": 6 * c / n, "label": cross }), _jsx(Drag, { "cx": cursor, "cy": base, "r": 20, "control": "time", "value": x => 6 * Math.round(n * (x - l) / (X(n) - l)) / n, "label": zh ? '拖动输入规模' : 'Change input size' }), [a.linear, a.square].map((value, i) => {
                const yy = h - 71 + i * 32, tone = i ? warm : blue;
                const math = (i ? 'n^2' : c + 'n') + '=' + value;
                return _jsxs("g", { "key": i, children: [_jsx(MathLine, { "x": w * .215, "y": yy, "w": w * .405, "h": 29, "math": math, "size": Math.min(16, w * .38 / Math.max(1, math.length * .68)) }), _jsx("rect", { "x": barLeft, "y": yy - 8, "width": width, "height": 16, "rx": 3, "fill": tint(tone, 9) }), _jsx("rect", { "x": barLeft, "y": yy - 8, "width": width * value / (full || 1), "height": 16, "rx": 2, "fill": tone }), i ? _jsx("rect", { "x": barLeft - 8, "y": yy - 4, "width": 8, "height": 8, "fill": warm }) : _jsx("circle", { "cx": barLeft - 4, "cy": yy, "r": 4, "fill": paper, "stroke": blue, "strokeWidth": 2 })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 9, "width": w - 20, "size": 15, "tone": muted, "text": full ? (zh ? '下方同一把尺，满格为 ' + full + ' 次' : 'Both bars · full scale ' + full + ' operations') :
                    (zh ? '向右拖三角，改变输入规模' : 'Drag the triangle to change input size') })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    dijkstra: Roads, spanning: Roads, growthrate: Costs, binding: Names, closure: Environments,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */