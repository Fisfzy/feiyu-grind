/** 细胞、代谢和生态：分裂时数目怎么变、物质过膜、光合速率、光暗反应、能量传递、食物网、代谢路线、脂肪酸氧化、肽链。 */
import { neat, num, p, range, wordWide } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

/** 每个时期：名字、染色体、染色单体、DNA，都按 n 的几倍。 */
const MITOSIS = [['间期前', 'G1', 2, 0, 2], ['复制后', 'G2', 2, 4, 4], ['前期', 'prophase', 2, 4, 4], ['中期', 'metaphase', 2, 4, 4], ['后期', 'anaphase', 4, 0, 4], ['末期后', 'after', 2, 0, 2]] as const
const MEIOSIS = [['间期前', 'G1', 2, 0, 2], ['复制后', 'G2', 2, 4, 4], ['减Ⅰ前', 'proph. I', 2, 4, 4], ['减Ⅰ后', 'anaph. I', 2, 4, 4], ['减Ⅱ前', 'proph. II', 1, 2, 2], ['减Ⅱ后', 'anaph. II', 2, 0, 2], ['配子', 'gamete', 1, 0, 1]] as const
const SHIFTS: Readonly<Record<string, readonly [string, string, readonly [number, number, number, number]]>> = {
  'light off': ['突然停止光照', 'light suddenly off', [-1, 1, -1, -1]], 'light up': ['突然加强光照', 'light suddenly stronger', [1, -1, 1, 1]], 'CO2 down': ['CO₂ 突然减少', 'CO₂ suddenly less', [1, -1, 1, -1]], 'CO2 up': ['CO₂ 突然增多', 'CO₂ suddenly more', [-1, 1, -1, 1]],
}
/** 脂肪酸、酮体前的活化、每圈的产物，换成 ATP：NADH 2.5，FADH₂ 1.5，乙酰 CoA 10。 */
const ACID = { polar: 'blue', nonpolar: 'muted', plus: 'hot', minus: 'violet' } as const
const SIDE: Readonly<Record<string, keyof typeof ACID>> = { G: 'nonpolar', A: 'nonpolar', V: 'nonpolar', L: 'nonpolar', I: 'nonpolar', P: 'nonpolar', F: 'nonpolar', W: 'nonpolar', M: 'nonpolar', S: 'polar', T: 'polar', C: 'polar', Y: 'polar', N: 'polar', Q: 'polar', D: 'minus', E: 'minus', K: 'plus', R: 'plus', H: 'plus' }
const THREE: Readonly<Record<string, string>> = { G: 'Gly', A: 'Ala', V: 'Val', L: 'Leu', I: 'Ile', P: 'Pro', F: 'Phe', W: 'Trp', M: 'Met', S: 'Ser', T: 'Thr', C: 'Cys', Y: 'Tyr', N: 'Asn', Q: 'Gln', D: 'Asp', E: 'Glu', K: 'Lys', R: 'Arg', H: 'His' }

/** 把食物网摆开：先随便摆，再一个个换位置，直到箭头不从别的格子上穿过去、少交叉。 */
export function placeWeb(rows: readonly (readonly string[])[], eats: readonly (readonly [string, string])[], pitch: number): Map<string, number> {
  const wide = Math.max(3, ...rows.map((row) => row.length)), slots = range(wide * 2 - 1).map((i) => (i - wide + 1) * pitch / 2), spot = new Map<string, number>(), level = new Map(rows.flatMap((row, k) => row.map((one) => [one, k] as const)))
  for (const row of rows) row.forEach((one, i) => spot.set(one, slots[wide - row.length + i * 2]!))
  const cost = (): number => {
    let sum = 0
    const lines = eats.map(([a, b]) => [spot.get(a)!, level.get(a)!, spot.get(b)!, level.get(b)!, a, b] as const)
    for (const [x1, y1, x2, y2, a, b] of lines) { sum += Math.abs(x2 - x1) * 0.12; for (const [one, x] of spot) { const y = level.get(one)!; if (one !== a && one !== b && y > y1 && y < y2 && Math.abs(x1 + (x2 - x1) * (y - y1) / (y2 - y1) - x) < pitch * 0.47) sum += 10 } }
    for (const [i, one] of lines.entries()) for (const two of lines.slice(i + 1)) { const low = Math.max(one[1], two[1]), high = Math.min(one[3], two[3]); if (low >= high) continue; const at = (l: typeof one, y: number): number => l[0] + (l[2] - l[0]) * (y - l[1]) / (l[3] - l[1]), d1 = at(one, low) - at(two, low), d2 = at(one, high) - at(two, high); if (d1 * d2 < -1e-9) sum += 3 }
    return sum + [...spot.values()].reduce((s, x) => s + Math.abs(x) * 0.05, 0)
  }
  let best = cost()
  for (let round = 0; round < 6; round++) for (const row of rows) for (const one of row) for (const x of slots) {
    const was = spot.get(one)!, other = row.find((two) => two !== one && Math.abs(spot.get(two)! - x) < pitch * 0.9), theirs = other === undefined ? 0 : spot.get(other)!
    if (x === was) continue
    spot.set(one, x); if (other) spot.set(other, was)
    const fine = row.every((a, i) => row.slice(i + 1).every((b) => Math.abs(spot.get(a)! - spot.get(b)!) > pitch * 0.9)), now = fine ? cost() : Infinity
    if (now < best - 1e-9) best = now; else { spot.set(one, was); if (other) spot.set(other, theirs) }
  }
  return spot
}

/** 食物网：`草>兔` 的箭头，从吃的最底下排起。 */
export function webOf(links: readonly string[]): { names: string[]; eats: readonly (readonly [string, string])[]; level: Map<string, number>; chains: string[][] } | string {
  const eats = links.map((one) => one.split(/>|→|->/).map((v) => v.replace(/-$/, '').trim()) as [string, string])
  if (eats.some((one) => one.length !== 2 || !one[0] || !one[1])) return 'write every link as "grass>rabbit": who is eaten > who eats'
  const names = [...new Set(eats.flat())], level = new Map<string, number>(), chains: string[][] = [], low = names.filter((one) => !eats.some(([, b]) => b === one))
  const walk = (path: string[]): boolean => { const at = path.at(-1)!; level.set(at, Math.max(level.get(at) ?? 0, path.length - 1)); const next = eats.filter(([a]) => a === at).map(([, b]) => b); if (!next.length) chains.push(path); return next.every((one) => !path.includes(one) && chains.length < 200 && walk([...path, one])) }
  return !low.length || !low.every((one) => walk([one])) ? 'the links run in a circle' : { names, eats, level, chains }
}

export const CELL: readonly Material[] = [
  material<{ way: string; pairs: number; stage: number }>({
    name: 'division-numbers', title: ['分裂时染色体和 DNA 的数目', 'Chromosome and DNA numbers in cell division'], course: 'cells and genetics',
    cue: /(?:染色体|DNA|染色单体).{0,12}(?:数目|数量|变化曲线|含量)|(?:有丝|减数)分裂.{0,16}(?:数目|数量|曲线|加倍|减半)|(?:chromosome|chromatid|DNA) (?:number|count|content)|(?:mitosis|meiosis).{0,24}(?:number|halv|doubl)/i,
    shows: 'step lines for chromosomes and for DNA over the stages: DNA doubles when it is copied, chromosomes double when the centromeres split. Drag along the stages',
    inputs: { way: { value: 'meiosis', pick: ['mitosis', 'meiosis'] }, pairs: num(4, 2, 60, ['体细胞染色体数 2n', 'chromosomes 2n'], { step: 2 }), stage: num(1, 0, 6, ['看第几个时期', 'stage'], { step: 1, opt: true }) },
    check: ({ pairs }) => (pairs % 2 ? '2n has to be even' : undefined),
    parts: ({ way, pairs, stage }, z) => {
      const list = way === 'mitosis' ? MITOSIS : MEIOSIS, n = pairs / 2, now = Math.min(list.length - 1, Math.round(stage)), steps = (k: 2 | 4, lift: number): string[] => list.flatMap((one, i) => [`${i - 0.5},${neat(one[k] * n + lift * n)}`, `${i + 0.5},${neat(one[k] * n + lift * n)}`])
      return [
        p('axes', 'plane', { x: [-0.5, list.length - 0.5], y: [-n * 0.95, n * 5.2], xLabel: '', yLabel: '', bare: 'x' }), ...[1, 2, 4].map((k) => p('line', `g${k}`, { x: -0.5, y: k * n, x2: list.length - 0.5, y2: k * n, tone: 'muted', thin: true, dash: true })), ...[1, 2, 4].map((k) => p('text', `t${k}`, { x: -0.42, y: k * n, side: 'above', text: `{${k * n}}`, tone: 'muted' })),
        p('poly', 'dna', { points: steps(4, 0.06), open: true, tone: 'blue', thick: true }), p('poly', 'chromosomes', { points: steps(2, -0.06), open: true, tone: 'hot', thick: true }), ...list.map((one, i) => p('text', `s${i}`, { x: i, y: i % 2 ? -n * 0.68 : -n * 0.3, text: z(one[0], one[1]), tone: i === now ? 'ink' : 'muted' })),
        p('text', 'nDna', { x: list.length / 2 - 1.6, y: n * 4.75, text: 'DNA', tone: 'blue' }), p('text', 'nChr', { x: list.length / 2 + 0.9, y: n * 4.75, text: z('染色体', 'chromosomes'), tone: 'hot' }), p('line', 'now', { x: 'stage', y: 0, x2: 'stage', y2: neat(n * 4.4), tone: 'ink', dash: true }), p('dot', 'here', { x: 'stage', y: 0, tone: 'ink', hollow: true, move: ['stage'] }),
        p('read', 'c', { is: list[now]![2] * n, text: z('染色体', 'chromosomes'), ask: true }), p('read', 'd', { is: list[now]![4] * n, text: 'DNA' }), p('read', 't', { is: list[now]![3] * n, text: z('染色单体', 'chromatids') }),
      ]
    },
  }),
  material<{ way: string; what: string; outside: number; inside: number }>({
    name: 'through-membrane', title: ['物质怎么穿过细胞膜', 'Ways through a cell membrane'], course: 'cells and genetics',
    cue: /(?:自由|协助|易化|简单)扩散|主动(?:运输|转运)|被动(?:运输|转运)|跨膜(?:运输|转运)|载体蛋白|通道蛋白|钠钾泵|(?:simple|facilitated) diffusion|active transport|passive transport|carrier protein|ion channel|membrane transport/i,
    shows: 'the membrane with more particles on one side. Diffusion and channels only go down that slope; a pump goes up it and pays with ATP',
    inputs: { way: { value: 'pump', pick: ['diffusion', 'channel', 'pump'] }, what: { value: 'K⁺', is: 'the substance' }, outside: num(3, 0, 12, ['膜外几份', 'outside'], { step: 1 }), inside: num(9, 0, 12, ['膜内几份', 'inside'], { step: 1 }) }, end: 1,
    check: ({ outside, inside }) => (outside === inside ? 'make the two sides different, so that there is a slope' : undefined),
    parts: ({ way, what, outside, inside }, z) => {
      const pump = way === 'pump', down = outside > inside ? -1 : 1, go = pump ? -down : down, dots = (n: number, s: number): Part[] => range(Math.round(n)).map((i) => p('circle', `d${s > 0 ? 'o' : 'i'}${i}`, { x: -3.5 + (i % 6) * 1.4 + (Math.floor(i / 6) % 2) * 0.35 + (i % 6 > 2 ? 0.35 : -0.35), y: s * (1.55 + Math.floor(i / 6) * 0.55), r: 0.13, fill: true, tone: 'hot' }))
      const lipid = range(21).map((i) => -4 + i * 0.4).filter((x) => way === 'diffusion' || Math.abs(x) > 0.55)
      return [
        p('space', 'sheet', { x: [-5.9, 4.4], y: [-2.7, 2.7] }), ...lipid.flatMap((x, i) => [1, -1].map((s) => p('circle', `h${i}_${s > 0 ? 1 : 0}`, { x: neat(x), y: s * 0.52, r: 0.15, tone: 'muted', fill: true }))), ...lipid.map((x, i) => p('line', `t${i}`, { x: neat(x), y: 0.36, x2: neat(x), y2: -0.36, tone: 'muted', thin: true })),
        ...(way === 'diffusion' ? [] : [p('box', 'left', { x: -0.38, y: 0, w: 0.34, h: 1.5, tone: 'green', fill: true }), p('box', 'right', { x: 0.38, y: 0, w: 0.34, h: 1.5, tone: 'green', fill: true }), p('text', 'protein', { x: 0.75, y: 0, side: 'right', text: pump ? z('泵（载体蛋白）', 'pump (carrier)') : z('通道或载体', 'channel or carrier'), tone: 'green' })]),
        ...dots(outside, 1), ...dots(inside, -1), p('text', 'out', { x: -5.8, y: 1.6, side: 'right', text: z('膜外', 'outside'), tone: 'ink' }), p('text', 'in', { x: -5.8, y: -1.6, side: 'right', text: z('膜内', 'inside'), tone: 'ink' }),
        p('arrow', 'go', { x: 0, y: -go * 1.25, x2: 0, y2: go * 1.25, tone: 'blue', thick: true, show: 1 }), p('text', 'what', { x: 0, y: -go * 1.5, text: what, tone: 'blue', show: 1 }), ...(pump ? [p('text', 'atp', { x: 0.75, y: -0.95, side: 'right', text: 'ATP → ADP', tone: 'violet', show: 1 })] : []),
        p('read', 'way', { is: pump ? 1 : 0, text: z('方向', 'direction'), options: z('从多到少|从少到多', 'from more to less|from less to more').split('|'), show: 1, ask: true }), p('read', 'pay', { is: pump ? 1 : 0, text: z('耗能', 'energy'), options: z('不耗能|要耗能', 'costs none|costs energy').split('|'), show: 1 }), p('read', 'help', { is: way === 'diffusion' ? 0 : 1, text: z('膜蛋白', 'protein'), options: z('不需要|需要', 'not needed|needed').split('|'), show: 1 }),
      ]
    },
  }),
  material<{ most: number; half: number; rest: number; light: number }>({
    name: 'light-response', title: ['光照强度和净光合速率', 'Light and net photosynthesis'], course: 'cells and genetics',
    cue: /光补偿点|光饱和点|净光合|总光合|光合(?:作用)?(?:速率|强度).{0,14}(?:光照|呼吸|曲线)|light (?:compensation|saturation|response)|(?:net|gross) photosynthe|photosynthe\w+ rate/i,
    shows: 'net rate against light: below zero in the dark by the respiration, zero at the compensation point, flat where light is no longer what holds it back. Drag the point',
    inputs: { most: num(20, 1, 200, ['最大总光合', 'largest gross rate'], { step: 1 }), half: num(8, 0.5, 100, ['光饱和点', 'saturating light'], { step: 0.5, unit: 'klx' }), rest: num(4, 0.1, 100, ['呼吸速率', 'respiration'], { step: 0.5 }), light: num(3, 0, 200, ['光照强度', 'light'], { step: 0.5, unit: 'klx' }) },
    check: ({ most, rest }) => (rest >= most ? 'respiration has to be below the largest gross rate, or the plant never gains' : undefined),
    parts: ({ most, half, rest, light }, z) => {
      const wide = Math.max(half * 1.9, light * 1.15), f = (x: string): string => `if(${x}<half,most*(1-(1-${x}/half)^2),most)`, zero = neat(half * (1 - Math.sqrt(1 - rest / most)))
      return [
        p('axes', 'plane', { x: [0, neat(wide)], y: [neat(-rest * 1.5), neat((most - rest) * 1.3)], xLabel: 'klx', yLabel: z('CO₂ 吸收速率', 'CO₂ taken up') }), p('curve', 'net', { y: f('x') + '-rest', from: 0, to: neat(wide), tone: 'green', thick: true }), p('dot', 'dark', { x: 0, y: '-rest', tone: 'hot', text: z('只有呼吸', 'respiration only'), side: 'right' }),
        p('dot', 'zero', { x: zero, y: 0, tone: 'blue', text: z('光补偿点', 'compensation') }), p('line', 'full', { x: 'half', y: 0, x2: 'half', y2: 'most-rest', tone: 'muted', dash: true }), p('text', 'nFull', { x: 'half', y: 'most-rest', side: 'above', text: z('光饱和点', 'saturation'), tone: 'ink' }), p('dot', 'here', { x: 'light', y: f('light') + '-rest', tone: 'hot', hollow: true, move: ['light'] }),
        p('read', 'net', { is: f('light') + '-rest', text: z('净光合', 'net rate'), ask: true }), p('read', 'all', { is: f('light'), text: z('总光合', 'gross rate') }), p('read', 'zeroAt', { is: zero, text: z('光补偿点', 'compensation point'), unit: 'klx' }),
      ]
    },
  }),
  material<{ change: string }>({
    name: 'light-dark-shift', title: ['光反应和暗反应：条件一变谁多谁少', 'Light and dark reactions after a change'], course: 'cells and genetics',
    cue: /光反应|暗反应|碳反应|卡尔文|C\s*[₃3].{0,8}C\s*[₅5]|calvin|light[- ](?:dependent|independent)|dark reactions?|RuBP|\bG3P\b/i,
    shows: 'the light reactions hand ATP and [H] to the cycle that turns C₃ into sugar and C₅. After a sudden change, arrows show which of them pile up and which run short',
    inputs: { change: { value: 'light off', pick: Object.keys(SHIFTS) } }, end: 1,
    parts: ({ change }, z) => {
      const [cn, en, [atp, c3, c5, sugar]] = SHIFTS[change]!, mark = (id: string, x: number, y: number, way: number): Part => p('text', id, { x, y, text: way > 0 ? '↑' : '↓', tone: way > 0 ? 'hot' : 'blue', big: true, show: 1 })
      return [
        p('space', 'sheet', { x: [-4.9, 4.9], y: [-2.5, 2.5] }), p('box', 'lightBox', { x: -3, y: 0, w: 2.3, h: 2.4, tone: 'green', fill: true }), p('text', 'nLight', { x: -3, y: 0.45, text: z('光反应', 'light\nreactions'), tone: 'green' }), p('text', 'water', { x: -3, y: -0.5, text: 'H₂O → O₂', tone: 'ink' }), p('arrow', 'sun', { x: -4.4, y: 2.2, x2: -3.4, y2: 1.3, text: z('光', 'light'), tone: 'hot' }),
        p('arrow', 'give', { x: -1.75, y: 0.55, x2: 0.15, y2: 0.55, text: 'ATP, [H]', tone: 'hot', thick: true }), p('arrow', 'back', { x: 0.15, y: -0.55, x2: -1.75, y2: -0.55, text: 'ADP', tone: 'muted' }),
        p('box', 'C3', { x: 2, y: 1.5, w: 1, h: 0.62, text: 'C₃', tone: 'ink' }), p('box', 'C5', { x: 2, y: -1.5, w: 1, h: 0.62, text: 'C₅', tone: 'ink' }), p('arrow', 'fix', { x: 2.5, y: -1.3, x2: 2.5, y2: 1.3, bend: -0.5, tone: 'ink' }), p('arrow', 'use', { x: 1.5, y: 1.3, x2: 1.5, y2: -1.3, bend: -0.5, tone: 'ink' }), p('text', 'dark', { x: 2, y: 0, text: z('暗反应', 'dark'), tone: 'ink' }),
        p('arrow', 'co2', { x: 4.7, y: -0.9, x2: 3.35, y2: -0.5, text: 'CO₂', tone: 'ink' }), p('arrow', 'sugar', { x: 0.75, y: -0.95, x2: 0.1, y2: -2, tone: 'ink' }), p('text', 'nSugar', { x: -0.05, y: -2.2, text: '(CH₂O)', tone: 'ink' }), p('text', 'say', { x: -2.6, y: -2.2, text: z(cn, en), tone: 'hot' }),
        mark('mAtp', 0.02, 1, atp), mark('m3', 2.8, 1.55, c3), mark('m5', 2.8, -1.55, c5), mark('mS', 0.8, -2.2, sugar), p('read', 'c3', { is: c3 > 0 ? 1 : 0, text: z('短时间里 C₃', 'soon after, C₃'), options: z('变少|变多', 'drops|rises').split('|'), show: 1, ask: true }), p('read', 'c5', { is: c5 > 0 ? 1 : 0, text: 'C₅', options: z('变少|变多', 'drops|rises').split('|'), show: 1 }),
      ]
    },
  }),
  material<{ names: string[]; energy: number; pass: number[] }>({
    name: 'food-pyramid', title: ['能量沿食物链逐级递减', 'Energy along a food chain'], course: 'cells and genetics',
    cue: /能量(?:流动|传递|金字塔)|营养级|传递效率|生态金字塔|trophic level|energy (?:flow|pyramid|transfer)|ecological pyramid|10 ?% rule/i,
    shows: 'one bar per level of the food chain: only a tenth to a fifth of the energy reaches the next one, so the bars shrink fast',
    inputs: { names: { value: ['草', '兔', '狐'], en: ['grass', 'rabbit', 'fox'], most: 5, is: 'the chain from plants upwards' }, energy: num(10000, 1, 1e12, ['第一级的能量', 'energy of the first'], { step: 100, unit: 'kJ' }), pass: { value: [20], most: 4, is: 'percent passed on at each step; one number for all' } }, end: ({ names }) => Math.max(1, names.length - 1),
    check: ({ names, pass }) => (names.length < 2 ? 'give at least two levels' : pass.some((v) => v <= 0 || v >= 100) ? 'percent has to be between 0 and 100' : undefined),
    parts: ({ names, energy, pass }, z) => {
      const held = names.reduce<number[]>((out, _, i) => (i ? [...out, out[i - 1]! * (pass[i - 1] ?? pass.at(-1)!) / 100] : [energy]), []), last = names.length - 1, wide = (v: number): number => neat(Math.max(0.05, 6 * v / energy))
      return [
        p('space', 'sheet', { x: [-4.6, 5.4], y: [-0.6, names.length * 1 + 0.1] }), ...names.flatMap((name, i) => [p('box', `b${i}`, { x: 0, y: i, w: wide(held[i]!), h: 0.78, square: true, fill: true, tone: ['green', 'blue', 'hot', 'violet', 'ink'][i]!, show: i }), p('text', `n${i}`, { x: -3.2, y: i, side: 'left', text: name, tone: 'ink', show: i }), p('text', `e${i}`, { x: 3.2, y: i, side: 'right', text: `{${neat(held[i]!)}} kJ`, tone: 'ink', show: i }), ...(i ? [p('text', `p${i}`, { x: 4, y: i - 0.5, text: `×${pass[i - 1] ?? pass.at(-1)!}%`, tone: 'muted', show: i })] : [])]),
        p('read', 'top', { is: neat(held[last]!), text: z(`${names[last]!}得到`, `${names[last]!} gets`), unit: 'kJ', show: last, ask: true }), p('read', 'share', { is: neat(held[last]! / energy * 100), text: z('占第一级的', 'of the first level'), unit: '%', show: last }),
      ]
    },
  }),
  material<{ links: string[]; gone: string }>({
    name: 'food-web', title: ['食物网里有几条食物链', 'Chains in a food web'], course: 'cells and genetics',
    cue: /食物网|食物链|(?:初级|次级)消费者|捕食(?:者|关系).{0,10}(?:网|链|减少|消失)|food (?:web|chain)|(?:primary|secondary) consumer/i,
    shows: 'arrows from what is eaten to what eats it, plants at the bottom. All chains are counted; take one species out and the ones left without food are marked',
    inputs: { links: { value: ['草>兔', '草>鼠', '草>虫', '虫>鸟', '鼠>蛇', '兔>鹰', '鸟>蛇', '蛇>鹰'], en: ['grass>rabbit', 'grass>mouse', 'grass>insect', 'insect>bird', 'mouse>snake', 'rabbit>hawk', 'bird>snake', 'snake>hawk'], most: 24, is: 'who is eaten > who eats' }, gone: { value: '', opt: true, is: 'a species that dies out' } }, end: 1,
    check: ({ links, gone }) => { const made = webOf(links); return typeof made === 'string' ? made : gone && !made.names.includes(gone) ? `${gone} is not in the links` : undefined },
    parts: ({ links, gone }, z) => {
      const { names, eats, level, chains } = webOf(links) as Exclude<ReturnType<typeof webOf>, string>, top = Math.max(...level.values()), rows = range(top + 1).map((k) => names.filter((one) => level.get(one) === k)), w = Math.max(1.05, wordWide(names) + 0.35), spot = placeWeb(rows, eats, w + 0.55), x = (one: string): number => spot.get(one)!, edge = [...spot.values()], id = (one: string): string => `s${names.indexOf(one)}`
      const lost = new Set(gone ? [gone] : []); if (gone) for (let more = true; more;) { more = false; for (const one of names) if (!lost.has(one) && level.get(one)! > 0 && eats.filter(([, b]) => b === one).every(([a]) => lost.has(a))) { lost.add(one); more = true } }
      const most = Math.max(...chains.map((one) => one.length))
      return [
        p('space', 'sheet', { x: [Math.min(...edge) - w / 2 - 0.3, Math.max(...edge) + w / 2 + 0.3], y: [-0.55, top * 1.5 + 0.55] }), ...names.map((one) => p('box', id(one), { x: neat(x(one)), y: level.get(one)! * 1.5, w, h: 0.66, text: one, tone: lost.has(one) ? 'muted' : level.get(one) ? 'blue' : 'green', dash: lost.has(one) })), ...eats.map(([a, b], i) => p('arrow', `e${i}`, { from: id(a), to: id(b), tone: lost.has(a) || lost.has(b) ? 'muted' : 'ink', dash: lost.has(a) || lost.has(b) })),
        p('read', 'chains', { is: chains.length, text: z('一共几条食物链', 'food chains'), show: 1, ask: true }), p('read', 'longest', { is: most, text: z('最长的有几个营养级', 'levels in the longest'), show: 1 }), ...(gone ? [p('read', 'lost', { is: lost.size - 1, text: z(`${gone}没了，跟着断粮的`, `left without food when ${gone} is gone`), show: 1 })] : []),
      ]
    },
  }),
  material<{ items: string[]; by: string[]; takes: string[]; gives: string[]; shape: string }>({
    name: 'pathway', title: ['代谢路线：一步步变成什么', 'A pathway step by step'], course: 'biochemistry',
    cue: /(?:代谢|信号|合成|分泌).{0,4}(?:途径|通路|路线|过程)|(?:尿素|鸟氨酸|柠檬酸|甲硫氨酸)循环|糖异生|糖原(?:分解|合成)|磷酸戊糖|分泌蛋白|级联|(?:metabolic|signal(?:ling)?|biosynthetic|secretory) pathway|(?:urea|citric acid) cycle|gluconeogenesis|cascade/i,
    shows: 'any chain or ring of compounds or stations in order, one more at each step, with the enzyme on the arrow and what goes in or comes out at the side',
    inputs: { items: { value: ['葡萄糖', '6-磷酸葡萄糖', '6-磷酸果糖', '1,6-二磷酸果糖'], en: ['glucose', 'glucose-6-P', 'fructose-6-P', 'fructose-1,6-bisP'], most: 10, is: 'the compounds in order' }, by: { value: ['己糖激酶', '异构酶', '磷酸果糖激酶'], en: ['hexokinase', 'isomerase', 'PFK'], most: 10, opt: true, unsaid: [''], is: 'the enzyme of each step, "" for none' }, takes: { value: ['ATP', '', 'ATP'], most: 10, opt: true, unsaid: [''], is: 'what goes in at each step' }, gives: { value: ['ADP', '', 'ADP'], most: 10, opt: true, unsaid: [''], is: 'what comes out at each step' }, shape: { value: 'line', pick: ['line', 'ring'], opt: true } },
    end: ({ items, shape }) => items.length - (shape === 'ring' ? 0 : 1),
    check: ({ items, shape }) => (items.length < (shape === 'ring' ? 3 : 2) ? 'give more compounds' : undefined),
    parts: ({ items, by, takes, gives, shape }, z) => {
      const ring = shape === 'ring', n = items.length, steps = ring ? n : n - 1, w = Math.max(1.5, wordWide(items) + 0.4), cell = (i: number): readonly [number, number] => (ring ? [Math.cos(Math.PI / 2 - i * 2 * Math.PI / n) * Math.max(2.5, w * 1.2, n * 0.5) * 1.15, Math.sin(Math.PI / 2 - i * 2 * Math.PI / n) * Math.max(2, n * 0.42)] : [0, -i * 1.5]), pts = range(n).map(cell), xs = pts.map(([x]) => x), ys = pts.map(([, y]) => y), words = (list: readonly string[]): number => (list.some(Boolean) ? wordWide(list) : 0), room = ring ? w / 2 + 0.2 : Math.max(w / 2, words(by) + 0.4, Math.max(words(takes), words(gives)) + 0.9) + 0.2
      const count = (list: readonly string[], what: RegExp): number => list.filter((one) => what.test(one)).length, spent = count(takes, /ATP/) - count(gives, /ATP/)
      return [
        p('space', 'sheet', { x: [Math.min(...xs) - room, Math.max(...xs) + room], y: [Math.min(...ys) - 0.5, Math.max(...ys) + 0.5] }), ...items.map((text, i) => p('box', `b${i}`, { x: neat(pts[i]![0]), y: neat(pts[i]![1]), w, h: 0.66, text, tone: i === 0 ? 'blue' : 'ink', fill: i === 0, show: i })),
        ...range(steps).flatMap((i): Part[] => { const to = (i + 1) % n, [x1, y1] = pts[i]!, [x2, y2] = pts[to]!, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, when = { show: i + 1 }, L = Math.hypot(mx, my) || 1; return [
          p('arrow', `a${i}`, { from: `b${i}`, to: `b${to}`, tone: 'hot', ...when }), ...(by[i] ? [ring ? p('text', `e${i}`, { x: neat(mx - mx / L * 0.75), y: neat(my - my / L * 0.55), text: by[i], tone: 'green', ...when }) : p('text', `e${i}`, { x: -0.2, y: my, side: 'left', text: by[i], tone: 'green', ...when })] : []),
          ...(takes[i] || gives[i] ? (ring ? [p('text', `s${i}`, { x: neat(mx + mx / L * 0.7), y: neat(my + my / L * 0.5), text: [takes[i] ? '+' + takes[i] : '', gives[i] ? '−' + gives[i] : ''].filter(Boolean).join(' '), tone: 'violet', ...when })] : [p('text', `s${i}`, { x: 0.2, y: my, side: 'right', text: [takes[i] ? '+ ' + takes[i] : '', gives[i] ? '→ ' + gives[i] : ''].filter(Boolean).join(' '), tone: 'violet', ...when })]) : [])] }),
        p('read', 'steps', { is: steps, text: z('一共几步', 'steps in all'), show: steps, ask: true }), ...(spent ? [p('read', 'atp', { is: Math.abs(spent), text: spent > 0 ? z('花掉 ATP', 'ATP spent') : z('得到 ATP', 'ATP gained'), show: steps })] : []),
      ]
    },
  }),
  material<{ carbons: number }>({
    name: 'fatty-acid-rounds', title: ['脂肪酸 β 氧化：每圈剪下两个碳', 'β-oxidation, two carbons at a time'], course: 'biochemistry',
    cue: /β[-\s]?氧化|脂肪酸.{0,12}(?:氧化|分解|ATP)|软脂酸|棕榈酸|硬脂酸|beta[- ]?oxidation|β-oxidation|palmit(?:ic|ate|oyl)|fatty acid (?:oxidation|breakdown)/i,
    shows: 'the chain with one acetyl-CoA cut off in each round, then the ATP account: rounds, acetyl-CoA, and the 2 that were spent to start',
    inputs: { carbons: num(16, 4, 24, ['几个碳', 'carbons'], { step: 2 }) }, end: 2,
    check: ({ carbons }) => (carbons % 2 ? 'this account is for an even number of carbons' : undefined),
    parts: ({ carbons }, z) => {
      const two = carbons / 2, turns = two - 1, x = (i: number): number => i * 0.42 + Math.floor(i / 2) * 0.16, long = x(carbons - 1), zig = (i: number): number => (i % 2 ? 0.22 : -0.22), row = [z(`${turns} 圈 × 4`, `${turns} rounds × 4`), z(`${two} 个乙酰 CoA × 10`, `${two} acetyl-CoA × 10`), z('活化花掉', 'spent to start')], sums = [turns * 4, two * 10, -2], mid = long / 2, half = Math.max(long / 2 + 0.3, 2.7)
      return [
        p('space', 'sheet', { x: [mid - half, mid + half], y: [-3.2, 1.2] }), p('poly', 'chain', { points: range(carbons).map((i) => `${neat(x(i))},${zig(i)}`), open: true, tone: 'ink' }), ...range(carbons).map((i) => p('dot', `c${i}`, { x: neat(x(i)), y: zig(i), tone: Math.floor(i / 2) % 2 ? 'blue' : 'hot' })),
        ...range(turns).map((k) => p('line', `cut${k}`, { x: neat((x(k * 2 + 1) + x(k * 2 + 2)) / 2), y: -0.6, x2: neat((x(k * 2 + 1) + x(k * 2 + 2)) / 2), y2: 0.6, tone: 'violet', dash: true, show: 1 })), p('text', 'say', { x: mid, y: 0.95, text: z(`剪 ${turns} 刀，得 ${two} 段`, `${turns} cuts, ${two} pieces`), tone: 'violet', show: 1 }),
        ...row.flatMap((text, i) => [p('text', `r${i}`, { x: mid - 0.1, y: -1.2 - i * 0.58, side: 'left', text, tone: 'ink', show: 2 }), p('text', `s${i}`, { x: mid + 0.5, y: -1.2 - i * 0.58, side: 'right', text: `{${sums[i]!}}`, tone: i < 2 ? 'green' : 'hot', show: 2 })]),
        p('read', 'turns', { is: turns, text: z('几圈', 'rounds'), show: 1, ask: true }), p('read', 'atp', { is: sums.reduce((a, b) => a + b, 0), text: z('净得 ATP', 'net ATP'), show: 2 }),
      ]
    },
  }),
  material<{ chain: string }>({
    name: 'peptide-chain', title: ['肽链：从 N 端读到 C 端', 'A peptide from N to C'], course: 'biochemistry',
    cue: /(?:多|二|三|寡)肽|肽链|氨基酸序列|一级结构|[NC]\s*(?:端|末端)|氨基酸残基|peptide (?:chain|sequence)|amino acid sequence|primary structure|[NC][- ]termin/i,
    shows: 'the residues in order with their kind of side chain, the peptide bonds between them, and the charge near pH 7 counted from both ends and the charged side chains',
    inputs: { chain: { value: 'GAKEF', is: 'one-letter codes, 2 to 10' } }, end: 1,
    check: ({ chain }) => (/^[ACDEFGHIKLMNPQRSTVWY]{2,10}$/i.test(chain) ? undefined : 'write 2 to 10 one-letter amino acid codes'),
    parts: ({ chain }, z) => {
      const all = [...chain.toUpperCase()], n = all.length, x = (i: number): number => i * 1.25, charge = all.filter((c) => 'KR'.includes(c)).length - all.filter((c) => 'DE'.includes(c)).length, kinds = [...new Set(all.map((c) => SIDE[c]!))], name = { polar: z('极性', 'polar'), nonpolar: z('非极性', 'nonpolar'), plus: z('带正电', 'positive'), minus: z('带负电', 'negative') }, wide = Math.max(x(n - 1), kinds.length * 1.4 - 1.4)
      return [
        p('space', 'sheet', { x: [-1.5, wide + 1.5], y: [-1.5, 1.1] }), ...range(n - 1).map((i) => p('line', `b${i}`, { x: x(i) + 0.36, y: 0, x2: x(i + 1) - 0.36, y2: 0, tone: 'hot', thick: true })), ...all.flatMap((c, i) => [p('circle', `c${i}`, { x: x(i), y: 0, r: 0.38, tone: ACID[SIDE[c]!], fill: true }), p('text', `t${i}`, { x: x(i), y: 0, text: THREE[c]!, tone: 'ink' }), p('text', `i${i}`, { x: x(i), y: 0.68, text: String(i + 1), tone: 'muted' })]),
        p('text', 'N', { x: -0.55, y: 0, side: 'left', text: '⁺H₃N', tone: 'hot' }), p('text', 'C', { x: x(n - 1) + 0.55, y: 0, side: 'right', text: 'COO⁻', tone: 'violet' }), ...kinds.map((one, i) => p('text', `k${i}`, { x: wide / 2 + (i - (kinds.length - 1) / 2) * 1.45, y: -1.1, text: name[one], tone: ACID[one] })),
        p('read', 'bonds', { is: n - 1, text: z('几个肽键', 'peptide bonds'), show: 1, ask: true }), p('read', 'charge', { is: charge, text: z('pH 7 附近带几个电荷', 'charge near pH 7'), show: 1 }),
      ]
    },
  }),
]
