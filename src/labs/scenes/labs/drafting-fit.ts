// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/drafting-fit.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {assemblyAt,closeTime} from "../../../core/model/lecture/labs/drafting-fit.js";
import {fmt,type Params} from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Axial,ExplodeAxis,type Stack} from "./drafting-axial.js";
import {look} from "./drafting-camera.js";
import {Stage3D} from "./drafting-stage.js";
import {print,Txt} from "./p18-ink.js";
import {blue,Drag,faint,ink,muted,paper,PlaceOnAxis,type SceneProps,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Tap} from "./step-paper.js";
const home = look(-20, 22);
// 指针落到端点附近就完成拆装，避免屏幕坐标换算让槽轮看似装好却推不动。
// 只吸附拆装手柄。图纸尺寸、接触条件和按时间回放仍按原值计算。
export function separationTime(x: number, left: number, right: number) {
    if (x <= left + 3)
        return 0;
    if (x >= right - 3)
        return closeTime;
    return closeTime * (x - left) / (right - left);
}
function Separation({ y, w, t, zh }: {
    y: number;
    w: number;
    t: number;
    zh: boolean;
}) {
    const l = 87, r = w - 87, now = l + (r - l) * t / closeTime;
    return _jsxs("g", { ...spot('draft-spread', zh ? '拆开与装回' : 'Explode and return'), children: [_jsx("path", { "d": `M${l} ${y}H${r}`, "stroke": faint, "strokeWidth": 4 }), _jsx("path", { "d": `M${l} ${y}H${now}`, "stroke": blue, "strokeWidth": 3 }), [0, closeTime].map(n => {
                const x = n ? w - 39 : 39, word = n ? (zh ? '装回' : 'Return') : (zh ? '拆开' : 'Explode');
                return _jsxs("g", { "key": n, children: [_jsx(Txt, { "x": x, "y": y + 5, "text": word, "w": 73, "size": 16, "bold": n === t, "c": n === t ? blue : ink }), _jsx(Tap, { "x": x, "y": y, "w": 74, "h": 33, "control": "time", "at": "keep", "value": n, "label": word })] });
            }), _jsx("circle", { "cx": now, "cy": y, "r": 10, "fill": paper, "stroke": blue, "strokeWidth": 2.2 }), _jsx("path", { "d": `M${now - 2} ${y - 3}v6m4 -6v6`, "stroke": blue, "strokeWidth": 1.7 }), _jsx(Drag, { "cx": now, "cy": y, "r": 17, "control": "time", "value": n => separationTime(n, l, r), "label": zh ? '沿轴拆装' : 'Separate along the axis' })] });
}
function Guess({ compact, zh }: {
    compact: boolean;
    zh: boolean;
}) {
    const mark = useMark(), g = mark?.value, l = compact ? 29 : 353, r = compact ? 371 : 611, X = (n: number) => l + (r - l) * n / 14;
    const y = compact ? 366 : 280;
    return _jsxs("g", { children: [_jsx(Txt, { "x": (l + r) / 2, "y": y - 26, "w": r - l, "text": zh ? '装回后能推多远？ / mm' : 'Travel after assembly / mm', "c": blue, "bold": true }), _jsx("path", { "d": `M${l} ${y}H${r}`, "stroke": blue, "strokeWidth": 1.7 }), [0, 2, 4, 6, 8, 10, 12, 14].map(n => _jsxs("g", { "key": n, children: [_jsx("path", { "d": `M${X(n)} ${y}v6`, "stroke": blue, "strokeWidth": 1.5 }), _jsx(Txt, { "x": X(n), "y": y + 25, "w": 30, "text": String(n), "c": blue, "size": 15 })] })), g !== undefined && _jsx("circle", { "cx": X(g), "cy": y, "r": 7, "stroke": warm, "strokeWidth": 2.3, "fill": paper, "data-mark": "", ...spot('guess', mark!.describe(g)) }), _jsx(PlaceOnAxis, { "x": l - 12, "y": y - 19, "width": r - l + 24, "height": 52, "zero": l, "unit": (r - l) / 14 })] });
}
function Push({ a, zh, compact }: {
    a: Stack;
    zh: boolean;
    compact: boolean;
}) {
    const mark = useMark(), g = mark?.value;
    const x = compact ? 0 : 328, w = compact ? 400 : 307, y = compact ? 382 : 292;
    const total = (zh ? '游隙 ' : 'Play ') + fmt(a.play) + ' mm';
    const balance = 'L − (a + b) = ' + fmt(a.reserve) + ' mm';
    const now = (zh ? '图上轮到座板 ' : 'Drawn wheel–plate gap ') + fmt(a.right, 2) + ' mm';
    const limit = a.short ? (zh ? '轴肩离座 ' : 'Shoulder held off ') + fmt(a.short) + ' mm' : (zh ? '两处同时接触' : 'Both faces touch');
    const sides = `${fmt(a.left)} + ${fmt(a.right)} = ${fmt(a.play)}`;
    const left = zh ? '推向环' : 'To ring', right = zh ? '推向座' : 'To plate';
    return _jsxs("g", { "data-answer": "", children: [!compact && _jsx(Txt, { "x": x + w / 2, "y": 248, "text": a.open ? now : g !== undefined ? balance : total, "c": a.open ? print : blue, "size": 18, "w": w - 6, "bold": true, "id": "draft-play" }), a.open ? _jsx(Txt, { "x": x + w / 2, "y": y, "w": w - 10, "text": compact ? now : zh ? '沿点画线合拢四个零件' : 'Return along the centerline', "c": muted, "size": 16, "id": "draft-now" }) :
                g !== undefined ? _jsxs("g", { "data-mark": "", ...spot('guess', mark!.describe(g)), children: [_jsx(Txt, { "x": x + w * .26, "y": y, "w": w * .48, "text": (zh ? '预测 ' : 'Guess ') + fmt(g) + ' mm', "c": warm, "size": 16 }), _jsx(Txt, { "x": x + w * .75, "y": y, "w": w * .46, "text": total, "c": blue, "bold": true })] }) : !a.play ? _jsx(Txt, { "x": x + w / 2, "y": y, "text": limit + (compact ? '  ·  ' + total : ''), "c": a.short ? warm : teal, "w": w - 12, "size": 17, "bold": true, "id": "draft-limit" }) : _jsxs("g", { children: [_jsx(Txt, { "x": x + w / 2, "y": y, "w": w - 153, "text": sides, "c": teal, "bold": true, "size": 17, "id": "draft-gaps" }), [left, right].map((text, i) => {
                            const cx = i ? x + w - 41 : x + 41;
                            return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": cx, "y": y, "w": 76, "size": 16, "text": text, "c": blue }), _jsx(Tap, { "x": cx, "y": y - 6, "w": 80, "h": 32, "label": text, "control": "push", "at": "end", "value": 100 * i })] });
                        })] })] });
}
function Lengths({ p, zh, x, y, w }: {
    p: Params;
    zh: boolean;
    x: number;
    y: number;
    w: number;
}) {
    const a = fmt(p.ring!), b = fmt(p.wheel!), L = fmt(p.shoulder!);
    return _jsx(Txt, { "x": x, "y": y, "w": w, "text": zh ? `肩长 ${L}  ·  环厚 ${a}  ·  轮宽 ${b}` : `L = ${L}  ·  a = ${a}  ·  b = ${b} mm`, "size": 16, "c": muted, "id": "draft-sizes" });
}
export function ExplodedFit({ p, t, zh, compact, trying, still, paired, counterpart, uid }: SceneProps) {
    const mark = useMark(), wait = waitingForMark(mark), u = wait ? 0 : t;
    const a = assemblyAt(p, u), peer = counterpart ? assemblyAt(counterpart, u) : undefined;
    const status = a.open ? (zh ? '拉开 ' : 'Open ') + fmt(a.open * 100, 1) + '%' : a.short ? (zh ? '未贴座' : 'Held off') :
        compact && a.play > 0 && mark?.value === undefined ? (zh ? '游隙 ' : 'Play ') + fmt(a.play) + ' mm' : (zh ? '轴肩贴座' : 'Seated');
    return _jsx(_Fragment, { children: [_jsx(Stage3D, { "key": paired ? 'pair' : 'one', "x": compact ? 2 : 3, "y": compact ? 0 : 23, "w": compact ? 396 : 316, "h": compact ? 142 : 186, "solid": a.solid, "selected": p.part!, "label": zh ? '肩轴、定距环、槽轮、座板' : 'Pin, spacer, wheel and plate', "control": "part", "zh": zh, "home": home, "trying": trying, "still": still, "accent": "part", "tools": compact ? { x: 4, y: 161, w: 272 } : { x: 5, y: 228, w: 315 }, "overlay": f => _jsx(ExplodeAxis, { "a": a, "f": f }) }), !compact && _jsx(Txt, { "x": 78, "y": 17, "w": 144, "size": 16, "text": wait ? (zh ? '拖动旋转' : 'Drag to orbit') : paired && !trying ? '3D' : zh ? '3D · 拖转' : '3D · Orbit', "c": muted }), !wait && _jsx(Txt, { "x": compact ? 338 : 244, "y": compact ? 166 : 17, "w": compact ? 115 : 150, "text": status, "c": a.short && !a.open ? warm : a.open ? muted : blue, "size": 16, "bold": true, "id": "draft-status" }), _jsx(Axial, { "a": a, "peer": peer, "p": p, "zh": zh, "uid": uid, "compact": !!compact, "wait": wait }), compact && wait && _jsx(Txt, { "x": 200, "y": 154, "w": 375, "text": zh ? '拖动旋转 · 双击复位' : 'Drag to orbit · Double-click to reset', "size": 16, "c": muted }), !compact && _jsx(Lengths, { "x": 161, "y": wait ? 254 : 263, "w": 306, "p": p, "zh": zh }), compact && !wait && !a.open && _jsx(_Fragment, { children: [[p.shoulder!, p.ring!, p.wheel!].map((n, i) => _jsx(Txt, { "key": i, "x": a.short ? 36 : 45, "y": 253 + 28 * i, "w": a.short ? 63 : 83, "text": ['L', 'a', 'b'][i] + ' = ' + fmt(n), "c": muted, "size": 15 })), !a.short && _jsxs("g", { children: [_jsx(Txt, { "x": 331, "y": 268, "w": 126, "text": (zh ? '左隙 ' : 'Left ') + fmt(a.left), "c": teal, "size": 16 }), _jsx(Txt, { "x": 331, "y": 298, "w": 126, "text": (zh ? '右隙 ' : 'Right ') + fmt(a.right), "c": teal, "size": 16 })] })] }), wait ? _jsx(Guess, { "compact": !!compact, "zh": zh }) : _jsx(_Fragment, { children: [_jsx(Separation, { "y": compact ? 347 : 297, "w": compact ? 400 : 325, "t": u, "zh": zh }), _jsx(Push, { "a": a, "compact": !!compact, "zh": zh })] })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment -- End of generated scene lint override. */