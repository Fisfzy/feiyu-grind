// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/engineering-training.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {adaptStep,toolLoop,trainingText} from "../../../core/model/lecture/labs/engineering-training.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,faint,Guide,ink,MathLine,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
function Requests({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = toolLoop(p, t), l = w * .125, r = w * .875;
    const spacing = compact ? 44 : 34, Y = (i: number) => (compact ? 116 : 96) + spacing * i;
    const words = [zh ? '问总件数' : 'How many items?', (zh ? '请求 ' : 'Request ') + p.packs + ' × ' + p.units,
        zh ? '没收到值' : 'No value', (zh ? '返回 ' : 'Returned ') + a.result, (zh ? '回答 ' : 'Answer ') + a.result,
        zh ? '停止，说明没有结果' : 'Stop · no result'];
    return _jsxs("g", { children: [[l, r].map((x, j) => _jsxs("g", { "key": x, children: [_jsx(Label, { "x": x, "y": 64, "width": w * .23, "text": j ? zh ? '工具' : 'Tool' : 'Agent', "tone": j ? teal : blue, "size": 18, "strong": true }), _jsx(Guide, { "x": x, "y": 75, "u": x, "v": Y(5) + 10, "color": faint })] })), _jsx(Label, { "x": w / 2, "y": 64, "width": w * .52, "size": 16, "id": "budget", "text": (zh ? '请求上限 ' : 'Budget ') + p.budget + (zh ? '\u3000起初失败 ' : ' · fail ') + p.fail }), a.list.map((k, i) => {
                const y = Y(i), reply = k === 2 || k === 3, local = k === 0 || k >= 4, color = k === 2 || k === 5 ? warm : k === 3 || k === 4 ? teal : blue;
                const label = words[k]!, last = i === a.list.length - 1, x = local ? w * .475 : w / 2;
                return _jsxs("g", { "key": i, ...spot('step' + i, label), children: [i > 0 && _jsx(Guide, { "x": reply ? r : l, "y": Y(i - 1) + 4, "u": reply ? r : l, "v": y, "color": reply ? teal : blue, "width": 2.2, "dash": false }), local ? _jsx(Guide, { "x": l, "y": y, "u": w * .23, "v": y, "color": color, "dash": false }) : _jsx(Arrow, { "x1": reply ? r : l, "x2": reply ? l + 5 : r - 5, "y1": y, "y2": y, "dashed": k === 2, "color": color, "width": 2.3 }), _jsx("circle", { "cx": reply ? r : l, "cy": y, "r": last ? 6 : 4, "fill": color }), _jsx("rect", { "x": x - w * .268, "y": y - 14, "width": w * .536, "height": 28, "fill": paper, "rx": 5, "stroke": last ? color : 'none', "strokeWidth": 1.7 }), _jsx(Label, { "x": x, "y": y + 6, "text": label, "width": w * .52, "tone": color, "size": 17, "strong": last }), _jsx(Tap, { "x": w / 2, "y": y, "w": w - 16, "h": spacing - 1, "label": label, "control": "time", "value": i })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 15, "width": w - 16, "size": 16, "tone": muted, "text": zh ? '结果只回到本次对话，权重不动' : 'Reply only · weights stay fixed' })] });
}
function Update({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = adaptStep(p, t), gradient = a.stage === 1, cells = gradient ? a.g : a.matrix;
    const from = p.from!, to = p.to!, token = 'ABCD', input = token[from]!, next = token[to]!;
    const side = w * .817, cw = w * .138, rh = compact ? 44 : 32, X = (j: number) => w * .065 + (j + .5) * cw, Y = (j: number) => (compact ? 157 : 135) + j * rh;
    const header = compact ? 116 : 100, first = compact ? 184 : 156, dy = compact ? 39 : 29, left = w * .702, span = w * .277;
    const src = compact ? 62 : 55, columns = seq(4);
    // Identical nonzero columns of the fixed projection receive the very same update.
    const twins = a.low ? columns.slice(0, -1).filter(j => a.A.some(row => row[j]) && a.A.every(row => row[j] === row[j + 1])) : [];
    const pairs = twins.map(j => token[j]! + '↔' + token[j + 1]).join('\u3000');
    const what = gradient ? zh ? '梯度' : 'Gradient' : zh ? '权重' : 'Weights';
    const heading = what + (zh ? '\u3000列为前词，行为后词' : ' · in →, next ↓');
    const rule = twins.length ? (zh ? '联动 ' : 'Tied ') + pairs : (zh ? '逐列更新' : 'Independent');
    const old = adaptStep(p, 0).prob;
    return _jsxs("g", { children: [trainingText.map((k, i) => {
                const d = w * .126, x = w * .34 + (i - 2) * d, on = !!i && a.mask[i - 1];
                return _jsxs("g", { "key": i, children: [i > 0 && _jsx(Arrow, { "x1": x - d + 12, "x2": x - 13, "y1": src, "y2": src, "color": on ? blue : faint, "width": 2, "dashed": !on }), _jsx(Tag, { "x": x, "y": src + 6, "size": 18, "color": on ? blue : muted, "strong": !!on, children: token[k] }), on && _jsx(Guide, { "x": x - 8, "u": x + 8, "y": src + 11, "v": src + 11, "color": blue, "width": 2, "dash": false })] });
            }), _jsx(Label, { "x": side, "y": src + 6, "width": w * .35, "text": (zh ? '计入 ' : 'Loss on ') + a.count + ' / 4', "tone": blue, "size": 16, "id": "mask" }), _jsx(Label, { "x": w * .327, "y": compact ? 96 : 83, "width": w * .62, "text": heading, "tone": muted, "size": 16 }), _jsx(Label, { "x": side, "y": compact ? 95 : 84, "width": w * .35, "text": (zh ? '可调 ' : 'Trainable ') + a.params, "size": 16, "id": "params" }), _jsx(MathLine, { "x": side, "y": compact ? 119 : 104, "w": w * .34, "h": 30, "size": 16, "math": a.low ? 'W_0+BA,\\ r=' + p.rank : 'W' }), _jsx(Label, { "x": side, "y": compact ? 153 : 133, "width": w * .344, "text": zh ? input + ' 之后' : 'After ' + input, "size": 16, "tone": blue, "strong": true }), !gradient && twins.map(j => _jsxs("g", { "key": j, ...spot('tie' + j, token.slice(j, j + 2)), children: [_jsx("path", { "d": 'M' + X(j) + ' ' + (header + 14) + 'v4H' + X(j + 1) + 'v-4', "stroke": teal, "fill": "none", "strokeWidth": 2.2 }), a.stage >= 2 && _jsx("rect", { "x": X(j) - cw / 2, "y": Y(0) - rh / 2, "height": 4 * rh, "width": 2 * cw, "fill": teal, "fillOpacity": .055, "rx": 4, "stroke": teal, "strokeWidth": 1.4 })] })), columns.map(j => _jsx(Tag, { "key": j, "x": X(j), "y": header + 7, "color": j === from ? blue : muted, "size": 16, "strong": j === from, children: token[j] })), cells.map((row, i) => _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": w * .031, "y": Y(i) + 6, "color": i === to ? blue : muted, "size": 16, "strong": i === to, children: token[i] }), row.map((v, j) => {
                        const on = from === j && to === i, tone = v < 0 ? warm : teal, label = token[j] + ' → ' + token[i] + '\u3000' + digits(v, 5);
                        const raw = digits(v, compact ? 4 : 5), value = compact && raw.length > 5 ? raw.replace(/^(-?)0\./, '$1.') : raw;
                        return _jsxs("g", { "key": j, ...spot('w' + j + i, label), children: [_jsx("rect", { "x": X(j) - cw / 2 + 2, "y": Y(i) - rh / 2 + 2, "width": cw - 4, "height": rh - 4, "rx": 4, "stroke": on ? blue : faint, "strokeWidth": on ? 2.6 : 1, "fill": on ? blue : tone, "fillOpacity": on ? .16 : v ? .09 : 0 }), _jsx(Label, { "x": X(j), "y": Y(i) + 5, "width": cw - 7, "text": value, "tone": on ? blue : v ? tone : muted, "strong": on, "size": 16 }), _jsx(Tap, { "x": X(j), "y": Y(i), "w": cw, "h": rh, "label": label, "control": "from", "value": j, "second": { key: 'to', value: i }, "at": "keep" })] });
                    })] })), a.distribution[from]!.map((prob, i) => {
                const y = first + dy * i, on = i === to, word = input + ' → ' + token[i] + '\u3000' + digits(100 * prob, 5) + '%';
                return _jsxs("g", { "key": i, ...spot('chance' + i, word), children: [_jsx(Tag, { "x": left - 15, "y": y + 6, "color": on ? blue : muted, "size": 16, "strong": on, children: token[i] }), _jsx("rect", { "x": left, "y": y - 8, "width": span, "height": 16, "fill": faint, "fillOpacity": .55 }), _jsx("rect", { "x": left, "y": y - 8, "width": span * prob, "height": 16, "fill": on ? blue : teal, "fillOpacity": on ? .88 : .46 }), _jsx(Tap, { "x": left + span / 2 - 10, "y": y, "w": span + 28, "h": dy, "label": word, "control": "to", "value": i, "at": "keep" })] });
            }), _jsx(Guide, { "x": left + old * span, "u": left + old * span, "y": first - 15, "v": first + 3 * dy + 13, "color": ink, "width": 1.6 }), _jsx(Label, { "x": w * .32, "y": h - 45, "width": w * .59, "text": rule, "size": 17, "tone": twins.length ? teal : muted, "id": "sharing", "strong": !!twins.length }), _jsx(Label, { "x": side, "y": h - 45, "width": w * .35, "text": zh ? '虚线 25%' : 'Dash · 25%', "tone": muted, "size": 16 }), _jsx(Label, { "x": w / 2, "y": h - 13, "width": w - 12, "size": 19, "tone": blue, "strong": true, "id": "prob", "text": input + ' → ' + next + '\u3000' + (zh ? '概率 ' : 'Probability ') + digits(old * 100) + '% → ' + digits(a.prob * 100, 6) + '%' })] });
}
export function Adapt(props: SceneProps) {
    const { p, zh, compact } = props, { w } = space(compact);
    return _jsxs("g", { children: [_jsx(Options, { "x": 4, "y": 24, "w": w - 8, "control": "mode", "selected": p.mode!, "items": zh ? ['预训练', '回答微调', 'LoRA', '工具循环'] : ['Pretrain', 'Reply SFT', 'LoRA', 'Tools'] }), p.mode === 3 ? _jsx(Requests, { ...props }) : _jsx(Update, { ...props })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */