// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-godel.tsx.
import {substitution} from "../../../core/model/lecture/labs/foundations-logic.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,faint,Guide,ink,MathLine,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
const pairs = (s: string) => s.match(/../g) ?? [];
// 15 和 16 括起同一份数码。把这段对齐，前缀中少掉的符号才一眼可见。
export function Godel({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), a = substitution(p);
    const template = t >= 2, insert = t >= 4, lookup = t >= 6, compare = t >= 8;
    const expr = (p.neg ? '\\neg ' : '') + '\\mathrm{Prov}_T';
    const formula = template ? '\\beta(x)=\\varphi(d(x))=' + expr + '(d(x))' : '\\varphi(x)=' + expr + '(x)';
    const kind = ['β', 'φ', '¬φ'][p.fill!]!;
    const prefix = [pairs(a.beta.slice(0, -2)), pairs(a.chosen.slice(0, -2))];
    const m = Math.max(...prefix.map(r => r.length)), tail = pairs(a.sentence.slice(a.beta.length - 2));
    const cols = m + tail.length, start = compact ? 68 : 115, dx = Math.min(compact ? 31 : 39, (w - start - 9) / cols);
    const X = (j: number) => start + (j + .5) * dx;
    const yc = compact ? 94 : 85, fillY = compact ? 136 : 119;
    const rowY = (i: number) => compact ? 241 + 77 * i : 204 + 53 * i;
    const verdict = a.fixed ? (zh ? '编号相同，句子指向自己' : 'Same code · self-reference') :
        p.fill === 1 ? (zh ? '下排少了 13（d），编号不同' : 'No 13 (d) below · different codes') :
            (zh ? '开头的符号不同，编号不同' : 'The prefixes differ');
    const code = pairs(a.beta);
    return _jsxs("g", { children: [_jsx(Options, { "x": w * .08, "y": 22, "w": w * .84, "control": "neg", "selected": p.neg!, "items": zh ? ['可证', '不可证'] : ['Provable', 'Unprovable'], "at": "keep" }), _jsx(MathLine, { "x": w / 2, "y": compact ? 54 : 49, "w": w - 10, "math": formula, "size": 17, "h": 33 }), !template ? _jsxs("g", { children: [['¬', 'Prov', 'd', 'x'].map((op, i) => {
                        const x = w * (i + .5) / 4, tone = i === 2 ? blue : muted;
                        const word = (zh ? ['否定', '在 T 中可证', '替换后编号', '变量'] : ['Negate', 'T-provable', 'Substitute', 'Variable'])[i]!;
                        return _jsxs("g", { "key": op, ...spot('symbol' + i, word + ' · ' + (11 + i)), children: [_jsx(Tag, { "x": x, "y": h * .35, "color": tone, "size": 22, "strong": true, children: op }), _jsx(Label, { "x": x, "y": h * .45, "width": w / 4 - 5, "size": 16, "text": word, "tone": tone }), _jsx(Arrow, { "x1": x, "y1": h * .50, "x2": x, "y2": h * .61, "color": tone, "width": 2 }), _jsx(Tag, { "x": x, "y": h * .705, "color": tone, "size": 22, "strong": true, children: 11 + i })] });
                    }), _jsx(Label, { "x": w / 2, "y": h * .88, "text": (zh ? '原条件 φ 的编号  ' : 'Code of φ  ') + pairs(a.prefix + '14').join('  '), "width": w - 18, "tone": ink, "size": 19, "id": "property" })] }) : _jsx(_Fragment, { children: [_jsx(Label, { "x": w * .255, "y": yc, "width": w * .43, "text": zh ? '模板 β 的编号' : 'Code of β', "size": 17, "tone": ink }), _jsx("g", { ...spot('beta', 'β · ' + a.beta), children: code.map((s, j) => {
                            const x = w * .68 + (j - (code.length - 1) / 2) * (compact ? 39 : 46);
                            return _jsxs("g", { "key": j, children: [s === '13' && _jsx("rect", { "x": x - 16, "y": yc - 20, "width": 32, "height": 27, "rx": 5, "fill": blue, "fillOpacity": .15 }), _jsx(Tag, { "x": x, "y": yc, "color": s === '13' ? blue : s === '14' ? teal : ink, "size": 19, "strong": true, children: s })] });
                        }) }), _jsx(Options, { "x": 4, "y": fillY, "w": w - 8, "control": "fill", "selected": p.fill!, "items": zh ? ['填 β 的编号', '填 φ 的编号', '填 ¬φ 的编号'] : ['Insert β code', 'Insert φ code', 'Insert ¬φ code'] }), !insert ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h * .55, "width": w - 12, "text": zh ? '多一步 d，编号里多一个 13' : 'The extra d adds 13 before x', "size": 18, "tone": blue, "strong": true }), [0, 1].map(i => {
                                const y = h * (.71 + i * .172);
                                return _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": w * .182, "y": y + 6, "color": muted, "size": 18, children: i ? 'β' : 'φ' }), code.map((v, k) => {
                                            const x = w * .37 + k * 55, q = v === '13' && !i ? '' : v;
                                            return _jsxs("g", { "key": k, ...spot('part' + i + k, q || '—'), children: [_jsx("rect", { "x": x - 20, "y": y - 16, "width": 40, "height": 32, "rx": 6, "stroke": v === '13' ? blue : faint, "strokeDasharray": q ? undefined : '4 4', "strokeWidth": 2, "fill": paper }), _jsx(Tag, { "x": x, "y": y + 6, "color": v === '13' ? blue : v === '14' ? teal : ink, "size": 18, "strong": true, children: q })] });
                                        })] });
                            })] }) : _jsx(_Fragment, { children: [_jsx(Label, { "x": w / 2, "y": compact ? 176 : 149, "width": w - 14, "text": (zh ? 'n = ' : 'n=') + a.chosen +
                                    (zh ? '   ·   每位前加 2，首尾加 15 和 16' : ' · 15, put 2 before each digit, 16'), "tone": teal, "id": "input", "size": 17, "strong": true }), [a.sentence, a.reference].map((s, i) => {
                                if (i && !lookup)
                                    return null;
                                const y = rowY(i), name = i ? kind : 'β';
                                return _jsxs("g", { "key": i, ...spot('row' + i, (i ? 'd(n)' : 'β(n)') + ' · ' + name + ' · ' + s), children: [_jsx(Label, { "x": start + (w - start) / 2, "y": y - (compact ? 25 : 20), "width": w - start - 12, "text": i ? (zh ? '按 n 找到 ' : 'Look up n → ') + name + (zh ? '，再填 n' : ' and fill with n') :
                                                (zh ? '把 β 里的 x（14）换成 n' : 'Replace x (14) in β with n'), "size": 15, "tone": muted }), _jsx(MathLine, { "x": start / 2, "y": y, "h": 28, "w": start - 4, "math": i ? 'd(n)' : '\\ulcorner\\beta(\\bar n)\\urcorner', "size": 16 }), _jsx("rect", { "x": start + dx * m + 1, "y": y - 13, "width": dx * tail.length - 2, "height": 26, "rx": 5, "fill": teal, "fillOpacity": .12 }), seq(cols).map(j => {
                                            const front = j < m, v = front ? prefix[i]![j] : tail[j - m], x = X(j);
                                            const diff = front && compare && prefix[0]![j] !== prefix[1]![j];
                                            const tone = diff ? warm : front ? (v === '13' ? blue : ink) : teal;
                                            return _jsxs("g", { "key": j, children: [diff && _jsx("rect", { "x": x - dx / 2 + 1, "width": dx - 2, "y": y - 13, "height": 26, "rx": 4, "stroke": warm, "fill": "none", "strokeWidth": 1.8, "strokeDasharray": v ? undefined : '3 3' }), _jsx(Tag, { "x": x, "y": y + 5.7, "size": 16, "color": tone, "strong": diff || v === '13', children: v ?? '' })] });
                                        })] });
                            }), compare && _jsx(_Fragment, { children: [_jsx(Guide, { "x": start + m * dx + 3, "y": rowY(1) + 18, "u": start + cols * dx - 3, "v": rowY(1) + 18, "color": teal, "dash": false, "width": 2 }), _jsx(Label, { "x": w / 2, "y": h - 14, "width": w - 15, "text": verdict, "size": 18, "strong": true, "tone": a.fixed ? teal : warm, "id": "same" })] })] })] })] });
}
