// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-reply.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {game} from "../../../core/model/lecture/labs/applied.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
const amount = (x: number) => digits(Math.abs(x) < 1e-13 ? 0 : x, 6);
const pct = (v: number) => digits(100 * v, 8) + '%';
// 单方偏离只能沿一列或一行走。混合策略改用各自改选两种纯策略的条件收益。
export function Payoffs({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = game(p, t);
    const names = a.match ? (zh ? ['正面', '反面'] : ['Heads', 'Tails']) : (zh ? ['合作', '背离'] : ['Cooperate', 'Defect']);
    const who = zh ? ['甲', '乙'] : ['Row', 'Col'], tone = [blue, teal];
    const left = compact ? 90 : 105, step = compact ? 145 : 129, dy = compact ? 68 : 62;
    const X = (i: number) => left + (i + .5) * step, Y = (i: number) => 94 + dy * i;
    const width = step - 26, height = dy - 21;
    const combined = (zh ? '合计 ' : 'Total ') + amount(a.pa + a.pb) + (zh ? ' · 最高 ' : ' · best ') + amount(a.best);
    const ri = 1 - a.x, ci = 1 - a.y, pure = Number.isInteger(ri) && Number.isInteger(ci);
    const side = compact ? 216 : 68, inc = compact ? 28 : 42;
    const balance = (zh ? (a.match ? '均衡时各出正面 ' : '均衡时各自合作 ') : a.match ? 'Equilibrium heads ' : 'Equilibrium cooperation ') + pct(a.eq);
    const mixed = a.match;
    return _jsxs("g", { children: [_jsx(Options, { "x": 8, "y": 21, "w": w - 16, "control": "match", "items": zh ? ['囚徒困境', '猜硬币'] : ['Prisoner’s dilemma', 'Matching pennies'], "selected": p.match! }), names.map((name, i) => _jsxs("g", { "key": i, children: [_jsx(Label, { "x": X(i), "y": 57, "width": step - 4, "tone": teal, "size": 16, "text": who[1] + ' ' + name }), _jsx(Label, { "x": left * .5, "y": Y(i) + 6, "width": left - 4, "tone": blue, "size": 16, "text": who[0] + ' ' + name })] })), a.cells.map((c, i) => {
                const r = i >> 1, b = i % 2, x = X(b), y = Y(r), q = a.probs[i]!, label = names[r] + ' / ' + names[b] + ' · ' + c.join(', ');
                const row = pure && a.phase >= 1 && r !== ri && b === ci;
                const col = pure && a.phase >= 2 && r === ri && b !== ci;
                const edge = q === 1 ? warm : row ? blue : col ? teal : faint;
                return _jsxs("g", { "key": i, ...spot('cell' + i, label + ' · ' + amount(100 * q) + '%'), children: [_jsx("rect", { "x": x - width / 2, "y": y - height / 2, "width": width, "height": height, "rx": 6, "fill": paper }), _jsx("rect", { "x": x - width / 2, "y": y - height / 2, "width": width, "height": height, "rx": 6, "stroke": edge, "strokeWidth": q === 1 ? 2.8 : 1.7, "fill": warm, "fillOpacity": q * .15 }), _jsx(Label, { "x": x, "y": y + 5, "width": width - 6, "text": ",", "tone": muted, "size": 16 }), c.map((v, j) => _jsx(Label, { "x": x + (j ? 1 : -1) * width * .236, "y": y + 5, "width": width * .41, "key": j, "text": String(v), "size": 19, "strong": q === 1 || (j ? col : row), "tone": tone[j]! })), q > 0 && _jsx("path", { "d": 'M' + (x - width / 2 + 6) + ' ' + (y + height / 2 - 5) + 'h' + (width - 12) * q, "stroke": warm, "strokeWidth": 3.6 }), _jsx(Tap, { "x": x, "y": y, "h": height + 5, "w": width + 5, "control": "row", "value": 1 - r, "second": { key: 'col', value: 1 - b }, "label": label })] });
            }), pure && a.phase >= 1 && _jsx(Arrow, { "x1": X(ci) - width * .236, "x2": X(ci) - width * .236, "color": blue, "width": 2.4, "y1": Y(ri) + (ri ? -1 : 1) * (height / 2 + 2), "y2": Y(1 - ri) + (ri ? 1 : -1) * (height / 2 + 2) }), pure && a.phase >= 2 && _jsx(Arrow, { "y1": Y(ri), "y2": Y(ri), "color": teal, "width": 2.4, "x1": X(ci) + (ci ? -1 : 1) * (width / 2 + 2), "x2": X(1 - ci) + (ci ? 1 : -1) * (width / 2 + 2) }), [a.pa, a.pb].map((v, j) => {
                const x = compact ? w * (.25 + j * .5) : 432 + j * 137, room = compact ? 188 : 132;
                const pay = j ? a.moveCol : a.moveRow, k = j ? ci : ri;
                const short = zh ? (a.match ? ['正', '反'] : ['合', '背']) : a.match ? ['H', 'T'] : ['C', 'D'];
                const same = Math.abs(pay[0]! - pay[1]!) < 1e-13;
                const alt = pure ? (zh ? '换' + names[1 - k] + ' 得 ' : 'To ' + names[1 - k] + '  ') + amount(pay[1 - k]!) :
                    same ? short.join(' = ') + ' = ' + amount(pay[0]!) : short.join('/') + ' ' + amount(pay[0]!) + ' / ' + amount(pay[1]!);
                const gain = j ? a.db : a.da;
                const delta = digits(gain < 1e-13 ? 0 : gain, 7);
                const increase = zh ? (delta.length > 5 ? '最多增加 ' : '最多能多拿 ') + delta + ' 分' : 'Max gain ' + delta;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": side, "width": room, "tone": tone[j]!, "size": 17, "strong": true, "id": j ? 'column' : 'row', "text": who[j] + (zh ? '期望 ' : ' avg ') + amount(v) }), !pure && !compact && j < a.phase ? pay.map((score, i) => _jsx(Label, { "key": i, "x": x, "y": side + inc + (i ? 12 : -12), "width": room, "size": 16, "tone": tone[j]!, "text": (a.match ? names[i] : short[i]) + '  ' + amount(score), "id": 'choice' + j + '-' + i })) : _jsx(Label, { "x": x, "y": side + inc, "width": room, "size": 16, "tone": j < a.phase ? tone[j]! : muted, "text": j < a.phase ? alt : (zh ? '保持原选择' : 'Unchanged'), "id": 'choice' + j }), a.phase === 3 && _jsx(Label, { "x": x, "y": side + 2 * inc, "width": room, "size": 16, "strong": true, "tone": gain > 1e-13 ? warm : muted, "text": increase, "id": 'gain' + j })] });
            }), _jsx(Label, { "x": compact ? w / 2 : 181, "y": compact ? 297 : 217, "width": compact ? w - 12 : 342, "text": combined, "size": 17, "tone": ink, "strong": true, "id": "total" }), a.match && _jsxs("g", { children: [_jsx(Label, { "x": compact ? 83 : 184, "y": compact ? 322 : 240, "width": compact ? 158 : 320, "text": (zh ? '双正面 ' : 'HH ') + p.bonus + (zh ? ' 分  ＋' : ' pts  +'), "size": 16, "tone": blue }), _jsx(Tap, { "control": "bonus", "value": Math.min(1e6, p.bonus! + 1), "x": compact ? 83 : 184, "y": compact ? 318 : 236, "w": 147, "h": 32, "label": zh ? '双正面奖金加 1' : 'Increase HH by 1' })] }), a.phase === 3 && _jsxs("g", { children: [_jsx(Label, { "x": compact ? (mixed ? 281 : w / 2) : 496, "y": compact ? 322 : 217, "width": compact ? (mixed ? 232 : w - 15) : 274, "text": balance, "size": 16, "tone": teal, "id": "eq" }), _jsx(Tap, { "control": "row", "value": a.eq, "second": { key: 'col', value: a.eq }, "x": compact ? (mixed ? 281 : w / 2) : 496, "y": compact ? 318 : 213, "w": compact ? 226 : 265, "h": 32, "label": zh ? '两边都改为均衡概率' : 'Use both equilibrium probabilities' })] }), [a.x, a.y].map((v, j) => {
                const l = w * (j * .5 + .063), r = l + w * .374, y = h - 23;
                const label = who[j] + (zh ? names[0] + '概率 ' : ' ' + names[0] + ' ') + pct(v);
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": (l + r) / 2, "y": y - 26, "width": w * .47, "text": label, "tone": tone[j]!, "size": 16 }), _jsx(Guide, { "x": l, "y": y, "u": r, "v": y, "color": muted, "dash": false, "width": 2 }), a.phase === 3 && _jsx(Guide, { "x": l + a.eq * (r - l), "y": y - 8, "u": l + a.eq * (r - l), "v": y + 8, "color": teal, "width": 2.4, "dash": false }), _jsx(Pin, { "x": l + v * (r - l), "y": y, "id": 'weight' + j, "word": label, "color": tone[j]!, "r": 7, "outline": true }), _jsx(Drag, { "cx": l + v * (r - l), "cy": y, "r": 20, "control": j ? 'col' : 'row', "value": u => (u - l) / (r - l), "at": "end" })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */