// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/step-paper.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
/** 可复用的离散板书。点已有选项、本题内跳步和改数走同一试验状态，键盘/触屏都不写讲稿。 */
import { useContext, useRef } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Hand } from "../physics/drag.js";
import { blue, faint, Guide, ink, muted, paper, PlaceOnAxis, seq, spot,Tag, useMark, warm } from "./paper.js";
// 长文字按钮只占自己的一行。需要整块响应的网格明确给高，避免相邻行也能触发。
export function Tap({ x, y, w = 42, h = Math.min(44, w), label, control, value, second, at = 'end' }: {
    x: number;
    y: number;
    w?: number;
    h?: number;
    label: string;
    control: string;
    value: number;
    second?: {
        key: string;
        value: number;
    };
    at?: 'keep' | 'start' | 'end';
}) {
    const hand = useContext(Hand);
    const pointer = useRef<{
        id: number;
        x: number;
        y: number;
    } | null>(null);
    if (!hand)
        return null;
    const act = () => hand.change(control, value, at, 'pick', second);
    return _jsx("rect", { "x": x - w / 2, "y": y - h / 2, "width": w, "height": h, "rx": 8, "className": "dt2-lab-drag", "style": { cursor: 'pointer' }, "role": "button", "tabIndex": 0, "aria-label": label, "data-choose": control, "stroke": "transparent", "fill": "transparent", "onPointerDown": e => {
            if (!e.isPrimary || e.button !== 0)
                return;
            e.preventDefault();
            e.stopPropagation();
            pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.focus({ preventScroll: true });
        }, "onPointerCancel": () => { pointer.current = null; }, "onPointerUp": e => {
            const a = pointer.current;
            if (!a || e.pointerId !== a.id)
                return;
            e.preventDefault();
            e.stopPropagation();
            pointer.current = null;
            if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 13)
                act();
        }, "onClick": e => { e.stopPropagation(); if (!e.detail)
            act(); }, "onKeyDown": e => { if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            act();
        } } });
}
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
export const ramp = (f: number) => f * f * (3 - 2 * f);
export const extent = (s: string) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : .57), 0);
export function Label({ x, y, width, text, tone = ink, size = 19, strong = false, id }: {
    x: number;
    y: number;
    width: number;
    text: string;
    tone?: string;
    size?: number;
    strong?: boolean;
    id?: string;
}) {
    const n = extent(text);
    return _jsx(Tag, { "x": x, "y": y, "color": tone, "size": Math.min(size, width / Math.max(n, 1)), "strong": strong, ...(id ? { id, word: text } : {}), children: text });
}
/** 超出近似条件时，保留学生刚设的数，画出它离适用范围有多远。
 * 线段从 0 起算，虚线表示门槛，实心点表示当前值。 */
export function Threshold({ w, h, label, value, bound, goal, now, rule, adjust }: {
    w: number;
    h: number;
    label: string;
    value: number;
    bound: number;
    goal: 'above' | 'below';
    now: string;
    rule: string;
    adjust: string;
}) {
    const x = (n: number) => w * (.1 + .8 * n / Math.max(value, bound, Number.MIN_VALUE));
    const y = h * .45, a = x(value), b = x(bound), u = goal === 'above' ? b : x(0), v = goal === 'above' ? .96 * w : b;
    return _jsxs("g", { "data-constraint": "", "role": "group", "aria-label": label + ' · ' + now + ' · ' + rule + ' · ' + adjust, children: [_jsx(Label, { "x": w / 2, "y": y - 82, "width": w - 28, "text": label, "size": 20, "strong": true }), _jsx(Label, { "x": w / 2, "y": y - 40, "width": w - 20, "text": now, "id": "input", "size": 18, "tone": warm }), _jsx(Guide, { "x": x(0), "u": .96 * w, "y": y, "v": y, "color": faint, "width": 3, "dash": false }), _jsx(Guide, { "x": u, "u": v, "y": y, "v": y, "color": blue, "width": 5, "dash": false }), _jsx(Guide, { "x": b, "u": b, "y": y - 21, "v": y + 21, "color": blue, "width": 2 }), _jsx("circle", { "cx": a, "cy": y, "r": 7, "stroke": paper, "strokeWidth": 2, "fill": warm }), _jsx(Label, { "x": w / 2, "y": y + 51, "width": w - 20, "text": rule, "id": "rule", "size": 18, "tone": blue }), _jsx(Label, { "x": w / 2, "y": y + 92, "width": w - 20, "text": adjust, "size": 17 })] });
}
/** 手写板上的一个位置。激活用双边或实心标记，不只换颜色。 */
export function Tile({ x, y, w = 44, h = 38, round = false, value, id, word, tone = ink, lit = false, empty = false, dash = false, size = 20 }: {
    x: number;
    y: number;
    w?: number;
    h?: number;
    round?: boolean;
    value: number | string;
    id: string;
    word: string;
    tone?: string;
    lit?: boolean;
    empty?: boolean;
    dash?: boolean;
    size?: number;
}) {
    const edge = empty ? faint : lit && tone === ink ? blue : tone;
    return _jsxs("g", { ...spot(id, word), children: [_jsx("rect", { "x": x - w / 2, "y": y - h / 2, "width": w, "height": h, "rx": round ? h / 2 : 6, "fill": paper }), _jsx("rect", { "x": x - w / 2, "y": y - h / 2, "width": w, "height": h, "rx": round ? h / 2 : 6, "stroke": edge, "strokeWidth": lit ? 2.8 : 1.5, "fill": edge, "fillOpacity": lit ? .13 : empty ? 0 : .035, "strokeDasharray": dash ? '5 4' : undefined }), _jsx(Label, { "x": x, "y": y + 6, "width": w - 5, "text": String(value), "tone": lit ? edge : ink, "size": size, "strong": lit }), lit && _jsx("path", { "d": `M${x - 4} ${y - h / 2 - 6}h8l-4 5z`, "fill": edge })] });
}
export function Scale({ w, y, n, start = 1, answer, label, word }: {
    w: number;
    y: number;
    n: number;
    start?: number;
    answer: number;
    label?: (i: number) => string;
    word?: string;
}) {
    const mark = useMark(), step = (w - 40) / n, X = (v: number) => 20 + step * (v - start + .5);
    const guess = mark?.value;
    return _jsxs("g", { children: [_jsx(Guide, { "x": X(start), "y": y, "u": X(start + n - 1), "v": y, "color": faint, "dash": false }), seq(n).map(i => _jsxs("g", { "key": i, children: [_jsx("circle", { "cx": X(i + start), "cy": y, "r": 3, "fill": muted }), _jsx(Tag, { "x": X(i + start), "y": y + 27, "size": 17, "color": i + start === answer ? blue : muted, "strong": i + start === answer, children: label ? label(i + start) : i + start })] })), word && _jsx(Label, { "width": w - 20, "x": w / 2, "y": y - 24, "text": word, "size": 17 }), guess !== undefined && _jsx("circle", { "data-mark": "", "cx": X(guess), "cy": y, "r": 13, "stroke": warm, "strokeDasharray": "4 4", "strokeWidth": 2.4, "fill": "none", ...spot('guess', mark!.describe(guess)) }), answer >= start && answer < start + n && _jsx("path", { "data-answer": "", "fill": blue, "d": `M${X(answer)} ${y - 8}l8 8-8 8-8-8z` }), _jsx(PlaceOnAxis, { "x": 15, "y": y - 19, "width": w - 30, "height": 54, "zero": X(0), "unit": step })] });
}
/** 在画面上点选已有条件。短线表示当前项，触控区覆盖文字和上下留白。 */
export function Options({ x, y, w, items, control, selected, at = 'end' }: {
    x: number;
    y: number;
    w: number;
    items: string[];
    control: string;
    selected: number;
    at?: 'start' | 'end' | 'keep';
}) {
    const step = w / items.length;
    return _jsx("g", { children: items.map((label, i) => {
            const cx = x + step * (i + .5), on = i === selected;
            return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": cx, "y": y, "width": step - 8, "size": 17, "text": label, "tone": on ? blue : muted, "strong": on }), on && _jsx(Guide, { "x": cx - 13, "y": y + 8, "u": cx + 13, "v": y + 8, "color": blue, "dash": false, "width": 2.5 }), _jsx(Tap, { "x": cx, "y": y - 5, "w": step, "h": 40, "label": label, "value": i, "control": control, "at": at })] });
        }) });
}
/** 一个方格区只占一次 Tab。点任一格、拖过格子和键盘四向移动，都改变同一个从 0 起的编号。 */
export function CellPicker({ x, y, w, h, cols, rows, control, label, at = 'keep' }: {
    x: number;
    y: number;
    w: number;
    h: number;
    cols: number;
    rows: number;
    control: string;
    label: string;
    at?: 'keep' | 'end' | 'start';
}) {
    const hand = useContext(Hand), pressed = useRef<number | null>(null);
    if (!hand)
        return null;
    const now = hand.p[control]!, col = now % cols, row = Math.floor(now / cols);
    const index = (i: number, j: number) => Math.min(cols - 1, Math.max(0, i)) + cols * Math.min(rows - 1, Math.max(0, j));
    const select = (el: SVGRectElement, u: number, v: number, final: boolean) => {
        const m = el.getScreenCTM();
        if (!m)
            return;
        const z = new DOMPoint(u, v).matrixTransform(m.inverse());
        hand.change(control, index(Math.floor((z.x - x) * cols / w), Math.floor((z.y - y) * rows / h)), at, final ? 'drop' : 'move');
    };
    return _jsx("rect", { "x": x, "y": y, "width": w, "height": h, "fill": "transparent", "stroke": "transparent", "className": "dt2-lab-drag", "tabIndex": 0, "data-grab": control, "role": "slider", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": cols * rows - 1, "aria-valuenow": now, "aria-valuetext": hand.zh ? `第 ${row + 1} 行，第 ${col + 1} 列` : `row ${row + 1}, column ${col + 1}`, "onPointerDown": e => {
            if (!e.isPrimary || e.button !== 0)
                return;
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.focus({ preventScroll: true });
            e.currentTarget.setPointerCapture(e.pointerId);
            pressed.current = e.pointerId;
            hand.change(control, now, 'keep', 'hold');
            select(e.currentTarget, e.clientX, e.clientY, false);
        }, "onPointerMove": e => { if (pressed.current === e.pointerId)
            select(e.currentTarget, e.clientX, e.clientY, false); }, "onPointerUp": e => { if (pressed.current === e.pointerId) {
            pressed.current = null;
            select(e.currentTarget, e.clientX, e.clientY, true);
        } }, "onLostPointerCapture": e => { if (pressed.current === e.pointerId) {
            pressed.current = null;
            hand.change(control, now, at, 'cancel');
        } }, "onKeyDown": e => {
            const k = e.key, v = k === 'ArrowRight' ? index(col + 1, row) : k === 'ArrowLeft' ? index(col - 1, row) : k === 'ArrowUp' ? index(col, row - 1) : k === 'ArrowDown' ? index(col, row + 1) :
                k === 'Home' ? 0 : k === 'End' ? cols * rows - 1 : null;
            if (v === null)
                return;
            e.preventDefault();
            e.stopPropagation();
            hand.change(control, v, at, 'drop');
        } });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */