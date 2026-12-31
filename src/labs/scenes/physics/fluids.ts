// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/fluids.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { digits, niceTop } from "../../../core/model/lecture/physics/controls.js";
import { pressureAt } from "../../../core/model/lecture/physics/fluids.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { spot } from "../../native/shims.js";
import type { ReactNode } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Buoyancy } from "./buoyancy.js";
import { Drag } from "./drag.js";
import { blue, Glass, gold, ink, Liquid, Marker, muted, paper, range, teal, tint, warm } from "./fluids-glass.js";
import { Gas, Heat, Phase } from "./fluids-heat.js";
import { Arrow } from "./marks.js";
export function FluidsScene(props: SceneProps): ReactNode {
    switch (props.name) {
        case 'buoyancy': return _jsx(Buoyancy, { ...props });
        case 'pressure': return _jsx(Pressure, { ...props });
        case 'heat': return _jsx(Heat, { ...props });
        case 'gas': return _jsx(Gas, { ...props });
        case 'phase': return _jsx(Phase, { ...props });
        default: return null;
    }
}
function Gauge({ gauge, dial, x, y, compact }: {
    gauge: number;
    dial: number;
    x: number;
    y: number;
    compact: boolean;
}): ReactNode {
    const angle = (v: number) => 135 + v * 270 / 150;
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${compact ? .72 : .92})`, children: [_jsx("path", { "d": "M-118-11h-14l-5 5v12l5 5h14", "stroke": ink, "strokeWidth": 2.6, "fill": tint(gold, 47) }), _jsx("path", { "d": "M-129-9v18m5-18v18", "stroke": gold, "strokeWidth": 2 }), _jsx("circle", { "cx": 3, "cy": 5, "r": 117, "fill": ink, "opacity": ".09" }), _jsx("circle", { "r": 116, "fill": tint(muted, 24), "stroke": ink, "strokeWidth": 3 }), _jsx("path", { "d": "M-110-8A110 110 0 0 1 66-88", "stroke": paper, "strokeWidth": 6, "fill": "none" }), _jsx("path", { "d": "M108 20A110 110 0 0 1 -45 101", "stroke": muted, "opacity": ".64", "strokeWidth": 4, "fill": "none" }), _jsx("circle", { "r": 105, "fill": paper, "stroke": ink, "strokeWidth": 1.8 }), _jsx("path", { "d": "M-68 68A96 96 0 1 1 68 68", "fill": "none", "stroke": muted, "strokeWidth": 1.2 }), range(31).map(i => _jsx("path", { "key": i, "d": i % 5 === 0 ? 'M82 0H96' : 'M90 0H96', "transform": `rotate(${angle(i * 5)})`, "stroke": i % 5 === 0 ? ink : muted, "strokeWidth": i % 5 === 0 ? 2.7 : 1.8 })), _jsxs("g", { "transform": `rotate(${angle(gauge * 150 / dial)})`, children: [_jsx("path", { "d": "M-21-4L90-1V1L-21 4Z", "fill": warm }), _jsx("circle", { "cx": -19, "r": 5, "fill": warm })] }), [0, 50, 100, 150].map(v => _jsx("text", { "key": v, "transform": `rotate(${angle(v)}) translate(62) rotate(${-angle(v)})`, "textAnchor": "middle", "y": 6, "fontSize": dial >= 1000 ? 16 : compact ? 20 : 18, children: digits(v * dial / 150) })), _jsx("circle", { "r": 10, "fill": ink }), _jsx("circle", { "r": 5, "fill": tint(muted, 34) }), _jsx("path", { "d": "M-2 2L2-2", "stroke": ink, "strokeWidth": 2 }), _jsx("text", { "textAnchor": "middle", "y": 83, "fill": muted, "fontSize": compact ? 22 : 18, children: "kPa" })] });
}
function Pressure({ p, t, uid, zh, rulers, compact = false }: SceneProps): ReactNode {
    const { depth, gauge, absolute, liquid, gravity } = pressureAt(p, t);
    // 表盘量程按整把深度尺计算。指针不因下潜绕回 0，刻度不会追着探头走。
    const metres = niceTop(rulers?.find(c => c.key === 'depth')?.max ?? Math.max(10, p.depth!));
    const dial = 3 * niceTop(liquid * gravity * metres / 3000);
    const l = 26, r = compact ? 177 : 306, floor = compact ? 338 : 289;
    const surface = compact ? 91 : 73, step = (floor - surface - 54) / metres;
    const x = compact ? 126 : 171, y = surface + step * depth;
    const gx = compact ? 298 : 474, gy = compact ? 154 : 127;
    const gaugeTag = spot('lab-gauge', `${zh ? '表压' : 'Gauge'} ${gauge.toFixed(2)} kPa · ${zh ? '绝对压强' : 'Absolute'} ${absolute.toFixed(3)} kPa`);
    const probe = spot('lab-probe', `${zh ? '探头深度' : 'Probe depth'} ${depth.toFixed(2)} m · ${zh ? '表压' : 'Gauge'} ${gauge.toFixed(2)} kPa`);
    const joint = gx - (compact ? 97 : 125);
    return _jsxs("g", { children: [_jsxs(Glass, { "l": l, "r": r, "top": surface - 26, "bottom": floor, children: [_jsx(Liquid, { "id": uid + '-water', "l": l, "r": r, "level": surface, "floor": floor, "color": tint(blue, 35, teal) }), range(21).map(i => _jsxs("g", { "key": i, "transform": `translate(${l + 4} ${surface + i * step * metres / 20})`, children: [_jsx("path", { "d": i % 2 === 0 ? 'M0 0h15' : 'M0 0h7', "stroke": muted, "strokeWidth": 1.7 }), i % 10 === 0 && _jsxs("text", { "x": 19, "y": i === 0 ? -6 : 5, "fontSize": compact ? 15 : 17, children: [digits(i * metres / 20), "m"] })] })), depth > 0 && _jsx("path", { "d": `M${r - 25} ${surface}h6V${y}h-6`, "stroke": teal, "strokeWidth": 2, "fill": "none" }), _jsx("path", { "d": `M${x} ${y}H${r - 19}`, "stroke": teal, "strokeWidth": 1.6, "strokeDasharray": "4 6" })] }), _jsx("path", { "d": `M${x} ${y}V${surface - 36}C${x} -6 ${r + 22} 4 ${r + 17} ${surface - 16}S${joint - 13} ${gy} ${joint} ${gy}`, "fill": "none", "stroke": ink, "strokeWidth": 3 }), _jsxs("g", { ...probe, "transform": `translate(${x} ${y})`, children: [_jsx("path", { "d": "M-5-13V-22H5V-13Z", "fill": tint(muted, 60), "stroke": ink, "strokeWidth": 2 }), _jsx("circle", { "r": 17, "fill": tint(muted, 30), "stroke": ink, "strokeWidth": 2.4 }), _jsx("circle", { "r": 11.8, "fill": blue, "stroke": paper, "strokeWidth": 1.7 }), _jsx("path", { "d": "M-7-2q1-6 7-6", "stroke": paper, "strokeWidth": 2.4, "fill": "none", "opacity": ".84" }), [0, 90, 180, 270].map(rot => _jsx("g", { "key": rot, "transform": `rotate(${rot})`, children: _jsx(Arrow, { "x1": 22 + gauge * 150 / dial * (compact ? .127 : .22), "y1": 0, "x2": 22, "y2": 0, "color": blue, "width": 2.7 }) }))] }), _jsxs("text", { "data-detail": "", ...probe, "x": compact ? x - 10 : 239, "y": compact ? 380 : 61, "textAnchor": "middle", "fill": teal, "fontWeight": 600, children: [depth.toFixed(2), "m"] }), _jsx("g", { ...gaugeTag, children: _jsx(Gauge, { "gauge": gauge, "dial": dial, "x": gx, "y": gy, "compact": compact }) }), _jsxs("g", { "data-detail": "", ...gaugeTag, "transform": `translate(${gx} ${compact ? 296 : 270})`, "textAnchor": "middle", children: [_jsx(Marker, { "x": 0, "y": 0, "w": compact ? 132 : 193 }), _jsxs("text", { "className": "dt2-lab-bare", "fontWeight": 640, "fontSize": 21, children: [!compact && (zh ? '表压 ' : 'Gauge '), digits(gauge, 5), "kPa"] }), compact && _jsx("text", { "y": -28, "fill": muted, children: zh ? '表压' : 'Gauge pressure' }), _jsxs("text", { "y": compact ? 35 : 32, "fontSize": 17, "fill": muted, children: [zh ? '绝对压强' : 'Absolute', _jsxs("tspan", { "x": compact ? 0 : undefined, "dy": compact ? 23 : 0, children: [absolute.toFixed(3), "kPa"] })] })] }), _jsx(Drag, { "cx": x, "cy": y, "r": 28, "control": "depth", "at": "end", "value": (_, py) => (py - surface) / step })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */