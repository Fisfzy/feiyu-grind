// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-engine.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {engine,stageName} from "../../../core/model/lecture/labs/thermo.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Hatch,ochre,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean as num,space} from "./plot-paper.js";
import {Tap} from "./step-paper.js";
type Pair = readonly [
    number,
    number
];
// 绝热段缩成一个点时仍把四个状态分开标出。引线指回真实位置。
function labels(pts: Pair[], width: number, bottom: number) {
    const used: Pair[] = [];
    for (let j = 0; j < 4; j++) {
        const [x, y] = pts[50 * j]!;
        let best: Pair = [x, y], score = Infinity;
        for (const distance of [34, 48, 67, 85, 108, 146])
            for (let i = 0; i < 16; i++) {
                const u = x + distance * Math.cos(Math.PI * i / 8), v = y + distance * Math.sin(Math.PI * i / 8);
                if (v < 49 || v > bottom - 12 || u < 21 || u > width - 20 || u > width - 45 && v > bottom - 23 || u < 63 && v < 68)
                    continue;
                if (used.some(([cx, cy]) => Math.abs(cx - u) < 39 && Math.abs(cy - v) < 37))
                    continue;
                let clearance = 32;
                for (const [cx, cy] of pts)
                    clearance = Math.min(clearance, Math.hypot(u - cx, v - cy));
                const cost = distance + 7 * (32 - clearance) + Math.max(0, 11 - Math.abs(u - 31)) * 3;
                if (cost < score) {
                    score = cost;
                    best = [u, v];
                }
            }
        used.push(best);
    }
    return used;
}
export function Carnot({ p, t, zh, compact, counterpart, uid }: SceneProps) {
    const { w, h } = space(compact), a = engine(p, t);
    if (!a.ok)
        return _jsxs("g", { children: [_jsx(Txt, { "x": w / 2, "y": h * .35, "w": w - 22, "text": (zh ? '热端 ' : 'Hot ') + num(p.hot!) + ' K < ' + (zh ? '冷端 ' : 'Cold ') + num(p.cold!) + ' K', "c": warm, "bold": true }), _jsx(Txt, { "x": w / 2, "y": h * .54, "w": w - 20, "text": zh ? '热端温度太低，不能按热机运行。' : 'Hot side too cold for an engine.' }), _jsx(Txt, { "x": w / 2, "y": h * .73, "w": w - 20, "text": zh ? '升高热端或降低冷端温度。' : 'Raise the hot or lower the cold temperature.' })] });
    const configs = counterpart && engine(counterpart, 0).ok ? [p, counterpart] : [p];
    const starts = configs.map(c => engine(c, 0)), ends = configs.map(c => engine(c, 2));
    const V0 = Math.min(...starts.map(b => b.V)), V1 = Math.max(...ends.map(b => b.V));
    const P0 = Math.min(...ends.map(b => b.P)), P1 = Math.max(...starts.map(b => b.P));
    const log = Math.log(P1 / P0) > 4 || Math.log(V1 / V0) > 4;
    const width = compact ? w : 337, bottom = compact ? 190 : 244, l = 31, r = width - (log ? 50 : 29);
    const point = (b: typeof a): Pair => [
        l + (r - l) * (log ? Math.log(b.V / V0) / Math.log(V1 / V0) : b.V / V1),
        bottom - (bottom - 63) * (log ? Math.log(b.P / P0) / Math.log(P1 / P0) : b.P / P1)
    ];
    const samples = seq(201).map(i => point(engine(p, i / 50))), tags = labels(samples, width, bottom);
    const [x, y] = point(a), names = [warm, muted, blue, muted], stage = Math.max(0, Math.ceil(t) - 1);
    const label = t === 4 ? zh ? '回到 A' : 'Back at A' : t === 0 ? zh ? '从 A 出发' : 'Start at A' : stageName(stage, zh);
    const field = zh ? '沿循环拖动' : 'Scrub along the cycle', eta = (zh ? '循环效率 ' : 'Efficiency ') + num(100 * a.eta, 4) + '%';
    const values = [a.qh, -a.deltaU, a.qc, a.work], colors = [warm, ochre, blue, teal];
    const words = zh ? ['已吸热', a.deltaU ? '内能减少' : '内能变化', '已排热', '对外做功'] :
        ['Heat in', a.deltaU ? 'Fall in U' : 'Change in U', 'Heat out', 'Work done'];
    const start = compact ? 12 : 358, size = w - start - 12, base = compact ? 256 : 78, dy = compact ? 64 : 92;
    const peak = Math.max(...configs.map(c => { const b = engine(c, 2); return b.qh - b.deltaU; })) || 1;
    const id = uid + '-u', status = num(a.P, 4) + ' kPa  ·  ' + num(a.V, 4) + ' L  ·  ' + num(a.T, 5) + ' K';
    return _jsxs("g", { "role": "group", "aria-label": [label, status, eta].join(' · '), children: [_jsx(Hatch, { "id": id, "c": ochre }), _jsx(Txt, { "x": compact ? w * .25 : width / 2, "y": 22, "w": compact ? w * .46 : width * .9, "text": label, "c": names[stage]!, "bold": true, "size": 18 }), _jsx(Txt, { "x": compact ? w * .77 : start + size / 2, "y": compact ? 22 : 24, "w": compact ? w * .44 : size, "text": eta, "bold": true, "c": teal, "id": "eta" }), _jsx("path", { "d": `M${l} 56V${bottom}H${r + 5}`, "stroke": muted, "fill": "none", "strokeWidth": 1.5 }), _jsx(Tag, { "x": l, "y": 47, "size": 15, "color": muted, children: log ? 'ln P' : 'P' }), _jsx(Tag, { "x": width - (log ? 18 : 11), "y": bottom + 7, "size": 15, "color": muted, children: log ? 'ln V' : 'V' }), !log && a.eta > 0 && _jsx("polygon", { "points": samples.map(p => p.join(',')).join(' '), "fill": teal, "opacity": t === 4 ? .36 : .11, ...spot('net', zh ? '面积表示循环净功' : 'Area equals cycle work') }), names.map((c, i) => {
                const [u, v] = samples[50 * i]!, [tx, ty] = tags[i]!, name = stageName(i, zh);
                const head = !a.eta ? 17 : 27;
                const before = samples[50 * i + head - 8]!, after = samples[50 * i + head]!;
                const full = samples.slice(50 * i, 50 * i + 51), past = full.slice(0, Math.max(0, Math.floor((t - i) * 50) + 1));
                if (a.i === i)
                    past.push([x, y]);
                return _jsxs("g", { "key": i, ...spot('leg' + i, name), children: [_jsx(Trace, { "points": full.map(q => q.join(',')).join(' '), "c": c, "width": 2, "opacity": .42, "dash": i % 2 ? '5 4' : undefined }), past.length > 1 && _jsx(Trace, { "points": past.map(q => q.join(',')).join(' '), "c": c, "width": 3.2, "dash": i % 2 ? '5 4' : undefined }), _jsx(Arrow, { "x1": before[0], "y1": before[1], "x2": after[0], "y2": after[1], "color": c, "width": 1.9 }), _jsx(Guide, { "x": u, "y": v, "u": tx, "v": ty, "color": c, "width": 1 }), _jsx(Tag, { "x": tx, "y": ty + 6, "color": c, "size": 17, "strong": true, children: 'ABCD'[i] }), _jsx(Tap, { "x": tx, "y": ty, "w": 36, "h": 34, "label": 'ABCD'[i] + ' · ' + name, "control": "time", "value": i })] });
            }), _jsx(Dot, { "x": x, "y": y, "c": ink, "open": true, "id": "state", "name": status, "r": 6.5 }), _jsx(Drag, { "cx": x, "cy": y, "control": "time", "r": 20, "label": field, "value": (u, v) => {
                    let index = 0, best = Infinity;
                    samples.forEach(([a, b], i) => {
                        const score = (a - u) ** 2 + (b - v) ** 2 + 1e-6 * Math.abs(i / 50 - t);
                        if (score < best) {
                            index = i;
                            best = score;
                        }
                    });
                    return index / 50;
                } }), _jsx(Txt, { "x": width / 2, "y": bottom + 26, "w": width - 14, "text": status, "size": 16, "id": "stateValues" }), [0, 1].map(i => {
                const first = 2 * i, y0 = base + i * dy;
                return _jsxs("g", { "key": i, children: [_jsx("rect", { "x": start, "y": y0 + 11, "width": size, "height": 13, "fill": faint }), [first, first + 1].map((j, k) => {
                            const v = values[j]!, c = colors[j]!, x0 = start + size * (k ? values[first]! : 0) / peak;
                            const shown = num(v, 4);
                            const amount = (Number(shown) === v ? '' : '≈') + shown + ' J', text = words[j] + ' ' + amount;
                            const u = k ? start + size : start, align = k ? 'end' : 'start';
                            return _jsxs("g", { "key": j, ...spot('amount' + j, text), children: [_jsx("rect", { "x": x0, "y": y0 + 11, "width": size * Math.max(0, v) / peak, "height": 13, "fill": j === 1 ? `url(#${id})` : c }), !compact && _jsx(Txt, { "x": u, "y": y0 - 23, "w": size * .48, "align": align, "text": words[j]!, "c": c, "size": 16 }), _jsx(Txt, { "x": u, "y": y0, "w": size * .485, "align": align, "text": compact ? text : amount, "c": c, "bold": true, "size": 17 })] });
                        })] });
            }), _jsx(Txt, { "x": compact ? w / 2 : start + size / 2, "y": compact ? h - 16 : h - 62, "w": size, "size": 16, "c": muted, "text": !a.eta ? zh ? '两段等温线重合，净功为零' : 'Same isotherm · zero cycle work' :
                    t === 4 ? zh ? '一圈净功 = 吸热 − 排热' : 'Net work = heat in − heat out' : zh ? '两行等长 · 这一刻的能量收支' : 'Equal lengths · energy balance' }), !compact && _jsx(Txt, { "x": w / 2, "y": h - 13, "w": w - 12, "c": muted, "size": 16, "text": log ?
                    zh ? '双对数轴 · 面积不表示功' : 'Log axes · area does not give work' :
                    zh ? '实线等温，虚线绝热。围成的面积是一圈净功。' : 'Solid isotherms, dashed adiabats. Enclosed area gives cycle work.' })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */