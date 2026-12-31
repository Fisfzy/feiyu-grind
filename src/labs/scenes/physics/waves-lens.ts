// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/waves-lens.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { imageOf } from "../../../core/model/lecture/physics/waves.js";
import { spot } from "../../native/shims.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Drag } from "./drag.js";
import { blue, guide, ink, muted, paper, rounded, Stroke, teal, warm, wash } from "./waves-art.js";
function Flag({ x, base, h, cloth, size, name, id }: {
    name: string;
    id: string;
    x: number;
    base: number;
    h: number;
    cloth: string;
    size: number;
}) {
    const s = Math.sign(h);
    return _jsxs("g", { "transform": `translate(${x} ${base}) scale(${s})`, "stroke": ink, children: [_jsx("path", { ...spot(`lab-pole-${id}`, name, 'line'), "d": `M-6 0H6M0 0V${-Math.abs(h)}`, "fill": "none", "strokeWidth": 2.5 }), _jsxs("g", { ...spot(`lab-flag-${id}`, name), "transform": `translate(0 ${-Math.abs(h)}) scale(${size})`, children: [_jsx("path", { "d": "M0 4C-9 0 -15 10 -29 4L-21 13L-29 23C-14 27 -10 16 0 22Z", "fill": cloth, "strokeWidth": 1.7 }), _jsx("path", { "d": "M-20 9Q-12 10 -5 6 M-19 21L-6 17", "stroke": paper, "strokeWidth": 2, "fill": "none", "opacity": 0.7 }), _jsx("path", { "d": "M-10 4Q-16 10 -11 21L-5 19L-6 4Z", "fill": ink, "opacity": 0.18, "stroke": "none" })] }), _jsx("circle", { "cy": -Math.abs(h), "r": 3.5, "strokeWidth": 1.7, "fill": cloth })] });
}
export function Lens({ p, t, zh, rulers, compact }: SceneProps) {
    const u = p.distance!, f = p.focal!;
    const w = compact ? 400 : 640, y = compact ? 199 : 155;
    const image = imageOf(p);
    const virtual = image !== null && image.v < 0;
    const inView = image !== null && Math.abs(image.v) <= 5 * f;
    const v = inView ? image.v : 0;
    // 旗杆在固定的拖动区内。其余部分按薄透镜成像关系重排，让焦点和像都留在纸面。
    const rail = rulers?.find(c => c.key === 'distance');
    const near = rail?.min ?? .4 * u, far = rail?.max ?? 1.6 * u;
    const step = (compact ? 123 : 211) / (far - near);
    const x0 = 56 + (far - u) * step;
    const extent = Math.max(f, -v);
    const unit = Math.min((w - 45 - x0) / (u + Math.max(v, f)), extent > u ? (x0 - 33) / (extent - u) : Infinity);
    const cx = x0 + u * unit, x1 = cx + v * unit;
    const h = (compact ? 105 : 82) / Math.max(1, Math.abs(v / u));
    const r = compact ? 125 : 102;
    const caption = !image ? (zh ? '平行出射' : 'Parallel rays') : !inView ? (zh ? '像在画面外' : 'Image off screen')
        : virtual ? (zh ? '正立虚像' : 'Upright virtual image') : (zh ? '倒立实像' : 'Inverted real image');
    const objectName = zh ? `小旗，物距 ${u} cm` : `Flag, object distance ${u} cm`;
    const imageName = image ? `${caption} · v = ${rounded(image.v)} cm, m = ${rounded(image.m)}` : caption;
    const rays = [{ y0: y - h, slope: h / (f * unit), color: blue }, { y0: y, slope: h / (u * unit), color: teal }];
    const floor = compact ? 359 : 286;
    const size = Math.min(1, h / 36, inView ? 1 / Math.abs(image.m) : 1);
    const ruler = cx - x0;
    const center = Math.max(78, (x0 + cx) / 2), gap = Math.min(55, ruler / 2);
    const labelY = floor + (ruler < 134 ? 19 : 0);
    return _jsxs("g", { children: [_jsx("text", { ...spot('lab-object', objectName), "x": 24, "y": 33, "fontWeight": 600, "fill": warm, children: zh ? '物体' : 'Object' }), _jsx("text", { ...spot('lab-image', imageName), "x": w - 24, "y": 33, "fill": ink, "textAnchor": "end", "fontWeight": 600, children: caption }), _jsx("path", { "d": `M15 ${y} H${w - 15}`, "stroke": muted, "strokeWidth": 1.3 }), _jsxs("g", { "transform": `translate(${cx} ${y})`, children: [_jsx("path", { ...spot('lab-lens', `${zh ? '凸透镜' : 'Converging lens'} · f = ${f} cm`, 'weak'), "d": `M2 ${-r} q37 ${r} 0 ${r * 2} h-4 q-37 ${-r} 0 ${-r * 2}Z`, "fill": wash, "stroke": "var(--lab-print)", "strokeWidth": 1.8 }), _jsx("path", { "d": `M0 ${-r} q37 ${r} 0 ${r * 2} q-37 ${-r} 0 ${-r * 2}Z`, "fill": blue, "opacity": 0.13 }), _jsx("path", { "d": `M0 ${-r + 10} Q-26 -10 -8 ${r - 32}`, "stroke": paper, "strokeWidth": 4, "fill": "none" }), _jsx("path", { "d": `M8 ${-r + 43} Q26 7 3 ${r - 10} M12 -20l4 -6 M12 -13l5 -7 M12 -6l5 -5`, "stroke": blue, "opacity": 0.48, "strokeWidth": 1.5, "fill": "none" }), _jsx("path", { "d": `M0 ${-r - 5}V${r + 4}`, "stroke": muted, "strokeDasharray": "4 5" }), _jsx("circle", { ...spot('lab-center', zh ? '光心' : 'Optical center'), "r": 3.2, "fill": ink })] }), [-1, 1].map((sign) => {
                const x = cx + sign * f * unit;
                return _jsxs("g", { "key": sign, ...spot(sign < 0 ? 'lab-f1' : 'lab-f2', `${zh ? '焦点' : 'Focus'} ${sign < 0 ? 'F₁' : 'F₂'} · f = ${f} cm`), children: [_jsx("path", { "d": `M${x} ${y - 5} v10`, "strokeWidth": 2, "stroke": ink }), _jsx("text", { "x": x, "y": y + (sign > 0 ? -14 : Math.abs(x - x0) < 31 ? 43 : 27), "textAnchor": "middle", "fontStyle": "italic", children: sign < 0 ? 'F₁' : 'F₂' })] });
            }), rays.map(({ y0, slope, color }, i) => {
                const ray = i ? (zh ? '通过光心的光线' : 'Ray through the center') : (zh ? '平行主轴入射、出射经过焦点的光线' : 'Parallel incident ray refracted through the focus');
                const end = Math.min(w - 13, cx + (y + r - y0) / slope);
                const x = x0 + (t % 3) / 3 * (end - x0);
                const onRay = (px: number) => (px < cx ? y - h + (y0 - y + h) * (px - x0) / (cx - x0) : y0 + (px - cx) * slope);
                const back = inView ? x1 : Math.max(24, cx - (y0 - (y - r)) / slope);
                const tip = cx + (end - cx) * 0.55;
                return _jsxs("g", { "key": color, "stroke": color, "fill": "none", children: [virtual && _jsx("line", { ...spot(`lab-extension-${i}`, `${zh ? '反向延长线' : 'Backward extension'} · ${ray}`, 'line'), "x1": cx, "y1": y0, "x2": back, "y2": y0 + (back - cx) * slope, "strokeWidth": 1.8, "strokeDasharray": "5 6" }), _jsx("path", { ...spot(`lab-ray-${i}`, ray, 'line'), "d": `M${x0} ${y - h} L${cx} ${y0} L${end} ${onRay(end)}`, "strokeWidth": 2.35 }), _jsx("path", { "d": "M-6 -5L3 0L-6 5", "strokeWidth": 2.5, "transform": `translate(${tip} ${onRay(tip)}) rotate(${Math.atan(slope) * 180 / Math.PI})` }), _jsx("circle", { "cx": x, "cy": onRay(x), "r": 4.8, "fill": color, "stroke": paper, "strokeWidth": 1.4 })] });
            }), inView && _jsx(Flag, { "id": "image", "name": imageName, "x": x1, "base": y, "h": image.m * h, "size": Math.abs(image.m) * size, "cloth": ink }), _jsx(Flag, { "id": "object", "name": objectName, "x": x0, "base": y, "h": h, "size": size, "cloth": warm }), _jsx("path", { "d": `M${x0} ${y + 7}V${floor} M${cx} ${y + r + 4}V${floor}`, "stroke": guide, "strokeDasharray": "4 4" }), _jsx("path", { "d": `M${x0} ${floor - 7}v14m0 -7H${center - gap}M${center + gap} ${floor}H${cx}m0 -7v14`, "stroke": muted, "strokeWidth": 1.4, "fill": "none" }), ruler < 134 && _jsx("path", { "d": `M${x0} ${floor}H${cx}`, "stroke": muted, "strokeWidth": 1.4 }), _jsx(Stroke, { "x": center, "y": labelY + 1, "w": 103 }), _jsxs("text", { ...spot('lab-measure', objectName), "className": "dt2-lab-bare", "x": center, "y": labelY + 6, "textAnchor": "middle", "fontStyle": "italic", "fill": ink, children: [zh ? '物距' : 'u', _jsxs("tspan", { "data-detail": "", children: ["= ", u, "cm"] })] }), _jsx("path", { "transform": `translate(${x0} ${y + 14})`, "d": "M-15 0h30 M-10 -4L-16 0L-10 4 M10 -4L16 0L10 4", "stroke": warm, "strokeWidth": 2, "fill": "none" }), _jsx(Drag, { "cx": x0, "cy": y - h / 2, "r": Math.max(27, h / 2 + 6), "control": "distance", "value": (px) => far - (px - 56) / step })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */