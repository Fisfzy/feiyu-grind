/** 热学：相图、加热曲线、气体过程、范德瓦尔斯气体、四冲程、热泵、自由膨胀、热胀冷缩、自由度。 */
import { neat, num, p, range, said } from './kit-parts'
import { has, type Material,material, NONE } from './kit-types'
import type { Part } from './types'

const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
interface Matter { t3: number; p3: number; tc: number; pc: number; x: [number, number]; y: [number, number]; words: [[number, number], [number, number], [number, number]] }
/** 三相点和临界点照手册，单位 ℃ 和 kPa。 */
const MATTER: Readonly<Record<string, Matter>> = {
  water: { t3: 0.01, p3: 0.612, tc: 374, pc: 22064, x: [-70, 440], y: [-2, 5], words: [[-36, 1.6], [150, 4.15], [270, 0.4]] },
  'carbon dioxide': { t3: -56.6, p3: 518, tc: 31, pc: 7377, x: [-120, 70], y: [1, 5], words: [[-92, 3.9], [-22, 4.45], [35, 2]] },
}
/** 某个温度下的平衡压强，写成 lg p。 */
export function edge(of: string, t: number): number {
  const m = MATTER[of]!, K = t + 273.15, K3 = m.t3 + 273.15
  if (of === 'water') return t < m.t3 ? Math.log10(m.p3) - 6139 / Math.LN10 * (1 / K - 1 / K3) : Math.log10(0.133322) + (t <= 100 ? 8.07131 - 1730.63 / (233.426 + t) : 8.14019 - 1810.94 / (244.485 + t))
  const [T, P] = t < m.t3 ? [-78.5 + 273.15, 101.325] : [m.tc + 273.15, m.pc], slope = Math.log10(P / m.p3) / (1 / K3 - 1 / T)
  return Math.log10(m.p3) + slope * (1 / K3 - 1 / K)
}
/** 熔化线：水往左歪，二氧化碳往右歪。 */
const melt = (of: string, kPa: number): number => MATTER[of]!.t3 + (kPa - MATTER[of]!.p3) * (of === 'water' ? -7.3e-5 : 2e-4)
export function phaseAt(of: string, t: number, kPa: number): number {
  const m = MATTER[of]!
  if (t >= m.tc && kPa >= m.pc) return 3
  if (kPa > m.p3 && t < melt(of, kPa)) return 0
  if (kPa <= m.p3 && Math.log10(kPa) > edge(of, t) && t < m.t3) return 0
  return t < m.tc && Math.log10(kPa) > edge(of, t) ? 1 : 2
}
/** 加热时间线：几段各吸多少热。m 用 kg，答案用 kJ。 */
export const STEPS = (m: number, from: number, to: number, ice = from < 0): { kJ: number; t: number }[] => {
  const out: { kJ: number; t: number }[] = [{ kJ: 0, t: from }], add = (kJ: number, t: number): void => { if (kJ > 1e-9) out.push({ kJ: out.at(-1)!.kJ + kJ, t }) }
  if (from < 0) add(2.1 * m * (Math.min(0, to) - from), Math.min(0, to))
  if (ice && (to > 0 || from === 0)) add(334 * m, 0)
  if (to > 0 && from < 100) add(4.2 * m * (Math.min(100, to) - Math.max(0, from)), Math.min(100, to))
  if (to > 100) { if (from <= 100) add(2260 * m, 100); add(2 * m * (to - Math.max(100, from)), to) }
  return out
}
/** 开始时是不是冰：正好 0 ℃ 就看导师说的。 */
const icy = (from: number, zero: string): boolean => from < 0 || (from === 0 && zero === 'ice')
type XY = readonly [number, number]
interface Cold { readonly ice: boolean; readonly m2: number; readonly T2: number; readonly c2: number }
/** 冷的那个吸了多少热时到几度：拐点列出来，最后一点在 `far`。J 和 g。 */
function warming({ ice, m2, T2, c2 }: Cold, far: number): XY[] {
  if (!ice) return [[0, T2], [far, T2 + far / (m2 * c2)]]
  const a = -T2 * 2.1 * m2, b = a + 334 * m2, all: XY[] = [[0, T2], ...(a > 0 ? [[a, 0] as const] : []), [b, 0], [Math.max(far, b + 1), (Math.max(far, b + 1) - b) / (m2 * 4.2)]]
  const out = all.filter(([q]) => q < far), next = all[out.length]!, last = out.at(-1)!
  return [...out, [far, last[1] + (next[1] - last[1]) * (far - last[0]) / (next[0] - last[0])]]
}
/** 冷热放在一起：交换了多少热（J）、最后几度、冰还剩几克。 */
export function meet({ ice, m1, T1, c1, m2, T2, c2 }: Cold & { readonly m1: number; readonly T1: number; readonly c1: number }): { Q: number; T: number; left: number } {
  if (!ice) { const T = (m1 * c1 * T1 + m2 * c2 * T2) / (m1 * c1 + m2 * c2); return { Q: m1 * c1 * (T1 - T), T, left: 0 } }
  const warm = -T2 * 2.1 * m2, all = m1 * c1 * T1, over = all - warm - 334 * m2
  if (over <= 0) return { Q: all, T: 0, left: m2 - (all - warm) / 334 }
  const T = over / (m1 * c1 + m2 * 4.2)
  return { Q: m1 * c1 * (T1 - T), T, left: 0 }
}
/** 一段气体过程：终点、做功、内能、吸热。kPa·L 就是 J。 */
export function gasRun(how: string, p1: number, V1: number, V2: number, p2: number, gamma: number): { V: number; P: number; W: number; dU: number; Q: number } {
  const V = how === 'isochoric' ? V1 : V2, P = how === 'isochoric' ? p2 : how === 'isobaric' ? p1 : how === 'isothermal' ? p1 * V1 / V2 : p1 * (V1 / V2) ** gamma
  const dU = (P * V - p1 * V1) / (gamma - 1), W = how === 'isochoric' ? 0 : how === 'isobaric' ? p1 * (V - V1) : how === 'isothermal' ? p1 * V1 * Math.log(V / V1) : -dU
  return { V, P, W, dU, Q: dU + W }
}

export const HEAT: readonly Material[] = [
  material<{ matter: string; T: number; P: number }>({
    name: 'phase-map', title: ['相图：什么温度、压强下是什么状态', 'A phase diagram'], course: 'thermal physics',
    cue: /相图.{0,10}(?:水|三相|临界|固|液|气)|三相点|(?:水|二氧化碳)的相图|临界(?:点|温度|压强)|超临界|升华.{0,12}(?:压强|曲线)|phase diagram|triple point|critical point|supercritical|sublim/i,
    shows: 'solid, liquid and gas regions of water or carbon dioxide with the triple and the critical point; the marked point tells the state. Drag the temperature',
    inputs: { matter: { value: 'water', pick: Object.keys(MATTER) }, T: num(25, -120, 440, ['温度', 'temperature'], { step: 1, unit: '℃' }), P: num(101, 0.01, 1e5, ['压强', 'pressure'], { step: 1, unit: 'kPa' }) },
    check: ({ matter, T, P }) => { const m = MATTER[matter]!; return T < m.x[0] || T > m.x[1] || Math.log10(P) < m.y[0] ? 'that temperature or pressure lies outside this diagram' : undefined },
    parts: ({ matter, T, P }, z) => {
      const m = MATTER[matter]!, line = (from: number, to: number): string[] => range(41).map((i) => { const t = from + (to - from) * i / 40; return `${neat(t)},${neat(edge(matter, t))}` }).filter((one) => Number(one.split(',')[1]) >= m.y[0]), high = range(31).map((i) => { const y = Math.log10(m.p3) + (m.y[1] - Math.log10(m.p3)) * i / 30; return `${neat(melt(matter, 10 ** y))},${neat(y)}` })
      return [
        p('axes', 'plane', { x: m.x, y: m.y, xLabel: '℃', yLabel: 'lg p' }), p('poly', 'vapour', { points: line(m.t3, m.tc), open: true, tone: 'blue', thick: true }), p('poly', 'frost', { points: line(m.x[0], m.t3), open: true, tone: 'violet', thick: true }), p('poly', 'melting', { points: high, open: true, tone: 'green', thick: true }),
        ...z('固|液|气', 'solid|liquid|gas').split('|').map((text, i) => p('text', `w${i}`, { x: m.words[i]![0], y: m.words[i]![1], text, big: true, tone: 'ink' })), p('dot', 'triple', { x: m.t3, y: neat(Math.log10(m.p3)), tone: 'ink' }), p('text', 'n3', { x: neat(m.t3 + (m.x[1] - m.x[0]) * 0.03), y: neat(Math.log10(m.p3) - (m.y[1] - m.y[0]) * 0.07), text: z('三相点', 'triple'), side: 'right', tone: 'ink' }), p('dot', 'critical', { x: m.tc, y: neat(Math.log10(m.pc)), tone: 'ink', text: z('临界点', 'critical'), side: matter === 'water' ? 'above' : 'right' }),
        p('dot', 'here', { x: 'T', y: 'log(P)', tone: 'hot', hollow: true, move: ['T'] }), p('read', 'state', { is: phaseAt(matter, T, P), text: z('这时是', 'here it is'), options: z('固态|液态|气态|超临界', 'solid|liquid|gas|supercritical').split('|'), ask: true }), ...(P > m.p3 && P < m.pc ? [p('read', 'boil', { is: short(bisect((t) => edge(matter, t) - Math.log10(P), m.t3, m.tc), 3), text: z('这个压强下的沸点', 'boiling point at this pressure'), unit: '℃' })] : []),
      ]
    },
  }),
  material<{ cold: string; m1: number; T1: number; c1: number; m2: number; T2: number; c2: number; names: string[] }>({
    name: 'mix-heat', title: ['冷热放在一起，最后几度', 'Where hot and cold meet'], course: 'thermal physics',
    cue: /热平衡(?!态|方程组)|(?:混合|放进|放入|放到|倒进|倒入|投入|加入|加进|兑).{0,24}(?:℃|摄氏度|°C).{0,30}(?:最后|最终|多少度|几度|温度)|(?:℃|摄氏度|°C).{0,24}(?:混合|放进|放入|放到|倒进|倒入|投入|加入|加进|兑).{0,30}(?:最后|最终|多少度|几度|温度)|混合后.{0,6}温度|冰.{0,14}(?:放|加|投|扔|丢|倒).{0,14}水|量热(?:器|法)|thermal equilibrium|calorimet|(?:final|equilibrium) temperature|ice.{0,20}(?:added|dropped|placed|put|mixed).{0,14}water/i,
    shows: 'temperature against the heat handed over: the hot one comes down, the cold one goes up (ice first melts at 0 ℃ along a flat stretch), and where they meet is the final temperature',
    inputs: { cold: { value: 'ice', pick: ['ice', 'liquid'], is: 'ice at or below 0 ℃, or anything that only warms up' }, m1: num(200, 0.001, 1e7, ['热的质量', 'mass of the hot one'], { step: 10, unit: 'g' }), T1: num(30, -50, 2000, ['热的温度', 'hot one at'], { step: 1, unit: '℃' }), c1: num(4.2, 0.01, 20, ['热的比热', 'specific heat, hot'], { step: 0.1, unit: 'J/(g·℃)', opt: true }), m2: num(40, 0.001, 1e7, ['冷的质量', 'mass of the cold one'], { step: 5, unit: 'g' }), T2: num(0, -200, 1000, ['冷的温度', 'cold one at'], { step: 1, unit: '℃' }), c2: num(4.2, 0.01, 20, ['冷的比热（冰不用给）', 'specific heat, cold (not for ice)'], { step: 0.1, unit: 'J/(g·℃)', opt: true }), names: { value: ['水', '冰'], en: ['water', 'ice'], most: 2, opt: true, unsaid: [], is: 'what the hot and the cold one are' } }, end: 2,
    check: ({ cold, T1, T2, m1, c1, m2 }) => (T1 <= T2 ? 'the hot one has to be hotter than the cold one' : cold === 'ice' && T2 > 0 ? 'ice is not warmer than 0 ℃. For water above 0 ℃ use liquid' : cold === 'ice' && T1 <= 0 ? 'the hot one is below 0 ℃ here' : cold === 'ice' && m1 * c1 * T1 < 2.1 * m2 * -T2 ? 'the ice is so cold that the water would freeze too. This picture does not cover that' : undefined),
    parts: ({ cold, m1, T1, c1, m2, T2, c2, names }, z) => {
      const ice = cold === 'ice', { Q, T, left } = meet({ ice, m1, T1, c1, m2, T2, c2 }), k = 1000, far = Q * 1.35, warm = warming({ ice, m2, T2, c2 }, far), hot = (q: number): number => T1 - q / (m1 * c1), low = Math.min(T2, hot(far)), high = Math.max(T1, warm.at(-1)![1]), pad = (high - low) * 0.12, xy = (list: readonly XY[]): string[] => list.map(([q, t]) => `${neat(q / k)},${neat(t)}`), before = warm.filter(([q]) => q < Q - 1e-9), flat = ice && left < m2 - 1e-9 ? [-T2 * 2.1 * m2, -T2 * 2.1 * m2 + 334 * (m2 - left)] as const : undefined
      const [nh, nc] = [names[0] ?? (ice && c1 === 4.2 ? z('水', 'water') : z('热的', 'hot one')), names[1] ?? (ice ? z('冰', 'ice') : z('冷的', 'cold one'))]
      return [
        p('axes', 'plane', { x: [0, neat(far * 1.02 / k)], y: [neat(low - pad), neat(high + pad * 1.6)], xLabel: z('交出的热 / kJ', 'heat handed over / kJ'), yLabel: '℃' }), p('dot', 'h0', { x: 0, y: T1, tone: 'hot' }), p('dot', 'c0', { x: 0, y: T2, tone: 'blue' }), p('text', 'nh', { x: neat(far * 0.04 / k), y: neat(T1 + pad * 0.45), side: 'right', text: `${nh} ${m1} g`, tone: 'hot' }), p('text', 'nc', { x: neat(far * 0.04 / k), y: neat(T2 - pad * 0.55), side: 'right', text: `${nc} ${m2} g`, tone: 'blue' }),
        p('let', 'T', { is: neat(T) }), p('poly', 'down', { points: xy([[0, T1], [Q, T]]), open: true, tone: 'hot', thick: true, show: 1 }), p('poly', 'up', { points: xy([...before, [Q, T]]), open: true, tone: 'blue', thick: true, show: 1 }), p('poly', 'down2', { points: xy([[Q, T], [far, hot(far)]]), open: true, tone: 'hot', dash: true, thin: true, show: 1 }), p('poly', 'up2', { points: xy([[Q, T], ...warm.filter(([q]) => q > Q + 1e-9)]), open: true, tone: 'blue', dash: true, thin: true, show: 1 }),
        ...(flat && flat[1] - flat[0] > far * 0.15 ? [p('text', 'melting', { x: neat((flat[0] + flat[1]) / 2 / k), y: 0, side: 'below', text: z(`化冰 ${short((flat[1] - flat[0]) / k)} kJ`, `melting ${short((flat[1] - flat[0]) / k)} kJ`), tone: 'green', show: 1 })] : []),
        p('line', 'over', { x: 0, y: 'T', x2: neat(Q / k), y2: 'T', tone: 'muted', dash: true, show: 2 }), p('dot', 'meet', { x: neat(Q / k), y: 'T', tone: 'green', text: '{T} ℃', side: 'above', show: 2 }),
        p('read', 'T', { is: 'T', text: z('最后温度', 'final temperature'), unit: '℃', show: 2, ask: true }), p('read', 'Q', { is: short(Q / k), text: z(`${nh}交出的热`, `heat given by the ${nh}`), unit: 'kJ', show: 2 }), ...(ice ? [p('read', 'left', { is: short(left), text: z('还剩的冰', 'ice left'), unit: 'g', show: 2 })] : []),
      ]
    },
  }),
  material<{ m: number; from: number; to: number; zero: string }>({
    name: 'heating-curve', title: ['水的加热曲线：化和沸时温度不动', 'Heating curve of water'], course: 'thermal physics',
    cue: /(?:加热|熔化|凝固|沸腾|升温)曲线|(?:熔化|汽化|凝固)(?:热|潜热)|潜热|冰.{0,12}(?:变成|熔化|化成).{0,10}水|(?:吸|放)(?:收)?多少热|heating curve|latent heat|heat of (?:fusion|vapori[sz]ation)/i,
    shows: 'temperature against heat added for ice, water and steam: slopes while it warms, flat stretches at 0 ℃ and 100 ℃ where all the heat goes into melting or boiling',
    inputs: { m: num(0.1, 0.0001, 1000, ['质量', 'mass'], { step: 0.01, unit: 'kg' }), from: num(-20, -100, 150, ['开始', 'from'], { step: 5, unit: '℃' }), to: num(120, -100, 200, ['到', 'to'], { step: 5, unit: '℃' }), zero: { value: 'ice', pick: ['ice', 'water'], opt: true, is: 'what it is when it starts at 0 ℃' } }, end: ({ m, from, to, zero }) => Math.max(1, STEPS(m, from, to, icy(from, zero)).length - 1),
    check: ({ from, to, zero }) => (to < from || (to === from && !(from === 0 && zero === 'ice')) ? '"to" has to be warmer than "from"' : undefined),
    parts: ({ m, from, to, zero }, z) => {
      const list = STEPS(m, from, to, icy(from, zero)), last = list.length - 1, all = list[last]!.kJ, lo = Math.min(from, 0) - 15, hi = Math.max(to, from < 100 && to >= 100 ? 110 : to) + 22
      return [
        p('axes', 'plane', { x: [0, neat(all * 1.06)], y: [lo, hi], xLabel: 'kJ', yLabel: '℃' }), ...[0, 100].filter((t) => t > lo && t < hi && t !== 0).map((t) => p('line', `g${t}`, { x: 0, y: t, x2: neat(all * 1.04), y2: t, tone: 'muted', dash: true, thin: true })),
        ...list.slice(1).flatMap((one, i) => { const a = list[i]!, flat = a.t === one.t; return [p('line', `s${i}`, { x: neat(a.kJ), y: a.t, x2: neat(one.kJ), y2: one.t, tone: flat ? 'hot' : 'blue', thick: true, show: i + 1 }), ...((one.kJ - a.kJ) / all > 0.09 ? [p('text', `k${i}`, { x: neat((a.kJ + one.kJ) / 2), y: neat((a.t + one.t) / 2 + (hi - lo) * 0.05), side: flat ? 'above' : 'left', text: `${short(one.kJ - a.kJ)} kJ`, tone: flat ? 'hot' : 'blue', show: i + 1 })] : [])] }),
        p('read', 'all', { is: short(all), text: z('一共吸热', 'heat taken in'), unit: 'kJ', show: last, ask: true }), ...(list.some((one, i) => i && one.t === list[i - 1]!.t) ? [p('read', 'flat', { is: short(list.reduce((s, one, i) => s + (i && one.t === list[i - 1]!.t ? one.kJ - list[i - 1]!.kJ : 0), 0) / all * 100, 3), text: z('其中温度不动时吸的占', 'taken in without warming'), unit: '%', show: last })] : []),
      ]
    },
  }),
  material<{ how: string; p1: number; V1: number; V2: number; p2: number; gamma: number }>({
    name: 'gas-process', title: ['气体过程：做功、吸热和内能', 'A gas process: work, heat and internal energy'], course: 'thermal physics',
    cue: /(?:等温|等压|等容|绝热)(?:过程|膨胀|压缩|变化|线)|热力学第一定律|(?:气体|系统).{0,8}(?:对外)?做功|内能.{0,10}(?:变化|增加|减少)|[pP]\s*[-–]?\s*V\s*图|(?:isothermal|isobaric|isochoric|adiabatic)|first law of thermo|p[-–]?V (?:diagram|graph)/i,
    shows: 'the process on a pressure–volume graph with the work as the area under it, and the account beside it: heat in = change of internal energy + work done by the gas',
    inputs: { how: { value: 'isothermal', pick: ['isothermal', 'adiabatic', 'isobaric', 'isochoric'] }, p1: num(200, 1, 1e5, ['开始压强', 'start pressure'], { step: 10, unit: 'kPa' }), V1: num(2, 0.01, 1e4, ['开始体积', 'start volume'], { step: 0.5, unit: 'L' }), V2: num(4, 0.01, 1e4, ['最后体积', 'end volume'], { step: 0.5, unit: 'L', opt: true, is: 'give it unless the volume is constant', need: ({ how }) => how !== 'isochoric' }), p2: num(300, 1, 1e5, ['最后压强（等容才用）', 'end pressure, constant volume only'], { step: 10, unit: 'kPa', opt: true, is: 'give it for constant volume', need: ({ how }) => how === 'isochoric' }), gamma: num(1.4, 1.05, 2, ['γ', 'γ'], { step: 0.01, opt: true }) }, end: 1,
    check: ({ how, V1, V2, p1, p2 }) => (how === 'isochoric' ? (p1 === p2 ? 'start and end are the same' : undefined) : V1 === V2 ? 'start and end are the same' : Math.max(V1 / V2, V2 / V1) > 12 ? 'the volume changes too much to draw' : undefined),
    parts: ({ how, p1, V1, V2, p2, gamma }, z) => {
      const { V, P, W, dU, Q } = gasRun(how, p1, V1, V2, p2, gamma), wide = neat(Math.max(V1, V) * 1.3), tall = neat(Math.max(p1, P) * 1.28), f = how === 'isobaric' ? 'p1' : how === 'isothermal' ? 'p1*V1/x' : 'p1*(V1/x)^gamma', [a, b] = [Math.min(V1, V), Math.max(V1, V)], mid = (a + b) / 2, big = Math.max(Math.abs(W), Math.abs(dU), Math.abs(Q), 1e-9), names = [['Q', Q, 'hot', z('吸热 Q', 'heat in Q')], ['U', dU, 'green', z('内能变化 ΔU', 'change of ΔU')], ['W', W, 'blue', z('对外做功 W', 'work out W')]] as const
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, tall], xLabel: 'V / L', yLabel: 'p / kPa' }), ...(how === 'isochoric' ? [p('arrow', 'path', { x: V, y: p1, x2: V, y2: neat(P), tone: 'hot', thick: true })] : [p('area', 'work', { y: f, y2: 0, from: a, to: b, tone: 'blue' }), p('curve', 'path', { y: f, from: a, to: b, tone: 'hot', thick: true }), p('arrow', 'way', { x: neat(mid - (V - V1) * 0.04), y: f.replace(/\bx\b/g, `(${neat(mid - (V - V1) * 0.04)})`), x2: neat(mid + (V - V1) * 0.04), y2: f.replace(/\bx\b/g, `(${neat(mid + (V - V1) * 0.04)})`), tone: 'hot' })]),
        p('dot', 'A', { x: 'V1', y: 'p1', tone: 'ink', text: 'A', side: how === 'isochoric' ? 'right' : 'above' }), p('dot', 'B', { x: neat(V), y: neat(P), tone: 'ink', text: 'B', side: how === 'isochoric' ? 'right' : 'above' }),
        p('space', 'book', { x: [-1.35, 1.35], y: [-2.2, 1.15] }), ...[0, 1, 2].map((i) => p('line', `zero${i}`, { x: 0, y: neat(0.72 - i * 1.05), x2: 0, y2: neat(0.18 - i * 1.05), tone: 'muted', in: 'book', show: 1 })),
        ...names.flatMap(([id, v, tone, text], i) => [p('text', `n${id}`, { x: 0, y: 0.92 - i * 1.05, text, tone, in: 'book', show: 1 }), ...(Math.abs(v) > big * 1e-6 ? [p('box', `b${id}`, { x: neat(v / big / 2 * 0.8), y: 0.45 - i * 1.05, w: neat(Math.max(0.02, Math.abs(v) / big * 0.8)), h: 0.36, square: true, fill: true, tone, in: 'book', show: 1 })] : [])]),
        p('read', 'W', { is: short(W), text: z('对外做功 W', 'work done by the gas W'), unit: 'J', show: 1, ask: true }), p('read', 'U', { is: short(dU), text: 'ΔU', unit: 'J', show: 1 }), p('read', 'Q', { is: short(Q), text: z('吸热 Q', 'heat in Q'), unit: 'J', show: 1 }),
      ]
    },
  }),
  material<{ Tr: number }>({
    name: 'real-gas', title: ['范德瓦尔斯气体的等温线', 'Isotherms of a van der Waals gas'], course: 'thermal physics',
    cue: /范德瓦[尔耳]斯(?:气体|方程)|真实气体|实际气体.{0,10}(?:等温|方程|偏离)|麦克斯韦等面积|气液共存|van der waals (?:gas|equation|isotherm)|real gas|maxwell construction|equal[- ]area rule/i,
    shows: 'isotherms in units of the critical point: above it smooth like an ideal gas, below it with a dip; the flat line with equal areas is where liquid and gas share the vessel',
    inputs: { Tr: num(0.9, 0.84, 1.5, ['温度是临界温度的几倍', 'temperature ÷ critical temperature'], { step: 0.01 }) },
    parts: ({ Tr }, z) => {
      const f = (t: string): string => `8*(${t})/(3*x-1)-3/x^2`, flat = Tr < 0.999 ? shared(Tr) : undefined
      return [
        p('axes', 'plane', { x: [0.35, 4], y: [0, 2], xLabel: 'V / Vc', yLabel: 'p / pc' }), ...[0.85, 1, 1.2].filter((t) => Math.abs(t - Tr) > 0.03).map((t, i) => p('curve', `c${i}`, { y: f(String(t)), from: 0.42, to: 4, tone: t === 1 ? 'green' : 'muted', dash: t !== 1 })), p('curve', 'now', { y: f('Tr'), from: 0.42, to: 4, tone: 'blue', thick: true }),
        ...(flat ? [p('line', 'both', { x: neat(flat.a), y: neat(flat.p), x2: neat(flat.b), y2: neat(flat.p), tone: 'hot', thick: true }), p('dot', 'L', { x: neat(flat.a), y: neat(flat.p), tone: 'hot' }), p('dot', 'G', { x: neat(flat.b), y: neat(flat.p), tone: 'hot' })] : []), p('dot', 'critical', { x: 1, y: 1, tone: 'green', text: z('临界点', 'critical point'), side: 'above' }),
        p('read', 'state', { is: flat ? 0 : 1, text: z('压缩它', 'on squeezing'), options: z('会液化，中间一段压强不变|不会液化，一直是气体', 'it turns liquid, at a constant pressure on the way|it never turns liquid').split('|'), ask: true }), ...(flat ? [p('read', 'p', { is: short(flat.p, 3), text: z('液化时的压强是 pc 的', 'pressure while it turns liquid, in pc') })] : []),
      ]
    },
  }),
  material<{ stroke: number; ratio: number; gamma: number }>({
    name: 'four-strokes', title: ['四冲程发动机：吸、压、爆、排', 'The four strokes of an engine'], course: 'thermal physics',
    cue: /四冲程|内燃机|汽油机|奥托循环|(?:吸气|压缩|做功|排气)冲程|压缩比|four[- ]stroke|otto cycle|combustion engine|compression ratio/i,
    shows: 'the cylinder in each stroke with its valves, piston and crank, and the matching stretch of the pressure–volume loop',
    inputs: { ratio: num(9, 3, 20, ['压缩比', 'compression ratio'], { step: 0.5 }), gamma: num(1.4, 1.1, 1.67, ['γ', 'γ'], { step: 0.01, opt: true }), stroke: num(1, 1, 4, ['先看第几个冲程', 'stroke'], { step: 1, opt: true }) }, end: 3,
    parts: ({ ratio, gamma }, z) => {
      const names = z('吸气|压缩|做功|排气', 'intake|compression|power|exhaust').split('|'), pistons = [-0.35, 0.35, -0.35, 0.35], show = (i: number): { show: number; hide?: number } => (i < 3 ? { show: i, hide: i + 1 } : { show: 3 }), v1 = 1 / ratio, top = ratio ** gamma, burn = 1.9, P = (v: number, k: number): number => k * v ** -gamma, pts = (k: number): string[] => range(25).map((i) => { const v = v1 ** (1 - i / 24); return `${neat(v)},${neat(P(v, k) / top)}` })
      return [
        p('space', 'engine', { x: [-1.5, 1.5], y: [-2.75, 2.1] }), p('poly', 'wall', { points: ['-0.8,-0.9', '-0.8,1.3', '-0.55,1.3'], open: true, tone: 'ink', thick: true, in: 'engine' }), p('poly', 'wall2', { points: ['0.8,-0.9', '0.8,1.3', '0.55,1.3'], open: true, tone: 'ink', thick: true, in: 'engine' }), p('line', 'head', { x: -0.2, y: 1.3, x2: 0.2, y2: 1.3, tone: 'ink', thick: true, in: 'engine' }), p('circle', 'crank', { x: 0, y: -2, r: 0.42, tone: 'muted', in: 'engine' }), p('circle', 'axle', { x: 0, y: -2, r: 0.05, fill: true, tone: 'ink', in: 'engine' }),
        ...names.flatMap((text, i): Part[] => { const y = pistons[i]!, a = [-60, 120, -60, 120][i]! * Math.PI / 180, open = i === 0 ? -1 : i === 3 ? 1 : 0, x = 0.42 * Math.cos(a), cy = -2 + 0.42 * Math.sin(a), when = { ...show(i), in: 'engine' }; return [
          p('box', `gas${i}`, { x: 0, y: (1.3 + y + 0.18) / 2, w: 1.56, h: 1.3 - y - 0.18, square: true, fill: true, tone: ['blue', 'violet', 'hot', 'muted'][i]!, ...when }), p('box', `piston${i}`, { x: 0, y, w: 1.5, h: 0.36, square: true, tone: 'ink', ...when }), p('line', `rod${i}`, { x: 0, y: y - 0.18, x2: neat(x), y2: neat(cy), tone: 'ink', thick: true, ...when }), p('arrow', `go${i}`, { x: 1.12, y: y + (i % 2 ? -0.35 : 0.35), x2: 1.12, y2: y + (i % 2 ? 0.35 : -0.35), tone: 'hot', ...when }),
          p('line', `vl${i}`, { x: -0.55, y: open < 0 ? 1.08 : 1.3, x2: -0.2, y2: open < 0 ? 1.08 : 1.3, tone: open < 0 ? 'blue' : 'ink', thick: true, ...when }), p('line', `vr${i}`, { x: 0.2, y: open > 0 ? 1.08 : 1.3, x2: 0.55, y2: open > 0 ? 1.08 : 1.3, tone: open > 0 ? 'hot' : 'ink', thick: true, ...when }),
          ...(open ? [p('arrow', `flow${i}`, { x: open < 0 ? -0.75 : 0.38, y: open < 0 ? 1.95 : 1.2, x2: open < 0 ? -0.38 : 0.75, y2: open < 0 ? 1.2 : 1.95, tone: open < 0 ? 'blue' : 'muted', ...when })] : []), ...(i === 2 ? [p('text', 'spark', { x: 0, y: 0.9, text: '✹', big: true, tone: 'hot', ...when })] : []), p('text', `name${i}`, { x: 0, y: 1.75, text, tone: 'ink', big: true, ...when })] }),
        p('axes', 'loop', { x: [0, 1.15], y: [0, neat(burn * 1.15)], xLabel: 'V', yLabel: 'p', bare: true }), p('poly', 'squeeze', { points: pts(1), open: true, tone: 'violet', thick: true, show: 1, in: 'loop' }), p('line', 'fire', { x: neat(v1), y: 1, x2: neat(v1), y2: burn, tone: 'hot', thick: true, show: 2, in: 'loop' }), p('poly', 'push', { points: pts(burn), open: true, tone: 'hot', thick: true, show: 2, in: 'loop' }), p('line', 'drop', { x: 1, y: neat(burn / top), x2: 1, y2: neat(1 / top), tone: 'muted', thick: true, show: 3, in: 'loop' }), p('line', 'suck', { x: neat(v1), y: neat(1 / top), x2: 1, y2: neat(1 / top), tone: 'blue', thick: true, in: 'loop' }),
        p('read', 'eff', { is: short((1 - ratio ** (1 - gamma)) * 100, 3), text: z('理想效率', 'ideal efficiency'), unit: '%', show: 3, ask: true }), p('read', 'turns', { is: 2, text: z('曲轴转几圈', 'turns of the crank'), show: 3 }),
      ]
    },
  }),
  material<{ how: string; Qc: number; W: number; hot: number; cold: number }>({
    name: 'heat-machine', title: ['热机、冰箱和热泵：热量和功的账', 'Engines, fridges and heat pumps'], course: 'thermal physics',
    cue: /热泵|制冷(?:机|系数)|(?:冰箱|空调).{0,14}(?:制冷|原理|热量)|热机(?:效率)?|卡诺.{0,6}(?:效率|热机|定理)|高温热源|低温热源|热力学第二定律|heat pump|refrigerator|heat engine|carnot|coefficient of performance|\bCOP\b|second law/i,
    shows: 'the hot and the cold side with the machine between them and arrows as wide as the energy they carry: what comes in goes out again, and the temperatures set the limit',
    inputs: { how: { value: 'fridge', pick: ['engine', 'fridge', 'heat pump'] }, Qc: num(300, 0.01, 1e9, ['低温那边的热量', 'heat at the cold side'], { step: 10, unit: 'J' }), W: num(100, 0.01, 1e9, ['功', 'work'], { step: 10, unit: 'J' }), hot: num(300, 1, 1e5, ['高温', 'hot side'], { step: 1, unit: 'K', opt: true, unsaid: NONE }), cold: num(260, 1, 1e5, ['低温', 'cold side'], { step: 1, unit: 'K', opt: true, unsaid: NONE }) }, end: 1,
    check: ({ how, Qc, W, hot, cold }) => (cold >= hot ? 'the hot side has to be hotter' : how === 'engine' ? (W / (Qc + W) > 1 - cold / hot + 1e-6 ? 'no engine can do that between these temperatures: more than the Carnot efficiency' : undefined) : W / (Qc + W) < 1 - cold / hot - 1e-6 ? 'no machine can do that with so little work between these temperatures' : undefined),
    parts: ({ how, Qc, W, hot, cold }, z) => {
      const engine = how === 'engine', Qh = Qc + W, big = 1.15, w = (v: number): number => Math.max(0.05, v / Qh * big), s = engine ? -1 : 1, head = (x: number, y: number, up: number, width: number): string[] => [`${neat(x - width / 2 - 0.12)},${y}`, `${neat(x + width / 2 + 0.12)},${y}`, `${x},${neat(y + up * 0.38)}`]
      return [
        p('space', 'sheet', { x: [-3.1, 3.1], y: [-2.75, 2.75] }), p('box', 'H', { x: 0, y: 2.3, w: 3.6, h: 0.72, square: true, fill: true, tone: 'hot', text: z('高温 {hot} K', 'hot {hot} K') }), p('box', 'C', { x: 0, y: -2.3, w: 3.6, h: 0.72, square: true, fill: true, tone: 'blue', text: z('低温 {cold} K', 'cold {cold} K') }), p('circle', 'M', { x: 0, y: 0, r: 0.72, tone: 'ink' }), p('text', 'name', { x: 0, y: 0, text: engine ? z('热机', 'engine') : how === 'fridge' ? z('冰箱', 'fridge') : z('热泵', 'heat pump'), tone: 'ink' }),
        p('box', 'up', { x: 0, y: s > 0 ? 1.08 : 1.46, w: big, h: 0.68, square: true, fill: true, tone: 'hot' }), p('poly', 'upTip', { points: s > 0 ? head(0, 1.42, 1, big) : head(0, 1.12, -1, big), fill: true, tone: 'hot' }), p('text', 'nH', { x: 0.85, y: 1.25, side: 'right', text: `${short(Qh)} J`, tone: 'hot' }),
        p('box', 'low', { x: 0, y: s > 0 ? -1.52 : -1.1, w: neat(w(Qc)), h: 0.68, square: true, fill: true, tone: 'blue' }), p('poly', 'lowTip', { points: s > 0 ? head(0, -1.18, 1, w(Qc)) : head(0, -1.44, -1, w(Qc)), fill: true, tone: 'blue' }), p('text', 'nC', { x: 0.85, y: -1.25, side: 'right', text: '{Qc} J', tone: 'blue' }),
        p('box', 'side', { x: engine ? -1.25 : -1.6, y: 0, w: 0.8, h: neat(w(W)), square: true, fill: true, tone: 'green' }), p('poly', 'sideTip', { points: [engine ? `-1.65,${neat(w(W) / 2 + 0.12)}` : `-1.2,${neat(w(W) / 2 + 0.12)}`, engine ? `-1.65,${neat(-w(W) / 2 - 0.12)}` : `-1.2,${neat(-w(W) / 2 - 0.12)}`, engine ? '-2.03,0' : '-0.82,0'], fill: true, tone: 'green' }), p('text', 'nW', { x: -1.5, y: neat(w(W) / 2 + 0.2), side: 'above', text: z('功 {W} J', 'work {W} J'), tone: 'green' }),
        p('read', 'Qh', { is: 'Qc+W', text: engine ? z('从高温那边吸热', 'heat from the hot side') : z('放给高温那边', 'heat to the hot side'), unit: 'J', show: 1 }), p('read', 'eff', engine ? { is: 'W/(Qc+W)*100', text: z('效率', 'efficiency'), unit: '%', show: 1, ask: true } : { is: how === 'fridge' ? 'Qc/W' : '(Qc+W)/W', text: how === 'fridge' ? z('制冷系数', 'COP, cooling') : z('制热系数', 'COP, heating'), show: 1, ask: true }),
        ...(has(hot + cold) ? [p('read', 'best', { is: short(engine ? (1 - cold / hot) * 100 : how === 'fridge' ? cold / (hot - cold) : hot / (hot - cold)), text: z('最好也只能到', 'the best possible'), unit: engine ? '%' : '', show: 1 })] : []),
      ]
    },
  }),
  material<{ V1: number; V2: number; n: number }>({
    name: 'free-expansion', title: ['自由膨胀：没做功，为什么回不去', 'Free expansion'], course: 'thermal physics',
    cue: /自由膨胀|(?:向|对)真空膨胀|熵(?:增|变|的变化)|不可逆(?:过程)?|微观状态数|free expansion|entropy (?:change|increase)|irreversib|microstates/i,
    shows: 'gas on one side of a wall, then spread over the whole box after the wall is pulled out: same temperature, no work, yet far more ways to be arranged',
    inputs: { V1: num(1, 0.01, 1e4, ['原来的体积', 'volume before'], { step: 0.5, unit: 'L' }), V2: num(2, 0.02, 1e4, ['后来的体积', 'volume after'], { step: 0.5, unit: 'L' }), n: num(1, 0.001, 1e4, ['物质的量', 'amount'], { step: 0.5, unit: 'mol' }) }, end: 1,
    check: ({ V1, V2 }) => (V2 <= V1 ? 'the box has to be larger than the gas was' : V2 / V1 > 8 ? 'take a box at most eight times larger' : undefined),
    parts: ({ V1, V2, n }, z) => {
      const W = 6, wall = W * V1 / V2, spot = (i: number, w: number): [number, number] => [neat(0.18 + ((i * 0.7548777 + 0.11) % 1) * (w - 0.36)), neat(0.2 + ((i * 0.5698403 + 0.37) % 1) * 2.6)]
      return [
        p('space', 'sheet', { x: [-0.3, W + 0.3], y: [-0.8, 3.3] }), p('box', 'vessel', { x: W / 2, y: 1.5, w: W, h: 3, square: true, tone: 'ink' }), p('line', 'wall', { x: neat(wall), y: 0, x2: neat(wall), y2: 3, tone: 'hot', thick: true, hide: 1 }), p('line', 'gone', { x: neat(wall), y: 0, x2: neat(wall), y2: 3, tone: 'muted', dash: true, show: 1 }), ...(W - wall > 1.4 ? [p('text', 'empty', { x: neat((wall + W) / 2), y: 1.5, text: z('真空', 'vacuum'), tone: 'muted', hide: 1 })] : []),
        ...range(28).flatMap((i) => { const [x, y] = spot(i, wall), [X, Y] = spot(i, W); return [p('dot', `a${i}`, { x, y, tone: 'blue', hide: 1 }), p('dot', `b${i}`, { x: X, y: Y, tone: 'blue', show: 1 })] }), p('text', 'v1', { x: neat(wall / 2), y: -0.4, text: '{V1} L', tone: 'ink', hide: 1 }), p('text', 'v2', { x: W / 2, y: -0.4, text: '{V2} L', tone: 'ink', show: 1 }),
        p('read', 'S', { is: short(n * 8.314 * Math.log(V2 / V1)), text: z('熵增加', 'entropy gained'), unit: 'J/K', show: 1, ask: true }), p('read', 'W', { is: 0, text: z('做功、吸热、温度变化', 'work, heat, change of temperature'), show: 1 }),
      ]
    },
  }),
  material<{ L: number; alpha: number; dT: number }>({
    name: 'rod-grows', title: ['热胀冷缩：长了多少', 'How much a rod grows when heated'], course: 'thermal physics',
    cue: /热胀冷缩|热膨胀|线膨胀(?:系数)?|膨胀系数|伸缩缝|双金属片|thermal expansion|coefficient of (?:linear )?expansion|bimetal/i,
    shows: 'the rod before and after, with the growth drawn much larger than it is and its real size written beside it: length × coefficient × temperature change',
    inputs: { L: num(25, 0.001, 1e6, ['原长', 'length'], { step: 1, unit: 'm' }), alpha: num(12, -5, 300, ['线膨胀系数', 'expansion coefficient'], { step: 0.5, unit: '10⁻⁶/℃' }), dT: num(40, -500, 2000, ['温度变化', 'temperature change'], { step: 5, unit: '℃' }) }, end: 1,
    check: ({ alpha, dT }) => (alpha * dT === 0 ? 'then nothing changes' : undefined),
    parts: ({ L, alpha, dT }, z) => {
      const grow = L * alpha * 1e-6 * dT, W = 6, more = Math.sign(grow) * 0.8
      return [
        p('space', 'sheet', { x: [-0.4, W + 1.5], y: [-2.35, 1.5] }), p('line', 'from', { x: 0, y: -1.75, x2: 0, y2: 1.15, tone: 'muted' }), p('box', 'before', { x: W / 2, y: 0.6, w: W, h: 0.5, square: true, fill: true, tone: 'blue', text: '{L} m' }), p('box', 'after', { x: neat((W + more) / 2), y: -0.5, w: neat(W + more), h: 0.5, square: true, fill: true, tone: 'hot', text: dT > 0 ? z('升 {dT} ℃', '{dT} ℃ warmer') : z('降 {-dT} ℃', '{-dT} ℃ colder'), show: 1 }),
        p('line', 'end0', { x: W, y: 1, x2: W, y2: -1.5, tone: 'muted', dash: true }), p('line', 'end1', { x: neat(W + more), y: -0.1, x2: neat(W + more), y2: -1.5, tone: 'hot', dash: true, show: 1 }), p('text', 'gap', { x: neat(W + more / 2), y: -1.55, side: 'below', text: `${said(short(grow * 1000, 3))} mm`, tone: 'hot', show: 1 }), p('text', 'note', { x: 0.1, y: -1.75, side: 'right', text: z('变化的那一截放大了画', 'the change is drawn much larger'), tone: 'muted', show: 1 }),
        p('read', 'grow', { is: short(grow * 1000), text: grow > 0 ? z('变长', 'longer by') : z('变化', 'change'), unit: 'mm', show: 1, ask: true }), p('read', 'part', { is: short(grow / L * 1e6), text: z('每米变', 'per metre'), unit: 'µm', show: 1 }),
      ]
    },
  }),
  material<{ T: number; gas: string }>({
    name: 'heat-capacity-steps', title: ['自由度一个个醒过来', 'Degrees of freedom wake up one by one'], course: 'thermal physics',
    cue: /自由度.{0,14}(?:热容|能量均分|分子|内能)|能量均分|(?:定容|摩尔)热容|(?:双|单)原子(?:分子)?气体.{0,10}(?:热容|内能|自由度)|equipartition|degrees of freedom|(?:molar )?heat capacity (?:of|at constant)|diatomic gas/i,
    shows: 'heat capacity of hydrogen over temperature in three steps: moving, then turning, then vibrating, each adding its share of R. Drag the temperature',
    inputs: { gas: { value: 'H₂', pick: ['H₂', 'He'] }, T: num(300, 20, 8000, ['温度', 'temperature'], { step: 10, unit: 'K' }) },
    parts: ({ gas }, z) => {
      const two = gas === 'H₂', turn = '1/(1+exp(-6*(x-log(90))))', shake = '1/(1+exp(-8*(x-log(2000))))', f = two ? `1.5+${turn}+${shake}` : '1.5', at = f.replace(/\bx\b/g, '(log(T))')
      return [
        p('axes', 'plane', { x: [1.3, 3.95], y: [0, 4.2], xLabel: 'lg T', yLabel: 'C / R' }), ...(two ? [1.5, 2.5, 3.5] : [1.5]).map((v, i) => p('line', `g${i}`, { x: 1.3, y: v, x2: 3.95, y2: v, tone: 'muted', dash: true, thin: true })), p('curve', 'C', { y: f, from: 1.3, to: 3.95, tone: 'blue', thick: true }), p('text', 'a', { x: two ? 1.55 : 2.6, y: 1.5, side: 'above', text: z('平动 3', 'moving 3'), tone: 'ink' }), ...(two ? [p('text', 'b', { x: 2.65, y: 2.5, side: 'above', text: z('＋转动 2', '+ turning 2'), tone: 'ink' }), p('text', 'c', { x: 3.68, y: 3.5, side: 'above', text: z('＋振动 2', '+ vibrating 2'), tone: 'ink' })] : []),
        p('dot', 'here', { x: 'log(T)', y: at, tone: 'hot', hollow: true }), p('read', 'free', { is: `round(2*(${at}))`, text: z('大约几个自由度在起作用', 'degrees of freedom at work'), ask: true }), p('read', 'C', { is: `8.314*(${at})`, text: z('定容摩尔热容', 'molar heat capacity, constant volume'), unit: 'J/(mol·K)' }),
      ]
    },
  }),
]

/** 二分找根。 */
function bisect(f: (x: number) => number, a: number, b: number): number {
  const up = f(a) < 0
  for (let i = 0; i < 60; i += 1) { const m = (a + b) / 2; if ((f(m) < 0) === up) a = m; else b = m }
  return (a + b) / 2
}
/** 麦克斯韦等面积：气液共存时的压强和两边的体积。 */
export function shared(T: number): { p: number; a: number; b: number } {
  const P = (v: number): number => 8 * T / (3 * v - 1) - 3 / v ** 2, slope = (v: number): number => -24 * T / (3 * v - 1) ** 2 + 6 / v ** 3
  const low = bisect(slope, 0.4, 1), high = bisect(slope, 1, 6), area = (v: number): number => 8 * T / 3 * Math.log(3 * v - 1) + 3 / v
  const ends = (p0: number): [number, number] => [bisect((v) => P(v) - p0, 0.34, low), bisect((v) => P(v) - p0, high, 60)]
  const p0 = bisect((q) => { const [a, b] = ends(q); return area(b) - area(a) - q * (b - a) }, Math.max(1e-4, P(low)) + 1e-9, P(high) - 1e-9), [a, b] = ends(p0)
  return { p: p0, a, b }
}
