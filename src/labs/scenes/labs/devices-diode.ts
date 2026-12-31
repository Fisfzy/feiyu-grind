// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/devices-diode.tsx.
import {currentScale,diodeLoad,readCurrent} from "../../../core/model/lecture/labs/devices-diode.js";
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Axes,axes,Ground,Junction,type Layout,layout,navy,Resistor,sky,voltage,Wire} from "./devices-paper.js";
import {Arrow,blue,Drag,Guide,muted,paper,Pin,PlaceOnAxis,poly,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Label,Tap} from "./step-paper.js";
type Load = ReturnType<typeof diodeLoad>;
function Loop({ a, w, zh, hide, sat, trying }: {
    a: Load;
    w: number;
    zh: boolean;
    hide: boolean;
    sat: number;
    trying: boolean;
}) {
    const left = .137 * w, right = .724 * w, top = 46, bottom = 157, mid = 101.5, r = (left + right) / 2;
    const label = `R ${fmt(a.r)} kΩ`, on = !hide && a.current > 0, tone = on ? teal : navy;
    return _jsxs("g", { children: [_jsx(Label, { "x": left, "y": 19, "width": w * .27, "text": 'Vs ' + voltage(a.supply), "size": 17, "strong": true, "tone": blue, "id": "supply" }), _jsx(Label, { "x": r, "y": 19, "width": w * .309, "text": label, "size": 17, "id": "resistance" }), _jsx(Label, { "x": w * .802, "y": 19, "width": w * .37, "text": `Is ${sat} pA`, "size": 17, "tone": trying ? blue : muted, "id": "isat" }), trying && _jsx(_Fragment, { children: [_jsx(Guide, { "x": w * .76, "y": 26, "u": w * .84, "v": 26, "dash": false, "color": blue, "width": 2.3 }), _jsx(Tap, { "x": w * .802, "y": 17, "w": w * .33, "h": 32, "control": "isat", "value": sat === 1 ? 100 : 1, "at": "keep", "label": `Is ${sat === 1 ? 100 : 1} pA` })] }), _jsx(Wire, { "d": `M${left} ${mid - 23}V${top}H${right}V${mid - 14}M${right} ${mid + 14}V${bottom}H${left}V${mid + 23}` }), _jsx(Ground, { "x": left, "y": bottom }), _jsx(Junction, { "x": left, "y": bottom }), _jsxs("g", { ...spot('battery', (zh ? '直流电源 ' : 'DC supply ') + voltage(a.supply)), children: [_jsx("circle", { "cx": left, "cy": mid, "r": 23, "stroke": blue, "strokeWidth": 2.5, "fill": sky }), _jsx(Wire, { "d": `M${left - 7} ${mid - 9}h14m-7 -7v14M${left - 7} ${mid + 10}h14`, "tone": blue }), trying && _jsx(_Fragment, { children: [_jsx(Wire, { "d": `M${left - 38} ${mid - 7}l5 -5 5 5M${left - 38} ${mid + 7}l5 5 5 -5`, "tone": blue, "width": 2 }), _jsx(Drag, { "cx": left, "cy": mid, "r": 25, "control": "supply", "at": "end", "fixed": true, "value": (_, y) => a.supply + (mid - y) * 8 / 150 })] })] }), _jsx(Resistor, { "x": r, "y": top, "w": 66, "name": "r", "label": label, "setting": a.r, "min": .2, "max": 5, "hide": hide }), _jsx(Label, { "x": r, "y": 88, "width": w * .364, "text": hide ? 'VR = ?' : 'VR ' + voltage(a.vr), "size": 17, "tone": blue, "id": "vr" }), _jsxs("g", { ...spot('diode', zh ? 'D · 阳极 A 在上，阴极 K 在下' : 'D · anode A above, cathode K below'), children: [_jsx("path", { "d": `M${right - 15} ${mid - 14}h30l-15 28Z`, "stroke": navy, "strokeWidth": 2, "fill": on ? warm : paper, "strokeLinejoin": "round" }), _jsx(Wire, { "d": `M${right - 16} ${mid + 14}h32`, "width": 3 }), _jsx(Tag, { "x": right - 28, "y": mid - 8, "size": 16, children: "A" }), _jsx(Tag, { "x": right - 28, "y": mid + 19, "size": 16, children: "K" })] }), _jsx(Tag, { "x": w * .868, "y": mid - 28, "size": 17, "color": navy, children: "+ VD" }), _jsx(Label, { "x": w * .868, "y": mid + 6, "width": w * .25, "text": hide ? '? V' : voltage(a.vd), "size": 19, "strong": true, "tone": hide ? muted : warm, "id": "output" }), _jsx(Tag, { "x": w * .868, "y": mid + 37, "size": 20, "color": navy, children: "\u2212" }), on && _jsxs("g", { ...spot('current', readCurrent(a.current)), children: [_jsx(Arrow, { "x1": r + 40, "y1": top, "x2": right - 7, "y2": top, "color": teal, "width": 3.2 }), _jsx(Arrow, { "x1": right, "x2": right, "y1": top + 3, "y2": mid - 18, "color": teal, "width": 3.2 }), _jsx(Arrow, { "x1": right - 6, "x2": left + 10, "y1": bottom, "y2": bottom, "color": teal, "width": 3.2 })] }), _jsx(Label, { "x": r, "y": 130, "width": w * .37, "text": hide ? 'I = ?' : 'I ' + readCurrent(a.current), "size": 19, "tone": tone, "id": "series", "strong": true })] });
}
function LoadLine({ a, box, zh, supply, upper }: {
    a: Load;
    box: Layout;
    zh: boolean;
    supply: number;
    upper: number;
}) {
    const mark = useMark(), hide = waitingForMark(mark), axis = axes(box, 0, .8, 0, upper);
    const { X, Y, l, r, u, b, dx, dy } = axis, x = X(a.vd), y = Y(a.current), end = Math.min(.8, a.supply);
    const title = hide ? mark?.choice ? 'VD = ?' : zh ? '标出 VD' : 'Mark VD' : 'Vs/R = ' + readCurrent(a.supply / a.r);
    return _jsxs("g", { children: [_jsx(Axes, { "axis": axis, "xTicks": [0, .2, .6, .8], "yTicks": [0, upper / 2, upper], "xTitle": "VD (V)", "yTitle": "I (mA)", "subtitle": title, "tone": blue }), !hide && _jsx(_Fragment, { children: [_jsx(Guide, { "x": x, "u": x, "y": b, "v": y, "color": teal }), _jsx(Guide, { "x": l, "u": x, "y": y, "v": y, "color": teal }), _jsx("polyline", { "points": poly(200, f => { const v = f * a.drop(upper); return [X(v), Y(a.diode(v))]; }), "strokeWidth": 3.3, "stroke": warm, "fill": "none", ...spot('junction', zh ? '二极管伏安曲线' : 'Diode characteristic') }), _jsx("path", { "d": `M${l} ${Y(a.load(0))}L${X(end)} ${Y(a.load(end))}`, "stroke": blue, "strokeWidth": 3.3, "fill": "none", ...spot('resistanceLine', zh ? '电阻负载线' : 'Resistor load line') }), _jsx(Pin, { "x": x, "y": y, "id": "operating", "word": `VD ${voltage(a.vd)} · ${readCurrent(a.current)}`, "color": teal, "r": 7 }), !mark && supply > 0 && _jsx(Drag, { "cx": x, "cy": y, "r": 20, "control": "time", "fixed": true, "label": zh ? '沿二极管曲线回看' : 'Scrub along diode curve', "value": (_, py) => { const i = Math.max(0, (b - py) / dy); return 6 * (a.drop(i) + a.r * i) / supply; } })] }), mark?.value !== undefined && _jsxs("g", { ...spot('guess', mark.describe(mark.value)), children: [_jsx(Guide, { "x": X(mark.value), "u": X(mark.value), "y": u, "v": b, "color": blue, "width": 2 }), _jsx("circle", { "data-mark": "", "cx": X(mark.value), "cy": b, "r": 9, "stroke": blue, "strokeWidth": 2.5, "fill": "none", "strokeDasharray": "4 4" })] }), mark?.phase === 'done' && _jsx("path", { "d": `M${x} ${b + 1}l-7 8h14Z`, "fill": teal, "data-answer": "" }), _jsx(PlaceOnAxis, { "x": l - 9, "y": u - 10, "width": r - l + 18, "height": b - u + 20, "zero": l, "unit": dx })] });
}
export function DiodeLoad(props: SceneProps) {
    const { p, t, zh, counterpart } = props, box = layout(props), { cw, w, h, dy } = box, mark = useMark(), hide = waitingForMark(mark);
    const a = diodeLoad(p, hide ? 6 : t), upper = Math.max(currentScale(p), counterpart ? currentScale(counterpart) : 0);
    const sum = `${voltage(a.supply)} ≈ ${voltage(a.vr)} + ${voltage(a.vd)}`;
    return _jsxs("g", { children: [_jsx("g", { "transform": `translate(0 ${dy})`, children: _jsx(Loop, { "a": a, "w": cw, "zh": zh, "hide": hide, "sat": p.isat!, "trying": !!props.trying }) }), _jsx(LoadLine, { "a": a, "box": box, "zh": zh, "upper": upper, "supply": p.supply! }), _jsx(Label, { "x": w / 2, "y": h - 11, "width": w - 20, "size": 18, "strong": true, "text": hide ? mark?.choice ? 'Vs = VR + VD' : zh ? '沿横轴标出二极管电压' : 'Mark the diode drop on the horizontal axis' : sum, "id": "loop", "tone": hide ? blue : navy })] });
}
