/** 分析化学：滴定曲线、标准曲线、色谱峰分开了没有、薄层板。 */
import { neat, num, p, range, through } from './kit-parts'
import { type Material,material } from './kit-types'

/** 一串点配一条直线：斜率、截距、相关系数。 */
export function lineThrough(x: readonly number[], y: readonly number[]): { k: number; b: number; r: number } {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n
  const sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i]! - my), 0), sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), syy = y.reduce((s, v) => s + (v - my) ** 2, 0), k = sxx ? sxy / sxx : 0
  return { k, b: my - k * mx, r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0 }
}

/** 加了 `v` mL 滴定剂以后的 pH。弱酸可以有几级；碱放在瓶里就反过来算 pOH。 */
export function pHAfter({ weak, base, pK, c, V, ct }: { weak: boolean; base: boolean; pK: readonly number[]; c: number; V: number; ct: number }, v: number): number {
  const made = c * V / (V + v), sum = pK.reduce<number[]>((out, k) => [...out, out.at(-1)! + k], [0])
  // 已经放出几个氢（平均）：各型体按 10^(i·pH−ΣpKa) 占比
  const gone = (pH: number): number => { if (!weak) return 1; const w = sum.map((s, i) => i * pH - s), top = Math.max(...w), share = w.map((one) => 10 ** (one - top)); return share.reduce((s, one, i) => s + i * one, 0) / share.reduce((s, one) => s + one, 0) }
  const more = (pH: number): number => 10 ** -pH + ct * v / (V + v) - 10 ** (pH - 14) - made * gone(pH)
  let [lo, hi] = [-2, 16]
  for (let i = 0; i < 60; i += 1) { const mid = (lo + hi) / 2; if (more(mid) > 0) lo = mid; else hi = mid }
  return base ? 14 - (lo + hi) / 2 : (lo + hi) / 2
}
const PAINTS: Readonly<Record<string, readonly [number, number, string, string]>> = { phenolphthalein: [8.2, 10, '酚酞', 'phenolphthalein'], 'methyl orange': [3.1, 4.4, '甲基橙', 'methyl orange'], 'methyl red': [4.4, 6.2, '甲基红', 'methyl red'], litmus: [5, 8, '石蕊', 'litmus'] }

export const ASSAY: readonly Material[] = [
  material<{ flask: string; pK: number[]; c: number; V: number; ct: number; added: number[]; paint: string }>({
    name: 'titration-curve', title: ['滴定曲线：加了多少，pH 到几', 'A titration curve'], course: 'chemical analysis',
    cue: /(?<!氧化还原|配位|络合|沉淀|电位)滴定(?!度)|计量点|当量点|缓冲(?:溶液|容量|区|对)|(?:酸|氨水|碱)(?:溶液)?(?:里|中)?.{0,14}(?:加|滴)(?:入|进|上)?.{0,16}(?:氢氧化[钠钾]|NaOH|KOH|盐酸|HCl|强碱|强酸).{0,40}pH|指示剂.{0,10}(?:选|变色|范围)|(?<!redox |complexometric |precipitation )titrat(?:ion|ed|ing|e)|equivalence point|buffer (?:solution|region|capacity)|\bpH\b.{0,60}(?:NaOH|HCl|strong (?:acid|base)).{0,30}added/i,
    shows: 'pH against the volume added, for a strong or weak acid or base in the flask: the flat buffer stretch, halfway with pH = pKa, the jump, and the pH at any volumes you ask for. It can show where an indicator changes',
    inputs: { flask: { value: 'weak acid', pick: ['weak acid', 'strong acid', 'weak base', 'strong base'], is: 'what is in the flask; the burette holds the strong opposite' }, pK: { value: [4.76], most: 3, opt: true, unsaid: [], need: ({ flask }) => typeof flask === 'string' && flask.startsWith('weak'), is: 'give it for a weak one: pKa of the acid (several for H2A, H3A) or pKb of the base' }, c: num(0.1, 1e-4, 5, ['瓶里的浓度', 'in the flask'], { step: 0.01, unit: 'mol/L' }), V: num(20, 0.1, 2000, ['瓶里的体积', 'volume in the flask'], { step: 1, unit: 'mL' }), ct: num(0.1, 1e-4, 5, ['滴进去的浓度', 'in the burette'], { step: 0.01, unit: 'mol/L' }), added: { value: [10, 20], most: 4, opt: true, unsaid: ({ c, V, ct }) => [neat(Number(c) * Number(V) / Number(ct))], is: 'volumes in mL whose pH is asked for' }, paint: { value: 'none', pick: ['none', ...Object.keys(PAINTS)], opt: true, is: 'an indicator, to see whether it changes inside the jump' } }, end: 2,
    check: ({ flask, pK, c, V, ct, added }) => (flask.startsWith('weak') && pK.some((k, i) => k < -1 || k > 14 || (i > 0 && k <= pK[i - 1]!)) ? 'pK lies between 0 and 14 and goes up' : added.some((v) => v < 0) ? 'volumes are not negative' : Math.max(...added) > 6 * c * V / ct * Math.max(1, pK.length) ? 'that volume is far past the end of the titration. Check the concentrations' : undefined),
    parts: ({ flask, pK, c, V, ct, added, paint }, z) => {
      const weak = flask.startsWith('weak'), base = flask.endsWith('base'), one = c * V / ct, full = neat(one * (weak ? pK.length : 1)), run = { weak, base, pK, c, V, ct }, of = (v: number): number => pHAfter(run, v), right = neat(Math.max(full * 1.9, ...added.map((v) => v * 1.15))), asked = [...new Set(added.map(neat))].sort((a, b) => a - b)
      // 突跃附近点得密一点
      const stops = [...new Set([...range(121).map((i) => right * i / 120), ...range(weak ? pK.length : 1, 1).flatMap((n) => [-0.03, -0.01, -0.003, -0.001, -0.0003, 0, 0.0003, 0.001, 0.003, 0.01, 0.03].map((d) => one * n * (1 + d)))])].filter((v) => v >= 0 && v <= right).sort((a, b) => a - b), jump = (n: number): boolean => asked.some((v) => Math.abs(v - one * n) < full * 1e-6), band = PAINTS[paint], ends = range(weak ? pK.length : 1, 1).filter((n) => !jump(n)), edge = [of(full * 0.999), of(full * 1.001)].sort((a, b) => a - b) as [number, number]
      const fits = band ? (band[0] >= edge[0] - 0.05 && band[1] <= edge[1] + 0.05 ? 0 : band[1] > edge[0] && band[0] < edge[1] ? 1 : 2) : 0, side = (v: number): string => (Math.abs(of(v * 1.01) - of(v * 0.99)) > 0.8 ? 'right' : 'above')
      return [
        p('axes', 'plane', { x: [0, right], y: [0, 14], xLabel: z('加入 / mL', 'added / mL'), yLabel: 'pH' }), ...(band ? [p('poly', 'paint', { points: [`0,${band[0]}`, `${right},${band[0]}`, `${right},${band[1]}`, `0,${band[1]}`], fill: true, thin: true, tone: 'violet', show: 2 }), p('text', 'nPaint', { x: neat(right * 0.01), y: neat((band[0] + band[1]) / 2), side: 'right', text: z(`${band[2]}变色`, `${band[3]} changes`), tone: 'violet', show: 2 })] : []),
        ...asked.map((v, i) => p('let', `y${i}`, { is: neat(of(v)) })), ...asked.map((v, i) => p('line', `to${i}`, { x: v, y: 0, x2: v, y2: `y${i}`, tone: 'muted', dash: true, show: 1 })),
        p('poly', 'curve', { points: through(stops.map((v) => [v, of(v)] as const)), open: true, tone: 'blue', thick: true, show: 1 }),
        ...(weak ? pK.flatMap((_, i) => { const v = one * (i + 0.5); return asked.some((w) => Math.abs(w - v) < full * 0.02) ? [] : [p('dot', `half${i}`, { x: neat(v), y: neat(of(v)), hollow: true, tone: 'green', text: base ? 'pOH = pK_b' : pK.length > 1 ? `pH = pK_${i + 1}` : 'pH = pK_a', side: 'above', show: 2 })] }) : []),
        ...ends.map((n) => p('dot', `end${n}`, { x: neat(one * n), y: neat(of(one * n)), hollow: true, tone: 'ink', text: z(ends.length > 1 || (weak && pK.length > 1) ? `第 ${n} 个计量点` : '计量点', (weak && pK.length > 1) ? `equivalence ${n}` : 'equivalence'), side: side(one * n), show: 2 })),
        ...asked.map((v, i) => p('dot', `p${i}`, { x: v, y: `y${i}`, tone: 'hot', text: `pH {y${i}:2}`, side: side(v), show: 2 })),
        ...asked.map((v, i) => p('read', `r${i}`, { is: `y${i}`, text: z(`加 ${v} mL 时 pH`, `pH after ${v} mL`), show: 2, ...(i === 0 ? { ask: true } : {}) })), p('read', 'full', { is: neat(one), text: weak && pK.length > 1 ? z('第 1 个计量点要加', 'volume at equivalence 1') : z('正好反应完要加', 'volume at equivalence'), unit: 'mL', show: 1 }),
        ...(band ? [p('read', 'fits', { is: fits, text: z(`用${band[2]}`, band[3]), options: z('合适，变色落在突跃里|勉强，只有一部分落在突跃里|不合适，变色不在突跃里', 'suits: it changes inside the jump|only partly inside the jump|does not suit: it changes outside the jump').split('|'), show: 2 })] : []),
      ]
    },
  }),
  material<{ c: number[]; A: number[]; sample: number; name: string }>({
    name: 'standard-curve', title: ['标准曲线：由读数查浓度', 'Reading a concentration off a standard curve'], course: 'chemical analysis',
    cue: /标准曲线|工作曲线|吸光度.{0,14}(?:浓度|曲线)|朗伯|比尔定律|分光光度|calibration (?:curve|line)|standard curve|beer[- ]?lambert|absorbance/i,
    shows: 'readings of known solutions, the straight line through them, and the way back: from the reading of the unknown across to the line and down to its concentration',
    inputs: { c: { value: [0, 2, 4, 6, 8], most: 10, is: 'known concentrations in µg/mL' }, A: { value: [0.002, 0.118, 0.243, 0.357, 0.482], most: 10, is: 'their readings' }, sample: num(0.3, 0, 1000, ['样品读数', 'reading of the sample'], { step: 0.01 }), name: { value: '吸光度 A', en: 'absorbance A', opt: true, is: 'what is read' } }, end: 2,
    check: ({ c, A, sample }) => { if (c.length !== A.length || c.length < 3) return 'c and A need the same number of entries, at least three'; const { k, b } = lineThrough(c, A); return k <= 0 ? 'the readings do not rise with the concentration' : sample > 3 * Math.max(...A) ? 'the reading of the sample is far above every known one. Dilute it first' : sample < b ? 'the reading of the sample is below the blank' : undefined },
    parts: ({ c, A, sample, name }, z) => {
      const { k, b, r } = lineThrough(c, A), x = (sample - b) / k, right = neat(Math.max(...c, x) * 1.12), top = Math.max(...A, sample) * 1.18, inside = x <= Math.max(...c) + 1e-9
      return [
        p('axes', 'plane', { x: [0, right], y: [0, neat(top)], xLabel: 'c / (µg/mL)', yLabel: name }), ...c.map((v, i) => p('dot', `d${i}`, { x: v, y: A[i]!, tone: 'blue' })), p('curve', 'line', { y: `${neat(k)}*x+(${neat(b)})`, from: 0, to: right, tone: 'ink', show: 1 }),
        p('line', 'over', { x: 0, y: 'sample', x2: neat(x), y2: 'sample', tone: 'hot', dash: true, show: 2 }), p('line', 'down', { x: neat(x), y: 'sample', x2: neat(x), y2: 0, tone: 'hot', dash: true, show: 2 }), p('dot', 'meet', { x: neat(x), y: 'sample', tone: 'hot', show: 2 }),
        p('read', 'k', { is: neat(k), text: z('斜率', 'slope'), show: 1 }), p('read', 'r', { is: neat(r), text: 'r', show: 1 }), p('read', 'x', { is: neat(x), text: inside ? z('样品浓度', 'concentration') : z('样品浓度（在曲线外，不可靠）', 'concentration (outside the line: unsafe)'), unit: 'µg/mL', show: 2, ask: true }),
      ]
    },
  }),
  material<{ t1: number; t2: number; w1: number; w2: number; h1: number; h2: number; t0: number }>({
    name: 'two-peaks', title: ['两个色谱峰分开了没有', 'Are two chromatographic peaks apart'], course: 'chemical analysis',
    cue: /色谱(?:图|峰|柱)?|分离度|保留时间|塔板(?:数|理论)|峰宽|chromatogra|resolution of .{0,12}peaks|retention time|theoretical plates|peak width/i,
    shows: 'two peaks along the time axis with their widths at the base and the distance between them: resolution is the distance over the mean width, 1.5 or more is apart',
    inputs: { t1: num(6, 0.1, 100, ['第一个峰', 'first peak'], { step: 0.1, unit: 'min' }), t2: num(7, 0.2, 100, ['第二个峰', 'second peak'], { step: 0.1, unit: 'min' }), w1: num(0.6, 0.02, 20, ['第一个峰宽', 'width of the first'], { step: 0.1, unit: 'min' }), w2: num(0.7, 0.02, 20, ['第二个峰宽', 'width of the second'], { step: 0.1, unit: 'min' }), h1: num(1, 0.1, 10, ['第一个高', 'first height'], { step: 0.1, opt: true }), h2: num(0.8, 0.1, 10, ['第二个高', 'second height'], { step: 0.1, opt: true }) }, end: 1,
    check: ({ t1, t2, w1, w2, h1, h2 }) => (t2 <= t1 ? 't2 has to come after t1' : t2 - t1 > 12 * (w1 + w2) || Math.min(w1, w2) < (t2 - t1) / 15 ? 'the peaks are so narrow for their distance that they would look like needles' : Math.max(h1 / h2, h2 / h1) > 20 ? 'one peak is too low to be seen beside the other' : undefined),
    parts: ({ t1, t2, w1, w2, h1, h2 }, z) => {
      const room = Math.max(w1, w2, (t2 - t1) * 0.5), left = neat(Math.max(0, t1 - room)), right = neat(t2 + room), top = Math.max(h1, h2), bell = (h: string, t: string, w: string): string => `${h}*exp(-8*((x-${t})/${w})^2)`, apart = 2 * (t2 - t1) / (w1 + w2)
      return [
        p('axes', 'plane', { x: [left, right], y: [neat(-top * 0.24), neat(top * 1.45)], xLabel: z('时间 / min', 'time / min'), yLabel: z('信号', 'signal') }), p('curve', 'sum', { y: `${bell('h1', 't1', 'w1')}+${bell('h2', 't2', 'w2')}`, from: left, to: right, tone: 'ink', thick: true }),
        p('curve', 'a', { y: bell('h1', 't1', 'w1'), from: neat(Math.max(left, t1 - w1)), to: neat(Math.min(right, t1 + w1)), tone: 'blue', dash: true }), p('curve', 'b', { y: bell('h2', 't2', 'w2'), from: neat(Math.max(left, t2 - w2)), to: neat(Math.min(right, t2 + w2)), tone: 'hot', dash: true }),
        p('dim', 'gap', { x: 't1', y: neat(top * 1.18), x2: 't2', y2: neat(top * 1.18), text: '{t2-t1} min', tone: 'green', show: 1 }), p('line', 'wide1', { x: 't1-w1/2', y: neat(-top * 0.05), x2: 't1+w1/2', y2: neat(-top * 0.05), tone: 'blue', thick: true, show: 1 }), p('line', 'wide2', { x: 't2-w2/2', y: neat(-top * 0.1), x2: 't2+w2/2', y2: neat(-top * 0.1), tone: 'hot', thick: true, show: 1 }),
        p('read', 'Rs', { is: '2*(t2-t1)/(w1+w2)', text: z('分离度', 'resolution'), show: 1, ask: true }), p('read', 'good', { is: apart >= 1.5 - 1e-9 ? 0 : apart >= 1 ? 1 : 2, text: z('两个峰', 'the peaks'), options: z('完全分开|基本分开，底部还连着|没分开', 'fully apart|nearly, still joined at the base|not apart').split('|'), show: 1 }), p('read', 'N', { is: '16*(t2/w2)^2', text: z('塔板数（第二个峰）', 'plates (second peak)'), show: 1 }),
      ]
    },
  }),
  material<{ front: number; spots: number[]; names: string[] }>({
    name: 'thin-layer-plate', title: ['薄层板：算比移值', 'Rf on a thin-layer plate'], course: 'chemical analysis',
    cue: /薄层(?:色谱|层析|板)|纸层析|比移值|展开剂|thin[- ]layer|\bTLC\b|\bRf\b|paper chromatography/i,
    shows: 'a plate with its start line, the front the liquid reached and the spots: Rf is how far a spot went over how far the liquid went',
    inputs: { front: num(8, 1, 30, ['溶剂走了', 'the liquid went'], { step: 0.1, unit: 'cm' }), spots: { value: [2.4, 5.2], most: 4, is: 'how far each spot went, in cm' }, names: { value: ['甲', '乙'], en: ['A', 'B'], most: 4, opt: true, is: 'their names' } }, end: 1,
    check: ({ front, spots }) => (spots.some((v) => v < 0 || v > front) ? 'a spot cannot go further than the liquid' : undefined),
    parts: ({ front, spots, names }, z) => {
      const H = 5, y = (v: number): number => neat(0.7 + v / front * (H - 1.3)), x = (i: number): number => neat((i + 0.5) * 0.95), wide = spots.length * 0.95, tone = ['blue', 'hot', 'green', 'violet']
      return [
        p('space', 'sheet', { x: [-1.6, wide + 1.9], y: [-0.2, H + 0.1] }), p('box', 'plate', { x: wide / 2, y: H / 2, w: wide + 0.3, h: H, square: true, tone: 'ink' }), p('line', 'start', { x: 0, y: y(0), x2: wide, y2: y(0), tone: 'ink', dash: true }), p('line', 'front', { x: 0, y: y(front), x2: wide, y2: y(front), tone: 'blue', dash: true }),
        p('text', 'nFront', { x: wide + 0.25, y: y(front), side: 'right', text: z('溶剂前沿', 'front'), tone: 'blue' }), p('text', 'nStart', { x: wide + 0.25, y: y(0), side: 'right', text: z('起点线', 'start'), tone: 'ink' }), p('dim', 'all', { x: -0.55, y: y(0), x2: -0.55, y2: y(front), text: '{front} cm', tone: 'blue' }),
        ...spots.flatMap((v, i) => [
          p('circle', `s${i}`, { x: x(i), y: y(v), r: 0.24, ry: 0.17, fill: true, tone: tone[i]! }), p('text', `n${i}`, { x: x(i), y: 0.34, text: names[i] ?? String(i + 1), tone: tone[i]! }), ...(v > front * 0.08 ? [p('arrow', `go${i}`, { x: x(i), y: y(0), x2: x(i), y2: neat(y(v) - 0.2), text: `{${v}}`, tone: tone[i]!, show: 1 })] : []),
          p('read', `r${i}`, { is: neat(v / front), text: 'R_f ' + (names[i] ?? String(i + 1)), show: 1, ...(i ? {} : { ask: true }) })]),
      ]
    },
  }),
]
