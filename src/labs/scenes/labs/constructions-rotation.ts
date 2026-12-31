// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/constructions-rotation.tsx.
import {characters,matrix} from "../../../core/model/lecture/labs/constructions-rotation.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,faint,Guide,ink,muted,type SceneProps,spot,Tag,teal} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export {Spinors} from "./m17-spinors.js";
const entry = (n: number) => Number.isInteger(n) ? String(n) : Math.abs(n) === .5 ? '−½' : n < 0 ? '−√3/2' : '√3/2';
const sumOf = (m: number[][]) => m.map((row, i) => {
    const v = row[i]!, s = entry(v).replace(/^-/, '−');
    return !i ? s : s.startsWith('−') ? ' − ' + s.slice(1) : ' + ' + s;
}).join('');
// 上表只保留三列。下方按类展开到六个群元素，平凡特征标的六个值都是 1。
export function Characters({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = characters(p, t), d = a.dimension, full = a.k === 3;
    const center = compact ? 83 : 129, cy = compact ? 152 : 144, dx = compact ? 52 : 67, dy = compact ? 43 : 38;
    const X = (j: number) => center + (j - (d - 1) / 2) * dx, Y = (i: number) => cy + (i - (d - 1) / 2) * dy;
    const x0 = compact ? 195 : 286, u = compact ? 239 : 357, step = compact ? 39 : 72;
    const T = (i: number) => (compact ? 140 : 122) + (compact ? 31 : 28) * i;
    const V = (j: number) => u + step * j, final = compact ? 368 : 590, header = T(-1);
    const sizes = [1, 3, 2], classes = zh ? ['恒等', '对换', '3 循环'] : ['Identity', 'Swap', '3-cycle'];
    const names = zh ? ['置换', '分块', '标准', '符号', '平凡'] : ['Permute', 'Block', 'Standard', 'Sign', 'Trivial'];
    const rows = zh ? ['χ', '平凡', '符号', '标准'] : ['χ', 'Triv.', 'Sign', 'Std.'];
    const ready = (v: number) => full ? String(v) : Math.round(v * 6) + '/6';
    const top = compact ? 276 : 243, bottom = compact ? 327 : 273;
    const l = compact ? 70 : 140, r = compact ? 306 : 489, unit = (r - l) / 6;
    const group = sizes.flatMap((n, j) => Array.from({ length: n }, () => j));
    const facts = (zh ? '维数  ' : 'Dimension  ') + a.mult.map((v, i) => v + ' × ' + [1, 1, 2][i]).join(' + ') + ' = ' + d;
    return _jsxs("g", { children: [_jsx(Options, { "x": 2, "w": w - 4, "y": 22, "items": names, "control": "rep", "selected": p.rep!, "at": "keep" }), _jsx(Options, { "x": 3, "w": w - 6, "y": 63, "items": classes.map((word, j) => word + ' × ' + sizes[j]), "control": "element", "selected": p.element!, "at": "keep" }), _jsxs("g", { ...spot('matrix', names[p.rep!] + ' · ' + classes[p.element!]), children: [[1, -1].map(i => {
                        const margin = compact && d === 3 && i === 1 ? 27 : 33;
                        const x = center - i * ((d - 1) / 2 * dx + margin), y = Y(0) - 20, z = Y(d - 1) + 20;
                        return _jsx("path", { "key": i, "d": 'M' + (x + i * 7) + ' ' + y + ' H' + x + ' V' + z + ' h' + (i * 7), "fill": "none", "stroke": muted, "strokeWidth": 1.8 });
                    }), p.rep === 1 && _jsx(_Fragment, { children: [_jsx(Guide, { "x": X(.5), "y": Y(0) - 17, "u": X(.5), "v": Y(2) + 17, "color": faint }), _jsx(Guide, { "x": X(0) - 25, "y": Y(.5), "u": X(2) + 25, "v": Y(.5), "color": faint })] }), a.current.map((row, i) => row.map((v, j) => {
                        const x = X(j), y = Y(i), on = i === j, number = entry(v);
                        return _jsxs("g", { "key": 3 * i + j, ...spot('entry' + i + j, (i + 1) + ',' + (j + 1) + ' · ' + number), children: [on && _jsx("circle", { "cx": x, "cy": y, "r": 17, "stroke": blue, "fill": blue, "fillOpacity": .09, "strokeWidth": 1.9 }), _jsx(Label, { "x": x, "y": y + 6, "width": dx + 8, "text": number, "size": on ? 18 : 16, "strong": on, "tone": on ? blue : ink })] });
                    }))] }), _jsx(Label, { "x": center, "y": compact ? 239 : 219, "width": center * 2 - 4, "size": 17, "strong": true, "text": (zh ? '迹  ' : 'Trace  ') + a.value, "tone": blue, "id": "trace" }), rows.map((s, i) => _jsx(Label, { "key": i, "x": x0, "y": T(i) + 6, "text": s, "tone": i ? muted : blue, "size": 16, "width": compact ? 43 : 66 })), classes.map((s, j) => {
                const active = j === p.element, k = j < a.k, col = active ? blue : k ? teal : muted;
                return _jsxs("g", { "key": j, children: [active && _jsx("rect", { "x": V(j) - step * .47, "y": header - 16, "width": step * .94, "height": T(3) - header + 31, "fill": blue, "fillOpacity": .095, "rx": 6 }), _jsx(Label, { "x": V(j), "y": header + 6, "size": 15, "text": ['e', '(23)', '(123)'][j]!, "tone": col, "width": step + 6, "strong": active }), [a.chi, ...a.rows].map((row, i) => _jsx(Label, { "key": i, "x": V(j), "y": T(i) + 6, "width": step - 3, "text": String(row[j]), "size": 17, "strong": k || active && !i, "tone": !i ? blue : k ? ink : muted, "id": 'term' + i + j })), active && _jsx(Guide, { "x": V(j) - 11, "u": V(j) + 11, "y": T(0) + 12, "v": T(0) + 12, "color": blue, "dash": false, "width": 2.4 }), _jsx(Tap, { "x": V(j), "y": (header + T(3)) / 2, "h": T(3) - header + 26, "w": step - 2, "control": "element", "value": j, "at": "keep", "label": s })] });
            }), _jsx(Guide, { "x": V(2) + step * .55, "u": V(2) + step * .55, "y": header - 13, "v": T(3) + 13, "dash": false, "color": faint }), _jsx(Label, { "x": final, "y": T(0) + 5, "text": full ? (zh ? '重数' : 'Mult.') : (zh ? '累加' : 'Sum'), "size": 16, "width": 57, "tone": teal }), a.mult.map((v, i) => _jsx(Label, { "key": i, "x": final, "y": T(i + 1) + 6, "width": 57, "size": 17, "tone": teal, "text": ready(v), "id": 'mult' + i, "strong": full })), (p.rep! < 2 ? [0, 1] : [p.rep!]).map(rep => {
                const active = rep === p.rep, other = matrix(rep, p.element!);
                const text = names[rep] + '  ' + sumOf(other) + ' = ' + a.value;
                return _jsx(Label, { "key": rep, "x": d === 3 ? w * (rep ? .75 : .25) : w / 2, "y": top, "text": text, "size": 17, "tone": active ? blue : muted, "strong": active, "id": 'diag' + rep, "width": d === 3 ? w * .479 : w * .9 });
            }), _jsx(Label, { "x": l / 2, "y": bottom + 6, "text": zh ? '平凡' : 'Trivial', "size": 16, "width": l - 4, "tone": teal }), group.map((j, i) => {
                const on = j < a.k, cx = l + (i + .5) * unit;
                return _jsxs("g", { "key": i, children: [on ? _jsx(Tag, { "x": cx, "y": bottom + 6, "size": 17, "color": teal, "strong": true, "id": 'value' + i, "word": classes[j] + ' · ' + a.chi[j], children: a.chi[j] }) : _jsx("circle", { "cx": cx, "cy": bottom, "r": 3.2, "fill": faint }), i > 0 && _jsx(Tag, { "x": cx - unit / 2, "y": bottom + 5, "size": 15, "color": muted, children: "+" }), (i === 0 || j !== group[i - 1]) && _jsx(_Fragment, { children: [_jsx(Guide, { "x": cx - unit * .37, "y": bottom + 13, "u": cx + (sizes[j]! - .63) * unit, "v": bottom + 13, "color": on ? teal : faint, "dash": false, "width": 2.4 }), _jsx(Tap, { "x": cx + (sizes[j]! - 1) * unit / 2, "y": bottom, "w": sizes[j]! * unit - 2, "h": 34, "control": "time", "value": 2 * (j + 1), "label": (zh ? '累加到 ' : 'Include through ') + classes[j] })] })] });
            }), _jsx(Label, { "x": (r + w) / 2, "y": bottom + 6, "width": w - r - 6, "size": 17, "text": full ? 'Σ/6 = ' + a.mult[0] : (zh ? '已加 ' : 'Added ') + a.k + '/3', "tone": teal, "strong": full }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 18 : 8), "text": full ? facts :
                    (zh ? '点下划线逐类加，算完 3 类才读重数' : 'Read multiplicities after all 3 classes'), "width": w - 16, "tone": ink, "size": 16, "id": "dimension" })] });
}
