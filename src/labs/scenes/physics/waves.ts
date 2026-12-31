// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/waves.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { digits } from "../../../core/model/lecture/physics/controls.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { knotPhase, longitudinal, superpose, transverse } from "../../../core/model/lecture/physics/waves.js";
import { spot } from "../../native/shims.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Drag } from "./drag.js";
import { blue, curve, ink, muted, ochre, paper, point, rounded, Scale, steps, Stroke, teal, warm, wash } from "./waves-art.js";
import { Electric, Magnetic } from "./waves-fields.js";
import { Induction } from "./waves-induction.js";
import { Lens } from "./waves-lens.js";
/** 每股绳在固定的横坐标上，绞纹随绳斜率转动，别让纹理沿绳跑。 */
function Rope({ start, end, height, name }: {
    name: string;
    start: number;
    end: number;
    height: (x: number) => number;
}) {
    const d = curve(start, end - start, (f) => height(start + f * (end - start)), 456);
    const glints: string[] = [], twists: string[] = [];
    for (let x = start + 2; x <= end - 2; x += 2) {
        const y = height(x);
        const slope = (height(x + 0.4) - height(x - 0.4)) / 0.8;
        const stride = Math.hypot(1, slope);
        // 主纹固定每 6 px 一笔。陡坡时逐渐露出两笔副纹，免得换疏密时整股绳闪烁。
        const size = (x - start) % 6 ? Math.min(1, Math.max(0, (stride - 1.5) / 1.8)) : 1;
        if (size === 0)
            continue;
        const at = (u: number, v: number) => point(x + size * (u - v * slope) / stride, y + size * (v + u * slope) / stride);
        twists.push(`M${at(-1.9, 3.4)} Q${at(-1.8, -1.4)} ${at(2, -3.3)}`);
        glints.push(`M${at(-0.3, 0.1)} Q${at(0.5, -1.8)} ${at(3, -2.6)}`);
    }
    return _jsxs("g", { "fill": "none", children: [_jsx("path", { "d": d, "stroke": ink, "strokeWidth": 11.5, "opacity": 0.08, "transform": "translate(0 2.6)" }), _jsx("path", { "d": d, "stroke": "var(--lab-print)", "strokeWidth": 9.5 }), _jsx("path", { ...spot('lab-rope', name, 'line'), "d": d, "stroke": blue, "strokeWidth": 7.2 }), _jsx("path", { "d": d, "stroke": paper, "strokeWidth": 4.8, "opacity": 0.33 }), _jsx("path", { "d": twists.join(''), "stroke": ink, "strokeWidth": 1.2, "opacity": 0.77 }), _jsx("path", { "d": glints.join(''), "stroke": paper, "strokeWidth": 1.3, "opacity": 0.76 })] });
}
function Knot({ x, y, angle }: {
    x: number;
    y: number;
    angle: number;
}) {
    return _jsxs("g", { "transform": `translate(${x} ${y})`, "stroke": "var(--lab-print)", "strokeWidth": 1.55, children: [_jsx("path", { "d": "M-6 2 Q-8 11 -14 16 L-7 14 -5 18 1 4 Q4 13 12 18 L11 11 16 9 4 2Z", "fill": warm }), _jsxs("g", { "transform": `rotate(${angle})`, children: [_jsx("path", { "d": "M-12 4 Q-15 -9 -6 -11 Q-1 -13 7 -10 Q14 -10 12 3 Q10 14 -1 10 Q-10 11 -12 4Z", "fill": warm }), _jsx("path", { "d": "M-10 -8 Q-4 -6 -3 9 M-4 -10 Q3 -6 4 10 M5 -9 Q8 -8 10 4", "fill": "none" }), _jsx("path", { "d": "M-11 -4 l3 4 M-5 -7 q1 .5 2.5 3 M1 -7 q2 2 2 3", "fill": "none", "stroke": paper, "strokeWidth": 2.2, "opacity": 0.75 })] })] });
}
const turn = 2 * Math.PI;
function Transverse({ p, t, zh, compact, still, rulers }: SceneProps) {
    const { wavelength: lambda, y } = transverse(p, t);
    const f = p.frequency!, amplitude = p.amplitude!;
    const w = compact ? 400 : 640;
    const middle = compact ? 189 : 149;
    // 仍跟着 x=2 m 的那个绳结。太长就拉远，太短就只看绳结附近，改的是取景范围。
    const zoom = lambda > 5.9 || lambda < 1.7;
    const span = zoom ? 2.5 * lambda : 8, from = zoom ? 2 - span / 2 : 0;
    const unit = (w - 64) / span;
    const x = (m: number) => 32 + unit * (m - from);
    const ampMax = rulers?.find(c => c.key === 'amplitude')?.max ?? amplitude;
    const lift = (compact ? 89 : 61) / Math.max(ampMax, amplitude);
    const height = (px: number) => middle - lift * y(from + (px - 32) / unit);
    const dx = x(2), dy = height(dx), peak = middle - lift * amplitude;
    const angle = Math.atan((height(dx + 0.4) - height(dx - 0.4)) / 0.8) * 180 / Math.PI;
    const { offset, cycle, fraction, mark, crestAt } = knotPhase(p, t);
    const crest = x(crestAt);
    const measured = still && mark >= 0;
    const ruler = compact ? 321 : 247;
    const old = Math.min(30, lambda * unit / 6);
    // 同一高度有上升和下降两次。沿当前这半个周期拖，过顶时先向下，过底时先向上。
    function timeAtHeight(py: number) {
        const fall = Math.acos(Math.max(-1, Math.min(1, (middle - py) / (lift * amplitude)))) / turn;
        const time = offset + cycle + (fraction < 0.5 - 1e-8 ? fall : 1 - fall);
        return (time < 0 ? time + 1 : time > 3 ? time - 1 : time) / f;
    }
    const measure = lambda * unit;
    const start = x(2), base = compact ? 360 : 301;
    const middleGap = !compact && measure >= 146 ? 65 : 0;
    const labelX = compact || middleGap ? start + measure / 2 : start + measure + 65;
    const low = middle + lift * amplitude;
    const knot = zh ? `2 m 处的绳结，此刻位移 ${rounded(y(2))} cm` : `Knot at 2 m, current displacement ${rounded(y(2))} cm`;
    const wavelength = `${zh ? '波长' : 'Wavelength'} λ = ${digits(lambda, 4)} m`;
    const fade = (n: number) => Math.max(0, Math.min(1, n));
    return _jsxs("g", { children: [_jsx("path", { ...spot('lab-equilibrium', zh ? '平衡位置' : 'Equilibrium', 'line'), "d": `M15 ${middle} H${w - 15}`, "fill": "none", "stroke": muted, "strokeDasharray": "6 7", "strokeWidth": 1.4 }), _jsx("path", { "d": `M${dx} ${peak - 10} V${ruler - 10}`, "stroke": warm, "strokeWidth": 1.8, "strokeDasharray": "3 5", "opacity": 0.8 }), _jsx(Scale, { "x": 32, "y": ruler, "length": w - 64, "span": span, "offset": from, "every": zoom ? span / 2 : 2, "mark": 2 }), _jsx("g", { "transform": `translate(${start} ${base})`, "stroke": muted, "strokeWidth": 1.4, "fill": "none", children: _jsx("path", { ...spot('lab-wave-span', wavelength, 'line'), "d": `M0 -7V5 M0 0 L${measure / 2 - middleGap} -.7 M${measure / 2 + middleGap} -.7 L${measure} 0 m0 -7 v12` }) }), _jsxs("text", { "data-detail": "", ...spot('lab-wavelength', wavelength), "x": labelX, "y": base + (compact ? 28 : 5), "fill": ink, "textAnchor": "middle", "fontStyle": "italic", children: ["\u03BB = ", digits(lambda, 4), "m"] }), _jsxs("g", { "fill": "none", "opacity": fade((crest - dx) / 20) * fade((1 - fraction) * 6), children: [_jsx("path", { "d": curve(dx - old, old * 2, (s) => middle - lift * amplitude * Math.cos(turn * (s - 0.5) * 2 * old / measure)), "stroke": muted, "strokeWidth": 5, "opacity": 0.25 }), _jsx("circle", { ...(crest - dx > 18 && fraction < 0.95 && spot('lab-ghost', zh ? '绳结在波峰时的旧位置' : 'Previous crest at the knot', 'weak')), "cx": dx, "cy": peak, "r": 9, "stroke": warm, "strokeWidth": 2, "opacity": 0.46, "strokeDasharray": "3 3" }), _jsx("path", { "d": `M${dx} ${peak - 21} H${Math.min(w - 14, crest)}`, "stroke": blue, "strokeDasharray": "3 5", "opacity": 0.65, "strokeWidth": 1.7 })] }), _jsx(Rope, { "name": `${zh ? '绳子上的横波，波速' : 'Transverse wave, speed'} ${p.speed} m/s`, "start": 13, "end": w - 13, "height": height }), [crest, crest - measure].map((cx, i) => {
                const age = fraction - i;
                const opacity = fade((age + 0.3) / 0.3) * fade((1 - age) / 0.3) * fade((w - cx - 10) / 26) * fade((cx - 10) / 26);
                if (opacity === 0)
                    return null;
                const pos = digits(from + (cx - 32) / unit, 5);
                const name = zh ? `此刻波峰位于 ${pos} m` : `Crest currently at ${pos} m`;
                const flag = opacity > 0.25 && spot(i ? 'lab-next-crest' : 'lab-crest', name);
                return _jsxs("g", { "key": i, "opacity": opacity, "transform": `translate(${cx} ${peak - 16})`, "stroke": blue, "fill": "none", "strokeWidth": 2.4, children: [_jsx("path", { ...flag, "d": "M-1 -21 Q1 -13 0 0 M-5 -8L0 0 5 -9" }), (Math.abs(dx - cx) > 18 || Math.abs(dy - peak) > 20) && _jsx("circle", { ...flag, "cy": 16, "r": 8, "stroke": "none" })] });
            }), _jsxs("g", { "transform": `translate(${w / 2 - (measured ? 51 : 8)} 26)`, children: [_jsx("text", { "x": -12, "y": 2, "textAnchor": "middle", "fill": blue, "fontWeight": 600, children: zh ? '波峰' : 'Crest' }), _jsx("path", { "d": "M19 -4 Q36 -6 56 -4 M47 -10 L57 -4 46 2", "stroke": blue, "fill": "none", "strokeWidth": 2.4 }), measured && _jsxs("text", { "x": 68, "y": 2, "fill": blue, "fontWeight": 600, ...spot('lab-crest-position', `${zh ? '波峰位置' : 'Crest position'} ${rounded(crestAt)} m`), children: [rounded(crestAt), "m"] })] }), _jsx("g", { "fill": "none", "stroke": warm, "strokeWidth": 2, children: _jsx("path", { "d": `M${dx - 8} ${peak}h16 M${dx - 8} ${low}h16` }) }), _jsx("g", { ...spot('lab-knot', knot), children: _jsx(Knot, { "x": dx, "y": dy, "angle": angle }) }), _jsx(Drag, { "cx": dx, "cy": dy, "r": 27, "control": "time", "label": zh ? '绳结位置对应的时间' : 'Time at this knot height', "value": (_, py) => timeAtHeight(py) })] });
}
function Sound({ p, t, zh, compact }: SceneProps) {
    const { shift, compression, wavelength } = longitudinal(p, t);
    const w = compact ? 400 : 640;
    const left = compact ? 94 : 119, right = w - 27;
    const width = right - left, cy = compact ? 193 : 151;
    // 密部与疏部都要看得见。红点的平衡位置始终是 1 m，截取很短的一段时标出断轴。
    const span = Math.max(1.8 * wavelength, Math.min(2, 3.2 * wavelength));
    const from = Math.max(0, 1 - span / 2), center = from + span / 2;
    const amp = .09 * width * wavelength / (25 * span);
    const diaphragm = amp * shift(0);
    const x = (m: number) => left + width * (m - from) / span + shift(m) * amp;
    const rows = compact ? 9 : 7, cols = compact ? 32 : 52;
    const mark = left + width / 2;
    const phase = (t * p.frequency! - center / wavelength) % 1;
    // 拖动的是声波的时间轴，滑过一个波长正好过一个周期。红点仍按真实的质点运动取值。
    const speed = width / span * wavelength * p.frequency!;
    const travel = speed * t;
    return _jsxs("g", { children: [_jsxs("g", { "transform": `translate(${left - 8} ${cy}) scale(${compact ? 0.85 : 1})`, "fill": paper, "stroke": ink, "strokeWidth": 2, children: [_jsx("path", { "d": "M-92 -28 Q-96 -28 -96 -23 V23 Q-96 28 -91 28 H-65 V-28Z", "fill": wash }), _jsx("path", { "d": "M-89 -25v50 M-83 -25v50 M-79 -25v50 M-65 -13H-44V13H-65" }), _jsxs("g", { ...spot('lab-cone', zh ? '扬声器振膜' : 'Speaker cone'), "transform": `translate(${diaphragm / (compact ? 0.85 : 1)} 0)`, children: [_jsx("path", { "d": "M-60 -18 L-10 -75 Q-6 -81 -3 -73 V73 Q-6 81 -10 75 L-60 18Z", "fill": wash }), _jsx("path", { "d": "M-55 -15 L-11 -56 L-8 -54 Q-35 -19 -40 -12Z M-55 15L-15 60L-9 61Q-30 23 -44 14Z", "fill": ink, "opacity": 0.18, "stroke": "none" }), _jsx("path", { "d": "M-9 -73 Q-3 0 -9 73 M-55 21L-55 -21 M-51 25L-51 -25", "fill": "none", "strokeWidth": 1.3 }), _jsx("path", { "d": "M-4 -28 C6 -22 7 21 -4 28", "fill": paper })] }), _jsx("path", { "d": "M-70 -27 V-35 H-53 V-12 H-70Z M-70 27 V35 H-53 V12 H-70Z", "fill": muted }), _jsx("path", { "d": "M-10 -87 Q-2 -80 -10 -72 M-10 87Q-2 80 -10 72", "fill": "none", "strokeWidth": 6 })] }), _jsx("path", { "d": `M${left + width * (1 - from) / span} ${cy - 69}v138`, "stroke": warm, "strokeWidth": 1.8, "strokeDasharray": "3 5" }), steps(cols + 1).map((i) => {
                const m = from + span * i / cols;
                return _jsx("g", { "key": i, "transform": `translate(${x(m)} ${cy})`, "fill": compression(m) > 0 ? blue : muted, children: steps(rows).map((j) => _jsx("circle", { "key": j, "cy": (j / (rows - 1) - 0.5) * 120, "r": compact ? 2.5 : 2.9 })) });
            }), _jsx("circle", { ...spot('lab-air', `${zh ? '1 m 处的空气质点，位移' : 'Air particle at 1 m, displacement'} ${rounded(shift(1))} μm`), "cx": x(1), "cy": cy, "r": 8, "fill": warm, "stroke": paper, "strokeWidth": 2.5 }), [0, 0.5].map((offset, i) => {
                const sign = i ? 1 : -1, color = i ? muted : blue;
                const a = (phase + offset + 1) % 1;
                const type = i ? (zh ? '疏部' : 'Rarefaction') : (zh ? '密部' : 'Compression');
                return _jsxs("g", { "key": i, "transform": `translate(${mark} ${cy + sign * 79})`, children: [[-1, 0].map((j) => {
                            const dx = width * wavelength * (a + j) / span;
                            const fade = Math.min(1, Math.max(0, (width / 2 - Math.abs(dx) - 15) / 24));
                            const alpha = fade * Math.min(1, (1 - Math.abs(a + j)) * 1.75);
                            return _jsxs("g", { "key": j, "opacity": alpha, "fill": "none", "stroke": color, children: [_jsx("path", { "d": `M0 ${sign * 18}L${dx} ${sign * 3}`, "strokeWidth": 1.5 }), _jsx("path", { ...(alpha > 0.25 && spot(`lab-band-${i}-${j + 1}`, `${type} · ${digits(center + span * dx / width, 4)} m`)), "d": "M-15 1Q-7 -2 15 1 M-15 -3V5 M15 -3V5", "transform": `translate(${dx} 0)`, "strokeWidth": 2 })] });
                        }), _jsx("text", { ...spot(`lab-zone-${i}`, type), "x": 0, "y": i ? 36 : -24, "textAnchor": "middle", "fill": color, "fontWeight": 600, children: type })] });
            }), _jsx("g", { "transform": `translate(${x(1) - travel} ${cy})`, children: _jsx(Drag, { "cx": travel, "cy": 0, "r": 41, "control": "time", "value": (px) => px / speed, "label": zh ? '拖动红点回看声波' : 'Scrub the sound wave at the red dot' }) }), _jsx(Scale, { "x": left, "y": cy + (compact ? 146 : 130), "length": width, "span": span, "offset": from, "every": span / 2 }), from > 0 && _jsx("path", { "d": `M${left - 9} ${cy + (compact ? 153 : 137)}l4 -14m2 14l4 -14`, "stroke": muted, "strokeWidth": 1.8 }), _jsx("text", { "x": left / 2, "y": cy + 117, "fill": muted, "textAnchor": "middle", children: zh ? '振膜' : 'Cone' }), _jsx("text", { "x": w - 141, "y": 32, "fill": blue, "fontWeight": 600, "textAnchor": "end", children: zh ? '声波' : 'Sound' }), _jsx("path", { "d": `M${w - 127} 26 Q${w - 75} 24 ${w - 22} 26m-10 -6l10 6 -11 6`, "stroke": blue, "fill": "none", "strokeWidth": 2.4 })] });
}
function Interference({ p, t, zh, compact }: SceneProps) {
    const { first, second, sum, amplitude } = superpose(p, t);
    const rows = [
        { fn: first, color: blue, label: zh ? '波 1' : 'Wave 1' },
        { fn: second, color: teal, label: zh ? '波 2' : 'Wave 2' },
        { fn: sum, color: ink, label: zh ? '合波' : 'Sum' },
    ];
    const left = compact ? 117 : 132, w = (compact ? 378 : 616) - left;
    const firstY = compact ? 74 : 59, step = compact ? 119 : 95;
    const probe = left + w / 4;
    // 图宽是 2 个波长。按下时锁定坐标系，横移半个图宽就是 360°，越过端点接着移动。
    const slide = w * p.phase! / 720;
    const radius = w / 2 + 16;
    function phaseAt(px: number) {
        const angle = 720 * px / w;
        return angle >= 0 && angle <= 360 ? angle : (angle % 360 + 360) % 360;
    }
    return _jsxs("g", { children: [_jsx("path", { "d": `M${probe} 31V${firstY + 2 * step + 49}`, "stroke": warm, "strokeWidth": 1.8, "strokeDasharray": "3 5" }), rows.map(({ fn, color, label }, i) => {
                const y = firstY + i * step;
                const value = fn(2);
                const probeName = `${label} · x = 2 m, y = ${rounded(value)} cm`;
                const height = (m: number) => y - fn(m) * (compact ? 49 : 38) / Math.max(.001, p.a! + p.b!);
                const cancelled = i === 2 && amplitude < 1e-10;
                return _jsxs("g", { "key": i, children: [i !== 0 && _jsx("text", { "x": 58, "y": y - step / 2 + 6, "fill": muted, "fontSize": 24, "textAnchor": "middle", children: i === 1 ? '+' : '=' }), _jsx("text", { "x": 58, "y": y - 6, "textAnchor": "middle", "fill": color, "fontWeight": 600, children: label }), i === 2 && _jsx("g", { "data-detail": "", children: _jsx(Stroke, { "x": 58, "y": y + 16, "w": 77 }) }), _jsxs("text", { "data-detail": "", ...spot(`lab-value-${i}`, probeName), "x": 58, "y": y + 19, "textAnchor": "middle", "className": "dt2-lab-bare", "fill": ink, children: [Math.abs(value) < 0.005 ? '0.00' : value.toFixed(2), "cm"] }), _jsx("line", { "x1": left, "x2": left + w, "y1": y, "y2": y, "stroke": muted, "strokeDasharray": "6 6", "strokeWidth": 1.2 }), _jsx("path", { ...spot(`lab-wave-${i}`, label, 'line'), "d": curve(left, w, (s) => height(s * 8)), "fill": "none", "stroke": color, "strokeWidth": i === 2 ? 4.5 : 3.2 }), _jsx("line", { "x1": probe, "x2": probe, "y1": y, "y2": height(2), "stroke": warm, "strokeWidth": 4 }), _jsx("circle", { ...spot(`lab-sample-${i}`, probeName), "cx": probe, "cy": height(2), "r": 6, "fill": warm, "stroke": paper, "strokeWidth": 1.7 }), cancelled && _jsx("text", { "x": left + w * 0.65, "y": y - 19, "fill": ochre, "textAnchor": "middle", children: zh ? '完全相消' : 'Cancellation' })] });
            }), _jsx("g", { "transform": `translate(${left + w / 2 - slide} ${firstY + step}) scale(1 ${0.46 * step / radius})`, children: _jsx(Drag, { "cx": slide, "cy": 0, "r": radius, "control": "phase", "value": phaseAt, "label": zh ? '波 2 的相位差' : 'Phase offset of wave 2' }) }), _jsx("text", { "data-detail": "", "x": probe, "y": 23, "textAnchor": "middle", "fill": warm, children: "x = 2 m" })] });
}
export function WavesScene(props: SceneProps) {
    switch (props.name) {
        case 'wave': return _jsx(Transverse, { ...props });
        case 'sound': return _jsx(Sound, { ...props });
        case 'interference': return _jsx(Interference, { ...props });
        case 'lens': return _jsx(Lens, { ...props });
        case 'field': return _jsx(Electric, { ...props });
        case 'magnetic': return _jsx(Magnetic, { ...props });
        case 'induction': return _jsx(Induction, { ...props });
        default: return null;
    }
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */