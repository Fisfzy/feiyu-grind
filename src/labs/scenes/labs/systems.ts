// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/systems.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {coherence,mesiFilm,reorderFilm,reorderPlan} from "../../../core/model/lecture/labs/systems-cpu.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Keycap,line,navy,Pointer,tint} from "./c01-ink.js";
import {Speedup} from "./c01-lanes.js";
import {Files,Isolation} from "./c01-resources.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
function Reorder({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), { now: a } = reorderFilm.at(p, t), { v, c } = a;
    const end = counterpart ? Math.max(v.end, reorderPlan(counterpart).end) : v.end;
    const left = compact ? 98 : 130, right = w - (compact ? 147 : 182), pitch = (right - left) / end;
    const X = (j: number) => left + pitch * j, Y = (j: number) => h * (.275 + .133 * j);
    const span = (w - right - 12) / 2, col = (j: number) => right + 10 + span * (j + .5);
    const r = Math.min(5.2, pitch * .36), ready = a.done.filter(Boolean).length;
    const path = (taken: boolean) => taken ? 'A = 7' : 'B = 3';
    const guess = path(v.guess), branch = v.taken ? 'A' : 'B', discard = v.wrong && c >= v.branch;
    const names = [zh ? '读取' : 'Load', a.done[1] ? '2+3=5' : '2+3', zh ? '分支' : 'Branch',
        a.spec ? guess : c >= v.valid ? path(v.taken) : c >= v.branch ? branch + '…' : '…'];
    const note = discard && c < v.valid ? zh ? '撤销 ' + guess + '，改走 ' + branch : 'Discard ' + guess + ' · run ' + branch :
        a.spec ? zh ? '预测 ' + guess + '，暂存' : 'Hold guess ' + guess :
            v.ordered ? zh ? '顺序执行，不预测' : 'In order · no guess' :
                c >= v.branch ? zh ? '分支判明，走 ' + branch : 'Branch → ' + branch :
                    a.done[1] ? zh ? '加法在等读取提交' : 'Add waits for load' : zh ? '按序提交' : 'Retire in order';
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .14, "y": 24, "width": w * .27, "text": (zh ? '周期 ' : 'Cycle ') + c, "tone": blue, "strong": true, "id": "clock" }), _jsx(Label, { "x": w * .47, "y": 24, "width": w * .36, "text": (zh ? '完成未作废 ' : 'Ready ') + ready, "tone": navy, "strong": true, "id": "done" }), _jsx(Label, { "x": w * .83, "y": 24, "width": w * .32, "text": (zh ? '已提交 ' : 'Retired ') + a.committed + ' / 4', "tone": teal, "strong": true, "id": "commit" }), _jsx(Label, { "x": left * .45, "y": h * .17, "width": left * .87, "size": 16, "text": zh ? '指令' : 'Order', "tone": muted }), _jsx(Label, { "x": col(0), "y": h * .17, "width": span - 3, "size": 16, "text": zh ? '○ 完成' : '○ Done', "tone": blue }), _jsx("rect", { "x": col(1) - (zh ? 28 : 32), "y": h * .17 - 11, "width": 9, "height": 9, "fill": teal }), _jsx(Label, { "x": col(1) + 5, "y": h * .17, "width": span - 11, "size": 16, "text": zh ? '提交' : 'Retire', "tone": teal }), seq(end + 1).map(j => {
                const label = j === c || (j === 0 || j === end) && Math.abs(j - c) * pitch > 25;
                return _jsxs("g", { "key": j, children: [label && _jsx(Label, { "x": X(j), "y": h * .17, "width": 32, "size": 17, "text": String(j), "tone": j === c ? blue : muted, "strong": j === c }), _jsx(Guide, { "x": X(j), "y": h * .194, "u": X(j), "v": Y(3) + h * .055, "color": j === c ? blue : faint, "width": j === c ? 2 : 1, "dash": j !== c })] });
            }), _jsx("path", { "d": `M${X(c) - 6} ${h * .184}h12l-6 7Z`, "fill": blue }), names.map((name, j) => {
                const y = Y(j), row = zh ? '第 ' + (j + 1) + ' 条 ' : 'Instruction ' + (j + 1) + ' ';
                const readyAt = j === 3 && a.spec ? v.predicted : v.ready[j]!, retire = v.retire[j]!;
                const sent = c >= retire, done = a.done[j], now = c === retire;
                const issued = j === 3 && discard, active = j === 3 && a.squash;
                const tone = active ? warm : sent ? teal : done ? blue : muted;
                return _jsxs("g", { "key": j, children: [now && _jsx("rect", { "x": 4, "y": y - 17, "width": w - 8, "height": 34, "rx": 6, "fill": teal, "fillOpacity": .1 }), _jsx(Label, { "x": left * .455, "y": y + 6, "width": left * .84, "text": (j + 1) + '. ' + name, "size": 17, "tone": tone, "strong": !!done }), _jsx(Guide, { "x": left, "y": y, "u": X(v.end), "v": y, "color": line, "dash": false }), issued && _jsxs("g", { ...spot('discard', row + (zh ? '作废 ' : 'discard ') + guess), children: [_jsx(Guide, { "x": X(v.predicted), "y": y, "u": X(v.branch), "v": y, "color": warm, "width": 3 }), _jsx("circle", { "cx": X(v.predicted), "cy": y, "r": r, "stroke": warm, "strokeWidth": 2, "fill": paper }), _jsx("path", { "d": `M${X(v.branch) - 4} ${y - 5}l10 10m0 -10l-10 10`, "fill": "none", "stroke": warm, "strokeWidth": 3 })] }), done && _jsxs("g", { children: [_jsx(Guide, { "x": X(readyAt), "y": y, "u": X(Math.min(c, retire)), "v": y, "color": blue, "width": 3.5, "dash": false }), _jsx(Pin, { "x": X(readyAt), "y": y, "r": r, "color": blue, "outline": true, "id": 'ready' + j, "word": row + (zh ? '完成 ' : 'ready ') + readyAt })] }), sent && _jsx("rect", { "x": X(retire) - r, "y": y - r, "width": 2 * r, "height": 2 * r, "fill": teal, ...spot('retire' + j, row + (zh ? '提交 ' : 'retired ') + retire) }), _jsx(Label, { "x": col(0), "y": y + 6, "width": span - 3, "size": 19, "id": 'finish' + j, "text": done ? String(readyAt) : '—', "tone": done ? blue : issued ? warm : muted, "strong": !!done }), _jsx(Keycap, { "x": col(1), "y": y, "w": span * .75, "h": 30, "size": 18, "id": 'queue' + j, "tone": teal, "kind": now ? 'gold' : sent ? 'tint' : 'ghost', "value": sent ? retire : '—' })] });
            }), _jsx(Drag, { "control": "time", "cx": X(c), "cy": h * .194, "label": zh ? '查看周期' : 'Inspect cycle', "value": x => Math.round((x - left) / pitch) }), _jsx(Label, { "x": w * .32, "y": h * .83, "width": w * .62, "text": note, "tone": a.squash ? warm : navy, "strong": true, "id": "path", "size": 18 }), _jsx(Label, { "x": w * .823, "y": h * .83, "width": w * .326, "text": (zh ? '输出 ' : 'Output ') + (a.output ?? '—'), "tone": a.output ? teal : muted, "strong": true, "id": "value" }), _jsx(Options, { "x": 4, "w": w * .48, "y": h - 18, "items": zh ? ['预测 B', '预测 A'] : ['Guess B', 'Guess A'], "control": "predict", "selected": p.predict!, "at": "keep" }), _jsx(Options, { "x": w * .51, "w": w * .48, "y": h - 18, "items": zh ? ['实际 B', '实际 A'] : ['Run B', 'Run A'], "control": "taken", "selected": p.taken!, "at": "keep" })] });
}
function Mesi({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), { now: a, i, end } = mesiFilm.at(p, t), all = coherence(p);
    const prev = all[Math.max(0, i - 1)]!, split = !!p.split;
    const lost = a.invalid > prev.invalid, other = coherence({ ...p, split: +!split });
    const operation = a.op.replace('  W ', zh ? ' 写 ' : ' writes ').replace('  R ', zh ? ' 读 ' : ' reads ');
    const col = (j: number) => w * (.25 + .50 * j), busY = h * .57;
    const slots = Math.max(end - 2, 2 * (counterpart?.rounds ?? 0));
    const progress = (different: boolean, y: number) => {
        const current = different === split, events = current ? all : other;
        const start = compact ? 105 : 153, step = (w - 2 * start) / slots, count = events[i]!.invalid;
        return _jsxs("g", { "key": +different, children: [_jsx(Label, { "x": start / 2, "y": y + 6, "width": start - 8, "size": 17, "text": different ? zh ? '分两行' : 'Separate' : zh ? '同一行' : 'Same line', "tone": current ? blue : muted, "strong": current }), events.slice(3).map((row, j) => {
                    const hit = row.invalid > events[j + 2]!.invalid, x = start + step * (j + .5);
                    return _jsxs("g", { "key": j, children: [_jsx("rect", { "x": x - step * .42, "y": y - 9, "width": step * .84, "height": 18, "rx": 2, "fill": j + 3 > i ? paper : hit ? warm : tint(teal, 23), "stroke": j + 3 > i ? line : hit ? warm : teal, "strokeWidth": j + 3 === i ? 2 : 1, "strokeDasharray": j + 3 > i ? '3 3' : undefined }), j + 3 <= i && hit && step > 16 && _jsx("path", { "d": `M${x - 4} ${y - 4}l8 8m0 -8l-8 8`, "fill": "none", "stroke": paper, "strokeWidth": 2.3 })] });
                }), _jsx(Label, { "x": w - start / 2, "y": y + 6, "width": start - 5, "text": (zh ? '失效 ' : 'Lost ') + count, "size": 18, "id": current ? 'lost' : 'lostOther', "tone": count ? warm : teal, "strong": true })] });
    };
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .235, "y": 24, "width": w * .45, "text": operation, "id": "op", "strong": true, "tone": blue }), _jsx(Label, { "x": w * .74, "y": 24, "width": w * .49, "text": 'x = ' + a.data[0] + '\u3000y = ' + a.data[1], "id": "values", "strong": true }), [0, 1].map(cpu => {
                const x = col(cpu), mine = cpu === a.owner, change = !mine && lost;
                return _jsxs("g", { "key": cpu, children: [_jsx(Label, { "x": x, "y": h * .191, "width": w * .42, "text": 'CPU ' + cpu + ' · ' + (cpu ? 'y' : 'x'), "tone": mine ? blue : change ? warm : ink, "strong": true }), a.pages[cpu]!.slice(0, split ? 2 : 1).map((state, j) => {
                            const was = prev.pages[cpu]![j]!, on = mine && j === a.lineKey, miss = state === 'I';
                            const y = h * (split ? .282 + .143 * j : .352), height = split ? 34 : 54;
                            const tone = miss ? was === 'I' ? muted : warm : state === 'M' ? blue : teal;
                            const names = split ? j ? 'y' : 'x' : 'x, y', transition = was === state ? state : was + ' → ' + state;
                            const label = 'CPU ' + cpu + ' · ' + names + ' · ' + transition;
                            return _jsxs("g", { "key": j, ...spot('line' + cpu + j, label), children: [_jsx("rect", { "x": x - w * .225, "y": y - height / 2, "width": w * .45, "height": height, "rx": 6, "fill": miss ? paper : tint(tone, on ? 14 : 6), "stroke": miss && !change ? line : tone, "strokeWidth": change || on ? 2.7 : 1.7, "strokeDasharray": miss ? '6 4' : undefined }), (split ? [j] : [0, 1]).map((k, n) => {
                                        const mid = x - w * (split ? .112 : .16) + n * w * .108;
                                        const highlight = on && a.owner === k && i > 2;
                                        return _jsx(Keycap, { "key": k, "x": mid, "y": y, "w": w * .092, "h": split ? 24 : 34, "value": k ? 'y' : 'x', "kind": miss ? 'ghost' : highlight ? 'gold' : on ? 'tint' : 'plain', "size": 18, "tone": tone });
                                    }), _jsx(Label, { "x": x + w * .112, "y": y + 6, "width": w * .205, "text": transition, "tone": tone, "id": 'state' + cpu + j, "size": 19, "strong": !miss || change })] });
                        }), _jsx(Guide, { "x": x, "y": h * (split ? .425 : .352) + (split ? 18 : 28), "u": x, "v": busY, "dash": !mine && !change, "color": change ? warm : mine ? blue : line, "width": 2.2 })] });
            }), _jsx(Guide, { "x": col(0), "y": busY, "u": col(1), "v": busY, "color": line, "width": 2, "dash": false }), lost && _jsx(Pointer, { "x": col(a.owner), "y": busY, "u": col(1 - a.owner), "v": busY, "tone": warm, "width": 3.2 }), _jsx(Keycap, { "x": w / 2, "y": busY, "w": w * .37, "h": 30, "value": a.bus, "id": "bus", "tone": lost ? warm : navy, "kind": "tint", "size": 18 }), counterpart ? progress(split, h * .753) : [progress(false, h * .694), progress(true, h * .81)], _jsx(Options, { "x": 10, "w": w - 20, "y": h - 18, "items": zh ? ['放在同一行', '放在两行'] : ['Same line', 'Separate lines'], "control": "split", "selected": p.split!, "at": "keep" })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { reorder: Reorder, mesi: Mesi, speedup: Speedup, inode: Files, container: Isolation };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */