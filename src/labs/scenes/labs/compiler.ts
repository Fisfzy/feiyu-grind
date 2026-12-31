// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/compiler.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { type Branch,parseFilm,syntax } from "../../../core/model/lecture/labs/compiler.js";
import type { ComponentType } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap,line,navy,Pointer } from "./c01-ink.js";
import { Garbage,Optimize } from "./c01-storage.js";
import { Capture,Variance } from "./c01-typing.js";
import { blue,Guide,MathLine,muted,type SceneProps,spot,teal } from "./paper.js";
import { space } from "./plot-paper.js";
import { Label,mix,Options,ramp,Tap } from "./step-paper.js";
/** 横坐标只由 token 编号确定。加括号后重新走模型给出的树，运算符和它的节点仍然对齐。 */
function Parse({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { i, f } = parseFilm.at(p, t), a = syntax(p);
    const n = a.tokens.length, pitch = Math.min(92, (w - 14) / n), X = (j: number) => w / 2 + (j + .5 - n / 2) * pitch;
    const root = a.tree, first = root.left?.left ? root.left : root.right!, prior = first.id < root.id;
    const y = compact ? 65 : 53, top = compact ? 135 : 107, mid = compact ? 197 : 155, base = compact ? 249 : 200;
    const Y = (b: Branch) => b === root ? top : b === first ? mid : base;
    const classify = (b: Branch) => b === root ? (zh ? '最后算 ' : 'Last ') : b === first ? (zh ? '先算 ' : 'First ') : '';
    const literal = p.a!, grow = literal < 1000;
    const next = grow ? literal * 10 + (literal ? 0 : 1) : Math.floor(literal / 10);
    const edit = (zh ? '改第一个数 ' : 'First numeral ') + literal + ' → ' + next;
    const rootLabel = (zh ? '树根 ' : 'Root ') + root.label + (zh ? '  ·  最后算' : '  ·  last');
    const labels = zh ? ['变量', '运算', '数字', '括号'] : ['Name', 'Op', 'Num', 'Group'];
    function token(v: string, j: number) {
        const op = ['+', '−', '×'].indexOf(v), control = j > (p.parens ? 2 : 1) ? 'rightop' : 'leftop';
        const paren = v === '(' || v === ')', k = op >= 0 ? 1 : v === 'x' ? 0 : paren ? 3 : 2;
        const label = 'token ' + (j + 1) + ' · ' + v;
        const below = first.id - 1 <= j && j <= first.id + 1;
        const on = i >= 2 && op >= 0;
        const kind = on ? j === root.id ? 'solid' : 'gold' : paren ? 'ghost' : op >= 0 ? 'tint' : 'plain';
        return _jsxs("g", { "key": j, children: [_jsx(Keycap, { "x": X(j), "y": y, "w": pitch - 4, "h": 31, "value": v, "tone": blue, "size": 18, "kind": kind, "id": 'token' + j, "word": label }), op >= 0 && _jsx(Tap, { "x": X(j), "y": y, "w": pitch, "h": 40, "at": "keep", "label": (zh ? '换操作符 ' : 'Change operator ') + v, "control": control, "value": (op + 1) % 3 }), i === 1 && j === (p.parens ? 3 : 2) && _jsx(Tap, { "x": X(j), "y": y, "w": pitch, "h": 40, "label": edit, "control": "a", "value": next, "at": "keep" }), i === 1 && _jsxs("g", { children: [_jsx(Guide, { "x": X(j), "y": y + 18, "u": X(j), "v": y + 42, "color": line }), _jsx(Label, { "x": X(j), "y": y + 62, "width": pitch - 3, "text": labels[k]!, "size": 16, "tone": op >= 0 ? blue : muted })] }), i >= 2 && below && _jsx(Guide, { "x": X(j) - pitch * .49, "y": y + 20, "u": X(j) + pitch * .49, "v": y + 20, "width": 3, "color": teal, "dash": false })] });
    }
    function numeral() {
        const digits = String(literal), y0 = h * .536, x = w / 2 - 70;
        const start = x - (digits.length - 1) * 18;
        const width = digits.length * 36 + 6;
        return _jsxs("g", { ...spot('numeral', digits + ' → 1 token'), children: [[...digits].map((d, k) => _jsx(Keycap, { "key": k, "x": start + 36 * k, "y": y0, "w": 32, "h": 30, "value": d, "size": 18, "kind": "tint" })), _jsx("path", { "d": `M${x - width * .5} ${y0 + 18}v6h${width}v-6`, "fill": "none", "stroke": blue, "strokeWidth": 2 }), _jsx(Pointer, { "x": x + width * .5 + 6, "y": y0, "u": w / 2 + 36, "v": y0, "tone": blue, "head": 7 }), _jsx(Keycap, { "x": w / 2 + 97, "y": y0, "w": 106, "h": 34, "value": literal, "tone": blue, "kind": "solid", "size": 19 }), _jsx(Label, { "x": x, "y": y0 + 43, "width": 145, "text": digits.length + (zh ? ' 位数字' : digits.length === 1 ? ' digit' : ' digits'), "tone": muted, "size": 16 }), _jsx(Label, { "x": w / 2 + 97, "y": y0 + 43, "width": 145, "text": zh ? '1 个 token' : '1 token', "tone": blue, "size": 16, "strong": true })] });
    }
    function tree(q: Branch) {
        const x = X(q.id), y = Y(q), inner = q === first, op = !!q.left;
        const label = classify(q) + q.label;
        const fill = inner ? 'gold' : op ? 'solid' : q.label === 'x' ? 'tint' : 'plain';
        const stage = inner ? 3 : 4;
        return _jsxs("g", { "key": q.id, children: [[q.left, q.right].map(child => {
                    if (!child)
                        return null;
                    const u = X(child.id), v = Y(child);
                    return _jsxs("g", { "key": child.id, children: [_jsx(Guide, { "x": x, "y": y, "u": u, "v": v, "color": child === first ? blue : inner ? teal : muted, "width": child === first ? 3.5 : 2, "dash": false }), i === stage - 1 && f > 0 && _jsx("circle", { "cx": mix(u, x, ramp(f)), "cy": mix(v, y, ramp(f)), "r": 5, "fill": inner ? teal : blue }), tree(child)] });
                }), _jsx(Keycap, { "x": x, "y": y, "round": !op, "w": Math.min(pitch - 4, op ? 42 : 63), "h": op ? 35 : 30, "value": q.label, "tone": op ? blue : navy, "kind": fill, "size": 18, "id": 'branch' + q.id, "word": label }), op && _jsx(Tap, { "x": x, "y": y, "w": 46, "h": 40, "label": label, "control": "time", "value": stage })] });
    }
    function instruction(k: number) {
        const q = a.code[k]!, done = i >= 3 + k, b = k ? root : first, tone = k ? blue : teal;
        const y = h - (compact ? 100 : 77) + k * (compact ? 43 : 31);
        const label = (k ? zh ? '最后算 ' : 'Last ' : zh ? '先算 ' : 'First ') + b.label;
        const v = String(a.code[0]!.result), val = prior ? v + ' ' + b.label + ' ' + p.b : p.x + ' ' + b.label + ' ' + v;
        const result = k && val.length + String(q.result).length < 18 ? val + ' = ' + q.result : '= ' + q.result;
        return _jsxs("g", { "key": k, ...spot(q.name, done ? q.line + ' = ' + q.result : label), children: [_jsx(Keycap, { "x": w * .069, "y": y, "round": true, "w": 26, "h": 26, "size": 16, "value": k + 1, "kind": k ? 'solid' : 'gold', "tone": blue }), _jsx(Label, { "x": w * .332, "y": y + 6, "width": w * .445, "size": 18, "text": done ? q.line : label, "tone": tone, "strong": true }), done && _jsx(Label, { "x": w * .78, "y": y + 6, "width": w * .421, "size": 18, "text": result, "tone": navy, "strong": true, "id": 'result' + k }), _jsx(Tap, { "x": w / 2, "y": y, "w": w - 6, "h": compact ? 38 : 30, "control": "time", "value": 3 + k, "label": label })] });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .146, "y": 20, "text": 'x = ' + p.x, "width": w * .282, "size": 18, "strong": true, "tone": navy, "id": "x" }), _jsx(Label, { "x": w * .856, "y": 20, "text": i ? n + (zh ? ' 个 token' : ' tokens') : (zh ? '原式' : 'Source'), "width": w * .28, "size": 17, "strong": true, "tone": blue, "id": "count" }), !i && _jsx(MathLine, { "x": w / 2, "y": h * .41, "w": w - 10, "size": 26, "math": a.source.replaceAll('×', '\\times ').replaceAll('−', '-') }), i >= 1 && _jsx("g", { ...spot('expression', a.source), children: a.tokens.map(token) }), !i && _jsx(Label, { "x": w / 2, "y": h * .708, "width": w - 12, "text": zh ? '哪两个量应该先结合？' : 'Which operands group first?', "size": 18, "tone": navy, "strong": true }), i === 1 && numeral(), i === 1 && _jsxs("g", { children: [_jsx(Keycap, { "x": w / 2, "y": h * .83 - 4, "w": w * .80, "h": 35, "value": edit, "tone": blue, "size": 17, "kind": "tint", "id": "edit" }), _jsx(Tap, { "x": w / 2, "y": h * .83 - 4, "w": w * .80, "h": 38, "label": edit, "control": "a", "value": next, "at": "keep" })] }), i >= 2 && _jsxs("g", { children: [[first, root].map(b => _jsx(Pointer, { "key": b.id, "x": X(b.id), "y": y + 20, "u": X(b.id), "v": Y(b) - 19, "tone": b === first ? teal : blue, "dash": true, "width": 1.8, "head": 5 })), tree(root), _jsx(Label, { "x": w * .5, "y": 20, "width": w * .404, "text": rootLabel, "size": 17, "tone": blue, "strong": true, "id": "root" }), [0, 1].map(instruction)] }), _jsx(Options, { "x": 6, "y": h - 15, "w": w - 12, "items": zh ? ['按优先级', '先算左边括号'] : ['Precedence', 'Group left pair'], "control": "parens", "selected": p.parens! })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    capture: Capture, variance: Variance, parsing: Parse, optimize: Optimize, garbage: Garbage,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */