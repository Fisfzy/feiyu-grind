/** 电路：三要素法、电源等效、最大功率、频率响应、运放、迟滞比较、稳压管、负反馈、直流电源、交越失真。 */
import { neat, num, p, range, through } from './kit-parts'
import { has, type Material,material, NONE } from './kit-types'
import type { Part } from './types'

/** 一个方块电阻，横着或竖着，字写在旁边。 */
const resistor = (id: string, x: number, y: number, text: string, upright = false, more: Record<string, number | string> = {}): Part[] => [p('box', id, { x, y, w: upright ? 0.36 : 1, h: upright ? 1 : 0.36, square: true, tone: 'ink', ...more }), p('text', `${id}t`, { x: upright ? x + 0.28 : x, y: upright ? y : y + 0.24, side: upright ? 'right' : 'above', text, tone: 'ink', ...more })]
const wire = (id: string, points: readonly string[], more: Record<string, number | string | boolean> = {}): Part => p('poly', id, { points: [...points], open: true, tone: 'ink', ...more })
const ground = (id: string, x: number, y: number): Part[] => [0.3, 0.19, 0.08].map((w, i) => p('line', `${id}${i}`, { x: x - w, y: neat(y - i * 0.11), x2: x + w, y2: neat(y - i * 0.11), tone: 'ink' }))
const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))

/** 运放五种接法的输出。 */
export function opampOut(how: string, a: number, b: number, r: number, f: number, rail: number): { ideal: number; out: number } {
  const g = f / r, ideal = how === 'inverting' ? -g * a : how === 'noninverting' ? (1 + g) * a : how === 'follower' ? a : how === 'summing' ? -g * (a + b) : g * (b - a)
  return { ideal, out: has(rail) ? Math.max(-rail, Math.min(rail, ideal)) : ideal }
}

export const ANALOG: readonly Material[] = [
  material<{ start: number; final: number; tau: number; t: number }>({
    name: 'three-parameters', title: ['一阶电路的三要素法', 'First-order transients from three numbers'], course: 'circuits',
    cue: /三要素|一阶(?:电路|RC|RL)|零(?:输入|状态)响应|全响应|暂态|换路|\bRL\b.{0,10}(?:电路|充|电流|暂态)|first[- ]order (?:circuit|transient|response)|time constant|(?:zero[- ](?:input|state)|natural|step) response|\bRL circuit/i,
    shows: 'any first-order voltage or current from its start, its final value and the time constant: the tangent at the start reaches the final value after exactly one time constant. Drag the time',
    inputs: { start: num(2, -1e4, 1e4, ['开始的值', 'start value'], { step: 0.5 }), final: num(10, -1e4, 1e4, ['最后的值', 'final value'], { step: 0.5 }), tau: num(2, 1e-9, 1e6, ['时间常数 τ', 'time constant τ'], { step: 0.1, unit: 'ms' }), t: num(2, 0, 1e7, ['时刻', 'time'], { step: 0.1, unit: 'ms' }) },
    check: ({ start, final }) => (start === final ? 'start and final are the same, so nothing changes' : undefined),
    parts: ({ start, final, tau, t }, z) => {
      const wide = neat(Math.max(tau * 5, t * 1.1)), [lo, hi] = [Math.min(start, final, 0), Math.max(start, final, 0)], room = (hi - lo) * 0.16, f = (x: string): string => `final+(start-final)*exp(-(${x})/tau)`
      return [
        p('axes', 'plane', { x: [0, wide], y: [neat(lo - (lo < 0 ? room : 0)), neat(hi + room)], xLabel: 'ms', yLabel: '' }), p('line', 'end', { x: 0, y: 'final', x2: wide, y2: 'final', tone: 'green', dash: true }), p('text', 'nEnd', { x: neat(wide * 0.86), y: 'final', side: final < 0 && final < start ? 'below' : 'above', text: z('最后 {final}', 'final {final}'), tone: 'green' }), p('line', 'tangent', { x: 0, y: 'start', x2: 'tau', y2: 'final', tone: 'muted', dash: true }),
        p('curve', 'u', { y: f('x'), from: 0, to: wide, tone: 'blue', thick: true }), p('line', 'one', { x: 'tau', y: 0, x2: 'tau', y2: Math.abs(final) < Math.abs(start) ? f('tau') : 'final', tone: 'muted', dash: true }), p('text', 'nTau', { x: neat(tau + wide * 0.012), y: neat((hi >= -lo ? 0.1 : -0.1) * (hi - lo)), side: 'right', text: 'τ', big: true, tone: 'ink' }), p('dot', 'here', { x: 't', y: f('t'), tone: 'hot', hollow: true, move: ['t'] }),
        p('read', 'now', { is: f('t'), text: z('这时的值', 'value now'), ask: true }), p('read', 'done', { is: '(1-exp(-t/tau))*100', text: z('走完了全程的', 'share of the way'), unit: '%' }),
      ]
    },
  }),
  material<{ U: number; R: number; load: number }>({
    name: 'source-swap', title: ['电压源和电流源互换，外面看一样', 'Swapping a voltage source for a current source'], course: 'circuits',
    cue: /戴维(?:南|宁)|诺顿|电源(?:的)?等效|等效(?:变换|电源|电路)|(?:电压|电流)源.{0,10}(?:互换|等效|变换)|th[eé]venin|norton|source (?:transformation|conversion)|equivalent source/i,
    shows: 'a voltage source with its resistor in series and, next to it, the current source with the same resistor across: any load gets the same voltage and current from both',
    inputs: { U: num(12, 0.001, 1e5, ['电压源', 'source voltage'], { step: 0.5, unit: 'V' }), R: num(4, 0.001, 1e6, ['内阻', 'source resistance'], { step: 0.5, unit: 'Ω' }), load: num(8, 0.001, 1e6, ['负载', 'load'], { step: 0.5, unit: 'Ω' }) }, end: 1,
    parts: ({ U, R, load }, z) => {
      const one = (x: number, id: string, series: boolean): Part[] => [
        p('circle', `${id}s`, { x, y: 0, r: 0.5, tone: series ? 'hot' : 'green' }), p('text', `${id}m`, { x, y: 0, text: series ? '+' : '↑', big: true, tone: series ? 'hot' : 'green' }), p('text', `${id}v`, { x: x - 0.55, y: 0, side: 'left', text: series ? '{U} V' : `${short(U / R)} A`, tone: series ? 'hot' : 'green' }),
        ...(series ? [wire(`${id}a`, [`${x},0.5`, `${x},1.5`, `${x + 0.75},1.5`]), ...resistor(`${id}r`, x + 1.25, 1.5, '{R} Ω'), wire(`${id}b`, [`${x + 1.75},1.5`, `${x + 3},1.5`, `${x + 3},0.5`])] : [wire(`${id}a`, [`${x},0.5`, `${x},1.5`, `${x + 3},1.5`, `${x + 3},0.5`]), ...resistor(`${id}r`, x + 1.45, 0, '{R} Ω', true), wire(`${id}c`, [`${x + 1.45},1.5`, `${x + 1.45},0.5`]), wire(`${id}d`, [`${x + 1.45},-0.5`, `${x + 1.45},-1.5`])]),
        ...resistor(`${id}l`, x + 3, 0, '{load} Ω', true), wire(`${id}e`, [`${x},-0.5`, `${x},-1.5`, `${x + 3},-1.5`, `${x + 3},-0.5`]),
      ]
      return [
        p('space', 'sheet', { x: [-1.5, 11.1], y: [-2.1, 2.3] }), ...one(0, 'a', true), ...one(6.6, 'b', false), p('arrow', 'same', { x: 3.9, y: 0.95, x2: 5.7, y2: 0.95, both: true, tone: 'green', thick: true }),
        p('read', 'I', { is: 'U/R', text: z('电流源该取', 'current source'), unit: 'A', ask: true }), p('read', 'u', { is: neat(U * load / (R + load)), text: z('两边负载电压都是', 'load voltage in both'), unit: 'V', show: 1 }), p('read', 'i', { is: neat(U / (R + load)), text: z('负载电流都是', 'load current in both'), unit: 'A', show: 1 }),
      ]
    },
  }),
  material<{ U: number; R: number; load: number }>({
    name: 'max-power', title: ['负载多大时得到的功率最大', 'The load that gets the most power'], course: 'circuits',
    cue: /最大功率(?:传输|输出|定理)?|(?:阻抗|负载)匹配|负载.{0,8}功率最大|maximum power (?:transfer|theorem)|(?:impedance|load) matching/i,
    shows: 'the power in the load against its resistance: it climbs, peaks where the load equals the source resistance and falls again. Drag the load',
    inputs: { U: num(12, 0.001, 1e5, ['开路电压', 'open-circuit voltage'], { step: 0.5, unit: 'V' }), R: num(4, 0.001, 1e6, ['内阻', 'source resistance'], { step: 0.5, unit: 'Ω' }), load: num(10, 0, 1e7, ['负载', 'load'], { step: 0.5, unit: 'Ω' }) },
    parts: ({ U, R, load }, z) => {
      const top = U * U / (4 * R), wide = neat(Math.max(R * 5, load * 1.15)), f = (x: string): string => `U^2*(${x})/(R+${x})^2`
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, neat(top * 1.25)], xLabel: 'Ω', yLabel: 'W' }), p('curve', 'P', { y: f('x'), from: 0, to: wide, tone: 'blue', thick: true }), p('line', 'peak', { x: 'R', y: 0, x2: 'R', y2: neat(top), tone: 'green', dash: true }), p('dot', 'top', { x: 'R', y: neat(top), tone: 'green', text: z('负载 = 内阻', 'load = source'), side: 'above' }), p('dot', 'here', { x: 'load', y: f('load'), tone: 'hot', hollow: true, move: ['load'] }),
        p('read', 'P', { is: f('load'), text: z('现在负载得到', 'power in the load now'), unit: 'W' }), p('read', 'most', { is: 'U^2/(4*R)', text: z('最多能得到', 'most possible'), unit: 'W', ask: true }), p('read', 'eff', { is: 'load/(R+load)*100', text: z('效率', 'efficiency'), unit: '%' }),
      ]
    },
  }),
  material<{ R: number; C: number; f: number; how: string }>({
    name: 'rc-filter', title: ['RC 滤波：哪些频率过得去', 'What an RC filter lets through'], course: 'circuits',
    cue: /(?:RC|低通|高通)\s*(?:滤波|电路的频率)|截止频率|波特图|幅频|相频|频率(?:响应|特性)|−?-?3\s*dB|(?:low|high)[- ]pass|cut-?off frequency|bode|frequency response/i,
    shows: 'gain in dB and phase over a logarithmic frequency axis with the corner marked: −3 dB and 45° there, 20 dB per decade beyond. Drag the frequency',
    inputs: { R: num(1000, 0.1, 1e8, ['电阻', 'resistance'], { step: 100, unit: 'Ω' }), C: num(0.1, 1e-6, 1e6, ['电容', 'capacitance'], { step: 0.01, unit: 'µF' }), f: num(5000, 0.0001, 1e12, ['频率', 'frequency'], { step: 100, unit: 'Hz' }), how: { value: 'low-pass', pick: ['low-pass', 'high-pass'] } },
    parts: ({ R, C, f, how }, z) => {
      const low = how === 'low-pass', corner = 1 / (2 * Math.PI * R * C * 1e-6), mid = Math.log10(corner), now = Math.log10(f), from = Math.floor(Math.min(mid - 2, now)), to = Math.ceil(Math.max(mid + 2, now)), ratio = (x: string): string => `10^(${low ? `${x}-(${neat(mid)})` : `${neat(mid)}-(${x})`})`, dB = (x: string): string => `-10*log(1+(${ratio(x)})^2)`, turn = (x: string): string => `${low ? '-' : ''}atan(${ratio(x)})*180/pi`, floor = neat(Math.min(-45, -20 * Math.max(low ? to - mid : mid - from, 0) - 5))
      return [
        p('axes', 'gain', { x: [from, to], y: [floor, 8], xLabel: 'lg f', yLabel: 'dB' }), p('curve', 'g', { y: dB('x'), from, to, tone: 'blue', thick: true, in: 'gain' }), p('line', 'c1', { x: neat(mid), y: floor, x2: neat(mid), y2: 0, tone: 'green', dash: true, in: 'gain' }), p('dot', 'corner', { x: neat(mid), y: -3.0103, tone: 'green', in: 'gain' }), p('text', 'n3', { x: neat(mid + (low ? -0.12 : 0.12)), y: neat(floor * 0.3), side: low ? 'left' : 'right', text: '−3 dB', tone: 'green', in: 'gain' }), p('dot', 'here', { x: 'log(f)', y: dB('log(f)'), tone: 'hot', hollow: true, in: 'gain' }),
        p('axes', 'phase', { x: [from, to], y: low ? [-100, 10] : [-10, 100], xLabel: 'lg f', yLabel: '°' }), p('curve', 'h', { y: turn('x'), from, to, tone: 'violet', thick: true, in: 'phase' }), p('line', 'c2', { x: neat(mid), y: low ? -45 : 0, x2: neat(mid), y2: low ? 0 : 45, tone: 'green', dash: true, in: 'phase' }), p('dot', 'there', { x: 'log(f)', y: turn('log(f)'), tone: 'hot', in: 'phase' }),
        p('read', 'fc', { is: short(corner), text: z('截止频率', 'corner frequency'), unit: 'Hz', ask: true }), p('read', 'A', { is: `round(1e9*${dB('log(f)')})/1e9`, text: z('这个频率的增益', 'gain at this frequency'), unit: 'dB' }), p('read', 'keep', { is: `100*10^((${dB('log(f)')})/20)`, text: z('幅度剩下', 'amplitude left'), unit: '%' }),
      ]
    },
  }),
  material<{ how: string; a: number; b: number; r: number; f: number; rail: number }>({
    name: 'opamp-kinds', title: ['运放几种接法的输出', 'The output of common op-amp circuits'], course: 'circuits',
    cue: /运(?:算)?放(?:大器)?.{0,14}(?:反相|同相|加法|减法|差分|跟随|放大倍数|输出)|反相(?:比例|放大|加法)|同相(?:比例|放大)|电压跟随器|虚短|虚断|op[- ]?amp|(?:non-?)?inverting amplifier|summing amplifier|difference amplifier|voltage follower|virtual (?:short|ground)/i,
    shows: 'the circuit drawn for the kind asked about with its resistors, and the output it gives: the two inputs stay equal, no current goes in, and the supply sets the limit',
    inputs: { how: { value: 'inverting', pick: ['inverting', 'noninverting', 'follower', 'summing', 'difference'] }, a: num(0.5, -100, 100, ['输入 u₁', 'input u₁'], { step: 0.1, unit: 'V' }), b: num(0.3, -100, 100, ['输入 u₂（加法、减法用）', 'input u₂'], { step: 0.1, unit: 'V', opt: true, is: 'give it for summing and difference', need: ({ how }) => how === 'summing' || how === 'difference' }), r: num(10, 0.001, 1e6, ['输入电阻', 'input resistor'], { step: 1, unit: 'kΩ' }), f: num(50, 0.001, 1e6, ['反馈电阻', 'feedback resistor'], { step: 1, unit: 'kΩ' }), rail: num(12, 0.1, 1000, ['电源 ±', 'supply ±'], { step: 1, unit: 'V', opt: true, unsaid: NONE }) }, end: 1,
    parts: ({ how, a, b, r, f, rail }, z) => {
      const { ideal, out } = opampOut(how, a, b, r, f, rail), two = how === 'summing' || how === 'difference', plus = how === 'noninverting' || how === 'follower', u1 = 'u₁ = {a} V', u2 = 'u₂ = {b} V', pin = (id: string, x: number, y: number, text: string, tone = 'blue'): Part[] => [p('circle', id, { x, y, r: 0.07, tone }), p('text', `${id}t`, { x: x - 0.12, y, side: 'left', text, tone })]
      return [
        p('space', 'sheet', { x: [-5.7, 4.2], y: [-2.75, 3] }), p('poly', 'amp', { points: ['0,1.1', '0,-1.1', '2,0'], tone: 'ink' }), p('text', 'minus', { x: 0.28, y: 0.55, text: '−', big: true, tone: 'ink' }), p('text', 'plus', { x: 0.28, y: -0.55, text: '+', big: true, tone: 'ink' }), wire('out', ['2,0', '3.3,0']), p('circle', 'o', { x: 3.37, y: 0, r: 0.07, tone: 'hot' }), p('text', 'oN', { x: 3.45, y: 0, side: 'right', text: 'uₒ', tone: 'hot' }),
        ...(how === 'follower' ? [wire('back', ['2.6,0', '2.6,2.1', '-0.7,2.1', '-0.7,0.55', '0,0.55'])] : [wire('back1', ['2.6,0', '2.6,2.1', '1.5,2.1']), ...resistor('Rf', 1, 2.1, '{f} kΩ'), wire('back2', ['0.5,2.1', '-0.7,2.1', '-0.7,0.55', '0,0.55'])]),
        ...(how === 'inverting' || two ? [...pin('in1', -3.6, 0.55, u1), wire('w1', ['-3.53,0.55', '-2.8,0.55']), ...resistor('R1', -2.3, 0.55, '{r} kΩ'), wire('w2', ['-1.8,0.55', '-0.7,0.55'])] : []),
        ...(how === 'summing' ? [...pin('in2', -3.6, 1.75, u2), wire('w3', ['-3.53,1.75', '-2.8,1.75']), ...resistor('R2', -2.3, 1.75, '{r} kΩ'), wire('w4', ['-1.8,1.75', '-1.25,1.75', '-1.25,0.55'])] : []),
        ...(how === 'noninverting' ? [...resistor('R1', -2, 0.55, '{r} kΩ'), wire('w1', ['-1.5,0.55', '-0.7,0.55']), wire('w2', ['-2.5,0.55', '-3.1,0.55', '-3.1,0.2']), ...ground('g1', -3.1, 0.2)] : []),
        ...(plus ? [...pin('in1', -3.6, -0.9, u1), wire('w5', ['-3.53,-0.9', '-0.7,-0.9', '-0.7,-0.55', '0,-0.55'])] : how === 'difference' ? [...pin('in2', -3.6, -0.55, u2), wire('w5', ['-3.53,-0.55', '-2.8,-0.55']), ...resistor('R3', -2.3, -0.55, '{r} kΩ'), wire('w6', ['-1.8,-0.55', '0,-0.55']), wire('w7', ['-0.9,-0.55', '-0.9,-1.1']), ...resistor('R4', -0.9, -1.6, '{f} kΩ', true), ...ground('g2', -0.9, -2.1)] : [wire('w5', ['0,-0.55', '-0.7,-0.55', '-0.7,-1.4']), ...ground('g2', -0.7, -1.4)]),
        p('read', 'gain', { is: how === 'follower' ? 1 : how === 'noninverting' ? neat(1 + f / r) : neat(f / r), text: how === 'noninverting' ? '1 + Rf/R' : how === 'follower' ? z('放大倍数', 'gain') : 'Rf/R' }), p('read', 'out', { is: neat(out), text: 'uₒ', unit: 'V', show: 1, ask: true }), ...(Math.abs(ideal) > rail ? [p('read', 'cut', { is: 0, text: z('算出来是', 'the formula gives'), options: [z(`${short(ideal)} V，电源给不了，停在 ±${rail} V`, `${short(ideal)} V, but the supply stops it at ±${rail} V`), ' '], show: 1 })] : []),
      ]
    },
  }),
  material<{ low: number; high: number; A: number; noise: number }>({
    name: 'schmitt', title: ['迟滞比较器：两个阈值挡住抖动', 'A comparator with two thresholds'], course: 'circuits',
    cue: /迟滞(?:比较器)?|滞回|施密特(?:触发|电路|反相)|(?:单限|双限|窗口)比较器|上(?:限|门限)阈值|回差|schmitt (?:trigger|inverter)|hysteresis.{0,16}(?:comparator|threshold|trigger)|comparator with/i,
    shows: 'a shaky input with an upper and a lower threshold, and the output that only flips up above the one and back below the other, so small wiggles do nothing',
    inputs: { low: num(-1, -50, 50, ['下阈值', 'lower threshold'], { step: 0.1, unit: 'V' }), high: num(1, -50, 50, ['上阈值', 'upper threshold'], { step: 0.1, unit: 'V' }), A: num(3, 0.1, 100, ['输入幅度', 'input amplitude'], { step: 0.1, unit: 'V' }), noise: num(0.6, 0, 20, ['抖动', 'noise'], { step: 0.1, unit: 'V', opt: true }) },
    check: ({ low, high, A, noise }) => (low >= high ? 'the upper threshold has to be above the lower one' : noise > A ? 'the noise is larger than the signal' : undefined),
    parts: ({ low, high, A, noise }, z) => {
      const N = 400, u = range(N + 1).map((i) => { const t = i / N * 4 * Math.PI; return A * Math.sin(t) + noise * Math.sin(t * 13 + 3) * 0.5 + noise * Math.sin(t * 29) * 0.5 }), flips = (lo: number, hi: number): [number, boolean][] => { let on = u[0]! > hi; const out: [number, boolean][] = [[0, on]]; u.forEach((v, i) => { const next = on ? v >= lo : v > hi; if (next !== on) { on = next; out.push([i, on]) } }); return out }, two = flips(low, high), mid = (low + high) / 2, single = flips(mid, mid), top = A + noise, base = -top * 2.35, H = top * 0.7, pts: [number, number][] = []
      for (const [i, on] of two) { const x = i / N * 4; if (pts.length) pts.push([x, pts.at(-1)![1]]); pts.push([x, base + (on ? H : 0)]) } pts.push([4, pts.at(-1)![1]])
      return [
        p('axes', 'plane', { x: [0, 4.75], y: [neat(base - top * 0.25), neat(top * 1.35)], xLabel: '', yLabel: '', bare: true }), p('line', 'hi', { x: 0, y: 'high', x2: 4, y2: 'high', tone: 'hot', dash: true }), p('line', 'lo', { x: 0, y: 'low', x2: 4, y2: 'low', tone: 'green', dash: true }), p('text', 'nHi', { x: 4.38, y: 'high', side: 'above', text: '{high} V', tone: 'hot' }), p('text', 'nLo', { x: 4.38, y: 'low', side: 'below', text: '{low} V', tone: 'green' }), p('poly', 'in', { points: through(u.map((v, i) => [i / N * 4, v] as const).filter((_, i) => i % 2 === 0)), open: true, tone: 'blue' }), p('poly', 'out', { points: through(pts), open: true, tone: 'violet', thick: true }),
        p('text', 'nIn', { x: 0.05, y: neat(top * 1.18), side: 'right', text: z('输入', 'input'), tone: 'blue' }), p('text', 'nOut', { x: 0.05, y: neat(base + H * 1.45), side: 'right', text: z('输出', 'output'), tone: 'violet' }),
        p('read', 'gap', { is: neat(high - low), text: z('回差', 'hysteresis'), unit: 'V', ask: true }), p('read', 'two', { is: two.length - 1, text: z('输出翻了几次', 'times the output flipped') }), p('read', 'one', { is: single.length - 1, text: z('只有一个阈值会翻', 'with a single threshold') }),
      ]
    },
  }),
  material<{ U: number; R: number; Uz: number; load: number }>({
    name: 'zener-regulator', title: ['稳压管：输入变了，输出还稳不稳', 'A Zener regulator'], course: 'circuits',
    cue: /稳压(?:二极)?管|齐纳|稳压电路.{0,10}(?:限流|负载)|限流电阻.{0,10}稳压|zener/i,
    shows: 'output against input: below a certain input the Zener is off and the output just follows the divider, above it the output stays flat and the Zener takes the spare current. Drag the input',
    inputs: { U: num(12, 0, 1000, ['输入电压', 'input voltage'], { step: 0.5, unit: 'V' }), R: num(200, 1, 1e6, ['限流电阻', 'series resistor'], { step: 10, unit: 'Ω' }), Uz: num(6, 0.5, 400, ['稳压值', 'Zener voltage'], { step: 0.1, unit: 'V' }), load: num(600, 1, 1e7, ['负载', 'load'], { step: 10, unit: 'Ω' }) },
    parts: ({ U, R, Uz, load }, z) => {
      const knee = Uz * (R + load) / load, on = U > knee, out = on ? Uz : U * load / (R + load), I = (U - out) / R, IL = out / load, wide = neat(Math.max(knee * 2, U * 1.15))
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, neat(Uz * 1.4)], xLabel: z('输入 V', 'input, V'), yLabel: z('输出 V', 'output, V') }), p('curve', 'o', { y: 'min(Uz,x*load/(R+load))', from: 0, to: wide, tone: 'blue', thick: true }), p('line', 'knee', { x: neat(knee), y: 0, x2: neat(knee), y2: 'Uz', tone: 'green', dash: true }), p('text', 'nKnee', { x: neat(knee), y: 'Uz', side: 'above', text: z('从这儿开始稳住', 'steady from here'), tone: 'green' }), p('dot', 'here', { x: 'U', y: 'min(Uz,U*load/(R+load))', tone: 'hot', hollow: true, move: ['U'] }),
        p('read', 'out', { is: neat(out), text: z('输出', 'output'), unit: 'V' }), p('read', 'Iz', { is: neat(I - IL > I * 1e-9 ? (I - IL) * 1000 : 0), text: z('稳压管电流', 'Zener current'), unit: 'mA', ask: true }), p('read', 'IL', { is: neat(IL * 1000), text: z('负载电流', 'load current'), unit: 'mA' }),
      ]
    },
  }),
  material<{ A: number; F: number; drop: number }>({
    name: 'feedback-gain', title: ['负反馈：放大倍数小了，却稳了', 'Negative feedback trades gain for steadiness'], course: 'circuits',
    cue: /负反馈.{0,14}(?:放大|增益|稳定|深度|电路)|反馈(?:深度|系数)|闭环(?:增益|放大倍数)|开环(?:增益|放大倍数)|negative feedback.{0,20}(?:gain|amplifier|stab)|(?:closed|open)[- ]loop gain|loop gain|feedback factor/i,
    shows: 'the loop with the amplifier A forward and F back, and the closed-loop gain: when A falls by a fifth the gain with feedback hardly moves',
    inputs: { A: num(1000, 1, 1e8, ['开环放大倍数 A', 'open-loop gain A'], { step: 10 }), F: num(0.01, 0, 1, ['反馈系数 F', 'feedback factor F'], { step: 0.001 }), drop: num(20, 0, 90, ['A 掉多少', 'A falls by'], { step: 1, unit: '%', opt: true }) }, end: 1,
    parts: ({ A, F, drop }, z) => {
      const g = A / (1 + A * F), low = A * (1 - drop / 100), h = low / (1 + low * F)
      return [
        p('space', 'sheet', { x: [-4.3, 4.4], y: [-2.2, 1.5] }), p('circle', 'mix', { x: -2, y: 0.5, r: 0.38, tone: 'ink' }), p('text', 'sigma', { x: -2, y: 0.5, text: 'Σ', tone: 'ink' }), p('arrow', 'in', { x: -3.9, y: 0.5, x2: -2.42, y2: 0.5, tone: 'blue' }), p('text', 'nIn', { x: -3.3, y: 0.62, side: 'above', text: z('输入', 'input'), tone: 'blue' }), p('text', 'p', { x: -2.55, y: 0.95, text: '+', tone: 'ink' }), p('text', 'm', { x: -2.3, y: -0.15, text: '−', tone: 'hot' }),
        p('box', 'A', { x: 0, y: 0.5, w: 1.7, h: 0.9, square: true, fill: true, tone: 'blue', text: 'A = {A}' }), p('arrow', 'go', { x: -1.6, y: 0.5, x2: -0.88, y2: 0.5, tone: 'ink' }), p('arrow', 'out', { x: 0.87, y: 0.5, x2: 3.9, y2: 0.5, tone: 'blue' }), p('text', 'nOut', { x: 3.2, y: 0.62, side: 'above', text: z('输出', 'output'), tone: 'blue' }), p('box', 'F', { x: 0, y: -1.4, w: 1.7, h: 0.9, square: true, fill: true, tone: 'hot', text: 'F = {F}' }),
        wire('b1', ['2,0.5', '2,-1.4'], { tone: 'hot' }), p('arrow', 'b2', { x: 2, y: -1.4, x2: 0.88, y2: -1.4, tone: 'hot' }), wire('b3', ['-0.87,-1.4', '-2,-1.4'], { tone: 'hot' }), p('arrow', 'b4', { x: -2, y: -1.4, x2: -2, y2: 0.08, tone: 'hot' }),
        p('read', 'g', { is: neat(g), text: z('闭环放大倍数', 'closed-loop gain'), ask: true }), p('read', 'deep', { is: neat(1 + A * F), text: z('反馈深度 1+AF', 'amount of feedback 1+AF') }), p('read', 'h', { is: short((1 - h / g) * 100, 3), text: z(`A 掉 ${drop}%，闭环只掉`, `A falls ${drop}%, the closed loop only`), unit: '%', show: 1 }),
      ]
    },
  }),
  material<{ U2: number; ripple: number; out: number }>({
    name: 'supply-chain', title: ['直流稳压电源：四步把交流变平', 'From mains to steady DC in four steps'], course: 'circuits',
    cue: /直流(?:稳压)?电源|(?:整流|滤波).{0,8}稳压|桥式整流.{0,10}(?:滤波|输出)|(?:78|79)\d\d|DC power supply|rectif.{0,16}(?:filter|regulat|smooth)|linear regulator/i,
    shows: 'the same voltage after each stage on one pair of axes: from the transformer, after the bridge, after the capacitor and after the regulator, flatter every time',
    inputs: { U2: num(12, 1, 400, ['变压器次级有效值', 'secondary, rms'], { step: 0.5, unit: 'V' }), ripple: num(3, 0.1, 100, ['纹波高低差', 'ripple, top to bottom'], { step: 0.1, unit: 'V', opt: true, unsaid: NONE }), out: num(9, 0.5, 400, ['稳压输出', 'regulated output'], { step: 0.5, unit: 'V' }) }, end: 3,
    check: ({ U2, ripple, out }) => { const peak = U2 * Math.SQRT2; return ripple > peak * 0.7 ? 'that ripple is too large for this voltage' : out > peak - ripple ? 'the regulator needs more at its input than it gives; lower the output' : undefined },
    parts: ({ U2, ripple }, z) => {
      const peak = U2 * Math.SQRT2, N = 240, t = range(N + 1).map((i) => i / N * 4 * Math.PI), full = t.map((x) => Math.abs(Math.sin(x)) * peak), fall = Math.log(peak / (peak - (ripple || peak * 0.18))) / (Math.PI * 0.85)
      let held = peak * 0.97
      const flat = full.map((v, i) => (held = Math.max(v, held * Math.exp(-fall * (i ? t[i]! - t[i - 1]! : 0))))), line = (list: readonly number[]): string[] => through(list.map((v, i) => [i / N * 2, v] as const).filter((_, i) => i % 2 === 0)), names = z('变压器出来|整流后|电容滤波后|稳压后', 'after the transformer|after the bridge|after the capacitor|after the regulator').split('|')
      return [
        p('axes', 'plane', { x: [0, 2.17], y: [neat(-peak * 1.15), neat(peak * 1.35)], xLabel: z('时间', 'time'), yLabel: 'V' }), p('poly', 's0', { points: line(t.map((x) => Math.sin(x) * peak)), open: true, tone: 'muted', dash: true }), p('poly', 's1', { points: line(full), open: true, tone: 'blue', thick: true, show: 1, hide: 2 }), p('poly', 's1b', { points: line(full), open: true, tone: 'muted', dash: true, show: 2 }), p('poly', 's2', { points: line(flat), open: true, tone: 'hot', thick: true, show: 2 }), p('line', 's3', { x: 0, y: 'out', x2: 2, y2: 'out', tone: 'green', thick: true, show: 3 }),
        ...names.map((text, i) => p('text', `n${i}`, { x: 1, y: neat(peak * 1.2), text, tone: ['ink', 'blue', 'hot', 'green'][i]!, show: i, ...(i < 3 ? { hide: i + 1 } : {}) })), p('read', 'peak', { is: neat(peak), text: z('峰值', 'peak'), unit: 'V', show: 1 }), p('read', 'mean', { is: neat(U2 * 2 * Math.SQRT2 / Math.PI), text: z('整流后平均', 'mean after the bridge'), unit: 'V', show: 1, ask: true }), ...(has(ripple) ? [p('read', 'after', { is: neat(peak - ripple / 2), text: z('滤波后大约', 'after the capacitor about'), unit: 'V', show: 2 })] : []), p('read', 'out', { is: 'out', text: z('输出', 'output'), unit: 'V', show: 3 }),
      ]
    },
  }),
  material<{ A: number; dead: number; rail: number }>({
    name: 'crossover', title: ['乙类功放的交越失真', 'Crossover distortion of a class-B stage'], course: 'circuits',
    cue: /交越失真|(?:甲|乙|甲乙)类(?:功放|功率放大|放大)|推挽|\bOCL\b|\bOTL\b|互补对称|crossover distortion|class[- ](?:A?B|A)\b.{0,12}(?:amplifier|stage|output)|push[- ]pull/i,
    shows: 'the input and the output of a push–pull pair: near zero neither transistor conducts, so the output sticks at zero there. Shrink the dead zone with bias and the gap closes',
    inputs: { A: num(3, 0.2, 100, ['输入幅度', 'input amplitude'], { step: 0.1, unit: 'V' }), dead: num(0.7, 0, 1, ['死区（加偏置就变小）', 'dead zone (bias shrinks it)'], { step: 0.05, unit: 'V' }), rail: num(12, 1, 200, ['电源', 'supply'], { step: 1, unit: 'V', opt: true }) },
    parts: ({ A, dead, rail }, z) => {
      const source = 'A*sin(2*pi*x)', out = `if(${source}>dead,min(rail,${source}-dead),if(${source}<-dead,max(-rail,${source}+dead),0))`, off = A <= dead ? 100 : Math.asin(dead / A) * 2 / Math.PI * 100
      return [
        p('axes', 'plane', { x: [0, 1.63], y: [neat(-A * 1.25), neat(A * 1.3)], xLabel: z('周期', 'periods'), yLabel: 'V' }), p('curve', 'in', { y: source, from: 0, to: 1.5, tone: 'muted', dash: true }), p('curve', 'out', { y: out, from: 0, to: 1.5, tone: 'hot', thick: true }), p('line', 'up', { x: 0, y: 'dead', x2: 1.5, y2: 'dead', tone: 'blue', thin: true }), p('line', 'down', { x: 0, y: '-dead', x2: 1.5, y2: '-dead', tone: 'blue', thin: true }),
        p('dot', 'grip', { x: 1.25, y: 'dead', tone: 'blue', hollow: true, move: ['dead'] }), p('text', 'key', { x: 0.75, y: neat(A * 1.15), text: z('虚线：输入　实线：输出', 'dashed: input, solid: output'), tone: 'ink' }), p('read', 'top', { is: neat(Math.max(0, Math.min(rail, A - dead))), text: z('输出峰值', 'output peak'), unit: 'V' }), p('read', 'off', { is: short(off, 3), text: z('一个周期里两管都不通的时间', 'time with both off'), unit: '%', ask: true }),
      ]
    },
  }),
]
