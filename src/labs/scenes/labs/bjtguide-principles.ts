// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bjtguide-principles.tsx.
import { guideNames, type GuideState,guideState } from '../../../core/model/lecture/labs/bjtguide-principles.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { HybridStage } from './bjtguide-hybrid.js';
import { Hybrid, PairCircuit, Sweep } from './bjtguide-paper.js';
import { Bias, Follower, LoadLine, type Part,Waves } from './bjtguide-sheets.js';
import { navy,Wire } from './devices-paper.js';
import { blue, faint, Guide, muted, Pin, type SceneProps,teal, warm } from './paper.js';
import { Label, Tap } from './step-paper.js';
function Split({ a, trying }: Part) {
    const { zh, f, side } = a;
    const left = side > 0 ? teal : side < 0 ? muted : blue, right = side > 0 ? muted : side < 0 ? teal : blue;
    // 只画分流趋势，粗细没有额定电流刻度。
    const x = 94 + 212 * f;
    return _jsxs("g", { children: [_jsx(PairCircuit, { zh: zh, ink: { left, right, arrow1: 1.9 + f * 3.4, arrow2: 5.3 - f * 3.4 } }), _jsx(Guide, { x: 94, u: 306, y: 268, v: 268, color: muted, dash: false }), _jsx(Guide, { x: 200, u: 200, y: 261, v: 275, color: navy, dash: false }), _jsx(Label, { x: 41, y: 274, text: "vB₁ < vB₂", size: 16, width: 79, tone: navy }), _jsx(Label, { x: 359, y: 274, text: "vB₁ > vB₂", size: 16, width: 79, tone: navy }), _jsx(Pin, { x: x, y: 268, id: "steer", color: side === 0 ? blue : teal, word: a.effect, r: 7.6 }), trying && _jsx(Sweep, { x: x, y: 268, left: 94, right: 306, label: zh ? '改变基极电位差' : 'Steer the input difference' })] });
}
function Name({ a, trying }: {
    a: GuideState;
    trying: boolean;
}) {
    const { m, zh } = a;
    return _jsxs("g", { children: [_jsx(Label, { x: 158, y: 27, width: 242, text: a.title, size: 20, strong: true, tone: navy, id: "view" }), trying && [-1, 1].map(d => {
                const x = d === -1 ? 20 : 296, n = (m + guideNames.length + d) % guideNames.length;
                return _jsxs("g", { children: [_jsx(Wire, { d: `M${x - d * 4} 14l${d * 7} 7 ${-d * 7} 7`, width: 3, tone: blue }), _jsx(Tap, { x: x, y: 21, w: 39, h: 40, control: "mode", value: n, label: guideNames[n]![zh ? 0 : 1] })] }, d);
            })] });
}
function Readout({ a, compact }: {
    a: GuideState;
    compact: boolean;
}) {
    const { m, zh, rule, effect, side } = a, w = compact ? 372 : 203, x = compact ? 200 : 521, y = compact ? (m === 5 ? 333 : 311) : 97;
    const why = a.detail ? a.detail.why[zh ? 0 : 1] : m >= 8 ? (a.wave.limit === 'cut' ? 'IC ≈ 0, vC ≈ VCC' : a.wave.limit === 'sat' ? 'vC ≈ VCE,sat' :
        a.input > 0 ? (zh ? 'IC 增大，RC 压降增大' : 'Higher IC, larger RC drop') :
            a.input < 0 ? (zh ? 'IC 减小，RC 压降减小' : 'Lower IC, smaller RC drop') : (zh ? '输入与输出都在静态值' : 'Both signals at bias')) : [
        zh ? 'RB 和 RC 共用电源' : 'RB and RC share VCC',
        zh ? '负载线的斜率 −1/RC' : 'Load slope −1/RC',
        a.input < 0 ? (zh ? '输入负谷对准输出高峰' : 'Input low, output high') : (zh ? '输入正峰对准输出低谷' : 'Input high, output low'),
        zh ? '从 C 流向 E 为正' : 'Positive from C to E',
        zh ? 'C 为交流地，E 取输出' : 'AC ground at C, out at E',
        !side ? (zh ? '等输入，尾流平分' : 'Equal input, equal split') : side > 0 ? 'vC₁ < vC₂' : 'vC₁ > vC₂',
        'VE = IE RE',
        zh ? 'VBB 与 VCC 分开' : 'Separate VBB and VCC',
    ][m]!;
    const step = compact ? (m === 5 ? 26 : 33) : 50;
    return _jsxs("g", { children: [!compact && _jsx(Guide, { x: 402, u: 402, y: 62, v: 272, dash: false, color: faint }), _jsx(Label, { x: x, y: y, width: w, size: 19, text: why, tone: navy, strong: true, id: "why" }), _jsx(Label, { x: x, y: y + step, width: w, size: 20, strong: true, tone: blue, text: rule, id: "rule" }), _jsx(Label, { x: x, y: y + 2 * step, width: w, size: 18, strong: true, tone: m === 2 || a.wave.limit ? warm : teal, text: effect, id: "effect" }), !compact && _jsx(Label, { x: x, y: 260, width: w, size: 17, tone: muted, text: (zh ? '正在看：' : 'Now: ') + a.phase, id: "stage" })] });
}
export function BjtGuide(props: SceneProps) {
    const { zh, p, t } = props, compact = !!props.compact, trying = !!props.trying, a = guideState(p, t, zh), part = { a, trying };
    const m = a.m;
    return _jsxs("g", { children: [_jsx(Name, { a: a, trying: trying }), _jsx("g", { transform: `translate(${compact ? 0 : 3} ${m === 5 ? 38 : compact ? 47 : 55})`, children: a.wiring ? _jsx(HybridStage, { wiring: a.wiring, step: a.k, zh: zh, trying: trying }) :
                    m === 1 ? _jsx(LoadLine, { ...part }) : a.layout === 2 ? _jsx(Waves, { ...part }) : m === 3 ? _jsxs("g", { children: [_jsx(Hybrid, { follower: false, zh: zh, step: Math.min(3, a.k) }), trying && _jsxs(_Fragment, { children: [_jsx(Tap, { x: 106, y: 112, w: 98, h: 98, control: "time", value: 1.5, label: "rπ" }), _jsx(Tap, { x: 238, y: 113, w: 90, h: 94, control: "time", value: 3, label: "gm · vπ" }), _jsx(Tap, { x: 329, y: 120, w: 79, h: 100, control: "time", value: 6, label: "RC" })] })] }) : m === 4 ? _jsx(Follower, { ...part }) : m === 5 ? _jsx(Split, { ...part }) : _jsx(Bias, { ...part }) }), _jsx(Readout, { a: a, compact: compact })] });
}
