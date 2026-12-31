// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/assessments-proof.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {balls,lengthTrace,primeDemo} from "../../../core/model/lecture/labs/assessments-proof.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Chance} from "./c94-chance.js";
import {amber,Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap,Tile} from "./step-paper.js";
// 时间顺序始终从上到下。右边另画实际分配的行号，物理槽不会随逻辑行一起下移。
function Memory({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = lengthTrace(p, t);
    const dx = compact ? 35 : 56, dy = compact ? 31 : 26;
    const X = (j: number) => (compact ? 63 : 79) + dx * j, Y = (i: number) => (compact ? 121 : 88) + dy * i;
    const u = compact ? 316 : 493, bw = compact ? 154 : 252, bx = u - bw / 2;
    const old = a.row - a.h, rolling = p.roll === 1;
    const source = (i: number, j: number) => a.row > 0 && (a.match ? i === a.row - 1 && j === a.col - 1 :
        (i === a.row - 1 && j === a.col) || (i === a.row && j === a.col - 1));
    const left = a.store[a.position]![a.col - 1], above = a.store[(a.row - 1) % a.h];
    const op = !a.row ? (zh ? '从空前缀开始' : 'Empty prefixes') : a.match ?
        '↖ ' + above![a.col - 1] + ' + 1 = ' + a.value : 'max(' + above![a.col] + ', ' + left + ') = ' + a.value;
    const reused = old >= 0 ? (zh ? '第 ' + a.row + ' 行覆盖第 ' + old + ' 行' : 'Row ' + a.row + ' replaces row ' + old) :
        (zh ? '只读上行和左格' : 'Read above or left');
    return _jsxs("g", { children: [seq(a.w).map(j => _jsx(Tag, { "key": j, "x": X(j), "y": Y(0) - dy * .67, "size": 16, "strong": j === a.col, "color": j === a.col ? blue : muted, children: a.b[j - 1] ?? '∅' })), seq(a.a.length + 1).map(i => {
                const slot = i % a.h, exists = a.rowNames[slot] === i, erased = !exists && i < a.row;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": compact ? 23 : 27, "y": Y(i) + 6, "width": compact ? 40 : 48, "text": i ? i + ' ' + a.a[i - 1] : '∅', "tone": i === a.row ? blue : i === old ? warm : muted, "size": 17, "strong": i === a.row }), seq(a.w).map(j => {
                            const value = exists ? a.store[slot]![j] : null, hot = i === a.row && a.col === j, dep = source(i, j);
                            const x = X(j), y = Y(i), tone = hot ? blue : dep ? teal : faint;
                            return _jsxs("g", { "key": j, children: [_jsx("rect", { "x": x - dx * .46, "y": y - dy * .45, "width": dx * .92, "height": dy * .9, "rx": 3, "fill": hot ? amber : dep ? teal : paper, "fillOpacity": dep ? .12 : .94, "stroke": tone, "strokeDasharray": erased ? '3 3' : undefined, "strokeWidth": hot || dep ? 2 : 1 }), erased && _jsx("path", { "d": 'M' + (x - 6) + ' ' + (y + 5) + 'l12 -10', "stroke": i === old ? warm : faint, "strokeWidth": 1.5 }), value != null && _jsx(Tag, { "x": x, "y": y + 6, "size": 17, "strong": hot || dep, "color": hot || dep ? tone : ink, "id": slot + 'v' + j, "word": 'L(' + i + ',' + j + ') = ' + value, children: value }), !!i && !!j && _jsx(Tap, { "x": x, "y": y, "w": dx, "h": dy, "label": 'L(' + i + ',' + j + ')', "control": "time", "value": i - 1 + j / (a.w - 1) })] });
                        })] });
            }), _jsx(Label, { "x": u, "y": Y(0) - dy * .67, "width": bw, "text": zh ? '内存里的行' : 'Stored rows', "size": 17, "strong": true }), a.store.map((row, s) => {
                const n = a.rowNames[s], on = a.position === s, y = Y(s);
                const tone = on ? blue : n === a.row - 1 ? teal : muted, step = (bw - 40) / a.w;
                const label = n == null ? '—' : n ? n + ' ' + a.a[n - 1] : '∅';
                return _jsxs("g", { "key": s, ...spot('slot' + s, (zh ? '槽 ' : 'Slot ') + s + ' · ' + label), children: [_jsx(Label, { "x": bx + 17, "y": y + 5.5, "width": 35, "size": 16, "text": label, "tone": tone, "strong": on }), row.map((v, j) => _jsx("rect", { "key": j, "x": bx + 41 + j * step, "y": y - 8, "width": step - 3, "height": 16, "rx": 2, "fill": v == null ? paper : tone, "fillOpacity": v == null ? 1 : on ? .9 : .48, "stroke": n == null ? faint : tone }))] });
            }), _jsx(Arrow, { "x1": X(4) + dx * .5, "y1": Y(a.row), "x2": bx - 1, "y2": Y(a.position), "color": blue, "width": 2.2 }), rolling && _jsxs("g", { children: [_jsx(Label, { "x": u, "y": Y(2) + 12, "width": bw, "text": reused, "size": 17, "strong": true, "tone": old >= 0 ? warm : ink }), old >= 0 && _jsxs("g", { children: [_jsx(Label, { "x": u - 42, "y": Y(3) + 14, "width": 60, "text": old ? '#' + old : '∅', "tone": muted }), _jsx(Arrow, { "x1": u - 18, "y1": Y(3) + 8, "x2": u + 18, "y2": Y(3) + 8, "color": warm, "width": 2 }), _jsx(Label, { "x": u + 42, "y": Y(3) + 14, "width": 64, "text": '#' + a.row, "tone": blue, "strong": true })] }), _jsx(Label, { "x": u, "y": Y(5) + 5, "width": bw, "text": a.row ? (zh ? '仍保留上一行' : 'Previous row stays') : (zh ? '边界全为 0' : 'Zero borders'), "size": 16, "tone": teal }), _jsx(Label, { "x": u, "y": Y(6) + 5, "width": bw, "text": op, "size": 18, "strong": true, "tone": blue })] }), _jsx(Label, { "x": w * .275, "y": h - 38, "width": w * .53, "text": (zh ? '已算 ' : 'Updates ') + a.n + ' / ' + a.a.length * a.b.length, "strong": true, "tone": blue, "id": "cells" }), _jsx(Label, { "x": u, "y": h - 38, "width": bw + 12, "text": a.h + ' × ' + a.w + ' = ' + a.slots + (zh ? ' 格' : ' slots'), "size": 18, "tone": teal, "strong": true, "id": "space" }), _jsx(Label, { "x": w * .5, "y": h - 9, "width": w - 12, "text": rolling ? a.a + '   ·   ' + a.b : op, "size": 17, "tone": muted })] });
}
function Rounds({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), b = primeDemo(p, t), row = b.rows.at(-1), k = b.k;
    const y = compact ? 160 : 121, n = row?.residues.length ?? 0, step = Math.min(w * .219, 118);
    const rounds = Math.min(10, p.rounds!), width = Math.min((w - 24) / rounds, 56);
    const status = !k ? (zh ? '尚未抽样' : 'No samples') : b.rejected ? (zh ? '已判定为合数' : 'Composite') : (zh ? '样本全部通过' : 'All samples passed');
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": y - 46, "width": w - 10, "size": 18, "text": b.n + ' − 1 = ' + b.d + ' × 2^' + b.s +
                    (row ? (zh ? '\u3000底数 ' : '\u3000Base ') + row.a + '\u3000mod ' + b.n : ''), "tone": muted }), !row && _jsx(Label, { "x": w / 2, "y": y + 6, "width": w - 12, "text": zh ? '每轮独立抽一个底数。' : 'Draw a fresh base each round.' }), row?.residues.map((v, i) => {
                const x = w / 2 + (i - (n - 1) / 2) * step, pass = i === n - 1 && row.pass;
                return _jsxs("g", { "key": i, children: [i > 0 && _jsx(Tag, { "x": x - step / 2, "y": y + 5, "size": 16, "color": muted, children: "\u00B2 \u2192" }), _jsx(Tile, { "x": x, "y": y, "w": 48, "h": 34, "value": v, "id": 'term' + i, "word": (zh ? '余数 ' : 'Residue ') + v, "tone": pass ? teal : i === n - 1 ? warm : blue, "lit": i === n - 1 })] });
            }), seq(rounds).map(i => {
                const id = Math.max(0, k - rounds) + i + 1, sample = b.rows[id - 1];
                const x = w / 2 + (i - (rounds - 1) / 2) * width, cy = y + (compact ? 55 : 45);
                const tone = sample ? sample.pass ? teal : warm : muted;
                return _jsxs("g", { "key": id, children: [_jsx("circle", { "cx": x, "cy": cy, "r": 14, "fill": sample ? tone : paper, "fillOpacity": sample ? .11 : 1, "stroke": sample ? tone : faint }), _jsx(Tag, { "x": x, "y": cy + 5, "color": tone, "size": 16, children: sample ? sample.pass ? '✓' : '×' : id }), _jsx(Tap, { "x": x, "y": cy, "w": width, "h": 36, "label": (zh ? '第 ' : 'Round ') + id + (zh ? ' 轮' : ''), "control": "time", "value": 6 * id / p.rounds! })] });
            }), _jsx(Label, { "x": w / 2, "y": y + (compact ? 103 : 84), "width": w - 20, "size": 18, "tone": b.rejected ? warm : teal, "text": k + ' / ' + p.rounds + '\u3000' + status, "id": "result" }), _jsx(Guide, { "x": 16, "y": h - 94, "u": w - 16, "v": h - 94, "color": faint, "dash": false }), _jsx(Label, { "x": w / 2, "y": h - 69, "width": w - 14, "text": zh ? '另问一个固定奇合数，全通过的概率上界' : 'All-pass bound for a fixed odd composite', "tone": muted, "size": 17 }), _jsx("rect", { "x": 18, "y": h - 56, "width": w - 36, "height": 10, "rx": 2, "fill": faint }), k > 0 && _jsx("rect", { "x": 18, "y": h - 56, "width": (w - 36) * 4 * b.limit, "height": 10, "fill": blue, "opacity": .24 }), _jsx("rect", { "x": 18, "y": h - 56, "width": (w - 36) * b.limit, "height": 10, "fill": blue }), _jsx(Label, { "x": w / 2, "y": h - 16, "width": w - 14, "text": k ? '≤ ' + (k <= 8 ? '1/' + 4 ** k : '(1/4)^' + k) + (k <= 4 ? ' = ' : ' ≈ ') + digits(100 * b.limit, 6) + '%' : '≤ 100%', "id": "probability", "tone": blue, "strong": true })] });
}
export function Space(props: SceneProps) {
    const { p, zh, compact } = props, { w } = space(compact);
    return _jsxs("g", { children: [_jsx(Options, { "x": 5, "y": 23, "w": compact ? w - 10 : w * .47, "selected": p.case!, "control": "case", "items": zh ? ['表格占用', '随机检验'] : ['Table space', 'Primality'] }), _jsx(Options, { "x": compact ? 8 : w * .51, "y": compact ? 65 : 23, "w": compact ? w - 16 : w * .48, "selected": p.case ? p.number! : p.roll!, "control": p.case ? 'number' : 'roll', "at": "keep", "items": p.case ? ['n = 17', 'n = 15'] : zh ? ['整张表', '轮换两行'] : ['Full table', 'Two rows'] }), p.case ? _jsx(Rounds, { ...props }) : _jsx(Memory, { ...props })] });
}
// 交换由验证者实施。图上只揭开本轮的两条路径，回答记录不包含颜色。
function Tracks({ x, y, d, swap, hidden }: {
    x: number;
    y: number;
    d: number;
    swap: boolean;
    hidden: boolean;
}) {
    return _jsx("g", { children: [0, 1].map(i => {
            const sx = x + (i ? 1 : -1) * d, ex = swap ? 2 * x - sx : sx, color = hidden ? faint : i ? teal : blue;
            return _jsxs("g", { "key": i, children: [hidden ? _jsx("path", { "d": 'M' + sx + ' ' + (y + 13) + 'v38', "stroke": muted, "strokeDasharray": "4 5" }) : _jsx(Arrow, { "x1": sx, "y1": y + 13, "x2": ex, "y2": y + 52, "color": color, "width": 2.3 }), [0, 1].map(j => _jsxs("g", { "key": j, children: [_jsx("circle", { "cx": j ? ex : sx, "cy": y + j * 66, "r": 12, "fill": color, "stroke": hidden ? muted : paper, "strokeWidth": 1.7 }), hidden && _jsx(Tag, { "x": j ? ex : sx, "y": y + j * 66 + 6, "size": 16, children: "?" })] }))] });
        }) });
}
export function Challenge({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), m = useMark(), hide = waitingForMark(m), a = balls(p, hide ? 0 : t);
    const cols = Math.min(p.rounds!, 8), shown = a.rows.slice(-cols), now = shown.at(-1);
    const split = compact ? 118 : 207, first = split + 60, dx = Math.min(64, (w - 6 - first) / cols);
    const y = compact ? 83 : 62, rail = h - 40, percent = digits(a.blind * 100, 6) + '%';
    return _jsxs("g", { children: [hide ? _jsxs("g", { children: [_jsx(Label, { "x": w * .5, "y": 48, "width": w - 16, "text": zh ? '验证者分不出这两个球。' : 'The verifier cannot tell the balls apart.' }), [-1, 1].map(i => _jsxs("g", { "key": i, children: [_jsx("circle", { "cx": w / 2 + i * 54, "cy": h * .354, "r": 29, "fill": faint, "stroke": muted, "strokeWidth": 1.8 }), _jsx(Tag, { "x": w / 2 + i * 54, "y": h * .354 + 8, "size": 25, "color": ink, children: "?" })] })), _jsx(Tag, { "x": w / 2, "y": h * .354 + 7, "size": 21, "color": muted, children: "\u21C4" }), _jsx(Label, { "x": w / 2, "y": h - 130, "width": w - 16, "text": (zh ? '每轮只回答换没换，共 ' : 'Guess swap or stay for ') + p.rounds + (zh ? ' 轮。' : ' rounds.') }), _jsx(Label, { "x": w / 2, "y": h - 80, "width": w - 12, "tone": warm, "text": zh ? '标出全猜对的概率。' : 'Mark the chance of all correct.' })] }) : _jsxs("g", { children: [_jsx(Options, { "x": 10, "y": 25, "w": w - 20, "selected": p.sees!, "control": "sees", "items": zh ? ['看不出差别', '看得出差别'] : ['Blind', 'Can tell'], "at": "keep" }), _jsx(Tracks, { "x": split / 2, "y": y + 6, "d": compact ? 28 : 41, "swap": !!now?.switched, "hidden": !now }), _jsx(Label, { "x": split / 2, "y": y + 106, "width": split - 6, "size": 16, "tone": ink, "strong": true, "text": !now ? (zh ? '待交换' : 'Waiting') : (zh ? '第 ' + a.k + ' 轮' : 'Round ' + a.k) + (now.switched ? ' ⇄' : ' ＝') }), (zh ? ['轮', '交换', '回答', '结果'] : ['Trial', 'Swap', 'Reply', 'Match']).map((word, i) => _jsx(Label, { "key": i, "x": split + 27, "y": y + 31 * i + 6, "width": 55, "text": word, "size": 16, "tone": muted })), seq(cols).map(i => {
                        const r = shown[i], id = a.k - shown.length + i + 1;
                        const x = first + dx * (i + .5), active = id === a.k;
                        return _jsxs("g", { "key": id, children: [active && _jsx("rect", { "x": x - dx * .48, "y": y - 15, "width": dx * .96, "height": 123, "rx": 6, "fill": amber }), _jsx(Tag, { "x": x, "y": y + 6, "size": 16, "strong": active, "color": active ? blue : muted, children: id }), r && _jsxs("g", { ...spot('trial' + id, (zh ? '第 ' + id + ' 轮' : 'Round ' + id) + (r.correct ? ' ✓' : ' ×')), children: [_jsx(Tag, { "x": x, "y": y + 37, "size": 19, children: r.switched ? '⇄' : '＝' }), _jsx(Tag, { "x": x, "y": y + 68, "size": 19, "color": blue, children: r.answer ? '⇄' : '＝' }), _jsx(Tag, { "x": x, "y": y + 100, "size": 20, "strong": true, "color": r.correct ? teal : warm, children: r.correct ? '✓' : '×' })] }), _jsx(Tap, { "x": x, "y": y + 46, "h": 122, "w": dx, "label": (zh ? '轮次 ' : 'Round ') + id, "control": "time", "value": 6 * id / p.rounds! })] });
                    }), _jsx(Label, { "x": w / 2, "y": y + (compact ? 143 : 133), "width": w - 16, "size": 18, "id": "count", "text": (zh ? '这次答对 ' : 'Correct this run ') + a.count + ' / ' + a.k + (a.k > 8 ? (zh ? '\u3000列最近 8 轮' : ' · last 8 shown') : '') }), _jsx(Guide, { "x": 17, "y": rail - (compact ? 111 : 72), "u": w - 17, "v": rail - (compact ? 111 : 72), "color": faint, "dash": false }), compact && _jsx(Label, { "x": w / 2, "y": rail - 82, "width": w - 26, "size": 17, "tone": muted, "text": zh ? '盲答每多一轮，全对的机会减半。' : 'Each round halves the blind chance.' }), _jsx(Label, { "x": w / 2, "y": rail - (compact ? 49 : 40), "width": w - 14, "text": (zh ? '盲答全对 ' : 'Blind perfect run ') +
                            (a.k ? '1/' + 2 ** a.k + (a.k <= 8 ? ' = ' : ' ≈ ') : '') + percent, "tone": blue, "strong": true, "id": "chance" }), _jsx("rect", { "x": 32, "y": rail - 11, "width": (w - 64) * a.blind, "height": 10, "fill": blue, "opacity": .4 }), seq(Math.min(7, a.k)).map(i => {
                        const u = 32 + (w - 64) * 2 ** (-i);
                        return _jsx("path", { "key": i, "d": 'M' + u + ' ' + (rail - 16) + 'v15', "stroke": muted, "strokeWidth": 1.5 });
                    })] }), _jsx(Chance, { "compact": !!compact, "percent": a.blind * 100, "word": percent })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */