// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/lightlab-solid.tsx.
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import {percent} from "../../../core/model/lecture/labs/lightlab-series.js";
import {modeText,solid} from "../../../core/model/lecture/labs/lightlab-solid.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {VerticalGuess} from "./drive-paper.js";
import {NextShot} from "./lightlab-bench.js";
import {Hatch,ochre,print,Txt} from "./p18-ink.js";
import {blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,teal,useMark,waitingForMark} from "./paper.js";
import {Tap} from "./step-paper.js";
type Sample = ReturnType<typeof solid>;
function Rack({ x, y, w, h, n, values, Q, id, letter, zh }: {
    x: number;
    y: number;
    w: number;
    h: number;
    n: number;
    values: number[] | undefined;
    Q: number;
    id: string;
    letter: 'A' | 'B';
    zh: boolean;
}) {
    const dx = (w - 12) / n, r = Math.min(dx * .435, 10.3), pitch = Math.min(12, (h - 4) / Math.max(1, Q)), c = letter === 'A' ? blue : teal;
    const label = values ? String(values.reduce((s, u) => s + u, 0)) : '—';
    return _jsxs("g", { "transform": `translate(${x} ${y})`, children: [_jsx(Hatch, { "id": id, "c": print, "step": 4 }), _jsx(Txt, { "x": w / 2, "y": -h - 19, "w": w - 2, "size": 18, "text": `${letter}  ·  q = ${label}`, "c": c, "bold": true, "id": 'load-' + letter }), _jsx("path", { "d": `M2 -4v-${h - 4}h${w - 4}v${h - 4}`, "fill": "none", "stroke": print, "strokeWidth": 2 }), _jsx("rect", { "x": 0, "y": -h - 5, "width": w, "height": 6, "rx": 2, "fill": paper, "stroke": print, "strokeWidth": 1.6 }), seq(n).map(i => {
                const q = values?.[i], name = zh ? `${letter} 第 ${i + 1} 个振子` : `${letter} oscillator ${i + 1}`;
                return _jsxs("g", { "key": i, "transform": `translate(${6 + dx * (i + .5)} 0)`, ...spot(letter + '-' + i, `${name} · ${q ?? '—'}`), children: [_jsx("path", { "d": `M-.8 -2V${-h + 2}`, "stroke": print, "strokeOpacity": .64, "strokeWidth": 1.6 }), _jsx("path", { "d": `M1 -3V${-h + 2}`, "stroke": print, "strokeOpacity": .23, "strokeWidth": 1.2 }), _jsx("path", { "d": "M-3-1v-2h6v2", "fill": print, "stroke": print }), seq(q ?? 0).map(k => _jsxs("g", { "key": k, "transform": `translate(0 ${-3.5 - (k + .5) * pitch}) scale(${r} ${pitch * .465})`, "data-bead": letter, children: [_jsx("path", { "d": "M-1 0Q-1-.99 0-.99T1 0Q1 .99 0 .99T-1 0Z", "fill": c, "stroke": print, "vectorEffect": "non-scaling-stroke", "strokeWidth": .8 }), _jsx("path", { "d": "M-.69-.18Q-.22-.82 .67-.34", "stroke": paper, "fill": "none", "strokeWidth": .23, "opacity": .92 }), _jsx("path", { "d": "M-.8 .31Q0 .84 .8 .31", "stroke": print, "fill": "none", "strokeWidth": .18 })] }))] });
            }), _jsx("rect", { "x": -2, "y": -2, "width": w + 4, "height": 9, "rx": 2, "fill": `url(#${id})`, "stroke": print, "strokeWidth": 1.6 }), [8, w - 19].map(i => _jsx("path", { "key": i, "d": `M${i} 8h11v3H${i}Z`, "fill": print }))] });
}
function Transfer({ a, x, y, zh }: {
    a: Sample;
    x: number;
    y: number;
    zh: boolean;
}) {
    const now = a.last ?? a.bin;
    return _jsx("g", { children: [-1, 1].map((direction, i) => {
            const next = now + direction, ok = !!a.displayed && next >= 0 && next <= a.Q;
            const label = i ? (zh ? '从 B 移一份给 A' : 'Move one quantum from B to A') : (zh ? '从 A 移一份给 B' : 'Move one quantum from A to B');
            return _jsxs("g", { "key": i, "transform": `translate(${x} ${y + i * 41})`, children: [_jsxs("g", { "opacity": ok ? 1 : .25, "transform": `scale(${-direction} 1)`, ...spot('move-' + i, label), children: [_jsx("path", { "d": "M-16 0H16M8-7l8 7-8 7", "stroke": print, "strokeWidth": 2.1, "fill": "none" }), _jsx("ellipse", { "cx": -5, "cy": 0, "rx": 6.6, "ry": 4.6, "fill": i ? teal : blue, "stroke": paper, "strokeWidth": 1.4 }), _jsx("path", { "d": "M-8-1q2-2 6-.8", "stroke": paper, "strokeWidth": 1.15, "fill": "none" })] }), ok && _jsx(Tap, { "x": 0, "y": 0, "w": 48, "h": 39, "control": "bin", "value": next, "at": "start", "label": label })] });
        }) });
}
export function LightSolid({ p, t, zh, compact, uid }: SceneProps) {
    const mark = useMark(), waiting = waitingForMark(mark), a = solid(p, waiting ? 0 : t);
    const x = compact ? 57 : 366, w = compact ? 324 : 258, h = compact ? 100 : 167, top = compact ? 219 : 79, bottom = top + h;
    const n = Math.max(a.bin, a.Q) + 1, dx = w / n, X = (i: number) => x + (i + .5) * dx, Y = (v: number) => bottom - v * h;
    const status = a.k ? '#' + a.k : zh ? '示例' : 'Plan', selectY = compact ? 192 : 23;
    const rack = { Q: a.Q, w: compact ? 143 : 122, y: compact ? 117 : 144, h: compact ? 78 : 102, zh };
    return _jsx(_Fragment, { children: [_jsx(Hatch, { "id": uid + '-hist', "c": ochre, "step": 4.5 }), _jsx(Rack, { ...rack, "x": compact ? 20 : 12, "n": a.a, "values": a.displayed?.A, "id": uid + '-rail-a', "letter": "A" }), _jsx(Rack, { ...rack, "x": compact ? 237 : 195, "n": a.b, "values": a.displayed?.B, "id": uid + '-rail-b', "letter": "B" }), _jsx(Txt, { "x": compact ? 200 : 165, "y": compact ? 23 : 24, "w": compact ? 68 : 54, "text": status, "c": a.k ? ochre : muted, "size": 16.5, "bold": true, "id": "draw" }), _jsx(Transfer, { "a": a, "zh": zh, "x": compact ? 200 : 165, "y": compact ? 57 : 68 }), _jsx(Txt, { "x": compact ? 125 : 165, "y": compact ? 158 : 193, "w": compact ? 239 : 301, "size": 16.5, "c": print, "id": "multiplicity", "text": waiting ? 'ΩA × ΩB = ?' : a.weight ? `qA = ${a.bin}   ·   ${a.wa} × ${a.wb} = ${a.weight}` :
                    (zh ? '选定分配不可达' : 'Impossible split') }), !compact && _jsx(Txt, { "x": 165, "y": 226, "w": 282, "size": 16, "c": muted, "text": waiting ? `Q = ${a.Q}` :
                    (zh ? '总微观态数 ' : 'Total microstates ') + a.total }), _jsx(NextShot, { "x": compact ? 320 : 165, "y": compact ? 152 : 271, "w": compact ? 130 : 151, "k": a.k, "zh": zh }), _jsx(Txt, { "x": compact ? 105 : 484, "y": selectY, "w": compact ? 199 : 289, "size": 17, "c": blue, "bold": true, "id": "output", "text": `P(qA = ${a.bin}) = ${waiting ? '?' : percent(a.chance)}` }), _jsx(Txt, { "x": compact ? 302 : 484, "y": compact ? selectY : 54, "w": compact ? 183 : 261, "size": 16, "c": ochre, "id": "rate", "text": a.k ? `${a.hit} / ${a.k}  ·  ${percent(a.rate!)}` : zh ? '样本频率 —' : 'Frequency —' }), [0, .25, .5, .75, 1].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": x, "y": Y(v), "u": x + w, "v": Y(v), "color": v ? faint : muted, "dash": !!v, "width": 1.2 }), _jsx(Txt, { "x": x - 6, "y": Y(v) + 5, "w": 48, "text": v * 100 + '%', "align": "end", "size": 14.5, "c": muted })] })), seq(n).map(i => {
                const width = Math.min(43, .75 * dx), cx = X(i), hit = i === a.bin;
                const v = (a.weights[i] ?? 0) / a.total, rate = a.k ? (a.tally[i] ?? 0) / a.k : 0;
                return _jsxs("g", { "key": i, ...spot('split-' + i, 'qA = ' + i), children: [hit && _jsx("rect", { "x": cx - width * .6, "y": top - 5, "width": width * 1.2, "height": h + 35, "rx": 4.5, "fill": blue, "fillOpacity": .06, "stroke": blue, "strokeWidth": 1.2 }), !waiting && _jsx(_Fragment, { children: [rate > 0 && _jsx("rect", { "x": cx - width * .36, "y": Y(rate), "width": width * .72, "height": h * rate, "fill": `url(#${uid}-hist)`, "stroke": ochre }), v > 0 && _jsx("path", { "d": `M${cx - width / 2} ${Y(v)}h${width}`, "stroke": blue, "strokeWidth": 3.3 })] }), _jsx(Txt, { "x": cx, "y": bottom + 23, "size": 15.5, "w": dx, "text": String(i), "c": hit ? blue : i > a.Q ? muted : ink, "bold": hit }), i <= a.Q && _jsx(Tap, { "x": cx, "y": top + h / 2 + 10, "w": dx - 1, "h": h + 31, "label": 'qA = ' + i, "control": "bin", "value": i, "at": "start" })] });
            }), _jsx(Txt, { "x": x - 22, "y": bottom + 23, "w": 38, "size": 15.5, "text": "qA", "c": muted }), _jsx(Txt, { "x": compact ? 200 : 475, "y": compact ? 382 : 303, "w": compact ? 378 : 313, "size": 16.5, "c": print, "id": "mode", "text": waiting ? (zh ? '最可能的 qA   ?' : 'Most likely qA   ?') : zh ? `最可能 ${modeText(a, zh)}   ·   均值 ${fmt(a.mean, 4)}` :
                    `Mode ${modeText(a, zh)}   ·   Mean ${fmt(a.mean, 4)}` }), _jsx(VerticalGuess, { "x": X(a.bin), "y": top, "h": h, "zero": bottom, "unit": -h / 100, "value": 100 * a.chance, "reach": Math.min(23, dx) })] });
}
