/** 线性代数：几个向量凑出一个、两次变换接起来、行乘列、削掉重叠的那份、二次型的主轴、按行展开。 */
import { neat, num, p, range, roomy, rowOf, said } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

const two = (v: readonly number[], name: string): string | undefined => (v.length === 2 ? undefined : `${name} needs exactly two numbers`)
/** 2×2 矩阵按行写成四个数。 */
type M = readonly number[]
const on = ([a, b, c, d]: M, [x, y]: readonly [number, number]): [number, number] => [neat(a! * x + b! * y), neat(c! * x + d! * y)]
const F: readonly (readonly [number, number])[] = [[0.15, 0], [0.15, 1], [0.8, 1], [0.8, 0.8], [0.38, 0.8], [0.38, 0.6], [0.66, 0.6], [0.66, 0.4], [0.38, 0.4], [0.38, 0]]
const grid = (rows: readonly string[]): number[][] => rows.map(rowOf)
const short = (v: number, k = 4): number => neat(Number(v.toPrecision(k)))
/** 一个方向写成最小的整数：(0.707, 0.707) 写 (1, 1)。凑不成整数就让第一个是 1。 */
const whole = ([x, y]: readonly [number, number]): number[] => {
  if (Math.abs(x) < 1e-9) return [0, 1]
  for (let k = 1; k <= 12; k += 1) { const n = y / x * k; if (Math.abs(n - Math.round(n)) < 1e-6) return [k, Math.round(n) || 0] }
  return [1, short(y / x)]
}
const even = (rows: readonly (readonly number[])[]): boolean => rows.every((row) => row.length === rows[0]!.length && row.length > 0 && row.every(Number.isFinite))

export const LINEAR: readonly Material[] = [
  material<{ u: number[]; v: number[]; a: number; b: number }>({
    name: 'combine-vectors', title: ['用两个向量凑出一个向量', 'A combination of two vectors'], course: 'linear algebra',
    cue: /线性组合|线性表(?:示|出)|张成|生成的?(?:子)?空间|线性(?:相关|无关)|基向量|linear combination|linearly (?:in)?dependent|\bspan(?:s|ned|ning)?\b.{0,20}(?:vector|plane|space)|basis vectors?/i,
    shows: 'the slanted grid two vectors make, then a·u, then b·v put at its tip: the end is a·u + b·v. When u and v lie on one line every combination stays on that line',
    inputs: { u: { value: [2, 1], most: 2, is: 'vector u as [x,y]' }, v: { value: [-1, 2], most: 2, is: 'vector v as [x,y]' }, a: num(1.5, -4, 4, ['a', 'a'], { step: 0.5 }), b: num(1, -4, 4, ['b', 'b'], { step: 0.5 }) }, end: 2,
    check: ({ u, v }) => two(u, 'u') ?? two(v, 'v') ?? (Math.hypot(...u) < 1e-9 || Math.hypot(...v) < 1e-9 ? 'u and v must not be zero' : undefined),
    parts: ({ u, v, a, b }, z) => {
      const [u1, u2] = u as [number, number], [v1, v2] = v as [number, number], flat = Math.abs(u1 * v2 - u2 * v1) < 1e-9
      const reach = roomy(Math.max(3, ...[u1, u2, v1, v2, a * u1, a * u2, b * v1, b * v2, a * u1 + b * v1, a * u2 + b * v2].map(Math.abs)) * 1.15), lines = Math.ceil(reach / Math.min(Math.hypot(u1, u2), Math.hypot(v1, v2))) + 1, most = Math.min(14, lines), far = reach * 3 / Math.min(Math.hypot(u1, u2), Math.hypot(v1, v2))
      return [
        p('axes', 'plane', { x: [-reach, reach], y: [-reach, reach], xLabel: 'x', yLabel: 'y', equal: true, bare: true }),
        ...(flat ? [p('curve', 'only', { x: `${u1}*t`, y: `${u2}*t`, t: [-far, far], tone: 'muted', dash: true })] : [
          p('curve', 'alongV', { each: `i=-${most}..${most}`, x: `i*(${u1})+t*(${v1})`, y: `i*(${u2})+t*(${v2})`, t: [-far, far], tone: 'muted', thin: true }),
          p('curve', 'alongU', { each: `i=-${most}..${most}`, x: `i*(${v1})+t*(${u1})`, y: `i*(${v2})+t*(${u2})`, t: [-far, far], tone: 'muted', thin: true })]),
        p('arrow', 'u', { x: 0, y: 0, x2: u1, y2: u2, text: 'u', tone: 'blue', thick: true }), p('arrow', 'v', { x: 0, y: 0, x2: v1, y2: v2, text: 'v', tone: 'green', thick: true }),
        ...(a === 0 ? [] : [p('arrow', 'au', { x: 0, y: 0, x2: `a*(${u1})`, y2: `a*(${u2})`, text: a === 1 ? '' : a === -1 ? '−u' : '{a}u', tone: 'blue', dash: true, show: 1 })]),
        ...(b === 0 ? [] : [p('arrow', 'bv', { x: `a*(${u1})`, y: `a*(${u2})`, x2: `a*(${u1})+b*(${v1})`, y2: `a*(${u2})+b*(${v2})`, text: b === 1 ? 'v' : b === -1 ? '−v' : '{b}v', tone: 'green', dash: true, show: 1 })]),
        ...(Math.hypot(a * u1 + b * v1, a * u2 + b * v2) < 1e-9 ? [] : [p('arrow', 'sum', { x: 0, y: 0, x2: `a*(${u1})+b*(${v1})`, y2: `a*(${u2})+b*(${v2})`, tone: 'hot', thick: true, show: 2 })]),
        p('dot', 'end', { x: `a*(${u1})+b*(${v1})`, y: `a*(${u2})+b*(${v2})`, tone: 'hot', hollow: true, move: flat ? ['a'] : ['a', 'b'], show: 2 }),
        ...(flat ? [p('text', 'say', { x: 0, y: -reach * 0.86, text: z('同一条直线上，凑来凑去都出不去', 'both on one line: no combination leaves it'), tone: 'ink' })] : []),
        p('read', 'x', { is: `a*(${u1})+b*(${v1})`, text: z('凑出来的横坐标', 'x of the result'), show: 2, ask: true }), p('read', 'y', { is: `a*(${u2})+b*(${v2})`, text: z('纵坐标', 'y of the result'), show: 2 }),
      ]
    },
  }),
  material<{ first: number[]; then: number[] }>({
    name: 'two-maps', title: ['矩阵怎样搬动平面', 'What matrices do to the plane'], course: 'linear algebra',
    cue: /矩阵(?:的)?乘(?:法|积)|线性变换|两次变换|变换的复合|复合变换|逆矩阵|行列式.{0,12}(?:面积|倍)|matrix (?:multiplication|product)|linear (?:transformation|map)|composition of|inverse matrix|determinant.{0,16}area/i,
    shows: 'a letter F on the unit square, moved by the first matrix, then by the second. Where e₁ and e₂ land are the columns of the product, and the area grows by the determinant',
    inputs: { first: { value: [0, -1, 1, 0], most: 4, is: 'the matrix used first, row by row [a,b,c,d]' }, then: { value: [1, 1, 0, 1], most: 4, opt: true, unsaid: [1, 0, 0, 1], is: 'the matrix used second; leave out when there is only one' } }, end: ({ then }) => (then.join() === '1,0,0,1' ? 1 : 2),
    check: ({ first, then }) => (first.length !== 4 || then.length !== 4 ? 'each matrix needs four numbers, row by row' : undefined),
    parts: ({ first, then }, z) => {
      const last = then.join() === '1,0,0,1' ? 1 : 2, stages = ([[1, 0, 0, 1], first, [then[0]! * first[0]! + then[1]! * first[2]!, then[0]! * first[1]! + then[1]! * first[3]!, then[2]! * first[0]! + then[3]! * first[2]!, then[2]! * first[1]! + then[3]! * first[3]!].map(neat)] as M[]).slice(0, last + 1), final = stages[last]!
      const corners = stages.flatMap((m) => ([[1, 0], [0, 1], [1, 1]] as const).map((v) => on(m, v))), all = [[0, 0] as const, ...corners], pad = Math.max(0.5, Math.max(...all.flat().map(Math.abs)) * 0.16)
      const box = [0, 1].map((i) => { const vs = all.map((v) => v[i]!); return [Math.min(...vs) - pad, Math.max(...vs) + pad] as const })
      const word = [z('原来的样子', 'before'), last === 1 ? z('矩阵搬过以后', 'after the matrix') : z('第一个矩阵搬过以后', 'after the first matrix'), z('再用第二个搬一次', 'then the second one')]
      return [
        p('axes', 'plane', { x: [...box[0]!], y: [box[1]![0] - pad * 1.2, box[1]![1]], xLabel: 'x', yLabel: 'y', equal: true }),
        p('poly', 'ghost', { points: ['0,0', '1,0', '1,1', '0,1'], tone: 'muted', dash: true, show: 1 }),
        ...stages.flatMap((m, k): Part[] => {
          const [e1, e2, far] = [on(m, [1, 0]), on(m, [0, 1]), on(m, [1, 1])], when = k < last ? { show: k, hide: k + 1 } : { show: last }, name = (v: readonly number[]): string => `({${v[0]!}}, {${v[1]!}})`
          return [
            p('poly', `cell${k}`, { points: ['0,0', e1.join(), far.join(), e2.join()], fill: true, tone: 'blue', ...when }), p('poly', `F${k}`, { points: F.map((v) => on(m, v).join()), fill: true, tone: 'violet', ...when }),
            ...(Math.hypot(...e1) > 1e-9 ? [p('arrow', `e1_${k}`, { x: 0, y: 0, x2: e1[0], y2: e1[1], tone: 'hot', thick: true, ...when }), p('text', `n1_${k}`, { x: e1[0], y: e1[1], side: e1[1] < 0 ? 'below' : 'above', text: 'e_1 → ' + name(e1), tone: 'hot', ...when })] : []),
            ...(Math.hypot(...e2) > 1e-9 ? [p('arrow', `e2_${k}`, { x: 0, y: 0, x2: e2[0], y2: e2[1], tone: 'green', thick: true, ...when }), p('text', `n2_${k}`, { x: e2[0], y: e2[1], side: e2[1] < 0 ? 'below' : 'above', text: 'e_2 → ' + name(e2), tone: 'green', ...when })] : []),
            p('text', `say${k}`, { x: (box[0]![0] + box[0]![1]) / 2, y: box[1]![0] - pad * 0.7, text: word[k]!, tone: 'ink', ...when }),
          ]
        }),
        p('read', 'det', { is: neat(final[0]! * final[3]! - final[1]! * final[2]!), text: z('面积变成几倍（负的是翻了面）', 'area factor (negative: turned over)'), show: last, ask: true }),
      ]
    },
  }),
  material<{ A: string[]; B: string[] }>({
    name: 'row-times-column', title: ['矩阵相乘：行乘列', 'Matrix product: row times column'], course: 'linear algebra',
    cue: /行乘(?:以)?列|矩阵(?:的)?乘(?:法|积)|两个矩阵相乘|矩阵相乘|matrix (?:multiplication|product)|multiply(?:ing)? (?:two )?matrices|row (?:times|by) column/i,
    shows: 'B stands above, A on the left, the product where they cross: each step takes one row of A and one column of B and adds the products for that cell',
    inputs: { A: { value: ['1 2', '3 4'], most: 3, is: 'rows of A, such as "1 2"' }, B: { value: ['5 6', '7 8'], most: 3, is: 'rows of B' } }, end: ({ A, B }) => A.length * rowOf(B[0]!).length,
    check: ({ A, B }) => { const [a, b] = [grid(A), grid(B)]; return !even(a) || !even(b) || a[0]!.length > 3 || b[0]!.length > 3 ? 'write each row as numbers with spaces, up to 3 by 3, all rows equally long' : a[0]!.length !== b.length ? `A has ${a[0]!.length} columns and B has ${b.length} rows, so they cannot be multiplied` : undefined },
    parts: ({ A, B }, z) => {
      const [a, b] = [grid(A), grid(B)], m = a.length, k = b.length, n = b[0]!.length, gap = 0.45
      const cell = (id: string, x: number, y: number, text: string, more = {}): Part => p('box', id, { x, y, w: 1, h: 0.82, square: true, text, ...more }), ax = (j: number): number => j - k - gap, by = (i: number): number => (k - i) * 0.82 - 0.41 + gap, cx = (j: number): number => j, cy = (i: number): number => -i * 0.82 - 0.41
      const s = (v: number): string => String(v).replace('-', '−'), wrap = (v: number): string => (v < 0 ? `(${s(v)})` : s(v))
      return [
        p('space', 'sheet', { x: [-k - gap - 1.1, n + 0.2], y: [-m * 0.82 - 0.95, k * 0.82 + gap + 0.5] }),
        p('text', 'nameA', { x: ax(0) - 0.8, y: cy((m - 1) / 2), text: 'A', tone: 'blue', big: true }), p('text', 'nameB', { x: -0.95, y: by((k - 1) / 2), text: 'B', tone: 'green', big: true }),
        ...a.flatMap((row, i) => row.map((v, j) => cell(`a${i}_${j}`, ax(j), cy(i), s(v)))), ...b.flatMap((row, i) => row.map((v, j) => cell(`b${i}_${j}`, cx(j), by(i), s(v), { tone: 'green' }))),
        ...range(m * n).flatMap((t) => {
          const i = Math.floor(t / n), j = t % n, terms = a[i]!.map((v, q) => [v, b[q]![j]!] as const), sum = neat(terms.reduce((total, [x, y]) => total + x * y, 0)), when = { show: t + 1, ...(t + 1 < m * n ? { hide: t + 2 } : {}) }
          return [
            p('box', `c${i}_${j}`, { x: cx(j), y: cy(i), w: 1, h: 0.82, square: true, text: `{${sum}}`, tone: 'hot', fill: true, show: t + 1 }),
            ...a[i]!.map((v, q) => cell(`ra${t}_${q}`, ax(q), cy(i), s(v), { fill: true, ...when })), ...b.map((row, q) => cell(`cb${t}_${q}`, cx(j), by(q), s(row[j]!), { tone: 'green', fill: true, ...when })),
            p('text', `say${t}`, { x: (n - k - gap - 1) / 2, y: -m * 0.82 - 0.6, text: terms.map(([x, y]) => `${wrap(x)}×${wrap(y)}`).join(' + ') + ` = {${sum}}`, tone: 'hot', ...when }),
          ]
        }),
        ...range(m * n).map((t) => cell(`o${t}`, cx(t % n), cy(Math.floor(t / n)), '', { tone: 'muted', dash: true, hide: t + 1 })),
        p('read', 'last', { is: neat(a[m - 1]!.reduce((total, v, q) => total + v * b[q]![n - 1]!, 0)), text: z(`第 ${m} 行第 ${n} 列`, `row ${m}, column ${n}`), show: m * n, ask: true }),
      ]
    },
  }),
  material<{ u: number[]; v: number[] }>({
    name: 'drop-shadow', title: ['投影和施密特正交化', 'Projection and Gram–Schmidt'], course: 'linear algebra',
    cue: /施密特(?:正交|过程|方法)|正交化|正交(?:投影|分解|基)|投影向量|内积.{0,12}(?:投影|夹角)|gram[-–\s]*schmidt|orthogonal(?:iz|is|ity| projection| basis)|project(?:ion|ing)? (?:of .{1,12} )?onto/i,
    shows: 'v and its shadow on u, then v with that shadow taken away: what is left stands at a right angle to u',
    inputs: { u: { value: [3, 1], most: 2, is: 'vector u as [x,y]' }, v: { value: [1, 3], most: 2, is: 'vector v as [x,y]' } }, end: 2,
    check: ({ u, v }) => two(u, 'u') ?? two(v, 'v') ?? (Math.hypot(...u) < 1e-9 ? 'u must not be zero' : Math.abs(u[0]! * v[1]! - u[1]! * v[0]!) < 1e-9 ? 'u and v lie on one line, so nothing is left after taking the shadow away' : undefined),
    parts: ({ u, v }, z) => {
      const [u1, u2] = u as [number, number], [v1, v2] = v as [number, number], k = (u1 * v1 + u2 * v2) / (u1 * u1 + u2 * u2), q = [neat(k * u1), neat(k * u2)] as const, w = [neat(v1 - q[0]), neat(v2 - q[1])] as const
      const reach = roomy(Math.max(2, ...[u1, u2, v1, v2, ...q, ...w].map(Math.abs)) * 1.12), zero = Math.abs(k) < 1e-9, lu = Math.hypot(u1, u2), lw = Math.hypot(...w), s = reach * 0.07
      return [
        p('axes', 'plane', { x: [-reach, reach], y: [-reach, reach], xLabel: 'x', yLabel: 'y', equal: true, bare: true }),
        p('curve', 'line', { x: `${u1}*t`, y: `${u2}*t`, t: [-3 * reach / lu, 3 * reach / lu], tone: 'muted', thin: true }),
        p('arrow', 'u', { x: 0, y: 0, x2: u1, y2: u2, text: 'u', tone: 'blue', thick: true }), p('arrow', 'v', { x: 0, y: 0, x2: v1, y2: v2, text: 'v', tone: 'green', thick: true }),
        ...(zero ? [] : [p('line', 'down', { x: v1, y: v2, x2: q[0], y2: q[1], tone: 'muted', dash: true, show: 1 }), p('arrow', 'shadow', { x: 0, y: 0, x2: q[0], y2: q[1], text: z('影子 {k}u', 'shadow {k}u').replace('{k}', `{${neat(k)}}`), tone: 'hot', thick: true, show: 1 })]),
        p('poly', 'corner', { points: [[q[0] + u1 / lu * s, q[1] + u2 / lu * s], [q[0] + u1 / lu * s + w[0] / lw * s, q[1] + u2 / lu * s + w[1] / lw * s], [q[0] + w[0] / lw * s, q[1] + w[1] / lw * s]].map((one) => one.join()), open: true, tone: 'ink', show: 1 }),
        p('arrow', 'rest', { x: 0, y: 0, x2: w[0], y2: w[1], text: z('剩下的 w', 'what is left, w'), tone: 'violet', thick: true, show: 2 }),
        p('read', 'k', { is: neat(k), text: z('影子是 u 的几倍', 'shadow as a multiple of u'), show: 1, ask: true }), p('read', 'dot', { is: neat(Math.abs(u1 * w[0] + u2 * w[1]) < 1e-6 ? 0 : u1 * w[0] + u2 * w[1]), text: 'u · w', show: 2 }),
      ]
    },
  }),
  material<{ m: number[]; angle: number }>({
    name: 'eigen-arrows', title: ['特征向量：哪些方向只伸缩、不转向', 'Eigenvectors: directions that only stretch'], course: 'linear algebra',
    cue: /特征(?:值|向量|矢量|根|多项式|子空间|空间|分解)|本征(?:值|向量|矢量|方向)|(?:矩阵|相似).{0,4}对角化|相似矩阵|eigen(?:value|vector|space|direction|decomposition)|diagonali[sz](?:e|able|ation|ing)/i,
    shows: 'an arrow v and where the matrix sends it. Turn v round the circle: almost everywhere Av points another way, and only along the eigenvectors both lie on one line, λ times as long',
    inputs: { m: { value: [2, 1, 1, 2], most: 4, is: 'the 2×2 matrix, row by row [a,b,c,d]' }, angle: num(15, 0, 360, ['v 的方向', 'direction of v'], { step: 1, unit: '°', opt: true }) }, end: 1,
    check: ({ m }) => (m.length !== 4 ? 'the matrix needs four numbers, row by row' : m.every((v) => v === 0) ? 'this matrix sends everything to zero' : undefined),
    parts: ({ m, angle }, z) => {
      const [a, b, c, d] = m as [number, number, number, number], mid = (a + d) / 2, gap = ((a - d) / 2) ** 2 + b * c, flat = Math.abs(gap) < 1e-12, all = flat && Math.abs(b) < 1e-12 && Math.abs(c) < 1e-12, l = gap < -1e-12 ? [] : flat ? [mid] : [mid + Math.sqrt(gap), mid - Math.sqrt(gap)]
      const way = (v: number): [number, number] => { const [x, y] = Math.abs(b) + Math.abs(v - a) > 1e-9 ? [b, v - a] : Math.abs(c) + Math.abs(v - d) > 1e-9 ? [v - d, c] : [1, 0], r = Math.hypot(x, y), s = y < -1e-9 || (Math.abs(y) < 1e-9 && x < 0) ? -1 : 1; return [s * x / r, s * y / r] }
      const A = ([x, y]: readonly [number, number]): [number, number] => [a * x + b * y, c * x + d * y], t = angle * Math.PI / 180, v: [number, number] = [Math.cos(t), Math.sin(t)], w = A(v), ring = range(73).map((i) => i * Math.PI / 36).map((q) => A([Math.cos(q), Math.sin(q)])), reach = roomy10(Math.max(1, ...ring.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y)))) * 1.3), long = Math.hypot(...w), off = long < 1e-9 ? 0 : Math.acos(Math.max(-1, Math.min(1, (v[0] * w[0] + v[1] * w[1]) / long))) * 180 / Math.PI, tones = ['hot', 'green'] as const
      const line = ([x, y]: readonly [number, number]): { x: number; y: number; x2: number; y2: number } => { const k = reach / Math.max(Math.abs(x), Math.abs(y)); return { x: neat(-x * k), y: neat(-y * k), x2: neat(x * k), y2: neat(y * k) } }, sub = ['₁', '₂'], tip = (q: readonly [number, number]): string => (q[1] < 0 ? 'below' : 'above'), near = Math.hypot(v[0] - w[0], v[1] - w[1]) < reach * 0.16
      return [
        p('axes', 'plane', { x: [-reach, reach], y: [-reach, reach], xLabel: 'x', yLabel: 'y', equal: true }), p('circle', 'round', { x: 0, y: 0, r: 1, tone: 'muted', dash: true }), p('poly', 'image', { points: ring.map(([x, y]) => `${neat(x)},${neat(y)}`), open: true, tone: 'blue', thin: true }),
        ...(all ? [] : l.flatMap((v, i) => { const q = way(v), { x2, y2 } = line(q); return [p('line', `way${i}`, { ...line(q), tone: tones[i]!, dash: true, show: 1 }), p('text', `n${i}`, { x: neat(x2 * 0.84), y: neat(y2 * 0.84), side: q[0] < 0 ? 'left' : 'right', text: `λ${l.length > 1 ? sub[i]! : ''} = ${said(short(v))}`, tone: tones[i]!, show: 1 })] })),
        ...(long > 1e-9 ? [p('arrow', 'image1', { x: 0, y: 0, x2: neat(w[0]), y2: neat(w[1]), tone: 'blue', thick: true }), p('text', 'nAv', { x: neat(w[0]), y: neat(w[1]), side: tip(w), text: near ? 'v, Av' : 'Av', tone: 'blue' })] : []), p('arrow', 'v', { x: 0, y: 0, x2: neat(v[0]), y2: neat(v[1]), tone: 'ink', thick: true }), ...(near ? [] : [p('text', 'nv', { x: neat(v[0]), y: neat(v[1]), side: tip(v), text: 'v', tone: 'ink' })]),
        p('dot', 'grip', { x: 'cosd(angle)', y: 'sind(angle)', tone: 'ink', hollow: true, move: ['angle'] }), p('read', 'off', { is: short(off > 90 ? 180 - off : off, 3), text: z('v 和 Av 差', 'between v and Av'), unit: '°' }),
        ...(l.length ? l.map((v, i) => p('read', `l${i + 1}`, { is: short(v), text: 'λ' + (l.length > 1 ? sub[i]! : ''), show: 1, ...(i ? {} : { ask: true }) })) : [p('read', 'none', { is: 0, text: z('不转向的方向', 'directions that keep their line'), options: [z('一个也没有', 'none'), ' '], show: 1, ask: true })]),
        ...(all ? [p('read', 'every', { is: 0, text: z('不转向的方向', 'directions that keep their line'), options: [z('每个方向都是', 'every one'), ' '], show: 1 })] : l.map((v, i) => { const q = whole(way(v)); return p('read', `w${i + 1}`, { is: 0, text: z('方向', 'along') + (l.length > 1 ? sub[i]! : ''), options: [`(${q.map(said).join(', ')})`, ' '], show: 1 }) })),
      ]
    },
  }),
  material<{ a: number; b: number; c: number }>({
    name: 'quadratic-axes', title: ['二次型的主轴', 'Principal axes of a quadratic form'], course: 'linear algebra',
    cue: /二次型|主轴定理|正定(?:矩阵|性)?|合同(?:变换|矩阵)|标准形.{0,10}(?:椭圆|双曲)|quadratic forms?\b|principal ax[ie]s (?:theorem|of (?:the|a) (?:quadratic|conic|ellips|form))|positive[- ]definite/i,
    shows: 'the curve ax² + 2bxy + cy² = 1, then its own axes, which are the eigenvectors: along each one the distance to the curve is 1/√λ',
    inputs: { a: num(2, -5, 5, ['a', 'a'], { step: 0.5 }), b: num(1, -5, 5, ['b', 'b'], { step: 0.5 }), c: num(2, -5, 5, ['c', 'c'], { step: 0.5 }) }, end: 1,
    check: ({ a, b, c }) => { const mid = (a + c) / 2, half = Math.hypot((a - c) / 2, b); return mid + half < 0.05 ? 'ax² + 2bxy + cy² = 1 has no points with these values' : Math.abs(mid - half) < 0.04 ? 'one eigenvalue is zero here, so the curve is two parallel lines. Change a, b or c a little' : undefined },
    parts: ({ a, b, c }, z) => {
      const mid = (a + c) / 2, half = Math.hypot((a - c) / 2, b), [l1, l2] = [neat(mid + half), neat(mid - half)], way = Math.abs(b) < 1e-9 ? (a >= c ? 0 : Math.PI / 2) : Math.atan2(l1 - a, b), [cos, sin] = [neat(Math.cos(way)), neat(Math.sin(way))]
      const [r1, r2] = [neat(1 / Math.sqrt(l1)), neat(1 / Math.sqrt(Math.abs(l2)))], round = l2 > 0, reach = roomy10((round ? Math.max(r1, r2) : Math.max(r1, r2) * 2) * 1.25), far = 2.2
      const turn = (x: string, y: string): { x: string; y: string } => ({ x: `(${cos})*(${x})-(${sin})*(${y})`, y: `(${sin})*(${x})+(${cos})*(${y})` }), long = reach * 1.6
      return [
        p('axes', 'plane', { x: [-reach, reach], y: [-reach, reach], xLabel: 'x', yLabel: 'y', equal: true }),
        ...(round ? [p('curve', 'shape', { ...turn(`${r1}*cos(t)`, `${r2}*sin(t)`), t: [0, 2 * Math.PI], thick: true })]
          : [1, -1].map((side) => p('curve', side > 0 ? 'shape' : 'other', { ...turn(`${side}*${r1}*(exp(t)+exp(-t))/2`, `${r2}*(exp(t)-exp(-t))/2`), t: [-far, far], thick: true }))),
        p('curve', 'axis1', { ...turn('t', '0'), t: [-long, long], tone: 'hot', dash: true, show: 1 }), p('curve', 'axis2', { ...turn('0', 't'), t: [-long, long], tone: 'green', dash: true, show: 1 }),
        p('arrow', 'half1', { x: 0, y: 0, x2: neat(r1 * cos), y2: neat(r1 * sin), text: '1/√λ_1', tone: 'hot', thick: true, show: 1 }), ...(round ? [p('arrow', 'half2', { x: 0, y: 0, x2: neat(-r2 * sin), y2: neat(r2 * cos), text: '1/√λ_2', tone: 'green', thick: true, show: 1 })] : []),
        p('read', 'l1', { is: l1, text: 'λ_1', show: 1, ask: true }), p('read', 'l2', { is: l2, text: 'λ_2', show: 1 }),
        p('read', 'kind', { is: round ? 0 : 1, text: z('这是', 'this is'), options: z('正定，椭圆|不定，双曲线', 'positive definite, an ellipse|indefinite, a hyperbola').split('|'), show: 1 }),
      ]
    },
  }),
  material<{ rows: string[] }>({
    name: 'expand-row', title: ['三阶行列式按第一行展开', 'A 3×3 determinant along its first row'], course: 'linear algebra',
    cue: /(?:按行|按列|按第.{1,3}行|按第.{1,3}列).{0,4}展开|代数余子式|余子式|三阶行列式|cofactor|minors? (?:of|expansion)|(?:3\s*[x×]\s*3|three by three) determinant/i,
    shows: 'each number of the first row in turn: its row and column are crossed out, the four numbers left make a small determinant, and the signs go + − +',
    inputs: { rows: { value: ['2 1 3', '0 4 1', '5 2 1'], most: 3, is: 'the three rows, such as "2 1 3"' } }, end: 4,
    check: ({ rows }) => { const g = grid(rows); return g.length === 3 && even(g) && g[0]!.length === 3 ? undefined : 'write three rows of three numbers each' },
    parts: ({ rows }, z) => {
      const g = grid(rows), s = (v: number): string => String(v).replace('-', '−'), wrap = (v: number): string => (v < 0 ? `(${s(v)})` : s(v))
      const terms = [0, 1, 2].map((j) => { const [l, r] = [0, 1, 2].filter((one) => one !== j) as [number, number], minor = neat(g[1]![l]! * g[2]![r]! - g[1]![r]! * g[2]![l]!); return { l, r, minor, sign: j % 2 ? '−' : '+', worth: neat((j % 2 ? -1 : 1) * g[0]![j]! * minor) } })
      return [
        p('space', 'sheet', { x: [-0.7, 6.9], y: [-3.4, 0.7] }),
        ...g.flatMap((row, i) => row.map((v, j) => p('box', `c${i}_${j}`, { x: j, y: -i, w: 1, h: 1, square: true, text: s(v) }))),
        ...terms.flatMap(({ l, r, minor, sign, worth }, j): Part[] => { const when = { show: j + 1, ...(j < 2 ? { hide: j + 2 } : { hide: 4 }) }; return [
          p('box', `pick${j}`, { x: j, y: 0, w: 1, h: 1, square: true, text: s(g[0]![j]!), fill: true, tone: 'hot', ...when }),
          ...[1, 2].flatMap((i) => [l, r].map((q) => p('box', `m${j}_${i}_${q}`, { x: q, y: -i, w: 1, h: 1, square: true, text: s(g[i]![q]!), fill: true, tone: 'green', ...when }))),
          ...[[l, 0], [r, 0], [j, -1], [j, -2]].map(([x, y], i) => p('line', `out${j}_${i}`, { x: x! - 0.3, y: y! - 0.3, x2: x! + 0.3, y2: y! + 0.3, tone: 'muted', thin: true, ...when })),
          p('text', `term${j}`, { x: 3.05, y: -j * 0.9 - 0.1, side: 'right', text: `${sign} ${wrap(g[0]![j]!)} × ${wrap(minor)} = {${worth}}`, tone: 'hot', show: j + 1 }),
          p('text', `say${j}`, { x: 3.1, y: -3.1, text: `${wrap(g[1]![l]!)}×${wrap(g[2]![r]!)} − ${wrap(g[1]![r]!)}×${wrap(g[2]![l]!)} = ${s(minor)}`, tone: 'green', ...when }),
        ] }),
        p('read', 'det', { is: neat(terms.reduce((sum, { worth }) => sum + worth, 0)), text: z('行列式', 'determinant'), show: 4, ask: true }),
      ]
    },
  }),
]
/** 曲线常常不到一格大，坐标轴也得跟着小下来。 */
function roomy10(n: number): number { return n >= 2 ? roomy(n) : [0.5, 0.8, 1, 1.2, 1.5, 2].find((one) => one >= n) ?? 2 }
