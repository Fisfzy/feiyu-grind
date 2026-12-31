// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/machines.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { clamp, fmt } from "../../../core/model/lecture/labs/lab-kit.js";
import { crest, phaseFrame, phaseText } from "../../../core/model/lecture/labs/machines.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Neutral } from "./machines-neutral.js";
import { AngleMark,Iron,PoleCount } from "./machines-stator.js";
import { Arrow, blue, Drag, faint, Guide, ink, muted, paper, PlaceOnAxis, poly, type SceneProps,seq, spot, Tag, teal, useMark, waitingForMark, warm } from "./paper.js";
import { Label, Tap } from "./step-paper.js";
const tones = [blue, teal, warm];
const letters = ['A', 'B', 'C'];
const tau = 2 * Math.PI;
function Order({ v, x, y }: {
    v: SceneProps;
    x: number;
    y: number;
}) {
    const { zh, p, trying } = v;
    if (!trying)
        return _jsx(Tag, { "x": x, "y": y, "strong": true, "color": ink, "id": "sequence", "word": phaseText(p), children: phaseText(p) });
    return _jsx("g", { children: ['ABC', 'ACB'].map((name, i) => {
            const u = x + (i - .5) * 74, on = p.reverse === i;
            return _jsxs("g", { "key": name, children: [_jsx(Tag, { "x": u, "y": y, "color": on ? blue : muted, "strong": on, children: name }), on && _jsx(Guide, { "x": u - 21, "u": u + 21, "y": y + 6, "v": y + 6, "width": 3, "dash": false, "color": blue }), _jsx(Tap, { "control": "reverse", "value": i, "x": u, "y": y - 5, "h": 37, "w": 68, "at": "keep", "label": (zh ? '相序 ' : 'Sequence ') + name })] });
        }) });
}
function Peaks(v: SceneProps) {
    const { p, t, zh, compact } = v, mark = useMark(), wait = waitingForMark(mark);
    const w = compact ? 400 : 640, h = compact ? 400 : 320, L = compact ? 49 : 64, R = w - 34, T = 1000 / p.hz!, dx = (R - L) / T;
    const u = phaseFrame(p, t), x = (ms: number) => L + ms * dx, now = x(u.ms);
    const y = compact ? 177 : 137, r = compact ? 92 : 70, axis = y + r + 22;
    const when = zh ? '正峰' : 'peak';
    const delta = zh ? '正峰间隔 ' : 'Peak gap ';
    return _jsxs("g", { "data-engineering": "threephase", children: [_jsx(Order, { "x": compact ? 100 : 127, "y": 24, "v": v }), _jsx(Label, { "x": w * .743, "y": 24, "width": w * .49, "id": "instant", "size": 18, "strong": true, "text": 't = ' + fmt(wait ? 0 : u.ms, 5) + ' ms' }), _jsx(Guide, { "x": L, "u": R, "y": y, "v": y, "color": muted, "dash": false }), [-1, 0, 1].map(s => _jsxs("g", { "key": s, children: [s !== 0 && _jsx(Guide, { "x": L, "u": R, "y": y - s * r, "v": y - s * r, "color": faint }), _jsx(Tag, { "x": L - 8, "y": y - s * r + 5, "size": 15, "color": muted, "anchor": "end", children: fmt(s * p.peak!) })] })), seq(3).map(i => {
                const ms = 1000 * crest(p, i), color = tones[i]!, letter = letters[i]!;
                if (wait && i !== 0)
                    return null;
                const label = `${letter} ${when} · ${fmt(ms, 5)} ms`;
                return _jsxs("g", { "key": i, ...spot('crest-' + letter, label), children: [_jsx(Guide, { "x": x(ms), "u": x(ms), "y": y - r - 9, "v": axis - 6, "color": faint }), _jsx("polyline", { "points": poly(192, z => [L + (R - L) * z, y - r * Math.cos(tau * (z - ms / T))]), "fill": "none", "stroke": color, "strokeWidth": 3, "strokeDasharray": i === 1 ? '10 4' : i === 2 ? '3 4' : undefined }), _jsx(Tag, { "x": x(ms), "y": y - r - 17, "strong": true, "color": color, children: letter }), _jsx("circle", { "cx": x(ms), "cy": y - r, "r": 4.4, "fill": color }), _jsx(Tag, { "x": x(ms), "y": axis + 10, "size": compact ? 15 : 16, "color": color, "strong": true, children: fmt(ms, 5) })] });
            }), _jsxs(Tag, { "x": R, "y": axis + 10, "size": 15, "color": muted, "anchor": "end", children: [fmt(T, 5), "ms"] }), wait && _jsx(Label, { "x": w / 2, "y": h - 46, "width": w - 24, "text": zh ? 'A 走完 1 圈，B 在哪一刻到达峰顶？' : 'When does B peak within this cycle?', "size": 17 }), !wait && _jsxs("g", { children: [_jsx(Guide, { "x": now, "u": now, "y": y - r - 8, "v": axis - 9, "color": ink, "dash": false, "width": 1.8 }), u.values.map((q, i) => {
                        const label = letters[i] + '  ' + fmt(q * p.peak!) + ' V';
                        return _jsxs("g", { "key": i, ...spot('voltage-' + i, label), children: [_jsx("circle", { "cx": now, "cy": y - r * q, "r": 8 - i * 1.6, "fill": i ? tones[i] : paper, "stroke": tones[i], "strokeWidth": 2.4 }), _jsx(Label, { "x": w * (i + .5) / 3, "y": h - 46, "width": w / 3 - 8, "text": label, "tone": tones[i]!, "strong": true })] });
                    }), _jsx(Drag, { "control": "time", "cx": now, "cy": y, "r": 39, "value": u => (u - L) / (R - L) / p.hz!, "label": zh ? '移动三相共用时间线' : 'Move the shared cursor' })] }), mark?.value !== undefined && _jsxs("g", { ...spot('estimated-peak', (zh ? '你标的 B ' : 'Your B ') + fmt(mark.value) + ' ms'), children: [_jsx(Guide, { "x": x(mark.value), "u": x(mark.value), "y": y - r - 7, "v": axis - 5, "color": warm, "width": 3 }), _jsx("path", { "d": `M${x(mark.value) - 7} ${axis - 3}l7-10 7 10Z`, "fill": warm })] }), _jsx(PlaceOnAxis, { "x": L - 15, "y": y - r - 7, "width": R - L + 30, "height": 2 * r + 47, "zero": L, "unit": dx }), _jsx(Label, { "x": w / 2, "y": h - 11, "width": w - 16, "size": 17, "text": wait ?
                    (zh ? '纵轴为相电压，单位 V。' : 'Phase voltage in V.') : delta + '120°   ·   ' + fmt(T / 3, 5) + ' ms', "tone": muted, "id": "time-gap" })] });
}
const arc = (x: number, y: number, r: number, angle: number) => {
    const n = Math.max(1, Math.ceil(Math.abs(angle) * 22));
    return poly(n, z => [x + r * Math.cos(angle * z), y - r * Math.sin(angle * z)]);
};
function Field(v: SceneProps) {
    const { p, t, zh, compact } = v, w = compact ? 400 : 640, h = compact ? 400 : 320;
    const mark = useMark(), wait = waitingForMark(mark), time = wait ? 0 : t;
    const a = phaseFrame(p, time), { theta, mechanical } = a, elec = theta * Math.PI / 180, mech = mechanical * Math.PI / 180;
    const X = w * (compact ? .25 : .245), U = w - X, Y = compact ? 159 : 147, r = compact ? 82 : 85, scale = r * .57;
    const pole = (ang: number, len = 1) => [U + r * len * Math.cos(ang), Y - r * len * Math.sin(ang)] as const;
    const [tipX, tipY] = pole(mech, .69);
    const col = blue;
    const dir = zh ? (p.reverse ? '顺时针' : '逆时针') : (p.reverse ? 'Clockwise' : 'Counterclockwise');
    const fieldLabel = (zh ? '合场幅值比 ' : 'Field ratio ') + fmt(a.magnitude);
    const pInfo = (zh ? `${p.pairs} 对磁极` : `${p.pairs} pole pair${p.pairs === 1 ? '' : 's'}`);
    const speed = fmt(a.rpm) + ' r/min';
    const describe = wait ? (zh ? '从右侧 0° 出发，在右图半圆上标角度。' : 'Start at 0° on the right. Mark an angle on the right semicircle.') :
        mark?.value !== undefined ? (zh ? `三角是你标的 ${fmt(mark.value)}°，圆点是磁极。` : `Triangle · your ${fmt(mark.value)}°. Dot · field pole.`) :
            (zh ? '点朝外，叉朝里 · ' : 'Dot out, cross in · ') + dir;
    const spin = (p.reverse ? -1 : 1);
    return _jsxs("g", { "data-engineering": "rotatingfield", children: [_jsx(Order, { "v": v, "x": X, "y": 23 }), _jsx(Label, { "x": U, "y": 23, "width": w / 2 - 16, "size": 18, "text": 't = ' + fmt(a.ms, 4) + ' ms', "strong": true, "id": "phase-clock" }), _jsx(Label, { "x": X, "y": compact ? 54 : 49, "width": w / 2 - 10, "text": zh ? '绕组分量与合场' : 'Winding sum', "tone": muted, "size": 16 }), _jsx(PoleCount, { "v": v, "x": U, "y": compact ? 54 : 47, "w": w / 2 - 8 }), _jsx("circle", { "cx": X, "cy": Y, "r": scale * 1.5, "fill": "none", "stroke": faint, "strokeWidth": 1.5, "strokeDasharray": "2 5" }), a.axes.map(([x, y], i) => {
                const q = a.values[i]!, word = letters[i] + ' · ' + fmt(q);
                return _jsxs("g", { "key": i, ...spot('coil-' + i, word), children: [_jsx(Guide, { "x": X - r * x, "y": Y + r * y, "u": X + r * x, "v": Y - r * y, "color": muted, "width": 1.2 }), _jsx(Tag, { "x": X + (r + 9) * x, "y": Y - (r + 9) * y + 6, "color": tones[i]!, "strong": true, children: letters[i] }), _jsx(Arrow, { "x1": X, "y1": Y, "x2": X + scale * q * x, "y2": Y - scale * q * y, "color": tones[i]!, "width": 3 })] });
            }), _jsxs("g", { ...spot('field-sum', fieldLabel + ' · ' + fmt(theta) + '°'), children: [_jsx("polyline", { "points": arc(X, Y, r * .83, elec), "stroke": col, "strokeOpacity": ".35", "strokeWidth": 4, "fill": "none" }), _jsx(Arrow, { "x1": X, "y1": Y, "x2": X + a.x * scale, "y2": Y - a.y * scale, "color": ink, "width": 4 }), _jsx("circle", { "cx": X, "cy": Y, "r": 4.3, "fill": paper, "stroke": ink, "strokeWidth": 2 })] }), _jsxs("g", { ...spot('pole-ring', wait ? pInfo : pInfo + ' · ' + fmt(mechanical) + '° · ' + dir), children: [_jsx(Iron, { "v": v, "x": U, "y": Y, "r": r, "time": time }), seq(2 * p.pairs!).map(i => {
                        const angle = mech + i * Math.PI / p.pairs!, s = .42 * Math.PI / p.pairs!;
                        const path = poly(20, z => pole(angle - s + 2 * z * s, .724).slice() as [
                            number,
                            number
                        ]);
                        return _jsx("polyline", { "points": path, "key": i, "fill": "none", "stroke": i % 2 ? warm : blue, "strokeWidth": r * .09, "strokeDasharray": i % 2 ? '2 4' : undefined, "strokeLinecap": "butt" });
                    }), _jsx(Guide, { "x": U, "y": Y, "u": U + r * .94, "v": Y, "color": muted, "width": 1.5 }), _jsx("polyline", { "points": arc(U, Y, r * .46, mech), "fill": "none", "stroke": col, "strokeWidth": 3 }), _jsx(Arrow, { "x1": U, "y1": Y, "x2": tipX, "y2": tipY, "color": col, "width": 4.2 }), _jsx("circle", { "cx": U, "cy": Y, "r": 6, "fill": paper, "stroke": ink, "strokeWidth": 2.2 }), _jsx("circle", { "cx": tipX, "cy": tipY, "r": 5, "stroke": paper, "strokeWidth": 1.7, "fill": col }), _jsx(Drag, { "control": "time", "cx": tipX, "cy": tipY, "label": zh ? '拖动标出的磁极' : 'Drag the marked pole', "value": (x, y) => {
                            const rad = spin * Math.atan2(Y - y, x - U);
                            const near = rad + tau * Math.round((Math.abs(mech) - rad) / tau);
                            return clamp(near * p.pairs! / tau) / p.hz!;
                        } })] }), _jsx(AngleMark, { "v": v, "x": U, "y": Y, "r": r }), [zh ? '电角 ' : 'Electrical ', zh ? '机械角 ' : 'Mechanical '].map((head, i) => _jsx(Label, { "key": head, "x": i ? U : X, "y": compact ? 276 : 266, "width": w / 2 - 10, "text": head + fmt(i ? mechanical : theta, 2) + '°', "id": 'angle-' + i, "size": compact ? 18 : 20, "strong": true, "tone": i ? col : ink })), _jsx(Label, { "x": X, "y": compact ? 309 : 293, "width": w / 2 - 8, "size": 17, "text": fieldLabel, "tone": muted }), !wait && _jsx(Label, { "x": U, "y": compact ? 309 : 293, "width": w / 2 - 8, "size": 17, "text": speed, "tone": muted, "id": "sync-speed" }), compact && _jsx(Label, { "x": w / 2, "y": 344, "width": w - 16, "text": letters.map((l, i) => l + ' ' + fmt(a.values[i]!)).join('   ·   '), "size": 17, "tone": ink, "id": "contributions" }), _jsx(Label, { "x": w / 2, "y": h - 7, "width": w - 16, "size": compact ? 17 : 15, "text": describe, "tone": muted, "id": "direction" })] });
}
export const views = { threephase: Peaks, rotatingfield: Field, neutralwire: Neutral };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */