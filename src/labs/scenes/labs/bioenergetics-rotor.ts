// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bioenergetics-rotor.tsx.
import type { Pocket } from '../../../core/model/lecture/labs/bioenergetics-rotor.js';
import { rotorAt, stateName } from '../../../core/model/lecture/labs/bioenergetics-rotor.js';
import { fmt } from '../../../core/model/lecture/labs/lab-kit.js';
import { jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { angleAt, gold, keyline, Letter, mix, navy, Print, Proton, Rail, shade, shaft, slate, smooth,Ticket, violet, wash } from './bioenergetics-ink.js';
import type { SceneProps } from './paper.js';
import { faint, ink, muted, paper, seq, spot, Tag, useMark, waitingForMark, warm } from './paper.js';
type Rotor = ReturnType<typeof rotorAt>;
const full = 2 * Math.PI;
function Axis({ angle, id }: {
    angle: number;
    id: string;
}) {
    return _jsxs("g", { transform: `rotate(${angle})`, "data-axis": angle, children: [_jsx("circle", { r: 21, stroke: navy, fill: "#ec9640", strokeWidth: 2.6 }), _jsx("path", { d: "M-17 0Q-16 -12 0 -32Q16 -12 17 0Q16 18 0 18Q-16 18 -17 0Z", stroke: navy, fill: gold, strokeWidth: 2.25 }), _jsx("path", { d: "M-14 7Q-3 10 15 -2Q16 13 2 16Q-12 16 -14 7", fill: shade(id) }), _jsx("path", { d: "M-12 -4Q-10 -10 -3 -18", stroke: "white", strokeWidth: 3.2, fill: "none" }), _jsx("circle", { r: 5, fill: navy })] });
}
/** 按同一观察方向展开共轴的两端。上方的加号只标经过参考线的一个位点。 */
function Ring({ a, id }: {
    a: Rotor;
    id: string;
}) {
    const rx = a.n === 8 ? 21.5 : 17;
    const passing = (a.n - Math.round(a.phase * a.n)) % a.n;
    return _jsxs("g", { children: [_jsx("circle", { r: 82, fill: wash, stroke: keyline, strokeWidth: 2 }), _jsx("circle", { r: 40, fill: paper, stroke: keyline, strokeWidth: 2 }), _jsx("g", { transform: `rotate(${a.angle})`, children: seq(a.n).map(i => _jsxs("g", { "data-c-subunit": i + 1, transform: `rotate(${360 * i / a.n}) translate(0 -60)`, children: [_jsx("ellipse", { rx: rx, ry: 20.5, fill: i === 0 ? '#ffde84' : '#c7a4fc', stroke: navy, strokeWidth: 2.15 }), _jsx("path", { d: `M${-rx + 3} 6Q3 12 ${rx - 1} -5Q${rx + 1} 11 6 18Q-8 22 ${-rx + 3} 6Z`, fill: shade(id) }), _jsx("path", { d: "M-10 -6Q-7 -13 0 -14", stroke: "white", strokeWidth: 3.5, fill: "none" }), _jsx("circle", { r: 6.5, fill: i === 0 ? gold : '#9076dd', stroke: navy, strokeWidth: 1.7 })] }, i)) }), _jsx("g", { transform: `translate(${angleAt((passing / a.n + a.phase) * full, 60).join(' ')})`, children: _jsx(Proton, { x: 0, y: 0, r: 11.3 }) }), _jsx("path", { d: "M-7 -90H7L0 -79Z", fill: warm }), _jsx("path", { d: "M-35 -11A37 37 0 0 1 29 -23", stroke: keyline, strokeWidth: 2.3, fill: "none" }), _jsx("path", { d: "M21 -22L33 -15 30 -29Z", fill: keyline }), _jsx(Axis, { angle: a.angle, id: id })] });
}
function Site({ i, state, id, q }: {
    i: number;
    state: Pocket;
    id: string;
    q: number;
}) {
    const [x, y] = angleAt(i * full / 3, 59);
    const open = state === 'O', loose = state === 'L';
    const gap = mix(open ? 17 : loose ? 9 : 3, open ? 9 : loose ? 3 : 17, q);
    return _jsxs("g", { transform: `translate(${x} ${y})`, "data-pocket": i, "data-state": state, children: [_jsx("path", { d: `M${-gap} -27Q-34 -28 -35 -3Q-38 23 -12 29Q12 36 29 18C46 -10 ${gap + 16} -26 ${gap} -27L0 -14Z`, fill: open ? '#f1e9ff' : loose ? '#c6dcfc' : '#f8d889', stroke: navy, strokeWidth: 2.35 }), _jsx("path", { d: "M-32 5Q-16 25 15 17Q28 14 31 5Q27 28 3 29Q-25 31 -32 5Z", fill: shade(id) }), _jsx("path", { d: "M-28 -7Q-27 -13 -22 -16", stroke: "#fff", strokeWidth: 3, fill: "none" }), _jsx(Letter, { y: open ? 1 : -4.5, size: open ? 22 : 16, children: state }), loose && _jsx(Ticket, { x: 0, y: 12, size: 12, text: "ADP+Pᵢ", w: 58, h: 18, fill: slate }), state === 'T' && _jsx(Ticket, { x: 0, y: 12, size: 13, text: "ATP", w: 41, h: 19, fill: gold }), i === 0 && _jsxs("g", { transform: "translate(-34 -18)", children: [_jsx("circle", { r: 13, fill: "#e2f1ff", stroke: navy, strokeWidth: 2 }), _jsx(Letter, { size: 14.5, children: "β₁" })] })] });
}
function Head({ a, id }: {
    a: Rotor;
    id: string;
}) {
    return _jsxs("g", { children: [_jsx("circle", { r: 76, fill: wash }), seq(3).map(i => _jsxs("g", { transform: `rotate(${120 * i})`, children: [_jsx("path", { d: "M-20 -31Q-32 -21 -39 -8C-43 8 -34 21 -22 26L-5 20Q-20 4 -9 -18Z", fill: violet, stroke: navy, strokeWidth: 2 }), _jsx("path", { d: "M-28 -15Q-40 1 -29 13", stroke: "#fff", opacity: ".78", fill: "none", strokeWidth: 3 })] }, i)), seq(3).map(i => _jsx(Site, { i: i, state: a.site(i), id: id, q: smooth((a.t % 2 - 1.15) / .85) }, i)), _jsx(Axis, { angle: a.angle, id: id })] });
}
function Output({ a, x, y, w, h, zh, wait, kind, focus }: {
    a: Rotor;
    x: number;
    y: number;
    w: number;
    h: number;
    zh: boolean;
    wait: boolean;
    kind: 'atp' | 'through';
    focus: string | undefined;
}) {
    const protons = kind === 'through';
    const label = protons ? zh ? '整圈回流 H⁺' : 'Full turns · H⁺' : zh ? '释放 ATP' : 'ATP released';
    const value = protons ? a.protons : a.atp;
    const pending = protons && !wait && a.t > 0 && !a.whole;
    const color = protons ? warm : shaft;
    const n = protons ? a.n : 3;
    const dx = protons ? Math.min(16, w / 24) : Math.min(45, w * .12);
    const dy = Math.min(16.5, h * .043);
    return _jsxs("g", { ...spot(kind, label + ' ' + (wait ? '?' : value)), "data-pool": kind, children: [focus === kind && _jsx("path", { d: `M${x - w * .19} ${h * .742}h${w * .38}`, stroke: color, strokeWidth: 3.4 }), _jsxs(Tag, { x: x, y: y, color: color, strong: true, size: 16, children: [label, "　", wait ? '?' : pending ? '…' : value] }), pending && _jsx(Tag, { x: x, y: y + dy * 2, color: muted, size: 15, children: zh ? '转满一圈再数' : 'Count at a full turn' }), !wait && seq(value).map(i => {
                const xx = x + (i % n - (n - 1) / 2) * dx;
                const yy = y + dy * (1.08 + Math.floor(i / n));
                return protons ? _jsx(Proton, { x: xx, y: yy, r: dy * .455 }, i) :
                    _jsxs("g", { transform: `translate(${xx} ${yy})`, "data-release": i + 1, children: [_jsx("rect", { x: -17.7, y: -dy * .423, width: 35.4, height: dy * .846, rx: dy * .4, fill: gold, stroke: navy, strokeWidth: 1.45 }), _jsx(Letter, { size: Math.min(12, dy * .79), children: "ATP" })] }, i);
            }), !wait && !pending && !value && _jsx("path", { d: `M${x - 8} ${y + dy * 1.35}h16`, stroke: muted, strokeWidth: 2 })] });
}
export function Rotor({ p, t, uid, zh, compact, pairHeight, focus }: SceneProps) {
    const wait = waitingForMark(useMark());
    const a = rotorAt(p, wait ? 0 : t);
    const w = compact ? 400 : 640, h = pairHeight ?? (compact ? 400 : 320), s = compact ? h / 400 : .886;
    const left = w * (compact ? .247 : .216), right = w - left, mid = h * (compact ? .43 : .412);
    const top = a.site(0), status = 'β₁ · ' + top + ' ' + stateName(top, zh);
    const angle = fmt(a.angle, 1) + '°';
    const rotorName = zh ? 'F₀ · c 环' : 'F₀ · c-ring';
    const sitesName = zh ? 'F₁ · 催化位点' : 'F₁ · Catalytic sites';
    const cap = compact ? h * .162 : mid - 39;
    return _jsxs("g", { "data-energy": "rotor", children: [_jsx(Print, { id: uid }), _jsx(Tag, { x: 12, y: 25, anchor: "start", strong: true, size: 15, children: zh ? '环' : 'Ring' }), _jsx(Rail, { label: zh ? 'c 环大小' : 'Ring size', x: w * .17, y: 34, span: w * .212, n: p.ring!, control: "ring", values: ['c₈', 'c₁₀'] }), _jsx(Tag, { x: w * .554, y: 25, strong: true, size: 15, children: zh ? '整圈' : 'Turns' }), _jsx(Rail, { label: zh ? '整圈数' : 'Turns', x: w * .687, y: 34, span: w * .24, start: 1, n: p.turns!, control: "turns", values: ['1', '2', '3'] }), _jsx("path", { d: `M${left} ${mid}H${right}`, stroke: keyline, strokeWidth: 3, strokeDasharray: "4 7", opacity: ".55" }), _jsx(Tag, { x: compact ? left : w / 2, y: cap, color: keyline, size: 17, strong: true, children: rotorName }), _jsx(Tag, { x: compact ? right : w / 2, y: compact ? cap : cap + 82, color: keyline, size: 17, strong: true, children: sitesName }), !compact && _jsx(Tag, { x: w / 2, y: mid + 6, size: 16, strong: true, color: shaft, children: zh ? '同轴转动' : 'One shaft' }), _jsx("g", { transform: `translate(${left} ${mid}) scale(${s})`, ...spot('ring', rotorName + ' ' + a.n), children: _jsx(Ring, { a: a, id: uid }) }), _jsx("g", { transform: `translate(${right} ${mid}) scale(${s})`, ...spot('pocket', status), children: _jsx(Head, { a: a, id: uid }) }), _jsxs(Tag, { x: left, y: h * .709, size: 16.5, strong: true, color: focus === 'angle' ? shaft : ink, children: [zh ? '累计转角 ' : 'Total ', " ", angle] }), _jsx(Tag, { x: right, y: h * .709, size: 16.5, strong: true, color: focus === 'pocket' ? shaft : ink, children: status }), _jsx("path", { d: `M10 ${h * .742}H${w - 10}M${w / 2} ${h * .771}V${h * .97}`, stroke: faint, strokeWidth: 1.5 }), _jsxs("g", { "data-result": !wait && a.whole === p.turns ? a.atp : undefined, children: [_jsx(Output, { a, w, h, zh, wait, focus, x: left, y: h * .81, kind: "through" }), _jsx(Output, { a, w, h, zh, wait, focus, x: right, y: h * .81, kind: "atp" })] })] });
}
