// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/fieldlab-wedge.tsx.
import {wedgeAt,wedgeScale} from "../../../core/model/lecture/labs/fieldlab-wedge.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Grain,Measure,Rail,RingHandle,sign,SplitDot,value} from "./fieldlab-paper.js";
import {Dot,ochre,Pick,print,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,Guide,ink,muted,paper,type SceneProps,seq,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
type State = ReturnType<typeof wedgeAt>;
function ForceSum({ a, compact, zh, waiting }: {
    a: State;
    compact: boolean | undefined;
    zh: boolean;
    waiting: boolean;
}) {
    const x = compact ? 53 : 450, y = compact ? 234 : 49, h = compact ? 57 : 61;
    const u = x + h * a.normal * a.s / (a.m * a.g), v = y + h - h * a.normal * a.c / (a.m * a.g);
    const left = compact ? 80 : 514;
    return _jsxs("g", { ...spot('block-forces', zh ? '滑块的合力，重力和支持力首尾相接' : 'Block forces, weight plus normal, tip to tail'), children: [_jsx(Txt, { "x": compact ? 82 : 509, "y": compact ? 222 : 24, "text": zh ? '滑块合力' : 'Block forces', "bold": true, "w": 162 }), _jsx(Arrow, { "x1": x, "y1": y, "x2": x, "y2": y + h, "color": warm }), _jsx(Txt, { "x": x - 21, "y": y + h / 2 + 5, "text": "mg", "c": warm, "w": 39 }), !waiting && _jsx(_Fragment, { children: [_jsx(Arrow, { "x1": x, "y1": y + h, "x2": u, "y2": v, "color": teal }), _jsx(Arrow, { "x1": x, "y1": y, "x2": u, "y2": v, "color": blue, "width": 3.5 }), _jsx(Txt, { "x": u + 19, "y": v + 4, "text": "\u03A3F", "c": blue, "w": 32, "size": 16, "bold": true })] }), _jsx(Dot, { "x": x, "y": y, "r": 3.4, "c": ink }), _jsx(Txt, { "x": left, "y": compact ? 314 : 57, "w": compact ? 154 : 121, "align": compact ? 'middle' : 'start', "text": 'Fₙ = ' + (waiting ? '?' : value(a.normal)) + ' N', "id": "normal", "c": teal, "bold": true }), !compact && _jsx(Txt, { "x": left, "y": 86, "w": 121, "align": "start", "text": 'mg = ' + value(a.m * a.g) + ' N', "c": warm, "size": 16 })] });
}
function Momentums({ a, peak, compact, zh, waiting }: {
    a: State;
    peak: number;
    compact: boolean | undefined;
    zh: boolean;
    waiting: boolean;
}) {
    const left = compact ? 163 : 391, right = compact ? 393 : 633, middle = left + 58, width = 51;
    const y = compact ? 245 : 157, step = compact ? 31 : 35;
    return _jsxs("g", { children: [_jsx(Txt, { "x": (left + right) / 2, "y": y - 23, "w": right - left, "text": zh ? '水平动量  kg·m/s' : 'x momentum  kg·m/s', "bold": true }), ([[zh ? '滑块' : 'Block', a.px, blue], [zh ? '楔块' : 'Wedge', a.pw, ochre], [zh ? '合计' : 'Total', a.total, teal]] as const).map(([name, v, tone], j) => {
                const Y = y + step * j;
                return _jsxs("g", { "key": j, children: [_jsx(Txt, { "x": left, "y": Y + 5, "w": 53, "text": String(name), "align": "start", "size": 16, "c": tone }), _jsx(Guide, { "x": middle + 1, "y": Y, "u": middle + 2 * width, "v": Y, "color": muted, "width": .9 }), _jsx("path", { "d": `M${middle + width} ${Y - 7}v14`, "stroke": ink, "strokeWidth": 1.4 }), !waiting && _jsx(Arrow, { "x1": middle + width, "y1": Y, "x2": middle + width + width * v / peak, "y2": Y, "color": tone, "width": 3.2 }), _jsx(Txt, { "x": right, "y": Y + 5, "text": waiting ? '?' : sign(v), "w": right - middle - 2 * width - 1, "align": "end", "word": String(name) + '  ' + sign(v) + ' kg·m/s', "c": tone, "id": waiting ? 'pending-' + j : 'momentum-' + j, "bold": true })] });
            })] });
}
export function RecoilWedge({ p, t, counterpart, compact, zh, uid }: SceneProps) {
    const waiting = waitingForMark(useMark()), a = wedgeAt(p, waiting ? 0 : t), end = wedgeAt(p, Infinity);
    const other = counterpart ? wedgeAt(counterpart, Infinity) : end;
    const base = compact ? 157 : 191, left = 57, right = compact ? 371 : 357;
    // 两组共用长度尺、初始原点与动量尺。相同楔块即使锁住也预留松开后的后退距离。
    const run = Math.max(end.run, other.run), back = Math.max(...[end, other].map(b => b.run * b.m / (b.m + b.M)));
    const scale = Math.min((right - left) / (run + back), (base - 64) / Math.max(a.rise, other.rise));
    const start = (left + right - (run - back) * scale) / 2, X = start + scale * a.dx, w = a.run * scale, h = a.rise * scale;
    const x = start + a.x * scale, y = base - h + a.fall * scale, bx = x + 11 * a.s, by = y - 11 * a.c;
    const initialCM = start + (a.M * w / 3 + 11 * a.s * a.m) / (a.m + a.M), cm = initialCM + scale * a.cm;
    const wheel = Math.min(7, w * .18), ground = base + 15;
    const upper = 46, lower = base - 4, Y = (angle: number) => lower - (angle - 15) * (lower - upper) / 60;
    const span = Math.max(1e-9, 46 * a.c * a.normal / (a.m * a.g)), force = Math.min(46, 46 * (ground + 10 - y) / span);
    const text = zh ? '倾角' : 'Slope', shade = uid + '-wood', peak = Math.max(end.px, other.px);
    const guide = zh ? '拖动滑块回放下滑过程' : 'Drag the block through the descent';
    return _jsxs("g", { children: [_jsx(Grain, { "id": shade, "c": ochre }), _jsx(Txt, { "x": 8, "y": 21, "w": 83, "align": "start", "text": 'θ ' + value(p.angle!) + '°', "c": ochre, "bold": true }), _jsx(Txt, { "x": 156, "y": 21, "w": 161, "text": `m ${p.mass} · M ${p.wedge} kg`, "size": 16 }), _jsx(Pick, { "x": 273, "y": 21, "w": 64, "text": zh ? '自由' : 'Free', "control": "lock", "value": 0, "active": !a.fixed }), _jsx(Pick, { "x": 340, "y": 21, "w": 73, "text": zh ? '锁住' : 'Latch', "control": "lock", "value": 1, "active": a.fixed }), _jsx(Guide, { "x": 20, "y": upper, "u": 20, "v": lower, "color": ochre, "dash": false, "width": 2 }), [15, 30, 45, 60, 75].map(q => _jsx("path", { "key": q, "d": `M13 ${Y(q)}h14`, "stroke": ochre, "strokeWidth": 1.4 })), _jsx(RingHandle, { "x": 20, "y": Y(p.angle!), "c": ochre, "id": "slope-knob", "label": text + ' ' + p.angle + '°' }), _jsx(Drag, { "cx": 20, "cy": Y(p.angle!), "control": "angle", "r": 19, "label": text, "fixed": true, "value": (_, v) => 15 + 60 * (lower - v) / (lower - upper) }), _jsx(Rail, { "x": 33, "y": ground, "width": right - 17 }), _jsx("path", { "d": `M${start} ${base}v${-h}l${w} ${h}Z`, "fill": "none", "stroke": muted, "strokeWidth": 1.6, "strokeDasharray": "5 4" }), start - back * scale > 125 && _jsxs("g", { ...spot('height', zh ? '滑块相对起点降低的高度' : 'Vertical drop from release'), children: [_jsx(Guide, { "x": 61, "y": base - h, "u": start, "v": base - h, "color": muted }), _jsx(Guide, { "x": 61, "y": y, "u": X, "v": y, "color": blue }), _jsx("path", { "d": `M61 ${base - h}V${base}`, "stroke": muted, "strokeWidth": 1.15 }), seq(5).map(i => _jsx("path", { "key": i, "d": `M54 ${base - h * i / 4}h13`, "stroke": muted, "strokeWidth": 1.5 })), _jsx("path", { "d": `M61 ${base - h}V${y}`, "stroke": blue, "strokeWidth": 4 }), _jsx(Dot, { "x": 61, "y": y, "c": blue, "r": 4.8 }), _jsx(Txt, { "x": 55, "y": base - h - 12, "w": start - 64, "align": "start", "text": (zh ? '下降 ' : 'Drop ') + value(a.fall, 4) + ' m', "c": blue, "size": 15 })] }), _jsxs("g", { "transform": `translate(${X} ${base})`, ...spot('wedge', zh ? '楔块 M' : 'Wedge M'), children: [[.2, .8].map((f, i) => _jsxs("g", { "key": i, "transform": `translate(${w * f} ${15 - wheel}) rotate(${a.dx * scale / wheel * 180 / Math.PI})`, children: [_jsx("circle", { "r": wheel, "stroke": print, "strokeWidth": 1.9, "fill": paper }), _jsx("path", { "d": `M0 0V${-wheel}`, "stroke": print, "strokeWidth": 2 })] })), _jsx("path", { "d": `M0 0V${-h}L${w} 0Z`, "fill": paper, "stroke": print, "strokeWidth": 2.7, "strokeLinejoin": "round" }), _jsx("path", { "d": `M0 0V${-h}L${w} 0Z`, "fill": ochre, "fillOpacity": .18 }), _jsx("path", { "d": `M1 -1V${1 - h * .64}L${w * .68} -1Z`, "fill": `url(#${shade})` }), _jsx("path", { "d": `M0 0H${w}`, "stroke": print, "strokeWidth": 4 }), w > 43 && h > 37 && _jsx(Txt, { "x": w * .25, "y": -h * .22, "w": w * .39, "text": "M", "size": 18, "bold": true }), a.fixed && _jsx("path", { "d": `M${w * .45} -3v18m-8 -1h16`, "stroke": warm, "strokeWidth": 5, ...spot('latch', zh ? '锁销' : 'Latch') })] }), !waiting && _jsx("path", { "d": `M${start + 11 * a.s} ${base - h - 11 * a.c}l${scale * end.x} ${h}`, "stroke": blue, "strokeDasharray": "3 5", "strokeWidth": 1.5, "fill": "none" }), _jsxs("g", { "transform": `translate(${bx} ${by}) rotate(${p.angle})`, ...spot('block', zh ? '滑块 m' : 'Block m'), children: [_jsx("rect", { "x": -15, "y": -11, "width": 30, "height": 22, "rx": 3, "fill": blue, "stroke": print, "strokeWidth": 2 }), _jsx("path", { "d": "M-12 8H12M-12 -7H9", "stroke": paper, "strokeOpacity": .55, "strokeWidth": 1.7 }), _jsx("circle", { "r": 4, "fill": paper, "stroke": print, "strokeWidth": 1.6 })] }), !waiting && _jsx("g", { ...spot('pair', zh ? '接触力与反作用力，大小相等' : 'Contact pair, equal magnitudes'), children: [1, -1].map(j => _jsx(Arrow, { "key": j, "x1": x, "y1": y, "x2": x + j * force * a.s * a.normal / (a.m * a.g), "y2": y - j * force * a.c * a.normal / (a.m * a.g), "color": teal, "width": 2.8 })) }), _jsx(Drag, { "control": "time", "cx": bx, "cy": by, "fixed": true, "r": 21, "label": guide, "value": (u, v) => {
                    const dx = end.x * scale, dy = h;
                    return a.end * Math.sqrt(Math.max(0, a.relative / a.L + ((u - bx) * dx + (v - by) * dy) / (dx * dx + dy * dy)));
                } }), _jsxs("g", { ...spot('cm', zh ? '系统质心水平位置' : 'Horizontal center of mass'), children: [_jsx(Guide, { "x": initialCM, "y": base - 17, "u": initialCM, "v": ground + 23, "color": muted }), _jsx(SplitDot, { "x": cm, "y": ground + 17 }), _jsx(Txt, { "x": cm + 12, "y": ground + 22, "w": 44, "text": zh ? '质心' : 'CM', "align": "start", "size": 15 })] }), _jsx(ForceSum, { "a": a, "compact": compact, "zh": zh, "waiting": waiting }), _jsx(Momentums, { "a": a, "peak": peak, "compact": compact, "zh": zh, "waiting": waiting }), _jsx(Measure, { "compact": compact, "range": counterpart && wedgeScale(counterpart).max > wedgeScale(p).max ? wedgeScale(counterpart) : wedgeScale(p), "reading": a.dx, "title": zh ? '楔块 X' : 'Wedge X', "unit": "m", "color": ochre, "id": "wedge-x", "y": compact ? 370 : 291, "secondary": { title: zh ? '滑块 x' : 'Block x', reading: a.x, id: 'block-x' } })] });
}
