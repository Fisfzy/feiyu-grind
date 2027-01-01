/** 数字电路：把任意逻辑式搭成门电路。先变成一张图，再一列列排、走直角线。 */
import { type Logic,namesIn, readLogic, truth, wordLogic } from './kit-logic'
import { neat, p, range } from './kit-parts'
import { type Material,material } from './kit-types'
import type { Part } from './types'

type Op = 'in' | 'not' | 'and' | 'or' | 'xor' | 'nand' | 'nor' | 'xnor'
/** 一个输入或者一个门。`from` 是它的几只脚接着谁。 */
export interface Gate { readonly op: Op; readonly from: readonly number[]; readonly name: string; readonly rule: Logic }
export interface Net { readonly gates: readonly Gate[]; readonly outs: readonly { readonly name: string; readonly of: number }[] }
type Point = readonly [number, number]

/** `F = AB + C` 这样的几行读成一张网。后面的式子可以用前面起过的名字；一样的式子只搭一次。 */
export function netOf(lines: readonly string[], only: string, most: number): Net | string {
  const gates: Gate[] = [], seen = new Map<string, number>(), named = new Map<string, number>(), rules = new Map<string, Logic>(), outs: { name: string; of: number }[] = []
  const put = (op: Op, from: readonly number[], rule: Logic, name = ''): number => {
    const key = op === 'in' ? name : op + ':' + [...from].sort((a, b) => a - b).join(), old = seen.get(key)
    if (old !== undefined) return old
    seen.set(key, gates.length); gates.push({ op, from, name, rule }); return gates.length - 1
  }
  const list = (one: Logic, op: 'and' | 'or'): Logic[] => (one.op === op && only === 'any' ? [...list(one.a, op), ...list(one.b, op)] : [one])
  const open = (one: Logic): Logic => (one.op === 'var' ? rules.get(one.name) ?? one : one.op === 'not' ? { op: 'not', a: open(one.a) } : { ...one, a: open(one.a), b: open(one.b) })
  /** 只用与非（或非）门：`flip` 是要它的反。 */
  const pure = (one: Logic, flip: boolean): number => {
    const nand = only === 'nand', op = nand ? 'nand' : 'nor', rule: Logic = flip ? { op: 'not', a: one } : one, turn = (at: number, r: Logic): number => put(op, [at, at], r)
    if (one.op === 'not') return pure(one.a, !flip)
    if (one.op === 'var') { const at = named.get(one.name) ?? put('in', [], one, one.name); return flip ? turn(at, rule) : at }
    if (one.op === 'if') return pure({ op: 'or', a: { op: 'not', a: one.a }, b: one.b }, flip)
    if (one.op === 'iff') return pure({ op: 'xor', a: one.a, b: one.b }, !flip)
    if (one.op === 'xor') {
      const [a, b] = [pure(one.a, false), pure(one.b, false)], mid = put(op, [a, b], { op: 'not', a: { op: nand ? 'and' : 'or', a: one.a, b: one.b } }), side = (at: number, r: Logic): number => put(op, [at, mid], r)
      const made = put(op, [side(a, one.a), side(b, one.b)], nand ? one : { op: 'not', a: one })
      return flip === nand ? turn(made, rule) : made
    }
    // 与非门：两个都直接进，出来是与的反；要或，就把两个先反过来
    const direct = (one.op === 'and') === nand, made = put(op, [pure(one.a, !direct), pure(one.b, !direct)], direct ? { op: 'not', a: one } : one)
    return flip === direct ? made : turn(made, rule)
  }
  const build = (one: Logic): number => {
    if (one.op === 'var') return named.get(one.name) ?? put('in', [], one, one.name)
    if (one.op === 'not') {
      const inner = one.a, twin = ({ and: 'nand', or: 'nor', xor: 'xnor' } as const)[inner.op as 'and']
      if (inner.op === 'not') return build(inner.a)
      return twin ? put(twin, legs(inner), one) : put('not', [build(inner)], one)
    }
    if (one.op === 'if') return build({ op: 'or', a: { op: 'not', a: one.a }, b: one.b })
    if (one.op === 'iff') return put('xnor', [build(one.a), build(one.b)], one)
    return put(one.op, legs(one), one)
  }
  const legs = (one: Logic): number[] => {
    if (one.op !== 'and' && one.op !== 'or') return 'b' in one ? [build(one.a), build(one.b)] : []
    const parts = [...new Set(list(one, one.op).map(build))]
    // 一个门的脚不够用，就先并几个
    while (parts.length > most) { const few = parts.splice(0, 2); parts.push(put(one.op, few, { op: one.op, a: gates[few[0]!]!.rule, b: gates[few[1]!]!.rule })) }
    return parts
  }
  for (const [i, line] of lines.entries()) {
    const m = /^\s*([^=\s]{1,6})\s*=\s*(.+)$/.exec(line), name = m?.[1] ?? (lines.length > 1 ? `F${i + 1}` : 'F')
    let rule: Logic
    try { rule = readLogic((m?.[2] ?? line).trim()) } catch (error) { return (error as Error).message }
    const of = only === 'any' ? build(rule) : pure(rule, false)
    rules.set(name, open(rule)); named.set(name, of); outs.push({ name, of })
  }
  // 只当中间量用的名字不另外引出来
  const used = new Set(gates.flatMap(({ from }) => from)), last = outs.length > 1 ? outs.filter(({ of }, i) => i === outs.length - 1 || !used.has(of) || gates[of]!.op === 'in') : outs
  return { gates, outs: last }
}

interface Spot { readonly col: number; readonly of: number; readonly name?: string; readonly pins: readonly number[]; y: number }
export interface Plan { readonly cols: number; readonly at: ReadonlyMap<number, Point>; readonly outs: readonly { readonly name: string; readonly of: number; readonly at: Point }[]; readonly wires: readonly { readonly of: number; readonly points: readonly Point[]; readonly upTo: number }[]; readonly joints: readonly { readonly of: number; readonly at: Point; readonly upTo: number }[]; readonly xs: readonly number[]; readonly low: number; readonly high: number }
export const SIZE = { w: 1.42, h: 0.94 }
/** 门左边第 k 只脚在哪一格高。 */
const pinY = (n: number, k: number): number => (n < 2 ? 0 : ((n - 1) / 2 - k) * (n === 2 ? 0.42 : n === 3 ? 0.28 : 0.2))

/** 排版：每个门在它的输入右边一列，跨列的线在中间列占一行，所以线不会从门里穿过去。 */
export function planOf({ gates, outs }: Net): Plan {
  const depth = gates.map(() => 0)
  gates.forEach(({ op, from }, i) => { depth[i] = op === 'in' ? 0 : Math.max(...from.map((j) => depth[j]!)) + 1 })
  const last = Math.max(...outs.map(({ of }) => depth[of]!), ...depth) + 1, until = gates.map((_, i) => depth[i]!)
  gates.forEach(({ from }, i) => { for (const j of from) until[j] = Math.max(until[j]!, depth[i]! - 1) })
  for (const { of } of outs) until[of] = last - 1
  // 每一列有谁：门自己，或者只是路过的线
  const columns: Spot[][] = range(last + 1).map((col) => (col === last ? outs.map(({ name, of }) => ({ col, of, name, pins: [of], y: 0 })) : gates.flatMap((gate, i) => (depth[i] === col ? [{ col, of: i, pins: gate.from, y: 0 }] : depth[i]! < col && until[i]! >= col ? [{ col, of: i, pins: [i], y: 0 }] : []))))
  const names = gates.map(({ name }) => name), isGate = (one: Spot): boolean => one.col > 0 && one.col < last && depth[one.of] === one.col, tall = (one: Spot): number => (isGate(one) ? 1.5 : one.col === 0 || one.col === last ? 0.95 : 0.5)
  columns[0]!.sort((a, b) => names[a.of]!.localeCompare(names[b.of]!))
  const settle = (list: Spot[], want: (one: Spot) => number): void => {
    // 照想去的高度排，挤的时候互相让开
    const gap = list.map((one, i) => (i ? (tall(list[i - 1]!) + tall(one)) / 2 : 0)), off = gap.reduce<number[]>((out, g) => [...out, (out.at(-1) ?? 0) + g], []), blocks: { sum: number; n: number }[] = []
    for (const [i, one] of list.entries()) { blocks.push({ sum: want(one) + off[i]!, n: 1 }); while (blocks.length > 1 && blocks.at(-2)!.sum / blocks.at(-2)!.n < blocks.at(-1)!.sum / blocks.at(-1)!.n) { const b = blocks.pop()!, a = blocks.pop()!; blocks.push({ sum: a.sum + b.sum, n: a.n + b.n }) } }
    let i = 0
    for (const { sum, n } of blocks) for (let k = 0; k < n; k += 1, i += 1) list[i]!.y = sum / n - off[i]!
  }
  const source = (of: number, col: number): number => columns[col - 1]!.find((one) => one.of === of)!.y, mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length
  const pull = (one: Spot): number => mean(one.pins.map((of, k) => source(of, one.col) - (isGate(one) ? pinY(one.pins.length, k) : 0)))
  const push = (one: Spot): number | undefined => { const ends = (columns[one.col + 1] ?? []).flatMap((next) => next.pins.flatMap((of, k) => (of === one.of ? [next.y + (isGate(next) ? pinY(next.pins.length, k) : 0)] : []))); return ends.length ? mean(ends) : undefined }
  settle(columns[0]!, (one) => -columns[0]!.indexOf(one) * 1.3)
  for (let round = 0; round < 4; round += 1) {
    for (const list of columns.slice(1)) { const want = new Map(list.map((one) => [one, pull(one)])); list.sort((a, b) => want.get(b)! - want.get(a)!); settle(list, (one) => want.get(one)!) }
    if (round < 3) for (const list of [...columns].slice(0, -1).reverse()) { const want = new Map(list.map((one) => [one, push(one) ?? one.y])); if (list !== columns[0]) list.sort((a, b) => want.get(b)! - want.get(a)!); settle(list, (one) => want.get(one)!) }
  }
  // 只是路过的线差一点点就拉平，不留小台阶
  for (const list of columns.slice(1)) for (const [i, one] of list.entries()) {
    if (isGate(one)) continue
    const y = source(one.of, one.col), free = [list[i - 1], list[i + 1]].every((next) => !next || Math.abs(next.y - y) >= (tall(one) + tall(next)) / 2 - 0.12)
    if (Math.abs(y - one.y) < 0.45 && free) one.y = y
  }
  // 两列之间的竖线各走各的道；哪条靠左按不叠线、少交叉来挑
  const wires: { of: number; points: Point[]; upTo: number }[] = [], joints: { of: number; at: Point; upTo: number }[] = [], xs = [0]
  for (const col of range(last, 1)) {
    const list = columns[col]!, before = columns[col - 1]!, left = xs[col - 1]!, nets = before.flatMap((one) => { const ends = list.flatMap((next) => next.pins.flatMap((of, k) => (of === one.of ? [{ y: next.y + (isGate(next) ? pinY(next.pins.length, k) : 0), next, k }] : []))); return ends.length ? [{ one, ends }] : [] })
    const bent = nets.filter(({ one, ends }) => ends.some(({ y }) => Math.abs(y - one.y) > 1e-6)), cost = (order: readonly number[]): number => {
      let sum = 0
      order.forEach((n, i) => order.forEach((m, j) => {
        if (i === j) return
        const a = bent[n]!, b = bent[m]!, span = [a.one.y, ...a.ends.map(({ y }) => y)], [lo, hi] = [Math.min(...span), Math.max(...span)]
        // b 在 a 右边：b 的起头要穿过 a 的竖线；在左边：b 的去向要穿过
        for (const y of i < j ? [b.one.y] : b.ends.map((end) => end.y)) { if (y > lo + 1e-6 && y < hi - 1e-6) sum += 1; if (span.some((v) => Math.abs(v - y) < 0.07)) sum += 20 }
      }))
      return sum
    }
    let order = bent.map((_, i) => i), best = cost(order)
    for (let round = 0; round < 6; round += 1) { let moved = false; for (let i = 0; i < order.length; i += 1) for (let j = i + 1; j < order.length; j += 1) { const next = [...order]; [next[i], next[j]] = [next[j]!, next[i]!]; const now = cost(next); if (now < best) { best = now; order = next; moved = true } } if (!moved) break }
    const from = (one: Spot): number => left + (isGate(one) ? SIZE.w / 2 + bubble(gates[one.of]!.op) : one.col === 0 ? 0.12 : 0), start = left + (col === 1 ? 0.2 : SIZE.w / 2 + 0.16), step = 0.24, x = neat(start + 0.16 + bent.length * step + SIZE.w / 2 + (col === last ? -0.35 : 0.12)), track = (n: number): number => neat(start + 0.1 + order.indexOf(n) * step)
    xs.push(x)
    for (const net of nets) {
      const { one, ends } = net, n = bent.indexOf(net), of = one.of, to = ({ next, k }: (typeof ends)[number]): number => neat(x + (isGate(next) ? footX(gates[next.of]!.op, next.pins.length, k) : next.col === last ? -0.1 : 0)), upTo = col
      const own = { of, upTo }
      for (const end of ends) wires.push({ ...own, points: n < 0 ? [[from(one), one.y], [to(end), end.y]] : [[from(one), one.y], [track(n), one.y], [track(n), end.y], [to(end), end.y]] })
      if (n >= 0) { const ys = [...new Set(ends.map(({ y }) => neat(y)))], all = [...ys, neat(one.y)]; for (const y of new Set(all)) { const up = all.some((v) => v > y + 1e-6), down = all.some((v) => v < y - 1e-6), flat = (ys.includes(y) ? 1 : 0) + (y === neat(one.y) ? 1 : 0); if (Number(up) + Number(down) + flat > 2) joints.push({ ...own, at: [track(n), y] }) } }
    }
  }
  // 只是路过的线在那一列里也要接上
  for (const list of columns.slice(1, -1)) for (const one of list) if (!isGate(one)) wires.push({ of: one.of, upTo: one.col + 1, points: [[xs[one.col]! - 0, one.y], [xs[one.col]! + 0.001, one.y]] })
  const ys = columns.flatMap((list) => list.map((one) => one.y))
  return { cols: last, at: new Map(columns.flatMap((list) => list.filter((one) => one.col === 0 || isGate(one)).map((one) => [one.of, [xs[one.col]!, one.y] as const]))), outs: columns[last]!.map((one) => ({ name: one.name!, of: one.of, at: [xs[last]!, one.y] as const })), wires, joints, xs, low: Math.min(...ys), high: Math.max(...ys) }
}
const bubble = (op: Op): number => (op === 'nand' || op === 'nor' || op === 'xnor' || op === 'not' ? 0.16 : 0)
const curved = (op: Op): boolean => op === 'or' || op === 'nor' || op === 'xor' || op === 'xnor'
/** 弧形的背往里凹，脚要伸到弧上。 */
const footX = (op: Op, n: number, k: number): number => -SIZE.w / 2 + (curved(op) ? 0.16 * (1 - (pinY(n, k) / (SIZE.h / 2)) ** 2) - (op === 'xor' || op === 'xnor' ? 0.12 : 0) : 0)

/** 门的外形：国际通用的那套，或者国标的方框。 */
function shape(id: string, op: Op, [x, y]: Point, square: boolean, named: boolean, more: Record<string, number | string | boolean>, z: (cn: string, en: string) => string): Part[] {
  const { w, h } = SIZE, at = (list: readonly Point[]): string[] => list.map(([u, v]) => `${neat(x + u)},${neat(y + v)}`), L = -w / 2, R = w / 2, H = h / 2, dot = bubble(op), base = { fill: true, tone: 'blue', ...more }
  const sign = { in: '', not: '1', and: '&', or: '≥1', xor: '=1', nand: '&', nor: '≥1', xnor: '=1' }[op], word = { in: '', not: z('非', 'NOT'), and: z('与', 'AND'), or: z('或', 'OR'), xor: z('异或', 'XOR'), nand: z('与非', 'NAND'), nor: z('或非', 'NOR'), xnor: z('同或', 'XNOR') }[op]
  const back = range(9).map((i): Point => { const v = -H + h * i / 8; return [L + 0.16 * (1 - (v / H) ** 2), v] }), nose = range(13).map((i): Point => { const t = 1 - i / 12; return [L + w * t, H * (1 - t ** 2.3)] })
  const body: readonly Point[] = square ? [[L, -H], [R, -H], [R, H], [L, H]] : op === 'not' ? [[L, -H], [R, 0], [L, H]] : curved(op) ? [...back, ...nose.slice().reverse(), ...nose.map(([u, v]): Point => [u, -v])] : [[L, -H], [R - H, -H], ...range(13).map((i): Point => { const a = -Math.PI / 2 + Math.PI * i / 12; return [R - H + H * Math.cos(a), H * Math.sin(a)] }), [L, H]]
  return [
    p('poly', `${id}b`, { points: at(body), ...base }), ...(!square && (op === 'xor' || op === 'xnor') ? [p('poly', `${id}x`, { points: at(back.map(([u, v]): Point => [u - 0.12, v])), open: true, tone: 'blue', ...more })] : []),
    ...(dot ? [p('circle', `${id}o`, { x: neat(x + R + dot / 2), y: neat(y), r: dot / 2, tone: 'blue', ...more })] : []), ...(square || named ? [p('text', `${id}t`, { x: neat(x + (square ? 0 : op === 'not' ? -0.26 : curved(op) ? 0.02 : -0.08)), y: neat(y), text: square ? sign : word, tone: 'ink', ...more })] : []),
  ]
}
/** `A=1 B=0` 读成每个输入的值。 */
const bitsOf = (text: string): Map<string, boolean> => new Map([...text.matchAll(/([A-Za-z]\w?)\s*=\s*([01])/g)].map((m) => [m[1]!, m[2] === '1']))

export const GATES: readonly Material[] = [
  material<{ rules: string[]; only: string; most: number; bits: string; look: string }>({
    name: 'gate-circuit', title: ['逻辑门电路：式子搭成电路', 'A logic expression built from gates'], course: 'digital logic',
    cue: /逻辑门|门电路|(?:与非|或非|异或|同或)门|(?<![开关阀专部])(?:与|或|非)门|逻辑(?:电路)?图|组合(?:逻辑)?电路|(?:半|全)加器|(?:三人|多数)?表决(?:器|电路)?|投票.{0,20}(?:电路|门|少数服从多数)|logic (?:gates?|circuit|diagram)|\b(?:NAND|NOR|XOR|XNOR)\b|combinational (?:logic|circuit)|(?:half|full)[- ]adder|majority (?:gate|circuit|vote)/i,
    shows: 'any logic expression as real gates with their inputs wired up: inner signals can be named and shared, it can be rebuilt from NAND or NOR gates only, and with input values every wire shows its 0 or 1',
    inputs: {
      rules: { value: ['F = AB + AC + BC'], most: 5, is: 'one string for each output or inner signal, such as "D = A xor B", "S = D xor C". A later one may use an earlier name; letters are one letter with at most one digit' },
      only: { value: 'any', pick: ['any', 'nand', 'nor'], opt: true, is: 'nand or nor: two-input gates of that kind only' }, most: num4(), bits: { value: '', opt: true, veil: (value) => (value ? `${String(value)} ?` : value), is: 'values of the inputs, such as "A=1 B=0 C=1"' }, look: { value: 'curved', pick: ['curved', 'square'], opt: true, is: 'curved symbols or the square ones with & and ≥1' },
    },
    end: ({ rules, only, most }) => { const net = netOf(rules, only, Math.round(most)); return typeof net === 'string' ? 1 : planOf(net).cols - 1 },
    check: ({ rules, only, most, bits }) => {
      const net = netOf(rules, only, Math.round(most))
      if (typeof net === 'string') return `${net}. Write it like "F = AB + C", "D = A xor B" or "F = (A and not B) or C"`
      const gates = net.gates.filter(({ op }) => op !== 'in'), ins = net.gates.filter(({ op }) => op === 'in').map(({ name }) => name), given = bitsOf(bits)
      return !gates.length ? 'there is no gate in it' : gates.length > 14 ? `that takes ${gates.length} gates, more than fit. Simplify it, or name and share a part` : planOf(net).cols > 7 ? 'that is more than six gates in a row, too long for one picture' : given.size && ins.some((name) => !given.has(name)) ? `bits needs a value for every input: ${ins.join(', ')}` : undefined
    },
    parts: ({ rules, only, most, bits, look }, z) => {
      const net = netOf(rules, only, Math.round(most)) as Net, { at, outs, wires, joints, xs, low, high, cols } = planOf(net), given = bitsOf(bits), live = given.size > 0, shut = bits.endsWith('?'), row = Object.fromEntries(given), value = net.gates.map(() => false)
      // 一个个门算过去，线上写真值
      net.gates.forEach(({ op, from, name }, i) => { const v = from.map((j) => value[j]!), raw = op === 'in' ? row[name] === true : op === 'and' || op === 'nand' ? v.every(Boolean) : op === 'or' || op === 'nor' ? v.some(Boolean) : op === 'not' ? v[0]! : v.filter(Boolean).length % 2 === 1; value[i] = bubble(op) ? !raw : raw })
      const tone = (of: number): string => (live && !(shut && net.gates[of]!.op !== 'in') ? (value[of] ? 'hot' : 'muted') : 'ink'), when = (k: number): { show?: number } => (k > 0 ? { show: Math.min(k, cols - 1) } : {}), count = net.gates.filter(({ op }) => op !== 'in').length, circuit = rules.every((one) => !/¬|∧|∨|→|\b(?:and|or|not)\b/i.test(one))
      const label = (i: number): string => { const text = wordLogic(net.gates[i]!.rule, circuit); return !live && count <= 5 && cols <= 4 && [...text].length <= 9 ? text : '' }, ended = new Set(outs.map(({ of }) => of))
      return [
        p('space', 'sheet', { x: [-0.75, neat(xs[cols]! + 0.85)], y: [neat(low - 1), neat(high + 0.85)] }),
        ...wires.map(({ of, points, upTo }, i) => p('poly', `w${i}`, { points: points.map(([x, y]) => `${neat(x)},${neat(y)}`), open: true, tone: tone(of), ...(live && value[of] && tone(of) === 'hot' ? { thick: true } : {}), ...when(upTo - (upTo === cols ? 1 : 0)) })), ...joints.map(({ of, at: [x, y], upTo }, i) => p('dot', `j${i}`, { x: neat(x), y: neat(y), tone: tone(of), ...when(upTo - (upTo === cols ? 1 : 0)) })),
        ...net.gates.flatMap((gate, i) => { const spot = at.get(i)!, col = xs.indexOf(spot[0]); return gate.op === 'in' ? [p('text', `in${i}`, { x: 0, y: neat(spot[1]), side: 'left', text: gate.name + (live ? ` = ${value[i] ? 1 : 0}` : ''), tone: live ? tone(i) : 'green' })]
          : [...shape(`g${i}`, gate.op, spot, look === 'square', cols <= z('6', '5').charCodeAt(0) - 48, when(col), z), ...(live && !shut ? [p('text', `v${i}`, { x: neat(spot[0] + SIZE.w / 2 + 0.2), y: neat(spot[1] + 0.05), side: 'above', text: value[i] ? '1' : '0', tone: tone(i), ...when(col) })] : []), ...(label(i) && !(ended.has(i) && outs.length === 1) ? [p('text', `e${i}`, { x: neat(spot[0]), y: neat(spot[1] - SIZE.h / 2 - 0.02), side: 'below', text: label(i), tone: 'muted', ...when(col) })] : [])] }),
        ...outs.map(({ name, of, at: [x, y] }, i) => p('text', `out${i}`, { x: neat(x), y: neat(y), side: 'right', text: name + (live ? ` = ${shut ? '?' : value[of] ? 1 : 0}` : ''), tone: 'hot', show: cols - 1 })),
        ...(count < 2 ? [] : [p('read', 'count', { is: count, text: z('一共用了几个门', 'gates used'), show: cols - 1, ...(live ? {} : { ask: true }) })]), ...(live ? outs.map(({ name, of }, i) => p('read', `o${i}`, { is: value[of] ? 1 : 0, text: name, show: cols - 1, ...(i ? {} : { ask: true }) })) : []),
      ]
    },
  }),
]
function num4(): { value: number; min: number; max: number; label: readonly [string, string]; opt: true; is: string } { return { value: 4, min: 2, max: 4, label: ['一个门最多几只脚', 'most inputs of one gate'], opt: true, is: '2 when only two-input gates are allowed' } }
/** 搭出来的电路和式子是不是同一回事，测试用。 */
export function sameAs({ gates, outs }: Net, lines: readonly string[]): boolean {
  const rules = new Map(lines.map((line) => { const [name, rule] = line.split('=').map((one) => one.trim()); return [name!, readLogic(rule!)] as const })), full = (one: Logic): Logic => (one.op === 'var' ? (rules.has(one.name) ? full(rules.get(one.name)!) : one) : one.op === 'not' ? { op: 'not', a: full(one.a) } : { ...one, a: full(one.a), b: full(one.b) }), ins = gates.filter(({ op }) => op === 'in').map(({ name }) => name)
  return range(2 ** ins.length).every((n) => { const row = Object.fromEntries(ins.map((name, k) => [name, Boolean(n >> k & 1)])), v: boolean[] = []; gates.forEach(({ op, from, name }, i) => { const got = from.map((j) => v[j]!), raw = op === 'in' ? row[name]! : op === 'and' || op === 'nand' ? got.every(Boolean) : op === 'or' || op === 'nor' ? got.some(Boolean) : op === 'not' ? got[0]! : got.filter(Boolean).length % 2 === 1; v[i] = bubble(op) ? !raw : raw }); return outs.every(({ name, of }) => v[of] === truth(full(rules.get(name)!), row)) && ins.every((name) => namesIn({ op: 'var', name }).length === 1) })
}
