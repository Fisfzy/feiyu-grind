// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-strain.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {interferometer,longWave,longWaveLimit} from "../../../core/model/lecture/labs/gravity.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,ochre,Trace,turn,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,paper,PlaceOnAxis,poly,type SceneProps,seq,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Threshold} from "./step-paper.js";
export function Strain({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), wait = waitingForMark(mark);
    if (!longWave(p)) {
        const limit = longWaveLimit / p.arm!;
        return _jsx(Threshold, { "w": w, "h": h, "label": zh ? '长波近似超出范围' : 'Outside the long-wavelength limit', "value": p.frequency!, "bound": limit, "goal": "below", "now": (zh ? '当前频率 ' : 'Frequency ') + clean(p.frequency!, 7) + ' Hz', "rule": (zh ? '频率上限 ' : 'Upper limit ') + clean(limit, 8) + ' Hz', "adjust": zh ? '降低频率或缩短臂长' : 'Lower the frequency or shorten the arms' });
    }
    const a = interferometer(p, t), amplitude = (q: typeof p) => q.arm! * (q.amplitude! || 1);
    const span = 1.5 * Math.max(amplitude(p), counterpart ? amplitude(counterpart) : 0);
    const edge = compact ? 46 : 53, unit = (w / 2 - edge) / span, X = (d: number) => w / 2 + d * unit, axis = h - 40;
    const level = axis - (compact ? 39 : 29), reading = level - (compact ? 33 : 25);
    const cx = w * .246, cy = compact ? 139 : 109, r = compact ? 64 : 53, L = 1.45 * r, ox = w * .575, oy = cy + .53 * L;
    const angle = p.angle! * Math.PI / 180, ux = cx + r * Math.cos(angle), uy = cy - r * Math.sin(angle);
    const transform = (phi: number) => {
        const x = Math.cos(phi), y = Math.sin(phi);
        const q = wait ? { x, y } : a.transform(x, y);
        return [cx + q.x * r, cy - q.y * r] as [
            number,
            number
        ];
    };
    const rx = wait ? ox + L : ox + L * a.transform(1, 0).x, ry = wait ? oy - L : oy - L * a.transform(0, 1).y;
    const approx = (v: number) => Number(clean(v, 6)) !== v;
    const label = (s: string, v: number) => wait ? s : 'Δ' + s + (approx(v) ? ' ≈ ' : ' = ') + (v > 0 ? '+' : '') + clean(v, 6) + ' am';
    const delta = (zh ? '横臂减纵臂 ' : 'X minus Y ') + (wait ? '?' : (approx(a.diff) ? '≈ ' : '') + clean(a.diff, 6)) + ' am';
    const grab = zh ? '拖空心点旋转偏振轴' : 'Rotate polarization with the hollow dot';
    const clock = (f: number) => w * (compact ? .595 + .136 * f : .62 + .186 * f);
    return _jsxs("g", { children: [wait ? _jsxs("g", { children: [_jsx(Txt, { "x": cx, "y": 28, "w": w * .45, "text": zh ? '粒子环' : 'Particle ring', "c": blue }), _jsx(Txt, { "x": w * .752, "y": 28, "w": w * .46, "text": zh ? '等长的两臂' : 'Equal arms', "c": muted })] }) : _jsxs("g", { children: [_jsx(Txt, { "x": 9, "y": 24, "w": w * .238, "text": 'L = ' + clean(p.arm!, 6) + ' km', "align": "start", "id": "length" }), _jsx(Txt, { "x": w * .408, "y": 24, "w": w * .327, "text": 'h₀ = ' + clean(p.amplitude!, 5) + ' × 10⁻²¹', "id": "strain" }), _jsx(Guide, { "x": clock(0), "y": 18, "u": clock(1), "v": 18, "dash": false, "color": faint, "width": 2.5 }), seq(5).map(j => _jsx(Guide, { "key": j, "x": clock(j / 4), "u": clock(j / 4), "y": 13, "v": 23, "dash": false, "color": muted })), _jsx(Dot, { "x": clock(t / 6), "y": 18, "c": blue, "r": 6.6 }), _jsx(Drag, { "cx": clock(t / 6), "cy": 18, "control": "time", "value": x => 6 * (x - clock(0)) / (clock(1) - clock(0)), "label": zh ? '拖过一个周期' : 'Scrub one wave cycle' }), _jsx(Txt, { "x": w - 8, "y": 24, "w": w * (compact ? .222 : .153), "align": "end", "text": clean(a.ms, 6) + ' ms', "c": blue, "size": 16, "id": "time" })] }), _jsx("circle", { "cx": cx, "cy": cy, "r": r, "stroke": muted, "strokeDasharray": "5 5", "strokeWidth": 1.7, "fill": "none" }), _jsx(Guide, { "x": 2 * cx - ux, "y": 2 * cy - uy, "u": ux, "v": uy, "color": teal, "width": 2.4, "dash": false }), !wait && _jsx(Trace, { "points": poly(80, f => transform(turn * f)), "c": blue, "opacity": .5, "width": 1.7 }), seq(16).map(j => {
                const phi = turn * j / 16, [x, y] = transform(phi);
                return _jsxs("g", { "key": j, children: [!wait && _jsx(Guide, { "x": cx + Math.cos(phi) * r, "y": cy - Math.sin(phi) * r, "u": x, "v": y, "color": muted, "dash": false }), _jsx(Dot, { "x": x, "y": y, "r": 4.6 })] });
            }), !wait && _jsxs("g", { children: [_jsx(Dot, { "x": ux, "y": uy, "c": teal, "r": 7, "open": true, "id": "axis", "name": 'ψ = ' + p.angle + '°' }), _jsx(Drag, { "cx": ux, "cy": uy, "control": "angle", "fixed": true, "label": grab, "value": (x, y) => Math.atan2(Math.max(0, cy - y), x - cx) * 180 / Math.PI })] }), _jsx(Txt, { "x": cx, "y": cy + 1.22 * r + 23, "w": w * .48, "id": "polarization", "c": teal, "size": 16, "text": 'ψ = ' + p.angle + '°' + (wait ? '' : zh ? ' · 偏振轴' : ' · Polarization') }), _jsx("path", { "d": `M${ox + L} ${oy}h${-L}v${-L}`, "stroke": muted, "strokeWidth": 5, "strokeDasharray": "6 5", "fill": "none" }), _jsx("path", { "d": `M${ox + L} ${oy - 12}v24M${ox - 12} ${oy - L}h24`, "stroke": muted, "strokeWidth": 2.1, "fill": "none" }), !wait && _jsxs("g", { children: [_jsx("path", { "d": `M${ox} ${oy}H${rx}m0 -11v22`, "stroke": blue, "strokeWidth": 4.4, "fill": "none" }), _jsx("path", { "d": `M${ox} ${oy}V${ry}m-11 0h22`, "stroke": teal, "strokeWidth": 4.4, "fill": "none" })] }), _jsx("path", { "d": `M${ox - 8} ${oy + 8}l16 -16`, "stroke": ink, "strokeWidth": 3.4 }), _jsx(Txt, { "x": w * .778, "y": oy + 32, "w": w * .41, "text": label('X', a.arm), "c": blue, "id": "x", "bold": true }), _jsx(Txt, { "x": w * .805, "y": cy - 17, "w": w * .36, "text": label('Y', -a.arm), "c": teal, "id": "y", "bold": true }), _jsx(Txt, { "x": w / 2, "y": reading, "w": w - 24, "text": delta, "id": "diff", "c": wait ? ink : ochre, "bold": true, "size": 19 }), !wait && _jsxs("g", { children: [_jsx(Guide, { "x": edge, "y": level, "u": w - edge, "v": level, "color": faint, "dash": false }), _jsx(Guide, { "x": w / 2, "y": level - 11, "u": w / 2, "v": axis + 4, "color": muted }), _jsx(Guide, { "x": X(-a.arm), "y": level, "u": X(a.arm), "v": level, "width": 3.4, "color": ochre, "dash": false }), _jsx(Dot, { "x": X(-a.arm), "y": level, "open": true, "c": teal, "r": 6.1 }), _jsx(Dot, { "x": X(a.arm), "y": level, "c": blue, "r": 5 }), _jsx(Txt, { "x": X(-a.arm) + (a.arm < 0 ? 17 : -17), "y": level + 6, "w": 16, "text": "Y", "c": teal, "size": 16 }), _jsx(Txt, { "x": X(a.arm) + (a.arm < 0 ? -17 : 17), "y": level + 6, "w": 16, "text": "X", "c": blue, "size": 16 })] }), _jsx(Guide, { "x": edge, "y": axis, "u": w - edge, "v": axis, "color": muted, "dash": false }), [-span, 0, span].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": X(v), "y": axis - 6, "u": X(v), "v": axis + 6, "dash": false }), _jsx(Txt, { "x": X(v), "y": axis + 26, "w": edge * 2 - 8, "text": clean(v, 5), "size": 16 })] })), (!mark || mark.phase === 'done') && _jsx("circle", { "data-answer": "", "cx": X(a.diff), "cy": axis, "r": 6.8, "stroke": paper, "strokeWidth": 1.4, "fill": ochre, ...spot('difference', delta) }), mark?.value !== undefined && _jsx("circle", { "data-mark": "", "cx": X(mark.value), "cy": axis, "r": 11.5, "stroke": warm, "strokeWidth": 2.5, "strokeDasharray": "5 3", "fill": "none", ...spot('guess', mark.describe(mark.value)) }), _jsx(PlaceOnAxis, { "x": edge, "y": axis - 26, "width": w - edge * 2, "height": 52, "zero": w / 2, "unit": unit })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */