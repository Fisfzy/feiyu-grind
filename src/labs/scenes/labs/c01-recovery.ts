// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-recovery.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {walFilm} from "../../../core/model/lecture/labs/transactions.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Keycap,line,navy,Pointer,tint} from "./c01-ink.js";
import {blue,Guide,muted,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
export function Wal({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), { now: a, end } = walFilm.at(p, t);
    const down = a.i === 6, done = a.i === 7, cut = p.cut!, committed = a.log === 2;
    const old = walFilm.at(p, end - 1).now, after = p.base! + p.change!;
    const x = w * .235, d = w * .757, ram = h * .343, log = h * .607;
    const weak = a.ram === null, flushed = a.lsn === 1;
    const msg = down ? zh ? '内存已清空' : 'Buffer lost' : done ? a.redo ? zh ? '重做 1 号更新' : 'Redo update 1' :
        committed ? zh ? '跳过重做' : 'Skip redo' : zh ? '没有提交，保留原页' : 'No commit · keep page' :
        a.phase[zh ? 0 : 1];
    const ack = a.ack ? zh ? '已收到成功回复' : 'Acknowledged' : zh ? '未收到回复' : 'No reply';
    const phase = down ? warm : done ? teal : navy;
    const rule = zh ? '持久日志' : 'Durable log';
    const version = (zh ? '页 LSN ' : 'Page LSN ') + (a.redo ? old.lsn + ' → ' : '') + a.lsn;
    const transfer = old.disk + ' → ' + a.disk;
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .286, "y": 25, "width": w * .554, "text": msg, "tone": phase, "strong": true, "size": 18, "id": "phase" }), (zh ? ['断电', '恢复'] : ['Crash', 'Recover']).map((label, j) => {
                const at = w * (.664 + j * .215), on = j ? done : down;
                return _jsxs("g", { "key": label, children: [_jsx(Label, { "x": at, "y": 25, "width": w * .208, "text": label, "tone": on ? phase : muted, "size": 17, "strong": on }), on && _jsx(Guide, { "x": at - 16, "y": 33, "u": at + 16, "v": 33, "color": phase, "width": 2.5, "dash": false }), _jsx(Tap, { "x": at, "y": 20, "w": w * .212, "h": 40, "control": "time", "value": end - 1 + j, "label": label })] });
            }), _jsx("rect", { "x": w * .532, "y": h * .145, "width": w * .451, "height": h * .36, "rx": 9, "stroke": line, "fill": tint(teal, 5) }), _jsx("rect", { "x": w * .017, "y": h * .539, "width": w * .966, "height": h * .14, "rx": 9, "stroke": line, "fill": tint(navy, 5) }), _jsx(Label, { "x": x, "y": h * .22, "width": w * .419, "text": zh ? '内存页' : 'Buffer', "tone": weak ? warm : blue, "size": 17, "strong": true }), _jsx(Label, { "x": d, "y": h * .22, "width": w * .414, "text": zh ? '持久数据页' : 'Disk page', "tone": teal, "size": 17, "strong": true }), _jsx(Keycap, { "x": x, "y": ram, "w": w * .349, "h": 41, "value": a.ram ?? '×', "id": "page0", "tone": blue, "word": (zh ? '内存页 ' : 'Buffer ') + (a.ram ?? '×'), "kind": weak ? 'ghost' : a.i === 1 ? 'gold' : 'tint' }), _jsx(Keycap, { "x": d, "y": ram, "w": w * .358, "h": 41, "value": a.redo && transfer.length < 15 ? transfer : a.disk, "id": "page1", "word": (zh ? '持久数据页 ' : 'Disk page ') + a.disk, "kind": a.redo || a.i === 5 ? 'gold' : 'tint', "tone": teal }), a.i === 5 ? _jsx(Pointer, { "x": x + w * .18, "y": ram, "u": d - w * .186, "v": ram, "tone": teal }) :
                done ? _jsx(Pointer, { "x": d - w * .186, "y": ram, "u": x + w * .18, "v": ram, "tone": blue }) : _jsxs("g", { children: [_jsx(Guide, { "x": x + w * .18, "y": ram, "u": d - w * .186, "v": ram, "color": line }), down && _jsx("path", { "d": `M${w * .49 - 5} ${ram - 5}l10 10m0 -10l-10 10`, "stroke": warm, "strokeWidth": 2.5 })] }), _jsx(Label, { "x": x, "y": h * .483, "width": w * .438, "text": ack, "size": 17, "tone": a.ack ? teal : muted, "id": "ack", "strong": a.ack }), _jsx(Label, { "x": d, "y": h * .483, "width": w * .41, "text": version, "size": 17, "tone": flushed ? teal : muted, "id": "lsn" }), _jsx(Label, { "x": w * .17, "y": log + 5, "width": w * .28, "text": rule, "id": "rule", "size": 16, "tone": a.redo ? warm : muted, "strong": a.redo }), [zh ? '1 · 写入 ' : '1 · Set ', zh ? '2 · 提交' : '2 · Commit'].map((name, j) => {
                const on = a.log > j, X = w * (j ? .825 : .503), word = on ? name + (j ? '' : after) : '—';
                const display = !j && on && compact && word.length > 15 ? '1  ' + after : word;
                return _jsx("g", { "key": j, ...spot('log' + j, word), children: _jsx(Keycap, { "x": X, "y": log, "w": w * (j ? .264 : .342), "h": 30, "value": display, "size": 17, "tone": j ? teal : navy, "kind": !on ? 'ghost' : j ? 'solid' : a.redo ? 'gold' : 'tint' }) });
            }), a.redo && _jsx(Pointer, { "x": w * .506, "y": log - 17, "u": w * .586, "v": ram + 22, "cx": w * .475, "cy": ram + 13, "tone": warm, "width": 2.8 }), _jsx(Label, { "x": w / 2, "y": h * .774, "width": w - 12, "text": zh ? '第几步后断电' : 'Crash after step', "size": 16, "tone": muted }), _jsx(Guide, { "x": w / 12, "y": h * .897, "u": w * 11 / 12, "v": h * .897, "color": line, "dash": false }), seq(6).map(j => {
                const X = w * (j + .5) / 6, y = h * .897, reach = j <= (a.i >= 6 ? cut : a.i);
                return _jsxs("g", { "key": j, children: [_jsx(Keycap, { "x": X, "y": y, "h": 32, "w": Math.min(57, w * .11), "value": j, "kind": cut === j ? 'solid' : reach ? 'tint' : 'plain', "size": 17 }), _jsx(Tap, { "x": X, "y": y, "w": w * .16, "h": 40, "control": "cut", "value": j, "label": (zh ? '断电步骤 ' : 'Crash at ') + j })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */