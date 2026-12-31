// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c94-detection.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {iouOrder,overlap,proposals,type Rect,reference} from "../../../core/model/lecture/labs/assessments-signal.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,Skin,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
type Detection = ReturnType<typeof proposals>;
const colors = [blue, warm, teal];
const name = (i: number) => 'ABC'[i]!;
const value = (x: number) => x === Number(x.toFixed(2)) ? x.toFixed(2) : digits(x, 5);
// 模型和屏幕的原点都在左上角。两张照片只平移原点，四条边共用一个缩放系数。
function photo(cx: number, cy: number, s: number, left = 10, right = 70, top = 10, bottom = 40) {
    const X = (x: number) => cx + (x - (left + right) / 2) * s, Y = (y: number) => cy + (y - (top + bottom) / 2) * s;
    return { X, Y, s, l: X(left), r: X(right), t: Y(top), b: Y(bottom) };
}
type Photo = ReturnType<typeof photo>;
const frame = (g: Photo, r: Rect) => ({ x: g.X(r.x), y: g.Y(r.y), width: r.w * g.s, height: r.h * g.s });
// 六图实验室透明图集里的独立汽车。车身和车轮始终跟随标注，预测框不能改变物件。
function Car({ g }: {
    g: Photo;
}) {
    const { x, y, width, height } = frame(g, reference);
    const h = width * 299 / 420;
    return _jsx(Skin, { "name": "computer/nms-car", "x": x, "y": y + (height - h) / 2, "w": width, "h": h, children: _jsxs("g", { "transform": `translate(${x} ${y}) scale(${width / 40})`, "stroke": "var(--lab-print)", "strokeWidth": .8, children: [_jsx("path", { "d": "M1 23V17Q1 14 4 13L8 5Q10 1 15 1H22Q26 1 29 6L32 12Q39 13 39 18V23Z", "fill": warm }), _jsx("path", { "d": "M8 12L12 5H18V12ZM20 12V5H24L29 12Z", "fill": "var(--lab-sky)" }), [10, 30].map(cx => _jsxs("g", { "key": cx, children: [_jsx("circle", { "cx": cx, "cy": 24, "r": 5, "fill": "var(--lab-print)" }), _jsx("circle", { "cx": cx, "cy": 24, "r": 2.4, "fill": paper })] }))] }) });
}
function Road({ g, zh }: {
    g: Photo;
    zh: boolean;
}) {
    const { x, y, width: w, height: h } = frame(g, reference);
    const label = zh ? '同一辆汽车，位置固定' : 'Same car at a fixed location';
    return _jsxs("g", { "role": "img", "aria-label": label, children: [_jsx("path", { "d": `M${x - w * .26} ${y + h * .88}h${1.52 * w}l${.1 * w} ${h * .26}H${x - w * .36}Z`, "fill": blue, "opacity": .105 }), _jsx("path", { "d": `M${x - .31 * w} ${y + 1.075 * h}h${w * 1.62}`, "stroke": paper, "strokeDasharray": `${.14 * w} ${.107 * w}`, "strokeWidth": Math.max(1, h * .024) }), _jsx("ellipse", { "cx": x + w / 2, "cy": y + h * .976, "rx": w * .54, "ry": h * .04, "fill": blue, "opacity": .22 }), _jsx("g", { ...spot('car', label), children: _jsx(Car, { "g": g }) })] });
}
function Predictions({ g, a, zh, overview = false }: {
    g: Photo;
    a: Detection;
    zh: boolean;
    overview?: boolean;
}) {
    const b = a.boxes[1]!;
    const coincident = a.boxes.findIndex((v, i) => i !== 1 && v.x === b.x && v.y === b.y && v.w === b.w && v.h === b.h);
    return _jsxs("g", { children: [_jsx(Road, { "g": g, "zh": zh }), _jsx("rect", { ...frame(g, a.pair), "fill": blue, "fillOpacity": ".12", ...spot('intersection', (zh ? '相交面积 ' : 'Intersection ') + digits(a.pair.intersection, 6) + ' px²') }), [0, 2, 1].sort((i, j) => Number(a.removed.includes(i)) - Number(a.removed.includes(j))).map(i => {
                const v = a.boxes[i]!, removed = a.removed.includes(i);
                // 两个框完全重合时，用同一条中心线上的内外双色边同时保留两者。
                const double = i === coincident && removed === a.removed.includes(1);
                const width = overview ? 1.8 : double ? 6.8 : removed ? 2.5 : a.kept.includes(i) ? 3.2 : 2.5;
                return _jsxs("g", { "key": i, "fill": "none", "strokeDasharray": removed ? '1 5' : undefined, children: [_jsx("rect", { ...frame(g, v), "stroke": paper, "strokeWidth": width + 1.8 }), _jsx("rect", { ...frame(g, v), "stroke": colors[i], "strokeWidth": width, ...spot('box' + i, name(i) + ' · ' + v.w + ' × ' + v.h + ' px', 'line') })] });
            })] });
}
function Badge({ x, y, i }: {
    x: number;
    y: number;
    i: number;
}) {
    return _jsxs("g", { children: [_jsx("rect", { "x": x - 12, "y": y - 12, "width": 24, "height": 24, "rx": 5, "fill": colors[i], "stroke": paper, "strokeWidth": 1.6 }), _jsx(Tag, { "x": x, "y": y + 5.7, "color": paper, "size": 16, "strong": true, children: name(i) })] });
}
function Scene({ a, zh, compact, counterpart, p, paired, trying, uid }: SceneProps & {
    a: Detection;
}) {
    const saved = paired && !trying;
    const { w } = space(compact), cy = compact ? 81 : 98, b = a.boxes[1]!;
    const other = counterpart ? proposals(counterpart, 0).boxes[1]! : b;
    // 对比时共用边界。只有 B 远离车或特别大时才另加可拖的全图，标注和局部始终同尺。
    const l = Math.min(10, b.x, other.x), r = Math.max(70, b.x + b.w, other.x + other.w);
    const t = Math.min(10, b.y, other.y), bottom = Math.max(40, b.y + b.h, other.y + other.h);
    const span = compact ? 174 : 277, maxH = compact ? 87 : 124;
    const fit = Math.min(span / (r - l), maxH / (bottom - t)), zoom = Math.min((w * .37 - 51) / 60, maxH / 30);
    // 手机上并排三图的局部可用宽度更小。只有确实能看得更清楚才切换。
    const detail = zoom > fit * 1.25, s = detail ? zoom : fit;
    const cx = detail ? w * .808 : compact ? 278 : 463, tx = detail ? w * .15 : compact ? 80 : 140;
    const full = detail ? photo(w * .455, cy, Math.min((w * .26) / (r - l), maxH / (bottom - t)), l, r, t, bottom) : photo(cx, cy, s, l, r, t, bottom);
    const view = detail ? photo(cx, cy, s) : full, truth = photo(tx, cy, s);
    const handle = frame(full, b), bx = handle.x + handle.width / 2, by = handle.y + handle.height / 2;
    const closest = Math.max(...a.against), best = a.against.map((v, i) => v === closest ? name(i) : '').filter(Boolean).join(zh ? '、' : ', ');
    const fitText = zh ? best + (closest === 1 ? ' 完全重合' : ' 最贴合') : best + (closest === 1 ? ' fits exactly' : ' closest');
    const header = zh ? '人工标注' : 'Ground truth';
    const hint = saved ? (zh ? '预测框 · 对照组' : 'Predictions · fixed') : compact ? (zh ? '预测框 · 拖 B 中心' : 'Predictions · drag B') :
        (zh ? '预测框 · 拖 B 或点它的分数' : 'Predictions · drag B or tap its score');
    return _jsxs("g", { children: [_jsx(Label, { "x": tx, "y": 20, "width": tx * 2 - 6, "size": 17, "strong": true, "text": compact || detail ? header : header + ' · ' + fitText }), _jsx(Road, { "g": truth, "zh": zh }), _jsx("rect", { ...frame(truth, reference), "fill": "none", "stroke": ink, "strokeWidth": 2.1, "strokeDasharray": "7 5", ...spot('truth', header, 'line') }), _jsx(Label, { "x": cx, "y": 20, "width": (w - cx) * 2 - 6, "size": 17, "strong": true, "text": detail ? (zh ? '预测 ×' : 'Detail ×') + digits(s / full.s) : hint }), detail ? _jsxs("g", { children: [_jsx(Label, { "x": w * .455, "y": 20, "width": w * .285, "size": 16, "tone": muted, "text": saved ? (zh ? '全图' : 'Full') : (zh ? '全图 · 拖 B' : 'Full · drag B') }), _jsx(Predictions, { "g": full, "a": a, "zh": zh, "overview": true }), _jsx("defs", { children: _jsx("clipPath", { "id": uid + '-nms', children: _jsx("rect", { "x": view.l - 3, "y": view.t - 3, "width": view.r - view.l + 6, "height": view.b - view.t + 6 }) }) }), _jsx("g", { "clipPath": `url(#${uid}-nms)`, children: _jsx(Predictions, { "g": view, "a": a, "zh": zh }) })] }) : _jsx(Predictions, { "g": view, "a": a, "zh": zh }), [0, 2].map(i => {
                // 字母贴自己的边。B 挡住侧边时贴上角或下角，不从取景范围的边缘拉线穿过 B。
                const box = frame(view, a.boxes[i]!), side = i === 0 ? -1 : 1, edge = i === 0 ? box.x : box.x + box.width;
                let x = edge + side * 13, y = box.y + box.height / 2;
                const nearPin = (y: number) => Math.abs(x - bx) < 28 && Math.abs(y - by) < 28;
                const covered = (y: number) => !detail && Math.abs(x - bx) < handle.width / 2 + 12 && Math.abs(y - by) < handle.height / 2 + 12;
                if (nearPin(y) || covered(y)) {
                    const top = Math.max(39, box.y - 11), base = Math.min(compact ? 123 : 172, box.y + box.height + 11);
                    x = edge - side * 12;
                    // 优先贴上沿，避免 B 在水平中线附近移动时，字母在上下两角间来回跳。
                    y = nearPin(top) || (covered(top) && !covered(base) && !nearPin(base)) ? base : top;
                    // 对比时共用的取景范围可能很扁，两个角都靠近拖点时沿边再让开。
                    if (nearPin(y))
                        x = bx + (bx < box.x + box.width / 2 ? 28 : -28);
                }
                return _jsx(Badge, { "key": i, "i": i, "x": x, "y": y });
            }), _jsxs("g", { ...spot('b', 'B · ' + p.x + ', ' + p.y + ' px'), children: [_jsx("circle", { "cx": bx, "cy": by, "r": 13, "fill": warm, "stroke": paper, "strokeWidth": 2 }), _jsx(Tag, { "x": bx, "y": by + 6, "size": 17, "color": paper, "strong": true, children: "B" })] }), _jsx(Drag, { "control": "x", "cx": bx, "cy": by, "fixed": true, "at": "end", "value": x => p.x! + (x - bx) / full.s, "vertical": { control: 'y', value: (_, y) => p.y! + (y - by) / full.s } }), compact && _jsxs("g", { children: [_jsx(Label, { "x": tx, "y": 153, "width": tx * 2 - 6, "size": 16, "text": fitText, "tone": muted }), _jsx(Label, { "x": 278, "y": 153, "width": 214, "size": 16, "tone": muted, "text": saved ? (zh ? '标注不参与筛选' : 'NMS ignores ground truth') : (zh ? '点 B 的分数切换' : 'Tap B’s score to switch') })] })] });
}
function Scores({ a, zh, compact, p, paired, trying }: SceneProps & {
    a: Detection;
}) {
    const width = compact ? 400 : 310, y = compact ? 181 : 205;
    const cols = [.086, .34, .63, .875].map(r => width * r), score = cols[2]!;
    const labels = zh ? ['框', '标注 IoU', '置信度', '状态'] : ['Box', 'Truth IoU', 'Score', 'Status'];
    const fit = Math.max(...a.against);
    return _jsxs("g", { children: [labels.map((v, i) => _jsx(Tag, { "key": i, "x": cols[i]!, "y": y, "size": 16, "color": muted, children: v })), a.scores.map((v, i) => {
                const row = y + 33 + i * 34, kept = a.kept.includes(i), gone = a.removed.includes(i), first = a.kept[0] === i;
                const status = zh ? (kept ? '保留' : gone ? '抑制' : '待选') : (kept ? 'Kept' : gone ? 'Out' : 'Pending');
                const num = a.against[i]!, best = num === fit;
                const text = name(i) + ' · ' + labels[1] + ' ' + value(num) + ' · ' + labels[2] + ' ' + v.toFixed(2) + ' · ' + status;
                return _jsxs("g", { "key": i, "role": "group", "aria-label": text, ...spot('score' + i, text), children: [_jsx(Guide, { "x": 8, "u": width - 7, "y": row - 24, "v": row - 24, "color": faint, "dash": false, "width": 1 }), _jsx(Tag, { "x": cols[0]!, "y": row, "color": colors[i]!, "strong": true, "size": 19, children: name(i) }), _jsx("g", { ...spot(i === 1 ? 'truths' : 'truths' + i, name(i) + ' · ' + labels[1] + ' ' + value(num)), children: _jsx(Label, { "x": cols[1]!, "y": row, "width": width * .26, "size": 18, "text": value(num), "strong": best, "tone": best ? ink : muted }) }), first && _jsx("path", { "d": `M${score - 24} ${row - 6}l49 -2 -3 10 -48 2Z`, "fill": amber }), _jsx("text", { "x": score, "y": row, "textAnchor": "middle", "className": "dt2-lab-bare", "fontSize": 18, "fontWeight": first ? 700 : 500, "fill": ink, children: v.toFixed(2) }), _jsx(Label, { "x": cols[3]!, "y": row, "width": width * .23, "size": 17, "text": status, "tone": gone ? warm : kept ? teal : muted, "strong": gone || kept }), i === 1 && (!paired || trying) && _jsxs("g", { children: [_jsx(Guide, { "x": score - 20, "y": row + 5, "u": score + 20, "v": row + 5, "color": warm, "dash": false, "width": 1.8 }), _jsx(Tap, { "x": score, "y": row - 6, "w": width * .26, "h": 42, "control": "winner", "value": 1 - p.winner!, "label": (zh ? '切换 B 的分数，当前 ' : 'Toggle B score, currently ') + v.toFixed(2) })] })] });
            })] });
}
// 短小数直接列出，避免 0.4999999 与 0.5 看起来相等。更长的近邻标明大小方向。
function comparisonValue(n: number) {
    const label = value(n);
    return Number(label) !== n && String(n).length <= 10 ? String(n) : label;
}
function compareIoU(iou: number, cut: number, zh: boolean, showCutLabel = true) {
    const lhs = comparisonValue(iou), rhs = comparisonValue(cut), order = iouOrder(iou, cut);
    const op = order === 0 ? '=' : order > 0 ? '>' : '<';
    const relation = order !== 0 && Number(lhs) === Number(rhs) ? (zh ? '略' + (order > 0 ? '大于' : '小于') : (order > 0 ? 'just above' : 'just below')) : op;
    return showCutLabel ? lhs + '  ' + relation + (zh ? '  阈值 ' : '  cutoff ') + rhs : lhs + ' ' + relation + ' ' + rhs;
}
// 解释已经发生的轮次。把 C 归给最早能抑制它的保留框，不能让出局的框再参与。
function explain(a: Detection, cut: number, zh: boolean) {
    const { kept, removed, pair, boxes, order } = a;
    if (!kept.length)
        return [
            (zh ? '相交 ' : 'Intersection ') + digits(pair.intersection, 5) + (zh ? '\u3000并集 ' : ' · Union ') + digits(pair.union, 5) + ' px²',
            zh ? '先看置信度，再比预测框的重叠。' : 'Rank by score, then compare boxes.',
        ];
    const i = kept[0]!, first = name(i), next = name(1 - i);
    const rule = removed.includes(1 - i) ? (zh ? `${first} 得分更高，抑制 ${next}。` : `${first} scores higher and suppresses ${next}.`) :
        iouOrder(pair.iou, cut) === 0 ? (zh ? `刚好相等，${first} 不抑制 ${next}。` : `Equal, so ${first} does not suppress ${next}.`) :
            (zh ? `重叠未超阈值，${first} 不抑制 ${next}。` : `Below cutoff, so ${first} spares ${next}.`);
    const cause = kept.find(j => j !== 2 && iouOrder(overlap(boxes[j]!, boxes[2]!).iou, cut) > 0);
    if (removed.includes(2) && cause !== undefined) {
        const score = value(overlap(boxes[cause]!, boxes[2]!).iou);
        return [rule, zh ? `${name(cause)} 抑制 C，交并比为 ${score}。` : `${name(cause)} suppresses C at IoU ${score}.`];
    }
    if (i === 1 && (removed.includes(0) || kept.includes(2))) {
        const bc = 'IoU(B, C) ' + compareIoU(overlap(boxes[1]!, boxes[2]!).iou, cut, zh, false);
        if (kept.includes(0))
            return [rule, bc + (zh ? '，A 也未抑制 C。' : '. C passes both.')];
        return [rule, bc + (kept.includes(2) ? (zh ? '，保留 C。' : '. Keep C.') : (zh ? '，C 待选。' : '. C pending.'))];
    }
    if (removed.length && order.length) {
        const ratio = value(overlap(boxes[i]!, boxes[2]!).iou);
        return [rule, zh ? `${first} 与 C 的 IoU 为 ${ratio}，C 待选。` : `IoU(${first}, C) is ${ratio}. C is pending.`];
    }
    if (removed.length)
        return [rule, zh ? `${next} 已出局，不能再抑制 C。` : `${next} is out and cannot suppress C.`];
    if (order.length > 1)
        return [rule, zh ? `接着比较 ${next} 和 C。` : `Next, compare ${next} with C.`];
    return [rule, zh ? 'C 与 A、B 的重叠都没超阈值。' : 'C is within the cutoff for both boxes.'];
}
function Decision({ a, p, zh, compact, paired, trying }: SceneProps & {
    a: Detection;
}) {
    const saved = paired && !trying;
    const width = compact ? 396 : 316, left = compact ? 2 : 320, x = left + width / 2, y = compact ? 312 : 207;
    const cut = p.cut!, iou = a.pair.iou, equal = iouOrder(iou, cut) === 0, ready = a.kept.length > 0;
    const result = ready ? (zh ? (a.order.length ? '已保留 ' : '保留 ') : 'Keep ') + a.kept.map(name).join(zh ? '、' : ', ') : (zh ? '先留哪个框？' : 'Which goes first?');
    const rule = explain(a, cut, zh);
    const action = equal ? (cut > 0 ? (zh ? '降低阈值' : 'Lower cutoff') : (zh ? '提高阈值' : 'Raise cutoff')) : (zh ? '阈值取 IoU' : 'Match IoU');
    // Tap 取未舍入的实际 IoU，包括滑块刻度之间的数。
    const target = equal ? (cut === 0 ? .01 : Math.max(0, cut - .01)) : iou;
    const comparison = 'IoU(A, B)  ' + compareIoU(iou, cut, zh);
    const step = compact ? 26 : 32;
    return _jsxs("g", { children: [_jsx(Label, { "x": saved ? x : left + width * .327, "y": y, "width": width * .63, "text": result, "size": 21, "strong": true, "tone": blue, "id": "decision" }), !saved && _jsxs("g", { children: [_jsx(Label, { "x": left + width * .805, "y": y - 1, "width": width * .36, "text": action, "size": 16, "tone": blue }), _jsx(Guide, { "x": left + width * .805 - 40, "y": y + 4, "u": left + width * .805 + 40, "v": y + 4, "color": blue, "dash": false }), _jsx(Tap, { "x": left + width * .805, "y": y - 6, "h": 40, "w": width * .365, "control": "cut", "value": target, "label": equal ? action : zh ? '将阈值设为 A 和 B 的交并比' : 'Set cutoff to IoU of A and B' })] }), _jsx(Label, { "x": x, "y": y + step, "width": width - 6, "text": comparison, "size": 17, "strong": true, "id": "overlap" }), rule.map((text, i) => _jsx(Label, { "key": i, "x": x, "y": y + (i + 2) * step, "width": width - 6, "size": 17, "text": text, "tone": i ? muted : ink, "id": 'why' + i }))] });
}
export function NMS(props: SceneProps) {
    const a = proposals(props.p, props.t);
    return _jsxs("g", { "style": { fontVariantNumeric: 'tabular-nums' }, children: [_jsx(Scene, { ...props, "a": a }), _jsx(Scores, { ...props, "a": a }), _jsx(Decision, { ...props, "a": a })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */