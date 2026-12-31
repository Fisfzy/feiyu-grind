// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-contact.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {transferHeat} from "../../../core/model/lecture/labs/thermo-transfer.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,num,ochre,signed,Trace,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,paper,poly,type SceneProps,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
type Heat = ReturnType<typeof transferHeat>;
const amounts = (a: Heat) => [a.metal.Q, a.wood.Q, a.conv, a.rad];
export function HeatFlow({ p, t, zh, compact, counterpart, rulers }: SceneProps) {
    const { w, h } = space(compact), a = transferHeat(p, t);
    const configs = counterpart ? [p, counterpart] : [p];
    const temps = configs.flatMap(q => [q.surface!, q.object!]);
    const seed = rulers?.find(c => c.key === 'object')?.initial ?? a.B;
    const min = Math.min(...temps, seed), max = Math.max(...temps, seed);
    const mid = (max + min) / 2, range = Math.max(12, (max - min) * 1.42);
    const width = compact ? w : 287, span = width - 46;
    const X = (v: number) => width / 2 + (v - mid) * span / range;
    const material = zh ? '材料初温' : 'Object', hand = zh ? '手的初温' : 'Hand';
    const label = zh ? ['金属', '木头', '对流', '辐射'] : ['Metal', 'Wood', 'Convection', 'Radiation'];
    const direction = a.A === a.B ? zh ? '同温，净传热为零' : 'Equal temperatures · no net heat' :
        a.A > a.B ? zh ? '热从手流向材料' : 'Heat goes from hand to object' : zh ? '热从材料流向手' : 'Heat goes from object to hand';
    const pos = compact ? 24 : width + 24, end = w - (compact ? 170 : 165), side = w - end;
    const limit = Math.max(...configs.map(q => q.seconds!));
    const at = (s: number) => pos + (end - pos) * s / limit, x = at(a.s);
    const colors = [blue, teal, ochre, warm];
    const start = compact ? 205 : 52, dy = compact ? 94 : 128, amp = compact ? 62 : 80;
    return _jsxs("g", { "role": "group", "aria-label": direction, children: [_jsx(Txt, { "x": width * .25, "y": 22, "w": width * .47, "text": material + ' ' + num(a.B) + '°C', "c": blue, "id": "B", "bold": true }), _jsx(Txt, { "x": width * .75, "y": 22, "w": width * .47, "text": hand + ' ' + num(a.A) + '°C', "c": warm, "id": "A", "bold": true }), !compact && _jsx(Txt, { "x": width / 2, "y": 60, "w": width - 10, "text": zh ? '◆ 接触面温度' : '◆ Interface temperature', "size": 16, "c": ink }), [a.metal, a.wood].map((v, i) => {
                const y = (compact ? 70 : 120) + i * (compact ? 50 : 77), u = X(a.A), b = X(a.B), m = X(v.contact);
                const word = label[i] + '  ' + num(v.contact) + '°C';
                return _jsxs("g", { "key": i, ...spot('touch' + i, word), children: [_jsx(Txt, { "x": width / 2, "y": y - 14, "w": width - 16, "text": (compact ? '◆ ' : '') + word, "c": colors[i]!, "bold": true, "size": 17 }), _jsx(Guide, { "x": 20, "y": y, "u": width - 20, "v": y, "color": faint, "dash": false }), _jsx(Guide, { "x": b, "y": y, "u": m, "v": y, "color": blue, "width": 4.4, "dash": false }), _jsx(Guide, { "x": u, "y": y, "u": m, "v": y, "color": warm, "width": 4.4, "dash": false }), _jsx("circle", { "cx": u, "cy": y, "r": 6.5, "fill": warm }), _jsx("circle", { "cx": b, "cy": y, "r": 8, "stroke": blue, "fill": paper, "strokeWidth": 2.6 }), _jsx("path", { "d": `M${m} ${y - 7}l7 7-7 7-7-7Z`, "fill": ink, "stroke": paper, "strokeWidth": 1.5 }), _jsx(Drag, { "cx": b, "cy": y, "control": "object", "fixed": true, "r": 20, "label": material + ' · ' + label[i], "value": v => mid + (v - width / 2) * range / span })] });
            }), _jsx(Txt, { "x": width / 2, "y": compact ? 154 : 245, "w": width - 12, "c": ink, "bold": true, "text": direction }), _jsx(Txt, { "x": (pos + w) / 2, "y": compact ? 184 : 23, "w": w - pos - 10, "c": muted, "size": 16, "text": (zh ? '累计传热' : 'Heat') + '  J/m²   ·   ' + num(a.s) + ' s   ·   ' + (zh ? '上下分尺' : 'Two scales') }), [0, 2].map((j, index) => {
                const y0 = start + dy * index, ends = configs.flatMap(q => amounts(transferHeat(q, 4)).slice(j, j + 2));
                const top = Math.max(0, ...ends), bottom = Math.min(0, ...ends);
                const Y = (v: number) => y0 + amp * (top === bottom ? 0.5 : (top - v) / (top - bottom));
                const yy = Y(0);
                return _jsxs("g", { "key": j, children: [_jsx("path", { "d": `M${pos} ${y0}v${amp} M${pos} ${yy}H${end}`, "stroke": muted, "strokeWidth": 1.3 }), _jsx(Txt, { "x": pos - 14, "y": yy + 5, "w": 17, "text": "0", "c": muted, "size": 15 }), _jsx(Guide, { "x": x, "y": y0 - 4, "u": x, "v": y0 + amp + 5, "color": muted }), [j, j + 1].map((k, i) => {
                            const c = colors[k]!, v = amounts(a)[k]!, z = y0 + amp * (.23 + i * .54);
                            const name = label[k] + ' ' + signed(v);
                            const points = (stop: number) => poly(56, f => {
                                const q = transferHeat(p, stop * f * f);
                                return [at(q.s), Y(amounts(q)[k]!)];
                            });
                            return _jsxs("g", { "key": k, ...spot('Q' + k, name + ' J/m²'), children: [_jsx(Trace, { "points": points(4), "c": c, "opacity": .28, "width": 2.4, "dash": i ? '6 4' : undefined }), _jsx(Trace, { "points": points(t), "c": c, "width": 2.9, "dash": i ? '6 4' : undefined }), _jsx(Dot, { "x": x, "y": Y(v), "c": c, "r": i ? 3.6 : 6, "open": !i }), _jsx(Guide, { "x": end + 12, "u": end + 28, "y": z, "v": z, "color": c, "dash": !!i, "width": 2.7 }), _jsx(Txt, { "x": end + 34, "y": z + 5, "w": side - 39, "text": name, "c": c, "bold": true, "size": 16, "align": "start" })] });
                        }), _jsx(Drag, { "cx": x, "cy": Y(amounts(a)[j]!), "control": "time", "r": 21, "label": zh ? '沿时间轴拖动' : 'Scrub time', "value": u => 4 * limit * (u - pos) / ((end - pos) * p.seconds!) })] });
            }), _jsx(Txt, { "x": w / 2, "y": h - 13, "w": w - 16, "text": (zh ? '横轴 0 到 ' : 'Time 0 to ') + num(limit) + ' s' + (zh ? ' · 四种情形分别计算' : ' · Separate cases'), "size": 16, "c": muted })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */