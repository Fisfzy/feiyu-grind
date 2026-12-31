// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c94-evidence.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {cloudFrame,rounds} from "../../../core/model/lecture/labs/learners.js";
import {lookup,retrievalFilm,words} from "../../../core/model/lecture/labs/learners-context.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,plane,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
function seeds(p: SceneProps['p'], t: number) {
    const alt = p.resample === 5 ? 6 : 5;
    return [cloudFrame(p, t), cloudFrame({ ...p, resample: alt }, t)] as const;
}
export function Diffusion({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), [a, b] = seeds(p, t), cnt = a.now.filter(v => v.x > 0).length, n = a.index;
    const paired = counterpart ? seeds(counterpart, t) : [];
    // Keep one spatial scale for both reverse samples and for all frames.
    const paths = [a, b, ...paired].flatMap(q => q.clouds), points = paths.flat();
    const r = Math.max(...paths.map(row => Math.abs(row[0]!.x))) * 1.13;
    const xx = points.map(v => v.x), yy = points.map(v => v.y);
    const g = plane(w, h, Math.min(...xx), Math.max(...xx), Math.min(...yy), Math.max(...yy), { left: 22, right: compact ? 22 : 348, top: compact ? 61 : 63, bottom: compact ? 207 : 82, equal: true });
    const plot = plane(w, h, 0, rounds * 2, -r, r, { left: compact ? 43 : 353, right: 24, top: compact ? 226 : 74, bottom: compact ? 105 : 110 });
    const hist = a.clouds.slice(0, n + 1).map(arr => arr[0]!);
    const x = g.X(a.x), y = g.Y(a.now[0]!.y), current = p.resample!, other = current === 5 ? 6 : 5;
    const caption = a.k ? (zh ? '来自右端 ' : 'From right ') + clean(100 * a.prob, 4) + '%' :
        (zh ? '左 ' : 'Left ') + (20 - cnt) + (zh ? ' 个\u3000右 ' : '\u3000Right ') + cnt + (zh ? ' 个' : '');
    const phase = zh ? '加噪种子 ' : 'Forward seed ';
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 24, "width": w - 18, "strong": true, "tone": blue, "id": "posterior", "size": 18, "text": (zh ? '描边点 ' : 'Tracked ') + 'x = ' + clean(a.x, 4) + '\u3000' + caption }), _jsx(Guide, { "x": g.X(0), "y": g.t, "u": g.X(0), "v": g.b, "color": faint }), _jsx(Guide, { "x": g.l, "y": g.Y(0), "u": g.r, "v": g.Y(0), "color": faint, "dash": false }), [-1, 1].map(k => _jsxs("g", { "key": k, children: [_jsx("circle", { "cx": g.X(k * p.dist!), "cy": g.Y(0), "r": 13, "stroke": muted, "strokeDasharray": "4 4", "strokeWidth": 1.7, "fill": "none" }), _jsx(Guide, { "x": g.X(k * p.dist!), "y": g.Y(0) - 14, "u": g.X(k * p.dist!), "v": g.t - 5, "color": faint }), _jsx(Label, { "x": g.X(k * p.dist!), "y": g.t - 9, "width": Math.min(74, Math.max(1, p.dist! * g.sx * 1.95)), "size": 16, "tone": muted, "text": p.dist! * g.sx > 17 ? clean(k * p.dist!) : '' })] })), _jsx("polyline", { "points": hist.map(v => g.X(v.x) + ',' + g.Y(v.y)).join(' '), "stroke": blue, "strokeWidth": 1.8, "opacity": .55, "fill": "none" }), a.now.slice(1).map((v, j) => _jsx("circle", { "key": j, "cx": g.X(v.x), "cy": g.Y(v.y), "r": 4.6, "fill": teal, "opacity": .66 })), _jsx(Pin, { "x": x, "y": y, "color": blue, "r": 8, "outline": true, "id": "tracked", "word": '(' + clean(a.x) + ', ' + clean(a.now[0]!.y) + ')' }), _jsxs("g", { ...spot('trace', zh ? '描边点的横坐标随步数变化' : 'Tracked x over time'), children: [_jsx(Label, { "x": (plot.l + plot.r) / 2, "y": plot.t - 9, "width": plot.r - plot.l + 23, "size": 16, "tone": muted, "text": zh ? '横坐标 x\u3000·\u3000同一噪声端分两路' : 'Tracked x · same noisy cloud' }), _jsx(Guide, { "x": plot.l, "y": plot.Y(0), "u": plot.r, "v": plot.Y(0), "color": faint, "dash": false }), _jsx(Guide, { "x": plot.X(rounds), "y": plot.t, "u": plot.X(rounds), "v": plot.b, "color": muted }), [-1, 1].map(k => _jsxs("g", { "key": k, children: [_jsx(Guide, { "x": plot.l, "y": plot.Y(k * p.dist!), "u": plot.r, "v": plot.Y(k * p.dist!), "color": faint }), plot.Y(-p.dist!) - plot.Y(p.dist!) > 24 && _jsx(Label, { "x": plot.l - 23, "y": plot.Y(k * p.dist!) + 6, "width": 36, "size": 16, "tone": muted, "text": clean(k * p.dist!) })] })), [0, rounds, rounds * 2].map(i => _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": plot.X(i), "y": plot.b + 18, "color": i === n ? blue : muted, "size": 16, children: i }), _jsx(Tap, { "x": plot.X(i), "y": plot.b + 16, "w": 43, "h": 25, "control": "time", "value": i, "label": (zh ? '第 ' : 'Step ') + i })] })), n > rounds && _jsxs("g", { children: [_jsx("polyline", { "fill": "none", "stroke": warm, "strokeWidth": 2.2, "strokeDasharray": "5 4", "points": b.clouds.slice(rounds, n + 1).map((row, j) => plot.X(j + rounds) + ',' + plot.Y(row[0]!.x)).join(' ') }), _jsx("rect", { "x": plot.X(n) - 5, "y": plot.Y(b.x) - 5, "width": 10, "height": 10, "fill": paper, "stroke": warm, "strokeWidth": 2, ...spot('other', 'x = ' + clean(b.x)) })] }), _jsx("polyline", { "points": hist.map((v, j) => plot.X(j) + ',' + plot.Y(v.x)).join(' '), "stroke": blue, "strokeWidth": 2.5, "fill": "none" }), n >= rounds && _jsx(Pin, { "x": plot.X(rounds), "y": plot.Y(hist[rounds]!.x), "id": "noise", "word": 'x = ' + clean(hist[rounds]!.x), "r": 5, "color": teal }), _jsx(Pin, { "x": plot.X(n), "y": plot.Y(a.x), "id": "step", "word": 'x = ' + clean(a.x), "r": 6 }), _jsx(Drag, { "cx": plot.X(n), "cy": plot.Y(a.x), "control": "time", "value": u => Math.round(plot.u(u)) })] }), _jsx(Label, { "x": w / 2, "y": h - 57, "width": w - 14, "size": 16, "tone": muted, "id": "seed", "text": phase + p.seed + (n <= rounds ? (zh ? '\u3000反向种子 ' : '\u3000Reverse ') + current :
                    (zh ? '\u3000实线 ' : '\u3000Solid ') + current + (zh ? '\u3000虚线 ' : '\u3000Dashed ') + other) }), [5, 6].map((v, j) => {
                const x = w * (j ? .75 : .25), on = current === v, label = (zh ? '反向用 ' : 'Reverse ') + v;
                return _jsxs("g", { "key": v, children: [_jsx(Label, { "x": x, "y": h - 19, "width": w * .46, "text": label + (on ? ' ✓' : ''), "size": 17, "tone": on ? blue : muted, "strong": on }), _jsx(Tap, { "x": x, "y": h - 24, "h": 38, "w": w * .46, "control": "resample", "value": v, "label": label })] });
            })] });
}
export function Retrieval({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = lookup(p), i = retrievalFilm.at(p, t).now.i, s = words(zh), d = (w - 14) / 8;
    const X = (j: number) => 7 + (j + .5) * d, Y = [compact ? 73 : 62, compact ? 214 : 169, compact ? 312 : 247];
    const retrieved = i >= 3, final = i === 4, budget = p.budget!, border = 7 + budget * d;
    const label = i < 2 ? (zh ? '点原文按格切块' : 'Tap the source to set chunk length') :
        i === 2 ? (zh ? '每块不同查询词的个数' : 'Distinct matching terms per chunk') :
            (zh ? '取回\u3000' : 'Retrieved\u3000') + (a.found ? (zh ? '依据齐全' : 'complete') : (zh ? '缺少连续依据' : 'partial'));
    const evidence = final ? (a.complete ? (zh ? '周二记录齐全' : 'Complete record') :
        a.found ? (zh ? '截掉了依据' : 'Evidence cut') : (zh ? '原本未取齐' : 'Retrieval incomplete')) : '';
    const picked = new Set(a.indices);
    const short = (v: string) => compact && !zh && v === 'Library' ? 'Lib.' : v;
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 25, "width": w - 14, "text": zh ? '周二，图书馆几点开门？' : 'When does the library open Tuesday?', "size": 18, "strong": true }), i > 0 && a.parts.map(({ indexes, score }, m) => {
                const x = 7 + indexes[0]! * d + 2, y = Y[0]! + 23, width = d * indexes.length - 4, taken = retrieved && picked.has(indexes[0]!);
                return _jsxs("g", { "key": m, children: [_jsx("path", { "d": 'M' + x + ' ' + y + 'v7h' + width + 'v-7', "fill": "none", "stroke": taken ? teal : muted, "strokeWidth": taken ? 3 : 1.5 }), i >= 2 && _jsx(Tag, { "x": x + width / 2, "y": y + 27, "color": taken ? teal : muted, "size": 16, "strong": taken, children: score + (taken ? ' ✓' : '') })] });
            }), _jsx(Label, { "x": w / 2, "y": Y[1]! - 32, "width": w - 12, "size": 17, "text": label, "tone": retrieved ? (a.found ? teal : warm) : muted, "id": "retrieval" }), [seq(8), retrieved ? a.indices : [], final ? a.visible : []].map((row, j) => row.map((k, index) => {
                const x = X(index), y = Y[j]!, query = s.slice(4, 7).includes(s[k]!), lost = j === 1 && final && index >= budget;
                const start = k - k % p.chunk!, hit = i >= 2 && query && !s.slice(start, k).includes(s[k]!);
                const tone = lost ? warm : j > 0 ? k >= 4 ? teal : muted : hit ? blue : ink;
                const focus = j === 0 ? retrieved && picked.has(k) : k === 7;
                return _jsxs("g", { "key": j + '-' + k, children: [_jsx("rect", { "x": x - d / 2 + 1.4, "y": y - 17, "width": d - 2.8, "height": 34, "fill": tone, "fillOpacity": focus ? .14 : .02, "stroke": focus || lost ? tone : faint, "strokeWidth": focus ? 2 : 1.3, "strokeDasharray": lost ? '4 3' : undefined, "rx": 4 }), _jsx(Label, { "x": x, "y": y + 6, "text": short(s[k]!), "width": d - 4, "size": 17, "strong": hit || focus, "tone": tone }), _jsx("g", { ...spot(['source', 'retrieved', 'word'][j]! + index, (zh ? '原文 ' : 'Source ') + (k + 1) + ' ' + s[k]), children: _jsx("rect", { "x": x - d / 2, "y": y - 17, "width": d, "height": 34, "fill": "transparent" }) }), j === 0 && _jsx(Tap, { "x": x, "y": y, "h": 43, "w": d, "label": (zh ? '每块切成 ' : 'Chunk width ') + (k + 1), "control": "chunk", "value": k + 1 }), j === 1 && final && (lost ? _jsx(Tag, { "x": x, "y": (y + Y[2]!) / 2 + 6, "color": warm, "strong": true, "size": 19, children: "\u00D7" }) : _jsx(Arrow, { "x1": x, "y1": y + 21, "x2": x, "y2": Y[2]! - 22, "width": 2.2, "color": teal }))] });
            })), seq(8).map(k => _jsxs("g", { "key": k, children: [k < budget && (!final || k >= a.visible.length) && _jsx("rect", { "x": X(k) - d / 2 + 2, "y": Y[2]! - 17, "width": d - 4, "height": 34, "rx": 4, "stroke": faint, "strokeWidth": 1.6, "fill": "none", "strokeDasharray": "4 4" }), k >= budget && _jsx(Tag, { "x": X(k), "y": Y[2]! + 5, "color": muted, "size": 16, children: "+" }), _jsx(Tap, { "x": X(k), "y": Y[2]!, "w": d, "h": 41, "label": (zh ? '容量改为 ' : 'Set budget to ') + (k + 1), "control": "budget", "value": k + 1 })] })), budget < 8 && _jsx("path", { "d": 'M' + border + ' ' + (Y[2]! - 22) + 'v44', "fill": "none", "stroke": final && a.indices.length > budget ? warm : muted, "strokeWidth": 2.7, "pointerEvents": "none" }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 33 : 22), "width": w - 14, "size": 17, "strong": true, "id": "found", "tone": final && !a.complete ? warm : ink, "text": (zh ? '放入 ' : 'Context ') + (final ? a.visible.length : 0) + ' / ' + budget + '\u3000' +
                    (final ? evidence : (zh ? '每块 ' : 'Chunk size ') + p.chunk) })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */