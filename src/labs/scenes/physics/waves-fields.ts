// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/waves-fields.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { digits, niceTop } from "../../../core/model/lecture/physics/controls.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { coulomb, orbit } from "../../../core/model/lecture/physics/waves.js";
import { spot } from "../../native/shims.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Drag } from "./drag.js";
import { Arrow } from "./marks.js";
import { blue, FieldSign, ink, muted, paper, rounded, Scale, steps, Stroke, warm } from "./waves-art.js";
function Charge({ x, y, r, q }: {
    x: number;
    y: number;
    r: number;
    q: number;
}) {
    const fill = q > 0 ? warm : q < 0 ? blue : muted;
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${r / 20})`, children: [_jsx("ellipse", { "cx": 2, "cy": 6, "rx": 20, "ry": 18, "fill": ink, "opacity": 0.12 }), _jsx("circle", { "r": 20, "fill": fill, "stroke": "var(--lab-print)", "strokeWidth": 1.9 }), _jsx("path", { "d": "M14 -12A18 18 0 0 1 -13 13Q14 17 14 -12", "fill": ink, "opacity": 0.32 }), _jsx("path", { "d": "M-14 -5Q-12 -11 -6 -13M-2 -14l2 -.2", "fill": "none", "stroke": paper, "strokeWidth": 3, "opacity": 0.8 }), q === 0 ? _jsx("ellipse", { "rx": 5, "ry": 8, "stroke": paper, "strokeWidth": 2.6, "fill": "none" }) : _jsx("path", { "d": q > 0 ? 'M-8 0H8M0 -8V8' : 'M-8 0H8', "strokeWidth": 3.5, "stroke": paper })] });
}
export function Electric({ p, zh, rulers, compact }: SceneProps) {
    const { field, force } = coulomb(p);
    const cx = compact ? 98 : 179, cy = compact ? 178 : 136;
    const length = compact ? 208 : 330;
    const span = niceTop(rulers?.find(c => c.key === 'radius')?.max ?? p.radius! * 1.5);
    const unit = length / span;
    const mm = span < .1;
    const tx = cx + unit * p.radius!;
    const rim = compact ? 86 : 116;
    const vectors = [
        { key: 'E', y: cy - (compact ? 95 : 70), label: zh ? '电场' : 'Field', color: blue, value: field },
        { key: 'F', y: cy + (compact ? 94 : 71), label: zh ? '电场力' : 'Force', color: warm, value: force },
    ];
    return _jsxs("g", { children: [field !== 0 && steps(12).map((i) => {
                const sign = Math.sign(field);
                return _jsxs("g", { "key": i, "transform": `translate(${cx} ${cy}) rotate(${30 * i})`, children: [_jsx("line", { ...spot(`lab-fieldline-${i}`, zh ? 'Q 产生的电场线' : 'Field line of Q', 'line'), "x1": 15, "x2": rim, "stroke": blue, "opacity": 0.28, "strokeWidth": 1.6 }), i !== 0 && _jsx("path", { "d": "M-6 -4L1 0L-6 4", "stroke": blue, "strokeWidth": 2, "fill": "none", "transform": `translate(${rim * 0.73} 0) scale(${sign})`, "opacity": 0.68 })] });
            }), _jsx("path", { "d": `M${cx} ${cy}h${length} M${cx} ${cy}V${compact ? 338 : 266}`, "stroke": muted, "strokeDasharray": "4 6", "fill": "none" }), _jsx("path", { "d": `M${tx} ${vectors[0]!.y}V${compact ? 338 : 266}`, "stroke": muted, "strokeDasharray": "3 5", "strokeWidth": 1.5 }), _jsx(Scale, { "x": cx, "y": compact ? 349 : 276, "length": length, "unit": mm ? 'mm' : 'm', "span": mm ? 1000 * span : span, "every": (mm ? 1000 * span : span) / (compact || span < 1 ? 2 : 4) }), _jsx("text", { "x": cx - 35, "y": compact ? 355 : 282, "textAnchor": "middle", "fontStyle": "italic", "fill": muted, children: "r" }), _jsx("path", { "d": `M${tx} ${compact ? 349 : 276}l-6 -10 h12Z`, "fill": warm }), vectors.map(({ key, y, value, color, label }) => {
                const len = compact ? 68 : 95;
                const dir = Math.sign(value);
                const centre = Math.max(68, Math.min((compact ? 400 : 640) - 65, tx + dir * len / 2));
                const direction = dir > 0 ? (zh ? '向右' : 'right') : dir < 0 ? (zh ? '向左' : 'left') : '';
                const name = `${label} ${key} ${rounded(Math.abs(value))} ${key === 'E' ? 'N/C' : 'nN'} ${direction}`.trim();
                return _jsxs("g", { "key": key, ...spot(`lab-vector-${key}`, name), children: [_jsx("circle", { "cx": tx, "cy": y, "r": 3.7, "fill": color }), _jsx(Arrow, { "x1": tx, "y1": y, "x2": tx + dir * len, "y2": y, "color": color, "width": 3.8 }), _jsxs("text", { "x": centre, "y": key === 'F' ? y + 29 : y - 14, "fill": color, "textAnchor": "middle", "fontWeight": 600, children: [label, key, value === 0 && ' = 0'] })] });
            }), _jsx("g", { ...spot('lab-source', `${zh ? '源电荷' : 'Source'} Q = ${p.source} nC`), children: _jsx(Charge, { "x": cx, "y": cy, "r": compact ? 19 : 23, "q": p.source! }) }), _jsx("g", { ...spot('lab-probe', `${zh ? '试探电荷' : 'Test charge'} q = ${p.probe} nC, r = ${p.radius} m`), children: _jsx(Charge, { "x": tx, "y": cy, "r": 16, "q": p.probe! }) }), _jsx("text", { "x": cx, "y": cy + 46, "textAnchor": "middle", "fill": ink, "fontStyle": "italic", children: "Q" }), _jsx("text", { "x": tx, "y": cy + 43, "textAnchor": "middle", "fill": ink, "fontStyle": "italic", children: "q" }), _jsx("path", { "d": `M${tx - 14} ${cy - 29} h28 m-5 -4l6 4 -6 4 m-18 0l-6 -4 6 -4`, "fill": "none", "stroke": warm, "strokeWidth": 2 }), _jsx(Drag, { "cx": tx, "cy": cy, "r": 25, "control": "radius", "value": (x) => (x - cx) / unit })] });
}
export function Magnetic({ p, t, zh, compact }: SceneProps) {
    const { ux, uy, radius, x, y, period, force: magnitude } = orbit(p, t);
    const sign = Math.sign(p.field!);
    const w = compact ? 400 : 640;
    // 由真半径换算所有坐标，尺条也使用相同的 m→px 比例。
    const barMetres = radius === null ? 1 : niceTop(radius / 2);
    const unit = radius === null ? (compact ? 49 : 45) : (compact ? 96 : 87) / radius;
    const barWidth = unit * barMetres;
    const mid = w / 2;
    const origin = radius === null ? (compact ? 298 : 269) : (compact ? 201 : 172);
    const r = (radius ?? 0) * unit;
    const start = mid - sign * r, cx = mid;
    const px = start + unit * x, py = origin - unit * y;
    // 异量纲的两个向量只比较方向，不能把 mT 当成像素长度。
    const velocity = compact ? 43 : 39;
    const force = sign * 46;
    const direction = !sign ? (zh ? '无磁场' : 'No field') : sign > 0 ? (zh ? 'B 向外' : 'B out of page') : (zh ? 'B 向里' : 'B into page');
    const fieldName = `${direction} · B = ${p.field} mT`;
    const cols = compact ? 5 : 8;
    const bar = compact ? 369 : 295;
    const theta = (a: number, b: number) => {
        if (!period)
            return (origin - b) / (unit * p.speed! * 1000);
        const alpha = Math.atan2(origin - b, sign * (cx - a));
        return ((alpha / (2 * Math.PI) + 1) % 1) * period;
    };
    return _jsxs("g", { children: [sign !== 0 && _jsxs("g", { "color": blue, children: [_jsx(FieldSign, { "x": 32, "y": 26, "outward": sign > 0, "radius": 10 }), _jsx("g", { "opacity": 0.3, children: steps(cols * 4).map((i) => _jsx("g", { "key": i, ...spot(`lab-sign-${i}`, fieldName, 'weak'), children: _jsx(FieldSign, { "x": 40 + (i % cols) * 80, "y": (compact ? 82 : 76) + Math.floor(i / cols) * (compact ? 79 : 62), "outward": sign > 0 }) })) })] }), _jsx("text", { ...spot('lab-magnetic', fieldName), "x": sign ? 50 : 21, "y": 32, "fill": blue, "fontWeight": 600, children: direction }), _jsxs("text", { "x": w - 24, "y": 32, "fill": muted, "textAnchor": "end", children: [zh ? '质子' : 'Proton', "+e"] }), radius === null ? _jsx("path", { ...spot('lab-straight', zh ? '质子的直线轨迹' : 'Straight trajectory', 'line'), "d": `M${mid} ${origin}v${-4 * unit}`, "stroke": muted, "strokeDasharray": "5 6", "strokeWidth": 2 }) : _jsxs("g", { children: [_jsx("circle", { ...spot('lab-orbit', `${zh ? '质子轨迹' : 'Trajectory'} · r = ${digits(radius, 4)} m`, 'line'), "cx": cx, "cy": origin, "r": r, "stroke": ink, "strokeWidth": 1.9, "fill": "none", "strokeDasharray": "4 6", "opacity": 0.58 }), _jsx("line", { "x1": px, "y1": py, "x2": cx, "y2": origin, "stroke": muted, "strokeDasharray": "4 4", "strokeWidth": 1.5 }), _jsx("circle", { ...spot('lab-orbit-center', zh ? '轨道圆心' : 'Orbit center'), "cx": cx, "cy": origin, "r": 3.3, "fill": ink }), _jsx("path", { "d": `M${start} ${origin}a${r} ${r} 0 1 ${sign > 0 ? 1 : 0} ${2 * sign * r} 0a${r} ${r} 0 1 ${sign > 0 ? 1 : 0} ${-2 * sign * r} 0`, "pathLength": 1, "strokeDasharray": `${Math.min(1, t / period)} 1`, "stroke": blue, "strokeWidth": 3.2, "fill": "none" })] }), [
                { label: 'v', x: ux * velocity, y: -uy * velocity, color: blue },
                { label: 'F', x: uy * force, y: ux * force, color: warm },
            ].map((v) => {
                if (!v.x && !v.y)
                    return null;
                const delta = 1 + 14 / Math.hypot(v.x, v.y);
                const name = v.label === 'v' ? `${zh ? '质子速度' : 'Proton velocity'} v · ${p.speed} km/s` :
                    `${zh ? '磁力' : 'Magnetic force'} F · ${rounded(magnitude * 1e17)} × 10⁻¹⁷ N`;
                return _jsxs("g", { "key": v.label, children: [_jsx("line", { ...spot(`lab-${v.label}`, name, 'line'), "x1": px, "y1": py, "x2": px + v.x, "y2": py + v.y, "stroke": "transparent" }), _jsx(Arrow, { "x1": px, "y1": py, "x2": px + v.x, "y2": py + v.y, "color": v.color, "width": 3.4 }), _jsx("text", { ...spot(`lab-label-${v.label}`, name), "x": px + delta * v.x, "y": py + delta * v.y + 6, "fill": v.color, "fontWeight": 700, "fontStyle": "italic", "textAnchor": "middle", children: v.label })] });
            }), _jsx("g", { ...spot('lab-proton', `${zh ? '质子' : 'Proton'} +e · (${digits(x, 4)}, ${digits(y, 4)}) m`), children: _jsx(Charge, { "x": px, "y": py, "r": 8, "q": 1 }) }), _jsxs("g", { "transform": `translate(30 ${bar})`, children: [_jsx("path", { "d": `M0 -5v10 m0 -5h${barWidth} m0 -5v10`, "stroke": muted, "strokeWidth": 2 }), _jsxs("text", { "x": barWidth + 11, "y": 6, "fill": muted, children: [digits(barMetres), "m"] })] }), sign === 0 && _jsxs("g", { children: [_jsx(Stroke, { "x": w - 77, "y": bar, "w": 74 }), _jsx("text", { "className": "dt2-lab-bare", "x": w - 77, "y": bar + 4, "textAnchor": "middle", children: "F = 0" })] }), _jsx(Drag, { "cx": px, "cy": py, "control": "time", "value": theta })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */