// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-field.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {gauss} from "../../../core/model/lecture/labs/electric-field.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,num,Pick,signed,Txt} from "./p18-ink.js";
import {Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {FreePoint,plane,space} from "./plot-paper.js";
import {Tap} from "./step-paper.js";
export function Field({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = gauss(p, t), c = p.center!, d = p.half!;
    const configs = counterpart ? [p, counterpart] : [p];
    const max = Math.max(...configs.flatMap(q => [Math.abs(q.center!) + q.radius!, q.half!, Math.abs(q.x!)]));
    const tall = Math.max(...configs.map(q => Math.max(q.radius!, Math.abs(q.y!))));
    const width = compact ? w : 318, height = compact ? 186 : 247;
    const g = plane(width, height, -max, max, -tall, tall, { equal: true, top: 28, bottom: 28, left: 34, right: 34 });
    const { X, Y } = g, u = X(p.x!), v = Y(p.y!), y = Y(0), radius = a.radius * g.sx;
    const right = gauss({ ...p, q1: 0 }, t), left = gauss({ ...p, q2: 0 }, t), pieces = [left, right, a];
    // 反转电荷时仍以不抵消的总量为满格。
    const E = left.E + right.E || 1, V = Math.abs(left.V) + Math.abs(right.V) || 1;
    const tilt = Math.max(...pieces.map(q => q.E ? Math.abs(q.Ey) / q.E : 0));
    const reverse = zh ? '右电荷换号' : 'Flip right sign', change = p.q2 ? -p.q2 : 1;
    const apart = d * g.sx < 17 || Math.hypot(Math.abs(u - X(0)) - d * g.sx, v - y) < 30;
    const shift = apart ? Math.max(30, d * g.sx) : d * g.sx, cy = y + (apart ? (v >= y ? -39 : 39) : 0);
    const tip = Math.min(26, Math.hypot(Math.abs(u - X(0)) - shift, v - cy) - 14);
    const start = compact ? 9 : 333, span = w - start - 7, b = compact ? 197 : 28, sep = compact ? 40 : 62;
    const title = zh ? '场强 · 方向相加' : 'Field · add vectors', pot = zh ? '电势 · 带符号相加' : 'Potential · add values';
    const unknown = zh ? '未定义' : 'Undefined';
    const field = a.probe ? 'E = ' + num(a.E) + ' N/C' : 'E · ' + unknown, potential = a.probe ? 'V = ' + num(a.V) + ' V' : 'V · ' + unknown;
    const flux = a.boundary ? (zh ? '电荷在球面上 · 通量未定义' : 'Charge on surface · flux undefined') :
        (zh ? '包住 ' : 'Inside ') + num(a.Q) + ' nC   ·   Φ = ' + num(a.flux) + ' N·m²/C';
    const qLabel = 'q₁ ' + num(p.q1!) + '  ·  q₂ ' + num(p.q2!) + ' nC';
    return _jsxs("g", { "role": "group", "aria-label": [qLabel, field, potential, flux].join(' · '), children: [_jsx("circle", { "cx": X(c), "cy": y, "r": radius, "stroke": teal, "strokeDasharray": "7 5", "strokeWidth": 2.2, "fill": teal, "fillOpacity": .06, ...spot('sphere', 'R = ' + num(a.radius) + ' m') }), _jsx(Guide, { "x": X(c), "y": y, "u": X(c), "v": y - radius, "color": teal }), _jsx(Guide, { "x": 13, "y": y, "u": width - 13, "v": y, "color": faint, "dash": false }), seq(11).map(i => seq(5).map(j => {
                const x = 19 + i * (width - 38) / 10, z = 19 + j * (height - 38) / 4, loc = gauss(p, t, g.u(x), g.v(z));
                if (!loc.probe || !loc.E || Math.hypot(x - u, z - v) < 24 || Math.hypot(Math.abs(x - X(0)) - shift, z - cy) < 22)
                    return null;
                const dx = 7 * loc.Ex / loc.E, dy = -7 * loc.Ey / loc.E;
                return _jsx(Arrow, { "key": i + '-' + j, "x1": x - dx, "y1": z - dy, "x2": x + dx, "y2": z + dy, "color": muted, "width": 1.2 });
            })), [p.q1!, p.q2!].map((q, i) => {
                const x = X(0) + (i ? shift : -shift), tone = q < 0 ? teal : q > 0 ? warm : muted;
                return _jsxs("g", { "key": i, ...spot('q' + i, 'q' + (i + 1) + ' = ' + q + ' nC'), children: [apart && _jsxs("g", { children: [_jsx(Guide, { "x": x, "y": cy, "u": X(i ? d : -d), "v": y, "dash": false, "color": tone, "width": 1.3 }), _jsx(Dot, { "x": X(i ? d : -d), "y": y, "r": 3, "c": tone })] }), _jsx("circle", { "cx": x, "cy": cy, "r": 12, "fill": paper, "stroke": tone, "strokeWidth": 2.3 }), _jsx(Tag, { "color": tone, "x": x, "y": cy + 6, "size": 18, "strong": true, children: q > 0 ? '+' : q ? '−' : '0' }), i === 1 && _jsx(Tap, { "x": x, "y": cy, "label": reverse, "control": "q2", "value": change, "at": "keep" })] });
            }), a.E > 0 && a.probe && _jsx(Arrow, { "x1": u, "y1": v, "x2": u + tip * a.Ex / a.E, "y2": v - tip * a.Ey / a.E, "color": blue }), _jsx(FreePoint, { "g": g, "x": p.x!, "y": p.y!, "label": zh ? '拖探针看电场和电势' : 'Move the field probe' }), _jsx(Txt, { "x": start, "y": b, "w": span * .52, "align": "start", "text": title, "c": muted, "size": 16 }), _jsx(Txt, { "x": start + span, "y": b, "w": span * .47, "align": "end", "text": field, "bold": true, "c": blue, "id": "probeE" }), _jsx(Txt, { "x": start, "y": b + 2 * sep, "w": span * .52, "align": "start", "text": pot, "c": muted, "size": 16 }), _jsx(Txt, { "x": start + span, "y": b + 2 * sep, "w": span * .47, "align": "end", "text": potential, "bold": true, "c": teal, "id": "probeV" }), a.probe ? pieces.map((item, i) => {
                const x = start + span * (i + .5) / 3, y1 = b + sep * .72, y2 = b + 2 * sep + sep * .56;
                const factor = (compact ? 44 : 61) / ((1 + tilt) * E), dx = item.Ex * factor, dy = -item.Ey * factor;
                const len = item.V / V * span * .124, sw = span * .127;
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": x - sw, "y": y1, "u": x + sw, "v": y1, "color": faint, "dash": false }), _jsx(Arrow, { "x1": x - dx / 2, "y1": y1 - dy / 2, "x2": x + dx / 2, "y2": y1 + dy / 2, "color": blue, "width": 3 }), item.E === 0 && _jsx(Dot, { "x": x, "y": y1, "r": 4, "c": blue, "open": true }), _jsx(Txt, { "x": x, "y": y1 + sep * .69, "w": span * .30, "text": i === 2 ? (zh ? '合场' : 'Net') :
                                'E' + (i ? '₂ ' : '₁ ') + num(item.E, 4), "c": blue, "id": 'field' + i, "word": num(item.Ex) + ', ' + num(item.Ey) + ' N/C', "size": 15 }), _jsx("rect", { "x": x - sw, "y": y2 - 5, "width": sw * 2, "height": 10, "fill": faint }), _jsx("rect", { "x": x + Math.min(len, 0), "y": y2 - 5, "width": Math.abs(len), "height": 10, "fill": item.V < 0 ? warm : teal }), _jsx("path", { "d": `M${x} ${y2 - 9}v18`, "stroke": ink, "strokeWidth": 1.6 }), _jsx(Txt, { "x": x, "y": y2 + sep * .63, "w": span * .29, "text": i === 2 ? zh ? '总电势' : 'Net' : signed(item.V, 4) + ' V', "c": item.V < 0 ? warm : teal, "size": 16, "id": 'potential' + i }), i < 2 && [y1, y2].map(z => _jsx(Tag, { "key": z, "x": x + span / 6, "y": z + 6, "size": 17, "strong": true, children: i ? '=' : '+' }))] });
            }) : _jsx(Txt, { "x": start + span / 2, "y": b + sep * 1.08, "w": span, "text": zh ? '探针在点电荷上' : 'Probe on point charge', "c": warm, "bold": true }), _jsx(Txt, { "x": w / 2, "y": h - 43, "w": w - 12, "c": teal, "text": flux, "size": 16, "id": "flux" }), _jsx(Txt, { "x": w * .3, "y": h - 13, "w": w * .58, "text": qLabel, "size": 16, "id": "charges" }), _jsx(Pick, { "x": w * .804, "y": h - 13, "w": w * .38, "text": reverse, "value": change, "control": "q2", "active": false })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */