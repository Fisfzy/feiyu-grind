// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/ensemble.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {gases,levels} from "../../../core/model/lecture/labs/ensemble.js";
import {criticalSpin,lattice,side} from "../../../core/model/lecture/labs/ensemble-spin.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {frameViews} from "./ensemble-frames.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,PlaceOnAxis,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {CellPicker,Label,Tap} from "./step-paper.js";
function Levels({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), m = useMark(), hide = waitingForMark(m), a = levels(p, t), guess = m?.value;
    const left = 40, step = (w - 80) / Math.max(8, a.g, a.lo, counterpart?.degeneracy ?? 0, counterpart?.lower ?? 0), axis = h * .79, X = (q: number) => left + (w - 80) * q / 100;
    return _jsxs("g", { children: [!hide && _jsxs("g", { children: [_jsx("rect", { "x": left, "y": axis - 6, "height": 12, "width": w - 2 * left, "fill": teal, "rx": 4 }), _jsx("rect", { "x": left, "y": axis - 6, "height": 12, "width": X(a.prob * 100) - left, "fill": blue, "rx": 4 }), _jsx(Guide, { "x": w / 2, "y": axis - 13, "u": w / 2, "v": axis + 13, "color": ink, "dash": false, "width": 1.6 })] }), [a.g, a.lo].map((n, j) => {
                const y = h * (.197 + .3 * j), tone = j ? teal : blue, pr = j ? 1 - a.prob : a.prob, u = left + n * step;
                const factor = j ? 1 : a.factor, height = 30 * factor;
                const cells = n <= 28 && step >= 5 ? n : 1, cell = n * step / cells;
                const title = (j ? zh ? '低能态 ' : 'Lower ' : zh ? '高能态 ' : 'Upper ') + n;
                return _jsxs("g", { "key": j, ...spot('level' + j, hide ? title : title + ' · ' + digits(pr * 100, 5) + '%'), children: [_jsx(Label, { "x": w / 2, "y": y - 31, "width": w - 12, "size": 18, "text": title + (hide ? '' : '\u3000·\u3000' + (zh ? '每个态 ' : 'Per state ') + digits(pr * 100 / n, 4) + '%'), "tone": tone }), _jsx(Guide, { "x": left - 9, "y": y + 18, "u": w - left + 9, "v": y + 18, "dash": false, "color": muted }), seq(cells).map(i => _jsxs("g", { "key": i, children: [_jsx("rect", { "x": left + i * cell + 1, "y": y - 16, "width": Math.max(0, cell - 2), "height": 31, "rx": 3, "stroke": tone, "fill": tone, "fillOpacity": .055 }), !hide && _jsx("rect", { "x": left + i * cell + 1, "y": y + 15 - height, "width": Math.max(0, cell - 2), "height": height, "fill": tone, "fillOpacity": .76, ...spot('weight' + j + '-' + i, (zh ? '单态权重 ' : 'Weight per state ') + digits(factor, 6)) })] })), !hide && n <= 28 && pr * (w - 80) / n > 4 && seq(n - 1).map(i => {
                            const u = X(100 * ((j ? a.prob : 0) + pr * (i + 1) / n));
                            return _jsx("path", { "key": i, "d": `M${u} ${axis - 6}v12`, "stroke": paper, "strokeWidth": 2 });
                        }), !hide && !j && _jsxs("g", { children: [_jsx(Pin, { "x": u, "y": y, "r": 8, "color": blue, "id": "count", "word": title }), _jsx(Drag, { "cx": u, "cy": y, "control": "degeneracy", "fixed": true, "value": x => (x - left) / step, "at": "keep" })] })] });
            }), !hide && _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": axis - 28, "width": w - 16, "size": 17, "text": (zh ? '高能级合计 ' : 'Upper total ') + digits(a.prob * 100, 6) + '%', "tone": blue }), _jsx("path", { "data-answer": "", "d": `M${X(a.prob * 100)} ${axis - 12}l9 12-9 12-9-12Z`, "stroke": ink, "fill": paper })] }), hide && _jsx(Guide, { "x": left, "y": axis, "u": w - left, "v": axis, "dash": false }), [0, 25, 50, 75, 100].map(q => _jsx(Tag, { "key": q, "x": X(q), "y": axis + 32, "color": muted, "size": 16, children: q + '%' })), !hide && _jsx(Label, { "x": w / 2, "y": h - 8, "width": w - 14, "size": 16, "tone": muted, "text": (zh ? '单态权重\u3000高 ' : 'Weight per state\u3000↑ ') + digits(a.factor, 5) + (zh ? '\u3000·\u3000低 1' : '\u3000·\u3000↓ 1') }), guess !== undefined && _jsx("circle", { "data-mark": "", "cx": X(guess), "cy": axis, "r": 15, "fill": "none", "stroke": warm, "strokeWidth": 2.5, "strokeDasharray": "6 4", ...spot('guess', m!.describe(guess)) }), m && _jsx(PlaceOnAxis, { "x": left - 12, "y": axis - 22, "width": w - 2 * left + 24, "height": 53, "zero": left, "unit": X(1) - left }), hide && _jsx(Label, { "x": w / 2, "y": axis - 32, "width": w - 18, "text": zh ? '猜高能级的总概率。' : 'Predict the upper level total.' })] });
}
function Modes({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = gases(p, t), step = (w - 28) / 11, X = (i: number) => 14 + step * (i + .5), A = h * .223;
    const peer = counterpart && gases(counterpart, t);
    const max = Math.max(1, ...a.slots.map(r => r.b || 0), ...(peer?.slots.map(r => r.b || 0) ?? []));
    const selected = Math.abs(a.focus.j), one = a.focus.E * a.focus.f;
    const emptyBose = a.T === 0 && p.bose! < 0;
    const count = (n: number | null) => n === null ? (zh ? '另算基态' : 'Ground separate') : a.T > 0 && n === 0 ? '≈ 0' : digits(n, 5);
    const part = digits(one, 5), sum = digits(2 * one, 5);
    const terms = part.length < 4 ? part + ' + ' + part : '2 × ' + part;
    const pair = one === 0 && a.T > 0 ? '≈ 0' : part.length <= 6 && 2 * Number(part) === Number(sum) ?
        terms + ' = ' + sum : (zh ? '合计 ' : 'Total ') + sum;
    const scale = Math.max(a.energy, peer?.energy ?? 0) || 1;
    return _jsxs("g", { children: [[false, true].map((b, i) => {
                const y = h * (i ? .758 : .327), tone = i ? teal : blue, focus = b ? a.focus.b : a.focus.f;
                const name = b ? zh ? '玻色子' : 'Bosons' : zh ? '费米子' : 'Fermions';
                const empty = b && emptyBose;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": w / 2, "y": y - A - 16, "width": w - 8, "text": name + '\u3000j = ' + a.focus.j + '\u3000·\u3000' + count(focus), "tone": tone }), _jsx(Guide, { "x": 14, "y": y - A / (i ? max : 1), "u": w - 14, "v": y - A / (i ? max : 1), "color": muted }), _jsx(Guide, { "x": 14, "y": y, "u": w - 14, "v": y, "color": faint, "dash": false }), a.slots.map((r, j) => {
                            const chosen = r.j === p.mode, val = b ? r.b : r.f, height = val === null ? 0 : A * val / (i ? max : 1);
                            return _jsxs("g", { "key": j, ...spot('state' + i + '-' + j, name + ' · j = ' + r.j + ' · ' + count(val)), children: [_jsx("rect", { "x": X(j) - step * .35, "y": y - height, "width": step * .7, "height": height, "rx": 3, "fill": tone, "fillOpacity": chosen ? 1 : .49 }), val === null && _jsx(Tag, { "x": X(j), "y": max > 2 ? y - A + 22 : y - 12, "color": warm, children: "?" }), Math.abs(r.j) === selected && _jsx("rect", { "x": X(j) - step * .45, "y": y - A - 3, "width": step * .9, "height": A + 6, "rx": 4, "fill": "none", "stroke": warm, "strokeWidth": 2, "strokeDasharray": chosen ? undefined : '4 3' }), !i && _jsx(Tag, { "x": X(j), "y": y + 20, "size": 16, "color": chosen ? warm : ink, children: r.j }), _jsx(Tap, { "x": X(j), "y": y - A / 2, "w": step, "h": A + 8, "label": name + ' j ' + r.j, "control": "mode", "value": r.j, "at": "keep" })] });
                        }), empty && _jsxs("g", { "pointerEvents": "none", children: [_jsx("rect", { "x": 12, "y": y - A / 2 - 14, "width": w - 24, "height": 28, "fill": paper }), _jsx(Label, { "id": "emptyBose", "x": w / 2, "y": y - A / 2 + 6, "width": w - 30, "size": 17, "tone": teal, "text": zh ? '0 K，μ < 0，粒子数可变，各态占据为 0' : '0 K, μ < 0 · Count can vary · All empty' })] })] });
            }), _jsx("g", { ...spot('kinetic', zh ? '费米子各态的动能贡献' : 'Fermion kinetic energy by mode'), children: a.slots.map((r, i) => {
                    const prior = a.slots.slice(0, i).reduce((s, q) => s + q.f * q.E, 0);
                    return _jsx("rect", { "key": i, "x": 14 + prior / scale * (w - 28), "y": h * .802, "width": r.E * r.f / scale * (w - 28), "height": 10, "fill": Math.abs(r.j) === selected ? warm : blue, "stroke": paper, "strokeWidth": 1, "opacity": Math.abs(r.j) === selected ? 1 : .5 });
                }) }), _jsx(Label, { "x": w * .5, "y": h * .898, "width": w - 10, "size": 16, "text": (zh ? '横虚线 = 1' : 'Level = 1') + '\u3000·\u3000' +
                    (selected ? 'j = ±' + selected + '\u3000' + pair : 'j = 0\u3000·\u30000') + ' K', "tone": warm }), _jsx(Label, { "x": w * .5, "y": h - 11, "width": w - 15, "size": 17, "text": (zh ? '费米总动能 ÷ kB ' : 'Kinetic sum / kB ') + (a.T > 0 && a.energy === 0 ? '≈ 0' : digits(a.energy, 5)) + ' K', "id": "energy" })] });
}
function Ising({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = lattice(p, t), s = Math.min(w * .557, h * .76) / side, x = 10, y = (h - s * side) / 2;
    const field = 2 * a.row.spins[p.probe!]! * p.bias!;
    const left = x + side * s + 14, right = w - 12, cx = (left + right) / 2, W = right - left;
    const X = (i: number) => left + W * i / Math.max(p.rounds!, counterpart?.rounds ?? 0), Y = (q: number) => h * (.364 - .176 * q);
    return _jsxs("g", { children: [_jsx(Label, { "x": x + s * 6, "y": y * .5 + 7, "width": s * side, "size": 17, "text": '#' + p.probe + (zh ? '\u3000·\u3000四邻贡献' : '\u3000·\u30004 bonds') }), Array.from(a.row.spins, (v, i) => {
                const u = x + s * (i % side), z = y + s * Math.floor(i / side), active = i === p.probe, neighbor = a.near.includes(i);
                return _jsxs("g", { "key": i, ...(active ? spot('cost', 'ΔE = ' + digits(a.d, 4) + ' J₀') : {}), children: [_jsx("rect", { "x": u + .8, "y": z + .8, "width": s - 1.6, "height": s - 1.6, "rx": 2, "fill": v > 0 ? blue : teal, "fillOpacity": active ? 1 : neighbor ? .7 : .32, "stroke": active ? warm : neighbor ? ink : 'none', "strokeWidth": active ? 2.8 : 1.2 }), _jsx("path", { "transform": `translate(${u + s / 2} ${z + s / 2}) scale(${s * .255} ${s * .255 * v})`, "d": "M-.72 -.1L0 -.87L.72 -.1M0 -.87V1", "fill": "none", "vectorEffect": "non-scaling-stroke", "stroke": active ? paper : ink, "strokeWidth": 1.5 })] });
            }), _jsx(CellPicker, { "x": x, "y": y, "w": s * side, "h": s * side, "cols": side, "rows": side, "control": "probe", "label": zh ? '观察哪一格' : 'Inspect site' }), _jsx(Label, { "x": x + s * 6, "y": h - 10, "width": s * side + 6, "text": 'kBT/J₀ = ' + digits(p.temp!, 4), "size": 17, "tone": muted }), _jsx(Label, { "x": cx, "y": h * .098, "width": W, "text": (zh ? '平均 ' : 'Mean ') + digits(a.row.mag, 4), "tone": blue, "size": 17 }), _jsx(Guide, { "x": left, "y": Y(0), "u": right, "v": Y(0) }), _jsx(Guide, { "x": left, "y": Y(1), "u": left, "v": Y(-1), "dash": false }), _jsx("polyline", { "points": a.rows.map((v, i) => [X(i), Y(v.mag)].join(',')).join(' '), "fill": "none", "stroke": blue, "strokeWidth": 1.5, "opacity": ".25" }), _jsx("polyline", { "points": a.rows.slice(0, a.n + 1).map((v, i) => [X(i), Y(v.mag)].join(',')).join(' '), "fill": "none", "stroke": blue, "strokeWidth": 2.4, ...spot('mean', (zh ? '平均自旋 ' : 'Mean spin ') + digits(a.row.mag, 5)) }), _jsx(Pin, { "x": X(a.n), "y": Y(a.row.mag), "id": "sweep", "word": a.n + (zh ? ' 轮' : ' sweeps'), "r": 5 }), _jsx(Tag, { "x": cx, "y": h * .59, "color": muted, "size": 16, children: a.n + ' / ' + p.rounds + (zh ? ' 轮' : ' sweeps') }), a.near.map((j, i) => {
                const term = 2 * a.row.spins[p.probe!]! * a.row.spins[j]!;
                const u = left + W * (i + .5) / 4, cy = h * .672, color = term > 0 ? blue : teal;
                return _jsxs("g", { "key": j, ...spot('bond' + i, '#' + j + ' · ' + term + ' J₀'), children: [_jsx("rect", { "x": u - W * .113, "y": cy - 11, "width": W * .226, "height": 22, "rx": 4, "fill": color, "opacity": .123 }), _jsx(Tag, { "x": u, "y": cy + 5, "color": color, "size": 16, children: term > 0 ? '+2' : '−2' })] });
            }), _jsx(Label, { "x": cx, "y": h * .773, "width": W, "text": 'ΔE ' + digits(a.d, 4) + ' J₀', "tone": warm, "size": 17 }), _jsx(Label, { "x": cx, "y": h * .855, "width": W, "text": (zh ? '接受 ' : 'Flip ') + digits(a.prob * 100, 4) + '%', "tone": warm, "size": 17, "id": "flip" }), _jsx("rect", { "x": left, "y": h * .881, "width": W, "height": 7, "fill": faint }), _jsx("rect", { "x": left, "y": h * .881, "width": W * a.prob, "height": 7, "fill": warm }), _jsx(Label, { "x": cx, "y": h * .975, "width": W, "text": p.bias ? 'h/J₀ = ' + digits(p.bias, 4) + ' → ' + (field > 0 ? '+' : '') + digits(field, 4) : 'Tc ≈ ' + digits(criticalSpin, 4), "size": 16, "tone": muted })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { partitionz: Levels, occupation: Modes, ising: Ising, ...frameViews };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */