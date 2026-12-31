// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-capillary.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {meniscus} from "../../../core/model/lecture/labs/thermo-transfer.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Hatch,Pick,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,spot,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
export function Capillary({ p, t, zh, compact, counterpart, rulers, uid }: SceneProps) {
    const { w, h } = space(compact), a = meniscus(p, t), start = meniscus(p, 0);
    const values = [start, a], width = compact ? w : 398, level = compact ? 119 : 141;
    const panels = counterpart ? [p, counterpart] : [p];
    const ruler = rulers?.find(c => c.key === 'radius');
    const largest = Math.max(...panels.map(q => q.radius!));
    // 固定一段量程，让管壁确实跟着手势移动。跨过量级时，两支管一起换尺。
    const rail = Math.max(ruler?.max ?? largest, largest);
    const unit = rail / 2 ** Math.max(0, Math.floor(Math.log2(rail / largest)) - 1);
    const maxF = Math.max(...panels.map(q => meniscus({ ...q, angle: 0 }, 0).force));
    const tallest = Math.max(...panels.map(q => meniscus({ ...q, angle: 0 }, 4).h));
    const given = (key: string) => rulers?.find(c => c.key === key)?.initial || p[key]!;
    const base = { radius: rail / 2, angle: 0, tension: given('tension'), density: given('density'), gravity: given('gravity') };
    const center = meniscus(base, 4).h;
    const maxH = center * 2 ** Math.ceil(Math.log2(tallest / center));
    const length = (compact ? 43 : 66) / maxH, rScale = 31 / unit;
    const floor = compact ? 191 : 228, edge = compact ? 62 : 64, id = uid + '-first';
    const label = zh ? '拖管壁改半径' : 'Set tube radius';
    const left = compact ? 14 : width + 14, row = compact ? 41 : 74, first = compact ? 245 : 66;
    const names = zh ? ['截面积', '竖直合力', '平均高度'] : ['Area', 'Vertical pull', 'Mean level'];
    const pairs = [[Math.PI * start.r ** 2, Math.PI * a.r ** 2], [start.force, a.force], [start.h, a.h]];
    const col = w - left - 14, angles = [0, 60, 90, 120];
    const theta = angles.includes(p.angle!) ? '' : 'θ = ' + clean(p.angle!, 5) + '°  ·  ';
    return _jsxs("g", { children: [_jsx(Hatch, { "id": id, "c": teal }), _jsx("rect", { "x": 9, "y": level, "width": width - 18, "height": floor - level, "fill": blue, "fillOpacity": .12 }), _jsx("path", { "d": `M9 ${level - 22}V${floor}H${width - 9}V${level - 22}`, "stroke": muted, "strokeWidth": 2.2, "fill": "none" }), values.map((v, i) => {
                const c = i ? blue : teal, x = width * (i ? .74 : .24), r = 1000 * v.r * rScale;
                const L = x - r, R = x + r, surface = level - length * v.h, dy = Math.min(8, r * .45) * v.cos;
                // 二次曲线绕平均液面补回两侧的面积，h 取虚线与等体积平面之差。
                const arc = `M${L} ${surface - dy}Q${x} ${surface + 2 * dy} ${R} ${surface - dy}`;
                const radius = (i ? zh ? '当前 ' : 'Now ' : zh ? '起初 ' : 'Start ') + 'r = ' + clean(1000 * v.r, 4) + ' mm';
                const height = 'h = ' + clean(v.h * 1000, 5) + ' mm';
                const force = 'Fᵧ = ' + clean(v.force * 1000, 5) + ' mN';
                const u = x + 72;
                return _jsxs("g", { "key": i, ...spot(i ? 'tube' : 'start', radius + ' · ' + height + ' · ' + force), children: [_jsx(Txt, { "x": x, "y": 21, "w": width * .46, "text": radius, "c": c, "id": i ? 'tubeRadius' : 'origin', "bold": true, "size": 16 }), _jsx(Txt, { "x": x, "y": 45, "w": width * .47, "text": height, "c": c, "id": i ? 'height' : 'initialHeight', "bold": true }), _jsx("rect", { "x": L, "y": edge, "width": r * 2, "height": floor - edge - 2, "fill": paper }), _jsx("path", { "d": arc + `V${floor - 2}H${L}Z`, "fill": c, "fillOpacity": .22 }), _jsx("path", { "d": arc, "fill": "none", "stroke": c, "strokeWidth": 2.8 }), _jsx(Guide, { "x": L, "y": surface, "u": u + 5, "v": surface, "color": c, "width": 1 }), v.h !== 0 && _jsx("path", { "d": `M${u} ${level}V${surface}m-5 0h10 M${u - 5} ${level}h10`, "stroke": c, "strokeWidth": 2.4, "fill": "none" }), [L, R].map(z => _jsx(Guide, { "key": z, "x": z, "y": edge - 5, "u": z, "v": floor - 10, "color": ink, "width": 2.7, "dash": false })), _jsx(Arrow, { "x1": x, "y1": surface + dy / 2, "x2": x, "y2": surface + dy / 2 - (compact ? 24 : 29) * v.force / maxF, "color": warm, "width": 3.3 }), _jsx(Txt, { "x": x, "y": floor + 24, "w": width * .46, "text": force, "c": warm, "size": 16, "id": i ? 'F' : 'F0' }), i === 1 && _jsxs("g", { children: [_jsx(Dot, { "x": R, "y": floor - 17, "c": blue, "id": "r", "name": label, "open": true, "r": 6 }), _jsx(Drag, { "cx": R, "cy": floor - 17, "control": "radius", "fixed": true, "label": label, "r": 21, "value": u => Math.max(0, u - x) / (rScale * (2 - t / 4)) })] })] });
            }), _jsx(Guide, { "x": 10, "y": level, "u": width - 10, "v": level, "color": blue }), !compact && _jsx(Txt, { "x": left + col / 2, "y": 24, "w": col, "text": zh ? '当前值 ÷ 起初值' : 'Now / start', "bold": true }), pairs.map((pair, i) => {
                const y = first + row * i, firstValue = Math.abs(pair[0]!), now = Math.abs(pair[1]!);
                const max = Math.max(firstValue, now), scale = max ? 1 / max : 0;
                const amount = firstValue ? '× ' + clean(now / firstValue, 4) : zh ? '均为零' : 'Both zero';
                const from = compact ? left + 90 : left, bar = compact ? col - 190 : col, base = compact ? y - 13 : y + 9;
                return _jsxs("g", { "key": i, ...spot('ratio' + i, names[i] + ' · ' + amount), children: [_jsx(Txt, { "x": left, "y": y, "w": compact ? 86 : col * .58, "text": names[i]!, "align": "start", "size": 16 }), _jsx(Txt, { "x": w - 14, "y": y, "w": compact ? 90 : col * .4, "text": amount, "align": "end", "bold": true }), _jsx("rect", { "x": from, "y": base, "width": bar, "height": 16, "fill": faint, "opacity": .45 }), _jsx("rect", { "x": from, "y": base, "width": bar * firstValue * scale, "height": 6, "fill": `url(#${id})` }), _jsx("rect", { "x": from, "y": base + 10, "width": bar * now * scale, "height": 6, "fill": blue })] });
            }), _jsx(Txt, { "x": w / 2, "y": h - 48, "w": w - 12, "text": theta + (zh ? '斜纹是起初值，实色是当前值' : 'Stripes at start, solid now'), "size": 16, "c": muted }), angles.map((angle, i) => _jsx(Pick, { "x": w * (i + .5) / 4, "y": h - 14, "w": w * .235, "key": angle, "control": "angle", "value": angle, "active": p.angle === angle, "text": angle + '°' }))] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */