/** 自动控制：二阶阶跃、稳态误差、根轨迹、伯德图、奈奎斯特图、劳斯表、框图化简。 */
import { neat, num, p, range, said, through } from './kit-parts'
import { has, type Material,material, NONE } from './kit-types'
import type { Part } from './types'

const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
type C = [number, number]
const plain = (text: string): number[] => text.split(/[,，\s]+/).filter(Boolean).map(Number)
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
const div = (a: C, b: C): C => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] }
/** 从根写出多项式，高次在前。 */
export const fromRoots = (roots: readonly number[]): number[] => roots.reduce<number[]>((poly, r) => [...poly, 0].map((v, i) => v - r * (poly[i - 1] ?? 0)), [1])
/** 多项式的全部根（同时迭代，算准了就停）。 */
export function rootsOf(poly: readonly number[]): C[] {
  const lead = poly.findIndex((v) => Math.abs(v) > 1e-14), c = poly.slice(lead).map((v) => v / poly[lead]!), n = c.length - 1, big = 1 + Math.max(0, ...c.slice(1).map(Math.abs))
  let z: C[] = range(n).map((i) => [Math.min(big, 3) * 0.7 * Math.cos(2.1 * i + 0.4), Math.min(big, 3) * 0.7 * Math.sin(2.1 * i + 0.4)])
  // 一般十几步就不再动了；有重根时慢得多，才走满。
  for (let step = 0; step < 220; step += 1) {
    let moved = 0
    z = z.map((one, i) => {
      const top = c.reduce<C>((s, v) => { const [a, b] = mul(s, one); return [a + v, b] }, [0, 0])
      const low = z.reduce<C>((s, other, j) => (i === j ? s : mul(s, [one[0] - other[0] || 1e-9, one[1] - other[1]])), [1, 0]), d = div(top, low)
      moved = Math.max(moved, Math.abs(d[0]), Math.abs(d[1]))
      return [one[0] - d[0], one[1] - d[1]]
    })
    if (moved < 1e-12 * big) break
  }
  return z.map(([a, b]) => [Math.abs(a) < 1e-7 ? 0 : a, Math.abs(b) < 1e-6 ? 0 : b])
}
const closed = (poles: readonly number[], zeros: readonly number[], K: number): C[] => { const d = fromRoots(poles), n = fromRoots(zeros), pad = d.length - n.length; return rootsOf(d.map((v, i) => v + K * (n[i - pad] ?? 0))) }
/** 闭环刚好稳不住的 K：没有就是 undefined。 */
export function lastK(poles: readonly number[], zeros: readonly number[]): number | undefined {
  const worst = (K: number): number => Math.max(...closed(poles, zeros, K).map(([a]) => a))
  let a = 1e-3
  if (worst(a) >= 0) return undefined
  for (let K = 2e-3; K < 1e5; K *= 1.15) { if (worst(K) > 1e-7) { let b = K; for (let i = 0; i < 50; i += 1) { const m = (a + b) / 2; if (worst(m) > 0) b = m; else a = m } return (a + b) / 2 } a = K }
  return undefined
}
/** 劳斯表；首列碰到 0 就返回 undefined。 */
export function routh(coef: readonly number[]): number[][] | undefined {
  const n = coef.length, w = Math.ceil(n / 2), rows = [0, 1].map((s) => range(w).map((i) => coef[i * 2 + s] ?? 0))
  for (let r = 2; r < n; r += 1) { const [a, b] = [rows[r - 2]!, rows[r - 1]!]; if (Math.abs(b[0]!) < 1e-12) return undefined; rows.push(range(w).map((i) => neat((b[0]! * (a[i + 1] ?? 0) - a[0]! * (b[i + 1] ?? 0)) / b[0]!))) }
  return Math.abs(rows.at(-1)![0]!) < 1e-12 ? undefined : rows
}
/** 稳态误差那张图用的最简单的几个开环：K/(s+1)、K/s、K(s+1)/s²。 */
export function follow(type: number, input: string, K: number, T: number, steps = 4000): number[] {
  const dt = T / steps, out: number[] = []
  let a = 0, b = 0
  for (let i = 0; i <= steps; i += 1) { const t = i * dt, r = input === 'step' ? 1 : input === 'ramp' ? t : t * t / 2, c = type < 2 ? a : K * (a + b), e = r - c; if (i % 40 === 0) out.push(c); if (type === 0) a += dt * (K * e - a); else if (type === 1) a += dt * K * e; else { b += dt * a; a += dt * e } }
  return out
}
interface Loop { K: number; lag: readonly number[]; lead: readonly number[]; whole: number }
const gainAt = ({ K, lag, lead, whole }: Loop, x: number): number => 20 * Math.log10(K) - 20 * whole * x - lag.reduce((s, w) => s + 10 * Math.log10(1 + (10 ** x / w) ** 2), 0) + lead.reduce((s, w) => s + 10 * Math.log10(1 + (10 ** x / w) ** 2), 0)
const phaseOf = ({ lag, lead, whole }: Loop, x: number): number => -90 * whole - lag.reduce((s, w) => s + Math.atan(10 ** x / w) * 180 / Math.PI, 0) + lead.reduce((s, w) => s + Math.atan(10 ** x / w) * 180 / Math.PI, 0)
const cross = (f: (x: number) => number, from: number, to: number): number | undefined => { let last = from; for (const i of range(600, 1)) { const x = from + (to - from) * i / 600; if (f(last) > 0 && f(x) <= 0) { let [a, b] = [last, x]; for (let k = 0; k < 50; k += 1) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m } return (a + b) / 2 } last = x } return undefined }
export function margins(loop: Loop): { wc?: number; pm?: number; wg?: number; gm?: number } {
  const c = cross((x) => gainAt(loop, x), -6, 7), g = cross((x) => phaseOf(loop, x) + 180, -6, 7)
  return { ...(c === undefined ? {} : { wc: 10 ** c, pm: 180 + phaseOf(loop, c) }), ...(g === undefined ? {} : { wg: 10 ** g, gm: -gainAt(loop, g) }) }
}

export const CONTROL: readonly Material[] = [
  material<{ zeta: number; wn: number }>({
    name: 'second-order-step', title: ['二阶系统的阶跃响应', 'Step response of a second-order system'], course: 'signals and control',
    cue: /阶跃响应|二阶系统|阻尼比|超调(?:量)?|峰值时间|调节时间|(?:欠|过|临界)阻尼.{0,8}(?:系统|响应)|second[- ]order (?:system|response)|step response|damping ratio|overshoot|settling time|peak time/i,
    shows: 'the output after a step with its overshoot, the time of the first peak and the 5 % band it finally stays in. Change the damping and watch it ring, settle or crawl',
    inputs: { zeta: num(0.4, 0.05, 2, ['阻尼比 ζ', 'damping ratio ζ'], { step: 0.05 }), wn: num(2, 0.01, 1000, ['自然频率 ωn', 'natural frequency ωn'], { step: 0.5, unit: 'rad/s' }) },
    parts: ({ zeta: q, wn }, z) => {
      const under = q < 0.999, flat = Math.abs(q - 1) <= 0.001, wd = wn * Math.sqrt(Math.abs(1 - q * q)), T = neat((under ? Math.max(3.6 / q, 9) : 5 + 7 * (q - 0.5)) / wn), y = (t: number): number => (flat ? 1 - Math.exp(-wn * t) * (1 + wn * t) : under ? 1 - Math.exp(-q * wn * t) * (Math.cos(wd * t) + q * wn / wd * Math.sin(wd * t)) : 1 - Math.exp(-q * wn * t) * (Math.cosh(wd * t) + q * wn / wd * Math.sinh(wd * t))), tp = Math.PI / wd, over = under ? Math.exp(-Math.PI * q / Math.sqrt(1 - q * q)) : 0
      let ts = 0; for (const i of range(4001)) if (Math.abs(y(T * i / 4000) - 1) > 0.05) ts = T * i / 4000
      return [
        p('axes', 'plane', { x: [0, T], y: [0, 2.05], xLabel: 's', yLabel: '' }), p('poly', 'band', { points: [`0,1.05`, `${T},1.05`, `${T},0.95`, `0,0.95`], fill: true, thin: true, tone: 'green' }), p('line', 'goal', { x: 0, y: 1, x2: T, y2: 1, tone: 'muted', dash: true }), p('poly', 'y', { points: through(range(221).map((i) => [T * i / 220, y(T * i / 220)] as const)), open: true, tone: 'blue', thick: true }),
        ...(over > 0.01 ? [p('line', 'rise', { x: neat(tp), y: 1, x2: neat(tp), y2: neat(1 + over), tone: 'hot', thick: true }), p('dot', 'peak', { x: neat(tp), y: neat(1 + over), tone: 'hot', text: z('超调', 'overshoot'), side: 'above' })] : []), p('line', 'settle', { x: neat(ts), y: 0, x2: neat(ts), y2: neat(y(ts)), tone: 'green', dash: true }), p('dot', 'done', { x: neat(ts), y: neat(y(ts)), tone: 'green' }),
        p('read', 'over', { is: short(over * 100, 3), text: z('超调量', 'overshoot'), unit: '%', ask: true }), ...(under ? [p('read', 'tp', { is: short(tp, 3), text: z('峰值时间', 'peak time'), unit: 's' })] : []), p('read', 'ts', { is: short(ts, 3), text: z('调节时间（±5%）', 'settling time (±5%)'), unit: 's' }),
      ]
    },
  }),
  material<{ type: number; input: string; K: number }>({
    name: 'steady-gap', title: ['稳态误差：跟不跟得上', 'Steady-state error'], course: 'signals and control',
    cue: /稳态误差|(?:0|零|Ⅰ|I|一|Ⅱ|II|二)\s*型系统|(?:位置|速度|加速度)误差系数|(?:斜坡|速度|加速度)输入|steady[- ]state error|type[- ]?[012] system|(?:position|velocity|acceleration) (?:error )?constant|ramp input/i,
    shows: 'the wanted and the real output for a step, ramp or parabola: the number of integrators decides whether the gap closes, stays fixed or keeps growing',
    inputs: { type: num(1, 0, 2, ['几型系统（几个积分）', 'system type (integrators)'], { step: 1 }), input: { value: 'ramp', pick: ['step', 'ramp', 'parabola'] }, K: num(2, 0.1, 100, ['开环增益 K', 'open-loop gain K'], { step: 0.5 }) },
    parts: ({ type, input, K }, z) => {
      const N = Math.round(type), order = ['step', 'ramp', 'parabola'].indexOf(input), T = input === 'step' ? 4 : 6, r = (t: number): number => (order === 0 ? 1 : order === 1 ? t : t * t / 2), c = follow(N, input, K, T), gap = N > order ? 0 : N < order ? Infinity : order === 0 ? 1 / (1 + K) : 1 / K, top = neat(Math.max(r(T), ...c) * 1.2)
      return [
        p('axes', 'plane', { x: [0, T * 1.08], y: [Math.min(0, neat(Math.min(...c) * 1.1)), top], xLabel: 't', yLabel: '' }), p('curve', 'r', { y: ['1', 'x', 'x^2/2'][order]!, from: 0, to: T, tone: 'green', dash: true }), p('poly', 'c', { points: through(c.map((v, i) => [i * T / (c.length - 1), v] as const)), open: true, tone: 'blue', thick: true }), p('line', 'gap', { x: neat(T * 0.94), y: neat(r(T * 0.94)), x2: neat(T * 0.94), y2: neat(c[Math.round((c.length - 1) * 0.94)]!), tone: 'hot', thick: true }), p('text', 'say', { x: neat(T * 0.3), y: neat(top * 0.92), text: z('虚线：想要的　实线：实际的', 'dashed: wanted, solid: real'), tone: 'ink' }),
        p('read', 'state', { is: gap === 0 ? 0 : gap === Infinity ? 2 : 1, text: z('最后', 'in the end'), options: z('完全跟上|差一截，不再变|越差越远', 'it catches up|a fixed gap stays|it falls further behind').split('|'), ask: true }), ...(Number.isFinite(gap) ? [p('read', 'gap', { is: short(gap), text: z('稳态误差', 'steady-state error') })] : []),
      ]
    },
  }),
  material<{ poles: number[]; zeros: string; K: number }>({
    name: 'root-locus', title: ['根轨迹：K 加大，极点往哪走', 'Root locus'], course: 'signals and control',
    cue: /根轨迹|闭环极点.{0,10}(?:随|移动|变化)|分离点|渐近线.{0,8}(?:根轨迹|夹角)|root[- ]locus|closed[- ]loop poles.{0,12}(?:move|gain)|breakaway/i,
    shows: 'the paths of the closed-loop poles from the open-loop poles towards the zeros or infinity as the gain grows, with the poles for the present gain marked on them',
    inputs: { poles: { value: [0, -1, -2], most: 4, is: 'real open-loop poles' }, zeros: { value: '', opt: true, is: 'real open-loop zeros, fewer than poles, like "-3, -5"; leave out for none' }, K: num(3, 0, 1e4, ['增益 K', 'gain K'], { step: 0.5 }) },
    check: ({ poles, zeros: text }) => { const zeros = plain(text); return zeros.some(Number.isNaN) ? 'the zeros are numbers with commas between them' : poles.length < 2 ? 'give at least two poles' : zeros.length >= poles.length ? 'there have to be fewer zeros than poles' : undefined },
    parts: ({ poles, zeros: text, K }, z) => {
      const zeros = plain(text), span = Math.max(1, ...poles.map(Math.abs), ...zeros.map(Math.abs)), most = (span * 1.9) ** (poles.length - zeros.length) * 1.2, steps = range(361).map((i) => most * (i / 360) ** 3), paths: C[][] = poles.map((v) => [[v, 0]])
      for (const k of steps.slice(1)) { const left = closed(poles, zeros, k); for (const path of paths) { const a = path.at(-1)!, i = left.reduce((best, one, j) => (Math.hypot(one[0] - a[0], one[1] - a[1]) < Math.hypot(left[best]![0] - a[0], left[best]![1] - a[1]) ? j : best), 0); path.push(left.splice(i, 1)[0]!) } }
      const R = neat(span * 1.7), now = closed(poles, zeros, K), limit = lastK(poles, zeros), x0 = neat(-span * 2.1), x1 = neat(span * 1.15), inside = ([a, b]: C): boolean => a >= x0 && a <= x1 && Math.abs(b) <= R, worst = Math.max(...now.map(([a]) => a))
      return [
        p('axes', 'plane', { x: [x0, x1], y: [-R, R], xLabel: 'σ', yLabel: 'jω' }), ...paths.flatMap((path, i) => { const pts = path.filter(inside); return pts.length > 1 ? [p('poly', `path${i}`, { points: through(pts), open: true, tone: (['blue', 'violet', 'green', 'muted'] as const)[i]!, thick: true })] : [] }), ...poles.map((v, i) => p('text', `p${i}`, { x: v, y: 0, text: '×', big: true, tone: 'ink' })), ...zeros.map((v, i) => p('circle', `z${i}`, { x: v, y: 0, r: neat(span * 0.05), ry: neat(R * 0.045), tone: 'ink' })),
        ...now.filter(inside).map(([a, b], i) => p('dot', `now${i}`, { x: neat(a), y: neat(b), tone: 'hot' })), p('read', 'state', { is: worst < -1e-6 ? 0 : worst > 1e-6 ? 2 : 1, text: z(`K = ${K} 时`, `at K = ${K}`), options: z('稳定|临界|不稳定', 'stable|marginal|unstable').split('|'), ask: true }), ...(limit === undefined ? [] : [p('read', 'limit', { is: short(limit), text: z('K 最大能到', 'largest stable K') })]),
      ]
    },
  }),
  material<{ K: number; whole: number; lag: number[]; lead: string }>({
    name: 'bode-lines', title: ['伯德图：折线、穿越频率和裕度', 'Bode plot with its margins'], course: 'signals and control',
    cue: /伯德图|(?:相位|相角|幅值|增益|稳定)裕度|穿越频率|剪切频率|(?:对数)?幅频特性|转折频率|(?:phase|gain) margin|crossover frequency|bode (?:plot|diagram)|corner frequencies/i,
    shows: 'gain as straight pieces with the true curve behind them and the phase below; where the gain crosses 0 dB the distance of the phase from −180° is the phase margin',
    inputs: { K: num(2, 0.001, 1e6, ['增益 K', 'gain K'], { step: 1 }), whole: num(1, 0, 2, ['几个积分 1/s', 'integrators 1/s'], { step: 1 }), lag: { value: [1, 10], most: 4, is: 'corner frequencies of the poles in rad/s' }, lead: { value: '', opt: true, is: 'corner frequencies of the zeros, like "3, 30"; leave out for none' } },
    check: ({ lag, lead, whole }) => (lag.concat(plain(lead)).some((w) => !(w > 0)) ? 'corner frequencies are positive' : lag.length + whole === 0 ? 'give at least one pole or integrator' : undefined),
    parts: ({ K, whole, lag, lead: text }, z) => {
      const lead = plain(text), loop: Loop = { K, lag, lead, whole: Math.round(whole) }, { wc, pm, gm } = margins(loop), corners = [...lag.map((w) => [w, -20] as const), ...lead.map((w) => [w, 20] as const)].sort((a, b) => a[0] - b[0]), marks = [...corners.map(([w]) => Math.log10(w)), ...(wc ? [Math.log10(wc)] : [])], from = Math.floor(Math.min(...marks) - 0.8), to = Math.ceil(Math.max(...marks) + 0.8), pts: [number, number][] = [[from, 20 * Math.log10(K) - 20 * loop.whole * from]]
      let slope = -20 * loop.whole; for (const [w, turn] of corners) { const x = Math.log10(w), [a, b] = pts.at(-1)!; pts.push([x, b + slope * (x - a)]); slope += turn } { const [a, b] = pts.at(-1)!; pts.push([to, b + slope * (to - a)]) }
      const xs = range(121).map((i) => from + (to - from) * i / 120), [hi, lo] = [Math.max(...pts.map(([, y]) => y)), Math.min(...pts.map(([, y]) => y))], room = (hi - lo) * 0.12 + 4, angles = xs.map((x) => phaseOf(loop, x)), low = Math.min(-195, ...angles) - 12, top = Math.max(10, ...angles) + 8, lc = wc ? Math.log10(wc) : 0
      return [
        p('axes', 'gain', { x: [from, to], y: [neat(Math.min(lo, 0) - room), neat(Math.max(hi, 0) + room)], xLabel: 'lg ω', yLabel: 'dB' }), p('poly', 'true', { points: through(xs.map((x) => [x, gainAt(loop, x)] as const)), open: true, tone: 'muted', dash: true, in: 'gain' }), p('poly', 'lines', { points: through(pts), open: true, tone: 'blue', thick: true, in: 'gain' }), ...corners.map(([w], i) => p('dot', `c${i}`, { x: neat(Math.log10(w)), y: neat(pts[i + 1]![1]), tone: 'green', in: 'gain' })),
        p('axes', 'phase', { x: [from, to], y: [neat(low), neat(top)], xLabel: 'lg ω', yLabel: '°' }), p('poly', 'turn', { points: through(xs.map((x, i) => [x, angles[i]!] as const)), open: true, tone: 'violet', thick: true, in: 'phase' }), p('line', 'half', { x: from, y: -180, x2: to, y2: -180, tone: 'muted', dash: true, in: 'phase' }),
        ...(wc && pm !== undefined ? [p('dot', 'cut', { x: neat(lc), y: 0, tone: 'hot', in: 'gain' }), p('line', 'pm', { x: neat(lc), y: -180, x2: neat(lc), y2: neat(pm - 180), tone: 'hot', thick: true, in: 'phase' }), p('read', 'wc', { is: short(wc), text: z('穿越频率', 'crossover frequency'), unit: 'rad/s' }), p('read', 'pm', { is: short(pm), text: z('相位裕度', 'phase margin'), unit: '°', ask: true })] : []), ...(gm === undefined ? [] : [p('read', 'gm', { is: short(gm), text: z('幅值裕度', 'gain margin'), unit: 'dB' })]),
      ]
    },
  }),
  material<{ K: number; T: number[] }>({
    name: 'nyquist-loop', title: ['奈奎斯特图：绕没绕过 −1', 'Nyquist plot'], course: 'signals and control',
    cue: /奈(?:奎斯特|氏)(?:图|曲线|判据|稳定)|乃奎斯特|[(（]\s*[-−]1\s*[,，]\s*j?0\s*[)）]|包围.{0,6}[-−]1|nyquist (?:plot|criterion|diagram|stability)|encircle/i,
    shows: 'the open-loop curve for all frequencies and its mirror image with the point −1: if the curve goes round it, the closed loop is unstable. Raise the gain and watch',
    inputs: { K: num(5, 0.01, 1e4, ['增益 K', 'gain K'], { step: 0.5 }), T: { value: [1, 1, 1], most: 5, is: 'time constants of the lags in K/((T₁s+1)(T₂s+1)…)' } },
    check: ({ T }) => (!T.length || T.some((v) => v <= 0) ? 'time constants are positive' : undefined),
    parts: ({ K, T }, z) => {
      const G = (w: number): C => T.reduce<C>((s, t) => div(s, [1, w * t]), [K, 0]), slow = Math.max(...T), fast = Math.min(...T), pts = range(221).map((i) => (i === 220 ? [0, 0] as C : G(i === 0 ? 0 : 0.02 / slow * (3000 * slow / fast) ** (i / 219)))), xs = pts.map(([a]) => a), ys = pts.map(([, b]) => Math.abs(b)), R = neat(Math.max(...ys, 0.3 * K) * 1.18), L = neat(Math.min(-1.5, Math.min(...xs) * 1.25)), den = fromRoots(T.map((t) => -1 / t)), scale = K / T.reduce((s, t) => s * t, 1), worst = Math.max(...rootsOf(den.map((v, i) => v + (i === den.length - 1 ? scale : 0))).map(([a]) => a)), cut = margins({ K: 1, lag: T.map((t) => 1 / t), lead: [], whole: 0 }).gm, limit = cut === undefined ? undefined : 10 ** (cut / 20)
      return [
        p('axes', 'plane', { x: [L, neat(K * 1.3)], y: [-R, R], xLabel: 'Re', yLabel: 'Im' }), p('poly', 'mirror', { points: through(pts.map(([a, b]) => [a, -b] as const)), open: true, tone: 'muted', dash: true }), p('poly', 'G', { points: through(pts), open: true, tone: 'blue', thick: true }), p('dot', 'one', { x: -1, y: 0, tone: 'hot', text: '−1', side: 'above' }), p('dot', 'start', { x: 'K', y: 0, tone: 'blue' }), p('text', 'ns', { x: neat(K * 1.03), y: neat(R * 0.09), side: 'right', text: 'ω = 0', tone: 'blue' }),
        p('read', 'state', { is: Math.abs(worst) < 1e-6 ? 1 : worst < 0 ? 0 : 2, text: z('闭环', 'the closed loop'), options: z('稳定，没绕过 −1|临界，正好穿过 −1|不稳定，绕过了 −1', 'is stable: −1 is outside|is marginal: through −1|is unstable: round −1').split('|'), ask: true }), ...(limit === undefined ? [] : [p('read', 'limit', { is: short(limit), text: z('K 最大能到', 'largest stable K') })]),
      ]
    },
  }),
  material<{ coef: number[] }>({
    name: 'routh-table', title: ['劳斯表：首列变几次号', 'The Routh array'], course: 'signals and control',
    cue: /劳斯(?:表|判据|阵列)|赫尔维茨|特征方程.{0,12}(?:稳定|右半)|routh|hurwitz|characteristic equation.{0,16}stab/i,
    shows: 'the array built row by row from the characteristic equation; each sign change down the first column is one root in the right half plane',
    inputs: { coef: { value: [1, 2, 3, 4, 5], most: 7, is: 'coefficients of the characteristic equation, highest power first' } }, end: ({ coef }) => Math.max(1, coef.length - 1),
    check: ({ coef }) => (coef.length < 3 || coef[0] === 0 ? 'give at least three coefficients, the first not zero' : !routh(coef) ? 'a zero turns up in the first column; that special case is not drawn here' : undefined),
    parts: ({ coef }, z) => {
      const rows = routh(coef)!, n = coef.length, w = rows[0]!.length, first = rows.map((row) => row[0]!), flips = range(n - 1, 1).filter((i) => first[i]! * first[i - 1]! < 0), y = (r: number): number => -r * 0.7
      return [
        p('space', 'sheet', { x: [-1.15, w * 1.5 + 0.2], y: [y(n - 1) - 0.5, 0.5] }), ...rows.flatMap((row, r) => [p('text', `s${r}`, { x: -0.55, y: y(r), text: `s^${n - 1 - r}`, tone: 'muted', show: Math.max(0, r - 1) }), ...row.map((v, i) => { const over = range(row.length - i, i).every((k) => Math.abs(row[k]!) < 1e-12) && i > 0; return p('box', `c${r}_${i}`, { x: i * 1.5 + 0.75, y: y(r), w: 1.42, h: 0.62, square: true, text: over ? '' : said(short(v)), tone: i === 0 ? (v < 0 ? 'hot' : 'blue') : 'muted', fill: i === 0, show: Math.max(0, r - 1) }) })]),
        ...flips.map((r, i) => p('arc', `f${i}`, { x: 0.04, y: neat((y(r) + y(r - 1)) / 2), r: 0.3, from: 110, to: 250, tone: 'hot', thick: true, show: n - 1 })), p('read', 'flips', { is: flips.length, text: z('首列变号几次＝右半平面几个根', 'sign changes = roots on the right'), show: n - 1, ask: true }), p('read', 'state', { is: flips.length ? 1 : 0, text: z('系统', 'the system'), options: z('稳定|不稳定', 'stable|unstable').split('|'), show: n - 1 }),
      ]
    },
  }),
  material<{ how: string; G: string; H: string; g: number; h: number }>({
    name: 'block-reduce', title: ['框图化简：几个框并成一个', 'Reducing a block diagram'], course: 'signals and control',
    cue: /(?:方)?框图.{0,8}(?:化简|等效|变换)|结构图.{0,8}(?:化简|等效)|(?:串联|并联|反馈)(?:环节|连接).{0,8}(?:传递函数|等效)|闭环传递函数|block diagram|(?:closed[- ]loop )?transfer function.{0,16}(?:series|parallel|feedback)/i,
    shows: 'two blocks in series, side by side or in a feedback loop, and below them the single block that does the same: product, sum or G/(1 ± GH)',
    inputs: { how: { value: 'feedback', pick: ['series', 'parallel', 'feedback', 'positive feedback'] }, G: { value: 'G', is: 'name of the first block' }, H: { value: 'H', is: 'name of the second block' }, g: num(10, -1e6, 1e6, ['G 的数值', 'value of G'], { step: 1, opt: true, unsaid: NONE }), h: num(0.4, -1e6, 1e6, ['H 的数值', 'value of H'], { step: 0.1, opt: true, unsaid: NONE }) }, end: 1,
    check: ({ how, g, h }) => (how === 'feedback' && Math.abs(1 + g * h) < 1e-9 ? '1 + GH is zero' : how === 'positive feedback' && Math.abs(1 - g * h) < 1e-9 ? '1 − GH is zero' : undefined),
    parts: ({ how, G, H, g, h }, z) => {
      const back = how.endsWith('feedback'), plus = how === 'positive feedback', whole = how === 'series' ? `${G}·${H}` : how === 'parallel' ? `${G} + ${H}` : `${G} / (1 ${plus ? '−' : '+'} ${G}·${H})`, value = how === 'series' ? g * h : how === 'parallel' ? g + h : g / (1 + (plus ? -1 : 1) * g * h), box = (id: string, x: number, y: number, text: string, tone: string): Part => p('box', id, { x, y, w: 1.3, h: 0.75, square: true, fill: true, tone, text }), go = (id: string, x: number, y: number, x2: number, y2: number): Part => p('arrow', id, { x, y, x2, y2, tone: 'ink' }), line = (id: string, points: string[]): Part => p('poly', id, { points, open: true, tone: 'ink' }), mix = (x: number, y: number): Part[] => [p('circle', 'mix', { x, y, r: 0.24, tone: 'ink' }), p('text', 'sum', { x, y, text: 'Σ', tone: 'ink' })]
      const before: Part[] = how === 'series' ? [go('a', -3.4, 1.2, -1.97, 1.2), box('bG', -1.3, 1.2, G, 'blue'), go('b', -0.63, 1.2, 0.63, 1.2), box('bH', 1.3, 1.2, H, 'hot'), go('c', 1.97, 1.2, 3.4, 1.2)] : how === 'parallel' ? [line('a', ['-3.4,1.2', '-1.9,1.2']), line('a1', ['-1.9,0.55', '-1.9,1.85']), go('a2', -1.9, 1.85, -0.67, 1.85), go('a3', -1.9, 0.55, -0.67, 0.55), box('bG', 0, 1.85, G, 'blue'), box('bH', 0, 0.55, H, 'hot'), line('b1', ['0.66,1.85', '1.9,1.85']), go('b2', 1.9, 1.85, 1.9, 1.46), line('b3', ['0.66,0.55', '1.9,0.55']), go('b4', 1.9, 0.55, 1.9, 0.94), ...mix(1.9, 1.2), go('c', 2.15, 1.2, 3.4, 1.2)]
        : [go('a', -3.4, 1.85, -2.16, 1.85), ...mix(-1.9, 1.85), p('text', 'sign', { x: -2.2, y: 1.38, text: plus ? '+' : '−', tone: 'hot', big: true }), go('b', -1.65, 1.85, -0.67, 1.85), box('bG', 0, 1.85, G, 'blue'), go('c', 0.66, 1.85, 3.4, 1.85), line('d', ['2,1.85', '2,0.55']), go('e', 2, 0.55, 0.67, 0.55), box('bH', 0, 0.55, H, 'hot'), line('f', ['-0.66,0.55', '-1.9,0.55']), go('g', -1.9, 0.55, -1.9, 1.59)]
      return [
        p('space', 'sheet', { x: [-3.6, 3.6], y: [-2.1, 2.5] }), ...before, p('text', 'same', { x: 0, y: -0.35, text: z('和这一个框一样', 'the same as one block'), tone: 'muted', show: 1 }), go('in', -3.4, -1.3, -1.67, -1.3), p('box', 'one', { x: 0, y: -1.3, w: 3.3, h: 0.9, square: true, fill: true, tone: 'green', text: whole, show: 1 }), go('out', 1.67, -1.3, 3.4, -1.3),
        ...(has(value) ? [p('read', 'value', { is: neat(value), text: z(`${G} = ${said(g)}，${H} = ${said(h)} 时等于`, `with ${G} = ${said(g)}, ${H} = ${said(h)}`), show: 1, ask: true })] : []), ...(back && has(value) ? [p('read', 'loop', { is: neat(g * h), text: z('环路增益 GH', 'loop gain GH'), show: 1 })] : []),
      ]
    },
  }),
]
