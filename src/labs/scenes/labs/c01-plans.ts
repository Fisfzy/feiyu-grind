// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-plans.tsx.
import { type Change,coinFilm, money, stairFilm, stepsTable } from "../../../core/model/lecture/labs/algorithms.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap, line, navy, Pointer, tint } from "./c01-ink.js";
import { blue, Drag, Guide, MathLine, muted, paper, type SceneProps,seq, spot, Tag, teal, warm } from "./paper.js";
import { extent,Label, mix, ramp, Tap } from "./step-paper.js";
export function Steps({ p, t, zh, compact }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, { now: a, next, f } = stairFilm.at(p, t);
    const { ways } = stepsTable(p), n = p.n!, jump = p.jump!, k = a.i;
    // 从 n 回到 n−jump 只有两条路径。第一次走长步，或者全走单步。
    const twice = n >= jump, shared = twice ? n - jump : 0;
    const from = [k - 1, k - jump].filter(i => i >= 0);
    const cols = Math.min(8, n + 1), first = Math.max(0, Math.min(k - 5, n + 1 - cols));
    const d = (w - 24) / cols, X = (j: number) => 12 + (j - first + .5) * d;
    const y = compact ? 245 : 182, cy = compact ? 87 : 64, th = compact ? 40 : 34;
    const left = w * .115, right = w * .885, middle = w / 2;
    const cap = twice ? (zh ? '第 ' + shared + ' 级，递归遇到两次，表里只填一次' :
        'Step ' + shared + ' · two visits, one table entry') :
        (zh ? '跨 ' + jump + ' 级会越过终点，只能走 1 级' : 'Stride ' + jump + ' overshoots · only single steps fit');
    const word = (j: number) => (zh ? '第 ' + j + ' 级' : 'Step ' + j);
    const tile = (j: number, x: number) => _jsxs("g", { "key": j, children: [_jsx(Keycap, { "x": x, "y": cy, "value": word(j), "w": Math.min(106, w * .20), "h": th, "kind": j > k ? 'ghost' : j === shared ? 'gold' : j === k ? 'solid' : 'tint', "tone": j === k ? blue : teal, "size": 17, "id": 'branch' + j }), _jsx(Tap, { "x": x, "y": cy, "w": Math.min(110, w * .21), "control": "time", "value": j, "label": word(j) })] });
    const delta = Math.min(54, w * .1) + 2;
    const bits = (v: number) => v >= 10000 ? v.toExponential(1) : String(v);
    const terms = from.map(i => 'D_{' + i + '}').join('+');
    const numbers = a.value < 10000 && from.length > 1 ? '=' + from.map(j => ways[j]).join('+') : '';
    const eq = k === 0 ? 'D_0=1' : `D_{${k}}=${terms}${numbers}=${a.value}`;
    const sum = k === 0 ? (zh ? '原地不动也算 1 种' : 'One way to stay put') :
        (zh ? '最后一步   ' : 'Last move   ') + from.map(j => j + ' → ' + k).join(zh ? '  或  ' : '  or  ');
    const summary = zh ? `当前算到第 ${k} 级   递归 ${a.cost} 次 · 填 ${k + 1} 格` :
        `Now at step ${k} · ${a.cost} calls · ${k + 1} entries`;
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 22, "text": cap, "width": w - 24, "tone": navy, "size": 18, "strong": true, "id": "reuse" }), twice ? _jsxs("g", { children: [_jsx(Pointer, { "x": left + delta, "y": cy, "u": middle - delta, "v": cy, "tone": teal }), _jsx(Pointer, { "x": middle + delta, "y": cy, "u": right - delta, "v": cy, "tone": teal, "dash": jump > 2 }), _jsx(Label, { "x": (left + middle) / 2, "y": cy - 10, "width": w * .17, "text": "+1", "tone": teal, "size": 16, "strong": true }), _jsx(Label, { "x": (middle + right) / 2, "y": cy - 10, "width": w * .17, "text": jump === 2 ? '+1' : '+1 × ' + (jump - 1), "tone": teal, "size": 16, "strong": true }), _jsx(Pointer, { "x": left, "y": cy + th / 2 + 2, "u": right, "v": cy + th / 2 + 2, "cy": cy + (compact ? 78 : 60), "tone": blue }), _jsxs(Tag, { "x": middle, "y": cy + (compact ? 45 : 34), "color": blue, "size": 17, "strong": true, children: ["+", jump] }), tile(shared, left), tile(shared + 1, middle), tile(n, right)] }) : _jsx(_Fragment, { children: [tile(0, left), tile(n, right), _jsx(Pointer, { "x": left + delta, "y": cy, "u": right - delta, "v": cy, "tone": teal, "dash": n > 1 }), _jsxs(Tag, { "x": middle, "y": cy - 10, "color": teal, "size": 17, children: ["+1 \u00D7 ", n] })] }), _jsx(Label, { "x": w / 2, "y": y - (compact ? 72 : 60), "width": w - 17, "size": 16, "tone": muted, "text": zh ? '求第 ' + n + ' 级时各格的调用次数 ↓   格内是走法数' : 'Visits for step ' + n + ' ↓   Cells hold ways' }), seq(cols).map(q => {
                const j = first + q, x = X(j), active = j === k, visible = j <= k;
                const special = twice && j === shared, lit = from.includes(j), visits = a.visits[j]!;
                const desc = word(j) + (zh ? ' · 调用 ' : ' · visits ') + visits + ' · ' + (visible ? ways[j] : zh ? '待填' : 'empty');
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": y - (compact ? 34 : 27), "width": d - 2, "size": 16, "tone": special ? warm : muted, "strong": special, "text": '×' + bits(visits) }), _jsx(Keycap, { "x": x, "y": y, "value": visible ? bits(ways[j]!) : '·', "w": d - 5, "h": th, "id": 'step' + j, "word": desc, "tone": active ? blue : teal, "kind": !visible ? 'ghost' : active ? 'solid' : special ? 'gold' : lit ? 'tint' : 'plain', "size": 18 }), _jsx(Tag, { "x": x, "y": y + th / 2 + 19, "color": active ? blue : muted, "size": 16, "strong": active, children: j }), lit && _jsx(Guide, { "x": x - d * .26, "y": y + th / 2 + 3, "u": x + d * .26, "v": y + th / 2 + 3, "color": teal, "width": 3, "dash": false }), next.i === j && j > k && f > 0 && _jsx("rect", { "x": x - d * .4, "y": y + th / 2 - 4, "width": d * .8 * ramp(f), "height": 3, "fill": blue }), _jsx(Tap, { "x": x, "y": y, "w": d - 2, "control": "time", "value": j, "label": (zh ? '回看' : 'Revisit ') + word(j) })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 78, "text": sum, "tone": teal, "width": w - 22, "size": 16, "strong": true }), _jsx(MathLine, { "x": w / 2, "y": h - 49, "w": w - 12, "h": 36, "size": compact && (a.value > 1e7 || numbers.length > 7) ? 14 : 18, "math": eq }), _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 20, "text": summary, "id": "calls", "tone": navy, "size": 17, "strong": true })] });
}
export function Coins({ p, t, compact, zh }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, { now: a, next, f } = coinFilm.at(p, t);
    const amount = p.amount!, coins = money(p), left = 20, len = w - 40;
    const scale = (x: number) => left + len * x / Math.max(1, amount);
    const top = compact ? 164 : 136, low = compact ? 283 : 234, dy = compact ? 42 : 35;
    const keys = ['a', 'b', 'c'], denY = compact ? 66 : 58;
    const line1 = (zh ? '凑齐 ' : 'Pay ') + amount;
    const possibleLast = coins.filter(v => v <= amount);
    const unpaid = possibleLast.map(v => amount - v).join(zh ? ' 或 ' : ' or ');
    const tail = possibleLast.length ? (zh ? '先要凑出 ' + unpaid : 'First make ' + unpaid) :
        (zh ? '最小面值 ' + coins.at(-1) + ' > ' + amount : 'Smallest value ' + coins.at(-1) + ' > ' + amount);
    const progress = a.active < 0 ? (zh ? '从大到小试，每段的长度表示金额' : 'Largest first · length shows amount') : a.line[zh ? 0 : 1];
    const note = !amount ? (zh ? '目标为 0，空组合就能凑齐' : 'Zero coins are enough for zero') : !a.best ? progress :
        a.best.left ? (possibleLast.length ? (zh ? '最后一枚取 ' + possibleLast.join(' 或 ') + '，前面的金额都凑不出' :
            'No reachable remainder for a last coin of ' + possibleLast.join(' or ')) :
            (zh ? '没有一枚能放进这段金额' : 'No coin fits the target')) :
            a.greedy.left ? (zh ? '先拿大的卡在了余数 ' + a.greedy.left : 'Largest first gets stuck at ' + a.greedy.left) :
                a.greedy.used === a.best.used ? (zh ? '先拿大的也能用最少枚数' : 'Largest first also reaches the minimum') :
                    (zh ? '金额相同，先拿大的多用 ' + (a.greedy.used - a.best.used) + ' 枚' :
                        'Same amount · largest first uses ' + (a.greedy.used - a.best.used) + ' more');
    function band(r: Change | null, optimal: boolean) {
        const y = optimal ? low : top, tone = optimal ? teal : blue;
        const label = zh ? (optimal ? '最少枚数' : '先拿大的') : (optimal ? 'Minimum' : 'Largest first');
        const impossible = !!(optimal && r?.left);
        const count = r ? (zh ? r.used + ' 枚' : r.used + (r.used === 1 ? ' coin' : ' coins')) : '';
        const leftOver = r && r.left ? (zh ? '还差 ' + r.left : r.left + ' left') : '';
        const total = impossible ? (zh ? '无解' : 'Impossible') : count + (leftOver ? ' · ' + leftOver : '');
        let value = 0;
        const parts = r?.counts.flatMap((n, j) => {
            const grouped = n > 1 && (r.used > 10 || len * coins[j]! / Math.max(amount, 1) < 12);
            return seq(grouped ? 1 : n).map(() => {
                const v = coins[j]!, start = value;
                value += (grouped ? n : 1) * v;
                return { value, v, start, text: grouped ? v + '×' + n : String(v) };
            });
        }) ?? [];
        const paid = r ? amount - r.left : 0;
        const formula = parts.map(q => q.text.replace('×', '\\times ')).join('+') + '=' + paid;
        const draw = !optimal && next.greedy.left < a.greedy.left;
        const id = optimal ? 'best' : 'greedy';
        return _jsxs("g", { ...spot(id, label + ' · ' + total), children: [_jsx(Label, { "x": w * .225, "y": y - dy / 2 - 12, "width": w * .36, "size": 18, "tone": tone, "text": label, "strong": true }), _jsx(Label, { "x": w * .685, "y": y - dy / 2 - 12, "width": w * .53, "size": 18, "tone": impossible ? warm : tone, "text": total, "strong": true }), _jsx("rect", { "x": left, "y": y - dy / 2, "width": len, "height": dy, "rx": 5, "fill": paper, "stroke": impossible ? warm : line, "strokeWidth": 2, "strokeDasharray": r && !impossible ? '' : '5 4' }), r && amount > 0 && r.left > 0 && !impossible && _jsxs("g", { children: [_jsx("rect", { "x": scale(paid), "y": y - dy / 2 + 1, "width": scale(amount) - scale(paid), "height": dy - 2, "fill": tint(warm, 9) }), seq(60).map(j => {
                            const x = scale(paid) + 6 + j * 11;
                            return x < scale(amount) - 4 ? _jsx("path", { "key": j, "d": `M${x + 4} ${y - dy * .38}l-8 ${dy * .76}`, "stroke": tint(warm, 45), "strokeWidth": 1.4 }) : null;
                        })] }), parts.map(({ v, value, start, text }, j) => {
                    const x = scale(start), dx = scale(value) - x;
                    const size = Math.min(19, (dx - 3) / extent(text));
                    return _jsxs("g", { "key": j, ...spot(id + j, (zh ? '面值 ' : 'Value ') + v + ' · ' + text), children: [_jsx("rect", { "x": x, "y": y - dy / 2, "width": dx, "height": dy, "rx": Math.min(4, dx / 4), "stroke": paper, "strokeWidth": Math.min(2, dx / 7), "fill": tone, "opacity": j % 2 ? .78 : 1 }), size >= 13 && _jsx(Tag, { "x": x + dx / 2, "y": y + size * .33, "size": size, "strong": true, "color": paper, children: text })] });
                }), draw && f > 0 && _jsx("rect", { "x": scale(paid), "y": y - dy / 2, "width": scale(mix(paid, amount - next.greedy.left, ramp(f))) - scale(paid), "height": dy, "fill": tone, "opacity": .43 }), (!r || impossible) && _jsx(Label, { "x": w / 2, "y": y + 6, "width": w - 70, "size": 17, "tone": impossible ? warm : muted, "text": !r ? (zh ? '等上排选完再比较' : 'Compare after the first row finishes') : tail }), r && amount === 0 && _jsx("circle", { "cx": left, "cy": y, "r": 6, "fill": tone }), r && !impossible && parts.length > 1 && _jsx(MathLine, { "x": w / 2, "y": y + dy / 2 + 18, "w": w - 18, "h": 30, "math": formula, "size": Math.min(16, (w - 24) / Math.max(1, formula.length)) })] });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .22, "y": 23, "width": w * .38, "text": line1, "size": 19, "tone": navy, "strong": true }), _jsx(Label, { "x": w * .69, "y": 23, "width": w * .54, "text": zh ? '同一长度，金额相同' : 'Equal length · equal amount', "size": 16, "tone": muted }), keys.map((key, i) => {
                const x = w * (i + 1) / 4, val = p[key]!, hot = a.active >= 0 && coins[a.active] === val;
                return _jsxs("g", { "key": key, children: [_jsx(Tag, { "x": x - 36, "y": denY + 5, "color": muted, "size": 15, children: key.toUpperCase() }), _jsx(Keycap, { "x": x, "y": denY, "w": 48, "h": 41, "round": true, "kind": hot ? 'gold' : 'tint', "value": val, "id": key, "word": key.toUpperCase() + ' · ' + val }), _jsx(Drag, { "cx": x, "cy": denY, "control": key, "fixed": true, "value": (_, yy) => val + (denY - yy) / 8, "at": "end" })] });
            }), amount > 0 && seq(amount <= 20 ? amount + 1 : 2).map(j => {
                const x = scale(amount <= 20 ? j : j * amount);
                return _jsx("g", { "key": j, children: [top, low].map(y => _jsx(Guide, { "key": y, "x": x, "y": y - dy / 2 - 4, "u": x, "v": y + dy / 2 + 6, "color": line, "width": 1.5, "dash": false })) });
            }), band(a.greedy, false), band(a.best, true), _jsx(Label, { "x": w / 2, "y": h - 15, "width": w - 18, "size": 18, "strong": true, "text": note, "tone": navy, "id": "verdict" })] });
}
