// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/benchwork-kmap.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {bits,gray,type Implicant,mapState,minterms,truth} from "../../../core/model/lecture/labs/benchwork-kmap.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Scale} from "./benchwork-paper.js";
import {navy,sky,Wire} from "./devices-paper.js";
import {blue,faint,Guide,ink,muted,paper,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Label,Tap} from "./step-paper.js";
const palette = [teal, warm, blue, 'var(--lab-ochre)'];
type State = ReturnType<typeof mapState>;
type Plan = {
    l: number;
    r: number;
    u: number;
    b: number;
    cw: number;
    rh: number;
};
const tone = (i: number) => palette[i % 4]!;
const names = (g: Implicant) => `${g.term}  {${g.cells.join(', ')}}`;
// 首尾列相邻时，圆角框在两侧留出开口，向外的短箭头表示另一半在对边。
function Loop({ group, box, k }: {
    group: Implicant;
    box: Plan;
    k: number;
}) {
    const { l, cw, u, rh } = box, c = tone(k), inset = 5 + 3 * k;
    const rows = group.cells.map(i => i >> 2), cols = group.cells.map(i => gray.indexOf(i & 3));
    const y = u + Math.min(...rows) * rh + inset, h = rh * (1 + Math.max(...rows) - Math.min(...rows)) - inset * 2;
    const x = l + Math.min(...cols) * cw + inset, w = cw * (1 + Math.max(...cols) - Math.min(...cols)) - inset * 2;
    const radius = Math.min(13, h / 2, w / 2);
    return _jsx("g", { "pointerEvents": "none", ...spot('loop' + k, names(group)), children: group.wrap ? [-1, 1].map(side => {
            const span = cw - inset;
            return _jsxs("g", { "key": side, "transform": `translate(${side === -1 ? l : box.r} ${y}) scale(${-side} 1)`, children: [_jsx("path", { "d": `M-4 0H${span - radius}q${radius} 0 ${radius} ${radius}V${h - radius}q0 ${radius} ${-radius} ${radius}H-4`, "stroke": c, "strokeWidth": 3.4, "fill": c, "fillOpacity": .09, "strokeLinecap": "round" }), _jsx(Wire, { "d": `M-3 ${h / 2 - 5}l-6 5 6 5`, "tone": c, "width": 2.8 })] });
        }) : _jsx("rect", { "x": x, "y": y, "width": w, "height": h, "rx": radius, "stroke": c, "strokeWidth": 3.4, "fill": c, "fillOpacity": .09 }) });
}
function Formula({ a, zh, trying, hide, x, y, width }: {
    a: State;
    zh: boolean;
    trying: boolean;
    hide: boolean;
    x: number;
    y: number;
    width: number;
}) {
    if (hide || a.stage < 2)
        return _jsx(Label, { "x": x, "y": y, "width": width, "size": 18, "strong": true, "text": zh ? '每个 1 至少覆盖一次' : 'Cover each 1 at least once', "tone": navy });
    if (!a.terms)
        return _jsx(Label, { "x": x, "y": y, "width": width, "size": 21, "strong": true, "text": "F = 0", "tone": navy, "id": "formula" });
    const w = Math.min(86, (width - 35) / a.terms), l = x - (35 + w * a.terms) / 2;
    return _jsxs("g", { ...spot('formula', 'F = ' + a.expr), children: [_jsx(Tag, { "x": l + 13, "y": y, "size": 19, "color": ink, "strong": true, children: "F =" }), a.groups.map((g, j) => {
                const cx = l + 35 + w * (j + .5), highlight = a.index < 0 || a.index === j, c = highlight ? tone(j) : muted;
                return _jsxs("g", { "key": g.mask, children: [j > 0 && _jsx(Tag, { "x": cx - w / 2, "y": y, "size": 19, "color": ink, children: "+" }), _jsx(Label, { "x": cx, "y": y, "text": g.term, "width": w - 18, "size": 22, "tone": c, "strong": true, "id": 'term' + j }), trying && _jsxs("g", { children: [_jsx(Guide, { "x": cx - 19, "u": cx + 19, "y": y + 5, "v": y + 5, "color": c, "dash": false, "width": a.index === j ? 3.2 : 1.6 }), _jsx(Tap, { "x": cx, "y": y - 7, "w": w - 4, "h": 36, "label": a.index === j ? (zh ? '全部积项' : 'All terms') : names(g), "control": "time", "value": a.index === j ? 6 : 2 + j })] })] });
            })] });
}
function Reason({ a, zh, compact, hide }: {
    a: State;
    zh: boolean;
    compact: boolean;
    hide: boolean;
}) {
    const x = compact ? 262 : 564, y = compact ? 214 : 61, w = compact ? 252 : 141, g = a.group;
    const inf = hide || a.stage < 2, full = a.stage === 6;
    const edge = a.groups.some(g => g.wrap), c = g ? tone(a.index) : navy;
    const desc = hide ? (zh ? '按行列定位' : 'Locate a cell') : inf ? (zh ? '相邻列只差一位' : 'One bit differs') :
        g ? (g.wrap ? (zh ? '跨边圈组' : 'Wraparound') : (zh ? `${g.cells.length} 格一组` : `${g.cells.length} ${g.cells.length === 1 ? 'cell' : 'cells'}`)) :
            edge ? (zh ? '两侧边缘相邻' : 'Edges meet') : (zh ? '变量出现次数' : 'Literal count');
    const why = hide ? 'A  /  BC' : inf ? '00 ↔ 10' : g ? (g.free ? (zh ? '消去 ' + g.free : 'Drop ' + g.free) : (zh ? '保留 A, B, C' : 'Keep A, B, C')) :
        full && edge ? '00 ↔ 10' : String(a.literals);
    return _jsxs("g", { children: [_jsx(Label, { "x": x, "y": y, "width": w, "size": 17, "text": desc, "strong": true, "tone": c, "id": "rule" }), _jsx(Label, { "x": x, "y": y + 29, "width": w, "size": 18, "text": why, "strong": true, "tone": c, "id": "reason" })] });
}
export function Kmap(props: SceneProps) {
    const { p, t, zh, trying } = props, compact = !!props.compact, hide = waitingForMark(useMark());
    const a = mapState(p, hide ? 0 : t), single = a.group, visible = !hide && a.stage >= 2;
    const h = compact ? 400 : 320, tx = compact ? 8 : 21, tw = compact ? 95 : 127, dy = compact ? 29 : 32;
    const l = compact ? 151 : 207, r = compact ? 375 : 472, u = 56, b = compact ? 178 : 183, cw = (r - l) / 4, rh = (b - u) / 2;
    const color = (j: number) => single?.cells.includes(j) ? tone(a.index) : a.index >= 0 ? muted : truth(p, j) ? navy : muted;
    const button = (i: number, x: number, y: number, w: number, h: number) => trying && _jsx(Tap, { "x": x, "y": y, "w": w, "h": h, "control": 'm' + i, "value": 1 - truth(p, i), "label": bits(i) + ' → ' + (1 - truth(p, i)) });
    const word = (zh ? '最少积项数  ' : 'Min terms  ') + (hide ? '?' : a.terms);
    return _jsxs("g", { children: [_jsxs("g", { children: [['m', 'ABC', 'F'].map((s, i) => _jsx(Tag, { "x": tx + tw * [.1, .49, .88][i]!, "y": 22, "key": s, "strong": true, "color": navy, "size": 16, children: s })), _jsx(Guide, { "x": tx, "u": tx + tw, "y": 31, "v": 31, "dash": false, "width": 1.9, "color": navy }), minterms.map(i => {
                        const y = 32 + (i + .5) * dy, live = single?.cells.includes(i), c = color(i), n = truth(p, i);
                        return _jsxs("g", { "key": i, ...spot('truth' + i, `ABC = ${bits(i)}, F = ${n}`), children: [_jsx("rect", { "x": tx, "y": y - dy / 2, "width": tw, "height": dy, "fill": live ? c : sky, "opacity": live ? .15 : i % 2 ? .48 : .05 }), _jsx(Tag, { "x": tx + tw * .1, "y": y + 6, "size": 15.5, "color": muted, children: i }), _jsx(Tag, { "x": tx + tw * .49, "y": y + 6, "size": 17, "color": c, children: bits(i) }), _jsx(Tag, { "x": tx + tw * .88, "y": y + 6, "size": 18, "strong": true, "color": c, children: n }), button(i, tx + tw / 2, y, tw, dy)] });
                    }), _jsx(Guide, { "x": tx, "u": tx + tw, "y": 32 + 8 * dy, "v": 32 + 8 * dy, "dash": false, "width": 1.6 })] }), _jsxs("g", { children: [_jsx(Tag, { "x": l - 14, "y": 20, "size": 16, "color": navy, "strong": true, children: "BC" }), _jsx(Guide, { "x": l - 37, "u": l, "y": 20, "v": u, "color": muted, "width": 1.8, "dash": false }), _jsx(Tag, { "x": l - 29, "y": u - 2, "size": 16, "color": navy, "strong": true, children: "A" }), [0, 1].map(row => _jsx(Tag, { "key": row, "x": l - 26, "y": u + (row + .5) * rh + 6, "color": navy, "strong": true, "size": 18, children: row })), gray.map((bc, j) => {
                        const x = l + cw * (j + .5), outer = a.stage === 1 && (j === 0 || j === 3);
                        return _jsxs("g", { "key": bc, children: [_jsx(Tag, { "x": x, "y": u - 13, "size": 18, "color": outer ? teal : navy, "strong": true, children: bits(bc).slice(1) }), outer && _jsx(Guide, { "x": x - 14, "u": x + 14, "y": u - 8, "v": u - 8, "color": teal, "dash": false, "width": 3 }), [0, 1].map(row => {
                                    const i = 4 * row + bc, y = u + rh * (row + .5), n = truth(p, i);
                                    return _jsxs("g", { "key": i, ...spot('cell' + i, `ABC = ${bits(i)}, F = ${n}`), children: [_jsx("rect", { "x": x - cw / 2, "y": y - rh / 2, "width": cw, "height": rh, "fill": n ? sky : paper, "stroke": faint, "strokeWidth": 1.7 }), _jsx(Tag, { "x": x, "y": y + 8, "size": 25, "color": color(i), "strong": !!n, children: n }), button(i, x, y, cw - 1, rh - 1)] });
                                })] });
                    }), _jsx("rect", { "x": l, "y": u, "width": r - l, "height": b - u, "fill": "none", "stroke": navy, "strokeWidth": 1.8 }), visible && a.groups.map((g, j) => (!single || a.index === j) && _jsx(Loop, { "key": j, "group": g, "box": { l, r, u, b, cw, rh }, "k": j }))] }), _jsx(Reason, { "a": a, "zh": zh, "compact": compact, "hide": hide }), _jsx(Formula, { "a": a, "zh": zh, "trying": !!trying, "hide": hide, "x": compact ? 200 : 398, "y": compact ? 296 : 225, "width": compact ? 370 : 403 }), _jsx(Label, { "x": compact ? 200 : 562, "y": compact ? 335 : 156, "width": compact ? 310 : 147, "size": 19, "strong": true, "tone": teal, "text": word, "id": "output" }), _jsx(Scale, { "x": compact ? 37 : 203, "w": compact ? 326 : 397, "y": h - (compact ? 37 : 45), "min": 0, "max": 4, "ticks": [0, 1, 2, 3, 4], "value": a.terms, "word": word })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */