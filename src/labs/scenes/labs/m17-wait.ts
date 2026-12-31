// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-wait.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {game,renewal} from "../../../core/model/lecture/labs/counting-time.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,Arrow,blue,Drag,faint,Guide,ink,muted,paper,Pin,PlaceOnAxis,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {clean,plane,space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
function Forecast({ w, y, mean, theory, zh }: {
    w: number;
    y: number;
    mean: number;
    theory: number;
    zh: boolean;
}) {
    const m = useMark();
    if (!m)
        return null;
    const P = (u: number) => 35 + u * (w - 70) / (2 * mean);
    return _jsxs("g", { children: [_jsx(Guide, { "x": P(0), "y": y, "u": P(2 * mean), "v": y, "dash": false }), [0, .5, 1, 1.5, 2].map(i => _jsx(Tag, { "x": P(i * mean), "y": y + 24, "size": 16, "key": i, "color": muted, children: clean(i * mean, 5) })), m.value !== undefined && _jsx("circle", { "data-mark": "", "cx": P(m.value), "cy": y, "r": 12, "strokeDasharray": "5 4", "strokeWidth": 2.5, "stroke": warm, "fill": "none", ...spot('guess', m.describe(m.value)) }), m.phase === 'done' && _jsx("path", { "data-answer": "", "fill": blue, "d": 'M' + P(theory) + ' ' + (y - 9) + 'l9 9-9 9-9-9Z' }), _jsx(PlaceOnAxis, { "x": 20, "y": y - 20, "height": 48, "width": w - 40, "zero": P(0), "unit": (w - 70) / (2 * mean) }), waitingForMark(m) && _jsx(Label, { "x": w / 2, "y": y - 45, "width": w - 20, "size": 19, "strong": true, "text": zh ? '标出长期平均要等几分钟' : 'Mark the long-run mean wait in minutes' })] });
}
export function Bus({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = renewal(p, t), m = useMark();
    if (waitingForMark(m))
        return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h * .2, "width": w - 16, "size": 22, "strong": true, "text": (zh ? '平均间隔 ' : 'Mean gap ') + clean(a.mean, 6) + ' min' }), _jsx(Forecast, { "w": w, "y": h * .61, "mean": a.mean, "theory": a.theory, "zh": zh })] });
    const other = counterpart ? renewal(counterpart, t) : a;
    const max = Math.max(...[a, other].flatMap(b => [b.mean, ...b.intervals.filter(d => d.start < b.window).map(d => d.len)]));
    const g = plane(w, h, 0, Math.max(a.window, other.window), 0, max, { top: 62, bottom: compact ? 199 : 166, left: 48, right: 38 });
    const { X, Y } = g, alt = p.kind === 2;
    const x = X(a.probe), y = Y(a.waiting), end = X(Math.min(a.window, a.arrival));
    const short = a.intervals[0]!.len, long = a.intervals[1]?.len ?? 0;
    const line = alt ? clean(short, 5) + (zh ? ' 和 ' : ' and ') + clean(long, 5) + (zh ? ' 分钟交替 · 长空档占 90%' : ' min · 90% of time in long gaps') :
        p.kind === 0 ? (zh ? '每段一样长，平均等半段' : 'Equal gaps · half a gap on average') : (zh ? '短记录的平均会波动' : 'A short sample can miss the mean');
    const why = alt ? '10% × ' + clean(short / 2, 5) + '  +  90% × ' + clean(long / 2, 5) + '  =  ' + clean(a.theory, 6) :
        p.kind === 0 ? clean(a.mean, 6) + ' ÷ 2 = ' + clean(a.theory, 6) :
            (zh ? '泊松到站，平均还要等一个平均间隔' : 'Poisson arrivals · mean wait equals mean gap');
    const base = g.b + 47;
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .25, "y": 23, "width": w * .47, "text": (zh ? '到站时刻 ' : 'Arrive at ') + clean(a.probe, 5) + ' min', "size": 17, "tone": ink }), _jsx(Label, { "x": w * .75, "y": 23, "width": w * .47, "text": (zh ? '这次等 ' : 'This wait ') + clean(a.waiting, 5) + ' min', "id": "wait", "size": 18, "tone": warm, "strong": true }), _jsx(Label, { "x": w / 2, "y": 48, "width": w - 16, "text": line, "tone": muted, "size": 16 }), _jsx(Guide, { "x": g.l, "y": g.t, "u": g.l, "v": g.b, "dash": false }), _jsx(Label, { "x": 23, "y": g.t + 6, "width": 40, "text": clean(max, 4), "size": 15, "tone": muted }), a.intervals.filter(d => d.start < a.window).map((d, i) => {
                const on = a.probe > d.start && a.probe <= d.end, tone = alt && d.len < a.mean ? blue : teal;
                const left = X(d.start), right = X(d.until), bottom = Y(d.end - d.until), top = Y(d.len);
                return _jsxs("g", { "key": i, ...spot('gap' + i, clean(d.start, 5) + '–' + clean(d.end, 5) + ' min'), children: [_jsx("path", { "d": 'M' + left + ' ' + g.b + 'V' + top + 'L' + right + ' ' + bottom + 'V' + g.b + 'Z', "fill": tone, "fillOpacity": on ? .29 : .12 }), _jsx(Guide, { "x": left, "y": top, "u": right, "v": bottom, "color": tone, "dash": false, "width": on ? 3.4 : 2.3 }), _jsx(Guide, { "x": left, "y": top, "u": left, "v": g.b, "color": tone, "width": 1.2 }), _jsx("path", { "d": 'M' + left + ' ' + (g.b + 5) + 'H' + right, "stroke": tone, "strokeWidth": 6, "strokeLinecap": "butt" }), _jsx(Pin, { "x": left, "y": top, "id": 'miss' + i, "word": clean(d.len, 5) + ' min', "outline": true, "color": tone, "r": 4 }), _jsx("circle", { "cx": left, "cy": g.b, "r": 4, "fill": tone, "stroke": paper, "strokeWidth": 1.5 }), (alt || !p.kind) && right - left > 54 && _jsx(Label, { "x": (left + right) / 2, "y": g.b + 26, "width": right - left - 4, "text": clean(d.len, 5) + ' min', "size": 15, "tone": tone })] });
            }), p.kind === 1 && seq(5).map(i => _jsx(Label, { "key": i, "x": X(i * a.mean), "y": g.b + 26, "text": clean(i * a.mean, 5), "width": Math.min(68, a.mean * g.sx - 3), "tone": muted, "size": 15 })), _jsx(Guide, { "x": X(0), "y": Y(a.sample), "u": X(a.window), "v": Y(a.sample), "color": blue, "width": 1.7 }), _jsx("path", { "d": 'M' + x + ' ' + g.b + 'V' + y, "stroke": warm, "strokeWidth": 3.6 }), _jsx(Guide, { "x": x, "y": g.t - 4, "u": x, "v": y, "color": warm }), end - x > 12 && _jsx(Arrow, { "x1": x, "y1": g.b, "x2": end, "y2": g.b, "color": warm, "width": 2.4 }), _jsx(Pin, { "x": x, "y": y, "word": clean(a.waiting, 6) + ' min', "color": warm, "id": "waitProbe", "outline": true, "r": 7 }), _jsx(Drag, { "cx": x, "cy": y, "control": "time", "value": x => g.u(x) / a.mean }), _jsx(Guide, { "x": w * .055, "y": base + 1, "u": w * .12, "v": base + 1, "color": blue, "width": 2 }), _jsx(Label, { "x": w * .31, "y": base + 6, "width": w * .37, "size": 16, "text": (zh ? '图中平均 ' : 'Sample ') + clean(a.sample, 5), "tone": blue, "id": "observed" }), _jsx(Label, { "x": w * .75, "y": base + 6, "width": w * .46, "size": 18, "strong": true, "tone": teal, "id": "theory", "text": (zh ? '长期平均 ' : 'Long-run ') + clean(a.theory, 5) + ' min' }), _jsx(Label, { "x": w / 2, "y": base + (compact ? 49 : 36), "text": why, "width": w - 16, "size": 17, "strong": true }), m ? _jsx(Forecast, { "w": w, "y": h - 40, "mean": a.mean, "theory": a.theory, "zh": zh }) : _jsx(Options, { "x": 12, "y": h - 21, "w": w - 24, "items": zh ? ['准点', '泊松', '一短一长'] : ['Regular', 'Poisson', 'Alternating'], "control": "kind", "selected": p.kind!, "at": "keep" })] });
}
// 每个小段代表一份盈利。全输一条的损失与其余所有路径的盈利等长。
function Balance({ w, h, k, unit, zh }: {
    w: number;
    h: number;
    k: number;
    unit: number;
    zh: boolean;
}) {
    if (!k)
        return _jsx(Label, { "x": w / 2, "y": h - 54, "width": w - 18, "text": zh ? '还没下注，损失和平均净点数都是 0' : 'Before play · loss and mean payoff are 0', "size": 18 });
    const n = 2 ** k, wins = n - 1, start = 18, end = w - 18, y = h - 80, loss = wins * unit;
    const word = (zh ? '到第 ' + k + ' 轮封顶' : 'Stop by round ' + k) + (zh ? '  ·  共 ' : '  ·  ') + n + (zh ? ' 种等可能排法' : ' equally likely paths');
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": y - 25, "width": w - 18, "text": word, "size": 16, "tone": muted }), _jsx(Label, { "x": w * .245, "y": y, "width": w * .47, "size": 17, "strong": true, "tone": teal, "id": "outcome0", "text": wins + (zh ? ' 种 × +' : ' × +') + clean(unit, 6) }), _jsx(Label, { "x": w * .753, "y": y, "width": w * .47, "size": 17, "strong": true, "tone": warm, "id": "outcome1", "text": (zh ? '1 种 × −' : '1 × −') + clean(loss, 9) }), _jsxs("g", { ...spot('wins', wins + ' × ' + unit), children: [_jsx("rect", { "x": start, "y": y + 11, "width": end - start, "height": 12, "fill": teal }), wins <= (w - 36) / 4 && seq(wins - 1).map(i => _jsx("path", { "key": i, "d": 'M' + (start + (i + 1) * (end - start) / wins) + ' ' + (y + 11) + 'v12', "stroke": paper, "strokeWidth": 1.6 }))] }), _jsx("rect", { "x": start, "y": y + 29, "width": end - start, "height": 12, "fill": warm, ...spot('loss', '−' + loss) }), _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 16, "text": (zh ? '平均净点数 ' : 'Mean payoff ') +
                    '(' + clean(loss, 9) + ' − ' + clean(loss, 9) + ') ÷ ' + n + ' = 0', "strong": true, "size": 17, "id": "mean" })] });
}
export function Martingale({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = game(p, t), other = counterpart ? game(counterpart, t) : a;
    const max = Math.max(a.n, other.n), lim = Math.max(...[...a.points, ...other.points].map(Math.abs), .000001) * 1.14;
    const hide = max > (compact ? 6 : 10);
    const g = plane(w, h, 0, max, -lim, lim, { top: 44, bottom: compact ? 224 : 211, left: hide ? 48 : 76, right: 30 });
    const { X, Y } = g, net = a.values[a.k]!, sample = zh ? '样本净点数 ' : 'Sample payoff ';
    const y = g.b + (compact ? 47 : 36);
    const stop = a.stakes.findIndex((v, i) => v > 0 && i < a.k && a.values[i + 1]! > 0) + 1;
    const signed = (x: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + clean(Math.abs(x), 6);
    const length = hide ? Math.min(a.n, compact ? 5 : 9) : a.n;
    const first = hide ? Math.max(0, (stop || a.k) - length) : 0;
    const step = hide ? (w - 106) / length : g.sx;
    const span = (first + 1) + '–' + (first + length);
    const ledger = hide ? (zh ? span + ' 轮' : 'R ' + span) : (zh ? '本轮' : 'Round');
    const detail = stop ? (zh ? '第 ' + stop + ' 轮停' : 'Stop at ' + stop) :
        a.k === a.n ? (zh ? '全负，到上限停' : 'All losses · cap reached') :
            a.k ? (zh ? '已连跌 ' + a.k + ' 轮' : a.k + ' down so far') : (zh ? '看涨跌' : 'Up/down');
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .255, "y": 22, "text": sample + signed(net), "size": 18, "width": w * .47, "tone": blue, "strong": true, "id": "sample" }), _jsx(Label, { "x": w * .74, "y": 22, "width": w * .48, "text": (zh ? '布朗值 ' : 'W ') + clean(a.points[a.k]!, 5), "size": 17, "tone": muted, "id": "w" }), _jsx(Guide, { "x": g.l, "y": Y(0), "u": g.r, "v": Y(0), "color": faint, "dash": false }), _jsx(Label, { "x": g.l - 34, "y": Y(0) + 5, "width": 26, "text": "0", "size": 15, "tone": muted }), stop > 0 && _jsxs("g", { children: [_jsx("rect", { "x": X(stop), "y": g.t, "width": X(a.n) - X(stop), "height": g.b - g.t, "fill": faint, "fillOpacity": .28 }), _jsx(Guide, { "x": X(stop), "y": g.t, "u": X(stop), "v": g.b + 4, "color": teal, "width": 1.8 })] }), seq(a.k).map(i => {
                const active = !!a.stakes[i], up = a.points[i + 1]! > a.points[i]!, tone = !active ? muted : up ? teal : blue;
                return _jsxs("g", { "key": i, ...spot('step' + i, (i + 1) + ' · ' + signed(a.values[i + 1]!)), children: [!hide && i + 1 !== stop && _jsx(Guide, { "x": X(i + 1), "y": Y(a.points[i + 1]!), "u": X(i + 1), "v": g.b, "color": faint }), _jsx(Guide, { "x": X(i), "y": Y(a.points[i]!), "u": X(i + 1), "v": Y(a.points[i + 1]!), "color": tone, "width": active ? 3 : 1.8, "dash": !active }), _jsx("circle", { "cx": X(i + 1), "cy": Y(a.points[i + 1]!), "r": active ? 4.4 : 3, "fill": tone })] });
            }), stop > 0 && _jsx("circle", { "cx": X(stop), "cy": Y(a.points[stop]!), "r": 8, "fill": amber, "stroke": teal, "strokeWidth": 2 }), _jsx(Pin, { "x": X(a.k), "y": Y(a.points[a.k]!), "color": warm, "id": "current", "word": sample + signed(net), "outline": true, "r": 6 }), _jsx(Drag, { "control": "time", "cx": X(a.k), "cy": Y(a.points[a.k]!), "value": x => 6 * g.u(x) / a.n }), _jsx(Label, { "x": w * .26, "y": g.b + 19, "text": (zh ? '第 ' : 'Round ') + a.k + ' / ' + a.n + (zh ? ' 轮' : ''), "size": 15, "tone": muted, "width": w * .46 }), _jsx(Label, { "x": w * .74, "y": g.b + 19, "text": detail, "size": 16, "strong": true, "tone": stop ? teal : ink, "width": w * .47 }), _jsx(Label, { "x": 42, "y": y + 6, "text": ledger, "size": 15, "width": 75, "tone": muted }), _jsx(Label, { "x": 42, "y": y + 32, "text": zh ? '累计' : 'Net', "size": 15, "width": 75, "tone": muted }), seq(length).map(i => {
                const j = first + i, on = j < a.k, x = 76 + step * (i + .5), amount = a.values[j + 1]! - a.values[j]!;
                return _jsxs("g", { "key": i, children: [on && j === stop - 1 && _jsx("rect", { "x": x - step * .45, "y": y - 13, "width": step * .9, "height": 50, "fill": amber, "opacity": .54 }), _jsx(Label, { "x": x, "y": y + 6, "width": step - 4, "text": on ? amount ? signed(amount) : (zh ? '停' : '–') : '·', "size": 16, "strong": true, "tone": on && amount ? amount > 0 ? teal : warm : muted }), _jsx(Label, { "x": x, "y": y + 32, "width": step - 4, "text": on ? signed(a.values[j + 1]!) : '·', "size": 16, "strong": true, "tone": on ? blue : muted })] });
            }), _jsx(Guide, { "x": 20, "y": h - 124, "u": w - 20, "v": h - 124, "color": faint, "dash": false }), _jsx(Balance, { "w": w, "h": h, "k": a.k, "unit": p.unit!, "zh": zh })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */