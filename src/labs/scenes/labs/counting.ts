// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/counting.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {li,primeCount,remainderRow} from "../../../core/model/lecture/labs/counting.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Bus,Martingale} from "./m17-wait.js";
import {amber,blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,plane,space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
// 上排是本轮检查的 x。连线落在真实余数上，重合的终点只标一次。
function Remainders({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = remainderRow(p, t), square = !!p.square;
    const size = Math.min(a.row.length, compact ? 7 : 12), first = Math.max(0, a.count - size);
    const sparse = a.n > (compact ? 10 : 16);
    const cols = sparse ? (compact ? 7 : 12) : a.n, left = Math.min(a.n - cols, Math.max(0, a.b - Math.floor(cols / 2)));
    const top = compact ? 114 : 94, low = compact ? (sparse ? 228 : 240) : (sparse ? 180 : 188);
    const X = (j: number) => 14 + (w - 28) * (j + .5) / size;
    const Y = (k: number) => 14 + (w - 28) * (k + .5) / cols;
    const candidates = seq(size).map(i => {
        const j = i + first, x = square ? j : a.row[j]!;
        return { i, x, j, v: square ? a.row[j]! : x % a.n, seen: j < a.count };
    });
    const hits = new Set(a.row.slice(0, a.count).map(x => square ? x : x % a.n));
    const answer = a.found.length > 5 ? a.found.length + (zh ? ' 个解' : ' solutions') : a.found.length ? 'x = ' + a.found.join(', ') :
        a.count === a.row.length ? zh ? '本周期无解' : 'No solution' : zh ? '继续找' : 'Keep looking';
    const end = !!a.found.length, complete = a.count === a.row.length;
    const upper = square ? (zh ? '先平方，再除以 ' : 'Square, then divide by ') + a.n :
        (zh ? '先取除以 ' : 'Start with x mod ') + a.m + (zh ? ' 余 ' : ' = ') + a.a + (zh ? ' 的数' : '');
    const detail = square ? (zh ? '出现的余数 ' : 'Residues seen ') + [...hits].sort((a, b) => a - b).slice(0, 8).join('、') + (hits.size > 8 ? '…' : '') :
        end ? a.found[0] + ' + ' + a.period + ' = ' + (a.found[0]! + a.period) + (zh ? ' 也满足' : ' also works') :
            (zh ? '两个余数再除以 ' : 'Targets mod ') + a.d + (zh ? '，分别余 ' : '   →   ') + a.a % a.d + '、' + a.b % a.d;
    const desc = (square ? 'x²' : 'x') + ' mod ' + a.n;
    const math = zh ? '下排选目标余数 ' : 'Choose the target below ';
    return _jsxs("g", { children: [_jsx(Options, { "x": 12, "w": w - 24, "y": 22, "items": zh ? ['合并同余条件', '列出平方余数'] : ['Two conditions', 'Square residues'], "control": "square", "selected": p.square! }), _jsx(Label, { "x": w * .38, "y": compact ? 70 : 60, "width": w * .69, "size": 18, "strong": true, "text": upper }), _jsx(Label, { "x": w * .86, "y": compact ? 70 : 60, "width": w * .25, "size": 16, "tone": muted, "text": a.count + ' / ' + a.row.length }), candidates.map(({ i, j, x, v, seen }) => {
                const cx = X(i), on = seen && v === a.b, tone = on ? teal : blue;
                const target = v - left, inside = target >= 0 && target < cols;
                const tx = sparse ? cx : Y(target);
                const showSquare = square && !sparse && size < 9;
                const start = top + (showSquare ? 41 : 15), control = .46 * (low - start);
                return _jsxs("g", { "key": j, ...spot('remainder' + j, 'x = ' + x + (seen ? ' → ' + v : '')), children: [seen && _jsx("path", { "d": 'M' + cx + ' ' + start + 'C' + cx + ' ' + (start + control) + ' ' + tx + ' ' + (low - control) + ' ' + tx + ' ' + (low - 15), "fill": "none", "stroke": tone, "strokeWidth": on ? 3.8 : 1.9, "strokeOpacity": on ? 1 : .55, "strokeDasharray": on ? undefined : '5 3' }), on && _jsx("circle", { "cx": cx, "cy": top - 2, "r": 17, "fill": amber }), _jsx(Label, { "x": cx, "y": top + 4, "width": (w - 28) / size - 6, "size": 19, "text": seen ? String(x) : '·', "strong": true, "tone": !seen ? muted : on ? ink : blue }), seen && showSquare && _jsx(Label, { "x": cx, "y": top + 32, "width": (w - 28) / size - 5, "size": 15, "text": String(x * x), "tone": muted }), seen && sparse && _jsx(Label, { "x": cx, "y": low + 5, "width": (w - 28) / size - 4, "size": 17, "text": String(v), "strong": true, "tone": on ? teal : inside ? blue : muted })] });
            }), !sparse && seq(cols).map(i => {
                const x = Y(i), lit = hits.has(i), active = i === a.b;
                return _jsxs("g", { "key": i, children: [_jsx("circle", { "cx": x, "cy": low, "r": 14, "fill": active ? amber : paper, "stroke": active ? (lit ? teal : warm) : lit ? blue : faint, "strokeWidth": active ? 3 : 1.8, "strokeDasharray": lit ? undefined : '3 3' }), _jsx(Tag, { "x": x, "y": low + 6, "size": 17, "color": active ? ink : lit ? blue : muted, "strong": lit || active, children: i }), _jsx(Tap, { "x": x, "y": low, "w": Math.min(59, (w - 28) / cols), "h": 38, "control": "b", "label": 'b = ' + i, "value": i })] });
            }), _jsx(Label, { "x": w * .27, "y": low + 44, "width": w * .48, "size": 17, "text": desc + ' = ' + a.b, "tone": muted }), _jsx(Label, { "x": w * .75, "y": low + 44, "width": w * .45, "size": 18, "strong": true, "tone": end ? teal : complete ? warm : muted, "text": answer, "id": "solution" }), _jsx(Label, { "x": w / 2, "y": low + 72, "width": w - 19, "size": 16, "text": detail, "tone": end ? teal : ink }), sparse ? _jsx(_Fragment, { children: [_jsx(Label, { "x": w / 2, "y": h - 43, "text": math + a.b, "tone": muted, "size": 15, "width": w - 14 }), seq(cols).map(i => {
                        const v = i + left, x = Y(i);
                        return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": x, "y": h - 14, "width": (w - 28) / cols - 3, "text": String(v), "tone": v === a.b ? blue : muted, "strong": v === a.b, "size": 17 }), v === a.b && _jsx("path", { "d": 'M' + (x - 11) + ' ' + (h - 7) + 'h22', "stroke": blue, "strokeWidth": 2.5 }), _jsx(Tap, { "x": x, "y": h - 20, "w": (w - 28) / cols, "h": 38, "control": "b", "value": v, "label": 'b = ' + v })] });
                    })] }) : _jsx(Label, { "x": w / 2, "y": h - 18, "width": w - 18, "tone": muted, "size": 16, "text": end ? (zh ? '点下排圆圈换目标，实线指向命中处' : 'Choose a circle below · solid curves hit the target') :
                    (zh ? '点下排圆圈，找一个能连上的余数' : 'Tap a residue below to find a match') })] });
}
function Prime({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = primeCount(p, t), N = p.limit!, prop = !!p.density;
    const max = Math.max(N, counterpart?.limit ?? 2);
    const val = (x: number, amount: number) => prop ? 100 * amount / x : amount;
    const high = prop ? 78 : Math.max(2, li(max) * 1.1);
    const g = plane(w, h, 1, max, 0, high, { top: 73, bottom: compact ? 176 : 151, left: 65, right: 35 }), { X, Y } = g;
    const K = Math.max(1, Math.floor(a.x / 10)), reference = a.pi[K]!;
    const at = (i: number) => Y(val(i, a.pi[i]!)), n = Math.min(a.x - 1, 1500);
    const stair = seq(n + 1).map(i => {
        const x = Math.round(1 + (a.x - 1) * i / n);
        return i === 0 ? 'M' + X(x) + ' ' + at(x) : 'H' + X(x) + 'V' + at(x);
    }).join('');
    const width = Math.min(700, N - 1);
    const estimate = seq(width + 1).map(j => {
        const x = 2 + (N - 2) * j / width;
        return X(x) + ',' + Y(val(x, li(x)));
    });
    const format = (x: number) => clean(x, 5) + (prop ? '%' : '');
    const lower = compact ? 286 : 231, gap = compact ? 39 : 31;
    const left = compact ? 97 : 144, right = compact ? 208 : 391;
    const density = compact ? 275 : 484;
    const row = (x: number, n: number, y: number, ix: number) => {
        const color = ix ? blue : teal;
        const word = x + '   ' + n + ' / ' + x + '   ' + clean(100 * n / x, 5) + '%';
        return _jsxs("g", { ...spot('read' + ix, word), children: [_jsx(Label, { "x": left / 2, "y": y + 5, "text": 'x = ' + x, "size": 16, "width": left - 5, "tone": color, "strong": true }), _jsx("path", { "d": 'M' + left + ' ' + y + 'H' + right, "stroke": faint, "strokeWidth": 12, "strokeLinecap": "butt" }), _jsx("path", { "d": 'M' + left + ' ' + y + 'h' + (right - left) * n / x, "stroke": color, "strokeWidth": 12, "strokeLinecap": "butt" }), _jsx(Label, { "x": density - 14, "y": y + 6, "width": compact ? 93 : 120, "size": 17, "text": clean(100 * n / x, 5) + '%', "tone": prop ? color : ink, "strong": prop }), _jsx(Label, { "x": (density + w + 16) / 2, "y": y + 6, "width": w - density - 12, "size": 17, "text": n + (zh ? ' 个' : ' primes'), "tone": !prop ? color : ink, "strong": !prop })] });
    };
    return _jsxs("g", { children: [_jsx(Options, { "x": 12, "y": 21, "w": w - 24, "control": "density", "items": zh ? ['累计个数', '素数占比'] : ['Count', 'Density'], "selected": p.density!, "at": "keep" }), _jsx(Guide, { "x": w * .05, "y": 51, "u": w * .12, "v": 51, "color": blue, "width": 2.8, "dash": false }), _jsx(Label, { "x": w * .3, "y": 57, "width": w * .34, "size": 16, "strong": true, "text": (zh ? '实际 ' : 'Actual ') + format(val(a.x, a.count)), "tone": blue, "id": "primecount" }), _jsx(Guide, { "x": w * .51, "y": 51, "u": w * .58, "v": 51, "color": warm, "width": 2.6 }), _jsx(Label, { "x": w * .79, "y": 57, "width": w * .39, "size": 16, "text": (zh ? '近似 ' : 'Est. ') + format(val(a.x, a.approx)), "tone": warm }), _jsx(Guide, { "x": g.l, "y": g.t, "u": g.l, "v": g.b, "dash": false }), _jsx(Guide, { "x": g.l, "y": g.b, "u": g.r, "v": g.b, "dash": false }), [0, prop ? 25 : Math.ceil(high / 3), prop ? 50 : Math.ceil(high * 2 / 3)].map((v, j) => _jsxs("g", { "key": j, children: [v > 0 && _jsx(Guide, { "x": g.l, "y": Y(v), "u": g.r, "v": Y(v), "color": faint }), _jsx(Label, { "x": 26, "y": Y(v) + 5, "width": 48, "size": 15, "text": format(v), "tone": muted })] })), _jsx("polyline", { "points": estimate.join(' '), "stroke": warm, "strokeWidth": 2.1, "strokeDasharray": "6 4", "fill": "none" }), _jsx("path", { "d": stair, "fill": "none", "stroke": blue, "strokeWidth": 2.6 }), _jsx("rect", { "x": X(Math.floor(a.x / 2)), "y": g.t, "width": X(a.x) - X(Math.floor(a.x / 2)), "height": g.b - g.t, "fill": amber, "fillOpacity": .22 }), _jsx(Guide, { "x": X(a.x), "y": at(a.x), "u": X(a.x), "v": g.b, "color": blue }), _jsx(Pin, { "x": X(a.x), "y": at(a.x), "id": "count", "word": 'π(' + a.x + ') = ' + a.count, "r": 6.5, "outline": true }), _jsx(Drag, { "cx": X(a.x), "cy": at(a.x), "control": "time", "value": x => N === 2 ? 0 : 6 * (g.u(x) - 2) / (N - 2), "at": "keep" }), X(a.x) - X(K) > 76 && _jsxs("g", { children: [_jsx(Guide, { "x": X(K), "y": at(K), "u": X(K), "v": g.b, "color": teal }), _jsx(Pin, { "x": X(K), "y": at(K), "color": teal, "id": "earlier", "word": 'π(' + K + ') = ' + reference, "r": 5 }), _jsx(Label, { "x": X(K), "y": g.b + 40, "width": 72, "text": String(K), "size": 15, "tone": teal })] }), _jsx(Label, { "x": Math.min(w - 46, X(a.x)), "y": g.b + 40, "width": 85, "text": String(a.x), "size": 15, "strong": true, "tone": blue }), _jsx(Label, { "x": g.r + 17, "y": g.b + 5, "width": 24, "text": "x", "size": 16, "tone": muted }), row(K, reference, lower, 0), row(a.x, a.count, lower + gap, 1), _jsx("rect", { "x": w * .11, "y": h - 37, "width": 17, "height": 11, "fill": amber }), _jsx(Label, { "x": w * .55, "y": h - 26, "width": w * .74, "text": (zh ? '后半段新增 ' : 'New in the upper half ') + a.last + (zh ? ' 个素数' : ' primes'), "size": 16, "tone": ink, "id": "new" })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    remainders: Remainders, primecount: Prime, renewal: Bus, martingale: Martingale,
};

/* eslint-enable @typescript-eslint/no-unsafe-argument -- End of generated scene lint override. */