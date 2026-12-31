// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-lanes.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {parallel} from "../../../core/model/lecture/labs/systems-cpu.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Keycap,navy,tint} from "./c01-ink.js";
import {blue,Drag,faint,Guide,ink,muted,Pin,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
export function Speedup({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = parallel(p, t), total = p.seconds!, max = Math.max(total, counterpart?.seconds ?? 0);
    const l = compact ? 85 : 119, r = w - (compact ? 87 : 122), unit = (r - l) / max;
    const split = l + a.a * unit, single = l + total * unit, multi = l + a.span * unit, y0 = h * .165, y1 = h * .31;
    const paths = [true, false].filter(v => a.mask.includes(v));
    const step = (w - l - 5) / 8, laneX = (j: number) => l + step * (j + .5), mid = h * .736;
    const txt = (v: number) => clean(v, 5) + ' s';
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .222, "y": 23, "width": w * .436, "text": (zh ? '串行 ' : 'Serial ') + txt(a.a), "size": 18, "tone": warm, "strong": true, "id": "serialTime" }), _jsx(Label, { "x": w * .724, "y": 23, "width": w * .538, "text": (compact && a.n > 9999 ? '' : zh ? '并行 ' : 'Split ') + txt(total - a.a) + ' ÷ ' + a.n, "size": 18, "tone": blue, "strong": true, "id": "share" }), _jsx("path", { "d": `M${split} ${y0 + 10}H${single}L${multi} ${y1 - 10}H${split}Z`, "fill": blue, "fillOpacity": .1 }), _jsx(Guide, { "x": single, "y": y0 + 10, "u": multi, "v": y1 - 10, "color": blue }), [1, a.n].map((n, j) => {
                const y = j ? y1 : y0, end = j ? multi : single, read = j ? a.span : total;
                const label = compact && n > 999 ? (zh ? '多核' : 'Split') : n + (zh ? ' 核' : n === 1 ? ' core' : ' cores');
                return _jsxs("g", { "key": j, ...spot('duration' + j, label + ' · ' + txt(read)), children: [_jsx(Label, { "x": l / 2, "y": y + 6, "width": l - 6, "text": label, "size": 17, "tone": j ? ink : muted, "strong": !!j }), _jsx("rect", { "x": l, "y": y - 10, "width": r - l, "height": 20, "fill": tint(navy, 9) }), _jsx("rect", { "x": l, "y": y - 10, "width": split - l, "height": 20, "fill": warm, "fillOpacity": .86 }), _jsx("rect", { "x": split, "y": y - 10, "width": Math.max(0, end - split), "height": 20, "fill": blue }), _jsx(Label, { "x": (r + w) / 2, "y": y + 6, "width": w - r - 6, "text": txt(read), "size": 18, "strong": true })] });
            }), _jsx(Guide, { "x": split, "y": y0, "u": split, "v": y1 - 10, "color": ink, "dash": false, "width": 1.7 }), _jsx(Pin, { "x": split, "y": y0, "r": 7, "id": "serial", "word": p.serial + '%', "color": ink, "outline": true }), _jsx(Drag, { "cx": split, "cy": y0, "control": "serial", "value": x => 100 * (x - l) / (total * unit), "at": "keep" }), _jsx(Pin, { "x": l + a.now * unit, "y": y1 + 16, "r": 5, "id": "now", "word": txt(a.now), "color": teal }), _jsx(Label, { "x": w * .243, "y": h * .435, "width": w * .477, "text": (zh ? '均分后 ' : 'Per core ') + txt(a.b), "tone": blue, "strong": true, "size": 18, "id": "parallel" }), _jsx(Label, { "x": w * .747, "y": h * .435, "width": w * .486, "text": (zh ? '理想加速比 ' : 'Speedup ') + clean(a.speed, 5) + '×', "tone": navy, "strong": true, "size": 18, "id": "speed" }), _jsx(Guide, { "x": 9, "y": h * .476, "u": w - 9, "v": h * .476, "color": faint, "dash": false }), _jsx(Label, { "x": w * .5, "y": h * .558, "width": w - 18, "text": zh ? '另看 SIMD · 点任一道切换路径' : 'Separate SIMD example · tap a lane', "size": 17, "tone": muted }), paths.map((path, i) => {
                const y = mid + (i - (paths.length - 1) / 2) * h * .139, tone = path ? blue : teal;
                const current = a.b > 0 && a.now >= a.a && a.on === path;
                return _jsxs("g", { "key": +path, children: [_jsx(Label, { "x": l / 2, "y": y + 6, "width": l - 7, "text": zh ? '第 ' + (i + 1) + ' 轮' : 'Issue ' + (i + 1), "id": 'issue' + i, "tone": current ? tone : muted, "size": 17, "strong": current }), a.mask.map((v, j) => {
                            const x = laneX(j), letter = v ? 'A' : 'B';
                            return v === path ? _jsx(Keycap, { "key": j, "x": x, "y": y, "w": step - 7, "h": 31, "value": letter, "id": 'lane' + j, "word": '#' + j + ' · ' + letter, "kind": current ? 'solid' : 'tint', "tone": tone }) : _jsxs("g", { "key": j, children: [_jsx("rect", { "x": x - (step - 7) / 2, "y": y - 15.5, "width": step - 7, "height": 31, "rx": 5, "stroke": faint, "strokeDasharray": "4 4", "fill": tint(muted, 6) }), _jsx(Guide, { "x": x - 6, "y": y, "u": x + 6, "v": y, "color": muted, "dash": false })] });
                        })] });
            }), seq(8).map(j => _jsx(Tap, { "key": j, "x": laneX(j), "y": mid, "w": step, "h": h * .263, "label": '#' + j + ' · ' + (a.mask[j] ? 'A → B' : 'B → A'), "control": "mask", "value": p.mask! ^ 1 << j, "at": "keep" })), _jsx(Label, { "x": w / 2, "y": h - 13, "width": w - 12, "size": 18, "tone": teal, "strong": true, "id": "util", "text": (zh ? '有效槽 ' : 'Used slots ') + '8 / ' + a.paths * 8 + '  =  ' + a.util + '%' })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */