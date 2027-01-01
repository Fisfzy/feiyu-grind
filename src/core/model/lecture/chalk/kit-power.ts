/** 电机和电力：功率三角形、星三角、异步机和直流机的机械特性、斩波、可控整流、正弦脉宽、光伏、磁路、对称分量、高压输电。 */
import { neat, num, p, range, through } from './kit-parts'
import { has, type Material,material, NONE } from './kit-types'
import type { Part } from './types'

const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
const RAD = Math.PI / 180
const spoke = (r: number, deg: number): [number, number] => [neat(r * Math.cos(deg * RAD)), neat(r * Math.sin(deg * RAD))]
/** 异步电机的实用公式：转差 s 时的转矩。 */
export const kloss = (s: number, top: number, sm: number): number => (s <= 0 ? 0 : 2 * top / (s / sm + sm / s))
/** 三相不对称拆成正序、负序、零序。 */
export function sequences(size: readonly number[], angle: readonly number[]): { size: number; angle: number }[] {
  const v = size.map((m, i): [number, number] => [m * Math.cos(angle[i]! * RAD), m * Math.sin(angle[i]! * RAD)])
  return [1, -1, 0].map((way) => { const [x, y] = v.reduce(([a, b], [re, im], k) => { const t = way * k * 120 * RAD; return [a + re * Math.cos(t) - im * Math.sin(t), b + re * Math.sin(t) + im * Math.cos(t)] }, [0, 0]); return { size: Math.hypot(x, y) / 3, angle: Math.atan2(y, x) / RAD } })
}

export const POWER: readonly Material[] = [
  material<{ P: number; pf: number; goal: number; U: number; f: number }>({
    name: 'power-triangle', title: ['功率因数补偿：并上电容，无功就近解决', 'Power triangle and correction'], course: 'electric power',
    cue: /功率因数|无功(?:功率|补偿)|功率三角形|视在功率|并联电容.{0,8}(?:补偿|提高)|power (?:factor|triangle)|reactive power|apparent power/i,
    shows: 'real power along the ground, reactive power upwards, apparent power as the slope: the capacitor cuts the height, so the slope and the current get smaller',
    inputs: { P: num(10, 0.001, 1e6, ['有功功率', 'real power'], { step: 1, unit: 'kW' }), pf: num(0.6, 0.1, 0.999, ['原来的功率因数', 'power factor before'], { step: 0.01 }), goal: num(0.95, 0.1, 1, ['补到', 'corrected to'], { step: 0.01 }), U: num(220, 1, 1e6, ['电压', 'voltage'], { step: 10, unit: 'V', opt: true }), f: num(50, 1, 1000, ['频率', 'frequency'], { step: 10, unit: 'Hz', opt: true }) }, end: 1,
    check: ({ pf, goal }) => (goal <= pf ? 'the corrected power factor has to be higher' : undefined),
    parts: ({ P, pf, goal, U, f }, z) => {
      const tan = (c: number): number => Math.sqrt(1 - c * c) / c, Q1 = P * tan(pf), Q2 = P * tan(goal), Qc = Q1 - Q2, k = 4.4 / Math.max(P, Q1), [x, y1, y2] = [P * k, Q1 * k, Q2 * k].map(neat) as [number, number, number], side = Math.max(1.4, 0.4 * x)
      return [
        p('space', 'sheet', { x: [-0.5, neat(x + side + 1.1)], y: [-0.8, neat(y1 + 0.5)] }), p('line', 'P', { x: 0, y: 0, x2: x, y2: 0, tone: 'blue', thick: true }), p('text', 'nP', { x: neat(x / 2), y: -0.12, side: 'below', text: 'P = {P} kW', tone: 'blue' }), p('line', 'S1', { x: 0, y: 0, x2: x, y2: y1, tone: 'muted', dash: true }), p('line', 'Q1', { x, y: 0, x2: x, y2: y1, tone: 'hot', thick: true, hide: 1 }), p('text', 'nQ1', { x: neat(x + 0.12), y: neat(y1 / 2), side: 'right', text: `Q = ${short(Q1, 3)} kvar`, tone: 'hot', hide: 1 }),
        p('arrow', 'C', { x, y: y1, x2: x, y2: neat(Math.max(y2, 0.02)), tone: 'green', thick: true, show: 1 }), p('text', 'nC', { x: neat(x + 0.12), y: neat((y1 + y2) / 2), side: 'right', text: z(`电容 ${short(Qc, 3)} kvar`, `capacitor ${short(Qc, 3)} kvar`), tone: 'green', show: 1 }), ...(y2 > 0.03 ? [p('line', 'Q2', { x, y: 0, x2: x, y2, tone: 'hot', thick: true, show: 1 })] : []), ...(y2 > 0.5 && y1 > 1.5 ? [p('text', 'nQ2', { x: neat(x + 0.12), y: neat(y2 / 2), side: 'right', text: `Q = ${short(Q2, 3)} kvar`, tone: 'hot', show: 1 })] : []), p('line', 'S2', { x: 0, y: 0, x2: x, y2, tone: 'violet', thick: true, show: 1 }),
        p('read', 'S1', { is: short(P / pf), text: z('原来要的视在功率', 'apparent power before'), unit: 'kVA' }), p('read', 'I', { is: short(P * 1000 / U / pf), text: z('原来的电流', 'current before'), unit: 'A' }), p('read', 'I2', { is: short(P * 1000 / U / goal), text: z('补偿后的电流', 'current after'), unit: 'A', show: 1, ask: true }), p('read', 'C', { is: short(Qc * 1000 / (2 * Math.PI * f * U * U) * 1e6), text: z('要并的电容', 'capacitor needed'), unit: 'µF', show: 1 }),
      ]
    },
  }),
  material<{ how: string; U: number; Z: number; pf: number }>({
    name: 'star-delta', title: ['星形和三角形接法', 'Star and delta connection'], course: 'electric power',
    cue: /(?:星|Y)\s*(?:形|型)?\s*(?:接法|连接|接线)|(?:三角|△|Δ)\s*(?:形|型)?\s*(?:接法|连接|接线)|线电压|相电压|线电流|三相(?:电路|负载|电源|功率)|星三角|star.{0,8}delta|wye|(?:line|phase) (?:voltage|current)|three[- ]phase/i,
    shows: 'the three loads joined at one point or in a ring, with line and phase values beside them: in star the voltage is shared by √3, in delta the current is',
    inputs: { how: { value: 'star', pick: ['star', 'delta'] }, U: num(380, 1, 1e6, ['线电压', 'line voltage'], { step: 10, unit: 'V' }), Z: num(22, 0.001, 1e6, ['每相阻抗', 'impedance of a phase'], { step: 1, unit: 'Ω' }), pf: num(1, 0.1, 1, ['功率因数', 'power factor'], { step: 0.05, opt: true }) }, end: 1,
    parts: ({ how, U, Z, pf }, z) => {
      const star = how === 'star', Up = star ? U / Math.sqrt(3) : U, Ip = Up / Z, Il = star ? Ip : Ip * Math.sqrt(3), ends = [90, 210, 330].map((a) => spoke(2, a)), load = (id: string, a: readonly [number, number], b: readonly [number, number]): Part[] => { const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [c, d] = [at(0.3), at(0.7)], len = Math.hypot(b[0] - a[0], b[1] - a[1]), [nx, ny] = [-(b[1] - a[1]) / len * 0.17, (b[0] - a[0]) / len * 0.17]; return [p('line', `${id}1`, { x: a[0], y: a[1], x2: c[0], y2: c[1], tone: 'ink' }), p('line', `${id}2`, { x: d[0], y: d[1], x2: b[0], y2: b[1], tone: 'ink' }), p('poly', `${id}r`, { points: through([[c[0] + nx, c[1] + ny], [d[0] + nx, d[1] + ny], [d[0] - nx, d[1] - ny], [c[0] - nx, c[1] - ny]]), fill: true, tone: 'blue' })] }, lanes = [[-4.4, ends[0]![1]], [-4.4, ends[1]![1]], [-4.4, -1.75]] as const
      return [
        p('space', 'sheet', { x: [-5, 2.6], y: [-2.3, 2.8] }), ...(star ? ends.flatMap((e, i) => load(`z${i}`, [0, 0], e)) : ends.flatMap((e, i) => load(`z${i}`, e, ends[(i + 1) % 3]!))), ...ends.map(([x, y], i) => p('poly', `w${i}`, { points: i < 2 ? [`${lanes[i]![0]},${lanes[i]![1]}`, `${x},${y}`] : [`-4.4,-1.75`, `${x},-1.75`, `${x},${y}`], open: true, tone: 'ink' })), ...lanes.map(([x, y], i) => p('text', `n${i}`, { x: x - 0.1, y, side: 'left', text: 'ABC'[i]!, big: true, tone: 'ink' })),
        ...ends.map(([x, y], i) => p('circle', `e${i}`, { x, y, r: 0.07, fill: true, tone: 'ink' })), ...(star ? [p('circle', 'centre', { x: 0, y: 0, r: 0.07, fill: true, tone: 'ink' })] : []), p('arrow', 'Il', { x: -3.7, y: 2.2, x2: -2.6, y2: 2.2, tone: 'hot' }), p('text', 'nI', { x: -3.15, y: 2.28, side: 'above', text: `${short(Il, 3)} A`, tone: 'hot' }), p('dim', 'Ul', { x: -3.7, y: 1.9, x2: -3.7, y2: -0.9, text: '{U} V', tone: 'green' }),
        p('read', 'Up', { is: short(Up), text: z('相电压', 'phase voltage'), unit: 'V', show: 1, ask: true }), p('read', 'Ip', { is: short(Ip), text: z('相电流', 'phase current'), unit: 'A', show: 1 }), p('read', 'Il', { is: short(Il), text: z('线电流', 'line current'), unit: 'A', show: 1 }), p('read', 'P', { is: short(3 * Up * Ip * pf / 1000), text: z('三相总功率', 'total power'), unit: 'kW', show: 1 }),
      ]
    },
  }),
  material<{ pairs: number; f: number; top: number; sm: number; u: number; load: number }>({
    name: 'torque-speed', title: ['异步电机的机械特性：降压和变频', 'Torque against speed of an induction motor'], course: 'electric power',
    cue: /(?:异步|感应)(?:电动机|电机).{0,14}(?:特性|转矩|启动|起动|调速|转差)|转差率|(?:启动|起动|最大)转矩|变频调速|(?:降压|星三角)(?:启动|起动)|induction motor|torque[- –]speed|(?:rated|motor) slip|\bslip (?:of|ratio|speed)|(?:starting|breakdown|pull-?out) torque|variable[- ]frequency/i,
    shows: 'the torque curve of the motor crossing the load: lower voltage shrinks it, lower frequency slides it to the left. The crossing is the speed it runs at',
    inputs: { pairs: num(2, 1, 8, ['极对数', 'pole pairs'], { step: 1 }), f: num(50, 5, 100, ['频率', 'frequency'], { step: 1, unit: 'Hz' }), top: num(60, 0.01, 1e6, ['额定电压下最大转矩', 'largest torque at full voltage'], { step: 5, unit: 'N·m' }), sm: num(0.2, 0.02, 1, ['临界转差率', 'slip at the largest torque'], { step: 0.01, opt: true }), u: num(1, 0.2, 1, ['电压是额定的几倍', 'voltage ÷ rated'], { step: 0.05, opt: true }), load: num(20, 0, 1e6, ['负载转矩', 'load torque'], { step: 1, unit: 'N·m' }) },
    parts: ({ pairs, f, top, sm, u, load }, z) => {
      const ns = 60 * f / pairs, peak = top * u * u * Math.min(1, 50 / f) ** 2, s0 = Math.min(1.5, sm * 50 / f), wide = neat(60 * Math.max(50, f) / pairs * 1.08), tall = neat(Math.max(top, load) * 1.25), pts = (n0: number, T: number, s: number): string[] => through(range(101).map((i) => { const n = n0 * i / 100; return [n, kloss(1 - n / n0, T, s)] as const })), start = kloss(1, peak, s0), runs = load < peak, r = load > 0 ? peak / load : Infinity, s = load > 0 && runs ? s0 * (r - Math.sqrt(r * r - 1)) : 0, n = ns * (1 - s), moved = u < 0.999 || f !== 50
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, tall], xLabel: 'r/min', yLabel: 'N·m' }), ...(moved ? [p('poly', 'rated', { points: pts(3000 / pairs, top, sm), open: true, tone: 'muted', dash: true })] : []), p('poly', 'T', { points: pts(ns, peak, s0), open: true, tone: 'blue', thick: true }), p('line', 'load', { x: 0, y: 'load', x2: wide, y2: 'load', tone: 'green', thick: true }), p('text', 'nL', { x: neat(wide * 0.3), y: 'load', side: 'above', text: z('负载', 'load'), tone: 'green' }), ...(runs ? [p('dot', 'work', { x: neat(n), y: 'load', tone: 'hot' })] : []), p('dot', 'start', { x: 0, y: neat(start), tone: 'violet' }),
        p('read', 'start', { is: short(start), text: z('启动转矩', 'starting torque'), unit: 'N·m' }), p('read', 'go', { is: start > load ? 0 : runs ? 1 : 2, text: z('带这个负载', 'with this load'), options: z('自己转得起来|起不来，转着时能带|带不动', 'it starts by itself|cannot start, but keeps running|it cannot carry it').split('|'), ask: true }), ...(runs ? [p('read', 'n', { is: short(n), text: z('稳定转速', 'running speed'), unit: 'r/min' })] : []),
      ]
    },
  }),
  material<{ U: number; R: number; ke: number; I: number; how: string }>({
    name: 'dc-motor-lines', title: ['直流电机调速：改电压、串电阻、弱磁', 'Three ways to change the speed of a DC motor'], course: 'electric power',
    cue: /直流(?:电动机|电机).{0,14}(?:调速|机械特性|转速|串电阻)|弱磁(?:调速|升速)|(?:调压|串电阻)调速|反电动势|DC motor.{0,16}(?:speed|characteristic)|field weakening|back[- ]?emf|armature (?:voltage|resistance)/i,
    shows: 'speed against current as a falling line: less voltage shifts it down, more resistance tilts it, a weaker field lifts it and tilts it. The dashed line is the motor left alone',
    inputs: { U: num(220, 1, 1e5, ['电枢电压', 'armature voltage'], { step: 10, unit: 'V' }), R: num(0.5, 0.001, 1000, ['电枢电阻', 'armature resistance'], { step: 0.1, unit: 'Ω' }), ke: num(0.14, 0.0001, 100, ['电动势常数 Ce·Φ', 'emf constant'], { step: 0.01, unit: 'V/(r/min)' }), I: num(40, 0, 1e5, ['电流', 'current'], { step: 5, unit: 'A' }), how: { value: 'none', pick: ['none', 'half voltage', 'extra resistance', 'weaker field'], is: 'what is changed' } },
    check: ({ U, R, I }) => (I * R > U * 0.6 ? 'the current is too large for this resistance' : undefined),
    parts: ({ U, R, ke, I, how }, z) => {
      const u = how === 'half voltage' ? U / 2 : U, r = how === 'extra resistance' ? R * 4 : R, k = how === 'weaker field' ? ke * 0.7 : ke, wide = neat(Math.max(I * 1.6, U / R * 0.08)), top = neat(U / ke * (how === 'weaker field' ? 1.65 : 1.25)), n = (c: number): number => (u - c * r) / k
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, top], xLabel: 'A', yLabel: 'r/min' }), p('curve', 'own', { y: 'max(0,(U-x*R)/ke)', from: 0, to: wide, tone: how === 'none' ? 'blue' : 'muted', dash: how !== 'none', thick: how === 'none' }), ...(how === 'none' ? [] : [p('curve', 'new', { y: `max(0,(${u}-x*${r})/${k})`, from: 0, to: wide, tone: 'blue', thick: true })]), p('dot', 'work', { x: 'I', y: neat(Math.max(0, n(I))), tone: 'hot', hollow: true, move: ['I'] }), p('dot', 'idle', { x: 0, y: neat(u / k), tone: 'green' }),
        p('read', 'n', { is: short(Math.max(0, n(I))), text: z('这时转速', 'speed now'), unit: 'r/min', ask: true }), p('read', 'n0', { is: short(u / k), text: z('空载转速', 'speed without load'), unit: 'r/min' }), p('read', 'E', { is: short(u - I * r), text: z('反电动势', 'back emf'), unit: 'V' }),
      ]
    },
  }),
  material<{ how: string; U: number; D: number }>({
    name: 'chopper', title: ['斩波：开关通断的比例定电压', 'Buck and boost converters'], course: 'electric power',
    cue: /斩波|(?:降|升)压(?:电路|变换器|斩波)|占空比.{0,10}(?:电压|输出|斩波)|\b(?:buck|boost)\b|开关电源|DC[-/ –]*DC|chopper|switch(?:ed|ing)[- ]mode|step[- ](?:up|down) converter/i,
    shows: 'the switched voltage with its average as a line and the coil current rising and falling below it. Drag the share of the time the switch is on',
    inputs: { how: { value: 'buck', pick: ['buck', 'boost'] }, U: num(24, 0.1, 1e5, ['输入电压', 'input voltage'], { step: 1, unit: 'V' }), D: num(0.5, 0.05, 0.9, ['占空比 D', 'duty ratio D'], { step: 0.05 }) },
    parts: ({ how, U, D }, z) => {
      const buck = how === 'buck', out = buck ? U * D : U / (1 - D), high = buck ? U : out, pts = range(3).flatMap((k) => (buck ? [[k, U], [k + D, U], [k + D, 0], [k + 1, 0]] : [[k, 0], [k + D, 0], [k + D, out], [k + 1, out]]) as [number, number][])
      return [
        p('axes', 'volt', { x: [0, 3], y: [0, neat(high * 1.35)], xLabel: z('周期', 'periods'), yLabel: 'V' }), p('poly', 'u', { points: through(pts), open: true, tone: 'blue', thick: true, in: 'volt' }), p('line', 'mean', { x: 0, y: neat(buck ? out : U), x2: 3, y2: neat(buck ? out : U), tone: 'hot', dash: true, in: 'volt' }), p('text', 'nm', { x: 2.45, y: neat((buck ? out : U) + high * 0.02), side: 'above', text: z('平均', 'average'), tone: 'hot', in: 'volt' }),
        p('axes', 'coil', { x: [0, 3], y: [0, 1.5], xLabel: z('周期', 'periods'), yLabel: z('线圈电流', 'coil current'), bare: 'x' }), p('poly', 'i', { points: through(range(3).flatMap((k) => [[k, 0.6], [k + D, 1.1]] as [number, number][]).concat([[3, 0.6]])), open: true, tone: 'green', thick: true, in: 'coil' }), p('dot', 'grip', { x: 'D', y: 1.1, tone: 'green', hollow: true, move: ['D'], in: 'coil' }), p('text', 'ni', { x: 1.5, y: 0.25, text: z('线圈里的电流', 'current in the coil'), tone: 'green', in: 'coil' }),
        p('read', 'out', { is: neat(out), text: z('输出电压', 'output voltage'), unit: 'V', ask: true }), p('read', 'ratio', { is: neat(out / U), text: z('是输入的几倍', 'output ÷ input') }),
      ]
    },
  }),
  material<{ U: number; alpha: number; load: string }>({
    name: 'late-firing', title: ['可控整流：晚一点点火，平均就低', 'Controlled rectifier'], course: 'electric power',
    cue: /可控整流|晶闸管|(?:触发|控制|延迟)角|导通角.{0,8}(?:晶闸管|可控)|相控|thyristor|\bSCR\b|firing angle|controlled rectifier|phase[- ]controlled/i,
    shows: 'the rectified humps with the part before the firing angle cut away and the average as a line. Drag the firing angle; with a coil the current keeps flowing past zero',
    inputs: { U: num(220, 1, 1e5, ['交流有效值', 'AC voltage, rms'], { step: 10, unit: 'V' }), alpha: num(60, 0, 180, ['触发角 α', 'firing angle α'], { step: 5, unit: '°' }), load: { value: 'resistor', pick: ['resistor', 'large coil'], opt: true } },
    check: ({ alpha, load }) => (load === 'large coil' && alpha > 90 ? 'with a large coil the angle stays below 90° for rectifying' : undefined),
    parts: ({ U, alpha, load }, z) => {
      const peak = U * Math.SQRT2, coil = load === 'large coil', mean = coil ? 0.9003163 * U * Math.cos(alpha * RAD) : 0.9003163 * U * (1 + Math.cos(alpha * RAD)) / 2, u = (x: number): number => { const t = ((x % 180) + 180) % 180; return t >= alpha ? peak * Math.sin(t * RAD) : coil ? -peak * Math.sin(t * RAD) : 0 }, pts = range(541).map((i) => { const x = i * 540 / 540 + 1e-6; return [x, x < alpha && coil ? 0 : u(x)] as const })
      return [
        p('axes', 'plane', { x: [0, 560], y: [neat(coil ? -peak * 1.15 : 0), neat(peak * 1.3)], xLabel: '°', yLabel: 'V' }), p('curve', 'whole', { y: `${neat(peak)}*abs(sin(pi*x/180))`, from: 0, to: 540, tone: 'muted', dash: true }), p('poly', 'u', { points: through(pts.filter((_, i) => i % 2 === 0 || Math.abs(pts[i]![0] % 180 - alpha) < 1.5)), open: true, tone: 'blue', thick: true }), ...(mean > peak * 0.01 ? [p('line', 'mean', { x: 0, y: neat(mean), x2: 540, y2: neat(mean), tone: 'hot', thick: true })] : []), p('dot', 'grip', { x: 'alpha', y: 0, tone: 'green', hollow: true, move: ['alpha'] }), ...(alpha >= 15 ? [p('dim', 'late', { x: 0, y: neat(peak * 1.14), x2: 'alpha', y2: neat(peak * 1.14), text: 'α', tone: 'green' })] : []),
        p('read', 'mean', { is: short(mean), text: z('输出平均电压', 'average output'), unit: 'V', ask: true }), p('read', 'most', { is: short(0.9003163 * U), text: z('α = 0 时', 'at α = 0'), unit: 'V' }),
      ]
    },
  }),
  material<{ U: number; m: number; ratio: number }>({
    name: 'sine-pulses', title: ['逆变：用宽窄不同的脉冲拼出正弦', 'Sine-wave PWM'], course: 'electric power',
    cue: /逆变(?:器|电路)?|\bSPWM\b|(?:正弦)?脉宽调制|脉冲宽度|H\s*桥|调制(?:比|度).{0,8}(?:逆变|输出)|inverter|pulse[- ]width modulation|\bPWM\b|H-?bridge/i,
    shows: 'a sine compared with a fast triangle: whenever the sine is higher the output is switched to plus, otherwise to minus, and the smooth wave inside the pulses is the sine again',
    inputs: { U: num(300, 1, 1e5, ['直流电压', 'DC voltage'], { step: 10, unit: 'V' }), m: num(0.8, 0.1, 1, ['调制比 m', 'modulation ratio m'], { step: 0.05 }), ratio: num(15, 5, 31, ['载波比', 'carrier ratio'], { step: 2, opt: true }) },
    parts: ({ U, m, ratio }, z) => {
      const N = Math.round(ratio), tri = (x: number): number => { const t = ((x * N) % 1 + 1) % 1; return t < 0.25 ? 4 * t : t < 0.75 ? 2 - 4 * t : 4 * t - 4 }, sine = (x: number): number => m * Math.sin(2 * Math.PI * x), pts: [number, number][] = [[0, 1]], M = 3000
      let on = true; for (const i of range(M, 1)) { const x = i / M, next = sine(x) >= tri(x); if (next !== on) { pts.push([x, on ? 1 : -1], [x, next ? 1 : -1]); on = next } } pts.push([1, on ? 1 : -1])
      return [
        p('axes', 'compare', { x: [0, 1.02], y: [-1.25, 1.35], xLabel: '', yLabel: '', bare: true }), p('poly', 'tri', { points: through(range(N * 2 + 1).flatMap((i) => (i === 0 ? [[0, 0]] : [[(i - 0.5) / N / 2, i % 2 ? 1 : -1]]) as [number, number][]).concat([[1, 0]])), open: true, tone: 'muted', in: 'compare' }), p('curve', 'sine', { y: 'm*sin(2*pi*x)', from: 0, to: 1, tone: 'hot', thick: true, in: 'compare' }),
        p('axes', 'out', { x: [0, 1.02], y: [neat(-U * 1.25), neat(U * 1.3)], xLabel: '', yLabel: 'V' }), p('poly', 'pulse', { points: through(pts.map(([x, y]) => [x, y * U] as const)), open: true, tone: 'blue', in: 'out' }), p('curve', 'soft', { y: 'U*m*sin(2*pi*x)', from: 0, to: 1, tone: 'hot', thick: true, in: 'out' }),
        p('read', 'peak', { is: 'U*m', text: z('输出正弦的峰值', 'peak of the output sine'), unit: 'V', ask: true }), p('read', 'rms', { is: short(U * m / Math.SQRT2), text: z('有效值', 'rms'), unit: 'V' }),
      ]
    },
  }),
  material<{ Isc: number; Voc: number; V: number }>({
    name: 'solar-peak', title: ['光伏板的最大功率点', 'Maximum power point of a solar panel'], course: 'electric power',
    cue: /光伏|太阳能(?:电池|板|电池板)|最大功率点|\bMPPT\b|开路电压.{0,10}短路电流|solar (?:cell|panel)|photovoltaic|maximum power point/i,
    shows: 'current and power against voltage: the current stays level and then drops, so the power has one top. Drag the working voltage onto it',
    inputs: { Isc: num(8, 0.001, 1e4, ['短路电流', 'short-circuit current'], { step: 0.5, unit: 'A' }), Voc: num(37, 0.1, 1e4, ['开路电压', 'open-circuit voltage'], { step: 1, unit: 'V' }), V: num(20, 0, 1e4, ['工作电压', 'working voltage'], { step: 0.5, unit: 'V' }) },
    check: ({ V, Voc }) => (V > Voc ? 'the working voltage lies above the open-circuit voltage' : undefined),
    parts: ({ Isc, Voc }, z) => {
      const I = (v: number): number => Isc * (1 - Math.exp((v - Voc) / (Voc / 16))), best = range(2001).reduce((b, i) => { const v = Voc * i / 2000; return v * I(v) > b * I(b) ? v : b }, 0), top = best * I(best), f = `Isc*(1-exp((x-Voc)/(Voc/16)))`, at = f.replace(/\bx\b/g, 'V')
      return [
        p('axes', 'amp', { x: [0, neat(Voc * 1.08)], y: [0, neat(Isc * 1.25)], xLabel: 'V', yLabel: 'A' }), p('curve', 'I', { y: f, from: 0, to: 'Voc', tone: 'green', thick: true, in: 'amp' }), p('poly', 'area', { points: [`0,0`, `V,0`, `V,${at}`, `0,${at}`], fill: true, thin: true, tone: 'hot', in: 'amp' }), p('dot', 'a', { x: 'V', y: at, tone: 'hot', hollow: true, move: ['V'], in: 'amp' }),
        p('axes', 'watt', { x: [0, neat(Voc * 1.08)], y: [0, neat(top * 1.25)], xLabel: 'V', yLabel: 'W' }), p('curve', 'P', { y: `x*(${f})`, from: 0, to: 'Voc', tone: 'blue', thick: true, in: 'watt' }), p('dot', 'best', { x: neat(best), y: neat(top), tone: 'ink', text: z('最大', 'top'), side: 'above', in: 'watt' }), p('dot', 'b', { x: 'V', y: `V*(${at})`, tone: 'hot', in: 'watt' }),
        p('read', 'P', { is: `V*(${at})`, text: z('现在的功率', 'power now'), unit: 'W' }), p('read', 'top', { is: short(top), text: z('最大功率', 'largest power'), unit: 'W', ask: true }), p('read', 'best', { is: short(best, 3), text: z('在电压', 'at'), unit: 'V' }),
      ]
    },
  }),
  material<{ N: number; I: number; l: number; gap: number; mu: number; A: number }>({
    name: 'magnetic-circuit', title: ['磁路：小小一条气隙占掉大半磁动势', 'A magnetic circuit with an air gap'], course: 'electric power',
    cue: /磁路|磁动势|磁阻|气隙|安培匝数|铁[芯心].{0,10}(?:磁|线圈)|magnetic circuit|reluctance|magnetomotive|air gap|ampere[- ]turns/i,
    shows: 'an iron ring with its coil and a narrow gap, the flux going round, and a bar showing how the ampere-turns are shared between the iron and the gap',
    inputs: { N: num(500, 1, 1e6, ['匝数', 'turns'], { step: 50 }), I: num(2, 0.0001, 1e5, ['电流', 'current'], { step: 0.5, unit: 'A' }), l: num(40, 0.1, 1e5, ['铁芯长', 'length in iron'], { step: 5, unit: 'cm' }), gap: num(1, 0, 100, ['气隙', 'air gap'], { step: 0.1, unit: 'mm' }), mu: num(2000, 1, 1e6, ['相对磁导率', 'relative permeability'], { step: 100 }), A: num(10, 0.001, 1e6, ['截面积', 'cross-section'], { step: 1, unit: 'cm²', opt: true, unsaid: NONE }) }, end: 1,
    parts: ({ N, I, l, gap, mu, A }, z) => {
      const iron = l / 100 / mu, air = gap / 1000, B = 4e-7 * Math.PI * N * I / (iron + air), share = iron / (iron + air), open = gap > 0 ? 0.24 : 0, W = 5.6
      return [
        p('space', 'sheet', { x: [-3.4, 3.1], y: [-3.6, 2.2] }), p('poly', 'outer', { points: open ? [`2.2,${open}`, '2.2,1.8', '-2.2,1.8', '-2.2,-1.8', '2.2,-1.8', `2.2,${-open}`, `1.3,${-open}`, '1.3,-0.9', '-1.3,-0.9', '-1.3,0.9', '1.3,0.9', `1.3,${open}`] : ['2.2,1.8', '-2.2,1.8', '-2.2,-1.8', '2.2,-1.8'], fill: true, tone: 'muted' }), ...(open ? [] : [p('poly', 'inner', { points: ['1.3,0.9', '-1.3,0.9', '-1.3,-0.9', '1.3,-0.9'], tone: 'muted' })]),
        ...range(6).map((i) => p('line', `t${i}`, { x: -2.35, y: neat(-0.72 + i * 0.27), x2: -1.15, y2: neat(-0.62 + i * 0.27), tone: 'hot', thick: true })), p('text', 'nN', { x: -2.45, y: 0.05, side: 'left', text: z('{N} 匝', '{N} turns'), tone: 'hot' }), p('poly', 'flux', { points: ['-1.75,1', '-1.75,1.35', '1.75,1.35', '1.75,-1.35', '-1.75,-1.35', '-1.75,-0.95'], open: true, tone: 'blue', dash: true }), p('arrow', 'way', { x: -0.3, y: 1.35, x2: 0.3, y2: 1.35, tone: 'blue' }), ...(open ? [p('text', 'nG', { x: 2.3, y: 0, side: 'right', text: '{gap} mm', tone: 'green' })] : []),
        p('box', 'iron', { x: neat(-W / 2 + W * share / 2), y: -2.75, w: neat(Math.max(0.03, W * share)), h: 0.42, square: true, fill: true, tone: 'muted', show: 1 }), ...(open ? [p('box', 'air', { x: neat(W / 2 - W * (1 - share) / 2), y: -2.75, w: neat(Math.max(0.03, W * (1 - share))), h: 0.42, square: true, fill: true, tone: 'green', show: 1 })] : []), p('text', 'nb', { x: 0, y: -3.25, text: z('磁动势花在哪：灰是铁芯，绿是气隙', 'where the ampere-turns go: grey iron, green gap'), tone: 'ink', show: 1 }),
        p('read', 'F', { is: 'N*I', text: z('磁动势', 'ampere-turns'), unit: 'A' }), p('read', 'B', { is: short(B), text: z('磁感应强度', 'flux density'), unit: 'T', show: 1, ask: true }), ...(has(A) ? [p('read', 'phi', { is: short(B * A * 1e-4 * 1000), text: z('磁通', 'flux'), unit: 'mWb', show: 1 })] : []), p('read', 'share', { is: short((1 - share) * 100, 3), text: z('气隙占', 'share of the gap'), unit: '%', show: 1 }),
      ]
    },
  }),
  material<{ size: number[]; angle: number[] }>({
    name: 'phase-sequences', title: ['对称分量：不对称的三相拆成三组', 'Symmetrical components'], course: 'electric power',
    cue: /对称分量|(?:正|负|零)序(?:分量|电压|电流|网络)?|三相不对称|不对称(?:短路|运行)|symmetrical components|(?:positive|negative|zero)[- ]sequence|unbalanced (?:three|phase)/i,
    shows: 'the three unequal phasors and the three tidy sets they are made of: one turning forwards, one backwards and one with all three in line',
    inputs: { size: { value: [100, 100, 20], most: 3, is: 'lengths of the three phasors A, B, C' }, angle: { value: [0, -120, 120], most: 3, is: 'their angles in degrees' } }, end: 3,
    check: ({ size, angle }) => (size.length !== 3 || angle.length !== 3 || size.some((v) => v < 0) || size.every((v) => v === 0) ? 'give three lengths and three angles' : undefined),
    parts: ({ size, angle }, z) => {
      const set = sequences(size, angle), big = Math.max(...size, 1e-9), tones = ['hot', 'green', 'blue'], names = z('正序|负序|零序', 'positive|negative|zero').split('|'), spot = (k: number): [number, number] => [k % 2 * 3.9, k < 2 ? 0 : -3.3], star = (k: number, sizes: readonly number[], angles: readonly number[]): Part[] => { const [cx, cy] = spot(k); return sizes.flatMap((s, i) => { const a = angles[i]! * RAD, r = s / big * 1.45, off = k === 3 ? (i - 1) * 0.16 : 0; return s / big < 0.02 ? [] : [p('arrow', `v${k}_${i}`, { x: neat(cx - off * Math.sin(a)), y: neat(cy + off * Math.cos(a)), x2: neat(cx - off * Math.sin(a) + r * Math.cos(a)), y2: neat(cy + off * Math.cos(a) + r * Math.sin(a)), tone: tones[i]!, thick: s / big > 0.4, show: k })] }) }
      return [
        p('space', 'sheet', { x: [-2.1, 5.9], y: [-5.2, 1.6] }), ...star(0, size, angle), p('text', 'n0', { x: 0, y: -1.62, text: z('原来的三相', 'the three phases'), tone: 'ink' }), ...set.flatMap((one, k) => [...star(k + 1, [one.size, one.size, one.size], k === 0 ? [0, -120, 120].map((d) => one.angle + d) : k === 1 ? [0, 120, -120].map((d) => one.angle + d) : [one.angle, one.angle, one.angle]), p('text', `n${k + 1}`, { x: spot(k + 1)[0], y: neat(spot(k + 1)[1] - 1.62), text: names[k]!, tone: 'ink', show: k + 1 }), p('text', `e${k}`, { x: k === 1 ? -1.85 : 1.95, y: k ? -3.3 : 0, text: k ? '+' : '=', big: true, tone: 'ink', show: k + 1 })]),
        ...set.map((one, k) => p('read', ['plus', 'minus', 'zero'][k]!, { is: short(one.size), text: names[k]!, show: k + 1, ask: k === 0 })),
      ]
    },
  }),
  material<{ P: number; U1: number; up: number; R: number }>({
    name: 'send-far', title: ['高压输电：升压送，线上丢得少', 'Why power travels at high voltage'], course: 'electric power',
    cue: /(?:高压|远距离)输电|输电(?:线|线路).{0,10}(?:损耗|损失|电阻|功率)|升压变压器|线损|(?:high[- ]voltage|long[- ]distance) (?:transmission|power)|transmission (?:line )?loss|step[- ]up transformer/i,
    shows: 'the plant, the step-up transformer, the line with its resistance and the far end, with voltage and current on each piece, and two bars: the loss with and without stepping up',
    inputs: { P: num(100, 0.001, 1e7, ['输送功率', 'power sent'], { step: 10, unit: 'kW' }), U1: num(250, 1, 1e6, ['发电机电压', 'generator voltage'], { step: 10, unit: 'V' }), up: num(20, 1, 5000, ['升压几倍', 'stepped up by'], { step: 1 }), R: num(8, 0.0001, 1e4, ['线路电阻', 'resistance of the line'], { step: 0.5, unit: 'Ω' }) }, end: 1,
    check: ({ P, U1, up, R }) => { const U = U1 * up; return (P * 1000 / U) * R > U * 0.95 ? 'the line would use up all the voltage: step it up more' : undefined },
    parts: ({ P, U1, up, R }, z) => {
      const U = U1 * up, I = P * 1000 / U, loss = I * I * R, share = loss / (P * 1000), plain = (P * 1000 / U1) ** 2 * R / (P * 1000), coil = (id: string, x: number): Part[] => [p('circle', `${id}a`, { x: x - 0.2, y: 1, r: 0.36, tone: 'ink' }), p('circle', `${id}b`, { x: x + 0.2, y: 1, r: 0.36, tone: 'ink' })], volt = (v: number): string => (v >= 1000 ? `${short(v / 1000, 3)} kV` : `${short(v, 3)} V`)
      return [
        p('space', 'sheet', { x: [-4.9, 4.9], y: [-1.9, 2.5] }), p('circle', 'plant', { x: -4, y: 1, r: 0.45, tone: 'hot' }), p('text', 'nP', { x: -4, y: 1, text: '~', big: true, tone: 'hot' }), p('line', 'w1', { x: -3.55, y: 1, x2: -2.96, y2: 1, tone: 'ink' }), ...coil('T1', -2.4), p('line', 'w2', { x: -1.84, y: 1, x2: -0.6, y2: 1, tone: 'blue', thick: true }), p('box', 'R', { x: 0, y: 1, w: 1.2, h: 0.36, square: true, tone: 'blue' }), p('text', 'nR', { x: 0, y: 0.72, side: 'below', text: '{R} Ω', tone: 'blue' }), p('line', 'w3', { x: 0.6, y: 1, x2: 1.84, y2: 1, tone: 'blue', thick: true }), ...coil('T2', 2.4), p('line', 'w4', { x: 2.96, y: 1, x2: 3.5, y2: 1, tone: 'ink' }), p('thing', 'home', { x: 4.1, y: 1, what: 'factory', size: 1 }),
        p('text', 'u1', { x: -3.4, y: 1.62, side: 'above', text: volt(U1), tone: 'ink' }), p('text', 'u2', { x: -0.9, y: 1.62, side: 'above', text: volt(U), tone: 'blue' }), p('text', 'i', { x: 1.1, y: 1.62, side: 'above', text: `${short(I, 3)} A`, tone: 'blue' }),
        p('text', 'b1', { x: -4.7, y: -0.55, side: 'right', text: z('线上丢掉的', 'lost on the line'), tone: 'ink', show: 1 }), p('box', 'all', { x: 1, y: -0.55, w: 5.4, h: 0.4, square: true, tone: 'muted', show: 1 }), p('box', 'lost', { x: neat(-1.7 + 2.7 * Math.min(1, share)), y: -0.55, w: neat(Math.max(0.03, 5.4 * Math.min(1, share))), h: 0.4, square: true, fill: true, tone: 'hot', show: 1 }), p('text', 'b2', { x: -4.7, y: -1.35, side: 'right', text: z('不升压的话', 'without stepping up'), tone: 'ink', show: 1 }), p('box', 'all2', { x: 1, y: -1.35, w: 5.4, h: 0.4, square: true, tone: 'muted', show: 1 }), p('box', 'lost2', { x: neat(-1.7 + 2.7 * Math.min(1, plain)), y: -1.35, w: neat(Math.max(0.03, 5.4 * Math.min(1, plain))), h: 0.4, square: true, fill: true, tone: 'hot', show: 1 }),
        p('read', 'I', { is: short(I), text: z('线上电流', 'current on the line'), unit: 'A' }), p('read', 'loss', { is: short(loss), text: z('线上损耗', 'loss on the line'), unit: 'W', show: 1, ask: true }), p('read', 'share', { is: short(share * 100, 3), text: z('占', 'share'), unit: '%', show: 1 }), p('read', 'plain', { is: plain >= 1 ? 1 : 0, text: z('不升压', 'without stepping up'), options: [z(`要丢 ${short(plain * 100, 3)}%`, `${short(plain * 100, 3)}% would be lost`), z('根本送不到', 'it would not arrive at all')], show: 1 }),
      ]
    },
  }),
]
