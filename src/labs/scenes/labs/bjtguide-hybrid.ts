// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bjtguide-hybrid.tsx.
import type { HybridWiring } from '../../../core/model/lecture/labs/bjtguide-hybrid.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Port, Resistor, Source } from './bjtguide-paper.js';
import { Ground, Junction, navy,Wire } from './devices-paper.js';
import { blue, muted, paper, spot, Tag, teal, warm } from './paper.js';
import { Label, Tap } from './step-paper.js';
// B、C 导轨在同一高度。电容的引线只到各自极板，极板间不铺底线。
// E 连线在最后一个 C–E 支路处结束，负载的接地线另起一排。
const top = 42, emitter = 160, mid = 101, reference = 182;
const layouts = {
    mid: { r: 82, pi: 0, gm: 222, e: 151, rc: 331 },
    basic: { r: 59, pi: 123, gm: 235, e: 166, rc: 338 },
    loaded: { r: 47, pi: 104, gm: 174, e: 139, rc: 307 },
};
const ro = 251, rl = 363, bankY = 94;
function Plates({ x, y, bridge, hot }: {
    x: number;
    y: number;
    bridge: boolean;
    hot: boolean;
}) {
    return _jsxs("g", { transform: `translate(${x} ${y}) rotate(${bridge ? 90 : 0})`, ...(bridge ? spot('cmu', 'Cμ · B–C') : spot('cpi', 'Cπ · B–E')), children: [hot && _jsx("rect", { x: -21, y: -13, width: 42, height: 26, fill: blue, opacity: .14, rx: 6 }), _jsx(Wire, { d: "M-15 -5H15M-15 5H15", width: hot ? 4 : 3.3, tone: blue })] });
}
type BranchProps = {
    id: string;
    word: string;
    x: number;
    y?: number;
    from?: number;
    to: number;
    size?: number;
    ink: string;
    hot: boolean;
    print?: string | undefined;
};
// 输出侧的三个并排电阻把名称印在各自的符号内，避免窄屏上把字读到相邻支路。
function Branch({ id, word, x, print, y = print ? bankY : mid, from = top, to, size = print ? 62 : 39, ink, hot }: BranchProps) {
    return _jsxs("g", { children: [_jsx(Wire, { d: `M${x} ${from}V${y - size / 2}M${x} ${y + size / 2}V${to}`, tone: ink, width: hot ? 3.3 : 2.5 }), print ? _jsxs("g", { ...spot(id, word), children: [_jsx("rect", { x: x - 18, y: y - size / 2, width: 36, height: size, rx: 1, fill: paper, stroke: ink, strokeWidth: hot ? 3 : 2.4 }), _jsx("rect", { x: x - 17, y: y - size / 2 + 1, width: 34, height: size - 2, fill: ink, opacity: hot ? .12 : .06 }), _jsx(Tag, { x: x, y: y + 6, size: 16, color: ink, strong: true, children: print })] }) : _jsx(Resistor, { x: x, y: y, size: size, id: id, word: word, tone: ink, hot: hot })] });
}
export function HybridStage({ wiring, step, zh, trying }: {
    wiring: HybridWiring;
    step: number;
    zh: boolean;
    trying: boolean;
}) {
    const hf = wiring !== 'mid', loaded = wiring === 'loaded', hasRE = wiring !== 'basic';
    const { r, pi, gm, e, rc } = layouts[wiring], mu = (pi + gm) / 2;
    const output = step === 4 ? teal : navy, base = step === 1 ? blue : navy;
    const reHot = step === 0 || (!hf && step === 3), reInk = reHot ? blue : navy;
    const current = step === 2 || step === 4 ? warm : navy;
    const ground = loaded ? (rc + rl) / 2 : rc;
    const reName = zh ? 'RE · E–交流地' : 'RE · E–AC ground', rcName = zh ? 'RC · C–交流地' : 'RC · C–AC ground';
    return _jsxs("g", { children: [_jsx(Wire, { d: `M17 ${top}H${hf ? mu - 5 : r}`, tone: base }), _jsx(Wire, { d: `M${hf ? mu + 5 : gm} ${top}H383`, tone: output }), _jsx(Wire, { d: `M${r} ${emitter}H${loaded ? ro : gm}` }), _jsx(Port, { x: 17, y: top, id: "base", word: "B · vb" }), _jsx(Tag, { x: 37, y: 23, color: blue, size: 18, strong: true, id: "base", word: "B · vb", children: "B · vb" }), _jsx(Port, { x: 383, y: top, id: "outNode", word: "C · vc", color: teal }), _jsx(Tag, { x: 362, y: 23, color: teal, size: 18, strong: true, id: "outNode", word: "C · vc", children: "C · vc" }), _jsx(Branch, { x: r, id: "rpi", word: "rπ · B–E", ink: base, to: emitter, hot: step === 1 }), _jsx(Tag, { x: r + 23, y: mid + 6, size: 18, strong: true, color: base, id: "rpi", word: "rπ · B–E", children: "rπ" }), _jsxs("g", { ...spot('pi', 'vπ = vb − ve'), children: [_jsx(Tag, { x: hf ? 18 : 34, y: 73, color: blue, size: 18, strong: true, children: "+" }), _jsx(Tag, { x: hf ? 18 : 34, y: mid + 6, color: blue, size: 18, strong: true, children: "vπ" }), _jsx(Tag, { x: hf ? 18 : 34, y: 142, color: blue, size: 18, strong: true, children: "−" })] }), hf && _jsxs(_Fragment, { children: [_jsx(Junction, { x: r, y: top, tone: base }), _jsx(Wire, { d: `M${pi} ${top}V${mid - 5}M${pi} ${mid + 5}V${emitter}`, tone: step === 1 ? blue : navy }), _jsx(Plates, { x: pi, y: mid, bridge: false, hot: step === 1 }), _jsx(Tag, { x: pi + (loaded ? 27 : 38), y: loaded ? 86 : mid + 6, size: 18, color: blue, strong: true, id: "cpi", word: "Cπ · B–E", children: "Cπ" }), _jsx(Junction, { x: pi, y: top, tone: base }), _jsx(Junction, { x: pi, y: emitter }), _jsx(Plates, { x: mu, y: top, bridge: true, hot: step === 3 }), _jsx(Tag, { x: mu, y: 17, color: blue, size: 19, strong: true, id: "cmu", word: "Cμ · B–C", children: "Cμ" }), _jsx(Junction, { x: gm, y: top, tone: output })] }), _jsx(Wire, { d: `M${gm} ${top}V${mid - 27}M${gm} ${mid + 27}V${emitter}`, tone: current }), _jsx(Source, { x: gm, y: mid, dependent: true, id: "gm", word: "gm · vπ  (C → E)", tone: current }), _jsx(Tag, { x: loaded ? 211 : hf ? 282 : 160, y: hf ? 145 : mid + 6, size: 17, strong: true, color: current, id: "gm", word: "gm · vπ  (C → E)", children: "gm·vπ" }), loaded && _jsxs(_Fragment, { children: [_jsx(Junction, { x: gm, y: emitter }), _jsx(Branch, { x: ro, print: "ro", id: "ro", word: "ro · C–E", to: emitter, ink: step === 4 ? warm : navy, hot: step === 4 }), _jsx(Junction, { x: ro, y: top, tone: output })] }), _jsx(Junction, { x: e, y: emitter, tone: reInk }), _jsx(Tag, { x: e - 29, y: emitter + 23, size: 18, color: reInk, strong: true, children: "E" }), hasRE ? _jsxs("g", { children: [_jsx(Branch, { x: e, y: 191, from: emitter, to: 220, size: 32, id: "re", word: reName, ink: reInk, hot: reHot }), _jsx(Tag, { x: e + 21, y: 197, size: 17, anchor: "start", color: reInk, strong: true, id: "re", word: reName, children: zh ? 'RE 未旁路' : 'RE unbypassed' }), _jsx(Ground, { x: e, y: 220 })] }) : _jsxs("g", { children: [_jsx(Wire, { d: `M${e} ${emitter}V${reference}`, tone: reInk }), _jsx(Ground, { x: e, y: reference }), _jsx(Tag, { x: e, y: 224, size: 17, color: muted, children: "ve = 0" })] }), _jsx(Junction, { x: rc, y: top, tone: output }), _jsx(Branch, { x: rc, print: loaded ? 'RC' : undefined, id: "load", word: rcName, to: reference, ink: output, hot: step === 4 }), !loaded && _jsx(Tag, { x: rc + 35, y: mid + 6, size: 17, strong: true, color: output, id: "load", word: rcName, children: "RC" }), loaded && _jsxs(_Fragment, { children: [_jsx(Junction, { x: rl, y: top, tone: output }), _jsx(Branch, { x: rl, print: "RL", id: "rl", word: zh ? 'RL · C–交流地' : 'RL · C–AC ground', to: reference, ink: output, hot: step === 4 }), _jsx(Wire, { d: `M${rc} ${reference}H${rl}`, tone: output }), _jsx(Junction, { x: ground, y: reference, tone: output })] }), _jsx(Ground, { x: ground, y: reference }), _jsx(Label, { x: 324, y: 224, width: 149, size: 16, text: zh ? 'VCC → 交流地' : 'VCC → AC ground', tone: muted, id: "acGround" }), trying && _jsxs(_Fragment, { children: [_jsx(Tap, { x: e, y: hasRE ? 191 : 187, w: 38, h: hasRE ? 54 : 44, control: "time", value: hf ? 0 : 4.5, label: hasRE ? 'RE' : (zh ? '射极接地' : 'Emitter ground') }), _jsx(Tap, { x: r + 10, y: mid, w: 52, h: 72, control: "time", value: 1.5, label: "rπ" }), hf && _jsx(Tap, { x: pi + (loaded ? 11 : 19), y: mid, w: loaded ? 61 : 78, h: 62, control: "time", value: 1.5, label: "Cπ" }), _jsx(Tap, { x: gm, y: mid - 2, w: 56, h: 58, control: "time", value: 3, label: "gm · vπ" }), hf && _jsx(Tap, { x: mu, y: 30, w: 62, h: 63, control: "time", value: 4.5, label: "Cμ" }), loaded && _jsx(Tap, { x: ro, y: bankY, w: 48, h: 72, control: "time", value: 6, label: "ro" }), _jsx(Tap, { x: rc, y: loaded ? bankY : mid, w: loaded ? 48 : 37, h: 72, control: "time", value: 6, label: "RC" }), loaded && _jsx(Tap, { x: rl, y: bankY, w: 48, h: 72, control: "time", value: 6, label: "RL" }), _jsx(Tap, { x: 321, y: 224, w: 154, h: 37, control: "time", value: 0, label: zh ? '电源交流地' : 'AC supply ground' })] })] });
}
