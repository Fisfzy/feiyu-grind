// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/logic.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { clamp,tex } from "../../../core/model/lecture/labs/lab-kit.js";
import { connectives,infer,premiseCheck,truth } from "../../../core/model/lecture/labs/logic.js";
import type { ComponentType } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import type { SceneProps } from "./paper.js";
import { blue,Drag,faint,Guide,ink,MathLine,muted,Pin,spot,Tag,teal,warm } from "./paper.js";
function RulePicker({ w, labels, keyName, value, label }: {
    w: number;
    labels: string[];
    keyName: string;
    value: number;
    label: string;
}) {
    const x = (n: number) => w * (n + .5) / 4;
    return _jsxs("g", { children: [_jsx(Guide, { "x": x(0), "y": 51, "u": x(3), "v": 51, "color": muted, "dash": false }), labels.map((v, i) => _jsxs("g", { "key": i, ...spot('option' + i, v), children: [_jsx(Tag, { "x": x(i), "y": 28, "size": w === 400 ? 16 : 18, "strong": value === i, "color": value === i ? blue : muted, children: v }), _jsx("circle", { "cx": x(i), "cy": 51, "r": 3, "fill": muted })] })), _jsx(Pin, { "id": keyName, "word": label + ' · ' + labels[value], "x": x(value), "y": 51, "r": 8, "color": blue }), _jsx(Drag, { "cx": x(value), "cy": 51, "control": keyName, "at": "end", "value": v => 4 * v / w - .5, "label": label })] });
}
function TruthTable({ p, t, compact, zh }: SceneProps) {
    const a = connectives(p, t), w = compact ? 400 : 640, h = compact ? 400 : 320;
    const X = (j: number) => [.18, .38, .62, .85][j]! * w;
    const Y = (i: number) => (compact ? 126 : 102) + (compact ? 54 : 42) * i;
    const names = zh ? ['有图', '有字', '或', p.right ? '并且' : '异或'] : ['Picture', 'Text', 'OR', p.right ? 'AND' : 'XOR'];
    const f = p.right ? tex `A\land B` : tex `A\oplus B`;
    const left = zh ? '「或」' : 'OR', right = names[3]!, row = a.row;
    const summary = zh ? (row.different ? `${left}为真，「${right}」为假` : `这一行两列都为${truth(row.left, zh)}`)
        : `${left} is ${truth(row.left, zh)}, ${right} is ${truth(row.right, zh)}`;
    return _jsxs("g", { children: [names.map((label, i) => _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": X(i), "y": 27, "size": compact ? 17 : 19, "strong": true, "color": i < 2 ? muted : i === 2 ? blue : teal, children: label }), _jsx(MathLine, { "x": X(i), "y": compact ? 68 : 54, "h": 32, "w": compact ? 76 : 120, "size": 17, "math": ['A', 'B', tex `A\lor B`, f][i]! })] })), _jsx(Guide, { "x": w * .5, "y": 14, "u": w * .5, "v": Y(3) + 16, "color": faint, "dash": false }), a.rows.map((r, i) => {
                const seen = i <= a.now, live = i === a.now, alert = seen && r.different;
                const label = names.map((n, j) => n + ' ' + truth([r.a, r.b, r.left, r.right][j]!, zh));
                return _jsxs("g", { "key": i, ...spot('case' + i, label.slice(0, seen ? 4 : 2).join(' · ')), children: [_jsx(Guide, { "x": w * .09, "y": Y(i) - 24, "u": w * .96, "v": Y(i) - 24, "color": faint, "dash": false }), live && _jsx("rect", { "x": w * .084, "width": w * .88, "y": Y(i) - 21, "height": 36, "rx": 6, "fill": blue, "opacity": .08 }), alert && _jsx("rect", { "x": w * .535, "width": w * .423, "y": Y(i) - 21, "height": 36, "rx": 6, "fill": "none", "stroke": warm, "strokeWidth": 2, "strokeDasharray": "5 4" }), [r.a, r.b, r.left, r.right].map((v, j) => _jsx(Tag, { "key": j, "x": X(j), "y": Y(i) + 4, "color": j === 2 ? blue : j === 3 ? teal : seen ? ink : muted, "size": 19, "strong": live, children: j < 2 || seen ? truth(v, zh) : '·' }))] });
            }), _jsx(Pin, { "x": 24, "y": Y(a.now) - 4, "id": "activeRow", "word": summary, "r": 7 }), _jsx(Drag, { "cx": 24, "cy": Y(a.now) - 4, "control": "time", "label": zh ? '要看的行' : 'Selected row', "value": (_, y) => clamp(Math.round((y + 4 - Y(0)) / (Y(1) - Y(0))), 0, 3) * 1.25 }), _jsx(Tag, { "x": w / 2, "y": h - (compact ? 53 : 43), "size": compact ? 18 : 20, "strong": true, "color": row.different ? warm : ink, children: summary }), _jsx(Tag, { "x": w / 2, "y": h - 12, "size": 16, "color": muted, "id": "mismatch", "word": zh ? `结果不同的有 ${a.diff} 行` : `${a.diff} differing rows`, children: zh ? (a.diff ? `看过的 ${a.now + 1} 行里，有 ${a.diff} 行不同` : (!row.a && !row.b ? '图和字都没有' : '只有一样，两种要求都满足')) : `Differences so far\u3000${a.diff}` })] });
}
function Premises({ p, t, zh, compact }: SceneProps) {
    const a = premiseCheck(p, t), w = compact ? 400 : 640, h = compact ? 400 : 320;
    const opts = zh ? ['都保留', '去掉 1', '去掉 2', '去掉 3'] : ['Keep all', 'Drop 1', 'Drop 2', 'Drop 3'];
    const labels = zh ? ['有票', '能入场', '能领册'] : ['Ticket', 'Entry', 'Guide'];
    const X = (k: number) => w * (.24 + .094 * k), Y = (j: number) => (compact ? 185 : 151) + (compact ? 46 : 34) * j;
    const removed = a.missing, active = a.stage;
    return _jsxs("g", { children: [_jsx(RulePicker, { "w": w, "value": removed, "labels": opts, "keyName": "remove", "label": zh ? '拿掉哪条前提' : 'Which premise to drop' }), ['A', tex `A\to B`, tex `B\to C`].map((s, j) => {
                const x = (j + .5) * w / 3, skip = removed === j + 1, taken = active > j && !skip, y = compact ? 101 : 89;
                return _jsxs("g", { "key": s, ...spot('premise' + j, (skip ? zh ? '拿掉 ' : 'Dropped ' : '') + (j ? labels[j - 1] + ' → ' + labels[j] : labels[0]!)), children: [_jsx(Tag, { "x": x - (compact ? 48 : 67), "y": y + 5, "color": taken ? blue : muted, "size": 16, children: j + 1 }), _jsx("g", { "opacity": skip ? .54 : 1, children: _jsx(MathLine, { "x": x + 5, "y": y, "w": 90, "h": 34, "size": 18, "math": s }) }), skip ? _jsx(Guide, { "x": x - 30, "y": y + 11, "u": x + 39, "v": y - 12, "color": warm, "dash": false, "width": 2.5 }) : _jsx(Guide, { "x": x - 31, "y": y + 20, "u": x + 40, "v": y + 20, "color": taken ? blue : faint, "dash": !taken, "width": 2.4 })] });
            }), labels.map((s, j) => _jsxs(Tag, { "key": s, "x": 6, "anchor": "start", "y": Y(j) + 5, "size": compact ? 16 : 18, "strong": true, children: ['ABC'[j], s] })), a.rows.map(({ a: A, b, c, ok, counter }, i) => {
                const title = labels.map((s, j) => s + ' ' + truth([A, b, c][j]!, zh)).join(' · ');
                const alert = counter && active === 3, mark = alert ? warm : teal;
                return _jsxs("g", { "key": i, ...spot('possibility' + i, title + ' · ' + (ok ? zh ? '仍可能' : 'possible' : zh ? '排除' : 'excluded')), children: [ok && _jsx("rect", { "x": X(i) - w * .038, "y": Y(0) - 22, "width": w * .076, "height": Y(2) - Y(0) + 44, "rx": 6, "fill": mark, "fillOpacity": .06, "stroke": mark, "strokeWidth": alert ? 2 : 1.2, "strokeDasharray": alert ? '5 4' : undefined }), [A, b, c].map((v, j) => _jsx(Tag, { "key": j, "x": X(i), "y": Y(j) + 6, "strong": ok && j === 2, "size": 17, "color": ok ? (j === 2 ? mark : ink) : muted, children: ok ? truth(v, zh) : '·' }))] });
            }), _jsx(Tag, { "x": w / 2, "y": h - (compact ? 53 : 47), "size": 17, "color": muted, "id": "rows", "word": zh ? `还剩 ${a.remaining} 种可能` : `${a.remaining} still possible`, children: zh ? `能领册 ${a.for} 种\u3000不能领册 ${a.against} 种` : `Guide possible in ${a.for}\u3000Unavailable in ${a.against}` }), _jsx(Tag, { "x": w / 2, "y": h - 13, "size": compact ? 18 : 20, "color": active < 3 ? ink : a.forced ? teal : warm, "strong": true, children: active < 3 ? zh ? `还剩 ${a.remaining} 种可能` : `${a.remaining} cases remain` : a.forced ?
                    zh ? '剩下的情况都能领册' : 'A guide is guaranteed' : zh ? '两种结果都有可能' : 'Both outcomes remain possible' })] });
}
function Inference({ p, t, zh, compact }: SceneProps) {
    const a = infer(p, t), w = compact ? 400 : 640, h = compact ? 400 : 320;
    const options = zh ? ['下雨', '路没湿', '路湿', '没下雨'] : ['Rain', 'Dry road', 'Wet road', 'No rain'];
    const labels = zh ? ['路湿', '没下雨', '下雨', '路没湿'] : ['Wet road', 'No rain', 'Rain', 'Dry road'];
    const Y = (n: number) => (compact ? 178 : 147) + n * (compact ? 39 : 30);
    const second = options[a.form]!, target = labels[a.form]!;
    const ask = zh ? `已知${second}，就能推出${target}吗？` : `Given “${second}”, must “${target}” follow?`;
    const verdict = a.valid === undefined ?
        (zh ? `剩 ${a.possible.length} 种可能` : `${a.possible.length} cases remain`) :
        a.valid ? (zh ? '所有留下的情况都符合结论' : 'The conclusion holds in every case left') :
            zh ? '没下雨，路也可能湿' : 'A wet road is possible without rain';
    const read = (n: number, v: boolean) => n === 0 ? (v ? options[0] : options[3]) : (v ? options[2] : options[1]);
    return _jsxs("g", { children: [_jsx(RulePicker, { "w": w, "value": a.form, "labels": options, "keyName": "form", "label": zh ? '第 2 条前提' : 'Second premise' }), _jsx(Tag, { "x": w / 2, "y": compact ? 95 : 86, "color": a.stage === 1 ? blue : muted, "size": 17, "id": "rule", "word": "A \u2192 B", children: zh ? '假定下雨路就湿' : 'Suppose rain guarantees a wet road' }), _jsx(Tag, { "x": w / 2, "y": compact ? 131 : 114, "size": compact ? 17 : 19, "strong": true, "id": "conclusion", "word": ask, children: ask }), a.cases.map(({ a: A, b, rule, live, counter }, i) => {
                const y = Y(i), inked = counter ? warm : live ? ink : muted;
                const status = live ? (a.stage !== 3 ? zh ? '保留' : 'Keep' : counter ? zh ? '反例' : 'Counterexample' : zh ? '符合结论' : 'Claim holds') :
                    !rule ? zh ? '不合假定' : 'Breaks rule' : zh ? '不合前提' : 'Not given';
                return _jsxs("g", { "key": i, ...spot('assignment' + i, read(0, A) + ' · ' + read(1, b) + ' · ' + status), children: [live && _jsx("rect", { "x": w * .046, "y": y - 21, "width": w * .908, "height": compact ? 32 : 27, "rx": 6, "fill": counter ? warm : teal, "opacity": .09 }), _jsx(Tag, { "x": w * .169, "y": y, "size": 17, "color": inked, children: read(0, A) }), _jsx(Tag, { "x": w * .411, "y": y, "size": 17, "color": inked, children: read(1, b) }), _jsx(Tag, { "x": w * .758, "y": y, "size": compact ? 15 : 17, "strong": live, "color": counter ? warm : live ? teal : muted, children: status }), !live && _jsx(Guide, { "x": w * .061, "y": y - 6, "u": w * .52, "v": y - 6, "width": 1.6, "color": muted, "dash": false })] });
            }), _jsx(Tag, { "x": w / 2, "y": h - (compact ? 49 : 42), "size": compact ? 16 : 18, "color": muted, "id": "mode", "word": a.mode[zh ? 0 : 1], children: zh ? a.mode.join(' · ') : a.mode[1] }), _jsx(Tag, { "x": w / 2, "y": h - 13, "size": compact ? 16 : 19, "strong": true, "color": a.valid === undefined ? ink : a.valid ? teal : warm, "id": "check", "word": verdict, children: verdict })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { connectives: TruthTable, premises: Premises, inference: Inference };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */