// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-meter.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {ammeter,ampRange,location,scaled} from "../../../core/model/lecture/labs/electric.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Pick,Txt} from "./p18-ink.js";
import {Arrow,blue,Guide,  ink,muted,paper,PlaceOnAxis,type SceneProps,spot,Tag,teal,useMark,waitingForMark,
warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Tap} from "./step-paper.js";
// 进度只在四个测点间移表。细线是导线，彩色带宽与稳态电流成正比。
export function Meter({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), wait = waitingForMark(mark), a = ammeter(p, t), par = a.parallel;
    const top = compact ? 75 : 65, bottom = h - (compact ? 177 : 148), mid = (top + bottom) / 2;
    const l = w * .084, r = w * .93, join = w * .305, x = w * .54, test = w * .79, main = w * .185;
    const y1 = top, y2 = bottom - (par ? (compact ? 40 : 30) : 0);
    const max = Math.max(ampRange(p), counterpart ? ampRange(counterpart) : 0), y = h - 74;
    const X = (v: number) => 36 + (w - 72) * v / max, pred = mark?.value ?? 0;
    const full = ammeter({ ...p, parallel: 1, open: 0 }, t).total;
    const ref = counterpart ? ammeter({ ...counterpart, parallel: 1, open: 0 }, t).total : 0;
    const scale = (compact ? 10 : 12) / (Math.max(full, ref) || 1);
    const amp = (v: number) => scaled(v) + ' A';
    const meter = wait ? zh ? '标出返回电源的电流' : 'Mark the return current' : location(a.where, zh) + ' · ' + amp(a.current);
    const spots = [[main, top], [test, y1], [test, y2], [main, bottom]] as const;
    const values = [a.total, a.one, a.two, a.total];
    const wire = (d: string, current: number, c = blue) => _jsxs("g", { children: [_jsx("path", { "d": d, "stroke": ink, "strokeWidth": 2, "fill": "none", "strokeLinejoin": "round" }), !wait && current > 0 && _jsx("path", { "d": d, "stroke": c, "strokeWidth": scale * current, "fill": "none", "opacity": .72, "strokeLinejoin": "round" })] });
    return _jsxs("g", { "role": "group", "aria-label": meter, children: [_jsx(Txt, { "x": w / 2, "y": 22, "w": w - 24, "text": meter, "bold": true, "c": blue, "size": 20, "id": "ammeter" }), wire(`M${l} ${mid - 5}V${top}H${join}V${y1}`, a.total), wire(`M${join} ${y1}H${r}V${y2}`, a.one, blue), wire(par ? `M${join} ${y1}V${y2}H${r}` : `M${r} ${y2}H${join}`, a.two, par ? teal : blue), wire(`M${par ? r : join} ${y2}V${bottom}H${l}V${mid + 5}`, a.total), _jsx("path", { "d": `M${l - 16} ${mid - 5}h32M${l - 9} ${mid + 5}h18`, "stroke": ink, "strokeWidth": 3 }), _jsx(Txt, { "x": (join + l) / 2, "y": mid + 6, "w": join - l - 16, "text": p.volts + ' V', "bold": true }), par && [[join, y1], [r, y2]].map(([u, v], i) => _jsx("circle", { "key": i, "cx": u, "cy": v, "r": 5, "fill": ink })), !wait && a.total > 0 && _jsxs("g", { children: [_jsx(Arrow, { "x1": l, "y1": mid - 12, "x2": l, "y2": mid - 32, "color": blue }), _jsx(Arrow, { "x1": l, "y1": mid + 34, "x2": l, "y2": mid + 13, "color": blue })] }), [y1, y2].map((v, i) => {
                const key = i ? 'R₂' : 'R₁', open = p.open === i + 1, word = key + '  ' + (i ? p.r2 : p.r1) + ' Ω';
                const power = scaled(i ? a.second : a.first) + ' W', active = i ? a.two : a.one;
                const c = i && par ? teal : blue, dir = i && !par ? -1 : 1;
                const xx = (r + test) / 2;
                return _jsxs("g", { "key": key, ...spot('resistor' + i, wait ? word : word + ' · ' + power), children: [_jsx("rect", { "x": x - 48, "y": v - 16, "width": 96, "height": 32, "rx": 2, "stroke": open ? warm : ink, "strokeWidth": 2, "strokeDasharray": open ? '6 4' : undefined, "fill": paper }), _jsx(Txt, { "x": x, "y": v + 6, "w": 88, "size": 17, "text": open ? key + (zh ? ' 断开' : ' open') : word, "c": open ? warm : ink }), !wait && _jsxs("g", { children: [active > 0 && _jsx(Arrow, { "x1": xx - dir * 10, "x2": xx + dir * 10, "y1": v, "y2": v, "color": c }), _jsx(Txt, { "x": x, "y": v + (i ? -23 : 34), "w": w * .30, "size": 16, "text": (zh ? '发热 ' : 'Heat ') + power, "c": warm }), _jsx(Tap, { "x": x, "y": v, "w": 104, "h": 40, "label": (open ? zh ? '接通 ' : 'Connect ' : zh ? '断开 ' : 'Open ') + key, "control": "open", "value": open ? 0 : i + 1, "at": "keep" })] })] });
            }), spots.map(([u, v], i) => {
                const on = !wait && a.where === i, c = par && i === 2 ? teal : blue, name = location(i, zh);
                return _jsxs("g", { "key": i, ...spot('slot' + i, wait ? name : name + ' ' + amp(values[i]!)), children: [_jsx("circle", { "cx": u, "cy": v, "r": on ? 15 : 8, "fill": paper, "stroke": on ? c : muted, "strokeWidth": on ? 2.8 : 1.8 }), on && _jsx(Tag, { "x": u, "y": v + 6, "color": c, "strong": true, children: "A" }), !wait && _jsxs("g", { children: [!on && _jsx(Txt, { "x": u, "y": v + (i < 2 || i === 2 && par ? -21 : 32), "w": w * .255, "text": amp(values[i]!), "c": c, "size": 17 }), _jsx(Tap, { "x": u, "y": v, "label": name, "control": "time", "value": i })] })] });
            }), !wait && _jsx("g", { children: par ? _jsxs("g", { ...spot('sum', amp(a.total) + ' = ' + amp(a.one) + ' + ' + amp(a.two)), children: [_jsx(Txt, { "x": w / 2, "y": y - 28, "w": w * .96, "text": amp(a.total) + '  =  ' + amp(a.one) + '  +  ' + amp(a.two), "bold": true }), _jsx("rect", { "x": X(0), "y": y - 20, "width": X(a.one) - X(0), "height": 9, "fill": blue }), _jsx("rect", { "x": X(a.one), "y": y - 20, "width": X(a.total) - X(a.one), "height": 9, "fill": teal })] }) : _jsxs("g", { children: [_jsx(Txt, { "x": w / 2, "y": y - 26, "w": w * .94, "c": muted, "size": 16, "text": zh ? '同一条路 · 色带宽度表示电流' : 'One loop · band width shows current' }), _jsx("rect", { "x": X(0), "y": y - 18, "width": X(a.total) - X(0), "height": 8, "fill": blue })] }) }), _jsx(Guide, { "x": X(0), "y": y, "u": X(max), "v": y, "dash": false }), [0, .25, .5, .75, 1].map(f => _jsxs("g", { "key": f, children: [_jsx(Guide, { "x": X(f * max), "y": y, "u": X(f * max), "v": y + 6, "dash": false }), _jsx(Txt, { "x": X(f * max), "y": y + 25, "w": (w - 72) / 4 - 4, "text": scaled(f * max), "c": muted, "size": 16 })] })), _jsx(Tag, { "x": w - 14, "y": y + 6, "size": 16, children: "A" }), mark && (mark.set || mark.value !== undefined) && _jsx("g", { "data-mark": "", ...spot('pred', mark.describe(pred)), children: _jsx("circle", { "cx": X(pred), "cy": y, "r": 12, "stroke": warm, "strokeWidth": 2.8, "strokeDasharray": "5 3", "fill": "none" }) }), !wait && _jsxs("g", { children: [_jsx("path", { "data-answer": "", "d": `M${X(a.current)} ${y - 8}l8 8-8 8-8-8Z`, "fill": blue }), [0, 1].map(v => _jsx(Pick, { "key": v, "x": w * (.3 + .4 * v), "y": h - 14, "w": w * .39, "control": "parallel", "value": v, "active": p.parallel === v, "text": v ? zh ? '并联' : 'Parallel' : zh ? '串联' : 'Series' }))] }), _jsx(PlaceOnAxis, { "x": 25, "y": y - 20, "width": w - 50, "height": 55, "zero": 36, "unit": (w - 72) / max })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */