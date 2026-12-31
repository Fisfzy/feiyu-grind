// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-chance.tsx.
import {conditioning,sampleMean} from "../../../core/model/lecture/labs/chance.js";
import {useId} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,faint,Guide,ink,muted,paper,Pin,PlaceOnAxis,type SceneProps,seq,spot,teal,useMark,warm} from "./paper.js";
import {clean,plane,space} from "./plot-paper.js";
import {Label,Options,Tap,Tile} from "./step-paper.js";
const pct = (r: number) => clean(r * 100, 5) + '%';
// 每一行先以未筛选的总量为分母。留下的两段再铺满同一把尺，空行不做除法。
export function Causal({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = conditioning(p, t), whole = conditioning(p, 0);
    const hatch = useId().replace(/[^a-z0-9_-]/g, '') + '-excluded';
    const gap = a.difference === null ? (zh ? '缺一行，无法比较' : 'A row is missing') :
        (zh ? 'A 开 − A 关 = ' : 'On − off = ') + clean(100 * a.difference, 5) + (zh ? ' 个百分点' : ' pp');
    const X = (i: number) => w * (.17 + i * .33), Y = (i: number) => i === 1 ? 23 : 32;
    const left = compact ? 76 : 114, right = w - (compact ? 117 : 185), width = right - left;
    const title = compact ? 78 : 65, row = compact ? 94 : 69;
    const on = !!a.filter;
    return _jsxs("g", { children: [_jsx("defs", { children: _jsxs("pattern", { "id": hatch, "width": 6, "height": 6, "patternUnits": "userSpaceOnUse", "patternTransform": "rotate(37)", children: [_jsx("rect", { "width": 6, "height": 6, "fill": paper }), _jsx("path", { "d": "M2 0V6", "stroke": warm, "strokeWidth": 2 })] }) }), [0, 2].map(i => {
                const u = X(i) - X(1), v = Y(i) - Y(1), r = Math.hypot(u, v);
                const x = X(1) + u / r * 24, y = Y(1) + v / r * 24, xx = X(i) - u / r * 24, yy = Y(i) - v / r * 24;
                return _jsx(Arrow, { "key": i, "x1": a.collider ? xx : x, "y1": a.collider ? yy : y, "x2": a.collider ? x : xx, "y2": a.collider ? y : yy, "color": blue, "width": 2.4 });
            }), ['A', 'Z', 'B'].map((v, i) => _jsx(Tile, { "key": i, "id": v, "word": v, "x": X(i), "y": Y(i), "w": 38, "h": 38, "round": true, "value": v, "lit": false, "tone": i === 1 ? blue : ink })), _jsx(Label, { "x": w * .104, "y": title + 5, "text": 'q = ' + clean(p.rate!, 4), "width": w * .195, "size": 16, "tone": muted }), _jsx(Label, { "x": w * .59, "y": title + 5, "width": w * .78, "size": 16, "text": on ? (zh ? '绿色是 B 开，斜纹是筛掉的部分' : 'Green = B on · stripes removed') :
                    (zh ? '各行单独看，绿色是 B 开的比例' : 'Green = B on in each row') }), [0, 1].map(j => {
                const y = title + (compact ? 36 : 29) + row * j;
                const all = whole.cells[2 * j]! + whole.cells[2 * j + 1]!, b = a.cells[2 * j + 1]!, total = a.cells[2 * j]! + b;
                const rate = j ? a.yes : a.no, prev = j ? whole.yes : whole.no;
                const span = (v: number) => all ? width * v / all : 0, cut = left + span(whole.cells[2 * j + 1]!);
                const yn = y + (on ? (compact ? 34 : 25) : 0), edge = left + width * (rate ?? 0);
                const eq = total ? pct(b) + ' ÷ ' + pct(total) : (zh ? '没有样本' : 'No cases');
                const value = rate === null ? '—' : pct(rate);
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": left / 2, "y": (y + yn) / 2 + 5, "width": left - 8, "text": zh ? (j ? 'A 开' : 'A 关') : (j ? 'A on' : 'A off'), "size": 18, "strong": true }), _jsx("rect", { "x": left, "width": width, "y": y - 9, "height": 18, "fill": faint }), on && all > 0 && _jsx("rect", { "x": left, "y": y - 9, "width": width, "height": 18, "fill": 'url(#' + hatch + ')' }), [1, 0].map(i => {
                            const val = a.cells[2 * j + i]!, x = i ? left : cut;
                            return _jsx("rect", { "x": x, "key": i, "width": span(val), "y": y - 9, "height": 18, "fill": i ? teal : muted, ...spot('cell' + j + i, 'A = ' + j + ', B = ' + i + ' · ' + pct(val)) });
                        }), on && _jsx(_Fragment, { children: [total > 0 && _jsxs("g", { children: [_jsx("path", { "d": 'M' + left + ' ' + (y + 9) + 'H' + (left + span(b)) + 'L' + edge + ' ' + (yn - 9) + 'H' + left + 'Z', "fill": teal, "fillOpacity": .24 }), _jsx("path", { "d": 'M' + (left + span(b)) + ' ' + (y + 9) + 'L' + edge + ' ' + (yn - 9), "stroke": teal, "strokeWidth": 1.4 })] }), _jsx("rect", { "x": left, "y": yn - 9, "width": width, "height": 18, "fill": total ? muted : faint }), _jsx("rect", { "x": left, "y": yn - 9, "width": edge - left, "height": 18, "fill": teal }), _jsx(Label, { "x": (right + w) / 2, "y": y + 5, "size": 15, "width": w - right - 10, "tone": muted, "text": (zh ? '原来 ' : 'Was ') + (prev === null ? '—' : pct(prev)) })] }), _jsx(Label, { "x": (right + w) / 2, "y": yn + 6, "width": w - right - 8, "size": 20, "strong": true, "tone": rate === null ? warm : teal, "text": value, "id": j ? 'yes' : 'no' }), _jsx(Label, { "x": (left + right) / 2, "y": yn + (compact ? 31 : 24), "width": width + 14, "size": 16, "text": eq, "tone": total ? ink : warm })] });
            }), _jsx(Label, { "x": w * .21, "y": h - 88, "width": w * .39, "text": (zh ? '保留 ' : 'Kept ') + pct(a.total), "tone": muted, "size": 16, "id": "share" }), _jsx(Label, { "x": w * .7, "y": h - 88, "width": w * .57, "text": a.total ? gap : zh ? '所选组为空' : 'Empty group', "size": 17, "strong": true, "tone": !a.total || a.difference === null ? warm : a.difference ? blue : teal, "id": "difference" }), _jsx(Options, { "x": 10, "y": h - 56, "w": w - 20, "control": "group", "selected": a.filter, "items": [zh ? '全部' : 'All', 'Z = 0', 'Z = 1'] }), _jsx(Options, { "x": 10, "y": h - 16, "w": w - 20, "control": "collider", "selected": p.collider!, "items": zh ? ['共同原因', '共同结果'] : ['Common cause', 'Common effect'] }), _jsx(Tap, { "x": X(1), "y": Y(1), "h": 44, "w": 52, "label": zh ? '切换 Z 分组' : 'Cycle Z filters', "control": "group", "value": (a.filter + 1) % 3 })] });
}
// 上面只允许在整数处落点。下面的抽样平均和绿色的理论平衡点可以在相邻整数之间。
export function Expectation({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), hide = !!mark && mark.phase !== 'done', a = sampleMean(p, t);
    const other = counterpart ? sampleMean(counterpart, t) : a;
    const max = Math.max(a.begin + a.mass.length - 1, other.begin + other.mass.length - 1);
    const peak = Math.max(...a.mass, ...other.mass), uniform = !p.kind;
    const g = plane(w, h, 0, max, 0, peak, { left: 76, right: 40, top: hide ? 65 : compact ? 129 : 100, bottom: hide ? 100 : compact ? 181 : 156 });
    const { X, Y } = g, wide = Math.min(56, .58 * g.sx), m = X(a.mean), y = h - (compact ? 98 : 91);
    const ticks = seq(max + 1).filter(i => i === max || i % Math.ceil(max / (compact ? 10 : 14)) === 0 && X(max) - X(i) > 30);
    const n = a.mass.length, pairs = Math.floor(n / 2);
    const pairCount = Math.min(pairs, compact ? 5 : 7);
    const pairAt = (i: number) => pairCount === pairs ? i : Math.round(i * (pairs - 1) / (pairCount - 1));
    const mean = clean(a.mean, 6), rate = clean(p.rate!, 5);
    const formula = uniform ? ((pairs ? (zh ? '两端配对，每对相加得 ' : 'Pairs sum to ') + (n + 1) + ' · ' : '') + n * (n + 1) / 2 + ' ÷ ' + n + ' = ' + mean) :
        p.kind === 1 ? '0 × ' + clean(1 - p.rate!, 5) + ' + 1 × ' + rate + ' = ' + mean :
            'n × p = ' + p.size + ' × ' + rate + ' = ' + mean;
    const high = Math.max(...a.mass);
    const modes = a.mass.flatMap((r, i) => Math.abs(r - high) < 1e-12 ? [i + a.begin] : []);
    const led = zh ? '期望 ' : 'Mean ', guess = mark?.value;
    const sample = a.average === null ? '—' : clean(a.average, 6);
    return _jsxs("g", { children: [hide ? _jsx(Label, { "x": w / 2, "y": 29, "width": w - 16, "size": 18, "text": zh ? '蓝柱表示各个整数的概率' : 'Blue bars show each outcome’s probability' }) : _jsx(_Fragment, { children: [_jsx(Label, { "x": w * .24, "y": 22, "width": w * .44, "size": 19, "strong": true, "tone": teal, "text": led + mean, "id": "mean" }), _jsx(Label, { "x": w * .74, "y": 22, "width": w * .46, "size": 17, "text": (zh ? '方差 ' : 'Variance ') + clean(a.variance, 6), "id": "var" }), _jsx(Label, { "x": w / 2, "y": compact ? 56 : 46, "width": w - 16, "size": 17, "text": formula }), !uniform && _jsx(Label, { "x": w / 2, "y": g.t - 19, "width": w - 10, "size": 16, "tone": blue, "text": (zh ? '最可能抽到 ' : 'Most likely ') + modes.join(zh ? ' 或 ' : ' or ') }), uniform && seq(pairCount).map(i => {
                        const lo = pairAt(i) + 1, hi = n + 1 - lo, x = X(lo), u = X(hi), v = g.t - 4;
                        const lift = (compact ? 53 : 39) * (1 - i / (pairCount + .1));
                        return _jsxs("g", { "key": i, ...spot('pair' + i, lo + ' + ' + hi + ' = ' + (n + 1)), children: [_jsx("path", { "d": 'M' + x + ' ' + v + 'V' + (v - lift * .22) + 'Q' + x + ' ' + (v - lift) + ' ' + m + ' ' + (v - lift) +
                                        'T' + u + ' ' + (v - lift * .22) + 'V' + v, "fill": "none", "stroke": blue, "strokeWidth": 2.2, "strokeOpacity": 1 - i * .085 }), [x, u].map((cx, k) => _jsx("circle", { "cx": cx, "cy": v, "r": 3.5, "key": k, "fill": blue }))] });
                    })] }), _jsx(Guide, { "x": X(0), "y": g.b, "u": X(max), "v": g.b, "dash": false }), _jsx(Label, { "x": 24, "y": g.t + 6, "width": 46, "text": clean(100 * peak, 3) + '%', "tone": muted, "size": 15 }), _jsx(Guide, { "x": X(0), "y": g.t, "u": X(max), "v": g.t, "color": faint }), a.mass.map((mass, i) => {
                const k = a.begin + i, x = X(k), last = !hide && k === a.last;
                const word = 'P(' + k + ') = ' + clean(mass, 6) + (!hide && a.count ? ' · ' + a.histogram[i] + ' / ' + a.count : '');
                return _jsxs("g", { "key": i, ...spot('outcome' + i, word), children: [_jsx("rect", { "x": x - wide / 2, "y": Y(mass), "width": wide, "height": mass * g.sy, "fill": blue, "fillOpacity": last ? 1 : .58 }), last && _jsx("path", { "d": 'M' + (x - wide / 2) + ' ' + (g.b - 3) + 'h' + wide, "stroke": warm, "strokeWidth": 5, "strokeLinecap": "butt" })] });
            }), ticks.map(i => _jsx(Label, { "x": X(i), "y": g.b + 22, "key": i, "width": 50, "size": 16, "text": String(i), "tone": muted })), !hide && _jsxs("g", { children: [_jsx(Guide, { "x": m, "y": g.t - 9, "u": m, "v": g.b + 1, "color": teal, "dash": false, "width": 2.8 }), _jsx("path", { "data-answer": "", "d": 'M' + m + ' ' + (g.b - 12) + 'l9 12h-18Z', "fill": teal, "stroke": paper, "strokeWidth": 1 }), _jsx(Label, { "x": w / 2, "y": g.b + (compact ? 53 : 46), "width": w - 18, "size": 16, "tone": teal, "text": !Number.isInteger(a.mean) ? (zh ? '一次只能抽到整数，取不到期望' : 'One draw cannot reach this mean') :
                            (zh ? '这个期望也是一个可能的结果' : 'This mean is also a possible draw') }), _jsx(Guide, { "x": X(a.begin), "y": y, "u": X(a.begin + n - 1), "v": y, "color": muted, "dash": false }), ticks.filter(i => a.mass[i - a.begin]).map(i => _jsx("circle", { "key": i, "cx": X(i), "cy": y, "r": 3.3, "fill": muted })), _jsx("path", { "d": 'M' + m + ' ' + (y - 12) + 'v24', "stroke": teal, "strokeWidth": 3 }), a.average !== null && a.last !== null && _jsxs("g", { children: [_jsx("path", { "d": 'M' + m + ' ' + y + 'H' + X(a.average), "stroke": blue, "strokeWidth": 4 }), _jsx("circle", { "cx": X(a.last), "cy": y, "r": 8, "stroke": warm, "strokeWidth": 2.7, "fill": "none" }), _jsx(Pin, { "x": X(a.average), "y": y, "id": "avg", "word": sample, "color": blue, "r": 5.6 })] }), _jsx(Label, { "x": w * .165, "y": y + 34, "width": w * .31, "text": a.count + (zh ? ' 次' : ' draws'), "size": 16, "tone": muted }), _jsx(Label, { "x": w * .42, "y": y + 34, "width": w * .25, "text": (zh ? '这次 ' : 'Last ') + (a.last ?? '—'), "size": 16, "tone": warm, "id": "last" }), _jsx(Label, { "x": w * .765, "y": y + 34, "width": w * .435, "text": (zh ? '样本平均 ' : 'Sample mean ') + sample, "size": 17, "strong": true, "tone": blue }), _jsx(Options, { "x": 7, "w": w - 14, "selected": p.kind!, "y": h - 19, "control": "kind", "items": zh ? ['均匀', '伯努利', '二项'] : ['Uniform', 'Bernoulli', 'Binomial'] })] }), guess !== undefined && _jsxs("g", { "data-mark": "", ...spot('guess', mark!.describe(guess)), children: [_jsx(Guide, { "x": X(guess), "y": g.t - 7, "u": X(guess), "v": g.b, "color": warm, "width": 2.5 }), _jsx(Pin, { "x": X(guess), "y": g.t, "id": "pred", "word": mark!.describe(guess), "r": 7, "outline": true, "color": warm })] }), _jsx(PlaceOnAxis, { "x": 6, "y": g.t - 17, "width": w - 12, "height": g.b - g.t + 42, "zero": X(0), "unit": g.sx }), hide && _jsx(Label, { "x": w / 2, "y": h - 39, "width": w - 10, "size": 17, "text": zh ? '在横轴上标出你的预测' : 'Mark your guess on the axis' })] });
}
