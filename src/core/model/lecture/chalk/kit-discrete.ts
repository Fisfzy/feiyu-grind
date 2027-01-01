/** 离散数学：真值表、哈斯图、按余数分组、运算表、鸽笼、递归树、三个集合。 */
import { circuitStyle, namesIn, piecesIn, readLogic, rowsOf, truth, wordLogic } from './kit-logic'
import { neat, num, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

type Less = (a: string, b: string) => boolean
/** 谁在谁下面：整除、包含，或者照给出来的几对推全。 */
export function orderOf(items: readonly string[], how: string, pairs: readonly string[]): { less: Less; bad: string | undefined } {
  if (how === 'divides') return { less: (a, b) => a !== b && Number(b) % Number(a) === 0, bad: items.every((one) => Number.isInteger(Number(one)) && Number(one) > 0) ? undefined : 'divides needs whole numbers above 0' }
  const set = (text: string): string[] => [...text.replace(/[{}∅,，\s]/g, '')]
  if (how === 'subset') return { less: (a, b) => a !== b && set(a).every((c) => set(b).includes(c)), bad: undefined }
  const up = new Map(items.map((one) => [one, new Set<string>()])), links = pairs.map((one) => one.split(/[<≤>]/).map((v) => v.trim()))
  if (!links.length || links.some((one) => one.length !== 2 || one.some((v) => !up.has(v)))) return { less: () => false, bad: 'write every pair as "a<b" with names from items' }
  for (const [a, b] of links as [string, string][]) up.get(a)!.add(b)
  for (const k of items) for (const i of items) if (up.get(i)!.has(k)) for (const j of up.get(k)!) up.get(i)!.add(j)
  return { less: (a, b) => up.get(a)!.has(b), bad: items.some((one) => up.get(one)!.has(one)) ? 'these pairs run in a circle, so this is not an order' : undefined }
}
const coprime = (a: number, b: number): boolean => { let [x, y] = [a, b]; while (y) [x, y] = [y, x % y]; return x === 1 }

export const DISCRETE: readonly Material[] = [
  material<{ rule: string }>({
    name: 'truth-table', title: ['一列列算出真值表', 'A truth table column by column'], course: 'discrete math',
    cue: /真值表|重言式|永真式|逻辑等价|蕴[含涵]|命题公式|逆否命题|德摩根|布尔(?:表达|函数|代数)|逻辑(?:表达|函数)式|truth table|tautolog|logical(?:ly)? equivalen|contrapositive|de morgan|boolean (?:expression|function|algebra)/i,
    shows: 'every case of the inputs in a row, then one column for each part of the formula from the inside out, and last the whole formula',
    inputs: { rule: { value: 'p -> q', is: 'formula with up to 3 letters. Logic: "(p and not q) -> r". Circuits: "A\'B+C"' } }, end: ({ rule }) => { try { return piecesIn(readLogic(rule)).length } catch { return 1 } },
    check: ({ rule }) => { try { const one = readLogic(rule), many = piecesIn(one).length; return namesIn(one).length > 3 ? 'at most 3 letters fit in the table' : many < 1 ? 'the formula needs at least one operation' : many > 6 ? 'the formula has too many parts for one table. Split it' : undefined } catch { return 'rule cannot be read. Write it like "(p and not q) -> r" or "A\'B+C"' } },
    parts: ({ rule }, z) => {
      const one = readLogic(rule), circuit = circuitStyle(rule), names = namesIn(one), columns = piecesIn(one), rows = rowsOf(names), last = columns.length
      const mark = (yes: boolean): string => (circuit ? (yes ? '1' : '0') : z(yes ? '真' : '假', yes ? 'T' : 'F')), words = columns.map((part) => wordLogic(part, circuit)), wide = [...names.map(() => 1), ...words.map((text) => Math.max(1.2, [...text].length * 0.27 + 0.45))]
      const at = wide.map((w, i) => wide.slice(0, i).reduce((a, b) => a + b, 0) + w / 2), h = 0.62, always = rows.every((row) => truth(one, row)), never = rows.every((row) => !truth(one, row))
      const column = (k: number, text: string, value: (row: (typeof rows)[number]) => boolean, when: Record<string, number>, hot: boolean): Part[] => [
        p('text', `head${k}`, { x: at[k]!, y: 0, text, tone: hot ? 'hot' : 'ink', ...when }),
        ...rows.map((row, i) => p('box', `v${k}_${i}`, { x: at[k]!, y: -(i + 1) * h, w: wide[k]!, h, square: true, text: mark(value(row)), fill: value(row), tone: hot ? 'hot' : k < names.length ? 'muted' : 'blue', ...when }))]
      return [
        p('space', 'sheet', { x: [-0.1, Math.max(4, wide.reduce((a, b) => a + b, 0)) + 0.1], y: [-(rows.length + 0.6) * h, 0.35] }),
        ...names.flatMap((name, k) => column(k, name, (row) => row[name]!, {}, false)), ...columns.flatMap((part, i) => column(names.length + i, words[i]!, (row) => truth(part, row), { show: i + 1 }, i === last - 1)),
        p('read', 'count', { is: rows.filter((row) => truth(one, row)).length, text: z(circuit ? '有几行是 1' : '有几种情形为真', circuit ? 'rows with 1' : 'true cases'), show: last, ask: true }),
        p('read', 'kind', { is: always ? 0 : never ? 1 : 2, text: z('这条式子', 'the formula is'), options: z('永远为真|永远为假|有真有假', 'always true|always false|sometimes true').split('|'), show: last }),
      ]
    },
  }),
  material<{ items: string[]; how: string; pairs: string[] }>({
    name: 'hasse', title: ['哈斯图：谁排在谁上面', 'Hasse diagram'], course: 'discrete math',
    cue: /哈斯图|偏序(?:关系|集)?|极大元|极小元|上确界|下确界|拓扑排序|整除关系|hasse|partial(?:ly)? order|poset|(?:maxi|mini)mal elements?|topological (?:sort|order)/i,
    shows: 'an order as layers: a line goes up only to the next one above, whatever follows from two steps is left out. Top ends are maximal, bottom ends minimal',
    inputs: { items: { value: ['1', '2', '3', '4', '6', '12'], most: 12, is: 'the things to order' }, how: { value: 'divides', pick: ['divides', 'subset', 'pairs'], is: 'subset: items like "ab", "∅"' }, pairs: { value: ['1<2', '2<4'], opt: true, most: 24, is: 'give it when how is pairs: "a<b"', need: ({ how }) => how === 'pairs' } }, end: 1,
    check: ({ items, how, pairs }) => (new Set(items).size !== items.length ? 'an item is there twice' : orderOf(items, how, pairs).bad),
    parts: ({ items, how, pairs }, z) => {
      const { less } = orderOf(items, how, pairs), memo = new Map<string, number>()
      const level = (one: string): number => { const old = memo.get(one); if (old !== undefined) return old; const made = Math.max(-1, ...items.filter((other) => less(other, one)).map(level)) + 1; memo.set(one, made); return made }
      const layers = range(Math.max(...items.map(level)) + 1).map((k) => items.filter((one) => level(one) === k)), links = items.flatMap((a) => items.filter((b) => less(a, b) && !items.some((m) => less(a, m) && less(m, b))).map((b) => [a, b] as const))
      // 每层照下面连着谁来排左右，线少交叉
      const spot = new Map<string, number>(); for (const layer of layers) { const want = (one: string): number => { const below = links.filter(([, b]) => b === one).map(([a]) => spot.get(a)!); return below.length ? below.reduce((a, b) => a + b, 0) / below.length : layer.indexOf(one) - (layer.length - 1) / 2 }; [...layer].sort((a, b) => want(a) - want(b) || layer.indexOf(a) - layer.indexOf(b)).forEach((one, i) => spot.set(one, i - (layer.length - 1) / 2)) }
      const top = items.filter((one) => !items.some((other) => less(one, other))), low = items.filter((one) => !items.some((other) => less(other, one))), id = (one: string): string => `n${items.indexOf(one)}`, wide = Math.max(...layers.map((layer) => layer.length), 3)
      const node = (one: string, more: Record<string, number | string | boolean>, name = id(one)): Part => p('box', name, { x: spot.get(one)! * 1.5, y: level(one) * 1.35, w: Math.max(0.9, [...one].length * 0.24 + 0.4), h: 0.68, text: one, ...more })
      return [
        p('space', 'sheet', { x: [-wide * 0.75 - 0.3, wide * 0.75 + 0.3], y: [-0.55, (layers.length - 1) * 1.35 + 0.55] }),
        ...links.map(([a, b], i) => p('line', `l${i}`, { from: id(a), to: id(b), tone: 'ink' })), ...items.map((one) => node(one, {})),
        ...top.map((one, i) => node(one, { tone: 'hot', fill: true, show: 1 }, `top${i}`)), ...low.filter((one) => !top.includes(one)).map((one, i) => node(one, { tone: 'green', fill: true, show: 1 }, `low${i}`)),
        p('read', 'top', { is: top.length, text: z('极大的有几个（橙）', 'maximal ones (orange)'), show: 1, ask: true }), p('read', 'low', { is: low.length, text: z('极小的有几个', 'minimal ones'), show: 1 }), p('read', 'chain', { is: layers.length, text: z('最长的一串有几个', 'longest chain'), show: 1 }),
      ]
    },
  }),
  material<{ n: number; from: number; to: number }>({
    name: 'same-remainder', title: ['按余数分组：等价类', 'Classes with the same remainder'], course: 'discrete math',
    cue: /等价(?:类|关系|划分)|同余(?:类)?|剩余类|模\s*\d+\s*(?:同余|的)|商集|equivalence (?:class|relation)|congruen(?:t|ce)|residue class|modulo \d+/i,
    shows: 'whole numbers in a row, then sorted into boxes by what is left after dividing by n: numbers in one box differ by a multiple of n, and no number is in two boxes',
    inputs: { n: num(3, 2, 7, ['除以 n', 'modulus n'], { step: 1 }), from: num(0, -20, 20, ['从', 'from'], { step: 1 }), to: num(11, -19, 30, ['到', 'to'], { step: 1 }) }, end: 1,
    check: ({ from, to }) => (to <= from ? 'from has to be less than to' : to - from > 20 ? 'show at most 21 numbers' : undefined),
    parts: ({ n, from, to }, z) => {
      const all = range(Math.round(to - from) + 1, Math.round(from)), rest = (v: number): number => ((v % n) + n) % n, rows = Math.max(...range(n).map((r) => all.filter((v) => rest(v) === r).length)), s = (v: number): string => String(v).replace('-', '−'), tones = ['blue', 'hot', 'green', 'violet', 'ink', 'muted', 'blue'], line = Math.ceil(all.length / (all.length > 11 ? 2 : 1))
      const wide = Math.max(n * 1.25, line * 0.78), x = (r: number): number => (r - (n - 1) / 2) * 1.25
      return [
        p('space', 'sheet', { x: [-wide / 2 - 0.2, wide / 2 + 0.2], y: [-rows * 0.68 - 2.2, 0.6] }),
        ...all.map((v, i) => p('box', `v${i}`, { x: (i % line - (line - 1) / 2) * 0.78, y: -Math.floor(i / line) * 0.72, w: 0.68, h: 0.6, text: s(v), tone: tones[rest(v)]!, hide: 1 })), ...all.map((v, i) => p('box', `w${i}`, { x: (i % line - (line - 1) / 2) * 0.78, y: -Math.floor(i / line) * 0.72, w: 0.68, h: 0.6, text: s(v), tone: tones[rest(v)]!, fill: true, show: 1 })),
        ...range(n).flatMap((r) => { const mine = all.filter((v) => rest(v) === r); return [
          p('box', `bin${r}`, { x: x(r), y: -2.1 - rows * 0.34, w: 1.1, h: rows * 0.68, tone: tones[r]!, dash: true, show: 1 }), p('text', `name${r}`, { x: x(r), y: -1.72, text: z(`余 ${r}`, `rest ${r}`), tone: tones[r]!, show: 1 }),
          ...mine.map((v, k) => p('text', `in${r}_${k}`, { x: x(r), y: -2.45 - k * 0.68, text: s(v), tone: tones[r]!, show: 1 }))] }),
        p('read', 'boxes', { is: new Set(all.map(rest)).size, text: z('分成几组', 'classes'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ n: number; how: string; a: number; b: number }>({
    name: 'operation-table', title: ['运算表：是不是一个群', 'Operation table of a group'], course: 'discrete math',
    cue: /运算表|凯莱表|循环群|(?:模|剩余类).{0,8}(?:加法|乘法)群|单位元|逆元|cayley table|cyclic group|(?:additive|multiplicative) group|identity element|inverse element/i,
    shows: 'the table of a ∗ b for whole numbers mod n. Each row holds every element once; where the identity stands, the row and column are inverses',
    inputs: { n: num(5, 2, 9, ['模 n', 'modulus n'], { step: 1 }), how: { value: 'add', pick: ['add', 'times'], is: 'times keeps only the numbers with an inverse' }, a: num(2, 0, 8, ['行 a', 'row a'], { step: 1, opt: true }), b: num(4, 0, 8, ['列 b', 'column b'], { step: 1, opt: true }) }, end: 2,
    check: ({ n, how }) => (how === 'times' && n === 2 ? 'mod 2 the times table has just one element' : undefined),
    parts: ({ n, how, a, b }, z) => {
      const add = how === 'add', items = add ? range(n) : range(n - 1, 1).filter((v) => coprime(v, n)), put = (x: number, y: number): number => (add ? (x + y) % n : (x * y) % n), unit = add ? 0 : 1, m = items.length, near = (v: number): number => items.reduce((best, one) => (Math.abs(one - v) < Math.abs(best - v) ? one : best)), [i, j] = [near(a), near(b)].map((v) => items.indexOf(v)) as [number, number]
      const back = items.find((v) => put(items[i]!, v) === unit)!
      return [
        p('space', 'sheet', { x: [-1.6, m - 0.4], y: [-m + 0.4, 1.6] }), p('text', 'sign', { x: -1, y: 1, text: add ? '+' : '×', tone: 'ink', big: true }),
        ...items.flatMap((v, k) => [p('text', `top${k}`, { x: k, y: 1, text: String(v), tone: 'ink' }), p('text', `side${k}`, { x: -1, y: -k, text: String(v), tone: 'ink' })]),
        ...items.flatMap((x, r) => items.flatMap((y, c) => { const v = put(x, y), here = r === i && c === j; return [
          p('box', `c${r}_${c}`, { x: c, y: -r, w: 1, h: 1, square: true, text: here ? `{${v}}` : String(v), ...(here || v === unit ? { hide: here ? 1 : 2 } : {}) }),
          ...(here ? [p('box', 'pick', { x: c, y: -r, w: 1, h: 1, square: true, text: `{${v}}`, tone: 'hot', fill: true, show: 1, ...(v === unit ? { hide: 2 } : {}) })] : []),
          ...(v === unit ? [p('box', `unit${r}_${c}`, { x: c, y: -r, w: 1, h: 1, square: true, text: String(v), tone: 'green', fill: true, show: 2 })] : [])] })),
        p('read', 'value', { is: put(items[i]!, items[j]!), text: `${items[i]!} ${add ? '+' : '×'} ${items[j]!} (mod ${n})`, show: 1, ask: true }), p('read', 'back', { is: back, text: z(`${items[i]!} 的逆元`, `inverse of ${items[i]!}`), show: 2 }), p('read', 'order', { is: m, text: z('一共几个元素', 'elements in all'), show: 2 }),
      ]
    },
  }),
  material<{ things: number; boxes: number }>({
    name: 'pigeonholes', title: ['鸽笼原理', 'The pigeonhole principle'], course: 'discrete math',
    cue: /鸽(?:笼|巢)|抽屉原理|至少有(?:两|几)个.{0,10}(?:同一|相同)|pigeon ?hole/i,
    shows: 'things put into boxes as evenly as they can go: once each box has its share, the next one has to double up, so some box holds at least ⌈things ÷ boxes⌉',
    inputs: { things: num(10, 1, 40, ['几样东西', 'things'], { step: 1 }), boxes: num(4, 2, 13, ['几个盒子', 'boxes'], { step: 1 }) }, end: 1,
    parts: ({ things, boxes }, z) => {
      const base = Math.floor(things / boxes), extra = things % boxes, most = Math.ceil(things / boxes), rows = most, x = (i: number): number => i - (boxes - 1) / 2, h = rows * 0.42 + 0.3
      const dots = (i: number, from: number, to: number, tone: string, when: Record<string, number>): Part[] => range(to - from, from).map((k) => p('circle', `t${i}_${k}`, { x: x(i), y: 0.32 + k * 0.42, r: 0.13, fill: true, tone, ...when }))
      return [
        p('space', 'sheet', { x: [-Math.max(boxes, 4) / 2 - 0.1, Math.max(boxes, 4) / 2 + 0.1], y: [-0.75, h + 0.15] }),
        ...range(boxes).flatMap((i) => [p('box', `box${i}`, { x: x(i), y: h / 2, w: 0.82, h, square: true, tone: 'ink' }), ...dots(i, 0, base, 'blue', {}), ...(i < extra ? dots(i, base, base + 1, 'hot', { show: 1 }) : [])]),
        p('text', 'say', { x: 0, y: -0.42, text: extra ? z(`平均放，每盒 ${base} 个，还多 ${extra} 个`, `${base} each, and ${extra} left over`) : z(`平均放，正好每盒 ${base} 个`, `exactly ${base} each`), tone: 'ink' }),
        p('read', 'most', { is: most, text: z('总有一盒至少几个', 'some box holds at least'), show: 1, ask: true }),
      ]
    },
  }),
  material<{ a: number; b: number; d: number; n: number }>({
    name: 'recursion-levels', title: ['递归树：一层层加起来', 'Recursion tree, level by level'], course: 'discrete math',
    cue: /递归树|主定理|递推(?:式|关系).{0,14}(?:复杂度|T\()|T\(n\)\s*=|分治.{0,12}复杂度|recursion tree|master theorem|recurrence/i,
    shows: 'T(n) = a·T(n/b) + n^d as a tree: each level has a times as many pieces, each b times smaller, and the work of a level is written beside it',
    inputs: { a: num(2, 1, 8, ['分成几份 a', 'pieces a'], { step: 1 }), b: num(2, 2, 4, ['每份缩小 b', 'shrink by b'], { step: 1 }), d: num(1, 0, 3, ['自己那份 n^d', 'own work n^d'], { step: 1 }), n: num(64, 4, 4096, ['规模 n', 'size n'], { step: 4, opt: true }) }, end: 3,
    parts: ({ a, b, d, n }, z) => {
      const ratio = a / b ** d, depth = Math.max(1, Math.round(Math.log(n) / Math.log(b) + 1e-9)), W = 7, sum = range(depth + 1).reduce((total, k) => total + a ** k * (n / b ** k) ** d, 0), size = (k: number): string => `{${neat(n / b ** k)}}`, y = (k: number): number => -k * 1.25
      const spots = (k: number): number[] => range(a ** k).map((i) => (i + 0.5) / a ** k * W), rows = a ** 2 > 9 ? [0, 1, 2] : a ** 3 > 8 ? [0, 1, 2] : [0, 1, 2, 3]
      return [
        p('space', 'sheet', { x: [-0.2, W + 3.2], y: [y(rows.length - 1) - 1.25, 0.6] }),
        ...rows.flatMap((k) => { const w = Math.min(1.1, W / a ** k * 0.86), when = { show: Math.min(k, 2) }, bare = w < 0.5 || String(neat(n / b ** k)).length * 0.26 > w; return [
          ...spots(k).flatMap((x, i) => [p('box', `n${k}_${i}`, { x, y: y(k), w, h: 0.56, text: bare ? '' : size(k), square: w < 0.5, ...when }), ...(k ? [p('line', `l${k}_${i}`, { x: spots(k - 1)[Math.floor(i / a)]!, y: y(k - 1) - 0.28, x2: x, y2: y(k) + 0.28, tone: 'muted', thin: a ** k > 8, ...when })] : [])]),
          p('text', `work${k}`, { x: W + 0.35, y: y(k), side: 'right', text: (k ? `${a ** k}×` : '') + (d === 0 ? '1' : `${size(k)}${d === 1 ? '' : '^' + String(d)}`) + (k === 0 && d < 2 ? '' : ` = {${neat(a ** k * (n / b ** k) ** d)}}`), tone: 'hot', ...when })] }),
        p('text', 'more', { x: W / 2, y: y(rows.length - 1) - 0.85, text: z(`…一共 ${depth + 1} 层`, `… ${depth + 1} levels in all`), tone: 'muted', show: 2 }),
        p('read', 'ratio', { is: neat(ratio), text: z('下一层的活是上一层的几倍', 'work of a level ÷ the level above'), show: 2, ask: true }),
        p('read', 'kind', { is: Math.abs(ratio - 1) < 1e-9 ? 0 : ratio < 1 ? 1 : 2, text: z('所以', 'so'), options: z('每层一样多，乘上层数|最上面那层说了算|最下面那层说了算', 'every level costs the same|the top level decides|the bottom level decides').split('|'), show: 3 }),
        p('read', 'sum', { is: neat(sum), text: z('全部加起来', 'all levels together'), show: 3 }),
      ]
    },
  }),
  material<{ names: string[]; one: number[]; two: number[]; three: number; all: number }>({
    name: 'three-sets', title: ['三个集合的容斥', 'Inclusion–exclusion with three sets'], course: 'discrete math',
    cue: /容斥|三个集合|三(?:项|门|种)都(?:会|选|参加|喜欢)|inclusion[-–\s]*exclusion|three sets/i,
    shows: 'three circles with the number in each of the seven regions, worked out from the centre outwards: nobody is counted twice',
    inputs: { names: { value: ['A', 'B', 'C'], most: 3, opt: true, is: 'names of the three sets' }, one: { value: [20, 25, 18], most: 3, is: 'sizes of A, B, C' }, two: { value: [8, 6, 9], most: 3, is: 'sizes of A∩B, A∩C, B∩C' }, three: num(3, 0, 1000, ['三个都有', 'in all three'], { step: 1 }), all: num(0, 0, 100000, ['总人数', 'everybody'], { step: 1, opt: true, is: '0 when not given' }) }, end: 3,
    check: ({ names, one, two, three, all }) => { if (names.length !== 3 || one.length !== 3 || two.length !== 3) return 'names, one and two need three entries each'; const r = regions(one, two, three); return r.some((v) => v < 0) ? 'these sizes contradict each other: one region would hold fewer than nobody' : all > 0 && all < r.reduce((a, b) => a + b, 0) ? 'everybody is fewer than the three sets together' : undefined },
    parts: ({ names, one, two, three, all }, z) => {
      const [a, b, c, ab, ac, bc, abc] = regions(one, two, three) as [number, number, number, number, number, number, number], union = a + b + c + ab + ac + bc + abc, n = (v: number): string => `{${v}}`
      return [
        p('space', 'sheet', { x: [-3.6, 3.6], y: [-3.3, 3.1] }),
        p('circle', 'A', { x: -0.95, y: 0.6, r: 1.75, tone: 'blue', fill: true }), p('circle', 'B', { x: 0.95, y: 0.6, r: 1.75, tone: 'hot', fill: true }), p('circle', 'C', { x: 0, y: -1, r: 1.75, tone: 'green', fill: true }),
        p('text', 'nA', { x: -2.1, y: 2.35, text: `${names[0]!} ${one[0]!}`, tone: 'blue' }), p('text', 'nB', { x: 2.1, y: 2.35, text: `${names[1]!} ${one[1]!}`, tone: 'hot' }), p('text', 'nC', { x: 0, y: -3, text: `${names[2]!} ${one[2]!}`, tone: 'green' }),
        p('text', 'abc', { x: 0, y: 0.05, text: n(abc), tone: 'ink', show: 1 }), p('text', 'ab', { x: 0, y: 1.3, text: n(ab), tone: 'ink', show: 2 }), p('text', 'ac', { x: -1.05, y: -0.5, text: n(ac), tone: 'ink', show: 2 }), p('text', 'bc', { x: 1.05, y: -0.5, text: n(bc), tone: 'ink', show: 2 }),
        p('text', 'a', { x: -1.75, y: 0.95, text: n(a), tone: 'ink', show: 3 }), p('text', 'b', { x: 1.75, y: 0.95, text: n(b), tone: 'ink', show: 3 }), p('text', 'c', { x: 0, y: -1.85, text: n(c), tone: 'ink', show: 3 }),
        p('read', 'union', { is: union, text: z('至少在一个里的', 'in at least one'), show: 3, ask: true }), ...(all > 0 ? [p('read', 'none', { is: all - union, text: z('一个都不在的', 'in none'), show: 3 })] : []),
      ]
    },
  }),
]
function regions(one: readonly number[], [ab, ac, bc]: readonly number[], three: number): number[] {
  return [one[0]! - ab! - ac! + three, one[1]! - ab! - bc! + three, one[2]! - ac! - bc! + three, ab! - three, ac! - three, bc! - three, three]
}
