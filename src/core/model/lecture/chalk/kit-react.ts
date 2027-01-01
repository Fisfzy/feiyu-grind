/** 化学反应：能量坡、盖斯定律、谁先用完、弱酸分几种形态、原电池、电解。 */
import { neat, num, p } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

/** 标准电极电势（V，25 ℃）、得几个电子、离子怎么写。 */
const POTENTIAL: Readonly<Record<string, readonly [number, number, string]>> = { Mg: [-2.37, 2, 'Mg²⁺'], Al: [-1.66, 3, 'Al³⁺'], Zn: [-0.76, 2, 'Zn²⁺'], Fe: [-0.44, 2, 'Fe²⁺'], Ni: [-0.26, 2, 'Ni²⁺'], Sn: [-0.14, 2, 'Sn²⁺'], Pb: [-0.13, 2, 'Pb²⁺'], Cu: [0.34, 2, 'Cu²⁺'], Ag: [0.8, 1, 'Ag⁺'] }
const METALS = Object.keys(POTENTIAL)
const volts = (metal: string, c: number): number => { const [E, n] = POTENTIAL[metal]!; return E + 0.0592 / n * Math.log10(c) }
/** 一极：反应式、出来的东西、每个要几个电子、摩尔质量（气体写 0，按体积算）。 */
type Pole = readonly [string, string, number, number]
const CU: Pole = ['Cu²⁺ + 2e⁻ → Cu', 'Cu', 2, 63.55], CL: Pole = ['2Cl⁻ − 2e⁻ → Cl₂↑', 'Cl₂', 2, 0], O2: Pole = ['2H₂O − 4e⁻ → O₂↑ + 4H⁺', 'O₂', 4, 0], H2: Pole = ['2H₂O + 2e⁻ → H₂↑ + 2OH⁻', 'H₂', 2, 0]
/** 惰性电极电解：正离子、负离子、阴极、阳极。 */
const BATHS: Readonly<Record<string, readonly [string, string, Pole, Pole]>> = {
  CuCl2: ['Cu²⁺', 'Cl⁻', CU, CL], NaCl: ['Na⁺', 'Cl⁻', H2, CL], CuSO4: ['Cu²⁺', 'SO₄²⁻', CU, O2], AgNO3: ['Ag⁺', 'NO₃⁻', ['Ag⁺ + e⁻ → Ag', 'Ag', 1, 107.87], O2],
  Na2SO4: ['Na⁺', 'SO₄²⁻', H2, O2], H2SO4: ['H⁺', 'SO₄²⁻', ['2H⁺ + 2e⁻ → H₂↑', 'H₂', 2, 0], O2], 'molten NaCl': ['Na⁺', 'Cl⁻', ['Na⁺ + e⁻ → Na', 'Na', 1, 22.99], CL],
}
const beaker = (id: string, x0: number, x1: number, top: number, level: number, tone: string): Part[] => [
  p('poly', `${id}w`, { points: [`${x0},${level}`, `${x1},${level}`, `${x1},-2.4`, `${x0},-2.4`], fill: true, tone }), p('poly', `${id}g`, { points: [`${x0},${top}`, `${x0},-2.4`, `${x1},-2.4`, `${x1},${top}`], open: true, tone: 'ink' })]

export const REACT: readonly Material[] = [
  material<{ Ea: number; dH: number; cat: number; from: string; to: string }>({
    name: 'energy-hill', title: ['反应要翻过的能量坡', 'The energy hill of a reaction'], course: 'chemistry',
    cue: /活化能|反应(?:历程|进程|坐标)|过渡态|催化剂.{0,14}(?:活化能|能垒|为什么|怎么|速率)|能垒|(?:吸|放)热反应.{0,10}(?:图|能量)|activation energy|transition state|reaction (?:coordinate|profile)|energy (?:barrier|profile)|exothermic|endothermic/i,
    shows: 'energy along the way from reactants to products: Ea is the climb, ΔH the difference between start and end. A catalyst gives a lower hill but leaves both ends where they are',
    inputs: { Ea: num(80, 5, 500, ['活化能 Ea', 'activation energy Ea'], { step: 5, unit: 'kJ/mol' }), dH: num(-50, -600, 480, ['反应热 ΔH', 'reaction heat ΔH'], { step: 5, unit: 'kJ/mol' }), cat: num(0, 0, 480, ['有催化剂时', 'with a catalyst'], { step: 5, unit: 'kJ/mol', opt: true, is: '0 for none' }), from: { value: '反应物', en: 'reactants', opt: true, is: 'name of the start' }, to: { value: '产物', en: 'products', opt: true, is: 'name of the end' } }, end: 2,
    check: ({ Ea, dH, cat }) => (Ea <= Math.max(0, dH) + 1 ? 'Ea has to be higher than both the start and the end' : cat > 0 && (cat >= Ea || cat <= Math.max(0, dH) + 1) ? 'the catalysed hill has to be lower than Ea but still above both ends' : undefined),
    parts: ({ Ea, dH, cat, from, to }, z) => {
      const low = Math.min(0, dH), tall = Ea - low, off = neat(tall * 0.22 - low), hill = (top: string): string => `${off}+if(x<2,0,if(x<5,(${top})*(1-cos(pi*(x-2)/3))/2,if(x<8,dH+((${top})-dH)*(1+cos(pi*(x-5)/3))/2,dH)))`
      return [
        p('axes', 'plane', { x: [0, 10.6], y: [0, neat(tall * 1.42)], xLabel: z('反应进程', 'progress'), yLabel: z('能量', 'energy'), bare: true }),
        p('curve', 'hill', { y: hill('Ea'), from: 0, to: 10, tone: 'blue', thick: true }), p('text', 'start', { x: 1, y: off, side: 'above', text: from, tone: 'ink' }), p('text', 'end', { x: 8.7, y: `${off}+dH`, side: 'above', text: to, tone: 'ink' }),
        p('line', 'base', { x: 2, y: off, x2: 10, y2: off, tone: 'muted', dash: true, show: 1 }), p('dim', 'climb', { x: 5, y: off, x2: 5, y2: `${off}+Ea`, text: 'E_a', tone: 'hot', show: 1 }), p('dot', 'top', { x: 5, y: `${off}+Ea`, tone: 'hot', move: ['Ea'], show: 1 }),
        ...(Math.abs(dH) < 1e-9 ? [] : [p('dim', 'heat', { x: 9.9, y: off, x2: 9.9, y2: `${off}+dH`, text: 'ΔH', tone: 'green', show: 2 })]),
        ...(cat > 0 ? [p('curve', 'lower', { y: hill('cat'), from: 2, to: 8, tone: 'violet', dash: true, show: 2 }), p('text', 'help', { x: 0.2, y: neat(off + Ea * 0.9), side: 'right', text: z('虚线：有催化剂', 'dashed: with catalyst'), tone: 'violet', show: 2 })] : []),
        p('read', 'up', { is: 'Ea', text: z('要先翻过', 'climb'), unit: 'kJ/mol', show: 1 }), p('read', 'back', { is: 'Ea-dH', text: z('倒着走要翻过', 'climb on the way back'), unit: 'kJ/mol', show: 2, ask: true }),
        p('read', 'kind', { is: dH < 0 ? 0 : dH > 0 ? 1 : 2, text: z('这个反应', 'the reaction'), options: z('放热|吸热|不吸不放', 'gives off heat|takes in heat|neither').split('|'), show: 2 }),
      ]
    },
  }),
  material<{ A: string; M: string; B: string; d1: number; d2: number }>({
    name: 'hess-steps', title: ['盖斯定律：两步加起来等于一步', "Hess's law"], course: 'chemistry',
    cue: /盖斯定律|赫斯定律|反应热.{0,10}(?:相加|加起来|计算)|焓变.{0,8}(?:相加|计算|途径)|生成焓|hess'?s? law|enthalpy of (?:formation|reaction)|sum of .{0,12}enthalp/i,
    shows: 'three levels of enthalpy: going in two steps or straight down ends on the same level, so ΔH₁ + ΔH₂ = ΔH, signs included',
    inputs: { A: { value: 'C + O₂', is: 'what it starts from' }, M: { value: 'CO + ½O₂', is: 'the stop in between' }, B: { value: 'CO₂', is: 'where it ends' }, d1: num(-110.5, -5000, 5000, ['第一步 ΔH₁', 'first step ΔH₁'], { step: 0.5, unit: 'kJ/mol' }), d2: num(-283, -5000, 5000, ['第二步 ΔH₂', 'second step ΔH₂'], { step: 0.5, unit: 'kJ/mol' }) }, end: 2,
    check: ({ d1, d2 }) => (Math.abs(d1) < 1e-9 || Math.abs(d2) < 1e-9 || Math.abs(d1 + d2) < 1e-9 ? 'each step, and both together, should change the enthalpy' : undefined),
    parts: ({ A, M, B, d1, d2 }) => {
      const levels = [0, d1, d1 + d2], low = Math.min(...levels), high = Math.max(...levels), ranked = levels.map((v, i) => ({ i, y: (v - low) / (high - low) * 3.6 })).sort((a, b) => a.y - b.y)
      // 两层挨得太近就拉开一点，字才放得下；谁高谁低不变
      ranked.forEach((one, k) => { if (k) one.y = Math.max(one.y, ranked[k - 1]!.y + 1) })
      const y = [0, 1, 2].map((i) => neat(ranked.find((one) => one.i === i)!.y)) as [number, number, number], top = Math.max(...y)
      return [
        p('space', 'sheet', { x: [-0.4, 9.6], y: [-0.5, top + 0.7] }), p('arrow', 'H', { x: -0.1, y: -0.3, x2: -0.1, y2: top + 0.6, tone: 'muted' }), p('text', 'nH', { x: 0.1, y: top + 0.5, side: 'right', text: 'H', tone: 'muted' }),
        p('line', 'a', { x: 1, y: y[0], x2: 9, y2: y[0], tone: 'ink' }), p('line', 'm', { x: 4.6, y: y[1], x2: 9, y2: y[1], tone: 'ink' }), p('line', 'b', { x: 1, y: y[2], x2: 9, y2: y[2], tone: 'ink' }),
        p('text', 'nA', { x: 4.2, y: y[0], side: 'above', text: A, tone: 'ink' }), p('text', 'nM', { x: 5.9, y: y[1], side: 'above', text: M, tone: 'ink' }), p('text', 'nB', { x: 4.2, y: y[2], side: 'below', text: B, tone: 'ink' }),
        p('arrow', 'one', { x: 8.4, y: y[0], x2: 8.4, y2: y[1], text: 'ΔH_1', tone: 'blue', thick: true, show: 1 }), p('arrow', 'two', { x: 7.4, y: y[1], x2: 7.4, y2: y[2], text: 'ΔH_2', tone: 'blue', thick: true, show: 1 }), p('arrow', 'whole', { x: 2, y: y[0], x2: 2, y2: y[2], text: 'ΔH', tone: 'hot', thick: true, show: 2 }),
        p('read', 'sum', { is: 'd1+d2', text: 'ΔH', unit: 'kJ/mol', show: 2, ask: true }),
      ]
    },
  }),
  material<{ names: string[]; ratio: number[]; A: number; B: number }>({
    name: 'limiting-reactant', title: ['谁先用完', 'Which reactant runs out'], course: 'chemistry',
    cue: /过量|不足量|完全反应.{0,10}(?:剩|余)|谁先(?:用|反应)完|限量(?:试剂|反应物)|极限反应物|limiting (?:reagent|reactant)|in excess|left over after/i,
    shows: 'bars for how much there is at the start and after the reaction, for aA + bB → cC: dividing each amount by its number in the equation tells which one runs out',
    inputs: { names: { value: ['N₂', 'H₂', 'NH₃'], most: 3, is: 'A, B and the product C' }, ratio: { value: [1, 3, 2], most: 3, is: 'a, b, c in aA + bB → cC' }, A: num(2, 0.01, 1e4, ['A 有多少', 'amount of A'], { step: 0.5, unit: 'mol' }), B: num(3, 0.01, 1e4, ['B 有多少', 'amount of B'], { step: 0.5, unit: 'mol' }) }, end: 2,
    check: ({ names, ratio }) => (names.length !== 3 || ratio.length !== 3 || ratio.some((v) => v <= 0) ? 'give three names and three numbers above 0' : undefined),
    parts: ({ names, ratio, A, B }, z) => {
      const [a, b, c] = ratio as [number, number, number], x = Math.min(A / a, B / b), ends = [A - a * x, B - b * x, c * x].map((v) => neat(Math.abs(v) < 1e-9 ? 0 : v)), starts = [A, B, 0], top = Math.max(...starts, ...ends), h = (v: number): number => neat(v / top * 2.9), at = [0, 1.9, 3.8], k = (n: number): string => (n === 1 ? '' : String(n)), tone = ['blue', 'green', 'hot']
      const bar = (id: string, X: number, v: number, more: Record<string, number | string | boolean>): Part[] => (v > 0 ? [p('box', id, { x: X, y: h(v) / 2, w: 0.6, h: Math.max(0.03, h(v)), square: true, fill: true, ...more })] : [])
      return [
        p('space', 'sheet', { x: [-0.8, 4.9], y: [-1.6, 3.5] }), p('line', 'floor', { x: -0.7, y: 0, x2: 4.8, y2: 0, tone: 'ink' }), p('text', 'rule', { x: 2.05, y: -1.35, text: `${k(a)}${names[0]!} + ${k(b)}${names[1]!} → ${k(c)}${names[2]!}`, tone: 'ink', big: true }),
        ...names.flatMap((name, i) => [
          p('text', `n${i}`, { x: at[i]! + (i < 2 ? 0.36 : 0.72), y: 0, side: 'below', text: name, tone: tone[i]! }), ...bar(`s${i}`, at[i]!, starts[i]!, { tone: 'muted' }), ...(i < 2 ? [p('text', `sv${i}`, { x: at[i]!, y: h(starts[i]!), side: 'above', text: `{${neat(starts[i]!)}}`, tone: 'ink' })] : []),
          ...bar(`e${i}`, at[i]! + 0.72, ends[i]!, { tone: tone[i]!, show: 2 }), p('text', `ev${i}`, { x: at[i]! + 0.72, y: h(ends[i]!), side: 'above', text: `{${ends[i]!}}`, tone: tone[i]!, show: 2 })]),
        p('text', 'say', { x: 2.05, y: -0.8, text: z('够反应几份：', 'enough for: ') + `${names[0]!} {${neat(A / a)}}, ${names[1]!} {${neat(B / b)}}`, tone: 'hot', show: 1 }),
        p('read', 'who', { is: Math.abs(A / a - B / b) < 1e-9 ? 2 : A / a < B / b ? 0 : 1, text: z('先用完的是', 'runs out first'), options: [names[0]!, names[1]!, z('同时用完', 'both together')], show: 1, ask: true }), p('read', 'made', { is: ends[2]!, text: z(`生成 ${names[2]!}`, `${names[2]!} made`), unit: 'mol', show: 2 }),
      ]
    },
  }),
  material<{ pK: number[]; names: string[]; pH: number }>({
    name: 'acid-forms', title: ['酸在不同 pH 下是哪种形态', 'Which form an acid takes at each pH'], course: 'chemical analysis',
    cue: /分布(?:系数|分数|曲线)|(?:各|不同)型体|(?:弱|多元)酸.{0,14}(?:形态|型体|存在形式|分布)|distribution (?:fraction|diagram|coefficient)|species .{0,16}pH|predominan(?:t|ce) (?:form|species)/i,
    shows: 'the share of each form of an acid against pH. Two neighbours are equal exactly at pH = pKa. Drag the point along the pH axis',
    inputs: { pK: { value: [2.16, 7.21, 12.32], most: 3, is: 'pKa values from low to high' }, names: { value: ['H₃PO₄', 'H₂PO₄⁻', 'HPO₄²⁻', 'PO₄³⁻'], most: 4, is: 'the forms from acidic to basic, one more than pK' }, pH: num(7.4, 0, 14, ['pH', 'pH'], { step: 0.1 }) },
    check: ({ pK, names }) => (names.length !== pK.length + 1 ? 'names needs one more entry than pK' : pK.some((v, i) => i > 0 && v <= pK[i - 1]!) ? 'pK has to go up' : undefined),
    parts: ({ pK, names, pH }, z) => {
      const sums = pK.reduce<number[]>((out, v) => [...out, out.at(-1)! + v], [0]), term = (i: number, x: string): string => `10^(${i}*${x}-${neat(sums[i]!)})`, share = (i: number, x = 'x'): string => `${term(i, x)}/(${sums.map((_, j) => term(j, x)).join('+')})`, tone = ['hot', 'blue', 'green', 'violet']
      const peak = (i: number): number => (i === 0 ? Math.max(0.6, pK[0]! - 1.6) : i === pK.length ? Math.min(13.4, pK.at(-1)! + 1.5) : (pK[i - 1]! + pK[i]!) / 2), now = sums.map((v, i) => i * pH - v), best = now.indexOf(Math.max(...now))
      return [
        p('axes', 'plane', { x: [0, 14], y: [0, 1.22], xLabel: 'pH', yLabel: z('占几成', 'share') }), ...names.map((_, i) => p('curve', `c${i}`, { y: share(i), from: 0, to: 14, tone: tone[i]! })), ...names.map((name, i) => p('text', `n${i}`, { x: neat(peak(i)), y: 1.02, side: 'above', text: name, tone: tone[i]! })),
        ...pK.map((v, i) => p('line', `k${i}`, { x: v, y: 0, x2: v, y2: 0.5, tone: 'muted', dash: true, thin: true })), p('line', 'now', { x: 'pH', y: 0, x2: 'pH', y2: 1, tone: 'ink', dash: true }), p('dot', 'here', { x: 'pH', y: share(best, 'pH'), tone: tone[best]!, hollow: true, move: ['pH'] }),
        p('read', 'who', { is: best, text: z('最多的是', 'mostly'), options: names, ask: true }), p('read', 'share', { is: share(best, 'pH'), text: z('它占', 'its share') }),
      ]
    },
  }),
  material<{ left: string; right: string; c1: number; c2: number }>({
    name: 'galvanic-cell', title: ['原电池：电子从哪边流到哪边', 'A galvanic cell'], course: 'chemistry',
    cue: /原电池|盐桥|丹尼尔电池|电极电势|电动势.{0,12}(?:电池|电极)|能斯特|正极.{0,10}负极|galvanic|voltaic|daniell|salt bridge|electrode potential|nernst|\banode\b.{0,20}\bcathode\b/i,
    shows: 'two metals in solutions of their own ions, a wire and a salt bridge. The one with the lower potential gives its electrons away: that is −, and they run through the wire to +',
    inputs: { left: { value: 'Zn', pick: METALS }, right: { value: 'Cu', pick: METALS }, c1: num(1, 0.0001, 10, ['左边离子浓度', 'ions on the left'], { step: 0.1, unit: 'mol/L', opt: true }), c2: num(1, 0.0001, 10, ['右边离子浓度', 'ions on the right'], { step: 0.1, unit: 'mol/L', opt: true }) }, end: 2,
    check: ({ left, right, c1, c2 }) => (Math.abs(volts(left, c1) - volts(right, c2)) < 1e-4 ? 'both sides have the same potential, so no current flows' : undefined),
    parts: ({ left, right, c1, c2 }, z) => {
      const E1 = volts(left, c1), E2 = volts(right, c2), s = E1 < E2 ? 1 : -1, half = (metal: string, gives: boolean): string => { const [, n, name] = POTENTIAL[metal]!, e = n === 1 ? 'e⁻' : `${n}e⁻`; return gives ? `${metal} − ${e} → ${name}` : `${name} + ${e} → ${metal}` }
      const side = (x: number, metal: string, minus: boolean, id: string): Part[] => { const out = x < 0 ? -1 : 1, way = x < 0 ? 'left' : 'right', tone = minus ? 'blue' : 'hot'; return [
        p('box', `${id}rod`, { x, y: 0.05, w: 0.5, h: 2.9, square: true, fill: true, tone }), p('text', `${id}name`, { x: x + out * 0.35, y: 0.95, side: way, text: metal, tone: 'ink', big: true }), p('text', `${id}ion`, { x: x + out * 0.95, y: -1.6, text: POTENTIAL[metal]![2], tone: 'ink' }),
        p('text', `${id}sign`, { x: x + out * 0.35, y: 1.65, side: way, text: minus ? z('负极 −', '−') : z('正极 +', '+'), tone, show: 1 }), p('text', `${id}half`, { x: x * 1.12, y: -2.85, text: half(metal, minus), tone, show: 2 })] }
      return [
        p('space', 'sheet', { x: [-4.7, 4.7], y: [-3.2, 3.2] }), ...beaker('L', -4.1, -0.8, 0.2, -0.3, 'blue'), ...beaker('R', 0.8, 4.1, 0.2, -0.3, 'hot'),
        p('poly', 'bridge', { points: ['-1.4,-1.6', '-1.4,0.75', '1.4,0.75', '1.4,-1.6'], open: true, thick: true, tone: 'green' }), p('text', 'nBridge', { x: 0, y: 0.75, side: 'above', text: z('盐桥', 'salt bridge'), tone: 'green' }),
        ...side(-2.5, left, s > 0, 'l'), ...side(2.5, right, s < 0, 'r'), p('poly', 'w1', { points: ['-2.5,1.5', '-2.5,2.5', '-0.45,2.5'], open: true, tone: 'ink' }), p('poly', 'w2', { points: ['0.45,2.5', '2.5,2.5', '2.5,1.5'], open: true, tone: 'ink' }), p('circle', 'meter', { x: 0, y: 2.5, r: 0.45, tone: 'ink' }), p('text', 'V', { x: 0, y: 2.5, text: 'V', tone: 'ink' }),
        p('arrow', 'e1', { x: -2.1 * s, y: 2.86, x2: -0.8 * s, y2: 2.86, text: 'e⁻', tone: 'violet', thick: true, show: 1 }), p('arrow', 'e2', { x: 0.8 * s, y: 2.86, x2: 2.1 * s, y2: 2.86, tone: 'violet', thick: true, show: 1 }),
        p('read', 'minus', { is: s > 0 ? 0 : 1, text: z('负极', 'negative side'), options: [left === right ? z('左边的 ', 'left ') + left : left, left === right ? z('右边的 ', 'right ') + right : right], show: 1 }), p('read', 'E', { is: neat(Math.abs(E1 - E2)), text: z('电动势', 'cell voltage'), unit: 'V', show: 2, ask: true }),
      ]
    },
  }),
  material<{ bath: string; I: number; t: number }>({
    name: 'electrolysis', title: ['电解：两极各出什么', 'Electrolysis'], course: 'chemistry',
    cue: /电解(?!质)|电镀|法拉第(?:电解)?定律|阴极.{0,14}阳极|阳极.{0,14}阴极|氯碱|electrolysis|electrolytic|electroplat|faraday'?s? laws? of/i,
    shows: 'two inert electrodes in a solution: positive ions drift to the cathode, negative ones to the anode, what is set free on each side, and how much from the current and the time',
    inputs: { bath: { value: 'CuCl2', pick: Object.keys(BATHS) }, I: num(2, 0.001, 1e5, ['电流 I', 'current I'], { step: 0.5, unit: 'A' }), t: num(30, 0.1, 1e5, ['通电多久', 'time'], { step: 5, unit: 'min' }) }, end: 2,
    parts: ({ bath, I, t }, z) => {
      const [cations, anions, minus, plus] = BATHS[bath]!, n = I * t * 60 / 96485, out = ([, name, each, mass]: Pole, id: string, ask: boolean): Part => p('read', id, { is: neat(n / each * (mass || 22.4)), text: mass ? z(`析出 ${name}`, `${name} set free`) : z(`放出 ${name}（标准状况）`, `${name} (0 °C, 1 atm)`), unit: mass ? 'g' : 'L', show: 2, ...(ask ? { ask: true } : {}) })
      return [
        p('space', 'sheet', { x: [-5.1, 5.1], y: [-3.2, 3] }), ...beaker('tank', -3.3, 3.3, 0.6, 0.2, 'blue'), p('box', 'cathode', { x: -2, y: -0.1, w: 0.4, h: 3, square: true, tone: 'ink', fill: true }), p('box', 'anode', { x: 2, y: -0.1, w: 0.4, h: 3, square: true, tone: 'ink', fill: true }),
        p('poly', 'w1', { points: ['-2,1.4', '-2,2.4', '-0.25,2.4'], open: true, tone: 'ink' }), p('poly', 'w2', { points: ['0.25,2.4', '2,2.4', '2,1.4'], open: true, tone: 'ink' }), p('line', 'short', { x: -0.25, y: 2.1, x2: -0.25, y2: 2.7, tone: 'ink', thick: true }), p('line', 'long', { x: 0.25, y: 1.85, x2: 0.25, y2: 2.95, tone: 'ink' }),
        p('text', 'nC', { x: -2.35, y: 1.1, side: 'left', text: z('阴极 −', 'cathode −'), tone: 'blue' }), p('text', 'nA', { x: 2.35, y: 1.1, side: 'right', text: z('阳极 +', 'anode +'), tone: 'hot' }), p('arrow', 'e', { x: -0.55, y: 2.72, x2: -1.8, y2: 2.72, text: 'e⁻', tone: 'violet' }),
        p('arrow', 'plusGo', { x: 0.9, y: -0.55, x2: -1.5, y2: -0.55, text: cations, tone: 'blue', thick: true, show: 1 }), p('arrow', 'minusGo', { x: -0.9, y: -1.65, x2: 1.5, y2: -1.65, text: anions, tone: 'hot', thick: true, show: 1 }),
        p('text', 'left', { x: -2.6, y: -2.85, text: minus[0], tone: 'blue', show: 2 }), p('text', 'right', { x: 2.6, y: -2.85, text: plus[0], tone: 'hot', show: 2 }),
        p('read', 'n', { is: neat(n), text: z('转移的电子', 'electrons moved'), unit: 'mol', show: 2 }), out(minus, 'got', true), out(plus, 'gas', false),
      ]
    },
  }),
]
