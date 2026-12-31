// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-pipe.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {passage} from "../../../core/model/lecture/labs/waveflow-fluid.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Hatch,num,Trace,Txt} from "./p18-ink.js";
import {blue,Drag,Guide,ink,muted,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
export function Pipe({ p, t, zh, compact, counterpart, uid }: SceneProps) {
    const { w, h } = space(compact), a = passage(p), u = a.x(t), v = a.at(u), other = counterpart ? passage(counterpart) : a;
    const l = compact ? 57 : 72, r = w - 32, X = (f: number) => l + f * (r - l);
    const center = compact ? 105 : 82, depth = compact ? 49 : 36;
    const scale = depth / Math.sqrt(Math.max(a.a, a.b, other.a, other.b)), radius = (f: number) => scale * Math.sqrt(a.area(f));
    const shape = (s: number, b: number) => poly(80, k => {
        const f = s + (b - s) * k;
        return [X(f), center - radius(f)];
    }) + ' ' + poly(80, k => {
        const f = b + (s - b) * k;
        return [X(f), center + radius(f)];
    });
    const lip = zh ? '拖出口上边缘' : 'Drag outlet lip', track = zh ? '追踪同一份水' : 'Follow this volume';
    // 两圆重叠时按连心线的垂直平分线分配触点。出口太窄时用引线移出拖柄。
    const lipY = center - Math.max(24, radius(1)), probeX = X(u), split = uid + '-probe';
    const angle = Math.atan2(r - probeX, center - lipY) * 180 / Math.PI;
    const text = a.ok ? 'Q = ' + num(.1 * a.Q) + ' L/s' : zh ? '稳态失效 · 出口绝对压强 ≤ 0' : 'Outlet ≤ 0 · no steady flow';
    const pressure = v.pressure, dynamic = p.density! * v.u * v.u / 2000, total = p.pressure! + p.density! * a.v * a.v / 2000;
    const that = counterpart ?? p, totalB = that.pressure! + that.density! * other.v * other.v / 2000;
    const limit = Math.max(total, totalB), low = Math.min(p.pressure!, a.at(1).pressure, that.pressure!, other.at(1).pressure);
    const min = Math.max(0, Math.floor(low - (limit - low) * .28)), top = compact ? 239 : 197, base = h - 48;
    const Y = (z: number) => base - (base - top) * (z - min) / (limit - min || 1), id = uid + '-dynamic';
    const band = a.T / 9, begin = Math.min(a.T - band, Math.max(0, t - band / 2));
    const area = 'A = ' + num(v.A) + ' cm²', speed = 'v = ' + num(v.u) + ' m/s';
    const ps = (zh ? '静压 ' : 'Static ') + num(pressure), pd = (zh ? '动压 ' : 'Dynamic ') + num(dynamic);
    const name = zh ? '沿管静压' : 'Static pressure along pipe';
    return _jsxs("g", { "role": "group", "aria-label": [text, area, ...(a.ok ? [speed, ps, pd] : [])].join(' · '), children: [_jsx(Hatch, { "id": id, "c": warm, "step": 6 }), _jsx(Txt, { "x": a.ok ? w * .24 : w / 2, "y": 20, "w": w * (a.ok ? .47 : .95), "text": text, "bold": true, "c": a.ok ? ink : warm, "id": "flow" }), a.ok && _jsx(Txt, { "x": w * .74, "y": 20, "w": w * .48, "text": 'x = ' + num(v.x) + ' m', "c": teal, "id": "position" }), _jsx("polygon", { "points": shape(0, 1), "fill": blue, "fillOpacity": a.ok ? .09 : .025 }), a.ok && _jsxs("g", { ...spot('packet', (zh ? '等体积水段 ' : 'Equal volume ') + num(band * a.Q * .1) + ' L'), children: [_jsx("polygon", { "points": shape(a.x(begin), a.x(begin + band)), "fill": teal, "fillOpacity": .25, "stroke": teal, "strokeWidth": 1.4 }), seq(22).map(i => {
                        const f = a.x((t / a.T + i / 22) % 1 * a.T);
                        return _jsx("circle", { "key": i, "cx": X(f), "cy": center, "r": 3, "fill": blue, "opacity": .65 });
                    })] }), [-1, 1].map(sign => _jsx(Trace, { "key": sign, "points": poly(112, f => [X(f), center + sign * radius(f)]), "c": ink, "width": 2.5 })), [a.a, a.b].map((z, i) => _jsx(Txt, { "key": i, "x": i ? r : l, "y": (i ? lipY : center - radius(0)) - 10, "align": i ? 'end' : 'start', "text": num(z) + ' cm²', "w": w * .4, "c": muted, "size": 16, "id": 'area' + i })), lipY < center - radius(1) && _jsx(Guide, { "x": r, "y": lipY, "u": r, "v": center - radius(1), "color": teal, "dash": false }), _jsx(Dot, { "x": r, "y": lipY, "open": true, "c": teal, "r": 6, "id": "diameter", "name": lip }), _jsx(Drag, { "cx": r, "cy": lipY, "control": "outlet", "label": lip, "fixed": true, "value": (_, z) => (Math.max(0, radius(1) + lipY - z) / scale) ** 2 }), a.ok ? _jsxs("g", { children: [_jsx(Guide, { "x": X(u), "y": center - radius(u), "u": X(u), "v": center + radius(u), "color": teal, "width": 2 }), _jsx(Dot, { "x": X(u), "y": center, "c": teal, "id": "flowProbe", "name": track + ' · ' + speed, "r": 7 }), _jsx("defs", { children: _jsx("clipPath", { "id": split, children: _jsx("rect", { "x": -w, "y": 0, "width": 2 * w, "height": w, "transform": `translate(${(probeX + r) / 2} ${(center + lipY) / 2}) rotate(${angle})` }) }) }), _jsx("g", { "clipPath": `url(#${split})`, children: _jsx(Drag, { "cx": probeX, "cy": center, "control": "time", "value": x => a.time((x - l) / (r - l)), "label": track }) }), _jsx(Txt, { "x": w * .24, "y": compact ? 179 : 144, "w": w * .45, "text": area, "c": teal, "bold": true, "id": "area" }), _jsx(Txt, { "x": w * .74, "y": compact ? 179 : 144, "w": w * .45, "text": speed, "c": teal, "bold": true, "id": "speed" }), _jsx(Txt, { "x": w * .16, "y": top - 23, "w": w * .3, "text": ps, "c": blue, "id": "P", "bold": true }), _jsx(Txt, { "x": w * .34, "y": top - 23, "w": 20, "text": "+" }), _jsx(Txt, { "x": w * .52, "y": top - 23, "w": w * .3, "text": pd, "c": warm, "id": "dynamic", "bold": true }), _jsx(Txt, { "x": w * .70, "y": top - 23, "w": 20, "text": "=" }), _jsx(Txt, { "x": w * .85, "y": top - 23, "w": w * .25, "text": num(total) + ' kPa', "id": "sum", "bold": true }), _jsx("polygon", { "points": `${l},${Y(total)} ${r},${Y(total)} ${r},${base} ${l},${base}`, "fill": blue, "opacity": .22 }), _jsx("polygon", { "points": `${l},${Y(total)} ` + poly(100, f => [X(f), Y(a.at(f).pressure)]) + ` ${r},${Y(total)}`, "fill": `url(#${id})`, "strokeWidth": 0 }), _jsx(Guide, { "x": l, "y": Y(total), "u": r, "v": Y(total), "dash": false, "color": ink }), _jsx(Trace, { "points": poly(100, f => [X(f), Y(a.at(f).pressure)]), "c": blue, "id": "pressureCurve", "name": name }), _jsx(Guide, { "x": l, "y": base, "u": r, "v": base, "color": muted, "dash": false }), _jsx(Guide, { "x": X(u), "y": top - 4, "u": X(u), "v": base, "dash": false, "color": ink }), _jsx(Dot, { "x": X(u), "y": Y(pressure), "open": true, "id": "pressure", "name": ps + ' kPa' }), [total, min].map((z, i) => _jsx(Txt, { "key": i, "x": l - 9, "y": Y(z) + 5, "align": "end", "w": l - 12, "text": num(z, 4), "size": 15, "c": muted })), min > 0 && _jsx("path", { "d": `M${l - 4} ${base + 2}l8-5m-8 9l8-5`, "stroke": muted, "strokeWidth": 1.5 }), _jsx(Txt, { "x": w / 2, "y": h - 12, "w": w * .98, "size": 16, "c": muted, "text": (zh ? '青色水段 ' : 'Teal segment ') + num(band * a.Q * .1, 4) + ' L  ·  ' + (zh ? '压强轴从 ' : 'Axis starts at ') + num(min, 4) + ' kPa' })] }) : _jsxs("g", { children: [_jsx(Txt, { "x": w / 2, "y": center + depth + 22, "w": w * .92, "text": area, "id": "area" }), _jsx(Txt, { "x": w / 2, "y": center + depth + 54, "w": w * .92, "text": zh ? '稳态假设不成立，不能沿管预测。' : 'The steady model cannot predict this flow.', "c": warm, "bold": true }), _jsx(Txt, { "x": w / 2, "y": center + depth + 89, "w": w * .92, "text": zh ? '拉宽出口或降低入口流速。' : 'Widen outlet or reduce inlet speed.' })] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */