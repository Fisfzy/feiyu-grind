// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/lightlab-rabi.tsx.
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import {pulseFrame,rabi,stateAt} from "../../../core/model/lecture/labs/lightlab-rabi.js";
import {percent} from "../../../core/model/lecture/labs/lightlab-series.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {VerticalGuess} from "./drive-paper.js";
import {NextShot,RecordTape} from "./lightlab-bench.js";
import {Dot,ochre,Pick,print,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,muted,paper,poly,type SceneProps,seq,spot,teal,useMark,waitingForMark} from "./paper.js";
import {Tap} from "./step-paper.js";
function Amplitude({ x, y, r, re, im, excited, zh }: {
    x: number;
    y: number;
    r: number;
    re: number;
    im: number;
    excited: boolean;
    zh: boolean;
}) {
    const c = excited ? blue : teal, ket = excited ? '|e⟩' : '|g⟩';
    return _jsxs("g", { "transform": `translate(${x} ${y})`, ...spot(excited ? 'excited' : 'ground', ket + (zh ? ' 的概率振幅' : ' probability amplitude')), children: [_jsx("circle", { "r": r, "fill": c, "fillOpacity": .045, "stroke": print, "strokeWidth": 1.5 }), _jsx("circle", { "r": r / 2, "fill": "none", "stroke": faint, "strokeWidth": 1.2, "strokeDasharray": "3 4" }), seq(24).map(i => _jsx("path", { "key": i, "transform": `rotate(${15 * i})`, "d": `M${r - 1} 0h${i % 3 ? 3 : 6}`, "stroke": print, "strokeWidth": 1.1 })), _jsx("path", { "d": `M-${r} 0H${r}M0 -${r}V${r}`, "fill": "none", "stroke": muted, "strokeOpacity": .7, "strokeWidth": 1.15 }), _jsx(Arrow, { "x1": 0, "y1": 0, "x2": r * re, "y2": -r * im, "color": c, "width": 3.8 }), _jsx(Dot, { "x": 0, "y": 0, "r": 3.8, "c": print }), _jsx(Txt, { "x": 0, "y": -r - 12, "w": 70, "text": ket, "bold": true, "size": 18, "c": c })] });
}
export function LightRabi({ p, t, uid, zh, compact }: SceneProps) {
    const mark = useMark(), waiting = waitingForMark(mark), a = rabi(p, waiting ? 0 : t), length = p.pulse!;
    const left = compact ? 57 : 335, w = compact ? 313 : 276, top = compact ? 234 : 89, bottom = compact ? 354 : 238;
    const X = (u: number) => left + w * u / 2, Y = (v: number) => bottom - (bottom - top) * v, x = X(length);
    const dials = compact ? [55, 163] : [70, 203], r = compact ? 39 : 51, y = compact ? 71 : 89, readY = compact ? 138 : 171;
    const meter = compact ? 307 : 137, step = compact ? 77 : 84;
    const timeline = zh ? '方脉冲终点' : 'End of square drive';
    const endState = stateAt(p, length);
    const firstPeak = a.frequency ? .5 / a.frequency : Infinity;
    return _jsx(_Fragment, { children: [_jsx(Amplitude, { "x": dials[0]!, "y": y, "r": r, "re": a.gr, "im": a.gi, "excited": false, "zh": zh }), _jsx(Amplitude, { "x": dials[1]!, "y": y, "r": r, "re": 0, "im": a.e, "excited": true, "zh": zh }), _jsx(Txt, { "x": dials[0]!, "y": readY, "w": compact ? 103 : 127, "c": teal, "bold": true, "size": 16.5, "id": "ground-p", "text": 'P(g) ' + (waiting ? '?' : percent(a.ground, 2)) }), _jsx(Txt, { "x": dials[1]!, "y": readY, "w": compact ? 103 : 127, "c": blue, "bold": true, "size": 16.5, "id": "output", "text": 'P(e) ' + (waiting ? '?' : percent(a.excited, 2)) }), _jsx(Txt, { "x": compact ? meter : 362, "y": compact ? 23 : 25, "w": compact ? 172 : 152, "size": 16, "c": print, "text": `f = ${fmt(p.drive!, 4)} MHz` }), _jsx(Txt, { "x": compact ? meter : 539, "y": compact ? 49 : 25, "w": compact ? 172 : 178, "size": 16, "c": print, "text": `δ = ${fmt(p.detune!, 4)} MHz` }), _jsx("g", { "transform": `translate(${compact ? 232 : 58} ${compact ? 83 : 208})`, children: _jsx(RecordTape, { "values": a.record.slice(-5), "width": compact ? 151 : 158, "label": zh ? '最近五次独立读出' : 'Last five independent results' }) }), _jsx(NextShot, { "x": meter, "y": compact ? 131 : 263, "k": a.k, "zh": zh, "w": 124, "after": pulseFrame }), _jsx(Txt, { "x": compact ? 286 : meter, "y": compact ? 173 : 307, "w": compact ? 203 : 249, "text": a.k ? `e   ${a.hits}/${a.k} · ${percent(a.rate!)}` :
                    zh ? '读出 —' : 'Readout —', "c": ochre, "size": 16, "id": "counts" }), _jsx(Txt, { "x": compact ? 92 : 465, "y": compact ? 173 : 55, "w": compact ? 174 : 268, "size": 16.5, "c": ochre, "bold": true, "id": "clock", "text": `${fmt(a.u, 4)} / ${fmt(length, 4)} μs` }), _jsx("rect", { "x": left, "y": top, "width": x - left, "height": bottom - top, "fill": blue, "fillOpacity": .035 }), [0, .25, .5, .75, 1].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": left, "u": left + w, "y": Y(v), "v": Y(v), "dash": !!v, "width": 1.2, "color": v ? faint : muted }), _jsx(Txt, { "x": left - 7, "y": Y(v) + 4.5, "w": 46, "align": "end", "text": v * 100 + '%', "c": muted, "size": 14.5 })] })), [0, .5, 1, 1.5, 2].map(v => _jsxs("g", { "key": v, children: [_jsx("path", { "d": `M${X(v)} ${bottom}v5`, "stroke": muted }), _jsx(Txt, { "x": X(v), "y": bottom + 24, "w": 38, "text": String(v), "c": muted, "size": 15 })] })), _jsx(Txt, { "x": left + w + 14, "y": bottom + 2, "w": 24, "c": muted, "text": "\u03BCs", "size": 15 }), !waiting && _jsx(_Fragment, { children: [a.ceiling !== 1 && _jsx(Guide, { "x": left, "y": Y(a.ceiling), "u": left + w, "v": Y(a.ceiling), "color": teal }), _jsx(Trace, { "points": poly(256, f => [X(2 * f), Y(stateAt(p, 2 * f).excited)]), "c": blue, "width": 2.75, "id": "curve", "name": zh ? '激发概率与脉冲长度' : 'Excitation versus pulse length' }), _jsx(Dot, { "x": x, "y": Y(endState.excited), "open": true, "r": 6.1, "c": ochre }), _jsx(Dot, { "x": X(a.u), "y": Y(a.excited), "r": 5.5, "c": blue, "id": "now", "name": 'P(e) = ' + percent(a.excited) })] }), _jsx("path", { "d": `M${x} ${top - 8}V${bottom}`, "stroke": ochre, "strokeWidth": 1.8, "strokeDasharray": "4 4" }), _jsx("path", { "d": `M${x} ${top - 2}l-11-15h22Z`, "fill": ochre, "stroke": paper, "strokeWidth": 1.5 }), _jsx(Drag, { "cx": x, "cy": top - 10, "control": "pulse", "r": 21, "value": px => (px - left) * 2 / w, "label": timeline }), _jsx(VerticalGuess, { "x": x, "y": top, "h": bottom - top, "zero": bottom, "unit": -(bottom - top) / 100, "value": endState.excited * 100 }), !compact && _jsx(_Fragment, { children: [[-1, 0, 1].map((v, i) => _jsx(Pick, { "key": v, "x": 325 + i * step, "y": 301, "w": step - 1, "size": 16, "c": print, "active": p.detune === v, "control": "detune", "value": v, "text": `δ ${v > 0 ? '+1' : v}` })), firstPeak <= 2 && p.drive !== 0 && !waiting && _jsx(_Fragment, { children: [_jsx(Txt, { "x": 582, "y": 301, "text": zh ? '第一个峰' : 'First peak', "w": 100, "c": blue, "bold": true, "size": 16 }), _jsx(Tap, { "x": 582, "y": 296, "w": 101, "h": 36, "label": zh ? '脉冲停在第一个峰' : 'Set pulse to the first peak', "control": "pulse", "value": firstPeak, "at": "keep" })] })] })] });
}
