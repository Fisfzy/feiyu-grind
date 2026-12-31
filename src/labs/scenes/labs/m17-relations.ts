// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-relations.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {classify,induction,relation} from "../../../core/model/lecture/labs/chance-relations.js";
import {type PointerEvent,useContext,useState} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Hand} from "../physics/drag.js";
import {amber,Arrow,blue,faint,Guide,ink,MathLine,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap,Tile} from "./step-paper.js";
// 连线和勾选格读同一份位掩码。先核对每行的去处，再沿每一列数收到几条。
export function Wiring({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = relation(p, t), hand = useContext(Hand);
    const [drag, set] = useState<{
        i: number;
        x: number;
        y: number;
        id: number;
    } | null>(null);
    const A = w * .078, B = w * .398, first = compact ? 94 : 82, last = h - (compact ? 138 : 128);
    const y = (i: number, n: number) => first + (last - first) * i / (n - 1);
    const read = (e: PointerEvent<SVGCircleElement>) => {
        const m = e.currentTarget.getScreenCTM();
        return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : null;
    };
    const linked = (i: number, j: number) => a.rows[i]!.includes(j);
    const mask = (i: number, j: number) => p['r' + i]! ^ (1 << j);
    const hit = (x: number, v: number) => Math.abs(x - B) > 43 ? -1 : a.cols.findIndex((_, j) => Math.abs(y(j, a.cols.length) - v) < Math.min(36, (last - first) * .235));
    const finish = (e: PointerEvent<SVGCircleElement>) => {
        if (!drag || e.pointerId !== drag.id)
            return;
        const pt = read(e), j = pt ? hit(pt.x, pt.y) : -1;
        if (j >= 0)
            hand?.change('r' + drag.i, mask(drag.i, j), 'end', 'pick');
        else
            hand?.change('time', t, 'keep', 'cancel');
        set(null);
    };
    const step = compact ? 43 : 62, name = (i: number) => 'ABC'[i]!;
    const X = (j: number) => w * .738 + step * (j - (a.cols.length - 1) / 2);
    const done = a.focus === a.rows.length;
    const bad = a.bad >= 0 ? a.rows[a.bad]! : [];
    const incoming = a.cols.findIndex(v => v > 1), missing = a.cols.indexOf(0);
    const blocker = bad.length ? name(a.bad) + (zh ? ' 同时指向 ' : ' points to ') + bad.map(j => j + 1).join(zh ? '、' : ', ') : classify(p, zh);
    const clue = done ? (!a.fn ? blocker :
        a.both ? (zh ? '每行、每列都只有 1 个勾，恰好双射' : 'One tick in every row and column · bijection') :
            [incoming >= 0 ? (incoming + 1) + (zh ? ' 收到 ' : ' receives ') + a.cols[incoming] + (zh ? ' 条' : '') : '',
                missing >= 0 ? (missing + 1) + (zh ? ' 没人去' : ' has no arrows') : ''].filter(Boolean).join(' · ')) :
        (zh ? '已检查的输入 ' : 'Inputs checked ') + a.focus + ' / ' + a.rows.length;
    const flags = zh ? ['函数', '单射', '满射'] : ['Function', 'Injective', 'Onto'];
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .24, "y": 24, "width": w * .45, "size": 17, "text": zh ? '从左向右连' : 'Drag left to right', "tone": muted }), _jsx(Label, { "x": w * .744, "y": 24, "width": w * .48, "size": 17, "text": zh ? '点格子也能增删' : 'Tap to add or remove', "tone": muted }), _jsx(Label, { "x": w * .24, "y": first - 34, "width": w * .45, "size": 16, "text": zh ? '每个输入只去一处吗？' : 'One output per input?' }), _jsx(Label, { "x": w * .95, "y": first - 34, "width": w * .085, "text": zh ? '发出' : 'Out', "size": 15, "tone": muted }), a.rows.map((r, i) => r.map(j => {
                const conflict = r.length > 1 && i < a.focus, merge = a.fn && a.cols[j]! > 1 && done;
                const from = r.indexOf(j) - (r.length - 1) / 2;
                const to = a.rows.slice(0, i).filter(row => row.includes(j)).length - (a.cols[j]! - 1) / 2;
                return _jsx("g", { "key": i + '-' + j, ...spot('link' + i + j, name(i) + ' → ' + (j + 1), 'line'), children: _jsx(Arrow, { "x1": A + 20, "y1": y(i, a.rows.length) + from * 9, "x2": B - 21, "y2": y(j, a.cols.length) + to * 10, "color": conflict || merge ? warm : blue, "width": i < a.focus ? 3.1 : 1.6, "dashed": conflict }) });
            })), drag && _jsx(Guide, { "x": A, "y": y(drag.i, a.rows.length), "u": drag.x, "v": drag.y, "color": teal, "width": 2.5 }), a.cols.map((v, j) => {
                const issue = done && a.fn && v !== 1;
                return _jsxs("g", { "key": j, children: [_jsx(Tile, { "x": B, "y": y(j, a.cols.length), "w": 40, "h": 40, "round": true, "value": j + 1, "id": 'target' + j, "word": (j + 1) + ' ← ' + v, "tone": issue ? warm : ink, "lit": !!drag && hit(drag.x, drag.y) === j }), _jsx(Label, { "x": X(j), "y": first - 34, "size": 17, "text": String(j + 1), "width": step - 3, "tone": issue ? warm : ink }), issue && _jsx("rect", { "x": X(j) - step * .38, "y": first - 23, "width": step * .76, "height": last - first + 82, "fill": warm, "fillOpacity": .09 }), _jsx(Label, { "x": X(j), "y": last + 54, "width": step - 3, "text": String(v), "size": 18, "strong": true, "tone": issue ? warm : done && a.fn ? teal : muted })] });
            }), a.rows.map((r, i) => {
                const Y = y(i, a.rows.length), incorrect = r.length !== 1 && i < a.focus;
                const tone = incorrect ? warm : i < a.focus ? blue : muted;
                return _jsxs("g", { "key": i, children: [incorrect && _jsx("rect", { "x": w * .50, "y": Y - 23, "width": w * .49, "height": 46, "rx": 5, "fill": warm, "fillOpacity": .13 }), _jsx(Tile, { "x": A, "y": Y, "w": 40, "h": 40, "round": true, "value": name(i), "id": 'row' + i, "word": name(i) + ' → ' + (r.map(j => j + 1).join(', ') || '∅'), "tone": tone, "lit": i < a.focus }), hand && _jsx("circle", { "cx": A, "cy": Y, "r": 26, "fill": "transparent", "className": "dt2-lab-drag", "data-wire": i, "onPointerDown": e => {
                                if (!e.isPrimary || e.button !== 0)
                                    return;
                                e.stopPropagation();
                                e.preventDefault();
                                e.currentTarget.setPointerCapture(e.pointerId);
                                hand.change('time', t, 'keep', 'hold');
                                set({ i, x: A, y: Y, id: e.pointerId });
                            }, "onPointerMove": e => { if (e.pointerId === drag?.id) {
                                const q = read(e);
                                if (q)
                                    set({ ...drag, x: q.x, y: q.y });
                            } }, "onPointerUp": finish, "onPointerCancel": () => { set(null); hand.change('time', t, 'keep', 'cancel'); } }), _jsx(Tag, { "x": w * .534, "y": Y + 6, "size": 17, "color": tone, "strong": true, children: name(i) }), _jsx(Tag, { "x": w * .95, "y": Y + 6, "size": 18, "color": tone, "strong": true, children: r.length }), a.cols.map((_, j) => {
                            const x = X(j), yes = linked(i, j);
                            const text = name(i) + ' → ' + (j + 1), color = incorrect || done && a.fn && a.cols[j]! > 1 ? warm : blue;
                            return _jsxs("g", { "key": j, ...spot('entry' + i + j, text + (yes ? ' ✓' : ' ×')), children: [_jsx("circle", { "cx": x, "cy": Y, "r": 16, "fill": yes ? color : paper, "fillOpacity": yes ? .13 : 1, "stroke": yes ? color : faint, "strokeWidth": yes ? 2 : 1.6, "strokeDasharray": yes ? undefined : '3 3' }), yes ? _jsx("path", { "d": 'M' + (x - 8) + ' ' + Y + 'l6 6 10-13', "fill": "none", "stroke": color, "strokeWidth": 3.4 }) : _jsx("circle", { "cx": x, "cy": Y, "r": 2, "fill": muted }), _jsx(Tap, { "x": x, "y": Y, "w": step, "h": 45, "control": 'r' + i, "value": mask(i, j), "label": text + (yes ? (zh ? ' 撤掉' : ' remove') : (zh ? ' 连接' : ' connect')) })] });
                        })] });
            }), _jsx(Label, { "x": w * .24, "y": last + 54, "width": w * .45, "size": 16, "text": zh ? '每个输出收到的线' : 'Arrows received', "tone": muted }), _jsx(Arrow, { "x1": w * .46, "y1": last + 48, "x2": w * .565, "y2": last + 48, "color": muted, "width": 1.8 }), _jsx(Label, { "x": w / 2, "y": h - 44, "width": w - 15, "text": clue, "size": 18, "strong": true, "tone": !done ? ink : a.both ? teal : warm, "id": "class" }), flags.map((text, i) => {
                const good = [a.fn, a.injective, a.onto][i], skip = !done || i > 0 && !a.fn;
                return _jsx(Label, { "key": i, "x": w * (i + .5) / 3, "y": h - 13, "width": w * .32, "text": text + ' ' + (skip ? '—' : good ? '✓' : '×'), "tone": skip ? muted : good ? teal : warm, "size": 17, "strong": !skip });
            })] });
}
// 旧正方形加一圈 L 形，共加 2n−1 格。验算与证明按同一列对齐，各自独立判断。
export function Domino({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = induction(p, t), n = a.cursor;
    const step = (w - 66) / 10, X = (i: number) => 56 + step * (i - .5);
    const size = compact ? 122 : 94, unit = size / 10, x0 = compact ? 10 : 78, y0 = compact ? 135 : 99;
    const check = compact ? 184 : 135, base = compact ? 260 : 197;
    const cx = compact ? 267 : 396, area = compact ? 250 : 454;
    const formula = a.mode === 2 ? 'S_n\\le ' + a.m * a.m : a.mode === 1 ? 'S_n=n^2+1' : 'S_n=n^2';
    const expression = (n - 1) ** 2 + ' + ' + (2 * n - 1) + ' = ' + n * n;
    const remark = a.mode === 2 ? n * n + (a.now.trueAt ? ' ≤ ' : ' > ') + a.m * a.m :
        a.mode === 1 ? n * n + ' ≠ ' + (n * n + 1) : (zh ? '新添 ' : 'Added ') + (2 * n - 1) + (zh ? ' 格' : ' cells');
    const reason = a.mode === 1 ? (zh ? '第一项就不对，1 ≠ 2' : 'False base · 1 ≠ 2') :
        a.mode === 2 && n > a.m ? (zh ? '第 ' + (a.m + 1) + ' 项越界，证明断了' : 'First failure at ' + (a.m + 1)) :
            !a.base ? (zh ? '没有核对起点，递推无从开始' : 'Without a checked base, no proof starts') :
                a.mode === 2 ? (zh ? '只核对到 ' + n + '，还不能推出全部' : 'Checked through ' + n + ' · no general proof yet') :
                    a.step === 2 ? (zh ? '只能从 1 推到奇数，缺少偶数起点' : 'Only odd indices · no even base') :
                        (zh ? '从 1 开始，对任意 n 都能再走一步' : 'Valid base and step for every n');
    const tone = a.now.trueAt ? teal : warm;
    return _jsxs("g", { children: [_jsx("g", { ...spot('square', expression), children: seq(n).map(j => seq(n).map(i => {
                    const added = i === n - 1 || j === n - 1;
                    return _jsx("rect", { "key": i + '-' + j, "x": x0 + i * unit, "y": y0 - (j + 1) * unit, "width": unit, "height": unit, "fill": added ? a.now.trueAt ? teal : warm : blue, "fillOpacity": added ? 1 : .65, "stroke": paper, "strokeWidth": 1.1 });
                })) }), _jsx(MathLine, { "x": cx, "y": compact ? 22 : 18, "w": area, "h": 34, "math": formula + ',\\quad n=' + n, "size": 17 }), _jsx(Label, { "x": cx, "y": compact ? 67 : 56, "width": area, "size": 22, "strong": true, "text": expression, "id": "sum" }), a.all ? _jsx(MathLine, { "x": cx, "y": compact ? 105 : 84, "h": 37, "w": area, "math": "n^2+2n+1=(n+1)^2", "size": compact ? 15 : 17 }) : _jsx(Label, { "x": cx, "y": compact ? 110 : 86, "width": area, "size": 18, "strong": true, "tone": tone, "text": remark }), _jsx(Label, { "x": w * .27, "y": check - 23, "width": w * .5, "size": 15, "text": zh ? '上排 · 实际的和' : 'Top · actual sums', "tone": muted }), _jsx(Label, { "x": w * .756, "y": check - 23, "width": w * .46, "size": 15, "text": (zh ? '下排 · 每次跨 ' : 'Proof · step ') + a.step, "tone": muted }), _jsx(Label, { "x": 27, "y": check + 6, "width": 48, "text": zh ? '验算' : 'Test', "size": 16, "tone": muted }), _jsx(Label, { "x": 27, "y": base + 6, "width": 48, "text": zh ? '可推' : 'Proof', "size": 16, "tone": blue }), _jsx("rect", { "x": X(n) - step * .46, "y": check - 15, "width": step * .92, "height": base - check + 31, "rx": 5, "fill": amber, "fillOpacity": .32 }), a.entries.map((v, i) => {
                const x = X(v.n), seen = v.n <= n, ready = seen && v.proven, wrong = seen && !v.trueAt;
                const from = v.source > 0 && seen && a.entries[v.source - 1]!.proven ? X(v.source) : null;
                const end = wrong || ready;
                return _jsxs("g", { "key": v.n, children: [from !== null && end && _jsxs("g", { children: [_jsx("path", { "d": 'M' + from + ' ' + (base - 13) + 'Q' + (x + from) / 2 + ' ' + (base - (compact ? 53 : 43)) + ' ' + x + ' ' + (base - 13), "stroke": wrong ? warm : blue, "fill": "none", "strokeWidth": 2.4, "strokeDasharray": wrong ? '4 4' : undefined }), wrong && _jsx("path", { "d": 'M' + ((x + from) / 2 - 5) + ' ' + (base - (compact ? 37 : 32)) + 'l10 10m0 -10l-10 10', "stroke": warm, "strokeWidth": 3 })] }), _jsx(Label, { "x": x, "y": check + 6, "width": step - 2, "text": seen ? String(v.sum) : '·', "tone": !seen ? muted : wrong ? warm : teal, "strong": true, "size": 17, "id": 'sum' + i }), wrong && _jsx("path", { "d": 'M' + (x - 9) + ' ' + (check + 11) + 'h18', "stroke": warm, "strokeWidth": 2.6 }), _jsx("circle", { "cx": x, "cy": base, "r": compact ? 13 : 14, "fill": ready ? blue : paper, "stroke": wrong ? warm : ready ? blue : muted, "strokeDasharray": ready ? undefined : '3 3', "strokeWidth": 1.8 }), _jsx(Tag, { "x": x, "y": base + 5, "size": 16, "color": ready ? paper : ink, "id": 'index' + i, "word": 'n = ' + v.n, children: v.n }), _jsx(Tap, { "x": x, "y": (check + base) / 2, "w": step, "h": base - check + 34, "control": "time", "value": 5 * i / 9, "label": 'n = ' + v.n })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 88, "width": w - 12, "size": 17, "text": reason, "strong": true, "tone": a.all ? teal : ink, "id": "proof" }), _jsx(Options, { "selected": p.claim!, "control": "claim", "x": 3, "w": w - 6, "y": h - 56, "items": zh ? ['平方恒等式', '多写了 1', '固定上界'] : ['Identity', 'Extra 1', 'Fixed cap'] }), _jsx(Options, { "selected": p.base!, "control": "base", "x": 3, "w": w * .58 - 3, "y": h - 16, "items": zh ? ['跳过起点', '核对起点'] : ['No base', 'Base'] }), _jsx(Options, { "selected": p.stride!, "control": "stride", "x": w * .58, "w": w * .42 - 3, "y": h - 16, "items": ['+1', '+2'] })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */