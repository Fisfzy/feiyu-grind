/** 医药：一次服药、反复服药、首过效应、量效曲线、流行病、生存曲线、血管变窄、临床试验的数、酶联免疫。 */
import { neat, num, p, range, through } from './kit-parts'
import { has, type Material,material, NONE } from './kit-types'
import type { Part } from './types'

const LN2 = Math.LN2
/** 一次给药以后 t 小时的血药浓度；ka 是无穷大就是静脉推注。 */
export const level = (t: number, peak: number, ke: number, ka: number): number => (t < 0 ? 0 : ka === Infinity ? peak * Math.exp(-ke * t) : Math.abs(ka - ke) < 1e-6 ? peak * ka * t * Math.exp(-ke * t) : peak * ka / (ka - ke) * (Math.exp(-ke * t) - Math.exp(-ka * t)))
/** SIR：每天走 20 小步。返回每天的易感、感染、康复比例。 */
export function spread(r0: number, days: number, immune: number, long: number): [number, number, number][] {
  const out: [number, number, number][] = [], h = 1 / 20, g = 1 / days, b = r0 * g
  let s = 1 - immune - 0.001, i = 0.001
  for (let d = 0; d <= long; d++) { out.push([s, i, 1 - s - i]); for (let k = 0; k < 20; k++) { const ds = b * s * i; s = Math.max(0, s - ds * h); i = Math.max(0, i + (ds - g * i) * h) } }
  return out
}
/** 生存曲线：`12` 是死亡，`15+` 是失访。 */
export function kaplan(times: readonly string[]): { steps: { t: number; s: number; lost: boolean }[]; median?: number } {
  const all = times.map((one) => ({ t: parseFloat(one), lost: /\+/.test(one) })).sort((a, b) => a.t - b.t || Number(a.lost) - Number(b.lost))
  let s = 1, median: number | undefined
  const steps = all.map(({ t, lost }, i) => { if (!lost) s *= 1 - 1 / (all.length - i); if (median === undefined && s <= 0.5 + 1e-9) median = t; return { t, s, lost } })
  return { steps, ...(median === undefined ? {} : { median }) }
}
const stairs = (times: readonly string[], wide: number): string[] => { const pts: [number, number][] = [[0, 1]]; for (const { t, s, lost } of kaplan(times).steps) if (!lost) pts.push([t, pts.at(-1)![1]], [t, s]); const last = Math.max(...times.map((one) => parseFloat(one))); pts.push([Math.min(wide, last), pts.at(-1)![1]]); return through(pts) }

export const DOSE: readonly Material[] = [
  material<{ dose: number; volume: number; half: number; uptake: number; share: number; low: number; high: number; way: string }>({
    name: 'one-dose', title: ['一次给药后的血药浓度', 'Drug level after one dose'], course: 'medicine',
    cue: /血药浓度|药时曲线|半衰期.{0,12}药|药物?.{0,12}半衰期|达峰|表观分布容积|最低有效浓度|治疗窗|(?:plasma|drug) (?:concentration|level)|half-life.{0,20}drug|\bCmax\b|\btmax\b|volume of distribution|therapeutic window/i,
    shows: 'the level over hours with the band between too little and too much. By mouth it rises and falls, by vein it starts at the top. Drag the dose by the peak',
    inputs: { dose: num(500, 1, 5000, ['剂量', 'dose'], { step: 10, unit: 'mg' }), volume: num(40, 1, 1000, ['分布容积', 'volume of distribution'], { step: 1, unit: 'L' }), half: num(4, 0.2, 200, ['半衰期', 'half-life'], { step: 0.1, unit: 'h' }), uptake: num(0.5, 0.05, 20, ['吸收半衰期', 'absorption half-life'], { step: 0.05, unit: 'h', opt: true }), share: num(100, 1, 100, ['进到血里的', 'reaching the blood'], { step: 1, unit: '%', opt: true }), low: num(3, 0.001, 1000, ['最低有效浓度', 'lowest useful level'], { step: 0.5, unit: 'mg/L', opt: true, unsaid: NONE }), high: num(12, 0.002, 5000, ['最低中毒浓度', 'lowest toxic level'], { step: 0.5, unit: 'mg/L', opt: true, unsaid: NONE }), way: { value: 'mouth', pick: ['mouth', 'vein'] } },
    check: ({ low, high, uptake, half, way }) => (low >= high ? 'the toxic level has to be above the useful one' : way === 'mouth' && uptake >= half ? 'absorption has to be faster than elimination here' : undefined),
    parts: ({ dose, volume, half, uptake, share, low, high, way }, z) => {
      const ke = LN2 / half, ka = way === 'vein' ? Infinity : LN2 / uptake, start = dose * share / 100 / volume, top = ka === Infinity ? 0 : Math.log(ka / ke) / (ka - ke), peak = level(top, start, ke, ka), wide = neat(Math.max(half * 4, top * 3)), C = (x: string): string => (ka === Infinity ? `dose*share/100/volume*exp(-ln(2)/half*${x})` : `dose*share/100/volume*half/(half-uptake)*(exp(-ln(2)/half*${x})-exp(-ln(2)/uptake*${x}))`)
      const grid = range(2001).map((i) => i * wide * 3 / 2000), good = grid.filter((t) => level(t, start, ke, ka) >= low), last = good.length ? good.at(-1)! - good[0]! : 0, cut = has(high) && high <= peak * 1.3, floor = has(low)
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, neat(Math.max(peak, cut ? high : 0, low || 0) * 1.25)], xLabel: 'h', yLabel: 'mg/L' }), ...(floor ? [p('line', 'low', { x: 0, y: 'low', x2: wide, y2: 'low', tone: 'green', dash: true }), p('text', 'nLow', { x: neat(wide * 0.88), y: 'low', side: 'above', text: z('再低就没用', 'too little below'), tone: 'green' })] : []), ...(cut ? [p('line', 'high', { x: 0, y: 'high', x2: wide, y2: 'high', tone: 'hot', dash: true }), p('text', 'nHigh', { x: neat(wide * 0.88), y: 'high', side: 'above', text: z('再高会中毒', 'toxic above'), tone: 'hot' })] : []),
        p('curve', 'c', { y: C('x'), from: 0, to: wide, tone: 'blue', thick: true }), p('dot', 'peak', { x: neat(top), y: C(String(neat(top))), tone: 'hot', hollow: true, move: ['dose'] }),
        p('read', 'top', { is: neat(peak), text: z('最高浓度', 'highest level'), unit: 'mg/L', ask: true }), ...(top ? [p('read', 'when', { is: neat(Number(top.toFixed(2))), text: z('几小时到最高', 'reached after'), unit: 'h' })] : []), ...(floor ? [p('read', 'stay', { is: neat(Number(last.toFixed(1))), text: z('有效的时间', 'useful for'), unit: 'h' })] : []),
      ]
    },
  }),
  material<{ dose: number; volume: number; half: number; every: number; times: number }>({
    name: 'repeated-dose', title: ['反复给药：怎么积累到稳态', 'Repeated doses up to a steady state'], course: 'medicine',
    cue: /稳态(?:血药)?浓度|多次给药|给药间隔|反复给药|药物.{0,6}蓄积|负荷剂量|steady[- ]state (?:concentration|level|plasma)|repeated dos|multiple dos|dosing interval|loading dose|drug accumulat/i,
    shows: 'saw teeth that climb and level off: each dose adds the same, what is lost grows with the level. After four to five half-lives it hardly climbs any more',
    inputs: { dose: num(200, 1, 5000, ['每次剂量', 'each dose'], { step: 10, unit: 'mg' }), volume: num(40, 1, 1000, ['分布容积', 'volume of distribution'], { step: 1, unit: 'L' }), half: num(8, 0.5, 200, ['半衰期', 'half-life'], { step: 0.5, unit: 'h' }), every: num(8, 0.5, 200, ['间隔', 'every'], { step: 0.5, unit: 'h' }), times: num(7, 2, 14, ['给几次', 'doses'], { step: 1, opt: true }) },
    check: ({ half, every }) => (every > half * 8 || every < half / 12 ? 'choose an interval nearer to the half-life' : undefined),
    parts: ({ dose, volume, half, every, times }, z) => {
      const n = Math.round(times), up = dose / volume, keep = Math.exp(-LN2 * every / half), roof = up / (1 - keep), floor = roof * keep, pts: [number, number][] = [[0, 0]]
      let c = 0
      for (let k = 0; k < n; k++) { c += up; for (const f of range(11)) pts.push([(k + f / 10) * every, c * Math.exp(-LN2 * f / 10 * every / half)]); c *= keep }
      return [
        p('axes', 'plane', { x: [0, neat(n * every)], y: [0, neat(roof * 1.25)], xLabel: 'h', yLabel: 'mg/L' }), p('line', 'roof', { x: 0, y: neat(roof), x2: neat(n * every), y2: neat(roof), tone: 'hot', dash: true }), p('line', 'floor', { x: 0, y: neat(floor), x2: neat(n * every), y2: neat(floor), tone: 'green', dash: true }), p('poly', 'saw', { points: through(pts), open: true, tone: 'blue', thick: true }),
        p('read', 'roof', { is: neat(roof), text: z('稳态最高', 'steady peak'), unit: 'mg/L', ask: true }), p('read', 'floor', { is: neat(floor), text: z('稳态最低', 'steady trough'), unit: 'mg/L' }), p('read', 'when', { is: neat(half * 5), text: z('大约几小时到稳态', 'steady after about'), unit: 'h' }),
      ]
    },
  }),
  material<{ dose: number; gut: number; wall: number; liver: number }>({
    name: 'first-pass', title: ['首过效应：吃下去的药有多少进了血', 'First-pass loss of a swallowed drug'], course: 'medicine',
    cue: /首过(?:效应|消除)|生物利用度|口服.{0,12}(?:吸收|肝脏|利用)|舌下含服|first[- ]pass|bioavailab|sublingual/i,
    shows: 'a swallowed dose shrinking at the gut, its wall and the liver before it reaches the blood: the three shares multiply. Under the tongue or by vein it goes round all three',
    inputs: { dose: num(100, 1, 5000, ['剂量', 'dose'], { step: 1, unit: 'mg' }), gut: num(80, 1, 100, ['从肠里吸收', 'absorbed from the gut'], { step: 1, unit: '%' }), wall: num(90, 1, 100, ['过肠壁留下', 'left after the gut wall'], { step: 1, unit: '%' }), liver: num(40, 1, 100, ['过肝脏留下', 'left after the liver'], { step: 1, unit: '%' }) }, end: 3,
    parts: ({ dose, gut, wall, liver }, z) => {
      const left = [1, gut / 100, gut * wall / 1e4, gut * wall * liver / 1e6], names = z('吃下去|进了肠壁|到了肝脏|进了全身', 'swallowed|in the gut wall|in the liver|in the blood').split('|'), loss = z('没吸收|肠壁分解|肝脏分解', 'not absorbed|broken down|broken down').split('|'), h = (v: number): number => neat(Math.max(0.02, v * 3))
      return [
        p('space', 'sheet', { x: [-1, 10], y: [-0.75, 4.3] }), p('line', 'floor', { x: -0.9, y: 0, x2: 9.9, y2: 0, tone: 'muted' }), ...names.flatMap((name, i) => [p('box', `b${i}`, { x: i * 3, y: h(left[i]!) / 2, w: 1.3, h: h(left[i]!), square: true, fill: true, tone: i === 3 ? 'hot' : 'blue', show: i }), p('text', `n${i}`, { x: i * 3, y: -0.35, text: name, tone: 'ink', show: i }), p('text', `v${i}`, { x: i * 3, y: h(left[i]!), side: 'above', text: `{${neat(dose * left[i]!)}} mg`, tone: i === 3 ? 'hot' : 'ink', show: i })]), ...loss.map((text, i) => p('text', `l${i}`, { x: i * 3 + 1.5, y: 0.35, text, tone: 'muted', show: i + 1 })),
        p('arrow', 'round', { x: 0.2, y: 3.85, x2: 9.2, y2: 3.85, text: z('静脉注射、舌下含服：绕过去', 'by vein or under the tongue: around it'), tone: 'green', dash: true, show: 3 }), p('read', 'share', { is: neat(left[3]! * 100), text: z('生物利用度', 'bioavailability'), unit: '%', show: 3, ask: true }), p('read', 'same', { is: neat(dose * left[3]!), text: z('静脉注射只要', 'by vein it takes only'), unit: 'mg', show: 3 }),
      ]
    },
  }),
  material<{ half: number; slope: number; other: string; factor: number; dose: number }>({
    name: 'dose-response', title: ['量效曲线：半数有效量和拮抗药', 'Dose–response curves'], course: 'medicine',
    cue: /量效(?:曲线|关系)|半数(?:有效|致死|中毒)|治疗指数|效价|效能|(?:竞争性|非竞争性)?拮抗(?:药|剂)|激动(?:药|剂)|dose[- ]response|\b(?:ED|LD|TD|EC|IC)\s*50\b|therapeutic index|(?:ant)?agonist|potency|efficacy/i,
    shows: 'S-curves over the logarithm of the dose. Next to the drug alone: its toxic curve, or the same drug with a competitive blocker (moved right) or a noncompetitive one (lowered). Drag the dose',
    inputs: { half: num(10, 0.001, 1e5, ['半数有效量 ED₅₀', 'ED₅₀'], { step: 1, unit: 'mg' }), slope: num(1, 0.5, 4, ['陡不陡', 'steepness'], { step: 0.1, opt: true }), other: { value: 'toxic', pick: ['toxic', 'competitive', 'noncompetitive', 'none'] }, factor: num(20, 1.1, 1000, ['另一条：大几倍或压低几倍', 'the other curve: times'], { step: 1, opt: true, is: 'give it unless other is none', need: ({ other }) => other !== 'none' }), dose: num(10, 0.00001, 1e7, ['剂量', 'dose'], { unit: 'mg', opt: true, unsaid: ({ half }) => Number(half) }) },
    parts: ({ half, other, factor, dose }, z) => {
      const mid = Math.log10(half), move = other === 'toxic' || other === 'competitive' ? Math.log10(factor) : 0, from = Math.floor(mid - 2), to = Math.ceil(mid + 2 + move), f = (x: string, at: string, top = '100'): string => `${top}/(1+10^(slope*(log(${at})-${x})))`, second = other === 'noncompetitive' ? f('x', 'half', '100/factor') : f('x', 'half*factor')
      const name = other === 'toxic' ? z('中毒', 'toxic') : z('加了拮抗药', 'with the blocker')
      return [
        p('axes', 'plane', { x: [from, to], y: [0, 118], xLabel: z('lg 剂量', 'log dose'), yLabel: '%' }), p('curve', 'own', { y: f('x', 'half'), from, to, tone: 'blue', thick: true, text: other === 'toxic' ? z('有效', 'useful') : z('只有药', 'drug alone') }), ...(other === 'none' ? [] : [p('curve', 'second', { y: second, from, to, tone: 'hot', thick: true, text: name })]),
        p('line', 'mid', { x: 'log(half)', y: 0, x2: 'log(half)', y2: 50, tone: 'blue', dash: true }), ...(move ? [p('line', 'mid2', { x: 'log(half*factor)', y: 0, x2: 'log(half*factor)', y2: 50, tone: 'hot', dash: true })] : []), p('line', 'fifty', { x: from, y: 50, x2: move ? 'log(half*factor)' : 'log(half)', y2: 50, tone: 'muted', dash: true }), ...(Math.log10(dose) >= from && Math.log10(dose) <= to ? [p('dot', 'here', { x: 'log(dose)', y: f('log(dose)', 'half'), tone: 'blue', hollow: true })] : []),
        p('read', 'now', { is: f('log(dose)', 'half'), text: z('这个剂量的效应', 'effect at this dose'), unit: '%', ask: true }), ...(other === 'toxic' ? [p('read', 'index', { is: 'factor', text: z('治疗指数', 'therapeutic index') })] : other === 'competitive' ? [p('read', 'need', { is: 'half*factor', text: z('现在的半数有效量', 'ED₅₀ now'), unit: 'mg' })] : other === 'noncompetitive' ? [p('read', 'top', { is: '100/factor', text: z('最多只能到', 'at most'), unit: '%' })] : []),
      ]
    },
  }),
  material<{ r0: number; days: number; immune: number }>({
    name: 'epidemic', title: ['传染病怎么传开：易感、感染、康复', 'An epidemic in three groups'], course: 'medicine',
    cue: /基本(?:再生|传染)数|R[₀0]|群体免疫|SIR|易感(?:者|人群)|传染病.{0,10}(?:模型|传播|曲线)|疫苗接种率|流行曲线|basic reproduction|herd immunity|\bSIR model|susceptible|epidemic (?:curve|model)/i,
    shows: 'the shares still susceptible, ill and recovered day by day. Raise the share immune at the start: the wave gets lower and later, and above 1 − 1/R₀ there is none',
    inputs: { r0: num(3, 0.5, 18, ['一个人传给几个人 R₀', 'R₀'], { step: 0.1 }), days: num(7, 1, 30, ['传染期', 'infectious for'], { step: 1, unit: '天' }), immune: num(0, 0, 99, ['一开始就免疫的', 'immune at the start'], { step: 1, unit: '%' }) },
    parts: ({ r0, days, immune }, z) => {
      const now = r0 * (1 - immune / 100), long = Math.round(Math.min(400, now > 1.05 ? days * (4 + 24 / (now - 1) ** 0.75) : days * 12)), all = spread(r0, days, immune / 100, long), step = Math.max(1, Math.floor(long / 60)), line = (k: 0 | 1 | 2): string[] => through(all.flatMap((one, d) => (d % step ? [] : [[d, one[k] * 100] as const]))), peak = all.reduce((best, one, d) => (one[1] > all[best]![1] ? d : best), 0)
      return [
        p('axes', 'plane', { x: [0, long], y: [0, 112], xLabel: z('天', 'days'), yLabel: '%' }), p('poly', 's', { points: line(0), open: true, tone: 'blue', thick: true }), p('poly', 'i', { points: line(1), open: true, tone: 'hot', thick: true }), p('poly', 'r', { points: line(2), open: true, tone: 'green', thick: true }), p('dot', 'peak', { x: peak, y: neat(all[peak]![1] * 100), tone: 'hot' }),
        ...z('易感|感染|康复或免疫', 'susceptible|ill|recovered or immune').split('|').map((text, i) => p('text', `k${i}`, { x: long * [0.2, 0.42, 0.72][i]!, y: 107, text, tone: ['blue', 'hot', 'green'][i]! })),
        p('read', 'peak', { is: neat(Number((all[peak]![1] * 100).toFixed(1))), text: z('最多同时有多少人病着', 'most ill at once'), unit: '%', ask: true }), p('read', 'wall', { is: neat(Number((Math.max(0, 1 - 1 / r0) * 100).toFixed(1))), text: z('免疫的人超过这么多就传不开', 'no wave above an immune share of'), unit: '%' }),
      ]
    },
  }),
  material<{ group: string[]; other: string[]; names: string[] }>({
    name: 'survival-steps', title: ['生存曲线（Kaplan–Meier）', 'Kaplan–Meier survival curves'], course: 'medicine',
    cue: /生存(?:曲线|分析|率)|中位生存|删失|失访|kaplan|survival (?:curve|analysis|function)|censor|median survival/i,
    shows: 'a staircase that drops only when somebody dies, by one over the number still watched; people lost to follow-up get a small tick and no step. A second group can be added',
    inputs: { group: { value: ['3', '5', '6+', '8', '10', '12+', '15', '18+'], most: 24, is: 'times in order of the lesson, with + for lost to follow-up' }, other: { value: ['0'], opt: true, most: 24, is: 'a second group the same way; leave out for one group' }, names: { value: ['治疗组', '对照组'], en: ['treated', 'control'], most: 2, opt: true, is: 'names of the groups' } }, end: 1,
    check: ({ group, other }) => ([...group, ...other].some((one) => !/^\d+(\.\d+)?\+?$/.test(one.trim())) ? 'write times as numbers, with + when the person was lost to follow-up' : group.every((one) => parseFloat(one) <= 0) ? 'times have to be above 0' : undefined),
    parts: ({ group, other, names }, z) => {
      const two = other.length > 1, sets = two ? [group, other] : [group], wide = neat(Math.max(...sets.flat().map((one) => parseFloat(one))) * 1.1), tone = ['blue', 'hot']
      return [
        p('axes', 'plane', { x: [0, wide], y: [0, 1.15], xLabel: z('时间', 'time'), yLabel: z('还活着的比例', 'share alive') }), p('line', 'half', { x: 0, y: 0.5, x2: wide, y2: 0.5, tone: 'muted', dash: true }), ...sets.flatMap((set, k) => { const { steps, median } = kaplan(set); return [
          p('poly', `s${k}`, { points: stairs(set, wide), open: true, tone: tone[k]!, thick: true }), ...steps.filter(({ lost }) => lost).map(({ t, s }, i) => p('line', `t${k}_${i}`, { x: t, y: neat(s - 0.03), x2: t, y2: neat(s + 0.03), tone: tone[k]! })), ...(median === undefined ? [] : [p('line', `m${k}`, { x: median, y: 0, x2: median, y2: 0.5, tone: tone[k]!, dash: true, show: 1 })]), ...(two ? [p('text', `n${k}`, { x: wide * (0.55 + k * 0.28), y: 1.08, text: names[k] ?? String(k + 1), tone: tone[k]! })] : [])] }),
        ...sets.flatMap((set, k) => { const { median, steps } = kaplan(set), who = two ? z(`${names[k] ?? k + 1}`, `${names[k] ?? k + 1}: `) : ''; return [median === undefined ? p('read', `m${k}r`, { is: neat(Number(steps.at(-1)!.s.toFixed(3))), text: who + z('最后还活着的比例', 'share alive at the end'), show: 1 }) : p('read', `m${k}r`, { is: median, text: who + z('中位生存时间', 'median survival'), show: 1, ...(k ? {} : { ask: true }) })] }),
      ]
    },
  }),
  material<{ left: number }>({
    name: 'narrowed-artery', title: ['血管变窄一点，血流少很多', 'A narrowed artery and its flow'], course: 'medicine',
    cue: /泊肃叶|血管.{0,8}(?:狭窄|变窄|半径|阻力)|(?:冠(?:脉|状动脉)).{0,8}(?:狭窄|堵)|外周阻力|四次方|poiseuille|stenosis|(?:vessel|artery) (?:radius|narrow|resistance)|fourth power/i,
    shows: 'an artery with a narrow place, and the flow against the radius that is left: it goes with the fourth power, so half the radius lets only a sixteenth through. Drag the radius',
    inputs: { left: num(50, 10, 100, ['半径剩下', 'radius left'], { step: 1, unit: '%' }) },
    parts: ({ left }, z) => {
      const r = left / 100, wall = (s: number): string[] => range(25).map((i) => { const x = i / 24 * 6, dip = Math.exp(-(((x - 3) / 0.8) ** 2)); return `${neat(x)},${neat(s * (1 - (1 - r) * dip))}` })
      return [
        p('space', 'tube', { x: [-0.1, 6.1], y: [-1.7, 1.5] }), p('poly', 'up', { points: wall(1), open: true, tone: 'hot', thick: true }), p('poly', 'down', { points: wall(-1), open: true, tone: 'hot', thick: true }), ...[0.5, 0, -0.5].map((y, i) => p('arrow', `f${i}`, { x: 0.2, y, x2: 1.5, y2: y, tone: 'blue' })), p('dim', 'gap', { x: 3, y: '-left/100', x2: 3, y2: 'left/100', text: '{left}%' }), p('dot', 'wall', { x: 3, y: 'left/100', tone: 'ink', hollow: true, move: ['left'] }),
        p('axes', 'plane', { x: [0, 105], y: [0, 115], xLabel: z('半径剩下 %', 'radius left, %'), yLabel: z('血流 %', 'flow, %') }), p('curve', 'flow', { y: '100*(x/100)^4', from: 0, to: 100, tone: 'blue', thick: true, in: 'plane' }), p('dot', 'here', { x: 'left', y: '100*(left/100)^4', tone: 'hot', in: 'plane' }),
        p('read', 'flow', { is: '100*(left/100)^4', text: z('血流剩下', 'flow left'), unit: '%', ask: true }), p('read', 'need', { is: '(100/left)^4', text: z('要保持流量，压力差得是原来的几倍', 'pressure needed for the same flow: times') }),
      ]
    },
  }),
  material<{ treated: number; control: number; total: number; names: string[] }>({
    name: 'trial-counts', title: ['临床试验：相对风险和要治几个人', 'A trial in counts: risk ratio and NNT'], course: 'medicine',
    cue: /相对(?:危险度|风险)|绝对风险|(?:需(?:要)?治疗|要治)(?:的)?(?:人|病例)数|\bNNT\b|\bRR\b.{0,8}(?:值|=|风险)|\bARR\b|比值比|随机对照试验|relative risk|absolute risk|number needed to treat|risk ratio|odds ratio|randomi[sz]ed (?:controlled )?trial/i,
    shows: 'two squares of a hundred people each, those who fell ill coloured: the ratio of the two, the difference, and how many have to be treated to spare one',
    inputs: { treated: num(10, 0, 1e6, ['治疗组发病', 'ill in the treated group'], { step: 1, unit: '人' }), control: num(20, 1, 1e6, ['对照组发病', 'ill in the control group'], { step: 1, unit: '人' }), total: num(100, 2, 1e6, ['每组人数', 'people in each group'], { step: 1, unit: '人' }), names: { value: ['治疗组', '对照组'], en: ['treated', 'control'], most: 2, opt: true, is: 'names of the groups' } }, end: 1,
    check: ({ treated, control, total }) => (treated > total || control > total ? 'more people ill than there are in the group' : undefined),
    parts: ({ treated, control, total, names }, z) => {
      const a = treated / total, b = control / total, grid = (x0: number, share: number, id: string, name: string): Part[] => { const ill = Math.round(share * 100); return [p('text', `${id}n`, { x: x0 + 2.25, y: 5.1, text: name, tone: 'ink' }), ...range(100).map((i) => p('circle', `${id}${i}`, { x: x0 + (i % 10) * 0.5, y: 4.5 - Math.floor(i / 10) * 0.5, r: 0.17, tone: i < ill ? 'hot' : 'muted', fill: true })), p('text', `${id}s`, { x: x0 + 2.25, y: -0.6, text: `{${neat(Number((share * 100).toFixed(2)))}}%`, tone: 'hot' })] }
      return [
        p('space', 'sheet', { x: [-0.4, 10.9], y: [-0.95, 5.5] }), ...grid(0, a, 'a', names[0] ?? 'A'), ...grid(6, b, 'b', names[1] ?? 'B'), p('read', 'rr', { is: neat(Number((a / b).toFixed(3))), text: z('相对风险', 'risk ratio'), show: 1, ask: true }), p('read', 'arr', { is: neat(Number((Math.abs(b - a) * 100).toFixed(2))), text: z('两组相差', 'difference'), unit: z('个百分点', 'points'), show: 1 }),
        ...(Math.abs(a - b) > 1e-9 ? [p('read', 'nnt', { is: Math.ceil(1 / Math.abs(b - a) - 1e-9), text: a < b ? z('治几个人能少一个病人', 'treat this many to spare one') : z('治几个人会多出一个病人', 'treat this many to harm one'), show: 1 })] : []),
      ]
    },
  }),
  material<{ makes: string; sample: string }>({
    name: 'elisa-steps', title: ['酶联免疫（ELISA）：一层层叠上去', 'An ELISA, layer by layer'], course: 'biochemistry',
    cue: /ELISA|酶联免疫|(?:抗原|抗体)检测|双抗(?:体)?夹心|酶标|试纸|enzyme[- ]linked immuno|sandwich assay|immunoassay/i,
    shows: 'a well with the layers put in one after another and washed between: only if the thing looked for is there does the enzyme stay, and only then does the colour come',
    inputs: { makes: { value: 'sandwich', pick: ['sandwich', 'indirect'] }, sample: { value: 'positive', pick: ['positive', 'negative'] } }, end: 4,
    parts: ({ makes, sample }, z) => {
      const has = sample === 'positive', sandwich = makes === 'sandwich', xs = [-1.5, 0, 1.5], Y = (id: string, x: number, y: number, tone: string, show: number, down = false): Part[] => { const s = down ? -1 : 1; return [p('line', `${id}s`, { x, y: y - s * 0.32, x2: x, y2: y, tone, thick: true, show }), p('line', `${id}l`, { x, y, x2: x - 0.25, y2: y + s * 0.3, tone, thick: true, show }), p('line', `${id}r`, { x, y, x2: x + 0.25, y2: y + s * 0.3, tone, thick: true, show })] }
      const says = sandwich ? z('1 底上先铺好抗体|2 加样品：要找的抗原被抓住|3 加带酶的抗体，再洗掉多的|4 加底物看颜色', '1 antibody on the floor|2 add the sample: its antigen is caught|3 add antibody with enzyme, wash|4 add substrate, look at the colour') : z('1 底上先铺好抗原|2 加样品：要找的抗体粘上去|3 加带酶的第二抗体，再洗掉多的|4 加底物看颜色', '1 antigen on the floor|2 add the sample: its antibody sticks|3 add second antibody with enzyme, wash|4 add substrate, look at the colour')
      return [
        p('space', 'sheet', { x: [-3, 3], y: [-0.7, 4.1] }), p('poly', 'well', { points: ['-2.6,3.1', '-2.6,0', '2.6,0', '2.6,3.1'], open: true, tone: 'ink', thick: true }), ...(has ? [p('box', 'colour', { x: 0, y: 1.42, w: 5.1, h: 2.75, square: true, fill: true, tone: 'hot', show: 4 })] : []), ...says.split('|').map((text, i) => p('text', `say${i}`, { x: 0, y: 3.6, text, tone: 'ink', show: i + 1, ...(i < 3 ? { hide: i + 2 } : {}) })),
        ...xs.flatMap((x, i) => [...(sandwich ? Y(`a${i}`, x, 0.37, 'blue', 1) : [p('circle', `a${i}`, { x, y: 0.22, r: 0.17, tone: 'violet', fill: true, show: 1 })]), ...(has ? [...(sandwich ? [p('circle', `b${i}`, { x, y: 0.83, r: 0.17, tone: 'violet', fill: true, show: 2 })] : Y(`b${i}`, x, 0.73, 'blue', 2, true)), ...Y(`c${i}`, x, sandwich ? 1.35 : 1.5, 'green', 3, true), p('circle', `e${i}`, { x, y: sandwich ? 1.85 : 2, r: 0.16, tone: 'hot', fill: true, show: 3 })] : [])]),
        p('text', 'nLay', { x: 0, y: -0.35, text: sandwich ? z('蓝、绿：抗体　紫：抗原　橙：酶', 'blue, green: antibody; violet: antigen; orange: enzyme') : z('紫：抗原　蓝：样品里的抗体　绿＋橙：带酶抗体', 'violet: antigen; blue: antibody; green + orange: enzyme'), tone: 'muted' }),
        p('read', 'colour', { is: has ? 1 : 0, text: z('颜色', 'colour'), options: z('不变，阴性|变色，阳性', 'stays clear: negative|appears: positive').split('|'), show: 4, ask: true }),
      ]
    },
  }),
]
