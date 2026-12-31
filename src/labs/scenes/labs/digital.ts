// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/digital.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {adder,addWord,bit,modulus,signed} from "../../../core/model/lecture/labs/digital.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Flip,FloatView} from "./c94-sampling.js";
import {amber,Arrow,blue,faint,Guide,ink,MathLine,muted,paper,PlaceOnAxis,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
type Sum = ReturnType<typeof addWord>;
function SignedScale({ a, t, zh, compact }: {
    a: Sum;
    t: number;
    zh: boolean;
    compact: boolean;
}) {
    const { w, h } = space(compact), m = useMark(), hidden = waitingForMark(m), n = a.w, base = 2 ** n;
    const final = !hidden && t >= 3, y = h - 45, step = (w - 54) / (2 * base), X = (v: number) => w / 2 + v * step;
    const start = X(-base / 2), end = X(base / 2 - 1);
    const op = signed(a.a, n) + ' + (' + signed(a.b, n) + ')';
    const signWeight = bit(a.word, n - 1) ? -base / 2 : 0, positive = modulus(a.word, n - 1);
    const carry = (zh ? '进位 ' : 'Carry ') + Number(a.carry);
    const summary = final ? (zh ? '符号溢出 ' : 'Overflow ') + (a.overflow ? (zh ? '有' : 'yes') : (zh ? '无' : 'no')) : '';
    const caption = hidden ? op + (zh ? '，补码读作多少？' : ' as signed?') : t < 1 ? (zh ? '点任意输入位翻转' : 'Tap any input bit') :
        (zh ? '原和 ' : 'Full sum ') + a.exact + (final ? (zh ? '\u3000范围 ' : '\u3000Range ') + (-base / 2) + ' … ' + (base / 2 - 1) : '');
    return _jsxs("g", { children: [t >= 2 && !hidden && _jsx(Label, { "x": w / 2, "y": y - (compact ? 109 : 78), "width": w - 16, "size": 16.5, "tone": a.overflow && final ? warm : teal, "text": carry + (final ? '\u3000·\u3000' + summary : ''), "id": "flags" }), final && _jsx(Label, { "x": w / 2, "y": y - (compact ? 74 : 53), "width": w - 15, "size": 18, "strong": true, "tone": blue, "id": "weights", "text": (zh ? '补码 ' : 'Signed ') + signWeight + ' + ' + positive + ' = ' + a.value }), _jsx(Label, { "x": w / 2, "y": y - (compact ? 39 : 30), "width": w - 16, "size": 18, "text": caption, "id": "read" }), _jsx(Guide, { "x": X(-base), "y": y, "u": X(base), "v": y, "dash": false }), !hidden && _jsx("g", { ...spot('range', (zh ? '可表示范围 ' : 'Range ') + (-base / 2) + ' … ' + (base / 2 - 1)), children: _jsx("path", { "d": 'M' + start + ' ' + (y - 6) + 'v12m0 -6H' + end + 'm0 -6v12', "stroke": teal, "strokeWidth": 3, "fill": "none" }) }), seq(5).map(i => {
                if (n > 16 && compact && (i === 1 || i === 3))
                    return null;
                const v = (i - 2) * base / 2;
                return _jsxs("g", { "key": i, children: [_jsx("circle", { "cx": X(v), "cy": y, "r": 2.6, "fill": muted }), _jsx(Tag, { "x": X(v), "y": y + 29, "size": 16, "color": muted, "anchor": !i ? 'start' : i === 4 ? 'end' : 'middle', children: v })] });
            }), !hidden && t >= 1 && _jsx("circle", { "cx": X(a.exact), "cy": y, "r": 8, "fill": paper, "stroke": a.overflow && final ? warm : muted, "strokeWidth": 2.4, ...spot('exact', String(a.exact)) }), final && a.overflow && _jsx(Arrow, { "x1": X(a.exact), "y1": y - 12, "x2": X(a.value), "y2": y - 12, "color": warm, "width": 2 }), m?.value !== undefined && _jsx("circle", { "cx": X(m.value), "cy": y, "data-mark": "", "r": 14, "stroke": warm, "fill": "none", "strokeDasharray": "4 4", "strokeWidth": 2.4, ...spot('guess', m.describe(m.value)) }), final && _jsx("path", { "data-answer": "", "d": 'M' + X(a.value) + ' ' + (y - 7) + 'l7 7-7 7-7-7Z', "fill": blue, ...spot('signed', String(a.value)) }), _jsx(PlaceOnAxis, { "x": 16, "y": y - 26, "height": 64, "width": w - 32, "zero": w / 2, "unit": step })] });
}
function Word(props: SceneProps) {
    const { p, t, zh, compact, name } = props;
    const { w, h } = space(compact), simple = name === 'complement', a = addWord(p), n = a.w;
    const hidden = waitingForMark(useMark()), steps = adder({ ...p, cin: p.cin ?? 0 });
    const ready = hidden ? 0 : simple ? t >= 2 ? n : 0 : Math.min(n, Math.floor(t));
    const split = n > 16, cols = Math.min(n, 16), dx = Math.min(compact ? 63 : 83, (w - 92) / cols);
    // Read rows from the most significant bit. Carry propagation still starts at bit 0.
    const display = seq(n).reverse();
    const X = (i: number) => w * .54 + ((cols - 1) / 2 - i % cols) * dx;
    const ys = split ? (compact ? [58, 119, 189] : [51, 102, 151]) : compact ? [72, 123, 204] : [57, 99, 160];
    const Y = (j: number, i: number) => ys[j]! + (split ? (i >= 16 ? -1 : 1) * (compact ? 14 : 12) : 0);
    const labels = ['a', 'b', zh ? '和' : 'Sum'], s = steps[ready - 1], carryY = compact ? 162 : 130;
    const showWeights = simple && !hidden && n <= 8;
    const low = (k: 'a' | 'b') => k + ' ' + p[k] + (p[k] === a[k] ? '' : ' → ' + a[k]);
    const lowBits = (zh ? '低 ' + n + ' 位' : 'Low ' + n + ' bits') + '\u3000' + low('a') + '\u3000' + low('b') + '\u3000cin ' + p.cin;
    const carryTitle = (p.a !== a.a || p.b !== a.b) && lowBits.length < 42 ? lowBits :
        (zh ? '取低 ' + n + ' 位，向左进位\u3000初值 ' : 'Low ' + n + ' bits · carry left · initial ') + p.cin;
    const tipY = dx < 28 ? carryY - 9 : carryY, numberY = dx < 28 ? carryY + 13 : carryY + 5.5;
    return _jsxs("g", { children: [showWeights ? _jsxs("g", { children: [_jsx(Label, { "x": 25, "y": 22, "width": 48, "text": zh ? '位权' : 'Weight', "size": 16, "tone": muted }), display.map(i => _jsx(Label, { "x": X(i), "y": 22, "width": dx - 2, "key": i, "size": 17, "text": String((i === n - 1 ? -1 : 1) * 2 ** i), "tone": i === n - 1 ? warm : muted, "strong": i === n - 1 }))] }) : _jsx(Label, { "x": w / 2, "y": 21, "width": w - 14, "size": 16, "tone": muted, "text": simple ? (zh ? n + ' 位补码' : n + '-bit signed') : carryTitle }), !split && _jsx("rect", { "x": X(simple ? n - 1 : Math.max(0, ready - 1)) - dx * .46, "y": ys[0]! - 21, "width": dx * .92, "height": ys[2]! - ys[0]! + 40, "fill": simple ? warm : blue, "fillOpacity": hidden ? 0 : .07, "rx": 4 }), labels.map((k, j) => _jsxs("g", { "key": k, children: [_jsx(Tag, { "x": 24, "y": ys[j]! + 6, "size": 17, "color": muted, children: k }), display.map(i => {
                        const source = j === 0 ? a.a : j === 1 ? a.b : a.word, known = j !== 2 || i < ready;
                        const v = known ? simple || j < 2 ? bit(source, i) : steps[i]!.value : '·';
                        const hot = j === 2 && known && (simple ? i === n - 1 : i === ready - 1);
                        const y = Y(j, i), x = X(i), bw = Math.min(44, dx - 2), bh = split ? 21 : 32;
                        const word = zh ? k + ' 的第 ' + i + ' 位，' + v : k + ' bit ' + i + ' = ' + v;
                        const tone = hot ? simple ? warm : blue : j === 2 ? teal : ink;
                        return _jsxs("g", { "key": i, ...spot(k + i, word), children: [_jsx("rect", { "x": x - bw / 2, "y": y - bh / 2, "width": bw, "height": bh, "rx": 4, "stroke": known ? (hot ? tone : j === 2 ? teal : faint) : faint, "fill": hot ? amber : paper, "strokeWidth": hot ? 2.3 : 1.4, "strokeDasharray": known ? undefined : '3 4' }), _jsx(Tag, { "x": x, "y": y + 6, "size": split ? 16 : 18, "color": known ? tone : muted, "strong": j === 2 || v === 1, children: v }), j < 2 && _jsx(Tap, { "x": x, "y": y, "w": Math.min(dx, 53), "h": split ? 23 : 40, "control": k, "label": word, "value": source + (v ? -1 : 1) * 2 ** i })] });
                    })] })), simple ? _jsxs("g", { children: [!split && _jsx(Guide, { "x": 45, "u": w - 10, "y": carryY, "v": carryY, "color": faint, "dash": false }), _jsx(SignedScale, { "a": a, "t": t, "zh": zh, "compact": !!compact })] }) : _jsxs("g", { children: [steps.slice(0, ready).map((r, i) => {
                        const x = X(i), left = x - dx, carry = !!r.carry;
                        return _jsxs("g", { "key": i, ...spot('carry' + i, (zh ? '传出 ' : 'Carry ') + r.carry), children: [_jsx(Arrow, { "x1": x - dx * .07, "y1": tipY, "x2": Math.max(35, left + dx * .09), "y2": tipY, "color": carry ? warm : muted, "dashed": !carry, "width": carry ? 2.6 : 1.6 }), _jsx(Tag, { "x": x - dx * .48, "y": numberY, "size": 16, "color": carry ? warm : muted, "strong": true, children: r.carry })] });
                    }), _jsx(Tag, { "x": X(0) + dx * .49, "y": numberY, "color": blue, "size": 16, children: p.cin }), s ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h - (compact ? 145 : 109), "width": w - 12, "size": 17, "tone": blue, "strong": true, "id": "active", "text": (zh ? '第 ' + (s.i + 1) + ' 级' : 'Stage ' + (s.i + 1)) + '\u3000' + s.a + ' + ' + s.b + ' + ' + s.cin + ' = ' + s.value + ' + 2 × ' + s.carry }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 107 : 78), "width": w - 10, "size": 17, "id": "result", "text": (zh ? '传出 ' : 'Out ') + s.carry + '\u3000' + (ready === n ?
                                    (zh ? '总值 ' : 'Total ') + (s.sum + s.carry * 2 ** n) : (zh ? '低位已定 ' : 'Low bits ready ') + ready + ' / ' + n) }), _jsx(MathLine, { "x": w / 2, "y": h - (compact ? 69 : 48), "w": w - 20, "h": 32, "size": 17, "math": '(' + s.a + '\\oplus ' + s.b + ')\\oplus ' + s.cin + '=' + s.value }), _jsx(MathLine, { "x": w / 2, "y": h - (compact ? 26 : 17), "w": w - 20, "h": 30, "size": 16, "math": '(' + s.a + '\\land ' + s.b + ')\\lor(' + s.half + '\\land ' + s.cin + ')=' + s.carry })] }) : _jsx(Label, { "x": w / 2, "y": h - 65, "width": w - 14, "text": zh ? '从最右一位开始，圆点表示待定。' : 'Start on the right. Dots are unresolved.', "tone": muted })] })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { complement: Word, ripple: Word, floating: FloatView, latchclock: Flip };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */