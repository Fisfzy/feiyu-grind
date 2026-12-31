// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/structureslab-bag.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {bagCode,bagFilm,items} from "../../../core/model/lecture/labs/structureslab-bag.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Keycap,line,navy,Pointer,tint} from "./c01-ink.js";
import {ochre,Pick,Txt} from "./p18-ink.js";
import {blue,ink,muted,paper,type SceneProps,seq,spot,teal} from "./paper.js";
import {Tap} from "./step-paper.js";
import {Sheet,useTraceTime} from "./structureslab-sheet.js";
const X = (c: number) => 70 + c * 38;
export function Bag(scene: SceneProps) {
    const { p, t, zh } = scene, frame = bagFilm.at(p, useTraceTime(t)), a = frame.now;
    const W = p.capacity!, list = items(p), current = list[a.item], repeat = !!p.repeat;
    const best = a.row[W]!, marks = bagFilm.clock.marks(p), from = a.proposal?.source;
    const active = a.c >= 0 && current !== undefined, srcColor = a.proposal?.fresh ? teal : ochre;
    let filled = 0;
    return _jsxs(Sheet, { "scene": scene, "program": bagCode(repeat), "frame": frame, "answer": best.score, children: [list.map(({ key, w, v }, k) => {
                const x = 25 + k * 132, on = current?.key === key;
                return _jsxs("g", { "key": key, children: [_jsx(Keycap, { "x": x, "y": 19, "w": 30, "h": 29, "value": key, "kind": on ? 'solid' : 'tint', "tone": navy, "size": 18 }), _jsx(Txt, { "x": x + 65, "y": 20, "w": 90, "size": 16.5, "text": zh ? `重 ${w}\u3000值 ${v}` : `w=${w}  v=${v}`, "c": on ? blue : ink, "bold": true, "id": 'item-' + key }), seq(w).map(j => _jsx("rect", { "key": j, "x": x + 29 + j * 17, "y": 27, "width": 14, "height": 5, "rx": 1, "fill": on ? navy : line })), _jsx(Tap, { "x": x + 44, "y": 19, "w": 125, "h": 37, "control": "time", "at": "keep", "value": marks.find(m => m.key === 'after' + key)!.t, "label": zh ? `看处理完 ${key} 后的表` : `Table after ${key}` })] });
            }), [0, 1].map(k => _jsx(Pick, { "key": k, "x": 71 + k * 136, "y": 59, "w": 136, "size": 16.5, "control": "repeat", "at": "end", "active": p.repeat === k, "value": k, "text": k ? zh ? '可重复  →' : 'Unlimited  →' : zh ? '至多一件  ←' : 'At most 1 ←', "c": teal })), _jsx(Txt, { "x": 341, "y": 59, "w": 103, "text": `W = ${W}`, "size": 18, "bold": true, "c": navy, "id": "limit" }), _jsx(Txt, { "x": 25, "y": 86, "w": 43, "text": "c", "size": 17, "c": muted }), _jsx(Txt, { "x": 25, "y": 112, "w": 45, "text": zh ? '旧值' : 'Old', "size": 16, "c": muted }), _jsx(Txt, { "x": 25, "y": 145, "w": 43, "text": "d", "size": 19, "c": navy, "bold": true }), seq(9).map(c => {
                const x = X(c), inside = c <= W, read = c === from, target = active && c === a.c;
                const touched = a.done.includes(c), v = a.row[c], readOld = read && !a.proposal?.fresh;
                return _jsxs("g", { "key": c, children: [_jsx(Txt, { "x": x, "y": 86, "w": 29, "text": String(c), "size": 16, "bold": target || c === W, "c": target ? blue : c === W ? navy : muted }), inside && _jsx(Txt, { "x": x, "y": 112, "w": 28, "text": String(a.before[c]!.score), "size": 17, "c": readOld ? srcColor : muted, "bold": readOld, "id": 'old-' + c }), v ? _jsxs("g", { "data-cell": c, "data-updated": touched ? '' : undefined, ...spot('bag-' + c, `d[${c}] = ${v.score}  ·  ${v.bag || '∅'}`), children: [_jsx(Keycap, { "x": x, "y": 139, "w": 33, "h": 28, "value": v.score, "size": 17, "kind": readOld ? 'gold' : target || read ? 'solid' : touched || c === W ? 'tint' : 'plain', "tone": target ? blue : touched ? teal : navy }), touched && _jsx("path", { "d": `M${x - 10} 121h20`, "stroke": teal, "strokeWidth": 2.7 })] }) : _jsx("path", { "d": `M${x} 97v53`, "stroke": line, "strokeWidth": 1.5, "strokeDasharray": "2 6" }), _jsx(Tap, { "x": x, "y": 116, "w": 37, "h": 91, "label": (zh ? '容量改为 ' : 'Set capacity to ') + c, "control": "capacity", "value": c, "at": "end" })] });
            }), a.proposal && current && from !== undefined ? _jsxs("g", { ...spot('read-value', `d[${from}] + ${current.v} = ${a.proposal.score}`), children: [_jsx(Pointer, { "x": X(from), "y": 157, "u": X(a.c), "v": 157, "cx": (X(from) + X(a.c)) / 2, "cy": 207, "tone": srcColor, "width": 2.4, "head": 7 }), _jsx(Txt, { "x": (X(from) + X(a.c)) / 2, "y": 172, "w": 36, "text": '+' + current.v, "size": 16, "bold": true, "c": srcColor }), _jsx(Txt, { "x": 50, "y": 181, "w": 94, "size": 16, "text": a.proposal.fresh ? zh ? '读本轮' : 'This pass' : zh ? '读旧值' : 'Old value', "c": srcColor, "bold": true, "id": "source-version" })] }) : _jsx(Txt, { "x": 200, "y": 181, "w": 365, "size": 16, "c": muted, "text": a.op === 'finish' ? zh ? '每格代表 1 个重量单位' : 'One slot per unit of weight' :
                    a.op === 'skip' ? (zh ? '太重，跳过这一种' : 'Too heavy for this capacity') :
                        repeat ? (zh ? '容量从小到大更新' : 'Update from low to high capacity') : (zh ? '容量从大到小更新' : 'Update from high to low capacity') }), _jsx(Txt, { "x": 40, "y": 215, "w": 73, "text": (zh ? '容量 ' : 'At ') + W, "size": 16, "c": navy, "bold": true }), _jsxs("g", { ...spot('packed', `W = ${W} · ${best.bag.split('').join(' + ') || '∅'}`), children: [seq(W).map(i => _jsx("rect", { "key": i, "x": 82 + i * 27, "y": 196, "width": 25, "height": 26, "rx": 3, "fill": paper, "stroke": line, "strokeWidth": 1.4, "strokeDasharray": "3 3" })), !W && _jsx(Txt, { "x": 105, "y": 215, "w": 45, "text": "\u2205", "c": muted, "size": 18 }), [...best.bag].map((letter, i) => {
                        const { w } = list.find(v => v.key === letter)!, x = 82 + filled * 27;
                        filled += w;
                        const tone = letter === 'A' ? navy : letter === 'B' ? teal : ochre;
                        return _jsxs("g", { "key": i, children: [_jsx("rect", { "x": x, "y": 196, "width": 27 * w - 2, "height": 26, "rx": 4, "fill": tint(tone, 12), "stroke": tone, "strokeWidth": 1.8 }), seq(w - 1).map(k => _jsx("path", { "key": k, "d": `M${x + 27 * (k + 1) - 1} 196v4`, "stroke": tone, "strokeWidth": 1.5 })), _jsx(Txt, { "x": x + 13.5 * w - 1, "y": 215, "w": 35, "text": letter, "c": tone, "bold": true })] });
                    })] }), _jsx(Txt, { "x": 350, "y": 215, "w": 83, "text": best.score + (zh ? ' 分' : ' pts'), "size": 19, "bold": true, "c": blue, "id": "bag-score" })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */