// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-tree.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type { treeFilm, TreeSlot } from "../../../core/model/lecture/labs/structures-tree.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { amber, blue, muted, paper, type SceneProps,spot, teal, warm } from "./paper.js";
import { mix, ramp,Tap } from "./step-paper.js";
type Frame = ReturnType<typeof treeFilm.at>['now'];
export interface Trace {
    p: SceneProps['p'];
    keys: number[];
    built: TreeSlot[];
    a: Frame;
    next: Frame;
    f: number;
    fast: boolean;
}
const print = 'var(--lab-print)';
const edge = 'color-mix(in srgb, var(--lab-print) 38%, var(--lab-paper))';
const ink = 'color-mix(in srgb, var(--lab-print) 68%, var(--lab-ink))';
// 深色主题的黄标是半透明的。在实色底上印，别让连线穿过数字。
const goldInk = 'color-mix(in srgb, var(--lab-print) 12%, #10295e)';
export function Print({ uid }: {
    uid: string;
}) {
    return _jsx("defs", { children: _jsx("pattern", { "id": uid + '-shade', "width": 4, "height": 4, "patternUnits": "userSpaceOnUse", "patternTransform": "rotate(28)", children: _jsx("circle", { "cx": 2, "cy": 2, "r": .85, "fill": paper }) }) });
}
export function Sequence({ x, y, w, keys, active, id, zh, large = false }: {
    x: number;
    y: number;
    w: number;
    keys: number[];
    active: number;
    id: string;
    zh: boolean;
    large?: boolean;
}) {
    const units = keys.map(n => Math.max(2, String(n).length));
    const total = units.reduce((sum, n) => sum + n, 0);
    const size = Math.min(large ? 25 : 17, (w - keys.length * 3) / (.57 * total));
    const offsets = [0];
    for (const n of units)
        offsets.push(offsets.at(-1)! + 3 + (w - keys.length * 3) * n / total);
    return _jsx("g", { children: keys.map((key, i) => {
            const dx = offsets[i + 1]! - offsets[i]!, cx = x + offsets[i]! + dx / 2, hot = active === i;
            return _jsxs("g", { "key": i, ...spot(id + 'input-' + i, (zh ? '第 ' : 'Input ') + (i + 1) + ' · ' + key), children: [hot && _jsx("path", { "d": `M${cx - dx * .37} ${y + 5}l${dx * .74} -1`, "stroke": blue, "strokeWidth": 2.5 }), _jsx("text", { "x": cx, "y": y, "textAnchor": "middle", "fontSize": size, "fontWeight": hot ? 710 : 560, "fill": hot ? blue : i < active ? muted : ink, children: key })] });
        }) });
}
function layout(slots: TreeSlot[], w: number, top: number, bottom: number, small: boolean) {
    const max = Math.max(1, ...slots.map(v => v.depth));
    const dx = (w - (small ? 66 : 96)) / Math.max(3, slots.length - 1);
    const dy = Math.min((bottom - top) / max, small ? 85 : 104);
    const points = new Map<number, {
        x: number;
        y: number;
    }>();
    slots.forEach((n, i) => points.set(n.key, {
        x: w / 2 + (i - (slots.length - 1) / 2) * dx,
        y: (top + bottom - max * dy) / 2 + n.depth * dy,
    }));
    return points;
}
// 数字优先写在根旁的空白处。任一连线或节点进入这块区域时，退回输入行末。
export function scoreCorner(slots: TreeSlot[], w: number, top: number, bottom: number, width: number) {
    const points = layout(slots, w, top, bottom, true);
    const y = top + 22;
    for (const side of [1, -1]) {
        const margin = (x: number) => side === 1 ? w - x : x;
        const clear = slots.every(n => {
            const v = points.get(n.key)!;
            if (v.y < y + 21 && margin(v.x) < width + 34)
                return false;
            if (n.up === null)
                return true;
            const u = points.get(n.up)!;
            return u.y > y || margin(mix(u.x, v.x, Math.min(1, (y - u.y) / (v.y - u.y)))) > width + 15;
        });
        if (clear)
            return side === 1 ? w - width / 2 - 14 : width / 2 + 14;
    }
}
interface Diagram {
    run: Trace;
    id: string;
    uid: string;
    w: number;
    top: number;
    bottom: number;
    action: string;
    zh: boolean;
    small: boolean;
}
export function Branches({ run, id, uid, w, top, bottom, action, zh, small }: Diagram) {
    const { a, next, built, keys, p, f } = run, build = a.stage === 'build', replace = a.stage === 'replace';
    const edit = next.stage === 'finish' && a.stage !== 'finish' && p.mode !== 0;
    const from = layout(build ? built : a.slots, w, top, bottom, small);
    const to = edit ? layout(next.slots, w, top, bottom, small) : from;
    const move = ramp(f);
    const xy = (key: number) => {
        const v = from.get(key)!, u = to.get(key) ?? v;
        return { x: mix(v.x, u.x, move), y: mix(v.y, u.y, move) };
    };
    const finished = a.stage === 'finish', missing = finished && !a.found && p.mode !== 1;
    const path = build && a.used === keys.length ? [] : a.path;
    const tip = path.at(-1);
    const step = a.stage === 'seek' && !a.found ? next.path[path.length] : undefined;
    const radius = small ? 15.5 : 20;
    const spacing = (w - (small ? 66 : 96)) / Math.max(3, (build ? built : a.slots).length - 1);
    const add = p.mode === 1 && finished && !a.found;
    const handoff = p.mode === 2 && finished && a.found && built.some(n => n.up === p.key);
    const route = replace ? teal : blue;
    const actionName = id ? (zh ? '对照树 · ' : 'Other tree · ') : '';
    const pathName = actionName + (zh ? '经过 ' : 'Visited ') + path.join(' → ');
    return _jsxs("g", { children: [!a.slots.length && _jsx("text", { "x": w / 2, "y": (top + bottom) / 2 + 7, "textAnchor": "middle", "fontSize": 24, "fill": muted, children: "\u2205" }), a.slots.map(n => {
                if (n.up === null)
                    return null;
                const u = xy(n.up), v = xy(n.key);
                const traced = path.includes(n.key) && path.includes(n.up), moving = n.key === step;
                const link = edit && (!to.has(n.key) || !to.has(n.up)) ? Math.max(0, 1 - move * 2) : 1;
                // 窄屏上折返的长边可能压到孙节点。向上让开一段，短边和普通树仍用直线。
                const span = Math.abs(v.x - u.x) / spacing;
                const lift = span > 1.5 ? Math.max(0, 21 - (v.y - u.y) * (1 + 1 / span)) * span * span / (2 * (span - 1)) : 0;
                const bend = lift > 0 ? `Q${(u.x + v.x) / 2} ${(u.y + v.y) / 2 - Math.min(top > 50 ? 22 : 36, lift)}` : 'L';
                const line = `M${u.x} ${u.y}${bend} ${v.x} ${v.y}`;
                return _jsxs("g", { "key": n.key, "opacity": link, children: [_jsx("path", { "d": line, "stroke": traced ? route : edge, "strokeWidth": traced ? (small ? 3.8 : 4.5) : 1.9, ...(traced ? spot(id + 'trace-' + n.key, pathName, 'line') : {}) }), moving && _jsx("path", { "d": line, "stroke": route, "pathLength": 1, "strokeDasharray": `${move} 1`, "strokeWidth": small ? 3.8 : 4.5 })] });
            }), a.slots.map(n => {
                if (!to.has(n.key) && move >= .5)
                    return null;
                const { x, y } = xy(n.key), on = path.includes(n.key), last = n.key === tip;
                const target = last && (replace || add || handoff || (p.mode !== 2 && a.found));
                const exiting = p.mode === 2 && a.found && n.key === p.key;
                const hot = last && !target && (missing || !finished);
                const fill = target ? amber : exiting ? warm : on ? route : paper;
                const outline = exiting || missing && last ? warm : target ? print : on ? route : edge;
                const rx = Math.max(radius, Math.min((spacing - 4) / 2, String(n.key).length * 4.8 + 5));
                const size = Math.min(small ? 18 : 21, (rx * 2 - 5) / (.56 * String(n.key).length));
                const word = actionName + (zh ? `键 ${n.key}，深度 ${n.depth}` : `Key ${n.key}, depth ${n.depth}`);
                const keyLabel = actionName + action + ' ' + n.key;
                const r = radius;
                return _jsxs("g", { "key": n.key, "transform": `translate(${x} ${y})`, "opacity": to.has(n.key) ? 1 : Math.max(0, 1 - move * 2), children: [_jsxs("g", { ...spot(id + 'node-' + n.key, word), children: [_jsx("ellipse", { "rx": rx, "ry": r, "cy": 2.2, "fill": outline, "opacity": .19 }), target && _jsx("ellipse", { "rx": rx, "ry": r, "fill": "var(--lab-ochre)" }), _jsx("ellipse", { "rx": rx, "ry": r, "fill": fill, "stroke": on && !target && !exiting ? print : outline, "strokeWidth": on ? 1.9 : 1.6 }), on && _jsx("path", { "d": `M${-rx * .93} ${r * .36} A${rx} ${r} 0 0 0 ${rx * .99} ${-r * .12} Q${rx * .12} ${r * 1.16} ${-rx * .93} ${r * .36}Z`, "fill": `url(#${uid}-shade)`, "opacity": .45 }), target && _jsx("ellipse", { "rx": rx + 3.4, "ry": r + 3.4, "stroke": print, "strokeWidth": 1.2, "fill": "none" }), hot && _jsx("path", { "d": `M-4 ${-r - 7}h8l-4 5z`, "fill": outline }), _jsx("text", { "y": size * .34, "textAnchor": "middle", "fontWeight": on ? 720 : 520, "fontSize": size, "className": "dt2-lab-bare", "fill": target ? goldInk : on ? paper : muted, children: n.key })] }), _jsx(Tap, { "x": 0, "y": 0, "w": Math.min(spacing - 1, Math.max(small ? 41 : 46, rx * 2)), "h": small ? 39 : 44, "label": keyLabel, "control": "key", "value": n.key })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */