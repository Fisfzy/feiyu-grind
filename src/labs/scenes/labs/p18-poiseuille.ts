// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-poiseuille.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {flowHeight,viscous} from "../../../core/model/lecture/labs/continuum-flow.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {clamp01,Dot,num,Trace,turn,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Options,Tap} from "./step-paper.js";
function Outside({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = viscous(p, t), R = compact ? 53 : 45, y = compact ? 125 : 113;
    const cx = w * .5, x = cx + R * Math.cos(a.angle), v = y - R * Math.sin(a.angle);
    const scale = R * .4 / Math.max(p.speed!, counterpart?.speed ?? 0);
    const X = (deg: number) => 32 + (w - 62) * deg / 360, Y = (cp: number) => h - 31 - (cp + 3) * (compact ? 19 : 12);
    const q = (p.theta! + 60 * t) % 360, stop = Math.abs(Math.sin(a.angle)) < 1e-12;
    const slide = (u: number, j: number) => (360 + Math.atan2(y - j, u - cx) * 180 / Math.PI) % 360;
    const speed = (stop && a.v !== 0 ? 'uθ ≈ ' : 'uθ = ') + clean(stop ? 0 : a.v, 6) + ' m/s', cp = 'Cp = ' + num(a.cp, 5);
    return _jsxs("g", { children: [[-1.02, -.68, -.39, -.17, -.045, .045, .17, .39, .68, 1.02].map((b, i) => {
                const line = (f: number): [
                    number,
                    number
                ] => {
                    const z = (w - 30) * (f - .5);
                    return [cx + z, y - R * flowHeight(z / R, b)];
                };
                return _jsxs("g", { "key": i, children: [_jsx(Trace, { "points": poly(132, line), "c": teal, "width": 1.6, "opacity": .75 }), i % 3 === 1 && [.16, .83].map(f => {
                            const [x1, y1] = line(f - .02), [x2, y2] = line(f + .02);
                            return _jsx(Arrow, { "key": f, "x1": x1, "y1": y1, "x2": x2, "y2": y2, "color": teal, "width": 1.55 });
                        })] });
            }), _jsx("circle", { "cx": cx, "cy": y, "r": R, "fill": paper, "stroke": ink, "strokeWidth": 2.5 }), _jsx(Guide, { "x": cx, "y": y, "u": cx + R, "v": y, "color": faint, "dash": false }), _jsx(Trace, { "points": poly(80, f => [cx + R * .42 * Math.cos(f * q * turn / 360), y - R * .42 * Math.sin(f * q * turn / 360)]), "c": blue, "width": 2 }), _jsx(Guide, { "x": cx, "y": y, "u": x, "v": v, "color": blue }), _jsx(Dot, { "x": cx, "y": y, "c": ink, "r": 3 }), _jsx(Arrow, { "x1": 20, "y1": y, "x2": 20 + scale * p.speed!, "y2": y, "color": blue, "width": 3 }), !stop && _jsx(Arrow, { "x1": x, "y1": v, "x2": x - scale * a.v * Math.sin(a.angle), "y2": v - scale * a.v * Math.cos(a.angle), "color": warm, "width": 3.1 }), _jsx(Dot, { "x": x, "y": v, "r": 7, "c": warm, "id": "probe", "name": num(q, 6) + '° · uθ = ' + clean(a.v, 7) + ' m/s · ' + cp }), _jsx(Drag, { "cx": x, "cy": v, "control": "theta", "at": "start", "value": slide }), _jsx(Txt, { "x": w * .22, "y": compact ? 233 : 205, "w": w * .39, "c": blue, "text": 'U = ' + clean(p.speed!, 5) + ' m/s', "id": "incident" }), _jsx(Txt, { "x": w * .71, "y": compact ? 233 : 205, "w": w * .54, "c": warm, "text": speed, "id": "speed", "bold": true }), _jsx(Txt, { "x": w * .245, "y": compact ? 265 : 228, "w": w * .46, "c": muted, "text": (stop ? zh ? '驻点 ' : 'Stagnation ' : zh ? '探针 ' : 'Probe ') + num(q, 5) + '°', "size": 16 }), _jsx(Txt, { "x": w * .71, "y": compact ? 265 : 228, "w": w * .45, "c": teal, "text": cp, "id": "coefficient", "bold": true }), [1, 0, -3].map(n => _jsxs("g", { "key": n, children: [_jsx(Guide, { "x": X(0), "y": Y(n), "u": X(360), "v": Y(n), "color": n ? faint : muted, "dash": false }), n !== 0 && _jsx(Txt, { "x": 14, "y": Y(n) + 5, "w": 22, "text": String(n), "c": muted, "size": 15 })] })), seq(5).map(i => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(90 * i), "y": Y(1), "u": X(90 * i), "v": Y(-3) + 5, "color": faint }), _jsx(Txt, { "x": X(90 * i), "y": h - 7, "w": 48, "text": 90 * i + '°', "c": muted, "size": 15 })] })), _jsx(Trace, { "points": poly(180, f => [X(f * 360), Y(1 - 4 * Math.sin(f * turn) ** 2)]), "c": teal, "id": "pressure", "name": zh ? '探针沿柱面扫过的压强系数' : 'Surface pressure coefficient' }), _jsx(Guide, { "x": X(q), "y": Y(1), "u": X(q), "v": Y(-3), "color": warm, "width": 2 }), _jsx(Dot, { "x": X(q), "y": Y(a.cp), "r": 6, "c": warm })] });
}
function Inside({ p, t, compact, zh, rulers, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = viscous(p, t);
    const seed = rulers?.find(r => r.key === 'radius')?.initial;
    const ref = seed && seed > 0 ? seed : p.radius! / 2, old = viscous({ ...p, radius: ref }, t);
    const configs = counterpart && !counterpart.kind ? [p, counterpart] : [p];
    const maxR = Math.max(ref * 2, ...configs.map(q => q.radius!));
    const maxU = Math.max(...configs.map(q => Math.abs(viscous({ ...q, radius: maxR }, t).U))) || 1;
    const maxQ = Math.PI * maxR ** 2 * maxU;
    const R = compact ? 63 : 57, y = compact ? 123 : 109, jaw = R * p.radius! / maxR, prev = R * ref / maxR;
    const negative = a.U < 0, base = w * (negative ? .514 : .101), cx = w * .802;
    const X = (u: number) => base + w * .192 * u / maxU;
    const area = clean(Math.PI * p.radius! ** 2, 6) + ' mm²', mean = clean(a.U, 6) + ' m/s';
    const marks = jaw < 7 ? [0] : jaw < 21 ? [-.6, 0, .6] : [-.74, -.5, -.25, 0, .25, .5, .74];
    const line = compact ? 211 : 186, products = compact ? 239 : 209;
    const at = compact ? 305 : 260, bars = compact ? 34 : 26, slot = w * .374, left = w * .286;
    const now = clean(p.radius!, 5) + ' mm', both = p.radius !== ref;
    const sign = negative ? -1 : 1, origin = negative ? left + slot : left;
    const gain = clean((p.radius! / ref) ** 2, 4), flow = old.Q ? clean(a.Q / old.Q, 4) : '—';
    const factors = a.U === 0 ? (zh ? '压差为零，各处都静止' : 'No pressure drop · no flow') : both ?
        (zh ? '均速 ×' + gain + '  ·  面积 ×' + gain + '  ·  流量 ×' + flow :
            'Mean ×' + gain + '  ·  Area ×' + gain + '  ·  Q ×' + flow) :
        (zh ? '管壁静止，管心最快' : 'Stationary walls · fastest at center');
    const drop = clean(p.drop!, 5) + ' Pa', warning = !a.laminar || both && !old.laminar;
    const swap = zh ? '压差反向' : 'Reverse pressure drop';
    const tally = warning ? (zh ? 'Re ≥ 2300 · 仅作试算' : 'Re ≥ 2300 · trial only') :
        (zh ? '同尺净流出 · ' : 'Net volume · ') + clean(t, 4) + ' s';
    return _jsxs("g", { children: [_jsx("rect", { "x": w * .057, "y": y - jaw, "width": w * .5, "height": jaw * 2, "fill": blue, "fillOpacity": .055 }), _jsx(Guide, { "x": base, "y": y - jaw, "u": base, "v": y + jaw, "color": muted }), both && _jsxs("g", { children: [_jsx(Trace, { "points": poly(72, f => [X(old.profile(2 * f - 1)), y + prev * (2 * f - 1)]), "c": teal, "width": 2.3, "dash": "4 3", "id": "oldProfile", "name": clean(ref) + ' mm · ' + clean(old.U, 6) + ' m/s' }), _jsx("circle", { "cx": cx, "cy": y, "r": prev, "stroke": teal, "strokeWidth": 2, "strokeDasharray": "4 3", "fill": "none" })] }), _jsxs("g", { ...spot('profile', (zh ? '平均流速 ' : 'Mean ') + mean), children: [_jsx(Trace, { "points": poly(80, f => [X(a.profile(2 * f - 1)), y + jaw * (2 * f - 1)]), "width": 3, "dash": a.laminar ? undefined : '6 5' }), marks.map(z => _jsx(Arrow, { "key": z, "x1": base, "y1": y + z * jaw, "x2": X(a.profile(z)), "y2": y + z * jaw, "color": blue, "width": 1.9, "dashed": !a.laminar })), _jsx(Guide, { "x": X(a.U), "y": y - jaw, "u": X(a.U), "v": y + jaw, "color": warm, "width": 2.3 })] }), [-1, 1].map(z => _jsxs("g", { "key": z, children: [_jsx(Guide, { "x": w * .057, "y": y + z * jaw, "u": w * .557, "v": y + z * jaw, "color": ink, "dash": false, "width": 3.3 }), _jsx(Dot, { "x": w * .53, "y": y + z * jaw, "r": 7, "c": blue, "open": true, "id": 'wall' + z, "name": 'R = ' + now }), _jsx(Drag, { "cx": w * .53, "cy": y + z * jaw, "r": z < 0 && jaw < 17 ? 0 : 24, "control": "radius", "at": "keep", "fixed": true, "value": (_, b) => Math.abs(b - y) * maxR / R })] })), _jsxs("g", { ...spot('area', area), children: [_jsx("circle", { "cx": cx, "cy": y, "r": jaw, "fill": blue, "fillOpacity": .115, "stroke": blue, "strokeWidth": 2.4 }), _jsx(Guide, { "x": cx, "y": y, "u": cx + jaw, "v": y, "color": blue, "width": 2, "dash": false }), _jsx(Dot, { "x": cx, "y": y, "r": 3, "c": ink })] }), _jsx(Txt, { "x": w * .30, "y": line, "w": w * .56, "text": (zh ? '均速 ' : 'Mean ') + mean, "size": 17, "c": warm }), _jsx(Txt, { "x": w * .59, "y": line, "w": 24, "text": "\u00D7", "size": 18 }), _jsx(Txt, { "x": cx, "y": line, "w": w * .37, "text": area, "c": blue }), _jsx(Txt, { "x": w * .31, "y": products, "w": w * .57, "bold": true, "id": "flow", "c": a.laminar ? blue : warm, "text": (a.laminar ? 'Q ≈ ' : zh ? '试算 Q ≈ ' : 'Trial Q ≈ ') + clean(a.Q, 6) + ' mL/s' }), _jsx(Txt, { "x": cx, "y": products, "w": w * .37, "id": "re", "text": 'Re ' + clean(a.Re, 5), "c": a.laminar ? ink : warm, "size": 16 }), _jsx(Txt, { "x": w / 2, "y": compact ? 270 : 234, "w": w - 20, "text": (!a.laminar || !old.laminar ? zh ? '试算 · ' : 'Trial · ' : '') + factors, "id": "factors", "word": both ? ((zh ? '与半径 ' : 'Compared with R ') + clean(ref, 5) + ' mm · ' + factors) : factors, "size": 16 }), (both ? [old, a] : [a]).map((q, i) => {
                const current = q === a, c = current ? blue : teal, j = at + (both ? i : .5) * bars;
                const length = slot * clamp01(Math.abs(q.Q) * t / (6 * maxQ));
                const volume = q.laminar ? clean(t * q.Q, 6) + ' mL' : '—';
                return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": 8, "y": j, "w": left - 15, "align": "start", "text": 'R ' + clean(q.R * 1000, 5) + ' mm', "c": c, "size": 16, "id": current ? 'radius' : 'baseRadius' }), _jsx(Guide, { "x": left, "y": j - 5, "u": left + slot, "v": j - 5, "color": faint, "width": 1.9, "dash": false }), seq(7).map(n => _jsx(Guide, { "key": n, "x": left + slot * n / 6, "y": j - 11, "u": left + slot * n / 6, "v": j + 1, "color": faint, "dash": false, "width": 1.2 })), q.laminar && _jsx("rect", { "x": Math.min(origin, origin + sign * length), "y": j - 10, "width": length, "height": 10, "fill": c }), _jsx(Txt, { "x": w - 8, "y": j, "align": "end", "w": w - left - slot - 13, "text": volume, "id": current ? 'volume' : 'baseVolume', "bold": current, "c": c, "size": 16 })] });
            }), _jsx(Txt, { "x": w * .192, "y": h - 13, "w": w * .36, "c": p.drop ? blue : muted, "size": 16, "id": "drop", "text": (p.drop ? '⇄ ' : '') + 'Δp ' + drop, "word": p.drop ? swap + ' · Δp ' + drop : 'Δp ' + drop }), !!p.drop && _jsx(Tap, { "x": w * .192, "y": h - 18, "w": w * .362, "h": 33, "control": "drop", "at": "keep", "value": -p.drop, "label": swap }), _jsx(Txt, { "x": w * .68, "y": h - 13, "w": w * .596, "size": 16, "c": warning ? warm : muted, "text": tally })] });
}
export function Pipe(props: SceneProps) {
    const { p, zh, compact } = props, { w } = space(compact);
    return _jsxs("g", { children: [_jsx(Options, { "x": 7, "y": 22, "w": w - 14, "items": zh ? ['圆管内 · 无滑移', '圆柱外 · 势流'] : ['Pipe · no slip', 'Cylinder · slip'], "selected": p.kind!, "control": "kind" }), p.kind ? _jsx(Outside, { ...props }) : _jsx(Inside, { ...props })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */