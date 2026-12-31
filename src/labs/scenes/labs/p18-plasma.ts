// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-plasma.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {helix,minDebyeCount,models,screening} from "../../../core/model/lecture/labs/crossover.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {clamp01,Dot,ochre,Pick,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,plane,space} from "./plot-paper.js";
import {Options,Threshold} from "./step-paper.js";
function Shield({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = screening(p, t);
    if (a.count < minDebyeCount)
        return _jsx(Threshold, { "w": w, "h": h, "label": zh ? '德拜球里平均有几个电子？' : 'Mean electrons per Debye sphere', "value": a.count, "bound": minDebyeCount, "goal": "above", "now": (zh ? '当前 ' : 'Here ') + clean(a.count, 6), "rule": zh ? '这里的近似至少需要 10 个' : 'This approximation needs at least 10', "adjust": zh ? '提高电子热能，或降低电子数密度' : 'Increase electron kT or reduce density' });
    const q = counterpart && !counterpart.kind && screening(counterpart, t).count >= minDebyeCount ? counterpart : p;
    const b = screening(q, t), limit = Math.max(a.lambda * 2, b.lambda * 2, p.probe!, q.probe!);
    const g = plane(w, h, 0, limit, 0, 1, { top: compact ? 188 : 65, bottom: 100, left: compact ? 52 : 292, right: 43 });
    const { X, Y } = g, cx = compact ? 77 : 116, cy = compact ? 74 : 124, r = compact ? 62 : 73;
    const radius = (d: number) => r * d / limit, rad = radius(a.r), ref = radius(a.lambda);
    const x = compact ? 274 : cx, tw = compact ? 234 : 221;
    const Q = (zh ? '净电荷 ' : 'Charge ') + clean(100 * a.charge, 5) + '%', V = (zh ? '电势比 ' : 'Potential ') + clean(100 * a.ratio, 5) + '%';
    const probe = 'r = ' + clean(a.r, 6) + ' mm', L = 'λD = ' + clean(a.lambda, 6) + ' mm';
    const cancel = clamp01(1 - a.charge);
    const absorbed = (zh ? '已抵消 ' : 'Cancelled ') + clean(100 * cancel, 5) + '%';
    const bar = compact ? 94 : 215, bw = compact ? 191 : 197;
    const labelY = compact ? 162 : 28, readX = (f: number) => compact ? w * f : 249 + (w - 249) * f;
    return _jsxs("g", { children: [_jsx(Txt, { "x": x, "y": compact ? 32 : 24, "w": tw, "text": probe, "c": blue, "bold": true, "id": "probe" }), _jsx(Txt, { "x": x, "y": compact ? 60 : 47, "w": tw, "text": L, "c": ochre, "size": 16, "id": "debye" }), _jsx("circle", { "cx": cx, "cy": cy, "r": r, "fill": "none", "stroke": faint, "strokeWidth": 1.4 }), _jsx("circle", { "cx": cx, "cy": cy, "r": rad, "fill": blue, "fillOpacity": .105, "stroke": blue, "strokeWidth": 2.4, ...spot('sphere', probe + ' · ' + Q) }), _jsx("circle", { "cx": cx, "cy": cy, "r": ref, "fill": "none", "stroke": ochre, "strokeWidth": 2.2, "strokeDasharray": "5 5" }), _jsx(Guide, { "x": cx, "y": cy, "u": cx + rad, "v": cy, "color": blue, "dash": false }), rad > 10 && _jsx(Dot, { "x": cx + rad, "y": cy, "r": 4.8 }), _jsxs("g", { ...spot('test', zh ? '正试探电荷，符号放大' : 'Positive test charge, enlarged symbol'), children: [_jsx("circle", { "cx": cx, "cy": cy, "r": 5.5, "fill": paper }), _jsx("path", { "d": `M${cx - 6} ${cy}h12m-6 -6v12`, "stroke": warm, "strokeWidth": 2.8 })] }), _jsxs("g", { ...spot('compensation', absorbed), children: [_jsx("rect", { "x": x - bw / 2, "y": bar - 5, "width": bw, "height": 10, "fill": blue }), _jsx("rect", { "x": x - bw / 2, "y": bar - 5, "width": bw * cancel, "height": 10, "fill": muted }), _jsx("path", { "d": `M${x + bw * (cancel - .5)} ${bar - 10}v20`, "stroke": ink, "strokeWidth": 2.2 }), _jsx(Txt, { "x": x, "y": bar + 29, "w": tw, "text": absorbed, "c": muted, "size": 16 })] }), _jsx(Txt, { "x": readX(.25), "y": labelY, "w": compact ? 188 : 190, "text": Q, "c": blue, "bold": true, "id": "q" }), _jsx(Txt, { "x": readX(.75), "y": labelY, "w": compact ? 188 : 190, "text": V, "c": teal, "id": "v" }), [0, .5, 1].map(j => _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": g.l, "u": g.r, "y": Y(j), "v": Y(j), "color": j ? faint : muted, "dash": !!j }), _jsx(Txt, { "x": g.l - 8, "y": Y(j) + 5, "w": 43, "text": 100 * j + '%', "c": muted, "align": "end", "size": 15 })] })), _jsx(Guide, { "x": X(a.lambda), "u": X(a.lambda), "y": g.t - 6, "v": g.b, "color": ochre, "width": 2.1 }), X(a.lambda) > g.l + 24 && _jsx(Txt, { "x": X(a.lambda), "y": g.b + 21, "w": 46, "size": 16, "c": ochre, "text": "\u03BBD" }), _jsx(Txt, { "x": g.l, "y": g.b + 21, "w": 24, "size": 15, "c": muted, "text": "0" }), _jsx(Txt, { "x": g.r + 35, "y": g.b + 21, "w": (g.r - g.l) * .46 + 26, "size": 15, "c": muted, "align": "end", "text": clean(limit, 5) + ' mm' }), [true, false].map(charge => {
                const point = (s: number) => [X(s * a.lambda), Y((charge ? 1 + s : 1) * Math.exp(-s))] as [
                    number,
                    number
                ];
                const high = limit / a.lambda;
                return _jsx(Trace, { "key": Number(charge), "c": charge ? blue : teal, "points": poly(150, f => point(Math.min(high, 32) * f)) + ' ' + point(high).join(','), "dash": charge ? undefined : '7 4', "name": charge ? Q : V, "id": charge ? 'charge' : 'ratio' });
            }), _jsx(Guide, { "x": X(a.r), "y": g.b, "u": X(a.r), "v": Y(a.charge), "color": ink }), _jsx(Guide, { "x": X(a.r), "y": Y(a.ratio), "u": X(a.r), "v": Y(a.charge), "color": ink, "dash": false, "width": 2 }), _jsx("circle", { "cx": X(a.r), "cy": Y(a.ratio), "r": 8.5, "stroke": teal, "fill": "none", "strokeWidth": 2.6, ...spot('V', V) }), _jsx(Dot, { "x": X(a.r), "y": Y(a.charge), "r": 5.9, "id": "Q", "name": Q }), _jsx(Drag, { "cx": X(a.r), "cy": Y(a.charge), "label": zh ? '探针距离' : 'Probe radius', "control": "probe", "value": g.u, "fixed": true, "at": "end" }), _jsx(Drag, { "cx": cx + rad, "cy": cy, "r": 21, "control": "probe", "fixed": true, "at": "end", "value": x => (x - cx) * limit / r, "label": zh ? '横拖蓝色探测圆的半径' : 'Slide the blue probe radius' }), _jsx(Txt, { "x": compact ? w / 2 : 447, "y": h - 56, "w": compact ? 380 : 363, "size": 16, "c": muted, "text": a.r === 0 ? zh ? 'r 趋近 0 的极限' : 'Limit as r approaches zero' :
                    (zh ? '探测半径 ' : 'Probe radius ') + clean(a.s, 5) + ' λD' })] });
}
function Orbit({ p, t, zh, compact, counterpart, rulers }: SceneProps) {
    const { w, h } = space(compact), a = helix(p, t), b = counterpart?.kind ? helix(counterpart, t) : a;
    const r = 64, ox = compact ? 82 : 119, oy = compact ? 144 : 128;
    const left = compact ? 184 : 265, right = w - 23, mid = (left + right) / 2;
    // 保留本题的一组参照。减小横向速度或增大 B 时，端面轨道能真的收小。
    const given = (key: string) => {
        const ruler = rulers?.find(c => c.key === key);
        if (!ruler)
            return p[key]!;
        // 局部滑尺的 initial 有时是定位刻度用的零点，不能把它当成磁场。
        const nominal = models.plasma!.spec.controls.find(c => c.key === key)!.initial;
        return nominal >= ruler.min && nominal <= ruler.max ? nominal : (ruler.min + ruler.max) / 2;
    };
    const base = helix({ ...p, field: given('field'), across: given('across'), along: given('along') }, t);
    const radial = r / (Math.max(a.radius, b.radius, base.radius) || 1);
    const span = 3 * Math.max(Math.abs(a.pitch), Math.abs(b.pitch), Math.abs(base.pitch), 5 * a.period, 5 * b.period, 5 * base.period);
    const ref = base.radius * radial, changed = ref > 2 && a.radius > 0 && Math.abs(ref - a.radius * radial) > 3;
    // 端面绕纸面旋转 90°，两幅投影中的竖向坐标都是 x，横向才分别是 −y 和 z。
    const Z = (z: number) => mid + (right - left) * z / (2 * span), Y = (x: number) => oy - x * radial, U = (y: number) => ox - y * radial;
    const end = (q: number) => { const v = a.at(q); return [U(v.y), Y(v.x)] as [
        number,
        number
    ]; };
    const now = a.now, turns = t / 2, R = a.radius * radial;
    const radius = (zh ? '半径 ' : 'Radius ') + clean(a.radius, 6) + ' mm';
    const axial = 'z = ' + clean(now.z, 6) + ' mm';
    const pitch = (a.radius ? (zh ? '每圈轴移 ' : 'Pitch ') : (zh ? '每周期轴移 ' : 'Δz per period ')) + clean(a.pitch, 6) + ' mm';
    const labels = compact ? 262 : 232;
    return _jsxs("g", { children: [_jsx(Txt, { "x": w * .25, "y": 24, "w": w * .46, "size": 16, "text": 'B = ' + clean(p.field!, 5) + ' mT' }), _jsx(Txt, { "x": w * .73, "y": 24, "w": w * .52, "c": blue, "text": axial, "id": "axial", "bold": true }), _jsx(Txt, { "x": ox, "y": 53, "w": ox * 2 - 4, "c": teal, "text": zh ? '端面 · −y, x' : 'End · −y, x', "size": 16 }), _jsx(Txt, { "x": mid, "y": 53, "w": right - left + 18, "c": blue, "text": zh ? '侧面 · z, x' : 'Side · z, x', "size": 16 }), _jsx(Guide, { "x": ox - r, "y": oy, "u": ox + r, "v": oy, "color": faint }), _jsx(Guide, { "x": ox, "y": oy - r, "u": ox, "v": oy + r, "color": faint }), _jsx(Arrow, { "x1": left, "y1": oy, "x2": right + 4, "y2": oy, "color": muted, "width": 1.7 }), _jsx(Guide, { "x": mid, "y": oy - r, "u": mid, "v": oy + r, "color": muted }), changed && _jsxs("g", { children: [_jsx("circle", { "cx": ox, "cy": oy, "r": ref, "stroke": muted, "fill": "none", "opacity": .76, "strokeDasharray": "2 5", "strokeWidth": 1.5 }), _jsx(Txt, { "x": ox, "y": labels - 23, "w": ox * 2 - 4, "text": (zh ? '灰圈 ' : 'Ref. ') + clean(base.radius, 5) + ' mm', "size": 15, "c": muted })] }), R > 0 && _jsx("circle", { "cx": ox, "cy": oy, "r": R, "stroke": teal, "fill": "none", "opacity": .34, "strokeDasharray": "4 4" }), _jsx(Guide, { "x": ox, "y": oy, "u": U(now.y), "v": Y(now.x), "color": teal, "dash": false }), _jsx(Guide, { "x": U(now.y), "y": Y(now.x), "u": Z(now.z), "v": Y(now.x), "color": faint }), _jsx(Trace, { "points": poly(156, f => end(turns * f)), "c": teal, "id": "endPath", "name": radius }), _jsx(Trace, { "points": poly(216, f => { const v = a.at(turns * f); return [Z(v.z), Y(v.x)]; }), "id": "sidePath", "name": pitch }), turns > .073 && R > 14 && _jsx(Arrow, { "x1": end(turns - .073)[0], "y1": end(turns - .073)[1], "x2": U(now.y), "y2": Y(now.x), "color": teal, "width": 2.3 }), a.pitch !== 0 && a.radius > 0 && seq(Math.floor(turns) + 1).map(j => _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": Z(j * a.pitch), "u": Z(j * a.pitch), "y": oy - R, "v": oy + r + 5, "color": faint }), _jsx(Dot, { "x": Z(j * a.pitch), "y": oy - R, "r": 4, "open": true, "c": blue })] })), _jsx(Dot, { "x": U(now.y), "y": Y(now.x), "c": warm, "r": 6.2, "id": "end", "name": radius }), _jsx(Dot, { "x": Z(now.z), "y": Y(now.x), "c": warm, "r": 7, "id": "side", "name": axial }), _jsx(Drag, { "cx": Z(now.z), "cy": Y(now.x), "control": "along", "fixed": true, "at": "end", "label": zh ? '沿磁场速度' : 'Axial velocity', "value": x => (x - mid) * 2 * span / (right - left) / (3 * a.period) }), _jsx(Txt, { "x": mid, "y": labels - 23, "w": right - left + 30, "c": muted, "size": 15, "text": (zh ? 'z 轴 ±' : 'z-axis ±') + clean(span, 5) + ' mm' }), _jsx(Txt, { "x": ox, "y": labels, "w": ox * 2 - 4, "c": teal, "text": radius, "id": "r", "size": 16 }), _jsx(Txt, { "x": mid, "y": labels, "w": right - left + 30, "c": blue, "id": "pitch", "text": pitch, "size": 16 }), compact && _jsx(Txt, { "x": w / 2, "y": 296, "w": w - 14, "text": p.across ?
                    (zh ? '已绕行 ' : 'Turns ') + clean(turns, 5) + (zh ? ' 圈' : '') : zh ? '无横向运动' : 'No transverse motion', "c": muted, "size": 16 }), _jsx(Txt, { "x": w * .245, "y": h - 53, "w": w * .47, "text": 'v∥ = ' + clean(p.along!, 6) + ' km/s', "size": 16 }), _jsx(Pick, { "x": w * .738, "y": h - 53, "w": w * .49, "control": "along", "text": zh ? '沿场速度归零' : 'Set v∥ to zero', "value": 0, "active": !p.along, "size": 16 })] });
}
export function Plasma(props: SceneProps) {
    const { w, h } = space(props.compact);
    return _jsxs("g", { children: [props.p.kind ? _jsx(Orbit, { ...props }) : _jsx(Shield, { ...props }), _jsx(Options, { "x": 8, "w": w - 16, "y": h - 16, "control": "kind", "selected": props.p.kind!, "items": props.zh ? ['德拜屏蔽', '磁约束'] : ['Shielding', 'Magnetic orbit'] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */