// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bridges.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {align,amplify,strings} from "../../../core/model/lecture/labs/bridges.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arm,Canary} from "./bridges-machines.js";
import {Chance} from "./c94-chance.js";
import {amber,Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
// 两行文字在同一列计分，空位也占一列。回溯时只揭开已经走过的后缀。
function Ribbon({ a, b, x, y, width, best = false }: {
    a: string;
    b: string;
    x: number;
    y: number;
    width: number;
    best?: boolean;
}) {
    const n = Math.max(a.length, b.length), dx = Math.min(width / n, 34);
    return _jsx("g", { children: seq(n).map(i => {
            const top = a[i] ?? '–', bottom = b[i] ?? '–', u = x + (i - (n - 1) / 2) * dx;
            const gap = top === '–' || bottom === '–', same = top === bottom, color = gap ? warm : same ? teal : muted;
            return _jsxs("g", { "key": i, children: [_jsx("rect", { "x": u - dx * .46, "y": y - 19, "width": dx * .92, "height": 65, "rx": 4, "fill": same ? teal : gap ? amber : paper, "fillOpacity": same ? .12 : 1, "stroke": gap ? warm : faint, "strokeDasharray": gap ? '4 3' : undefined }), _jsx(Tag, { "x": u, "y": y, "size": 18, "color": color, "strong": true, "id": (best ? 'aligned' : 'raw') + '0', "word": a || '∅', children: top }), same ? _jsx("path", { "d": 'M' + u + ' ' + (y + 5) + 'v12', "stroke": teal, "strokeWidth": 2 }) :
                        !gap && _jsx("path", { "d": 'M' + (u - 4) + ' ' + (y + 7) + 'l8 8m0 -8l-8 8', "stroke": warm, "strokeWidth": 1.8 }), _jsx(Tag, { "x": u, "y": y + 36, "size": 18, "color": color, "strong": true, "id": (best ? 'aligned' : 'raw') + '1', "word": b, children: bottom })] });
        }) });
}
function Alignment({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = align(p, t), trace = t >= 5;
    const dx = compact ? 54 : 51, dy = compact ? 34 : 43;
    const X = (j: number) => (compact ? 218 : 188) + dx * (j - a.b.length / 2), Y = (i: number) => (compact ? 151 : 173) + dy * (i - a.a.length / 2);
    const first = compact ? 96 : 494, second = compact ? 302 : 494, rw = compact ? 184 : 268, ty = compact ? 267 : 62, uy = compact ? 267 : 195;
    const fmt = (x: number) => digits(x, 5);
    const opt = a.total === a.filled;
    return _jsxs("g", { children: [_jsx(Options, { "x": 4, "w": w - 8, "y": 23, "items": strings.map(pair => pair[0] || '∅'), "control": "pair", "selected": p.pair! }), a.table.map((row, i) => _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": X(0) - dx * .81, "y": Y(i) + 6, "size": 17, "color": i === a.i ? blue : muted, children: a.a[i - 1] || '∅' }), row.map((v, j) => {
                        const order = (i - 1) * a.b.length + j, known = !i || !j || order <= a.filled, x = X(j), y = Y(i);
                        const hot = !trace && i === a.i && j === a.j, seen = a.trace.findIndex(n => n.x === i && n.y === j);
                        const source = !trace && a.i && i <= a.i && j <= a.j && i >= a.i - 1 && j >= a.j - 1;
                        const color = seen >= 0 ? teal : hot ? blue : source ? warm : faint;
                        const label = (a.a.slice(0, i) || '∅') + ' / ' + (a.b.slice(0, j) || '∅') + (known ? '\u3000' + fmt(v) : '');
                        return _jsxs("g", { "key": j, ...spot('cell' + i + j, label), children: [!i && _jsx(Tag, { "x": x, "y": y - dy * .68, "color": j === a.j ? blue : muted, "size": 16, children: a.b[j - 1] || '∅' }), _jsx("rect", { "x": x - dx / 2 + 2, "y": y - dy / 2 + 2, "width": dx - 4, "height": dy - 4, "rx": 4, "stroke": color, "fill": hot || seen === a.trace.length - 1 && trace ? amber : color, "fillOpacity": hot || seen === a.trace.length - 1 && trace ? 1 : seen >= 0 ? .11 : .04, "strokeWidth": hot || seen >= 0 ? 2 : 1 }), known && _jsx(Label, { "x": x, "y": y + 6, "width": dx - 7, "size": 18, "text": fmt(v), "strong": hot || seen >= 0, "tone": hot || seen >= 0 ? color : ink }), i > 0 && j > 0 && _jsx(Tap, { "x": x, "y": y, "w": dx, "h": dy, "label": label, "control": "time", "value": 5 * order / a.total })] });
                    })] })), _jsx("g", { "pointerEvents": "none", children: a.trace.slice(1).map((node, i) => {
                    const prev = a.trace[i]!, x = X(prev.y), y = Y(prev.x), u = X(node.y), v = Y(node.x);
                    const f = x === u ? .36 : y === v ? .28 : .265;
                    return _jsx(Arrow, { "key": i, "x1": x + (u - x) * f, "y1": y + (v - y) * f, "x2": u + (x - u) * f, "y2": v + (y - v) * f, "color": teal, "width": 2.3 });
                }) }), !compact && _jsx(Guide, { "x": 357, "y": 51, "u": 357, "v": h - 18, "color": faint, "dash": false }), _jsx(Label, { "x": first, "y": ty, "width": rw, "text": (zh ? '按位置  ' : 'Flush left  ') + fmt(a.naive), "size": 18, "strong": true, "tone": warm, "id": "straight" }), _jsx(Ribbon, { "x": first, "y": ty + 36, "a": a.a, "b": a.b, "width": rw }), trace || opt ? _jsxs("g", { children: [_jsx(Label, { "x": second, "y": uy, "width": rw, "text": (zh ? '最优  ' : 'Best  ') + fmt(a.optimal), "size": 18, "tone": teal, "strong": true, "id": "best" }), a.top ? _jsx(Ribbon, { "x": second, "y": uy + 36, "a": a.top, "b": a.bottom, "best": true, "width": rw }) : _jsx(Label, { "x": second, "y": uy + 52, "width": rw, "text": zh ? '从右下角往回走' : 'Trace from corner', "tone": teal, "size": 17 })] }) : a.values.length ? _jsxs("g", { children: [_jsx(Label, { "x": second, "y": uy, "width": rw, "text": zh ? '三个方向取最大' : 'Take the largest', "size": 17, "tone": muted }), a.values.map((v, i) => {
                        const wins = v === a.table[a.i]![a.j];
                        return _jsx(Label, { "key": i, "x": second, "y": uy + 26 * (i + 1), "width": rw, "text": '↖↑←'[i] + '\u3000' + fmt(v), "tone": wins ? blue : muted, "strong": wins, "size": 18, "id": 'move' + i });
                    })] }) : _jsxs("g", { children: [_jsx(Label, { "x": second, "y": uy, "width": rw, "text": zh ? '空串边界' : 'Empty prefix', "strong": true, "size": 18, "tone": blue }), _jsx(Label, { "x": second, "y": uy + 43, "width": rw, "text": (zh ? '每空一格扣 ' : 'Gap cost ') + fmt(p.gap!), "size": 17 })] }), _jsx(Label, { "x": compact ? w / 2 : 181, "y": h - 11, "width": compact ? w - 10 : 346, "size": 16, "tone": muted, "text": trace ? (zh ? '斜走配对，横走或竖走留空。' : 'Diagonal pairs. Other steps add gaps.') :
                    (zh ? '点格子看它来自哪一步。' : 'Tap a cell to see the choice.') })] });
}
function Grover({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), m = useMark(), hide = waitingForMark(m), a = amplify(p, hide ? 0 : t);
    const prev = amplify(p, Math.max(0, a.step - 1)), flip = a.step % 2 === 1;
    const first = p.start!, step = (w - 40) / 8, X = (j: number) => 20 + step * (j + .5);
    const zero = compact ? 119 : 103, Y = (v: number) => zero - (compact ? 70 : 61) * v;
    const low = compact ? 237 : 187, height = compact ? 49 : 38;
    const pct = (v: number) => digits(100 * v, 6) + '%', amp = (v: number) => digits(v, 4);
    const label = zh ? '测得标记项' : 'Marked outcome';
    const phase = hide ? (zh ? '菱形是目标' : 'Diamonds mark targets') : !a.step ? (zh ? '均匀起点' : 'Uniform start') :
        flip ? (zh ? '变号' : 'Flip sign') : (zh ? '绕均值反射' : 'Reflect');
    const target = a.amp[first]!, old = prev.amp[first]!;
    const before = a.step ? amp(old) + ' → ' + amp(target) : amp(target);
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .26, "y": 22, "width": w * .51, "size": 17, "text": compact || hide ? phase : phase + '  #' + first + '  ' + before, "strong": true, "tone": blue }), _jsx(Label, { "x": w * .747, "y": 22, "width": w * .48, "size": 17, "tone": muted, "id": "mean", "text": hide ? (zh ? '振幅相同' : 'Equal amplitudes') : (zh ? '平均振幅 ' : 'Mean ') + digits(a.mean, 5) }), _jsx(Guide, { "x": 15, "y": zero, "u": w - 13, "v": zero, "color": ink, "dash": false }), _jsx(Tag, { "x": 9, "y": zero + 5, "size": 15, "color": muted, children: "0" }), a.amp.map((v, j) => {
                const marked = a.on[j], color = marked ? blue : muted, x = X(j), bw = Math.min(35, step * .53), start = prev.amp[j]!;
                const id = (zh ? '格 ' : 'Slot ') + j + (hide ? '' : '\u3000' + pct(a.prob[j]!));
                return _jsxs("g", { "key": j, ...spot('amp' + j, id), children: [!hide && start !== v && _jsx("rect", { "x": x - bw / 2, "y": Math.min(zero, Y(start)), "width": bw, "height": Math.abs(Y(start) - zero), "stroke": color, "fill": "none", "strokeDasharray": "4 3", "strokeWidth": 1.5 }), _jsx("rect", { "x": x - bw / 2, "y": Math.min(zero, Y(v)), "width": bw, "height": Math.abs(Y(v) - zero), "fill": color, "opacity": marked ? .9 : .52 }), !hide && marked && Math.abs(Y(start) - Y(v)) > 6 && _jsx(Arrow, { "x1": x + bw / 2 + 5, "y1": Y(start), "x2": x + bw / 2 + 5, "y2": Y(v), "color": warm, "width": 2 }), marked && _jsx("path", { "d": 'M' + x + ' ' + (Y(v) + (v >= 0 ? -15 : 3)) + 'l6 6-6 6-6-6Z', "fill": blue }), _jsx("rect", { "x": x - bw / 2, "y": low, "width": bw, "height": height, "fill": paper, "stroke": color, "strokeWidth": marked ? 2 : 1 }), _jsx("rect", { "x": x - bw / 2, "y": low + height * (1 - a.prob[j]!), "width": bw, "height": height * a.prob[j]!, "fill": marked ? teal : muted, "fillOpacity": .68 }), _jsx(Tag, { "x": x, "y": low + height - 6, "size": 17, "color": ink, "strong": !!marked, children: j }), !hide && _jsx(Tap, { "x": x, "y": (low + height + 34) / 2, "w": step, "h": low + height - 34, "control": "start", "value": j, "at": "keep", "label": id })] });
            }), !hide && _jsxs("g", { "pointerEvents": "none", children: [_jsx(Guide, { "x": 12, "u": w - 12, "y": Y(a.mean), "v": Y(a.mean), "color": warm, "width": 2 }), compact && _jsx(Label, { "x": w / 2, "y": 221, "width": w - 14, "size": 16, "text": '#' + first + '   ' + before, "tone": blue })] }), _jsx(Label, { "x": w / 2, "y": h - 67, "width": w - 14, "size": 18, "strong": true, "id": "success", "tone": blue, "text": hide ? (zh ? '标出 2 轮后的命中概率。' : 'Mark the chance after two rounds.') :
                    label + '  ' + (a.step ? pct(prev.success) + ' → ' : '') + pct(a.success) }), _jsx(Chance, { "compact": !!compact, "percent": 100 * a.success, "word": label + ' ' + pct(a.success), "id": "answer", "mine": "mine" })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    canary: Canary, robotarm: Arm, alignment: Alignment, grover: Grover,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */