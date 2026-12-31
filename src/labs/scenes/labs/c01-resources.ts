// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-resources.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {containerFilm,directories,fileFilm,isolation} from "../../../core/model/lecture/labs/systems.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Keycap,line,navy,Pointer,tint} from "./c01-ink.js";
import {blue,faint,Guide,ink,muted,type SceneProps,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
function Links({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { now: a } = fileFilm.at(p, t);
    const names = Number(a.A) + Number(a.B), target = w * .51, y = h * .431;
    const retained = a.exists && names === 0;
    const blocks = a.exists ? retained ? zh ? '仍可读' : 'Readable' : zh ? '保留' : 'Kept' : zh ? '可回收' : 'Reusable';
    return _jsxs("g", { children: [_jsx("g", { ...spot('names', (zh ? '名字数 ' : 'Names ') + names), children: _jsx(Label, { "x": w * .145, "y": 28, "width": w * .28, "text": zh ? '文件名' : 'Names', "tone": blue, "strong": true }) }), _jsx(Label, { "x": target, "y": 28, "width": w * .337, "text": zh ? '链接计数' : 'Link count', "tone": navy, "strong": true }), _jsx(Label, { "x": w * .852, "y": 28, "width": w * .277, "text": zh ? '数据块' : 'Blocks', "strong": true }), _jsx("rect", { "x": 9, "y": h * .136, "width": w * .289 - 12, "height": h * .409, "rx": 12, "fill": blue, "fillOpacity": .055, "stroke": names ? blue : line, "strokeDasharray": names ? undefined : '5 4' }), [a.A, a.B].map((on, i) => {
                const cy = h * (.243 + .196 * i), x = w * .15, name = i ? 'B' : 'A';
                const word = on ? name : zh ? name + ' 不在' : 'No ' + name;
                return _jsxs("g", { "key": i, children: [_jsx(Keycap, { "x": x, "y": cy, "w": w * .202, "h": 36, "value": word, "id": 'link' + i, "size": 17, "kind": on ? 'tint' : 'ghost', "word": word + ' · ' + Number(on) }), on && _jsx(Pointer, { "x": x + w * .103, "y": cy, "u": target - w * .138, "v": y - h * (i ? .02 : .113), "tone": blue })] });
            }), _jsx("g", { ...spot('fd', (zh ? '打开数 ' : 'Open ') + Number(a.fd)), children: _jsx(Label, { "x": w * .149, "y": h * .642, "width": w * .289, "text": zh ? '打开引用' : 'File handle', "tone": teal, "strong": true }) }), _jsx(Keycap, { "x": w * .15, "y": h * .75, "w": w * .27, "h": 37, "size": 17, "id": "link2", "tone": teal, "value": a.fd ? zh ? '描述符' : 'Open FD' : zh ? '无描述符' : 'No FD', "kind": a.fd ? retained ? 'gold' : 'tint' : 'ghost' }), a.fd && _jsx(Pointer, { "x": w * .29, "y": h * .75, "u": target, "v": y + h * .17, "cx": target, "cy": h * .75, "tone": teal, "width": 3.5 }), _jsxs("g", { ...spot('inode', 'inode 37 · n=' + a.n), children: [_jsx("rect", { "x": target - w * .13, "y": y - h * .164, "width": w * .26, "height": h * .328, "stroke": a.exists ? navy : line, "fill": tint(navy, 6), "strokeDasharray": a.exists ? undefined : '5 4', "rx": 9, "strokeWidth": 2 }), _jsx(Label, { "x": target, "y": y - h * .06, "width": w * .25, "text": "inode 37", "tone": a.exists ? navy : muted, "size": 18 }), _jsx(Keycap, { "x": target, "y": y + h * .06, "w": w * .21, "h": 33, "value": 'n = ' + a.n, "id": "link", "kind": retained ? 'gold' : a.exists ? 'tint' : 'ghost', "size": 19 })] }), a.exists ? _jsx(Pointer, { "x": target + w * .13, "y": y, "u": w * .73, "v": y, "tone": retained ? teal : navy }) : _jsx(Guide, { "x": target + w * .13, "y": y, "u": w * .73, "v": y, "color": line }), [-1, 0, 1].map(j => _jsx("rect", { "key": j, "x": w * .74, "y": y + j * h * .097 - h * .04, "width": w * .224, "height": h * .08, "rx": 5, "fill": tint(teal, a.exists ? j === 0 ? 36 : 14 : 0), "stroke": a.exists ? teal : line, "strokeWidth": 2, "strokeDasharray": a.exists ? undefined : '4 4' })), _jsx(Label, { "x": w * .85, "y": h * .707, "width": w * .273, "text": blocks, "size": 18, "tone": a.exists ? teal : muted, "strong": true, "id": "data" }), _jsx(Options, { "x": w * .4, "y": h - 18, "w": w * .59, "items": zh ? ['没有打开', '保持打开'] : ['Closed', 'Keep open'], "control": "open", "selected": p.open!, "at": "keep" })] });
}
function Recovery({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { now: a, end } = fileFilm.at(p, t), restored = a.mark?.[0] === 'end';
    const atCut = directories(p).at(-2)!, snapshot = restored ? atCut : a, raw = snapshot.journal;
    const filled = raw !== '—', commit = raw.endsWith('✓'), bad = Number(a.A) + Number(a.B) !== a.n;
    const labels = zh ? ['开始', '日志', '提交', '目录', '计数'] : ['Start', 'Log', 'Commit', 'Names', 'Count'];
    const at = Math.min(p.cut!, a.i), step = w / 5;
    const action = restored ? commit ? zh ? '重放日志' : 'Redo log' : zh ? '保留旧值' : 'Keep old' :
        bad ? zh ? '名字数 ≠ 链接数' : 'Names ≠ links' : commit ? zh ? '日志已提交' : 'Committed' : zh ? '还未提交' : 'No commit';
    const left = w * .166, dir = w * .506, n = w * .834, first = h * .461, second = h * .708;
    const [logDir, logCount] = raw.replace(' ✓', '').split(' · ');
    return _jsxs("g", { children: [(zh ? ['断电', '恢复'] : ['Crash', 'Recover']).map((label, j) => {
                const x = w * (.112 + .218 * j), on = a.reboot && restored === !!j, tone = j ? teal : warm;
                return _jsxs("g", { "key": label, children: [_jsx(Label, { "x": x, "y": 24, "width": w * .21, "text": label, "tone": on ? tone : muted, "strong": on, "size": 18 }), on && _jsx(Guide, { "x": x - 16, "y": 32, "u": x + 16, "v": 32, "color": tone, "width": 2.5, "dash": false }), _jsx(Tap, { "x": x, "y": 20, "w": w * .218, "h": 40, "control": "time", "value": end - 1 + j, "label": label })] });
            }), _jsx(Label, { "x": w * .72, "y": 24, "width": w * .539, "text": action, "id": "action", "tone": bad ? warm : commit ? teal : muted, "strong": true }), labels.map((name, i) => {
                const x = step * (i + .5), tone = i === at ? blue : i < at ? teal : muted;
                return _jsxs("g", { "key": name, children: [i < 4 && _jsx(Guide, { "x": x, "y": h * .163, "u": x + step, "v": h * .163, "color": i < at ? teal : line, "width": 2.2, "dash": i >= at }), _jsx("circle", { "cx": x, "cy": h * .163, "r": i === at ? 6 : 4, "fill": tone }), _jsx(Label, { "x": x, "y": h * .163 + 24, "width": step - 4, "text": name, "size": 16, "tone": tone, "strong": i === at })] });
            }), _jsx(Label, { "x": dir, "y": h * .35, "width": w * .304, "text": zh ? '目录' : 'Directory', "size": 17, "tone": navy, "strong": true }), _jsx(Label, { "x": n, "y": h * .35, "width": w * .306, "text": "inode 37", "size": 17, "tone": navy, "strong": true }), _jsxs("g", { ...spot('journal', (restored ? zh ? '断电时日志 ' : 'Log at cut ' : zh ? '日志 ' : 'Log ') + raw), children: [_jsx(Label, { "x": left, "y": first + 6, "width": w * .318, "size": 17, "text": restored ? zh ? '断电时日志' : 'Log at cut' : zh ? '日志' : 'Log', "tone": commit ? teal : muted, "strong": true }), [logDir, logCount].map((v, i) => _jsx(Keycap, { "key": i, "x": i ? n : dir, "y": first, "w": w * .245, "h": 32, "value": (v ?? '—') + (i && commit ? ' ✓' : ''), "tone": teal, "kind": commit ? 'tint' : filled ? 'plain' : 'ghost', "size": 18 }))] }), [dir, n].map((x, i) => {
                const written = i ? snapshot.n === 1 : !snapshot.A, apply = commit && (written || restored);
                return _jsxs("g", { "key": i, children: [apply ? _jsx(Pointer, { "x": x, "y": first + 19, "u": x, "v": second - 19, "tone": restored ? teal : blue }) : _jsx(Guide, { "x": x, "y": first + 19, "u": x, "v": second - 19, "color": bad ? warm : line, "width": 2 }), _jsx(Keycap, { "x": x, "y": second, "w": w * .261, "h": 36, "value": i ? 'n = ' + a.n : a.A ? 'A, B' : 'B', "id": i ? 'inode' : 'directory', "word": i ? 'inode 37 · n=' + a.n : (a.A ? 'A, B' : 'B'), "kind": bad && i ? 'gold' : apply ? 'solid' : 'plain', "tone": restored ? teal : blue })] });
            }), _jsx(Label, { "x": left, "y": second + 6, "width": w * .31, "text": restored ? zh ? '恢复后' : 'Restored' : zh ? '盘上原位' : 'On disk', "size": 17, "strong": true }), _jsx(Label, { "x": w * .691, "y": h * .84, "width": w * .59, "text": zh ? '写几次后断电' : 'Cut after writes', "size": 16, "tone": muted }), labels.map((_, i) => {
                const x = w * (.42 + .122 * i);
                return _jsxs("g", { "key": i, children: [_jsx(Keycap, { "x": x, "y": h - 22, "w": Math.min(50, w * .09), "h": 31, "value": i, "kind": p.cut === i ? 'solid' : 'plain', "size": 17 }), _jsx(Tap, { "x": x, "y": h - 22, "w": w * .118, "h": 40, "control": "cut", "value": i, "label": (zh ? '断电 ' : 'Cut ') + i })] });
            })] });
}
export function Files(props: SceneProps) {
    const { w, h } = space(props.compact);
    return _jsxs("g", { children: [props.p.crash ? _jsx(Recovery, { ...props }) : _jsx(Links, { ...props }), _jsx(Options, { "x": 5, "y": h - 18, "w": w * .337, "items": props.zh ? ['链接', '断电'] : ['Links', 'Crash'], "control": "crash", "selected": props.p.crash! })] });
}
export function Isolation({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), { i } = containerFilm.at(p, t), stop = i >= 2;
    const types = counterpart ? [p.vm!] : [0, 1], width = w / types.length;
    const A = h * .218, K = h * .47, H = h * .69;
    return _jsxs("g", { children: [_jsx(Options, { "x": 5, "w": w - 10, "y": 24, "control": "vm", "items": zh ? ['容器', '虚拟机'] : ['Containers', 'VMs'], "selected": p.vm! }), !counterpart && _jsx(Guide, { "x": w / 2, "y": 42, "u": w / 2, "v": h * .853, "color": faint, "dash": false }), types.map((vm, index) => {
                const s = isolation({ ...p, vm }), off = stop && s.event === 2, mine = vm === p.vm;
                const suffix = mine ? '' : 'Other', x = width * (index + .5), half = width * .233;
                const size = width * .425, active = stop ? s.status.filter(Boolean).length : s.status.length;
                const tone = mine ? blue : teal;
                const app = (j: number) => x + (j ? half : -half);
                const node = (at: number, y: number, W: number, text: string, id: string, down: boolean, cause = false) => _jsx(Keycap, { "x": at, "y": y, "w": W, "h": 34, "value": text, "size": 17, "id": id + suffix, "word": text + (down ? zh ? ' 停止' : ' stopped' : zh ? ' 运行' : ' running'), "tone": down ? warm : tone, "kind": cause ? 'gold' : down ? 'ghost' : mine ? 'solid' : 'tint' });
                return _jsxs("g", { "key": vm, children: [[s.a, s.b].map((running, j) => {
                            const name = j ? 'B' : 'A', at = app(j), target = s.vm ? at : x + (at - x) * .43;
                            const down = stop && !running, blocked = stop && !s.status[s.vm ? j : 0];
                            const text = down ? name + (zh ? ' 停' : ' off') : name + (i ? ' PID 1' : '');
                            return _jsxs("g", { "key": name, children: [node(at, A, size, text, 'app' + j, down, down && s.event === 0), down ? _jsxs("g", { children: [_jsx(Guide, { "x": at, "y": A + 19, "u": target, "v": K - 19, "color": line }), _jsx("path", { "d": `M${(at + target) / 2 - 5} ${(A + K) / 2 - 5}l10 10m0 -10l-10 10`, "stroke": warm, "strokeWidth": 3, "fill": "none" })] }) : _jsx(Pointer, { "x": at, "y": A + 19, "u": target, "v": K - 20, "width": 2.6, "tone": tone }), s.vm && node(at, K, size, (zh ? '内核 ' : 'Guest ') + name + (blocked ? ' ×' : ''), 'kernel' + j, blocked, blocked && s.event === 1), _jsx(Guide, { "x": target, "y": K + 19, "u": target, "v": H - 18, "color": off ? warm : blocked ? line : tone, "width": 2.5, "dash": blocked })] });
                        }), !s.vm && node(x, K, width * .825, (zh ? '共享宿主内核' : 'Shared kernel') + (stop && !s.host ? ' ×' : ''), 'shared', stop && !s.host, stop && s.event === 1), _jsx(Keycap, { "x": x, "y": H, "w": width * .886, "h": 34, "id": 'host' + suffix, "size": 17, "kind": off ? 'gold' : 'plain', "value": off ? zh ? '主机断电' : 'Power off' : zh ? '主机通电' : 'Power on' }), _jsx(Label, { "x": x, "y": h * .847, "width": width * .965, "id": 'kernels' + suffix, "size": 17, "strong": true, "tone": active ? ink : warm, "text": (zh ? '运行内核 ' : 'Active kernels ') + active })] });
            }), _jsx(Options, { "x": 6, "y": h - 18, "w": w - 12, "control": "event", "items": zh ? ['进程 A 退出', 'A 的内核停机', '主机断电'] : ['Exit A', 'Stop kernel A', 'Power off'], "selected": p.event! })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */