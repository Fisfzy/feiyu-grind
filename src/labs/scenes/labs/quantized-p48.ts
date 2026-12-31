// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/quantized-p48.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {countCloud,orbitalShape,samples} from "../../../core/model/lecture/labs/quantized.js";
import {digits,niceTop} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {extent,Label,Options,Tap} from "./step-paper.js";
const print = 'var(--lab-print)';
const pale = 'color-mix(in srgb, var(--lab-blue) 54%, var(--lab-paper))';
// A/B 的两幅投影和两张曲线各自共用刻度。换样本或回拨都不重新取景。
function scale({ p, counterpart: b, compact }: SceneProps) {
    const outer = Math.max(p.radius!, b?.radius ?? 0);
    const broad = p.state || b?.state;
    const limit = broad && outer <= 12 ? 12 : Math.max(5, niceTop(outer));
    const high = (!p.state || b?.state === 0) ? .6 : .22;
    const cx = compact ? 94 : 143, cy = compact ? 166 : 146, half = compact ? 87 : 105;
    const unit = half / Math.max(broad ? 10 : 3.6, 1.05 * outer);
    const left = compact ? 223 : 323, right = compact ? 378 : 610, top = compact ? 113 : 73, base = compact ? 236 : 213;
    const X = (d: number) => left + (right - left) * d / limit;
    const Y = (v: number) => base - (base - top) * v / high;
    return { limit, high, cx, cy, half, unit, left, right, top, base, X, Y };
}
type Scale = ReturnType<typeof scale>;
function Cloud({ scene, g }: {
    scene: SceneProps;
    g: Scale;
}) {
    const { p, t, zh, compact } = scene, q = p.state!, r = p.radius!;
    const { cx, cy, half, unit } = g, rim = r * unit;
    const dots = samples(p).slice(0, countCloud(t));
    let inside = 0, extra = 0;
    const near: string[] = [], far: string[] = [], projectedOnly: string[] = [];
    for (const d of dots) {
        // d.r 是抽样的三维半径。xz 距离只用来找“看似在圈内”的球外点，裁切也在计数之后。
        const within = d.r <= r, overlap = !within && Math.hypot(d.x, d.z) <= r;
        if (within)
            inside++;
        if (overlap)
            extra++;
        const x = d.x * unit, z = d.z * unit;
        if (Math.abs(x) > cx - 6 || Math.abs(z) > half)
            continue;
        const layer = within ? near : overlap ? projectedOnly : far;
        layer.push(`M${(cx + x).toFixed(2)} ${(cy - z).toFixed(2)}h.01`);
    }
    const hollow = projectedOnly.join(' ');
    const title = zh ? '球内样本' : 'Samples inside';
    const count = dots.length ? `${inside} / ${dots.length}` : (zh ? '还没测' : 'No samples');
    const word = title + ' ' + count;
    const note = !dots.length ? (zh ? '每个点代表一次独立测量。' : 'Each dot is one measurement.') :
        !r ? (zh ? '半径为 0，球缩成了一个点。' : 'At r = 0 the sphere is a point.') :
            !extra ? (zh ? '蓝点按到原子核的三维距离筛选。' : 'Blue dots use 3D distance.') :
                zh ? `圈内 ${inside + extra} 点，${extra} 个空心点在球外。` : `${inside + extra} in circle, ${extra} outside sphere.`;
    const plane = zh ? '节面 z = 0' : 'Nodal plane at z = 0';
    const node = zh ? '径向节点球面 r = 2 a₀' : 'Nodal sphere at r = 2 a₀';
    const span = compact ? 83 : 119;
    const noteX = compact ? 200 : cx, noteY = compact ? 354 : 305;
    const size = Math.min(compact ? 18 : 16, (compact ? 365 : 256) / extent(note));
    const start = noteX + (extra ? 10 : 0) - extent(note) * size / 2;
    return _jsxs("g", { "role": "group", "aria-label": word + ' · ' + note, children: [compact && _jsx(Tag, { "x": cx, "y": 62, "size": 17, "strong": true, "color": print, children: zh ? '位置投影 · xz' : 'xz projection' }), _jsx(Guide, { "x": cx, "y": cy - half, "u": cx, "v": cy + half, "color": faint }), q !== 2 && _jsx(Guide, { "x": cx - span, "y": cy, "u": cx + span, "v": cy, "color": faint }), _jsxs("g", { ...spot('cloud', word), children: [_jsx("path", { "d": far.join(' '), "stroke": pale, "strokeWidth": compact ? 2.9 : 3.35, "strokeLinecap": "round" }), r > 0 && _jsx("circle", { "cx": cx, "cy": cy, "r": rim, "fill": blue, "fillOpacity": ".095" }), _jsx("path", { "d": near.join(' '), "stroke": blue, "strokeWidth": compact ? 3.6 : 4.2, "strokeLinecap": "round" }), extra > 0 && _jsxs("g", { "strokeLinecap": "round", children: [_jsx("path", { "d": hollow, "stroke": warm, "strokeWidth": compact ? 3.1 : 3.7 }), _jsx("path", { "d": hollow, "stroke": paper, "strokeWidth": compact ? 1.65 : 2 })] }), r > 0 && _jsx("circle", { "cx": cx, "cy": cy, "r": rim, "fill": "none", "stroke": blue, "strokeWidth": 2.1, "strokeDasharray": "6 3.5" })] }), _jsx(Tag, { "x": cx - 10, "y": cy - half + 10, "color": muted, "size": 16, children: "z" }), _jsx(Tag, { "x": cx + span - 1, "y": cy - 8, "color": muted, "size": 16, children: "x" }), q === 1 && _jsx("circle", { "cx": cx, "cy": cy, "r": 2 * unit, "stroke": teal, "fill": "none", "strokeWidth": 2.5, "strokeDasharray": "2 4", ...spot('node', node, 'line') }), q === 2 && _jsx("path", { "d": `M${cx - span} ${cy}h${2 * span}`, "stroke": teal, "strokeWidth": 2.2, "strokeDasharray": "8 4", ...spot('node', plane, 'line') }), _jsx("circle", { "cx": cx, "cy": cy, "r": 3.8, "fill": warm, "stroke": paper, "strokeWidth": 1.3, ...spot('nucleus', zh ? '原子核' : 'Nucleus') }), compact ? _jsxs("g", { children: [_jsx(Tag, { "x": cx, "y": 289, "size": 17, "strong": true, children: title }), _jsx(Tag, { "x": cx, "y": 318, "size": 23, "color": blue, "strong": true, "id": "sample", "word": word, children: count })] }) : _jsx(Label, { "x": cx, "y": 273, "width": 277, "text": word, "id": "sample", "tone": blue, "size": 21, "strong": true }), _jsxs("g", { ...spot('projection', note), children: [extra > 0 && _jsx("circle", { "cx": start - 13, "cy": noteY - size * .36, "r": 4.8, "fill": paper, "stroke": warm, "strokeWidth": 2.8 }), _jsx(Tag, { "x": start, "y": noteY, "anchor": "start", "size": size, children: note })] })] });
}
function Radial({ scene, g }: {
    scene: SceneProps;
    g: Scale;
}) {
    const { p, zh, compact, uid } = scene, q = p.state!, r = p.radius!, a = orbitalShape(q, r);
    const { X, Y, left, right, top, base, limit, high } = g;
    const xr = X(r), yr = Y(a.radial), mid = (left + right) / 2, level = high === .6 ? .5 : .2;
    const feature = q === 0 ? 1 : q === 1 ? 2 : 4, fx = X(feature), fy = Y(orbitalShape(q, feature).radial);
    const name = (q === 1 ? (zh ? '节点在 ' : 'Node at ') : (zh ? '峰值在 ' : 'Peak at ')) + feature + ' a₀';
    const density = zh ? '径向概率密度' : 'Radial density';
    const radius = 'r = ' + digits(r, 5) + ' a₀';
    const probability = a.inside > .9999 ? '>99.99%' : digits(a.inside * 100, 4) + '%';
    const numberSize = Math.min(24, 176 / probability.length);
    const theory = zh ? '理论概率 = 阴影面积' : 'Theoretical P = area';
    const area = zh ? '阴影面积' : 'Shaded area';
    const word = (zh ? '理论球内概率 ' : 'Theoretical probability inside ') + probability;
    const reason = q === 1 ? (zh ? '离核 2 a₀ 的整个球面都是节点。' : 'The whole sphere at 2 a₀ is a node.') :
        q === 2 ? (zh ? '穿过核的 z = 0 平面是节面。' : 'The z = 0 plane is a node.') :
            (zh ? '离核越远，等厚球壳的体积越大。' : 'Shells of equal thickness grow in volume.');
    // 高度与面积共用同一条折线；在选中半径、峰值或节点处精确取值。
    const end = Math.min(limit, 64);
    const grid = seq(241).map(i => i * end / 240);
    const points = [...grid, feature, r, limit].sort((u, v) => u - v);
    const curve = points.map(u => X(u) + ',' + Y(orbitalShape(q, u).radial));
    const fill = curve.slice(0, points.lastIndexOf(r) + 1).join(' ') + ` ${xr},${base}`;
    const n = limit >= 100 ? 2 : limit % 5 === 0 ? 5 : limit % 6 === 0 ? 6 : limit % 4 === 0 ? 4 : 3;
    const markX = Math.max(fx, left + 45), markY = compact ? 90 : 52;
    const ty = compact ? 318 : 273, tx = compact ? 297 : 545;
    return _jsxs("g", { "role": "group", "aria-label": density + ' · ' + name + ' · ' + radius + ' · ' + word, children: [_jsx(Tag, { "x": compact ? mid : left - 14, "anchor": compact ? 'middle' : 'start', "y": compact ? 62 : 26, "size": compact ? 16 : 18, "strong": true, "color": print, children: density + ' / a₀⁻¹' }), _jsx(Tag, { "x": compact ? 389 : 626, "anchor": "end", "y": 26, "size": 19, "strong": true, "color": blue, "id": "radius", "word": radius, children: radius }), _jsx(Guide, { "x": left, "y": Y(level), "u": right, "v": Y(level), "color": faint }), _jsx(Tag, { "x": left - 7, "y": Y(level) + 5, "size": 15, "color": muted, "anchor": "end", children: level }), r > 0 && _jsxs("g", { ...spot('area', area + ' · ' + word), children: [_jsx("defs", { children: _jsxs("pattern", { "id": uid + '-p48', "width": "5", "height": "5", "patternUnits": "userSpaceOnUse", "patternTransform": "rotate(25)", children: [_jsx("rect", { "width": "5", "height": "5", "fill": blue, "opacity": ".18" }), _jsx("circle", { "cx": "2.5", "cy": "2.5", "r": ".95", "fill": blue, "opacity": ".46" })] }) }), _jsx("polygon", { "points": fill, "fill": `url(#${uid}-p48)` })] }), _jsx(Guide, { "x": left, "y": top, "u": left, "v": base, "dash": false }), _jsx(Guide, { "x": left, "y": base, "u": right, "v": base, "color": print, "dash": false, "width": 1.8 }), seq(n + 1).map(i => {
                const v = i * limit / n, x = X(v);
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": x, "y": base, "u": x, "v": base + 4, "color": print, "dash": false }), _jsx(Tag, { "x": x, "y": base + 22, "color": muted, "size": 16, "anchor": i === n && limit >= 1000 ? 'end' : 'middle', children: digits(v, 3) })] });
            }), _jsx(Tag, { "x": right + 14, "y": base - 25, "anchor": "end", "color": muted, "size": 16, children: "r / a\u2080" }), _jsx("polyline", { "points": curve.join(' '), "stroke": blue, "fill": "none", "strokeWidth": 3.1, ...spot('shell', density + ' ' + digits(a.radial, 6) + ' / a₀', 'line') }), _jsxs("g", { ...spot('feature', name), children: [_jsx(Tag, { "x": markX, "y": markY, "size": 16, "color": teal, "strong": true, children: name }), _jsx(Guide, { "x": fx, "y": markY + 7, "u": fx, "v": fy - 7, "color": teal, "dash": q === 1, "width": 1.6 }), _jsx("circle", { "cx": fx, "cy": fy, "r": 5, "fill": paper, "stroke": teal, "strokeWidth": 2.4 })] }), _jsx(Tap, { "x": markX, "y": markY - 6, "w": 105, "h": 32, "control": "radius", "value": feature, "at": "keep", "label": (zh ? '选择半径，' : 'Set radius, ') + name }), _jsx(Guide, { "x": xr, "y": yr, "u": xr, "v": base, "color": warm, "width": 2.2 }), _jsx(Pin, { "x": xr, "y": yr, "id": "r", "word": radius, "color": warm, "r": 7.4 }), _jsx(Drag, { "cx": xr, "cy": yr, "r": 24, "control": "radius", "fixed": true, "at": "keep", "value": x => (x - left) * limit / (right - left) }), _jsxs("g", { ...spot('theory', word), children: [compact ? _jsx(Label, { "x": tx, "y": 289, "width": 196, "size": 17, "text": theory, "strong": true }) : _jsx(Label, { "x": 390, "y": ty, "width": 177, "size": 18, "text": theory, "strong": true }), _jsx("path", { "d": `M${tx - 56} ${ty + 3}l4-10 108-2-4 11z`, "fill": amber }), _jsx("text", { "x": tx, "y": ty, "textAnchor": "middle", "fontSize": numberSize, "fontWeight": 680, "className": "dt2-lab-bare", "fill": "color-mix(in srgb, var(--lab-print) 55%, var(--lab-ink))", children: probability })] }), _jsx(Label, { "x": compact ? 200 : 461, "y": compact ? 385 : 305, "width": compact ? 390 : 336, "text": reason, "size": compact ? 18 : 16, "tone": ink, "id": "explain" })] });
}
export function Hydrogen(scene: SceneProps) {
    const { compact, p } = scene, g = scale(scene);
    return _jsxs("g", { children: [_jsx(Options, { "x": 8, "y": 26, "w": compact ? 214 : 270, "control": "state", "selected": p.state!, "items": ['1s', '2s', '2p z'] }), _jsx(Cloud, { "scene": scene, "g": g }), _jsx(Radial, { "scene": scene, "g": g })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */