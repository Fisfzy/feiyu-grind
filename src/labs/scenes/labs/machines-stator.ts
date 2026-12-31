// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/machines-stator.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { fmt } from "../../../core/model/lecture/labs/lab-kit.js";
import { windingSides } from "../../../core/model/lecture/labs/machines.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { band,polar } from "./drive-paper.js";
import { print } from "./p18-ink.js";
import { blue,ink,paper,PlaceOnAxis,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm } from "./paper.js";
import { Label,Tap } from "./step-paper.js";
const name = ['A', 'B', 'C'];
const phaseColour = [blue, teal, warm];
export function Iron({ v, x, y, r, time }: {
    v: SceneProps;
    x: number;
    y: number;
    r: number;
    time: number;
}) {
    const { p, zh } = v;
    const wires = windingSides(p, time), pairs = p.pairs!;
    const aperture = Math.min(10, 20 / pairs), bore = Math.min(8.2, 23 / pairs);
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${r / 96})`, "data-stator": pairs, children: [_jsx("circle", { "r": 102.3, "fill": "#a7c1ec", "stroke": print, "strokeWidth": 1.9 }), _jsx("circle", { "r": 100, "fill": "none", "stroke": "#f7faff", "strokeWidth": 1.6 }), _jsx("circle", { "r": 94, "fill": "none", "stroke": "#243f8a", "strokeWidth": 9, "strokeOpacity": ".32", "strokeDasharray": "1 3" }), _jsx("circle", { "r": 80, "fill": paper, "stroke": print, "strokeWidth": 2 }), wires.map(({ phase, degrees, current }, i) => {
                const a = name[phase]!, colour = phaseColour[phase]!, direction = current === 0 ? (zh ? '零电流' : 'zero') :
                    current > 0 ? (zh ? '朝外' : 'out') : (zh ? '朝里' : 'in');
                const [u, b] = polar(90, degrees), size = bore * .59;
                return _jsxs("g", { "key": i, "data-winding": a, ...spot('slot-' + i, `${a} · ${direction} · ${fmt(Math.abs(current))}`), children: [_jsx("path", { "d": band(79, 98, degrees - aperture * .5, degrees + aperture * .5), "stroke": "#244487", "strokeWidth": 1, "fill": "#7694ca" }), _jsx("circle", { "cx": u, "cy": b, "r": bore + 1.2, "fill": paper, "stroke": "#233c80", "strokeWidth": 1 }), _jsx("circle", { "cx": u, "cy": b, "r": bore, "fill": colour, "fillOpacity": .18 + Math.abs(current) * .64 }), current > 0 ? _jsx("circle", { "cx": u, "cy": b, "r": size * .77, "fill": ink, "stroke": paper, "strokeWidth": .94 }) :
                            current < 0 ? _jsx("g", { "transform": `translate(${u} ${b})`, "strokeLinecap": "round", children: [paper, ink].map((col, n) => _jsx("path", { "key": col, "d": `M${-size} ${-size}L${size} ${size}M${-size} ${size}L${size} ${-size}`, "fill": "none", "stroke": col, "strokeWidth": n ? 1.9 : 3.2 })) }) : null] });
            })] });
}
export function AngleMark({ v, x, y, r }: {
    v: SceneProps;
    x: number;
    y: number;
    r: number;
}) {
    const m = useMark();
    if (!m)
        return null;
    const { zh } = v;
    const val = m.value ?? 0, [u, b] = polar(83, val);
    const wait = waitingForMark(m);
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${r / 96})`, children: [wait && _jsxs("g", { children: [_jsx("path", { "d": "M0 -69A69 69 0 0 1 0 69", "stroke": blue, "fill": "none", "strokeWidth": 2, "strokeDasharray": "2 4" }), [-90, -45, 0, 45, 90].map(i => {
                        const [u, b] = polar(65, i), [dx, dy] = polar(71, i);
                        return _jsx("path", { "key": i, "d": `M${u} ${b}L${dx} ${dy}`, "stroke": blue, "strokeWidth": 2 });
                    }), _jsx(Tag, { "x": -18, "y": -41, "size": 17, "color": ink, children: "+90\u00B0" }), _jsx(Tag, { "x": -18, "y": 53, "size": 17, "color": ink, children: "\u221290\u00B0" })] }), m.value !== undefined && _jsxs("g", { ...spot('your-angle', (zh ? '你标的角度 ' : 'Your angle ') + fmt(val) + '°'), "data-mark": "", children: [_jsx("path", { "d": `M0 0L${u} ${b}`, "stroke": warm, "strokeDasharray": "3 4", "strokeWidth": 2.7 }), _jsx("g", { "transform": `rotate(${-val})`, children: _jsx("path", { "d": "M76 0L91-8V8Z", "fill": warm, "stroke": paper, "strokeWidth": 2 }) })] }), _jsx(PlaceOnAxis, { "x": -16, "y": -112, "width": 132, "height": 224, "zero": 0, "unit": 1, "vertical": true, "project": (u, b) => Math.atan2(-b, Math.max(0, u)) * 180 / Math.PI })] });
}
export function PoleCount({ v, x, y, w }: {
    v: SceneProps;
    x: number;
    y: number;
    w: number;
}) {
    const { zh, p } = v, k = p.pairs!;
    const title = zh ? `${k} 对磁极` : `${k} pole pair${k === 1 ? '' : 's'}`;
    return _jsxs("g", { children: [_jsx(Label, { "x": x, "y": y, "width": v.trying ? w - 76 : w - 8, "text": title, "tone": print, "size": 16, "strong": true }), v.trying && [-1, 1].map(d => {
                const i = k + d, enabled = i >= 1 && i <= 8, u = x + d * Math.min(77, w / 2 - 21);
                return _jsxs("g", { "key": d, "opacity": enabled ? 1 : .3, children: [_jsx(Tag, { "x": u, "y": y + 1, "color": blue, "size": 23, "strong": true, children: d < 0 ? '−' : '+' }), enabled && _jsx(Tap, { "x": u, "y": y - 5, "w": 38, "h": 34, "label": zh ? `调成 ${i} 对磁极` : `Use ${i} pole pairs`, "control": "pairs", "at": "keep", "value": i })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */