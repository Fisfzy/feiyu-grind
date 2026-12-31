// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/drag.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { controlText } from "../../../core/model/lecture/physics/controls.js";
import type { Control, Params } from "../../../core/model/lecture/physics/types.js";
/** 碰的是图里的物体；改的仍是下面那把尺。同一组约束、同一个时钟，不另算一套动画。 */
import type { KeyboardEvent, PointerEvent, ReactNode } from "../../runtime/index.js";
import { createContext, useContext, useRef } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
// 以原来的整格为基准，扩大下限不移动旧刻度。非整格的题面按方向键先到相邻一格。
export const onScale = (c: Control, n: number): boolean => [c.min, c.max, n, c.notch ?? n].every(v => Math.abs((v - c.initial) / c.step - Math.round((v - c.initial) / c.step)) < 1e-8);
export function snapToScale(c: Control, value: number, direction = 0): number {
    const index = (value - c.initial) / c.step;
    const grid = direction > 0 ? Math.floor(index + 1e-8) : direction < 0 ? Math.ceil(index - 1e-8) : Math.round(index);
    if (!direction && (value <= c.min || value >= c.max))
        return value <= c.min ? c.min : c.max;
    const next = Math.max(c.min, Math.min(c.max, Number((c.initial + grid * c.step).toFixed(10))));
    // 保留原有刻度。在它们之间补一站，方向键能停在这里，再按能继续，来回都不会跨过。
    const notch = c.notch;
    if (notch === undefined || notch < c.min || notch > c.max)
        return next;
    if (!direction)
        return Math.abs(value - notch) < Math.abs(value - next) ? notch : next;
    const from = value - direction * c.step;
    const tolerance = 8 * Number.EPSILON * Math.max(Math.abs(value), Math.abs(notch), c.step);
    return (notch - from) * direction > tolerance && (next - notch) * direction >= 0 ? notch : next;
}
export type Where = 'start' | 'end' | 'keep' | 'release' | 'opposite';
type Gesture = 'hold' | 'move' | 'drop' | 'cancel' | 'pick';
export interface Hands {
    zh: boolean;
    controls: Control[];
    p: Params;
    t: number;
    duration: number;
    tick: string;
    change: (key: string, value: number, at: Where, gesture: Gesture, second?: {
        key: string;
        value: number;
    }) => void;
}
export const Hand = createContext<Hands | null>(null);
interface Handle {
    cx: number;
    cy: number;
    /** 两处把手指向同一条件且重叠时，次把手可用 0 暂停命中。保留节点以完成已按住的手势。 */
    r?: number;
    control: string;
    value: (x: number, y: number) => number;
    at?: Where | ((x: number, y: number) => Where);
    label?: string;
    /** 键改变会让节点重排时，继续使用按下那一帧的映射。 */
    fixed?: boolean;
    /** 二维起点同时改两把尺，键盘左右调横轴，上下调纵轴。 */
    vertical?: {
        control: string;
        value: (x: number, y: number) => number;
    };
}
interface Hold {
    id: number;
    dx: number;
    dy: number;
    last: number;
    at: Where;
    vertical: Handle['vertical'];
    second?: {
        key: string;
        value: number;
    };
    read: Handle['value'];
    inverse: DOMMatrix;
}
/** 留住按下时的坐标系和偏移。手指不必正好按在圆心，转动中的尺子也不会追着指尖跑。 */
export function Drag({ cx, cy, r = 26, control, value, at = 'keep', label, fixed, vertical }: Handle): ReactNode {
    const hand = useContext(Hand);
    const held = useRef<Hold | null>(null);
    if (!hand)
        return null;
    const clock = control === 'time';
    const c = hand.controls.find(({ key }) => key === control);
    if (!clock && !c)
        return null;
    const now = clock ? hand.t : hand.p[control]!;
    const min = c?.min ?? 0, max = c?.max ?? hand.duration;
    const step = c?.step ?? max / 100;
    const name = label ?? (c ? (hand.zh ? c.label : c.en) : (hand.zh ? '实验进度' : 'Experiment progress'));
    const v = vertical && hand.controls.find(a => a.key === vertical.control);
    const amount = c ? `${controlText(now, c.step)} ${c.unit}`.trim() : hand.tick;
    const where = (x: number, y: number): Where => typeof at === 'function' ? at(x, y) : at;
    const key = (e: KeyboardEvent): void => {
        const steps = e.shiftKey ? 10 : 1;
        switch (e.key) {
            case 'ArrowLeft':
            case 'ArrowDown':
            case 'ArrowRight':
            case 'ArrowUp':
            case 'Home':
            case 'End':
            case 'PageUp':
            case 'PageDown': break;
            default: return;
        }
        e.preventDefault();
        e.stopPropagation();
        const dir = e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'PageDown' ? -1 : 1;
        if (v && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            const current = hand.p[v.key]!;
            hand.change(v.key, snapToScale(v, current + dir * steps * v.step, dir), where(cx, cy), 'drop');
            return;
        }
        const target = e.key === 'Home' ? min : e.key === 'End' ? max :
            now + dir * step * (e.key.startsWith('Page') ? 10 : steps);
        hand.change(control, c ? snapToScale(c, target, e.key.startsWith('Arrow') ? dir : 0) : target, where(cx, cy), 'drop');
    };
    const start = (e: PointerEvent<SVGCircleElement>): void => {
        if (held.current || !e.isPrimary || e.button !== 0)
            return;
        const el = e.currentTarget, matrix = el.getScreenCTM();
        if (!matrix)
            return;
        e.preventDefault();
        e.stopPropagation();
        el.focus({ preventScroll: true });
        el.setPointerCapture(e.pointerId);
        const inverse = matrix.inverse();
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(inverse);
        held.current = { vertical, read: value, id: e.pointerId, dx: cx - pt.x, dy: cy - pt.y, last: now, at: where(cx, cy), inverse };
        hand.change(control, now, 'keep', 'hold');
    };
    const move = (e: PointerEvent<SVGCircleElement>): void => {
        const h = held.current;
        if (!h || e.pointerId !== h.id)
            return;
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(h.inverse);
        const x = pt.x + h.dx, y = pt.y + h.dy;
        const next = (fixed ? h.read : value)(x, y);
        if (!Number.isFinite(next))
            return;
        const other = fixed ? h.vertical : vertical;
        if (other) {
            const value = other.value(x, y);
            if (!Number.isFinite(value))
                return;
            h.second = { key: other.control, value };
        }
        h.last = next;
        h.at = where(x, y);
        hand.change(control, next, h.at, 'move', h.second);
    };
    const finish = (e: PointerEvent<SVGCircleElement>): void => {
        const h = held.current;
        if (!h || e.pointerId !== h.id)
            return;
        held.current = null;
        hand.change(control, h.last, h.at, e.type === 'pointerup' ? 'drop' : 'cancel', h.second);
    };
    return _jsx("circle", { "className": "dt2-lab-drag", "cx": cx, "cy": cy, "r": r, "fill": "transparent", "stroke": "transparent", "tabIndex": r ? 0 : -1, "aria-hidden": !r || undefined, "role": "slider", "data-grab": r ? control : undefined, "aria-label": name, "aria-valuemin": min, "aria-valuemax": max, "aria-valuenow": now, "aria-valuetext": v ? amount + ' · ' + (hand.zh ? v.label : v.en) + ' ' + controlText(hand.p[v.key]!, v.step) : amount, "onKeyDown": key, "onPointerDown": start, "onPointerMove": move, "onPointerUp": finish, "onPointerCancel": finish, "onLostPointerCapture": finish, children: _jsx("title", { children: hand.zh ? `拖动调整${name}` : `Drag to change ${name}` }) });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */