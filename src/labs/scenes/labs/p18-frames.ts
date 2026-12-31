// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-frames.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {platform,tau} from "../../../core/model/lecture/labs/rigid-frame.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Ball} from "../physics/mechanics-art.js";
import {Dot,num,Pick,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,poly,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
// 两根加速度箭头从球缘起量。短虚线也能看清线尾，箭头不占球的半径。
function Vector({ x, y, u, v, scale, dash = false }: {
    x: number;
    y: number;
    u: number;
    v: number;
    scale: number;
    dash?: boolean;
}) {
    const length = Math.hypot(u, v) * scale;
    if (length < .45)
        return null;
    const head = Math.min(dash ? 5.5 : 8, length * .55), c = dash ? teal : warm;
    return _jsxs("g", { "transform": `translate(${x} ${y}) rotate(${Math.atan2(-v, u) * 360 / tau}) translate(10 0)`, children: [_jsx("line", { "x2": length - .7 * head, "stroke": c, "strokeWidth": 2.6, "strokeDasharray": dash ? '3 2' : undefined }), _jsx("path", { "d": `M${length} 0l${-head} ${-head * .55}v${head * 1.1}Z`, "fill": c })] });
}
export function Turn({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = platform(p, t), other = counterpart ? platform(counterpart, t) : a;
    const duration = Math.max(p.span!, counterpart?.span ?? 0);
    const R = compact ? 67 : 72, y = compact ? 136 : 131, s = R / (duration * Math.max(a.v, other.v));
    const accel = (compact ? 32 : 35) / Math.max(a.cor, a.out, other.cor, other.out, 1e-16);
    const from = Math.max(0, t - (a.w ? 3 * tau / Math.abs(a.w) : t));
    const ground = zh ? '地面看' : 'Lab frame', rider = zh ? '盘上看' : 'Rider';
    const coordinate = (x: number, y: number) => '(' + num(x, 4) + ', ' + num(y, 4) + ') m';
    const captions = [coordinate(a.R, 0), coordinate(a.x, a.y)];
    return _jsxs("g", { "role": "group", "aria-label": ground + ' ' + captions[0] + ' · ' + rider + ' ' + captions[1], children: [[false, true].map((rot, i) => {
                const x = w * (.25 + i * .5), theta = rot ? 0 : a.angle;
                const pos = (time: number) => {
                    const v = platform(p, time);
                    return [x + s * (rot ? v.x : v.R), y - s * (rot ? v.y : 0)] as const;
                };
                const [rx, ry] = pos(t);
                const ux = Math.cos(theta), uy = -Math.sin(theta), x1 = x + s * a.x * ux, y1 = y + s * a.x * uy;
                const x2 = x + s * a.y * uy, y2 = y - s * a.y * ux;
                const dim = rot ? teal : muted;
                const tag = R + 17, tx = rot && ry < y - R * .68 ? rx >= x ? -17 : 17 : 0, ty = rot && rx > x + R * .68 ? ry >= y ? -17 : 17 : 0;
                return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": x, "y": 23, "w": w * .47, "text": rot ? rider : ground, "size": 19, "bold": true }), _jsx("circle", { "cx": x, "cy": y, "r": R, "fill": teal, "fillOpacity": .045, "stroke": muted, "strokeWidth": 1.5 }), seq(24).map(k => {
                            const ang = theta + tau * k / 24;
                            return _jsx("path", { "key": k, "transform": `translate(${x} ${y}) rotate(${-ang * 360 / tau})`, "d": `M${R - 1} 0h${k % 6 ? -4 : -9}`, "stroke": k % 6 ? faint : muted, "strokeWidth": 1.8 });
                        }), _jsx(Guide, { "x": x - R, "y": y, "u": x + R, "v": y, "color": dim, "width": 1.3 }), _jsx(Guide, { "x": x, "y": y - R, "u": x, "v": y + R, "color": dim, "width": 1.3 }), _jsxs("g", { ...spot('axes' + i, zh ? '盘上横轴与纵轴' : 'Rotating axes'), children: [_jsx(Arrow, { "x1": x, "y1": y, "x2": x + R * ux, "y2": y + R * uy, "color": teal, "width": 2.5 }), _jsx(Arrow, { "x1": x, "y1": y, "x2": x + R * uy, "y2": y - R * ux, "color": teal, "width": 1.8 }), _jsx(Tag, { "x": x + tag * ux, "y": y + tag * uy + 5 + ty, "color": teal, "size": 16, "strong": true, children: "x\u2032" }), _jsx(Tag, { "x": x + tag * uy + tx, "y": y - tag * ux + 5, "color": teal, "size": 16, children: "y\u2032" })] }), _jsx(Guide, { "x": x1, "y": y1, "u": rx, "v": ry, "color": teal }), _jsx(Guide, { "x": x2, "y": y2, "u": rx, "v": ry, "color": teal }), _jsx("path", { "d": `M${x} ${y}L${x1} ${y1}L${rx} ${ry}Z`, "fill": blue, "fillOpacity": .09 }), _jsx(Trace, { "points": poly(252, f => [...pos((rot ? from : 0) * (1 - f) + t * f)]), "id": 'path' + i, "name": rot ? zh ? '盘上轨迹' : 'Rider path' : zh ? '地面轨迹' : 'Lab path' }), seq(5).map(k => {
                            const earlier = duration * k / 4;
                            if (earlier >= t || earlier < from)
                                return null;
                            const [u, v] = pos(earlier);
                            return _jsx(Dot, { "key": k, "x": u, "y": v, "r": 3.6, "open": true });
                        }), _jsx(Dot, { "x": x, "y": y, "r": 3, "c": ink }), _jsx("g", { ...spot('puck' + i, captions[i]!), children: _jsx(Ball, { "x": rx, "y": ry, "r": 9 }) }), rot ? _jsxs("g", { children: [_jsx(Vector, { "x": rx, "y": ry, "u": a.cx, "v": a.cy, "scale": accel, "dash": true }), _jsx(Vector, { "x": rx, "y": ry, "u": a.ax, "v": a.ay, "scale": accel })] }) : _jsx(Drag, { "cx": rx, "cy": ry, "control": "time", "value": v => (v - x) / (s * a.v), "label": zh ? '沿地面直线拖动' : 'Move along lab line' }), _jsx(Txt, { "x": x, "y": compact ? 249 : 243, "w": w * .46, "text": captions[i]!, "size": 18, "bold": true, "c": blue, "id": 'position' + i })] });
            }), _jsx(Txt, { "x": w * .25, "y": compact ? 282 : 268, "w": w * .47, "text": 'Ω = ' + num(a.w) + ' rad/s', "c": teal, "id": "spin" }), _jsx(Txt, { "x": w * .75, "y": compact ? 282 : 268, "w": w * .47, "text": (zh ? '同一半径 ' : 'Same r ') + num(a.R) + ' m', "bold": true, "id": "range" }), [warm, teal].map((c, i) => {
                const x = w * i / 2 + 8, v = i ? a.out : a.cor;
                const name = i ? (zh ? '离心项' : 'Centrifugal') : (zh ? '科氏项' : 'Coriolis');
                const y = compact ? 323 : 290;
                return _jsxs("g", { "key": i, children: [_jsx(Arrow, { "x1": x, "y1": y - 6, "x2": x + 28, "y2": y - 6, "width": 2.5, "color": c, "dashed": !!i }), _jsx(Txt, { "x": x + 37, "y": y, "w": w / 2 - 47, "align": "start", "text": name + '  ' + num(v, 4) + ' m/s²', "c": c, "id": 'accel' + i, "size": 16 })] });
            }), [-1, 0, 1].map((v, i) => {
                const txt = (zh ? ['顺时针', '不转', '逆时针'] : ['Clockwise', 'Still', 'CCW'])[i]!;
                return _jsx(Pick, { "key": v, "x": w * (i + .5) / 3, "y": h - 10, "w": w * .31, "text": txt, "control": "omega", "value": v * (Math.abs(a.w) || Math.PI / 2), "active": v === Math.sign(a.w), "size": 16 });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */