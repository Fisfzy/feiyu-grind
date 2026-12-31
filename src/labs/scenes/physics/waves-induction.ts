// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/waves-induction.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { digits, niceTop } from "../../../core/model/lecture/physics/controls.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { induction, inductionDuration } from "../../../core/model/lecture/physics/waves.js";
import { spot } from "../../native/shims.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Drag } from "./drag.js";
import { blue, FieldSign, guide, ink, muted, ochre, paper, point, rounded, steps, Stroke, warm, wash } from "./waves-art.js";
/** 一匝导线，下方串接电阻。正电流沿逆时针方向走，最高点的箭头向左。 */
function Loop({ field, current, zh, flow }: {
    field: number;
    current: number;
    zh: boolean;
    flow: string;
}) {
    const wire = 'M-24 81 C-62 70 -85 39 -84 -1 C-83 -50 -47 -85 0 -84 C48 -83 84 -47 84 0 Q85 59 24 81';
    return _jsxs("g", { children: [_jsx("path", { "d": wire, "fill": "none", "stroke": ink, "opacity": 0.12, "strokeWidth": 14, "transform": "translate(1 4)" }), _jsx("path", { ...spot('lab-loop', zh ? '单匝闭合线圈，面积 100 cm²' : 'Single closed loop, area 100 cm²', 'line'), "d": wire, "fill": blue, "fillOpacity": 0.001 * Math.abs(field), "stroke": "var(--lab-print)", "strokeWidth": 11 }), _jsx("path", { "d": wire, "fill": "none", "stroke": ochre, "strokeWidth": 7.5 }), _jsx("path", { "d": wire, "fill": "none", "stroke": paper, "strokeWidth": 2.8, "opacity": 0.65, "transform": "translate(-1 -1)" }), _jsxs("g", { ...spot('lab-resistor', `${zh ? '电阻' : 'Resistor'} 10 Ω`), "transform": "translate(0 81)", "stroke": ink, "strokeWidth": 2, children: [_jsx("path", { "d": "M-26 -7 Q-26 -10 -21 -10 H23Q26 -10 26 -6V7 Q26 10 23 10H-22Q-26 10 -26 7Z", "fill": wash }), _jsx("path", { "d": "M-20 0H-16L-12 -5 -6 5 0 -5 6 5 12 -5 16 0H20", "fill": "none" })] }), field !== 0 && _jsx("g", { "color": blue, "opacity": 0.38 + Math.abs(field) * 0.0062, children: steps(9).map((i) => _jsx("g", { "key": i, ...spot(`lab-B-${i}`, `B = ${rounded(field, 3)} mT`, 'weak'), children: _jsx(FieldSign, { "x": (i % 3 - 1) * 39, "y": (Math.floor(i / 3) - 1) * 39, "outward": field > 0, "radius": 10 }) })) }), current !== 0 && [0, 90, 270].map((angle) => _jsx("g", { "key": angle, ...spot(`lab-current-${angle}`, flow), "transform": `rotate(${angle}) translate(0 -84)`, children: _jsx("path", { "d": "M-14 0L11 -11L8 0L11 11Z", "fill": warm, "stroke": paper, "strokeWidth": 1.8, "transform": current < 0 ? 'rotate(180)' : undefined }) }))] });
}
export function Induction({ p, t, zh, compact }: SceneProps) {
    const now = induction(p, t);
    const end = inductionDuration(p);
    const field = now.field === 0 ? 'B = 0' : now.field > 0 ? (zh ? '⊙ B 向外' : '⊙ B out of page') : (zh ? '⊗ B 向里' : '⊗ B into page');
    const flow = now.current > 0 ? (zh ? '逆时针' : 'Counterclockwise') : now.current < 0 ? (zh ? '顺时针' : 'Clockwise') : (zh ? '无电流' : 'No current');
    const currentName = `${flow} · I = ${rounded(now.current, 4)} mA`;
    const samples = steps(129).map((i) => induction(p, end * i / 128));
    const rows = [
        { key: 'flux', label: 'Φ / mWb', y: compact ? 219 : 86, max: niceTop(Math.abs(p.field!) * .01), color: blue },
        { key: 'emf', label: 'ε / mV', y: compact ? 318 : 222, max: niceTop(Math.abs(p.field! * p.frequency!) * Math.PI * .02), color: warm },
    ] as const;
    const left = compact ? 111 : 358, length = compact ? 257 : 248;
    const x = (ratio: number) => left + length * ratio;
    const at = x(t / end);
    const label = compact ? 279 : 142;
    const height = compact ? 34 : 42;
    return _jsxs("g", { children: [_jsx("g", { "transform": compact ? 'translate(96 85) scale(.78)' : 'translate(142 136)', children: _jsx(Loop, { "flow": currentName, "zh": zh, "field": now.field, "current": now.current }) }), _jsx("text", { ...spot('lab-B', `${field} · ${rounded(now.field, 3)} mT`), "x": label, "y": compact ? 36 : 28, "textAnchor": "middle", "fill": blue, "fontWeight": 600, children: field }), now.current !== 0 && _jsx(Stroke, { "x": label, "y": compact ? 68 : 255, "w": zh ? 81 : 154 }), _jsx("text", { ...spot('lab-current', currentName), "x": label, "y": compact ? 72 : 259, "className": "dt2-lab-bare", "textAnchor": "middle", "fontWeight": 600, "fill": ink, children: flow }), _jsx("text", { "data-detail": "", "x": compact ? label : 83, "y": compact ? 112 : 298, "textAnchor": "middle", "fill": muted, children: "S = 100 cm\u00B2" }), _jsx("text", { "data-detail": "", "x": compact ? label : 219, "y": compact ? 142 : 298, "textAnchor": "middle", "fill": muted, children: "R = 10 \u03A9" }), rows.map(({ key, label: title, y, max, color }) => {
                const name = key === 'flux' ? (zh ? '磁通量 Φ' : 'Magnetic flux Φ') : (zh ? '感应电动势 ε' : 'Induced EMF ε');
                const readout = `t = ${digits(t, 5)} s, ${name} = ${rounded(now[key], 3)} ${key === 'flux' ? 'mWb' : 'mV'}`;
                const ordinate = (value: number) => y - height * value / max;
                const path = samples.map((s, i) => (i ? 'L' : 'M') + point(x(i / 128), ordinate(s[key]))).join('');
                return _jsxs("g", { "key": key, children: [_jsx("text", { "x": compact ? 15 : left, "y": compact ? y + 6 : y - 60, "fill": color, "fontWeight": 600, children: title }), [-max, 0, max].map((value) => _jsxs("g", { "key": value, children: [_jsx("line", { "x1": left, "x2": x(1), "y1": ordinate(value), "y2": ordinate(value), "stroke": value ? guide : muted, "strokeWidth": value ? 1 : 1.4 }), (!compact || value !== 0) && _jsx("text", { "x": left - 12, "y": ordinate(value) + 6, "fill": muted, "textAnchor": "end", children: digits(value) })] })), [0, 0.25, 0.5, 0.75, 1].map((k) => _jsx("line", { "key": k, "x1": x(k), "x2": x(k), "y1": y - height, "y2": y + height, "stroke": guide })), _jsx("path", { ...spot(`lab-${key}-curve`, name, 'line'), "d": path, "stroke": color, "strokeWidth": 3.3, "fill": "none" }), _jsx("line", { "x1": at, "x2": at, "y1": y - height - 4, "y2": y + height + 4, "stroke": muted, "strokeWidth": 1.6, "strokeDasharray": "4 4" }), _jsx("circle", { ...spot(`lab-${key}`, readout), "cx": at, "cy": ordinate(now[key]), "r": 7, "fill": color, "stroke": paper, "strokeWidth": 2 }), _jsx(Drag, { "cx": at, "cy": ordinate(now[key]), "r": 22, "control": "time", "value": (px) => end * (px - left) / length })] });
            }), [0, 0.5, 1].map((k) => _jsxs("text", { "key": k, "x": x(k), "y": compact ? 381 : 296, "textAnchor": "middle", "fill": muted, children: [digits(k * end, 3), "s"] }))] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */