// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/approximations-cells.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {branchStep,branchWord,cells} from "../../../core/model/lecture/labs/approximations-cells.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,faint,Guide,ink,MathLine,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {Axes,FreePoint,plane,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
export function Voronoi({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = cells(p), side = w * .814, bw = w * .35;
    const pair = counterpart ? cells(counterpart) : a;
    const lo = Math.min(a.lo, pair.lo), hi = Math.max(a.hi, pair.hi);
    const near = a.edges.filter(e => e.includes(a.moving));
    const names = near.map(e => String.fromCharCode(65 + a.points.indexOf(e[0]!))).join(' ');
    const g = plane(w, h, lo, hi, lo, hi, { top: 23, bottom: 48, left: 16, right: w * .38, equal: true }), { X, Y } = g;
    const coords = (row: {
        x: number;
        y: number;
    }[]) => row.map(v => [X(v.x), Y(v.y)]).join(' ');
    return _jsxs("g", { children: [t >= 2 && a.faces.map((face, i) => _jsx("polygon", { "key": i, "points": coords(face), "stroke": muted, "strokeWidth": 1.15, "fill": i === 4 ? blue : teal, "fillOpacity": i === 4 ? .14 : .026, ...spot('cell' + i, (zh ? '最近站点 ' : 'Nearest ') + String.fromCharCode(65 + i)) })), a.points.slice(0, 4).map((v, i) => {
                const next = a.points[(i + 1) % 4]!, e = a.moving;
                if ((next.x - v.x) * (e.y - v.y) >= (next.y - v.y) * (e.x - v.x))
                    return null;
                return _jsxs("g", { "key": i, children: [_jsx("polygon", { "points": coords([v, next, e]), "fill": warm, "fillOpacity": ".21" }), _jsx(Guide, { "x": X(v.x), "y": Y(v.y), "u": X(next.x), "v": Y(next.y), "color": warm, "width": 3, "dash": false })] });
            }), _jsx("polygon", { "points": coords(a.hull), "fill": teal, "fillOpacity": .05, "stroke": teal, "strokeWidth": 3.5, ...spot('hull', (zh ? '凸包面积 ' : 'Area ') + digits(a.total, 6)) }), t >= 4 && a.edges.map((edge, i) => _jsx("polyline", { "key": i, "points": coords(edge), "strokeWidth": near.includes(edge) ? 2.35 : 2, "stroke": near.includes(edge) ? blue : ink, "strokeDasharray": "6 5", "fill": "none" })), a.points.slice(0, 4).map(({ x, y }, i) => _jsxs("g", { "key": i, children: [_jsx(Pin, { "x": X(x), "y": Y(y), "r": 5, "color": ink, "id": 'site' + i, "word": '(' + x + ', ' + y + ')' }), g.sx > 13 && _jsx(Tag, { "x": X(x), "y": Y(y) + (y ? -10 : 22), "size": 16, children: String.fromCharCode(65 + i) })] })), _jsx(FreePoint, { "g": g, "x": p.x!, "y": p.y!, "label": zh ? '活动站点 E' : 'Site E', "at": "end" }), _jsx(Label, { "x": side, "y": h * .165, "width": bw, "text": 'E (' + digits(p.x!, 4) + ', ' + digits(p.y!, 4) + ')', "tone": blue, "id": "site" }), _jsx(Label, { "x": side, "y": h * .33, "width": bw, "text": (zh ? '凸包面积 ' : 'Area ') + digits(a.total, 6), "tone": teal, "id": "area" }), _jsx(Label, { "x": side, "y": h * .465, "width": bw, "text": (zh ? '外圈顶点 ' : 'Corners ') + a.hull.length, "id": "corners" }), _jsx(Label, { "x": side, "y": h * .606, "width": bw, "text": (t >= 2 ? zh ? '最近区域 ' : 'Cells ' : zh ? '不同站点 ' : 'Sites ') + a.faces.length, "id": "cells" }), t >= 4 && _jsx(Label, { "x": side, "y": h * .744, "width": bw, "text": (zh ? '对偶边 ' : 'Dual edges ') + a.edges.length, "id": "dual", "strong": true }), t >= 4 && _jsx(Label, { "x": side, "y": h * .819, "width": bw, "size": 16, "tone": blue, "text": a.repeat ? 'E = ' + 'ABCD'[a.points.findIndex(v => v.x === a.moving.x && v.y === a.moving.y)] : 'E ↔ ' + names }), [[2, 2], [5, 2], [0, 0]].map(([x, y], i) => {
                const cx = w / 6 + i * w / 3, name = (zh ? ['回到中心', '移到外面', '压在 A 上'] : ['Center', 'Outside', 'Onto A'])[i]!;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": cx, "y": h - 15, "text": name, "tone": blue, "width": w / 3 - 10, "size": 16 }), _jsx(Tap, { "control": "x", "value": x!, "second": { key: 'y', value: y! }, "x": cx, "y": h - 21, "w": w / 3 - 6, "h": 40, "label": name })] });
            })] });
}
export function Branches({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = branchStep(p, t), { rows, now, base, done } = a;
    const side = w * .819, bw = w * .343, show = t >= 1, point = done || !show ? a.root : now.at, poly = done || !show ? base : now.poly;
    const other = counterpart ? branchStep(counterpart, t) : a;
    const limit = Math.max(1, Math.ceil(Math.max(...[...base, ...other.base].flatMap(v => [v.x, v.y]))));
    const g = plane(w, h, 0, limit * 1.07, 0, limit * 1.07, { top: 71, bottom: 84, left: 36, right: w * .389, equal: true }), { X, Y } = g;
    const coords = (row: typeof base) => row.map(v => [X(v.x), Y(v.y)]).join(' ');
    const best = show ? now.best : null, visible = rows.slice(Math.max(0, a.i - 2), a.i + 3), at = rows.indexOf(visible[0]!);
    const ticks = limit <= 6 ? seq(limit + 1) : [0, Math.floor(limit / 2), limit];
    const plan = best ?? a, uses = [2 * plan.x + plan.y, plan.x + 2 * plan.y], caps = [p.a!, p.b!];
    const sidePlan = show ? other.now.best ?? other : other;
    const range = Math.max(1, ...caps, ...uses, counterpart?.a ?? 0, counterpart?.b ?? 0, 2 * sidePlan.x + sidePlan.y, sidePlan.x + 2 * sidePlan.y);
    return _jsxs("g", { children: [_jsx(MathLine, { "x": w / 2, "y": 22, "w": w - 12, "h": 43, "size": compact ? 14 : 17, "math": `\\max\\,${p.price}x+2y\\quad 2x+y\\le ${p.a}\\quad x+2y\\le ${p.b}` }), _jsx(Axes, { "g": g, "xs": ticks, "ys": ticks.slice(1), "grid": false }), _jsx("polygon", { "points": coords(base), "stroke": muted, "strokeWidth": 1.4, "strokeDasharray": "4 5", "fill": faint, "fillOpacity": .25 }), _jsx("polygon", { "points": coords(poly), "stroke": blue, "strokeWidth": 2, "fill": blue, "fillOpacity": .11 }), limit <= 25 && seq(limit + 1).map(i => seq(limit + 1).map(j => 2 * i + j <= p.a! && i + 2 * j <= p.b! ? _jsx("circle", { "key": i + '-' + j, "cx": X(i), "cy": Y(j), "r": 2.6, "fill": muted }) : null)), point && _jsx(Pin, { "x": X(point.x), "y": Y(point.y), "outline": true, "word": 'LP (' + digits(point.x, 5) + ',' + digits(point.y, 5) + ')', "id": "lp" }), (!show || a.i === 0 || done) && _jsx("g", { "transform": `translate(${X(a.x)} ${Y(a.y)})`, ...spot('rounded', '(' + a.x + ',' + a.y + ')'), children: _jsx("path", { "d": "M-6 -6L6 6M-6 6L6 -6", "stroke": a.valid ? teal : warm, "strokeWidth": 3, "fill": "none" }) }), best && _jsx("path", { "d": `M${X(best.x)} ${Y(best.y) - 9}l9 9-9 9-9-9z`, "fill": teal, "stroke": paper, "strokeWidth": 1.8, ...spot('optimum', '(' + best.x + ',' + best.y + ') = ' + now.value) }), _jsx(Label, { "x": side, "y": h * .19, "width": bw, "text": done ? (zh ? '查完所有分支' : 'All closed') : now.rule, "tone": blue, "id": "rule" }), _jsx(Label, { "x": side, "y": h * .281, "width": bw, "text": done ? (zh ? '原上界 ' : 'Root ≤ ') + digits(rows[0]!.bound!, 5) : now.bound === null ? '∅' : (zh ? '上界 ' : 'Bound ') + digits(now.bound, 5), "size": 17, "id": "bound" }), _jsx(Label, { "x": side, "y": h * .378, "width": bw, "size": 16, "text": !show || done ? '× (' + a.x + ', ' + a.y + ') ' + (a.valid ? '✓' : zh ? '超额' : 'over') : branchWord(now.kind, zh), "tone": !show || done ? a.valid ? teal : warm : ink, "id": "round" }), best && _jsxs("g", { children: [_jsx(Label, { "x": side, "y": h * .468, "width": bw, "text": '◆ (' + best.x + ', ' + best.y + ')', "size": 17, "tone": teal, "id": "pair" }), _jsx(Label, { "x": side, "y": h * .554, "width": bw, "text": (zh ? '收益 ' : 'Revenue ') + now.value, "tone": teal, "strong": true, "id": "value" })] }), uses.map((amount, i) => {
                const cap = caps[i]!, y = h * (.65 + i * .104), left = side - bw * .39, unit = bw * .78 / range;
                const tone = amount > cap ? warm : teal;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": side, "y": y, "width": bw, "size": 16, "text": (best ? '◆ ' : '× ') + 'AB'[i] + '  ' + amount + ' / ' + cap, "tone": tone }), _jsx(Guide, { "x": left, "y": y + 9, "u": left + cap * unit, "v": y + 9, "width": 6, "color": faint, "dash": false }), amount > 0 && _jsx(Guide, { "x": left, "y": y + 9, "u": left + amount * unit, "v": y + 9, "width": 4, "color": tone, "dash": false }), _jsx(Guide, { "x": left + cap * unit, "y": y + 2, "u": left + cap * unit, "v": y + 16, "color": ink, "dash": false })] });
            }), visible.map((node, i) => {
                const dx = (w - 12) / visible.length, x = 6 + dx * (i + .5), on = show && !done && i + at === a.i;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": x, "y": h - 26, "width": dx - 9, "text": node.rule, "tone": on ? blue : muted, "strong": on, "size": 17 }), on && _jsx(Guide, { "x": x - 14, "y": h - 17, "u": x + 14, "v": h - 17, "dash": false, "width": 2.5, "color": blue }), _jsx(Tap, { "control": "time", "value": i + at + 1, "x": x, "y": h - 27, "w": dx, "h": 49, "label": node.rule })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */