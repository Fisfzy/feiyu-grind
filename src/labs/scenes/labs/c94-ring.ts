// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c94-ring.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {relocate,ringFilm,tokens} from "../../../core/model/lecture/labs/distributed.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,Arrow,blue,faint,ink,muted,paper,type SceneProps,seq,spot,Tag,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Scale,Tap} from "./step-paper.js";
function walk(key: number, destination: number) {
    const distance = (destination - key + 12) % 12;
    return seq(distance + 1).map(j => (key + j) % 12);
}
// Old and new paths start at the same key and include the start itself.
export function Ring({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), hidden = waitingForMark(mark);
    const slot = p.slot!, busy = tokens.includes(slot), data = relocate(p);
    const { n, count } = ringFilm.at(p, hidden || busy ? 0 : t).now;
    const moved = data.slice(0, n).filter(e => e.old !== e.now);
    const trace = n === 12 ? moved[0] : data[n - 1], owners = [...tokens, slot];
    const changed = trace && trace.old !== trace.now;
    const r = compact ? 107 : mark ? 94 : 111, x = compact ? w / 2 : 158, y = compact ? 151 : mark ? 135 : 155;
    const point = (k: number, d: number) => {
        const angle = k * Math.PI / 6;
        return [x + d * Math.sin(angle), y - d * Math.cos(angle)] as const;
    };
    const arc = (from: number, to: number, radius: number) => 'M' + point(from, radius).join(' ') + ' A' + radius + ' ' + radius + ' 0 0 1 ' + point(to, radius).join(' ');
    const route = (k: number, dest: number, distance: number, tone: string) => {
        const length = (dest - k + 12) % 12, [u, v] = point(k, distance);
        const [a, b] = point(dest - .27, distance), [c, e] = point(dest, distance);
        return _jsxs("g", { children: [_jsx("circle", { "cx": u, "cy": v, "r": 3.3, "fill": tone }), length > 0 && _jsxs("g", { children: [_jsx("path", { "d": arc(k, dest - .2, distance), "stroke": tone, "strokeWidth": 2.4, "fill": "none" }), _jsx(Arrow, { "x1": a, "y1": b, "x2": c, "y2": e, "color": tone, "width": 2.5 })] })] });
    };
    const base = compact ? 200 : 465, wide = compact ? w - 18 : 328;
    const summary = compact ? 318 : mark ? 76 : 95;
    const progress = (zh ? '已查 ' : 'Checked ') + n + '/12';
    const pick = (zh ? '把 D 放到 ' : 'Move D to ');
    const line = (idx: number) => walk(trace!.key, owners[idx]!).join(' → ') + '  (' + 'ABCD'[idx] + ')';
    return _jsxs("g", { children: [_jsx("circle", { "cx": x, "cy": y, "r": r, "fill": "none", "stroke": faint, "strokeWidth": 3 }), moved.length > 0 && _jsx("path", { "d": arc(moved[0]!.key - .4, moved.at(-1)!.key + .4, r), "fill": "none", "stroke": warm, "strokeWidth": 11, "strokeOpacity": .54, "strokeLinecap": "round" }), trace && _jsxs("g", { children: [route(trace.key, owners[trace.old]!, r - 26, blue), changed && route(trace.key, slot, r - 41, warm)] }), data.map(({ key, old, now }) => {
                const idx = key === slot && !busy ? 3 : tokens.indexOf(key), seen = key < n, move = seen && old !== now;
                const [u, v] = point(key, r), [a, b] = point(key, r + (key % 3 ? 40 : compact ? 33 : 30));
                const tone = move || idx === 3 ? warm : idx >= 0 ? blue : seen ? ink : muted;
                const word = (zh ? '键 ' : 'Key ') + key + ' → ' + 'ABCD'[seen ? now : old];
                return _jsxs("g", { "key": key, children: [_jsxs("g", { ...spot('slot' + key, word), children: [move && _jsx("rect", { "x": u - 18, "y": v - 17, "width": 36, "height": 34, "rx": idx < 0 ? 17 : 5, "fill": paper }), _jsx("rect", { "x": u - 18, "y": v - 17, "width": 36, "height": 34, "rx": idx < 0 ? 17 : 5, "fill": move ? amber : paper, "stroke": tone, "strokeWidth": move || idx >= 0 ? 2.5 : 1.5, "strokeDasharray": idx < 0 && !seen ? '4 3' : undefined }), _jsx(Tag, { "x": u, "y": v + 6, "color": tone, "strong": move || key === trace?.key, "size": 18, children: key }), idx >= 0 && _jsx(Tag, { "x": a, "y": b + 6, "color": idx === 3 ? warm : blue, "strong": true, children: 'ABCD'[idx] })] }), idx < 0 && _jsx(Tap, { "x": u, "y": v, "w": compact ? 44 : 39, "h": compact ? 44 : 39, "control": "slot", "value": key, "label": pick + key })] });
            }), hidden || busy ? _jsxs("g", { children: [_jsx(Label, { "x": x, "y": y - 8, "width": r * 1.44, "text": busy ? (zh ? slot + ' 号格已占用' : 'Slot ' + slot + ' taken') : (zh ? '顺时针 ↻' : 'Clockwise ↻'), "id": "key", "strong": true }), _jsx(Label, { "x": x, "y": y + 21, "width": r * 1.46, "size": 17, "text": busy ? (zh ? '换个空格' : 'Pick a free slot') : (zh ? '包含起点' : 'Include start'), "tone": muted })] }) : _jsxs("g", { children: [_jsx(Label, { "x": x, "y": y - 8, "width": 1.04 * r, "text": progress, "id": "checked", "size": 16.5 }), _jsx(Label, { "x": x, "y": y + 20, "width": r, "text": (zh ? '已搬 ' : 'Moved ') + count, "id": "moved", "tone": count ? warm : ink, "strong": true, "size": 20 })] }), trace ? _jsxs("g", { children: [!compact && _jsx(Label, { "x": base, "y": summary - 40, "width": wide, "size": 18, "strong": true, "text": (zh ? '从键 ' : 'Start at key ') + trace.key + (zh ? ' 顺时针找' : ' · clockwise') }), _jsx(Label, { "x": base, "y": summary, "width": wide, "text": (zh ? '原来\u3000' : 'Before\u3000') + line(trace.old), "tone": blue, "id": "oldRoute", "size": 18 }), _jsx(Label, { "x": base, "y": summary + (compact ? 26 : 43), "width": wide, "size": 18, "tone": changed ? warm : ink, "strong": true, "id": "key", "text": changed ? (zh ? '现在\u3000' : 'Now\u3000') + line(trace.now) : (zh ? '仍交给 ' : 'Still owned by ') + 'ABCD'[trace.now] }), (!compact || !mark) && _jsx(Label, { "x": base, "y": compact ? 382 : summary + 100, "width": wide, "size": 17, "tone": muted, "id": "transferred", "text": moved.length ? (zh ? '移给 D 的键\u3000' : 'Keys to D\u3000') + moved.map(e => e.key).join(' · ') : (zh ? '还没遇到需要移交的键' : 'No changed key yet') }), !compact && !mark && _jsx(Label, { "x": base, "y": h - 27, "width": wide, "size": 16, "tone": muted, "text": zh ? '点任一圆格，改变 D 的位置' : 'Tap a round slot to move D' })] }) : _jsxs("g", { children: [_jsx(Label, { "x": base, "y": summary + (compact ? 13 : 41), "width": wide, "size": 18, "strong": true, "text": busy ? (zh ? '点圆格给 D 换个位置' : 'Tap a round slot to move D') :
                            (zh ? '方格有机器，圆格只有键' : 'Squares hold nodes · circles hold keys only') }), !compact && !busy && _jsx(Label, { "x": base, "y": summary + 88, "width": wide, "size": 17, "tone": muted, "text": hidden ? (zh ? '对照有 D 和没有 D 的两次走法' : 'Trace each route with and without D') : (zh ? '从 0 号键开始检查' : 'Start with key 0') })] }), mark && _jsx(Scale, { "w": w, "y": h - 34, "n": 13, "start": 0, "answer": n === 12 ? count : -1 })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */