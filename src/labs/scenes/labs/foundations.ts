// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/foundations.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {pairWord,square} from "../../../core/model/lecture/labs/foundations.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Godel,Quantifiers} from "./foundations-logic.js";
import {Cantor,Ordinal} from "./foundations-set.js";
import {Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap,Tile} from "./step-paper.js";
function Route({ x, y, u, v, t, tone }: {
    x: number;
    y: number;
    u: number;
    v: number;
    t: number;
    tone: string;
}) {
    const z = Math.max(0, Math.min(t, 1)), px = x + z * (u - x), py = y + z * (v - y);
    return _jsxs("g", { children: [z < 1 && _jsx(Guide, { "x": x, "y": y, "u": u, "v": v, "color": faint }), z > 0 && _jsx(Arrow, { "x1": x, "y1": y, "x2": px, "y2": py, "color": tone, "width": 2.6 }), z > 0 && z < 1 && _jsx("circle", { "cx": px, "cy": py, "r": 4.5, "fill": tone, "stroke": paper, "strokeWidth": 1.6 })] });
}
// 右上角和左上角查的未必是同一个 η。用相应的颜色连接表项、路线和各自的终点。
function Naturality({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), a = square(p), n = a.now;
    const x = compact ? 31 : 55, r = compact ? 152 : 279, u = compact ? 144 : 119, y = compact ? 247 : 204;
    const second = r - (compact ? 56 : 75), tile = compact ? 44 : 58;
    const top = t >= 2, bottom = t >= 4, end = t >= 6;
    const dx = compact ? 40 : 59, dy = compact ? 37 : 31;
    const X = (i: number) => (compact ? 243 : 420) + i * dx, Y = (j: number) => (compact ? 142 : 122) + j * dy;
    const maps = zh ? ['常值 0', '恒等', '对调', '常值 1'] : ['Always 0', 'Identity', 'Flip', 'Always 1'];
    const etaY = compact ? 70 : 61, selected = n.f * 4 + n.w, matched = a.all.length - a.errors.length;
    const local = zh ? '先向右得 ' + n.right + '，先向下得 ' + n.bottom : 'Right first ' + n.right + '   ·   Down first ' + n.bottom;
    const status = end ? (a.natural ? (zh ? '自然变换' : 'Natural transformation') : (zh ? '不是自然变换' : 'Not natural')) : local;
    const id = (zh ? '保持恒等 ' : 'Identity ') + (a.id ? '✓' : '×');
    const composition = zh ? '复合失败 ' + a.failed + ' / 64' : 'Composition errors ' + a.failed + '/64';
    const applying = zh ? ['F 逐项作用', 'F 映射后交换'] : ['F maps each', 'F maps then swaps'];
    return _jsxs("g", { children: [_jsx(Options, { "x": 4, "y": 21, "w": w - 8, "selected": p.map!, "control": "map", "items": maps }), a.eta.map((v, i) => {
                const cx = w * (.129 + i * .247), word = pairWord(i) + ' → ' + v;
                const upper = i === n.top && t >= 1, lower = i === n.w && t >= 2;
                const tone = upper ? blue : lower ? teal : muted;
                return _jsxs("g", { "key": i, children: [_jsx(Tile, { "x": cx, "y": etaY, "h": 32, "w": Math.min(w * .228, 123), "value": word, "word": 'η  ' + word, "id": 'map' + i, "tone": tone, "lit": upper || lower, "size": 16 }), upper && lower && _jsx(Guide, { "x": cx - 17, "y": etaY + 12, "u": cx + 17, "v": etaY + 12, "color": teal, "width": 2.5, "dash": false }), _jsx(Tap, { "x": cx, "y": etaY, "h": 40, "w": w * .244, "label": 'η ' + word, "control": 'v' + i, "value": 1 - v })] });
            }), _jsx(Route, { "x": x + tile / 2 + 1, "y": u, "u": r - tile / 2 - 1, "v": u, "t": t, "tone": blue }), _jsx(Route, { "x": r, "y": u + 18, "u": r, "v": y - 18, "t": t - 1, "tone": blue }), _jsx(Route, { "x": x, "y": u + 18, "u": x, "v": y - 18, "t": t - 2, "tone": teal }), _jsx(Route, { "x": x + 19, "y": y, "u": second - 18, "v": y, "t": t - 3, "tone": teal }), _jsx(Tag, { "x": (x + r) / 2, "y": u - 10, "size": 16, "color": blue, children: "F(f)" }), _jsx(Tag, { "x": r - 15, "y": (u + y) / 2 + 5, "size": 18, "color": blue, children: "\u03B7" }), _jsx(Tag, { "x": x - 15, "y": (u + y) / 2 + 5, "size": 18, "color": teal, children: "\u03B7" }), _jsx(Tag, { "x": (x + second) / 2, "y": y - (compact ? 24 : 12), "size": 16, "color": teal, children: "G(f)" }), _jsx(Tile, { "x": x, "y": u, "w": tile, "h": 34, "value": pairWord(n.w), "id": "start", "word": (zh ? '输入 ' : 'Input ') + pairWord(n.w), "tone": ink }), _jsx(Tap, { "x": x, "y": u, "w": compact ? 53 : 68, "h": 46, "value": (n.w + 1) % 4, "label": zh ? '换输入对' : 'Next pair', "control": "pair" }), _jsx(Tile, { "x": r, "y": u, "w": tile, "h": 34, "value": t >= 1 ? pairWord(n.top) : '?', "id": "pair", "word": 'F(f)  ' + (t >= 1 ? pairWord(n.top) : '?'), "tone": blue }), _jsx(Tile, { "x": x, "y": y, "w": 34, "h": 34, "value": t >= 3 ? n.left : '?', "id": "down", "word": 'η  ' + (t >= 3 ? n.left : '?'), "tone": teal }), _jsx(Tile, { "x": second, "y": y, "w": 32, "h": 34, "value": bottom ? n.bottom : '?', "id": "bottom", "word": 'G(f)  ' + (bottom ? n.bottom : '?'), "tone": teal }), _jsx(Tile, { "x": r, "y": y, "w": 32, "h": 34, "value": top ? n.right : '?', "id": "right", "word": 'η  ' + (top ? n.right : '?'), "tone": blue }), bottom && _jsx(Tag, { "x": (second + r) / 2, "y": y + 6, "color": n.same ? teal : warm, "strong": true, "size": 19, children: n.same ? '=' : '≠' }), _jsx(Tag, { "x": X(-1), "y": Y(0) - dy * .83, "color": muted, "size": 16, children: "f" }), seq(4).map(i => _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": X(i), "y": Y(0) - dy * .83, "color": i === n.w ? ink : muted, "size": 16, "strong": i === n.w, children: pairWord(i) }), _jsx(Label, { "x": X(-1), "y": Y(i) + 5.5, "text": ['0', 'id', '↔', '1'][i]!, "tone": i === n.f ? ink : muted, "width": dx - 4, "size": 16, "strong": i === n.f })] })), a.all.map((c, i) => {
                const cx = X(c.w), cy = Y(c.f), here = i === selected, known = here ? bottom : i < Math.floor((t - 4) * 8);
                const tone = known ? c.same ? teal : warm : muted;
                const word = maps[c.f] + ' · ' + pairWord(c.w) + (known ? ' · ' + c.right + (c.same ? ' = ' : ' ≠ ') + c.bottom : '');
                return _jsxs("g", { "key": i, ...spot('case' + i, word), children: [here && _jsx("rect", { "x": cx - dx * .42, "y": cy - dy * .43, "width": dx * .84, "height": dy * .86, "stroke": blue, "strokeWidth": 2.1, "rx": 5, "fill": blue, "fillOpacity": .08 }), known ? _jsx(Tag, { "x": cx, "y": cy + 6, "size": 19, "color": tone, "strong": true, children: c.same ? '=' : '≠' }) : _jsx("circle", { "cx": cx, "cy": cy, "r": 3, "fill": faint }), _jsx(Tap, { "x": cx, "y": cy, "w": dx - 2, "h": dy - 1, "control": "pair", "value": c.w, "second": { key: 'map', value: c.f }, "label": word })] });
            }), _jsx(Options, { "x": 4, "y": compact ? 303 : 254, "w": w - 8, "selected": p.swap!, "control": "swap", "items": applying }), _jsx(Label, { "x": w / 2, "y": compact ? 343 : 282, "width": w - 12, "tone": a.id && !a.failed ? muted : warm, "size": 16, "text": id + (zh ? '   ·   ' : ' · ') + composition, "id": "identity" }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 17 : 10), "width": w - 14, "tone": end ? a.natural ? teal : warm : bottom && !n.same ? warm : ink, "size": 17, "strong": true, "text": end ? (a.errors.length ? (zh ? '不交换 ' : 'Disagree ') + a.errors.length : (zh ? '两路相同 ' : 'Agree ') + matched) + (zh ? ' / 16   ·   ' : '/16 · ') + status : bottom ? status : (zh ? '点上表改 η，点方格换输入和 f' : 'Edit η. Tap a cell for f and input.'), "id": "law" })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    quantifiers: Quantifiers, godel: Godel, cantor: Cantor, ordinal: Ordinal, naturality: Naturality,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */