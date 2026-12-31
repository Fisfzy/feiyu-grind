// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/limits-m17.tsx.
import {binomial,tailTest} from "../../../core/model/lecture/labs/limits-stat.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,blue,faint,Guide,ink,MathLine,muted,paper,type SceneProps,seq,Skin,spot,Tag,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {extent,Label,Tap} from "./step-paper.js";
type Test = ReturnType<typeof tailTest>;
type Lesson = {
    a: Test;
    zh: boolean;
    compact: boolean;
};
const percent = (v: number, tiny = false, belowOne = v < 1) => {
    if (tiny)
        return '< 1e−298%';
    const text = clean(100 * v, 4);
    return (belowOne && text === '100' ? '> 99.99' : text) + '%';
};
const event = (k: number, zh: boolean, exact: boolean) => zh ? (exact ? '恰好 ' : '至少 ') + k + ' 次' : (exact ? 'Exactly ' : 'At least ') + k;
const chance = (a: Test, exact: boolean) => {
    const v = exact ? a.exact : a.value;
    const interior = a.h0 > 0 && a.h0 < 1;
    return percent(v, !v && interior, v < 1 || interior && (exact || a.k > 0));
};
function result(a: Test) {
    const p = chance(a, false);
    if (p.startsWith('<') || p.startsWith('>'))
        return 'p ' + p;
    return (Number.parseFloat(p) === a.value * 100 ? 'p = ' : 'p ≈ ') + p;
}
function Question({ a, zh, compact, start }: Lesson & {
    start: boolean;
}) {
    const { w } = space(compact), { k, n } = a;
    const given = zh ? `抛 ${n} 次，${k} 次正面。` : `${k} ${k === 1 ? 'head' : 'heads'} in ${n} ${n === 1 ? 'toss' : 'tosses'}. `;
    const ask = start ? (zh ? 'p 值算哪几根柱子？' : 'Which bars count for p?') : (zh ? '调 α，p 值会变吗？' : 'Does α change p?');
    return _jsxs("g", { children: [_jsx(Skin, { "name": "statistics/token", "x": 13, "y": 5, "w": 34, "h": 34, children: _jsx("circle", { "cx": 30, "cy": 22, "r": 15, "stroke": blue, "strokeWidth": 1.8, "fill": "#fff2d7" }) }), _jsx("text", { "x": 30, "y": 28, "textAnchor": "middle", "fontSize": 17, "fontWeight": 650, "className": "dt2-lab-bare", "fill": "#143283", children: zh ? '正' : 'H' }), _jsx(Tag, { "x": 58, "y": 29, "size": Math.min(compact ? 18 : 21, (w - 70) / extent(given + ask)), "strong": true, "anchor": "start", children: given + ask })] });
}
// 即使正好 k 次的柱子不到一像素，圆圈仍标出这一格。蓝括线则从 k 的左边界一直到 n 的右边界。
function Bracket({ x, r, y }: {
    x: number;
    r: number;
    y: number;
}) {
    return _jsx("path", { "d": `M${x} ${y - 4}v4H${r}v-4`, "stroke": blue, "fill": "none", "strokeWidth": 2.6 });
}
function CountAxis({ a, zh, left, right, y, span, upper = true }: {
    a: Test;
    zh: boolean;
    left: number;
    right: number;
    y: number;
    span: number;
    upper?: boolean;
}) {
    const step = (right - left) / (span + 1), X = (i: number) => left + step * i;
    const { k, n } = a, all = step >= 21;
    const ticks = all ? seq(n + 1) : [...new Set([0, Math.floor(n / 2), n])].filter(i => i === 0 || X(i) - left >= 45);
    const mark = X(k + .5);
    return _jsxs("g", { children: [_jsx("path", { "d": `M${left} ${y}H${right}`, "stroke": muted, "strokeWidth": 1.1 }), upper && _jsx("g", { ...spot('tail', event(k, zh, false), 'line'), children: _jsx(Bracket, { "x": X(k), "r": X(n + 1), "y": y + 5 }) }), ticks.map(i => upper && all && i === k ? null : _jsx(Tag, { "key": i, "x": X(i + .5), "y": y + 24, "size": 15, "color": upper && i >= k ? blue : muted, "strong": upper && i >= k, children: i })), upper && _jsx("g", { ...spot('exact', event(k, zh, true) + ' · ' + chance(a, true)), children: all ? _jsx(_Fragment, { children: [_jsx("circle", { "cx": mark, "cy": y + 19, "r": Math.min(11, step * .45), "stroke": blue, "fill": amber, "strokeWidth": 1.5 }), _jsx("text", { "x": mark, "y": y + 24, "textAnchor": "middle", "fontWeight": 650, "fontSize": 15, "fill": ink, "className": "dt2-lab-bare", children: k })] }) : _jsx("circle", { "cx": mark, "cy": y - 5, "r": 4.3, "fill": amber, "stroke": blue, "strokeWidth": 1.5 }) })] });
}
function Answer({ x, y, width, value }: {
    x: number;
    y: number;
    width: number;
    value: string;
}) {
    const half = Math.min(width / 2, value.length * 7.2 + 6);
    return _jsxs("g", { ...spot('result', value), children: [_jsx("path", { "d": `M${x - half} ${y - 7}l${2 * half + 4} -2l-4 11h${-2 * half}Z`, "fill": amber }), _jsx("text", { "x": x, "y": y, "fontSize": Math.min(27, width / (value.length * .6)), "fontWeight": 680, "textAnchor": "middle", "fill": blue, "className": "dt2-lab-bare", children: value })] });
}
// 公平硬币的各个排法等可能。短尾部按柱顶逐项相加，以免多冒出一个图里看不到的加数。
function waysAt(a: Test, i: number) {
    return Math.round(a.counts!.denominator * a.base.mass[i]!);
}
function Formula({ a, x, y, width, exact }: {
    a: Test;
    x: number;
    y: number;
    width: number;
    exact: boolean;
}) {
    const { k, counts: c } = a;
    const prob = exact ? `P(X=${k})` : `P(X\\ge ${k})`;
    let math = exact ? prob : 'p=' + prob;
    if (c) {
        const total = exact ? c.exact : c.exact + c.more;
        const fraction = (v: number | string) => `\\frac{${v}}{${c.denominator}}`;
        if (!exact && a.n - k <= 2) {
            const terms = seq(a.n - k + 1).map(i => waysAt(a, k + i));
            math = 'p=' + fraction(terms.join('+')) + (terms.length > 1 ? '=' + fraction(total) : '');
        }
        else
            math += '=' + fraction(total);
    }
    return _jsx(MathLine, { "x": x, "y": y, "w": width, "h": 50, "size": width < 240 && c && c.denominator > 1024 ? 16 : 19, "math": math });
}
function Pick({ x, top, bottom, w, i, n, zh }: {
    x: number;
    top: number;
    bottom: number;
    w: number;
    i: number;
    n: number;
    zh: boolean;
}) {
    return _jsx(Tap, { "x": x, "y": (top + bottom) / 2, "h": bottom - top, "w": w, "control": "hits", "value": i, "second": { key: 'misses', value: n - i }, "at": "start", "label": zh ? '改为成功 ' + i + ' 次' : 'Set successes to ' + i });
}
function Region({ a, zh, x, end, top, bottom }: {
    a: Test;
    zh: boolean;
    x: number;
    end: number;
    top: number;
    bottom: number;
}) {
    if (a.cutoff > a.n)
        return null;
    const zone = zh ? `拒绝域从 ${a.cutoff} 次开始` : `Reject at ${a.cutoff} or more`;
    return _jsxs("g", { children: [_jsx("rect", { "x": x, "y": top - 2, "width": end - x, "height": bottom - top + 2, "fill": warm, "opacity": .13 }), _jsxs("g", { ...spot('critical', zone, 'line'), children: [_jsx("path", { "d": `M${x} ${top - 1}V${bottom}`, "stroke": warm, "strokeDasharray": "4 4", "strokeWidth": 2.1 }), _jsx("path", { "d": `M${x} ${top - 3}h10l-10 7Z`, "fill": warm })] })] });
}
function FirstLook({ a, zh, compact, exact, trying }: Lesson & {
    exact: boolean;
    trying: boolean;
}) {
    const { k, n, counts: c } = a, left = 16, right = compact ? 384 : 389;
    const step = (right - left) / (n + 1), base = compact ? (trying ? 161 : 184) : (trying ? 205 : 222), unit = (base - 99) / Math.max(...a.base.mass);
    const center = (left + right) / 2, side = compact ? 200 : 522, y = compact ? (trying ? 239 : 270) : (trying ? 73 : 92);
    const title = c ? (zh ? '假设硬币公平' : 'Assume a fair coin') : (zh ? `假定正面概率为 ${clean(a.h0, 6)}` : `Assume P(heads) = ${clean(a.h0, 6)}`);
    const ways = a.base.mass.map((_, i) => c && (i === k || (!exact && i > k)) ? String(waysAt(a, i)) : '');
    const axis = zh ? '正面次数' : 'Heads';
    const next = zh ? `播放后看下排，正面概率 ${clean(a.other, 6)}` : `Play to see the lower row at ${clean(a.other, 6)}`;
    const longest = Math.max(...ways.map(s => s.length));
    const fits = longest * .57 * 12 <= step - 3, units = zh && (longest * .57 + 1) * 13 <= step - 3;
    const key = !c ? '' : fits && !units ? (zh ? '柱顶数字表示不同排法的种数' : 'Toss sequences above bars') :
        (zh ? `共 ${c.denominator} 种排法` : `${c.denominator} sequences in all`);
    const note = exact ? (zh ? '只取黄圈这一根' : 'Count only the circled bar') : n === k + 1 ?
        (zh ? `把 ${k} 次和 ${n} 次的概率相加` : `Add the chances of ${k} and ${n}`) : (zh ? '蓝线上的柱子都算' : 'All bars on the blue line');
    return _jsxs("g", { children: [_jsx(Question, { "a": a, "zh": zh, "compact": compact, "start": !trying }), _jsx(Tag, { "x": left, "y": 65, "size": 17, "color": muted, "anchor": "start", children: title }), c && _jsx(Tag, { "x": right, "y": 65, "size": zh ? 15 : 14, "color": muted, "anchor": "end", children: key }), trying && _jsx(Region, { "a": a, "zh": zh, "x": left + step * a.cutoff, "end": right, "top": 77, "bottom": base }), a.base.mass.map((p, i) => {
                const x = left + step * (i + .5), on = i === k || (!exact && i > k), tone = i === k ? blue : teal;
                const number = fits && ways[i] ? ways[i] + (units ? '种' : '') : '';
                return _jsxs("g", { "key": i, children: [_jsx("rect", { "x": x - .36 * step, "y": base - p * unit, "width": .72 * step, "height": p * unit, "fill": on ? tone : blue, "fillOpacity": on ? 1 : .4, ...spot('bar' + i, event(i, zh, true) + ' · ' + percent(p, !p && a.h0 > 0 && a.h0 < 1)) }), on && p > 0 && _jsx("path", { "d": `M${x - .36 * step} ${base - p * unit}h${.72 * step}`, "stroke": tone, "strokeWidth": 1.6 }), !!number && _jsx(Label, { "x": x, "y": base - p * unit - 8, "size": 16, "width": step - 3, "text": number, "strong": true, "tone": tone })] });
            }), _jsx(CountAxis, { "a": a, "zh": zh, "left": left, "right": right, "y": base, "span": n }), a.base.mass.map((_, i) => _jsx(Pick, { "key": i, "x": left + step * (i + .5), "top": 73, "bottom": base + 32, "w": step, "i": i, "n": n, "zh": zh })), _jsx(Label, { "x": center, "y": base + (compact ? 50 : 54), "width": right - left, "size": 16, "tone": muted, "text": trying ? axis + '  ·  ' + next : axis }), !compact && _jsx(Guide, { "x": 406, "u": 406, "y": 57, "v": trying ? 262 : 285, "color": faint }), _jsx(Label, { "x": side, "y": y, "width": 220, "text": event(k, zh, exact), "id": "event", "strong": true, "size": 21, "tone": blue }), !(trying && compact) && _jsx(Label, { "x": side, "y": y + (compact ? 28 : 32), "width": compact ? 366 : 218, "text": note, "size": 16 }), _jsx(Formula, { "a": a, "x": side, "y": y + (trying ? (compact ? 32 : 72) : (compact ? 64 : 90)), "width": compact ? 372 : 222, "exact": exact }), _jsx(Answer, { "x": side, "y": y + (trying ? (compact ? 73 : 121) : (compact ? 112 : 156)), "width": 212, "value": exact ? chance(a, true) : result(a) }), trying && _jsx(_Fragment, { children: [_jsx(Rule, { "a": a, "zh": zh, "compact": compact }), _jsx(Levels, { "a": a, "zh": zh, "compact": compact })] })] });
}
// 分箱和纵轴都独立于 α，门槛即使落在一个箱子内部，也只给真正出错的那部分概率加斜线。
function groups(mass: number[], stride: number) {
    return seq(Math.ceil(mass.length / stride)).map(i => {
        const lo = i * stride, hi = Math.min(lo + stride, mass.length);
        return { lo, hi, total: mass.slice(lo, hi).reduce((s, v) => s + v, 0) };
    });
}
function scales(a: Test, counterpart: SceneProps['counterpart']) {
    const n = counterpart ? counterpart.hits! + counterpart.misses! : 0;
    const span = Math.max(a.n, n), stride = Math.ceil((span + 1) / 32);
    const rows = [a.base.mass, a.alt.mass].map(m => groups(m, stride));
    const peak = (r: ReturnType<typeof groups>) => Math.max(...r.map(g => g.total));
    const other = counterpart && [counterpart.nullRate!, counterpart.alternate!].map((q, j) => a.n === n && q === (j ? a.other : a.h0) ? 0 : peak(groups(binomial(n, q).mass, stride)));
    return { span, stride, rows, peak: Math.max(...rows.map(peak), ...other ?? []) };
}
function Risks({ a, zh, compact, scale, pattern, pick }: Lesson & {
    scale: ReturnType<typeof scales>;
    pattern: string;
    pick: boolean;
}) {
    const { cutoff, n, other, h0 } = a, ok = other > h0;
    const left = 16, right = compact ? 384 : 389, { span, rows } = scale;
    const step = (right - left) / (span + 1), X = (i: number) => left + step * i, gate = X(cutoff);
    // 拉开上排刻度和下排错误率，两排柱子仍按同一比例绘制。
    const height = 53, unit = height / scale.peak;
    return _jsxs("g", { children: [_jsx("defs", { children: _jsxs("pattern", { "id": pattern, "patternUnits": "userSpaceOnUse", "width": 6, "height": 6, children: [_jsx("rect", { "width": 6, "height": 6, "fill": warm, "fillOpacity": .86 }), _jsx("path", { "d": "M-1 1L1 -1M-1 7L7 -1M5 7L7 5", "stroke": paper, "strokeWidth": 1.4, "strokeOpacity": .6 })] }) }), rows.map((row, j) => {
                const y = (compact ? 124 : 70) + j * (compact ? 112 : 111), base = y + height, tone = j ? teal : blue;
                const q = j ? other : h0;
                const rate = (j ? (zh ? '真实概率' : 'True rate') : (zh ? '假设上界' : 'Null limit')) + ' ' + clean(q, 5);
                const risk = !j ? (zh ? '误拒 ' : 'Type I ') + percent(a.type1, a.tiny1) : ok ? (zh ? '漏掉 ' : 'Type II ') + percent(cutoff > n ? 1 : a.type2, a.tiny2, cutoff <= n) :
                    (zh ? '仍在原假设内' : 'Within the null');
                const sim = j && !ok ? '' : !a.count ? (zh ? '尚未模拟' : 'Not run') : (zh ? '模拟 ' : 'Sim ') + (j ? a.missed : a.mistakes) + '/' + a.count;
                const mass = j ? a.alt.mass : a.base.mass;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": left + 50, "y": y - 10, "width": 104, "text": rate, "tone": tone, "size": 16, "strong": true }), (!j || ok) && _jsx("rect", { "x": left + 111, "y": y - 22, "width": 13, "height": 13, "rx": 1, "fill": `url(#${pattern})` }), _jsx(Label, { "x": left + 191, "y": y - 10, "width": 126, "text": risk, "tone": j && !ok ? muted : ink, "size": 16, "strong": true, "id": j ? 'two' : 'one' }), _jsx(Label, { "x": right - 56, "y": y - 10, "width": 112, "text": sim, "tone": muted, "size": 15, "id": j ? 'miss' : 'false' }), row.map(({ lo, hi, total }) => {
                            const gap = (X(hi) - X(lo)) * .13, x = X(lo) + gap, width = X(hi) - X(lo) - 2 * gap;
                            const error = !j ? mass.slice(Math.max(lo, cutoff), hi) : ok ? mass.slice(lo, Math.min(cutoff, hi)) : [];
                            const bad = error.reduce((s, v) => s + v, 0);
                            const range = hi - lo === 1 ? String(lo) : lo + '–' + (hi - 1);
                            const word = rate + ' · ' + range + ' · ' + percent(total, !total && q > 0 && q < 1);
                            return _jsxs("g", { "key": lo, ...spot('bar' + j + '-' + lo, word), children: [_jsx("rect", { "x": x, "width": width, "y": base - unit * total, "height": unit * total, "fill": tone, "fillOpacity": .62 }), bad > 0 && _jsx("rect", { "x": x, "width": width, "y": base - unit * bad, "height": unit * bad, "fill": `url(#${pattern})` })] });
                        }), _jsx(Region, { "a": a, "zh": zh, "x": gate, "end": X(n + 1), "top": y, "bottom": base }), _jsx(CountAxis, { "a": a, "zh": zh, "left": left, "right": right, "y": base, "span": span, "upper": !j }), !j && pick && row.map(({ lo }) => _jsx(Pick, { "key": lo, "x": X(lo + .5), "top": y - 4, "bottom": base + 32, "w": step, "i": lo, "n": n, "zh": zh }))] });
            })] });
}
function Rule({ a, zh, compact }: Lesson) {
    const { cutoff, n, reject, alpha } = a;
    const gate = cutoff > n ? (zh ? '无拒绝域' : 'No rejection region') :
        (zh ? `拒绝域从 ${cutoff} 次起` : `Reject at ${cutoff} or more`);
    const decision = reject ? (zh ? '拒绝 H₀' : 'Reject H₀') : (zh ? '未拒绝 H₀' : 'Do not reject H₀');
    const current = `α = ${clean(alpha * 100, 8)}% · ${decision}`;
    return _jsxs("g", { children: [_jsxs("g", { ...spot('region', gate), children: [cutoff <= n && _jsxs("g", { "transform": `translate(${compact ? 22 : 444} ${compact ? 327 : 218})`, children: [_jsx("path", { "d": "M0 0h10l-10 7Z", "fill": warm }), _jsx("path", { "d": "M0 0v17", "stroke": warm, "strokeDasharray": "3 3", "strokeWidth": 2 })] }), _jsx(Label, { "x": compact ? 110 : 532, "y": compact ? 341 : 232, "width": compact ? 145 : 149, "text": gate, "tone": "var(--dt2-coral-ink)", "size": 16, "strong": true })] }), _jsx(Label, { "x": compact ? 295 : 521, "y": compact ? 341 : 258, "width": compact ? 186 : 214, "text": current, "id": "decision", "size": 16, "strong": true })] });
}
function Explain({ a, zh, compact }: Lesson) {
    const first = event(a.k, zh, true), tail = event(a.k, zh, false);
    const one = compact ? 93 : 521, two = compact ? 291 : 521;
    const titleY = compact ? 55 : 63;
    return _jsxs("g", { children: [!compact && _jsx(Guide, { "x": 406, "u": 406, "y": 52, "v": 262, "color": faint }), _jsx("circle", { "cx": one - Math.min(65, extent(first) * 8 + 5), "cy": titleY - 5, "r": 7, "fill": amber, "stroke": blue, "strokeWidth": 1.5 }), _jsx(Label, { "x": one + 12, "y": titleY, "width": 125, "text": first, "size": 16 }), _jsx(Label, { "x": one, "y": titleY + (compact ? 31 : 25), "width": compact ? 173 : 204, "text": chance(a, true), "size": 19, "strong": true }), _jsx(Bracket, { "x": two - Math.min(77, extent(tail) * 8.5 + 13), "r": two - Math.min(55, extent(tail) * 8.5 - 9), "y": compact ? 53 : 114 }), _jsx(Label, { "x": two + 17, "y": compact ? 55 : 116, "width": 135, "text": tail, "size": 17, "tone": blue, "strong": true }), !compact && _jsx(Formula, { "a": a, "x": two, "y": 148, "width": 218, "exact": false }), _jsx(Answer, { "x": two, "y": compact ? 89 : 194, "width": compact ? 190 : 214, "value": result(a) }), _jsx(Rule, { "a": a, "zh": zh, "compact": compact })] });
}
function Levels({ a, compact }: Lesson) {
    const { w, h } = space(compact);
    return _jsxs("g", { children: [_jsx(Guide, { "x": 15, "y": h - 43, "u": w - 15, "v": h - 43, "color": faint, "dash": false }), [.01, .05, .1].map((v, i) => {
                const x = (i + .5) * w / 3, on = a.alpha === v, text = 'α = ' + v;
                return _jsxs("g", { "key": v, children: [_jsx(Tag, { "x": x, "y": h - 16, "size": 18, "color": on ? blue : muted, "strong": on, children: text }), on && _jsx("path", { "d": `M${x - 32} ${h - 8}q32 -2 64 0`, "fill": "none", "stroke": blue, "strokeWidth": 2.6 }), _jsx(Tap, { "x": x, "y": h - 21, "w": w / 3, "h": 42, "label": text, "control": "alpha", "value": v, "at": "keep" })] });
            })] });
}
export function Tail({ p, t, zh, compact = false, focus, paired, counterpart, trying, uid }: SceneProps) {
    const a = tailTest(p, t), lesson = { a, zh, compact };
    const { w, h } = space(compact);
    if (!a.n)
        return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h * .42, "width": w - 30, "text": zh ? '还没抛过硬币，没有数据可检验。' : 'No trials yet. No data to test.', "size": 20, "strong": true }), _jsx(Label, { "x": w / 2, "y": h * .57, "width": w - 30, "text": zh ? '调大成功次数或失败次数。' : 'Increase successes or failures.', "size": 17, "tone": muted }), _jsx(Levels, { ...lesson })] });
    const small = a.n <= (compact ? 12 : 16);
    if (small && !paired && (focus === 'exact' || t === 0 && (focus === 'prob' || !focus)))
        return _jsx(FirstLook, { ...lesson, "exact": focus === 'exact', "trying": !!trying });
    const scale = scales(a, counterpart);
    return _jsxs("g", { children: [_jsx(Question, { ...lesson, "start": false }), _jsx(Risks, { ...lesson, "scale": scale, "pattern": 'm17-' + uid, "pick": t === 0 && small && scale.stride === 1 && scale.span <= (compact ? 12 : 16) }), _jsx(Explain, { ...lesson }), _jsx(Levels, { ...lesson })] });
}
